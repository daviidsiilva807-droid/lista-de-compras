import { useMemo, useState } from 'react'
import {
  Botao,
  Campo,
  CampoQuantidade,
  CampoValor,
  Entrada,
  Folha,
  Segmentado,
} from '../components/ui'
import { Icone } from '../components/Icone'
import { formatBRL, totalItem } from '../lib/money'
import { UNIDADES } from '../lib/quantidade'
import { compararPreco, corComparacao, setaComparacao, textoComparacao } from '../lib/precos'
import { haQuantoTempo } from '../lib/dates'
import { mensagemDeErro } from '../lib/supabase'
import { filtrarProdutos, useProdutos } from '../hooks/useProdutos'
import { useCompra } from '../store/compraStore'
import { useUI } from '../store/uiStore'

const OPCOES_UNIDADE = UNIDADES.map((u) => ({ valor: u.valor, rotulo: u.rotulo }))

/**
 * Folha de adicionar/editar item.
 *
 * A ordem dos campos segue o gesto real no mercado: a pessoa pega o produto,
 * olha a etiqueta e digita o preço. Nome → quantidade → preço.
 */
export function FormItem() {
  const item = useUI((s) => s.formItem)
  const fechar = useUI((s) => s.fecharForm)
  const mostrarToast = useUI((s) => s.mostrarToast)
  const adicionarItem = useCompra((s) => s.adicionarItem)
  const atualizarItem = useCompra((s) => s.atualizarItem)
  const removerItem = useCompra((s) => s.removerItem)
  const { produtos } = useProdutos()

  const editando = Boolean(item?.id)

  const [nome, setNome] = useState(item?.name ?? '')
  const [unidade, setUnidade] = useState(item?.unit ?? 'un')
  const [quantidade, setQuantidade] = useState(item?.quantity_milli ?? 1000)
  const [preco, setPreco] = useState(item?.unit_price_cents ?? 0)
  const [observacao, setObservacao] = useState(item?.note ?? '')
  const [salvando, setSalvando] = useState(false)

  /**
   * Preço da última compra, contra o qual comparamos.
   *
   * Ao EDITAR, usamos o `reference_price_cents` que já está gravado no item —
   * ele foi congelado quando o item entrou e é a resposta certa. Ao criar um
   * item novo, o produto ainda não foi escolhido no banco, então olhamos o
   * catálogo em memória pelo nome digitado.
   */
  const referencia = useMemo(() => {
    if (editando) return item.reference_price_cents ?? null
    const alvo = nome.trim().toLowerCase()
    if (!alvo) return null
    const produto = produtos.find((p) => p.name.toLowerCase() === alvo)
    return produto?.last_price_cents ?? null
  }, [editando, item, nome, produtos])

  const produtoConhecido = useMemo(() => {
    const alvo = nome.trim().toLowerCase()
    if (!alvo) return null
    return produtos.find((p) => p.name.toLowerCase() === alvo) ?? null
  }, [nome, produtos])

  const sugestoes = useMemo(
    // Sem sugestões enquanto edita: o produto já está definido, e a lista
    // aparecendo por baixo do campo só atrapalharia a correção de um typo.
    () => (editando ? [] : filtrarProdutos(produtos, nome)),
    [editando, produtos, nome]
  )

  const comparacao = compararPreco(preco, referencia)
  const total = totalItem(quantidade, preco)

  /**
   * Ao escolher um produto conhecido, já preenche a unidade e o preço da
   * última vez. É o que transforma a segunda compra numa sequência de toques
   * em vez de digitação — e o preço vem preenchido justamente para a pessoa
   * corrigir se mudou, que é quando a comparação aparece.
   */
  function escolherProduto(produto) {
    setNome(produto.name)
    setUnidade(produto.unit)
    if (produto.last_price_cents) setPreco(produto.last_price_cents)
  }

  async function salvar() {
    const limpo = nome.trim()
    if (!limpo) return

    setSalvando(true)
    try {
      if (editando) {
        await atualizarItem(item.id, {
          name: limpo,
          unit: unidade,
          quantity_milli: quantidade,
          unit_price_cents: preco,
          note: observacao.trim(),
        })
      } else {
        await adicionarItem({
          nome: limpo,
          unidade,
          quantidadeMilli: quantidade,
          precoCents: preco,
          observacao: observacao.trim(),
        })
      }
      fechar()
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function remover() {
    try {
      await removerItem(item.id)
      fechar()
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    }
  }

  return (
    <Folha
      aberta
      aoFechar={fechar}
      titulo={editando ? 'Editar item' : 'Adicionar produto'}
      rodape={
        <div className="flex gap-2">
          {editando && (
            <Botao variante="secundario" icone="lixeira" onClick={remover} aria-label="Remover">
              Remover
            </Botao>
          )}
          <Botao
            className="flex-1"
            tamanho="lg"
            onClick={salvar}
            carregando={salvando}
            disabled={!nome.trim()}
          >
            {editando ? 'Salvar' : 'Adicionar'}
            {total > 0 && ` · ${formatBRL(total)}`}
          </Botao>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <Campo rotulo="Produto">
            <Entrada
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Café, arroz, tomate…"
              autoFocus={!editando}
              autoComplete="off"
              maxLength={80}
            />
          </Campo>

          {sugestoes.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {sugestoes.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => escolherProduto(p)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white
                      px-2.5 py-1.5 text-sm transition-colors active:bg-slate-100
                      dark:border-slate-700 dark:bg-slate-900 dark:active:bg-slate-800"
                  >
                    <span className="truncate">{p.name}</span>
                    {p.last_price_cents > 0 && (
                      <span className="tabular text-xs text-slate-500 dark:text-slate-400">
                        {formatBRL(p.last_price_cents)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Campo rotulo="Unidade">
          <Segmentado opcoes={OPCOES_UNIDADE} valor={unidade} aoMudar={setUnidade} />
        </Campo>

        <Campo rotulo="Quantidade">
          <CampoQuantidade valor={quantidade} unidade={unidade} aoMudar={setQuantidade} />
        </Campo>

        <Campo
          rotulo={`Preço por ${OPCOES_UNIDADE.find((u) => u.valor === unidade)?.rotulo ?? 'un'}`}
          dica={
            preco > 0 && quantidade !== 1000
              ? `Total do item: ${formatBRL(total)}`
              : 'Deixe zerado se ainda não sabe o preço.'
          }
        >
          <CampoValor valor={preco} aoMudar={setPreco} />
        </Campo>

        {/* O bloco que dá sentido ao histórico: quanto custava da última vez e
            quanto mudou. Só aparece quando há uma compra anterior — inventar
            uma variação sem referência seria pior do que não dizer nada. */}
        {comparacao && (
          <div
            className={`flex items-start gap-2 rounded-xl p-3 text-sm ${corComparacao(comparacao)}`}
          >
            {setaComparacao(comparacao) && (
              <Icone nome={setaComparacao(comparacao)} tamanho={18} className="mt-0.5 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-semibold">{textoComparacao(comparacao)}</p>
              <p className="mt-0.5 text-xs opacity-80">
                Da última vez: {formatBRL(comparacao.referencia)}
                {produtoConhecido?.last_purchase_at &&
                  ` · ${haQuantoTempo(produtoConhecido.last_purchase_at)}`}
              </p>
            </div>
          </div>
        )}

        {!comparacao && produtoConhecido && !produtoConhecido.last_price_cents && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Primeira vez que você registra o preço deste produto. A partir da próxima compra, o app
            mostra se ele subiu ou desceu.
          </p>
        )}

        <Campo rotulo="Observação (opcional)">
          <Entrada
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Marca, promoção, tamanho…"
            maxLength={120}
          />
        </Campo>
      </div>
    </Folha>
  )
}
