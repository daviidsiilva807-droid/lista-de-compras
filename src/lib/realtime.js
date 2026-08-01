import { supabase } from './supabase'

/**
 * Assina as mudanças de uma tabela filtrando por uma coluna. É o que faz a
 * lista se atualizar no celular de quem ficou em casa enquanto a outra pessoa
 * marca os itens no mercado.
 *
 * O SUFIXO ALEATÓRIO NO NOME DO CANAL NÃO É ENFEITE. O supabase-js guarda os
 * canais por tópico e devolve a MESMA instância quando o nome se repete. Se um
 * segundo componente monta o mesmo hook, o `.on()` dele cai num canal que já
 * passou por `.subscribe()`, e a biblioteca lança:
 *
 *     cannot add `postgres_changes` callbacks ... after `subscribe()`
 *
 * Esse erro sobe pelo React e deixa a tela EM BRANCO.
 */
export function assinarTabela({ tabela, coluna, valor, aoMudar }) {
  if (!supabase || !valor) return () => {}

  const canal = supabase
    .channel(`${tabela}:${valor}:${crypto.randomUUID()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: tabela, filter: `${coluna}=eq.${valor}` },
      aoMudar
    )
    .subscribe()

  return () => {
    supabase.removeChannel(canal)
  }
}
