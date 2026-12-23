-- Extrato do ryō: toda entrada e saída da vila, com o motivo. Guarda 7 dias.
create table if not exists kv_cash (
  id bigint generated always as identity primary key, village_id uuid not null, at timestamptz not null default now(), cat text not null, amount numeric not null,
  back boolean not null default false,   -- devolução (lance coberto, pedido cancelado): abate das saídas em vez de contar como ganho
  item text, qty numeric, price numeric, other text);
create index if not exists kv_cash_village_at on kv_cash (village_id, at desc);
alter table kv_cash enable row level security;
revoke all on kv_cash from public, anon, authenticated;

-- motivo a partir da função do jogo que mexeu no ryō
create or replace function kv_cash_cat(fn text) returns text language sql immutable set search_path to 'public' as $$
  select case
    when fn = 'kv_process' then 'missao' when fn = 'kv_resolve_expedition' then 'expedicao' when fn = 'kv_patrol_tick' then 'patrulha'
    when fn in ('kv_auto_run','kv_match','kv_npc','kv_npc_trade','kv_buy_from','kv_order','kv_order_cancel') then 'mercado'
    when fn = 'kv_run_routes' then 'rota' when fn like 'kv\_auction%' then 'leilao' when fn like 'kv\_bet%' then 'aposta'
    when fn like 'kv\_build%' then 'construcao' when fn like 'kv\_kage%' then 'kage'
    when fn like 'kv\_lease%' or fn like 'kv\_cargo%' or fn like 'kv\_station%' or fn = 'kv_reserve_tick' then 'reserva'
    when fn like 'kv\_pact%' or fn in ('kv_unwed','kv_ransom_home','kv_loan_guard') then 'negocio' when fn like 'kv\_proposal%' then 'casamento'
    when fn in ('kv_resolve_attack','kv_resolve_ambush') then 'guerra' when fn = 'kv_threat_tick' then 'ameaca' when fn in ('kv_event_enter','kv_finish_event') then 'lendario'
    when fn = 'kv_gift' then 'presente' when fn like 'kv\_alliance%' then 'alianca' when fn = 'kv_festival' then 'festival' when fn = 'kv_council_answer' then 'conselho'
    when fn = 'kv_work_give' then 'obrapais' when fn = 'kv_goal_claim' then 'meta' when fn in ('kv_redeem','kv_invite_reward') then 'codigo' when fn = 'kv_found' then 'fundacao'
    else 'outros' end $$;

-- impostos, salários e patrulha entram a toda hora: somam em uma linha por hora
create or replace function kv_cash_add(v uuid, c text, x numeric, hourly boolean, b boolean default false) returns void language plpgsql set search_path to 'public' as $$
begin
  if x = 0 then return; end if;
  if hourly then
    update kv_cash set amount = amount + x where id = (select id from kv_cash where village_id = v and cat = c and at >= date_trunc('hour', now()) order by at desc limit 1);
    if found then return; end if;
  end if;
  insert into kv_cash(village_id, cat, amount, back) values (v, c, x, b);
end $$;

create or replace function kv_cash_log() returns trigger language plpgsql set search_path to 'public' as $$
declare st text; fn text; direto boolean := true; m text; c text; x numeric := new.ryo - old.ryo; b boolean := false;
begin
  get diagnostics st = pg_context;
  for m in select r[1] from regexp_matches(st, 'function (?:public\.)?(kv_[a-z_0-9]+)\(', 'g') r loop
    continue when m = 'kv_cash_log';
    if m in ('kv_give','kv_take','kv_earn') then direto := false; continue; end if;
    fn := m; exit;
  end loop;
  if fn = 'kv_process' and direto then return null; end if;   -- impostos e salários: kv_cash_tax separa os dois
  c := kv_cash_cat(coalesce(fn, ''));
  if c = 'mercado' then c := case when fn in ('kv_auto_run','kv_npc','kv_npc_trade','kv_buy_from') and x > 0 then 'venda' else 'compra' end; b := x > 0 and c = 'compra'; end if;
  if x > 0 and fn in ('kv_auction_bid','kv_auction_hunt','kv_lease_answer','kv_lease_cancel','kv_cargo_back','kv_reserve_tick','kv_pact_answer','kv_pact_cancel','kv_pacts_tick','kv_pact_move','kv_unwed','kv_finish_event','kv_kage_afk','kv_kage_afk_stop') then b := true; end if;
  perform kv_cash_add(new.id, c, x, c = 'patrulha', b);
  return null;
exception when others then raise warning 'extrato: %', sqlerrm; return null;   -- o extrato nunca pode travar o jogo
end $$;

create or replace function kv_cash_tax(v uuid, p_old numeric, p_gross numeric, p_net numeric) returns void language plpgsql set search_path to 'public' as $$
declare x record;
begin
  select ryo, master into x from kv_villages where id = v;
  if x.master then return; end if;
  perform kv_cash_add(v, 'imposto', x.ryo - p_old + (p_gross - p_net), true);
  perform kv_cash_add(v, 'salario', p_net - p_gross, true);
exception when others then raise warning 'extrato: %', sqlerrm;
end $$;

