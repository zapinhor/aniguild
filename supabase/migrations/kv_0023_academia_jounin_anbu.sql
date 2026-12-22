-- KageVillage 0023: diretor e até 3 professores, academia que forma mais forte por nível, Prova Jounin interna semanal, caçadores ANBU e mais missões.
alter table kv_villages add column if not exists director_id bigint, add column if not exists prof_ids bigint[] not null default '{}';
alter table kv_residents add column if not exists anbu boolean not null default false, add column if not exists school numeric not null default 0;
update kv_villages set prof_ids = array[professor_id] where professor_id is not null and prof_ids = '{}';
create table if not exists kv_jonin_exams (id int generated always as identity primary key, village_id uuid not null references kv_villages(id) on delete cascade,
  starts_at timestamptz not null default now(), ends_at timestamptz not null, slots int not null, ids bigint[] not null, show jsonb not null, applied boolean not null default false);
create index if not exists kv_jonin_exams_village on kv_jonin_exams(village_id, starts_at desc);
alter table kv_jonin_exams enable row level security;

create or replace function kv_rank_name(r integer) returns text language sql immutable as $$
  select (array['Estudante','Genin','Chunin','Jounin','Jounin de elite','Sannin'])[least(r, 4) + 2] $$;

-- corpo docente: o diretor melhora cada professor (até +40%); os 3 professores somam (100% do melhor, 25% e 15% dos outros)
create or replace function kv_school(v uuid) returns jsonb language plpgsql stable set search_path = public as $$
declare x kv_villages; dq numeric := 0; did bigint; ps jsonb; q numeric := 0; lv int := kv_bld(v, 'academia');
begin
  select * into x from kv_villages where id = v;
  select r.id, kv_teacher_q(r) into did, dq from kv_residents r where r.id = x.director_id and r.village_id = v and r.status = 'morador' and (r.job = 'professor' or r.role = 'ninja' and r.rank >= 0);
  dq := coalesce(dq, 0);
  select jsonb_agg(jsonb_build_object('id', z.id, 'q', z.q, 'eff', z.eff, 'best', z.best) order by z.eff desc, z.id), sum(z.eff * (array[1, 0.25, 0.15])[z.o]) into ps, q from (
    select r.id, kv_teacher_q(r) q, least(100, round(kv_teacher_q(r) * (1 + dq / 250))) eff, row_number() over (order by kv_teacher_q(r) desc, r.id) o,
      (select k from (values ('atk', r.atk), ('def', r.def), ('chakra', r.chakra), ('speed', r.speed), ('intel', r.intel)) t(k, n) order by t.n desc, k limit 1) best
    from kv_residents r where r.id = any(x.prof_ids) and r.village_id = v and r.status = 'morador' and (r.job = 'professor' or r.role = 'ninja' and r.rank >= 0) order by 2 desc, 1 limit 3) z;
  return jsonb_build_object('level', lv, 'director', did, 'dq', dq, 'profs', coalesce(ps, '[]'), 'q', round(least(120, coalesce(q, dq * 0.3))), 'power', 1 + 0.1 * lv,
    'helpers', least(3, (select count(*) from kv_residents p where p.village_id = v and p.status = 'morador' and p.job = 'professor' and p.id is distinct from x.director_id and not p.id = any(x.prof_ids))));
end $$;

create or replace function kv_prep(r kv_residents) returns numeric language plpgsql stable set search_path = public as $$
declare s jsonb;
begin
  if r.role <> 'ninja' or r.rank >= 0 or r.student_since is null then return null; end if;
  s := kv_school(r.village_id);
  return round(least(100, 100 * extract(epoch from now() - r.student_since) / 86400.0 * (1 + 0.25 * (s->>'level')::int + 0.1 * (s->>'helpers')::int + 0.005 * (s->>'q')::numeric)));
end $$;

