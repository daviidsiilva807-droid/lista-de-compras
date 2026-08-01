import { create } from 'zustand'

const CHAVE_TEMA = 'compras.tema'

/**
 * O padrão é CLARO. Este app é verde e branco, e o branco é metade da
 * identidade — abrir no escuro por causa da preferência do sistema entregaria
 * uma tela que não é a que a pessoa pediu. O escuro continua disponível, mas
 * como escolha explícita.
 */
function temaInicial() {
  const salvo = localStorage.getItem(CHAVE_TEMA)
  if (salvo === 'claro' || salvo === 'escuro') return salvo
  return 'claro'
}

function aplicarTema(tema) {
  document.documentElement.classList.toggle('dark', tema === 'escuro')
  // Mantém a barra de status do celular na cor certa quando instalado.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', tema === 'escuro' ? '#052e16' : '#16a34a')
}

export const useUI = create((set, get) => ({
  tema: 'claro',
  toast: null,

  iniciarTema() {
    const tema = temaInicial()
    aplicarTema(tema)
    set({ tema })
  },

  alternarTema() {
    const tema = get().tema === 'escuro' ? 'claro' : 'escuro'
    localStorage.setItem(CHAVE_TEMA, tema)
    aplicarTema(tema)
    set({ tema })
  },

  /**
   * O formulário de item é uma folha global, não uma rota: ele pode ser aberto
   * do botão flutuante, da lista ou da tela de produtos, e sempre volta para a
   * tela de onde saiu.
   *
   * `null` = fechado · `{}` = novo item · `{ ...item }` = editando.
   */
  formItem: null,
  abrirForm: (item = {}) => set({ formItem: item }),
  fecharForm: () => set({ formItem: null }),

  /**
   * `acao` é opcional e vira um botão dentro do toast — usado pelo "Desfazer"
   * da exclusão de item.
   *
   * Com ação, o toast fica quase o dobro do tempo na tela: 3 segundos bastam
   * para LER um aviso, mas não para perceber o engano, decidir desfazer e
   * ainda acertar o botão com o carrinho na outra mão.
   */
  mostrarToast(mensagem, tipo = 'info', acao = null) {
    const id = Date.now()
    set({ toast: { id, mensagem, tipo, acao } })
    setTimeout(
      () => {
        if (get().toast?.id === id) set({ toast: null })
      },
      acao ? 6000 : 3200
    )
  },
  fecharToast: () => set({ toast: null }),
}))
