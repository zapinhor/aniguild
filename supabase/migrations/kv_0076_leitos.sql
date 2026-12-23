-- Leitos: uma vila cede lugares do hospital, por um preço, aos ninjas de outras vilas em missão ou expedição no país dela.
create table if not exists kv_hosp (village_id uuid primary key references kv_villages(id) on delete cascade, beds int not null default 0, price numeric not null default 50,
  auto_max numeric);   -- auto_max: quanto a vila aceita pagar por ninja nas saídas automáticas (nulo = não reserva)
create table if not exists kv_hosp_asks (
  id bigint generated always as identity primary key, guest uuid not null references kv_villages(id) on delete cascade, host uuid not null references kv_villages(id) on delete cascade, n int not null, dest text not null,
  status text not null default 'aberto', price numeric, created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '24 hours');
create index if not exists kv_hosp_asks_host on kv_hosp_asks (host, status);
create index if not exists kv_hosp_asks_guest on kv_hosp_asks (guest, status);
-- caminho da próxima missão, sorteado antes da partida para o Kage saber por onde a equipe passa
create table if not exists kv_route_plan (village_id uuid not null references kv_villages(id) on delete cascade, code text not null, route text[] not null, at timestamptz not null default now(), primary key (village_id, code));
alter table kv_hosp enable row level security; alter table kv_hosp_asks enable row level security; alter table kv_route_plan enable row level security;
revoke all on kv_hosp, kv_hosp_asks, kv_route_plan from public, anon, authenticated;

alter table kv_missions add column if not exists hosp uuid, add column if not exists hosp_name text, add column if not exists hosp_cut numeric, add column if not exists hosp_price numeric, add column if not exists hosp_deal boolean not null default false;
alter table kv_expeditions add column if not exists hosp uuid, add column if not exists hosp_name text, add column if not exists hosp_cut numeric, add column if not exists hosp_price numeric, add column if not exists hosp_deal boolean not null default false;
create index if not exists kv_missions_hosp on kv_missions (hosp) where hosp is not null and not done;
create index if not exists kv_expeditions_hosp on kv_expeditions (hosp) where hosp is not null and not done;

create or replace function kv_hosp_max(lv int) returns int language sql immutable as $$ select case when lv > 0 then 2 + 2 * lv else 0 end $$;
create or replace function kv_hosp_cut(lv int) returns numeric language sql immutable as $$ select least(0.75, 0.35 + 0.05 * lv) $$;
create or replace function kv_hosp_busy(h uuid) returns int language sql stable set search_path to 'public' as $$
  select (coalesce((select sum(cardinality(ninja_ids)) from kv_missions where hosp = h and not done and ends_at > now()), 0) + coalesce((select sum(cardinality(ninja_ids)) from kv_expeditions where hosp = h and not done and ends_at > now()), 0)
    + coalesce((select sum(n) from kv_hosp_asks where host = h and status = 'aceito' and expires_at > now()), 0))::int $$;
-- abertos a todos: o que o Kage liberou menos quem já veio por essa oferta, sem passar da lotação do hospital
create or replace function kv_hosp_free(h uuid, lv int) returns int language sql stable set search_path to 'public' as $$
  select least((select beds from kv_hosp where village_id = h) - coalesce((select sum(cardinality(ninja_ids)) from kv_missions where hosp = h and not hosp_deal and not done and ends_at > now()), 0)
    - coalesce((select sum(cardinality(ninja_ids)) from kv_expeditions where hosp = h and not hosp_deal and not done and ends_at > now()), 0), kv_hosp_max(lv) - kv_hosp_busy(h))::int $$;
create or replace function kv_hosp_blocked(p_host uuid, p_guest uuid) returns boolean language sql stable set search_path to 'public' as $$ select kv_embargoed(p_host, p_guest) or kv_relation(p_host, p_guest) = 'inimigo' $$;

-- quem recebe os ninjas da vila g nesses países: oferta aberta ou pedido já aceito (o combinado vale mais)
create or replace function kv_hosp_offers(g uuid, lands text[]) returns table(host uuid, name text, country text, level int, cut numeric, price numeric, free int, deal bigint) language sql stable set search_path to 'public' as $$
  select v.id, v.name, v.country, b.lv, kv_hosp_cut(b.lv), coalesce(d.price, o.price), coalesce(d.n, f.free), d.id
  from kv_villages v cross join lateral (select kv_bld(v.id, 'hospital') lv) b left join kv_hosp o on o.village_id = v.id cross join lateral (select case when coalesce(o.beds, 0) > 0 then kv_hosp_free(v.id, b.lv) else 0 end free) f
    left join lateral (select a.id, a.price, a.n from kv_hosp_asks a where a.host = v.id and a.guest = g and a.status = 'aceito' and a.expires_at > now() order by a.id desc limit 1) d on true
  where v.status = 'ativa' and not v.master and v.id <> g and v.country = any(lands) and b.lv > 0 and (d.id is not null or f.free > 0) and not kv_hosp_blocked(v.id, g) $$;

