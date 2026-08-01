-- =====================================================================
--  Listas de Compras — 02: funções, view de totais e cadastro
--  Rode depois de 01_schema.sql.
-- =====================================================================

-- ------------------------------------------------------- cadastro de conta
--
-- Cria a linha em `profiles` a cada cadastro no Auth.
--
-- NÃO usa `create or replace`. Este banco é compartilhado com o app de
-- Controle Financeiro, que provavelmente já criou esta função — e a versão
-- dele pode fazer mais coisas (semear categorias e contas padrão, por
-- exemplo). Sobrescrever silenciosamente quebraria o cadastro lá, num lugar
-- onde ninguém iria procurar. Então só criamos se ainda não existir.
--
-- Num banco novo, a PRIMEIRA conta criada vira admin.
do $$
begin
  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'handle_new_user'
  ) then
    execute $fn$
      create function public.handle_new_user()
      returns trigger
      language plpgsql
      security definer
      set search_path = public, pg_temp
      as $body$
      begin
        insert into public.profiles (id, display_name, email, role)
        values (
          new.id,
          coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Você'),
          new.email,
          case when exists (select 1 from public.profiles) then 'user' else 'admin' end
        )
        on conflict (id) do nothing;
        return new;
      end;
      $body$;
    $fn$;
  end if;

  if not exists (
    select 1 from pg_trigger where tgname = 'on_auth_user_created'
  ) then
    execute $tg$
      create trigger on_auth_user_created
        after insert on auth.users
        for each row execute function public.handle_new_user();
    $tg$;
  end if;
end $$;

-- --------------------------------------------------------- total do item
--
-- Quantidade em milésimos × preço unitário em centavos, arredondado ao
-- centavo mais próximo. O `+ 500` antes da divisão inteira é o que faz o
-- arredondamento ser "meio para cima" em vez de truncar: sem ele, 1,5 kg a
-- R$ 3,33 daria R$ 4,99 em vez de R$ 5,00, e a soma da lista fecharia
-- alguns centavos abaixo do cupom fiscal.
create or replace function public.shop_total_item(
  p_quantity_milli bigint,
  p_unit_price_cents bigint
)
returns bigint
language sql
immutable
parallel safe
as $$
  select (coalesce(p_quantity_milli, 0) * coalesce(p_unit_price_cents, 0) + 500) / 1000;
$$;

-- --------------------------------------------------------- totais da lista
--
-- Evita trazer todos os itens de todas as compras antigas só para mostrar o
-- valor gasto na tela de histórico.
--
-- `security_invoker` faz a view rodar com as permissões de quem consulta, e
-- não com as do dono — sem isso, o RLS das tabelas de baixo seria ignorado e
-- qualquer usuário veria o total de todo mundo.
create or replace view public.shop_list_totals
with (security_invoker = true) as
select
  l.id      as list_id,
  l.user_id,
  coalesce(sum(public.shop_total_item(i.quantity_milli, i.unit_price_cents)), 0)::bigint
    as total_cents,
  coalesce(sum(public.shop_total_item(i.quantity_milli, i.unit_price_cents))
    filter (where i.checked), 0)::bigint
    as carrinho_cents,
  count(i.id)                            as itens,
  count(i.id) filter (where i.checked)   as itens_marcados
from public.shop_lists l
left join public.shop_items i on i.list_id = l.id
group by l.id, l.user_id;

-- ------------------------------------------------------- produto por nome
--
-- Acha o produto pelo nome (ignorando maiúsculas e espaços nas pontas) ou
-- cria um novo. Existe como função, e não como duas chamadas do app, porque
-- entre o "select" e o "insert" cabe uma segunda aba fazendo a mesma coisa —
-- e aí o índice único estoura na cara do usuário no meio do mercado.
create or replace function public.shop_produto_por_nome(
  p_name     text,
  p_unit     text default 'un',
  p_emoji    text default '🛒',
  p_category text default 'Outros'
)
returns public.shop_products
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_produto public.shop_products;
  v_nome    text := trim(p_name);
begin
  if v_nome = '' then
    raise exception 'NOME_VAZIO';
  end if;

  select * into v_produto
    from public.shop_products
   where user_id = auth.uid()
     and lower(trim(name)) = lower(v_nome);

  if found then
    -- Produto arquivado volta a valer sozinho: se a pessoa digitou o nome de
    -- novo, é porque quer comprar de novo.
    if v_produto.archived then
      update public.shop_products set archived = false
       where id = v_produto.id
      returning * into v_produto;
    end if;
    return v_produto;
  end if;

  insert into public.shop_products (name, unit, emoji, category)
  values (v_nome, coalesce(p_unit, 'un'), coalesce(p_emoji, '🛒'), coalesce(p_category, 'Outros'))
  returning * into v_produto;

  return v_produto;
end;
$$;

