-- Evolução dos ninjas: treino de 0 a 100% em cada patente, ganhos registrados (a tela mostra antes e depois), relatório das equipes.
-- Missões com grupo livre (jounins sozinhos ou juntos, chunin liderando até rank C) e sem mortes em D e C.
-- Vilas novas com 15 ninjas, casas em fila, convocação de 1, 5 ou 10, lances com a vila e a foto de quem deu, ranking sem a vila mestre e lendários sem limite.

-- ---------- colunas ----------
alter table kv_residents add column if not exists form numeric not null default 0;   -- treino da patente atual, 0 a 100
alter table kv_residents add column if not exists base jsonb;                        -- como estava ao entrar na patente: {p, a:[atk,def,chakra,speed,intel], t, at}
alter table kv_villages add column if not exists form_at timestamptz not null default now();
alter table kv_teams add column if not exists since jsonb not null default '{}';     -- poder de cada um ao entrar na equipe
alter table kv_teams add column if not exists hist jsonb not null default '[]';      -- poder por dia (últimos 14)
alter table kv_buildings add column if not exists queue int not null default 0;      -- casas pagas esperando a vez
alter table kv_buildings add column if not exists each_secs int;

create table if not exists kv_evo (
  id bigint generated always as identity primary key, village_id uuid not null references kv_villages(id) on delete cascade,
  kind text not null, title text not null, at timestamptz not null default now(), auto boolean not null default false, seen boolean not null default false, who jsonb not null);
create index if not exists kv_evo_village on kv_evo(village_id, id desc);
alter table kv_evo enable row level security;
revoke all on kv_evo from anon, authenticated;

insert into kv_config(key, value) values ('form_days', 3), ('form_minutes', 20), ('sannin_xp', 12000), ('kage_power', 800), ('house_queue', 20)
  on conflict (key) do update set value = excluded.value;
delete from kv_config where key = 'max_legends';

-- ---------- treino por patente ----------
-- dias até 100% com o ritmo normal: genin 3, chunin 5, jounin 8, elite 12, sannin 16
create or replace function kv_form_days(p_rank int) returns numeric language sql immutable as $$ select (array[3, 5, 8, 12, 16])[least(greatest(p_rank, 0), 4) + 1]::numeric $$;
-- pontos por atributo ao completar a patente (q = qualidade do líder da equipe)
create or replace function kv_form_gain(p_rank int, q numeric) returns numeric language sql immutable as $$
  select case least(greatest(p_rank, 0), 4) when 0 then 10 + 0.2 * coalesce(q, 0) when 1 then 12 + 0.1 * coalesce(q, 0) else 14 end $$;
-- cada patente aumenta o teto dos atributos em 10
create or replace function kv_rank_cap(p_purity int, p_rank int) returns int language sql immutable as $$ select kv_pure_cap(p_purity) + 10 * least(greatest(p_rank, 0), 4) $$;

create or replace function kv_base_of(r kv_residents) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('p', round(kv_power(r)), 'a', jsonb_build_array(r.atk, r.def, r.chakra, r.speed, r.intel), 't', kv_teach(r), 'at', now()) $$;
create or replace function kv_snap(p_ids bigint[]) returns jsonb language sql stable set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(r.id, jsonb_build_object('p', round(kv_power(r)), 'a', jsonb_build_array(r.atk, r.def, r.chakra, r.speed, r.intel), 't', kv_teach(r), 'f', round(r.form, 1), 'k', r.rank)), '{}') from kv_residents r where r.id = any(p_ids) $$;

-- patente nova: o treino recomeça do zero, contando a partir da força desse momento
create or replace function kv_rank_changed() returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.form := 0; new.base := case when new.rank >= 0 then kv_base_of(new) end;
  return new;
end $$;
drop trigger if exists kv_rank_changed on kv_residents;
create trigger kv_rank_changed before update of rank on kv_residents for each row when (new.rank is distinct from old.rank) execute function kv_rank_changed();

-- registra o antes e o depois de quem mudou; a tela mostra e marca como visto
create or replace function kv_evo_add(p_v uuid, p_kind text, p_title text, p_before jsonb, p_auto boolean default false) returns void language plpgsql set search_path to 'public' as $$
declare w jsonb;
begin
  select jsonb_agg(jsonb_build_object('id', r.id, 'n', r.name, 'a0', b.v->'a', 'a1', jsonb_build_array(r.atk, r.def, r.chakra, r.speed, r.intel), 'p0', b.v->'p', 'p1', z.p, 't0', b.v->'t', 't1', kv_teach(r), 'f0', b.v->'f', 'f1', round(r.form, 1), 'k0', b.v->'k', 'k1', r.rank) order by z.p - (b.v->>'p')::numeric desc, z.p desc)
    into w from jsonb_each(p_before) b(k, v) join kv_residents r on r.id = b.k::bigint and r.village_id = p_v and r.status = 'morador', lateral (select round(kv_power(r)) p) z
    where z.p <> (b.v->>'p')::numeric or round(r.form, 1) <> (b.v->>'f')::numeric or r.rank <> (b.v->>'k')::int;
  if w is null then return; end if;
  insert into kv_evo(village_id, kind, title, auto, who) values (p_v, p_kind, p_title, p_auto, w);
  delete from kv_evo where village_id = p_v and at < now() - interval '3 days';
end $$;

