-- KageVillage · Fase 1 (vila solo)
-- Tabelas com prefixo kv_ para conviver com o banco antigo do AniGuild até a troca.
-- Tempo: 1 dia real = 1 ano na vila. Idade = (agora - nascimento) em dias.

create extension if not exists pg_cron;

-- ===================== Configuração =====================
create table if not exists kv_config (key text primary key, value numeric not null, note text);
insert into kv_config(key, value, note) values
  ('adult_age', 16, 'idade adulta / casamento'),
  ('fertile_min', 18, 'idade mínima para ter filhos'),
  ('fertile_max', 40, 'idade máxima para ter filhos'),
  ('birth_chance_year', 0.35, 'chance de gravidez por ano de jogo'),
  ('max_children', 4, 'filhos por casal'),
  ('gestation_days', 1, 'gestação em dias reais'),
  ('life_min', 60, 'expectativa de vida mínima'),
  ('life_max', 90, 'expectativa de vida máxima'),
  ('food_per_resident', 1, 'comida por morador por dia real'),
  ('house_capacity', 10, 'moradores por casa'),
  ('traveler_hours', 3, 'horas reais entre viajantes'),
  ('traveler_queue', 4, 'máximo de viajantes na fila'),
  ('start_approval', 60, 'aprovação inicial'),
  ('coup_threshold', 15, 'aprovação abaixo disso por coup_days = golpe'),
  ('coup_days', 3, 'dias reais seguidos abaixo do limite'),
  ('tax_default', 10, 'imposto padrão em %'),
  ('income_per_adult', 50, 'ryō produzido por adulto ativo por dia (o imposto pega uma parte)'),
  ('start_food', 40, ''), ('start_wood', 120, ''), ('start_stone', 40, ''), ('start_ryo', 250, '')
on conflict (key) do nothing;

create or replace function kv_cfg(k text) returns numeric language sql stable as
$$ select value from kv_config where key = k $$;

-- ===================== Clãs =====================
create table if not exists kv_clans (
  id serial primary key,
  name text not null unique,
  specialty text not null check (specialty in ('atk','def','chakra','intel','speed','charisma')),
  kekkei text,            -- nome da kekkei genkai (null = clã sem habilidade hereditária)
  kekkei_desc text,
  kekkei_attr text,       -- atributo extra que a kekkei genkai reforça
  rival_id int references kv_clans(id),
  color text not null default '#a1a1aa'
);
insert into kv_clans(name, specialty, kekkei, kekkei_desc, kekkei_attr, color) values
  ('Hoshimura', 'intel', 'Olhos do Vazio', 'Enxergam através de ilusões: +Inteligência e +Defesa.', 'def', '#a78bfa'),
  ('Kurogane', 'def', 'Corpo de Aço', 'A pele endurece como metal: +Resistência.', 'atk', '#94a3b8'),
  ('Moriya', 'charisma', 'Liberação de Madeira', 'Fazem árvores crescerem: constroem mais rápido.', 'def', '#4ade80'),
  ('Kagenui', 'intel', 'Sombra Viva', 'Prendem inimigos na própria sombra: missões mais seguras.', 'chakra', '#fb7185'),
  ('Akabane', 'atk', 'Chama Azul', 'Fogo que não se apaga: +Ataque.', 'chakra', '#60a5fa'),
  ('Hayate', 'speed', 'Vento Cortante', 'Movem-se como o vento: +Velocidade.', 'atk', '#2dd4bf'),
  ('Mizuchi', 'chakra', null, null, null, '#38bdf8'),
  ('Ishida', 'def', null, null, null, '#d6d3d1'),
  ('Tsukishiro', 'charisma', null, null, null, '#f9a8d4'),
  ('Raikou', 'atk', null, null, null, '#facc15')
on conflict (name) do nothing;
update kv_clans set rival_id = (select id from kv_clans where name='Akabane') where name='Hoshimura';
update kv_clans set rival_id = (select id from kv_clans where name='Hoshimura') where name='Akabane';
update kv_clans set rival_id = (select id from kv_clans where name='Kurogane') where name='Moriya';
update kv_clans set rival_id = (select id from kv_clans where name='Moriya') where name='Kurogane';
update kv_clans set rival_id = (select id from kv_clans where name='Hayate') where name='Kagenui';
update kv_clans set rival_id = (select id from kv_clans where name='Kagenui') where name='Hayate';

