-- Fendas do Multiverso, cópias e fusão, trocas, notificações em tempo real e novas recompensas dos arcos.
--
-- Universos: cada anime pertence a um universo (pelos gêneros da AniList). Fendas seladas de um universo
-- são compradas, guardadas no inventário e abertas depois (até 10 de uma vez, 5 personagens cada).
-- Repetidos viram cópias; cópias sobem o nível (fusão) ou são vendidas.

-- ============ UNIVERSOS ============
create table if not exists public.universes (
  id          text primary key,
  name        text not null,
  kind        text not null,
  description text not null,
  c1 text not null, c2 text not null, accent text not null,
  sort        integer not null
);
insert into public.universes (id, name, kind, description, c1, c2, accent, sort) values
  ('arena',     'Arena dos Heróis',   'Shōnen de batalha',         'Jujutsu Kaisen, One Piece, Naruto, Demon Slayer, Bleach…',   '#431407', '#ea580c', '#fed7aa', 1),
  ('isekai',    'Reinos de Fantasia', 'Fantasia e isekai',         'Frieren, Re:Zero, Konosuba, Overlord, Ghibli…',              '#022c22', '#059669', '#a7f3d0', 2),
  ('sombrio',   'Abismo Sombrio',     'Mistério e terror',         'Death Note, Chainsaw Man, Tokyo Ghoul, Monster…',            '#1e0b3b', '#7c3aed', '#ddd6fe', 3),
  ('scifi',     'Fronteira Neon',     'Sci-fi e mecha',            'Cowboy Bebop, Code Geass, Steins;Gate, Evangelion…',         '#082f49', '#0891b2', '#a5f3fc', 4),
  ('cotidiano', 'Cidade dos Laços',   'Romance, escola e esporte', 'Haikyu!!, Kaguya-sama, Horimiya, Bocchi the Rock!…',         '#4a0423', '#db2777', '#fbcfe8', 5)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, description = excluded.description,
  c1 = excluded.c1, c2 = excluded.c2, accent = excluded.accent, sort = excluded.sort;

