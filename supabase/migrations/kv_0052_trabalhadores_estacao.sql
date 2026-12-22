-- KageVillage: a estação só extrai com trabalhadores que a vila inquilina manda da própria população; cada nível abre mais vagas
alter table kv_residents add column if not exists station_id bigint references kv_leases(id) on delete set null;
alter table kv_residents add column if not exists station_from timestamptz;   -- quando chega e começa a trabalhar
alter table kv_residents add column if not exists station_job text;           -- profissão para a qual volta
create index if not exists kv_residents_station on kv_residents(station_id) where station_id is not null;

create or replace function kv_station_slots(p_level int) returns int language sql immutable as $$ select case when p_level < 1 then 0 else 1 + 2 * p_level end $$;
-- quanto rende por hora um trabalhador médio; kv_station_rate continua sendo a referência com a equipe completa (e o tamanho do depósito)
create or replace function kv_station_unit(p_country text, p_level int) returns numeric language sql stable set search_path to 'public' as $$
  select case when p_level < 1 then 0 else 90 / (kv_item_defs()->kv_regional(p_country)->>'price')::numeric * (0.2 + 0.8 * p_level) / kv_station_slots(p_level) / 1.3 end $$;
create or replace function kv_miner_mult(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select (1 + 0.08 * (kv_work_lv(r, 'extracao') - 1)) * case when r.spec in ('mineiro','coletor','lenhador') then 1.5 else 1 end * (1 + r.def / 100.0) * (0.7 + 0.6 * r.happiness / 100.0)
    * case when 'preguicoso' = any(r.traits) then 0.7 else 1 end * case when 'prodigio' = any(r.traits) then 1.1 else 1 end $$;
create or replace function kv_lease_rate(l kv_leases) returns numeric language sql stable set search_path to 'public' as $$
  select round(kv_station_unit((select country from kv_villages where id = l.owner), l.level) * coalesce(sum(kv_miner_mult(r)), 0), 2) from kv_residents r
  where r.station_id = l.id and r.village_id = l.tenant and r.status = 'morador' and r.role = 'civil' and r.job = 'extracao' and r.station_from <= now() and coalesce(r.injured_until, now()) <= now() $$;
create or replace function kv_station_stock(l kv_leases) returns numeric language sql stable set search_path to 'public' as $$
  select greatest(l.stock, least(24 * kv_station_rate((select country from kv_villages where id = l.owner), l.level), l.stock + kv_lease_rate(l) * greatest(0, extract(epoch from least(now(), l.until) - l.stock_at)) / 3600)) $$;

-- volta para casa: leva o tempo da estrada e retoma a profissão de antes
create or replace function kv_station_home(p_ids bigint[], p_mins int) returns void language sql set search_path to 'public' as $$
  update kv_residents set job = station_job, station_id = null, station_from = null, station_job = null, busy_until = now() + make_interval(mins => p_mins) where id = any(p_ids) and station_id is not null and job = 'extracao' $$;
-- p_ids é a equipe inteira da estação: quem falta na lista volta, quem é novo viaja
create or replace function kv_station_staff(p_id bigint, p_ids bigint[]) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_leases; r kv_residents; m int; ids bigint[]; w text;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; select * into v from kv_villages where id = v.id;
  select * into l from kv_leases where id = p_id and tenant = v.id and status = 'ativa' and until > now() for update;
  if l.id is null then raise exception 'Lote não encontrado.'; end if;
  if l.level < 1 then raise exception 'Construa a estação antes de mandar gente.'; end if;
  select coalesce(array_agg(distinct x), '{}') into ids from unnest(coalesce(p_ids, '{}')) x;
  if cardinality(ids) > kv_station_slots(l.level) then raise exception 'A estação nível % tem % vagas.', l.level, kv_station_slots(l.level); end if;
  if (select count(*) from kv_residents where id = any(ids) and village_id = v.id and status = 'morador') <> cardinality(ids) then raise exception 'Morador não encontrado.'; end if;
  for r in select * from kv_residents where id = any(ids) and station_id is distinct from l.id loop
    w := case when r.role <> 'civil' or r.is_kage then 'é ninja: só civis trabalham na estação' when kv_age(r.born_at) < kv_cfg('adult_age') then 'ainda é menor de idade' when r.station_id is not null then 'já está em outra estação' when r.busy_until > now() then 'está fora da vila' when r.injured_until > now() then 'está no hospital'
      when r.id = v.director_id or r.id = any(coalesce(v.prof_ids, '{}')) then 'trabalha na academia' when r.captive_from is not null and r.captive_until > now() then 'está preso, à espera de resgate' end;
    if w is not null then raise exception '% %.', r.name, w; end if;
  end loop;
  m := kv_road_mins(l.owner, v.id);
  update kv_leases set stock = kv_station_stock(l), stock_at = now() where id = l.id;
  perform kv_station_home(array(select id from kv_residents where station_id = l.id and not id = any(ids)), m);
  update kv_residents set station_job = job, job = 'extracao', station_id = l.id, station_from = now() + make_interval(mins => m), busy_until = l.until + interval '1 hour' where id = any(ids) and station_id is null;
end $$;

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
  update kv_residents set busy_until = l.until + make_interval(days => l.days) + interval '1 hour' where station_id = l.id and job = 'extracao';
  perform kv_log_add(l.owner, 'reserva', format('%s renovou o lote por mais %s dias: +%s ryō.', v.name, l.days, floor(l.ryo * 0.95)));
end $$;
create or replace function kv_reserve_end(p_id bigint, p_why text) returns void language plpgsql set search_path to 'public' as $$
declare l kv_leases; q numeric; c bigint;
begin
  for c in select id from kv_cargo where lease_id = p_id and status = 'pedido' loop perform kv_cargo_back(c); end loop;
  select * into l from kv_leases where id = p_id and status = 'ativa' for update; if l.id is null then return; end if;
  q := floor(kv_station_stock(l)); update kv_leases set status = 'encerrada', stock = 0, up_until = null where id = l.id;
  perform kv_station_home(array(select id from kv_residents where station_id = l.id), kv_road_mins(l.owner, l.tenant));
  -- o que sobrou no depósito ainda pega a estrada, sem escolta
  if q > 0 then insert into kv_cargo(lease_id, owner, tenant, item, qty, status) values (l.id, l.owner, l.tenant, kv_regional((select country from kv_villages where id = l.owner)), q, 'pedido') returning id into c; perform kv_cargo_go(c); end if;
  perform kv_log_add(l.tenant, 'reserva', format('%s A estação em %s foi desmontada%s.', p_why, (select name from kv_villages where id = l.owner), case when q > 0 then ' e a última carga já saiu' else '' end));
  perform kv_log_add(l.owner, 'reserva', format('Um lote da sua reserva ficou livre: %s saiu.', (select name from kv_villages where id = l.tenant)));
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
    perform kv_log_add(l.tenant, 'reserva', format('A estação em %s chegou ao nível %s: agora cabem %s trabalhadores. Mande gente na aba Reserva natural.', (select name from kv_villages where id = l.owner), l.level + 1, kv_station_slots(l.level + 1)));
  end loop;
  for l in select x.* from kv_leases x where status = 'ativa' and (until <= now() or exists (select 1 from kv_villages z where z.id in (x.owner, x.tenant) and z.status <> 'ativa')) loop
    perform kv_reserve_end(l.id, case when l.until <= now() then 'O aluguel acabou.' else 'Uma das vilas caiu.' end);
  end loop;
  -- quem trocou de vila ou de função deixa a equipe
  update kv_residents r set station_id = null, station_from = null, station_job = null, job = case when job = 'extracao' then station_job else job end, busy_until = null
    where station_id is not null and (job is distinct from 'extracao' or role <> 'civil' or not exists (select 1 from kv_leases x where x.id = r.station_id and x.status = 'ativa' and x.tenant = r.village_id));
  for l in select * from kv_leases where status = 'ativa' and level > 0 for update skip locked loop
    st := kv_station_stock(l); rt := kv_station_rate((select country from kv_villages where id = l.owner), l.level);
    -- o rendimento muda com a equipe, então o depósito é acertado a cada passada
    update kv_leases set stock = st, stock_at = now() where id = l.id;
    -- envio automático com um quarto do depósito cheio; se faltar guarda ou ryō, tenta de novo no próximo minuto
    if l.auto and st >= greatest(10, 6 * rt) then begin perform kv_cargo_new(l.id, l.auto_guards, null); continue; exception when raise_exception then null; end; end if;
    if st >= 24 * rt and not l.full_told then update kv_leases set full_told = true where id = l.id; perform kv_log_add(l.tenant, 'reserva', format('O depósito da sua estação em %s encheu e a extração parou. Envie a carga.', (select name from kv_villages where id = l.owner))); end if;
  end loop;
end $$;
do $do$ declare d text := pg_get_functiondef('public.kv_reserva()'::regprocedure); f record; a text := '''rate'', kv_station_rate(o.country, l.level), '; begin
  if position('kv_lease_rate' in d) = 0 then
    if position(a in d) = 0 then raise exception 'kv_reserva mudou'; end if;
    execute replace(d, a, '''rate'', kv_lease_rate(l), ''full'', kv_station_rate(o.country, l.level), ''unit'', kv_station_unit(o.country, l.level), ''slots'', kv_station_slots(l.level), ''next_slots'', kv_station_slots(least(3, l.level + 1)), ''crew'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', r.id, ''from'', r.station_from) order by r.id), ''[]'') from kv_residents r where l.tenant = v.id and r.station_id = l.id and r.village_id = l.tenant and r.status = ''morador'' and r.job = ''extracao''), ');
  end if;
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kv_station_slots','kv_station_unit','kv_miner_mult','kv_lease_rate','kv_station_stock','kv_station_home','kv_station_staff','kv_reserve_end','kv_reserve_tick','kv_lease_renew') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.n in ('kv_station_staff','kv_lease_renew') then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $do$;
