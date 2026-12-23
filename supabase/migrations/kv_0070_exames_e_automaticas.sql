-- Exames: Chunin interno para todas as vilas (5 por dia), Chunin geral a cada 2 dias (15), Prova Jounin interna a cada 2 dias (5) e externa a cada 3 (10).
-- Missões e expedições automáticas por equipe, relatório completo de cada viagem, e mais 2 jounins para cada Kage nomear.

insert into kv_config(key, value) values ('exam_slots', 15), ('jonin_slots', 5), ('chunin_int_slots', 5), ('chunin_int_days', 1), ('jonin_int_days', 2), ('jonin_ext_slots', 10), ('jonin_ext_team', 5), ('jonin_ext_min', 20)
  on conflict (key) do update set value = excluded.value;
delete from kv_config where key = 'jonin_slots_max';

-- ---------- calendário ----------
-- próxima data depois de p, contando de tantos em tantos dias a partir de um dia base (horário de Brasília)
create or replace function kv_every(p timestamptz, base date, n int, h time) returns timestamptz language sql stable set search_path to 'public' as $$
  select min(t) from generate_series(0, n) g, lateral (select (p at time zone 'America/Sao_Paulo')::date + g d) a, lateral (select (d + h) at time zone 'America/Sao_Paulo' t) b where (d - base) % n = 0 and t > p $$;
create or replace function kv_exam_next_at(p timestamptz) returns timestamptz language sql stable set search_path to 'public' as $$ select kv_every(p, date '2026-12-23', 2, time '22:00') $$;

-- quando a vila pode abrir de novo a prova interna: vira à meia-noite de Brasília
create or replace function kv_inner_free_at(p_v uuid, p_kind text) returns timestamptz language sql stable set search_path to 'public' as $$
  select case when p_kind = 'chunin' and (select master from kv_villages where id = p_v) then null else
    ((max(starts_at) at time zone 'America/Sao_Paulo')::date + kv_cfg(p_kind || '_int_days')::int)::timestamp at time zone 'America/Sao_Paulo' end from kv_jonin_exams where village_id = p_v and kind = p_kind $$;
create or replace function kv_jonin_slots(p_v uuid) returns int language sql stable set search_path to 'public' as $$ select kv_cfg('jonin_slots')::int $$;

-- ---------- a prova em si: tática e 3 rodadas de lutas ----------
-- p_fill: completa com ninjas de outras vilas até este número. p_lanes: várias lutas ao mesmo tempo.
create or replace function kv_duel_show(p_ids bigint[], p_fill int, p_lanes boolean, p_vname boolean) returns jsonb language plpgsql set search_path to 'public' as $$
declare n int := 0; r record; ns jsonb := '[]'; f kv_exam_ninjas[] := '{}'; x kv_exam_ninjas; p1 numeric[] := '{}'; wins int[] := '{}'; ex numeric[] := '{}'; met text[] := '{}'; bye int[] := '{}'; ord int[]; duels jsonb := '[]';
  i int; j int; a int; b int; w int; pa numeric; pb numeric; ra numeric; cur numeric := 100; len numeric; kn numeric; nd int := 0; tot numeric[] := '{}'; pl int[]; lanes int := 1; nl int := 0; s text;
  vn text[] := array['Vila da Areia','Vila do Som','Vila da Grama','Vila da Chuva','Vila da Cachoeira','Vila da Névoa','Vila da Nuvem','Vila da Pedra'];
