/**
 * Tudo aqui trabalha com CENTAVOS INTEIROS. Nenhuma função desta camada
 * devolve ou aceita reais em ponto flutuante — é isso que impede o clássico
 * 0.1 + 0.2 = 0.30000000000000004 de virar erro de centavo no total da compra,
 * justamente o número que a pessoa está conferindo na fila do caixa.
 */

const formatador = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatadorSemSimbolo = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 123456 → "R$ 1.234,56" */
export function formatBRL(cents) {
  return formatador.format((Number(cents) || 0) / 100)
}

/** 123456 → "1.234,56" (para inputs, onde o R$ já está no rótulo) */
export function formatValor(cents) {
  return formatadorSemSimbolo.format((Number(cents) || 0) / 100)
}

/**
 * Converte o que o usuário digitou em centavos.
 *
 * O input de valor funciona como caixa de supermercado: a pessoa só digita
 * dígitos e as duas últimas casas viram os centavos ("1412" → R$ 14,12). Por
 * isso jogamos fora tudo que não é dígito, em vez de tentar interpretar
 * vírgula e ponto — que em pt-BR e en-US significam coisas opostas.
 */
export function parseCentavos(texto) {
  const digitos = String(texto ?? '').replace(/\D/g, '')
  if (!digitos) return 0
  // Limite de segurança: bem dentro do bigint do Postgres.
  return Number(digitos.slice(0, 15))
}

/** Máscara progressiva do input: "1412" → "14,12" */
export function mascaraValor(texto) {
  return formatValor(parseCentavos(texto))
}

/**
 * Total de um item: quantidade (milésimos) × preço unitário (centavos).
 *
 * O `+ 500` antes da divisão faz o arredondamento ser "meio para cima" em vez
 * de truncar. Sem ele, 1,5 kg a R$ 3,33 daria R$ 4,99 em vez de R$ 5,00, e a
 * soma da lista fecharia alguns centavos abaixo do cupom fiscal — o tipo de
 * diferença que faz a pessoa desconfiar do app inteiro.
 *
 * A conta é idêntica à de `shop_total_item()` no Postgres, de propósito: os
 * dois lados precisam chegar ao mesmo centavo.
 */
export function totalItem(quantidadeMilli, precoUnitCents) {
  const q = Number(quantidadeMilli) || 0
  const p = Number(precoUnitCents) || 0
  return Math.floor((q * p + 500) / 1000)
}

/** Soma o total de uma lista de itens já no formato do banco. */
export function somarItens(itens) {
  return (itens ?? []).reduce(
    (soma, i) => soma + totalItem(i.quantity_milli, i.unit_price_cents),
    0
  )
}

/** Cor semântica do saldo restante do orçamento. */
export function corDoSaldo(cents) {
  if (cents < 0) return 'text-rose-600 dark:text-rose-400'
  return 'text-brand-700 dark:text-brand-300'
}
