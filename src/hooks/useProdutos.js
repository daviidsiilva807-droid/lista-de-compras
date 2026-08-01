import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../store/authStore'

const CAMPOS = `
  id, name, unit, emoji, category, last_price_cents, last_purchase_at, archived, created_at
`

/**
 * O catálogo de produtos da pessoa — a "lista de ingredientes" que vai sendo
 * construída sozinha conforme ela compra, e que guarda o preço da última vez.
 */
export function useProdutos({ incluirArquivados = false } = {}) {
  const uid = useAuth((s) => s.sessao?.user?.id)
  const [produtos, setProdutos] = useState([])
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    if (!uid || !supabase) return

    let consulta = supabase.from('shop_products').select(CAMPOS)
    if (!incluirArquivados) consulta = consulta.eq('archived', false)

    const { data } = await consulta.order('name', { ascending: true })

    setProdutos(data ?? [])
    setCarregando(false)
  }, [uid, incluirArquivados])

  useEffect(() => {
    carregar()
  }, [carregar])

  return { produtos, carregando, recarregar: carregar }
}

/**
 * Sugestões enquanto a pessoa digita o nome do produto.
 *
 * O filtro é feito em memória, e não com um `ilike` a cada tecla: o catálogo
 * de uma casa tem dezenas de itens, não milhares, e uma ida ao banco por
 * caractere digitado deixaria o campo travado numa conexão de mercado.
 */
export function filtrarProdutos(produtos, termo) {
  const busca = termo.trim().toLowerCase()
  if (!busca) return []

  return produtos
    .filter((p) => p.name.toLowerCase().includes(busca))
    .sort((a, b) => {
      // Quem começa com o que foi digitado vem primeiro: digitando "ar", a
      // pessoa quer "Arroz" antes de "Açúcar mascavo".
      const aComeca = a.name.toLowerCase().startsWith(busca)
      const bComeca = b.name.toLowerCase().startsWith(busca)
      if (aComeca !== bComeca) return aComeca ? -1 : 1
      return a.name.localeCompare(b.name, 'pt-BR')
    })
    .slice(0, 6)
}