-- negócio ou pedido do mercado: completa a linha com item, quantidade, preço e com quem foi
create or replace function kv_cash_deal() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if tg_table_name = 'kv_orders' then
    if new.side = 'compra' then update kv_cash set item = new.item, qty = new.qty, price = new.price, other = 'pedido' where id = (select max(id) from kv_cash where village_id = new.village_id and at = now() and cat = 'compra' and amount < 0 and item is null); end if;
    return null;
  end if;
  if new.seller is not null then
    update kv_cash set cat = 'venda', back = false, item = new.item, qty = new.qty, price = new.price, other = coalesce(new.npc, (select name from kv_villages where id = new.buyer))
      where id = (select max(id) from kv_cash where village_id = new.seller and at = now() and cat in ('venda','compra') and amount > 0 and item is null); end if;
  if new.buyer is not null then
    update kv_cash set item = new.item, qty = new.qty, price = new.price, other = coalesce(new.npc, (select name from kv_villages where id = new.seller))
      where id = (select max(id) from kv_cash where village_id = new.buyer and at = now() and cat = 'compra' and amount < 0 and item is null); end if;
  return null;
exception when others then raise warning 'extrato: %', sqlerrm; return null;
end $$;

create or replace trigger kv_cash_log after update of ryo on kv_villages for each row when (old.ryo is distinct from new.ryo and not new.master) execute function kv_cash_log();
create or replace trigger kv_cash_deal after insert on kv_deals for each row execute function kv_cash_deal();
create or replace trigger kv_cash_order after insert on kv_orders for each row when (not new.auto) execute function kv_cash_deal();

do $do$ declare d text; r record; begin
  for r in select * from (values
    ('kv_process(uuid)', $a$  earned := greatest(least(earned, kv_cfg('wage_floor')), earned - wage);$a$, $b$  perform set_config('kv.bruto', earned::text, true);
  earned := greatest(least(earned, kv_cfg('wage_floor')), earned - wage);$b$),
    ('kv_process(uuid)', $a$  perform kv_spill(v.id, earned - greatest(coalesce(vault, earned), old_ryo));$a$, $b$  perform kv_cash_tax(v.id, old_ryo, current_setting('kv.bruto')::numeric, earned);
  perform kv_spill(v.id, earned - greatest(coalesce(vault, earned), old_ryo));$b$),
    ('kv_world_tick()', $a$  delete from kv_feed where at < now() - interval '30 days';$a$, $b$  delete from kv_feed where at < now() - interval '30 days';
  delete from kv_cash where at < now() - interval '7 days';$b$)) z(f, a, b) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado: %', r.f, left(r.a, 60); end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

create or replace function kv_cashflow(p_days int default 1, p_market boolean default false, p_cat text default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); de timestamptz := now() - make_interval(days => greatest(1, least(7, coalesce(p_days, 1))));
begin
  return jsonb_build_object('since', (select min(at) from kv_cash where village_id = v.id and cat not in ('venda','compra')),
    'cats', (select coalesce(jsonb_agg(jsonb_build_object('cat', cat, 'in', round(greatest(0, e) + greatest(0, -s), 2), 'out', round(greatest(0, s), 2), 'n', n) order by greatest(abs(e), abs(s)) desc), '[]')
      from (select cat, coalesce(sum(amount) filter (where amount > 0 and not back), 0) e, coalesce(-sum(amount) filter (where amount < 0 or back), 0) s, count(*) n
        from kv_cash where village_id = v.id and at > de and (not p_market or cat in ('venda','compra')) group by cat) z),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'cat', cat, 'v', round(amount, 2), 'back', back, 'item', item, 'qty', qty, 'price', price, 'other', other) order by at desc, id desc), '[]')
      from (select * from kv_cash where village_id = v.id and at > de and (not p_market or cat in ('venda','compra')) and (p_cat is null or cat = p_cat) order by at desc, id desc limit 80) z),
    'items', case when p_market then (select coalesce(jsonb_agg(jsonb_build_object('item', item, 'sq', sq, 'sv', round(sv), 'bq', bq, 'bv', round(bv)) order by sv + bv desc), '[]')
      from (select item, coalesce(sum(qty) filter (where seller = v.id), 0) sq, coalesce(sum(qty * price) filter (where seller = v.id), 0) sv, coalesce(sum(qty) filter (where buyer = v.id), 0) bq, coalesce(sum(qty * price) filter (where buyer = v.id), 0) bv
        from kv_deals where (seller = v.id or buyer = v.id) and at > de group by item) z) end);
end $$;

revoke all on function kv_cash_cat(text), kv_cash_add(uuid, text, numeric, boolean, boolean), kv_cash_log(), kv_cash_tax(uuid, numeric, numeric, numeric), kv_cash_deal() from public, anon, authenticated;
revoke all on function kv_cashflow(int, boolean, text) from public, anon; grant execute on function kv_cashflow(int, boolean, text) to authenticated;

-- o mercado já tinha histórico: entra no extrato (vendas com a taxa atual da vila)
insert into kv_cash(village_id, at, cat, amount, item, qty, price, other)
  select * from (select d.seller, d.at, 'venda', round(d.qty * d.price * (1 - kv_fee(d.seller)), 2), d.item, d.qty, d.price, coalesce(d.npc, b.name) from kv_deals d join kv_villages s on s.id = d.seller and not s.master left join kv_villages b on b.id = d.buyer
    union all select d.buyer, d.at, 'compra', -round(d.qty * d.price, 2), d.item, d.qty, d.price, coalesce(d.npc, s.name) from kv_deals d join kv_villages b on b.id = d.buyer and not b.master left join kv_villages s on s.id = d.seller) z(v, at, c, x, i, q, p, o)
  where at > now() - interval '7 days' and not exists (select 1 from kv_cash) order by at;
