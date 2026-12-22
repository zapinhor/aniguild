-- "Comprar até X": a ordem de compra vale para qualquer oferta até esse preço, de jogador ou de vila NPC, da mais barata para a mais cara.
-- Quem compra paga sempre o preço pedido por quem vende; o que foi reservado a mais volta na hora.
drop function if exists kv_match(bigint);
create or replace function kv_match(p_id bigint, p_log boolean default false) returns numeric language plpgsql set search_path to 'public' as $$
declare o kv_orders; x record; n kv_npc_villages; q numeric; got numeric := 0; seller uuid; buyer uuid; left_q numeric; np numeric; lim numeric; iname text;
begin
  select * into o from kv_orders where id = p_id and open for update;
  if o.id is null then return 0; end if;
  left_q := o.qty - o.filled; iname := kv_item_defs()->o.item->>'name';
  if o.side = 'compra' then np := (kv_npc_prices(o.village_id, o.item)->>'buy')::numeric; if np > o.price then np := null; end if; end if;
  -- 1: jogadores até o preço das vilas NPC · 2: vilas NPC · 3: jogadores mais caros que elas, ainda dentro do limite
  for fase in 1..case when np is null then 1 else 3 end loop
    exit when left_q <= 0;
    if fase = 2 then
      for n in select * from kv_npc_villages y where y.sells ? o.item order by kv_npc_stock(y, o.item) desc, y.id for update loop
        exit when left_q <= 0;
        q := least(left_q, kv_npc_stock(n, o.item));
        continue when q < 1;
        perform kv_npc_take(n.id, o.item, q); perform kv_give(o.village_id, o.item, q);
        if np < o.price then perform kv_give(o.village_id, 'ryo', q * (o.price - np)); end if;
        insert into kv_deals(item, qty, price, buyer, npc, auto) values (o.item, q, np, o.village_id, n.name, o.auto);
        if p_log then perform kv_log_add(o.village_id, 'mercado', format('Mercado: comprou %s %s por %s ryō cada de %s.', q, iname, np, n.name)); end if;
        left_q := left_q - q; got := got + q;
      end loop;
      continue;
    end if;
    for x in select k.*, case when o.side = 'compra' then kv_ask(k.village_id, o.village_id, k.item, k.price) else kv_ask(o.village_id, k.village_id, k.item, o.price) end as deal
        from kv_orders k where k.open and k.item = o.item and k.side <> o.side and k.village_id <> o.village_id
          and not kv_embargoed(o.village_id, k.village_id)
          and (o.side = 'compra' and kv_ask(k.village_id, o.village_id, k.item, k.price) <= case when fase = 1 then coalesce(np, o.price) else o.price end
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
  end loop;
  if got > 0 then update kv_orders set filled = filled + got, open = (filled + got) < qty where id = o.id; end if;
  return got;
end $$;

create or replace function kv_order(p_side text, p_item text, p_qty numeric, p_price numeric) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); oid bigint; got numeric; antes numeric;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 2, 'O mercado');
  if kv_item_defs()->p_item is null then raise exception 'Item inválido.'; end if;
  p_qty := floor(p_qty); p_price := round(p_price, 2);
  if p_qty is null or p_price is null or p_qty < 1 or p_price <= 0 then raise exception 'Quantidade e preço precisam ser positivos.'; end if;
  if p_side = 'venda' then perform kv_take(v.id, p_item, p_qty);
  elsif p_side = 'compra' then perform kv_take(v.id, 'ryo', p_qty * p_price);
  else raise exception 'Lado inválido.'; end if;
  insert into kv_orders(village_id, side, item, qty, price) values (v.id, p_side, p_item, p_qty, p_price) returning id into oid;
  antes := kv_has(v.id, 'ryo');
  got := kv_match(oid);
  -- paid: preço médio pago por unidade, já sem o que voltou
  return jsonb_build_object('filled', got, 'left', p_qty - got, 'paid', case when p_side = 'compra' and got > 0 then round((got * p_price - (kv_has(v.id, 'ryo') - antes)) / got, 2) end);
end $$;

-- as compras abertas tentam de novo com o relógio do mundo: estoque reposto das NPCs, preço que baixou, embargo que caiu
create or replace function kv_orders_run() returns void language plpgsql set search_path to 'public' as $$
declare o kv_orders;
begin
  for o in select k.* from kv_orders k join kv_villages v on v.id = k.village_id and v.status = 'ativa' where k.open and k.side = 'compra' order by k.price desc, k.id loop perform kv_match(o.id, true); end loop;
end $$;
revoke all on function kv_match(bigint, boolean), kv_orders_run() from public, anon, authenticated;

do $do$ declare d text; a text := $q$  begin perform kv_npc_trade(); exception$q$; begin
  select pg_get_functiondef('public.kv_world_tick()'::regprocedure) into d;
  if position('kv_orders_run' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'kv_world_tick: trecho não encontrado'; end if;
  execute replace(d, a, $q$  begin perform kv_orders_run(); exception when others then raise warning 'compras abertas: %', sqlerrm; end;
$q$ || a);
end $do$;