begin
  for r in select q.*, (select name from kv_villages where id = q.village_id) vname from kv_residents q where q.id = any(p_ids) order by random() loop
    n := n + 1;
    ns := ns || (jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier, 'kekkei', r.kekkei, 'age', floor(kv_age(r.born_at)), 'rank', r.rank, 'power', round(kv_power(jsonb_populate_record(null::kv_residents, to_jsonb(r)))))
      || case when p_vname then jsonb_build_object('vname', r.vname, 'village_id', r.village_id) else '{}' end);
    f := f || jsonb_populate_record(null::kv_exam_ninjas, to_jsonb(r) || jsonb_build_object('resident_id', r.id, 'pow', kv_power(jsonb_populate_record(null::kv_residents, to_jsonb(r))), 'moves', kv_moves(jsonb_populate_record(null::kv_residents, to_jsonb(r)))));
  end loop;
  for i in n + 1 .. coalesce(p_fill, 0) loop
    n := n + 1; s := case when random() < 0.55 then 'M' else 'F' end; j := 60 + floor(random() * 25)::int;
    x := null; x.id := -i; x.resident_id := -i; x.sex := s; x.name := (kv_first_names(s))[1 + floor(random() * array_length(kv_first_names(s), 1))::int]; x.vname := vn[1 + i % array_length(vn, 1)];
    x.atk := j + floor(random() * 20); x.def := j + floor(random() * 20); x.chakra := j + floor(random() * 20); x.speed := j + floor(random() * 20); x.intel := j + floor(random() * 20); x.charisma := 40;
    x.pow := x.atk * 2 + x.def + x.chakra + x.speed; x.moves := kv_moves(jsonb_populate_record(null::kv_residents, jsonb_build_object('id', i, 'rank', 1, 'sage', 0)));
    f := f || x; ns := ns || jsonb_build_object('id', -i, 'name', x.name, 'sex', s, 'image', null, 'clan_id', null, 'tier', 0, 'age', 18 + floor(random() * 12), 'rank', 1, 'power', round(x.pow), 'vname', x.vname, 'village_id', null);
  end loop;
  for i in 1..n loop p1 := p1 || round(least(100, greatest(5, (f[i].intel * 0.5 + f[i].speed * 0.3 + f[i].chakra * 0.2) * (0.75 + random() * 0.5)))); wins := wins || 0; ex := ex || 0.0; end loop;
  if p_lanes then len := 30; lanes := greatest(1, ceil((n / 2) / 6.0)::int); else len := greatest(24, least(45, floor(900.0 / (3 * (n / 2))))); end if;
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
      pa := f[a].pow; pb := f[b].pow; w := case when random() < kv_win_chance(pa, pb) then a else b end;
      ra := case when w = a then kv_fight_ratio(pa, pb) else kv_fight_ratio(pb, pa) end; wins[w] := wins[w] + 1; ex[a + b - w] := ex[a + b - w] + 6 * ra; nd := nd + 1;
      duels := duels || jsonb_build_object('i', nd, 'r', rd || 'ª rodada', 'a', f[a].resident_id, 'b', f[b].resident_id, 's', cur, 'e', cur + len, 'k', kn, 'l', nl % lanes, 'w', f[w].resident_id, 'h', kv_exam_rounds(f[a], f[b], w = a, ra, len));
      nl := nl + 1; if nl % lanes = 0 then cur := cur + len + 6; end if;
    end loop;
    if nl % lanes <> 0 then cur := cur + len + 6; end if; nl := 0;
    cur := cur + 6;
  end loop;
  for i in 1..n loop tot := tot || round(p1[i] * 0.4 + wins[i] * 20 + ex[i] * (3 - wins[i]) / 3.0, 1); end loop;
  pl := array(select g from generate_subscripts(tot, 1) g order by tot[g] desc, wins[g] desc, f[g].pow desc);
  for i in 1..n loop ns := jsonb_set(ns, array[(pl[i] - 1)::text], (ns->(pl[i] - 1)) || jsonb_build_object('p1', p1[pl[i]], 'wins', wins[pl[i]], 'total', tot[pl[i]], 'place', i)); end loop;
  return jsonb_build_object('n', ns, 'duels', duels, 'test', 90, 'secs', cur::int);
end $$;

-- a prova como o público a vê agora: o que ainda vai acontecer fica escondido
create or replace function kv_show_json(p_id int, p_from timestamptz, p_to timestamptz, p_slots int, p_show jsonb) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', p_id, 'starts_at', p_from, 'ends_at', p_to, 'slots', p_slots, 'test', p_show->'test', 'over', z.fim,
    'n', (select jsonb_agg(case when z.fim then x when z.t >= (p_show->>'test')::numeric then x - 'wins' - 'total' - 'place' else x - 'p1' - 'wins' - 'total' - 'place' end order by case when z.fim then (x->>'place')::int else 0 end, x->>'id') from jsonb_array_elements(p_show->'n') x),
    'duels', (select coalesce(jsonb_agg(case when z.t >= (d->>'e')::numeric then d else (d - 'w') || jsonb_build_object('h', (select coalesce(jsonb_agg(h order by (h->>0)::numeric), '[]') from jsonb_array_elements(d->'h') h where (d->>'s')::numeric + (h->>0)::numeric <= z.t + 4)) end order by (d->>'i')::int), '[]')
      from jsonb_array_elements(p_show->'duels') d where (d->>'k')::numeric <= z.t))
  from (select extract(epoch from now() - p_from) t, now() >= p_to fim) z $$;

-- ---------- provas internas ----------
create or replace function kv_jonin(p_kind text default 'jonin') returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_jonin_exams;
begin
  perform kv_jonin_apply(v.id);
  select * into e from kv_jonin_exams where village_id = v.id and kind = p_kind order by starts_at desc limit 1;
  return jsonb_build_object('now', now(), 'next_at', kv_inner_free_at(v.id, p_kind), 'exam', case when e.id is not null then kv_show_json(e.id, e.starts_at, e.ends_at, e.slots, e.show) end);
end $$;