create or replace function kv_set_faculty(p_id bigint, p_role text) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; was boolean;
begin
  select * into v from kv_villages where id = v.id for update;
  -- quem morreu ou foi embora libera a vaga
  v.prof_ids := array(select id from kv_residents where id = any(v.prof_ids) and village_id = v.id and status = 'morador' order by array_position(v.prof_ids, id));
  was := v.director_id = p_id or p_id = any(v.prof_ids);
  if p_role is null then
    if not coalesce(was, false) then raise exception 'Essa pessoa não trabalha na academia.'; end if;
    update kv_villages set director_id = nullif(v.director_id, p_id), prof_ids = array_remove(v.prof_ids, p_id) where id = v.id;
    return;
  end if;
  if p_role not in ('diretor', 'professor') then raise exception 'Cargo inválido.'; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception '% ainda é jovem demais para ensinar.', r.name; end if;
  if r.role = 'ninja' and r.rank < 0 then raise exception '% ainda é estudante.', r.name; end if;
  if exists (select 1 from kv_teams where village_id = v.id and (leader_id = r.id or r.id = any(member_ids))) then raise exception '% já está em uma equipe. Tire da equipe antes.', r.name; end if;
  if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if p_role = 'professor' and not r.id = any(v.prof_ids) and cardinality(v.prof_ids) >= 3 then raise exception 'A academia já tem 3 professores. Dispense um antes.'; end if;
  if r.role = 'civil' then update kv_residents set job = 'professor' where id = r.id; end if;
  if p_role = 'diretor' then update kv_villages set director_id = r.id, prof_ids = array_remove(v.prof_ids, r.id) where id = v.id;
  else update kv_villages set director_id = nullif(v.director_id, r.id), prof_ids = array_append(array_remove(v.prof_ids, r.id), r.id) where id = v.id; end if;
  perform kv_log_add(v.id, 'academia', format('%s agora é %s da Academia Ninja.', r.name, case when p_role = 'diretor' then case when r.sex = 'F' then 'a diretora' else 'o diretor' end when r.sex = 'F' then 'professora' else 'professor' end));
end $$;
-- quem ainda está com a página antiga aberta continua podendo escolher
create or replace function kv_set_professor(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if p_id is null then update kv_villages set prof_ids = '{}' where id = v.id; else perform kv_set_faculty(p_id, 'professor'); end if;
end $$;

create or replace function kv_graduate(p_ids bigint[]) returns integer language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); s jsonb := kv_school(v.id); r kv_residents; q numeric := (s->>'q')::numeric; b int; n int := 0; names text; g jsonb;
begin
  -- cada professor puxa também o atributo em que é especialista
  select coalesce(jsonb_object_agg(k, n0), '{}') into g from (select e->>'best' k, sum(round((e->>'eff')::numeric / 10)) n0 from jsonb_array_elements(s->'profs') e group by 1) z;
  for r in select * from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank < 0 for update loop
    if kv_age(r.born_at) < 12 then raise exception '% ainda é jovem demais: só dá para se formar com 12 anos.', r.name; end if;
    b := round((5 + floor(coalesce(kv_prep(r), 0) / 10)) * (1 + q / 100) * (s->>'power')::numeric);
    update kv_residents set rank = 0, xp = 0, student_since = null, mood = mood + 10, school = b,
      atk = least(greatest(100, atk), atk + b + coalesce((g->>'atk')::int, 0)), def = least(greatest(100, def), def + b + coalesce((g->>'def')::int, 0)),
      chakra = least(greatest(100, chakra), chakra + b + coalesce((g->>'chakra')::int, 0)), speed = least(greatest(100, speed), speed + b + coalesce((g->>'speed')::int, 0)),
      intel = least(greatest(100, intel), intel + ceil(b / 2.0)::int + coalesce((g->>'intel')::int, 0))
    where id = r.id;
    n := n + 1; names := coalesce(names || ', ', '') || r.name;
  end loop;
  if n = 0 then raise exception 'Nenhum estudante da academia escolhido.'; end if;
  update kv_residents set teach_xp = least(40, teach_xp + n), rep_xp = least(60, rep_xp + n * 0.5) where id in (select (e->>'id')::bigint from jsonb_array_elements(s->'profs') e) or id = (s->>'director')::bigint;
  perform kv_log_add(v.id, 'academia', format('Formatura na academia: %s %s genin.', names, case when n = 1 then 'agora é' else 'agora são' end));
  return n;
end $$;

