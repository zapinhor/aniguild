-- KageVillage 0011d: primeira Academia Ninja, professor escolhido pelo jogador, status Ensino e Reputação, jounin que faz a equipe evoluir.
-- Rodar depois de kv_0011c.

alter table kv_residents add column if not exists teach_xp numeric not null default 0;  -- ensino ganho com a prática (0 a 40)
alter table kv_residents add column if not exists rep_xp numeric not null default 0;    -- reputação ganha ou perdida (-40 a 60)
alter table kv_residents add column if not exists trained numeric not null default 0;   -- pontos por atributo ganhos com o líder da equipe
alter table kv_villages add column if not exists professor_id bigint;

-- ENSINO: inteligência, carisma, talento próprio, patente e prática
create or replace function kv_teach(r kv_residents) returns numeric language sql immutable as $$
  select least(100, greatest(1, round(r.intel * 0.4 + r.charisma * 0.25 + (r.id * 37 % 21) + greatest(r.rank, 0) * 3 + r.teach_xp))) $$;
-- REPUTAÇÃO: patente, fama e o que fez nas missões
create or replace function kv_rep(r kv_residents) returns numeric language sql immutable as $$
  select least(100, greatest(0, round(case when r.role <> 'ninja' or r.rank < 0 then 5 else (array[10, 20, 35, 50, 65])[least(r.rank, 4) + 1] end
    + case when r.is_kage then 15 else 0 end + case when r.is_legend then 10 else 0 end + (greatest(coalesce(r.tier, 1), 1) - 1) * 4 + r.rep_xp))) $$;
create or replace function kv_combat_avg(r kv_residents) returns numeric language sql immutable as $$
  select least(100, (r.atk + r.def + r.chakra + r.speed + r.intel) / 5.0) $$;
