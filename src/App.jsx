import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Girando } from './components/ui'
import { Icone } from './components/Icone'
import { supabaseConfigurado } from './lib/supabase'
import { useAuth } from './store/authStore'
import { useUI } from './store/uiStore'
import { useCompra } from './store/compraStore'

import { Configuracao } from './pages/Configuracao'
import { Entrar } from './pages/Entrar'
import { Inicio } from './pages/Inicio'
import { Produtos } from './pages/Produtos'
import { Historico } from './pages/Historico'
import { Mais } from './pages/Mais'
import { Perfil } from './pages/Perfil'

export default function App() {
  const iniciarTema = useUI((s) => s.iniciarTema)
  const iniciar = useAuth((s) => s.iniciar)
  const carregando = useAuth((s) => s.carregando)
  const sessao = useAuth((s) => s.sessao)
  const carregarCompra = useCompra((s) => s.carregar)
  const limparCompra = useCompra((s) => s.limpar)

  const userId = sessao?.user?.id

  useEffect(() => {
    iniciarTema()
    iniciar()
  }, [iniciarTema, iniciar])

  // A compra é carregada quando há sessão e descartada no logout, para não
  // vazar para a próxima conta que entrar neste aparelho.
  useEffect(() => {
    if (userId) carregarCompra().catch(() => {})
    else limparCompra()
  }, [userId, carregarCompra, limparCompra])

  if (!supabaseConfigurado) return <Configuracao />
  if (carregando) return <TelaDeAbertura />
  if (!sessao) return <Entrar />

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Inicio />} />
        <Route path="produtos" element={<Produtos />} />
        <Route path="historico" element={<Historico />} />
        <Route path="mais" element={<Mais />} />
        <Route path="mais/perfil" element={<Perfil />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function TelaDeAbertura() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-brand-600 text-white">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20">
        <Icone nome="carrinho" tamanho={30} />
      </div>
      <Girando className="text-white/80" />
    </div>
  )
}
