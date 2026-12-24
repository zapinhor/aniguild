-- Mercado automático por hora: a cada hora cheia a vitrine passa a ter a % escolhida do estoque total, e a verba de compra passa a ser a % escolhida do ryō total.
set local lock_timeout = '4s';
alter table kv_auto_sell add column if not exists hour timestamptz not null default date_trunc('hour', now()), add column if not exists idle int not null default 0;
alter table kv_auto_buy add column if not exists hour timestamptz not null default date_trunc('hour', now());

-- a sobra da hora anterior continua na vitrine e conta no total, então a vitrine nunca acumula além da %. idle = horas seguidas sem esgotar.
create or replace function kv_auto_hour() returns void language plpgsql security definer set search_path to 'public' as $$
declare v record; s kv_auto_sell; o kv_orders; h timestamptz := date_trunc('hour', now()); parado numeric; total numeric; q numeric;
begin
  for v in select x.id from kv_villages x where x.status = 'ativa' and (exists (select 1 from kv_auto_sell a where a.village_id = x.id and a.hour < h) or exists (select 1 from kv_auto_buy b where b.village_id = x.id and b.hour < h)) order by x.id loop
    begin
      perform 1 from kv_villages where id = v.id for update;
      perform kv_process(v.id);
      if kv_torre(v.id) < 2 then continue; end if;
      for s in select * from kv_auto_sell where village_id = v.id and hour < h order by item loop
        select * into o from kv_orders where village_id = v.id and item = s.item and auto and open for update;
        parado := coalesce(o.qty - o.filled, 0); total := kv_has(v.id, s.item) + parado;
        q := greatest(0, least(greatest(1, floor(total * s.pct / 100.0)), floor(total - s.keep)));
        if q > parado then
          perform kv_take(v.id, s.item, q - parado);
          if o.id is null then insert into kv_orders(village_id, side, item, qty, price, auto) values (v.id, 'venda', s.item, q, s.price, true);
          else update kv_orders set qty = filled + q, price = s.price where id = o.id; end if;
        elsif q < parado then
          perform kv_give(v.id, s.item, parado - q);
          update kv_orders set qty = case when q > 0 then filled + q else qty end, open = q > 0 where id = o.id;
        end if;
        update kv_auto_sell set hour = h, idle = case when parado > 0 then idle + 1 else 0 end where village_id = v.id and item = s.item;
      end loop;
      update kv_auto_buy set hour = h, budget = floor(kv_has(v.id, 'ryo') * pct / 100.0) where village_id = v.id and hour < h;
    exception when others then raise warning 'hora do mercado, vila %: %', v.id, sqlerrm; end;
  end loop;
end $$;
revoke all on function kv_auto_hour() from public, anon, authenticated;

do $do$
declare p record; d text;
begin
  for p in select * from (values
    ('kv_world_tick', $a$begin perform kv_auto_run(); exception$a$, $b$begin perform kv_auto_hour(); exception when others then raise warning 'hora do mercado: %', sqlerrm; end;
  begin perform kv_auto_run(); exception$b$),
    ('kv_auto_run', $a$where a.npc loop$a$, $b$where a.npc and a.idle >= 24 loop$b$),
    ('kv_auto_run', $a$q := floor(s.left_q - greatest(1, s.rate));$a$, $b$q := s.left_q;$b$),
    ('kv_auto_run', $a$values (s.item, q, (pr->>'sell')::numeric, s.village_id, true, n.name);$a$, $b$values (s.item, q, (pr->>'sell')::numeric, s.village_id, true, n.name);
    update kv_auto_sell set idle = 0 where village_id = s.village_id and item = s.item;$b$),
    ('kv_trade', $a$'lot', kv_auto_lot(a.rate), $a$, ''),
    ('kv_auto_sell_set', $a$100%% da produção.$a$, $b$100%% do estoque por hora.$b$),
    ('kv_auto_buy_set', $a$100%% da renda. Restam$a$, $b$100%% do ryō. Restam$b$),
    ('kv_process', $a$ perform kv_auto_income(v.id, earned);$a$, ''),
    ('kv_process', $a$perform kv_auto_income(v.id, kv_boost(v.id, 'ryo') * adults * kv_cfg('income_per_adult') * early * kv_cfg('prod_mult') * (1 + 0.15 * b_banco) * d * v.tax / 100.0);$a$, ''),
    ('kv_process', $a$perform kv_auto_accrue(v.id, d, jsonb_build_object('food', prod_food, 'wood', prod_wood, 'stone', prod_stone, 'armas', prod_arms, kv_regional(v.country), prod_reg));$a$, ''),
    ('kv_resolve_ambush', $a$perform kv_auto_income(va.id, coalesce((loot->>'ryo')::numeric, 0));$a$, ''),
    ('kv_kage_done', $a$perform kv_auto_income(k.village_id, ryo);$a$, '')) z(f, a, b) loop
    select pg_get_functiondef(q.oid) into strict d from pg_proc q where q.proname = p.f and q.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, p.a, ''))) / length(p.a) <> 1 then raise exception '% mudou: %', p.f, left(p.a, 60); end if;
    execute replace(d, p.a, p.b);
  end loop;
end $do$;
drop function kv_auto_accrue(uuid, numeric, jsonb), kv_auto_income(uuid, numeric), kv_auto_lot(numeric);
alter table kv_auto_sell drop column pending, drop column rate;

-- quem já usava: a % agora vale por hora sobre o total, então o que passava de 10% baixa para 10% e a vila é avisada
do $do$
declare r record;
begin
  for r in select v.id, exists (select 1 from kv_auto_sell a where a.village_id = v.id and a.pct > 10) or exists (select 1 from kv_auto_buy b where b.village_id = v.id and b.pct > 10) alta
      from kv_villages v where exists (select 1 from kv_auto_sell a where a.village_id = v.id) or exists (select 1 from kv_auto_buy b where b.village_id = v.id) loop
    update kv_auto_sell set pct = 10 where village_id = r.id and pct > 10;
    update kv_auto_buy set pct = 10 where village_id = r.id and pct > 10;
    perform kv_log_add(r.id, 'mercado', 'O mercado automático mudou: agora, a cada hora cheia, ele põe à venda a % escolhida de todo o estoque e separa para compras a % escolhida de todo o ryō.' || case when r.alta then ' O que estava acima de 10% foi reduzido para 10%, para não esvaziar a vila. Você pode mudar no Mercado.' else ' Confira as suas porcentagens no Mercado.' end);
  end loop;
end $do$;
