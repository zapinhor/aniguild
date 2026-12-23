-- Servidor leve: a leitura da vila (kv_state) reprocessava e regravava todos os moradores e mandava mais de 500 KB a cada 30 s e a cada clique.
insert into kv_config(key, value, note) values
  ('state_fresh', 60, 'segundos em que a leitura da vila aproveita o último cálculo, se nada venceu'),
  ('folk_minutes', 5, 'minutos entre duas gravações de felicidade e experiência de trabalho dos moradores')
on conflict (key) do update set value = excluded.value, note = excluded.note;

-- última vez que felicidade e trabalho dos moradores foram gravados (o tempo parado é somado na gravação seguinte)
alter table kv_villages add column if not exists folk_at timestamptz not null default now();
update kv_villages set folk_at = last_tick;

-- contas puras por morador: sem "set search_path" o banco as embute na consulta em vez de abrir uma função por pessoa
create or replace function kv_teach(r kv_residents) returns numeric language sql immutable as $$
  select least(100, greatest(1, round(r.intel * 0.4 + r.charisma * 0.25 + (r.id * 37 % 21) + greatest(r.rank, 0) * 3 + r.teach_xp + case when r.spec = 'professor' then 20 else 0 end))) $$;
create or replace function kv_teacher_q(r kv_residents) returns numeric language sql immutable as $$
  select round(public.kv_teach(r) * 0.6 + public.kv_rep(r) * 0.15 + public.kv_combat_avg(r) * 0.25) $$;
create or replace function kv_mentor_q(r kv_residents) returns numeric language sql immutable as $$
  select round(public.kv_teach(r) * 0.4 + public.kv_rep(r) * 0.25 + public.kv_combat_avg(r) * 0.35) $$;
create or replace function kv_work_lv(r kv_residents, p_job text) returns integer language sql immutable as $$
  select least(10, 1 + floor(sqrt(coalesce((r.work->>p_job)::numeric, 0) / 3)))::int $$;
alter function kv_teach(kv_residents) reset search_path; alter function kv_teacher_q(kv_residents) reset search_path;
alter function kv_mentor_q(kv_residents) reset search_path; alter function kv_work_lv(kv_residents, text) reset search_path;

-- preparo do estudante com a escola já calculada (a mesma conta de kv_prep)
create or replace function kv_prep_in(r kv_residents, s jsonb, p_master boolean) returns numeric language sql stable as $$
  select case when r.role <> 'ninja' or r.rank >= 0 or r.student_since is null then null when p_master then 100
    else round(least(100, 100 * extract(epoch from now() - r.student_since) / 86400.0 * (1 + 0.25 * (s->>'level')::int + 0.1 * (s->>'helpw')::numeric + 0.005 * (s->>'q')::numeric))) end $$;

-- a leitura da vila só refaz as contas quando algum prazo venceu ou o último cálculo ficou velho
create or replace function kv_due(v kv_villages) returns boolean language sql stable set search_path to 'public' as $$
  select v.last_tick <= now() - make_interval(secs => kv_cfg('state_fresh')::int) or v.next_traveler_at <= now()
    or exists (select 1 from kv_missions where village_id = v.id and not done and ends_at <= now())
    or exists (select 1 from kv_buildings where village_id = v.id and building_until <= now())
    or exists (select 1 from kv_expeditions where village_id = v.id and not done and ends_at <= now())
    or exists (select 1 from kv_attacks where not resolved and arrives_at <= now() and (attacker = v.id or defender = v.id))
    or exists (select 1 from kv_ambushes where not resolved and at <= now() and (village_id = v.id or target = v.id))
    or exists (select 1 from kv_kage where village_id = v.id and act is not null and act_end <= now())
    or exists (select 1 from kv_jonin_exams where village_id = v.id and not applied and ends_at <= now())
    or exists (select 1 from kv_sage_tries where village_id = v.id and result is null and ends_at <= now())
    or exists (select 1 from kv_residents where village_id = v.id and status = 'morador' and pregnant_until <= now()) $$;
-- morador sem os campos vazios nem os que só o servidor usa (a aparência do Kage vai inteira)
create or replace function kv_slim(p_lite boolean, j jsonb) returns jsonb language sql immutable as $$
  select case when not p_lite then j else jsonb_strip_nulls(j - '{look,bonus_attr,teach_xp,rep_xp,blood}'::text[]) || case when jsonb_typeof(j->'look') = 'object' then jsonb_build_object('look', j->'look') else '{}' end end $$;
