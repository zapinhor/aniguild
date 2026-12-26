-- Raid ao vivo: uma batalha só, com todas as vilas batendo no chefe ao mesmo tempo, por 2 horas.
--   1 hora antes abre a sala de espera. Cada vila entra com até 15 jounins. A cada minuto todos batem sozinhos e o chefe revida.
--   Cada ninja leva até 4 jutsus. Clicar num jutsu soma um golpe, e cada um tem a sua recarga, conferida aqui.
--   Raids às 22h de São Paulo, dia sim, dia não, fora dos dias de Exame Chunin. Nenhum raid tinha aberto no formato antigo.
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin if n <> 1 then raise exception '%: esperava 1 trecho, achei %', p_fn, n; end if; execute replace(d, p_de, p_para); end $$;

drop function if exists kv_raid_send(bigint[], text); drop function if exists kv_raid_bonus(text, bigint[]); drop function if exists kv_raid_fit(); drop table if exists kv_raid_groups;
alter table kv_raids add column if not exists round_at timestamptz, add column if not exists foe jsonb, add column if not exists told boolean not null default false;
alter table kv_raid_shares add column if not exists stance text not null default 'firme', add column if not exists recent jsonb not null default '[]';
alter table kv_villages add column if not exists raid_auto text;   -- postura de quem entra sozinho; nulo = não entra
create table if not exists kv_raid_fighters(raid_id bigint not null references kv_raids(id) on delete cascade, resident_id bigint not null, village_id uuid not null, name text not null, pow numeric not null, hp numeric not null default 100, dmg numeric not null default 0,
  mv jsonb not null default '[]', cds jsonb not null default '{}', st text not null default 'luta', fate text, rounds int not null default 0, entries int not null default 1, primary key (raid_id, resident_id));   -- st: luta, caiu, saiu, voltou
create index if not exists kv_raid_fighters_vila on kv_raid_fighters(raid_id, village_id);
create table if not exists kv_loadouts(resident_id bigint primary key, moves text[] not null);   -- os até 4 jutsus que o jogador escolheu
alter table kv_raid_fighters enable row level security; alter table kv_loadouts enable row level security;

create or replace function kv_raid_stances() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "cauteloso": {"name": "Cauteloso", "dmg": 0.8, "risk": 0.65, "d": "Bate e recua. Menos dano, aguenta mais tempo e ninguém morre."},
  "firme": {"name": "Firme", "dmg": 1, "risk": 1, "d": "O equilíbrio entre bater e se proteger."},
  "total": {"name": "Tudo ou nada", "dmg": 1.3, "risk": 1.5, "d": "Muito mais dano, mas cai rápido, e quem cai pode morrer."}
}'::jsonb $$;

-- elemento de um jutsu: o da tabela de golpes ou o que o nome diz
create or replace function kv_move_el(m text) returns text language sql stable set search_path to 'public' as $$
  select coalesce((select substr(grp, 4) from kv_jutsu where name = m and grp like 'el:%' limit 1), case
    when s ~ 'raio|chidori|raikiri|relâmpago|kirin|trov|lariat|mil pássaros' then 'raio' when s ~ 'fogo|amaterasu|explos|bomba|lava|chama|brasa|cinza|fênix|argila|ardente|incinera|flamejante|incêndio' then 'fogo'
    when s ~ 'água|gelo|tubar|dilúvio|ácid|névoa|bolha|vapor|samehada|tsunami|oceano|marinho|cachoeira|chuva' then 'água' when s ~ 'vento|poeira|tornado|tufão|corrente de ar|bashosen|vácuo|vendaval|rasenshuriken' then 'vento'
    when s ~ 'pedra|terra|barro|pântano|meteoro|lama|montanha|continente|rocha|golem|avalanche|areia|deserto|chibaku' then 'terra' end) from (select lower(m) s) z $$;

