import { Component } from 'react'

/**
 * Um erro de renderização derruba a árvore inteira do React e a página fica
 * EM BRANCO, sem nenhuma mensagem — no celular, no meio do mercado, isso
 * parece que o app simplesmente sumiu.
 *
 * Precisa ser classe: só componentes de classe têm `componentDidCatch`. Não há
 * equivalente em hooks até hoje.
 */
export class LimiteDeErro extends Component {
  state = { erro: null }

  static getDerivedStateFromError(erro) {
    return { erro }
  }

  componentDidCatch(erro, info) {
    // Sem servidor de log neste app; o console é onde a informação fica
    // acessível quando alguém for investigar.
    console.error('Erro na interface:', erro, info)
  }

  render() {
    if (!this.state.erro) return this.props.children

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-white p-6 text-center dark:bg-slate-950">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-3xl dark:bg-rose-950">
          😕
        </div>
        <div>
          <h1 className="text-lg font-bold">Algo quebrou nesta tela</h1>
          <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
            Seus dados estão salvos. Recarregar costuma resolver.
          </p>
        </div>
        <pre className="max-w-full overflow-x-auto rounded-xl bg-slate-100 p-3 text-left text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
          {String(this.state.erro?.message ?? this.state.erro)}
        </pre>
        <button
          onClick={() => window.location.reload()}
          className="h-11 rounded-xl bg-brand-600 px-6 font-medium text-white"
        >
          Recarregar
        </button>
      </div>
    )
  }
}
