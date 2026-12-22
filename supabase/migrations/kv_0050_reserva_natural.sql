-- KageVillage: reserva natural de cada país. A vila aluga lotes a outra vila, que monta uma estação de extração e leva a carga pela estrada, com ou sem guardas de escolta
create table if not exists kv_leases (
  id bigint generated always as identity primary key,
  owner uuid not null references kv_villages(id) on delete cascade, tenant uuid references kv_villages(id) on delete cascade,   -- sem inquilino = anúncio aberto
  by_village uuid not null references kv_villages(id) on delete cascade, ryo numeric not null, days int not null, held numeric not null default 0,
  status text not null default 'aberta' check (status in ('aberta','ativa','recusada','cancelada','vencida','encerrada')), renew boolean not null default true,
  created_at timestamptz not null default now(), expires_at timestamptz not null, starts_at timestamptz, until timestamptz,
  level int not null default 0, up_until timestamptz, stock numeric not null default 0, stock_at timestamptz, full_told boolean not null default false,
  auto boolean not null default false, auto_guards int not null default 0);
create index if not exists kv_leases_owner on kv_leases(owner, status); create index if not exists kv_leases_tenant on kv_leases(tenant, status);
create table if not exists kv_cargo (
  id bigint generated always as identity primary key, lease_id bigint not null references kv_leases(id) on delete cascade,
  owner uuid not null references kv_villages(id) on delete cascade, tenant uuid not null references kv_villages(id) on delete cascade, item text not null, qty numeric not null,
  ask int not null default 0, offer numeric not null default 0, guards bigint[] not null default '{}',
  status text not null default 'estrada' check (status in ('pedido','estrada','entregue','atacada','cancelada')), attacked boolean not null default false, lost numeric not null default 0,
  created_at timestamptz not null default now(), departs timestamptz, arrives timestamptz, done_at timestamptz);
create index if not exists kv_cargo_open on kv_cargo(status, arrives); create index if not exists kv_cargo_owner on kv_cargo(owner); create index if not exists kv_cargo_tenant on kv_cargo(tenant); create index if not exists kv_cargo_lease on kv_cargo(lease_id);
create table if not exists kv_escort_cfg (village_id uuid primary key references kv_villages(id) on delete cascade, price numeric not null default 100, auto boolean not null default true);
alter table kv_leases enable row level security; alter table kv_cargo enable row level security; alter table kv_escort_cfg enable row level security;

