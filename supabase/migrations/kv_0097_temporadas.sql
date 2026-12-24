-- Temporada 0 (playtest) e virada para a Temporada 1: em 01/01/2027, à meia-noite de Brasília, o jogo recomeça do zero.
-- Ficam: a conta, o nome da vila guardado, a logo, a aparência do Kage, 1 morador genérico escolhido, os títulos e os cosméticos de quem terminou no topo.
-- Antes de zerar, tudo é copiado para o esquema kv_temporada0.
set local lock_timeout = '4s';

-- 1. tabelas
create table if not exists kv_keep (owner uuid primary key references auth.users on delete cascade, resident_id bigint not null, at timestamptz not null default now());
create table if not exists kv_awards (owner uuid not null references auth.users on delete cascade, season int not null, cat text not null, place int not null check (place between 1 and 3), value numeric not null default 0, village text not null, at timestamptz not null default now(), primary key (owner, season, cat));
create table if not exists kv_cos (owner uuid primary key references auth.users on delete cascade, data jsonb not null default '{}');
create table if not exists kv_legacy (owner uuid primary key references auth.users on delete cascade, season int not null, data jsonb not null, keep jsonb, photos jsonb not null default '[]', logo text, used_at timestamptz);
do $$ declare t text; begin foreach t in array array['kv_keep', 'kv_awards', 'kv_cos', 'kv_legacy'] loop
  execute format('alter table %I enable row level security', t); execute format('revoke all on %I from public, anon, authenticated', t); end loop; end $$;
alter table kv_rank_cache add column if not exists prizes jsonb, add column if not exists prizes_at timestamptz not null default '-infinity';

insert into kv_config(key, value) values ('temporada', 0), ('temporada_fim', extract(epoch from timestamptz '2027-01-01 00:00:00-03')) on conflict (key) do update set value = excluded.value;
update kv_seasons set id = 0, ends_at = '2027-01-01 00:00:00-03' where id = 1 and not closed;

-- a Temporada 0 não fecha pela regra comum (que zeraria o prestígio antes da hora): quem fecha é a virada
do $mig$ declare src text; n int; r record; begin
  for r in select * from (values
    ('kv_push_kind', $a$when k = 'exame' then 'exame'$a$, $b$when k in ('exame', 'temporada') then 'exame'$b$),
    ('kv_close_season', $a$where not closed and ends_at <= now()$a$, $b$where not closed and id > 0 and ends_at <= now()$b$),
    ('kv_state', $a$'username', kv_username(v.id), 'professor_id'$a$, $b$'username', kv_username(v.id), 'cos', (select data from kv_cos where owner = v.owner), 'keep', (select resident_id from kv_keep where owner = v.owner), 'professor_id'$b$),
    ('kv_found', $a$  select id into rid from kv_regions where country = p_country and kind = 'campo'$a$, $b$  if exists (select 1 from kv_legacy where lower(data->>'name') = lower(trim(p_name)) and owner <> auth.uid() and used_at is null) then raise exception 'Esse nome está guardado para quem jogou a Temporada 0. Escolha outro.'; end if;
  select id into rid from kv_regions where country = p_country and kind = 'campo'$b$),
    ('kv_found', $a$coalesce(p_invite, '')), '') is not null and prev.id is null then$a$, $b$coalesce(p_invite, '')), '') is not null and prev.id is null and not exists (select 1 from kv_legacy where owner = auth.uid()) then$b$),
    ('kv_found', $a$  return jsonb_build_object('id', v);$a$, $b$  perform kv_legacy_apply(v);
  return jsonb_build_object('id', v);$b$)
  ) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes', r.fn, n; end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

-- 2. cosméticos: vão junto com a logo, então aparecem em todas as telas
create or replace function kv_flag(x kv_villages) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', x.id, 'crest', x.crest, 'color', x.color, 'art_at', x.art_at) || coalesce((select jsonb_build_object('cos', c.data) from kv_cos c where c.owner = x.owner), '{}') $$;

