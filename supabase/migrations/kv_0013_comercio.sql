-- KageVillage 0013: comércio automático. Venda de % da produção, compra com % da renda, preços por país/vila/relação e vilas inimigas.

create table if not exists kv_enemies (
  village_id uuid not null references kv_villages(id) on delete cascade, enemy_id uuid not null references kv_villages(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (village_id, enemy_id));
create table if not exists kv_auto_sell (
  village_id uuid not null references kv_villages(id) on delete cascade, item text not null, pct int not null check (pct between 1 and 100), price numeric not null check (price > 0),
  keep numeric not null default 0, npc boolean not null default true, pending numeric not null default 0, rate numeric not null default 0, primary key (village_id, item));
create table if not exists kv_auto_buy (
  village_id uuid not null references kv_villages(id) on delete cascade, item text not null, pct int not null check (pct between 1 and 100), max_price numeric not null check (max_price > 0),
  prio text[] not null default '{}', max_stock numeric not null default 500, no_enemy boolean not null default true, npc boolean not null default false,
  budget numeric not null default 0, primary key (village_id, item));
create table if not exists kv_price_rules (
  id bigserial primary key, village_id uuid not null references kv_villages(id) on delete cascade, item text,
  scope text not null check (scope in ('vila','inimigo','aliado','pacto','amigo','pais')), target text, pct int not null default 0 check (pct between -90 and 400), blocked boolean not null default false);
create unique index if not exists kv_price_rules_u on kv_price_rules(village_id, coalesce(item, ''), scope, coalesce(target, ''));
alter table kv_enemies enable row level security; alter table kv_auto_sell enable row level security;
alter table kv_auto_buy enable row level security; alter table kv_price_rules enable row level security;
alter table kv_orders add column if not exists auto boolean not null default false;
create unique index if not exists kv_orders_auto on kv_orders(village_id, item) where auto and open;
alter table kv_deals add column if not exists auto boolean not null default false;
alter table kv_deals add column if not exists npc text;

-- como a vila `me` enxerga a vila `o`
create or replace function kv_relation(me uuid, o uuid) returns text language sql stable set search_path to 'public' as $$
  select case
    when exists (select 1 from kv_villages a join kv_villages b on a.alliance_id = b.alliance_id where a.id = me and b.id = o) then 'aliado'
    when exists (select 1 from kv_enemies where village_id = me and enemy_id = o) then 'inimigo'
    when kv_treaty_active(me, o) then 'pacto'
    when exists (select 1 from kv_attacks where started_at > now() - interval '14 days' and (attacker = o and defender = me or attacker = me and defender = o)) then 'inimigo'
    when kv_are_friends(me, o) then 'amigo' else 'neutro' end $$;

-- preço que `seller` cobra de `buyer`: vale a regra mais específica (vila > inimigo > aliado > pacto > amigo > país; e do item antes da geral). Nulo = não vende
create or replace function kv_ask(seller uuid, buyer uuid, it text, base numeric) returns numeric language plpgsql stable set search_path to 'public' as $$
declare r kv_price_rules; rel text;
begin
  if not exists (select 1 from kv_price_rules where village_id = seller) then return base; end if;
  rel := kv_relation(seller, buyer);
  select * into r from kv_price_rules p where p.village_id = seller and (p.item is null or p.item = it)
      and (p.scope = 'vila' and p.target = buyer::text or p.scope = rel or p.scope = 'pais' and p.target = (select country from kv_villages where id = buyer))
    order by array_position(array['vila','inimigo','aliado','pacto','amigo','pais'], p.scope), p.item is null limit 1;
  if r.id is null then return base; end if;
  if r.blocked then return null; end if;
  return greatest(0.01, round(base * (1 + r.pct / 100.0), 2));
end $$;

-- casa uma ordem aberta com as do outro lado; o negócio sai pelo preço de quem já estava no livro (com a regra de preço do vendedor)
create or replace function kv_match(p_id bigint) returns numeric language plpgsql set search_path to 'public' as $$
declare o kv_orders; x record; q numeric; got numeric := 0; seller uuid; buyer uuid; left_q numeric;
begin
  select * into o from kv_orders where id = p_id and open for update;
  if o.id is null then return 0; end if;
  left_q := o.qty - o.filled;
  for x in select k.*, case when o.side = 'compra' then kv_ask(k.village_id, o.village_id, k.item, k.price) else k.price end as deal
      from kv_orders k where k.open and k.item = o.item and k.side <> o.side and k.village_id <> o.village_id
        and not kv_embargoed(o.village_id, k.village_id)
        and (o.side = 'compra' and kv_ask(k.village_id, o.village_id, k.item, k.price) <= o.price or o.side = 'venda' and k.price >= kv_ask(o.village_id, k.village_id, k.item, o.price))
      order by case when o.side = 'compra' then kv_ask(k.village_id, o.village_id, k.item, k.price) else -k.price end, k.id for update of k loop
    exit when left_q <= 0;
    q := least(left_q, x.qty - x.filled);
    seller := case when o.side = 'venda' then o.village_id else x.village_id end;
    buyer := case when o.side = 'compra' then o.village_id else x.village_id end;
    perform kv_give(buyer, o.item, q);
    perform kv_give(seller, 'ryo', q * x.deal * (1 - kv_fee(seller)));
    if o.side = 'compra' and x.deal < o.price then perform kv_give(o.village_id, 'ryo', q * (o.price - x.deal)); end if;
    update kv_orders set filled = filled + q, open = (filled + q) < qty where id = x.id;
    insert into kv_deals(item, qty, price, seller, buyer, auto) values (o.item, q, x.deal, seller, buyer, o.auto or x.auto);
    if not x.auto then perform kv_log_add(x.village_id, 'mercado', format('Mercado: %s %s %s por %s ryō cada.', case when x.side = 'venda' then 'vendeu' else 'comprou' end, q, kv_item_defs()->o.item->>'name', x.deal)); end if;
    left_q := left_q - q; got := got + q;
  end loop;
  if got > 0 then update kv_orders set filled = filled + got, open = (filled + got) < qty where id = o.id; end if;
  return got;
end $$;

create or replace function kv_order(p_side text, p_item text, p_qty numeric, p_price numeric) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); oid bigint; got numeric;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 2, 'O mercado');
  if kv_item_defs()->p_item is null then raise exception 'Item inválido.'; end if;
  p_qty := floor(p_qty); p_price := round(p_price, 2);
  if p_qty < 1 or p_price <= 0 then raise exception 'Quantidade e preço precisam ser positivos.'; end if;
  if p_side = 'venda' then perform kv_take(v.id, p_item, p_qty);
  elsif p_side = 'compra' then perform kv_take(v.id, 'ryo', p_qty * p_price);
  else raise exception 'Lado inválido.'; end if;
  insert into kv_orders(village_id, side, item, qty, price) values (v.id, p_side, p_item, p_qty, p_price) returning id into oid;
  got := kv_match(oid);
  return jsonb_build_object('filled', got, 'left', p_qty - got);