-- caçadores ANBU: até 3, escolhidos a dedo pelo Kage (+15% de poder)
create or replace function kv_power(r kv_residents) returns numeric language sql stable set search_path = public as $$
  select (r.atk * 2 + r.def + r.chakra + r.speed) * (1 + 0.1 * r.rank)
    * case when r.kekkei is not null then 1.1 else 1 end
    * case when 'prodigio' = any(r.traits) then 1.05 else 1 end
    * case when r.anbu then 1.15 else 1 end
    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, 'poder') else 1 end $$;
create or replace function kv_anbu_set(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  perform 1 from kv_villages where id = v.id for update;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if not p_on then update kv_residents set anbu = false, mood = mood - 5 where id = r.id and anbu; return; end if;
  if r.anbu then raise exception '% já é ANBU.', r.name; end if;
  if r.is_kage then raise exception 'O Kage comanda a ANBU, mas não usa a máscara.'; end if;
  if r.role <> 'ninja' or r.rank < 2 then raise exception 'Só jounins (ou patente maior) podem virar caçadores ANBU.'; end if;
  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and anbu) >= 3 then raise exception 'A vila já tem 3 caçadores ANBU. Dispense um antes de escolher outro.'; end if;
  update kv_residents set anbu = true, mood = mood + 15 where id = r.id;
  perform kv_log_add(v.id, 'academia', format('%s recebeu a máscara e agora é caçador%s ANBU.', r.name, case when r.sex = 'F' then 'a' else '' end));
end $$;

create or replace function kv_take_ninjas(v uuid, p_ids bigint[], p_min integer, p_max integer, p_until timestamptz, p_min_rank integer default 0, p_min_age integer default 12) returns void language plpgsql set search_path = public as $$
declare n int := coalesce(array_length(p_ids, 1), 0);
begin
  if n < p_min or n > p_max then raise exception 'Escolha de % a % ninjas.', p_min, p_max; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and rank < 0) then
    raise exception 'Estudantes da academia não saem da vila. Forme-os genin primeiro (aba Academia).';
  end if;
  if exists (select 1 from kv_villages where id = v and (director_id = any(p_ids) or prof_ids && p_ids)) then raise exception 'O diretor e os professores da academia não saem da vila. Tire do cargo primeiro.'; end if;
  if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = v and status = 'morador' and role = 'ninja'
      and kv_age(born_at) >= p_min_age and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now())
      and (rest_until is null or rest_until < now())) <> n then
    raise exception 'Algum ninja escolhido está ocupado, descansando, ferido, é jovem demais ou não está disponível.';
  end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and rank < p_min_rank) then
    raise exception 'Essa missão exige patente %.', kv_rank_name(p_min_rank);
  end if;
  update kv_residents set busy_until = p_until where id = any(p_ids);
end $$;

create or replace function kv_team_save(p_id bigint, p_leader bigint, p_members bigint[]) returns bigint language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); rid bigint; k int;
begin
  perform 1 from kv_villages where id = v.id for update;
  if p_id is not null and not exists (select 1 from kv_teams where id = p_id and village_id = v.id) then raise exception 'Equipe não encontrada.'; end if;
  if exists (select 1 from kv_villages where id = v.id and (director_id = p_leader or director_id = any(p_members) or p_leader = any(prof_ids) or prof_ids && p_members)) then raise exception 'O diretor e os professores da academia não podem entrar em equipes.'; end if;
  if not exists (select 1 from kv_residents where id = p_leader and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 2 and not is_kage) then
    raise exception 'O líder precisa ser um jounin (ou patente maior) da vila.'; end if;
  if coalesce(array_length(p_members, 1), 0) <> 3 or p_leader = any(p_members) or (select count(distinct id) from kv_residents where id = any(p_members)
      and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0 and not is_kage and kv_age(born_at) >= 12) <> 3 then
    raise exception 'A equipe precisa de 3 membros genins, chunins ou jounins.'; end if;
  if (select count(*) from kv_residents where id = any(p_members) and rank >= 2) > 1 then raise exception 'Além do líder, só cabe mais 1 jounin na equipe.'; end if;
  if exists (select 1 from kv_teams t where t.village_id = v.id and t.id is distinct from p_id
      and (t.leader_id = p_leader or t.leader_id = any(p_members) or p_leader = any(t.member_ids) or t.member_ids && p_members)) then
    raise exception 'Alguém escolhido já está em outra equipe.'; end if;
  if p_id is null then
    select min(g) into k from generate_series(1, 200) g where not exists (select 1 from kv_teams where village_id = v.id and num = g);
    insert into kv_teams(village_id, num, name, leader_id, member_ids) values (v.id, k, 'Equipe ' || k, p_leader, p_members) returning id into rid;
    perform kv_log_add(v.id, 'academia', format('Equipe %s formada: %s sob o comando de %s.', k,
      (select string_agg(name, ', ') from kv_residents where id = any(p_members)), (select name from kv_residents where id = p_leader)));
  else
    update kv_teams set leader_id = p_leader, member_ids = p_members where id = p_id; rid := p_id;
  end if;
  return rid;
