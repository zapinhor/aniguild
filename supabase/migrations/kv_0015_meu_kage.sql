-- KageVillage 0015: o Kage do jogador treina, viaja para lutar sozinho, sobe de nível e aprende técnicas.

create table if not exists kv_kage (
  resident_id bigint primary key references kv_residents(id) on delete cascade, village_id uuid not null references kv_villages(id) on delete cascade,
  xp int not null default 0, skills jsonb not null default '{}', cleared text[] not null default '{}', wins int not null default 0, losses int not null default 0,
  act text check (act in ('treino','batalha')), act_code text, act_level int, act_start timestamptz, act_end timestamptz, reports jsonb not null default '[]');
create index if not exists kv_kage_v on kv_kage(village_id);
alter table kv_kage enable row level security;

create or replace function kv_kage_defs() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "treinos": {
    "atk": {"name": "Taijutsu com pesos", "desc": "Socos e chutes com pesos nas pernas."},
    "def": {"name": "Cachoeira gelada", "desc": "Resistir à queda d''água sem sair do lugar."},
    "chakra": {"name": "Andar sobre a água", "desc": "Controle fino de chakra nos pés."},
    "intel": {"name": "Estudo de pergaminhos", "desc": "Noites lendo selos e estratégias."},
    "speed": {"name": "Corrida nas árvores", "desc": "Saltos de galho em galho até cair."},
    "charisma": {"name": "Discurso na praça", "desc": "Conversar com o povo e ouvir queixas."}},
  "intensidades": [
    {"name": "Leve", "minutes": 60, "gain": 2, "ryo": 40, "xp": 15, "risk": 0},
    {"name": "Puxado", "minutes": 240, "gain": 5, "ryo": 120, "xp": 50, "risk": 0.05},
    {"name": "Extremo", "minutes": 480, "gain": 8, "ryo": 250, "xp": 90, "risk": 0.15}],
  "tecnicas": {
    "poder": {"name": "Vontade do Fogo", "desc": "+5% de poder do Kage em qualquer luta"},
    "vigor": {"name": "Corpo de aço", "desc": "−15% de ferimentos e de tempo de recuperação"},
    "disciplina": {"name": "Disciplina ninja", "desc": "+10% de ganho nos treinos"},
    "fortuna": {"name": "Caçador de recompensas", "desc": "+15% de ryō nas batalhas"},
    "lideranca": {"name": "Voz de comando", "desc": "+2% de chance nas missões da vila"}},
  "lugares": [
    {"key": "clareira", "name": "Clareira dos Bandidos", "land": "Perto da vila", "minutes": 15, "power": 120, "waves": ["Batedor", "Capanga", "Chefe dos bandidos"], "ryo": 150, "xp": 30, "attr": "atk"},
    {"key": "floresta_morte", "name": "Floresta da Morte", "land": "País do Fogo", "minutes": 30, "power": 180, "waves": ["Sanguessugas", "Tigre faminto", "Centopeia gigante"], "ryo": 300, "xp": 55, "attr": "speed", "items": {"ervas": 3}},
    {"key": "ponte_kannabi", "name": "Ponte Kannabi", "land": "País da Grama", "minutes": 45, "power": 260, "waves": ["Sentinela", "Patrulha da Pedra", "Capitão da patrulha"], "ryo": 480, "xp": 85, "attr": "intel", "items": {"ferro": 5}},
    {"key": "deserto", "name": "Deserto Demoníaco", "land": "País do Vento", "minutes": 60, "power": 360, "waves": ["Saqueadores", "Marionete perdida", "Escorpião gigante"], "ryo": 750, "xp": 125, "attr": "def", "items": {"polvora": 5}},
    {"key": "nevoa", "name": "Ilhas da Névoa", "land": "País da Água", "minutes": 90, "power": 500, "waves": ["Clones de água", "Caçador de ninjas", "Espadachim da Névoa"], "ryo": 1100, "xp": 180, "attr": "speed", "items": {"sal": 8}},
    {"key": "cemiterio", "name": "Cemitério das Montanhas", "land": "Norte do Fogo", "minutes": 120, "power": 680, "waves": ["Lobos das neves", "Discípulo sombrio", "Renegado do Livro Bingo"], "ryo": 1600, "xp": 250, "attr": "chakra", "items": {"pergaminho": 1}},
    {"key": "nuvens", "name": "Vale das Nuvens", "land": "País do Raio", "minutes": 150, "power": 900, "waves": ["Águias do trovão", "Guardião do vale", "Fera do relâmpago", "Mestre do raio"], "ryo": 2300, "xp": 340, "attr": "atk", "items": {"metal_condutor": 8}},
    {"key": "uzushio", "name": "Ruínas de Uzushio", "land": "Mar do Fogo", "minutes": 180, "power": 1150, "waves": ["Selo de fogo", "Selo de sombras", "Espíritos do redemoinho", "Guardião do selo"], "ryo": 3200, "xp": 450, "attr": "intel", "items": {"papel_selo": 8, "cristal_chakra": 1}},
    {"key": "torre_chuva", "name": "Torre da Chuva", "land": "País da Chuva", "minutes": 240, "power": 1450, "waves": ["Caminho Animal", "Caminho Asura", "Caminho Humano", "Caminho Deva"], "ryo": 4500, "xp": 600, "attr": "chakra", "items": {"metal_meteoro": 1}},
    {"key": "vale_fim", "name": "Vale do Fim", "land": "Fronteira do Fogo", "minutes": 300, "power": 1800, "waves": ["Eco dos fundadores", "Raposa de chakra", "Guerreiro lendário", "Sombra do fundador"], "ryo": 7000, "xp": 850, "attr": "def", "items": {"metal_meteoro": 1, "cristal_chakra": 2}}]
}'::jsonb $$;

