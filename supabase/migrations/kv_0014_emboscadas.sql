-- KageVillage 0014: missões das outras vilas no mapa ao vivo, rotas por país, comboios NPC e emboscadas com até 3 ninjas.

alter table kv_missions alter column village_id drop not null;
alter table kv_missions add column if not exists route text[];      -- países por onde passa, do primeiro depois de casa até o destino ({} = perto de casa)
alter table kv_missions add column if not exists npc int;           -- comboio de uma vila NPC (sem village_id)
alter table kv_missions add column if not exists npc_power numeric;

create table if not exists kv_ambushes (
  id bigserial primary key, village_id uuid not null references kv_villages(id) on delete cascade, target uuid references kv_villages(id) on delete cascade,
  mission_id bigint not null references kv_missions(id) on delete cascade, ninja_ids bigint[] not null, started_at timestamptz not null default now(), at timestamptz not null,
  land text not null, resolved boolean not null default false, report jsonb);
create unique index if not exists kv_ambushes_one on kv_ambushes(mission_id);
create index if not exists kv_ambushes_v on kv_ambushes(village_id, started_at desc);
create index if not exists kv_ambushes_open on kv_ambushes(at) where not resolved;
alter table kv_ambushes enable row level security;

-- quem embosca vira inimigo aos olhos da vítima por 14 dias
create or replace function kv_relation(me uuid, o uuid) returns text language sql stable set search_path to 'public' as $$
  select case
    when exists (select 1 from kv_villages a join kv_villages b on a.alliance_id = b.alliance_id where a.id = me and b.id = o) then 'aliado'
    when exists (select 1 from kv_enemies where village_id = me and enemy_id = o) then 'inimigo'
    when kv_treaty_active(me, o) then 'pacto'
    when exists (select 1 from kv_attacks where started_at > now() - interval '14 days' and (attacker = o and defender = me or attacker = me and defender = o)) then 'inimigo'
    when exists (select 1 from kv_ambushes where resolved and started_at > now() - interval '14 days' and (village_id = o and target = me or village_id = me and target = o)) then 'inimigo'
    when kv_are_friends(me, o) then 'amigo' else 'neutro' end $$;

-- caminho mais curto entre dois países (sem o de origem)
create or replace function kv_path(a text, b text) returns text[] language sql volatile set search_path to 'public' as $$
  with recursive e(x, y) as (
    select * from (values ('terra','cachoeira'),('terra','grama'),('terra','passaro'),('passaro','vento'),('passaro','chuva'),('chuva','grama'),('chuva','vento'),('chuva','fogo'),('grama','fogo'),('cachoeira','fogo'),
      ('vento','rio'),('rio','fogo'),('fogo','som'),('fogo','termas'),('som','termas'),('termas','geada'),('geada','raio'),('termas','raio'),('fogo','ondas'),('ondas','agua'),('fogo','agua'),('agua','raio')) z(x, y)
    union all select y, x from (values ('terra','cachoeira'),('terra','grama'),('terra','passaro'),('passaro','vento'),('passaro','chuva'),('chuva','grama'),('chuva','vento'),('chuva','fogo'),('grama','fogo'),('cachoeira','fogo'),
      ('vento','rio'),('rio','fogo'),('fogo','som'),('fogo','termas'),('som','termas'),('termas','geada'),('geada','raio'),('termas','raio'),('fogo','ondas'),('ondas','agua'),('fogo','agua'),('agua','raio')) z(x, y)),
  p(cur, path) as (
    select a, array[]::text[]
    union all select e.y, p.path || e.y from p join e on e.x = p.cur where p.cur <> b and e.y <> a and not e.y = any(p.path) and array_length(p.path || e.y, 1) <= 5)
  select coalesce((select path from p where cur = b order by coalesce(array_length(path, 1), 0), random() limit 1), '{}') $$;

create or replace function kv_dangerous(p_code text) returns boolean language sql immutable set search_path to 'public' as $$
  select coalesce((kv_mission_defs()->p_code->>'risk')::numeric, 0) >= 0.06 $$;

-- para onde vai cada missão perigosa: destino fixo da história ou uma grande nação (de preferência uma com vilas de jogadores)
create or replace function kv_pick_route(home text, p_code text, me uuid) returns text[] language plpgsql volatile set search_path to 'public' as $$
declare dest text;
begin
  if not kv_dangerous(p_code) then return '{}'; end if;
  dest := case p_code when 'c_ponte' then 'ondas' when 'b_espiao' then 'som' when 'b_refem' then 'chuva' when 's_bijuu' then 'raio' else
    (select c from unnest(array['fogo','vento','agua','terra','raio']) c where c <> home
      order by random() * case when exists (select 1 from kv_villages x where x.country = c and x.status = 'ativa' and x.id is distinct from me) then 1 else 3 end limit 1) end;
  return kv_path(home, dest);