end $$;

-- ───────── Prova Jounin interna: 1 por semana, até 4 aprovados ─────────
create or replace function kv_jonin_apply(v uuid) returns void language plpgsql security definer set search_path = public as $$
declare e kv_jonin_exams; w bigint[]; names text;
begin
  for e in select * from kv_jonin_exams where village_id = v and not applied and ends_at <= now() for update skip locked loop
    w := array(select (x->>'id')::bigint from jsonb_array_elements(e.show->'n') x where (x->>'place')::int <= e.slots);
    update kv_residents set busy_until = null, xp = xp + 150, rest_until = greatest(coalesce(rest_until, now()), e.ends_at + interval '1 hour') where id = any(e.ids) and village_id = v and status = 'morador';
    update kv_residents set rank = greatest(rank, 2), xp = greatest(xp, 1500), mood = mood + 20, rep_xp = least(60, rep_xp + 4), atk = least(greatest(100, atk), atk + 5), def = least(greatest(100, def), def + 5),
      chakra = least(greatest(100, chakra), chakra + 5), speed = least(greatest(100, speed), speed + 5), intel = least(greatest(100, intel), intel + 5) where id = any(w) and village_id = v and status = 'morador';
    update kv_jonin_exams set applied = true where id = e.id;
    select string_agg(name, ', ' order by array_position(w, id)) into names from kv_residents where id = any(w) and village_id = v and status = 'morador';
    update kv_villages set prestige = prestige + 10 * cardinality(w) where id = v;
    perform kv_log_add(v, 'exame', format('Prova Jounin encerrada. Novos jounins: %s.', coalesce(names, 'ninguém')));
    if names is not null then perform kv_feed_add('exame', format('Prova Jounin em %s: %s agora %s jounin.', (select name from kv_villages where id = v), names, case when cardinality(w) > 1 then 'são' else 'é' end), v); end if;
  end loop;
end $$;

create or replace function kv_jonin_start(p_ids bigint[]) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); n int; r kv_residents; ns jsonb := '[]'; f kv_exam_ninjas[] := '{}'; p1 numeric[] := '{}'; wins int[] := '{}'; ex numeric[] := '{}'; met text[] := '{}'; bye int[] := '{}'; ord int[]; duels jsonb := '[]';
  rd int; i int; j int; a int; b int; w int; pa numeric; pb numeric; ra numeric; cur numeric := 100; len numeric; kn numeric; nd int := 0; last timestamptz; tot numeric[] := '{}'; pl int[];
