import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'

/**
 * Configuração enxuta de propósito: isto não é um verificador de estilo, é uma
 * rede contra a classe de bug que deixa a tela EM BRANCO.
 *
 * O `vite build` NÃO acusa variável indefinida — ele empacota e sobe feliz. O
 * erro só aparece quando alguém abre a tela, e aí o React derruba a árvore
 * inteira sem nenhuma mensagem.
 *
 * Rode com: npm run checar
 */
export default [
  { ignores: ['dist/**', 'dev-dist/**', 'node_modules/**'] },

  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: { react, 'react-hooks': reactHooks },
    rules: {
      ...js.configs.recommended.rules,

      // A regra que importa: pega `algoId is not defined` antes de virar tela
      // branca no celular, no meio do corredor do mercado.
      'no-undef': 'error',

      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // Sem esta regra, o `no-unused-vars` não enxerga que <Botao /> USA a
      // variável `Botao`, e acusa todo import de componente como não usado.
      // São ~100 avisos falsos, e ruído nessa escala é pior do que não checar:
      // ninguém encontra o aviso verdadeiro no meio deles.
      'react/jsx-uses-vars': 'error',

      // Variável não usada costuma ser resto de refatoração.
      'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^_' }],
    },
  },
]