create or replace function kv_jonin_start(p_ids bigint[], p_kind text default 'jonin') returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); n int; ch boolean := p_kind = 'chunin'; sl int; sh jsonb; t timestamptz; nm text;
begin
  perform 1 from kv_villages where id = v.id for update;
  if p_kind is null or p_kind not in ('jonin', 'chunin') then raise exception 'Prova inválida.'; end if;
  perform kv_jonin_apply(v.id);
  if exists (select 1 from kv_jonin_exams where village_id = v.id and kind = p_kind and ends_at > now()) then raise exception 'Já tem uma prova acontecendo.'; end if;
  if kv_bld(v.id, 'academia') < 1 then raise exception 'Construa a Academia primeiro.'; end if;
  if kv_inner_free_at(v.id, p_kind) > now() then raise exception '%', case when ch then 'O Exame Chunin interno acontece uma vez por dia. Amanhã tem outro.' else 'A Prova Jounin interna acontece a cada 2 dias.' end; end if;
  p_ids := array(select distinct unnest(p_ids)); n := coalesce(cardinality(p_ids), 0);
  if n < 2 then raise exception 'A prova precisa de pelo menos 2 ninjas na disputa.'; end if;
  if n > 24 and not (ch and v.master) then raise exception 'Cabem até 24 % em cada prova.', case when ch then 'genins' else 'chunins' end; end if;
  if (select count(*) from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank = case when ch then 0 else 1 end and not is_kage) <> n then raise exception 'Só % da vila podem participar.', case when ch then 'genins' else 'chunins' end; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and (busy_until > now() or injured_until > now())) then raise exception 'Algum ninja escolhido está fora da vila ou ferido.'; end if;
  if ch then   -- quem está inscrito no exame geral desfalcaria a equipe se virasse chunin antes
    select r.name into nm from kv_exam_teams et join kv_exams e on e.id = et.exam_id and not e.resolved and e.phase = 0 join kv_teams g on g.id = et.team_id join kv_residents r on r.id = any(g.member_ids) where et.village_id = v.id and r.id = any(p_ids) limit 1;
    if nm is not null then raise exception '% está inscrito no Exame Chunin geral. Tire a equipe da inscrição para fazer a prova interna.', nm; end if;
  end if;
  sh := kv_duel_show(p_ids, 0, ch, false); sl := case when ch and v.master then n / 2 when ch then least(n / 2, kv_cfg('chunin_int_slots')::int) else least(n / 2, kv_jonin_slots(v.id)) end; t := now() + make_interval(secs => (sh->>'secs')::int);
  insert into kv_jonin_exams(village_id, kind, ends_at, slots, ids, show) values (v.id, p_kind, t, sl, p_ids, sh);
  update kv_residents set busy_until = t where id = any(p_ids);
  perform kv_log_add(v.id, 'exame', format('%s começou com %s na disputa. Só %s %s.', case when ch then 'O Exame Chunin interno' else 'A Prova Jounin interna' end, n || case when ch then ' genins' else ' chunins' end, sl, case when sl = 1 then 'passa' else 'passam' end));
end $$;

-- ---------- Prova Jounin externa: todas as vilas, a cada 3 dias às 20h ----------
create table if not exists kv_jonin_ext (id int generated always as identity primary key, starts_at timestamptz not null, ends_at timestamptz, slots int not null, status int not null default 0, warned boolean not null default false, show jsonb);
create table if not exists kv_jonin_ext_in (exam_id int not null references kv_jonin_ext(id) on delete cascade, resident_id bigint not null references kv_residents(id) on delete cascade, village_id uuid not null references kv_villages(id) on delete cascade, at timestamptz not null default now(), primary key (exam_id, resident_id));
create index if not exists kv_jonin_ext_in_v on kv_jonin_ext_in(village_id);
alter table kv_jonin_ext enable row level security; alter table kv_jonin_ext_in enable row level security;
revoke all on kv_jonin_ext, kv_jonin_ext_in from anon, authenticated;

create or replace function kv_jonin_ext_next(p timestamptz) returns timestamptz language sql stable set search_path to 'public' as $$ select kv_every(p, date '2026-12-24', 3, time '20:00') $$;

