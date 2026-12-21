-- KageVillage · Fases 2 a 4: mundo, conflito e lendários (esquema e dados fixos).

-- ===================== Clãs do anime =====================
-- Os 10 clãs originais viram clãs de Naruto (mesmo id), e entram mais dois.
alter table kv_clans add column if not exists hiden boolean not null default false;
do $$
declare m text[][] := array[
  ['Hoshimura','Hyuuga','intel','Byakugan','Olhos que veem em 360° e os pontos de chakra: +Defesa e +Inteligência.','def','#c4b5fd','false'],
  ['Kurogane','Kaguya','def','Shikotsumyaku','Controlam os próprios ossos como armas: +Ataque e +Resistência.','atk','#e7e5e4','false'],
  ['Moriya','Senju','charisma','Liberação de Madeira','Fazem árvores crescerem: constroem 30% mais rápido.','def','#4ade80','false'],
  ['Kagenui','Nara','intel','Controle de Sombras','Prendem o inimigo na própria sombra: metade do risco de morte em missões.','chakra','#fb7185','true'],
  ['Akabane','Uchiha','atk','Sharingan','Copiam técnicas e preveem golpes: +Ataque e +Chakra.','chakra','#ef4444','false'],
  ['Hayate','Inuzuka','speed','Presas sobre Presas','Lutam em dupla com cães ninja: +Velocidade e +Ataque.','atk','#2dd4bf','true'],
  ['Mizuchi','Uzumaki','chakra','Correntes de Chakra','Chakra imenso e vida longa: vivem 10 anos a mais.','def','#f97316','true'],
  ['Ishida','Akimichi','def','Expansão Corporal','Crescem até virar gigantes: +Resistência e +Ataque.','atk','#d6d3d1','true'],
  ['Tsukishiro','Yamanaka','charisma','Transferência de Mente','Entram na mente do alvo: +Inteligência.','intel','#f9a8d4','true'],
  ['Raikou','Aburame','chakra','Colmeia de Insetos','Insetos que devoram chakra: +Defesa.','def','#84cc16','true']];
  i int; old_kk text;
begin
  for i in 1..array_length(m, 1) loop
    select kekkei into old_kk from kv_clans where name = m[i][1];
    if found then
      update kv_clans set name = m[i][2], specialty = m[i][3], kekkei = m[i][4], kekkei_desc = m[i][5], kekkei_attr = m[i][6], color = m[i][7], hiden = m[i][8]::boolean where name = m[i][1];
      if old_kk is not null then update kv_residents set kekkei = m[i][4] where kekkei = old_kk; end if;
      update kv_residents set kekkei = replace(kekkei, split_part(old_kk, ' ', 1), split_part(m[i][4], ' ', 1)) where kekkei like 'Mutação%' and old_kk is not null;
    end if;
  end loop;
end $$;
insert into kv_clans(name, specialty, kekkei, kekkei_desc, kekkei_attr, color) values
  ('Sarutobi', 'atk', null, null, null, '#facc15'),
  ('Hatake', 'intel', null, null, null, '#94a3b8')
on conflict (name) do nothing;
update kv_clans set rival_id = null;
update kv_clans set rival_id = (select id from kv_clans where name='Senju') where name='Uchiha';
update kv_clans set rival_id = (select id from kv_clans where name='Uchiha') where name='Senju';
update kv_clans set rival_id = (select id from kv_clans where name='Aburame') where name='Inuzuka';
update kv_clans set rival_id = (select id from kv_clans where name='Inuzuka') where name='Aburame';
update kv_clans set rival_id = (select id from kv_clans where name='Kaguya') where name='Hyuuga';
update kv_clans set rival_id = (select id from kv_clans where name='Hyuuga') where name='Kaguya';

-- ===================== Personagens (AniList) e lendários =====================
create table if not exists kv_characters (
  id int primary key,               -- id do personagem na AniList
  name text not null, native text, gender text, image text,
  favourites int not null default 0, role text,
  clan_id int references kv_clans(id),
  is_legend boolean not null default false
);
create table if not exists kv_legends (
  char_id int primary key references kv_characters(id),
  attrs jsonb not null,             -- atributos base (até 120)
  strength text not null,           -- atributo principal
  method text not null check (method in ('duelo','estrategia','cura','felicidade','comboio')),
  bonus text not null check (bonus in ('ataque','defesa','expedicao','cura','missao','producao','aprovacao')),
  status text not null default 'disponivel' check (status in ('disponivel','evento','vila')),
  village_id uuid references kv_villages(id) on delete set null,
  resident_id bigint,
  next_event_at timestamptz not null default now()
);