end $$;

-- primeiro momento, a partir de p_from, em que a equipe está em `land`. A ida ocupa 68% do tempo, o objetivo 17% e a volta 15%
create or replace function kv_ambush_when(m kv_missions, home text, land text, p_from timestamptz) returns timestamptz language plpgsql stable set search_path to 'public' as $$
declare n int := coalesce(array_length(m.route, 1), 0); i int; tot numeric := extract(epoch from m.ends_at - m.started_at); f numeric; a numeric; b numeric; w numeric; best numeric; stop text;
begin
  if tot <= 0 then return null; end if;
  f := greatest(0.02, extract(epoch from p_from - m.started_at) / tot);
  for i in 0..n loop
    stop := case when i = 0 then home else m.route[i] end;
    continue when stop <> land;
    for a, b in select * from (values
        (case when i = 0 then 0 else 0.68 * (i - 0.5) / n end, case when i = n then 0.96 when i = 0 then 0.34 / n else 0.68 * (i + 0.5) / n end),
        (case when i < n then 1 - 0.15 * (i + 0.5) / n end, case when i < n then least(0.96, 1 - 0.15 * (i - 0.5) / n) end)) z(a, b) loop
      if i = n and n > 0 then b := 0.85 + 0.075 / n; end if;
      continue when a is null;
      w := greatest(a, f);
      if w < b and (best is null or w < best) then best := w; end if;
    end loop;
  end loop;
  return case when best is null then null else m.started_at + make_interval(secs => (best * tot)::double precision) end;
end $$;

create or replace function kv_ambush_mins(p_ids bigint[], c text) returns numeric language sql stable set search_path to 'public' as $$
  select greatest(5, 20 * (1.15 - coalesce(avg(speed), 0) / 200.0)) * case when c = 'vento' then 0.9 else 1 end from kv_residents where id = any(p_ids) $$;

create or replace function kv_ambush(p_mission bigint, p_ninjas bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); m kv_missions; t kv_villages; home text; at timestamptz; rel text;
begin
  perform kv_process(v.id);
  select * into m from kv_missions where id = p_mission and not done and ends_at > now() for update;
  if m.id is null then raise exception 'Essa missão já terminou.'; end if;
  if m.village_id = v.id then raise exception 'Essa missão é sua.'; end if;
  if not kv_dangerous(m.code) then raise exception 'Só dá para emboscar missões perigosas.'; end if;
  if exists (select 1 from kv_ambushes where mission_id = m.id) then raise exception 'Já existe uma emboscada nessa missão.'; end if;
  if m.village_id is not null then
    select * into t from kv_villages where id = m.village_id and status = 'ativa';
    if t.id is null then raise exception 'Essa vila não existe mais.'; end if;
    rel := kv_relation(v.id, t.id); home := t.country;
    if rel <> 'inimigo' then raise exception '% não é sua inimiga. Só dá para emboscar vilas inimigas.', t.name; end if;
  else home := (select land from kv_npc_villages where id = m.npc); end if;
  at := kv_ambush_when(m, home, v.country, now() + make_interval(secs => (kv_ambush_mins(p_ninjas, v.country) * 60)::int));
  if at is null then raise exception 'Essa missão não passa mais pelo seu país a tempo de seus ninjas chegarem.'; end if;
  perform kv_take_ninjas(v.id, p_ninjas, 1, 3, at);
  insert into kv_ambushes(village_id, target, mission_id, ninja_ids, at, land) values (v.id, t.id, m.id, p_ninjas, at, v.country);
  return jsonb_build_object('at', at);
end $$;