end $$;

-- livro de ofertas com o preço que vale para quem está olhando
create or replace function kv_market(p_item text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); base numeric := (kv_item_defs()->p_item->>'price')::numeric; pr jsonb;
begin
  if base is null then raise exception 'Item inválido.'; end if;
  pr := kv_npc_prices(v.id, p_item);
  return jsonb_build_object('item', p_item, 'fee', kv_fee(v.id), 'stock', kv_has(v.id, p_item), 'ryo', v.ryo,
    'npc_buy', pr->'buy', 'npc_sell', pr->'sell',
    'npcs', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name, 'land', n.land,
        'stock', kv_npc_stock(n, p_item), 'max', coalesce((n.sells->>p_item)::numeric * 3, 0), 'sells', n.sells ? p_item, 'buys', p_item = any(n.buys)) order by n.sells ? p_item desc, n.name), '[]')
      from kv_npc_villages n where n.sells ? p_item or p_item = any(n.buys)),
    'sells', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'qty', q.qty - q.filled, 'price', q.ask, 'base', q.price, 'village', q.vname, 'mine', q.village_id = v.id, 'auto', q.auto) order by q.ask, q.id), '[]')
      from (select o.*, x.name vname, case when o.village_id = v.id then o.price else kv_ask(o.village_id, v.id, o.item, o.price) end ask
        from kv_orders o join kv_villages x on x.id = o.village_id where o.open and o.item = p_item and o.side = 'venda' and not kv_embargoed(v.id, o.village_id)) q where q.ask is not null),
    'buys', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'qty', o.qty - o.filled, 'price', o.price, 'village', x.name, 'mine', o.village_id = v.id) order by o.price desc, o.id), '[]')
      from kv_orders o join kv_villages x on x.id = o.village_id where o.open and o.item = p_item and o.side = 'compra'),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('qty', qty, 'price', price, 'at', at) order by id desc), '[]')
      from (select * from kv_deals where item = p_item order by id desc limit 10) d),
    'mine', (select coalesce(jsonb_agg(to_jsonb(o) order by o.id desc), '[]') from kv_orders o where o.village_id = v.id and o.open));
