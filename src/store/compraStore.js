import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { somarItens, totalItem } from '../lib/money'

const CAMPOS_ITEM = `
  id, list_id, product_id, name, unit, quantity_milli,
  unit_price_cents, reference_price_cents, checked, note, created_at
`

const CAMPOS_LISTA = `
  id, name, budget_cents, store, status, purchased_at, closed_at, created_at
`

/**
 * O estado da compra em andamento — a tela inicial inteira sai daqui.
 *
 * Só existe UMA lista aberta por vez, de propósito. Uma ida ao mercado é uma
 * ida ao mercado; permitir várias abertas ao mesmo tempo obrigaria a tela
 * inicial a perguntar "qual delas?" antes de mostrar qualquer número, que é
 * exatamente o atrito que um app de lista de compras não pode ter.
 */
export const useCompra = create((set, get) => ({
  lista: null,
  itens: [],
  carregando: true,

  /** Carrega a lista aberta (ou avisa que não há nenhuma) e seus itens. */
  async carregar() {
    if (!supabase) return set({ carregando: false })

    const { data: lista, error } = await supabase
      .from('shop_lists')
      .select(CAMPOS_LISTA)
      .eq('status', 'aberta')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) throw error

    if (!lista) return set({ lista: null, itens: [], carregando: false })

    const { data: itens, error: erroItens } = await supabase
      .from('shop_items')
      .select(CAMPOS_ITEM)
      .eq('list_id', lista.id)
      .order('created_at', { ascending: true })

    if (erroItens) throw erroItens

    set({ lista, itens: itens ?? [], carregando: false })
  },

  /** Recarrega só os itens — usado pelo realtime, que não muda a lista. */
  async recarregarItens() {
    const listaId = get().lista?.id
    if (!listaId || !supabase) return

    const { data } = await supabase
      .from('shop_items')
      .select(CAMPOS_ITEM)
      .eq('list_id', listaId)
      .order('created_at', { ascending: true })

    set({ itens: data ?? [] })
  },

  limpar: () => set({ lista: null, itens: [], carregando: false }),

  // ------------------------------------------------------------- a lista

  async criarLista({ nome = 'Compra', orcamentoCents = 0, mercado = '' } = {}) {
    const { data, error } = await supabase
      .from('shop_lists')
      .insert({
        name: nome.trim() || 'Compra',
        budget_cents: orcamentoCents,
        store: mercado.trim(),
      })
      .select(CAMPOS_LISTA)
      .single()

    if (error) throw error
    set({ lista: data, itens: [] })
    return data
  },

  async atualizarLista(campos) {
    const lista = get().lista
    if (!lista) return

    // Otimista: mexer no orçamento tem que refletir no painel na hora, senão
    // parece que o toque não pegou.
    const anterior = lista
    set({ lista: { ...lista, ...campos } })

    const { data, error } = await supabase
      .from('shop_lists')
      .update(campos)
      .eq('id', lista.id)
      .select(CAMPOS_LISTA)
      .single()

    if (error) {
      set({ lista: anterior })
      throw error
    }
    set({ lista: data })
    return data
  },

  definirOrcamento: (cents) => get().atualizarLista({ budget_cents: cents }),

  /**
   * Fecha a compra. O trabalho pesado está no Postgres
   * (`shop_concluir_lista`): gravar o preço pago de cada item e avançar o
   * preço de referência dos produtos precisa acontecer numa transação só, ou
   * uma queda de conexão no meio deixaria metade do histórico gravado.
   */
  async concluir() {
    const lista = get().lista
    if (!lista) return

    const { error } = await supabase.rpc('shop_concluir_lista', { p_list_id: lista.id })
    if (error) throw error

    set({ lista: null, itens: [], carregando: false })
  },

  // -------------------------------------------------------------- itens

  /**
   * Uma chamada só: acha ou cria o produto, congela o preço da compra
   * anterior como referência e insere o item. Ver `shop_adicionar_item` em
   * supabase/02_functions.sql.
   */
  async adicionarItem({
    nome,
    unidade = 'un',
    quantidadeMilli = 1000,
    precoCents = 0,
    emoji = '🛒',
    categoria = 'Outros',
    observacao = '',
  }) {
    const lista = get().lista
    if (!lista) throw new Error('LISTA_INEXISTENTE')

    const { data, error } = await supabase.rpc('shop_adicionar_item', {
      p_list_id: lista.id,
      p_name: nome,
      p_unit: unidade,
      p_quantity_milli: quantidadeMilli,
      p_unit_price_cents: precoCents,
      p_emoji: emoji,
      p_category: categoria,
      p_note: observacao,
    })

    if (error) throw error

    set({ itens: [...get().itens, data] })
    return data
  },

  async atualizarItem(id, campos) {
    const anteriores = get().itens
    set({ itens: anteriores.map((i) => (i.id === id ? { ...i, ...campos } : i)) })

    const { data, error } = await supabase
      .from('shop_items')
      .update(campos)
      .eq('id', id)
      .select(CAMPOS_ITEM)
      .single()

    if (error) {
      set({ itens: anteriores })
      throw error
    }

    set({ itens: get().itens.map((i) => (i.id === id ? data : i)) })
    return data
  },

  /**
   * Marcar item é o gesto mais repetido do app, feito com uma mão e o carrinho
   * na outra. Por isso é otimista: a interface responde no toque e desfaz
   * sozinha se o banco recusar.
   */
  async alternarMarcado(id) {
    const item = get().itens.find((i) => i.id === id)
    if (!item) return
    return get().atualizarItem(id, { checked: !item.checked })
  },

  async removerItem(id) {
    const anteriores = get().itens
    set({ itens: anteriores.filter((i) => i.id !== id) })

    const { error } = await supabase.from('shop_items').delete().eq('id', id)
    if (error) {
      set({ itens: anteriores })
      throw error
    }
  },

  /**
   * Recria um item apagado — é o "Desfazer" do toast.
   *
   * Copia `reference_price_cents` do original em vez de deixar o banco
   * recalcular. Sem isso, desfazer uma exclusão perderia a comparação de
   * preço do item, e ele voltaria como se fosse a primeira compra.
   *
   * O id é novo, porque a linha antiga não existe mais. Isso é aceitável: nada
   * no app guarda referência a um item específico entre telas.
   */
  async restaurarItem(item) {
    const { data, error } = await supabase
      .from('shop_items')
      .insert({
        list_id: item.list_id,
        product_id: item.product_id,
        name: item.name,
        unit: item.unit,
        quantity_milli: item.quantity_milli,
        unit_price_cents: item.unit_price_cents,
        reference_price_cents: item.reference_price_cents,
        checked: item.checked,
        note: item.note,
      })
      .select(CAMPOS_ITEM)
      .single()

    if (error) throw error

    set({ itens: [...get().itens, data] })
    return data
  },

  /**
   * Apaga uma compra inteira. Os itens vão junto pelo `on delete cascade` da
   * chave estrangeira — não precisamos apagá-los aqui.
   *
   * O histórico de preços SOBREVIVE: `shop_price_history.list_id` é
   * `on delete set null`, de propósito. Você pagou aquele preço; apagar a
   * lista não desfaz o fato, e perder o histórico junto destruiria a
   * comparação de todas as compras futuras.
   */
  async removerLista(id) {
    const { error } = await supabase.from('shop_lists').delete().eq('id', id)
    if (error) throw error

    // Se a apagada era a que estava aberta na tela, volta para o estado
    // "sem compra" em vez de deixar uma lista fantasma no painel.
    if (get().lista?.id === id) set({ lista: null, itens: [] })
  },

  // ------------------------------------------------------------- derivados
  //
  // Ficam como funções e não como estado guardado: valor duplicado no store é
  // valor que uma hora sai de sincronia com a lista de itens.

  /** Tudo que está na lista, marcado ou não. */
  totalPrevisto: () => somarItens(get().itens),

  /** Só o que já foi para o carrinho. */
  totalCarrinho: () =>
    somarItens(get().itens.filter((i) => i.checked)),

  /** Orçamento − previsto. Negativo significa que estourou. */
  saldo() {
    const lista = get().lista
    return (lista?.budget_cents ?? 0) - somarItens(get().itens)
  },

  /** Itens que ainda faltam pegar. */
  pendentes: () => get().itens.filter((i) => !i.checked),

  totalDoItem: (item) => totalItem(item.quantity_milli, item.unit_price_cents),
}))