create or replace function kv_jonin_ext_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare e kv_jonin_ext; ids bigint[]; sh jsonb; r record; t timestamptz; w bigint[]; np int;
begin
  for e in select * from kv_jonin_ext where status = 1 and ends_at <= now() for update skip locked loop
    ids := array(select (x->>'id')::bigint from jsonb_array_elements(e.show->'n') x where x->>'village_id' is not null);
    w := array(select (x->>'id')::bigint from jsonb_array_elements(e.show->'n') x where x->>'village_id' is not null and (x->>'place')::int <= e.slots order by (x->>'place')::int);
    perform 1 from kv_villages where id in (select village_id from kv_residents where id = any(ids)) order by id for update;
    update kv_residents set busy_until = null, xp = xp + 200, rest_until = greatest(coalesce(rest_until, now()), e.ends_at + interval '1 hour') where id = any(ids) and status = 'morador';
    update kv_residents set rank = greatest(rank, 2), xp = greatest(xp, 1500), mood = mood + 25, rep_xp = least(60, rep_xp + 6), atk = least(greatest(kv_pure_cap(purity), atk), atk + 5), def = least(greatest(kv_pure_cap(purity), def), def + 5),
      chakra = least(greatest(kv_pure_cap(purity), chakra), chakra + 5), speed = least(greatest(kv_pure_cap(purity), speed), speed + 5), intel = least(greatest(kv_pure_cap(purity), intel), intel + 5) where id = any(w) and status = 'morador';
    for r in select village_id, string_agg(name, ', ' order by array_position(w, id)) filter (where id = any(w)) names, count(*) filter (where id = any(w)) n from kv_residents where id = any(ids) and status = 'morador' group by 1 loop
      if r.n > 0 then update kv_villages set prestige = prestige + 20 * r.n where id = r.village_id; end if;
      perform kv_log_add(r.village_id, 'exame', case when r.n > 0 then format('Prova Jounin externa: %s %s jounin! (+%s prestígio)', r.names, case when r.n > 1 then 'viraram' else 'virou' end, 20 * r.n) else 'Prova Jounin externa encerrada: desta vez ninguém da sua vila passou.' end);
    end loop;
    select count(*) into np from kv_residents where id = any(w) and status = 'morador';
    perform kv_feed_add('exame', format('Prova Jounin externa encerrada: %s (%s) ficou em primeiro. %s', (select x->>'name' from jsonb_array_elements(e.show->'n') x where (x->>'place')::int = 1), (select x->>'vname' from jsonb_array_elements(e.show->'n') x where (x->>'place')::int = 1),
      case np when 0 then 'Ninguém das vilas virou jounin.' when 1 then '1 ninja das vilas virou jounin.' else np || ' ninjas das vilas viraram jounin.' end));
    update kv_jonin_ext set status = 2 where id = e.id;
  end loop;
  for e in select * from kv_jonin_ext where status = 0 and starts_at <= now() for update skip locked loop
    ids := array(select q.id from kv_jonin_ext_in i join kv_residents q on q.id = i.resident_id and q.village_id = i.village_id join kv_villages v on v.id = i.village_id and v.status = 'ativa'
      where i.exam_id = e.id and q.status = 'morador' and q.role = 'ninja' and q.rank = 1 and not q.is_kage and (q.busy_until is null or q.busy_until <= now()) and (q.injured_until is null or q.injured_until <= now()));
    for r in select i.village_id, string_agg(q.name, ', ') names, count(*) n from kv_jonin_ext_in i join kv_residents q on q.id = i.resident_id where i.exam_id = e.id and not q.id = any(ids) group by 1 loop
      perform kv_log_add(r.village_id, 'exame', format('%s não %s na Prova Jounin externa: precisava ser chunin, estar na vila e sem ferimentos.', r.names, case when r.n > 1 then 'entraram' else 'entrou' end));
    end loop;
    if cardinality(ids) = 0 then update kv_jonin_ext set starts_at = kv_jonin_ext_next(now()), warned = false where id = e.id; delete from kv_jonin_ext_in where exam_id = e.id; continue; end if;
    sh := kv_duel_show(ids, kv_cfg('jonin_ext_min')::int, true, true); t := e.starts_at + make_interval(secs => (sh->>'secs')::int);
    if t < now() + interval '5 minutes' then e.starts_at := now(); t := now() + make_interval(secs => (sh->>'secs')::int); end if;   -- o servidor ficou parado na hora marcada
    update kv_jonin_ext set status = 1, starts_at = e.starts_at, ends_at = t, show = sh where id = e.id;
    update kv_residents set busy_until = t, defender = false where id = any(ids);
    insert into kv_log(village_id, kind, text) select id, 'exame', format('A Prova Jounin externa começou com %s ninjas. Assista em Academia, Prova Jounin.', jsonb_array_length(sh->'n')) from kv_villages where status = 'ativa';
  end loop;
  -- aviso no celular meia hora antes
  for e in update kv_jonin_ext set warned = true where status = 0 and not warned and starts_at <= now() + interval '30 minutes' returning * loop
    insert into kv_push_queue(village_id, kind, text) select v.id, 'exame', format('A Prova Jounin externa começa às %s. %s', to_char(e.starts_at at time zone 'America/Sao_Paulo', 'HH24:MI'), case when t.n = 0 then 'Você ainda não inscreveu nenhum chunin!' when t.n = 1 then '1 chunin seu está inscrito.' else t.n || ' chunins seus estão inscritos.' end)
      from kv_villages v, lateral (select count(*) n from kv_jonin_ext_in where exam_id = e.id and village_id = v.id) t where v.status = 'ativa' and exists (select 1 from kv_push_subs s where s.owner = v.owner and 'exame' = any(s.kinds));
  end loop;
  if not exists (select 1 from kv_jonin_ext where status < 2) then insert into kv_jonin_ext(starts_at, slots) values (kv_jonin_ext_next(now()), kv_cfg('jonin_ext_slots')::int); end if;
end $$;

create or replace function kv_jonin_ext_view() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); o kv_jonin_ext; e kv_jonin_ext;
begin
  select * into o from kv_jonin_ext where status = 0 order by starts_at limit 1;
  select * into e from kv_jonin_ext where status > 0 order by id desc limit 1;
  return jsonb_build_object('now', now(), 'max', kv_cfg('jonin_ext_team'), 'slots', kv_cfg('jonin_ext_slots'), 'next_at', o.starts_at,
    'mine', (select coalesce(jsonb_agg(resident_id), '[]') from kv_jonin_ext_in where exam_id = o.id and village_id = v.id),
    'entries', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier, 'age', floor(kv_age(r.born_at)), 'power', round(kv_power(r)), 'vname', x.name, 'village_id', x.id) order by x.name, r.name), '[]')
      from kv_jonin_ext_in i join kv_residents r on r.id = i.resident_id join kv_villages x on x.id = i.village_id where i.exam_id = o.id),
    'exam', case when e.id is not null then kv_show_json(e.id, e.starts_at, e.ends_at, e.slots, e.show) end);
end $$;

create or replace function kv_jonin_ext_enter(p_ids bigint[]) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_jonin_ext; n int;
begin
  select * into e from kv_jonin_ext where status = 0 order by starts_at limit 1 for share;
  if e.id is null or e.starts_at <= now() then raise exception 'As inscrições estão fechadas. Elas abrem de novo quando a prova terminar.'; end if;
  p_ids := array(select distinct unnest(p_ids)); n := coalesce(cardinality(p_ids), 0);
  if n > kv_cfg('jonin_ext_team') then raise exception 'Cada vila manda até % chunins.', kv_cfg('jonin_ext_team'); end if;
  if (select count(*) from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank = 1 and not is_kage) <> n then raise exception 'Só chunins da sua vila podem participar.'; end if;
  delete from kv_jonin_ext_in where exam_id = e.id and village_id = v.id;
  insert into kv_jonin_ext_in(exam_id, resident_id, village_id) select e.id, unnest(p_ids), v.id;
  return n;