create or replace function kv_hosp_lands(p_v uuid, p_code text, p_region int) returns text[] language plpgsql set search_path to 'public' as $$
declare rt text[];
begin
  if p_region is not null then return (select array[country] from kv_regions where id = p_region); end if;
  rt := kv_pick_route((select country from kv_villages where id = p_v), p_code, p_v);
  if cardinality(rt) > 0 then insert into kv_route_plan(village_id, code, route) values (p_v, p_code, rt) on conflict (village_id, code) do update set route = excluded.route, at = case when kv_route_plan.route = excluded.route then kv_route_plan.at else now() end; end if;
  return rt;
end $$;

-- na partida: reserva os leitos, cobra e paga a vila que recebe
create or replace function kv_hosp_ins() returns trigger language plpgsql set search_path to 'public' as $$
declare h text := nullif(current_setting('kv.hosp', true), ''); mx numeric := nullif(current_setting('kv.hosp_max', true), '')::numeric; lands text[]; o record; k int := cardinality(new.ninja_ids); lim numeric; mortal boolean; gname text;
begin
  if new.village_id is null then return new; end if;
  if tg_table_name = 'kv_missions' then
    delete from kv_route_plan where village_id = new.village_id and code = new.code;
    lands := new.route; mortal := kv_mission_defs()->new.code->>'rank' not in ('D', 'C');
  else
    select array[g.country], kv_region_defs()->g.kind->>'fail' in ('morte', 'ferido_grave') into lands, mortal from kv_regions g where g.id = new.region_id;
  end if;
  if h = 'nao' or coalesce(cardinality(lands), 0) = 0 and h is null then return new; end if;
  if h is null then   -- saída automática: só onde há risco de morte e dentro do preço que o Kage deixou
    select auto_max into lim from kv_hosp where village_id = new.village_id;
    if lim is null or not coalesce(mortal, false) then return new; end if;
    select x.* into o from kv_hosp_offers(new.village_id, lands) x where x.free >= k and x.price <= lim and x.price * k <= kv_has(new.village_id, 'ryo') order by x.cut desc, x.price limit 1;
    if o.host is null then return new; end if;
    perform 1 from kv_villages where id = o.host for update;
    if not exists (select 1 from kv_hosp_offers(new.village_id, lands) x where x.host = o.host and x.free >= k and x.price = o.price) then return new; end if;   -- alguém pegou o leito antes
  else
    perform 1 from kv_villages where id = h::uuid for update;
    select x.* into o from kv_hosp_offers(new.village_id, lands) x where x.host = h::uuid;
    if o.host is null then raise exception 'Esse hospital não recebe mais a sua vila nesse caminho. Escolha outro ou vá sem hospital.'; end if;
    if o.free < k then raise exception 'O hospital de % só tem % leito(s) livre(s) para você, e vão % ninjas.', o.name, o.free, k; end if;
    if o.price > coalesce(mx, o.price) then raise exception 'O hospital de % mudou o preço para % ryō por ninja. Confira e envie de novo.', o.name, o.price; end if;
  end if;
  perform kv_take(new.village_id, 'ryo', o.price * k); perform kv_give(o.host, 'ryo', o.price * k);
  if o.deal is not null then update kv_hosp_asks set status = 'usado' where id = o.deal; end if;
  new.hosp := o.host; new.hosp_name := o.name; new.hosp_cut := o.cut; new.hosp_price := o.price; new.hosp_deal := o.deal is not null;
  select name into gname from kv_villages where id = new.village_id;
  perform kv_log_add(o.host, 'hospital', format('%s reservou %s leito(s) no seu hospital%s.', gname, k, case when o.price > 0 then format(': +%s ryō', round(o.price * k)) else ', de graça' end));
  return new;
end $$;
create or replace trigger kv_hosp_ins before insert on kv_missions for each row execute function kv_hosp_ins();
create or replace trigger kv_hosp_ins before insert on kv_expeditions for each row execute function kv_hosp_ins();

