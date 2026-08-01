/**
 * A comparação "ficou mais caro ou mais barato" — o motivo de o app guardar
 * histórico em vez de ser só uma lista de tarefas.
 */

// Extensão explícita: o Vite resolveria sem ela, mas `npm run verificar` roda
// no Node puro, e lá o ESM exige o caminho completo.
import { formatBRL } from './money.js'

/**
 * Compara o preço que a pessoa está pagando agora com o da compra anterior.
 *
 * `referencia` é o `reference_price_cents` do item: o preço da última vez,
 * CONGELADO no momento em que o item entrou na lista. Não use o
 * `last_price_cents` do produto aqui — ele avança quando a compra é concluída,
 * e a comparação passaria a dizer "sem variação" para tudo, apagando
 * justamente o que a pessoa quer rever depois.
 *
 * Devolve `null` quando não há com o que comparar. Null é diferente de zero:
 * "primeira compra" e "mesmo preço" são respostas distintas, e tratar as duas
 * como 0% faria o app afirmar algo que ele não sabe.
 */
export function compararPreco(atualCents, referenciaCents) {
  const atual = Number(atualCents) || 0
  const ref = Number(referenciaCents)

  if (!Number.isFinite(ref) || ref <= 0) return null
  if (atual <= 0) return null

  const diferenca = atual - ref
  // Arredondado a uma casa: "+3,2%" é útil, "+3,2148%" é ruído.
  const percentual = Math.round((diferenca / ref) * 1000) / 10

  return {
    referencia: ref,
    diferenca,
    percentual,
    // A faixa de "igual" existe porque variação de centavo por arredondamento
    // de balança não é notícia — sinalizar isso como alta treinaria a pessoa
    // a ignorar o indicador.
    direcao: Math.abs(diferenca) < 2 ? 'igual' : diferenca > 0 ? 'subiu' : 'caiu',
  }
}

/** "R$ 1,20 mais caro (+9,3%)" — texto pronto para a linha do item. */
export function textoComparacao(comp) {
  if (!comp) return null
  if (comp.direcao === 'igual') return 'Mesmo preço da última vez'

  const sinal = comp.percentual > 0 ? '+' : '−'
  const pct = `${sinal}${Math.abs(comp.percentual).toString().replace('.', ',')}%`
  const valor = formatBRL(Math.abs(comp.diferenca))

  return comp.direcao === 'subiu'
    ? `${valor} mais caro (${pct})`
    : `${valor} mais barato (${pct})`
}

/** Versão curta para a etiqueta ao lado do preço: "+9,3%" */
export function textoCurto(comp) {
  if (!comp) return null
  if (comp.direcao === 'igual') return '='
  const sinal = comp.percentual > 0 ? '+' : '−'
  return `${sinal}${Math.abs(comp.percentual).toString().replace('.', ',')}%`
}

/**
 * Cor da etiqueta. Aqui verde/vermelho é seguro porque a cor NUNCA é a única
 * pista: a seta (↑ ↓) e o texto "+9,3%" carregam a mesma informação, então
 * quem não distingue as duas cores continua lendo o dado.
 *
 * Note que a lógica é invertida em relação a um app financeiro: preço subindo
 * é ruim para quem compra.
 */
export function corComparacao(comp) {
  if (!comp || comp.direcao === 'igual') {
    return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
  }
  return comp.direcao === 'subiu'
    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
    : 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
}

export function setaComparacao(comp) {
  if (!comp || comp.direcao === 'igual') return null
  return comp.direcao === 'subiu' ? 'setaCima' : 'setaBaixo'
}

/**
 * Estatísticas do histórico de um produto, para a tela de detalhe.
 * `historico` vem ordenado do mais recente para o mais antigo.
 */
export function resumoHistorico(historico) {
  const precos = (historico ?? [])
    .map((h) => Number(h.unit_price_cents))
    .filter((p) => Number.isFinite(p) && p > 0)

  if (precos.length === 0) return null

  const soma = precos.reduce((a, b) => a + b, 0)

  return {
    compras: precos.length,
    atual: precos[0],
    menor: Math.min(...precos),
    maior: Math.max(...precos),
    // Média inteira: manter centavo fracionado aqui só criaria um número que
    // não bate com nenhum preço real da lista.
    media: Math.round(soma / precos.length),
  }
}
