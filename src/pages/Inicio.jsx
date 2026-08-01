import { useEffect, useState } from 'react'
import { PainelOrcamento } from '../components/PainelOrcamento'
import { ItemCompra } from '../components/ItemCompra'
import {
  Aviso,
  Botao,
  BotaoIcone,
  Campo,
  CampoValor,
  Cartao,
  Confirmacao,
  Entrada,
  Esqueleto,
  Folha,
  TituloSecao,
  Vazio,
} from '../components/ui'
import { Icone } from '../components/Icone'
import { formatBRL, somarItens } from '../lib/money'
import { rotuloDia } from '../lib/dates'
import { mensagemDeErro } from '../lib/supabase'
import { assinarTabela } from '../lib/realtime'
import { useAuth } from '../store/authStore'
import { useCompra } from '../store/compraStore'
import { useUI } from '../store/uiStore'

export function Inicio() {
  const uid = useAuth((s) => s.sessao?.user?.id)
  const lista = useCompra((s) => s.lista)
  const itens = useCompra((s) => s.itens)
  const carregando = useCompra((s) => s.carregando)
  const recarregarItens = useCompra((s) => s.recarregarItens)
  const alternarMarcado = useCompra((s) => s.alternarMarcado)
  const concluir = useCompra((s) => s.concluir)
  const removerItem = useCompra((s) => s.removerItem)
  const restaurarItem = useCompra((s) => s.restaurarItem)
  const removerLista = useCompra((s) => s.removerLista)
  const abrirForm = useUI((s) => s.abrirForm)
  const mostrarToast = useUI((s) => s.mostrarToast)

  const [editandoOrcamento, setEditandoOrcamento] = useState(false)
  const [confirmandoConclusao, setConfirmandoConclusao] = useState(false)
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false)

  /**
   * Realtime: a lista se atualiza no celular de quem ficou em casa enquanto a
   * outra pessoa marca os itens no mercado. Recarrega tudo em vez de aplicar o
   * evento recebido — a lista tem dezenas de linhas, não milhares, e mesclar
   * eventos à mão é onde nascem os itens fantasma.
   */
  useEffect(() => {
    if (!uid || !lista) return
    return assinarTabela({
      tabela: 'shop_items',
      coluna: 'list_id',
      valor: lista.id,
      aoMudar: recarregarItens,
    })
  }, [uid, lista, recarregarItens])

  if (carregando) return <Carregando />
  if (!lista) return <SemCompra />

  const gasto = somarItens(itens)
  const carrinho = somarItens(itens.filter((i) => i.checked))

  const pendentes = itens.filter((i) => !i.checked)
  const marcados = itens.filter((i) => i.checked)
  const semPreco = itens.filter((i) => i.unit_price_cents === 0).length

  async function aoConcluir() {
    try {
      await concluir()
      mostrarToast('Compra concluída. Os preços foram guardados.', 'sucesso')
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    }
  }

  async function aoAlternar(id) {
    try {
      await alternarMarcado(id)
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    }
  }

  async function aoRemoverItem(item) {
    try {
      await removerItem(item.id)
      mostrarToast(`${item.name} removido.`, 'info', {
        rotulo: 'Desfazer',
        aoClicar: async () => {
          try {
            await restaurarItem(item)
          } catch (erro) {
            mostrarToast(mensagemDeErro(erro), 'erro')
          }
        },
      })
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    }
  }

  async function aoDescartar() {
    try {
      await removerLista(lista.id)
      mostrarToast('Compra descartada.', 'info')
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    }
  }

  return (
    <>
      <header className="bg-brand-600 px-4 pt-safe dark:bg-brand-700">
        <div className="flex min-h-14 items-center justify-between gap-2 py-2 text-white">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold">{lista.name}</h1>
            <p className="truncate text-xs text-white/70">
              {rotuloDia(lista.purchased_at)}
              {lista.store && ` · ${lista.store}`}
            </p>
          </div>
          <BotaoIcone
            nome="lixeira"
            rotulo="Descartar compra"
            onClick={() => setConfirmandoDescarte(true)}
            className="text-white/80 hover:bg-white/20 active:bg-white/30 dark:text-white/80 dark:hover:bg-white/20"
          />
          {itens.length > 0 && (
            <BotaoIcone
              nome="check"
              rotulo="Concluir compra"
              onClick={() => setConfirmandoConclusao(true)}
              className="text-white hover:bg-white/20 active:bg-white/30 dark:text-white dark:hover:bg-white/20"
            />
          )}
        </div>
      </header>

      <PainelOrcamento
        orcamento={lista.budget_cents}
        gasto={gasto}
        carrinho={carrinho}
        aoTocarOrcamento={() => setEditandoOrcamento(true)}
      />

      <div className="p-4">
        {lista.budget_cents === 0 && (
          <Aviso tipo="info" className="mb-4">
            Defina o valor disponível para esta compra e cada item vai descontando dele.{' '}
            <button onClick={() => setEditandoOrcamento(true)} className="font-semibold underline">
              Definir agora
            </button>
          </Aviso>
        )}

        {semPreco > 0 && (
          <Aviso tipo="alerta" className="mb-4">
            {semPreco === 1
              ? '1 item está sem preço e não entra na conta.'
              : `${semPreco} itens estão sem preço e não entram na conta.`}
          </Aviso>
        )}

        {itens.length === 0 ? (
          <Vazio
            icone="carrinho"
            titulo="Lista vazia"
            mensagem="Adicione o primeiro produto e veja o valor sair do total disponível."
            acao={
              <Botao icone="mais" onClick={() => abrirForm({})}>
                Adicionar produto
              </Botao>
            }
          />
        ) : (
          <>
            <TituloSecao
              acao={
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {marcados.length} de {itens.length}
                </span>
              }
            >
              Para pegar
            </TituloSecao>

            <Cartao className="mb-4 overflow-hidden p-0">
              {pendentes.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tudo pego. É só fechar a compra. 🎉
                </p>
              ) : (
                <ul>
                  {pendentes.map((item) => (
                    <ItemCompra
                      key={item.id}
                      item={item}
                      aoAlternar={aoAlternar}
                      aoEditar={abrirForm}
                      aoRemover={aoRemoverItem}
                    />
                  ))}
                </ul>
              )}
            </Cartao>

            {marcados.length > 0 && (
              <>
                <TituloSecao
                  acao={
                    <span className="tabular text-xs font-semibold text-brand-700 dark:text-brand-400">
                      {formatBRL(carrinho)}
                    </span>
                  }
                >
                  No carrinho
                </TituloSecao>
                <Cartao className="mb-4 overflow-hidden p-0">
                  <ul>
                    {marcados.map((item) => (
                      <ItemCompra
                        key={item.id}
                        item={item}
                        aoAlternar={aoAlternar}
                        aoEditar={abrirForm}
                        aoRemover={aoRemoverItem}
                      />
                    ))}
                  </ul>
                </Cartao>
              </>
            )}

            <Botao
              variante="contorno"
              icone="check"
              className="w-full"
              onClick={() => setConfirmandoConclusao(true)}
            >
              Concluir compra
            </Botao>
          </>
        )}
      </div>

      <FolhaOrcamento
        aberta={editandoOrcamento}
        aoFechar={() => setEditandoOrcamento(false)}
        lista={lista}
      />

      <Confirmacao
        aberta={confirmandoConclusao}
        titulo="Concluir esta compra?"
        mensagem={
          marcados.length === itens.length
            ? 'Os preços dos itens marcados entram no histórico e servem de comparação na próxima compra.'
            : `${itens.length - marcados.length} ${
                itens.length - marcados.length === 1
                  ? 'item não foi marcado e ficará de fora'
                  : 'itens não foram marcados e ficarão de fora'
              } do histórico de preços.`
        }
        textoConfirmar="Concluir"
        aoConfirmar={aoConcluir}
        aoFechar={() => setConfirmandoConclusao(false)}
      />

      {/* Descartar apaga tudo de uma vez e não tem desfazer — por isso pede
          confirmação, ao contrário da lixeira de cada item. */}
      <Confirmacao
        aberta={confirmandoDescarte}
        titulo="Descartar esta compra?"
        mensagem={
          itens.length === 0
            ? 'A compra será apagada.'
            : `Os ${itens.length} ${
                itens.length === 1 ? 'item será apagado' : 'itens serão apagados'
              } junto. Os preços que você já registrou em compras anteriores não são afetados.`
        }
        textoConfirmar="Descartar"
        perigo
        aoConfirmar={aoDescartar}
        aoFechar={() => setConfirmandoDescarte(false)}
      />
    </>
  )
}