-- 3. prêmios: os 3 primeiros de cada ranking. Empate divide a posição. Mortes e desertores não contam.
create or replace function kv_awards_calc(d jsonb) returns table(owner uuid, vid uuid, village text, cat text, place int, value numeric) language sql stable set search_path to 'public' as $$
  with v as (select x, (x->>'id')::uuid id from jsonb_array_elements(d->'villages') x),
  n as (select v.id, c.cat, c.n from v, lateral (values ('prestigio', (x->>'prestige')::numeric), ('aprovacao', (x->>'approval')::numeric), ('moradores', (x->>'pop')::numeric), ('ryo', (x->>'ryo')::numeric), ('nascimentos', (x->>'births')::numeric),
      ('fortes', (x->>'strong')::numeric), ('kage', (x->>'kage_pw')::numeric), ('chunins', (x->>'chunin')::numeric), ('jounins', (x->>'jonin')::numeric), ('missoes', (select sum((m.value->>0)::numeric) from jsonb_each(x->'missions') m)), ('expedicoes', (x->'exped'->>0)::numeric),
      ('negocios', (select sum(e.value::numeric) from jsonb_each_text(x->'deals') e)), ('clas', (x->>'clans')::numeric), ('anime', (x->>'anime')::numeric), ('lendarios', (x->>'legends')::numeric)) c(cat, n)),
  p as (select id, 'puros' cat, max((q->>'purity')::numeric) n, row_number() over (order by min(o)) pos from jsonb_array_elements(d->'pure') with ordinality z(q, o), lateral (select (q->>'v')::uuid id) i group by id),
  l as (select vid id, 'linhagens' cat, max(m) n, rank() over (order by max(m) desc) pos from (select r.village_id vid, round(avg(kv_power(r))) m from kv_residents r join v on v.id = r.village_id where r.status = 'morador' and r.clan_id is not null group by r.village_id, r.clan_id having count(*) >= 2) z group by vid),
  a as (select y.id, 'aliancas' cat, g.t::numeric n, g.pos from (select al.id, t.t, rank() over (order by t.t desc, s.p desc) pos from kv_alliances al, lateral (select count(*) t from kv_regions where owner_alliance = al.id) t, lateral (select coalesce(sum(prestige), 0) p from kv_villages where alliance_id = al.id and not master) s) g join kv_villages y on y.alliance_id = g.id where g.t > 0),
  t as (select id, cat, n, rank() over (partition by cat order by n desc) pos from n where n > 0 union all select * from p union all select * from l union all select * from a)
  select y.owner, y.id, y.name, t.cat, t.pos::int, t.n from t join kv_villages y on y.id = t.id where t.pos <= 3 and not y.master and y.status = 'ativa' $$;

-- quem está ganhando o quê agora. A conta serve para todos e é refeita no máximo a cada 5 minutos
create or replace function kv_prizes() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c kv_rank_cache;
begin
  select * into c from kv_rank_cache;
  if c.prizes is not null and c.prizes_at > now() - interval '5 minutes' then return c.prizes; end if;
  if c.prizes is not null and not pg_try_advisory_xact_lock(hashtext('kv_prizes')) then return c.prizes; end if;
  if c.data is null or c.at < now() - interval '5 minutes' then c.data := kv_rank_build(); c.at := now(); end if;
  select coalesce(jsonb_agg(to_jsonb(z)), '[]') into c.prizes from kv_awards_calc(c.data) z;
  insert into kv_rank_cache(one, at, data, prizes, prizes_at) values (true, c.at, c.data, c.prizes, now()) on conflict (one) do update set at = excluded.at, data = excluded.data, prizes = excluded.prizes, prizes_at = excluded.prizes_at;
  return c.prizes;
end $$;

-- 4. quem fica: 1 morador genérico (nem do anime, nem lendário, nem o Kage)
create or replace function kv_keep_ok(r kv_residents, p_v uuid) returns boolean language sql immutable as $$
  select r.status = 'morador' and r.char_id is null and not r.is_legend and not r.is_kage and (r.village_id = p_v and r.loan_from is null and r.captive_from is null or r.loan_from is not distinct from p_v and p_v is not null) $$;
create or replace function kv_keep_pick(p_v uuid, p_owner uuid) returns bigint language sql stable set search_path to 'public' as $$
  select coalesce((select r.id from kv_keep k join kv_residents r on r.id = k.resident_id where k.owner = p_owner and kv_keep_ok(r, p_v)),
    (select r.id from kv_residents r where r.village_id = p_v and kv_keep_ok(r, p_v) order by kv_power(r) desc, r.id limit 1)) $$;
