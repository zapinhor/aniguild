-- Mais vilas NPC vendendo no mercado: pelo menos 3 para cada item, cada uma com o seu preço. As novas são só da loja (shop): não entram no mapa ao vivo nem nas caravanas.
alter table kv_npc_villages add column if not exists ask jsonb not null default '{}';        -- multiplicador do preço por item (1 = preço padrão de vila NPC)
alter table kv_npc_villages add column if not exists shop boolean not null default false;

update kv_npc_villages n set ask = z.a::jsonb from (values
  ('Vila do Arroz', '{"food":0.95,"seda":1.05}'), ('Porto das Ondas', '{"food":1.05}'), ('Vila da Cachoeira', '{"ervas":0.95}'), ('Vila da Chuva', '{"seda":0.95,"papel_selo":1.05}'),
  ('Vila da Grama', '{"papel_selo":0.95}'), ('Vila das Fontes Termais', '{"ervas":1.05}')) z(nome, a) where n.name = z.nome;

insert into kv_npc_villages(name, land, sells, buys, ask, shop) values
  ('Vila dos Artesãos', 'rio', '{"armas":12,"metal_condutor":20,"ferro":40}', '{}', '{"armas":0.9,"metal_condutor":1.15,"ferro":1.2}', true),
  ('Vila de Nadeshiko', 'nadeshiko', '{"seda":20,"ervas":35,"papel_selo":20}', '{}', '{"seda":0.9,"ervas":1.1,"papel_selo":1.2}', true),
  ('Feira dos Pássaros', 'passaro', '{"food":300,"wood":250,"seda":30}', '{}', '{"food":1.1,"wood":0.9,"seda":1.25}', true),
  ('Vila da Neve', 'neve', '{"ferro":35,"polvora":20,"metal_condutor":15,"cristal_chakra":1}', '{}', '{"ferro":0.85,"polvora":1.2,"metal_condutor":0.85,"cristal_chakra":1.75}', true),
  ('Cais do País do Chá', 'cha', '{"sal":50,"ervas":30,"food":250}', '{}', '{"sal":0.85,"ervas":0.85,"food":0.85}', true),
  ('Caravana do Deserto', 'vento', '{"sal":60,"polvora":20,"stone":250}', '{}', '{"sal":1.2,"polvora":0.85,"stone":1.15}', true),
  ('Pedreira das Joias', 'terra', '{"stone":200,"wood":200,"metal_meteoro":1,"cristal_chakra":1}', '{}', '{"stone":0.85,"wood":1.15,"metal_meteoro":1.75,"cristal_chakra":2.1}', true),
  ('Templo do Fogo', 'fogo', '{"papel_selo":20,"pergaminho":1}', '{}', '{"papel_selo":0.85,"pergaminho":1.75}', true),
  ('Mercado Negro', 'sombra', '{"armas":20,"pergaminho":1,"metal_meteoro":1}', '{}', '{"armas":1.3,"pergaminho":2.25,"metal_meteoro":2.25}', true)
on conflict (name) do nothing;
update kv_npc_villages set stock = (select jsonb_object_agg(key, value::numeric * 3) from jsonb_each_text(sells)), last_tick = now() where stock = '{}';
update kv_npc_villages set shown = stock where shop and shown = '{}';   -- sem anunciar tudo como reposto

-- quanto a vila NPC cobra da sua vila (comerciante dá 10% de desconto)
create or replace function kv_npc_ask(v uuid, n kv_npc_villages, it text) returns numeric language sql stable set search_path to 'public' as $$
  select case when n.sells ? it then round((kv_item_defs()->it->>'price')::numeric * coalesce((n.ask->>it)::numeric, 1)
    * case when exists (select 1 from kv_residents where village_id = v and status = 'morador' and job = 'comerciante') then 1.8 else 2.0 end, 2) end $$;
-- buy: o menor preço entre as vilas NPC com estoque (sem estoque nenhum, o menor de todos)
create or replace function kv_npc_prices(v uuid, p_item text) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object(
    'buy', (select z.p from (select kv_npc_ask(v, y, p_item) p, kv_npc_stock(y, p_item) st from kv_npc_villages y where y.sells ? p_item) z order by z.st < 1, z.p limit 1),
    'sell', round((kv_item_defs()->p_item->>'price')::numeric * case when exists (select 1 from kv_residents where village_id = v and status = 'morador' and job = 'comerciante') then 0.4 else 0.35 end, 2)) $$;