end $$;

-- ───────── acúmulo: cada pedaço de produção separa a parte à venda; cada ganho de ryō aumenta a verba de compras ─────────
create or replace function kv_auto_income(v uuid, p_ryo numeric) returns void language sql set search_path to 'public' as $$
  update kv_auto_buy set budget = budget + p_ryo * pct / 100.0 where village_id = v and p_ryo > 0 $$;
create or replace function kv_auto_accrue(v uuid, d numeric, prod jsonb) returns void language plpgsql set search_path to 'public' as $$
declare s kv_auto_sell; made numeric; q numeric; o kv_orders;
begin
  if kv_torre(v) < 2 then return; end if;
  for s in select * from kv_auto_sell where village_id = v loop
    made := coalesce((prod->>s.item)::numeric, 0) * s.pct / 100.0;
    if d > 0 then s.rate := made / d; end if;
    select * into o from kv_orders where village_id = v and item = s.item and auto and open for update;
    -- vitrine cheia (5 dias de venda parada): a produção volta a ficar no estoque
    if coalesce(o.qty - o.filled, 0) < greatest(20, s.rate * 5) then s.pending := s.pending + made; end if;
    q := least(floor(s.pending), floor(kv_has(v, s.item) - s.keep));
    if q >= 1 then
      perform kv_take(v, s.item, q); s.pending := s.pending - q;
      if o.id is null then insert into kv_orders(village_id, side, item, qty, price, auto) values (v, 'venda', s.item, q, s.price, true);
      else update kv_orders set qty = qty + q, price = s.price where id = o.id; end if;
    end if;
    update kv_auto_sell set pending = least(s.pending, greatest(20, s.rate)), rate = s.rate where village_id = v and item = s.item;
  end loop;
end $$;

-- ordem de preferência de uma compra: cada critério vira um número (menor = melhor); o preço sempre desempata
create or replace function kv_prio(me uuid, o uuid, p_prio text[], p_ask numeric) returns numeric[] language plpgsql stable set search_path to 'public' as $$
declare k numeric[] := '{}'; p text; rel text := kv_relation(me, o);
begin
  foreach p in array p_prio loop
    k := k || case when p = 'preco' then p_ask when p = 'aliado' then (rel <> 'aliado')::int when p = 'amigo' then (rel not in ('amigo','aliado'))::int when p = 'pacto' then (rel <> 'pacto')::int
      when p = 'pais' then (select (a.country <> b.country)::int from kv_villages a, kv_villages b where a.id = me and b.id = o)
      when p = 'perto' then (select kv_dist(a.region_id, b.region_id) from kv_villages a, kv_villages b where a.id = me and b.id = o)
      when p like 'vila:%' then (p <> 'vila:' || o::text)::int else 0 end::numeric;
  end loop;
  return k || p_ask;
end $$;

create or replace function kv_npc_take(p_npc int, p_item text, p_qty numeric) returns void language plpgsql set search_path to 'public' as $$
declare n kv_npc_villages; it text; ns jsonb := '{}';
begin
  select * into n from kv_npc_villages where id = p_npc for update;
  for it in select jsonb_object_keys(n.sells) loop ns := ns || jsonb_build_object(it, kv_npc_stock(n, it) - case when it = p_item then p_qty else 0 end); end loop;
  update kv_npc_villages set stock = ns, last_tick = now() where id = n.id;
end $$;