-- ===================== Vila =====================
create table if not exists kv_villages (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  name text not null,
  country text not null check (country in ('fogo','vento','agua','terra','raio')),
  status text not null default 'ativa' check (status in ('ativa','deposta')),
  tax int not null default 10 check (tax between 0 and 60),
  food numeric not null default 0, wood numeric not null default 0,
  stone numeric not null default 0, ryo numeric not null default 0,
  approval numeric not null default 60,
  low_since timestamptz,                 -- desde quando está abaixo do limite de golpe
  starving_since timestamptz,
  last_tick timestamptz not null default now(),
  next_traveler_at timestamptz not null default now() + interval '2 minutes',
  tutorial int not null default 0,
  record jsonb not null default '{}',    -- recordes da era (nascimentos, gerações etc.)
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create unique index if not exists kv_villages_one_active on kv_villages(owner) where status = 'ativa';

-- ===================== Moradores =====================
create table if not exists kv_residents (
  id bigserial primary key,
  village_id uuid not null references kv_villages(id) on delete cascade,
  status text not null default 'morador' check (status in ('morador','viajante','morto','desertor')),
  name text not null,
  sex text not null check (sex in ('M','F')),
  born_at timestamptz not null,
  lifespan int not null,
  died_at timestamptz,
  death_cause text,
  father_id bigint references kv_residents(id) on delete set null,
  mother_id bigint references kv_residents(id) on delete set null,
  spouse_id bigint references kv_residents(id) on delete set null,
  clan_id int references kv_clans(id),
  kekkei text,
  generation int not null default 1,
  inbreeding int not null default 0,
  atk int not null, def int not null, chakra int not null,
  intel int not null, speed int not null, charisma int not null,
  traits text[] not null default '{}',
  role text not null default 'civil' check (role in ('civil','ninja')),
  job text,                -- profissão civil (null = desocupado)
  rank int not null default 0,   -- 0 genin, 1 chunin, 2 jounin
  xp int not null default 0,
  happiness numeric not null default 60,
  mood numeric not null default 0,       -- modificador temporário (luto, festa), volta a 0 com o tempo
  busy_until timestamptz,                -- em missão
  injured_until timestamptz,
  pregnant_until timestamptz,
  children int not null default 0,
  is_kage boolean not null default false,
  arrived_at timestamptz not null default now()
);
create index if not exists kv_residents_village on kv_residents(village_id, status);

create table if not exists kv_buildings (
  village_id uuid not null references kv_villages(id) on delete cascade,
  kind text not null,
  level int not null default 0,
  building_until timestamptz,
  primary key (village_id, kind)
);

create table if not exists kv_missions (
  id bigserial primary key,
  village_id uuid not null references kv_villages(id) on delete cascade,
  code text not null,
  ninja_ids bigint[] not null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  done boolean not null default false,
  result jsonb
);
create index if not exists kv_missions_open on kv_missions(village_id) where not done;

create table if not exists kv_log (
  id bigserial primary key,
  village_id uuid not null references kv_villages(id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,
  text text not null
);
create index if not exists kv_log_village on kv_log(village_id, id desc);

-- Leitura pública só da própria vila; escrita apenas pelas RPCs (security definer).
alter table kv_config enable row level security;
alter table kv_clans enable row level security;
alter table kv_villages enable row level security;
alter table kv_residents enable row level security;
alter table kv_buildings enable row level security;
alter table kv_missions enable row level security;
alter table kv_log enable row level security;
drop policy if exists r on kv_config; create policy r on kv_config for select using (true);
drop policy if exists r on kv_clans; create policy r on kv_clans for select using (true);
drop policy if exists r on kv_villages; create policy r on kv_villages for select using (owner = auth.uid());
drop policy if exists r on kv_residents; create policy r on kv_residents for select using (exists (select 1 from kv_villages v where v.id = village_id and v.owner = auth.uid()));
drop policy if exists r on kv_buildings; create policy r on kv_buildings for select using (exists (select 1 from kv_villages v where v.id = village_id and v.owner = auth.uid()));
drop policy if exists r on kv_missions; create policy r on kv_missions for select using (exists (select 1 from kv_villages v where v.id = village_id and v.owner = auth.uid()));
drop policy if exists r on kv_log; create policy r on kv_log for select using (exists (select 1 from kv_villages v where v.id = village_id and v.owner = auth.uid()));

-- ===================== Dados de jogo (em funções para ajustar sem migração de tabela) =====================
-- Profissões: produção por dia real com atributo 0 e felicidade 50%.
create or replace function kv_jobs() returns jsonb language sql immutable as $$ select '{
  "agricultor": {"res":"food","base":4,"attr":"def"},
  "pescador":   {"res":"food","base":3.5,"attr":"speed"},
  "lenhador":   {"res":"wood","base":30,"attr":"def"},
  "mineiro":    {"res":"stone","base":20,"attr":"def"},
  "construtor": {"res":null,"base":0,"attr":"def"},
  "policial":   {"res":null,"base":0,"attr":"atk","need":"delegacia"},
  "medico":     {"res":null,"base":0,"attr":"intel","need":"hospital"},
  "professor":  {"res":null,"base":0,"attr":"intel","need":"academia"}
}'::jsonb $$;

-- Construções: custo do próximo nível = base * (nível+1); horas = base_h * (nível+1) / construtores.
create or replace function kv_build_defs() returns jsonb language sql immutable as $$ select '{
  "casa":      {"wood":50,"stone":0,"ryo":0,"hours":2,"max":99,"torre":1},
  "fazenda":   {"wood":40,"stone":20,"ryo":50,"hours":3,"max":5,"torre":1},
  "templo":    {"wood":60,"stone":60,"ryo":150,"hours":6,"max":3,"torre":1},
  "torre":     {"wood":150,"stone":150,"ryo":400,"hours":8,"max":3,"torre":0},
  "academia":  {"wood":100,"stone":60,"ryo":200,"hours":6,"max":3,"torre":2},
  "hospital":  {"wood":80,"stone":100,"ryo":300,"hours":8,"max":3,"torre":3},
  "delegacia": {"wood":80,"stone":80,"ryo":250,"hours":6,"max":3,"torre":3}
}'::jsonb $$;

-- Missões: dificuldade comparada ao poder somado do grupo.
create or replace function kv_mission_defs() returns jsonb language sql immutable as $$ select '{
  "d_gato":     {"rank":"D","name":"Resgatar o gato do senhor feudal","minutes":5,"ryo":120,"xp":10,"diff":60,"risk":0,"torre":1},
  "d_colheita": {"rank":"D","name":"Ajudar na colheita da vila vizinha","minutes":30,"ryo":220,"xp":25,"food":15,"diff":80,"risk":0,"torre":1},
  "d_escolta":  {"rank":"D","name":"Escoltar um mercador até a estrada","minutes":120,"ryo":500,"xp":60,"diff":110,"risk":0.02,"torre":1},
  "c_bandidos": {"rank":"C","name":"Expulsar bandidos da estrada","minutes":180,"ryo":900,"xp":120,"diff":220,"risk":0.06,"torre":2},
  "c_ponte":    {"rank":"C","name":"Proteger o construtor da ponte","minutes":480,"ryo":2000,"xp":260,"wood":80,"stone":60,"diff":320,"risk":0.08,"torre":2},
  "c_fronteira":{"rank":"C","name":"Patrulhar a fronteira por um dia","minutes":1440,"ryo":4200,"xp":500,"diff":380,"risk":0.1,"torre":2}
}'::jsonb $$;

create or replace function kv_first_names(p_sex text) returns text[] language sql immutable as $$
  select case when p_sex = 'M' then array['Kaito','Ren','Daichi','Haru','Sora','Riku','Takeo','Jiro','Kenta','Shin','Hiro','Yuto','Ryuji','Itsuki','Kazu','Tomo','Isamu','Raiden','Akio','Masa','Genji','Tetsu','Yori','Kai','Botan']
  else array['Aiko','Hana','Yume','Mei','Sakiko','Rin','Natsu','Emi','Kaede','Yuki','Mio','Asami','Chiyo','Noa','Tsubaki','Ayane','Haruka','Kiko','Momo','Suzu','Rei','Nami','Fuyu','Sayo'] end $$;

create or replace function kv_age(b timestamptz) returns numeric language sql stable as
$$ select extract(epoch from (now() - b)) / 86400.0 $$;

-- ===================== Utilidades =====================
create or replace function kv_log_add(v uuid, k text, t text) returns void language sql as
$$ insert into kv_log(village_id, kind, text) values (v, k, t) $$;

create or replace function kv_clamp(x numeric, lo numeric, hi numeric) returns numeric language sql immutable as
$$ select greatest(lo, least(hi, x)) $$;

create or replace function kv_rand_traits(p_inbreeding int default 0, p_parent_traits text[] default '{}') returns text[]
language plpgsql volatile as $$
declare
  pool text[] := array['prodigio','preguicoso','leal','ambicioso','fragil','abencoado'];
  heritable text[] := array['prodigio','abencoado','fragil','sangue_lendario'];
  res text[] := '{}';
  t text;