alter table public.characters add column if not exists universe text references public.universes(id);
create index if not exists characters_universe_idx on public.characters(universe, rarity);
-- anime_id (AniList) -> universo, classificado pelos gêneros e tags da AniList
update public.characters c set universe = m.u
from (values (1,'scifi'),(19,'sombrio'),(20,'arena'),(21,'arena'),(30,'scifi'),(121,'arena'),(164,'isekai'),(199,'isekai'),(205,'arena'),(226,'sombrio'),(269,'arena'),(339,'scifi'),(431,'isekai'),(523,'isekai'),(813,'arena'),(853,'cotidiano'),(918,'arena'),(1535,'sombrio'),(1575,'scifi'),(1735,'arena'),(2001,'scifi'),(2167,'cotidiano'),(2904,'scifi'),(3588,'arena'),(4224,'cotidiano'),(4898,'sombrio'),(5081,'sombrio'),(5114,'arena'),(5680,'cotidiano'),(6547,'cotidiano'),(6702,'arena'),(6746,'arena'),(7054,'cotidiano'),(8074,'sombrio'),(9253,'scifi'),(9756,'sombrio'),(9919,'arena'),(9989,'cotidiano'),(10087,'isekai'),(10620,'sombrio'),(11061,'arena'),(11111,'sombrio'),(11617,'arena'),(11757,'isekai'),(11771,'cotidiano'),(12189,'cotidiano'),(13601,'scifi'),(13759,'cotidiano'),(14227,'cotidiano'),(14719,'arena'),(14741,'cotidiano'),(14813,'cotidiano'),(15809,'isekai'),(16498,'arena'),(17895,'cotidiano'),(18153,'arena'),(18679,'arena'),(18897,'cotidiano'),(19603,'arena'),(19815,'isekai'),(20447,'arena'),(20458,'scifi'),(20464,'cotidiano'),(20474,'arena'),(20594,'isekai'),(20605,'sombrio'),(20613,'sombrio'),(20623,'scifi'),(20661,'sombrio'),(20665,'cotidiano'),(20698,'cotidiano'),(20755,'arena'),(20789,'arena'),(20799,'arena'),(20829,'arena'),(20832,'isekai'),(20850,'sombrio'),(20872,'scifi'),(20920,'isekai'),(20923,'cotidiano'),(20931,'sombrio'),(20954,'cotidiano'),(20958,'arena'),(20992,'cotidiano'),(20997,'scifi'),(21049,'cotidiano'),(21087,'arena'),(21128,'arena'),(21170,'arena'),(21202,'isekai'),(21234,'sombrio'),(21311,'arena'),(21355,'isekai'),(21450,'arena'),(21459,'arena'),(21507,'arena'),(21518,'cotidiano'),(21519,'cotidiano'),(21613,'isekai'),(21698,'cotidiano'),(21699,'isekai'),(21776,'cotidiano'),(21804,'cotidiano'),(21827,'cotidiano'),(21856,'arena'),(97668,'arena'),(97940,'arena'),(97986,'sombrio'),(98314,'sombrio'),(98437,'isekai'),(98460,'sombrio'),(98659,'sombrio'),(99147,'arena'),(99263,'isekai'),(99423,'scifi'),(99539,'arena'),(99578,'cotidiano'),(99750,'cotidiano'),(100166,'arena'),(100182,'isekai'),(100240,'sombrio'),(100388,'sombrio'),(101165,'isekai'),(101280,'isekai'),(101291,'cotidiano'),(101338,'arena'),(101347,'arena'),(101348,'arena'),(101759,'sombrio'),(101921,'cotidiano'),(101922,'arena'),(102883,'arena'),(103572,'cotidiano'),(104276,'arena'),(105310,'arena'),(105333,'scifi'),(105334,'cotidiano'),(106286,'cotidiano'),(106625,'cotidiano'),(107660,'sombrio'),(108465,'isekai'),(108511,'isekai'),(108632,'isekai'),(108725,'sombrio'),(110277,'arena'),(112151,'arena'),(112301,'arena'),(112641,'cotidiano'),(113415,'arena'),(113813,'cotidiano'),(113936,'scifi'),(114236,'arena'),(114535,'sombrio'),(115230,'arena'),(116006,'arena'),(116589,'scifi'),(116742,'isekai'),(119661,'isekai'),(120120,'arena'),(120377,'scifi'),(120697,'cotidiano'),(124080,'cotidiano'),(124845,'sombrio'),(127230,'sombrio'),(127720,'isekai'),(128893,'arena'),(130003,'cotidiano'),(130298,'isekai'),(131573,'arena'),(132405,'cotidiano'),(133965,'cotidiano'),(136430,'arena'),(137822,'cotidiano'),(140960,'arena'),(141391,'sombrio'),(142329,'arena'),(142838,'arena'),(145064,'arena'),(145139,'arena'),(146065,'isekai'),(150672,'sombrio'),(151801,'arena'),(151807,'arena'),(153288,'scifi'),(154587,'isekai'),(161645,'sombrio'),(171018,'scifi'),(172463,'arena'),(176496,'arena'),(178025,'arena')) as m(anime_id, u) where c.anime_id = m.anime_id;

-- ============ CÓPIAS E FUSÃO ============
alter table public.user_characters add column if not exists copies integer not null default 0 check (copies >= 0);
-- Os fragmentos antigos viram cópias (cada repetido dava 1/2/4/8 fragmentos por raridade)
update public.user_characters uc
set copies = uc.copies + uc.shards / (case c.rarity when 'L' then 8 when 'E' then 4 when 'R' then 2 else 1 end), shards = 0
from public.characters c where c.id = uc.character_id and uc.shards > 0;

-- Cópias para subir do nível N: 1,1,2,2,3,3,4,4,5 (25 até o nível 10)
create or replace function public.fuse_cost(p_level integer) returns integer
language sql immutable as $$ select ceil(p_level / 2.0)::integer $$;

create or replace function public.copy_value(p_rarity text) returns integer
language sql immutable as $$ select case p_rarity when 'L' then 1200 when 'E' then 300 when 'R' then 80 else 25 end $$;

