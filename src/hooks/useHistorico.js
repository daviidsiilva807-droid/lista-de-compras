import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

/**
 * Histórico de preços de um produto, do mais recente para o mais antigo.
 *
 * Limitado a 24 compras: é mais de um ano de feira semanal do mesmo item, e
 * ninguém rola uma lista de preços maior do que isso no celular.
 */
export function useHistorico(produtoId) {
  const [historico, setHistorico] = useState([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let ativo = true

    async function carregar() {
      if (!produtoId || !supabase) {
        setCarregando(false)
        return
      }

      const { data } = await supabase
        .from('shop_price_history')
        .select('id, unit_price_cents, quantity_milli, store, purchased_at')
        .eq('product_id', produtoId)
        .order('purchased_at', { ascending: false })
        .limit(24)

      // A guarda evita gravar a resposta de um produto que a pessoa já fechou:
      // sem ela, abrir e sair rápido de dois produtos mostra o histórico errado.
      if (ativo) {
        setHistorico(data ?? [])
        setCarregando(false)
      }
    }

    setCarregando(true)
    carregar()
    return () => {
      ativo = false
    }
  }, [produtoId])

  return { historico, carregando }
}

/** As compras já concluídas, para a tela de histórico. */
export function useComprasAnteriores() {
  const [listas, setListas] = useState([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let ativo = true

    async function carregar() {
      if (!supabase) return setCarregando(false)

      const { data: listas } = await supabase
        .from('shop_lists')
        .select('id, name, budget_cents, store, purchased_at, closed_at')
        .eq('status', 'concluida')
        .order('closed_at', { ascending: false })
        .limit(50)

      // Os totais vêm da view `shop_list_totals` numa consulta SEPARADA, e não
      // como embed do PostgREST: ele só infere relacionamento de view quando
      // consegue rastrear as chaves das tabelas de baixo, o que não é garantido
      // numa view com GROUP BY. Duas consultas previsíveis valem mais do que
      // uma que pode devolver `null` sem avisar.
      //
      // Somar os itens no client não é alternativa: obrigaria a baixar todos os
      // itens de todas as compras antigas, e isso cresce para sempre.
      const ids = (listas ?? []).map((l) => l.id)
      const { data: totais } = ids.length
        ? await supabase
            .from('shop_list_totals')
            .select('list_id, total_cents, carrinho_cents, itens, itens_marcados')
            .in('list_id', ids)
        : { data: [] }

      const porLista = new Map((totais ?? []).map((t) => [t.list_id, t]))

      if (ativo) {
        setListas((listas ?? []).map((l) => ({ ...l, totais: porLista.get(l.id) ?? null })))
        setCarregando(false)
      }
    }

    carregar()
    return () => {
      ativo = false
    }
  }, [])

  return { listas, carregando }
}