begin
  -- traços hereditários: 30% de chance cada
  foreach t in array coalesce(p_parent_traits, '{}') loop
    if t = any(heritable) and random() < 0.3 and not t = any(res) then res := res || t; end if;
  end loop;
  -- consanguinidade: traço negativo
  if p_inbreeding >= 2 and random() < 0.12 * p_inbreeding then
    res := res || (case when random() < 0.5 then 'fragil' else 'doente' end);
  end if;
  while coalesce(array_length(res,1),0) < 2 and random() < 0.45 loop
    t := pool[1 + floor(random()*array_length(pool,1))::int];
    if not t = any(res) and not (t='fragil' and 'abencoado' = any(res)) and not (t='abencoado' and 'fragil' = any(res)) then
      res := res || t;
    end if;
  end loop;
  return res[1:2];
end $$;

create or replace function kv_lifespan(p_traits text[]) returns int language sql volatile as $$
  select (kv_cfg('life_min') + floor(random() * (kv_cfg('life_max') - kv_cfg('life_min') + 1))
    - case when 'fragil' = any(p_traits) then 15 else 0 end
    - case when 'doente' = any(p_traits) then 20 else 0 end
    + case when 'abencoado' = any(p_traits) then 15 else 0 end)::int $$;

-- Cria um morador sem pais (fundador ou viajante). Idade em anos de jogo.
create or replace function kv_new_stranger(v uuid, p_status text, p_age float8, p_clan int default null, p_sex text default null)
returns bigint language plpgsql volatile as $$
declare
  s text := coalesce(p_sex, case when random() < 0.5 then 'M' else 'F' end);
  names text[] := kv_first_names(s);
  c kv_clans;
  tr text[] := kv_rand_traits();
  a int[] := array[]::int[];
  i int; rid bigint;
begin
  if p_clan is not null then select * into c from kv_clans where id = p_clan; end if;
  for i in 1..6 loop a := a || (10 + floor(random()*31))::int; end loop;
  if c.id is not null then
    a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.specialty)] :=
      a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.specialty)] + 10;
    if c.kekkei_attr is not null then
      a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.kekkei_attr)] :=
        a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.kekkei_attr)] + 5;
    end if;
  end if;
  insert into kv_residents(village_id, status, name, sex, born_at, lifespan, clan_id, kekkei,
      atk, def, chakra, intel, speed, charisma, traits, role, happiness)
  values (v, p_status, names[1 + floor(random()*array_length(names,1))::int], s,
      now() - make_interval(secs => (p_age * 86400)::int), kv_lifespan(tr), c.id, c.kekkei,
      a[1], a[2], a[3], a[4], a[5], a[6], tr,
      case when random() < 0.4 then 'ninja' else 'civil' end, 60)
  returning id into rid;
  return rid;
end $$;

-- Vila do jogador logado (ativa)
create or replace function kv_my_village() returns kv_villages language sql stable security definer set search_path = public as
$$ select * from kv_villages where owner = auth.uid() and status = 'ativa' $$;

create or replace function kv_require_village() returns kv_villages language plpgsql stable security definer set search_path = public as $$
declare v kv_villages;
begin
  select * into v from kv_villages where owner = auth.uid() and status = 'ativa';
  if v.id is null then raise exception 'Você ainda não tem uma vila.'; end if;
  return v;
end $$;

create or replace function kv_bld(v uuid, k text) returns int language sql stable as
$$ select coalesce((select level from kv_buildings where village_id = v and kind = k), 0) $$;

create or replace function kv_power(r kv_residents) returns numeric language sql stable as $$
  select (r.atk * 2 + r.def + r.chakra + r.speed) * (1 + 0.1 * r.rank)
    * case when r.kekkei is not null then 1.1 else 1 end
    * case when 'prodigio' = any(r.traits) then 1.05 else 1 end $$;

-- ===================== Nascimento com herança =====================
create or replace function kv_birth(mom kv_residents) returns bigint language plpgsql volatile as $$
declare
  dad kv_residents;
  cm kv_clans; cd kv_clans;
  child_clan int; child_kk text := null;
  s text := case when random() < 0.5 then 'M' else 'F' end;
  names text[] := kv_first_names(s);
  inb int := 0;
  tr text[];
  attrs text[] := array['atk','def','chakra','intel','speed','charisma'];
  vals int[] := '{}';
  i int; pa numeric; ma numeric; val numeric; bonus numeric;
  legend boolean;
  rid bigint; nm text;
begin
  select * into dad from kv_residents where id = mom.spouse_id;
  if dad.id is null then return null; end if;
  select * into cm from kv_clans where id = mom.clan_id;
  select * into cd from kv_clans where id = dad.clan_id;

  if cm.id is not null and cd.id is not null and cm.id = cd.id then
    child_clan := cm.id;
    inb := greatest(mom.inbreeding, dad.inbreeding) + 1;
    if cm.kekkei is not null and random() < 0.9 then child_kk := cm.kekkei; end if;
  elsif cm.id is not null and cd.id is not null then
    -- clãs diferentes: herda clã e kekkei genkai de um dos pais (50/50), 5% de mutação
    if random() < 0.5 then child_clan := cd.id; child_kk := dad.kekkei; else child_clan := cm.id; child_kk := mom.kekkei; end if;
    if (mom.kekkei is not null or dad.kekkei is not null) and random() < 0.05 then
      child_kk := 'Mutação: ' || coalesce(split_part(dad.kekkei,' ',1), 'Sangue') || ' + ' || coalesce(split_part(mom.kekkei,' ',1), 'Sangue');
    end if;
  elsif cm.id is not null or cd.id is not null then
    child_clan := coalesce(cm.id, cd.id);
    if coalesce(mom.kekkei, dad.kekkei) is not null and random() < 0.4 then child_kk := coalesce(mom.kekkei, dad.kekkei); end if;
  end if;

  tr := kv_rand_traits(inb, mom.traits || dad.traits);
  legend := 'sangue_lendario' = any(mom.traits || dad.traits);
  bonus := case when kv_bld(mom.village_id, 'academia') > 0 then kv_bld(mom.village_id, 'academia') * 2 else 0 end;

  for i in 1..6 loop
    execute format('select ($1).%I, ($2).%I', attrs[i], attrs[i]) into pa, ma using mom, dad;
    val := (pa + ma) / 2.0 * (1 + (-0.10 + random() * 0.25)) + bonus;
    if legend then val := val * 1.2; end if;
    if child_kk is not null and (select kekkei_attr from kv_clans where id = child_clan and kekkei = child_kk) = attrs[i] then val := val + 3; end if;
    if child_kk like 'Mutação%' then val := val + 4; end if;
    vals := vals || kv_clamp(round(val), 1, case when legend then 120 else 100 end)::int;
  end loop;

  nm := names[1 + floor(random()*array_length(names,1))::int];
  insert into kv_residents(village_id, name, sex, born_at, lifespan, father_id, mother_id, clan_id, kekkei, generation, inbreeding,
      atk, def, chakra, intel, speed, charisma, traits, role, happiness)
  values (mom.village_id, nm, s, now(), kv_lifespan(tr), dad.id, mom.id, child_clan, child_kk,
      greatest(mom.generation, dad.generation) + 1, inb,
      vals[1], vals[2], vals[3], vals[4], vals[5], vals[6], tr, 'civil', 70)
  returning id into rid;

  update kv_residents set children = children + 1, pregnant_until = null where id = mom.id;
  update kv_residents set children = children + 1 where id = dad.id;
  update kv_residents set mood = mood + 8 where id in (mom.id, dad.id);
  perform kv_log_add(mom.village_id, 'nascimento',
    format('%s nasceu, filh%s de %s e %s%s.%s', nm, case when s='M' then 'o' else 'a' end, dad.name, mom.name,
      case when child_kk is not null then ' — herdou ' || child_kk else '' end,
      case when 'prodigio' = any(tr) then ' Um prodígio!' else '' end));
  update kv_villages set record = jsonb_set(record, '{births}', to_jsonb(coalesce((record->>'births')::int,0) + 1)) where id = mom.village_id;
  return rid;
