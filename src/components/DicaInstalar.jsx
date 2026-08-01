import { useEffect, useState } from 'react'
import { Icone } from './Icone'
import { Botao } from './ui'

const CHAVE = 'compras.dicaInstalar'

const ehIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream

const jaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

/**
 * Convite para instalar na tela inicial.
 *
 * Android e iPhone precisam de caminhos diferentes: no Chrome o navegador
 * dispara `beforeinstallprompt` e dá um botão de verdade; o Safari não oferece
 * nada disso, então a única saída é ensinar o gesto de Compartilhar →
 * "Adicionar à Tela de Início".
 */
export function DicaInstalar() {
  const [prompt, setPrompt] = useState(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    if (jaInstalado() || localStorage.getItem(CHAVE) === 'dispensada') return

    if (ehIOS()) {
      setVisivel(true)
      return
    }

    const aoPoderInstalar = (e) => {
      e.preventDefault() // sem isto o Chrome mostra o banner dele por cima
      setPrompt(e)
      setVisivel(true)
    }

    window.addEventListener('beforeinstallprompt', aoPoderInstalar)
    return () => window.removeEventListener('beforeinstallprompt', aoPoderInstalar)
  }, [])

  if (!visivel) return null

  const dispensar = () => {
    localStorage.setItem(CHAVE, 'dispensada')
    setVisivel(false)
  }

  const instalar = async () => {
    if (!prompt) return
    prompt.prompt()
    await prompt.userChoice
    dispensar()
  }

  return (
    <div className="mx-4 mb-4 rounded-2xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-900 dark:bg-brand-950/40">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
          <Icone nome="sacola" tamanho={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-brand-900 dark:text-brand-100">
            Instale na tela inicial
          </p>
          {prompt ? (
            <p className="mt-0.5 text-xs text-brand-800 dark:text-brand-200">
              Abre em tela cheia, como um app de verdade.
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-brand-800 dark:text-brand-200">
              Toque em <Icone nome="compartilhar" tamanho={13} className="inline" /> Compartilhar e
              depois em “Adicionar à Tela de Início”.
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {prompt && (
              <Botao tamanho="sm" onClick={instalar}>
                Instalar
              </Botao>
            )}
            <Botao tamanho="sm" variante="fantasma" onClick={dispensar}>
              Agora não
            </Botao>
          </div>
        </div>
      </div>
    </div>
  )
}