begin
  perform 1 from kv_villages where id = v.id for update;
  perform kv_jonin_apply(v.id);
  if kv_bld(v.id, 'academia') < 1 then raise exception 'Construa a Academia primeiro.'; end if;
  select max(starts_at) into last from kv_jonin_exams where village_id = v.id;
  if last > now() - interval '7 days' then raise exception 'A vila só pode fazer 1 Prova Jounin por semana.'; end if;
  p_ids := array(select distinct unnest(p_ids)); n := coalesce(cardinality(p_ids), 0);
  if n < 2 then raise exception 'A prova precisa de pelo menos 2 chunins na disputa.'; end if;
  if n > 24 then raise exception 'Cabem até 24 chunins em cada prova.'; end if;
  if (select count(*) from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank = 1 and not is_kage) <> n then raise exception 'Só chunins da vila podem participar.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and (busy_until > now() or injured_until > now())) then raise exception 'Algum chunin escolhido está fora da vila ou ferido.'; end if;
  i := 0;
  for r in select * from kv_residents where id = any(p_ids) order by random() loop
    i := i + 1;
    ns := ns || jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier, 'kekkei', r.kekkei, 'age', floor(kv_age(r.born_at)), 'rank', r.rank, 'power', round(kv_power(r)));
    f := f || jsonb_populate_record(null::kv_exam_ninjas, to_jsonb(r) || jsonb_build_object('resident_id', r.id, 'pow', kv_power(r)));
    p1 := p1 || round(least(100, greatest(5, (r.intel * 0.5 + r.speed * 0.3 + r.chakra * 0.2) * (0.75 + random() * 0.5)))); wins := wins || 0; ex := ex || 0.0;
  end loop;
  len := greatest(24, least(45, floor(900.0 / (3 * (n / 2)))));
  for rd in 1..3 loop
    kn := cur - 10;
    ord := array(select g from generate_subscripts(p1, 1) g order by wins[g] desc, p1[g] desc, g);
    if n % 2 = 1 then   -- folga: vale vitória, uma vez por ninja, começando de baixo
      select g into j from unnest(ord) with ordinality q(g, o) where not g = any(bye) order by o desc limit 1;
      bye := bye || j; wins[j] := wins[j] + 1; ord := array_remove(ord, j);
    end if;
    while cardinality(ord) > 1 loop
      a := ord[1]; b := null;
      foreach j in array ord[2:] loop if not (least(a, j) || '-' || greatest(a, j)) = any(met) then b := j; exit; end if; end loop;
      b := coalesce(b, ord[2]); met := met || (least(a, b) || '-' || greatest(a, b)); ord := array_remove(array_remove(ord, a), b);
      pa := f[a].pow * (0.75 + random() * 0.5); pb := f[b].pow * (0.75 + random() * 0.5); w := case when pa >= pb then a else b end;
      ra := least(pa, pb) / greatest(1, greatest(pa, pb)); wins[w] := wins[w] + 1; ex[a + b - w] := ex[a + b - w] + 6 * ra; nd := nd + 1;
      duels := duels || jsonb_build_object('i', nd, 'r', rd || 'ª rodada', 'a', f[a].resident_id, 'b', f[b].resident_id, 's', cur, 'e', cur + len, 'k', kn, 'w', f[w].resident_id, 'h', kv_exam_rounds(f[a], f[b], w = a, ra, len));
      cur := cur + len + 6;
    end loop;
    cur := cur + 6;
  end loop;
  for i in 1..n loop tot := tot || round(p1[i] * 0.4 + wins[i] * 20 + ex[i] * (3 - wins[i]) / 3.0, 1); end loop;
  pl := array(select g from generate_subscripts(tot, 1) g order by tot[g] desc, wins[g] desc, f[g].pow desc);
  for i in 1..n loop ns := jsonb_set(ns, array[(pl[i] - 1)::text], (ns->(pl[i] - 1)) || jsonb_build_object('p1', p1[pl[i]], 'wins', wins[pl[i]], 'total', tot[pl[i]], 'place', i)); end loop;
  insert into kv_jonin_exams(village_id, ends_at, slots, ids, show) values (v.id, now() + make_interval(secs => cur::int), least(4, n / 2), p_ids, jsonb_build_object('n', ns, 'duels', duels, 'test', 90));
  update kv_residents set busy_until = now() + make_interval(secs => cur::int) where id = any(p_ids);
  perform kv_log_add(v.id, 'exame', format('A Prova Jounin começou com %s chunins na disputa. Só %s %s.', n, least(4, n / 2), case when n < 4 then 'passa' else 'passam' end));
end $$;

