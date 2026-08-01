import { create } from 'zustand'
import { supabase } from '../lib/supabase'

export const useAuth = create((set, get) => ({
  carregando: true,
  sessao: null,
  perfil: null,

  /**
   * Chamado uma vez no boot. Além de ler a sessão salva, assina as mudanças de
   * auth — é o que faz o app reagir ao token expirando ou ao logout feito em
   * outra aba.
   */
  async iniciar() {
    if (!supabase) {
      set({ carregando: false })
      return
    }

    const { data } = await supabase.auth.getSession()
    await get().aplicarSessao(data.session)

    supabase.auth.onAuthStateChange((evento, sessao) => {
      if (evento === 'TOKEN_REFRESHED') return // nada muda para a UI
      get().aplicarSessao(sessao)
    })
  },

  async aplicarSessao(sessao) {
    if (!sessao) {
      set({ sessao: null, perfil: null, carregando: false })
      return
    }
    set({ sessao })
    await get().carregarPerfil()
    set({ carregando: false })
  },

  async carregarPerfil() {
    const uid = get().sessao?.user?.id
    if (!uid) return

    const { data: perfil } = await supabase
      .from('profiles')
      .select('id, display_name, email, emoji, created_at')
      .eq('id', uid)
      .maybeSingle()

    set({ perfil })
  },

  async entrar(email, senha) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) throw error
  },

  async cadastrar({ email, senha, nome }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: senha,
      options: { data: { display_name: nome } },
    })
    if (error) throw error
    // Sem sessão = o projeto está exigindo confirmação de e-mail.
    return { precisaConfirmarEmail: !data.session }
  },

  async sair() {
    await supabase.auth.signOut()
    set({ sessao: null, perfil: null })
  },

  async salvarPerfil({ nome, emoji }) {
    const uid = get().sessao?.user?.id
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: nome, emoji })
      .eq('id', uid)
    if (error) throw error
    await get().carregarPerfil()
  },
}))