-- profissão nova: guarda de escolta, de prontidão na delegacia
do $do$ declare d text := pg_get_functiondef('public.kv_jobs()'::regprocedure); begin
  if position('"escolta"' in d) = 0 then
    if position('"policial":' in d) = 0 then raise exception 'kv_jobs mudou'; end if;
    execute replace(d, '"policial":', '"escolta":    {"res":null,"base":0,"attr":"atk","need":"delegacia"},
  "policial":');
  end if;
end $do$;
-- alguns personagens passam a ter essa especialidade nas próximas aparições (quem já mora em uma vila continua como está)
update kv_characters set spec = 'escolta' where spec = 'policial' and name in ('Kotetsu Hagane','Izumo Kamizuki','Raido Namiashi','Aoba Yamashiro','Iwashi Tatami','Tonbo Tobitake');

create or replace function kv_reserve_name(c text) returns text language sql immutable as $$ select case c when 'agua' then 'Fontes de Sal' when 'fogo' then 'Bosque das Ervas' when 'vento' then 'Salitreiras do Deserto' when 'terra' then 'Veios de Ferro' when 'raio' then 'Picos do Trovão' else 'Reserva natural' end $$;
create or replace function kv_plots(v uuid) returns int language sql stable set search_path to 'public' as $$ select 2 + kv_torre(v)::int / 2 $$;
create or replace function kv_plots_free(v uuid) returns int language sql stable set search_path to 'public' as $$ select greatest(0, kv_plots(v) - (select count(*)::int from kv_leases where owner = v and status = 'ativa')) $$;
-- por hora: o equivalente a 90 ryō do item no nível 1, 1,8x no 2 e 2,6x no 3; a estação guarda até 24 horas
create or replace function kv_station_rate(p_country text, p_level int) returns numeric language sql stable set search_path to 'public' as $$
  select case when p_level < 1 then 0 else round(90 / (kv_item_defs()->kv_regional(p_country)->>'price')::numeric * (0.2 + 0.8 * p_level), 1) end $$;
create or replace function kv_station_stock(l kv_leases) returns numeric language sql stable set search_path to 'public' as $$
  select greatest(l.stock, least(24 * z.r, l.stock + z.r * greatest(0, extract(epoch from least(now(), l.until) - l.stock_at)) / 3600)) from (select kv_station_rate((select country from kv_villages where id = l.owner), l.level) r) z $$;
create or replace function kv_road_mins(a uuid, b uuid) returns int language sql stable set search_path to 'public' as $$
  select 20 + 8 * coalesce(kv_dist((select region_id from kv_villages where id = a), (select region_id from kv_villages where id = b)), 8) $$;
create or replace function kv_road_risk(p_mins int) returns numeric language sql immutable as $$ select least(0.6, 0.3 + p_mins / 600.0) $$;
create or replace function kv_guards_ready(v uuid) returns setof kv_residents language sql stable set search_path to 'public' as $$
  select r.* from kv_residents r where r.village_id = v and r.status = 'morador' and r.role = 'civil' and r.job = 'escolta' and kv_age(r.born_at) >= kv_cfg('adult_age') and coalesce(r.busy_until, now()) <= now() and coalesce(r.injured_until, now()) <= now() and kv_bld(v, 'delegacia') > 0 $$;
create or replace function kv_guard_power(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$ select kv_power(r) * kv_work_mult(r, 'escolta') $$;

-- fecha o aluguel
create or replace function kv_lease_start(p_id bigint, p_tenant uuid) returns void language plpgsql set search_path to 'public' as $$
declare l kv_leases; o kv_villages; t kv_villages;
begin
  perform 1 from kv_villages where id in ((select owner from kv_leases where id = p_id), p_tenant) order by id for update;
  select * into l from kv_leases where id = p_id and status = 'aberta' for update;
  if l.id is null or l.expires_at < now() then raise exception 'Essa oferta não está mais aberta.'; end if;
  select * into o from kv_villages where id = l.owner; select * into t from kv_villages where id = p_tenant;
  if o.status <> 'ativa' or t.status <> 'ativa' then raise exception 'Uma das vilas não existe mais.'; end if;
  if kv_embargoed(o.id, t.id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  if kv_plots_free(o.id) < 1 then raise exception 'A reserva de % não tem lote livre.', o.name; end if;
  if (select count(*) from kv_leases where tenant = t.id and status = 'ativa') >= 4 then raise exception '% já tem 4 estações, o limite por vila.', t.name; end if;
  if l.held = 0 then perform kv_take(t.id, 'ryo', l.ryo); end if;
  perform kv_give(o.id, 'ryo', floor(l.ryo * 0.95));
  update kv_leases set status = 'ativa', tenant = t.id, held = 0, starts_at = now(), until = now() + make_interval(days => l.days), stock_at = now() where id = l.id;
  perform kv_log_add(o.id, 'reserva', format('%s alugou um lote da sua reserva por %s dias: +%s ryō.', t.name, l.days, floor(l.ryo * 0.95)));
  perform kv_log_add(t.id, 'reserva', format('Um lote em %s, de %s, é seu por %s dias. Construa a estação!', kv_reserve_name(o.country), o.name, l.days));
  perform kv_feed_add('negocio', format('%s alugou um lote em %s, na reserva de %s.', t.name, kv_reserve_name(o.country), o.name), t.id);
end $$;
-- p_target vazio = anúncio da minha reserva; preenchido = proposta à vila dona
create or replace function kv_lease_offer(p_target uuid, p_ryo numeric, p_days int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_villages;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'A reserva natural'); perform 1 from kv_villages where id = v.id for update;
  p_ryo := floor(coalesce(p_ryo, 0));
  if p_ryo < 100 or p_ryo > 1000000 then raise exception 'O valor precisa ser de 100 a 1.000.000 de ryō.'; end if;
  if coalesce(p_days, 0) not between 3 and 30 then raise exception 'O aluguel vai de 3 a 30 dias.'; end if;
  if p_target is null then
    if (select count(*) from kv_leases where owner = v.id and tenant is null and status = 'aberta') >= kv_plots_free(v.id) then raise exception 'Você não tem mais lotes livres para anunciar.'; end if;
    insert into kv_leases(owner, by_village, ryo, days, expires_at) values (v.id, v.id, p_ryo, p_days, now() + interval '7 days'); return;
  end if;
  select * into t from kv_villages where id = p_target and status = 'ativa' and id <> v.id;
  if t.id is null then raise exception 'Vila não encontrada.'; end if;
  if kv_embargoed(v.id, t.id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  if kv_plots_free(t.id) < 1 then raise exception 'A reserva de % não tem lote livre.', t.name; end if;
  if exists (select 1 from kv_leases where owner = t.id and by_village = v.id and status = 'aberta') then raise exception 'Você já tem uma proposta aberta para %.', t.name; end if;
  perform kv_take(v.id, 'ryo', p_ryo);
  insert into kv_leases(owner, tenant, by_village, ryo, days, held, expires_at) values (t.id, v.id, v.id, p_ryo, p_days, p_ryo, now() + interval '48 hours');
  perform kv_log_add(t.id, 'reserva', format('%s quer alugar um lote da sua reserva: %s ryō por %s dias. Responda na aba Reserva natural.', v.name, p_ryo, p_days));
end $$;
create or replace function kv_lease_answer(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_leases;
begin
  select * into l from kv_leases where id = p_id and owner = v.id and by_village <> v.id and status = 'aberta';
  if l.id is null then raise exception 'Essa proposta não está mais aberta.'; end if;
  if p_ok then perform kv_lease_start(l.id, l.tenant); return; end if;
  update kv_leases set status = 'recusada', held = 0 where id = l.id and status = 'aberta';
  if found then perform kv_give(l.tenant, 'ryo', l.held); perform kv_log_add(l.tenant, 'reserva', format('%s recusou alugar o lote. Seus %s ryō voltaram.', v.name, l.held)); end if;
end $$;
create or replace function kv_lease_take(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_leases;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'A reserva natural');
  select * into l from kv_leases where id = p_id and tenant is null and status = 'aberta';
  if l.id is null then raise exception 'Esse anúncio já saiu do ar.'; end if;
  if l.owner = v.id then raise exception 'Esse anúncio é seu.'; end if;
  perform kv_lease_start(l.id, v.id);
end $$;
create or replace function kv_lease_cancel(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); h numeric;
begin
  select held into h from kv_leases where id = p_id and by_village = v.id and status = 'aberta' for update;
  if not found then raise exception 'Essa oferta não está mais aberta.'; end if;
  update kv_leases set status = 'cancelada', held = 0 where id = p_id; perform kv_give(v.id, 'ryo', h);
end $$;
-- o inquilino renova pelo mesmo preço e prazo, se a dona deixar; no máximo um período à frente
create or replace function kv_lease_renew(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_leases;
begin
  perform 1 from kv_villages where id = v.id for update;
  select * into l from kv_leases where id = p_id and tenant = v.id and status = 'ativa' and until > now() for update;
  if l.id is null then raise exception 'Aluguel não encontrado.'; end if;
  if not l.renew then raise exception 'A vila dona não quer renovar esse lote.'; end if;
  if kv_embargoed(l.owner, v.id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  if l.until > now() + make_interval(days => l.days) then raise exception 'Esse lote já está renovado.'; end if;
  perform kv_take(v.id, 'ryo', l.ryo); perform kv_give(l.owner, 'ryo', floor(l.ryo * 0.95));
  update kv_leases set until = until + make_interval(days => l.days) where id = l.id;
  perform kv_log_add(l.owner, 'reserva', format('%s renovou o lote por mais %s dias: +%s ryō.', v.name, l.days, floor(l.ryo * 0.95)));
end $$;
create or replace function kv_lease_keep(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_leases;
begin
  update kv_leases set renew = coalesce(p_on, true) where id = p_id and owner = v.id and status = 'ativa' and renew is distinct from coalesce(p_on, true) returning * into l;
  if l.id is not null and not l.renew then perform kv_log_add(l.tenant, 'reserva', format('%s avisou que não vai renovar o seu lote.', v.name)); end if;
end $$;

-- estação: nível 1 a 3, 2 horas de obra por nível
create or replace function kv_station_cost(p_level int) returns jsonb language sql immutable as $$ select case p_level when 1 then '{"wood":400,"stone":400}' when 2 then '{"wood":800,"stone":800,"ryo":500}' when 3 then '{"wood":1600,"stone":1600,"ryo":1500}' end::jsonb $$;
create or replace function kv_station_build(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_leases; c record;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update;
  select * into l from kv_leases where id = p_id and tenant = v.id and status = 'ativa' for update;
  if l.id is null then raise exception 'Lote não encontrado.'; end if;
  if l.up_until is not null then raise exception 'A estação já está em obra.'; end if;
  if l.level >= 3 then raise exception 'A estação já está no nível máximo.'; end if;
  for c in select * from jsonb_each_text(kv_station_cost(l.level + 1)) loop perform kv_take(v.id, c.key, c.value::numeric); end loop;
  update kv_leases set up_until = now() + make_interval(hours => 2 * (l.level + 1)) where id = l.id;
end $$;
create or replace function kv_station_auto(p_id bigint, p_on boolean, p_guards int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if coalesce(p_guards, -1) not between 0 and 4 then raise exception 'Escolha de 0 a 4 guardas.'; end if;
  update kv_leases set auto = coalesce(p_on, false), auto_guards = p_guards where id = p_id and tenant = v.id and status = 'ativa';
  if not found then raise exception 'Lote não encontrado.'; end if;
end $$;

-- ========== Carga e escolta ==========
create or replace function kv_escort_set(p_price numeric, p_auto boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  p_price := floor(coalesce(p_price, 0)); if p_price < 20 or p_price > 5000 then raise exception 'O preço vai de 20 a 5.000 ryō por guarda.'; end if;
  insert into kv_escort_cfg values (v.id, p_price, coalesce(p_auto, true)) on conflict (village_id) do update set price = excluded.price, auto = excluded.auto;
end $$;
create or replace function kv_cargo_go(p_cargo bigint) returns void language plpgsql set search_path to 'public' as $$
declare c kv_cargo; m int; ids bigint[] := '{}';
begin
  select * into c from kv_cargo where id = p_cargo; m := kv_road_mins(c.owner, c.tenant);
  if c.ask > 0 then
    select coalesce(array_agg(id), '{}') into ids from (select r.id from kv_guards_ready(c.owner) r order by kv_guard_power(r) desc, r.id limit c.ask) z;
    if cardinality(ids) < c.ask then raise exception 'A vila dona só tem % guarda(s) de prontidão agora.', cardinality(ids); end if;
    -- vai com a carga e volta sem ela
    update kv_residents set busy_until = now() + make_interval(mins => m * 3 / 2), mood = mood + 2 where id = any(ids);
    perform kv_give(c.owner, 'ryo', floor(c.offer * 0.95));
    perform kv_log_add(c.owner, 'reserva', format('%s guarda(s) de escolta saíram com a carga de %s: +%s ryō.', c.ask, (select name from kv_villages where id = c.tenant), floor(c.offer * 0.95)));
  end if;
  update kv_cargo set status = 'estrada', guards = ids, departs = now(), arrives = now() + make_interval(mins => m) where id = c.id;
end $$;
-- p_offer vazio = preço automático da vila dona, sai na hora; preenchido = proposta que a dona responde
create or replace function kv_cargo_new(p_lease bigint, p_guards int, p_offer numeric) returns text language plpgsql set search_path to 'public' as $$
declare l kv_leases; st numeric; q numeric; cfg kv_escort_cfg; cid bigint; o kv_villages; pay numeric := 0;
begin
  select * into l from kv_leases where id = p_lease and status = 'ativa' for update; st := kv_station_stock(l); q := floor(st);
  select * into o from kv_villages where id = l.owner;
  if q < 10 then raise exception 'Junte pelo menos 10 unidades antes de enviar.'; end if;
  if (select count(*) from kv_cargo where lease_id = l.id and status in ('pedido','estrada')) >= 3 then raise exception 'Essa estação já tem 3 cargas a caminho.'; end if;
  if p_guards > 0 then
    if kv_embargoed(l.owner, l.tenant) then raise exception 'Com o embargo, os guardas de % não trabalham para você.', o.name; end if;
    if p_offer is null then
      select * into cfg from kv_escort_cfg where village_id = l.owner; if cfg.village_id is null then cfg.price := 100; cfg.auto := true; end if;
      if not cfg.auto then raise exception '% só aceita escolta por negociação. Faça uma proposta.', o.name; end if;
      pay := cfg.price * p_guards;
    else
      pay := floor(p_offer); if pay < 20 or pay > 100000 then raise exception 'Ofereça de 20 a 100.000 ryō.'; end if;
      if exists (select 1 from kv_cargo where lease_id = l.id and status = 'pedido') then raise exception 'Você já espera uma resposta sobre a escolta dessa estação.'; end if;
    end if;
    perform kv_take(l.tenant, 'ryo', pay);
  end if;
  update kv_leases set stock = st - q, stock_at = now(), full_told = false where id = l.id;
  insert into kv_cargo(lease_id, owner, tenant, item, qty, ask, offer, status) values (l.id, l.owner, l.tenant, kv_regional(o.country), q, p_guards, pay, 'pedido') returning id into cid;
  if p_guards > 0 and p_offer is not null then
    perform kv_log_add(l.owner, 'reserva', format('%s oferece %s ryō por %s guarda(s) de escolta. Responda na aba Reserva natural.', (select name from kv_villages where id = l.tenant), pay, p_guards));
    return 'pedido';
  end if;
  perform kv_cargo_go(cid); return 'estrada';
end $$;
create or replace function kv_cargo_send(p_lease bigint, p_guards int, p_offer numeric default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if coalesce(p_guards, -1) not between 0 and 4 then raise exception 'Escolha de 0 a 4 guardas.'; end if;
  perform 1 from kv_villages where id = v.id for update;
  if not exists (select 1 from kv_leases where id = p_lease and tenant = v.id and status = 'ativa') then raise exception 'Lote não encontrado.'; end if;
  return kv_cargo_new(p_lease, p_guards, p_offer);
end $$;
-- desfaz um pedido de escolta: a carga volta ao depósito e o ryō ao inquilino
create or replace function kv_cargo_back(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare c kv_cargo;
begin
  update kv_cargo set status = 'cancelada', done_at = now() where id = p_id and status = 'pedido' returning * into c;
  if c.id is null then raise exception 'Esse pedido não está mais aberto.'; end if;
  perform kv_give(c.tenant, 'ryo', c.offer);
  update kv_leases l set stock = kv_station_stock(l) + c.qty, stock_at = now() where id = c.lease_id and status = 'ativa';
  if not found then perform kv_give(c.tenant, c.item, c.qty); end if;
end $$;
create or replace function kv_cargo_answer(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c kv_cargo;
begin
  select * into c from kv_cargo where id = p_id and owner = v.id and status = 'pedido' for update;
  if c.id is null then raise exception 'Esse pedido não está mais aberto.'; end if;
  if p_ok then
    if kv_embargoed(c.owner, c.tenant) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
    perform kv_cargo_go(c.id); perform kv_log_add(c.tenant, 'reserva', format('%s aceitou! A carga saiu com %s guarda(s).', v.name, c.ask));
  else perform kv_cargo_back(c.id); perform kv_log_add(c.tenant, 'reserva', format('%s recusou a escolta. A carga voltou ao depósito e seus %s ryō também.', v.name, c.offer)); end if;
end $$;
create or replace function kv_cargo_cancel(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if not exists (select 1 from kv_cargo where id = p_id and tenant = v.id) then raise exception 'Carga não encontrada.'; end if;
  perform kv_cargo_back(p_id);
end $$;
-- chegada: pode haver bandidos na estrada; os guardas lutam por ela
create or replace function kv_cargo_arrive(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare c kv_cargo; nm text; pw numeric; won boolean := true; v_lost numeric := 0; hurt text; att boolean;
begin
  select * into c from kv_cargo where id = p_id and status = 'estrada' for update; if c.id is null then return; end if;
  nm := kv_item_defs()->c.item->>'name'; att := random() < kv_road_risk((extract(epoch from c.arrives - c.departs) / 60)::int);
  if att then
    select coalesce(sum(kv_guard_power(r)), 0) into pw from kv_residents r where id = any(c.guards) and village_id = c.owner and status = 'morador';
    won := pw > 0 and random() < kv_win_chance(pw, (120 + random() * 260)::numeric);
    if not won then v_lost := ceil(c.qty * case when pw > 0 then 0.2 + random() * 0.3 else 0.4 + random() * 0.4 end); end if;
    if pw > 0 then
      with h as (update kv_residents set injured_until = now() + interval '6 hours' where id = any(c.guards) and village_id = c.owner and status = 'morador' and random() < case when won then 0.1 else 0.4 end returning name) select string_agg(name, ', ') into hurt from h;
      update kv_residents set work = work || jsonb_build_object('escolta', round(coalesce((work->>'escolta')::numeric, 0) + 6, 6)) where id = any(c.guards) and village_id = c.owner and status = 'morador';
      perform kv_log_add(c.owner, 'reserva', case when won then 'Seus guardas venceram os bandidos e a carga chegou inteira.' else 'Os bandidos passaram pelos seus guardas e levaram parte da carga.' end || case when hurt is not null then format(' Feridos: %s.', hurt) else '' end);
    end if;
  end if;
  update kv_cargo set status = case when v_lost > 0 then 'atacada' else 'entregue' end, attacked = att, lost = v_lost, done_at = now() where id = c.id;
  perform kv_give(c.tenant, c.item, c.qty - v_lost);
  perform kv_log_add(c.tenant, 'reserva', format('Chegaram %s de %s da sua estação.', c.qty - v_lost, nm) || case when v_lost > 0 then format(' Bandidos levaram %s no caminho%s.', v_lost, case when cardinality(c.guards) = 0 then ', e não havia escolta' else '' end) when att then ' Os guardas de escolta venceram os bandidos!' else '' end);
end $$;

create or replace function kv_reserve_end(p_id bigint, p_why text) returns void language plpgsql set search_path to 'public' as $$
declare l kv_leases; q numeric; c bigint;
begin
  for c in select id from kv_cargo where lease_id = p_id and status = 'pedido' loop perform kv_cargo_back(c); end loop;
  select * into l from kv_leases where id = p_id and status = 'ativa' for update; if l.id is null then return; end if;
  q := floor(kv_station_stock(l)); update kv_leases set status = 'encerrada', stock = 0, up_until = null where id = l.id;
  -- o que sobrou no depósito ainda pega a estrada, sem escolta
  if q > 0 then insert into kv_cargo(lease_id, owner, tenant, item, qty, status) values (l.id, l.owner, l.tenant, kv_regional((select country from kv_villages where id = l.owner)), q, 'pedido') returning id into c; perform kv_cargo_go(c); end if;
  perform kv_log_add(l.tenant, 'reserva', format('%s A estação em %s foi desmontada%s.', p_why, (select name from kv_villages where id = l.owner), case when q > 0 then ' e a última carga já saiu' else '' end));
  perform kv_log_add(l.owner, 'reserva', format('Um lote da sua reserva ficou livre: %s saiu.', (select name from kv_villages where id = l.tenant)));
end $$;
create or replace function kv_lease_leave(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if not exists (select 1 from kv_leases where id = p_id and tenant = v.id and status = 'ativa') then raise exception 'Lote não encontrado.'; end if;
  perform kv_reserve_end(p_id, 'Você devolveu o lote.');
end $$;

create or replace function kv_reserve_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare l kv_leases; c kv_cargo; st numeric; rt numeric;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_reserva')) then return; end if;
  for l in select * from kv_leases x where status = 'aberta' and (expires_at < now() or exists (select 1 from kv_villages z where z.id in (x.owner, x.tenant) and z.status <> 'ativa')) for update skip locked loop
    update kv_leases set status = 'vencida', held = 0 where id = l.id;
    if l.held > 0 then perform kv_give(l.tenant, 'ryo', l.held); perform kv_log_add(l.tenant, 'reserva', format('A proposta de aluguel venceu sem resposta. Seus %s ryō voltaram.', l.held)); end if;
  end loop;
  for c in select * from kv_cargo where status = 'pedido' and created_at < now() - interval '12 hours' for update skip locked loop
    perform kv_cargo_back(c.id); perform kv_log_add(c.tenant, 'reserva', 'O pedido de escolta venceu sem resposta. A carga voltou ao depósito e o ryō também.');
  end loop;
  for c in select * from kv_cargo where status = 'estrada' and arrives <= now() for update skip locked loop perform kv_cargo_arrive(c.id); end loop;
  for l in select * from kv_leases where status = 'ativa' and up_until <= now() for update skip locked loop
    update kv_leases set stock = kv_station_stock(l), stock_at = now(), level = level + 1, up_until = null, full_told = false where id = l.id;
    perform kv_log_add(l.tenant, 'reserva', format('A estação em %s chegou ao nível %s e já está extraindo.', (select name from kv_villages where id = l.owner), l.level + 1));
  end loop;
  for l in select x.* from kv_leases x where status = 'ativa' and (until <= now() or exists (select 1 from kv_villages z where z.id in (x.owner, x.tenant) and z.status <> 'ativa')) loop
    perform kv_reserve_end(l.id, case when l.until <= now() then 'O aluguel acabou.' else 'Uma das vilas caiu.' end);
  end loop;
  for l in select * from kv_leases where status = 'ativa' and level > 0 for update skip locked loop
    st := kv_station_stock(l); rt := kv_station_rate((select country from kv_villages where id = l.owner), l.level);
    -- envio automático a cada 6 horas de extração; se faltar guarda ou ryō, tenta de novo no próximo minuto
    if l.auto and st >= greatest(10, 6 * rt) then begin perform kv_cargo_new(l.id, l.auto_guards, null); continue; exception when raise_exception then null; end; end if;
    if st >= 24 * rt and not l.full_told then update kv_leases set full_told = true where id = l.id; perform kv_log_add(l.tenant, 'reserva', format('O depósito da sua estação em %s encheu e a extração parou. Envie a carga.', (select name from kv_villages where id = l.owner))); end if;
  end loop;
end $$;
create or replace function kv_minute() returns void language plpgsql security definer set search_path to 'public' as $$ begin
  begin perform kv_auction_tick(); exception when others then raise warning 'leilões: %', sqlerrm; end;
  begin perform kv_bets_tick(); exception when others then raise warning 'apostas: %', sqlerrm; end;
  begin perform kv_pacts_tick(); exception when others then raise warning 'negócios: %', sqlerrm; end;
  begin perform kv_reserve_tick(); exception when others then raise warning 'reserva: %', sqlerrm; end;
end $$;

create or replace function kv_reserva() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); cfg kv_escort_cfg;
begin
  perform kv_reserve_tick(); select * into v from kv_villages where id = v.id;
  select * into cfg from kv_escort_cfg where village_id = v.id;
  return jsonb_build_object('me', v.id, 'country', v.country, 'torre', kv_torre(v.id), 'ryo', floor(v.ryo), 'wood', floor(v.wood), 'stone', floor(v.stone), 'plots', kv_plots(v.id), 'free', kv_plots_free(v.id), 'delegacia', kv_bld(v.id, 'delegacia'),
    'cfg', jsonb_build_object('price', coalesce(cfg.price, 100), 'auto', coalesce(cfg.auto, true)), 'costs', jsonb_build_array(kv_station_cost(1), kv_station_cost(2), kv_station_cost(3)),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'free', kv_plots_free(x.id), 'plots', kv_plots(x.id), 'mins', kv_road_mins(x.id, v.id), 'guards', (select count(*) from kv_guards_ready(x.id)), 'price', coalesce(k.price, 100), 'auto', coalesce(k.auto, true)) order by x.name), '[]')
      from kv_villages x left join kv_escort_cfg k on k.village_id = x.id where x.status = 'ativa' and x.id <> v.id and not kv_embargoed(v.id, x.id)),
    'leases', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'status', l.status, 'owner', l.owner, 'tenant', l.tenant, 'by', l.by_village, 'ryo', l.ryo, 'days', l.days, 'renew', l.renew, 'expires_at', l.expires_at, 'until', l.until, 'level', l.level, 'up_until', l.up_until,
        'stock', case when l.status = 'ativa' then round(kv_station_stock(l), 2) else 0 end, 'rate', kv_station_rate(o.country, l.level), 'next_rate', kv_station_rate(o.country, least(3, l.level + 1)), 'auto', l.auto, 'auto_guards', l.auto_guards, 'item', kv_regional(o.country), 'country', o.country, 'owner_name', o.name, 'tenant_name', t.name, 'mins', kv_road_mins(l.owner, coalesce(l.tenant, v.id)),
        'risk', kv_road_risk(kv_road_mins(l.owner, coalesce(l.tenant, v.id))), 'guards', (select count(*) from kv_guards_ready(l.owner)), 'gpower', (select coalesce(jsonb_agg(p), '[]') from (select round(kv_guard_power(r)) p from kv_guards_ready(l.owner) r order by kv_guard_power(r) desc limit 4) z), 'price', coalesce(k.price, 100), 'escort_auto', coalesce(k.auto, true)) order by l.id desc), '[]')
      from kv_leases l join kv_villages o on o.id = l.owner left join kv_villages t on t.id = l.tenant left join kv_escort_cfg k on k.village_id = l.owner
      where l.status = 'ativa' and v.id in (l.owner, l.tenant) or l.status = 'aberta' and (v.id in (l.owner, l.tenant) or l.tenant is null and not kv_embargoed(v.id, l.owner) and kv_plots_free(l.owner) > 0)),
    'cargo', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'lease', c.lease_id, 'mine', c.tenant = v.id, 'item', c.item, 'qty', c.qty, 'ask', c.ask, 'offer', c.offer, 'status', c.status, 'attacked', c.attacked, 'lost', c.lost, 'departs', c.departs, 'arrives', c.arrives, 'created_at', c.created_at, 'done_at', c.done_at, 'from', o.name, 'from_country', o.country, 'to', t.name, 'to_country', t.country,
        'guards', (select coalesce(jsonb_agg(kv_card(r)), '[]') from kv_residents r where r.id = any(c.guards))) order by c.status in ('pedido','estrada') desc, coalesce(c.done_at, c.arrives, c.created_at) desc), '[]')
      from (select * from kv_cargo q where v.id in (q.owner, q.tenant) and q.status <> 'cancelada' order by q.status in ('pedido','estrada') desc, q.id desc limit 24) c join kv_villages o on o.id = c.owner join kv_villages t on t.id = c.tenant));
end $$;
do $do$ declare d text := pg_get_functiondef('public.kv_state()'::regprocedure); f record; begin
  if position('''reserva''' in d) = 0 then
    if position('''now'', now(),' in d) = 0 then raise exception 'kv_state mudou'; end if;
    execute replace(d, '''now'', now(),', '''now'', now(), ''reserva'', (select count(*) from kv_leases where owner = v.id and by_village <> v.id and status = ''aberta'' and expires_at > now()) + (select count(*) from kv_cargo where owner = v.id and status = ''pedido''),');
  end if;
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'kv\_lease%' or p.proname like 'kv\_station%' or p.proname like 'kv\_cargo%' or p.proname like 'kv\_road%' or p.proname like 'kv\_plots%' or p.proname like 'kv\_reserv%' or p.proname like 'kv\_guard%' or p.proname in ('kv_escort_set','kv_minute')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.n in ('kv_lease_offer','kv_lease_answer','kv_lease_take','kv_lease_cancel','kv_lease_renew','kv_lease_keep','kv_lease_leave','kv_station_build','kv_station_auto','kv_escort_set','kv_cargo_send','kv_cargo_answer','kv_cargo_cancel','kv_reserva') then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $do$;