-- todos os jutsus de um ninja, com a força (p, em golpes automáticos de um minuto), a recarga em segundos (cd) e se é o que o chefe teme (w)
create or replace function kv_raid_moves(r kv_residents, p_boss text) returns jsonb language sql stable set search_path to 'public' as $$
  with t as (select r.atk, least(1.6, greatest(0.6, 5.0 * r.atk / greatest(20, r.atk * 2 + r.def + r.chakra + r.speed))) fo, coalesce((select jsonb_build_object('f', coalesce((c.poder->'k'->>'fo')::numeric, 0), 'j', coalesce((c.poder->'k'->>'ju')::numeric, 0)) from kv_clans c where c.id = (r.dote->>'c')::int), '{}') k, case kv_dote(r.dote) when 0 then 0 when 1 then 0.005 else 0.01 end lv),
  j as (select distinct on (x->>'n') x->>'n' n, coalesce((x->>'rk')::int, 1) rk, coalesce(x->>'tp', 'j') tp, coalesce((x->>'own')::boolean, false) own from jsonb_array_elements(kv_kit(r)->'jutsus') x where x->>'n' is not null order by x->>'n', (x->>'rk')::int desc nulls last)
  select coalesce(jsonb_agg(jsonb_build_object('n', n, 'rk', rk, 'tp', tp, 'cd', cd, 'w', w, 'p', round(b * case when w then 1.5 else 1 end * case tp when 'f' then t.fo * (1 + coalesce((t.k->>'f')::numeric, 0) * t.lv) else 1 + coalesce((t.k->>'j')::numeric, 0) * t.lv end, 2)) || case when own then '{"own":true}'::jsonb else '{}' end order by rk desc, w desc, n), '[]')
  from j, t, lateral (select (array[20, 30, 45, 75, 120, 180])[rk + 1] cd, (array[0.22, 0.34, 0.52, 0.85, 1.4, 2.1])[rk + 1] b, coalesce(kv_move_el(n) = kv_boss_defs()->p_boss->>'weak', false) w) q $$;
-- os 4 que ele leva: os escolhidos pelo jogador que ele ainda sabe, ou os 4 mais fortes
create or replace function kv_raid_pick(r kv_residents, p_boss text) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare t jsonb := kv_raid_moves(r, p_boss); m text[]; o jsonb;
begin
  select moves into m from kv_loadouts where resident_id = r.id;
  if m is not null then select jsonb_agg(x order by array_position(m, x->>'n')) into o from jsonb_array_elements(t) x where x->>'n' = any(m); end if;
  return coalesce(o, (select jsonb_agg(x) from (select x from jsonb_array_elements(t) x order by (x->>'p')::numeric desc, x->>'n' limit 4) z), '[]');
end $$;

-- o raid em que dá para entrar: sala de espera aberta ou luta em andamento
create or replace function kv_raid_cur() returns kv_raids language sql stable set search_path to 'public' as $$
  select r from kv_raids r where status = 1 and ends_at > now() or status = 0 and starts_at - interval '1 hour' <= now() order by id desc limit 1 $$;
-- 22h de São Paulo, com folga de 12 horas, pulando a noite do Exame Chunin
create or replace function kv_raid_when() returns timestamptz language plpgsql stable set search_path to 'public' as $$
declare d timestamptz := (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '22 hours') at time zone 'America/Sao_Paulo';
begin
  while d < now() + interval '12 hours' loop d := d + interval '1 day'; end loop;
  for i in 1..3 loop exit when not exists (select 1 from kv_exams where not resolved and starts[1] between d - interval '2 hours' and d + interval '2 hours'); d := d + interval '1 day'; end loop;
  return d;
end $$;

-- coloca os ninjas na luta: quem chama já conferiu se podem sair
create or replace function kv_raid_put(v uuid, r kv_raids, p_ids bigint[]) returns void language sql set search_path to 'public' as $$
  insert into kv_raid_fighters(raid_id, resident_id, village_id, name, pow, mv) select r.id, q.id, v, q.name, round(kv_power(q) * kv_gear(v) * case when kv_legend_bonus(v, 'ataque') then 1.2 else 1 end), kv_raid_pick(q, r.boss) from kv_residents q where q.id = any(p_ids)
  on conflict (raid_id, resident_id) do update set st = 'luta', hp = 100, fate = null, pow = excluded.pow, mv = excluded.mv, entries = kv_raid_fighters.entries + 1 $$;

create or replace function kv_raid_join(p_ids bigint[], p_stance text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids := kv_raid_cur(); n int;
begin
  if v.master then raise exception 'A vila mestre fica de fora dos raids.'; end if; if p_stance is null or not kv_raid_stances() ? p_stance then raise exception 'Escolha como o time vai lutar.'; end if;
  if r.id is null then raise exception 'Nenhum chefe apareceu agora.'; end if; p_ids := array(select distinct unnest(p_ids));
  insert into kv_raid_shares(raid_id, village_id) values (r.id, v.id) on conflict do nothing; perform 1 from kv_raid_shares where raid_id = r.id and village_id = v.id for update;
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update;
  if r.status = 1 and (select sum(dmg) from kv_raid_shares where raid_id = r.id) >= r.hp0 then raise exception 'O chefe já caiu.'; end if;
  select count(*) into n from kv_raid_fighters where raid_id = r.id and village_id = v.id and st = 'luta'; if n + cardinality(p_ids) > 15 then raise exception 'Cada vila luta com até 15 ninjas ao mesmo tempo.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and is_kage) then raise exception 'O Kage não vai com o grupo.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and rank < 2) then raise exception 'Só jounin ou acima aguenta essa luta.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and captive_from is not null) then raise exception 'Prisioneiros não lutam pela vila.'; end if;
  if exists (select 1 from kv_raid_fighters where raid_id = r.id and resident_id = any(p_ids) and entries >= 2) then raise exception 'Cada ninja entra no máximo 2 vezes no mesmo raid.'; end if;
  perform kv_take_ninjas(v.id, p_ids, 1, 15, r.ends_at, 2, 14); update kv_residents set defender = false where id = any(p_ids) and defender;
  perform kv_raid_put(v.id, r, p_ids); update kv_raid_shares set stance = p_stance where raid_id = r.id and village_id = v.id;
  return kv_raid_now(true);
