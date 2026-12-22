-- Comprar de uma vila escolhida, personagens únicos com especialidade, clãs de cada país e 4 lendários por dia.

-- ========== 1. Mercado: comprar direto da ordem de uma vila ==========
create or replace function kv_buy_from(p_order bigint, p_qty numeric) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); o kv_orders; ask numeric; q numeric; total numeric; vn text; iname text;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'O mercado');
  select * into o from kv_orders where id = p_order and side = 'venda' and open for update;
  if o.id is null then raise exception 'Essa venda já acabou.'; end if;
  if o.village_id = v.id then raise exception 'Essa venda é sua.'; end if;
  if kv_embargoed(v.id, o.village_id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  ask := kv_ask(o.village_id, v.id, o.item, o.price); q := least(floor(coalesce(p_qty, 0)), o.qty - o.filled);
  if ask is null then raise exception 'Essa vila não vende para você.'; end if;
  if q is null or q < 1 then raise exception 'Quantidade inválida.'; end if;
  total := round(q * ask, 2); iname := kv_item_defs()->o.item->>'name'; select name into vn from kv_villages where id = o.village_id;
  perform kv_take(v.id, 'ryo', total); perform kv_give(v.id, o.item, q);
  perform kv_give(o.village_id, 'ryo', total * (1 - kv_fee(o.village_id)));
  update kv_orders set filled = filled + q, open = (filled + q) < qty where id = o.id;
  insert into kv_deals(item, qty, price, seller, buyer, auto) values (o.item, q, ask, o.village_id, v.id, false);
  perform kv_log_add(o.village_id, 'mercado', format('Mercado: %s escolheu a sua venda e comprou %s %s por %s ryō cada.', v.name, q, iname, ask));
  return jsonb_build_object('qty', q, 'price', ask, 'total', total, 'village', vn);
end $$;

-- ========== 2. Clãs de cada país ==========
alter table kv_clans add column if not exists country text;
update kv_clans c set country = m.p, rarity = case when m.r is null then c.rarity else m.r end from (values
  ('Hyuuga','fogo',null),('Senju','fogo',null),('Nara','fogo',null),('Uchiha','fogo',null),('Inuzuka','fogo',null),('Uzumaki','fogo',null),('Akimichi','fogo',null),('Yamanaka','fogo',null),('Aburame','fogo',null),('Sarutobi','fogo',null),('Hatake','fogo',null),
  ('Gekkou','fogo',null),('Hagane','fogo',null),('Haruno','fogo',null),('Ichiraku','fogo',null),('Kamizuki','fogo',null),('Katou','fogo',null),('Kazamatsuri','fogo',null),('Kurama','fogo',null),('Maruboshi','fogo',null),('Might','fogo',null),('Mitarashi','fogo',null),
  ('Mitokado','fogo',null),('Morino','fogo',null),('Namiashi','fogo',null),('Namikaze','fogo',null),('Nohara','fogo',null),('Shimura','fogo',null),('Shirakumo','fogo',null),('Tatami','fogo',null),('Tobitake','fogo',null),('Touji','fogo',null),('Umino','fogo',null),
  ('Utatane','fogo',null),('Uzuki','fogo',null),('Yakushi','fogo',null),('Yamashiro','fogo',null),('Yuuhi','fogo',null),('Akame','fogo',null),('Hijiri','fogo',null),('Rokusho','fogo',null),('Kohaku','fogo',null),('Shiin','fogo',null),('Hagoromo','fogo',null),
  ('Kaguya','agua',3),('Hoozuki','agua',4),('Hoshigaki','agua',8),('Yuki','agua',3),('Terumi','agua',2),('Momochi','agua',8),('Kurosuki','agua',6),('Ringo','agua',5),('Suikazan','agua',5),('Munashi','agua',4),('Kuriarare','agua',4),('Akebino','agua',4),('Tazuna','agua',5),('Wasabi','agua',5),('Wagarashi','agua',2),
  ('Kazekage','vento',1.5),('Irmãos Honrados','vento',5),('Shirogane','vento',10),('Amagiri','vento',5),('Kagetsu','vento',6),('Tenro','vento',2),('Kedoin','vento',2),
  ('Kamizuru','terra',8),('Família do Tsuchikage','terra',1.5),('Tsuchigumo','terra',10),('Oyashiro','terra',6),('Rinha','terra',1.5),('Ryu','terra',1.5),
  ('Yotsuki','raio',10),('Nii','raio',6),('Fuuma','raio',8),('Abumi','raio',5),('Kinuta','raio',5),('Tsuchi','raio',5),('Akado','raio',4),('Tsurugi','raio',4),('Clã de Juugo','raio',2),('Chinoike','raio',0.7)) m(n, p, r)
where c.name = m.n and not c.custom;
-- clã criado por mutação é do país da vila que o fundou
update kv_clans c set country = v.country from kv_villages v where c.custom and v.id = c.founder_village and c.country is null;
create or replace function kv_clan_country() returns trigger language plpgsql set search_path to 'public' as $$ begin
  if new.custom and new.country is null and new.founder_village is not null then select country into new.country from kv_villages where id = new.founder_village; end if; return new; end $$;
drop trigger if exists kv_clan_country on kv_clans; create trigger kv_clan_country before insert or update of founder_village on kv_clans for each row execute function kv_clan_country();

drop function if exists kv_random_clan(boolean, numeric);
-- p_kekkei com p_flat < 1 só triplica a chance de quem tem kekkei genkai: em país com poucos clãs assim, os raros não viram comuns
create or replace function kv_random_clan(p_kekkei boolean default false, p_flat numeric default 1, p_country text default null) returns int language sql volatile set search_path to 'public' as $$
  select id from kv_clans where rarity > 0 and (not p_kekkei or p_flat < 1 or kekkei is not null) and (p_country is null or country is null or country = p_country)
  order by -ln(1 - random()) / (power(rarity, p_flat) * case when p_kekkei and kekkei is not null then 3 else 1 end) limit 1 $$;

-- ========== 3. Personagem do anime: único no mundo, do país do clã dele, com especialidade ==========
alter table kv_characters add column if not exists spec text;
alter table kv_residents add column if not exists spec text;
with civ as (select array['agricultor','lenhador','comerciante','mineiro','pescador','construtor','medico','coletor','ferreiro','policial'] a),
 mix as (select array['ninja','lenhador','ninja','medico_ninja','policial','ninja','ferreiro','ninja','professor','construtor','ninja','mineiro','ninja','medico','ninja','coletor','ninja','policial','comerciante','ninja'] a),
 k as (select id, tier, row_number() over (partition by tier order by id) n from kv_characters),
 fixo as (select u.id::int id, f.s from (values
  ('medico_ninja','145,2767,2405,4643,3151,14082,269534,2009'), ('medico','56693,22248,67289'), ('professor','2011,10791,19253,23154,7571,22648,22649,22000'),
  ('policial','16973,231418,22889,22908,22891,22923,16304,14032,17298,17553,23759,23140'), ('construtor','2006,17197,21365,17199,17535'), ('ferreiro','3710,39606'),
  ('comerciante','17312,17310,23143,23144,63793,16976,23149,31197,17307,67287'), ('pescador','22996,5737,50461,15077,30427'), ('coletor','22247,64449,17557,44981'), ('mineiro','23473')) f(s, ids), unnest(string_to_array(f.ids, ',')) u(id))
update kv_characters c set spec = coalesce((select s from fixo where fixo.id = c.id), case when k.tier >= 3 then 'ninja' when k.tier = 2 then (select a[1 + (k.n % 20)] from mix) else (select a[1 + (k.n % 10)] from civ) end)
from k where k.id = c.id and c.spec is null;
update kv_residents r set spec = c.spec from kv_characters c where c.id = r.char_id and r.spec is distinct from c.spec;

-- especialista rende 50% a mais no que sabe fazer; quem é ninja de vocação luta 10% melhor
create or replace function kv_work_mult(r kv_residents, p_job text) returns numeric language sql immutable set search_path to 'public' as $$
  select (1 + 0.08 * (kv_work_lv(r, p_job) - 1)) * case when r.spec = p_job then 1.5 else 1 end $$;
create or replace function kv_teach(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$
  select least(100, greatest(1, round(r.intel * 0.4 + r.charisma * 0.25 + (r.id * 37 % 21) + greatest(r.rank, 0) * 3 + r.teach_xp + case when r.spec = 'professor' then 20 else 0 end))) $$;
create or replace function kv_power(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select (r.atk * 2 + r.def + r.chakra + r.speed) * (1 + 0.1 * r.rank)
    * coalesce(r.blood, case when r.kekkei is not null then 1.1 else 1 end)
    * case when 'prodigio' = any(r.traits) then 1.05 else 1 end
    * case when r.spec = 'ninja' then 1.1 else 1 end
    * case when r.anbu then 1.15 else 1 end
    * case r.sage when 2 then 1.35 when 1 then 1.15 else 1 end
    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, 'poder') else 1 end $$;

-- quem está em vila ativa (ou em vila caída há menos de 7 dias) não aparece em outro lugar. A vila mestre continua à parte.
create or replace function kv_char_taken(p int) returns boolean language sql stable set search_path to 'public' as $$
  select exists (select 1 from kv_residents r join kv_villages m on m.id = r.village_id where r.char_id = p and r.status in ('morador','viajante','capturado') and not m.master
    and (m.status = 'ativa' or m.ended_at > now() - interval '7 days')) $$;
-- reserva o personagem até o fim da operação: duas vilas convocando ao mesmo tempo nunca levam o mesmo
create or replace function kv_char_claim(p int) returns boolean language plpgsql volatile set search_path to 'public' as $$ begin
  if not pg_try_advisory_xact_lock(4747, p) then return false; end if; return not kv_char_taken(p); end $$;
create or replace function kv_char_from(k kv_characters, v uuid) returns boolean language sql stable set search_path to 'public' as $$
  select k.clan_id is null or (select x.master or c.country is null or c.country = x.country from kv_villages x, kv_clans c where x.id = v and c.id = k.clan_id) $$;

create or replace function kv_known_resident(v uuid, p_top integer default 120, p_min integer default 1, p_max integer default 5) returns bigint language plpgsql set search_path to 'public' as $$
declare ch kv_characters; rid bigint;
begin
  for ch in select t.* from (select k.* from kv_characters k where not k.is_legend and k.blocked is null and k.tier between p_min and p_max and kv_char_from(k, v) and not kv_char_taken(k.id)
      order by k.favourites desc nulls last limit p_top) t order by -ln(1 - random()) / kv_tier_weight(tier) limit 8 loop
    exit when kv_char_claim(ch.id); ch := null;
  end loop;
  if ch.id is null then return null; end if;
  rid := kv_new_stranger(v, 'morador', 17 + floor(random() * 14), ch.clan_id, case when ch.gender = 'Female' then 'F' else 'M' end);
  update kv_residents set name = ch.name, char_id = ch.id, image = ch.image, role = 'ninja', arrived_at = now(),
    atk = least(100, atk + 25), def = least(100, def + 25), chakra = least(100, chakra + 25), intel = least(100, intel + 25),
    speed = least(100, speed + 25), charisma = least(100, charisma + 25),
    traits = array(select t from unnest(traits) t where t not in ('preguicoso','doente','fraco'))
  where id = rid;
  perform kv_spec_role(rid);
  return rid;
end $$;

-- quem não nasceu para ninja chega como civil, já no ofício dele se a vila tem o prédio
create or replace function kv_spec_role(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare r kv_residents; j jsonb;
begin
  select * into r from kv_residents where id = p_id; j := kv_jobs()->r.spec;
  if r.spec is null or j is null or r.spec = 'professor' then return; end if;
  update kv_residents set role = 'civil', student_since = null, job = case when not j ? 'need' or kv_bld(r.village_id, j->>'need') > 0 then r.spec end where id = p_id;
  execute format('update kv_residents set %1$I = greatest(%1$I, least(100, %1$I + 15)) where id = $1', j->>'attr') using p_id;
end $$;

create or replace function kv_new_stranger(v uuid, p_status text, p_age double precision, p_clan integer default null, p_sex text default null) returns bigint language plpgsql set search_path to 'public' as $$
declare
  ch kv_characters; s text; c kv_clans; tr text[] := kv_rand_traits(); vl kv_villages;
  a int[] := array[]::int[]; i int; rid bigint; base int := 10; spread int := 31; lv int := kv_traveler_level((random() * 100)::numeric);
begin
  select * into vl from kv_villages where id = v;
  if p_status = 'viajante' and p_clan is null and p_sex is null and lv >= 2 then
    for ch in select * from kv_characters k where not k.is_legend and k.blocked is null and k.tier between (case when lv = 2 then 1 else lv end) and lv and kv_char_from(k, v) and not kv_char_taken(k.id)
        order by -ln(1 - random()) / kv_tier_weight(k.tier) limit 8 loop
      exit when kv_char_claim(ch.id); ch := null;
    end loop;
  end if;
  if ch.id is not null then
    s := case when ch.gender = 'Female' then 'F' else 'M' end;
    p_clan := ch.clan_id; base := 25; spread := 36;
  else
    s := coalesce(p_sex, case when random() < 0.5 then 'M' else 'F' end);
    -- o clã sorteado passa a ser sempre um dos clãs do país da vila
    if p_clan is not null and not vl.master then p_clan := kv_random_clan(p_status = 'morador' and (select kekkei is not null from kv_clans where id = p_clan), case when p_status = 'morador' then 0.5 else 1 end, vl.country); end if;
  end if;
  if p_clan is not null then select * into c from kv_clans where id = p_clan; end if;
  for i in 1..6 loop a := a || (base + floor(random()*spread))::int; end loop;
  if c.id is not null then
    a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.specialty)] :=
      a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.specialty)] + 10;
    if c.kekkei_attr is not null then
      a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.kekkei_attr)] :=
        a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.kekkei_attr)] + 5;
    end if;
  end if;
  insert into kv_residents(village_id, status, name, sex, born_at, lifespan, clan_id, kekkei,
      atk, def, chakra, intel, speed, charisma, traits, role, happiness, char_id, image)
  values (v, p_status, coalesce(ch.name, kv_pick_name(v, s)), s,
      now() - make_interval(secs => (p_age * 86400)::int),
      kv_lifespan(tr) + case when c.name = 'Uzumaki' then 10 else 0 end, c.id, c.kekkei,
      a[1], a[2], a[3], a[4], a[5], a[6], tr,
      case when ch.id is not null or random() < 0.4 then 'ninja' else 'civil' end, 60, ch.id, ch.image)
  returning id into rid;
  if ch.id is not null then perform kv_spec_role(rid); end if;
  return rid;