create or replace function kv_kage_level(p_xp int) returns int language sql immutable set search_path to 'public' as $$ select least(30, 1 + floor(sqrt(greatest(p_xp, 0) / 60.0))::int) $$;
create or replace function kv_kage_skill_of(p_resident bigint, k text) returns int language sql stable set search_path to 'public' as $$
  select coalesce((select (skills->>k)::int from kv_kage where resident_id = p_resident), 0) $$;

-- o poder do Kage conta a técnica "Vontade do Fogo"
create or replace function kv_power(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select (r.atk * 2 + r.def + r.chakra + r.speed) * (1 + 0.1 * r.rank)
    * case when r.kekkei is not null then 1.1 else 1 end
    * case when 'prodigio' = any(r.traits) then 1.05 else 1 end
    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, 'poder') else 1 end $$;

create or replace function kv_kage_gain(r kv_residents, a text, p_lv int, lvl int, campo int) returns int language plpgsql stable set search_path to 'public' as $$
declare val int; cap int := 100 + 4 * lvl; base numeric := (kv_kage_defs()->'intensidades'->(p_lv - 1)->>'gain')::numeric;
begin
  val := (to_jsonb(r)->>a)::int;
  if val >= cap then return 0; end if;
  return least(cap - val, greatest(1, round(base * greatest(0.35, 1.05 - val::numeric / cap) * (1 + 0.1 * campo) * (1 + 0.1 * kv_kage_skill_of(r.id, 'disciplina')))))::int;
end $$;

-- o dano médio de todas as ondas é 70 quando o poder é igual ao pedido; o Kage tem 100 de vida e cada onda varia 25%
create or replace function kv_kage_chance(pw numeric, need numeric, waves int) returns int language sql immutable set search_path to 'public' as $$
  select round(100 / (1 + exp(greatest(-30, least(30, (70 * power(need / greatest(pw, 1), 1.3) - 100) / (0.085 * 70 * power(need / greatest(pw, 1), 1.3) / sqrt(waves) * 1.25)))))::numeric)::int $$;

create or replace function kv_kage_row(v uuid) returns kv_kage language plpgsql set search_path to 'public' as $$
declare k kv_kage; rid bigint := (select id from kv_residents where village_id = v and is_kage and status = 'morador' limit 1);
begin
  if rid is null then return null; end if;
  select * into k from kv_kage where resident_id = rid;
  if k.resident_id is null then insert into kv_kage(resident_id, village_id) values (rid, v) on conflict (resident_id) do nothing returning * into k; end if;
  return k;
end $$;