drop function if exists public.level_up(integer);

create or replace function public.fuse(p_character integer) returns json
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); uc user_characters; need integer;
begin
  select * into uc from user_characters where user_id = v and character_id = p_character for update;
  if uc.user_id is null then raise exception 'Você não tem esse personagem.'; end if;
  if uc.level >= 10 then raise exception 'Nível máximo.'; end if;
  need := public.fuse_cost(uc.level);
  if uc.copies < need then raise exception 'Precisa de % cópia(s) para fundir.', need; end if;
  perform public.claim_idle(); -- a renda acumulada fica com o valor antigo
  update user_characters set level = level + 1, copies = copies - need where user_id = v and character_id = p_character
    returning * into uc;
  return json_build_object('level', uc.level, 'copies', uc.copies);
end $$;

create or replace function public.sell_copies(p_character integer, p_qty integer default 1) returns integer
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); uc user_characters; rar text; gain integer;
begin
  if p_qty < 1 then raise exception 'Quantidade inválida.'; end if;
  select * into uc from user_characters where user_id = v and character_id = p_character for update;
  if uc.user_id is null then raise exception 'Você não tem esse personagem.'; end if;
  if uc.copies < p_qty then raise exception 'Você só tem % cópia(s).', uc.copies; end if;
  select rarity into rar from characters where id = p_character;
  gain := public.copy_value(rar) * p_qty;
  update user_characters set copies = copies - p_qty where user_id = v and character_id = p_character;
  update profiles set coins = coins + gain where id = v;
  return gain;
end $$;

-- ============ NOTIFICAÇÕES ============
create table if not exists public.notifications (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null,
  title       text not null,
  body        text not null default '',
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, id desc);
alter table public.notifications enable row level security;
drop policy if exists "proprias notificacoes" on public.notifications;
create policy "proprias notificacoes" on public.notifications for select using (user_id = auth.uid());

create or replace function public.push_note(p_user uuid, p_kind text, p_title text, p_body text default '', p_link text default null) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, body, link) values (p_user, p_kind, p_title, coalesce(p_body, ''), p_link)
$$;

create or replace function public.mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now() where user_id = public.require_user() and read_at is null
$$;

-- ============ FENDAS ============
create table if not exists public.user_rifts (
  user_id  uuid not null references public.profiles(id) on delete cascade,
  kind     text not null,
  qty      integer not null default 0 check (qty >= 0),
  primary key (user_id, kind)
);
alter table public.user_rifts enable row level security;
drop policy if exists "proprias fendas" on public.user_rifts;
create policy "proprias fendas" on public.user_rifts for select using (user_id = auth.uid());

-- Preço e chances: universo 500 (L2 E8 R30 C60, 5ª Rara+); Nexo 1500 (L5 E20 R45 C30, 5ª Épica+, qualquer universo)
create or replace function public.rift_info(p_kind text, out price integer, out l numeric, out e numeric, out r numeric, out floor_r text)
language plpgsql stable set search_path = public as $$
begin
  if p_kind = 'nexo' then price := 1500; l := 0.05; e := 0.20; r := 0.45; floor_r := 'E';
  elsif exists (select 1 from universes where id = p_kind) then price := 500; l := 0.02; e := 0.08; r := 0.30; floor_r := 'R';
  else raise exception 'Fenda desconhecida.'; end if;
end $$;

create or replace function public.add_rifts(p_user uuid, p_kind text, p_qty integer) returns void
language sql security definer set search_path = public as $$
  insert into user_rifts (user_id, kind, qty) values (p_user, p_kind, p_qty)
  on conflict (user_id, kind) do update set qty = user_rifts.qty + excluded.qty
$$;

create or replace function public.random_universe() returns text
language sql volatile set search_path = public as $$ select id from universes order by random() limit 1 $$;

