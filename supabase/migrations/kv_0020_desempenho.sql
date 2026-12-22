-- KageVillage 0020: desempenho e personagens que ninguém pode ter
-- 1) humor/felicidade ganhavam casas decimais a cada atualização (chegaram a 16 mil dígitos por morador)
alter table kv_residents
  alter column mood type numeric(10,4) using round(mood, 4),
  alter column happiness type numeric(7,4) using round(happiness, 4),
  alter column rep_xp type numeric(10,4) using round(rep_xp, 4),
  alter column teach_xp type numeric(10,4) using round(teach_xp, 4),
  alter column trained type numeric(12,6) using round(trained, 6);
alter table kv_villages
  alter column food type numeric(20,6) using round(food, 6),
  alter column wood type numeric(20,6) using round(wood, 6),
  alter column stone type numeric(20,6) using round(stone, 6),
  alter column ryo type numeric(20,6) using round(ryo, 6),
  alter column approval type numeric(6,2) using round(approval, 2);
alter table kv_auto_sell alter column pending type numeric(20,6) using round(pending, 6);
alter table kv_npc_villages alter column purse type numeric(20,4) using round(purse, 4);

-- 2) bestas com cauda e animais de invocação não são moradores
alter table kv_characters add column if not exists blocked text;
update kv_characters set blocked = 'bijuu' where id in (57877);
update kv_characters set blocked = 'invocacao' where id in (40689, 26933, 78095, 48839, 30924, 24486, 24487, 34172, 22881, 23569, 34075, 70989, 34114, 34115);

do $do$
declare f text; d text; a text := 'where not k.is_legend';
begin
  foreach f in array array['kv_new_stranger', 'kv_known_resident'] loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'âncora em %', f; end if;
    execute replace(d, a, a || ' and k.blocked is null');
  end loop;
end $do$;

-- 3) o exame só avança quando chegou a hora, e um processo por vez, sempre travando as vilas na mesma ordem
create or replace function kv_exam_advance() returns void language plpgsql set search_path = public as $$
declare e kv_exams; p int; a int;
begin
  if exists (select 1 from kv_exams where not resolved) and not exists (select 1 from kv_exams x where not x.resolved and
      (x.phase > x.applied and x.starts[x.phase] + make_interval(mins => x.mins[x.phase]) <= now() or x.phase <= x.applied and x.phase < 4 and x.starts[x.phase + 1] <= now())) then return; end if;
  if not pg_try_advisory_xact_lock(814001) then return; end if;
  perform 1 from kv_villages where id in (select t.village_id from kv_exam_teams t join kv_exams x on x.id = t.exam_id where not x.resolved) order by id for update;
  for e in select * from kv_exams where not resolved order by id loop
    for i in 1..8 loop
      p := e.phase; a := e.applied;
      if p > a then exit when e.starts[p] + make_interval(mins => e.mins[p]) > now(); perform kv_exam_apply(e.id);
      else exit when p >= 4 or e.starts[p + 1] > now(); perform kv_exam_step(e.id); end if;
      select * into e from kv_exams where id = e.id;
      exit when e.resolved or e.phase = p and e.applied = a;
    end loop;
  end loop;
  perform kv_exam_current();
end $$;

-- os golpes seguem com 10 s de folga: o cache mais o intervalo entre duas leituras da tela
do $do$ declare d text; a text := 'interval ''5 seconds'''; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_exam_json' and pronamespace = 'public'::regnamespace;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'âncora em kv_exam_json'; end if;
  execute replace(d, a, 'interval ''10 seconds''');
end $do$;

-- a transmissão é igual para todo mundo: monta uma vez a cada 3 s e serve pronta
create unlogged table if not exists kv_exam_cache (exam_id int primary key references kv_exams(id) on delete cascade, at timestamptz not null, phase int, applied int, j jsonb not null);
alter table kv_exam_cache enable row level security;