-- ===================== Mapa =====================
create table if not exists kv_regions (
  id serial primary key,
  x int not null, y int not null,
  country text not null,
  kind text not null check (kind in ('campo','vila','floresta','montanha','ruinas','fronteira','covil','ilha','ruina_vila')),
  name text not null,
  village_id uuid references kv_villages(id) on delete set null,
  owner_alliance int,
  unique (x, y)
);

-- ===================== Colunas novas =====================
alter table kv_villages add column if not exists region_id int references kv_regions(id);
alter table kv_villages add column if not exists items jsonb not null default '{}';
alter table kv_villages add column if not exists prestige int not null default 0;
alter table kv_villages add column if not exists protected_until timestamptz;
alter table kv_villages add column if not exists invaded_at timestamptz;
alter table kv_villages add column if not exists traitor_until timestamptz;
alter table kv_villages add column if not exists alliance_id int;
alter table kv_villages add column if not exists titles text[] not null default '{}';
alter table kv_villages add column if not exists council_at timestamptz not null default now() - interval '1 day';
alter table kv_villages add column if not exists kage_level int not null default 1;

alter table kv_residents add column if not exists char_id int references kv_characters(id);
alter table kv_residents add column if not exists image text;
alter table kv_residents add column if not exists is_legend boolean not null default false;
alter table kv_residents add column if not exists defender boolean not null default false;
alter table kv_residents add column if not exists bonus_attr jsonb not null default '{}';
alter table kv_residents drop constraint if exists kv_residents_status_check;
alter table kv_residents add constraint kv_residents_status_check check (status in ('morador','viajante','morto','desertor','capturado'));

-- ===================== Expedições, mercado, rotas =====================
create table if not exists kv_expeditions (
  id bigserial primary key,
  village_id uuid not null references kv_villages(id) on delete cascade,
  region_id int not null references kv_regions(id),
  ninja_ids bigint[] not null, hours int not null,
  started_at timestamptz not null default now(), ends_at timestamptz not null,
  done boolean not null default false, result jsonb
);
create index if not exists kv_expeditions_open on kv_expeditions(village_id) where not done;

