-- =====================================================================
--  Listas de Compras — 01: tabelas e índices
--  Rode este arquivo primeiro, no SQL Editor do Supabase.
--
--  MODELO: cada conta é uma ilha. Toda lista, item, produto e preço
--  pertence a UM usuário (`user_id`) e ninguém mais enxerga.
--
--  As tabelas levam o prefixo `shop_` porque este projeto divide o mesmo
--  banco com o app de Controle Financeiro — mesma conta de login, mesma
--  tabela `profiles`, dados separados.
--
--  CONVENÇÃO DE DINHEIRO: todo valor é gravado em CENTAVOS INTEIROS
--  (bigint), nunca float. Em JavaScript 0.1 + 0.2 dá 0.30000000000000004;
--  numa lista de 40 itens isso vira erro de centavos no total, justamente
--  o número que a pessoa está conferindo no caixa.
--
--  CONVENÇÃO DE QUANTIDADE: gravada em MILÉSIMOS (bigint). "1,5 kg" é
--  1500, "3 unidades" é 3000. Mesmo motivo do dinheiro — 0,1 kg + 0,2 kg
--  precisa dar exatamente 0,3 kg.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- pessoas
--
-- A tabela `profiles` já existe neste banco, criada pelo app de Controle
-- Financeiro, junto com o gatilho que cria a linha a cada cadastro. Este
-- bloco só a cria se você estiver montando um banco novo, do zero.
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text        not null default 'Você',
  email        text,
  emoji        text        not null default '🙂',
  role         text        not null default 'user' check (role in ('user', 'admin')),
  created_at   timestamptz not null default now()
);

-- --------------------------------------------------------------- produtos
--
-- O catálogo de ingredientes da pessoa. Cada produto guarda o preço unitário
-- da ÚLTIMA compra concluída — é esse número que faz a comparação
-- "mais caro / mais barato" existir na próxima ida ao mercado.
--
-- `last_price_cents` é null enquanto o produto nunca foi comprado de fato:
-- aí não há com o que comparar, e a tela diz "primeira compra" em vez de
-- inventar uma variação de 100%.
create table public.shop_products (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name             text not null check (length(trim(name)) > 0),
  unit             text not null default 'un'
                     check (unit in ('un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz')),
  emoji            text not null default '🛒',
  category         text not null default 'Outros',
  last_price_cents bigint check (last_price_cents is null or last_price_cents >= 0),
  last_purchase_at date,
  archived         boolean     not null default false,
  created_at       timestamptz not null default now()
);

-- Único por nome, ignorando maiúsculas e acentos de digitação: sem isso a
-- pessoa cria "Café", "café" e "CAFE" e o histórico de preço se parte em três.
-- Precisa ser índice (e não constraint) porque envolve uma função.
create unique index shop_products_nome_unico_idx
  on public.shop_products (user_id, lower(trim(name)));

create index shop_products_user_idx on public.shop_products (user_id) where archived = false;

-- ------------------------------------------------------- histórico de preços
--
-- Uma linha por vez que o produto foi efetivamente comprado. É o que alimenta
-- o gráfico de variação e o "menor preço que você já pagou".
create table public.shop_price_history (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  product_id       uuid   not null references public.shop_products (id) on delete cascade,
  list_id          uuid,
  unit_price_cents bigint not null check (unit_price_cents > 0),
  quantity_milli   bigint not null default 1000 check (quantity_milli > 0),
  store            text   not null default '',
  purchased_at     date   not null default current_date,
  created_at       timestamptz not null default now()
);

create index shop_price_history_produto_idx
  on public.shop_price_history (product_id, purchased_at desc);

-- ----------------------------------------------------------------- listas
--
-- Uma linha por ida ao mercado. `budget_cents` é o "valor total disponível
-- para compras" — o número de que os itens vão sendo descontados.
create table public.shop_lists (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  name         text   not null default 'Compra' check (length(trim(name)) > 0),
  budget_cents bigint not null default 0 check (budget_cents >= 0),
  store        text   not null default '',
  status       text   not null default 'aberta' check (status in ('aberta', 'concluida')),
  purchased_at date   not null default current_date,
  closed_at    timestamptz,
  created_at   timestamptz not null default now()
);

create index shop_lists_user_idx on public.shop_lists (user_id, created_at desc);
-- Índice parcial: a consulta mais frequente do app é "qual é a lista aberta?".
create index shop_lists_aberta_idx on public.shop_lists (user_id) where status = 'aberta';

alter table public.shop_price_history
  add constraint shop_price_history_list_fk
  foreign key (list_id) references public.shop_lists (id) on delete set null;

-- ------------------------------------------------------------------ itens
--
-- `name` e `unit` são CÓPIAS do produto, não referências. Renomear "Café" para
-- "Café em pó" não pode reescrever a lista da semana passada — o histórico tem
-- que continuar mostrando o que estava escrito na hora da compra.
--
-- `reference_price_cents` é o preço unitário da compra ANTERIOR, congelado no
-- instante em que o item entrou na lista. Congelado de propósito: quando a
-- compra for concluída, o preço de referência do produto avança para o valor
-- de agora, e uma comparação feita ao vivo passaria a dizer "sem variação"
-- para todo mundo, apagando justamente a informação que a pessoa quer ver
-- depois.
create table public.shop_items (
  id                    uuid   primary key default gen_random_uuid(),
  user_id               uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  list_id               uuid   not null references public.shop_lists (id)    on delete cascade,
  product_id            uuid            references public.shop_products (id) on delete set null,
  name                  text   not null check (length(trim(name)) > 0),
  unit                  text   not null default 'un'
                          check (unit in ('un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz')),
  quantity_milli        bigint not null default 1000 check (quantity_milli > 0),
  unit_price_cents      bigint not null default 0 check (unit_price_cents >= 0),
  reference_price_cents bigint check (reference_price_cents is null or reference_price_cents >= 0),
  -- false = ainda está na lista para pegar; true = já está no carrinho.
  checked               boolean     not null default false,
  note                  text        not null default '',
  created_at            timestamptz not null default now()
);

create index shop_items_lista_idx   on public.shop_items (list_id, created_at);
create index shop_items_produto_idx on public.shop_items (product_id) where product_id is not null;

-- ---------------------------------------------------------------- realtime
--
-- Faz a lista se atualizar sozinha no celular de quem está em casa enquanto
-- a outra pessoa marca os itens no mercado.
do $$
begin
  alter publication supabase_realtime add table public.shop_items;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.shop_lists;
exception when duplicate_object then null;
end $$;
