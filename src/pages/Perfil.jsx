import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CabecalhoVoltar } from '../components/AppShell'
import { Botao, Campo, Entrada } from '../components/ui'
import { mensagemDeErro } from '../lib/supabase'
import { useAuth } from '../store/authStore'
import { useUI } from '../store/uiStore'

const EMOJIS = ['🙂', '🛒', '🥑', '🍎', '🥕', '🍞', '🧀', '🐣', '🌻', '⭐', '🐱', '🐶']

export function Perfil() {
  const perfil = useAuth((s) => s.perfil)
  const salvarPerfil = useAuth((s) => s.salvarPerfil)
  const mostrarToast = useUI((s) => s.mostrarToast)
  const navegar = useNavigate()

  const [nome, setNome] = useState(perfil?.display_name ?? '')
  const [emoji, setEmoji] = useState(perfil?.emoji ?? '🙂')
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    setSalvando(true)
    try {
      await salvarPerfil({ nome: nome.trim() || 'Você', emoji })
      mostrarToast('Perfil salvo.', 'sucesso')
      navegar(-1)
    } catch (erro) {
      mostrarToast(mensagemDeErro(erro), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <CabecalhoVoltar titulo="Perfil" />

      <div className="space-y-5 p-4">
        <Campo rotulo="Nome">
          <Entrada value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} />
        </Campo>

        <Campo rotulo="Ícone">
          <div className="grid grid-cols-6 gap-2">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                aria-label={`Escolher ${e}`}
                aria-pressed={emoji === e}
                className={`flex h-12 items-center justify-center rounded-xl border text-2xl
                  transition-colors ${
                    emoji === e
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
              >
                {e}
              </button>
            ))}
          </div>
        </Campo>

        <Botao className="w-full" tamanho="lg" onClick={salvar} carregando={salvando}>
          Salvar
        </Botao>
      </div>
    </>
  )
}