end $$;

-- a ficha do personagem leva a especialidade para o morador
do $do$ declare d text := pg_get_functiondef('public.kv_resident_char()'::regprocedure); begin
  if position('new.spec' in d) = 0 then
    if position('new.tier := c.tier;' in d) = 0 or position('then new.tier := 0;' in d) = 0 then raise exception 'kv_resident_char mudou'; end if;
    execute replace(replace(d, 'new.tier := c.tier;', 'new.tier := c.tier; new.spec := c.spec;'), 'then new.tier := 0;', 'then new.tier := 0; new.spec := null;'); end if;
  -- personagem do anime pode trocar entre civil e ninja em qualquer idade
  d := pg_get_functiondef('public.kv_assign(bigint,text,text)'::regprocedure);
  if position('r.char_id is null' in d) = 0 then
    if position('and not r.is_legend and not (r.role' in d) = 0 then raise exception 'kv_assign mudou'; end if;
    execute replace(d, 'and not r.is_legend and not (r.role', 'and not r.is_legend and r.char_id is null and not (r.role'); end if;
  -- sobrevivente de vila caída não volta se o personagem já apareceu em outra vila
  d := pg_get_functiondef('public.kv_found(text,text,text,text,bigint,text)'::regprocedure);
  if position('kv_char_taken' in d) = 0 then
    if position('if old.id is null then raise exception ''Esse sobrevivente não está disponível.''; end if;' in d) = 0 then raise exception 'kv_found mudou'; end if;
    execute replace(d, 'if old.id is null then raise exception ''Esse sobrevivente não está disponível.''; end if;', 'if old.id is null then raise exception ''Esse sobrevivente não está disponível.''; end if;
    if exists (select 1 from kv_residents z join kv_villages zv on zv.id = z.village_id where z.char_id = old.char_id and z.id <> old.id and z.status in (''morador'',''viajante'') and zv.status = ''ativa'' and not zv.master) then raise exception ''% já recomeçou a vida em outra vila.'', old.name; end if;   -- kv_char_taken'); end if;
  -- roleta do Kage: chances iguais entre os clãs do país
  d := pg_get_functiondef('public.kv_kage_clan_roll()'::regprocedure);
  if position('v.country' in d) = 0 then
    if position('where not coalesce(custom, false) order by' in d) = 0 then raise exception 'roleta mudou'; end if;
    execute replace(d, 'where not coalesce(custom, false) order by', 'where not coalesce(custom, false) and (country is null or country = v.country or v.master) order by'); end if;
  d := pg_get_functiondef('public.kv_summon()'::regprocedure);
  if position('''spec''' in d) = 0 then
    if position('''student'', r.rank < 0' in d) = 0 then raise exception 'kv_summon mudou'; end if;
    execute replace(d, '''student'', r.rank < 0', '''spec'', r.spec, ''role'', r.role, ''student'', r.role = ''ninja'' and r.rank < 0'); end if;
end $do$;

create or replace function kv_summon_odds() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return (with f as (select tier, count(*) n from kv_characters k where not k.is_legend and k.blocked is null and kv_char_from(k, v.id) and not kv_char_taken(k.id) group by tier)
    select jsonb_build_object('raro', kv_cfg('drop_raro'), 'anime', kv_cfg('drop_anime'), 'elite', kv_cfg('drop_elite'), 'kage', kv_cfg('drop_kage'), 'deus', kv_cfg('drop_deus'),
      'free', jsonb_build_object('anime', coalesce((select sum(n) from f where tier <= 2), 0), 'elite', coalesce((select n from f where tier = 3), 0), 'kage', coalesce((select n from f where tier = 4), 0), 'deus', coalesce((select n from f where tier = 5), 0))));
end $$;

-- ========== 4. Lendários: 4 por dia, um de cada missão ==========
alter table kv_events add column if not exists slot timestamptz; alter table kv_events add column if not exists story text;
alter table kv_event_entries add column if not exists gift numeric not null default 0;
create unique index if not exists kv_events_slot on kv_events(slot) where slot is not null;
-- os 4 horários do dia (São Paulo: 8h, 12h, 16h e 20h), cada um com uma missão; a ordem muda todo dia. Cada evento dura 12 horas.
create or replace function kv_event_slots(p_at timestamptz default now()) returns table(slot timestamptz, method text) language sql stable set search_path to 'public' as $$
  with d as (select (p_at at time zone 'America/Sao_Paulo')::date dia)
  select ((d.dia + make_interval(hours => 4 + 4 * n::int)) at time zone 'America/Sao_Paulo'), m from d, lateral (select m, row_number() over (order by md5(d.dia::text || m)) n from unnest(array['captura','escolta','resgate','alianca']) m) z order by 1 $$;

create or replace function kv_spawn_events() returns void language plpgsql set search_path to 'public' as $$
declare z record; l kv_legends; g kv_regions; nm text; st text; o text;
begin
  for z in select * from (select * from kv_event_slots(now() - interval '1 day') union all select * from kv_event_slots()) s where s.slot <= now() and s.slot > now() - interval '9 hours' and not exists (select 1 from kv_events e where e.slot = s.slot) order by s.slot loop
    select * into l from kv_legends where status = 'disponivel' order by next_event_at > now(), random() limit 1;
    exit when l.char_id is null;
    select * into g from kv_regions where kind = any(case z.method when 'captura' then array['floresta','montanha'] when 'escolta' then array['fronteira','campo'] when 'resgate' then array['covil','ruinas'] else array['ilha','montanha','floresta'] end) order by random() limit 1;
    select name, case when gender = 'Female' then 'a' else 'o' end into nm, o from kv_characters where id = l.char_id;
    st := format(case z.method
      when 'captura' then (array['%1$s foi vist%2$s sozinh%2$s em %3$s e não quer conversa. Rastreie, cerque e vença a luta para trazer %1$s à sua vila.', 'Rastros de chakra levam a %3$s. %1$s está de passagem e só respeita quem consegue alcançar e dominar.'])[1 + floor(random() * 2)::int]
      when 'escolta' then (array['%1$s precisa atravessar %3$s, e há caçadores de recompensa no caminho. Proteja a viagem até o fim.', '%1$s carrega um pergaminho secreto por %3$s. Quem garantir a travessia ganha um novo morador.'])[1 + floor(random() * 2)::int]
      when 'resgate' then (array['Renegados prenderam %1$s em %3$s. Entre sem ser visto, solte e trate os ferimentos antes que seja tarde.', '%1$s caiu numa armadilha de selos em %3$s. Só uma equipe esperta, com bons médicos, tira %1$s de lá com vida.'])[1 + floor(random() * 2)::int]
      else (array['%1$s montou acampamento em %3$s e ouve propostas. Mande um embaixador e um presente, e mostre que o seu povo é feliz.', 'Cansad%2$s de lutar, %1$s procura um lar. O embaixador mais convincente, o melhor presente e o povo mais feliz pesam na escolha.'])[1 + floor(random() * 2)::int] end, nm, o, g.name);
    insert into kv_events(char_id, method, region_id, ends_at, slot, story) values (l.char_id, z.method, g.id, now() + interval '12 hours', z.slot, st);
    update kv_legends set status = 'evento' where char_id = l.char_id;
    perform kv_feed_add('lendario', format('%s em %s! Missão de %s aberta por 12 horas.', nm, g.name, case z.method when 'alianca' then 'aliança' else z.method end));
    insert into kv_log(village_id, kind, text) select id, 'lendario', format('Lendário: %s em %s. Missão de %s aberta por 12 horas.', nm, g.name, case z.method when 'alianca' then 'aliança' else z.method end) from kv_villages where status = 'ativa' and kv_torre(id) >= 5;
  end loop;
end $$;

drop function if exists kv_event_enter(integer, bigint[]);
create or replace function kv_event_enter(p_event integer, p_ninjas bigint[], p_gift numeric default 0) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_events; sc numeric; until_t timestamptz := now() + interval '6 hours';
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 5, 'Eventos de lendários');
  select * into e from kv_events where id = p_event and not resolved and ends_at > now();
  if e.id is null then raise exception 'Esse evento já terminou.'; end if;
  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and is_legend) >= kv_cfg('max_legends') then
    raise exception 'Sua vila já tem % lendários vivos.', kv_cfg('max_legends'); end if;
  if e.method = 'estrategia' then raise exception 'Este lendário se conquista resolvendo o enigma.'; end if;
  perform 1 from kv_villages where id = v.id for update;
  if exists (select 1 from kv_event_entries where event_id = e.id and village_id = v.id and (cardinality(ninja_ids) > 0 or e.method = 'felicidade')) then raise exception 'Sua vila já participa.'; end if;
  p_gift := case when e.method = 'alianca' then floor(coalesce(p_gift, 0)) else 0 end;
  if e.method = 'captura' then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 4, until_t, 0, 16);
    select sum(atk * 2 + speed) * kv_gear(v.id) + kv_bld(v.id, 'torre_vigia') * 40 into sc from kv_residents where id = any(p_ninjas);
  elsif e.method = 'alianca' then
    if p_gift < 500 or p_gift > 20000 then raise exception 'O presente precisa ser de 500 a 20.000 ryō.'; end if;
    perform kv_take_ninjas(v.id, p_ninjas, 1, 1, until_t, 0, 16); perform kv_take(v.id, 'ryo', p_gift);
    select charisma * 3 + (select avg(happiness) from kv_residents where village_id = v.id and status = 'morador') * 2 + sqrt(p_gift) * 2 into sc from kv_residents where id = p_ninjas[1];
  elsif e.method = 'duelo' then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 1, until_t, 0, 16);
    select kv_power(r) * kv_gear(v.id) into sc from kv_residents r where r.id = p_ninjas[1];
  elsif e.method in ('escolta', 'comboio') then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 4, until_t, 0, 16);
    select sum(def * 2 + atk) + kv_bld(v.id, 'muralha') * 40 into sc from kv_residents where id = any(p_ninjas);
  elsif e.method in ('resgate', 'cura') then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 4, until_t, 0, 14);
    select sum(intel * 2 + chakra) + kv_bld(v.id, 'hospital') * 60
      + 30 * (select count(*) from kv_residents where village_id = v.id and status = 'morador' and job = 'medico') into sc from kv_residents where id = any(p_ninjas);
  else p_ninjas := '{}'; sc := 0;
  end if;
  insert into kv_event_entries(event_id, village_id, ninja_ids, score, gift) values (e.id, v.id, p_ninjas, sc, p_gift)
  on conflict (event_id, village_id) do update set ninja_ids = excluded.ninja_ids, score = excluded.score, gift = excluded.gift;