// ------------------------------------------------------- editar orçamento

function FolhaOrcamento({ aberta, aoFechar, lista }) {
  const definirOrcamento = useCompra((s) => s.definirOrcamento)
  const mostrarToast = useUI((s) => s.mostrarToast)
  const [valor, setValor] = useState(lista.budget_cents)
  const [salvando, setSalvando] = useState(false)

  // Reabre sempre com o valor atual: sem isto, editar, cancelar e reabrir
  // mostraria o número descartado.
  useEffect(() => {
    if (aberta) setValor(lista.budget_cents)
  }, [aberta, lista.budget_cents])

  async function salvar() {
    setSalvando(true)
    try {
      await definirOrcamento(valor)
      aoFechar()
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Valor disponível"
      rodape={
        <Botao className="w-full" tamanho="lg" onClick={salvar} carregando={salvando}>
          Salvar
        </Botao>
      }
    >
      <Campo
        rotulo="Quanto você tem para esta compra"
        dica="Cada item adicionado vai sendo descontado deste valor."
      >
        <CampoValor valor={valor} aoMudar={setValor} autoFocus />
      </Campo>
    </Folha>
  )
}

// ------------------------------------------------------- estados da tela

function Carregando() {
  return (
    <div className="p-4">
      <Esqueleto className="h-48 w-full" />
      <Esqueleto className="mt-4 h-16 w-full" />
      <Esqueleto className="mt-2 h-16 w-full" />
    </div>
  )
}

/**
 * Sem compra aberta. Em vez de uma tela vazia com um botão, já pedimos o
 * orçamento aqui: é o primeiro número do app e o que faz o painel principal
 * significar alguma coisa.
 */
function SemCompra() {
  const criarLista = useCompra((s) => s.criarLista)
  const mostrarToast = useUI((s) => s.mostrarToast)
  const [nome, setNome] = useState('Compra do mês')
  const [orcamento, setOrcamento] = useState(0)
  const [mercado, setMercado] = useState('')
  const [criando, setCriando] = useState(false)

  async function criar() {
    setCriando(true)
    try {
      await criarLista({ nome, orcamentoCents: orcamento, mercado })
      mostrarToast('Boa compra!', 'sucesso')
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    } finally {
      setCriando(false)
    }
  }

  return (
    <div className="px-4 pt-safe">
      <div className="flex flex-col items-center py-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white">
          <Icone nome="carrinho" tamanho={30} />
        </div>
        <h1 className="mt-4 text-xl font-bold">Nova compra</h1>
        <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
          Diga quanto você tem disponível e vá adicionando os produtos.
        </p>
      </div>

      <div className="space-y-4">
        <Campo rotulo="Valor disponível" dica="Dá para mudar depois, a qualquer momento.">
          <CampoValor valor={orcamento} aoMudar={setOrcamento} />
        </Campo>

        <Campo rotulo="Nome da compra">
          <Entrada
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Compra do mês"
            maxLength={60}
          />
        </Campo>

        <Campo rotulo="Mercado (opcional)">
          <Entrada
            value={mercado}
            onChange={(e) => setMercado(e.target.value)}
            placeholder="Onde você vai comprar"
            maxLength={60}
          />
        </Campo>

        <Botao
          className="w-full"
          tamanho="lg"
          onClick={criar}
          carregando={criando}
          disabled={!nome.trim()}
        >
          Começar compra
        </Botao>
      </div>
    </div>
  )
}