-- soma treino (pontos no ritmo de genin) e transforma em atributos e em experiência para ensinar; devolve quem chegou a 100% agora
create or replace function kv_form_add(p_ids bigint[], p_pts numeric[], p_q numeric[]) returns bigint[] language plpgsql set search_path to 'public' as $$
declare done bigint[];
begin
  with i as (select id, sum(pts) pts, max(q) q from unnest(p_ids, p_pts, p_q) u(id, pts, q) group by 1),
    t as (select r.id, r.form f0, n.f1, floor(r.trained + 0.001) g0, round(r.trained + kv_form_gain(r.rank, i.q) * (n.f1 - r.form) / 100, 6) t1, kv_rank_cap(r.purity, r.rank) cap, (n.f1 - r.form) / 100 part, coalesce(r.base, kv_base_of(r)) b
      from i join kv_residents r on r.id = i.id, lateral (select round(least(100, r.form + i.pts * 3 / kv_form_days(r.rank)), 4) f1) n
      where r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage and r.form < 100 and i.pts > 0),
    u as (update kv_residents r set form = t.f1, trained = t.t1, base = t.b,
        atk = least(greatest(t.cap, atk), atk + g), def = least(greatest(t.cap, def), def + g), chakra = least(greatest(t.cap, chakra), chakra + g), speed = least(greatest(t.cap, speed), speed + g), intel = least(greatest(t.cap, intel), intel + g),
        teach_xp = greatest(teach_xp, least(40, round(teach_xp + t.part * (array[2, 4, 8, 8, 8])[least(rank, 4) + 1], 3))), rep_xp = greatest(rep_xp, least(60, round(rep_xp + t.part * (array[2, 3, 6, 6, 6])[least(rank, 4) + 1], 3)))
      from t, lateral (select (floor(t.t1 + 0.001) - t.g0)::int g) d where r.id = t.id returning r.id, t.f1)
  select array_agg(id) into done from u where f1 >= 100;
  return coalesce(done, '{}');
end $$;

-- patrulha e ameaças continuam ensinando um pouco
create or replace function kv_train(p_ids bigint[], p_gain numeric, p_cap numeric) returns void language plpgsql set search_path to 'public' as $$
begin
  perform kv_form_add(p_ids, array_fill(p_gain * 5, array[cardinality(p_ids)]), array_fill(least(p_cap, 40), array[cardinality(p_ids)])) where cardinality(p_ids) > 0;
end $$;

-- jounin vira elite com 5.000 de experiência e elite vira sannin com 12.000, sempre com o treino completo
create or replace function kv_promote(p_v uuid) returns void language plpgsql set search_path to 'public' as $$
declare ids bigint[]; b jsonb; r record;
begin
  ids := array(select id from kv_residents where village_id = p_v and status = 'morador' and role = 'ninja' and not is_kage and form >= 100 and (rank = 2 and xp >= 5000 or rank = 3 and xp >= kv_cfg('sannin_xp')));
  if cardinality(ids) = 0 then return; end if;
  b := kv_snap(ids); update kv_residents set rank = rank + 1, mood = mood + 15 where id = any(ids);
  for r in select id, name, rank from kv_residents where id = any(ids) loop
    perform kv_log_add(p_v, 'academia', format('%s agora é %s!', r.name, kv_rank_name(r.rank)));
    if r.rank = 4 then perform kv_feed_add('exame', format('%s, de %s, alcançou o nível de sannin.', r.name, (select name from kv_villages where id = p_v)), p_v); end if;
  end loop;
  perform kv_evo_add(p_v, 'patente', 'Patente nova', b);
end $$;

-- treino do dia a dia: genin precisa de equipe para render; chunin rende mais com líder; de jounin para cima treina sozinho, e melhor quando lidera
create or replace function kv_teams_train(v uuid, d numeric) returns void language plpgsql set search_path to 'public' as $$
declare vl kv_villages; dias numeric; ids bigint[]; pts numeric[]; qs numeric[]; done bigint[]; hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'); b jsonb; nm text; k int;
begin
  select * into vl from kv_villages where id = v;
  if not vl.master and vl.form_at > now() - make_interval(mins => kv_cfg('form_minutes')::int) then return; end if;
  dias := case when vl.master then 1000 else least(14, extract(epoch from now() - vl.form_at) / 86400.0) end;
  update kv_villages set form_at = now() where id = v;
  with l as (select t.leader_id, t.member_ids, kv_mentor_q(x) q from kv_teams t join kv_residents x on x.id = t.leader_id and x.village_id = v and x.status = 'morador' where t.village_id = v),
    m as (select unnest(member_ids) id, q from l)
  select array_agg(r.id), array_agg(dias * 100 / kv_cfg('form_days') * case when m.q is not null then 0.7 + 0.008 * m.q when r.rank = 0 then 0.3 when r.rank = 1 then 0.5 when exists (select 1 from l where l.leader_id = r.id) then 1.2 else 1 end), array_agg(coalesce(m.q, 0))
    into ids, pts, qs from kv_residents r left join m on m.id = r.id where r.village_id = v and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage and r.form < 100;
  if ids is not null then
    done := kv_form_add(ids, pts, qs);
    if cardinality(done) > 0 then
      select jsonb_object_agg(id, base || jsonb_build_object('f', 0, 'k', rank)) into b from kv_residents where id = any(done);
      perform kv_evo_add(v, 'cem', 'Treino completo', b, false);
      for k in select distinct rank from kv_residents where id = any(done) order by 1 loop
        select string_agg(name, ', ') into nm from (select name from kv_residents where id = any(done) and rank = k order by id limit 8) z;
        perform kv_log_add(v, 'academia', format('Treino de %s completo (100%%): %s%s.', lower(kv_rank_name(k)), nm, case when (select count(*) from kv_residents where id = any(done) and rank = k) > 8 then ' e outros' else '' end));
      end loop;
    end if;
  end if;
  perform kv_promote(v);
  -- um retrato por dia para o relatório da equipe
  update kv_teams t set hist = (select coalesce(jsonb_agg(x order by x->>'d'), '[]') from (select x from jsonb_array_elements(t.hist) x order by x->>'d' desc limit 13) z) || jsonb_build_object('d', hoje, 'm', (select coalesce(jsonb_object_agg(r.id, round(kv_power(r))), '{}') from kv_residents r where r.id = any(t.member_ids || t.leader_id) and r.status = 'morador'))
    where t.village_id = v and coalesce(t.hist->-1->>'d', '') <> hoje;