end $$;

-- ===================== Processamento (tick) de uma vila =====================
create or replace function kv_process(p_village uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v kv_villages;
  h numeric;               -- horas reais desde o último tick
  d numeric;               -- fração de dia
  jobs jsonb := kv_jobs();
  r kv_residents;
  m kv_missions;
  md jsonb;
  pop int; adults int; houses int; cap int; police int; temple int; farm int;
  food_need numeric; prod_food numeric := 0; prod_wood numeric := 0; prod_stone numeric := 0;
  j jsonb; attrv numeric; amount numeric; mult numeric;
  target numeric; tax_eff numeric; housing_eff numeric; security_eff numeric; food_eff numeric;
  appr numeric; wsum numeric; asum numeric;
  pw numeric; chance numeric; ok boolean; casualty text; names text;
  b record;
  p_birth numeric; country_food numeric := 1; country_mine numeric := 1; country_fish numeric := 1;
  leaders bigint[];
begin
  select * into v from kv_villages where id = p_village for update;
  if v.id is null or v.status <> 'ativa' then return; end if;
  h := extract(epoch from (now() - v.last_tick)) / 3600.0;
  if h < 0.003 then return; end if;     -- ~10 s
  h := least(h, 24 * 14);              -- no máximo 14 dias de recuperação de uma vez
  d := h / 24.0;

  country_food := case v.country when 'fogo' then 1.1 when 'vento' then 0.8 when 'terra' then 0.9 else 1 end;
  country_mine := case v.country when 'terra' then 1.1 else 1 end;
  country_fish := case v.country when 'agua' then 1.1 else 1 end;

  -- 1. Construções prontas
  for b in select * from kv_buildings where village_id = v.id and building_until is not null and building_until <= now() loop
    update kv_buildings set level = level + 1, building_until = null where village_id = v.id and kind = b.kind;
    perform kv_log_add(v.id, 'construcao', format('Construção concluída: %s nível %s.', b.kind, b.level + 1));
  end loop;

  -- 2. Missões concluídas
  for m in select * from kv_missions where village_id = v.id and not done and ends_at <= now() loop
    md := kv_mission_defs() -> m.code;
    select coalesce(sum(kv_power(x)), 0), string_agg(x.name, ', ') into pw, names
      from kv_residents x where x.id = any(m.ninja_ids) and x.status = 'morador';
    if v.country = 'raio' then pw := pw * 1.1; end if;
    chance := kv_clamp(pw / (md->>'diff')::numeric * 0.75, 0.05, 0.97);
    ok := random() < chance;
    casualty := null;
    if ok then
      update kv_villages set ryo = ryo + (md->>'ryo')::numeric,
        food = food + coalesce((md->>'food')::numeric, 0), wood = wood + coalesce((md->>'wood')::numeric, 0),
        stone = stone + coalesce((md->>'stone')::numeric, 0) where id = v.id;
      update kv_residents set xp = xp + (md->>'xp')::int, mood = mood + 2 where id = any(m.ninja_ids);
    else
      update kv_residents set xp = xp + (md->>'xp')::int / 3 where id = any(m.ninja_ids);
      -- falha: risco de ferimento e, raramente, morte
      for r in select * from kv_residents where id = any(m.ninja_ids) and status = 'morador' loop
        if random() < (md->>'risk')::numeric * (case when 'Sombra' = any(string_to_array(coalesce(r.kekkei,''),' ')) then 0.5 else 1 end) then
          update kv_residents set status = 'morto', died_at = now(), death_cause = 'missão: ' || (md->>'name'), spouse_id = spouse_id where id = r.id;
          update kv_residents set mood = mood - 8 where village_id = v.id and status = 'morador' and (id in (r.father_id, r.mother_id, r.spouse_id) or father_id = r.id or mother_id = r.id);
          update kv_residents set mood = mood - 2 where village_id = v.id and status = 'morador';
          casualty := coalesce(casualty || ', ', '') || r.name || ' morreu';
          perform kv_log_add(v.id, 'morte', format('%s morreu na missão "%s". A família está de luto.', r.name, md->>'name'));
        elsif random() < 0.5 then
          update kv_residents set injured_until = now() + make_interval(hours => case when kv_bld(v.id,'hospital') > 0 then 12 else 24 end + floor(random()*24)::int) where id = r.id;
          casualty := coalesce(casualty || ', ', '') || r.name || ' ferido';
        end if;
      end loop;
    end if;
    update kv_residents set busy_until = null where id = any(m.ninja_ids);
    -- promoção por experiência
    update kv_residents set rank = case when xp >= 1500 then 2 when xp >= 400 then 1 else 0 end
      where id = any(m.ninja_ids) and status = 'morador';
    update kv_missions set done = true, result = jsonb_build_object('ok', ok, 'chance', round(chance*100), 'casualty', casualty) where id = m.id;
    perform kv_log_add(v.id, 'missao', format('%s "%s" (%s): %s', case when ok then 'Missão concluída' else 'Missão falhou' end,
      md->>'name', names, case when ok then '+' || (md->>'ryo') || ' ryō' else coalesce(casualty, 'voltaram de mãos vazias') end));
  end loop;

  -- 3. Envelhecimento e morte natural
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and kv_age(born_at) >= lifespan loop
    update kv_residents set status = 'morto', died_at = now(), death_cause = 'velhice' where id = r.id;
    update kv_residents set mood = mood - 6 where village_id = v.id and status = 'morador'
      and (id in (r.father_id, r.mother_id, r.spouse_id) or father_id = r.id or mother_id = r.id);
    perform kv_log_add(v.id, 'morte', format('%s morreu de velhice aos %s anos.', r.name, r.lifespan));
    if r.is_kage then
      perform kv_log_add(v.id, 'kage', 'O Kage morreu. Escolha um sucessor na lista de moradores.');
      update kv_residents set is_kage = false where id = r.id;
    end if;
  end loop;

  -- 4. Nascimentos (gestações que terminaram) e novas gravidezes
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and pregnant_until is not null and pregnant_until <= now() loop
    perform kv_birth(r);
  end loop;
  p_birth := 1 - power(1 - kv_cfg('birth_chance_year'), d);
  update kv_residents f set pregnant_until = now() + make_interval(secs => (kv_cfg('gestation_days') * 86400)::int)
  where f.village_id = v.id and f.status = 'morador' and f.sex = 'F' and f.pregnant_until is null
    and f.spouse_id is not null and f.children < kv_cfg('max_children')
    and kv_age(f.born_at) between kv_cfg('fertile_min') and kv_cfg('fertile_max')
    and exists (select 1 from kv_residents s where s.id = f.spouse_id and s.status = 'morador')
    and random() < p_birth;

  -- 5. Produção
  select count(*), count(*) filter (where kv_age(born_at) >= kv_cfg('adult_age'))
    into pop, adults from kv_residents where village_id = v.id and status = 'morador';
  farm := kv_bld(v.id, 'fazenda');
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and role = 'civil' and job is not null
      and kv_age(born_at) >= kv_cfg('adult_age') and (injured_until is null or injured_until < now()) loop
    j := jobs -> r.job;
    if j ->> 'res' is null then continue; end if;
    execute format('select ($1).%I', j->>'attr') into attrv using r;
    mult := (1 + attrv / 100.0) * (0.7 + 0.6 * r.happiness / 100.0)
      * case when 'preguicoso' = any(r.traits) then 0.7 else 1 end
      * case when 'prodigio' = any(r.traits) then 1.1 else 1 end
      * case when v.approval < 40 then 0.9 else 1 end;
    amount := (j->>'base')::numeric * mult * d;
    if r.job = 'agricultor' then prod_food := prod_food + amount * country_food * (1 + 0.2 * farm);
    elsif r.job = 'pescador' then prod_food := prod_food + amount * country_fish;
    elsif r.job = 'lenhador' then prod_wood := prod_wood + amount;
    elsif r.job = 'mineiro' then prod_stone := prod_stone + amount * country_mine;
    end if;
  end loop;
  food_need := (adults + (pop - adults) * 0.5) * kv_cfg('food_per_resident') * d;

  update kv_villages set
    food = greatest(0, food + prod_food - food_need),
    wood = wood + prod_wood, stone = stone + prod_stone,
    ryo = ryo + adults * kv_cfg('income_per_adult') * d * tax / 100.0
  where id = v.id returning * into v;

  if v.food <= 0 and food_need > prod_food then
    if v.starving_since is null then update kv_villages set starving_since = now() where id = v.id; v.starving_since := now(); end if;
  elsif v.starving_since is not null then
    update kv_villages set starving_since = null where id = v.id; v.starving_since := null;
  end if;

  -- 6. Felicidade
  houses := kv_bld(v.id, 'casa');
  cap := houses * kv_cfg('house_capacity')::int;
  select count(*) into police from kv_residents where village_id = v.id and status = 'morador' and role = 'civil' and job = 'policial' and kv_age(born_at) >= kv_cfg('adult_age');
  temple := kv_bld(v.id, 'templo');
  food_eff := case when v.starving_since is null then 10 else -3 * greatest(1, ceil(extract(epoch from now() - v.starving_since) / 86400.0)) end;
  housing_eff := case when pop > cap then -10 else 5 end;
  security_eff := case when pop < 15 then 5 when police >= ceil(pop / 50.0) then 10 else -5 end;
  tax_eff := case when v.tax = 0 then 10 when v.tax <= 20 then 0 else -5 * ceil((v.tax - 20) / 10.0) end;
  target := 45 + food_eff + housing_eff + security_eff + tax_eff + temple * 5;

  update kv_residents set
    mood = mood * power(0.5, d / 2.0),         -- meia-vida de 2 dias
    happiness = kv_clamp(happiness + (kv_clamp(target + mood
        + case when 'leal' = any(traits) then 3 else 0 end
        + case when 'ambicioso' = any(traits) and not is_kage and role = 'civil' then -5 else 0 end
        + case when is_kage then 10 else 0 end, 0, 100) - happiness) * least(1, d * 2), 0, 100)
  where village_id = v.id and status = 'morador';

  -- 7. Aprovação: média ponderada (líder de clã = morador mais velho de cada clã, peso 3)
  select array_agg(id) into leaders from (
    select distinct on (clan_id) id from kv_residents
    where village_id = v.id and status = 'morador' and clan_id is not null and kv_age(born_at) >= kv_cfg('adult_age')
    order by clan_id, born_at) l;
  select sum(happiness * case when id = any(coalesce(leaders, '{}')) then 3 else 1 end),
         sum(case when id = any(coalesce(leaders, '{}')) then 3 else 1 end)
    into asum, wsum from kv_residents where village_id = v.id and status = 'morador' and kv_age(born_at) >= 6;
  appr := coalesce(asum / nullif(wsum, 0), v.approval);
  update kv_villages set approval = round(appr, 2), last_tick = now(),
    low_since = case when appr < kv_cfg('coup_threshold') then coalesce(low_since, now()) else null end
  where id = v.id returning * into v;

  -- 8. Deserção abaixo de 25%
  if v.approval < 25 then
    for r in select * from kv_residents where village_id = v.id and status = 'morador' and 'ambicioso' = any(traits)
        and not ('leal' = any(traits)) and not is_kage and random() < 1 - power(0.7, d) loop
      update kv_residents set status = 'desertor', died_at = now() where id = r.id;
      update kv_residents set status = 'desertor', died_at = now()
        where id = (select id from kv_residents where village_id = v.id and status = 'morador' and not is_kage
          and (id = r.spouse_id or father_id = r.id or mother_id = r.id) limit 1);
      perform kv_log_add(v.id, 'desercao', format('%s desertou da vila, levando um parente junto.', r.name));
    end loop;
  end if;

  -- 9. Golpe
  if v.low_since is not null and now() - v.low_since >= make_interval(days => kv_cfg('coup_days')::int) then
    update kv_villages set status = 'deposta', ended_at = now() where id = v.id;
    perform kv_log_add(v.id, 'golpe', 'O povo se revoltou. O Kage foi deposto e a vila caiu.');
    return;
  end if;

  -- 10. Viajantes
  while v.next_traveler_at <= now() loop
    if (select count(*) from kv_residents where village_id = v.id and status = 'viajante') < kv_cfg('traveler_queue') then
      perform kv_new_stranger(v.id, 'viajante', 16 + floor(random() * 22),
        case when random() < 0.45 then (select id from kv_clans order by random() limit 1) else null end);
    end if;
    v.next_traveler_at := v.next_traveler_at + make_interval(secs => (kv_cfg('traveler_hours') * 3600)::int);
  end loop;
  update kv_villages set next_traveler_at = v.next_traveler_at where id = v.id;
end $$;

-- Tick global (pg_cron, de hora em hora)
create or replace function kv_tick_all() returns int language plpgsql security definer set search_path = public as $$
declare v record; n int := 0;
begin
  for v in select id from kv_villages where status = 'ativa' loop
    perform kv_process(v.id); n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function kv_tick_all() from public, anon, authenticated;
revoke all on function kv_process(uuid) from public, anon, authenticated;
revoke all on function kv_birth(kv_residents) from public, anon, authenticated;
revoke all on function kv_new_stranger(uuid, text, float8, int, text) from public, anon, authenticated;

do $$ begin
  perform cron.unschedule('kv_tick') where exists (select 1 from cron.job where jobname = 'kv_tick');
  perform cron.schedule('kv_tick', '7 * * * *', 'select public.kv_tick_all()');
end $$;

-- ===================== RPCs do jogador =====================

-- Estado completo (processa a vila antes de devolver)
create or replace function kv_state() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages; last kv_villages;
begin
  select * into v from kv_villages where owner = auth.uid() and status = 'ativa';
  if v.id is null then
    select * into last from kv_villages where owner = auth.uid() order by created_at desc limit 1;
    return jsonb_build_object('village', null, 'fallen', case when last.id is null then null else jsonb_build_object(
      'id', last.id, 'name', last.name, 'ended_at', last.ended_at, 'created_at', last.created_at, 'record', last.record,
      'generations', (select max(generation) from kv_residents where village_id = last.id),
      'population', (select count(*) from kv_residents where village_id = last.id and status <> 'viajante'),
      'survivors', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'clan', (select name from kv_clans where id = clan_id),
          'age', floor(kv_age(born_at)), 'power', round(kv_power(r)))), '[]')
        from kv_residents r where village_id = last.id and status = 'morador' and kv_age(born_at) >= 6)
    ) end);
  end if;
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  if v.status <> 'ativa' then return kv_state(); end if;
  return jsonb_build_object(
    'now', now(),
    'village', to_jsonb(v),
    'buildings', (select coalesce(jsonb_object_agg(kind, jsonb_build_object('level', level, 'building_until', building_until)), '{}') from kv_buildings where village_id = v.id),
    'residents', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('age', round(kv_age(r.born_at), 2), 'power', round(kv_power(r)))
        order by r.is_kage desc, r.born_at), '[]') from kv_residents r where r.village_id = v.id and r.status in ('morador','viajante')),
    'dead', (select count(*) from kv_residents where village_id = v.id and status in ('morto','desertor')),
    'missions', (select coalesce(jsonb_agg(to_jsonb(m) order by m.id desc), '[]') from (select * from kv_missions where village_id = v.id order by id desc limit 15) m),
    'log', (select coalesce(jsonb_agg(to_jsonb(l) order by l.id desc), '[]') from (select * from kv_log where village_id = v.id order by id desc limit 40) l),
    'clans', (select jsonb_agg(to_jsonb(c) order by c.id) from kv_clans c),
    'config', (select jsonb_object_agg(key, value) from kv_config),
    'defs', jsonb_build_object('jobs', kv_jobs(), 'buildings', kv_build_defs(), 'missions', kv_mission_defs())
  );
