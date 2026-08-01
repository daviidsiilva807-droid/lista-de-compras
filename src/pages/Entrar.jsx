import { useState } from 'react'
import { Aviso, Botao, Campo, Entrada } from '../components/ui'
import { Icone } from '../components/Icone'
import { mensagemDeErro } from '../lib/supabase'
import { useAuth } from '../store/authStore'

export function Entrar() {
  const entrar = useAuth((s) => s.entrar)
  const cadastrar = useAuth((s) => s.cadastrar)

  const [modo, setModo] = useState('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [carregando, setCarregando] = useState(false)

  const cadastrando = modo === 'cadastrar'

  async function enviar(e) {
    e.preventDefault()
    setErro(null)
    setAviso(null)
    setCarregando(true)

    try {
      if (cadastrando) {
        const { precisaConfirmarEmail } = await cadastrar({ email, senha, nome })
        if (precisaConfirmarEmail) {
          setAviso('Conta criada. Confirme o e-mail que enviamos e depois entre.')
          setModo('entrar')
        }
      } else {
        await entrar(email, senha)
      }
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-white px-6 py-10 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white">
            <Icone nome="carrinho" tamanho={30} />
          </div>
          <h1 className="mt-4 text-2xl font-bold">Listas de Compras</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Seu orçamento e o preço de cada produto, compra após compra.
          </p>
        </div>

        <form onSubmit={enviar} className="space-y-4">
          {cadastrando && (
            <Campo rotulo="Seu nome">
              <Entrada
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Como quer ser chamado"
                autoComplete="name"
                required
                maxLength={40}
              />
            </Campo>
          )}

          <Campo rotulo="E-mail">
            <Entrada
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              autoComplete="email"
              inputMode="email"
              required
            />
          </Campo>

          <Campo rotulo="Senha" dica={cadastrando ? 'Pelo menos 6 caracteres.' : null}>
            <Entrada
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="••••••"
              autoComplete={cadastrando ? 'new-password' : 'current-password'}
              required
              minLength={6}
            />
          </Campo>

          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          {aviso && <Aviso tipo="info">{aviso}</Aviso>}

          <Botao type="submit" className="w-full" tamanho="lg" carregando={carregando}>
            {cadastrando ? 'Criar conta' : 'Entrar'}
          </Botao>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          {cadastrando ? 'Já tem conta?' : 'Ainda não tem conta?'}{' '}
          <button
            onClick={() => {
              setModo(cadastrando ? 'entrar' : 'cadastrar')
              setErro(null)
              setAviso(null)
            }}
            className="font-semibold text-brand-700 dark:text-brand-400"
          >
            {cadastrando ? 'Entrar' : 'Criar conta'}
          </button>
        </p>

        {/* Este app divide a conta com o Controle Financeiro. Sem dizer isso,
            a pessoa tenta criar uma conta nova com o mesmo e-mail e recebe um
            "já existe" que parece erro do app. */}
        <p className="mt-4 text-center text-xs text-slate-400 dark:text-slate-600">
          Use o mesmo e-mail e senha do seu Controle Financeiro.
        </p>
      </div>
    </div>
  )
}