end $$;

-- quem entra na equipe guarda a força com que chegou
create or replace function kv_team_since() returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.since := (select coalesce(jsonb_object_agg(r.id, coalesce(new.since->(r.id::text), jsonb_build_object('p', round(kv_power(r)), 'k', r.rank, 'at', now()))), '{}') from kv_residents r where r.id = any(new.member_ids || new.leader_id));
  return new;
end $$;
drop trigger if exists kv_team_since on kv_teams;
create trigger kv_team_since before insert or update of member_ids, leader_id on kv_teams for each row execute function kv_team_since();

create or replace function kv_team_report(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := (select id from kv_villages where owner = auth.uid() and status = 'ativa'); t kv_teams;
begin
  select * into t from kv_teams where id = p_id and village_id = v;
  if t.id is null then raise exception 'Equipe não encontrada.'; end if;
  return jsonb_build_object('id', t.id, 'created_at', t.created_at, 'since', t.since, 'hist', t.hist,
    'missions', (select jsonb_build_object('ok', count(*) filter (where (result->>'ok')::boolean), 'fail', count(*) filter (where not (result->>'ok')::boolean)) from kv_missions where village_id = v and team_id = t.id and done),
    'expeditions', (select jsonb_build_object('ok', count(*) filter (where (result->>'ok')::boolean), 'fail', count(*) filter (where not (result->>'ok')::boolean)) from kv_expeditions where village_id = v and team_id = t.id and done),
    'last', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'ok', (result->>'ok')::boolean, 'at', ends_at) order by id desc), '[]') from (select * from kv_missions where village_id = v and team_id = t.id and done order by id desc limit 6) m));
end $$;

create or replace function kv_evo_seen(p_upto bigint) returns void language sql security definer set search_path to 'public' as $$
  update kv_evo set seen = true where not seen and id <= p_upto and village_id = (select id from kv_villages where owner = auth.uid() and status = 'ativa') $$;

-- ganho de prova conforme a pontuação (0 a 100) de cada um
create or replace function kv_score_gain(p_n jsonb, p_ids bigint[], p_base int) returns void language sql set search_path to 'public' as $$
  update kv_residents r set atk = least(greatest(c.cap, atk), atk + z.b), def = least(greatest(c.cap, def), def + z.b), chakra = least(greatest(c.cap, chakra), chakra + z.b), speed = least(greatest(c.cap, speed), speed + z.b), intel = least(greatest(c.cap, intel), intel + z.b)
  from (select (x->>'id')::bigint id, p_base + round(least(100, coalesce((x->>'total')::numeric, 0)) / 10)::int b from jsonb_array_elements(p_n) x) z, lateral (select kv_rank_cap(q.purity, q.rank) cap from kv_residents q where q.id = z.id) c
  where r.id = z.id and r.id = any(p_ids) and r.status = 'morador' $$;

-- ---------- missões ----------
-- parte comum: confere as exigências e põe o grupo na estrada
create or replace function kv_mission_go(p_v uuid, p_code text, ids bigint[], p_lead bigint, p_team bigint, p_name text, p_min int) returns void language plpgsql set search_path to 'public' as $$
declare v kv_villages; md jsonb := kv_mission_defs() -> p_code; mins numeric; spd numeric; need int; lead int; low int; young numeric; again timestamptz;
begin
  select * into v from kv_villages where id = p_v and status = 'ativa'; if v.id is null then raise exception 'Vila não encontrada.'; end if;
  if md is null then raise exception 'Missão inválida.'; end if;
  if exists (select 1 from kv_missions where village_id = v.id and code = p_code and not done) then raise exception 'Já tem um grupo nessa missão. Escolha outra missão para mandar mais gente.'; end if;
  if md ? 'cool' then
    select max(ends_at) + make_interval(days => (md->>'cool')::int) into again from kv_missions where village_id = v.id and code = p_code;
    if again > now() then raise exception 'Essa missão só aparece de novo em % hora(s).', ceil(extract(epoch from again - now()) / 3600); end if;
  end if;
  perform kv_need_torre(v.id, (md->>'torre')::int, 'Missões rank ' || (md->>'rank'));
  select avg(speed), min(rank) filter (where id <> p_lead), max(rank) filter (where id = p_lead), min(kv_age(born_at)) into spd, low, lead, young from kv_residents where id = any(ids);
  if (select count(*) from kv_residents where id = any(ids) and id <> p_lead and rank >= 1) < coalesce((md->>'chunin')::int, 0) then raise exception 'Essa missão exige pelo menos % chunin(s) além do líder.', md->>'chunin'; end if;
  if (select count(*) from kv_residents where id = any(ids) and id <> p_lead and rank >= 2) < coalesce((md->>'jonin')::int, 0) then raise exception 'Essa missão exige mais 1 jounin além do líder.'; end if;
  if (select count(*) from kv_residents where id = any(ids) and anbu) < coalesce((md->>'anbu')::int, 0) then raise exception 'Essa missão exige um caçador ANBU no grupo.'; end if;
  need := (md->>'min_rank')::int;
  if lead < need then raise exception 'Essa missão exige um líder % ou mais.', kv_rank_name(need); end if;
  if low < least(need - 1, 1) then raise exception 'Essa missão exige que todos no grupo sejam % ou mais.', kv_rank_name(least(need - 1, 1)); end if;
  if lead < 2 and md->>'rank' not in ('D', 'C') then raise exception 'Chunin só lidera missões rank D e C. Para rank %, o líder precisa ser jounin.', md->>'rank'; end if;
  if md->>'rank' not in ('D', 'C') and young < 16 then raise exception 'Menores de 16 anos só vão em missões rank D e C.'; end if;
  mins := (md->>'minutes')::numeric * (1.15 - coalesce(spd, 0) / 200.0) * case when v.country = 'vento' then 0.9 else 1 end;
  mins := greatest((md->>'minutes')::numeric * 0.4, mins) / kv_early(v.created_at);
  if p_code = 'd_gato' then mins := (md->>'minutes')::numeric; end if;
  perform kv_take_ninjas(v.id, ids, p_min, 4, now() + make_interval(secs => (mins * 60)::int));
  insert into kv_missions(village_id, code, ninja_ids, team_id, team_name, route, ends_at, max_chance) values (v.id, p_code, ids, p_team, p_name, kv_pick_route(v.country, p_code, v.id), now() + make_interval(secs => (mins * 60)::int), case when p_code = 'd_gato' then 0.97 when kv_work_until(v.id) is not null then kv_cfg('mission_cap') + kv_cfg('work_bonus') end);