revoke all on function kv_npc_ask(uuid, kv_npc_villages, text), kv_npc_prices(uuid, text) from public, anon, authenticated;

create or replace function kv_match(p_id bigint, p_log boolean default false) returns numeric language plpgsql set search_path to 'public' as $$
declare o kv_orders; x record; f record; n kv_npc_villages; q numeric; got numeric := 0; seller uuid; buyer uuid; left_q numeric; lim numeric; iname text;
begin
  select * into o from kv_orders where id = p_id and open for update;
  if o.id is null then return 0; end if;
  left_q := o.qty - o.filled; iname := kv_item_defs()->o.item->>'name';
  -- do mais barato para o mais caro: antes de cada vila NPC, os jogadores que cobram até o preço dela; no fim, os jogadores até o limite
  for f in select z.id, z.p from (select y.id, kv_npc_ask(o.village_id, y, o.item) p, kv_npc_stock(y, o.item) st from kv_npc_villages y where o.side = 'compra' and y.sells ? o.item union all select null, o.price, 0) z
      where z.p <= o.price order by z.p, z.id is null, z.st desc, z.id loop
    exit when left_q <= 0;
    for x in select k.*, case when o.side = 'compra' then kv_ask(k.village_id, o.village_id, k.item, k.price) else kv_ask(o.village_id, k.village_id, k.item, o.price) end as deal
        from kv_orders k where k.open and k.item = o.item and k.side <> o.side and k.village_id <> o.village_id
          and not kv_embargoed(o.village_id, k.village_id)
          and (o.side = 'compra' and kv_ask(k.village_id, o.village_id, k.item, k.price) <= f.p
            or o.side = 'venda' and k.price >= kv_ask(o.village_id, k.village_id, k.item, o.price))
        order by case when o.side = 'compra' then kv_ask(k.village_id, o.village_id, k.item, k.price) else -k.price end, k.id for update of k loop
      exit when left_q <= 0;
      q := least(left_q, x.qty - x.filled);
      continue when q <= 0;
      seller := case when o.side = 'venda' then o.village_id else x.village_id end;
      buyer := case when o.side = 'compra' then o.village_id else x.village_id end;
      perform kv_give(buyer, o.item, q);
      perform kv_give(seller, 'ryo', q * x.deal * (1 - kv_fee(seller)));
      lim := case when o.side = 'compra' then o.price else x.price end;   -- o que o comprador tinha reservado por unidade
      if lim > x.deal then perform kv_give(buyer, 'ryo', q * (lim - x.deal)); end if;
      update kv_orders set filled = filled + q, open = (filled + q) < qty where id = x.id;
      insert into kv_deals(item, qty, price, seller, buyer, auto) values (o.item, q, x.deal, seller, buyer, o.auto or x.auto);
      if not x.auto then perform kv_log_add(x.village_id, 'mercado', format('Mercado: %s %s %s por %s ryō cada.', case when x.side = 'venda' then 'vendeu' else 'comprou' end, q, iname, x.deal)); end if;
      if p_log then perform kv_log_add(o.village_id, 'mercado', format('Mercado: %s %s %s por %s ryō cada.', case when o.side = 'venda' then 'vendeu' else 'comprou' end, q, iname, x.deal)); end if;
      left_q := left_q - q; got := got + q;
    end loop;
    if f.id is not null and left_q > 0 then
      select * into n from kv_npc_villages where id = f.id for update;
      q := least(left_q, kv_npc_stock(n, o.item));
      continue when q < 1;
      perform kv_npc_take(n.id, o.item, q); perform kv_give(o.village_id, o.item, q);
      if f.p < o.price then perform kv_give(o.village_id, 'ryo', q * (o.price - f.p)); end if;
      insert into kv_deals(item, qty, price, buyer, npc, auto) values (o.item, q, f.p, o.village_id, n.name, o.auto);
      if p_log then perform kv_log_add(o.village_id, 'mercado', format('Mercado: comprou %s %s por %s ryō cada de %s.', q, iname, f.p, n.name)); end if;
      left_q := left_q - q; got := got + q;
    end if;
  end loop;
  if got > 0 then update kv_orders set filled = filled + got, open = (filled + got) < qty where id = o.id; end if;
  return got;