end $$;

-- ---------- missões e expedições automáticas ----------
alter table kv_teams add column if not exists auto jsonb, add column if not exists auto_note text, add column if not exists auto_n int not null default 0;
alter table kv_missions add column if not exists auto boolean not null default false;
alter table kv_expeditions add column if not exists auto boolean not null default false, add column if not exists team_id bigint, add column if not exists team_name text;
create index if not exists kv_teams_auto on kv_teams(village_id) where auto is not null;

-- as duas ações de enviar passam a ter uma versão que não depende de quem está conectado
do $mig$
declare src text; body text;
begin
  if to_regprocedure('kv_send_mission_in(uuid,text,bigint)') is null then
    select prosrc into strict src from pg_proc where proname = 'kv_send_mission' and pronamespace = 'public'::regnamespace;
    body := replace(replace(src, 'declare v kv_villages := kv_require_village();', 'declare v kv_villages;'), '  perform kv_process(v.id);', '  select * into v from kv_villages where id = p_v and status = ''ativa''; if v.id is null then raise exception ''Vila não encontrada.''; end if;');
    if body like '%kv_require_village%' or body like '%kv_process%' or body not like '%p_v and status%' then raise exception 'kv_send_mission mudou'; end if;
    execute format('create function kv_send_mission_in(p_v uuid, p_code text, p_team bigint) returns void language plpgsql set search_path to ''public'' as %L', body);
    select prosrc into strict src from pg_proc where proname = 'kv_expedition' and pronamespace = 'public'::regnamespace;
    body := replace(replace(src, 'declare v kv_villages := kv_require_village();', 'declare v kv_villages;'), '  perform kv_process(v.id);', '  select * into v from kv_villages where id = p_v and status = ''ativa''; if v.id is null then raise exception ''Vila não encontrada.''; end if;');
    if body like '%kv_require_village%' or body like '%kv_process%' or body not like '%p_v and status%' then raise exception 'kv_expedition mudou'; end if;
    execute format('create function kv_expedition_in(p_v uuid, p_region int, p_ninjas bigint[], p_hours int) returns void language plpgsql set search_path to ''public'' as %L', body);
  end if;
