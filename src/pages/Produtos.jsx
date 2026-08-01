import { useMemo, useState } from 'react'
import { Cabecalho } from '../components/AppShell'
import {
  Botao,
  Cartao,
  Entrada,
  Esqueleto,
  Etiqueta,
  Folha,
  Vazio,
} from '../components/ui'
import { Icone } from '../components/Icone'
import { formatBRL } from '../lib/money'
import { rotuloUnidade } from '../lib/quantidade'
import { haQuantoTempo, rotuloDataCompleta } from '../lib/dates'
import { compararPreco, corComparacao, resumoHistorico, setaComparacao } from '../lib/precos'
import { mensagemDeErro } from '../lib/supabase'
import { useProdutos } from '../hooks/useProdutos'
import { useHistorico } from '../hooks/useHistorico'
import { useCompra } from '../store/compraStore'
import { useUI } from '../store/uiStore'

/**
 * O catálogo de ingredientes — a "lista de produtos" que se constrói sozinha
 * conforme a pessoa compra, com o preço da última vez em cada um.
 */
export function Produtos() {
  const { produtos, carregando, recarregar } = useProdutos()
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState(null)

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return produtos
    return produtos.filter((p) => p.name.toLowerCase().includes(termo))
  }, [produtos, busca])

  return (
    <>
      <Cabecalho
        titulo="Meus produtos"
        subtitulo={
          produtos.length === 1 ? '1 produto' : `${produtos.length} produtos`
        }
      >
        <div className="relative pb-3">
          <Icone
            nome="busca"
            tamanho={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Entrada
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto"
            className="pl-10"
            type="search"
          />
        </div>
      </Cabecalho>

      <div className="p-4">
        {carregando ? (
          <div className="space-y-2">
            <Esqueleto className="h-16 w-full" />
            <Esqueleto className="h-16 w-full" />
            <Esqueleto className="h-16 w-full" />
          </div>
        ) : filtrados.length === 0 ? (
          <Vazio
            icone="etiqueta"
            titulo={busca ? 'Nada encontrado' : 'Nenhum produto ainda'}
            mensagem={
              busca
                ? 'Tente outro nome.'
                : 'Os produtos entram aqui sozinhos conforme você adiciona itens às compras.'
            }
          />
        ) : (
          <Cartao className="overflow-hidden p-0">
            <ul>
              {filtrados.map((produto) => (
                <LinhaProduto
                  key={produto.id}
                  produto={produto}
                  aoAbrir={() => setAberto(produto)}
                />
              ))}
            </ul>
          </Cartao>
        )}
      </div>

      {aberto && (
        <FolhaProduto
          produto={aberto}
          aoFechar={() => setAberto(null)}
          aoMudar={recarregar}
        />
      )}
    </>
  )
}

function LinhaProduto({ produto, aoAbrir }) {
  const semPreco = !produto.last_price_cents

  return (
    <li>
      <button
        onClick={aoAbrir}
        className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left
          transition-colors last:border-0 active:bg-slate-50 dark:border-slate-800
          dark:active:bg-slate-800/50"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{produto.name}</p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {semPreco
              ? 'Sem preço registrado'
              : `${haQuantoTempo(produto.last_purchase_at)} · por ${rotuloUnidade(produto.unit)}`}
          </p>
        </div>

        {!semPreco && (
          <span className="tabular shrink-0 font-semibold text-slate-700 dark:text-slate-200">
            {formatBRL(produto.last_price_cents)}
          </span>
        )}
        <Icone nome="direita" tamanho={16} className="shrink-0 text-slate-300 dark:text-slate-600" />
      </button>
    </li>
  )
}

/**
 * Detalhe do produto: o histórico de preços que justifica o app guardar tudo.
 *
 * A variação de cada compra é calculada contra a compra IMEDIATAMENTE anterior
 * na própria lista — não contra a mais recente. É assim que se lê "de R$ 12
 * para R$ 14" em cada degrau, em vez de comparar tudo com o preço de hoje.
 */
function FolhaProduto({ produto, aoFechar, aoMudar }) {
  const { historico, carregando } = useHistorico(produto.id)
  const lista = useCompra((s) => s.lista)
  const adicionarItem = useCompra((s) => s.adicionarItem)
  const mostrarToast = useUI((s) => s.mostrarToast)
  const [adicionando, setAdicionando] = useState(false)

  const resumo = resumoHistorico(historico)

  async function adicionar() {
    setAdicionando(true)
    try {
      await adicionarItem({
        nome: produto.name,
        unidade: produto.unit,
        quantidadeMilli: 1000,
        precoCents: produto.last_price_cents ?? 0,
      })
      mostrarToast(`${produto.name} adicionado à compra.`, 'sucesso')
      aoFechar()
      aoMudar?.()
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    } finally {
      setAdicionando(false)
    }
  }

  return (
    <Folha
      aberta
      aoFechar={aoFechar}
      titulo={produto.name}
      rodape={
        lista ? (
          <Botao className="w-full" tamanho="lg" onClick={adicionar} carregando={adicionando} icone="mais">
            Adicionar à compra
          </Botao>
        ) : null
      }
    >
      {carregando ? (
        <Esqueleto className="h-32 w-full" />
      ) : !resumo ? (
        <Vazio
          icone="etiqueta"
          titulo="Sem histórico ainda"
          mensagem="O preço deste produto entra aqui quando você concluir uma compra com ele marcado."
        />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Estatistica rotulo="Menor" valor={resumo.menor} destaque="verde" />
            <Estatistica rotulo="Média" valor={resumo.media} />
            <Estatistica rotulo="Maior" valor={resumo.maior} destaque="vermelho" />
          </div>

          <p className="mt-4 mb-2 px-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
            {resumo.compras === 1 ? '1 compra' : `${resumo.compras} compras`}
          </p>

          <Cartao className="overflow-hidden p-0">
            <ul>
              {historico.map((h, i) => {
                const anterior = historico[i + 1]
                const comp = anterior
                  ? compararPreco(h.unit_price_cents, anterior.unit_price_cents)
                  : null
                const seta = setaComparacao(comp)

                return (
                  <li
                    key={h.id}
                    className="flex items-center gap-3 border-b border-slate-100 px-4 py-3
                      last:border-0 dark:border-slate-800"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{rotuloDataCompleta(h.purchased_at)}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {haQuantoTempo(h.purchased_at)}
                        {h.store && ` · ${h.store}`}
                      </p>
                    </div>

                    {comp && comp.direcao !== 'igual' && (
                      <Etiqueta cor={corComparacao(comp)}>
                        {seta && <Icone nome={seta} tamanho={11} />}
                        {Math.abs(comp.percentual).toString().replace('.', ',')}%
                      </Etiqueta>
                    )}

                    <span className="tabular shrink-0 font-semibold">
                      {formatBRL(h.unit_price_cents)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </Cartao>
        </>
      )}
    </Folha>
  )
}

function Estatistica({ rotulo, valor, destaque }) {
  const cores = {
    verde: 'text-brand-700 dark:text-brand-400',
    vermelho: 'text-rose-600 dark:text-rose-400',
  }
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-900">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {rotulo}
      </p>
      <p className={`tabular mt-0.5 font-semibold ${cores[destaque] ?? ''}`}>{formatBRL(valor)}</p>
    </div>
  )
}
