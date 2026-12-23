-- Ninjas ocupados: patrulha de quem está parado, formatura automática, defesa automática, enviar todas as equipes,
-- mais vagas na Prova Jounin para vila grande, proteção de vila nova que acaba ao atacar e resumo de quem esteve fora.
alter table kv_villages
  add column if not exists patrol boolean not null default true,
  add column if not exists auto_def boolean not null default true,
  add column if not exists auto_grad boolean not null default true,
  add column if not exists shield_off boolean not null default false,
  add column if not exists patrol_at timestamptz not null default now(),
  add column if not exists patrol_ryo numeric not null default 0;

insert into kv_config(key, value) values ('patrol_genin', 1.5), ('patrol_chunin', 3), ('patrol_jounin', 5), ('patrol_xp', 2), ('patrol_def', 0.1), ('auto_def', 6), ('jonin_slots', 4), ('jonin_slots_max', 12)
  on conflict (key) do nothing;

-- quem está em casa, formado e sem nada para fazer
create or replace function kv_patrol_ids(p_v uuid) returns bigint[] language sql stable set search_path to 'public' as $$
  select coalesce(array_agg(r.id), '{}') from kv_residents r, kv_villages v
  where v.id = p_v and v.patrol and r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage and not r.medic and r.captive_from is null and r.station_id is null
    and r.id is distinct from v.director_id and not r.id = any(coalesce(v.prof_ids, '{}'))
    and (r.busy_until is null or r.busy_until < now()) and (r.injured_until is null or r.injured_until < now()) and (r.rest_until is null or r.rest_until < now()) $$;

-- a cada hora cheia a patrulha entrega ryō e experiência
create or replace function kv_patrol_tick(p_v uuid) returns void language plpgsql set search_path to 'public' as $$
declare v kv_villages; h int; ids bigint[]; pay numeric;
begin
  select * into v from kv_villages where id = p_v;
  if not v.patrol or v.master then return; end if;
  h := least(24 * 14, floor(extract(epoch from now() - v.patrol_at) / 3600));
  if h < 1 then return; end if;
  ids := kv_patrol_ids(p_v);
  if cardinality(ids) > 0 then
    select h * sum(case when rank = 0 then kv_cfg('patrol_genin') when rank = 1 then kv_cfg('patrol_chunin') else kv_cfg('patrol_jounin') end) into pay from kv_residents where id = any(ids);
    pay := kv_earn(p_v, pay);
    update kv_residents set xp = xp + (h * kv_cfg('patrol_xp'))::int where id = any(ids);
    perform kv_train(ids, h / 48.0, 12);
  end if;
  update kv_villages set patrol_at = patrol_at + make_interval(hours => h), patrol_ryo = patrol_ryo + coalesce(pay, 0) where id = p_v;
end $$;

