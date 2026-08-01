/**
 * Gera os PNGs do PWA sem depender de nenhuma biblioteca externa: rasteriza a
 * arte com laços de pixel e escreve o PNG na mão, usando o zlib do próprio
 * Node.
 *
 * Sem isso, o app não instala na tela inicial: o manifest exige ícones PNG de
 * 192 e 512, e o iOS ignora SVG no apple-touch-icon.
 *
 * Rode com:  npm run icones
 */
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// ---------------------------------------------------------------- PNG writer

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

/** rgba: Uint8Array com width*height*4 bytes. */
function encodePng(rgba, width, height) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // filtro "None"
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // profundidade de bit
  ihdr[9] = 6 // color type RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// -------------------------------------------------------------------- arte

const VERDE = [22, 163, 74] // brand-600, o mesmo do theme_color
const BRANCO = [255, 255, 255]

/**
 * Antialias por supersampling: cada pixel é testado em 3×3 subpontos e a cor
 * final é a média. Sem isso, as curvas da sacola ficam escadinha — muito
 * visível num ícone de 192px na tela inicial.
 */
const AMOSTRAS = 3

/**
 * Uma sacola de compras: corpo arredondado e alça em arco.
 *
 * `escala` encolhe o desenho dentro do quadrado. O ícone maskable usa 0.62
 * porque o Android recorta as bordas em círculo ou squircle dependendo do
 * launcher — arte fora da zona segura de 80% é cortada.
 */
function dentroDaSacola(fx, fy, escala) {
  // Normaliza para um sistema centrado, já com a escala aplicada.
  const x = (fx - 0.5) / escala
  const y = (fy - 0.5) / escala

  // Corpo: retângulo com cantos arredondados.
  const meiaLargura = 0.3
  const topo = -0.06
  const base = 0.34
  const raio = 0.07

  if (x >= -meiaLargura && x <= meiaLargura && y >= topo && y <= base) {
    const dx = Math.max(Math.abs(x) - (meiaLargura - raio), 0)
    const dy = Math.max(Math.abs(y - (topo + base) / 2) - ((base - topo) / 2 - raio), 0)
    if (dx * dx + dy * dy <= raio * raio) return true
  }

  // Alça: meio anel apoiado na borda superior do corpo.
  const raioAlca = 0.17
  const espessura = 0.055
  if (y <= topo + 0.02) {
    const d = Math.hypot(x, y - topo)
    if (Math.abs(d - raioAlca) <= espessura / 2) return true
  }

  return false
}

function desenhar(tamanho, { escala = 0.78, fundoCheio = true } = {}) {
  const rgba = new Uint8Array(tamanho * tamanho * 4)
  const raioCanto = tamanho * 0.22

  for (let py = 0; py < tamanho; py++) {
    for (let px = 0; px < tamanho; px++) {
      let fundo = 0
      let marca = 0

      for (let sy = 0; sy < AMOSTRAS; sy++) {
        for (let sx = 0; sx < AMOSTRAS; sx++) {
          const x = px + (sx + 0.5) / AMOSTRAS
          const y = py + (sy + 0.5) / AMOSTRAS

          const temFundo = fundoCheio || dentroDoQuadradoArredondado(x, y, tamanho, raioCanto)
          if (temFundo) fundo++
          if (temFundo && dentroDaSacola(x / tamanho, y / tamanho, escala)) marca++
        }
      }

      const total = AMOSTRAS * AMOSTRAS
      const alfaFundo = fundo / total
      const alfaMarca = marca / total

      const i = (py * tamanho + px) * 4
      // A sacola branca é composta sobre o verde; o alfa final é o do fundo.
      for (let c = 0; c < 3; c++) {
        rgba[i + c] = Math.round(VERDE[c] * (1 - alfaMarca) + BRANCO[c] * alfaMarca)
      }
      rgba[i + 3] = Math.round(alfaFundo * 255)
    }
  }

  return encodePng(rgba, tamanho, tamanho)
}

function dentroDoQuadradoArredondado(x, y, tamanho, raio) {
  const dx = Math.max(raio - x, 0, x - (tamanho - raio))
  const dy = Math.max(raio - y, 0, y - (tamanho - raio))
  return dx * dx + dy * dy <= raio * raio
}

// ------------------------------------------------------------------ saída

const destino = resolve(ROOT, 'public/icons')
mkdirSync(destino, { recursive: true })

const arquivos = [
  ['icon-192.png', desenhar(192, { fundoCheio: false })],
  ['icon-512.png', desenhar(512, { fundoCheio: false })],
  // Maskable: fundo até a borda e arte menor, dentro da zona segura de 80%.
  ['icon-maskable-512.png', desenhar(512, { escala: 0.62, fundoCheio: true })],
  // O iOS já aplica o próprio arredondamento; um canto redondo no arquivo
  // apareceria duas vezes, com uma borda esbranquiçada em volta.
  ['apple-touch-icon.png', desenhar(180, { fundoCheio: true })],
]

for (const [nome, buffer] of arquivos) {
  writeFileSync(resolve(destino, nome), buffer)
  console.log(`✓ public/icons/${nome} (${(buffer.length / 1024).toFixed(1)} kB)`)
}