end $mig$;
create or replace function kv_send_mission(p_code text, p_team bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin perform kv_process(v.id); perform kv_send_mission_in(v.id, p_code, p_team); end $$;
create or replace function kv_expedition(p_region int, p_ninjas bigint[], p_hours int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin perform kv_process(v.id); perform kv_expedition_in(v.id, p_region, p_ninjas, p_hours); end $$;

-- manda a equipe de novo, se a equipe inteira já voltou e descansou. Devolve true quando partiu.
create or replace function kv_auto_go(p_team bigint) returns boolean language plpgsql set search_path to 'public' as $$
declare t kv_teams; ids bigint[]; ex timestamptz; volta timestamptz; note text; ok boolean := false;
begin
  select * into t from kv_teams where id = p_team and auto is not null;
  if t.id is null then return false; end if;
  ids := t.leader_id || t.member_ids;
  if exists (select 1 from kv_missions where village_id = t.village_id and team_id = t.id and not done) or exists (select 1 from kv_expeditions where village_id = t.village_id and not done and ninja_ids && ids) then return false; end if;
  if (select count(*) from kv_residents where id = any(ids) and village_id = t.village_id and status = 'morador') < 4 then
    update kv_teams set auto = null, auto_note = 'Parou: falta alguém na equipe. Complete a equipe na Academia e ligue de novo.' where id = t.id;
    perform kv_log_add(t.village_id, case when t.auto->>'k' = 'e' then 'expedicao' else 'missao' end, format('%s parou as saídas automáticas: falta alguém na equipe.', t.name));
    return false;
  end if;
  if exists (select 1 from kv_residents where id = any(ids) and (busy_until > now() or injured_until > now() or rest_until > now())) then return false; end if;
  -- quem está inscrito numa prova só sai se voltar a tempo
  volta := now() + case when t.auto->>'k' = 'e' then make_interval(hours => (t.auto->>'hours')::int) else make_interval(secs => (kv_mission_defs()->(t.auto->>'code')->>'minutes')::float8 * 75) end;
  select min(z) into ex from (select e.starts[1] z from kv_exam_teams et join kv_exams e on e.id = et.exam_id where et.team_id = t.id and not e.resolved and e.phase = 0
    union all select e.starts_at from kv_jonin_ext_in i join kv_jonin_ext e on e.id = i.exam_id where e.status = 0 and i.resident_id = any(ids)) q;
  if ex < volta then note := 'Esperando a prova: não daria tempo de voltar.';
  else
    begin
      if t.auto->>'k' = 'e' then perform kv_expedition_in(t.village_id, (t.auto->>'region')::int, ids, (t.auto->>'hours')::int);
      else perform kv_send_mission_in(t.village_id, t.auto->>'code', t.id); end if;
      ok := true;
      update kv_missions set auto = true where village_id = t.village_id and team_id = t.id and not done;
      update kv_expeditions set auto = true, team_id = t.id, team_name = t.name where village_id = t.village_id and not done and ninja_ids && ids;
    exception when raise_exception then note := sqlerrm; end;
  end if;
  update kv_teams set auto_note = note, auto_n = auto_n + ok::int where id = t.id and (ok or auto_note is distinct from note);
  return ok;
end $$;

-- a cada minuto, para quem está com o jogo aberto ou fechado
create or replace function kv_auto_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare v record; t record;
begin
  -- os detalhes de cada viagem ficam guardados por 7 dias
  update kv_missions set report = null where id in (select id from kv_missions where report is not null and ends_at < now() - interval '7 days' order by ends_at limit 100);
  update kv_expeditions set report = null where id in (select id from kv_expeditions where report is not null and ends_at < now() - interval '7 days' order by ends_at limit 100);
  for v in select x.id from kv_villages x where x.status = 'ativa' and exists (select 1 from kv_teams g where g.village_id = x.id and g.auto is not null) order by x.id loop
    begin
      perform 1 from kv_villages where id = v.id for update skip locked; continue when not found;
      if exists (select 1 from kv_missions where village_id = v.id and not done and ends_at <= now()) or exists (select 1 from kv_expeditions where village_id = v.id and not done and ends_at <= now()) then perform kv_process(v.id); end if;
      for t in select g.id from kv_teams g where g.village_id = v.id and g.auto is not null order by g.id loop perform kv_auto_go(t.id); end loop;
    exception when others then raise warning 'saídas automáticas: %', sqlerrm; end;
  end loop;
end $$;

-- p_kind: 'm' missão (p_code), 'e' expedição (p_region e p_hours) ou null para parar. Devolve se a equipe já partiu e o que ela espera.
create or replace function kv_team_auto(p_team bigint, p_kind text default null, p_code text default null, p_region int default null, p_hours int default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_teams; md jsonb; o text; g kv_regions; ok boolean;
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id);
  select * into t from kv_teams where id = p_team and village_id = v.id;
  if t.id is null then raise exception 'Equipe não encontrada.'; end if;
  if p_kind is null then update kv_teams set auto = null, auto_note = null where id = t.id; return jsonb_build_object('sent', false); end if;
  if (select count(*) from kv_residents where id = any(t.leader_id || t.member_ids) and village_id = v.id and status = 'morador') < 4 then raise exception 'Complete a % na Academia primeiro.', t.name; end if;
  if p_kind = 'm' then
    md := kv_mission_defs()->p_code; if md is null then raise exception 'Missão inválida.'; end if;
    perform kv_need_torre(v.id, (md->>'torre')::int, 'Missões rank ' || (md->>'rank'));
    select name into o from kv_teams where village_id = v.id and id <> t.id and auto->>'code' = p_code limit 1;
    if o is not null then raise exception 'A % já faz essa missão no automático. Escolha outra missão.', o; end if;
    update kv_teams set auto = jsonb_build_object('k', 'm', 'code', p_code), auto_note = null, auto_n = 0 where id = t.id;
  elsif p_kind = 'e' then
    perform kv_need_torre(v.id, 3, 'Expedições'); select * into g from kv_regions where id = p_region;
    if g.id is null or g.kind = 'vila' then raise exception 'Escolha uma região sem vila.'; end if;
    if p_hours is null or p_hours not in (2, 8, 24) then raise exception 'Duração: 2, 8 ou 24 horas.'; end if;
    update kv_teams set auto = jsonb_build_object('k', 'e', 'region', g.id, 'name', g.name, 'hours', p_hours), auto_note = null, auto_n = 0 where id = t.id;
  else raise exception 'Escolha inválida.'; end if;
  ok := kv_auto_go(t.id);
  -- falta patente: nunca daria certo com essa equipe
  select auto_note into o from kv_teams where id = t.id; if o like 'Essa missão exige%' then raise exception '%', o; end if;
  return jsonb_build_object('sent', ok, 'note', (select auto_note from kv_teams where id = t.id));
end $$;

-- ---------- relatório completo ----------
alter table kv_missions add column if not exists report jsonb;
alter table kv_expeditions add column if not exists report jsonb;
create index if not exists kv_missions_report on kv_missions(ends_at) where report is not null;
create index if not exists kv_expeditions_report on kv_expeditions(ends_at) where report is not null;
create or replace function kv_crew_xp(p_ids bigint[]) returns jsonb language sql stable set search_path to 'public' as $$ select coalesce(jsonb_object_agg(id, xp), '{}') from kv_residents where id = any(p_ids) $$;
-- como cada ninja voltou
create or replace function kv_crew(p_ids bigint[], p_xp jsonb) returns jsonb language sql stable set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier, 'rank', r.rank, 'age', floor(kv_age(r.born_at)), 'power', round(kv_power(r)), 'xp', r.xp - (p_xp->>r.id::text)::numeric,
    'fate', case when r.status = 'capturado' then 'capturado' when r.status <> 'morador' then 'morto' when r.injured_until > now() then 'ferido' else 'bem' end, 'injured_until', case when r.injured_until > now() then r.injured_until end, 'rest_until', case when r.rest_until > now() then r.rest_until end)) order by array_position(p_ids, r.id)), '[]')
  from kv_residents r where r.id = any(p_ids) $$;