create or replace function kv_set_keep(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  if kv_cfg('temporada') <> 0 then raise exception 'A Temporada 1 já começou.'; end if;
  if p_id is null then delete from kv_keep where owner = v.owner; return; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id;
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.is_kage then raise exception 'O Kage é você: ele já volta na Temporada 1. Escolha outra pessoa.'; end if;
  if not kv_keep_ok(r, v.id) then raise exception 'Só moradores genéricos da sua vila podem ficar: personagens do anime, lendários e quem está emprestado não valem.'; end if;
  insert into kv_keep(owner, resident_id) values (v.owner, p_id) on conflict (owner) do update set resident_id = excluded.resident_id, at = now();
end $$;

-- 5. o que cada jogador vê: temporada, escolha, prêmios que tem, que está ganhando e o que ficou guardado
create or replace function kv_temporada() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); v kv_villages; l kv_legacy; k bigint; n int := kv_cfg('temporada')::int;
begin
  if me is null then raise exception 'Entre na sua conta.'; end if;
  select * into v from kv_villages where owner = me and status = 'ativa';
  if v.id is not null and n = 0 then select resident_id into k from kv_keep where owner = me; end if;
  if v.id is null then select * into l from kv_legacy where owner = me and used_at is null; end if;
  return jsonb_build_object('n', n, 'fim', case when n = 0 then to_timestamp(kv_cfg('temporada_fim')) end,
    'keep', (select r.id from kv_residents r where r.id = k and kv_keep_ok(r, v.id)), 'perdeu', k is not null and not exists (select 1 from kv_residents r where r.id = k and kv_keep_ok(r, v.id)),
    'auto', case when v.id is not null and n = 0 then kv_keep_pick(v.id, null) end,
    'agora', case when v.id is not null and n = 0 and not v.master then (select coalesce(jsonb_agg(jsonb_build_object('cat', x->>'cat', 'place', (x->>'place')::int, 'value', (x->>'value')::numeric)), '[]') from jsonb_array_elements(kv_prizes()) x where x->>'vid' = v.id::text) else '[]' end,
    'premios', (select coalesce(jsonb_agg(jsonb_build_object('s', season, 'cat', cat, 'place', place, 'value', value, 'village', village) order by place, cat), '[]') from kv_awards where owner = me),
    'cos', (select data from kv_cos where owner = me),
    'legado', case when l.owner is not null then l.data || jsonb_build_object('logo', l.logo, 'keep', case when l.keep is not null then jsonb_build_object('id', (l.keep->>'id')::bigint, 'name', l.keep->>'name', 'sex', l.keep->>'sex', 'rank', (l.keep->>'rank')::int, 'power', (l.keep->>'power')::int, 'age', floor((l.keep->>'age')::numeric), 'kekkei', l.keep->>'kekkei',
      'clan', (select name from kv_clans where id = (l.keep->>'clan_id')::int), 'photo', (select x->>'photo' from jsonb_array_elements(l.photos) x order by (x->>'fase')::int desc limit 1)) end) end);
end $$;

