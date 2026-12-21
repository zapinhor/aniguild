-- AniGuild — esquema inicial
-- Toda escrita de jogo passa por funções RPC (security definer) para evitar trapaça pelo cliente.

-- ============ PERSONAGENS (catálogo vindo da AniList (ver 0002)) ============
create table if not exists public.characters (
  id            integer primary key,            -- id do personagem na AniList
  name          text not null,
  image_url     text,
  anime_id      integer,
  anime_title   text,
  favorites     integer not null default 0,
  rarity        text not null check (rarity in ('C','R','E','L')),
  base_power    integer not null,
  updated_at    timestamptz not null default now()
);
create index if not exists characters_rarity_idx on public.characters(rarity);
create index if not exists characters_anime_idx on public.characters(anime_id);

create or replace function public.rarity_for(fav integer) returns text
language sql immutable as $$
  select case when fav >= 40000 then 'L' when fav >= 8000 then 'E' when fav >= 1500 then 'R' else 'C' end
$$;
create or replace function public.base_power_for(r text) returns integer
language sql immutable as $$
  select case r when 'L' then 150 when 'E' then 60 when 'R' then 25 else 10 end
$$;

-- ============ JOGADORES ============
create table if not exists public.guilds (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 3 and 24),
  tag         text not null check (char_length(tag) between 2 and 5),
  owner_id    uuid not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id                     uuid primary key references auth.users(id) on delete cascade,
  username               text not null unique check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  coins                  bigint not null default 500,
  last_idle_at           timestamptz not null default now(),
  last_free_summon       date,
  guild_id               uuid references public.guilds(id) on delete set null,
  showcase_character_id  integer references public.characters(id),
  created_at             timestamptz not null default now()
);

create table if not exists public.user_characters (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  character_id  integer not null references public.characters(id),
  level         integer not null default 1 check (level between 1 and 10),
  shards        integer not null default 0,
  obtained_at   timestamptz not null default now(),
  primary key (user_id, character_id)
);

create table if not exists public.team_slots (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  slot          integer not null check (slot between 1 and 5),
  character_id  integer not null,
  primary key (user_id, slot),
  unique (user_id, character_id),
  foreign key (user_id, character_id) references public.user_characters(user_id, character_id) on delete cascade
);

-- ============ ARCOS (expedições idle) ============
create table if not exists public.arcs (
  id               text primary key,
  name             text not null,
  description      text not null,
  duration_minutes integer not null,
  coins_per_power  numeric not null,
  min_power        integer not null default 0
);
insert into public.arcs (id, name, description, duration_minutes, coins_per_power, min_power) values
  ('treino',    'Treino na Montanha',          'Um arco curto de treinamento. Bom para começar.',            60,  3,   0),
  ('torneio',   'Torneio de Artes Marciais',   'Lutas em sequência contra rivais da cidade.',               240, 14,  60),
  ('masmorra',  'Masmorra Isekai',             'Uma dungeon de outro mundo, longa e perigosa.',             480, 32, 150),
  ('guerra',    'Arco da Guerra',              'O arco final. Só equipes fortes voltam inteiras.',          720, 55, 300)
on conflict (id) do update set name = excluded.name, description = excluded.description,
  duration_minutes = excluded.duration_minutes, coins_per_power = excluded.coins_per_power, min_power = excluded.min_power;

create table if not exists public.expeditions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  arc_id             text not null references public.arcs(id),
  character_ids      integer[] not null,
  loan_owner_id      uuid references public.profiles(id) on delete set null,
  loan_character_id  integer,
  power              integer not null,
  reward_coins       integer not null,
  started_at         timestamptz not null default now(),
  ends_at            timestamptz not null,
  claimed_at         timestamptz
);
create index if not exists expeditions_user_idx on public.expeditions(user_id) where claimed_at is null;