-- formatura: a mesma conta serve para o botão e para a automática
create or replace function kv_graduate_in(p_v uuid, p_ids bigint[], p_auto boolean) returns int language plpgsql set search_path to 'public' as $$
declare s jsonb := kv_school(p_v); mst boolean := (select master from kv_villages where id = p_v); r kv_residents; q numeric := (s->>'q')::numeric; b int; n int := 0; names text; g jsonb;
begin
  select coalesce(jsonb_object_agg(k, n0), '{}') into g from (select e->>'best' k, sum(round((e->>'eff')::numeric / 10)) n0 from jsonb_array_elements(s->'profs') e group by 1) z;
  for r in select * from kv_residents where id = any(p_ids) and village_id = p_v and status = 'morador' and role = 'ninja' and rank < 0 order by id for update loop
    if kv_age(r.born_at) < 12 then raise exception '% ainda é jovem demais: só dá para se formar com 12 anos.', r.name; end if;
    b := round((5 + floor(coalesce(kv_prep_in(r, s, mst), 0) / 10)) * (1 + q / 100) * (s->>'power')::numeric);
    update kv_residents set rank = 0, xp = 0, student_since = null, mood = mood + 10, school = b,
      atk = least(greatest(kv_pure_cap(purity), atk), atk + b + coalesce((g->>'atk')::int, 0)), def = least(greatest(kv_pure_cap(purity), def), def + b + coalesce((g->>'def')::int, 0)),
      chakra = least(greatest(kv_pure_cap(purity), chakra), chakra + b + coalesce((g->>'chakra')::int, 0)), speed = least(greatest(kv_pure_cap(purity), speed), speed + b + coalesce((g->>'speed')::int, 0)),
      intel = least(greatest(kv_pure_cap(purity), intel), intel + ceil(b / 2.0)::int + coalesce((g->>'intel')::int, 0))
    where id = r.id;
    n := n + 1; if n <= 8 then names := coalesce(names || ', ', '') || r.name; end if;
  end loop;
  if n = 0 then return 0; end if;
  update kv_residents set teach_xp = least(40, teach_xp + n), rep_xp = least(60, rep_xp + n * 0.5) where id in (select (e->>'id')::bigint from jsonb_array_elements(s->'profs') e) or id = (s->>'director')::bigint;
  perform kv_log_add(p_v, 'academia', format('Formatura %s: %s%s %s genin.', case when p_auto then 'automática' else 'na academia' end, names, case when n > 8 then format(' e mais %s', n - 8) else '' end, case when n = 1 then 'agora é' else 'agora são' end));
  return n;
end $$;

create or replace function kv_graduate(p_ids bigint[]) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); n int;
begin
  n := kv_graduate_in(v.id, p_ids, false);
  if n = 0 then raise exception 'Nenhum estudante da academia escolhido.'; end if;
  return n;
end $$;

create or replace function kv_auto_graduate(p_v uuid) returns void language plpgsql set search_path to 'public' as $$
declare v kv_villages; s jsonb; ids bigint[];
begin
  select * into v from kv_villages where id = p_v;
  if not v.auto_grad or v.master then return; end if;
  if not exists (select 1 from kv_residents where village_id = p_v and status = 'morador' and role = 'ninja' and rank < 0 and student_since < now() - interval '3 hours' and kv_age(born_at) >= 12) then return; end if;
  s := kv_school(p_v);
  select array_agg(r.id) into ids from kv_residents r where r.village_id = p_v and r.status = 'morador' and r.role = 'ninja' and r.rank < 0 and kv_age(r.born_at) >= 12 and kv_prep_in(r, s, false) >= 100;
  if ids is not null then perform kv_graduate_in(p_v, ids, true); end if;
end $$;

-- fim da proteção: quem ataca perde a de vila nova; a de 12 horas depois de sofrer um ataque continua valendo
create or replace function kv_shield(v kv_villages) returns timestamptz language sql stable set search_path to 'public' as $$
  select case when v.shield_off then v.protected_until else greatest(v.protected_until, v.created_at + make_interval(days => kv_cfg('beginner_days')::int)) end $$;

-- defesa: os escalados, os mais fortes que a vila completa sozinha e a patrulha com uma parte do poder
create or replace function kv_defense_power(v uuid) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare ids bigint[]; ext bigint[] := '{}'; base numeric; pat numeric := 0; wall int; police int; allies numeric := 0; total numeric; x kv_villages; falta int;
begin
  select * into x from kv_villages where id = v;
  select coalesce(array_agg(id), '{}') into ids from kv_residents where village_id = v and status = 'morador' and defender
    and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now());
  falta := kv_cfg('auto_def')::int - cardinality(ids);
  if x.auto_def and falta > 0 then
    select coalesce(array_agg(id), '{}') into ext from (select r.id from kv_residents r where r.village_id = v and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage and not r.defender and r.captive_from is null
      and kv_age(r.born_at) >= 14 and (r.busy_until is null or r.busy_until < now()) and (r.injured_until is null or r.injured_until < now()) order by kv_power(r) desc, r.id limit falta) z;
    ids := ids || ext;
  end if;
  base := kv_group_power(ids, v);
  pat := least(base * 0.5, kv_cfg('patrol_def') * kv_group_power(array(select unnest(kv_patrol_ids(v)) except select unnest(ids)), v));
  wall := kv_bld(v, 'muralha');
  select count(*) into police from kv_residents where village_id = v and status = 'morador' and job = 'policial';
  -- reforço da aliança: 25% da defesa escalada de cada aliado
  select coalesce(sum(kv_group_power(array(select id from kv_residents y where y.village_id = a.id and y.status = 'morador' and y.defender), a.id)), 0) * 0.25
    into allies from kv_villages a where x.alliance_id is not null and a.alliance_id = x.alliance_id and a.id <> v and a.status = 'ativa';
  total := (base + pat + kv_work_sum(v, 'policial') * 20 + 50) * (1 + 0.15 * kv_soft(wall, 5, 0.33)) * case when kv_legend_bonus(v, 'defesa') then 1.2 else 1 end * kv_beast_bonus(v) * (1 + kv_relic_sum(v, 'def')) + allies;
  return jsonb_build_object('ids', to_jsonb(ids), 'auto', to_jsonb(ext), 'base', round(base), 'patrol', round(pat), 'wall', wall, 'police', police, 'allies', round(allies), 'total', round(total));