end $$;

-- Ficha completa de um morador (inclui mortos, para a árvore genealógica)
create or replace function kv_resident(p_id bigint) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r kv_residents; v kv_villages := kv_require_village();
begin
  select * into r from kv_residents where id = p_id and village_id = v.id;
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  return to_jsonb(r) || jsonb_build_object(
    'age', round(kv_age(r.born_at), 2), 'power', round(kv_power(r)),
    'father', (select jsonb_build_object('id', id, 'name', name, 'status', status, 'clan_id', clan_id, 'father_id', father_id, 'mother_id', mother_id) from kv_residents where id = r.father_id),
    'mother', (select jsonb_build_object('id', id, 'name', name, 'status', status, 'clan_id', clan_id, 'father_id', father_id, 'mother_id', mother_id) from kv_residents where id = r.mother_id),
    'spouse', (select jsonb_build_object('id', id, 'name', name, 'status', status, 'clan_id', clan_id) from kv_residents where id = r.spouse_id),
    'grandparents', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'status', g.status, 'clan_id', g.clan_id)), '[]')
       from kv_residents g where g.id in (select unnest(array[p.father_id, p.mother_id]) from kv_residents p where p.id in (r.father_id, r.mother_id))),
    'siblings', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'status', s.status, 'clan_id', s.clan_id)), '[]')
       from kv_residents s where s.id <> r.id and r.mother_id is not null and s.mother_id = r.mother_id),
    'kids', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'status', k.status, 'clan_id', k.clan_id, 'age', floor(kv_age(k.born_at))) order by k.born_at), '[]')
       from kv_residents k where k.father_id = r.id or k.mother_id = r.id)
  );