-- o que ainda não aconteceu não sai do servidor
create or replace function kv_jonin() returns jsonb language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_jonin_exams; t numeric; fim boolean;
begin
  perform kv_jonin_apply(v.id);
  select * into e from kv_jonin_exams where village_id = v.id order by starts_at desc limit 1;
  if e.id is null then return jsonb_build_object('now', now(), 'next_at', null, 'exam', null); end if;
  t := extract(epoch from now() - e.starts_at); fim := now() >= e.ends_at;
  return jsonb_build_object('now', now(), 'next_at', e.starts_at + interval '7 days', 'exam', jsonb_build_object('id', e.id, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'slots', e.slots, 'test', e.show->'test', 'over', fim,
    'n', (select jsonb_agg(case when fim then x when t >= (e.show->>'test')::numeric then x - 'wins' - 'total' - 'place' else x - 'p1' - 'wins' - 'total' - 'place' end order by case when fim then (x->>'place')::int else 0 end, x->>'id') from jsonb_array_elements(e.show->'n') x),
    'duels', (select coalesce(jsonb_agg(case when t >= (d->>'e')::numeric then d else (d - 'w') || jsonb_build_object('h', (select coalesce(jsonb_agg(h order by (h->>0)::numeric), '[]') from jsonb_array_elements(d->'h') h where (d->>'s')::numeric + (h->>0)::numeric <= t + 4)) end order by (d->>'i')::int), '[]')
      from jsonb_array_elements(e.show->'duels') d where (d->>'k')::numeric <= t)));
end $$;