end $$;
create or replace function kv_raid_order(p_stance text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids := kv_raid_cur();
begin
  if p_stance is null or not kv_raid_stances() ? p_stance then raise exception 'Escolha como o time vai lutar.'; end if; if r.id is null then raise exception 'Nenhum chefe apareceu agora.'; end if;
  update kv_raid_shares set stance = p_stance where raid_id = r.id and village_id = v.id;
end $$;
create or replace function kv_raid_leave(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids := kv_raid_cur();
begin
  if r.id is null then raise exception 'Nenhum chefe apareceu agora.'; end if; perform 1 from kv_raid_shares where raid_id = r.id and village_id = v.id for update;
  if not exists (select 1 from kv_raid_fighters where raid_id = r.id and resident_id = p_id and village_id = v.id and st = 'luta') then raise exception 'Este ninja não está na luta.'; end if;
  if r.status = 0 then delete from kv_raid_fighters where raid_id = r.id and resident_id = p_id; else update kv_raid_fighters set st = 'saiu' where raid_id = r.id and resident_id = p_id; end if;
  update kv_residents set busy_until = null, rest_until = case when r.status = 1 then greatest(coalesce(rest_until, now()), now() + interval '30 minutes') else rest_until end where id = p_id and village_id = v.id and status = 'morador';
end $$;
-- entrar sozinho em todo raid, com os mais fortes que estiverem livres
create or replace function kv_raid_auto(p_stance text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if p_stance is not null and not kv_raid_stances() ? p_stance then raise exception 'Escolha como o time vai lutar.'; end if; update kv_villages set raid_auto = p_stance where id = v.id;
end $$;

-- escolher os jutsus: vale para todos os raids. Trocar no meio da luta põe o jutsu novo em recarga
create or replace function kv_raid_kit(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); q kv_residents; b text;
begin
  select * into q from kv_residents where id = p_id and village_id = v.id and status = 'morador' and role = 'ninja'; if q.id is null then raise exception 'Ninja não encontrado.'; end if;
  select boss into b from kv_raids where status < 2 order by id desc limit 1;
  return jsonb_build_object('all', kv_raid_moves(q, b), 'on', (select jsonb_agg(x->>'n') from jsonb_array_elements(kv_raid_pick(q, b)) x), 'pow', round(kv_power(q) * kv_gear(v.id) * case when kv_legend_bonus(v.id, 'ataque') then 1.2 else 1 end));
end $$;
create or replace function kv_raid_set(p_id bigint, p_moves text[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); q kv_residents; r kv_raids; m text[] := array(select z from unnest(p_moves) with ordinality u(z, o) group by z order by min(o)); f kv_raid_fighters; n jsonb;
begin
  select * into q from kv_residents where id = p_id and village_id = v.id and status = 'morador' and role = 'ninja'; if q.id is null then raise exception 'Ninja não encontrado.'; end if;
  if cardinality(m) not between 1 and 4 then raise exception 'Escolha de 1 a 4 jutsus.'; end if;
  select * into r from kv_raids where status < 2 order by id desc limit 1;
  if exists (select 1 from unnest(m) z where not exists (select 1 from jsonb_array_elements(kv_raid_moves(q, r.boss)) x where x->>'n' = z)) then raise exception 'Este ninja não sabe esse jutsu.'; end if;
  perform 1 from kv_raid_shares where raid_id = r.id and village_id = v.id for update;
  insert into kv_loadouts values (p_id, m) on conflict (resident_id) do update set moves = excluded.moves;
  n := kv_raid_pick(q, r.boss); select * into f from kv_raid_fighters where raid_id = r.id and resident_id = p_id;
  if f.raid_id is not null then
    update kv_raid_fighters set mv = n, cds = case when r.status = 1 then cds || coalesce((select jsonb_object_agg(x->>'n', extract(epoch from now()) + (x->>'cd')::numeric) from jsonb_array_elements(n) x where not f.mv @> jsonb_build_array(jsonb_build_object('n', x->>'n'))), '{}') else cds end where raid_id = r.id and resident_id = p_id returning cds into f.cds;
  end if;
  return jsonb_build_object('mv', n, 'cds', coalesce(f.cds, '{}'));
end $$;

-- retrato da luta. Leve: vida, dano por vila, últimos golpes e o estado dos seus. Cheio: também nomes, logos e jutsus
create or replace function kv_raid_snap(r kv_raids, v uuid, p_full boolean) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', r.id, 'st', r.status, 'now', round(extract(epoch from clock_timestamp()) * 1000), 'hp0', r.hp0, 'hp', case when r.hp0 is not null then greatest(0, r.hp0 - coalesce(sum(h.dmg), 0)) end, 'foe', r.foe,
    'sides', coalesce(jsonb_agg(jsonb_build_object('id', h.village_id, 'dmg', h.dmg, 'n', f.n, 't', f.t, 'rc', h.recent) || case when p_full then jsonb_build_object('name', w.name, 'crest', w.crest, 'color', w.color) else '{}' end order by h.dmg desc, w.name) filter (where f.t > 0), '[]'),
    'mine', (select coalesce(jsonb_agg(jsonb_build_object('id', q.resident_id, 'hp', round(q.hp, 1), 'dmg', q.dmg, 'st', q.st, 'fate', q.fate) || case when p_full then jsonb_build_object('pow', q.pow, 'mv', q.mv, 'cds', q.cds, 'e', q.entries) else '{}' end order by q.pow desc), '[]') from kv_raid_fighters q where q.raid_id = r.id and q.village_id = v))
    || case when p_full then jsonb_build_object('boss', r.boss, 'starts_at', r.starts_at, 'ends_at', r.ends_at, 'closed_at', r.closed_at, 'stance', (select stance from kv_raid_shares where raid_id = r.id and village_id = v), 'prizes', (select prizes from kv_raid_shares where raid_id = r.id and village_id = v)) else '{}' end
  from kv_raid_shares h join kv_villages w on w.id = h.village_id, lateral (select count(*) filter (where st = 'luta') n, count(*) t from kv_raid_fighters where raid_id = h.raid_id and village_id = h.village_id) f where h.raid_id = r.id $$;
create or replace function kv_raid_now(p_full boolean default false) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids;
begin
  -- a luta aberta, ou a que acabou há menos de 15 minutos, para ver o final
  select * into r from kv_raids where status = 1 or status = 0 and starts_at - interval '1 hour' <= now() or status >= 2 and closed_at > now() - interval '15 minutes' order by status = 1 desc, status = 0 desc, id desc limit 1;
  return case when r.id is not null then kv_raid_snap(r, v.id, p_full) end;
end $$;

-- os cliques, em lote: [[ninja, jutsu, há quantos ms foi o clique]]. O servidor confere quem luta, o jutsu e a recarga, e faz a conta
create or replace function kv_raid_cast(p_casts jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids; h kv_raid_shares; c jsonb; f kv_raid_fighters; m jsonb; d numeric; tot numeric := 0; q numeric; t numeric; rd numeric; k numeric; rc jsonb; agora numeric := extract(epoch from now()); no jsonb := '[]';
begin
  if jsonb_typeof(p_casts) <> 'array' or jsonb_array_length(p_casts) > 60 then raise exception 'Golpes demais de uma vez.'; end if;
  select * into r from kv_raids where status = 1 and ends_at > now() order by id desc limit 1; if r.id is null then raise exception 'Nenhum chefe apareceu agora.'; end if;
  select * into h from kv_raid_shares where raid_id = r.id and village_id = v.id for update; if h.raid_id is null then raise exception 'Seu time ainda não entrou nesta luta.'; end if;
  k := (kv_raid_stances()->h.stance->>'dmg')::numeric; rc := h.recent; select r.hp0 - sum(dmg) into q from kv_raid_shares where raid_id = r.id;
  for c in select x from jsonb_array_elements(p_casts) x loop
    exit when q <= tot;
    select * into f from kv_raid_fighters where raid_id = r.id and resident_id = (c->>0)::bigint and village_id = v.id and st = 'luta';
    m := (select x from jsonb_array_elements(f.mv) x where x->>'n' = c->>1 limit 1); t := agora - least(5000, greatest(0, coalesce((c->>2)::numeric, 0))) / 1000; rd := coalesce((f.cds->>(c->>1))::numeric, 0);
    if m is null or rd > agora + 1 then no := no || jsonb_build_array(jsonb_build_array(c->0, c->1, rd)); continue; end if;   -- caiu, trocou de jutsu ou ainda recarrega
    d := least(q - tot, greatest(1, round(f.pow * 0.1 * k * (m->>'p')::numeric))); tot := tot + d;
    update kv_raid_fighters set dmg = dmg + d, cds = cds || jsonb_build_object(m->>'n', round(greatest(rd, t) + (m->>'cd')::numeric, 1)) where raid_id = r.id and resident_id = f.resident_id;
    rc := rc || jsonb_build_array(jsonb_build_array(round(agora * 1000), f.name, m->>'n', d, (m->>'w')::boolean));
  end loop;
  if tot > 0 then update kv_raid_shares set dmg = dmg + tot, recent = (select coalesce(jsonb_agg(x order by o), '[]') from (select x, o from jsonb_array_elements(rc) with ordinality z(x, o) order by o desc limit 6) y) where raid_id = r.id and village_id = v.id; end if;
  return kv_raid_snap(r, v.id, false) || jsonb_build_object('no', no);
end $$;

-- dano de cada ninja de uma vila, ao clicar no ranking
create or replace function kv_raid_who(p_raid bigint, p_village uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform kv_require_village();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', f.resident_id, 'name', f.name, 'dmg', f.dmg, 'st', f.st, 'fate', f.fate, 'sex', q.sex, 'age', kv_age(q.born_at), 'rank', q.rank, 'clan_id', q.clan_id, 'kekkei', q.kekkei, 'image', q.image, 'look', q.look, 'tier', coalesce(q.tier, 0), 'is_legend', q.is_legend, 'role', 'ninja') order by f.dmg desc, f.pow desc), '[]')
    from kv_raid_fighters f left join kv_residents q on q.id = f.resident_id where f.raid_id = p_raid and f.village_id = p_village);
end $$;

-- a cada minuto: avisa, abre, um minuto de luta, fecha, marca o próximo
create or replace function kv_raid_tick() returns void language plpgsql set search_path to 'public' as $$
declare r kv_raids; x record; g record; o jsonb; i int; n int; mn int; pz jsonb; nk numeric; b text; won boolean; best record; tot numeric; av numeric; nv int; foco uuid; fa jsonb; ids bigint[];
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_raid')) then return; end if;
  -- quem ficou preso numa luta que já fechou volta para casa
  update kv_raid_fighters f set st = 'voltou' from kv_raids q where q.id = f.raid_id and q.status >= 2 and f.st = 'luta';
  -- 1 hora antes: a sala de espera abre
  for r in select * from kv_raids where status = 0 and not told and starts_at - interval '1 hour' <= now() for update loop
    update kv_raids set told = true where id = r.id;
    if r.starts_at > now() + interval '20 minutes' then
      insert into kv_log(village_id, kind, text) select id, 'raid', format('Raid em menos de 1 hora: %s está chegando. A sala de espera abriu: monte seu time na aba Raids.', kv_boss_defs()->r.boss->>'name') from kv_villages where status = 'ativa' and owner is not null and not master;
    end if;
  end loop;
  -- hora marcada: o chefe chega, e quem deixou a entrada automática ligada entra com os mais fortes livres
  for r in select * from kv_raids where status = 0 and starts_at <= now() for update loop
    tot := greatest(20000, round(kv_raid_world() * 12 * r.k * (kv_boss_defs()->r.boss->>'m')::numeric, -3)); update kv_raids set status = 1, told = true, hp0 = tot, hp = tot, starts_at = date_trunc('minute', now()), ends_at = date_trunc('minute', now()) + interval '2 hours', round_at = now() where id = r.id returning * into r;
    for x in select v.id, v.raid_auto from kv_villages v where kv_work_active(v) and v.raid_auto is not null and not exists (select 1 from kv_raid_fighters where raid_id = r.id and village_id = v.id) order by v.id loop
      begin
        insert into kv_raid_shares(raid_id, village_id, stance) values (r.id, x.id, x.raid_auto) on conflict (raid_id, village_id) do update set stance = excluded.stance; perform 1 from kv_villages where id = x.id for update;
        ids := array(select q.id from kv_residents q join kv_villages w on w.id = q.village_id where q.village_id = x.id and q.status = 'morador' and q.role = 'ninja' and q.rank >= 2 and not q.is_kage and not q.medic and not q.defender and q.captive_from is null and not coalesce(q.jin ? 'w', false) and q.land is null and q.id is distinct from w.director_id and not coalesce(q.id = any(w.prof_ids), false)
          and kv_age(q.born_at) >= 14 and coalesce(q.busy_until, '-infinity') < now() and coalesce(q.injured_until, '-infinity') < now() and coalesce(q.rest_until, '-infinity') < now() order by kv_power(q) desc limit 15);
        if cardinality(ids) > 0 then perform kv_take_ninjas(x.id, ids, 1, 15, r.ends_at, 2, 14); perform kv_raid_put(x.id, r, ids); end if;
      exception when others then raise warning 'raid, entrada automática de %: %', x.id, sqlerrm; end;
    end loop;
    perform kv_feed_add('raid', format('%s apareceu! %s Todas as vilas têm 2 horas para derrubar.', kv_boss_defs()->r.boss->>'name', kv_boss_defs()->r.boss->>'d'));
    insert into kv_log(village_id, kind, text) select id, 'raid', format('Raid aberto: %s! A luta é ao vivo e dura 2 horas. Entre na aba Raids e solte seus jutsus.', kv_boss_defs()->r.boss->>'name') from kv_villages where status = 'ativa' and owner is not null and not master;
  end loop;
  -- um minuto de luta
  for r in select * from kv_raids where status = 1 for update loop
    perform 1 from kv_raid_shares where raid_id = r.id order by village_id for update;
    mn := least(3, round(extract(epoch from now() - r.round_at) / 60)::int);
    -- quem morreu, foi vendido ou capturado no meio sai da luta
    update kv_raid_fighters f set st = 'saiu' where raid_id = r.id and st = 'luta' and not exists (select 1 from kv_residents q where q.id = f.resident_id and q.village_id = f.village_id and q.status = 'morador' and q.captive_from is null);
    select sum(dmg) into tot from kv_raid_shares where raid_id = r.id; tot := r.hp0 - coalesce(tot, 0); select avg(pow), count(distinct village_id) into av, nv from kv_raid_fighters where raid_id = r.id and st = 'luta';
    if mn >= 1 and tot > 0 and nv > 0 then
      -- o chefe mira numa vila por vez: quem bate mais chama mais atenção
      select h.village_id into foco from kv_raid_shares h where h.raid_id = r.id and exists (select 1 from kv_raid_fighters where raid_id = r.id and village_id = h.village_id and st = 'luta') order by -ln(1 - random()) / (1 + h.dmg / r.hp0 * 4) limit 1;
      with c as (select f.resident_id, f.village_id, greatest(1, round(f.pow * 0.1 * mn * (kv_raid_stances()->h.stance->>'dmg')::numeric * (0.85 + random() * 0.3))) d,
          mn * 0.75 * (kv_raid_stances()->h.stance->>'risk')::numeric * case when tot < r.hp0 * 0.3 then 1.5 else 1 end * case when nv < 2 then 1 when f.village_id = foco then 1.6 else 0.9 end * (0.6 + random() * 0.8) / least(1.6, greatest(0.6, sqrt(f.pow / greatest(1, av)))) * (1 - least(0.5, coalesce((q.gear->>'guarda')::numeric, 0))) l
          from kv_raid_fighters f join kv_raid_shares h on h.raid_id = f.raid_id and h.village_id = f.village_id join kv_residents q on q.id = f.resident_id where f.raid_id = r.id and f.st = 'luta'),
        z as (select least(1, tot / sum(d)) e from c),
        u as (update kv_raid_fighters f set dmg = f.dmg + round(c.d * z.e), hp = greatest(0, f.hp - c.l), rounds = f.rounds + mn from c, z where f.raid_id = r.id and f.resident_id = c.resident_id returning f.village_id, round(c.d * z.e) d)
      update kv_raid_shares h set dmg = h.dmg + s.d from (select village_id, sum(d) d from u group by 1) s where h.raid_id = r.id and h.village_id = s.village_id;
      update kv_raids set round_at = r.round_at + make_interval(mins => mn), foe = jsonb_build_object('at', round(extract(epoch from now()) * 1000), 'v', foco, 'm', floor(random() * 6)::int) where id = r.id;
      -- quem ficou sem vida cai: ferido, e fora do modo cauteloso pode morrer
      for x in select f.village_id, h.stance, array_agg(f.resident_id) l from kv_raid_fighters f join kv_raid_shares h on h.raid_id = f.raid_id and h.village_id = f.village_id where f.raid_id = r.id and f.st = 'luta' and f.hp <= 0 group by 1, 2 order by 1 loop
        perform 1 from kv_villages where id = x.village_id for update;
        update kv_residents set busy_until = null where id = any(x.l) and village_id = x.village_id and status = 'morador';
        fa := kv_battle_fates(x.l, x.village_id, case x.stance when 'cauteloso' then 0 when 'total' then 0.05 else 0.015 end, 9, 4, 'raid', 'lutando contra ' || (kv_boss_defs()->r.boss->>'name'));
        update kv_raid_fighters f set st = 'caiu', fate = coalesce((select y->>'fate' from jsonb_array_elements(fa) y where (y->>'id')::bigint = f.resident_id), 'ferido') where raid_id = r.id and resident_id = any(x.l);
      end loop;
      select r.hp0 - sum(dmg) into tot from kv_raid_shares where raid_id = r.id; update kv_raids set hp = greatest(0, tot) where id = r.id;
    end if;
    if tot > 0 and now() < r.ends_at then continue; end if;
    -- fim: o chefe caiu ou o tempo acabou
    won := tot <= 0; o := kv_boss_defs()->r.boss; update kv_raids set status = case when won then 2 else 3 end, closed_at = now(), hp = greatest(0, tot) where id = r.id;
    select h.village_id, vv.name, h.dmg into best from kv_raid_shares h join kv_villages vv on vv.id = h.village_id where h.raid_id = r.id and h.dmg > 0 order by h.dmg desc limit 1;
    for x in select h.village_id, h.dmg, round(100 * h.dmg / r.hp0, 1) p, vv.status from kv_raid_shares h join kv_villages vv on vv.id = h.village_id where h.raid_id = r.id order by h.village_id loop
      perform 1 from kv_villages where id = x.village_id for update;
      -- experiência e treino pelo tempo de luta: 2 horas valem 2 doses
      for i in 1..2 loop
        ids := array(select f.resident_id from kv_raid_fighters f join kv_residents q on q.id = f.resident_id and q.village_id = x.village_id and q.status = 'morador' where f.raid_id = r.id and f.village_id = x.village_id and f.rounds >= i * 60 - 40);
        if cardinality(ids) > 0 then update kv_residents set xp = xp + 120 where id = any(ids); perform kv_train(ids, 0.4, 25); if i = 1 then perform kv_feel(ids, 2.5, 'num raid'); end if; end if;
      end loop;
      update kv_residents q set busy_until = null, rest_until = greatest(coalesce(q.rest_until, now()), now() + interval '1 hour') from kv_raid_fighters f where f.raid_id = r.id and f.village_id = x.village_id and f.st = 'luta' and q.id = f.resident_id and q.village_id = x.village_id and q.status = 'morador';
      update kv_raid_fighters set st = 'voltou' where raid_id = r.id and village_id = x.village_id and st = 'luta';
      if x.dmg <= 0 or x.status <> 'ativa' then continue; end if;
      pz := '[]'; n := (kv_raid_odds(x.p)->>'n')::int; if not won then n := greatest(1, n / 2); elsif x.village_id = best.village_id then n := n + 1; end if;
      for i in 1..n loop pz := pz || kv_raid_prize(x.village_id, r.boss, won, kv_raid_odds(x.p)->'w'); end loop;
      update kv_raid_shares set pct = x.p, prizes = pz where raid_id = r.id and village_id = x.village_id;
      update kv_villages set prestige = prestige + case when won then 10 + round(x.p / 2) else 3 end where id = x.village_id;
      select count(*) filter (where fate = 'ferido') f, count(*) filter (where fate = 'morto') m into g from kv_raid_fighters where raid_id = r.id and village_id = x.village_id;
      perform kv_log_add(x.village_id, 'raid', format(case when won then '%s caiu! Sua vila causou %s%% do dano. Feridos: %s. Mortos: %s. Prêmios: %s.' else '%s escapou. Sua vila causou %s%% do dano. Feridos: %s. Mortos: %s. Prêmios: %s.' end, o->>'name', x.p, g.f, g.m,
        (select string_agg(case when z->>'k' = 'relic' then kv_relic_name(z->>'code') else format('%s × %s', z->>'q', kv_item_defs()->(z->>'code')->>'name') end, ', ') from jsonb_array_elements(pz) z)));
    end loop;
    perform kv_tree_feed(case when won then -1 else 3 end);
    perform kv_feed_add('raid', case when won then format('%s foi derrotado! Quem mais bateu: %s, com %s%% do dano.', o->>'name', best.name, round(100 * best.dmg / r.hp0)) else format('%s venceu o mundo ninja e foi embora com %s%% da vida. A Árvore Divina bebeu esse chakra.', o->>'name', ceil(100 * tot / r.hp0)) end, case when won then best.village_id end);
  end loop;
  -- marca o próximo. A vida dele se ajusta: caiu cedo, vem mais forte; escapou, vem mais fraco
  if not exists (select 1 from kv_raids where status < 2) and not exists (select 1 from kv_gw where status < 2 and starts_at < now() + interval '4 days') and exists (select 1 from kv_villages q where kv_work_active(q)) then
    select * into r from kv_raids order by id desc limit 1; nk := coalesce(r.k, 0.5);
    if r.status = 2 then nk := nk * case when r.closed_at < r.ends_at - interval '50 minutes' then 1.25 when r.closed_at < r.ends_at - interval '20 minutes' then 1.1 else 1 end; elsif r.status = 3 then nk := nk * case when r.hp > r.hp0 * 0.3 then 0.7 else 0.88 end; end if;
    select key into b from jsonb_each(kv_boss_defs()) where key not in (select boss from kv_raids order by id desc limit 8) order by random() limit 1;
    insert into kv_raids(boss, k, starts_at, ends_at) select b, round(kv_clamp(nk, 0.1, 4), 3), q.w, q.w + interval '2 hours' from (select kv_raid_when() w) q;
  end if;
  delete from kv_raids where status >= 2 and closed_at < now() - interval '40 days'; delete from kv_loadouts l where not exists (select 1 from kv_residents q where q.id = l.resident_id and q.status = 'morador') and extract(minute from now()) = 7;
end $$;

create or replace function kv_raid() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_raids;
begin
  select * into p from kv_raids where status = 0 order by id desc limit 1;
  return jsonb_build_object('defs', kv_boss_defs(), 'stances', kv_raid_stances(), 'odds', (select jsonb_agg(kv_raid_odds(z) || jsonb_build_object('de', z) order by z) from unnest(array[0, 5, 10, 20, 35]) z), 'auto', v.raid_auto, 'live', kv_raid_now(true),
    'next', case when p.id is not null then jsonb_build_object('boss', p.boss, 'starts_at', p.starts_at) end,
    'past', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'boss', q.boss, 'won', q.status = 2, 'at', q.closed_at, 'left', ceil(100 * q.hp / q.hp0), 'hp0', q.hp0, 'mins', round(extract(epoch from q.closed_at - q.starts_at) / 60), 'prizes', (select prizes from kv_raid_shares where raid_id = q.id and village_id = v.id),
      'sides', (select coalesce(jsonb_agg(jsonb_build_object('id', h.village_id, 'name', w.name, 'crest', w.crest, 'color', w.color, 'dmg', h.dmg) order by h.dmg desc), '[]') from kv_raid_shares h join kv_villages w on w.id = h.village_id where h.raid_id = q.id and h.dmg > 0)) order by q.id desc), '[]') from (select * from kv_raids where status >= 2 order by id desc limit 10) q));