create or replace function kv_resolve_ambush(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare a kv_ambushes; m kv_missions; md jsonb; va kv_villages; vt kv_villages; tname text; pa numeric; pd numeric; sa numeric := 0; sd numeric := 0; x numeric; y numeric; rounds jsonb := '[]'; win boolean;
  r kv_residents; fa jsonb := '[]'; fd jsonb := '[]'; loot jsonb := '{}'; it text; q numeric; share numeric; dead text; land text; hurt numeric; die numeric;
begin
  select * into a from kv_ambushes where id = p_id and not resolved for update skip locked;
  if a.id is null then return; end if;
  select * into m from kv_missions where id = a.mission_id for update;
  select * into va from kv_villages where id = a.village_id; select * into vt from kv_villages where id = a.target;
  md := kv_mission_defs()->m.code; tname := coalesce(vt.name, (select name from kv_npc_villages where id = m.npc));
  land := (array['Fogo','Vento','Água','Terra','Raio'])[array_position(array['fogo','vento','agua','terra','raio'], a.land)];
  if m.done or not exists (select 1 from kv_residents where id = any(a.ninja_ids) and status = 'morador') then
    update kv_residents set busy_until = null where id = any(a.ninja_ids);
    update kv_ambushes set resolved = true, report = jsonb_build_object('escaped', true, 'target', tname, 'mission', md->>'name') where id = a.id;
    perform kv_log_add(va.id, 'guerra', format('A equipe de %s passou antes da emboscada. Seus ninjas voltaram.', tname));
    return;
  end if;
  pa := kv_group_power(a.ninja_ids, va.id) * case when va.country = 'raio' then 1.1 else 1 end * 1.15;   -- surpresa
  pd := case when vt.id is null then m.npc_power else kv_group_power(m.ninja_ids, vt.id) * kv_team_bonus(vt.id, m.ninja_ids) * case when vt.country = 'raio' then 1.1 else 1 end end;
  for i in 1..3 loop
    x := pa * (0.75 + random() * 0.5); y := pd * (0.75 + random() * 0.5); sa := sa + x; sd := sd + y;
    rounds := rounds || jsonb_build_object('atk', round(x), 'def', round(y));
  end loop;
  win := sa > sd;

  die := case when win then 0.02 else 0.1 end; hurt := case when win then 0.15 else 0.45 end;
  for r in select * from kv_residents where id = any(a.ninja_ids) and status = 'morador' loop
    if random() < die then
      perform kv_lose_resident(r, 'morto', 'emboscada'); perform kv_log_add(va.id, 'morte', format('%s morreu emboscando ninjas de %s.', r.name, tname));
      fa := fa || jsonb_build_object('name', r.name, 'fate', 'morto');
    elsif random() < hurt then
      update kv_residents set injured_until = now() + interval '18 hours' where id = r.id; fa := fa || jsonb_build_object('name', r.name, 'fate', 'ferido');
    else fa := fa || jsonb_build_object('name', r.name, 'fate', 'ileso'); end if;
  end loop;
  update kv_residents set busy_until = null, rest_until = now() + interval '1 hour', xp = xp + ((md->>'xp')::int * case when win then 0.6 else 0.2 end)::int where id = any(a.ninja_ids) and status = 'morador';

  if vt.id is not null then
    die := case when win then 0.1 else 0 end; hurt := case when win then 0.5 else 0.12 end;
    for r in select * from kv_residents where id = any(m.ninja_ids) and status = 'morador' loop
      if random() < die then
        perform kv_lose_resident(r, 'morto', 'emboscada de ' || va.name); dead := coalesce(dead || ', ', '') || r.name || ' morreu';
        update kv_residents set mood = mood - 2 where village_id = vt.id and status = 'morador';
        perform kv_log_add(vt.id, 'morte', format('%s foi morto numa emboscada de %s.', r.name, va.name));
        fd := fd || jsonb_build_object('name', r.name, 'fate', 'morto');
      elsif random() < hurt then
        -- na emboscada repelida a equipe segue ferida até voltar
        update kv_residents set injured_until = greatest(now(), case when win then now() else m.ends_at end) + interval '18 hours' where id = r.id;
        dead := coalesce(dead || ', ', '') || r.name || ' ferido'; fd := fd || jsonb_build_object('name', r.name, 'fate', 'ferido');
      else fd := fd || jsonb_build_object('name', r.name, 'fate', 'ileso'); end if;
    end loop;
  end if;

  if win then
    -- leva de 60% a 100% da recompensa (a carga de uma vila NPC rende a metade)
    share := (0.6 + random() * 0.4) * case when vt.id is null then 0.5 else 1 end;
    foreach it in array array['ryo','food','wood','stone'] loop
      q := floor(coalesce((md->>it)::numeric, 0) * share);
      if q > 0 then perform kv_give(va.id, it, q); loot := loot || jsonb_build_object(it, q); end if;
    end loop;
    for it, q in select key, value::numeric from jsonb_each_text(coalesce(md->'items', '{}')) loop perform kv_give(va.id, it, q); loot := loot || jsonb_build_object(it, q); end loop;
    perform kv_auto_income(va.id, coalesce((loot->>'ryo')::numeric, 0));
    update kv_villages set prestige = prestige + case when vt.id is null then 1 else 5 end where id = va.id;
    update kv_missions set done = true, ends_at = now(), result = jsonb_build_object('ok', false, 'chance', 0, 'casualty', dead, 'ambush', va.name) where id = m.id;
    update kv_residents set busy_until = null, rest_until = now() + interval '3 hours', xp = xp + ((md->>'xp')::int / 4) where id = any(m.ninja_ids) and status = 'morador';
  elsif vt.id is not null then
    update kv_residents set xp = xp + ((md->>'xp')::int / 4), mood = mood + 2 where id = any(m.ninja_ids) and status = 'morador';
    update kv_villages set prestige = prestige + 3 where id = vt.id;
  end if;

  if vt.id is not null then
    perform kv_log_add(vt.id, 'guerra', case when win then format('EMBOSCADA: %s atacou a %s no País d%s. A missão "%s" falhou e a recompensa foi roubada.%s', va.name, coalesce(m.team_name, 'sua equipe'),
        case a.land when 'agua' then 'a Água' when 'terra' then 'a Terra' else 'o ' || land end, md->>'name', coalesce(' ' || dead || '.', ''))
      else format('%s tentou emboscar a %s e foi repelida! A missão "%s" continua.%s', va.name, coalesce(m.team_name, 'sua equipe'), md->>'name', coalesce(' ' || dead || '.', '')) end);
    perform kv_feed_add('guerra', format(case when win then '%s emboscou uma equipe de %s e roubou a missão.' else '%s tentou emboscar uma equipe de %s e fugiu.' end, va.name, tname), va.id);
  end if;
  perform kv_log_add(va.id, 'guerra', case when win then format('Emboscada vitoriosa contra %s: +%s ryō.', tname, coalesce(loot->>'ryo', '0')) else format('A emboscada contra %s falhou.', tname) end);
  update kv_ambushes set resolved = true, report = jsonb_build_object('win', win, 'target', tname, 'mission', md->>'name', 'attack', round(pa), 'defense', round(pd), 'rounds', rounds, 'attackers', fa, 'defenders', fd, 'loot', loot) where id = a.id;
end $$;

-- comboios das vilas NPC: até 6 no mundo, sempre passando por alguma grande nação
create or replace function kv_npc_convoys() returns void language plpgsql set search_path to 'public' as $$
declare n int; b kv_npc_villages; c text; rt text[]; md jsonb; mins numeric;
begin
  update kv_missions set done = true, result = '{"ok":true}' where npc is not null and not done and ends_at <= now();
  delete from kv_missions where npc is not null and done and ends_at < now() - interval '3 days';
  select count(*) into n from kv_missions where npc is not null and not done;
  for i in 1..least(2, 6 - n) loop
    select * into b from kv_npc_villages y where not exists (select 1 from kv_missions where npc = y.id and not done) order by random() limit 1;
    exit when b.id is null;
    c := (array['c_bandidos','c_bandidos','c_bandidos','c_fronteira','c_ponte','b_espiao','b_refem','a_daimyo'])[1 + floor(random() * 8)::int];
    rt := kv_pick_route(b.land, c, null);
    continue when not rt && array['fogo','vento','agua','terra','raio'];
    md := kv_mission_defs()->c; mins := greatest(150, (md->>'minutes')::numeric * (0.7 + random() * 0.3));
    insert into kv_missions(village_id, npc, npc_power, code, ninja_ids, route, ends_at) values (null, b.id, round((md->>'diff')::numeric * (0.7 + random() * 0.5)), c, '{}', rt, now() + make_interval(secs => (mins * 60)::int));
  end loop;
end $$;

create or replace function kv_ambush_tick() returns void language plpgsql set search_path to 'public' as $$
declare x record;
begin
  for x in select id from kv_ambushes where not resolved and at <= now() order by at loop perform kv_resolve_ambush(x.id); end loop;
  perform kv_npc_convoys();
end $$;

create or replace function kv_world_ops() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return jsonb_build_object(
    'ops', (select coalesce(jsonb_agg(to_jsonb(z) order by z.ends_at), '[]') from (
      select m.id, m.code, m.team_name, m.started_at, m.ends_at, coalesce(m.route, '{}') route, m.npc, m.village_id, coalesce(x.name, n.name) village, coalesce(x.country, n.land) country,
        case when m.npc is not null then 'npc' else kv_relation(v.id, m.village_id) end relation, kv_dangerous(m.code) dangerous,
        coalesce(x.country, n.land) = v.country or v.country = any(coalesce(m.route, '{}')) in_land,
        kv_ambush_when(m, coalesce(x.country, n.land), v.country, now() + interval '15 minutes') ambush_at,
        exists (select 1 from kv_ambushes where mission_id = m.id and (not resolved or village_id = v.id or not coalesce((report->>'win')::boolean, false))) ambushed,
        round(case when m.npc is not null then m.npc_power else kv_group_power(m.ninja_ids, m.village_id) * kv_team_bonus(m.village_id, m.ninja_ids) * case when x.country = 'raio' then 1.1 else 1 end end) power,
        (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'age', floor(kv_age(r.born_at)), 'clan_id', r.clan_id, 'kekkei', r.kekkei, 'role', r.role, 'rank', r.rank,
            'is_kage', r.is_kage, 'image', r.image, 'tier', r.tier, 'is_legend', r.is_legend, 'power', round(kv_power(r))) order by array_position(m.ninja_ids, r.id)), '[]') from kv_residents r where r.id = any(m.ninja_ids)) ninjas
      from kv_missions m left join kv_villages x on x.id = m.village_id left join kv_npc_villages n on n.id = m.npc
      where not m.done and m.ends_at > now() and m.village_id is distinct from v.id and (m.npc is not null or x.status = 'ativa')) z),
    'enemies', (select coalesce(jsonb_agg(id), '[]') from kv_villages x where x.status = 'ativa' and x.id <> v.id and kv_relation(v.id, x.id) = 'inimigo'),
    'npcs', (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'land', land) order by id) from kv_npc_villages),
    'ambushes', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'mission_id', a.mission_id, 'mine', a.village_id = v.id, 'ninja_ids', a.ninja_ids, 'started_at', a.started_at, 'at', a.at, 'resolved', a.resolved, 'report', a.report,
        'by', (select name from kv_villages where id = a.village_id), 'code', m.code, 'm_start', m.started_at, 'm_end', m.ends_at) order by a.id desc), '[]')
      from (select * from kv_ambushes where (village_id = v.id or target = v.id and resolved) and started_at > now() - interval '3 days' order by id desc limit 10) a join kv_missions m on m.id = a.mission_id));