-- ============ AMIZADES ============
create table if not exists public.friendships (
  requester_id  uuid not null references public.profiles(id) on delete cascade,
  addressee_id  uuid not null references public.profiles(id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending','accepted')),
  created_at    timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

-- ============ RAID DE GUILDA ============
create table if not exists public.raids (
  id            uuid primary key default gen_random_uuid(),
  guild_id      uuid not null references public.guilds(id) on delete cascade,
  week_start    date not null,
  boss_id       integer not null references public.characters(id),
  max_hp        bigint not null,
  hp            bigint not null,
  defeated_at   timestamptz,
  unique (guild_id, week_start)
);
create table if not exists public.raid_attacks (
  id          bigserial primary key,
  raid_id     uuid not null references public.raids(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  damage      bigint not null,
  created_at  timestamptz not null default now()
);
create index if not exists raid_attacks_user_idx on public.raid_attacks(user_id, created_at desc);

-- ============ FEED ============
create table if not exists public.feed (
  id          bigserial primary key,
  user_id     uuid references public.profiles(id) on delete cascade,
  kind        text not null,
  message     text not null,
  created_at  timestamptz not null default now()
);

-- =====================================================================
--                         FUNÇÕES DE CÁLCULO
-- =====================================================================
-- O dia do jogo vira à meia-noite de Brasília
create or replace function public.game_today() returns date
language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public.char_power(p_base integer, p_level integer) returns integer
language sql immutable as $$ select floor(p_base * (1 + 0.25 * (p_level - 1)))::integer $$;

-- Poder do time: soma dos personagens + 10% para cada aliado extra do mesmo anime.
create or replace function public.team_power(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  with t as (
    select c.anime_id, public.char_power(c.base_power, uc.level) as p
    from team_slots ts
    join user_characters uc on uc.user_id = ts.user_id and uc.character_id = ts.character_id
    join characters c on c.id = ts.character_id
    where ts.user_id = p_user
  ), g as (
    select anime_id, sum(p) as p, count(*) as n from t group by anime_id
  )
  select coalesce(sum(floor(p * (1 + 0.10 * (case when anime_id is null then 0 else n - 1 end)))), 0)::integer from g
$$;

create or replace function public.idle_rate_per_hour(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (public.team_power(p_user) * 2 + 20)::integer
$$;

create or replace function public.require_user() returns uuid
language plpgsql stable as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Faça login para jogar.'; end if;
  return v;
end $$;

-- =====================================================================
--                         RPCs DO JOGO
-- =====================================================================

-- Estado geral para a tela inicial
create or replace function public.get_state() returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.require_user(); r json;
begin
  select json_build_object(
    'username', p.username,
    'coins', p.coins,
    'team_power', public.team_power(v),
    'idle_rate', public.idle_rate_per_hour(v),
    'idle_pending', floor(least(extract(epoch from now() - p.last_idle_at), 12*3600) / 3600.0 * public.idle_rate_per_hour(v)),
    'idle_seconds', least(extract(epoch from now() - p.last_idle_at), 12*3600)::integer,
    'free_summon', (p.last_free_summon is distinct from public.game_today()),
    'collection', (select count(*) from user_characters where user_id = v),
    'guild_id', p.guild_id,
    'showcase_character_id', p.showcase_character_id
  ) into r from profiles p where p.id = v;
  return r;
end $$;

-- Coletar renda idle (máximo de 12h acumuladas)
create or replace function public.claim_idle() returns integer
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); secs numeric; gain integer;
begin
  select least(extract(epoch from now() - last_idle_at), 12*3600) into secs from profiles where id = v for update;
  gain := floor(secs / 3600.0 * public.idle_rate_per_hour(v));
  update profiles set coins = coins + gain, last_idle_at = now() where id = v;
  return gain;
end $$;

-- Invocação: grátis 1x por dia, depois 100 moedas (10 por 900)
create or replace function public.summon(p_count integer default 1) returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user();
  prof profiles;
  cost integer;
  results json[] := '{}';
  i integer; roll numeric; rar text; ch characters; owned user_characters; shards_gain integer; is_new boolean;
begin
  if p_count not in (1, 10) then raise exception 'Invoque 1 ou 10 por vez.'; end if;
  select * into prof from profiles where id = v for update;
  if p_count = 1 and prof.last_free_summon is distinct from public.game_today() then
    cost := 0;
    update profiles set last_free_summon = public.game_today() where id = v;
  else
    cost := case when p_count = 1 then 100 else 900 end;
    if prof.coins < cost then raise exception 'Moedas insuficientes (precisa de %).', cost; end if;
    update profiles set coins = coins - cost where id = v;
  end if;

  for i in 1..p_count loop
    roll := random();
    rar := case when roll < 0.02 then 'L' when roll < 0.10 then 'E' when roll < 0.40 then 'R' else 'C' end;
    -- garantia: a 10ª carta de um multi é no mínimo Rara
    if p_count = 10 and i = 10 and rar = 'C' then rar := 'R'; end if;
    select * into ch from characters where rarity = rar order by random() limit 1;
    if ch.id is null then select * into ch from characters order by random() limit 1; end if;
    if ch.id is null then raise exception 'Nenhum personagem cadastrado ainda. Rode o seed.'; end if;

    select * into owned from user_characters where user_id = v and character_id = ch.id;
    if owned.user_id is null then
      insert into user_characters (user_id, character_id) values (v, ch.id);
      is_new := true; shards_gain := 0;
    else
      shards_gain := case ch.rarity when 'L' then 8 when 'E' then 4 when 'R' then 2 else 1 end;
      update user_characters set shards = shards + shards_gain where user_id = v and character_id = ch.id;
      is_new := false;
    end if;
    if ch.rarity in ('E','L') then
      insert into feed (user_id, kind, message)
      values (v, 'summon', prof.username || ' invocou ' || ch.name || case when ch.rarity = 'L' then ' (Lendário)!' else ' (Épico)!' end);
    end if;
    results := results || json_build_object('id', ch.id, 'name', ch.name, 'image_url', ch.image_url,
      'anime_title', ch.anime_title, 'rarity', ch.rarity, 'new', is_new, 'shards', shards_gain);
  end loop;
  return json_build_object('cost', cost, 'cards', to_json(results));
end $$;

-- Subir nível com fragmentos (nível N -> N+1 custa N*3 fragmentos)
create or replace function public.level_up(p_character integer) returns integer
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); uc user_characters; need integer;
begin
  select * into uc from user_characters where user_id = v and character_id = p_character for update;
  if uc.user_id is null then raise exception 'Você não tem esse personagem.'; end if;
  if uc.level >= 10 then raise exception 'Nível máximo.'; end if;
  need := uc.level * 3;
  if uc.shards < need then raise exception 'Precisa de % fragmentos.', need; end if;
  update user_characters set level = level + 1, shards = shards - need where user_id = v and character_id = p_character;
  return uc.level + 1;
end $$;

-- Definir o time (até 5). Coleta o idle antes, para a troca não mudar renda já acumulada.
create or replace function public.set_team(p_characters integer[]) returns integer
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); i integer; busy integer;
begin
  if coalesce(array_length(p_characters, 1), 0) > 5 then raise exception 'O time tem no máximo 5 personagens.'; end if;
  if (select count(distinct x) from unnest(p_characters) x) <> coalesce(array_length(p_characters, 1), 0) then
    raise exception 'Personagem repetido no time.'; end if;
  if exists (select 1 from unnest(p_characters) x where not exists
      (select 1 from user_characters where user_id = v and character_id = x)) then
    raise exception 'Você não tem um desses personagens.'; end if;
  select x into busy from unnest(p_characters) x
    where exists (select 1 from expeditions e where e.user_id = v and e.claimed_at is null and x = any(e.character_ids)) limit 1;
  if busy is not null then raise exception 'Um desses personagens está em um arco.'; end if;
  perform public.claim_idle();
  delete from team_slots where user_id = v;
  if coalesce(array_length(p_characters, 1), 0) > 0 then
    for i in 1..array_length(p_characters, 1) loop
      insert into team_slots (user_id, slot, character_id) values (v, i, p_characters[i]);
    end loop;
  end if;
  return public.team_power(v);
end $$;

create or replace function public.set_showcase(p_character integer) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user();
begin
  if p_character is not null and not exists (select 1 from user_characters where user_id = v and character_id = p_character) then
    raise exception 'Você não tem esse personagem.'; end if;
  update profiles set showcase_character_id = p_character where id = v;
end $$;

-- Mandar até 3 personagens (fora do time) + 1 emprestado de amigo em um arco
create or replace function public.start_expedition(p_arc text, p_characters integer[], p_loan_owner uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); a arcs; pw integer := 0; loan_char integer; loan_pw integer := 0; n integer; e expeditions;
begin
  select * into a from arcs where id = p_arc;
  if a.id is null then raise exception 'Arco inválido.'; end if;
  n := coalesce(array_length(p_characters, 1), 0);
  if n < 1 or n > 3 then raise exception 'Escolha de 1 a 3 personagens.'; end if;
  if (select count(*) from expeditions where user_id = v and claimed_at is null) >= 3 then
    raise exception 'Você já tem 3 arcos em andamento.'; end if;
  if exists (select 1 from unnest(p_characters) x where not exists
      (select 1 from user_characters where user_id = v and character_id = x)) then
    raise exception 'Você não tem um desses personagens.'; end if;
  if exists (select 1 from unnest(p_characters) x where exists (select 1 from team_slots where user_id = v and character_id = x)) then
    raise exception 'Personagens do time ficam gerando renda; escolha outros.'; end if;
  if exists (select 1 from unnest(p_characters) x where exists
      (select 1 from expeditions where user_id = v and claimed_at is null and x = any(character_ids))) then
    raise exception 'Um desses personagens já está em outro arco.'; end if;

  select coalesce(sum(public.char_power(c.base_power, uc.level)), 0) into pw
    from user_characters uc join characters c on c.id = uc.character_id
    where uc.user_id = v and uc.character_id = any(p_characters);

  if p_loan_owner is not null then
    if not exists (select 1 from friendships where status = 'accepted' and
       ((requester_id = v and addressee_id = p_loan_owner) or (requester_id = p_loan_owner and addressee_id = v))) then
      raise exception 'Só dá para pegar emprestado de amigos.'; end if;
    if exists (select 1 from expeditions where user_id = v and loan_owner_id = p_loan_owner and started_at > now() - interval '24 hours') then
      raise exception 'Você já pegou emprestado desse amigo nas últimas 24h.'; end if;
    select showcase_character_id into loan_char from profiles where id = p_loan_owner;
    if loan_char is null then raise exception 'Esse amigo não tem personagem de vitrine.'; end if;
    select public.char_power(c.base_power, uc.level) into loan_pw
      from user_characters uc join characters c on c.id = uc.character_id
      where uc.user_id = p_loan_owner and uc.character_id = loan_char;
    pw := pw + coalesce(loan_pw, 0);
  end if;

  if pw < a.min_power then raise exception 'Poder insuficiente: % de % necessários.', pw, a.min_power; end if;

  insert into expeditions (user_id, arc_id, character_ids, loan_owner_id, loan_character_id, power, reward_coins, ends_at)
  values (v, a.id, p_characters, p_loan_owner, loan_char, pw, floor(pw * a.coins_per_power), now() + make_interval(mins => a.duration_minutes))
  returning * into e;
  return row_to_json(e);
end $$;

create or replace function public.claim_expedition(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); e expeditions; loan_cut integer := 0; uname text;
begin
  select * into e from expeditions where id = p_id and user_id = v for update;
  if e.id is null then raise exception 'Arco não encontrado.'; end if;
  if e.claimed_at is not null then raise exception 'Recompensa já coletada.'; end if;
  if e.ends_at > now() then raise exception 'O arco ainda não terminou.'; end if;
  update expeditions set claimed_at = now() where id = e.id;
  update profiles set coins = coins + e.reward_coins where id = v;
  if e.loan_owner_id is not null then
    loan_cut := ceil(e.reward_coins * 0.10);
    update profiles set coins = coins + loan_cut where id = e.loan_owner_id;
    select username into uname from profiles where id = v;
    insert into feed (user_id, kind, message) values (e.loan_owner_id, 'loan',
      uname || ' usou seu personagem de vitrine em um arco. Você ganhou ' || loan_cut || ' moedas.');
  end if;
  return json_build_object('coins', e.reward_coins, 'loan_cut', loan_cut);
end $$;

-- Amizades
create or replace function public.send_friend_request(p_username text) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); other uuid;
begin
  select id into other from profiles where lower(username) = lower(p_username);
  if other is null then raise exception 'Jogador não encontrado.'; end if;
  if other = v then raise exception 'Você não pode adicionar a si mesmo.'; end if;
  if exists (select 1 from friendships where requester_id = other and addressee_id = v) then
    update friendships set status = 'accepted' where requester_id = other and addressee_id = v;
    return;
  end if;
  insert into friendships (requester_id, addressee_id) values (v, other) on conflict do nothing;
end $$;

create or replace function public.respond_friend_request(p_from uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user();
begin
  if p_accept then
    update friendships set status = 'accepted' where requester_id = p_from and addressee_id = v and status = 'pending';
  else
    delete from friendships where requester_id = p_from and addressee_id = v;
  end if;
end $$;

create or replace function public.remove_friend(p_other uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user();
begin
  delete from friendships where (requester_id = v and addressee_id = p_other) or (requester_id = p_other and addressee_id = v);
end $$;

create or replace function public.list_friends() returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.require_user(); r json;
begin
  select coalesce(json_agg(x order by x->>'status', x->>'username'), '[]'::json) into r from (
    select json_build_object(
      'id', p.id, 'username', p.username, 'status', f.status,
      'incoming', f.addressee_id = v,
      'team_power', public.team_power(p.id),
      'showcase', (select json_build_object('id', c.id, 'name', c.name, 'image_url', c.image_url, 'rarity', c.rarity,
                     'power', public.char_power(c.base_power, uc.level))
                   from characters c join user_characters uc on uc.character_id = c.id and uc.user_id = p.id
                   where c.id = p.showcase_character_id),
      'loan_available', not exists (select 1 from expeditions e where e.user_id = v and e.loan_owner_id = p.id
                                     and e.started_at > now() - interval '24 hours')
    ) as x
    from friendships f
    join profiles p on p.id = case when f.requester_id = v then f.addressee_id else f.requester_id end
    where f.requester_id = v or f.addressee_id = v
  ) s;
  return r;
end $$;

-- Guildas
create or replace function public.create_guild(p_name text, p_tag text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); g uuid;
begin
  if (select guild_id from profiles where id = v) is not null then raise exception 'Saia da sua guilda antes.'; end if;
  insert into guilds (name, tag, owner_id) values (trim(p_name), upper(trim(p_tag)), v) returning id into g;
  update profiles set guild_id = g where id = v;
  return g;
end $$;

create or replace function public.join_guild(p_guild uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user();
begin
  if (select guild_id from profiles where id = v) is not null then raise exception 'Saia da sua guilda antes.'; end if;
  if not exists (select 1 from guilds where id = p_guild) then raise exception 'Guilda não encontrada.'; end if;
  if (select count(*) from profiles where guild_id = p_guild) >= 20 then raise exception 'Guilda cheia (20 membros).'; end if;
  update profiles set guild_id = p_guild where id = v;
end $$;

create or replace function public.leave_guild() returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); g uuid; heir uuid;
begin
  select guild_id into g from profiles where id = v;
  if g is null then return; end if;
  update profiles set guild_id = null where id = v;
  if (select owner_id from guilds where id = g) = v then
    select id into heir from profiles where guild_id = g order by created_at limit 1;
    if heir is null then delete from guilds where id = g;
    else update guilds set owner_id = heir where id = g; end if;
  end if;
end $$;

-- Raid semanal da guilda: chefe com vida compartilhada
create or replace function public.current_raid() returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); g uuid; wk date := date_trunc('week', now())::date; rd raids; members integer; boss integer;
  last_attack timestamptz;
begin
  select guild_id into g from profiles where id = v;
  if g is null then return null; end if;
  select * into rd from raids where guild_id = g and week_start = wk;
  if rd.id is null then
    select count(*) into members from profiles where guild_id = g;
    select id into boss from characters where rarity in ('L','E') order by random() limit 1;
    if boss is null then select id into boss from characters order by random() limit 1; end if;
    insert into raids (guild_id, week_start, boss_id, max_hp, hp)
    values (g, wk, boss, greatest(members, 1) * 30000, greatest(members, 1) * 30000)
    on conflict (guild_id, week_start) do nothing;
    select * into rd from raids where guild_id = g and week_start = wk;
  end if;
  select max(created_at) into last_attack from raid_attacks where raid_id = rd.id and user_id = v;
  return json_build_object(
    'id', rd.id, 'hp', rd.hp, 'max_hp', rd.max_hp, 'defeated_at', rd.defeated_at,
    'ends_at', (wk + 7)::timestamptz,
    'boss', (select json_build_object('id', c.id, 'name', c.name, 'image_url', c.image_url, 'anime_title', c.anime_title)
             from characters c where c.id = rd.boss_id),
    'next_attack_at', case when last_attack is null then null else last_attack + interval '4 hours' end,
    'ranking', (select coalesce(json_agg(json_build_object('username', p.username, 'damage', s.dmg) order by s.dmg desc), '[]'::json)
                from (select user_id, sum(damage) dmg from raid_attacks where raid_id = rd.id group by user_id) s
                join profiles p on p.id = s.user_id)
  );
end $$;

create or replace function public.raid_attack() returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); g uuid; rd raids; dmg bigint; last_attack timestamptz; reward integer := 2500; uname text; boss_name text;
begin
  perform public.current_raid();
  select guild_id into g from profiles where id = v;
  if g is null then raise exception 'Entre em uma guilda para participar da raid.'; end if;
  select * into rd from raids where guild_id = g and week_start = date_trunc('week', now())::date for update;
  if rd.defeated_at is not null then raise exception 'O chefe desta semana já foi derrotado.'; end if;
  select max(created_at) into last_attack from raid_attacks where raid_id = rd.id and user_id = v;
  if last_attack is not null and last_attack > now() - interval '4 hours' then
    raise exception 'Seu time está descansando. Próximo ataque às %.', to_char((last_attack + interval '4 hours') at time zone 'America/Sao_Paulo', 'HH24:MI'); end if;
  dmg := floor(public.team_power(v) * 10 * (0.8 + random() * 0.4)) + 50;
  insert into raid_attacks (raid_id, user_id, damage) values (rd.id, v, dmg);
  update raids set hp = greatest(hp - dmg, 0) where id = rd.id returning * into rd;
  if rd.hp = 0 then
    update raids set defeated_at = now() where id = rd.id;
    update profiles set coins = coins + reward where guild_id = g;
    select username into uname from profiles where id = v;
    select name into boss_name from characters where id = rd.boss_id;
    insert into feed (user_id, kind, message) values (v, 'raid', uname || ' deu o golpe final em ' || boss_name || '! Toda a guilda ganhou ' || reward || ' moedas.');
  end if;
  return json_build_object('damage', dmg, 'hp', rd.hp, 'defeated', rd.hp = 0);
end $$;

-- Ranking de poder
create or replace function public.leaderboard(p_limit integer default 50) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select p.username, g.tag as guild_tag, public.team_power(p.id) as team_power,
           (select count(*) from user_characters uc where uc.user_id = p.id) as collection
    from profiles p left join guilds g on g.id = p.guild_id
    order by public.team_power(p.id) desc, p.created_at
    limit least(p_limit, 100)
  ) x