end $$;

-- o maior ataque que alguém poderia mandar hoje: os 8 mais fortes de uma vila de Torre parecida que não seja aliada
create or replace function kv_threat_level(p_v uuid) returns numeric language sql stable set search_path to 'public' as $$
  select round(max(z.p)) from kv_villages me, kv_villages o, lateral (select sum(q.pw) * kv_gear(o.id) p from (select kv_power(r) pw from kv_residents r where r.village_id = o.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage
      and kv_age(r.born_at) >= 16 and (r.injured_until is null or r.injured_until < now()) order by 1 desc limit 8) q) z
  where me.id = p_v and o.id <> p_v and o.status = 'ativa' and not o.master and kv_torre(o.id) >= 4 and abs(kv_torre(o.id) - kv_torre(p_v)) <= 1 and (me.alliance_id is null or o.alliance_id is distinct from me.alliance_id) and not kv_treaty_active(p_v, o.id) $$;

-- aviso do fim da proteção: prazo, defesa e contas do dia
create or replace function kv_guard() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d jsonb := kv_defense_power(v.id); ids bigint[] := kv_patrol_ids(v.id);
begin
  return jsonb_build_object('until', kv_shield(v), 'new', not v.shield_off and v.created_at + make_interval(days => kv_cfg('beginner_days')::int) > now(), 'early', kv_early(v.created_at),
    'defense', d - 'ids', 'defenders', jsonb_array_length(d->'ids'), 'risk', kv_threat_level(v.id), 'wages', kv_wages(v.id),
    'tax', round(kv_boost(v.id, 'ryo') * (select count(*) from kv_residents where village_id = v.id and status = 'morador' and kv_age(born_at) >= kv_cfg('adult_age')) * kv_cfg('income_per_adult') * kv_cfg('prod_mult') * (1 + 0.15 * kv_bld(v.id, 'banco')) * v.tax / 100.0),
    'patrol', jsonb_build_object('on', v.patrol, 'n', cardinality(ids), 'day', (select coalesce(round(24 * sum(case when rank = 0 then kv_cfg('patrol_genin') when rank = 1 then kv_cfg('patrol_chunin') else kv_cfg('patrol_jounin') end)), 0) from kv_residents where id = any(ids)), 'total', round(v.patrol_ryo)));
end $$;

