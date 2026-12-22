-- KageVillage 0016: mercado ao vivo. Cada oferta, negócio e reposição de estoque vira um evento que a tela busca a cada poucos segundos.

create table if not exists kv_market_events (
  id bigserial primary key, at timestamptz not null default now(), kind text not null check (kind in ('venda','compra','negocio','retirou','estoque')),
  item text not null, qty numeric not null, price numeric, order_id bigint,
  seller uuid references kv_villages(id) on delete cascade, buyer uuid references kv_villages(id) on delete cascade, npc text, auto boolean not null default false);
create index if not exists kv_market_events_at on kv_market_events(at);
create index if not exists kv_market_events_order on kv_market_events(order_id) where order_id is not null;
alter table kv_market_events enable row level security;
alter table kv_npc_villages add column if not exists shown jsonb not null default '{}';

create or replace function kv_market_on_order() returns trigger language plpgsql set search_path to 'public' as $$
declare k text; q numeric;
begin
  if tg_op = 'INSERT' then k := new.side; q := new.qty;
  elsif new.open and new.qty > old.qty then
    k := new.side; q := new.qty - old.qty;
    -- a venda automática pinga aos poucos: junta o que entrou nos últimos 10 minutos
    update kv_market_events set qty = qty + q, price = new.price where id = (select max(id) from kv_market_events where order_id = new.id) and kind = k and at > now() - interval '10 minutes';
    if found then return null; end if;
  elsif old.open and not new.open and new.filled < new.qty then k := 'retirou'; q := new.qty - new.filled;
  else return null; end if;
  insert into kv_market_events(kind, item, qty, price, order_id, seller, buyer, auto)
    values (k, new.item, q, new.price, new.id, case when new.side = 'venda' then new.village_id end, case when new.side = 'compra' then new.village_id end, new.auto);
  return null;
end $$;
create or replace function kv_market_on_deal() returns trigger language plpgsql set search_path to 'public' as $$
begin
  insert into kv_market_events(kind, item, qty, price, seller, buyer, npc, auto) values ('negocio', new.item, new.qty, new.price, new.seller, new.buyer, new.npc, new.auto);
  return null;
end $$;
drop trigger if exists kv_market_order on kv_orders;
create trigger kv_market_order after insert or update of qty, open on kv_orders for each row execute function kv_market_on_order();
drop trigger if exists kv_market_deal on kv_deals;
create trigger kv_market_deal after insert on kv_deals for each row execute function kv_market_on_deal();

-- as vilas NPC anunciam quando repõem 5% do estoque máximo (ou enchem)
create or replace function kv_market_npc_tick() returns void language plpgsql set search_path to 'public' as $$
declare n kv_npc_villages; it text; cur numeric; old numeric; mx numeric; sh jsonb;
begin
  for n in select * from kv_npc_villages order by id for update loop
    sh := n.shown;
    for it in select jsonb_object_keys(n.sells) loop
      cur := kv_npc_stock(n, it); old := (sh->>it)::numeric; mx := (n.sells->>it)::numeric * 3;
      if old is null or cur < old then sh := sh || jsonb_build_object(it, cur);
      elsif cur > old and (cur - old >= mx * 0.05 or cur >= mx) then
        insert into kv_market_events(kind, item, qty, npc) values ('estoque', it, cur - old, n.name);
        sh := sh || jsonb_build_object(it, cur);
      end if;
    end loop;
    if sh <> n.shown then update kv_npc_villages set shown = sh where id = n.id; end if;
  end loop;
  delete from kv_market_events where at < now() - interval '7 days';
end $$;

-- tudo que a tela do mercado precisa numa chamada só: o livro do item, o resumo de cada item e os últimos acontecimentos
create or replace function kv_market_live(p_item text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return jsonb_build_object('book', kv_market(p_item),
    'items', (select coalesce(jsonb_object_agg(z.item, jsonb_build_object('n', z.n, 'min', z.mn)), '{}') from (
      select q.item, count(*) n, min(q.ask) mn from (select o.item, kv_ask(o.village_id, v.id, o.item, o.price) ask from kv_orders o
        where o.open and o.side = 'venda' and o.village_id <> v.id and not kv_embargoed(v.id, o.village_id)) q where q.ask is not null group by q.item) z),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'at', e.at, 'kind', e.kind, 'item', e.item, 'qty', e.qty, 'auto', e.auto,
        'price', case when e.kind = 'venda' and e.seller <> v.id then kv_ask(e.seller, v.id, e.item, e.price) else e.price end,
        'seller', coalesce(s.name, case when e.kind = 'estoque' or e.kind = 'negocio' then e.npc end), 'buyer', coalesce(b.name, case when e.kind = 'negocio' then e.npc end),
        'npc', e.npc is not null, 'mine', coalesce(e.seller = v.id, false) or coalesce(e.buyer = v.id, false), 'sold', coalesce(e.seller = v.id, false)) order by e.id desc), '[]')
      from (select x.* from kv_market_events x where x.kind not in ('venda','retirou') or x.seller is null or x.seller = v.id
          or not kv_embargoed(v.id, x.seller) and kv_ask(x.seller, v.id, x.item, x.price) is not null order by x.id desc limit 60) e
        left join kv_villages s on s.id = e.seller left join kv_villages b on b.id = e.buyer));
end $$;

-- o que já estava no mercado entra na lista
do $do$ begin
  if not exists (select 1 from kv_market_events) then
    insert into kv_market_events(at, kind, item, qty, price, order_id, seller, buyer, npc, auto)
      select * from (select created_at at, side, item, qty, price, id, case when side = 'venda' then village_id end, case when side = 'compra' then village_id end, null::text, auto from kv_orders where open
        union all select at, 'negocio', item, qty, price, null, seller, buyer, npc, auto from kv_deals where at > now() - interval '7 days') z order by at;
  end if;
end $do$;

-- ───────── encaixes: compras e vendas com vilas NPC também contam como negócio ─────────
do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_npc', '  return total;', '  insert into kv_deals(item, qty, price, seller, buyer, npc) values (p_item, p_qty, case when p_side = ''compra'' then (pr->>''buy'')::numeric else (pr->>''sell'')::numeric end,
    case when p_side <> ''compra'' then v.id end, case when p_side = ''compra'' then v.id end, n.name);
  return total;'),
    ('kv_world_tick', '  perform kv_close_season();', '  begin perform kv_market_npc_tick(); exception when others then raise warning ''mercado ao vivo: %'', sqlerrm; end;
  perform kv_close_season();')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_market_on_order(), kv_market_on_deal(), kv_market_npc_tick() from public, anon, authenticated;
revoke all on function kv_market_live(text) from public, anon;
grant execute on function kv_market_live(text) to authenticated;