end $$;

create or replace function kv_send_mission_in(p_v uuid, p_code text, p_team bigint) returns void language plpgsql set search_path to 'public' as $$
declare t kv_teams; ids bigint[];
begin
  select * into t from kv_teams where id = p_team and village_id = p_v;
  if t.id is null then raise exception 'Escolha uma equipe.'; end if;
  if exists (select 1 from kv_missions where village_id = p_v and team_id = t.id and not done) then raise exception 'A % já está em missão.', t.name; end if;
  if exists (select 1 from kv_residents where id = t.leader_id and is_kage) then raise exception 'O Kage não lidera equipes. Troque o líder da % na Academia.', t.name; end if;
  ids := array(select id from kv_residents where (id = t.leader_id or id = any(t.member_ids)) and village_id = p_v and status = 'morador' and role = 'ninja' and rank >= 0
      and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now()) and (rest_until is null or rest_until < now()));
  if not t.leader_id = any(ids) then raise exception 'O líder da % não está em condições de sair agora.', t.name; end if;
  if cardinality(ids) < 2 then raise exception 'Nenhum membro da % está em condições de sair agora.', t.name; end if;
  perform kv_mission_go(p_v, p_code, ids, t.leader_id, t.id, t.name, 2);
end $$;

-- grupo livre: jounin ou acima sai sozinho ou com outros; chunin lidera até rank C e chama quem está sem equipe
create or replace function kv_send_group(p_code text, p_ids bigint[]) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_residents; nm text;
begin
  perform kv_process(v.id);
  p_ids := array(select distinct unnest(p_ids));
  if coalesce(cardinality(p_ids), 0) not between 1 and 4 then raise exception 'Escolha de 1 a 4 ninjas.'; end if;
  if (select count(*) from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0) <> cardinality(p_ids) then raise exception 'Algum ninja escolhido não está disponível.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and is_kage) then raise exception 'O Kage não sai em missões da vila.'; end if;
  select * into l from kv_residents r where id = any(p_ids) order by rank desc, kv_power(r) desc limit 1;
  if l.rank < 1 then raise exception 'O grupo precisa de um chunin ou jounin para liderar.'; end if;
  select r.name into nm from kv_residents r join kv_teams t on t.village_id = v.id and (r.id = t.leader_id or r.id = any(t.member_ids)) where r.id = any(p_ids) and r.rank < 2 limit 1;
  if nm is not null then raise exception '% já faz parte de uma equipe. Para grupo livre, chame quem está sem equipe.', nm; end if;
  perform kv_mission_go(v.id, p_code, array(select l.id union all select x from unnest(p_ids) x where x <> l.id), l.id, null, case when cardinality(p_ids) = 1 then l.name else 'Grupo de ' || l.name end, 1);
end $$;

create or replace function kv_mission_learn(m kv_missions, md jsonb, ok boolean) returns void language plpgsql set search_path to 'public' as $$
declare t kv_teams; l kv_residents; q numeric; w numeric := case md->>'rank' when 'D' then 1 when 'C' then 2 when 'B' then 3 when 'A' then 5 else 8 end; dead int; ms bigint[]; pts numeric := (md->>'xp')::numeric / 40 * case when ok then 1 else 0.3 end; n int;
begin
  update kv_residents set rep_xp = greatest(-40, least(60, rep_xp + case when ok then w * 0.5 else -1 end)) where id = any(m.ninja_ids) and status = 'morador';
  select * into t from kv_teams where id = m.team_id and village_id = m.village_id;
  select * into l from kv_residents r where id = any(m.ninja_ids) and status = 'morador' and (t.id is null or id = t.leader_id) order by rank desc, kv_power(r) desc limit 1;
  ms := array(select unnest(m.ninja_ids) except select l.id); n := cardinality(ms);
  if l.id is not null then perform kv_form_add(array[l.id], array[pts], array[40]); end if;
  if n = 0 then return; end if;
  if l.id is null then perform kv_form_add(ms, array_fill(pts, array[n]), array_fill(0::numeric, array[n])); return; end if;
  q := kv_mentor_q(l);
  update kv_residents set xp = xp + ((md->>'xp')::numeric * q / 100 / case when ok then 1 else 3 end)::int where id = any(ms) and status = 'morador';
  perform kv_form_add(ms, array_fill(pts * (1 + q / 200), array[n]), array_fill(q, array[n]));
  select count(*) into dead from kv_residents where id = any(ms) and status = 'morto';
  update kv_residents set teach_xp = greatest(teach_xp, least(40, teach_xp + 0.5)), rep_xp = greatest(-40, least(60, rep_xp + case when ok then w * 0.5 else -2 end - 8 * dead)) where id = l.id;