end $$;

-- o que estava marcado passa a durar 2 horas, com a vida na medida nova
update kv_raids set k = 0.5, ends_at = starts_at + interval '2 hours', told = false where status = 0;
select pg_temp.troca('kv_push_kind(text,text)', $q$t like 'Raid aberto%'$q$, $q$t like 'Raid aberto%' or t like 'Raid em menos%'$q$);
select pg_temp.troca('kv_state(jsonb)', $q$'raid', (select count(*) from kv_raids q where q.status = 1 and q.ends_at > now() and not exists (select 1 from kv_raid_groups z where z.raid_id = q.id and z.village_id = v.id))$q$,
  $q$'raid', (select count(*) from kv_raids q where (q.status = 1 and q.ends_at > now() or q.status = 0 and q.starts_at - interval '1 hour' <= now()) and not exists (select 1 from kv_raid_fighters z where z.raid_id = q.id and z.village_id = v.id)), 'raide', (select jsonb_build_object('id', q.id, 'c', q.boss, 'boss', kv_boss_defs()->q.boss->>'name', 'at', q.starts_at, 'end', q.ends_at, 'on', q.status = 1, 'first', not exists (select 1 from kv_raids z where z.status >= 2), 'auto', v.raid_auto is not null, 'in', exists (select 1 from kv_raid_fighters z where z.raid_id = q.id and z.village_id = v.id)) from kv_raids q where not v.master and (q.status = 1 and q.ends_at > now() or q.status = 0) order by q.id desc limit 1)$q$);
revoke all on function kv_move_el(text), kv_raid_moves(kv_residents,text), kv_raid_pick(kv_residents,text), kv_raid_cur(), kv_raid_when(), kv_raid_put(uuid,kv_raids,bigint[]), kv_raid_snap(kv_raids,uuid,boolean), kv_raid_tick(), kv_raid_stances() from public, anon, authenticated;
revoke all on function kv_raid_join(bigint[],text), kv_raid_order(text), kv_raid_leave(bigint), kv_raid_auto(text), kv_raid_kit(bigint), kv_raid_set(bigint,text[]), kv_raid_now(boolean), kv_raid_cast(jsonb), kv_raid_who(bigint,uuid), kv_raid() from public, anon;
grant execute on function kv_raid_join(bigint[],text), kv_raid_order(text), kv_raid_leave(bigint), kv_raid_auto(text), kv_raid_kit(bigint), kv_raid_set(bigint,text[]), kv_raid_now(boolean), kv_raid_cast(jsonb), kv_raid_who(bigint,uuid), kv_raid() to authenticated;
