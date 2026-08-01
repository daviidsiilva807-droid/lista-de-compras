/**
 * Quantidade é gravada em MILÉSIMOS INTEIROS, pelo mesmo motivo que dinheiro
 * é gravado em centavos: "1,5 kg" é 1500 e "3 unidades" é 3000, então
 * 0,1 kg + 0,2 kg dá exatamente 0,3 kg, e não 0,30000000000000004.
 */

export const UNIDADES = [
  { valor: 'un', rotulo: 'un', nome: 'Unidade', fracionavel: false },
  { valor: 'kg', rotulo: 'kg', nome: 'Quilo', fracionavel: true },
  { valor: 'g', rotulo: 'g', nome: 'Grama', fracionavel: false },
  { valor: 'l', rotulo: 'L', nome: 'Litro', fracionavel: true },
  { valor: 'ml', rotulo: 'ml', nome: 'Mililitro', fracionavel: false },
  { valor: 'pct', rotulo: 'pct', nome: 'Pacote', fracionavel: false },
  { valor: 'cx', rotulo: 'cx', nome: 'Caixa', fracionavel: false },
  { valor: 'dz', rotulo: 'dz', nome: 'Dúzia', fracionavel: false },
]

const POR_VALOR = new Map(UNIDADES.map((u) => [u.valor, u]))

export function unidade(valor) {
  return POR_VALOR.get(valor) ?? UNIDADES[0]
}

export function rotuloUnidade(valor) {
  return unidade(valor).rotulo
}

/** Quilo e litro são os únicos que a pessoa compra em pedaços de verdade. */
export function ehFracionavel(valorUnidade) {
  return unidade(valorUnidade).fracionavel
}

/**
 * 1500 → "1,5" · 3000 → "3" · 250 → "0,25"
 *
 * Zeros à direita são cortados porque "2,000 kg" numa lista de compras só
 * ocupa espaço; ninguém escreve assim no papel.
 */
export function formatQuantidade(milli) {
  const n = (Number(milli) || 0) / 1000
  if (Number.isInteger(n)) return String(n)
  return n.toFixed(3).replace(/0+$/, '').replace('.', ',')
}

/** "1,5" → 1500 · "3" → 3000. Aceita vírgula e ponto. */
export function parseQuantidade(texto) {
  const limpo = String(texto ?? '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '')
  const n = Number.parseFloat(limpo)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 1000)
}

/** "2 kg" · "3 un" — para a linha do item na lista. */
export function formatQuantidadeComUnidade(milli, valorUnidade) {
  return `${formatQuantidade(milli)} ${rotuloUnidade(valorUnidade)}`
}

/**
 * Passo dos botões +/−: meio quilo pesa diferente de meia unidade. Para o que
 * se compra inteiro, o passo é 1 — apertar "+" e ver "1,5 unidades" não faz
 * sentido nenhum.
 */
export function passoDaUnidade(valorUnidade) {
  return ehFracionavel(valorUnidade) ? 500 : 1000
}