create or replace function kv_exam_cached(p_id int) returns jsonb language plpgsql set search_path = public as $$
declare e kv_exams; c kv_exam_cache; r jsonb; ttl interval;
begin
  select id, phase, applied, resolved into e.id, e.phase, e.applied, e.resolved from kv_exams where id = p_id;
  if e.id is null then return null; end if;
  select * into c from kv_exam_cache where exam_id = p_id;
  ttl := case when e.resolved then interval '1 day' when e.phase > e.applied then interval '3 seconds' else interval '5 seconds' end;
  if c.exam_id is not null and c.phase = e.phase and c.applied = e.applied and c.at > now() - ttl then return c.j; end if;
  -- alguém já está montando: serve a versão de instantes atrás
  if not pg_try_advisory_xact_lock(814002, p_id) and c.exam_id is not null and c.phase = e.phase and c.applied = e.applied then return c.j; end if;
  select * into e from kv_exams where id = p_id;
  r := kv_exam_json(e);
  insert into kv_exam_cache(exam_id, at, phase, applied, j) values (p_id, now(), e.phase, e.applied, r)
    on conflict (exam_id) do update set at = excluded.at, phase = excluded.phase, applied = excluded.applied, j = excluded.j;
  return r;
end $$;

drop function if exists kv_exam();
create or replace function kv_exam(p_light boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare v uuid; eid int; lid int; r jsonb;
begin
  select id into v from kv_villages where owner = auth.uid() and status = 'ativa';
  if v is null then raise exception 'Você ainda não tem uma vila.'; end if;
  perform kv_exam_advance();
  select id into eid from kv_exams where not resolved order by ends_at limit 1;
  select id into lid from kv_exams where resolved and exists (select 1 from kv_exam_ninjas where exam_id = kv_exams.id) order by id desc limit 1;
  r := jsonb_build_object('now', now(), 'torre', kv_torre(v), 'me', v, 'current', kv_exam_cached(eid), 'last_id', lid,
    'mine', (select coalesce(jsonb_agg(team_id), '[]') from kv_exam_teams where exam_id = eid and village_id = v));
  -- o exame anterior não muda: na transmissão ao vivo a tela não precisa recebê-lo de novo
  if p_light is not true then r := r || jsonb_build_object('last', kv_exam_cached(lid)); end if;
  return r;
end $$;

create or replace function kv_exam_cache_clear() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from kv_exam_cache where exam_id = coalesce(new.exam_id, old.exam_id); return null;
end $$;
drop trigger if exists kv_exam_cache_clear on kv_exam_teams;
create trigger kv_exam_cache_clear after insert or delete on kv_exam_teams for each row execute function kv_exam_cache_clear();

-- 4) atualização geral: não espera nem repete vila que o próprio jogador acabou de atualizar
create or replace function kv_tick_all() returns int language plpgsql security definer set search_path = public as $$
declare v record; n int := 0;
begin
  for v in select id from kv_villages where status = 'ativa' and last_tick < now() - interval '2 minutes' order by id loop
    perform 1 from kv_villages where id = v.id for update skip locked;
    if found then perform kv_process(v.id); n := n + 1; end if;
  end loop;
  return n;
end $$;

create index if not exists kv_residents_father on kv_residents(father_id) where father_id is not null;
create index if not exists kv_residents_mother on kv_residents(mother_id) where mother_id is not null;
create index if not exists kv_residents_spouse on kv_residents(spouse_id) where spouse_id is not null;
create index if not exists kv_residents_char on kv_residents(char_id) where char_id is not null;
create index if not exists kv_log_village on kv_log(village_id, id desc);

revoke all on function kv_exam_cached(int), kv_exam_cache_clear(), kv_exam_advance(), kv_tick_all(), kv_exam(boolean) from public, anon, authenticated;
grant execute on function kv_exam(boolean) to authenticated;

-- o exame anda sozinho a cada minuto, fora da atualização geral
do $do$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('kv_exame') where exists (select 1 from cron.job where jobname = 'kv_exame');
    perform cron.schedule('kv_exame', '* * * * *', 'select public.kv_exam_advance()');
  end if;
end $do$;
notify pgrst, 'reload schema';