create or replace function public.buy_rifts(p_kind text, p_qty integer default 1) returns integer
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); info record; cost bigint; have integer;
begin
  if p_qty < 1 or p_qty > 50 then raise exception 'Compre de 1 a 50 fendas por vez.'; end if;
  select * into info from public.rift_info(p_kind);
  cost := info.price::bigint * p_qty;
  perform 1 from profiles where id = v for update;
  if (select coins from profiles where id = v) < cost then raise exception 'Moedas insuficientes (precisa de %).', cost; end if;
  update profiles set coins = coins - cost where id = v;
  perform public.add_rifts(v, p_kind, p_qty);
  select qty into have from user_rifts where user_id = v and kind = p_kind;
  return have;
end $$;

-- Uma fenda grátis por dia (universo sorteado); usa o antigo controle da invocação grátis
create or replace function public.claim_daily_rift() returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); k text;
begin
  perform 1 from profiles where id = v for update;
  if (select last_free_summon from profiles where id = v) = public.game_today() then
    raise exception 'Você já pegou a fenda de hoje. Volte amanhã!'; end if;
  update profiles set last_free_summon = public.game_today() where id = v;
  k := public.random_universe();
  perform public.add_rifts(v, k, 1);
  return k;
end $$;

drop function if exists public.summon(integer);
drop function if exists public.open_pack(text);
drop function if exists public.grant_card(uuid, text, text);

-- Sorteia um personagem (da raridade e, se dado, do universo) e entrega: novo ou +1 cópia
create or replace function public.grant_card(p_user uuid, p_username text, p_rarity text, p_universe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ch characters; uc user_characters; is_new boolean := true;
begin
  select * into ch from characters where rarity = p_rarity and (p_universe is null or universe = p_universe) order by random() limit 1;
  if ch.id is null then select * into ch from characters where p_universe is null or universe = p_universe order by random() limit 1; end if;
  if ch.id is null then select * into ch from characters order by random() limit 1; end if;
  if ch.id is null then raise exception 'Nenhum personagem cadastrado ainda. Rode o seed.'; end if;

  insert into user_characters (user_id, character_id) values (p_user, ch.id)
  on conflict (user_id, character_id) do update set copies = user_characters.copies + 1
  returning * into uc;
  is_new := uc.copies = 0; -- no conflito as cópias sobem, então 0 só acontece em um personagem novo
  if ch.rarity = 'L' or (ch.rarity = 'E' and is_new) then
    insert into feed (user_id, kind, message)
    values (p_user, 'summon', p_username || ' trouxe ' || ch.name || case when ch.rarity = 'L' then ' (Lendário)' else ' (Épico)' end || ' do multiverso!');
  end if;
  return jsonb_build_object('id', ch.id, 'name', ch.name, 'image_url', ch.image_url, 'anime_id', ch.anime_id,
    'anime_title', ch.anime_title, 'rarity', ch.rarity, 'base_power', ch.base_power, 'universe', ch.universe,
    'archetype', ch.archetype, 'forca', ch.forca, 'magia', ch.magia, 'intel', ch.intel, 'resist', ch.resist,
    'level', uc.level, 'copies', uc.copies, 'new', is_new);
end $$;

-- Abre várias fendas de uma vez: p_items = [{"kind":"arena","qty":3},{"kind":"nexo","qty":1}] (até 10)
create or replace function public.open_rifts(p_items jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); uname text; it jsonb; k text; q integer; total integer := 0;
  info record; i integer; j integer; rar text; cards jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_items) <> 'array' then raise exception 'Escolha as fendas para abrir.'; end if;
  select username into uname from profiles where id = v for update;
  for it in select * from jsonb_array_elements(p_items) loop
    q := coalesce((it->>'qty')::integer, 0);
    if q < 0 then raise exception 'Quantidade inválida.'; end if;
    total := total + q;
  end loop;
  if total < 1 then raise exception 'Escolha ao menos 1 fenda.'; end if;
  if total > 10 then raise exception 'Abra no máximo 10 fendas por vez.'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    k := it->>'kind'; q := coalesce((it->>'qty')::integer, 0);
    continue when q = 0;
    select * into info from public.rift_info(k);
    update user_rifts set qty = qty - q where user_id = v and kind = k and qty >= q;
    if not found then raise exception 'Você não tem fendas suficientes desse tipo.'; end if;
    for i in 1..q loop
      for j in 1..5 loop
        rar := public.roll_rarity(info.l, info.e, info.r);
        if j = 5 then
          if info.floor_r = 'R' and rar = 'C' then rar := 'R'; end if;
          if info.floor_r = 'E' and rar in ('C','R') then rar := 'E'; end if;
        end if;
        cards := cards || (public.grant_card(v, uname, rar, case when k = 'nexo' then null else k end) || jsonb_build_object('rift', k));
      end loop;
    end loop;
  end loop;
  delete from user_rifts where user_id = v and qty = 0;
  return json_build_object('opened', total, 'cards', cards);