create or replace function kv_auto_set(p_what text, p_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if p_what = 'patrulha' then perform kv_patrol_tick(v.id); update kv_villages set patrol = p_on, patrol_at = case when p_on and not patrol then now() else patrol_at end where id = v.id;
  elsif p_what = 'defesa' then update kv_villages set auto_def = p_on where id = v.id;
  elsif p_what = 'formatura' then update kv_villages set auto_grad = p_on where id = v.id; if p_on then perform kv_auto_graduate(v.id); end if;
  else raise exception 'Opção inválida.'; end if;
end $$;

-- chance de uma equipe numa missão (a mesma conta de quando ela volta)
create or replace function kv_mission_chance(p_v uuid, p_code text, p_ids bigint[]) returns numeric language sql stable set search_path to 'public' as $$
  select kv_clamp(kv_group_power(p_ids, v.id) * kv_team_bonus(v.id, p_ids) * case when v.country = 'raio' then 1.1 else 1 end / (kv_mission_defs()->p_code->>'diff')::numeric * 0.75 * (1 + kv_relic_sum(v.id, 'miss'))
      * case when kv_legend_bonus(v.id, 'missao') then 1.15 else 1 end * (1 + 0.05 * kv_soft(kv_bld(v.id, 'biblioteca'), 3, 0.2))
      + 0.02 * coalesce((select kv_kage_skill_of(kg.id, 'lideranca') from kv_residents kg where kg.village_id = v.id and kg.is_kage and kg.status = 'morador' limit 1), 0),
    0.05, case when p_code = 'd_gato' then 0.97 else kv_cfg('mission_cap') + case when kv_work_until(v.id) is not null then kv_cfg('work_bonus') else 0 end end)
  from kv_villages v where v.id = p_v $$;

-- envia todas as equipes livres, cada uma na melhor missão que ela aguenta. Rápidas: mais ryō por minuto. Longas: mais ryō por viagem.
create or replace function kv_send_all(p_long boolean default false, p_min int default 70) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); defs jsonb := kv_mission_defs(); t record; m record; out jsonb := '[]'; ex timestamptz; fora int := 0;
begin
  perform kv_process(v.id);
  p_min := greatest(5, least(95, coalesce(p_min, 70)));
  for t in select q.id, q.name, q.leader_id, z.ids, exists (select 1 from kv_exam_teams et join kv_exams e on e.id = et.exam_id where et.team_id = q.id and not e.resolved and e.phase = 0) prova
      from kv_teams q, lateral (select array_agg(r.id) ids, sum(kv_power(r)) pw from kv_residents r where (r.id = q.leader_id or r.id = any(q.member_ids)) and r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0
        and (r.busy_until is null or r.busy_until < now()) and (r.injured_until is null or r.injured_until < now()) and (r.rest_until is null or r.rest_until < now())) z
      where q.village_id = v.id and cardinality(z.ids) >= 2 and q.leader_id = any(z.ids) and not exists (select 1 from kv_missions x where x.village_id = v.id and x.team_id = q.id and not x.done) order by z.pw desc loop
    ex := null; if t.prova then select e.starts[1] into ex from kv_exams e where not e.resolved and e.phase = 0 limit 1; end if;
    for m in select k.key code, k.value md, c.ch from jsonb_each(defs) k, lateral (select kv_mission_chance(v.id, k.key, t.ids) ch) c
        where (k.value->>'torre')::int <= kv_torre(v.id) and not exists (select 1 from kv_missions x where x.village_id = v.id and x.code = k.key and not x.done) and c.ch * 100 >= p_min
          and (ex is null or now() + make_interval(secs => (k.value->>'minutes')::numeric::float8 * 75) < ex)
        order by (k.value->>'ryo')::numeric * c.ch / case when p_long then 1 else (k.value->>'minutes')::numeric + 15 end desc, k.key loop
      begin
        perform kv_send_mission(m.code, t.id);
        out := out || jsonb_build_object('team', t.name, 'mission', m.md->>'name', 'chance', round(m.ch * 100), 'ends_at', (select ends_at from kv_missions where village_id = v.id and team_id = t.id and not done order by id desc limit 1));
        exit;
      exception when raise_exception then null;   -- a equipe não serve para esta: tenta a próxima
      end;
    end loop;
    if not exists (select 1 from kv_missions where village_id = v.id and team_id = t.id and not done) then fora := fora + 1; end if;
  end loop;
  return jsonb_build_object('sent', out, 'left', fora);
end $$;

