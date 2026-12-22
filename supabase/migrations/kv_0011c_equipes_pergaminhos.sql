-- KageVillage 0011c: limite de moradores, pergaminhos que aceleram obras/missões/pedidos, missões por equipe ("Equipe 1", "Equipe 2"...).
-- Rodar depois de kv_0011b.

-- ───────── limite de moradores ─────────
create or replace function kv_room(v uuid) returns int language sql stable set search_path to 'public' as $$
  select (kv_bld(v, 'casa') * kv_cfg('house_capacity'))::int - (select count(*) from kv_residents where village_id = v and status = 'morador')::int $$;
create or replace function kv_need_room(v uuid) returns void language plpgsql set search_path to 'public' as $$
begin
  if kv_room(v) <= 0 then raise exception 'A vila está cheia (% vagas). Construa mais casas para receber moradores.', (kv_bld(v, 'casa') * kv_cfg('house_capacity'))::int; end if;
end $$;

create or replace function kv_traveler(p_id bigint, p_accept boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  perform 1 from kv_villages where id = v.id for update;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'viajante';
  if r.id is null then raise exception 'Esse viajante já foi embora.'; end if;
  if p_accept then
    perform kv_need_room(v.id);
    update kv_residents set status = 'morador', arrived_at = now() where id = r.id;
    perform kv_log_add(v.id, 'chegada', format('%s%s chegou e passou a morar na vila.', r.name,
      coalesce(' do clã ' || (select name from kv_clans where id = r.clan_id), '')));
    if r.tier = 5 then
      perform kv_feed_add('lendario', format('%s, um dos seres mais poderosos que já existiram, agora vive em %s!', r.name, v.name), v.id);
    end if;
  else
    delete from kv_residents where id = r.id;
  end if;
  if v.tutorial < 2 then update kv_villages set tutorial = 2 where id = v.id; end if;
end $$;

-- aceita quantos couberem, os mais fortes primeiro
create or replace function kv_traveler_all() returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); n int := 0; r kv_residents;
begin
  perform 1 from kv_villages where id = v.id for update;
  if not exists (select 1 from kv_residents where village_id = v.id and status = 'viajante') then return 0; end if;
  perform kv_need_room(v.id);
  for r in select * from kv_residents k where village_id = v.id and status = 'viajante' order by tier desc, kv_power(k) desc limit kv_room(v.id) loop
    update kv_residents set status = 'morador', arrived_at = now() where id = r.id; n := n + 1;
    if r.tier = 5 then
      perform kv_feed_add('lendario', format('%s, um dos seres mais poderosos que já existiram, agora vive em %s!', r.name, v.name), v.id);
    end if;
  end loop;
  if n > 0 then perform kv_log_add(v.id, 'chegada', format('%s viajantes foram aceitos e passaram a morar na vila.', n)); end if;
  if v.tutorial < 2 then update kv_villages set tutorial = 2 where id = v.id; end if;
  return n;
end $$;

-- ───────── pergaminhos que aceleram: 1 para cada 6 horas (ou parte) que faltam ─────────
create or replace function kv_rush_cost(p_until timestamptz) returns int language sql stable as $$
  select greatest(1, ceil(extract(epoch from (p_until - now())) / 21600.0))::int $$;
create or replace function kv_pay_scrolls(v uuid, n int) returns void language plpgsql set search_path to 'public' as $$
begin
  update kv_villages set scrolls = scrolls - n where id = v and scrolls >= n;
  if not found then raise exception 'Faltam pergaminhos: precisa de %.', n; end if;
end $$;

create or replace function kv_build_now(p_kind text) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); b kv_buildings; n int;
begin
  perform kv_process(v.id);
  select * into b from kv_buildings where village_id = v.id and kind = p_kind and building_until is not null for update;
  if b.kind is null then raise exception 'Essa obra já terminou ou não foi iniciada.'; end if;
  n := kv_rush_cost(b.building_until); perform kv_pay_scrolls(v.id, n);
  update kv_buildings set building_until = now() where village_id = v.id and kind = p_kind;
  update kv_villages set last_tick = least(last_tick, now() - interval '12 seconds') where id = v.id; -- o tick ignora intervalos menores que isso
  perform kv_process(v.id);
  return n;
end $$;

create or replace function kv_mission_now(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); m kv_missions; n int;
begin
  perform kv_process(v.id);
  select * into m from kv_missions where id = p_id and village_id = v.id and not done for update;
  if m.id is null then raise exception 'Essa missão já terminou.'; end if;
  n := kv_rush_cost(m.ends_at); perform kv_pay_scrolls(v.id, n);
  update kv_missions set ends_at = now() where id = m.id;
  update kv_villages set last_tick = least(last_tick, now() - interval '12 seconds') where id = v.id;
  perform kv_process(v.id);
  return (select result from kv_missions where id = m.id);
