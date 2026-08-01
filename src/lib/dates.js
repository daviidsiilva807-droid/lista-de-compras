import { differenceInCalendarDays, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/**
 * Converte 'YYYY-MM-DD' (o tipo `date` do Postgres) em Date LOCAL.
 *
 * Não use `new Date('2026-08-01')`: o JavaScript interpreta isso como
 * meia-noite UTC, que no Brasil (UTC-3) é 21h do dia 31 de julho — e a compra
 * aparece um dia antes na tela. É um bug silencioso que só se manifesta perto
 * da virada do mês.
 */
export function parseData(iso) {
  if (!iso) return null
  if (iso instanceof Date) return iso
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(ano, mes - 1, dia)
}

/** Date → 'YYYY-MM-DD', também sem passar por UTC. */
export function toISODate(data) {
  const d = data instanceof Date ? data : parseData(data)
  return format(d, 'yyyy-MM-dd')
}

export const hojeISO = () => toISODate(new Date())

/** 'Hoje' e 'Ontem' se leem muito mais rápido do que a data por extenso. */
export function rotuloDia(iso) {
  const d = parseData(iso)
  if (!d) return ''
  const dias = differenceInCalendarDays(d, new Date())
  if (dias === 0) return 'Hoje'
  if (dias === -1) return 'Ontem'
  if (dias === 1) return 'Amanhã'
  const texto = format(d, "d 'de' MMM", { locale: ptBR })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function rotuloDataCompleta(iso) {
  const d = parseData(iso)
  if (!d) return ''
  return format(d, "d 'de' MMMM 'de' yyyy", { locale: ptBR })
}

/**
 * Rótulo de um `timestamptz`. Aqui `new Date(iso)` é o certo, ao contrário do
 * que acontece com colunas `date`: um timestamptz é um INSTANTE, e o
 * JavaScript já o converte para o fuso local corretamente.
 */
export function rotuloMomento(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const dias = differenceInCalendarDays(d, new Date())
  const hora = format(d, 'HH:mm')
  if (dias === 0) return `Hoje, ${hora}`
  if (dias === -1) return `Ontem, ${hora}`
  const texto = format(d, "d 'de' MMM, HH:mm", { locale: ptBR })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** "há 12 dias" — usado no histórico de preço do produto. */
export function haQuantoTempo(iso) {
  const d = parseData(iso)
  if (!d) return ''
  const dias = Math.abs(differenceInCalendarDays(d, new Date()))
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'ontem'
  if (dias < 30) return `há ${dias} dias`
  const meses = Math.round(dias / 30)
  return meses === 1 ? 'há 1 mês' : `há ${meses} meses`
}

export { format }
