-- Comércio automático: a produção separada sai em lotes (6 por dia) em vez de 1 em 1, as compras também,
-- e a tela passa a saber por que uma venda ou compra está parada.

-- lote de venda: 4 horas da parte separada da produção
create or replace function kv_auto_lot(p_rate numeric) returns numeric language sql immutable set search_path to 'public' as $$ select greatest(1, ceil(coalesce(p_rate, 0) / 6.0)) $$;

create or replace function kv_auto_accrue(v uuid, d numeric, prod jsonb) returns void language plpgsql set search_path to 'public' as $$
declare s kv_auto_sell; made numeric; q numeric; o kv_orders; lot numeric; nova boolean;
begin
  if kv_torre(v) < 2 then return; end if;
  for s in select * from kv_auto_sell where village_id = v loop
    made := coalesce((prod->>s.item)::numeric, 0) * s.pct / 100.0;
    nova := s.rate = 0;
    if d > 0 then s.rate := made / d; end if;
    lot := kv_auto_lot(s.rate);
    select * into o from kv_orders where village_id = v and item = s.item and auto and open for update;
    if coalesce(o.qty - o.filled, 0) < greatest(20, s.rate * 5) then s.pending := s.pending + made; end if;
    -- venda recém-ligada: o primeiro lote sai adiantado do estoque e é descontado dos próximos
    q := case when nova and s.rate > 0 and o.id is null then greatest(lot, floor(s.pending)) when s.pending >= lot then floor(s.pending) else 0 end;
    q := least(q, floor(kv_has(v, s.item) - s.keep));
    if q >= 1 then
      perform kv_take(v, s.item, q); s.pending := s.pending - q;
      if o.id is null then insert into kv_orders(village_id, side, item, qty, price, auto) values (v, 'venda', s.item, q, s.price, true);
      else update kv_orders set qty = qty + q, price = s.price where id = o.id; end if;
    end if;
    update kv_auto_sell set pending = least(s.pending, greatest(20, s.rate)), rate = s.rate where village_id = v and item = s.item;
  end loop;
end $$;

-- compra automática e vilas NPC esperam juntar pelo menos 5 unidades (ou 100 ryō), a não ser que seja o resto da oferta
do $do$ declare d text; r record; begin
  for r in select * from (values
    ('kv_auto_run()', $a$q := least(x.qty - x.filled, floor(pay / x.ask), floor(b.max_stock - stock));
      continue when q < 1;$a$, $b$q := least(x.qty - x.filled, floor(pay / x.ask), floor(b.max_stock - stock));
      continue when q < 1 or q < least(5, x.qty - x.filled) and q * x.ask < 100;$b$),
    ('kv_auto_run()', $a$q := least(kv_npc_stock(n, b.item), floor(pay / x.p), floor(b.max_stock - stock));
        continue when q < 1;$a$, $b$q := least(kv_npc_stock(n, b.item), floor(pay / x.p), floor(b.max_stock - stock));
        continue when q < 1 or q < 5 and q * x.p < 100;$b$),
    ('kv_npc_trade()', $a$q := least(o.qty - o.filled, floor((pay - spent) / o.price));
      continue when q < 1;$a$, $b$q := least(o.qty - o.filled, floor((pay - spent) / o.price));
      continue when q < 1 or q < least(5, o.qty - o.filled) and q * o.price < 100;$b$)) z(f, a, b) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado: %', r.f, left(r.a, 60); end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

create or replace function kv_trade() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return jsonb_build_object('torre', kv_torre(v.id), 'regional', kv_regional(v.country), 'fee', kv_fee(v.id),
    'sells', (select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('listed', coalesce((select k.qty - k.filled from kv_orders k where k.village_id = v.id and k.item = a.item and k.auto and k.open), 0),
        'lot', kv_auto_lot(a.rate), 'npc_price', kv_npc_prices(v.id, a.item)->'sell') || (select jsonb_build_object('sold', coalesce(sum(d.qty), 0), 'got', coalesce(sum(d.qty * d.price), 0))
          from kv_deals d where d.seller = v.id and d.item = a.item and d.auto and d.at > now() - interval '1 day') order by a.item), '[]') from kv_auto_sell a where a.village_id = v.id),
    'buys', (select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('stock', kv_has(v.id, a.item), 'npc_price', kv_npc_prices(v.id, a.item)->'buy',
        'bought', (select coalesce(sum(d.qty), 0) from kv_deals d where d.buyer = v.id and d.item = a.item and d.auto and d.at > now() - interval '1 day')) order by a.item), '[]') from kv_auto_buy a where a.village_id = v.id),
    -- por item: menor preço das NPCs e dos jogadores para comprar; até quanto NPCs e jogadores pagam para vender
    'market', (select jsonb_object_agg(i.k, jsonb_build_object('npc', kv_npc_prices(v.id, i.k)->'buy',
        'ask', (select min(kv_ask(k.village_id, v.id, k.item, k.price)) from kv_orders k where k.open and k.side = 'venda' and k.item = i.k and k.village_id <> v.id and not kv_embargoed(k.village_id, v.id) and kv_relation(v.id, k.village_id) <> 'inimigo'),
        'npc_limit', case when exists (select 1 from kv_npc_villages n where i.k = any(n.buys)) then kv_npc_limit(i.k) end,
        'bid', greatest((select max(k.price) from kv_orders k where k.open and k.side = 'compra' and k.item = i.k and k.village_id <> v.id and not kv_embargoed(k.village_id, v.id)),
          (select max(a.max_price) from kv_auto_buy a join kv_villages x on x.id = a.village_id and x.status = 'ativa' where a.item = i.k and a.village_id <> v.id and a.budget >= a.max_price and kv_has(x.id, i.k) < a.max_stock and not kv_embargoed(a.village_id, v.id)))))
      from jsonb_object_keys(kv_item_defs()) i(k)),
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.item nulls first, r.id), '[]') from kv_price_rules r where r.village_id = v.id),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'relation', kv_relation(v.id, x.id),
        'marked', exists (select 1 from kv_enemies where village_id = v.id and enemy_id = x.id)) order by x.name), '[]') from kv_villages x where x.status = 'ativa' and x.id <> v.id),
    'earned', (select coalesce(sum(qty * price), 0) from kv_deals where seller = v.id and auto and at > now() - interval '1 day'),
    'spent', (select coalesce(sum(qty * price), 0) from kv_deals where buyer = v.id and auto and at > now() - interval '1 day'),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('at', d.at, 'item', d.item, 'qty', d.qty, 'price', d.price, 'sold', coalesce(d.seller = v.id, false), 'auto', d.auto,
        'other', coalesce(d.npc, (select name from kv_villages where id = case when d.seller = v.id then d.buyer else d.seller end), 'vila NPC')) order by d.id desc), '[]')
      from (select * from kv_deals where seller = v.id or buyer = v.id order by id desc limit 15) d));
end $$;

revoke all on function kv_auto_lot(numeric), kv_auto_accrue(uuid, numeric, jsonb) from public, anon, authenticated;
revoke all on function kv_trade() from public, anon; grant execute on function kv_trade() to authenticated;

-- quem já vendia de 1 em 1 recebe o próximo lote logo, em vez de esperar 4 horas
update kv_auto_sell a set pending = greatest(a.pending, kv_auto_lot(a.rate)) where not exists (select 1 from kv_orders k where k.village_id = a.village_id and k.item = a.item and k.auto and k.open);
