import { useEffect } from 'react'
import { Icone } from './Icone'
import { formatValor, parseCentavos } from '../lib/money'
import {
  formatQuantidade,
  parseQuantidade,
  passoDaUnidade,
  rotuloUnidade,
} from '../lib/quantidade'

// --------------------------------------------------------------- botões

const VARIANTES = {
  primario:
    'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 disabled:bg-brand-600/50',
  secundario:
    'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
  perigo: 'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800',
  fantasma: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
  contorno:
    'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800',
  claro: 'bg-white/20 text-white hover:bg-white/30 active:bg-white/40 backdrop-blur',
}

const TAMANHOS = {
  sm: 'h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-4 text-sm gap-2',
  lg: 'h-14 px-6 text-base gap-2',
}

export function Botao({
  variante = 'primario',
  tamanho = 'md',
  className = '',
  icone,
  children,
  carregando = false,
  ...props
}) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl font-medium transition-colors
        disabled:cursor-not-allowed disabled:opacity-60
        focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2
        focus-visible:outline-none dark:focus-visible:ring-offset-slate-950
        ${VARIANTES[variante]} ${TAMANHOS[tamanho]} ${className}`}
      disabled={props.disabled || carregando}
      {...props}
    >
      {carregando ? <Girando /> : icone ? <Icone nome={icone} tamanho={18} /> : null}
      {children}
    </button>
  )
}

export function BotaoIcone({ nome, rotulo, className = '', tamanho = 20, ...props }) {
  return (
    <button
      aria-label={rotulo}
      title={rotulo}
      // 44px é o alvo de toque mínimo confortável no celular — e este app é
      // usado com uma mão só, empurrando o carrinho com a outra.
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl
        text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200
        dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700 ${className}`}
      {...props}
    >
      <Icone nome={nome} tamanho={tamanho} />
    </button>
  )
}

// ---------------------------------------------------------------- campos

export function Campo({ rotulo, dica, erro, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {rotulo && (
        <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {rotulo}
        </span>
      )}
      {children}
      {dica && !erro && (
        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{dica}</span>
      )}
      {erro && <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">{erro}</span>}
    </label>
  )
}

const ESTILO_ENTRADA = `w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900
  placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30
  focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100
  dark:placeholder:text-slate-500`

export function Entrada({ className = '', ...props }) {
  return <input className={`${ESTILO_ENTRADA} h-11 ${className}`} {...props} />
}

export function Selecao({ className = '', children, ...props }) {
  return (
    <select className={`${ESTILO_ENTRADA} h-11 appearance-none ${className}`} {...props}>
      {children}
    </select>
  )
}

/**
 * Campo de dinheiro no modelo "caixa de supermercado": a pessoa digita só
 * dígitos e eles preenchem da direita para a esquerda (1 → 0,01; 14 → 0,14;
 * 1412 → 14,12). É o padrão dos apps de banco brasileiros e elimina a dúvida
 * de onde colocar a vírgula.
 *
 * `inputMode="decimal"` é o que abre o TECLADO NUMÉRICO no celular. Não use
 * `type="number"` para isso: ele traz setinhas no desktop, recusa a máscara
 * com ponto de milhar e, no iOS, ainda deixa passar caracteres como "e" e "+".
 *
 * O valor sai daqui SEMPRE em centavos inteiros.
 */
export function CampoValor({
  valor,
  aoMudar,
  autoFocus,
  className = '',
  tamanho = 'lg',
  id,
}) {
  return (
    <div className={`relative ${className}`}>
      <span
        className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-medium
          text-slate-400 dark:text-slate-500 ${tamanho === 'lg' ? 'text-2xl' : 'text-base'}`}
      >
        R$
      </span>
      <input
        id={id}
        inputMode="decimal"
        type="text"
        autoFocus={autoFocus}
        value={formatValor(valor)}
        onChange={(e) => aoMudar(parseCentavos(e.target.value))}
        // O cursor sempre no fim: como os dígitos entram pela direita, deixar
        // o cursor onde a pessoa tocou faria o número ser montado ao contrário.
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
        className={`${ESTILO_ENTRADA} tabular font-semibold ${
          tamanho === 'lg' ? 'h-16 pl-14 text-3xl' : 'h-11 pl-11 text-base'
        }`}
      />
    </div>
  )
}

/**
 * Quantidade com botões de − e +, e teclado numérico ao tocar no número.
 *
 * O passo respeita a unidade: meio quilo faz sentido, meia unidade não. Ver
 * `passoDaUnidade` em lib/quantidade.js.
 *
 * O valor sai daqui em MILÉSIMOS inteiros.
 */
export function CampoQuantidade({ valor, unidade = 'un', aoMudar, className = '' }) {
  const passo = passoDaUnidade(unidade)

  return (
    <div
      className={`flex items-center gap-1 rounded-xl border border-slate-300 bg-white p-1
        dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      <button
        type="button"
        aria-label="Diminuir quantidade"
        // Trava em 1 milésimo: quantidade zero significaria um item que não
        // existe, e o banco recusaria com um erro técnico na cara do usuário.
        onClick={() => aoMudar(Math.max(passo, valor - passo))}
        disabled={valor <= passo}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600
          transition-colors hover:bg-slate-100 active:bg-slate-200 disabled:opacity-40
          dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Icone nome="menos" tamanho={18} />
      </button>

      <div className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
        <input
          inputMode="decimal"
          type="text"
          value={formatQuantidade(valor)}
          onChange={(e) => aoMudar(parseQuantidade(e.target.value) || passo)}
          aria-label="Quantidade"
          className="tabular w-full min-w-0 border-0 bg-transparent p-0 text-center text-lg
            font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
        />
        <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">
          {rotuloUnidade(unidade)}
        </span>
      </div>

      <button
        type="button"
        aria-label="Aumentar quantidade"
        onClick={() => aoMudar(valor + passo)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600
          transition-colors hover:bg-slate-100 active:bg-slate-200 dark:text-slate-300
          dark:hover:bg-slate-800"
      >
        <Icone nome="mais" tamanho={18} />
      </button>
    </div>
  )
}

/** Abas de escolha única — usado para as unidades. */
export function Segmentado({ opcoes, valor, aoMudar, className = '' }) {
  return (
    <div
      role="tablist"
      className={`no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1
        dark:bg-slate-800 ${className}`}
    >
      {opcoes.map((o) => {
        const ativo = o.valor === valor
        return (
          <button
            key={o.valor}
            type="button"
            role="tab"
            aria-selected={ativo}
            onClick={() => aoMudar(o.valor)}
            className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              ativo
                ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-950 dark:text-brand-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {o.rotulo}
          </button>
        )
      })}
    </div>
  )
}

// ------------------------------------------------------------ contêineres

export function Cartao({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800
        dark:bg-slate-900 ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export function TituloSecao({ children, acao }) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400">{children}</h2>
      {acao}
    </div>
  )
}

/**
 * Folha que sobe pela base da tela. É o padrão de modal em celular: fica ao
 * alcance do polegar e não desloca o conteúdo atrás.
 */
export function Folha({ aberta, aoFechar, titulo, children, rodape }) {
  useEffect(() => {
    if (!aberta) return
    const aoTeclar = (e) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', aoTeclar)
    // Trava o scroll do fundo enquanto a folha está aberta.
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.body.style.overflow = overflowAnterior
    }
  }, [aberta, aoFechar])

  if (!aberta) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="animate-fade-in absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
        onClick={aoFechar}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="animate-sheet-up relative flex max-h-[92vh] w-full max-w-lg flex-col
          rounded-t-3xl bg-white shadow-2xl dark:bg-slate-950 sm:mb-4 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-base font-semibold">{titulo}</h2>
          <BotaoIcone nome="fechar" rotulo="Fechar" onClick={aoFechar} />
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {rodape && (
          <div className="border-t border-slate-200 px-4 py-3 pb-safe dark:border-slate-800">
            {rodape}
          </div>
        )}
      </div>
    </div>
  )
}