$$;

-- =====================================================================
--                    PERFIL AUTOMÁTICO NO CADASTRO
-- =====================================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; candidate text; n integer := 0;
begin
  base := regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)), '[^A-Za-z0-9_]', '', 'g');
  if char_length(base) < 3 then base := 'otaku' || base; end if;
  base := left(base, 16);
  candidate := base;
  while exists (select 1 from profiles where lower(username) = lower(candidate)) loop
    n := n + 1; candidate := base || n;
  end loop;
  insert into profiles (id, username) values (new.id, candidate);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- =====================================================================
--                                 RLS
-- =====================================================================
alter table public.characters      enable row level security;
alter table public.profiles        enable row level security;
alter table public.user_characters enable row level security;
alter table public.team_slots      enable row level security;
alter table public.arcs            enable row level security;
alter table public.expeditions     enable row level security;
alter table public.friendships     enable row level security;
alter table public.guilds          enable row level security;
alter table public.raids           enable row level security;
alter table public.raid_attacks    enable row level security;
alter table public.feed            enable row level security;

-- Leitura pública (jogo social); nenhuma política de escrita: tudo passa pelas RPCs.
do $$ declare t text; begin
  foreach t in array array['characters','profiles','user_characters','team_slots','arcs','guilds','raids','raid_attacks','feed'] loop
    execute format('drop policy if exists "leitura publica" on public.%I', t);
    execute format('create policy "leitura publica" on public.%I for select using (true)', t);
  end loop;
end $$;
drop policy if exists "proprias expedicoes" on public.expeditions;
create policy "proprias expedicoes" on public.expeditions for select using (user_id = auth.uid());
drop policy if exists "proprias amizades" on public.friendships;
create policy "proprias amizades" on public.friendships for select using (requester_id = auth.uid() or addressee_id = auth.uid());

-- Só usuários logados chamam as RPCs
revoke execute on all functions in schema public from anon, public;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.leaderboard(integer) to anon;

-- Realtime para o feed e a raid (no Supabase a publicação já existe)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.feed; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.raids; exception when duplicate_object then null; end;
  end if;
end $$;