create or replace function kv_kage_done(p_resident bigint) returns void language plpgsql set search_path to 'public' as $$
declare k kv_kage; r kv_residents; def jsonb; rep jsonb; g int; hp numeric := 100; dmg numeric; n int; i int; rounds jsonb := '[]'; need numeric; pw numeric; win boolean; ryo numeric; first boolean; l0 int; l1 int; vig int; hrs numeric; hurt boolean := false; it text; q numeric; cap int;
begin
  select * into k from kv_kage where resident_id = p_resident and act is not null and act_end <= now() for update skip locked;
  if k.resident_id is null then return; end if;
  select * into r from kv_residents where id = p_resident;
  update kv_kage set act = null, act_code = null, act_level = null, act_start = null, act_end = null where resident_id = p_resident;
  if r.status <> 'morador' then return; end if;
  l0 := kv_kage_level(k.xp); vig := kv_kage_skill_of(r.id, 'vigor');
  if k.act = 'treino' then
    def := kv_kage_defs()->'intensidades'->(k.act_level - 1);
    g := kv_kage_gain(r, k.act_code, k.act_level, l0, kv_bld(k.village_id, 'campo_treino'));
    hurt := random() < (def->>'risk')::numeric * (1 - 0.15 * vig); hrs := 6 * (1 - 0.15 * vig);
    execute format('update kv_residents set %I = %I + $1 where id = $2', k.act_code, k.act_code) using g, r.id;
    k.xp := k.xp + (def->>'xp')::int;
    rep := jsonb_build_object('kind', 'treino', 'code', k.act_code, 'level', k.act_level, 'gain', g, 'xp', (def->>'xp')::int, 'hurt', hurt, 'at', k.act_end);
  else
    select e into def from jsonb_array_elements(kv_kage_defs()->'lugares') e where e->>'key' = k.act_code;
    need := (def->>'power')::numeric; n := jsonb_array_length(def->'waves'); pw := kv_power(r);
    for i in 0..n - 1 loop
      dmg := round(70 * power(need / greatest(pw, 1), 1.3) / n * (0.75 + random() * 0.5) * case when i = n - 1 then 1.3 when i = 0 then 0.7 else 1 end);
      hp := greatest(0, hp - dmg);
      rounds := rounds || jsonb_build_object('foe', def->'waves'->i, 'dmg', dmg, 'hp', hp, 'won', hp > 0);
      exit when hp <= 0;
    end loop;
    win := hp > 0; first := win and not k.act_code = any(k.cleared);
    if win then
      ryo := round((def->>'ryo')::numeric * (1 + 0.15 * kv_kage_skill_of(r.id, 'fortuna')) * case when first then 2 else 1 end);
      perform kv_give(k.village_id, 'ryo', ryo);
      perform kv_auto_income(k.village_id, ryo);
      for it, q in select key, value::numeric from jsonb_each_text(coalesce(def->'items', '{}')) loop perform kv_give(k.village_id, it, q); end loop;
      -- primeira vitória: +3 no atributo do lugar, um pergaminho e ryō em dobro; depois, +1
      cap := 100 + 4 * l0; g := greatest(0, least(cap - (to_jsonb(r)->>(def->>'attr'))::int, case when first then 3 else 1 end));
      execute format('update kv_residents set %I = %I + $1 where id = $2', def->>'attr', def->>'attr') using g, r.id;
      if first then update kv_villages set scrolls = scrolls + 1, prestige = prestige + 5 where id = k.village_id; k.cleared := k.cleared || k.act_code; end if;
      k.wins := k.wins + 1; k.xp := k.xp + (def->>'xp')::int;
      hurt := hp < 25 and random() < 0.5 * (1 - 0.15 * vig); hrs := 4 * (1 - 0.15 * vig);
    else
      k.losses := k.losses + 1; k.xp := k.xp + (def->>'xp')::int / 4; g := 0; hurt := true; hrs := (6 + floor(random() * 7)) * (1 - 0.15 * vig);
    end if;
    rep := jsonb_build_object('kind', 'batalha', 'code', k.act_code, 'win', win, 'first', first, 'rounds', rounds, 'power', round(pw), 'need', need, 'ryo', coalesce(ryo, 0), 'items', case when win then coalesce(def->'items', '{}') else '{}' end,
      'attr', def->>'attr', 'gain', g, 'xp', case when win then (def->>'xp')::int else (def->>'xp')::int / 4 end, 'hurt', hurt, 'at', k.act_end);
  end if;
  l1 := kv_kage_level(k.xp);
  update kv_residents set busy_until = null, injured_until = case when hurt then now() + make_interval(secs => (hrs * 3600)::int) else injured_until end,
    rank = greatest(rank, case when l1 >= 20 then 4 when l1 >= 12 then 3 when l1 >= 5 then 2 else rank end) where id = r.id;
  update kv_kage set xp = k.xp, wins = k.wins, losses = k.losses, cleared = k.cleared,
    reports = (select coalesce(jsonb_agg(e), '[]') from (select e from jsonb_array_elements(jsonb_build_array(rep || jsonb_build_object('up', case when l1 > l0 then l1 end)) || k.reports) with ordinality z(e, o) order by o limit 8) y) where resident_id = r.id;
  perform kv_log_add(k.village_id, 'kage', case when k.act = 'treino' then format('%s terminou o treino: +%s de %s.%s', r.name, g,
      case k.act_code when 'atk' then 'ataque' when 'def' then 'resistência' when 'chakra' then 'chakra' when 'intel' then 'inteligência' when 'speed' then 'velocidade' else 'carisma' end, case when hurt then ' Saiu machucado.' else '' end)
    when win then format('%s venceu sozinho em %s: +%s ryō.', r.name, def->>'name', ryo) else format('%s foi derrotado em %s e voltou ferido.', r.name, def->>'name') end);
  if l1 > l0 then perform kv_log_add(k.village_id, 'kage', format('%s subiu para o nível %s de Kage! Um ponto de técnica para usar.', r.name, l1)); end if;
  if first and need >= 680 then perform kv_feed_add('kage', format('%s, Kage de %s, conquistou %s sozinho.', r.name, (select name from kv_villages where id = k.village_id), def->>'name'), k.village_id); end if;