-- roda a cada 10 minutos com o relógio do mundo
create or replace function kv_auto_run() returns void language plpgsql set search_path to 'public' as $$
declare o kv_orders; s record; b record; x record; q numeric; pay numeric; stock numeric; n kv_npc_villages; pr jsonb;
begin
  perform 1 from kv_villages where status = 'ativa' order by id for update;
  for o in select k.* from kv_orders k where k.auto and k.open and k.side = 'venda' order by k.id loop perform kv_match(o.id); end loop;

  for b in select a.*, v.ryo, v.name vname from kv_auto_buy a join kv_villages v on v.id = a.village_id where v.status = 'ativa' and kv_torre(v.id) >= 2 and a.budget >= 1 order by random() loop
    stock := kv_has(b.village_id, b.item); pay := least(b.budget, kv_has(b.village_id, 'ryo'));
    for x in select * from (select k.*, kv_ask(k.village_id, b.village_id, k.item, k.price) ask from kv_orders k
          where k.open and k.side = 'venda' and k.item = b.item and k.village_id <> b.village_id and not kv_embargoed(k.village_id, b.village_id)
            and not (b.no_enemy and kv_relation(b.village_id, k.village_id) = 'inimigo')) z
        where z.ask <= b.max_price order by kv_prio(b.village_id, z.village_id, b.prio, z.ask), z.id loop
      q := least(x.qty - x.filled, floor(pay / x.ask), floor(b.max_stock - stock));
      continue when q < 1;
      perform kv_take(b.village_id, 'ryo', q * x.ask); perform kv_give(b.village_id, b.item, q);
      perform kv_give(x.village_id, 'ryo', q * x.ask * (1 - kv_fee(x.village_id)));
      update kv_orders set filled = filled + q, open = (filled + q) < qty where id = x.id;
      insert into kv_deals(item, qty, price, seller, buyer, auto) values (b.item, q, x.ask, x.village_id, b.village_id, true);
      if not x.auto then perform kv_log_add(x.village_id, 'mercado', format('Mercado: vendeu %s %s por %s ryō cada para %s.', q, kv_item_defs()->b.item->>'name', x.ask, b.vname)); end if;
      stock := stock + q; pay := pay - q * x.ask; b.budget := b.budget - q * x.ask;
    end loop;
    pr := kv_npc_prices(b.village_id, b.item);
    if b.npc and (pr->>'buy')::numeric <= b.max_price then
      select * into n from kv_npc_villages y where y.sells ? b.item order by kv_npc_stock(y, b.item) desc limit 1;
      if n.id is not null then
        q := least(kv_npc_stock(n, b.item), floor(pay / (pr->>'buy')::numeric), floor(b.max_stock - stock));
        if q >= 1 then
          perform kv_take(b.village_id, 'ryo', q * (pr->>'buy')::numeric); perform kv_give(b.village_id, b.item, q); perform kv_npc_take(n.id, b.item, q);
          insert into kv_deals(item, qty, price, buyer, auto, npc) values (b.item, q, (pr->>'buy')::numeric, b.village_id, true, n.name);
          b.budget := b.budget - q * (pr->>'buy')::numeric;
        end if;
      end if;
    end if;
    update kv_auto_buy set budget = greatest(0, b.budget) where village_id = b.village_id and item = b.item;
  end loop;

  -- sobra: o que passou de 1 dia na vitrine vai para as vilas NPC, se o jogador deixou
  for s in select a.*, k.id oid, k.qty - k.filled left_q from kv_auto_sell a join kv_orders k on k.village_id = a.village_id and k.item = a.item and k.auto and k.open
      join kv_villages v on v.id = a.village_id and v.status = 'ativa' where a.npc loop
    q := floor(s.left_q - greatest(1, s.rate));
    continue when q < 1;
    select * into n from kv_npc_villages y where s.item = any(y.buys) order by random() limit 1;
    continue when n.id is null;
    pr := kv_npc_prices(s.village_id, s.item);
    update kv_orders set filled = filled + q, open = (filled + q) < qty where id = s.oid;
    perform kv_give(s.village_id, 'ryo', floor(q * (pr->>'sell')::numeric));
    insert into kv_deals(item, qty, price, seller, auto, npc) values (s.item, q, (pr->>'sell')::numeric, s.village_id, true, n.name);
  end loop;
end $$;

-- ───────── ações do jogador ─────────
create or replace function kv_auto_sell_set(p_item text, p_pct int, p_price numeric, p_keep numeric, p_npc boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); o kv_orders;
begin
  perform kv_process(v.id);
  if coalesce(p_pct, 0) <= 0 then
    delete from kv_auto_sell where village_id = v.id and item = p_item;
    for o in select * from kv_orders where village_id = v.id and item = p_item and auto and open for update loop
      update kv_orders set open = false where id = o.id; perform kv_give(v.id, o.item, o.qty - o.filled);
    end loop;
    return;
  end if;
  perform kv_need_torre(v.id, 2, 'O mercado');
  if p_item not in ('food','wood','stone','armas') and p_item <> kv_regional(v.country) then raise exception 'A venda automática é só para o que a sua vila produz.'; end if;
  if p_pct > 100 then raise exception 'A venda vai de 1 a 100%% da produção.'; end if;
  if coalesce(p_price, 0) <= 0 then raise exception 'O preço precisa ser positivo.'; end if;
  insert into kv_auto_sell(village_id, item, pct, price, keep, npc) values (v.id, p_item, p_pct, round(p_price, 2), greatest(0, coalesce(p_keep, 0)), coalesce(p_npc, true))
    on conflict (village_id, item) do update set pct = excluded.pct, price = excluded.price, keep = excluded.keep, npc = excluded.npc;
  update kv_orders set price = round(p_price, 2) where village_id = v.id and item = p_item and auto and open;