revoke all on function kv_slim(boolean, jsonb), kv_due(kv_villages), kv_prep_in(kv_residents, jsonb, boolean) from public, anon, authenticated;

do $mig$
declare x record; d text; n int; cur text;
begin
  for x in select * from (values
    ('kv_process', 'leaders bigint[]; minr int;', 'leaders bigint[]; fh numeric; fd numeric; folk boolean; ad numeric := kv_cfg(''adult_age''); minr int;'),
    ('kv_process', 'h := least(h, 24 * 14); d := h / 24.0;', 'h := least(h, 24 * 14); d := h / 24.0; fh := greatest(0, least(extract(epoch from (now() - v.folk_at)) / 3600.0, 24 * 14)); fd := fh / 24.0; folk := fh * 60 >= kv_cfg(''folk_minutes'');'),
    ('kv_process', 'select count(*), count(*) filter (where kv_age(born_at) >= kv_cfg(''adult_age'')) into pop, adults', 'select count(*), count(*) filter (where kv_age(born_at) >= ad) into pop, adults'),
    ('kv_process', E'and role = ''civil'' and job is not null\n      and kv_age(born_at) >= kv_cfg(''adult_age'') and (injured_until', E'and role = ''civil'' and job is not null\n      and kv_age(born_at) >= ad and (injured_until'),
    ('kv_process', '::numeric, 0) + h, 6))', '::numeric, 0) + fh, 6))'),
    ('kv_process', 'where w.village_id = v.id and w.status = ''morador'' and (w.medic or w.role = ''civil'' and w.job is not null and kv_age(w.born_at) >= kv_cfg(''adult_age''))', 'where folk and w.village_id = v.id and w.status = ''morador'' and (w.medic or w.role = ''civil'' and w.job is not null and kv_age(w.born_at) >= ad)'),
    ('kv_process', '(r.work->>it)::numeric - h < 3', '(r.work->>it)::numeric - fh < 3'),
    ('kv_process', 'job = ''policial'' and kv_age(born_at) >= kv_cfg(''adult_age'')', 'job = ''policial'' and kv_age(born_at) >= ad'),
    ('kv_process', 'mood = mood * power(0.5, d / 2.0),', 'mood = mood * power(0.5, fd / 2.0),'),
    ('kv_process', E'* least(1, d * 2), 0, 100)\n  where village_id = v.id and status = ''morador'';', E'* least(1, fd * 2), 0, 100)\n  where folk and village_id = v.id and status = ''morador'';\n  if folk then update kv_villages set folk_at = now() where id = v.id; end if;'),
    ('kv_process', E'and clan_id is not null and kv_age(born_at) >= kv_cfg(''adult_age'')\n    order by clan_id', E'and clan_id is not null and kv_age(born_at) >= ad\n    order by clan_id'),
    ('kv_state', 'FUNCTION public.kv_state()', 'FUNCTION public.kv_state(p_have jsonb default null)'),
    ('kv_state', 'declare v kv_villages; last kv_villages;', 'declare v kv_villages; last kv_villages; sch jsonb; lite boolean := p_have is not null; seen xid8; mark xid8; base text; same boolean := false;'),
    ('kv_state', 'perform kv_process(v.id);', 'if kv_due(v) then perform kv_process(v.id); end if;'),
    ('kv_state', 'if v.status <> ''ativa'' then return kv_state(); end if;', 'if v.status <> ''ativa'' then return kv_state(p_have); end if;
  sch := kv_school(v.id);
  if lite then
    -- marca desta leitura: tudo o que for gravado depois dela aparece como novo na próxima
    mark := pg_snapshot_xmin(pg_current_snapshot());
    if p_have->>''r'' ~ ''^[0-9]{1,18}$'' and (p_have->>''r'')::xid8 <= mark then seen := (p_have->>''r'')::xid8; end if;
    base := md5(concat_ws(''|'', (select concat(count(*), '','', sum(xmin::text::bigint)) from kv_clans), (select concat(count(*), '','', sum(xmin::text::bigint)) from kv_config),
      (select sum(xmin::text::bigint) from pg_proc where proname in (''kv_state'', ''kv_jobs'', ''kv_build_defs'', ''kv_mission_defs'', ''kv_item_defs'', ''kv_region_defs''))));
    same := coalesce(base = p_have->>''b'', false);
  end if;'),
    ('kv_state', '''school'', kv_school(v.id)', '''school'', sch'),
    ('kv_state', 'jsonb_agg(to_jsonb(r) || jsonb_build_object(''age'', round(kv_age(r.born_at), 2), ''power'', round(kv_power(r)), ''prep'', kv_prep(r), ''teach'', kv_teach(r), ''rep'', kv_rep(r), ''teacher_q'', kv_teacher_q(r), ''mentor_q'', kv_mentor_q(r))', 'jsonb_agg(kv_slim(lite, to_jsonb(r) || jsonb_build_object(''age'', round(kv_age(r.born_at), 2), ''power'', round(kv_power(r)), ''prep'', kv_prep_in(r, sch, v.master), ''teach'', kv_teach(r), ''rep'', kv_rep(r), ''teacher_q'', kv_teacher_q(r), ''mentor_q'', kv_mentor_q(r)))'),
    -- campos vazios não viajam: vai só a lista dos nomes, e o site os completa com nulo
    ('kv_state', '''now'', now(), ''reserva''', '''now'', now(), ''mods'', case when lite then kv_production() end, ''have'', case when lite then jsonb_build_object(''r'', mark::text, ''b'', base) end, ''ids'', case when lite then (select coalesce(jsonb_agg(id order by is_kage desc, born_at, id), ''[]'') from kv_residents where village_id = v.id and status in (''morador'',''viajante'')) end, ''blank'', case when lite and not same then (select jsonb_agg(attname) || ''"prep"'' from pg_attribute where attrelid = ''kv_residents''::regclass and attnum > 0 and not attisdropped and not attnotnull) end, ''reserva'''),
    -- na leitura seguinte vão só os moradores que mudaram, mais o Kage e os estudantes (as contas deles dependem do tempo e de outras tabelas)
    ('kv_state', 'r.village_id = v.id and r.status in (''morador'',''viajante'')),', 'r.village_id = v.id and r.status in (''morador'',''viajante'') and (seen is null or age(r.xmin) <= age(seen::xid) or r.is_kage or r.role = ''ninja'' and r.rank < 0)),'),
    ('kv_state', '''clans'', (select', '''clans'', case when not same then (select'),
    ('kv_state', E' order by c.id) from kv_clans c),\n    ''config'', (select jsonb_object_agg(key, value) from kv_config),\n    ''defs'', jsonb_build_object(', E' order by c.id) from kv_clans c) end,\n    ''config'', case when not same then (select jsonb_object_agg(key, value) from kv_config) end,\n    ''defs'', case when not same then jsonb_build_object('),
    ('kv_state', '''regions'', kv_region_defs())', '''regions'', kv_region_defs()) end'),
    -- transmissão do exame: golpes, resultado e próximos pares saem com folga, e a tela mostra cada um na hora certa
    ('kv_exam_json', 'z - ''w'' - ''f'' - ''h'' - ''known'' || case when (z->>''e'')::timestamptz <= now()', 'z - ''w'' - ''f'' - ''h'' || case when (z->>''e'')::timestamptz <= now() + interval ''20 seconds'''),
    ('kv_exam_json', '<= now() + interval ''10 seconds''))', '<= now() + interval ''25 seconds''))'),
    ('kv_exam_json', 'z where (z->>''known'')::timestamptz <= now())', 'z where (z->>''known'')::timestamptz <= now() + interval ''20 seconds'')')
  ) t(f, a, b) loop
    -- junta todos os trechos da mesma função e só grava quando ela está completa
    if x.f is distinct from cur then if cur is not null then execute d; end if; cur := x.f; select pg_get_functiondef(oid) into strict d from pg_proc where proname = x.f and pronamespace = 'public'::regnamespace; end if;
    n := (length(d) - length(replace(d, x.a, ''))) / length(x.a);
    if n <> 1 then raise exception 'trecho achado % vezes em %: %', n, x.f, left(x.a, 80); end if;
    d := replace(d, x.a, x.b);
  end loop;
  execute d;
end $mig$;
drop function if exists kv_state();
revoke all on function kv_state(jsonb) from public, anon; grant execute on function kv_state(jsonb) to authenticated;