end $$;

create or replace function kv_kage_ready(v uuid) returns kv_residents language plpgsql set search_path to 'public' as $$
declare r kv_residents;
begin
  select * into r from kv_residents where village_id = v and is_kage and status = 'morador' for update;
  if r.id is null then raise exception 'A vila está sem Kage. Escolha um sucessor em Moradores.'; end if;
  perform kv_kage_row(v);
  if exists (select 1 from kv_kage where resident_id = r.id and act is not null) or r.busy_until > now() then raise exception 'O Kage já está ocupado.'; end if;
  if r.injured_until > now() then raise exception 'O Kage está ferido e precisa se recuperar.'; end if;
  if r.rest_until > now() then raise exception 'O Kage está descansando.'; end if;
  return r;
end $$;
create or replace function kv_kage_go(r kv_residents, p_act text, p_code text, p_lv int, p_min numeric) returns void language plpgsql set search_path to 'public' as $$
declare e timestamptz := now() + make_interval(secs => (p_min * 60)::int);
begin
  update kv_kage set act = p_act, act_code = p_code, act_level = p_lv, act_start = now(), act_end = e where resident_id = r.id;
  update kv_residents set busy_until = e where id = r.id;
end $$;

create or replace function kv_kage_train(p_attr text, p_level int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; d jsonb := kv_kage_defs()->'intensidades'->(p_level - 1);
begin
  perform kv_process(v.id);
  if d is null or p_level < 1 or not (kv_kage_defs()->'treinos') ? p_attr then raise exception 'Treino inválido.'; end if;
  r := kv_kage_ready(v.id);
  if kv_kage_gain(r, p_attr, p_level, kv_kage_level((select xp from kv_kage where resident_id = r.id)), 0) = 0 then raise exception 'Esse atributo está no limite. Suba o nível do Kage para passar dele.'; end if;
  perform kv_take(v.id, 'ryo', (d->>'ryo')::numeric);
  perform kv_kage_go(r, 'treino', p_attr, p_level, (d->>'minutes')::numeric);
end $$;

create or replace function kv_kage_battle(p_place text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; d jsonb; pos int; prev text;
begin
  perform kv_process(v.id);
  select e, o into d, pos from jsonb_array_elements(kv_kage_defs()->'lugares') with ordinality z(e, o) where e->>'key' = p_place;
  if d is null then raise exception 'Lugar inválido.'; end if;
  r := kv_kage_ready(v.id);
  prev := kv_kage_defs()->'lugares'->(pos - 2)->>'key';
  if pos > 1 and not prev = any((select cleared from kv_kage where resident_id = r.id)::text[]) then raise exception 'Vença o lugar anterior primeiro.'; end if;
  perform kv_kage_go(r, 'batalha', p_place, null, (d->>'minutes')::numeric);
end $$;

create or replace function kv_kage_skill(p_skill text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); k kv_kage; used int;
begin
  if not (kv_kage_defs()->'tecnicas') ? p_skill then raise exception 'Técnica inválida.'; end if;
  k := kv_kage_row(v.id);
  if k.resident_id is null then raise exception 'A vila está sem Kage.'; end if;
  select * into k from kv_kage where resident_id = k.resident_id for update;
  select coalesce(sum(value::int), 0) into used from jsonb_each_text(k.skills);
  if used >= kv_kage_level(k.xp) - 1 then raise exception 'Sem pontos de técnica. Suba de nível para ganhar mais.'; end if;
  if coalesce((k.skills->>p_skill)::int, 0) >= 5 then raise exception 'Essa técnica já está no máximo.'; end if;
  update kv_kage set skills = skills || jsonb_build_object(p_skill, coalesce((skills->>p_skill)::int, 0) + 1) where resident_id = k.resident_id;
end $$;

create or replace function kv_kage_now() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); k kv_kage;
begin
  perform kv_process(v.id);
  select * into k from kv_kage where village_id = v.id and act is not null and act_end > now() order by act_end limit 1 for update;
  if k.resident_id is null then raise exception 'O Kage não está treinando nem lutando.'; end if;
  perform kv_pay_scrolls(v.id, kv_rush_cost(k.act_end));
  update kv_kage set act_end = now() where resident_id = k.resident_id;
  perform kv_kage_done(k.resident_id);
  return (select reports->0 from kv_kage where resident_id = k.resident_id);
end $$;

create or replace function kv_my_kage() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); k kv_kage; r kv_residents; l int; campo int := kv_bld(v.id, 'campo_treino');
begin
  perform kv_process(v.id);
  k := kv_kage_row(v.id);
  if k.resident_id is null then return jsonb_build_object('id', null, 'defs', kv_kage_defs()); end if;
  select * into k from kv_kage where resident_id = k.resident_id; select * into r from kv_residents where id = k.resident_id;
  l := kv_kage_level(k.xp);
  return jsonb_build_object('id', r.id, 'level', l, 'xp', k.xp, 'xp0', 60 * power(l - 1, 2), 'xp1', 60 * power(l, 2), 'cap', 100 + 4 * l, 'campo', campo,
    'points', l - 1 - (select coalesce(sum(value::int), 0) from jsonb_each_text(k.skills)), 'skills', k.skills, 'cleared', to_jsonb(k.cleared), 'wins', k.wins, 'losses', k.losses, 'power', round(kv_power(r)),
    'act', case when k.act is null then null else jsonb_build_object('kind', k.act, 'code', k.act_code, 'level', k.act_level, 'start', k.act_start, 'end', k.act_end) end,
    'gains', (select jsonb_object_agg(a, jsonb_build_array(kv_kage_gain(r, a, 1, l, campo), kv_kage_gain(r, a, 2, l, campo), kv_kage_gain(r, a, 3, l, campo))) from unnest(array['atk','def','chakra','intel','speed','charisma']) a),
    'chances', (select jsonb_object_agg(e->>'key', kv_kage_chance(kv_power(r), (e->>'power')::numeric, jsonb_array_length(e->'waves'))) from jsonb_array_elements(kv_kage_defs()->'lugares') e),
    'reports', k.reports, 'defs', kv_kage_defs());
