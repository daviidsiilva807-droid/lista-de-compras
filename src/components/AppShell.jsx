import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icone } from './Icone'
import { BotaoIcone } from './ui'
import { Toast } from './Toast'
import { DicaInstalar } from './DicaInstalar'
import { FormItem } from '../pages/FormItem'
import { useUI } from '../store/uiStore'
import { useCompra } from '../store/compraStore'

const ABAS = [
  { para: '/', icone: 'carrinho', rotulo: 'Compra' },
  { para: '/produtos', icone: 'etiqueta', rotulo: 'Produtos' },
  null, // espaço do botão flutuante
  { para: '/historico', icone: 'historico', rotulo: 'Histórico' },
  { para: '/mais', icone: 'menu', rotulo: 'Mais' },
]

export function AppShell() {
  const abrirForm = useUI((s) => s.abrirForm)
  const formItem = useUI((s) => s.formItem)
  const lista = useCompra((s) => s.lista)
  const { pathname } = useLocation()

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950">
      {/* pb-32 reserva a altura da barra inferior + o botão flutuante, para o
          último item da lista nunca ficar escondido atrás deles. */}
      <main className="mx-auto max-w-lg pb-32">
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90
          backdrop-blur-lg dark:border-slate-800 dark:bg-slate-900/90"
        aria-label="Navegação principal"
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-2">
          {ABAS.map((aba) =>
            aba ? (
              <NavLink
                key={aba.para}
                to={aba.para}
                end={aba.para === '/'}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium
                   transition-colors ${
                     isActive
                       ? 'text-brand-600 dark:text-brand-400'
                       : 'text-slate-500 dark:text-slate-400'
                   }`
                }
              >
                <Icone nome={aba.icone} tamanho={22} />
                {aba.rotulo}
              </NavLink>
            ) : (
              // Espaçador: o botão flutuante ocupa este lugar visualmente.
              <div key="fab" className="w-16 shrink-0" aria-hidden="true" />
            )
          )}
        </div>
        <div className="h-safe-bottom" />
      </nav>

      {/* Sem compra aberta não há onde colocar item — o botão sumiria de
          qualquer jeito ao ser tocado, então é melhor não estar lá. */}
      {lista && (
        <button
          onClick={() => abrirForm({})}
          aria-label="Adicionar item"
          className="fixed bottom-7 left-1/2 z-40 flex h-16 w-16 -translate-x-1/2 items-center
            justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/40
            transition-transform active:scale-95 mb-safe"
        >
          <Icone nome="mais" tamanho={28} />
        </button>
      )}

      {formItem && <FormItem />}
      {/* A dica de instalação só faz sentido na tela principal. */}
      {pathname === '/' && <DicaInstalar />}
      <Toast />
    </div>
  )
}

/** Cabeçalho das subtelas, com botão de voltar. */
export function CabecalhoVoltar({ titulo, subtitulo, acao }) {
  const navegar = useNavigate()
  return (
    <header
      className="sticky top-0 z-20 flex min-h-14 items-center gap-1 border-b border-slate-200
        bg-white/90 px-2 pt-safe backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/90"
    >
      <BotaoIcone nome="esquerda" rotulo="Voltar" onClick={() => navegar(-1)} />
      <div className="min-w-0 flex-1 py-2">
        <h1 className="truncate text-lg font-bold">{titulo}</h1>
        {subtitulo && (
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitulo}</p>
        )}
      </div>
      {acao}
    </header>
  )
}

/** Cabeçalho padrão das telas principais. */
export function Cabecalho({ titulo, subtitulo, acao, children }) {
  return (
    <header
      className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 pt-safe
        backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/90"
    >
      <div className="flex min-h-14 items-center justify-between gap-2 py-2">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">{titulo}</h1>
          {subtitulo && (
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitulo}</p>
          )}
        </div>
        {acao}
      </div>
      {children}
    </header>
  )
}