end $$;

-- ============ ARCOS: recompensas ============
-- Além das moedas, os arcos trazem fendas. O universo de cada fenda é o de um dos personagens enviados,
-- então mandar personagens de um universo ajuda a conseguir cópias para fundi-los.
alter table public.arcs add column if not exists rifts integer not null default 0;
alter table public.arcs add column if not exists rift_chance numeric not null default 0;
alter table public.arcs add column if not exists nexo_chance numeric not null default 0;
alter table public.expeditions add column if not exists rifts jsonb;
update public.arcs set rifts = v.n, rift_chance = v.ch, nexo_chance = v.nx
from (values ('treino', 0, 0.5, 0), ('torneio', 1, 0, 0), ('masmorra', 2, 0, 0.2), ('guerra', 3, 0, 0.5)) as v(id, n, ch, nx)
where arcs.id = v.id;

create or replace function public.claim_expedition(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); e expeditions; a arcs; loan_cut integer := 0; uname text;
  n integer; i integer; k text; got jsonb := '{}'::jsonb;
begin
  select * into e from expeditions where id = p_id and user_id = v for update;
  if e.id is null then raise exception 'Arco não encontrado.'; end if;
  if e.claimed_at is not null then raise exception 'Recompensa já coletada.'; end if;
  if e.ends_at > now() then raise exception 'O arco ainda não terminou.'; end if;
  select * into a from arcs where id = e.arc_id;

  n := a.rifts + case when random() < a.rift_chance then 1 else 0 end;
  for i in 1..n loop
    select c.universe into k from characters c where c.id = any(e.character_ids) and c.universe is not null order by random() limit 1;
    if k is null then k := public.random_universe(); end if;
    got := jsonb_set(got, array[k], to_jsonb(coalesce((got->>k)::integer, 0) + 1));
  end loop;
  if random() < a.nexo_chance then got := jsonb_set(got, '{nexo}', to_jsonb(coalesce((got->>'nexo')::integer, 0) + 1)); end if;
  for k in select jsonb_object_keys(got) loop perform public.add_rifts(v, k, (got->>k)::integer); end loop;

  update expeditions set claimed_at = now(), rifts = got where id = e.id;
  update profiles set coins = coins + e.reward_coins where id = v;
  if e.loan_owner_id is not null then
    loan_cut := ceil(e.reward_coins * 0.10);
    update profiles set coins = coins + loan_cut where id = e.loan_owner_id;
    select username into uname from profiles where id = v;
    insert into feed (user_id, kind, message) values (e.loan_owner_id, 'loan',
      uname || ' usou seu personagem de vitrine em um arco. Você ganhou ' || loan_cut || ' moedas.');
    perform public.push_note(e.loan_owner_id, 'loan', 'Seu personagem voltou de um arco',
      uname || ' usou sua vitrine em ' || a.name || '. Você ganhou ' || loan_cut || ' moedas.', '/amigos');
  end if;
  return json_build_object('coins', e.reward_coins, 'loan_cut', loan_cut, 'rifts', got);
end $$;

-- ============ TROCAS ============
create table if not exists public.trades (
  id           uuid primary key default gen_random_uuid(),
  from_id      uuid not null references public.profiles(id) on delete cascade,
  to_id        uuid not null references public.profiles(id) on delete cascade,
  give         integer[] not null default '{}',  -- personagens que quem propõe entrega
  want         integer[] not null default '{}',  -- personagens que quem propõe pede
  coins        bigint not null default 0 check (coins >= 0),
  status       text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  check (from_id <> to_id)
);
create index if not exists trades_to_idx on public.trades(to_id, status);
create index if not exists trades_from_idx on public.trades(from_id, status);
alter table public.trades enable row level security;
drop policy if exists "proprias trocas" on public.trades;
create policy "proprias trocas" on public.trades for select using (from_id = auth.uid() or to_id = auth.uid());

