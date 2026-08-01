import { formatBRL, totalItem } from '../lib/money'
import { formatQuantidadeComUnidade } from '../lib/quantidade'
import { compararPreco, corComparacao, setaComparacao, textoCurto } from '../lib/precos'
import { Icone } from './Icone'

/**
 * Uma linha da lista de compras.
 *
 * O total do item aparece com o sinal de menos na frente porque ele é, do
 * ponto de vista de quem está comprando, um desconto no dinheiro disponível —
 * é a mesma leitura do extrato bancário, e o sinal deixa óbvio para onde o
 * saldo do painel foi.
 */
export function ItemCompra({ item, aoAlternar, aoEditar, aoRemover }) {
  const total = totalItem(item.quantity_milli, item.unit_price_cents)
  const comparacao = compararPreco(item.unit_price_cents, item.reference_price_cents)
  const seta = setaComparacao(comparacao)
  const semPreco = item.unit_price_cents === 0

  return (
    <li
      className={`flex items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0
        dark:border-slate-800 ${item.checked ? 'bg-brand-50/50 dark:bg-brand-950/20' : ''}`}
    >
      <button
        onClick={() => aoAlternar(item.id)}
        // O alvo de toque é maior que o desenho: este é o gesto mais repetido
        // do app, feito com uma mão só e o carrinho na outra.
        aria-label={item.checked ? `Desmarcar ${item.name}` : `Marcar ${item.name} como pego`}
        aria-pressed={item.checked}
        className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center p-2"
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-md border-2 transition-colors ${
            item.checked
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          {item.checked && <Icone nome="check" tamanho={14} />}
        </span>
      </button>

      <button onClick={() => aoEditar(item)} className="min-w-0 flex-1 text-left">
        <p
          className={`truncate font-medium ${
            item.checked
              ? 'text-slate-400 line-through dark:text-slate-500'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {item.name}
        </p>

        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular">
            {formatQuantidadeComUnidade(item.quantity_milli, item.unit)}
            {!semPreco && ` × ${formatBRL(item.unit_price_cents)}`}
          </span>

          {comparacao && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium
                ${corComparacao(comparacao)}`}
              // A cor NUNCA é a única pista: a seta e o número dizem a mesma
              // coisa para quem não distingue verde de vermelho.
              title={`Da última vez: ${formatBRL(comparacao.referencia)}`}
            >
              {seta && <Icone nome={seta} tamanho={11} />}
              {textoCurto(comparacao)}
            </span>
          )}

          {!comparacao && item.reference_price_cents === null && !semPreco && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              1ª compra
            </span>
          )}
        </div>
      </button>

      <div className="shrink-0 text-right">
        {semPreco ? (
          <span className="text-xs text-slate-400 dark:text-slate-500">sem preço</span>
        ) : (
          <p
            className={`tabular font-semibold ${
              item.checked
                ? 'text-slate-400 dark:text-slate-500'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            −{formatBRL(total)}
          </p>
        )}
      </div>

      {/* Exclusão direta, sem caixa de confirmação: numa lista de 40 itens,
          confirmar cada remoção vira ruído e a pessoa aprende a tocar em "sim"
          sem ler. A rede de segurança é o "Desfazer" do toast, que protege do
          toque acidental sem cobrar um toque a mais de quem acertou. */}
      <button
        onClick={() => aoRemover(item)}
        aria-label={`Remover ${item.name}`}
        className="-mr-2 flex h-11 w-9 shrink-0 items-center justify-center rounded-lg
          text-slate-300 transition-colors active:bg-rose-50 active:text-rose-600
          dark:text-slate-600 dark:active:bg-rose-950/40 dark:active:text-rose-400"
      >
        <Icone nome="lixeira" tamanho={17} />
      </button>
    </li>
  )
}
