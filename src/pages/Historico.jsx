import { useState } from 'react'
import { Cabecalho } from '../components/AppShell'
import { Botao, Cartao, Confirmacao, Esqueleto, Etiqueta, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { formatBRL } from '../lib/money'
import { rotuloDataCompleta } from '../lib/dates'
import { mensagemDeErro, supabase } from '../lib/supabase'
import { useComprasAnteriores } from '../hooks/useHistorico'
import { useCompra } from '../store/compraStore'
import { useUI } from '../store/uiStore'

/** As compras já concluídas, com o que sobrou (ou faltou) do orçamento. */
export function Historico() {
  const { listas, carregando } = useComprasAnteriores()
  const listaAberta = useCompra((s) => s.lista)
  const carregarCompra = useCompra((s) => s.carregar)
  const mostrarToast = useUI((s) => s.mostrarToast)
  const [repetindo, setRepetindo] = useState(null)

  async function repetir(lista) {
    try {
      const { error } = await supabase.rpc('shop_repetir_lista', { p_list_id: lista.id })
      if (error) throw error
      await carregarCompra()
      mostrarToast('Nova compra criada com os mesmos produtos.', 'sucesso')
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    }
  }

  return (
    <>
      <Cabecalho titulo="Histórico" subtitulo="Suas compras concluídas" />

      <div className="p-4">
        {carregando ? (
          <div className="space-y-2">
            <Esqueleto className="h-24 w-full" />
            <Esqueleto className="h-24 w-full" />
          </div>
        ) : listas.length === 0 ? (
          <Vazio
            icone="historico"
            titulo="Nenhuma compra concluída"
            mensagem="Ao concluir uma compra, ela aparece aqui e os preços entram no histórico dos produtos."
          />
        ) : (
          <ul className="space-y-3">
            {listas.map((lista) => (
              <li key={lista.id}>
                <CartaoCompra
                  lista={lista}
                  podeRepetir={!listaAberta}
                  aoRepetir={() => setRepetindo(lista)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Confirmacao
        aberta={Boolean(repetindo)}
        titulo="Repetir esta compra?"
        mensagem="Uma compra nova será criada com os mesmos produtos, já com o preço mais recente de cada um."
        textoConfirmar="Repetir"
        aoConfirmar={() => repetir(repetindo)}
        aoFechar={() => setRepetindo(null)}
      />
    </>
  )
}

function CartaoCompra({ lista, podeRepetir, aoRepetir }) {
  const total = lista.totais?.total_cents ?? 0
  const itens = lista.totais?.itens ?? 0
  const sobra = lista.budget_cents - total
  // Sem orçamento definido não há sobra a mostrar: "sobrou R$ 0,00" seria
  // afirmar algo que a pessoa nunca disse.
  const temOrcamento = lista.budget_cents > 0

  return (
    <Cartao>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{lista.name}</p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {rotuloDataCompleta(lista.purchased_at)}
            {lista.store && ` · ${lista.store}`}
          </p>
        </div>
        <span className="tabular shrink-0 text-lg font-bold">{formatBRL(total)}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Etiqueta>{itens === 1 ? '1 item' : `${itens} itens`}</Etiqueta>

        {temOrcamento && (
          <Etiqueta cor={sobra >= 0 ? 'verde' : 'vermelho'}>
            {sobra >= 0 ? 'Sobrou ' : 'Passou '}
            {formatBRL(Math.abs(sobra))}
          </Etiqueta>
        )}

        {podeRepetir && (
          <Botao
            variante="fantasma"
            tamanho="sm"
            icone="repetir"
            className="ml-auto"
            onClick={aoRepetir}
          >
            Repetir
          </Botao>
        )}
      </div>

      {temOrcamento && (
        <p className="mt-2 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <Icone nome="carteira" tamanho={13} />
          Orçamento de {formatBRL(lista.budget_cents)}
        </p>
      )}
    </Cartao>
  )
}