end $$;

-- ───────── equipes "Equipe N" ─────────
alter table kv_teams add column if not exists num int;
update kv_teams t set num = q.n from (select id, row_number() over (partition by village_id order by id) n from kv_teams) q where q.id = t.id and t.num is null;
update kv_teams set name = 'Equipe ' || num;
alter table kv_teams alter column num set not null;
create unique index if not exists kv_teams_num on kv_teams(village_id, num);
alter table kv_missions add column if not exists team_id bigint;
alter table kv_missions add column if not exists team_name text;

drop function if exists kv_team_save(bigint, text, bigint, bigint[]);
create or replace function kv_team_save(p_id bigint, p_leader bigint, p_members bigint[]) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); rid bigint; k int;
begin
  perform 1 from kv_villages where id = v.id for update;
  if p_id is not null and not exists (select 1 from kv_teams where id = p_id and village_id = v.id) then raise exception 'Equipe não encontrada.'; end if;
  if not exists (select 1 from kv_residents where id = p_leader and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 2 and not is_kage) then
    raise exception 'O líder precisa ser um jounin (ou patente maior) da vila.'; end if;
  if coalesce(array_length(p_members, 1), 0) <> 3 or p_leader = any(p_members) or (select count(distinct id) from kv_residents where id = any(p_members)
      and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0 and not is_kage and kv_age(born_at) >= 12) <> 3 then
    raise exception 'A equipe precisa de 3 ninjas formados (genin ou mais), além do líder.'; end if;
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

-- ───────── missões por equipe: vai o líder e quem da equipe estiver em condições ─────────
drop function if exists kv_send_mission(text, bigint[]);
create or replace function kv_send_mission(p_code text, p_team bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); md jsonb := kv_mission_defs() -> p_code; t kv_teams; ids bigint[]; mins numeric; spd numeric; need int; lead int; low int; young numeric;
begin
  perform kv_process(v.id);
  if md is null then raise exception 'Missão inválida.'; end if;
  select * into t from kv_teams where id = p_team and village_id = v.id;
  if t.id is null then raise exception 'Escolha uma equipe.'; end if;
  if exists (select 1 from kv_missions where village_id = v.id and code = p_code and not done) then
    raise exception 'Já tem uma equipe nessa missão. Escolha outra missão para mandar mais uma equipe.';
  end if;
  if exists (select 1 from kv_missions where village_id = v.id and team_id = t.id and not done) then raise exception 'A % já está em missão.', t.name; end if;
  perform kv_need_torre(v.id, (md->>'torre')::int, 'Missões rank ' || (md->>'rank'));
  select array_agg(id), avg(speed), min(rank) filter (where id <> t.leader_id), max(rank) filter (where id = t.leader_id), min(kv_age(born_at)) into ids, spd, low, lead, young
    from kv_residents where (id = t.leader_id or id = any(t.member_ids)) and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0
      and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now()) and (rest_until is null or rest_until < now());
  if lead is null then raise exception 'O líder da % não está em condições de sair agora.', t.name; end if;
  if low is null then raise exception 'Nenhum membro da % está em condições de sair agora.', t.name; end if;
  need := (md->>'min_rank')::int;
  if lead < need then raise exception 'Essa missão exige um líder % ou mais.', kv_rank_name(need); end if;
  if low < need - 1 then raise exception 'Essa missão exige que todos na equipe sejam % ou mais.', kv_rank_name(need - 1); end if;
  if md->>'rank' not in ('D', 'C') and young < 16 then raise exception 'Menores de 16 anos só vão em missões rank D e C.'; end if;
  mins := (md->>'minutes')::numeric * (1.15 - coalesce(spd, 0) / 200.0) * case when v.country = 'vento' then 0.9 else 1 end;
  mins := greatest((md->>'minutes')::numeric * 0.4, mins) / kv_early(v.created_at);
  if p_code = 'd_gato' then mins := (md->>'minutes')::numeric; end if;
  perform kv_take_ninjas(v.id, ids, 2, 4, now() + make_interval(secs => (mins * 60)::int));
  insert into kv_missions(village_id, code, ninja_ids, team_id, team_name, ends_at) values (v.id, p_code, ids, t.id, t.name, now() + make_interval(secs => (mins * 60)::int));
end $$;