create or replace function kv_report(p_kind text, p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); m kv_missions; e kv_expeditions; g kv_regions; amb jsonb;
begin
  if p_kind = 'm' then
    select * into m from kv_missions where id = p_id and village_id = v.id and done;
    if m.id is null then raise exception 'Relatório não encontrado.'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('at', a.at, 'by', (select name from kv_villages where id = a.village_id), 'land', a.land, 'report', a.report) order by a.at), '[]') into amb from kv_ambushes a where a.mission_id = m.id and a.resolved and not coalesce((a.report->>'escaped')::boolean, false);
    return jsonb_build_object('kind', 'm', 'id', m.id, 'code', m.code, 'team', m.team_name, 'auto', m.auto, 'started_at', m.started_at, 'ends_at', m.ends_at, 'route', m.route, 'result', m.result, 'ambushes', amb, 'full', m.report is not null) || coalesce(m.report, jsonb_build_object('crew', kv_crew(m.ninja_ids, null)));
  end if;
  select * into e from kv_expeditions where id = p_id and village_id = v.id and done;
  if e.id is null then raise exception 'Relatório não encontrado.'; end if;
  select * into g from kv_regions where id = e.region_id;
  return jsonb_build_object('kind', 'e', 'id', e.id, 'region', g.name, 'place', g.kind, 'country', g.country, 'hours', e.hours, 'team', e.team_name, 'auto', e.auto, 'started_at', e.started_at, 'ends_at', e.ends_at, 'result', e.result, 'ambushes', '[]'::jsonb, 'full', e.report is not null) || coalesce(e.report, jsonb_build_object('crew', kv_crew(e.ninja_ids, null)));
end $$;

