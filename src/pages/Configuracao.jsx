/**
 * Tela que aparece quando falta o `.env.local`.
 *
 * Sem ela, o app quebraria com um "Failed to fetch" no console — e a pessoa
 * que acabou de clonar o projeto não tem como adivinhar que o problema é uma
 * variável de ambiente.
 */
export function Configuracao() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white p-6 dark:bg-slate-950">
      <div className="w-full max-w-md">
        <h1 className="text-xl font-bold">Falta conectar ao Supabase</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Crie um arquivo <code className="font-mono">.env.local</code> na raiz do projeto com estas
          duas linhas e reinicie o <code className="font-mono">npm run dev</code>:
        </p>

        <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs text-slate-100">
          {`VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...`}
        </pre>

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          Os dois valores estão no painel do Supabase, em{' '}
          <strong>Settings → API Keys</strong>. Projetos novos mostram a chave como{' '}
          <strong>Publishable key</strong>; os antigos, como <strong>anon public</strong>. As duas
          funcionam.
        </p>

        <p className="mt-3 text-sm text-rose-600 dark:text-rose-400">
          Nunca use a chave <strong>secret</strong> / <strong>service_role</strong>: ela ignora o
          RLS, e o bundle do app é público.
        </p>
      </div>
    </div>
  )
}