-- na hora em que o ninja morreria: o hospital combinado pode salvar
create or replace function kv_hosp_save(p_name text, p_cut numeric, r kv_residents) returns boolean language plpgsql set search_path to 'public' as $$
begin
  if p_name is null or random() >= coalesce(p_cut, 0) then return false; end if;
  update kv_residents set injured_until = now() + interval '24 hours' where id = r.id;
  perform kv_log_add(r.village_id, 'hospital', format('%s quase morreu, mas o hospital de %s salvou a sua vida.', r.name, p_name));
  return true;
end $$;
-- quem volta ferido sai de lá com 30% menos tempo de recuperação
create or replace function kv_hosp_done(p_name text, p_ids bigint[]) returns void language sql set search_path to 'public' as $$
  update kv_residents set injured_until = now() + (injured_until - now()) * 0.7 where p_name is not null and id = any(p_ids) and status = 'morador' and injured_until > now() $$;

do $do$ declare d text; r record; begin
  for r in select * from (values
    ('kv_pick_route(text,text,uuid)', $a$declare dest text;$a$, $b$declare dest text; r text[];$b$),
    ('kv_pick_route(text,text,uuid)', $a$  dest := case p_code when 'c_ponte'$a$, $b$  if me is not null then select route into r from kv_route_plan where village_id = me and code = p_code and at > now() - interval '3 days'; if found then return r; end if; end if;
  dest := case p_code when 'c_ponte'$b$),
    ('kv_process(uuid)', $a$          perform kv_lose_resident(r, 'morto', 'missão: ' || (md->>'name'));$a$, $b$          if kv_hosp_save(m.hosp_name, m.hosp_cut, r) then casualty := coalesce(casualty || ', ', '') || r.name || ' ferido (o hospital de ' || m.hosp_name || ' salvou da morte)'; continue; end if;
          perform kv_lose_resident(r, 'morto', 'missão: ' || (md->>'name'));$b$),
    ('kv_process(uuid)', $a$    perform kv_mission_learn(m, md, ok);$a$, $b$    perform kv_hosp_done(m.hosp_name, m.ninja_ids);
    perform kv_mission_learn(m, md, ok);$b$),
    ('kv_resolve_expedition(bigint)', $a$        perform kv_lose_resident(r, 'morto', 'expedição: ' || reg.name);$a$, $b$        if kv_hosp_save(e.hosp_name, e.hosp_cut, r) then fates := fates || jsonb_build_object('name', r.name, 'fate', 'ferido', 'salvo', e.hosp_name); continue; end if;
        perform kv_lose_resident(r, 'morto', 'expedição: ' || reg.name);$b$),
    ('kv_resolve_expedition(bigint)', $a$  update kv_residents set busy_until = null where id = any(e.ninja_ids);$a$, $b$  perform kv_hosp_done(e.hosp_name, e.ninja_ids);
  update kv_residents set busy_until = null where id = any(e.ninja_ids);$b$),
    ('kv_resolve_ambush(bigint)', $a$        perform kv_lose_resident(r, 'morto', 'emboscada de ' || va.name);$a$, $b$        if kv_hosp_save(m.hosp_name, m.hosp_cut, r) then dead := coalesce(dead || ', ', '') || r.name || ' ferido (o hospital de ' || m.hosp_name || ' salvou da morte)'; fd := fd || jsonb_build_object('name', r.name, 'fate', 'ferido'); continue; end if;
        perform kv_lose_resident(r, 'morto', 'emboscada de ' || va.name);$b$),
    ('kv_resolve_ambush(bigint)', $a$    update kv_missions set done = true, ends_at = now(), result = jsonb_build_object('ok', false, 'chance', 0, 'casualty', dead, 'ambush', va.name) where id = m.id;$a$, $b$    perform kv_hosp_done(m.hosp_name, m.ninja_ids);
    update kv_missions set done = true, ends_at = now(), result = jsonb_build_object('ok', false, 'chance', 0, 'casualty', dead, 'ambush', va.name) where id = m.id;$b$),
    ('kv_cash_cat(text)', $a$when fn = 'kv_run_routes' then 'rota'$a$, $b$when fn like 'kv\_hosp%' then 'hospital' when fn = 'kv_run_routes' then 'rota'$b$),
    ('kv_push_kind(text,text)', $a$when k in ('negocio', 'leilao') then 'negocio'$a$, $b$when k in ('negocio', 'leilao') or k = 'hospital' and t like 'Leitos:%' then 'negocio'$b$),
    ('kv_world_tick()', $a$  delete from kv_cash where at < now() - interval '7 days';$a$, $b$  delete from kv_cash where at < now() - interval '7 days';
  delete from kv_hosp_asks where created_at < now() - interval '7 days';$b$),
    ('kv_state(jsonb)', $a$'reserva', (select count(*) from kv_leases where owner = v.id$a$, $b$'leitos', (select count(*) from kv_hosp_asks where host = v.id and status = 'aberto' and expires_at > now()), 'reserva', (select count(*) from kv_leases where owner = v.id$b$)) z(f, a, b) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado: %', r.f, left(r.a, 60); end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

-- o que aparece na tela de envio
create or replace function kv_hosp_options(p_code text default null, p_region int default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); lands text[] := kv_hosp_lands(v.id, p_code, p_region);
begin
  return jsonb_build_object('lands', coalesce(to_jsonb(lands), '[]'), 'auto_max', (select auto_max from kv_hosp where village_id = v.id),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.host, 'name', o.name, 'country', o.country, 'level', o.level, 'cut', o.cut, 'price', o.price, 'free', o.free, 'deal', o.deal is not null) order by o.deal is null, o.price, o.cut desc), '[]') from kv_hosp_offers(v.id, lands) o),
    'others', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'level', x.lv, 'ask', x.st,
        'why', case when x.lv = 0 then 'sem_hospital' when kv_hosp_blocked(x.id, v.id) then 'bloqueio' end) order by x.lv = 0, x.name), '[]')
      from (select y.id, y.name, y.country, kv_bld(y.id, 'hospital') lv, (select a.status from kv_hosp_asks a where a.host = y.id and a.guest = v.id and (a.status = 'aberto' and a.expires_at > now() or a.status = 'recusado' and a.created_at > now() - interval '6 hours') order by a.id desc limit 1) st
        from kv_villages y where y.status = 'ativa' and not y.master and y.id <> v.id and y.country = any(lands)) x where x.id not in (select host from kv_hosp_offers(v.id, lands))));