end $$;

-- ---------- casas em fila ----------
create or replace function kv_build_houses(p_n int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d jsonb := kv_build_defs() -> 'casa'; b kv_buildings; builders int; busy int; senju int; secs int; uma int; cabe int;
begin
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  select * into b from kv_buildings where village_id = v.id and kind = 'casa' for update;
  cabe := kv_cfg('house_queue')::int - case when b.building_until is null then 0 else b.queue + 1 end;
  if coalesce(p_n, 0) < 1 then raise exception 'Escolha quantas casas construir.'; end if;
  if p_n > cabe then raise exception '%', case when cabe < 1 then 'A fila de casas está cheia.' else format('Na fila cabem mais %s casa(s).', cabe) end; end if;
  if coalesce(b.level, 0) + coalesce(b.queue, 0) + p_n > (d->>'max')::int then raise exception 'Nível máximo.'; end if;
  select count(*) into busy from kv_buildings where village_id = v.id and building_until is not null and kind <> 'casa';
  select count(*), count(*) filter (where kekkei = 'Liberação de Madeira') into builders, senju from kv_residents
    where village_id = v.id and status = 'morador' and role = 'civil' and job = 'construtor' and kv_age(born_at) >= kv_cfg('adult_age');
  if builders = 0 then raise exception 'Coloque pelo menos um morador como construtor.'; end if;
  if b.building_until is null and busy >= builders then raise exception 'Todos os construtores estão ocupados (% obra(s)). Coloque mais construtores.', busy; end if;
  perform kv_take(v.id, 'wood', (d->>'wood')::numeric * p_n); perform kv_take(v.id, 'stone', (d->>'stone')::numeric * p_n); perform kv_take(v.id, 'ryo', (d->>'ryo')::numeric * p_n);
  -- 30 minutos cada; construtores livres e experientes terminam antes
  secs := 3600 * (d->>'hours')::numeric / greatest(1, (1 + 0.5 * greatest(0, builders - busy - 1)) * kv_work_sum(v.id, 'construtor') / builders) * case when senju > 0 then 0.7 else 1 end / kv_early(v.created_at);
  -- só a primeira casa do tutorial é rápida; as outras da fila levam o tempo normal
  uma := case when v.tutorial = 0 then least(secs, 180) else secs end;
  update kv_villages set tutorial = greatest(tutorial, 1) where id = v.id;
  if b.building_until is not null then update kv_buildings set queue = queue + p_n, each_secs = secs where village_id = v.id and kind = 'casa';
  else
    insert into kv_buildings(village_id, kind, level, building_until, queue, each_secs) values (v.id, 'casa', 0, now() + make_interval(secs => uma), p_n - 1, secs)
    on conflict (village_id, kind) do update set building_until = excluded.building_until, queue = excluded.queue, each_secs = excluded.each_secs;
  end if;
end $$;

-- ---------- convocar várias vezes ----------
create or replace function kv_summon_many(p_n int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); out jsonb := '[]'; i int;
begin
  if p_n is null or p_n not in (1, 5, 10) then raise exception 'Convoque 1, 5 ou 10 de uma vez.'; end if;
  select * into v from kv_villages where id = v.id for update;
  if v.scrolls < p_n then raise exception 'Você tem % pergaminho(s) e precisa de %.', v.scrolls, p_n; end if;
  if kv_room(v.id) < p_n then raise exception 'Só há lugar para mais % morador(es). Construa casas para convocar % de uma vez.', greatest(0, kv_room(v.id)), p_n; end if;
  for i in 1..p_n loop out := out || kv_summon(); end loop;
  return out;
end $$;

-- ---------- rosto e cores de uma vila ----------
create or replace function kv_vface(p_v uuid) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id), 'country', x.country, 'flag', kv_flag(x), 'avatar', (select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = x.owner),
    'k', (select jsonb_build_object('id', k.id, 'name', k.name, 'sex', k.sex, 'image', k.image, 'look', k.look, 'clan_id', k.clan_id, 'age', floor(kv_age(k.born_at))) from kv_residents k where k.village_id = x.id and k.is_kage and k.status = 'morador' limit 1))
  from kv_villages x where x.id = p_v $$;

-- ---------- ajustes nas funções que já existem ----------
do $mig$ declare r record; src text; n int; begin
  for r in select * from (values
    -- lendários sem limite por vila
    ('kv_event_enter', $a$  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and is_legend) >= kv_cfg('max_legends') then
    raise exception 'Sua vila já tem % lendários vivos.', kv_cfg('max_legends'); end if;
$a$, ''),
    ('kv_event_answer', $a$  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and is_legend) >= kv_cfg('max_legends') then
    raise exception 'Sua vila já tem % lendários vivos.', kv_cfg('max_legends'); end if;