-- ───────── missões ─────────
create or replace function kv_mission_defs() returns jsonb language sql immutable as $$ select '{
  "d_gato":     {"rank":"D","name":"Resgatar o gato do senhor feudal","minutes":5,"ryo":120,"xp":10,"diff":60,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_telhado":  {"rank":"D","name":"Consertar telhados depois da chuva","minutes":15,"ryo":160,"xp":16,"wood":8,"diff":65,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_carta":    {"rank":"D","name":"Entregar uma carta urgente","minutes":20,"ryo":190,"xp":20,"diff":70,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_colheita": {"rank":"D","name":"Ajudar na colheita da vila vizinha","minutes":30,"ryo":220,"xp":25,"food":15,"diff":80,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_neto":     {"rank":"D","name":"Cuidar do neto travesso do ancião","minutes":45,"ryo":290,"xp":32,"diff":85,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_ervas":    {"rank":"D","name":"Colher ervas medicinais na montanha","minutes":60,"ryo":330,"xp":38,"food":25,"diff":95,"risk":0.01,"torre":1,"min_rank":0,"prestige":1},
  "d_lobos":    {"rank":"D","name":"Espantar os lobos do rebanho","minutes":90,"ryo":420,"xp":50,"food":35,"diff":105,"risk":0.02,"torre":1,"min_rank":0,"prestige":1},
  "d_escolta":  {"rank":"D","name":"Escoltar um mercador até a estrada","minutes":120,"ryo":500,"xp":60,"diff":110,"risk":0.02,"torre":1,"min_rank":0,"prestige":1},
  "d_festival": {"rank":"D","name":"Fazer a segurança do festival","minutes":180,"ryo":680,"xp":80,"diff":120,"risk":0.01,"torre":1,"min_rank":0,"prestige":2},
  "c_ladrao":   {"rank":"C","name":"Recuperar um pergaminho roubado","minutes":120,"ryo":750,"xp":100,"diff":200,"risk":0.05,"torre":2,"min_rank":0,"prestige":2},
  "c_bandidos": {"rank":"C","name":"Expulsar bandidos da estrada","minutes":180,"ryo":900,"xp":120,"diff":220,"risk":0.06,"torre":2,"min_rank":0,"prestige":3},
  "c_mina":     {"rank":"C","name":"Proteger os mineiros da montanha","minutes":240,"ryo":1100,"xp":150,"stone":90,"diff":250,"risk":0.06,"torre":2,"min_rank":0,"prestige":3},
  "c_navio":    {"rank":"C","name":"Investigar o navio fantasma","minutes":300,"ryo":1450,"xp":190,"diff":280,"risk":0.07,"torre":2,"min_rank":0,"prestige":3},
  "c_ponte":    {"rank":"C","name":"Proteger o construtor da ponte","minutes":480,"ryo":2000,"xp":260,"wood":80,"stone":60,"diff":320,"risk":0.08,"torre":2,"min_rank":0,"prestige":3},
  "c_ruinas":   {"rank":"C","name":"Explorar ruínas cheias de armadilhas","minutes":300,"ryo":1800,"xp":260,"diff":340,"risk":0.07,"torre":2,"min_rank":0,"chunin":1,"prestige":4,"items":{"ferro":4}},
  "c_sequestro":{"rank":"C","name":"Resgatar a filha do prefeito","minutes":420,"ryo":2500,"xp":340,"diff":390,"risk":0.09,"torre":2,"min_rank":0,"chunin":1,"prestige":4},
  "c_fronteira":{"rank":"C","name":"Patrulhar a fronteira por um dia","minutes":1440,"ryo":4200,"xp":500,"diff":380,"risk":0.1,"torre":2,"min_rank":0,"prestige":3},
  "c_caravana": {"rank":"C","name":"Guiar uma caravana pelo deserto","minutes":960,"ryo":4600,"xp":560,"diff":440,"risk":0.1,"torre":3,"min_rank":0,"chunin":2,"prestige":5,"items":{"seda":3}},
  "b_espiao":   {"rank":"B","name":"Espionar o esconderijo de uma organização","minutes":360,"ryo":3000,"xp":400,"diff":600,"risk":0.12,"torre":4,"min_rank":1,"prestige":6},
  "b_sabotagem":{"rank":"B","name":"Sabotar a ferraria inimiga","minutes":420,"ryo":3900,"xp":520,"diff":680,"risk":0.12,"torre":3,"min_rank":1,"chunin":1,"prestige":6,"items":{"armas":4}},
  "b_antidoto": {"rank":"B","name":"Buscar o antídoto antes do amanhecer","minutes":300,"ryo":3600,"xp":480,"diff":700,"risk":0.13,"torre":4,"min_rank":1,"chunin":2,"prestige":6},
  "b_refem":    {"rank":"B","name":"Resgatar um refém em território inimigo","minutes":720,"ryo":5500,"xp":700,"diff":800,"risk":0.15,"torre":4,"min_rank":1,"prestige":6,"items":{"seda":5}},
  "b_laboratorio":{"rank":"B","name":"Invadir um laboratório secreto","minutes":600,"ryo":6000,"xp":820,"diff":900,"risk":0.15,"torre":4,"min_rank":1,"chunin":2,"prestige":7,"items":{"cristal_chakra":1}},
  "b_fortaleza":{"rank":"B","name":"Tomar a fortaleza dos mercenários","minutes":720,"ryo":8000,"xp":1000,"diff":1050,"risk":0.15,"torre":4,"min_rank":2,"jonin":1,"prestige":8,"items":{"ferro":10}},
  "a_renegado": {"rank":"A","name":"Caçar um ninja renegado do Livro Bingo","minutes":720,"ryo":9000,"xp":1200,"diff":1300,"risk":0.2,"torre":5,"min_rank":2,"prestige":10,"items":{"pergaminho":1}},
  "a_espadas":  {"rank":"A","name":"Recuperar uma das 7 espadas da névoa","minutes":900,"ryo":12500,"xp":1600,"diff":1500,"risk":0.18,"torre":5,"min_rank":2,"jonin":1,"prestige":12,"items":{"metal_meteoro":1}},
  "a_daimyo":   {"rank":"A","name":"Escoltar o Daimyo até a capital","minutes":1440,"ryo":15000,"xp":2000,"diff":1600,"risk":0.15,"torre":5,"min_rank":2,"prestige":10},
  "a_golpe":    {"rank":"A","name":"Impedir um golpe de Estado em outro país","minutes":1200,"ryo":17500,"xp":2300,"diff":1800,"risk":0.18,"torre":5,"min_rank":2,"jonin":1,"prestige":14,"items":{"pergaminho":1}},
  "a_cacada":   {"rank":"A","name":"Caçada ANBU: silenciar um desertor","minutes":600,"ryo":14000,"xp":1800,"diff":1450,"risk":0.15,"torre":4,"min_rank":2,"anbu":1,"prestige":12},
  "s_bijuu":    {"rank":"S","name":"Conter o chakra de uma besta com cauda","minutes":2880,"ryo":40000,"xp":5000,"diff":3000,"risk":0.3,"torre":6,"min_rank":3,"prestige":20,"items":{"cristal_chakra":2,"metal_meteoro":1}},
  "s_akatsuki": {"rank":"S","name":"Enfrentar uma dupla de nuvens vermelhas","minutes":2160,"ryo":46000,"xp":5600,"diff":3300,"risk":0.3,"torre":6,"min_rank":3,"jonin":1,"prestige":24,"items":{"pergaminho":2,"cristal_chakra":1}},
  "s_sombra":   {"rank":"S","name":"Operação ANBU: a noite sem lua","minutes":1440,"ryo":38000,"xp":4600,"diff":2700,"risk":0.25,"torre":6,"min_rank":2,"jonin":1,"anbu":1,"prestige":22,"items":{"metal_meteoro":2}}
}'::jsonb $$;

create or replace function pg_temp.kv_patch(fn text, a text, b text) returns void language plpgsql as $$
declare d text; n int;
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = fn and pronamespace = 'public'::regnamespace;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  if n <> 1 then raise exception 'trecho de % apareceu % vezes: %', fn, n, left(a, 60); end if;
  execute replace(d, a, b);
end $$;
do $do$ begin
  perform pg_temp.kv_patch('kv_state', $q$'professor_id', (select p.id from kv_professor(v.id) p),$q$, $q$'professor_id', v.prof_ids[1], 'school', kv_school(v.id), 'jonin_exam', (select jsonb_build_object('starts_at', je.starts_at, 'ends_at', je.ends_at, 'next_at', je.starts_at + interval '7 days') from kv_jonin_exams je where je.village_id = v.id order by je.starts_at desc limit 1),$q$);
  -- jounin só pela prova da vila (ou pela escolha inicial); a elite vem com 5000 XP
  perform pg_temp.kv_patch('kv_process', $q$case when rank >= 1 and xp >= 5000 then greatest(rank, 3) when rank >= 1 and xp >= 1500 then greatest(rank, 2) else rank end$q$, $q$case when rank >= 2 and xp >= 5000 then greatest(rank, 3) else rank end$q$);
  perform pg_temp.kv_patch('kv_process', $q$xpm := 1 + 0.25 * kv_bld(v.id, 'dojo');$q$, $q$xpm := 1 + 0.25 * kv_bld(v.id, 'dojo'); perform kv_jonin_apply(v.id);$q$);
  perform pg_temp.kv_patch('kv_pick_jonin', 'Os próximos sobem de patente com missões.', 'Os próximos saem da Prova Jounin da vila.');
  perform pg_temp.kv_patch('kv_send_mission', $q$if lead is null then raise$q$, $q$if exists (select 1 from kv_residents where id = t.leader_id and is_kage) then raise exception 'O Kage não lidera equipes. Troque o líder da % na Academia.', t.name; end if;
  if (select count(*) from kv_residents where id = any(ids) and id <> t.leader_id and rank >= 1) < coalesce((md->>'chunin')::int, 0) then raise exception 'Essa missão exige pelo menos % chunin(s) entre os membros da equipe.', md->>'chunin'; end if;
  if (select count(*) from kv_residents where id = any(ids) and id <> t.leader_id and rank >= 2) < coalesce((md->>'jonin')::int, 0) then raise exception 'Essa missão exige mais 1 jounin na equipe além do líder.'; end if;
  if (select count(*) from kv_residents where id = any(ids) and anbu) < coalesce((md->>'anbu')::int, 0) then raise exception 'Essa missão exige um caçador ANBU na equipe.'; end if;
  if lead is null then raise$q$);
end $do$;
drop function if exists kv_professor(uuid);
revoke all on function kv_school(uuid), kv_prep(kv_residents), kv_power(kv_residents), kv_rank_name(int), kv_mission_defs(), kv_take_ninjas(uuid, bigint[], int, int, timestamptz, int, int), kv_jonin_apply(uuid) from public, anon, authenticated;
revoke all on function kv_set_faculty(bigint, text), kv_set_professor(bigint), kv_graduate(bigint[]), kv_anbu_set(bigint, boolean), kv_team_save(bigint, bigint, bigint[]), kv_jonin_start(bigint[]), kv_jonin() from public, anon;
grant execute on function kv_set_faculty(bigint, text), kv_set_professor(bigint), kv_graduate(bigint[]), kv_anbu_set(bigint, boolean), kv_team_save(bigint, bigint, bigint[]), kv_jonin_start(bigint[]), kv_jonin() to authenticated;