export function Confirmacao({
  aberta,
  titulo,
  mensagem,
  textoConfirmar = 'Confirmar',
  perigo,
  aoConfirmar,
  aoFechar,
}) {
  if (!aberta) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="animate-fade-in absolute inset-0 bg-slate-950/50"
        onClick={aoFechar}
        aria-hidden="true"
      />
      <div
        role="alertdialog"
        aria-modal="true"
        className="animate-fade-in relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900"
      >
        <h2 className="text-base font-semibold">{titulo}</h2>
        {mensagem && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{mensagem}</p>}
        <div className="mt-5 flex gap-2">
          <Botao variante="secundario" className="flex-1" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante={perigo ? 'perigo' : 'primario'}
            className="flex-1"
            onClick={() => {
              aoConfirmar()
              aoFechar()
            }}
          >
            {textoConfirmar}
          </Botao>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------- indicadores

export function Girando({ className = '' }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current
        border-t-transparent ${className}`}
      role="status"
      aria-label="Carregando"
    />
  )
}

export function Esqueleto({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 ${className}`} />
}

export function Vazio({ icone = 'carrinho', titulo, mensagem, acao }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-slate-800 dark:text-brand-400">
        <Icone nome={icone} tamanho={26} />
      </div>
      <p className="font-medium text-slate-700 dark:text-slate-200">{titulo}</p>
      {mensagem && (
        <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">{mensagem}</p>
      )}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  )
}

const CORES_BARRA = {
  ok: 'bg-white',
  atencao: 'bg-amber-300',
  estourado: 'bg-rose-400',
}

export function Barra({ percentual, nivel = 'ok', className = '', fundo = 'bg-white/25' }) {
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-full ${fundo} ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(percentual)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${CORES_BARRA[nivel]}`}
        // Trava em 100% para a barra não vazar do contêiner quando estoura.
        style={{ width: `${Math.min(100, Math.max(0, percentual))}%` }}
      />
    </div>
  )
}

export function Etiqueta({ cor = 'slate', children, className = '' }) {
  const cores = {
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    verde: 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
    vermelho: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
    ambar: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]
        font-medium ${cores[cor] ?? cor} ${className}`}
    >
      {children}
    </span>
  )
}

export function Aviso({ tipo = 'info', children, className = '' }) {
  const estilos = {
    info: 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-900',
    alerta:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900',
    erro: 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-900',
  }
  return (
    <div className={`flex gap-2 rounded-xl border p-3 text-sm ${estilos[tipo]} ${className}`}>
      <Icone nome={tipo === 'info' ? 'info' : 'alerta'} tamanho={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