-- qualidade como professor da academia e como líder de equipe (0 a 100)
create or replace function kv_teacher_q(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$
  select round(kv_teach(r) * 0.6 + kv_rep(r) * 0.15 + kv_combat_avg(r) * 0.25) $$;
create or replace function kv_mentor_q(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$
  select round(kv_teach(r) * 0.4 + kv_rep(r) * 0.25 + kv_combat_avg(r) * 0.35) $$;

-- professor válido da vila (vivo, na vila, e civil só se ainda trabalha como professor)
create or replace function kv_professor(v uuid) returns kv_residents language sql stable set search_path to 'public' as $$
  select r.* from kv_villages x join kv_residents r on r.id = x.professor_id and r.village_id = x.id and r.status = 'morador'
    and (r.job = 'professor' or (r.role = 'ninja' and r.rank >= 0)) where x.id = v $$;

create or replace function kv_set_professor(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  if p_id is null then update kv_villages set professor_id = null where id = v.id; return; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception '% ainda é jovem demais para ensinar.', r.name; end if;
  if r.role = 'ninja' and r.rank < 0 then raise exception '% ainda é estudante.', r.name; end if;
  if exists (select 1 from kv_teams where village_id = v.id and (leader_id = r.id or r.id = any(member_ids))) then raise exception '% já está em uma equipe. Tire da equipe antes.', r.name; end if;
  if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if r.role = 'civil' then update kv_residents set job = 'professor' where id = r.id; end if;
  update kv_villages set professor_id = r.id where id = v.id;
  perform kv_log_add(v.id, 'academia', format('%s agora é %s da Academia Ninja.', r.name, case when r.sex = 'F' then 'a professora' else 'o professor' end));
end $$;

-- preparo: Academia +25% por nível, assistentes +10% cada, professor até +50%
create or replace function kv_prep(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select case when r.role <> 'ninja' or r.rank >= 0 or r.student_since is null then null else
    round(least(100, 100 * extract(epoch from now() - r.student_since) / 86400.0
      * (1 + 0.25 * kv_bld(r.village_id, 'academia') + 0.1 * least(3, (select count(*) from kv_residents p where p.village_id = r.village_id and p.status = 'morador' and p.job = 'professor'))
        + 0.005 * coalesce((select kv_teacher_q(p) from kv_professor(r.village_id) p where p.id is not null), 0)))) end $$;

-- formatura: +5 a +15 pelo preparo, multiplicado pela qualidade do professor (até o dobro), e um extra no melhor atributo dele
create or replace function kv_graduate(p_ids bigint[]) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; pf kv_residents; q numeric := 0; x int := 0; best text; b int; n int := 0; names text;
begin
  select * into pf from kv_professor(v.id);
  if pf.id is not null then
    q := kv_teacher_q(pf); x := round(q / 10);
    select k into best from (values ('atk', pf.atk), ('def', pf.def), ('chakra', pf.chakra), ('speed', pf.speed), ('intel', pf.intel)) t(k, n) order by t.n desc, k limit 1;
  end if;
  for r in select * from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank < 0 for update loop
    if kv_age(r.born_at) < 12 then raise exception '% ainda é jovem demais: só dá para se formar com 12 anos.', r.name; end if;
    b := round((5 + floor(coalesce(kv_prep(r), 0) / 10)) * (1 + q / 100));
    update kv_residents set rank = 0, xp = 0, student_since = null, mood = mood + 10,
      atk = least(greatest(100, atk), atk + b + case when best = 'atk' then x else 0 end), def = least(greatest(100, def), def + b + case when best = 'def' then x else 0 end),
      chakra = least(greatest(100, chakra), chakra + b + case when best = 'chakra' then x else 0 end), speed = least(greatest(100, speed), speed + b + case when best = 'speed' then x else 0 end),
      intel = least(greatest(100, intel), intel + ceil(b / 2.0)::int + case when best = 'intel' then x else 0 end)
    where id = r.id;
    n := n + 1; names := coalesce(names || ', ', '') || r.name;
  end loop;
  if n = 0 then raise exception 'Nenhum estudante da academia escolhido.'; end if;
  if pf.id is not null then update kv_residents set teach_xp = least(40, teach_xp + n), rep_xp = least(60, rep_xp + n * 0.5) where id = pf.id; end if;
  perform kv_log_add(v.id, 'academia', format('Formatura na academia: %s %s genin.', names, case when n = 1 then 'agora é' else 'agora são' end));
  return n;
end $$;

-- aplica treino: soma pontos inteiros em cada atributo de combate, até o teto que o líder permite
create or replace function kv_train(p_ids bigint[], p_gain numeric, p_cap numeric) returns void language sql set search_path to 'public' as $$
  with t as (select id, trained old, greatest(trained, least(p_cap, trained + p_gain)) new from kv_residents where id = any(p_ids) and status = 'morador')
  update kv_residents r set trained = t.new,
    atk = least(greatest(100, atk), atk + g), def = least(greatest(100, def), def + g), chakra = least(greatest(100, chakra), chakra + g),
    speed = least(greatest(100, speed), speed + g), intel = least(greatest(100, intel), intel + g)
  from t, lateral (select (floor(t.new) - floor(t.old))::int g) d where r.id = t.id $$;
create or replace function kv_mentor_cap(q numeric) returns numeric language sql immutable as $$ select 10 + 0.3 * q $$;

-- treino diário das equipes: +1 a +5 por dia em cada atributo, conforme o líder
create or replace function kv_teams_train(v uuid, d numeric) returns void language plpgsql set search_path to 'public' as $$
declare t kv_teams; l kv_residents; q numeric;
begin
  for t in select * from kv_teams where village_id = v loop
    select * into l from kv_residents where id = t.leader_id and village_id = v and status = 'morador';
    continue when l.id is null;
    q := kv_mentor_q(l);
    perform kv_train(t.member_ids, d * (1 + 4 * q / 100), kv_mentor_cap(q));
  end loop;
end $$;

-- o que a equipe aprende numa missão: XP extra e treino pelo líder; reputação sobe com sucesso e cai com falhas e mortes
create or replace function kv_mission_learn(m kv_missions, md jsonb, ok boolean) returns void language plpgsql set search_path to 'public' as $$
declare t kv_teams; l kv_residents; q numeric; w numeric := case md->>'rank' when 'D' then 1 when 'C' then 2 when 'B' then 3 when 'A' then 5 else 8 end; dead int; ms bigint[];
begin
  update kv_residents set rep_xp = greatest(-40, least(60, rep_xp + case when ok then w * 0.5 else -1 end)) where id = any(m.ninja_ids) and status = 'morador';
  select * into t from kv_teams where id = m.team_id and village_id = m.village_id;
  if t.id is null then return; end if;
  select * into l from kv_residents where id = t.leader_id and id = any(m.ninja_ids) and status = 'morador';
  if l.id is null then return; end if;
  ms := array(select unnest(m.ninja_ids) except select l.id);
  q := kv_mentor_q(l);
  update kv_residents set xp = xp + ((md->>'xp')::numeric * q / 100 / case when ok then 1 else 3 end)::int where id = any(ms) and status = 'morador';
  if ok then perform kv_train(ms, 0.5 + q / 100, kv_mentor_cap(q)); end if;
  select count(*) into dead from kv_residents where id = any(ms) and status = 'morto';
  update kv_residents set teach_xp = least(40, teach_xp + 0.5), rep_xp = greatest(-40, least(60, rep_xp + case when ok then w * 0.5 else -2 end - 8 * dead)) where id = l.id;
end $$;

-- a primeira Academia já vem com a vila
insert into kv_buildings(village_id, kind, level) select id, 'academia', 1 from kv_villages where status = 'ativa' on conflict (village_id, kind) do update set level = greatest(1, kv_buildings.level);

do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_found', '(v, ''casa'', 2);', '(v, ''casa'', 2), (v, ''academia'', 1);'),
    ('kv_take_ninjas', 'if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = v', 'if (select professor_id from kv_villages where id = v) = any(p_ids) then raise exception ''O professor da academia não sai da vila. Troque de professor primeiro.''; end if;
  if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = v'),
    ('kv_team_save', 'if not exists (select 1 from kv_residents where id = p_leader', 'if v.professor_id = p_leader or v.professor_id = any(p_members) then raise exception ''O professor da academia não pode entrar em equipes.''; end if;
  if not exists (select 1 from kv_residents where id = p_leader'),
    ('kv_process', '    update kv_residents set busy_until = null,
      rest_until = m.ends_at', '    perform kv_mission_learn(m, md, ok);
    update kv_residents set busy_until = null,
      rest_until = m.ends_at'),
    ('kv_process', '  update kv_residents kr set born_at = now()', '  perform kv_teams_train(v.id, d);
  update kv_residents kr set born_at = now()'),
    ('kv_state', '''prep'', kv_prep(r))', '''prep'', kv_prep(r), ''teach'', kv_teach(r), ''rep'', kv_rep(r), ''teacher_q'', kv_teacher_q(r), ''mentor_q'', kv_mentor_q(r))'),
    ('kv_state', '''username'', kv_username(v.id),', '''username'', kv_username(v.id), ''professor_id'', (select p.id from kv_professor(v.id) p),'),
    ('kv_exam_step', '  for vil in select village_id, count(*) n, string_agg(name', '  update kv_residents led set rep_xp = least(60, led.rep_xp + 6 * agg.cnt), teach_xp = least(40, led.teach_xp + 2 * agg.cnt)
    from (select gt.leader_id, count(*) cnt from kv_exam_teams ent join kv_teams gt on gt.id = ent.team_id join kv_exam_ninjas exn on exn.exam_id = ent.exam_id and exn.promoted and exn.resident_id = any(gt.member_ids)
      where ent.exam_id = e.id group by 1) agg where led.id = agg.leader_id and led.status = ''morador'';
  for vil in select village_id, count(*) n, string_agg(name')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_teach(kv_residents), kv_rep(kv_residents), kv_combat_avg(kv_residents), kv_teacher_q(kv_residents), kv_mentor_q(kv_residents), kv_professor(uuid), kv_prep(kv_residents), kv_train(bigint[], numeric, numeric),
  kv_mentor_cap(numeric), kv_teams_train(uuid, numeric), kv_mission_learn(kv_missions, jsonb, boolean) from public, anon, authenticated;
revoke all on function kv_set_professor(bigint), kv_graduate(bigint[]) from public, anon;
grant execute on function kv_set_professor(bigint), kv_graduate(bigint[]) to authenticated;