$a$, ''),
    ('kv_resolve_events', $a$x.status = 'ativa'
        and (select count(*) from kv_residents where village_id = x.id and status = 'morador' and is_legend) < kv_cfg('max_legends')$a$, $b$x.status = 'ativa'$b$),
    ('kv_resolve_events', $a$en.score > 0
        and (select count(*) from kv_residents where village_id = x.id and status = 'morador' and is_legend) < kv_cfg('max_legends')$a$, $b$en.score > 0$b$),
    -- formatura: quem espera os 100% sai bem mais forte
    ('kv_graduate_in', $a$b := round((5 + floor(coalesce(kv_prep_in(r, s, mst), 0) / 10))$a$, $b$b := round((2 + floor(coalesce(kv_prep_in(r, s, mst), 0) * 0.13))$b$),
    ('kv_graduate_in', $a$n int := 0; names text; g jsonb;$a$, $b$n int := 0; names text; g jsonb; antes jsonb := kv_snap(p_ids);$b$),
    ('kv_graduate_in', $a$  if n = 0 then return 0; end if;$a$, $b$  if n = 0 then return 0; end if;
  perform kv_evo_add(p_v, 'academia', case when p_auto then 'Formatura automática' else 'Formatura na academia' end, antes, p_auto);$b$),
    -- nomeação, ANBU e provas
    ('kv_pick_jonin', $a$r kv_residents;$a$, $b$r kv_residents; antes jsonb := kv_snap(array[p_id]);$b$),
    ('kv_pick_jonin', $a$  update kv_villages set jonin_picks = jonin_picks - 1$a$, $b$  perform kv_evo_add(v.id, 'jounin', 'Nomeação de jounin', antes);
  update kv_villages set jonin_picks = jonin_picks - 1$b$),
    ('kv_anbu_set', $a$r kv_residents;$a$, $b$r kv_residents; antes jsonb := kv_snap(array[p_id]);$b$),
    ('kv_anbu_set', $a$set anbu = true, mood = mood + 15 where id = r.id;$a$, $b$set anbu = true, mood = mood + 15 where id = r.id;
  perform kv_evo_add(v.id, 'anbu', 'Máscara de caçador ANBU', antes);$b$),
    ('kv_jonin_apply', $a$w bigint[]; names text;$a$, $b$w bigint[]; names text; antes jsonb;$b$),
    ('kv_jonin_apply', $a$ <= e.slots);
$a$, $b$ <= e.slots); antes := kv_snap(w);
$b$),
    ('kv_jonin_apply', $a$rep_xp = least(60, rep_xp + 4), atk = least(greatest(kv_pure_cap(purity), atk), atk + 5), def = least(greatest(kv_pure_cap(purity), def), def + 5),
      chakra = least(greatest(kv_pure_cap(purity), chakra), chakra + 5), speed = least(greatest(kv_pure_cap(purity), speed), speed + 5), intel = least(greatest(kv_pure_cap(purity), intel), intel + 5) where$a$, $b$rep_xp = greatest(rep_xp, least(60, rep_xp + 4)), teach_xp = greatest(teach_xp, least(40, teach_xp + 1)) where$b$),
    ('kv_jonin_apply', $a$    update kv_jonin_exams set applied = true where id = e.id;$a$, $b$    perform kv_score_gain(e.show->'n', w, case when e.kind = 'chunin' then 3 else 5 end);
    perform kv_evo_add(v, 'exame', case when e.kind = 'chunin' then 'Exame Chunin interno' else 'Prova Jounin interna' end, antes);
    update kv_jonin_exams set applied = true where id = e.id;$b$),
    ('kv_jonin_ext_tick', $a$w bigint[]; np int;$a$, $b$w bigint[]; np int; antes jsonb;$b$),
    ('kv_jonin_ext_tick', $a$ <= e.slots order by (x->>'place')::int);
