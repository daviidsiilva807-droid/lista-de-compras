import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Cabecalho } from '../components/AppShell'
import { Botao, Cartao, Confirmacao } from '../components/ui'
import { Icone } from '../components/Icone'
import { useAuth } from '../store/authStore'
import { useUI } from '../store/uiStore'

export function Mais() {
  const perfil = useAuth((s) => s.perfil)
  const sessao = useAuth((s) => s.sessao)
  const sair = useAuth((s) => s.sair)
  const tema = useUI((s) => s.tema)
  const alternarTema = useUI((s) => s.alternarTema)
  const [confirmandoSaida, setConfirmandoSaida] = useState(false)

  return (
    <>
      <Cabecalho titulo="Mais" />

      <div className="space-y-4 p-4">
        <Cartao className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-2xl dark:bg-slate-800">
            {perfil?.emoji ?? '🙂'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{perfil?.display_name ?? 'Você'}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {perfil?.email ?? sessao?.user?.email}
            </p>
          </div>
          <Link
            to="/mais/perfil"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400
              active:bg-slate-100 dark:active:bg-slate-800"
            aria-label="Editar perfil"
          >
            <Icone nome="direita" tamanho={18} />
          </Link>
        </Cartao>

        <Cartao className="p-0">
          <button
            onClick={alternarTema}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
          >
            <Icone nome={tema === 'escuro' ? 'lua' : 'sol'} tamanho={20} className="text-slate-500" />
            <span className="flex-1 font-medium">Tema</span>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {tema === 'escuro' ? 'Escuro' : 'Claro'}
            </span>
          </button>
        </Cartao>

        <Cartao>
          <p className="text-sm font-semibold">Como o histórico de preços funciona</p>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Ao <strong>concluir</strong> uma compra, o preço de cada item marcado é guardado. Na
            compra seguinte, ao adicionar o mesmo produto, o app mostra se ele ficou mais caro ou
            mais barato — e de quanto foi a diferença.
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Item que não é marcado como pego não entra no histórico: ninguém pagou por ele.
          </p>
        </Cartao>

        <Botao
          variante="contorno"
          icone="sair"
          className="w-full"
          onClick={() => setConfirmandoSaida(true)}
        >
          Sair da conta
        </Botao>

        <p className="pb-4 text-center text-xs text-slate-400 dark:text-slate-600">
          Listas de Compras · versão 1.0
        </p>
      </div>

      <Confirmacao
        aberta={confirmandoSaida}
        titulo="Sair da conta?"
        mensagem="Seus dados continuam salvos na nuvem."
        textoConfirmar="Sair"
        perigo
        aoConfirmar={sair}
        aoFechar={() => setConfirmandoSaida(false)}
      />
    </>
  )
}