-- Pode entregar 1 cópia? Com cópias extras, sempre; a última só se não estiver no time, num arco ou na vitrine.
create or replace function public.give_problem(p_user uuid, p_char integer) returns text
language plpgsql stable security definer set search_path = public as $$
declare uc user_characters; nm text;
begin
  select name into nm from characters where id = p_char;
  select * into uc from user_characters where user_id = p_user and character_id = p_char;
  if uc.user_id is null then return coalesce(nm, 'Personagem') || ' não está mais na coleção.'; end if;
  if uc.copies > 0 then return null; end if;
  if exists (select 1 from team_slots where user_id = p_user and character_id = p_char) then return nm || ' está no time.'; end if;
  if exists (select 1 from expeditions where user_id = p_user and claimed_at is null and p_char = any(character_ids)) then return nm || ' está em um arco.'; end if;
  if (select showcase_character_id from profiles where id = p_user) = p_char then return nm || ' está na vitrine.'; end if;
  return null;
end $$;

-- Move 1 cópia: se era a última, o personagem vai com o nível; senão vai uma cópia de nível 1
create or replace function public.move_copy(p_from uuid, p_to uuid, p_char integer) returns void
language plpgsql security definer set search_path = public as $$
declare uc user_characters; lvl integer := 1;
begin
  select * into uc from user_characters where user_id = p_from and character_id = p_char for update;
  if uc.copies > 0 then
    update user_characters set copies = copies - 1 where user_id = p_from and character_id = p_char;
  else
    lvl := uc.level;
    delete from user_characters where user_id = p_from and character_id = p_char;
  end if;
  insert into user_characters (user_id, character_id, level) values (p_to, p_char, lvl)
  on conflict (user_id, character_id) do update set copies = user_characters.copies + 1;
end $$;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted' and
    ((requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a)))
$$;

create or replace function public.propose_trade(p_to uuid, p_give integer[], p_want integer[], p_coins integer default 0) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); x integer; msg text; t uuid; uname text; ng integer; nw integer;
begin
  p_give := coalesce(p_give, '{}'); p_want := coalesce(p_want, '{}'); p_coins := coalesce(p_coins, 0);
  ng := coalesce(array_length(p_give, 1), 0); nw := coalesce(array_length(p_want, 1), 0);
  if not public.are_friends(v, p_to) then raise exception 'Só dá para trocar com amigos.'; end if;
  if ng > 5 or nw > 5 then raise exception 'No máximo 5 personagens de cada lado.'; end if;
  if ng + nw = 0 then raise exception 'Escolha ao menos um personagem.'; end if;
  if p_coins < 0 then raise exception 'Moedas inválidas.'; end if;
  if (select count(distinct y) from unnest(p_give) y) <> ng or (select count(distinct y) from unnest(p_want) y) <> nw then
    raise exception 'Personagem repetido na troca.'; end if;
  if (select coins from profiles where id = v) < p_coins then raise exception 'Você não tem essas moedas.'; end if;
  if (select count(*) from trades where from_id = v and status = 'pending') >= 10 then
    raise exception 'Você já tem 10 propostas esperando resposta.'; end if;
  foreach x in array p_give loop msg := public.give_problem(v, x); if msg is not null then raise exception '%', msg; end if; end loop;
  foreach x in array p_want loop msg := public.give_problem(p_to, x); if msg is not null then raise exception 'Do seu amigo: %', msg; end if; end loop;
  insert into trades (from_id, to_id, give, want, coins) values (v, p_to, p_give, p_want, p_coins) returning id into t;
  select username into uname from profiles where id = v;
  perform public.push_note(p_to, 'trade', uname || ' propôs uma troca',
    'Oferece ' || ng || ' personagem(ns)' || case when p_coins > 0 then ' e ' || p_coins || ' moedas' else '' end || ' e pede ' || nw || '.', '/trocas');
  return t;
