-- =====================================================================
--  Listas de Compras — 03: Row Level Security
--  Rode depois de 02_functions.sql. NÃO PULE ESTE ARQUIVO.
--
--  A chave pública do Supabase fica visível no bundle do app — isso é o
--  esperado e não é o problema. O que impede uma pessoa de ler a lista da
--  outra não é o front-end: são as policies abaixo. Tabela sem RLS é
--  tabela pública, e "pública" aqui inclui quem só abriu o DevTools.
-- =====================================================================

alter table public.profiles           enable row level security;
alter table public.shop_products      enable row level security;
alter table public.shop_price_history enable row level security;
alter table public.shop_lists         enable row level security;
alter table public.shop_items         enable row level security;

-- ---------------------------------------------------------------- perfis
--
-- Criadas com `if not exists` na prática (drop + create) porque o app de
-- Controle Financeiro pode já tê-las criado neste mesmo banco.
drop policy if exists profiles_select_proprio on public.profiles;
create policy profiles_select_proprio on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists profiles_update_proprio on public.profiles;
create policy profiles_update_proprio on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ------------------------------------------------ dados: só os seus, sempre
--
-- Todas seguem o mesmo padrão, e é o mais simples possível de propósito:
-- `user_id = auth.uid()`. Sem função auxiliar, sem subconsulta, sem exceção
-- para administrador. Regra de isolamento que ninguém consegue ler de cabeça
-- é regra que ninguém consegue auditar.
--
-- O USING filtra o que já existe; o WITH CHECK impede que um insert ou update
-- grave a linha no nome de outra pessoa.

create policy shop_products_all on public.shop_products
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy shop_price_history_all on public.shop_price_history
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy shop_lists_all on public.shop_lists
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy shop_items_all on public.shop_items
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ----------------------------------------------------------------- grants
--
-- RLS filtra linhas; o GRANT decide se o papel pode tocar na tabela e em
-- QUAIS COLUNAS. A restrição por coluna em `profiles` não é detalhe: é ela
-- que impede a escalada de privilégio.
--
-- Sem ela, qualquer usuário rodaria
--     update profiles set role = 'admin' where id = auth.uid()
-- e viraria administrador sozinho — a policy de UPDATE permite, afinal a
-- linha é dele mesmo. Liberando só estas duas colunas, `role` fica intocável
-- a partir do app.

-- `profiles` fica FORA do revoke de propósito: num banco compartilhado com o
-- app de Controle Financeiro, ela já tem os grants certos, e revogar tudo
-- para reconceder criaria uma janela em que o outro app não lê o perfil.
revoke all on public.shop_products, public.shop_price_history,
              public.shop_lists, public.shop_items
  from anon, authenticated;

grant select                       on public.profiles to authenticated;
grant update (display_name, emoji) on public.profiles to authenticated;

grant select, insert, update, delete on
  public.shop_products, public.shop_price_history,
  public.shop_lists, public.shop_items
  to authenticated;

-- A view herda o RLS das tabelas de baixo por causa do `security_invoker`
-- declarado em 02_functions.sql; aqui só liberamos a leitura.
grant select on public.shop_list_totals to authenticated;