end $$;

do $do$ declare d text; a int; b int; r record; begin
  for r in select * from (values
    ('kv_market(text)', $q$'sells', n.sells ? p_item, 'buys'$q$, $q$'sells', n.sells ? p_item, 'price', kv_npc_ask(v.id, n, p_item), 'buys'$q$),
    ('kv_market(text)', $q$order by n.sells ? p_item desc, n.name)$q$, $q$order by n.sells ? p_item desc, kv_npc_ask(v.id, n, p_item), n.name)$q$),
    ('kv_npc(text,text,numeric,integer)', $q$if pr->>'buy' is null then raise exception 'As vilas NPC não vendem itens raros. Procure no livro de ofertas.'; end if;$q$, ''),
    ('kv_npc(text,text,numeric,integer)', $q$and x.sells ? p_item order by kv_npc_stock(x, p_item) desc limit 1 for update;$q$, $q$and x.sells ? p_item order by kv_npc_stock(x, p_item) < p_qty, kv_npc_ask(v.id, x, p_item) limit 1 for update;$q$),
    ('kv_npc(text,text,numeric,integer)', $q$total := ceil(p_qty * (pr->>'buy')::numeric);$q$, $q$pr := jsonb_set(pr, '{buy}', to_jsonb(kv_npc_ask(v.id, n, p_item))); total := ceil(p_qty * (pr->>'buy')::numeric);$q$),
    ('kv_npc_trade()', $q$where kv_npc_stock(x, k) > (x.sells->>k)::numeric * 1.5 and exists$q$, $q$where kv_npc_stock(x, k) > (x.sells->>k)::numeric * 1.5 and kv_item_defs()->k->>'kind' <> 'raro' and exists$q$),
    ('kv_npc_convoys()', $q$from kv_npc_villages y where not exists$q$, $q$from kv_npc_villages y where not y.shop and not exists$q$),
    ('kv_world_ops()', $q$'land', land) order by id) from kv_npc_villages)$q$, $q$'land', land) order by id) from kv_npc_villages where not shop)$q$)
  ) z(fn, de, para) loop
    d := pg_get_functiondef(('public.' || r.fn)::regprocedure);
    continue when (r.para <> '' and position(r.para in d) > 0) or (r.para = '' and position('kv_npc_ask' in d) > 0);   -- já aplicado
    if position(r.de in d) = 0 then raise exception '%: trecho não encontrado: %', r.fn, r.de; end if;
    execute replace(d, r.de, r.para);
  end loop;
  -- compra automática: das vilas NPC mais baratas para as mais caras, até o preço máximo
  d := pg_get_functiondef('public.kv_auto_run()'::regprocedure);
  if position('kv_npc_ask' in d) = 0 then
    a := position('    pr := kv_npc_prices(b.village_id, b.item);' in d); b := position('    update kv_auto_buy set budget = greatest' in d);
    if a = 0 or b < a then raise exception 'kv_auto_run: trecho não encontrado'; end if;
    execute substr(d, 1, a - 1) || $q$    if b.npc then
      for x in select z.* from (select y.id, y.name, kv_npc_ask(b.village_id, y, b.item) p from kv_npc_villages y where y.sells ? b.item) z where z.p <= b.max_price order by z.p, z.id loop
        select * into n from kv_npc_villages where id = x.id for update;
        q := least(kv_npc_stock(n, b.item), floor(pay / x.p), floor(b.max_stock - stock));
        continue when q < 1;
        perform kv_take(b.village_id, 'ryo', q * x.p); perform kv_give(b.village_id, b.item, q); perform kv_npc_take(n.id, b.item, q);
        insert into kv_deals(item, qty, price, buyer, auto, npc) values (b.item, q, x.p, b.village_id, true, n.name);
        stock := stock + q; pay := pay - q * x.p; b.budget := b.budget - q * x.p;
      end loop;
    end if;
$q$ || substr(d, b);
  end if;
end $do$;
