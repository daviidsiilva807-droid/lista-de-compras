/**
 * Verificação das funções puras — dinheiro, quantidade e comparação de preço.
 *
 * Não é uma suíte de testes completa: é uma rede para a classe de erro que não
 * aparece na tela nem no build, só no total da compra alguns centavos abaixo
 * do cupom fiscal.
 *
 * Rode com:  npm run verificar
 */
import { formatBRL, parseCentavos, somarItens, totalItem } from '../src/lib/money.js'
import { formatQuantidade, parseQuantidade, passoDaUnidade } from '../src/lib/quantidade.js'
import { compararPreco, resumoHistorico, textoComparacao } from '../src/lib/precos.js'

let falhas = 0
let total = 0

function conferir(descricao, real, esperado) {
  total++
  const ok = JSON.stringify(real) === JSON.stringify(esperado)
  if (!ok) {
    falhas++
    console.error(`✗ ${descricao}`)
    console.error(`    esperado: ${JSON.stringify(esperado)}`)
    console.error(`    obtido:   ${JSON.stringify(real)}`)
  } else {
    console.log(`✓ ${descricao}`)
  }
}

console.log('\n— dinheiro —')

conferir('parseCentavos monta da direita para a esquerda', parseCentavos('1412'), 1412)
conferir('parseCentavos ignora máscara já formatada', parseCentavos('1.234,56'), 123456)
conferir('parseCentavos com campo vazio é zero', parseCentavos(''), 0)

// O caso que motiva a conta inteira existir: com float, 0.1 + 0.2 = 0.30000000000000004.
conferir('0,10 + 0,20 dá exatamente 0,30', somarItens([
  { quantity_milli: 1000, unit_price_cents: 10 },
  { quantity_milli: 1000, unit_price_cents: 20 },
]), 30)

conferir('quantidade inteira × preço', totalItem(3000, 1412), 4236)

// Arredondamento "meio para cima": truncar daria 4999 e a lista fecharia um
// centavo abaixo do cupom.
conferir('1,5 kg a R$ 3,33 arredonda para cima', totalItem(1500, 333), 500)
conferir('0,5 kg a R$ 0,01 não some', totalItem(500, 1), 1)
conferir('item sem preço não soma nada', totalItem(2000, 0), 0)

// O separador entre "R$" e o número é ESPAÇO NÃO-QUEBRÁVEL (U+00A0), não
// espaço comum — é assim que o Intl.NumberFormat formata pt-BR, e é o certo:
// impede que o valor quebre linha no meio. Escrever ' ' aqui faria a
// verificação falhar mostrando dois textos visualmente idênticos.
const NBSP = ' '

conferir('formatBRL usa vírgula e ponto de milhar', formatBRL(123456), `R$${NBSP}1.234,56`)

console.log('\n— quantidade —')

conferir('1,5 vira 1500 milésimos', parseQuantidade('1,5'), 1500)
conferir('aceita ponto além da vírgula', parseQuantidade('1.5'), 1500)
conferir('quantidade inválida é zero', parseQuantidade('abc'), 0)
conferir('corta zeros à direita', formatQuantidade(2000), '2')
conferir('mantém a fração quando existe', formatQuantidade(1500), '1,5')
conferir('quilo anda de meio em meio', passoDaUnidade('kg'), 500)
conferir('unidade anda de um em um', passoDaUnidade('un'), 1000)

console.log('\n— comparação de preços —')

// Sem referência não há resposta. Devolver 0% seria afirmar "não mudou",
// que é diferente de "não sei".
conferir('sem compra anterior devolve null', compararPreco(1412, null), null)
conferir('referência zerada devolve null', compararPreco(1412, 0), null)

const subiu = compararPreco(1500, 1200)
conferir('detecta alta', subiu.direcao, 'subiu')
conferir('percentual da alta', subiu.percentual, 25)
conferir('diferença em centavos', subiu.diferenca, 300)

const caiu = compararPreco(1000, 1200)
conferir('detecta queda', caiu.direcao, 'caiu')
conferir('percentual da queda', caiu.percentual, -16.7)

// Variação de um centavo é ruído de balança, não notícia.
conferir('1 centavo conta como igual', compararPreco(1201, 1200).direcao, 'igual')
conferir('texto do preço igual', textoComparacao(compararPreco(1200, 1200)), 'Mesmo preço da última vez')
conferir(
  'texto da alta traz valor e percentual',
  textoComparacao(subiu),
  `R$${NBSP}3,00 mais caro (+25%)`
)

console.log('\n— histórico —')

conferir('histórico vazio não inventa estatística', resumoHistorico([]), null)

const resumo = resumoHistorico([
  { unit_price_cents: 1400 },
  { unit_price_cents: 1200 },
  { unit_price_cents: 1000 },
])
conferir('conta as compras', resumo.compras, 3)
conferir('preço atual é o primeiro (mais recente)', resumo.atual, 1400)
conferir('menor preço', resumo.menor, 1000)
conferir('maior preço', resumo.maior, 1400)
conferir('média inteira', resumo.media, 1200)

console.log(
  `\n${falhas === 0 ? '✓' : '✗'} ${total - falhas}/${total} verificações passaram\n`
)

process.exit(falhas === 0 ? 0 : 1)