end $$;

create or replace function kv_auto_buy_set(p_item text, p_pct int, p_max_price numeric, p_prio text[], p_max_stock numeric, p_no_enemy boolean, p_npc boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); used int; p text;
begin
  if coalesce(p_pct, 0) <= 0 then delete from kv_auto_buy where village_id = v.id and item = p_item; return; end if;
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 2, 'O mercado');
  if kv_item_defs()->p_item is null then raise exception 'Item inválido.'; end if;
  if coalesce(p_max_price, 0) <= 0 or coalesce(p_max_stock, 0) < 1 then raise exception 'Preço máximo e estoque máximo precisam ser positivos.'; end if;
  select coalesce(sum(pct), 0) into used from kv_auto_buy where village_id = v.id and item <> p_item;
  if used + p_pct > 100 then raise exception 'As compras somam mais de 100%% da renda. Restam % por cento.', 100 - used; end if;
  p_prio := coalesce(p_prio, '{}');
  if array_length(p_prio, 1) > 3 then raise exception 'Escolha até 3 prioridades.'; end if;
  foreach p in array p_prio loop
    if p not in ('preco','aliado','amigo','pacto','pais','perto') and p !~ '^vila:[0-9a-f-]{36}$' then raise exception 'Prioridade inválida.'; end if;
  end loop;
  insert into kv_auto_buy(village_id, item, pct, max_price, prio, max_stock, no_enemy, npc) values (v.id, p_item, p_pct, round(p_max_price, 2), p_prio, floor(p_max_stock), coalesce(p_no_enemy, true), coalesce(p_npc, false))
    on conflict (village_id, item) do update set pct = excluded.pct, max_price = excluded.max_price, prio = excluded.prio, max_stock = excluded.max_stock, no_enemy = excluded.no_enemy, npc = excluded.npc;
end $$;