end $$;

create or replace function kv_hosp_go(p_host uuid, p_price numeric, p_code text default null, p_team bigint default null, p_ids bigint[] default null, p_region int default null, p_hours int default null) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform set_config('kv.hosp', coalesce(p_host::text, 'nao'), true), set_config('kv.hosp_max', coalesce(p_price::text, ''), true);
  if p_region is not null then perform kv_expedition(p_region, p_ids, p_hours);
  elsif p_team is not null then perform kv_send_mission(p_code, p_team);
  else perform kv_send_group(p_code, p_ids); end if;
  perform set_config('kv.hosp', '', true), set_config('kv.hosp_max', '', true);
end $$;

create or replace function kv_hosp_ask(p_hosts uuid[], p_n int, p_code text default null, p_region int default null) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); h kv_villages; k int := 0; dst text; lands text[] := kv_hosp_lands(v.id, p_code, p_region);
begin
  if coalesce(p_n, 0) not between 1 and 4 then raise exception 'Peça de 1 a 4 leitos.'; end if;
  dst := case when p_region is not null then 'expedição a ' || (select name from kv_regions where id = p_region) else 'missão "' || (kv_mission_defs()->p_code->>'name') || '"' end;
  for h in select * from kv_villages x where x.id = any(p_hosts) and x.status = 'ativa' and not x.master and x.id <> v.id and x.country = any(lands) and kv_bld(x.id, 'hospital') > 0 loop
    continue when kv_hosp_blocked(h.id, v.id) or exists (select 1 from kv_hosp_asks a where a.host = h.id and a.guest = v.id and (a.status in ('aberto', 'aceito') and a.expires_at > now() or a.status = 'recusado' and a.created_at > now() - interval '6 hours'));
    insert into kv_hosp_asks(guest, host, n, dest) values (v.id, h.id, p_n, dst); k := k + 1;
    perform kv_log_add(h.id, 'hospital', format('Leitos: %s pediu %s lugar(es) no seu hospital para uma %s. Responda no Hospital.', v.name, p_n, dst));
  end loop;
  if k = 0 then raise exception 'Nenhuma vila desse caminho pode receber o pedido agora.'; end if;
  return k;
end $$;