-- relatórios mais antigos do que os que já vêm com a vila
create or replace function kv_reports(p_kind text, p_before bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if p_kind = 'm' then return (select coalesce(jsonb_agg((to_jsonb(z) - 'report') order by z.id desc), '[]') from (select * from kv_missions where village_id = v.id and done and id < p_before order by id desc limit 20) z); end if;
  return (select coalesce(jsonb_agg((to_jsonb(z) - 'report') || jsonb_build_object('region', (select name from kv_regions where id = z.region_id), 'kind', (select kind from kv_regions where id = z.region_id)) order by z.id desc), '[]') from (select * from kv_expeditions where village_id = v.id and done and id < p_before order by id desc limit 20) z);
end $$;

-- ---------- encaixes nas funções grandes ----------
do $mig$
declare r record; src text; n int;
begin
  for r in select * from (values
    ('kv_exam_apply', $a$order by place limit 10);$a$, $b$order by place limit kv_cfg('exam_slots')::int);$b$),
    ('kv_jonin_apply', $a$format('Exame Chunin interno encerrado: %s novos chunins (%s%s).', cardinality(w),$a$, $b$format('Exame Chunin interno encerrado: %s (%s%s).', case when cardinality(w) = 1 then '1 novo chunin' else cardinality(w) || ' novos chunins' end,$b$),
    ('kv_jonin_apply', $a$format('Prova Jounin encerrada. Novos$a$, $b$format('Prova Jounin interna encerrada. Novos$b$),
    ('kv_pick_jonin', $a$'Você já escolheu os 4 primeiros jounins. Os próximos saem da Prova Jounin da vila.'$a$, $b$'Você já usou todas as nomeações. Os próximos jounins saem das Provas Jounin.'$b$),
    ('kv_minute', $a$  begin perform kv_reserve_tick();$a$, $b$  begin perform kv_jonin_ext_tick(); exception when others then raise warning 'prova jounin externa: %', sqlerrm; end;
  begin perform kv_auto_tick(); exception when others then raise warning 'saídas automáticas: %', sqlerrm; end;
  begin perform kv_reserve_tick();$b$),
    -- enviar todas não mexe nas equipes automáticas nem ocupa a missão delas
    ('kv_send_all', $a$      where q.village_id = v.id and cardinality(z.ids) >= 2$a$, $b$      where q.village_id = v.id and q.auto is null and cardinality(z.ids) >= 2$b$),
    ('kv_send_all', $a$x.code = k.key and not x.done) and c.ch$a$, $b$x.code = k.key and not x.done) and not exists (select 1 from kv_teams y where y.village_id = v.id and y.auto->>'code' = k.key) and c.ch$b$),
    ('kv_state', $a$'member_ids', t.member_ids) order by t.id)$a$, $b$'member_ids', t.member_ids, 'auto', t.auto, 'auto_note', t.auto_note, 'auto_n', t.auto_n) order by t.id)$b$),
    ('kv_state', $a$jsonb_agg(to_jsonb(m) order by m.id desc)$a$, $b$jsonb_agg(to_jsonb(m) - 'report' order by m.id desc)$b$),
    ('kv_state', $a$jsonb_agg(to_jsonb(e) || jsonb_build_object('region',$a$, $b$jsonb_agg((to_jsonb(e) - 'report') || jsonb_build_object('region',$b$),
    ('kv_state', $a$'next_at', je.starts_at + interval '7 days')$a$, $b$'next_at', kv_inner_free_at(v.id, 'jonin'))$b$),
    ('kv_state', $a$'jonin_slots', kv_jonin_slots(v.id),$a$, $b$'jonin_slots', kv_jonin_slots(v.id), 'jonin_ext', (select jsonb_build_object('starts_at', x.starts_at, 'live', x.status = 1, 'mine', (select coalesce(jsonb_agg(resident_id), '[]') from kv_jonin_ext_in i where i.exam_id = x.id and i.village_id = v.id)) from kv_jonin_ext x where x.status < 2 order by x.status desc limit 1),$b$),
    ('kv_ninjas_dismiss', $a$then 'está na Prova Jounin'$a$, $b$or exists (select 1 from kv_jonin_ext_in i join kv_jonin_ext e on e.id = i.exam_id where i.resident_id = r.id and e.status < 2) then 'está na Prova Jounin'$b$),
    ('kv_process', $a$b_treino int; rest_mult$a$, $b$b_treino int; crew jsonb; got_scroll boolean; lost numeric; rest_mult$b$),
    ('kv_process', $a$    ok := random() < chance; casualty := null;$a$, $b$    ok := random() < chance; casualty := null; got_scroll := false; earned := 0; lost := null; crew := kv_crew_xp(m.ninja_ids);$b$),
    ('kv_process', $a$earned := kv_earn(v.id, pay); perform kv_auto_income$a$, $b$earned := kv_earn(v.id, pay); lost := nullif(round(pay - earned), 0); perform kv_auto_income$b$),
    -- o sucesso de uma saída automática fica só no relatório, para não encher as notícias nem o celular
    ('kv_process', $a$else coalesce(casualty, 'voltaram de mãos vazias') end));$a$, $b$else coalesce(casualty, 'voltaram de mãos vazias') end)) where not (m.auto and ok);$b$),
    ('kv_process', $a$        update kv_villages set scrolls = scrolls + 1 where id = v.id;$a$, $b$        got_scroll := true; update kv_villages set scrolls = scrolls + 1 where id = v.id;$b$),
    ('kv_process', $a$'casualty', casualty) where id = m.id;$a$, $b$'casualty', casualty), report = jsonb_build_object('crew', kv_crew(m.ninja_ids, crew), 'power', round(pw), 'diff', (md->>'diff')::numeric, 'team_bonus', kv_team_bonus(v.id, m.ninja_ids) > 1,
      'loot', case when ok then jsonb_strip_nulls(jsonb_build_object('ryo', round(earned), 'food', md->'food', 'wood', md->'wood', 'stone', md->'stone', 'scrolls', case when got_scroll then 1 end)) || coalesce(md->'items', '{}') else '{}' end, 'lost', lost, 'prestige', case when ok then coalesce((md->>'prestige')::int, 1) end) where id = m.id;$b$),
    ('kv_resolve_expedition', $a$roll numeric; rel jsonb;$a$, $b$roll numeric; rel jsonb; crew jsonb;$b$),
    ('kv_resolve_expedition', $a$  ok := random() < chance;$a$, $b$  ok := random() < chance; crew := kv_crew_xp(e.ninja_ids);$b$),
    ('kv_resolve_expedition', $a$'peril', rd->>'peril') where id = e.id;$a$, $b$'peril', rd->>'peril'), report = jsonb_build_object('crew', kv_crew(e.ninja_ids, crew), 'danger', danger, 'loot', loot, 'prestige', case when ok then danger end) where id = e.id;$b$)
  ) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes: %', r.fn, n, left(r.a, 60); end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['kv_every(timestamptz,date,int,time)', 'kv_inner_free_at(uuid,text)', 'kv_duel_show(bigint[],int,boolean,boolean)', 'kv_show_json(int,timestamptz,timestamptz,int,jsonb)', 'kv_jonin_ext_next(timestamptz)', 'kv_jonin_ext_tick()', 'kv_send_mission_in(uuid,text,bigint)',
      'kv_expedition_in(uuid,int,bigint[],int)', 'kv_auto_go(bigint)', 'kv_auto_tick()', 'kv_crew_xp(bigint[])', 'kv_crew(bigint[],jsonb)', 'kv_exam_next_at(timestamptz)', 'kv_jonin_slots(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  foreach f in array array['kv_jonin(text)', 'kv_jonin_start(bigint[],text)', 'kv_jonin_ext_view()', 'kv_jonin_ext_enter(bigint[])', 'kv_send_mission(text,bigint)', 'kv_expedition(int,bigint[],int)', 'kv_team_auto(bigint,text,text,int,int)', 'kv_report(text,bigint)', 'kv_reports(text,bigint)'] loop
    execute format('revoke all on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop;
end $$;

-- mais 2 jounins para cada Kage nomear
update kv_villages set jonin_picks = jonin_picks + 2 where status = 'ativa';
select kv_jonin_ext_tick();
select count(kv_log_add(id, 'conselho', 'Exames novos: cada vila tem o seu Exame Chunin interno todo dia (5 vagas) e a Prova Jounin interna a cada 2 dias (5 vagas). Entre as vilas, o Exame Chunin é a cada 2 dias às 22h (15 vagas) e a Prova Jounin externa a cada 3 dias às 20h (10 vagas). Você também pode nomear mais 2 jounins na Academia. E as equipes agora podem repetir missões e expedições sozinhas.'))
  from kv_villages where status = 'ativa';