end $$;

create or replace function public.respond_trade(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); t trades; x integer; msg text; uname text;
begin
  select * into t from trades where id = p_id and to_id = v and status = 'pending' for update;
  if t.id is null then raise exception 'Proposta não encontrada.'; end if;
  select username into uname from profiles where id = v;
  if not p_accept then
    update trades set status = 'declined', resolved_at = now() where id = t.id;
    perform public.push_note(t.from_id, 'trade', uname || ' recusou sua troca', '', '/trocas');
    return;
  end if;
  -- trava os dois perfis sempre na mesma ordem
  perform 1 from profiles where id in (t.from_id, t.to_id) order by id for update;
  foreach x in array t.give loop msg := public.give_problem(t.from_id, x); if msg is not null then raise exception 'Do outro jogador: %', msg; end if; end loop;
  foreach x in array t.want loop msg := public.give_problem(v, x); if msg is not null then raise exception '%', msg; end if; end loop;
  if (select coins from profiles where id = t.from_id) < t.coins then raise exception 'O outro jogador não tem mais essas moedas.'; end if;
  foreach x in array t.give loop perform public.move_copy(t.from_id, v, x); end loop;
  foreach x in array t.want loop perform public.move_copy(v, t.from_id, x); end loop;
  if t.coins > 0 then
    update profiles set coins = coins - t.coins where id = t.from_id;
    update profiles set coins = coins + t.coins where id = v;
  end if;
  update trades set status = 'accepted', resolved_at = now() where id = t.id;
  perform public.push_note(t.from_id, 'trade', uname || ' aceitou sua troca!', 'Os personagens já estão na sua coleção.', '/colecao');
end $$;

create or replace function public.cancel_trade(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user();
begin
  update trades set status = 'cancelled', resolved_at = now() where id = p_id and from_id = v and status = 'pending';
  if not found then raise exception 'Proposta não encontrada.'; end if;
end $$;

create or replace function public.trade_cards(p_ids integer[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', c.id, 'name', c.name, 'image_url', c.image_url, 'rarity', c.rarity,
    'anime_title', c.anime_title) order by c.base_power desc), '[]'::json)
  from characters c where c.id = any(p_ids)
$$;

create or replace function public.list_trades() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by (x->>'pending')::boolean desc, x->>'created_at' desc), '[]'::json) from (
    select json_build_object('id', t.id, 'status', t.status, 'pending', t.status = 'pending', 'created_at', t.created_at,
      'incoming', t.to_id = auth.uid(), 'coins', t.coins,
      'other', (select username from profiles where id = case when t.from_id = auth.uid() then t.to_id else t.from_id end),
      'give', public.trade_cards(t.give), 'want', public.trade_cards(t.want)) as x
    from trades t
    where (t.from_id = auth.uid() or t.to_id = auth.uid())
      and (t.status = 'pending' or t.resolved_at > now() - interval '7 days')
    order by t.created_at desc limit 40
  ) s
$$;

-- ============ AVISOS EM AMIZADES, GUILDA E RAID ============
create or replace function public.send_friend_request(p_username text) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); other uuid; uname text;
begin
  select id into other from profiles where lower(username) = lower(p_username);
  if other is null then raise exception 'Jogador não encontrado.'; end if;
  if other = v then raise exception 'Você não pode adicionar a si mesmo.'; end if;
  select username into uname from profiles where id = v;
  if exists (select 1 from friendships where requester_id = other and addressee_id = v) then
    update friendships set status = 'accepted' where requester_id = other and addressee_id = v;
    perform public.push_note(other, 'friend', uname || ' aceitou seu pedido de amizade', '', '/amigos');
    return;
  end if;
  insert into friendships (requester_id, addressee_id) values (v, other) on conflict do nothing;
  if found then perform public.push_note(other, 'friend', uname || ' quer ser seu amigo', 'Aceite em Amigos.', '/amigos'); end if;
end $$;