end $$;

-- marcar uma vila como inimiga avisa a outra (no máximo um aviso por dia)
create or replace function kv_enemy_set(p_target uuid, p_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_villages; t text;
begin
  if not p_on then delete from kv_enemies where village_id = v.id and enemy_id = p_target; return; end if;
  select * into x from kv_villages where id = p_target and status = 'ativa';
  if x.id is null or x.id = v.id then raise exception 'Vila não encontrada.'; end if;
  if kv_relation(v.id, x.id) = 'aliado' then raise exception 'Vocês são da mesma aliança.'; end if;
  if kv_treaty_active(v.id, x.id) then raise exception 'Há um pacto de não agressão com %. Quebre o pacto primeiro.', x.name; end if;
  insert into kv_enemies(village_id, enemy_id) values (v.id, x.id) on conflict do nothing;
  t := format('%s declarou a sua vila inimiga. Cuidado com missões perigosas que passam pelo país dela.', v.name);
  if found and not exists (select 1 from kv_log where village_id = x.id and text = t and at > now() - interval '1 day') then perform kv_log_add(x.id, 'guerra', t); end if;
end $$;

do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_process', '  for m in select * from kv_missions where village_id = v.id and not done and ends_at <= now() loop', '  for x in select ka.id from kv_ambushes ka where not ka.resolved and ka.at <= now() and (ka.village_id = v.id or ka.target = v.id) order by ka.at loop perform kv_resolve_ambush(x.id); end loop;
  for m in select * from kv_missions where village_id = v.id and not done and ends_at <= now() loop'),
    ('kv_send_mission', 'team_name, ends_at) values (v.id, p_code, ids, t.id, t.name,', 'team_name, route, ends_at) values (v.id, p_code, ids, t.id, t.name, kv_pick_route(v.country, p_code, v.id),'),
    ('kv_world_tick', '  perform kv_run_routes();', '  perform kv_run_routes();
  begin perform kv_ambush_tick(); exception when others then raise warning ''emboscadas: %'', sqlerrm; end;')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_relation(uuid, uuid), kv_path(text, text), kv_dangerous(text), kv_pick_route(text, text, uuid), kv_ambush_when(kv_missions, text, text, timestamptz), kv_ambush_mins(bigint[], text),
  kv_resolve_ambush(bigint), kv_npc_convoys(), kv_ambush_tick() from public, anon, authenticated;
revoke all on function kv_ambush(bigint, bigint[]), kv_world_ops(), kv_enemy_set(uuid, boolean) from public, anon;
grant execute on function kv_ambush(bigint, bigint[]), kv_world_ops(), kv_enemy_set(uuid, boolean) to authenticated;