end $$;

-- Fundar vila (primeira vez ou depois de um golpe, levando um sobrevivente)
create or replace function kv_found(p_name text, p_country text, p_kage_name text, p_kage_sex text, p_survivor bigint default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v uuid; old kv_residents; kid bigint; i int; clan int; s kv_residents;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if exists (select 1 from kv_villages where owner = auth.uid() and status = 'ativa') then raise exception 'Você já tem uma vila ativa.'; end if;
  if length(trim(coalesce(p_name,''))) not between 3 and 24 then raise exception 'O nome da vila precisa ter de 3 a 24 letras.'; end if;
  if length(trim(coalesce(p_kage_name,''))) not between 2 and 16 then raise exception 'O nome do Kage precisa ter de 2 a 16 letras.'; end if;
  if p_country not in ('fogo','vento','agua','terra','raio') then raise exception 'País inválido.'; end if;

  insert into kv_villages(owner, name, country, food, wood, stone, ryo, approval, tax)
  values (auth.uid(), trim(p_name), p_country, kv_cfg('start_food'), kv_cfg('start_wood'), kv_cfg('start_stone'), kv_cfg('start_ryo'), kv_cfg('start_approval'), kv_cfg('tax_default'))
  returning id into v;
  insert into kv_buildings(village_id, kind, level) values (v, 'torre', 1), (v, 'casa', 1);

  -- Kage (avatar do jogador)
  kid := kv_new_stranger(v, 'morador', 24, null, case when p_kage_sex = 'F' then 'F' else 'M' end);
  update kv_residents set name = trim(p_kage_name), is_kage = true, role = 'ninja', rank = 1, xp = 400,
    atk = atk + 8, intel = intel + 8, charisma = charisma + 10 where id = kid;

  -- Sobrevivente da vila anterior
  if p_survivor is not null then
    select * into old from kv_residents r where r.id = p_survivor and r.status = 'morador'
      and r.village_id = (select id from kv_villages where owner = auth.uid() and status = 'deposta' order by ended_at desc limit 1);
    if old.id is null then raise exception 'Esse sobrevivente não está disponível.'; end if;
    update kv_residents set village_id = v, spouse_id = null, busy_until = null, pregnant_until = null, mood = 0, happiness = 60 where id = old.id;
    update kv_residents set spouse_id = null where spouse_id = old.id;
    perform kv_log_add(v, 'chegada', format('%s sobreviveu à queda da vila antiga e veio junto.', old.name));
  end if;

  -- 3 fundadores; pelo menos um com clã, sexos variados para permitir um casal
  clan := (select id from kv_clans where kekkei is not null order by random() limit 1);
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*6), clan, 'M');
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*6), case when random() < 0.5 then (select id from kv_clans order by random() limit 1) else null end, 'F');
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*12), null, null);
  update kv_residents set role = 'civil' where village_id = v and not is_kage;

  perform kv_log_add(v, 'fundacao', format('A vila %s foi fundada no %s. Você é o Kage.', trim(p_name),
    case p_country when 'fogo' then 'País do Fogo' when 'vento' then 'País do Vento' when 'agua' then 'País da Água' when 'terra' then 'País da Terra' else 'País do Raio' end));
  return jsonb_build_object('id', v);
