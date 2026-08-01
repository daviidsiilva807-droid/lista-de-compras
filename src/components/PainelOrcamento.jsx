import { formatBRL } from '../lib/money'
import { Barra } from './ui'
import { Icone } from './Icone'

/**
 * O painel verde do topo — a razão de ser da tela inicial.
 *
 * Mostra três números, nesta ordem de destaque:
 *   1. RESTANTE (o maior) — é a pergunta que a pessoa faz no corredor:
 *      "ainda dá pra pegar?";
 *   2. o total disponível, de onde tudo sai;
 *   3. o quanto a lista já consumiu, com o sinal de menos explícito.
 *
 * O restante vem primeiro porque é o único que muda a decisão de compra. O
 * orçamento é fixo e o gasto pode ser recalculado de cabeça — o saldo, não.
 */
export function PainelOrcamento({ orcamento, gasto, carrinho, aoTocarOrcamento }) {
  const restante = orcamento - gasto
  const estourou = restante < 0
  // Sem orçamento definido não existe percentual: 0/0 daria NaN e a barra
  // ficaria cheia ou vazia sem relação com a verdade.
  const percentual = orcamento > 0 ? (gasto / orcamento) * 100 : 0

  const nivel = estourou ? 'estourado' : percentual >= 80 ? 'atencao' : 'ok'

  return (
    <section
      className={`px-4 pb-5 pt-2 text-white ${
        estourou
          ? 'bg-gradient-to-b from-rose-600 to-rose-700'
          : 'bg-gradient-to-b from-brand-600 to-brand-700'
      }`}
      aria-label="Orçamento da compra"
    >
      <button
        onClick={aoTocarOrcamento}
        className="flex w-full items-center gap-1.5 rounded-lg px-1 py-1 text-left
          transition-colors active:bg-white/15"
      >
        <span className="text-sm font-medium text-white/80">Disponível para compras</span>
        <span className="tabular text-sm font-semibold">{formatBRL(orcamento)}</span>
        <Icone nome="lapis" tamanho={13} className="text-white/70" />
      </button>

      <div className="mt-1 px-1">
        <p className="text-xs font-medium uppercase tracking-wide text-white/70">
          {estourou ? 'Passou do orçamento' : 'Restante'}
        </p>
        {/* A `key` faz o React remontar o nó a cada mudança de valor, o que
            reinicia a animação — é o pulso que confirma que o item realmente
            saiu do total. */}
        <p key={restante} className="animate-pulso tabular text-[2.75rem] font-bold leading-tight">
          {estourou ? '−' : ''}
          {formatBRL(Math.abs(restante))}
        </p>
      </div>

      <Barra percentual={percentual} nivel={nivel} className="mt-3" />

      <div className="mt-3 flex items-stretch gap-2">
        <Resumo rotulo="Nesta lista" valor={gasto} prefixo="−" />
        <div className="w-px bg-white/20" aria-hidden="true" />
        <Resumo rotulo="Já no carrinho" valor={carrinho} />
      </div>
    </section>
  )
}

function Resumo({ rotulo, valor, prefixo = '' }) {
  return (
    <div className="flex-1 px-1">
      <p className="text-[11px] font-medium uppercase tracking-wide text-white/70">{rotulo}</p>
      <p className="tabular text-lg font-semibold">
        {valor > 0 ? prefixo : ''}
        {formatBRL(valor)}
      </p>
    </div>
  )
}