-- ───────── ajustes por texto em funções existentes ─────────
do $do$
declare d text; o text;
begin
  -- convocar exige vaga (o pergaminho não é gasto)
  d := pg_get_functiondef('kv_summon()'::regprocedure); o := d;
  d := replace(d, 'update kv_villages set scrolls = scrolls - 1 where id = v.id;', 'perform 1 from kv_villages where id = v.id for update; perform kv_need_room(v.id); perform kv_pay_scrolls(v.id, 1);');
  if d = o then raise exception 'kv_summon não mudou'; end if; execute d;

  -- conselho: com 1 pergaminho, o pedido é atendido sem gastar recursos nem contrariar ninguém
  d := pg_get_functiondef('kv_council_answer(bigint, boolean)'::regprocedure); o := d;
  d := replace(d, 'p_accept boolean)', 'p_accept boolean, p_scroll boolean default false)');
  d := regexp_replace(d, 'perform (kv_take\(v\.id, [^;]*\));', 'if not p_scroll then perform \1; end if;', 'g');
  d := replace(d, 'd := c.data;', 'd := c.data; p_scroll := coalesce(p_scroll, false) and p_accept; if p_scroll then perform kv_pay_scrolls(v.id, 1); end if;');
  d := replace(d, 'update kv_villages set tax = greatest(0, tax - 5) where id = v.id;', 'if not p_scroll then update kv_villages set tax = greatest(0, tax - 5) where id = v.id; end if;');
  d := replace(d, 'res := ''Imposto −5. Os agricultores comemoram (+8).''', 'res := case when p_scroll then ''Os agricultores comemoram (+8), e o imposto continua igual.'' else ''Imposto −5. Os agricultores comemoram (+8).'' end');
  d := replace(d, 'update kv_residents set mood = mood - 10 where village_id = v.id and status = ''morador'' and clan_id = (d->>''rival'')::int; res := ''Um clã comemora (+8), o rival se revolta (−10).''',
    'if not p_scroll then update kv_residents set mood = mood - 10 where village_id = v.id and status = ''morador'' and clan_id = (d->>''rival'')::int; end if; res := case when p_scroll then ''O clã comemora (+8) e o rival nem ficou sabendo.'' else ''Um clã comemora (+8), o rival se revolta (−10).'' end');
  d := replace(d, 'array_remove(traits, ''ambicioso'') || ''leal''', 'array_append(array_remove(array_remove(traits, ''ambicioso''), ''leal''), ''leal'')'); -- antes dava erro sempre
  d := replace(d, '''— atendido.''', 'case when p_scroll then ''— atendido com um pergaminho.'' else ''— atendido.'' end');
  if (length(d) - length(replace(d, 'not p_scroll', ''))) / length('not p_scroll') <> 9 then raise exception 'kv_council_answer: % trocas', (length(d) - length(replace(d, 'not p_scroll', ''))) / length('not p_scroll'); end if;
  drop function kv_council_answer(bigint, boolean); execute d;

  -- vila nova já começa com 3 estudantes prontos para a formatura: a primeira equipe
  d := pg_get_functiondef('kv_found(text, text, text, text, bigint, text)'::regprocedure); o := d;
  d := replace(d, 'update kv_residents set role = ''civil'' where village_id = v and not is_kage;', 'update kv_residents set role = ''civil'' where village_id = v and not is_kage;
  for i in 1..3 loop
    kid := kv_new_stranger(v, ''morador'', 13 + random() * 2, case when random() < 0.5 then kv_random_clan() else null end, case when i = 2 then ''F'' else ''M'' end);
    update kv_residents set role = ''ninja'', job = null, rank = -1, student_since = now() - interval ''1 day'', char_id = null, image = null where id = kid;
  end loop;');
  if d = o then raise exception 'kv_found não mudou'; end if; execute d;
end $do$;

-- ───────── permissões ─────────
revoke all on function kv_room(uuid), kv_need_room(uuid), kv_rush_cost(timestamptz), kv_pay_scrolls(uuid, int) from public, anon, authenticated;
revoke all on function kv_build_now(text), kv_mission_now(bigint), kv_team_save(bigint, bigint, bigint[]), kv_send_mission(text, bigint), kv_council_answer(bigint, boolean, boolean), kv_traveler(bigint, boolean), kv_traveler_all(), kv_summon(),
  kv_found(text, text, text, text, bigint, text) from public, anon;
grant execute on function kv_build_now(text), kv_mission_now(bigint), kv_team_save(bigint, bigint, bigint[]), kv_send_mission(text, bigint), kv_council_answer(bigint, boolean, boolean), kv_traveler(bigint, boolean), kv_traveler_all(), kv_summon(),
  kv_found(text, text, text, text, bigint, text) to authenticated;