end $$;

-- Profissão / papel
create or replace function kv_assign(p_id bigint, p_role text, p_job text) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; j jsonb;
begin
  perform kv_process(v.id);
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception '% ainda é criança.', r.name; end if;
  if r.busy_until is not null and r.busy_until > now() then raise exception '% está em missão.', r.name; end if;
  if p_role not in ('civil','ninja') then raise exception 'Papel inválido.'; end if;
  if p_role <> r.role and kv_age(r.born_at) >= 30 then raise exception 'Só jovens (até 30 anos) podem trocar entre civil e ninja.'; end if;
  if r.is_kage and p_role = 'civil' then raise exception 'O Kage é sempre ninja.'; end if;
  if p_role = 'civil' and p_job is not null then
    j := kv_jobs() -> p_job;
    if j is null then raise exception 'Profissão inválida.'; end if;
    if j ? 'need' and kv_bld(v.id, j->>'need') = 0 then raise exception 'Essa profissão precisa de %.', j->>'need'; end if;
  end if;
  update kv_residents set role = p_role, job = case when p_role = 'civil' then p_job else null end where id = r.id;
end $$;

-- Aceitar/recusar viajante
create or replace function kv_traveler(p_id bigint, p_accept boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'viajante';
  if r.id is null then raise exception 'Esse viajante já foi embora.'; end if;
  if p_accept then
    update kv_residents set status = 'morador', arrived_at = now(), role = 'civil' where id = r.id;
    perform kv_log_add(v.id, 'chegada', format('%s%s chegou e passou a morar na vila.', r.name,
      coalesce(' do clã ' || (select name from kv_clans where id = r.clan_id), '')));
  else
    delete from kv_residents where id = r.id;
  end if;
  if v.tutorial < 2 then update kv_villages set tutorial = 2 where id = v.id; end if;
end $$;

-- Casamento
create or replace function kv_marry(p_a bigint, p_b bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); a kv_residents; b kv_residents; ca kv_clans; cb kv_clans; effect text;
begin
  perform kv_process(v.id);
  select * into a from kv_residents where id = p_a and village_id = v.id and status = 'morador';
  select * into b from kv_residents where id = p_b and village_id = v.id and status = 'morador';
  if a.id is null or b.id is null then raise exception 'Morador não encontrado.'; end if;
  if a.sex = b.sex then raise exception 'Nesta versão o casal precisa ter um homem e uma mulher para ter filhos.'; end if;
  if a.spouse_id is not null and exists (select 1 from kv_residents where id = a.spouse_id and status = 'morador') then raise exception '% já é casad%.', a.name, case when a.sex='M' then 'o' else 'a' end; end if;
  if b.spouse_id is not null and exists (select 1 from kv_residents where id = b.spouse_id and status = 'morador') then raise exception '% já é casad%.', b.name, case when b.sex='M' then 'o' else 'a' end; end if;
  if kv_age(a.born_at) < kv_cfg('adult_age') or kv_age(b.born_at) < kv_cfg('adult_age') then raise exception 'Os dois precisam ter pelo menos 16 anos.'; end if;
  if a.id in (b.father_id, b.mother_id) or b.id in (a.father_id, a.mother_id)
     or (a.mother_id is not null and a.mother_id = b.mother_id) or (a.father_id is not null and a.father_id = b.father_id) then
    raise exception 'Parentes próximos não podem se casar.';
  end if;
  update kv_residents set spouse_id = b.id, mood = mood + 10 where id = a.id;
  update kv_residents set spouse_id = a.id, mood = mood + 10 where id = b.id;
  select * into ca from kv_clans where id = a.clan_id;
  select * into cb from kv_clans where id = b.clan_id;
  if ca.id is not null and cb.id is not null and ca.id = cb.id then
    update kv_residents set mood = mood + 5 where village_id = v.id and status = 'morador' and clan_id = ca.id;
    effect := format('O clã %s comemora (+5).', ca.name);
  elsif ca.id is not null and cb.id is not null then
    if ca.rival_id = cb.id then
      update kv_residents set mood = mood - 15 where village_id = v.id and status = 'morador' and clan_id in (ca.id, cb.id) and id not in (a.id, b.id);
      effect := format('%s e %s são clãs rivais: os dois estão revoltados (−15).', ca.name, cb.name);
    else
      update kv_residents set mood = mood - 5 where village_id = v.id and status = 'morador' and clan_id in (ca.id, cb.id) and id not in (a.id, b.id);
      effect := format('Os clãs %s e %s temem perder o herdeiro (−5).', ca.name, cb.name);
    end if;
  elsif ca.id is not null or cb.id is not null then
    update kv_residents set mood = mood - 2 where village_id = v.id and status = 'morador' and clan_id = coalesce(ca.id, cb.id) and id not in (a.id, b.id);
    effect := format('O clã %s aceitou, com ressalvas (−2).', coalesce(ca.name, cb.name));
  else
    effect := 'A vila celebra o casamento.';
  end if;
  perform kv_log_add(v.id, 'casamento', format('%s e %s se casaram. %s', a.name, b.name, effect));
  if v.tutorial < 3 then update kv_villages set tutorial = 3 where id = v.id; end if;
  return jsonb_build_object('effect', effect);
end $$;

-- Construir / melhorar
create or replace function kv_build(p_kind text) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); d jsonb := kv_build_defs() -> p_kind; lvl int; n int; builders int; hours numeric; busy int; moriya int;
begin
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  if d is null then raise exception 'Construção inválida.'; end if;
  lvl := kv_bld(v.id, p_kind);
  if lvl >= (d->>'max')::int then raise exception 'Nível máximo.'; end if;
  if (d->>'torre')::int > kv_bld(v.id, 'torre') then raise exception 'Precisa da Torre do Kage nível %.', d->>'torre'; end if;
  if p_kind <> 'torre' and p_kind <> 'casa' and lvl + 1 > kv_bld(v.id, 'torre') + 2 then raise exception 'Melhore a Torre do Kage primeiro.'; end if;
  if exists (select 1 from kv_buildings where village_id = v.id and kind = p_kind and building_until is not null) then raise exception 'Já está em obra.'; end if;
  select count(*) into busy from kv_buildings where village_id = v.id and building_until is not null;
  select count(*), count(*) filter (where kekkei = 'Liberação de Madeira') into builders, moriya from kv_residents
    where village_id = v.id and status = 'morador' and role = 'civil' and job = 'construtor' and kv_age(born_at) >= kv_cfg('adult_age');
  if builders = 0 then raise exception 'Coloque pelo menos um morador como construtor.'; end if;
  if busy >= builders then raise exception 'Todos os construtores estão ocupados (% obra(s)). Coloque mais construtores.', busy; end if;
  n := case when p_kind = 'casa' then 1 else lvl + 1 end;
  if v.wood < (d->>'wood')::numeric * n or v.stone < (d->>'stone')::numeric * n or v.ryo < (d->>'ryo')::numeric * n then
    raise exception 'Recursos insuficientes: precisa de % madeira, % pedra e % ryō.', (d->>'wood')::numeric * n, (d->>'stone')::numeric * n, (d->>'ryo')::numeric * n;
  end if;
  hours := (d->>'hours')::numeric * n / (1 + 0.5 * (builders - busy - 1)) * case when moriya > 0 then 0.7 else 1 end;
  if v.tutorial = 0 and p_kind = 'casa' then hours := 0.05; end if; -- primeira casa do tutorial: 3 minutos
  update kv_villages set wood = wood - (d->>'wood')::numeric * n, stone = stone - (d->>'stone')::numeric * n, ryo = ryo - (d->>'ryo')::numeric * n,
    tutorial = greatest(tutorial, 1) where id = v.id;
  insert into kv_buildings(village_id, kind, level, building_until) values (v.id, p_kind, 0, now() + make_interval(secs => (hours * 3600)::int))
  on conflict (village_id, kind) do update set building_until = excluded.building_until;