create or replace function kv_hosp_answer(p_id bigint, p_ok boolean, p_price numeric default 0) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_hosp_asks; lv int;
begin
  perform 1 from kv_villages where id = v.id for update;
  select * into a from kv_hosp_asks where id = p_id and host = v.id and status = 'aberto' and expires_at > now() for update;
  if a.id is null then raise exception 'Esse pedido já acabou.'; end if;
  if not p_ok then
    update kv_hosp_asks set status = 'recusado' where id = a.id;
    perform kv_log_add(a.guest, 'hospital', format('Leitos: %s não pode receber os seus ninjas agora.', v.name)); return;
  end if;
  p_price := round(coalesce(p_price, 0)); lv := kv_bld(v.id, 'hospital');
  if p_price not between 0 and 1000 then raise exception 'O preço vai de 0 a 1.000 ryō por ninja.'; end if;
  if kv_hosp_max(lv) - kv_hosp_busy(v.id) < a.n then raise exception 'O hospital só tem % leito(s) livre(s) agora.', greatest(0, kv_hosp_max(lv) - kv_hosp_busy(v.id)); end if;
  update kv_hosp_asks set status = 'aceito', price = p_price, expires_at = now() + interval '24 hours' where id = a.id;
  perform kv_log_add(a.guest, 'hospital', format('Leitos: %s aceitou receber até %s ninja(s) por %s ryō cada, para a sua %s. Vale por 24 horas.', v.name, a.n, p_price, a.dest));
end $$;

create or replace function kv_hosp_set(p_beds int, p_price numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); mx int := kv_hosp_max(kv_bld(v.id, 'hospital'));
begin
  if mx = 0 then raise exception 'Construa o Hospital primeiro.'; end if;
  if coalesce(p_beds, -1) not between 0 and mx then raise exception 'Seu hospital pode ceder de 0 a % leitos.', mx; end if;
  if coalesce(round(p_price), -1) not between 0 and 1000 then raise exception 'O preço vai de 0 a 1.000 ryō por ninja.'; end if;
  insert into kv_hosp(village_id, beds, price) values (v.id, p_beds, round(p_price)) on conflict (village_id) do update set beds = excluded.beds, price = excluded.price;
end $$;
create or replace function kv_hosp_auto(p_max numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if round(p_max) not between 0 and 1000 then raise exception 'O preço vai de 0 a 1.000 ryō por ninja.'; end if;
  insert into kv_hosp(village_id, auto_max) values (v.id, round(p_max)) on conflict (village_id) do update set auto_max = excluded.auto_max;
end $$;

create or replace function kv_hosp_panel() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); lv int := kv_bld(v.id, 'hospital'); o kv_hosp;
begin
  select * into o from kv_hosp where village_id = v.id;
  return jsonb_build_object('level', lv, 'max', kv_hosp_max(lv), 'cut', kv_hosp_cut(lv), 'beds', coalesce(o.beds, 0), 'price', coalesce(o.price, 50), 'auto_max', o.auto_max, 'busy', kv_hosp_busy(v.id),
    'earned', (select coalesce(round(sum(amount)), 0) from kv_cash where village_id = v.id and cat = 'hospital' and amount > 0),
    'guests', (select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'n', z.n, 'ends_at', z.ends_at) order by z.ends_at), '[]') from (select village_id, cardinality(ninja_ids) n, ends_at from kv_missions where hosp = v.id and not done and ends_at > now()
        union all select village_id, cardinality(ninja_ids), ends_at from kv_expeditions where hosp = v.id and not done and ends_at > now()) z join kv_villages g on g.id = z.village_id),
    'asks', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'mine', a.guest = v.id, 'name', x.name, 'n', a.n, 'dest', a.dest, 'status', a.status, 'price', a.price, 'expires_at', a.expires_at) order by a.id desc), '[]')
      from kv_hosp_asks a join kv_villages x on x.id = case when a.guest = v.id then a.host else a.guest end where v.id in (a.guest, a.host) and a.status in ('aberto', 'aceito') and a.expires_at > now()));
end $$;

revoke all on function kv_hosp_max(int), kv_hosp_cut(int), kv_hosp_busy(uuid), kv_hosp_free(uuid, int), kv_hosp_blocked(uuid, uuid), kv_hosp_offers(uuid, text[]), kv_hosp_lands(uuid, text, int), kv_hosp_ins(), kv_hosp_save(text, numeric, kv_residents), kv_hosp_done(text, bigint[]) from public, anon, authenticated;
revoke all on function kv_hosp_options(text, int), kv_hosp_go(uuid, numeric, text, bigint, bigint[], int, int), kv_hosp_ask(uuid[], int, text, int), kv_hosp_answer(bigint, boolean, numeric), kv_hosp_set(int, numeric), kv_hosp_auto(numeric), kv_hosp_panel() from public, anon;
grant execute on function kv_hosp_options(text, int), kv_hosp_go(uuid, numeric, text, bigint, bigint[], int, int), kv_hosp_ask(uuid[], int, text, int), kv_hosp_answer(bigint, boolean, numeric), kv_hosp_set(int, numeric), kv_hosp_auto(numeric), kv_hosp_panel() to authenticated;