end $$;

create or replace function kv_finish_event(p_event integer, p_winner uuid) returns void language plpgsql set search_path to 'public' as $$
declare e kv_events; nm text; vn text; en record; r record; hurt text; risk numeric;
begin
  select * into e from kv_events where id = p_event and not resolved for update;
  if e.id is null then return; end if;
  select name into nm from kv_characters where id = e.char_id;
  update kv_events set resolved = true, winner = p_winner where id = e.id;
  risk := case e.method when 'captura' then 0.25 when 'escolta' then 0.15 when 'resgate' then 0.15 else 0 end;
  select name into vn from kv_villages where id = p_winner;
  if e.slot is not null then
    for en in select * from kv_event_entries where event_id = e.id loop
      hurt := null;
      for r in select * from kv_residents where id = any(en.ninja_ids) and status = 'morador' loop
        if random() < risk then update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '8 hours'), xp = xp + 60 where id = r.id; hurt := coalesce(hurt || ', ', '') || r.name;
        else update kv_residents set xp = xp + 60 where id = r.id; end if;
      end loop;
      if en.village_id is distinct from p_winner then
        if en.gift > 0 then perform kv_give(en.village_id, 'ryo', floor(en.gift / 2)); end if;
        perform kv_log_add(en.village_id, 'lendario', format('%s %s. Sua equipe ganhou 60 de experiência%s%s.', nm, coalesce('escolheu ' || vn, 'partiu sozinho'), case when en.gift > 0 then ' e metade do presente voltou' else '' end, coalesce('. Feridos: ' || hurt, '')));
      elsif hurt is not null then perform kv_log_add(en.village_id, 'hospital', format('Feridos na missão do lendário: %s.', hurt)); end if;
    end loop;
  end if;
  if p_winner is null then
    update kv_legends set status = 'disponivel', next_event_at = now() + interval '1 day' where char_id = e.char_id;
    perform kv_feed_add('lendario', format('%s partiu sem se juntar a nenhuma vila.', nm));
    return;
  end if;
  perform kv_spawn_legend(e.char_id, p_winner);
  update kv_villages set prestige = prestige + 100 where id = p_winner;
  update kv_residents set mood = mood + 10 where village_id = p_winner and status = 'morador';
  perform kv_log_add(p_winner, 'lendario', format('LENDÁRIO! %s se juntou à vila (+100 prestígio).', nm));
  perform kv_feed_add('lendario', format('%s agora vive em %s!', nm, vn), p_winner);