$a$, $b$ <= e.slots order by (x->>'place')::int); antes := kv_snap(w);
$b$),
    ('kv_jonin_ext_tick', $a$rep_xp = least(60, rep_xp + 6), atk = least(greatest(kv_pure_cap(purity), atk), atk + 5), def = least(greatest(kv_pure_cap(purity), def), def + 5),
      chakra = least(greatest(kv_pure_cap(purity), chakra), chakra + 5), speed = least(greatest(kv_pure_cap(purity), speed), speed + 5), intel = least(greatest(kv_pure_cap(purity), intel), intel + 5) where id = any(w) and status = 'morador';$a$, $b$rep_xp = greatest(rep_xp, least(60, rep_xp + 6)), teach_xp = greatest(teach_xp, least(40, teach_xp + 2)) where id = any(w) and status = 'morador';
    perform kv_score_gain(e.show->'n', w, 6);$b$),
    ('kv_jonin_ext_tick', $a$      if r.n > 0 then update kv_villages$a$, $b$      if r.n > 0 then perform kv_evo_add(r.village_id, 'exame', 'Prova Jounin externa', antes); update kv_villages$b$),
    ('kv_exam_apply', $a$i int; wh text;$a$, $b$i int; wh text; antes jsonb;$b$),
    ('kv_exam_apply', $a$  update kv_residents kr set rank = greatest(rank, 1), xp = xp + 400,$a$, $b$  antes := kv_snap(array(select resident_id from kv_exam_ninjas where exam_id = e.id and promoted and resident_id is not null));
  update kv_residents kr set rank = greatest(rank, 1), xp = xp + 400,$b$),
    ('kv_exam_apply', $a$  update kv_residents led set rep_xp$a$, $b$  perform kv_score_gain((select coalesce(jsonb_agg(jsonb_build_object('id', resident_id, 'total', total)), '[]') from kv_exam_ninjas where exam_id = e.id and promoted and resident_id is not null), array(select resident_id from kv_exam_ninjas where exam_id = e.id and promoted and resident_id is not null), 5);
  update kv_residents led set rep_xp$b$),
    ('kv_exam_apply', $a$    update kv_villages set prestige = prestige + 20 * vil.n where id = vil.village_id;$a$, $b$    perform kv_evo_add(vil.village_id, 'exame', 'Exame Chunin', antes);
    update kv_villages set prestige = prestige + 20 * vil.n where id = vil.village_id;$b$),
    -- missões: antes e depois, e morte só de rank B para cima
    ('kv_process', $a$crew jsonb; got_scroll boolean;$a$, $b$crew jsonb; antes jsonb; got_scroll boolean;$b$),
    ('kv_process', $a$crew := kv_crew_xp(m.ninja_ids);$a$, $b$crew := kv_crew_xp(m.ninja_ids); antes := kv_snap(m.ninja_ids);$b$),
    ('kv_process', $a$        if random() < (md->>'risk')::numeric *$a$, $b$        if md->>'rank' not in ('D', 'C') and random() < (md->>'risk')::numeric *$b$),
    ('kv_process', $a$    -- Chunin só pelo Exame; Jounin com 1500 XP; ANBU com 5000 XP
    update kv_residents set rank = case when rank >= 2 and xp >= 5000 then greatest(rank, 3) else rank end
      where id = any(m.ninja_ids) and status = 'morador';
$a$, $b$    perform kv_evo_add(v.id, 'missao', md->>'name', antes, m.auto);
$b$),
    -- casas em fila: a próxima começa quando a anterior acaba, mesmo com o jogo fechado
    ('kv_process', $a$    update kv_buildings set level = level + 1, building_until = null where village_id = v.id and kind = x.kind;
    perform kv_log_add(v.id, 'construcao', format('Construção concluída: %s nível %s.', x.kind, x.level + 1));$a$, $b$    nb := 1; if x.queue > 0 then nb := 1 + least(x.queue, floor(extract(epoch from now() - x.building_until) / x.each_secs))::int; end if;
    update kv_buildings set level = level + nb, building_until = case when x.queue + 1 > nb then x.building_until + make_interval(secs => nb * x.each_secs) end, queue = greatest(0, x.queue - nb) where village_id = v.id and kind = x.kind;
    perform kv_log_add(v.id, 'construcao', case when x.kind = 'casa' then format('%s: agora são %s.%s', case when nb = 1 then 'Casa pronta' else nb || ' casas prontas' end, x.level + nb, case when x.queue + 1 > nb then format(' Faltam %s na fila.', x.queue + 1 - nb) else '' end) else format('Construção concluída: %s nível %s.', x.kind, x.level + 1) end);$b$),
    ('kv_build_defs', $a${"casa": {"max": 99, "ryo": 0, "wood": 50, "hours": 2,$a$, $b${"casa": {"max": 99, "ryo": 0, "wood": 50, "hours": 0.5,$b$),
    ('kv_build', $a$  perform kv_process(v.id);$a$, $b$  if p_kind = 'casa' then perform kv_build_houses(1); return; end if;
  perform kv_process(v.id);$b$),
    ('kv_build', $a$  n := case when p_kind = 'casa' then 1 else lvl + 1 end;$a$, $b$  n := lvl + 1;$b$),
    ('kv_build', $a$  if v.tutorial = 0 and p_kind = 'casa' then hours := 0.05; end if;
$a$, ''),
    -- emboscada em missão D ou C fere, mas não mata
    ('kv_resolve_ambush', $a$die := case when win then 0.02 else 0.1 end;$a$, $b$die := case when md->>'rank' in ('D', 'C') then 0 when win then 0.02 else 0.1 end;$b$),
    ('kv_resolve_ambush', $a$die := case when win then 0.1 else 0 end;$a$, $b$die := case when win and md->>'rank' not in ('D', 'C') then 0.1 else 0 end;$b$),
    -- o que a tela lê
    ('kv_state', $a$jsonb_build_object('level', level, 'building_until', building_until)$a$, $b$jsonb_build_object('level', level, 'building_until', building_until, 'queue', queue, 'each', each_secs)$b$),
    ('kv_state', $a$from (select * from kv_missions where village_id = v.id order by id desc limit 15) m),$a$, $b$from kv_missions m where m.id in (select id from (select id from kv_missions where village_id = v.id order by id desc limit 15) z union select id from kv_missions where village_id = v.id and not done)),
    'evo', (select coalesce(jsonb_agg(to_jsonb(q) - '{village_id,seen}'::text[] order by q.id), '[]') from (select * from kv_evo w where w.village_id = v.id and not w.seen order by id desc limit 15) q),$b$),
    ('kv_state', $a$'auto_n', t.auto_n)$a$, $b$'auto_n', t.auto_n, 'gain', (select coalesce(sum(round(kv_power(r)) - (t.since->(r.id::text)->>'p')::numeric), 0) from kv_residents r where r.id = any(t.member_ids) and r.status = 'morador'))$b$),
    -- ranking sem a vila mestre
    ('kv_ranking', $a$from kv_villages x where x.status = 'ativa')$a$, $b$from kv_villages x where x.status = 'ativa' and not x.master)$b$),
    ('kv_ranking', $a$'members', (select count(*) from kv_villages where alliance_id = a.id)$a$, $b$'members', (select count(*) from kv_villages where alliance_id = a.id and not master)$b$),
    ('kv_ranking', $a$'prestige', (select coalesce(sum(prestige), 0) from kv_villages where alliance_id = a.id))$a$, $b$'prestige', (select coalesce(sum(prestige), 0) from kv_villages where alliance_id = a.id and not master))$b$),
    ('kv_ranking', $a$desc, (select coalesce(sum(prestige), 0) from kv_villages where alliance_id = a.id) desc)$a$, $b$desc, (select coalesce(sum(prestige), 0) from kv_villages where alliance_id = a.id and not master) desc)$b$),
    ('kv_ranking', $a$where r.status = 'morador' and x.status = 'ativa' group by$a$, $b$where r.status = 'morador' and x.status = 'ativa' and not x.master group by$b$),
    ('kv_close_season', $a$where status = 'ativa' and prestige > 0$a$, $b$where status = 'ativa' and not master and prestige > 0$b$),
    ('kv_profile', $a$'rank_pos', (select count(*) + 1 from kv_villages x where x.status = 'ativa' and x.prestige > v.prestige)$a$, $b$'rank_pos', case when not v.master then (select count(*) + 1 from kv_villages x where x.status = 'ativa' and not x.master and x.prestige > v.prestige) end$b$),
    -- leilão: vila, foto e cor de quem deu lance
    ('kv_auction_house', $a$'leader', (select name from kv_villages where id = a.bidder),$a$, $b$'leader', (select name from kv_villages where id = a.bidder), 'by', a.bidder, 'from', a.seller,$b$),
    ('kv_auction_house', $a$jsonb_build_object('v', w.name, 'a',$a$, $b$jsonb_build_object('v', w.name, 'w', w.id, 'a',$b$),
    ('kv_auction_house', $a$'winner', (select name from kv_villages where id = a.bidder),$a$, $b$'winner', (select name from kv_villages where id = a.bidder), 'by', a.bidder,$b$),
    ('kv_auction_house', $a$'beast', exists (select 1 from kv_beasts where village_id = v.id),$a$, $b$'beast', exists (select 1 from kv_beasts where village_id = v.id),
    'faces', (select coalesce(jsonb_object_agg(q.id, kv_vface(q.id)), '{}') from (select bidder id from kv_auctions where status = 'aberto' and bidder is not null union select seller from kv_auctions where status = 'aberto' and seller is not null
      union select b.village_id from kv_auction_bids b join kv_auctions a on a.id = b.auction_id where a.status = 'aberto' union select bidder from (select bidder from kv_auctions where status in ('vendido','direito','usado') order by ends_at desc limit 12) z where bidder is not null) q),$b$),
    -- vila nova: 15 ninjas prontos para equipes, academia e trabalhos
    ('kv_found', $a$(v, 'casa', 2), $a$, $b$(v, 'casa', 3), $b$),
    ('kv_found', $a$  perform kv_log_add(v, 'fundacao',$a$, $b$  -- 3 jounins, 4 chunins e 8 genins: dá para montar 2 equipes, escolher professores e diretor e ainda sobra gente
  for i in 1..15 loop
    kid := kv_new_stranger(v, 'morador', case when i <= 3 then 26 + random() * 8 when i <= 7 then 18 + random() * 5 else 13 + random() * 3 end, case when random() < 0.5 then kv_random_clan() end, case when i % 2 = 0 then 'F' else 'M' end);
    clan := case when i <= 3 then 38 when i <= 7 then 24 else 12 end;
    update kv_residents set role = 'ninja', job = null, student_since = null, xp = case when i <= 3 then 1500 when i <= 7 then 400 else 0 end, atk = least(100, atk + clan), def = least(100, def + clan), chakra = least(100, chakra + clan), intel = least(100, intel + clan), speed = least(100, speed + clan) where id = kid;
    update kv_residents set rank = case when i <= 3 then 2 when i <= 7 then 1 else 0 end where id = kid;
  end loop;

  perform kv_log_add(v, 'fundacao',$b$)
  ) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes: %', r.fn, n, left(r.a, 60); end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['kv_form_days(int)', 'kv_form_gain(int,numeric)', 'kv_rank_cap(int,int)', 'kv_base_of(kv_residents)', 'kv_snap(bigint[])', 'kv_rank_changed()', 'kv_evo_add(uuid,text,text,jsonb,boolean)', 'kv_form_add(bigint[],numeric[],numeric[])', 'kv_train(bigint[],numeric,numeric)', 'kv_promote(uuid)',
      'kv_teams_train(uuid,numeric)', 'kv_team_since()', 'kv_score_gain(jsonb,bigint[],int)', 'kv_mission_go(uuid,text,bigint[],bigint,bigint,text,int)', 'kv_send_mission_in(uuid,text,bigint)', 'kv_mission_learn(kv_missions,jsonb,boolean)', 'kv_vface(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  foreach f in array array['kv_team_report(bigint)', 'kv_evo_seen(bigint)', 'kv_send_group(text,bigint[])', 'kv_build_houses(int)', 'kv_summon_many(int)'] loop
    execute format('revoke all on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop;
end $$;

-- quem já treinava em equipe começa com o que já andou; os outros começam agora
update kv_residents r set base = kv_base_of(r), form = case when r.rank = 0 then least(100, round(r.trained / 18 * 100, 2)) else 0 end where r.role = 'ninja' and r.rank >= 0 and r.status = 'morador';
update kv_teams set member_ids = member_ids;
select count(kv_log_add(id, 'academia', 'Treino novo: cada patente agora vai de 0 a 100%, e quem completa fica bem mais forte antes da próxima prova. Genins evoluem com a equipe, chunins e jounins seguem treinando, e as missões aceleram. Jounins podem sair sozinhos em missão, chunins lideram até rank C, e missões D e C não matam mais.'))
  from kv_villages where status = 'ativa';