end $$;

do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_process', '  for m in select * from kv_missions where village_id = v.id and not done and ends_at <= now() loop', '  for x in select resident_id from kv_kage where village_id = v.id and act is not null and act_end <= now() loop perform kv_kage_done(x.resident_id); end loop;
  for m in select * from kv_missions where village_id = v.id and not done and ends_at <= now() loop'),
    ('kv_process', '* (1 + 0.05 * b_biblio), 0.05, 0.97)', '* (1 + 0.05 * b_biblio) + 0.02 * coalesce((select kv_kage_skill_of(kg.id, ''lideranca'') from kv_residents kg where kg.village_id = v.id and kg.is_kage and kg.status = ''morador'' limit 1), 0), 0.05, 0.97)')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_kage_defs(), kv_kage_level(int), kv_kage_skill_of(bigint, text), kv_power(kv_residents), kv_kage_gain(kv_residents, text, int, int, int), kv_kage_chance(numeric, numeric, int), kv_kage_row(uuid), kv_kage_done(bigint),
  kv_kage_ready(uuid), kv_kage_go(kv_residents, text, text, int, numeric) from public, anon, authenticated;
revoke all on function kv_kage_train(text, int), kv_kage_battle(text), kv_kage_skill(text), kv_kage_now(), kv_my_kage() from public, anon;
grant execute on function kv_kage_train(text, int), kv_kage_battle(text), kv_kage_skill(text), kv_kage_now(), kv_my_kage() to authenticated;