end $$;

-- Missão
create or replace function kv_send_mission(p_code text, p_ninjas bigint[]) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); md jsonb := kv_mission_defs() -> p_code; n int; mins numeric; spd numeric;
begin
  perform kv_process(v.id);
  if md is null then raise exception 'Missão inválida.'; end if;
  if (md->>'torre')::int > kv_bld(v.id, 'torre') then raise exception 'Missões rank % precisam da Torre do Kage nível %.', md->>'rank', md->>'torre'; end if;
  n := coalesce(array_length(p_ninjas, 1), 0);
  if n not between 1 and 4 then raise exception 'Escolha de 1 a 4 ninjas.'; end if;
  if (select count(*) from kv_residents where id = any(p_ninjas) and village_id = v.id and status = 'morador' and role = 'ninja'
      and kv_age(born_at) >= 12 and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now())) <> n then
    raise exception 'Algum ninja escolhido está ocupado, ferido ou não está disponível.';
  end if;
  if md->>'rank' = 'C' and exists (select 1 from kv_residents where id = any(p_ninjas) and kv_age(born_at) < 16) then
    raise exception 'Missões rank C não aceitam crianças.';
  end if;
  select avg(speed) into spd from kv_residents where id = any(p_ninjas);
  mins := (md->>'minutes')::numeric * (1.15 - spd / 200.0) * case when v.country = 'vento' then 0.9 else 1 end;
  if p_code = 'd_gato' then mins := (md->>'minutes')::numeric; end if;
  insert into kv_missions(village_id, code, ninja_ids, ends_at) values (v.id, p_code, p_ninjas, now() + make_interval(secs => (mins * 60)::int));
  update kv_residents set busy_until = now() + make_interval(secs => (mins * 60)::int) where id = any(p_ninjas);
end $$;

-- Impostos
create or replace function kv_set_tax(p_tax int) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_process(v.id);
  if p_tax not between 0 and 60 then raise exception 'Imposto entre 0%% e 60%%.'; end if;
  update kv_villages set tax = p_tax where id = v.id;
  perform kv_log_add(v.id, 'conselho', format('O imposto passou de %s%% para %s%%.', v.tax, p_tax));
end $$;

-- Festival: gasta ryō e comida, felicidade temporária para todos
create or replace function kv_festival() returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); pop int; cost_r numeric; cost_f numeric;
begin
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  select count(*) into pop from kv_residents where village_id = v.id and status = 'morador';
  cost_r := 40 * pop; cost_f := 2 * pop;
  if v.ryo < cost_r or v.food < cost_f then raise exception 'O festival custa % ryō e % comida.', cost_r, cost_f; end if;
  if exists (select 1 from kv_log where village_id = v.id and kind = 'festival' and at > now() - interval '1 day') then
    raise exception 'Só um festival por dia.';
  end if;
  update kv_villages set ryo = ryo - cost_r, food = food - cost_f where id = v.id;
  update kv_residents set mood = mood + 12 where village_id = v.id and status = 'morador';
  perform kv_log_add(v.id, 'festival', format('Festival na praça! A vila inteira comemorou (−%s ryō, −%s comida).', cost_r, cost_f));
end $$;

-- Nomear novo Kage (quando o anterior morre ou para passar o cargo)
create or replace function kv_set_kage(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception 'O Kage precisa ser adulto.'; end if;
  update kv_residents set is_kage = false where village_id = v.id;
  update kv_residents set is_kage = true, role = 'ninja', job = null where id = r.id;
  perform kv_log_add(v.id, 'kage', format('%s é o novo Kage da vila.', r.name));
end $$;

grant execute on function kv_state(), kv_resident(bigint), kv_found(text,text,text,text,bigint), kv_assign(bigint,text,text),
  kv_traveler(bigint,boolean), kv_marry(bigint,bigint), kv_build(text), kv_send_mission(text,bigint[]), kv_set_tax(int),
  kv_festival(), kv_set_kage(bigint) to authenticated;