end $$;

do $do$ declare d text := pg_get_functiondef('public.kv_legends_info()'::regprocedure); begin
  if position('''today''' in d) > 0 then return; end if;
  if position('''question'', e.puzzle->>''question''' in d) = 0 or position('return jsonb_build_object(' in d) = 0 or position('''ninjas'', ninja_ids)' in d) = 0 then raise exception 'kv_legends_info mudou'; end if;
  d := replace(d, '''question'', e.puzzle->>''question''', '''story'', e.story, ''question'', e.puzzle->>''question''');
  d := replace(d, '''ninjas'', ninja_ids)', '''ninjas'', ninja_ids, ''gift'', gift)');
  execute replace(d, 'return jsonb_build_object(', 'return jsonb_build_object(
    ''today'', (select jsonb_agg(jsonb_build_object(''at'', s.slot, ''method'', s.method, ''name'', k.name, ''image'', k.image, ''open'', e.id is not null and not e.resolved, ''winner'', w.name, ''done'', coalesce(e.resolved, false)) order by s.slot)
      from kv_event_slots() s left join kv_events e on e.slot = s.slot left join kv_characters k on k.id = e.char_id left join kv_villages w on w.id = e.winner),');
end $do$;

revoke all on function kv_event_slots(timestamptz), kv_char_taken(int), kv_char_claim(int), kv_char_from(kv_characters, uuid), kv_spec_role(bigint), kv_random_clan(boolean, numeric, text), kv_clan_country(), kv_known_resident(uuid, int, int, int), kv_new_stranger(uuid, text, double precision, int, text) from public, anon, authenticated;
revoke all on function kv_buy_from(bigint, numeric), kv_event_enter(int, bigint[], numeric) from public, anon; grant execute on function kv_buy_from(bigint, numeric), kv_event_enter(int, bigint[], numeric) to authenticated;