-- o que aconteceu desde a última vez que o jogador olhou
create or replace function kv_away(p_since timestamptz) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d timestamptz := greatest(p_since, now() - interval '30 days', v.created_at);
begin
  return jsonb_build_object('since', d,
    'missions', (select jsonb_build_object('ok', count(*) filter (where (result->>'ok')::boolean), 'fail', count(*) filter (where not coalesce((result->>'ok')::boolean, false))) from kv_missions where village_id = v.id and done and ends_at > d),
    'births', (select count(*) from kv_log where village_id = v.id and at > d and kind = 'nascimento'),
    'kinds', (select coalesce(jsonb_object_agg(kind, n), '{}') from (select kind, count(*) n from kv_log where village_id = v.id and at > d group by 1) z),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('at', z.at, 'kind', z.kind, 'text', z.text) order by z.id desc), '[]') from (select * from kv_log where village_id = v.id and at > d
      and kind in ('guerra', 'morte', 'desercao', 'exame', 'lendario', 'besta', 'leilao', 'negocio', 'pergaminho', 'obrapais', 'ameaca', 'kage', 'academia', 'reliquia', 'presente', 'expedicao', 'golpe', 'reserva', 'diplomacia') order by id desc limit 14) z));
end $$;

do $mig$
declare r record; src text; n int;
begin
  for r in select * from (values
    ('kv_attack', $a$greatest(t.protected_until, t.created_at + make_interval(days => kv_cfg('beginner_days')::int)) > now()$a$, $b$kv_shield(t) > now()$b$),
    ('kv_attack', $a$update kv_villages set protected_until = now() where id = v.id;$a$, $b$update kv_villages set protected_until = now(), shield_off = true where id = v.id;$b$),
    ('kv_war', $a$greatest(v.protected_until, v.created_at + make_interval(days => kv_cfg('beginner_days')::int))$a$, $b$kv_shield(v)$b$),
    ('kv_war', $a$greatest(x.protected_until, x.created_at + make_interval(days => kv_cfg('beginner_days')::int)) > now()$a$, $b$kv_shield(x) > now()$b$),
    ('kv_map', $a$greatest(x.protected_until, x.created_at + make_interval(days => kv_cfg('beginner_days')::int)) > now()$a$, $b$kv_shield(x) > now()$b$),
    ('kv_jonin_start', $a$else least(4, n / 2) end;$a$, $b$else least(n / 2, kv_jonin_slots(v.id)) end;$b$),
    ('kv_process', $a$  perform kv_council_tick(v.id);$a$, $b$  begin perform kv_auto_graduate(v.id); perform kv_patrol_tick(v.id); exception when others then raise warning 'patrulha e formatura: %', sqlerrm; end;
  perform kv_council_tick(v.id);$b$),
    ('kv_state', $a$'vault', kv_vault(v.id), 'wages', kv_wages(v.id),$a$, $b$'vault', kv_vault(v.id), 'wages', kv_wages(v.id), 'shield', kv_shield(v), 'jonin_slots', kv_jonin_slots(v.id),$b$)
  ) t(fn, a, b) loop
    if r.fn = 'kv_jonin_start' then
      -- 4 vagas, e mais 1 a cada 15 ninjas formados acima de 40
      execute $f$create or replace function kv_jonin_slots(p_v uuid) returns int language sql stable set search_path to 'public' as $q$
        select least(kv_cfg('jonin_slots_max'), kv_cfg('jonin_slots') + floor(greatest(0, count(*) - 40) / 15.0))::int from kv_residents where village_id = p_v and status = 'morador' and role = 'ninja' and rank >= 0 $q$ $f$;
    end if;
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes', r.fn, n; end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['kv_patrol_ids(uuid)', 'kv_patrol_tick(uuid)', 'kv_graduate_in(uuid,bigint[],boolean)', 'kv_auto_graduate(uuid)', 'kv_shield(kv_villages)', 'kv_defense_power(uuid)', 'kv_threat_level(uuid)', 'kv_mission_chance(uuid,text,bigint[])', 'kv_jonin_slots(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  foreach f in array array['kv_graduate(bigint[])', 'kv_guard()', 'kv_auto_set(text,boolean)', 'kv_send_all(boolean,int)', 'kv_away(timestamptz)'] loop
    execute format('revoke all on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop;
end $$;