create or replace function public.respond_friend_request(p_from uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); uname text;
begin
  if p_accept then
    update friendships set status = 'accepted' where requester_id = p_from and addressee_id = v and status = 'pending';
    if found then
      select username into uname from profiles where id = v;
      perform public.push_note(p_from, 'friend', uname || ' aceitou seu pedido de amizade', '', '/amigos');
    end if;
  else
    delete from friendships where requester_id = p_from and addressee_id = v;
  end if;
end $$;

create or replace function public.join_guild(p_guild uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); uname text; m uuid;
begin
  if (select guild_id from profiles where id = v) is not null then raise exception 'Saia da sua guilda antes.'; end if;
  if not exists (select 1 from guilds where id = p_guild) then raise exception 'Guilda não encontrada.'; end if;
  if (select count(*) from profiles where guild_id = p_guild) >= 20 then raise exception 'Guilda cheia (20 membros).'; end if;
  select username into uname from profiles where id = v;
  for m in select id from profiles where guild_id = p_guild loop
    perform public.push_note(m, 'guild', uname || ' entrou na guilda', '', '/guilda');
  end loop;
  update profiles set guild_id = p_guild where id = v;
end $$;

create or replace function public.raid_attack() returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); g uuid; rd raids; dmg bigint; last_attack timestamptz; reward integer := 2500; uname text; boss_name text;
  weak text := public.raid_weakness(date_trunc('week', now())::date); m uuid;
begin
  perform public.current_raid();
  select guild_id into g from profiles where id = v;
  if g is null then raise exception 'Entre em uma guilda para participar da raid.'; end if;
  select * into rd from raids where guild_id = g and week_start = date_trunc('week', now())::date for update;
  if rd.defeated_at is not null then raise exception 'O chefe desta semana já foi derrotado.'; end if;
  select max(created_at) into last_attack from raid_attacks where raid_id = rd.id and user_id = v;
  if last_attack is not null and last_attack > now() - interval '4 hours' then
    raise exception 'Seu time está descansando. Próximo ataque às %.', to_char((last_attack + interval '4 hours') at time zone 'America/Sao_Paulo', 'HH24:MI'); end if;
  dmg := floor((public.team_power(v) + public.team_stat(v, weak)) * 2.0 * (0.8 + random() * 0.4)) + 50;
  insert into raid_attacks (raid_id, user_id, damage) values (rd.id, v, dmg);
  update raids set hp = greatest(hp - dmg, 0) where id = rd.id returning * into rd;
  if rd.hp = 0 then
    update raids set defeated_at = now() where id = rd.id;
    update profiles set coins = coins + reward where guild_id = g;
    select username into uname from profiles where id = v;
    select name into boss_name from characters where id = rd.boss_id;
    insert into feed (user_id, kind, message) values (v, 'raid', uname || ' deu o golpe final em ' || boss_name || '! Toda a guilda ganhou ' || reward || ' moedas.');
    for m in select id from profiles where guild_id = g loop
      perform public.push_note(m, 'raid', boss_name || ' foi derrotado!', uname || ' deu o golpe final. A guilda toda ganhou ' || reward || ' moedas.', '/guilda');
    end loop;
  end if;
  return json_build_object('damage', dmg, 'hp', rd.hp, 'defeated', rd.hp = 0);
end $$;

-- ============ ESTADO ============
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
    'showcase_character_id', p.showcase_character_id,
    'rifts', (select coalesce(json_object_agg(kind, qty), '{}'::json) from user_rifts where user_id = v and qty > 0),
    'unread', (select count(*) from notifications where user_id = v and read_at is null)
  ) into r from profiles p where p.id = v;
  return r;
end $$;

-- ============ PERMISSÕES E REALTIME ============
grant select on public.universes to anon, authenticated;
alter table public.universes enable row level security;
drop policy if exists "leitura publica" on public.universes;
create policy "leitura publica" on public.universes for select using (true);

revoke execute on function public.grant_card(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.push_note(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.add_rifts(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.move_copy(uuid, uuid, integer) from public, anon, authenticated;
revoke execute on function public.give_problem(uuid, integer) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.trades; exception when duplicate_object then null; end;
  end if;
end $$;