create or replace function kv_price_rule_set(p_item text, p_scope text, p_target text, p_pct int, p_blocked boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  p_item := nullif(p_item, ''); p_target := nullif(p_target, '');
  if p_item is not null and kv_item_defs()->p_item is null then raise exception 'Item inválido.'; end if;
  if p_scope not in ('vila','inimigo','aliado','pacto','amigo','pais') then raise exception 'Escolha para quem vale a regra.'; end if;
  if p_scope = 'vila' and not exists (select 1 from kv_villages where id::text = p_target and id <> v.id and status = 'ativa') then raise exception 'Escolha uma vila.'; end if;
  if p_scope = 'pais' and (p_target is null or p_target <> all (array['fogo','vento','agua','terra','raio','chuva','grama','cachoeira'])) then raise exception 'Escolha um país.'; end if;
  if p_scope not in ('vila','pais') then p_target := null; end if;
  if not coalesce(p_blocked, false) and (p_pct is null or p_pct not between -90 and 400) then raise exception 'O ajuste vai de −90%% a +400%%.'; end if;
  if (select count(*) from kv_price_rules where village_id = v.id) >= 60 then raise exception 'Limite de 60 regras de preço.'; end if;
  insert into kv_price_rules(village_id, item, scope, target, pct, blocked) values (v.id, p_item, p_scope, p_target, coalesce(p_pct, 0), coalesce(p_blocked, false))
    on conflict (village_id, coalesce(item, ''), scope, coalesce(target, '')) do update set pct = excluded.pct, blocked = excluded.blocked;
end $$;
create or replace function kv_price_rule_del(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin delete from kv_price_rules where id = p_id and village_id = v.id; end $$;

create or replace function kv_enemy_set(p_target uuid, p_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_villages;
begin
  if not p_on then delete from kv_enemies where village_id = v.id and enemy_id = p_target; return; end if;
  select * into x from kv_villages where id = p_target and status = 'ativa';
  if x.id is null or x.id = v.id then raise exception 'Vila não encontrada.'; end if;
  if kv_relation(v.id, x.id) = 'aliado' then raise exception 'Vocês são da mesma aliança.'; end if;
  if kv_treaty_active(v.id, x.id) then raise exception 'Há um pacto de não agressão com %. Quebre o pacto primeiro.', x.name; end if;
  insert into kv_enemies(village_id, enemy_id) values (v.id, x.id) on conflict do nothing;
end $$;

create or replace function kv_trade() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return jsonb_build_object('torre', kv_torre(v.id), 'regional', kv_regional(v.country), 'fee', kv_fee(v.id),
    'sells', (select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('listed', coalesce((select k.qty - k.filled from kv_orders k where k.village_id = v.id and k.item = a.item and k.auto and k.open), 0),
        'npc_price', kv_npc_prices(v.id, a.item)->'sell') order by a.item), '[]') from kv_auto_sell a where a.village_id = v.id),
    'buys', (select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('stock', kv_has(v.id, a.item), 'npc_price', kv_npc_prices(v.id, a.item)->'buy') order by a.item), '[]') from kv_auto_buy a where a.village_id = v.id),
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.item nulls first, r.id), '[]') from kv_price_rules r where r.village_id = v.id),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'relation', kv_relation(v.id, x.id),
        'marked', exists (select 1 from kv_enemies where village_id = v.id and enemy_id = x.id)) order by x.name), '[]') from kv_villages x where x.status = 'ativa' and x.id <> v.id),
    'earned', (select coalesce(sum(qty * price), 0) from kv_deals where seller = v.id and auto and at > now() - interval '1 day'),
    'spent', (select coalesce(sum(qty * price), 0) from kv_deals where buyer = v.id and auto and at > now() - interval '1 day'),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('at', d.at, 'item', d.item, 'qty', d.qty, 'price', d.price, 'sold', coalesce(d.seller = v.id, false), 'auto', d.auto,
        'other', coalesce(d.npc, (select name from kv_villages where id = case when d.seller = v.id then d.buyer else d.seller end), 'vila NPC')) order by d.id desc), '[]')
      from (select * from kv_deals where seller = v.id or buyer = v.id order by id desc limit 15) d));
end $$;

-- ───────── encaixes ─────────
do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_process', '      update kv_villages set ryo = ryo + (md->>''ryo'')::numeric, food', '      perform kv_auto_income(v.id, (md->>''ryo'')::numeric);
      update kv_villages set ryo = ryo + (md->>''ryo'')::numeric, food'),
    ('kv_process', '  select * into v from kv_villages where id = v.id;
  if v.food <= 0', '  perform kv_auto_income(v.id, adults * kv_cfg(''income_per_adult'') * early * kv_cfg(''prod_mult'') * (1 + 0.15 * b_banco) * d * v.tax / 100.0);
  perform kv_auto_accrue(v.id, d, jsonb_build_object(''food'', prod_food, ''wood'', prod_wood, ''stone'', prod_stone, ''armas'', prod_arms, kv_regional(v.country), prod_reg));
  select * into v from kv_villages where id = v.id;
  if v.food <= 0'),
    ('kv_world_tick', '  perform kv_run_routes();', '  perform kv_run_routes();
  begin perform kv_auto_run(); exception when others then raise warning ''comércio automático: %'', sqlerrm; end;')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_relation(uuid, uuid), kv_ask(uuid, uuid, text, numeric), kv_match(bigint), kv_auto_income(uuid, numeric), kv_auto_accrue(uuid, numeric, jsonb), kv_prio(uuid, uuid, text[], numeric),
  kv_npc_take(int, text, numeric), kv_auto_run() from public, anon, authenticated;
revoke all on function kv_order(text, text, numeric, numeric), kv_market(text), kv_auto_sell_set(text, int, numeric, numeric, boolean), kv_auto_buy_set(text, int, numeric, text[], numeric, boolean, boolean),
  kv_price_rule_set(text, text, text, int, boolean), kv_price_rule_del(bigint), kv_enemy_set(uuid, boolean), kv_trade() from public, anon;
grant execute on function kv_order(text, text, numeric, numeric), kv_market(text), kv_auto_sell_set(text, int, numeric, numeric, boolean), kv_auto_buy_set(text, int, numeric, text[], numeric, boolean, boolean),
  kv_price_rule_set(text, text, text, int, boolean), kv_price_rule_del(bigint), kv_enemy_set(uuid, boolean), kv_trade() to authenticated;