-- ---------------------------------------------------------- adicionar item
--
-- Uma chamada só resolve: acha/cria o produto, CONGELA o preço da compra
-- anterior como referência e insere o item na lista.
--
-- O congelamento é o coração do "ficou mais caro ou mais barato". Se a
-- comparação fosse feita ao vivo contra `shop_products.last_price_cents`, ela
-- se autodestruiria: ao concluir a compra esse campo avança para o preço de
-- hoje, e todos os itens passariam a exibir "sem variação" — apagando
-- exatamente a informação que a pessoa quer rever depois.
create or replace function public.shop_adicionar_item(
  p_list_id          uuid,
  p_name             text,
  p_unit             text   default 'un',
  p_quantity_milli   bigint default 1000,
  p_unit_price_cents bigint default 0,
  p_emoji            text   default '🛒',
  p_category         text   default 'Outros',
  p_note             text   default ''
)
returns public.shop_items
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_produto public.shop_products;
  v_item    public.shop_items;
begin
  if not exists (
    select 1 from public.shop_lists
     where id = p_list_id and user_id = auth.uid()
  ) then
    raise exception 'LISTA_INEXISTENTE';
  end if;

  v_produto := public.shop_produto_por_nome(p_name, p_unit, p_emoji, p_category);

  insert into public.shop_items (
    list_id, product_id, name, unit,
    quantity_milli, unit_price_cents, reference_price_cents, note
  )
  values (
    p_list_id, v_produto.id, v_produto.name, coalesce(p_unit, v_produto.unit),
    greatest(coalesce(p_quantity_milli, 1000), 1),
    greatest(coalesce(p_unit_price_cents, 0), 0),
    v_produto.last_price_cents,
    coalesce(p_note, '')
  )
  returning * into v_item;

  return v_item;
end;
$$;

-- ---------------------------------------------------------- concluir compra
--
-- Fecha a lista e faz o que dá sentido ao histórico: grava o preço pago de
-- cada item em `shop_price_history` e avança o `last_price_cents` do produto,
-- que será a referência da PRÓXIMA compra.
--
-- Só entram itens marcados como pegos e com preço maior que zero. Item
-- planejado e não comprado não é preço; gravá-lo envenenaria a comparação
-- seguinte com um valor que ninguém pagou.
create or replace function public.shop_concluir_lista(p_list_id uuid)
returns public.shop_lists
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_lista public.shop_lists;
begin
  select * into v_lista
    from public.shop_lists
   where id = p_list_id and user_id = auth.uid();

  if not found then
    raise exception 'LISTA_INEXISTENTE';
  end if;

  if v_lista.status = 'concluida' then
    return v_lista;
  end if;

  insert into public.shop_price_history
    (product_id, list_id, unit_price_cents, quantity_milli, store, purchased_at)
  select i.product_id, i.list_id, i.unit_price_cents, i.quantity_milli,
         v_lista.store, v_lista.purchased_at
    from public.shop_items i
   where i.list_id = p_list_id
     and i.checked
     and i.unit_price_cents > 0
     and i.product_id is not null;

  update public.shop_products p
     set last_price_cents = i.unit_price_cents,
         last_purchase_at = v_lista.purchased_at
    from public.shop_items i
   where i.product_id = p.id
     and i.list_id = p_list_id
     and i.checked
     and i.unit_price_cents > 0;

  update public.shop_lists
     set status = 'concluida', closed_at = now()
   where id = p_list_id
  returning * into v_lista;

  return v_lista;
end;
$$;

-- ------------------------------------------------------------ repetir lista
--
-- Cria uma compra nova com os mesmos produtos de uma anterior, já com o preço
-- da última vez preenchido e congelado como referência. É o caminho normal de
-- quem faz a feira toda semana.
--
-- Os itens vêm DESMARCADOS: a lista nova é o que falta pegar, não o que já
-- foi pego da outra vez.
create or replace function public.shop_repetir_lista(
  p_list_id      uuid,
  p_name         text   default null,
  p_budget_cents bigint default null
)
returns public.shop_lists
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_origem public.shop_lists;
  v_nova   public.shop_lists;
begin
  select * into v_origem
    from public.shop_lists
   where id = p_list_id and user_id = auth.uid();

  if not found then
    raise exception 'LISTA_INEXISTENTE';
  end if;

  insert into public.shop_lists (name, budget_cents, store)
  values (
    coalesce(nullif(trim(p_name), ''), v_origem.name),
    coalesce(p_budget_cents, v_origem.budget_cents),
    v_origem.store
  )
  returning * into v_nova;

  insert into public.shop_items (
    list_id, product_id, name, unit,
    quantity_milli, unit_price_cents, reference_price_cents, note
  )
  select
    v_nova.id, i.product_id, i.name, i.unit, i.quantity_milli,
    -- Preço sugerido = o da última compra do produto. Se o produto foi
    -- apagado do catálogo, cai para o preço que estava na lista de origem.
    coalesce(p.last_price_cents, i.unit_price_cents),
    p.last_price_cents,
    i.note
  from public.shop_items i
  left join public.shop_products p on p.id = i.product_id
  where i.list_id = p_list_id
  order by i.created_at;

  return v_nova;
end;
$$;

-- ----------------------------------------------------------------- permissões
grant execute on function public.shop_total_item(bigint, bigint)                    to authenticated;
grant execute on function public.shop_produto_por_nome(text, text, text, text)      to authenticated;
grant execute on function public.shop_adicionar_item(uuid, text, text, bigint, bigint, text, text, text) to authenticated;
grant execute on function public.shop_concluir_lista(uuid)                          to authenticated;
grant execute on function public.shop_repetir_lista(uuid, text, bigint)             to authenticated;