-- t = título, m = moldura (dos 3 primeiros), f = fundo (só do 1º lugar). Guarda [temporada, categoria, posição]
create or replace function kv_set_cos(p_kind text, p_season int, p_cat text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a kv_awards; d jsonb;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if p_kind is null or p_kind not in ('t', 'm', 'f') then raise exception 'Cosmético inválido.'; end if;
  if p_cat is not null then
    select * into a from kv_awards where owner = auth.uid() and season = p_season and cat = p_cat;
    if a.owner is null then raise exception 'Você não tem esse prêmio.'; end if;
    if p_kind = 'f' and a.place > 1 then raise exception 'O fundo é só de quem ficou em 1º lugar.'; end if;
  end if;
  insert into kv_cos(owner, data) values (auth.uid(), case when p_cat is null then '{}'::jsonb else jsonb_build_object(p_kind, jsonb_build_array(a.season, a.cat, a.place)) end)
    on conflict (owner) do update set data = (kv_cos.data - p_kind) || excluded.data returning data into d;
  return d;
end $$;

-- 6. a virada: copia tudo, entrega os prêmios, guarda o que fica e zera o resto
create or replace function kv_season_reset() returns text language plpgsql security definer set search_path to 'public' as $$
declare v record; r kv_residents; k bigint; t text; wipe text; ordem text[] := array['prestigio','fortes','kage','ryo','missoes','chunins','jounins','puros','linhagens','expedicoes','negocios','clas','lendarios','anime','nascimentos','moradores','aprovacao','aliancas'];
  fica text[] := array['kv_characters','kv_clans','kv_clan_art','kv_codes','kv_config','kv_essences','kv_invites','kv_jutsu','kv_legends','kv_names','kv_npc_villages','kv_profiles','kv_push_keys','kv_push_subs','kv_recipes','kv_referrals','kv_regions','kv_beasts','kv_bet_pot','kv_rank_cache','kv_seasons','kv_villages','kv_legacy','kv_awards','kv_cos'];
begin
  if kv_cfg('temporada') <> 0 or now() < to_timestamp(kv_cfg('temporada_fim')) then return 'ainda não'; end if;
  set local lock_timeout = '15s'; set local statement_timeout = '110s';
  lock table kv_villages, kv_residents in access exclusive mode;

  create schema if not exists kv_temporada0; revoke all on schema kv_temporada0 from public, anon, authenticated;
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'kv\_%' and tablename <> 'kv_push_keys' loop execute format('create table kv_temporada0.%I as table public.%I', t, t); end loop;

  insert into kv_awards(owner, season, cat, place, value, village) select z.owner, 0, z.cat, z.place, z.value, z.village from kv_awards_calc(kv_rank_build()) z on conflict do nothing;
  insert into kv_cos(owner, data) select owner, jsonb_strip_nulls(jsonb_build_object('t', x[1], 'm', x[1], 'f', f[1])) from (
      select owner, array_agg(jsonb_build_array(season, cat, place) order by place, array_position(ordem, cat)) x, array_agg(jsonb_build_array(season, cat, place) order by array_position(ordem, cat)) filter (where place = 1) f from kv_awards where season = 0 group by owner) z on conflict (owner) do nothing;

  for v in select distinct on (owner) * from kv_villages order by owner, (status = 'ativa') desc, created_at desc loop   -- quem perdeu a vila num golpe e ainda não refundou também leva o que é dele
    k := kv_keep_pick(v.id, v.owner); r := null; select * into r from kv_residents where id = k;
    insert into kv_legacy(owner, season, data, keep, photos, logo)
    select v.owner, 0, jsonb_build_object('vid', v.id, 'name', v.name, 'country', v.country, 'crest', v.crest, 'color', v.color, 'art_at', v.art_at, 'master', v.master, 'kage', g.name, 'sex', g.sex, 'look', g.look),
      case when r.id is not null then to_jsonb(r) || jsonb_build_object('power', round(kv_power(r)), 'age', kv_age(r.born_at)) end,
      (select coalesce(jsonb_agg(jsonb_build_object('fase', fase, 'photo', photo, 'big', big) order by fase), '[]') from kv_resident_art where resident_id = r.id), (select logo from kv_village_art where village_id = v.id)
    from (select 1) um left join lateral (select name, sex, look from kv_residents where village_id = v.id and is_kage and status = 'morador' limit 1) g on true
    on conflict (owner) do update set season = excluded.season, data = excluded.data, keep = excluded.keep, photos = excluded.photos, logo = excluded.logo, used_at = null;
  end loop;

  update kv_seasons set closed = true, podium = (select coalesce(jsonb_agg(jsonb_build_object('pos', place, 'name', village, 'prestige', value) order by place), '[]') from kv_awards where season = 0 and cat = 'prestigio') where id = 0;
  select string_agg(format('public.%I', tablename), ', ') into wipe from pg_tables where schemaname = 'public' and tablename like 'kv\_%' and tablename <> all(fica);
  execute 'truncate table ' || wipe;   -- sem reiniciar a numeração: os aparelhos guardam o último aviso visto
  delete from kv_villages;

  -- mundo como no começo
  update kv_regions set owner_alliance = null, kind = case when kind in ('vila', 'ruina_vila') then 'campo' else kind end, name = case when kind in ('vila', 'ruina_vila') then (array['Planície','Vale','Colina','Campo','Várzea','Encosta'])[1 + (x * 5 + y * 3) % 6] || ' ' || chr(65 + x) || (y + 1) else name end
    where kind in ('vila', 'ruina_vila') or owner_alliance is not null;
  update kv_beasts set won_at = null, unleashed_until = null, ready_at = null, host_until = null, bond0 = 0;
  update kv_legends set status = 'disponivel', resident_id = null, next_event_at = now();
  update kv_npc_villages set stock = (select jsonb_object_agg(key, value::numeric * 3) from jsonb_each_text(sells)), shown = '{}', purse = 600, purse_at = now(), last_tick = now();
  update kv_npc_villages set shown = stock where shop;
  update kv_bet_pot set ryo = 0; update kv_rank_cache set data = null, prizes = null, at = '-infinity', prizes_at = '-infinity'; update kv_codes set active = false;
  -- clãs de mutação: ficam só os do sangue de quem ficou
  delete from kv_clans c where custom and not exists (select 1 from kv_legacy l where l.used_at is null and c.id in ((l.keep->>'clan_id')::int, (l.keep->>'clan2_id')::int));

  insert into kv_seasons(id, starts_at, ends_at) values (1, now(), now() + interval '90 days'); perform setval('kv_seasons_id_seq', 1);
  update kv_config set value = 1 where key = 'temporada'; delete from kv_config where key = 'temporada_fim';
  perform kv_feed_add('temporada', 'A Temporada 1 começou! Todas as vilas recomeçam do zero. Quem terminou a Temporada 0 no topo carrega títulos e cosméticos para sempre.', null);
  begin perform cron.unschedule(x) from unnest(array['kv_temporada_vespera', 'kv_temporada_dia', 'kv_temporada_hora', 'kv_temporada_vira']) x; exception when others then raise warning 'relógio da temporada: %', sqlerrm; end;
  return format('Temporada 1 aberta: %s vilas guardadas, %s prêmios', (select count(*) from kv_legacy where used_at is null), (select count(*) from kv_awards where season = 0));
end $$;

-- a cláusula "parent" aponta para clãs que podem sair na virada
alter table kv_clans drop constraint if exists kv_clans_parent_a_fkey, drop constraint if exists kv_clans_parent_b_fkey, drop constraint if exists kv_clans_rival_id_fkey;
alter table kv_clans add constraint kv_clans_parent_a_fkey foreign key (parent_a) references kv_clans on delete set null, add constraint kv_clans_parent_b_fkey foreign key (parent_b) references kv_clans on delete set null, add constraint kv_clans_rival_id_fkey foreign key (rival_id) references kv_clans on delete set null;

-- 7. a vila nova recebe o que ficou guardado
create or replace function kv_legacy_apply(p_v uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages; l kv_legacy; r kv_residents; o kv_residents;
begin
  select * into v from kv_villages where id = p_v; select * into l from kv_legacy where owner = v.owner and used_at is null for update;
  if l.owner is null then return; end if;
  update kv_villages set crest = nullif(l.data->'crest', 'null'), color = l.data->>'color', art_at = case when l.logo is not null then (l.data->>'art_at')::timestamptz end where id = p_v;
  if l.logo is not null then insert into kv_village_art(village_id, logo) values (p_v, l.logo) on conflict (village_id) do update set logo = excluded.logo; end if;
  update kv_residents set look = l.data->'look' where village_id = p_v and is_kage and sex = l.data->>'sex' and jsonb_typeof(l.data->'look') = 'object';
  if l.keep is not null then
    o := jsonb_populate_record(null::kv_residents, l.keep - '{jin,gear}'::text[]); r := o;
    -- a pessoa volta com a idade que tinha na virada, solteira, sem cargo e com tudo o que aprendeu
    r.village_id := p_v; r.status := 'morador'; r.born_at := now() - kv_age_span((l.keep->>'age')::float8); r.arrived_at := now(); r.father_id := null; r.mother_id := null; r.spouse_id := null; r.busy_until := null; r.injured_until := null; r.rest_until := null; r.pregnant_until := null; r.pregnant_by := null;
    r.children := 0; r.generation := 1; r.job := null; r.defender := false; r.anbu := false; r.medic := false; r.loan_from := null; r.loan_until := null; r.captive_from := null; r.captive_until := null; r.ransom := null; r.station_id := null; r.station_from := null; r.station_job := null; r.guard_from := null; r.forbidden := null;
    r.gear := null; r.jin := null; r.happiness := 80; r.mood := 0; r.fav_by := p_v; if r.student_since is not null then r.student_since := now(); end if;
    if not exists (select 1 from kv_clans where id = r.clan_id) then r.clan_id := null; end if; if not exists (select 1 from kv_clans where id = r.clan2_id) then r.clan2_id := null; end if;
    insert into kv_residents select r.*;
    -- os gatilhos de quem chega sorteiam pureza e somam genes: devolve os números de antes
    update kv_residents set purity = o.purity where id = o.id and purity is distinct from o.purity;
    update kv_residents set iv = o.iv, atk = o.atk, def = o.def, chakra = o.chakra, intel = o.intel, speed = o.speed, charisma = o.charisma, spec = o.spec, tier = o.tier, blood = o.blood, form = o.form, base = o.base where id = o.id;
    insert into kv_resident_art(resident_id, fase, photo, big) select o.id, (x->>'fase')::smallint, x->>'photo', x->>'big' from jsonb_array_elements(l.photos) x;
    perform kv_log_add(p_v, 'chegada', format('%s veio da Temporada 0 com você, com toda a força que tinha.', o.name));
  end if;
  update kv_clans set founder_village = p_v where custom and founder_owner = v.owner and founder_village is null;
  update kv_legacy set used_at = now(), photos = '[]', logo = null where owner = v.owner;
  if (l.data->>'master')::boolean then perform kv_master_setup(p_v); end if;
end $$;

-- 8. avisos: na véspera à noite, no dia e uma hora antes
create or replace function kv_season_warn() returns void language plpgsql security definer set search_path to 'public' as $$
declare f timestamptz; h int;
begin
  if kv_cfg('temporada') <> 0 then return; end if;
  f := to_timestamp(kv_cfg('temporada_fim')); if f <= now() then return; end if;
  h := greatest(1, round(extract(epoch from f - now()) / 3600));
  insert into kv_log(village_id, kind, text) select v.id, 'temporada', format('%s para a Temporada 1: à meia-noite de 1º de janeiro o jogo recomeça do zero. %s', case when h = 1 then 'Falta 1 hora' else format('Faltam %s horas', h) end, coalesce((select format('%s fica com você.', r.name) from kv_keep k join kv_residents r on r.id = k.resident_id where k.owner = v.owner and kv_keep_ok(r, v.id)), 'Você ainda não escolheu quem fica: abra Moradores.'))
    from kv_villages v where v.status = 'ativa';
end $$;

revoke all on function kv_awards_calc(jsonb), kv_prizes(), kv_keep_ok(kv_residents, uuid), kv_keep_pick(uuid, uuid), kv_set_keep(bigint), kv_temporada(), kv_set_cos(text, int, text), kv_season_reset(), kv_legacy_apply(uuid), kv_season_warn() from public, anon, authenticated;
grant execute on function kv_set_keep(bigint), kv_temporada(), kv_set_cos(text, int, text) to authenticated;

-- 9. relógio (GMT): 30/12 às 21h, 31/12 às 12h e às 23h de Brasília avisam; 01/01 das 03:00 às 03:59 vira (tenta de novo a cada minuto se algo travar)
do $$ begin if to_regnamespace('cron') is not null then
  perform cron.schedule('kv_temporada_vespera', '0 0 31 12 *', 'select public.kv_season_warn()');
  perform cron.schedule('kv_temporada_dia', '0 15 31 12 *', 'select public.kv_season_warn()');
  perform cron.schedule('kv_temporada_hora', '0 2 1 1 *', 'select public.kv_season_warn()');
  perform cron.schedule('kv_temporada_vira', '* 3 1 1 *', 'select public.kv_season_reset()');
end if; end $$;

insert into kv_log(village_id, kind, text) select id, 'temporada', 'Estamos na Temporada 0, o playtest. À meia-noite de 1º de janeiro começa a Temporada 1 e o jogo recomeça do zero. Escolha em Moradores 1 morador genérico para ficar com você. Os 3 primeiros de cada ranking levam títulos e cosméticos.' from kv_villages where status = 'ativa';
select kv_feed_add('temporada', 'A Temporada 1 começa à meia-noite de 1º de janeiro. Até lá, os 3 primeiros de cada ranking disputam títulos e cosméticos exclusivos da Temporada 0.', null);