create table if not exists kv_orders (
  id bigserial primary key,
  village_id uuid not null references kv_villages(id) on delete cascade,
  side text not null check (side in ('compra','venda')),
  item text not null, qty numeric not null check (qty > 0), price numeric not null check (price > 0),
  filled numeric not null default 0,
  open boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists kv_orders_book on kv_orders(item, side, price) where open;

create table if not exists kv_deals (
  id bigserial primary key, item text not null, qty numeric not null, price numeric not null,
  seller uuid, buyer uuid, at timestamptz not null default now()
);

create table if not exists kv_routes (
  id bigserial primary key,
  a uuid not null references kv_villages(id) on delete cascade,  -- quem propôs: dá give, recebe get
  b uuid not null references kv_villages(id) on delete cascade,
  give_item text not null, give_qty numeric not null, get_item text not null, get_qty numeric not null,
  status text not null default 'proposta' check (status in ('proposta','ativa','encerrada')),
  last_run timestamptz, runs int not null default 0, created_at timestamptz not null default now()
);

-- ===================== Diplomacia =====================
create table if not exists kv_friends (
  a uuid not null references kv_villages(id) on delete cascade,
  b uuid not null references kv_villages(id) on delete cascade,
  status text not null default 'pedido' check (status in ('pedido','amigos')),
  created_at timestamptz not null default now(),
  primary key (a, b)
);
create table if not exists kv_alliances (
  id serial primary key, name text not null unique, tag text not null unique,
  leader uuid references kv_villages(id) on delete set null,
  bank jsonb not null default '{}', created_at timestamptz not null default now()
);
create table if not exists kv_alliance_requests (
  alliance_id int not null references kv_alliances(id) on delete cascade,
  village_id uuid not null references kv_villages(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (alliance_id, village_id)
);
create table if not exists kv_alliance_chat (
  id bigserial primary key, alliance_id int not null references kv_alliances(id) on delete cascade,
  village_id uuid references kv_villages(id) on delete set null, text text not null, at timestamptz not null default now()
);
create table if not exists kv_embargoes (
  alliance_id int not null references kv_alliances(id) on delete cascade,
  village_id uuid not null references kv_villages(id) on delete cascade,
  primary key (alliance_id, village_id)
);
create table if not exists kv_treaties (
  id bigserial primary key,
  a uuid not null references kv_villages(id) on delete cascade, b uuid not null references kv_villages(id) on delete cascade,
  kind text not null default 'nao_agressao' check (kind in ('nao_agressao')),
  status text not null default 'proposto' check (status in ('proposto','ativo','quebrado')),
  created_at timestamptz not null default now()
);
create table if not exists kv_proposals (       -- casamentos arranjados entre vilas
  id bigserial primary key,
  from_village uuid not null references kv_villages(id) on delete cascade,
  to_village uuid not null references kv_villages(id) on delete cascade,
  my_resident bigint not null references kv_residents(id) on delete cascade,
  their_resident bigint not null references kv_residents(id) on delete cascade,
  dowry numeric not null default 0,
  status text not null default 'aberta' check (status in ('aberta','aceita','recusada')),
  created_at timestamptz not null default now()
);

-- ===================== Guerra =====================
create table if not exists kv_attacks (
  id bigserial primary key,
  attacker uuid not null references kv_villages(id) on delete cascade,
  defender uuid references kv_villages(id) on delete cascade,
  region_id int references kv_regions(id),
  objective text not null check (objective in ('saque','sequestro','conquista')),
  ninja_ids bigint[] not null,
  started_at timestamptz not null default now(), arrives_at timestamptz not null,
  resolved boolean not null default false, report jsonb
);
create index if not exists kv_attacks_open on kv_attacks(arrives_at) where not resolved;

-- ===================== Exame Chunin, eventos, conselho, feed, temporadas =====================
create table if not exists kv_exams (
  id serial primary key, ends_at timestamptz not null, resolved boolean not null default false, results jsonb
);
create table if not exists kv_exam_entries (
  exam_id int not null references kv_exams(id) on delete cascade,
  village_id uuid not null references kv_villages(id) on delete cascade,
  resident_ids bigint[] not null, primary key (exam_id, village_id)
);
create table if not exists kv_events (
  id serial primary key,
  char_id int not null references kv_characters(id),
  method text not null, region_id int references kv_regions(id),
  starts_at timestamptz not null default now(), ends_at timestamptz not null,
  puzzle jsonb, resolved boolean not null default false,
  winner uuid references kv_villages(id) on delete set null
);
create table if not exists kv_event_entries (
  event_id int not null references kv_events(id) on delete cascade,
  village_id uuid not null references kv_villages(id) on delete cascade,
  ninja_ids bigint[] not null default '{}', score numeric not null default 0,
  tries int not null default 0, last_try timestamptz,
  at timestamptz not null default now(), primary key (event_id, village_id)
);
create table if not exists kv_council (
  id bigserial primary key,
  village_id uuid not null references kv_villages(id) on delete cascade,
  code text not null, text text not null, data jsonb not null default '{}',
  created_at timestamptz not null default now(), expires_at timestamptz not null,
  answered boolean not null default false, choice boolean
);
create index if not exists kv_council_open on kv_council(village_id) where not answered;
create table if not exists kv_feed (
  id bigserial primary key, at timestamptz not null default now(), kind text not null, text text not null,
  village_id uuid references kv_villages(id) on delete set null
);
create table if not exists kv_seasons (
  id serial primary key, starts_at timestamptz not null default now(), ends_at timestamptz not null,
  closed boolean not null default false, podium jsonb
);
insert into kv_seasons(ends_at) select now() + interval '90 days' where not exists (select 1 from kv_seasons);

-- RLS: leitura pública só do que é público (feed, mapa, personagens); o resto passa pelas RPCs.
do $$ declare t text; begin
  foreach t in array array['kv_characters','kv_legends','kv_regions','kv_expeditions','kv_orders','kv_deals','kv_routes','kv_friends',
    'kv_alliances','kv_alliance_requests','kv_alliance_chat','kv_embargoes','kv_treaties','kv_proposals','kv_attacks','kv_exams',
    'kv_exam_entries','kv_events','kv_event_entries','kv_council','kv_feed','kv_seasons'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
drop policy if exists r on kv_characters; create policy r on kv_characters for select using (true);
drop policy if exists r on kv_legends; create policy r on kv_legends for select using (true);
drop policy if exists r on kv_regions; create policy r on kv_regions for select using (true);
drop policy if exists r on kv_feed; create policy r on kv_feed for select using (true);
drop policy if exists r on kv_seasons; create policy r on kv_seasons for select using (true);
drop policy if exists r on kv_exams; create policy r on kv_exams for select using (true);

-- ===================== Configuração nova =====================
insert into kv_config(key, value, note) values
  ('beginner_days', 7, 'proteção de iniciante em dias reais'),
  ('protect_hours', 12, 'proteção depois de ser atacado'),
  ('max_legends', 3, 'lendários vivos por vila'),
  ('market_fee', 5, 'taxa do mercado em %'),
  ('market_fee_merchant', 2, 'taxa com comerciante'),
  ('event_hours', 48, 'duração de um evento de lendário'),
  ('events_active', 2, 'eventos de lendário ao mesmo tempo'),
  ('gift_daily', 3, 'presentes por dia'),
  ('alliance_max', 8, 'vilas por aliança'),
  ('figurante_chance', 0.35, 'chance de um viajante ser um personagem do anime')
on conflict (key) do nothing;

-- ===================== Mapa: gera a grade uma vez =====================
-- 16 x 12. Cinco grandes países nos cantos e no centro; países pequenos entre eles.
create or replace function kv_country_at(x int, y int) returns text language sql immutable as $$
  select case
    when x between 6 and 10 and y between 4 and 7 then 'fogo'
    when x <= 4 and y <= 4 then 'terra'
    when x >= 11 and y <= 4 then 'raio'
    when x <= 4 and y >= 7 then 'vento'
    when x >= 11 and y >= 7 then 'agua'
    when x between 5 and 10 and y <= 3 then 'chuva'
    when x between 5 and 10 and y >= 8 then 'grama'
    when x <= 5 and y between 5 and 6 then 'cachoeira'
    else 'ondas' end $$;

do $$
declare x int; y int; c text; k text; r float8; nm text;
  forest text[] := array['Floresta da Morte','Bosque dos Sussurros','Mata das Raízes','Floresta dos Cervos','Bosque do Orvalho','Floresta Proibida'];
  mount text[] := array['Pico das Nuvens','Montanha dos Sapos','Serra Gelada','Desfiladeiro Vermelho','Monte das Cinzas','Cordilheira Partida'];
  ruin text[] := array['Templo Esquecido','Ruínas Uzushio','Santuário Selado','Fortaleza Antiga','Cidade Submersa','Mosteiro do Fogo'];
  den text[] := array['Covil dos Renegados','Esconderijo da Serpente','Caverna das Marionetes','Torre dos Desertores'];
  isle text[] := array['Ilha da Tartaruga','Ilha dos Corais','Ilha Nebulosa','Arquipélago Azul'];
  field text[] := array['Planície','Vale','Colina','Campo','Várzea','Encosta'];
begin
  if exists (select 1 from kv_regions) then return; end if;
  for x in 0..15 loop for y in 0..11 loop
    c := kv_country_at(x, y); r := random();
    k := case
      when c = 'agua' and r < 0.25 then 'ilha'
      when (kv_country_at(x+1,y) <> c or kv_country_at(x-1,y) <> c or kv_country_at(x,y+1) <> c or kv_country_at(x,y-1) <> c)
           and x between 1 and 14 and y between 1 and 10 and r < 0.35 then 'fronteira'
      when r < 0.45 then 'campo'
      when r < 0.65 then 'floresta'
      when r < 0.80 then 'montanha'
      when r < 0.93 then 'ruinas'
      else 'covil' end;
    if c in ('chuva','grama','cachoeira','ondas') and k = 'campo' then k := 'floresta'; end if;
    nm := case k
      when 'floresta' then forest[1 + floor(random()*array_length(forest,1))::int]
      when 'montanha' then mount[1 + floor(random()*array_length(mount,1))::int]
      when 'ruinas' then ruin[1 + floor(random()*array_length(ruin,1))::int]
      when 'covil' then den[1 + floor(random()*array_length(den,1))::int]
      when 'ilha' then isle[1 + floor(random()*array_length(isle,1))::int]
      when 'fronteira' then 'Fronteira ' || x || '-' || y
      else field[1 + floor(random()*array_length(field,1))::int] || ' ' || chr(65 + x) || (y + 1) end;
    insert into kv_regions(x, y, country, kind, name) values (x, y, c, k, nm);
  end loop; end loop;
end $$;

-- Vilas que já existem ganham um terreno no seu país
do $$ declare v record; rid int; begin
  for v in select * from kv_villages where region_id is null and status = 'ativa' loop
    select id into rid from kv_regions where country = v.country and kind = 'campo' and village_id is null order by random() limit 1;
    if rid is null then select id into rid from kv_regions where country = v.country and village_id is null and kind <> 'fronteira' order by random() limit 1; end if;
    update kv_regions set kind = 'vila', village_id = v.id, name = v.name where id = rid;
    update kv_villages set region_id = rid, protected_until = created_at + interval '7 days' where id = v.id;
  end loop;
end $$;

-- ===================== Itens =====================
-- Básicos ficam em colunas (food, wood, stone, ryo); o resto em villages.items.
create or replace function kv_item_defs() returns jsonb language sql immutable as $$ select '{
  "food":  {"name":"Comida","price":2,"kind":"basico"},
  "wood":  {"name":"Madeira","price":3,"kind":"basico"},
  "stone": {"name":"Pedra","price":3,"kind":"basico"},
  "ferro": {"name":"Ferro","price":12,"kind":"regional","country":"terra"},
  "ervas": {"name":"Ervas medicinais","price":10,"kind":"regional","country":"fogo"},
  "polvora": {"name":"Pólvora","price":14,"kind":"regional","country":"vento"},
  "sal":   {"name":"Sal","price":8,"kind":"regional","country":"agua"},
  "metal_condutor": {"name":"Metal condutor","price":16,"kind":"regional","country":"raio"},
  "seda":  {"name":"Seda","price":15,"kind":"regional","country":"chuva"},
  "papel_selo": {"name":"Papel de selo","price":18,"kind":"regional","country":"grama"},
  "armas": {"name":"Kunais e shurikens","price":40,"kind":"produzido"},
  "cristal_chakra": {"name":"Cristal de chakra","price":120,"kind":"raro"},
  "metal_meteoro": {"name":"Metal de meteoro","price":150,"kind":"raro"},
  "pergaminho": {"name":"Pergaminho proibido","price":200,"kind":"raro"}
}'::jsonb $$;

create or replace function kv_regional(p_country text) returns text language sql immutable as $$
  select case p_country when 'fogo' then 'ervas' when 'vento' then 'polvora' when 'agua' then 'sal'
    when 'terra' then 'ferro' when 'raio' then 'metal_condutor' when 'chuva' then 'seda' when 'grama' then 'papel_selo'
    when 'cachoeira' then 'ervas' else 'sal' end $$;

create or replace function kv_has(v uuid, it text) returns numeric language plpgsql stable as $$
declare n numeric;
begin
  if it in ('food','wood','stone','ryo') then execute format('select %I from kv_villages where id = $1', it) into n using v;
  else select coalesce((items->>it)::numeric, 0) into n from kv_villages where id = v; end if;
  return coalesce(n, 0);
end $$;

create or replace function kv_give(v uuid, it text, q numeric) returns void language plpgsql as $$
begin
  if q = 0 then return; end if;
  if it in ('food','wood','stone','ryo') then execute format('update kv_villages set %I = greatest(0, %I + $1) where id = $2', it, it) using q, v;
  elsif kv_item_defs() ? it then
    update kv_villages set items = jsonb_set(items, array[it], to_jsonb(greatest(0, coalesce((items->>it)::numeric, 0) + q))) where id = v;
  else raise exception 'Item inválido: %', it; end if;
end $$;

create or replace function kv_take(v uuid, it text, q numeric) returns void language plpgsql as $$
begin
  if q <= 0 then return; end if;
  if kv_has(v, it) < q then
    raise exception 'Falta %: precisa de % e tem %.', coalesce(kv_item_defs()->it->>'name', it), round(q), floor(kv_has(v, it));
  end if;
  perform kv_give(v, it, -q);
end $$;

create or replace function kv_feed_add(k text, t text, v uuid default null) returns void language sql as
$$ insert into kv_feed(kind, text, village_id) values (k, t, v) $$;

create or replace function kv_dist(a int, b int) returns int language sql stable as $$
  select abs(r1.x - r2.x) + abs(r1.y - r2.y) from kv_regions r1, kv_regions r2 where r1.id = a and r2.id = b $$;

create or replace function kv_username(v uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select username from profiles p join kv_villages x on x.owner = p.id where x.id = v), 'Kage') $$;

-- Bônus de lendários vivos na vila
create or replace function kv_legend_bonus(v uuid, b text) returns boolean language sql stable as $$
  select exists (select 1 from kv_legends l join kv_residents r on r.id = l.resident_id
    where l.village_id = v and l.status = 'vila' and l.bonus = b and r.status = 'morador') $$;

-- Multiplicador de equipamento: cada arma em estoque dá +0,5% de poder (até +30%)
create or replace function kv_gear(v uuid) returns numeric language sql stable as $$
  select 1 + least(0.3, kv_has(v, 'armas') * 0.005) $$;
