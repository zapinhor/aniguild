-- Jinchuuriki: a vila que tem uma besta com cauda escolhe um ninja para guardá-la no corpo.
-- Ele continua um morador comum. Todos os atributos sobem já no começo e crescem com o controle, num ritmo que depende de chakra, poder e carisma.
-- Enquanto não controla, a besta tenta tomar o corpo dele: vêm sinais com 12 horas de antecedência e, se ela vencer, ataca a vila.
set local lock_timeout = '4s';
alter table kv_residents add column if not exists jin jsonb;   -- resumo que a ficha e as contas de poder leem: t caudas, s forma, c controle, b amizade, e selo, m quanto cada atributo sobe, w fim do sinal de perigo
alter table kv_beasts add column if not exists host_until timestamptz, add column if not exists bond0 numeric not null default 0;   -- prazo do selo provisório e a amizade que passa para o próximo
create table if not exists kv_jin (
  tails int primary key references kv_beasts(tails), resident_id bigint not null unique references kv_residents(id) on delete cascade, village_id uuid not null references kv_villages(id) on delete cascade,
  since timestamptz not null default now(), fit int not null default 0, control numeric not null default 0, bond numeric not null default 0, seal numeric not null default 80, stage int not null default 1,
  focus text not null default 'equilibrio', tick_at timestamptz not null default now(), calm_until timestamptz not null default now(), warn_at timestamptz, warn_until timestamptz, sign text, guard bigint[] not null default '{}',
  seal_at timestamptz, wins int not null default 0, losses int not null default 0, p0 numeric not null default 0, a0 jsonb not null default '[]', hist jsonb not null default '[]', track jsonb not null default '[]');
create index if not exists kv_jin_village on kv_jin(village_id);
alter table kv_jin enable row level security; revoke all on kv_jin from public, anon, authenticated;

-- ===== contas =====
create or replace function kv_jin_m(r kv_residents) returns numeric language sql immutable as $$ select case when r.jin is null then 0 else (r.jin->>'m')::numeric end $$;
-- quem já guardou cada besta no anime
create or replace function kv_jin_canon(t int) returns int[] language sql immutable as $$
  select case t when 1 then array[1662] when 2 then array[15362] when 3 then array[23222, 14082] when 4 then array[23221] when 5 then array[23223] when 6 then array[23219] when 7 then array[23220] when 8 then array[18473] else array[56691, 7302, 17, 2535] end $$;
-- compatibilidade de 0 a 100: chakra (o quanto o corpo aguenta), poder (o quanto tira da besta) e carisma (a relação com ela), sempre sem contar a própria besta
create or replace function kv_jin_fit(r kv_residents, t int) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('c', c, 'p', p, 'k', k, 'u', u, 'n', n, 'f', f, 'fit', least(100, c + p + k + u + n + f)) from (select round(40 * least(1, r.chakra / 180.0))::int c,
    round(30 * least(1, kv_power(jsonb_populate_record(r, '{"jin": null}')) / 1400))::int p, round(30 * least(1, r.charisma / 140.0))::int k,
    case when exists (select 1 from kv_clans where id = r.clan_id and name = 'Uzumaki') then 15 else 0 end u, case when r.char_id = any(kv_jin_canon(t)) then 25 else 0 end n,
    case when r.is_kage or exists (select 1 from kv_residents g where g.village_id = r.village_id and g.is_kage and g.status = 'morador' and (g.id in (r.spouse_id, r.father_id, r.mother_id) or r.id in (g.father_id, g.mother_id) or g.father_id = r.father_id or g.mother_id = r.mother_id)) then 5 else 0 end f) z $$;
create or replace function kv_jin_stage(c numeric, b numeric) returns int language sql immutable as $$ select case when c < 15 then 1 when c < 35 then 2 when c < 60 then 3 when c < 85 or b < 60 then 4 else 5 end $$;
-- quanto cada atributo sobe: começa perto de +25% e chega a cerca de +150%; a última parte só vem com a amizade da besta
create or replace function kv_jin_mult(c numeric, b numeric, fit numeric, t int) returns numeric language sql immutable as $$
  select round((case when c < 15 then 0.25 + 0.15 * c / 15 when c < 35 then 0.40 + 0.25 * (c - 15) / 20 when c < 60 then 0.65 + 0.35 * (c - 35) / 25 when c < 85 then 1.00 + 0.25 * (c - 60) / 25 when b < 60 then 1.25 else 1.25 + 0.25 * (c - 85) / 15 end)
    * (0.85 + 0.3 * fit / 100) * (0.9 + 0.025 * t), 3) $$;
create or replace function kv_jin_beast_power(t int, c numeric) returns numeric language sql immutable as $$ select (5000 + 1500 * t) * (1.4 - c / 100) $$;
create or replace function kv_jin_seal_cost(t int) returns numeric language sql immutable as $$ select 2500 + 500 * t $$;
-- ritmo por dia, risco de crise por dia e chance de segurar a besta
create or replace function kv_jin_rates(j kv_jin, r kv_residents) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('control', case when j.control >= 100 then 0 else round((2 + 5 * j.fit / 100.0) * (1.25 - 0.05 * j.tails) * act * case j.focus when 'dominar' then 1.4 when 'amizade' then 0.6 when 'selo' then 0.3 else 1 end, 2) end,
    'bond', round(case j.focus when 'dominar' then -0.5 else (1 + 4 * car) * (0.6 + 0.6 * r.happiness / 100) * case j.focus when 'amizade' then 2.5 when 'selo' then 0.5 else 1 end end, 2),
    'seal', case when j.stage = 5 then 0 else round(-(4 + 0.6 * j.tails) * (1 - j.control / 150) * case j.focus when 'dominar' then 1.5 else 1 end + case j.focus when 'selo' then 16 else 0 end, 2) end,
    'act', act, 'crisis', case when j.stage = 5 then 0 else round(kv_clamp(0.30 * power(1 - j.control / 100, 1.2) + 0.35 * (1 - j.seal / 100) - 0.20 * j.bond / 100 + case when r.happiness < 40 then 0.1 else 0 end, 0.02, 0.7) * case when j.control >= 85 then 0.3 else 1 end, 3) end,
    'vigil', vig, 'resist', round(kv_clamp(15 + 0.45 * j.control + 0.25 * j.seal + 0.15 * j.bond + 10 * car + vig - j.tails, 5, 97)))
  from (select least(1, r.charisma / 140.0) car, case when r.injured_until > now() then 0.5 when r.busy_until > now() then 1.25 else 1 end act,
    case when j.guard = '{}' then 0 else round(least(20, 20 * coalesce((select sum(kv_power(g)) from kv_residents g where g.id = any(j.guard) and g.status = 'morador'), 0) / (3000 + 300 * j.tails))) end vig) z $$;
create or replace function kv_beast_moves(t int) returns text[] language sql immutable as $$ select case t
  when 1 then array['Escudo de Areia da Besta', 'Garra de Areia', 'Canhão de Vento e Areia', 'Prisão do Deserto Vivo', 'Bijuu Dama']
  when 2 then array['Garras em Chamas Azuis', 'Manto de Chamas Azuis', 'Rugido de Fogo Azul', 'Salto da Gata Flamejante', 'Bijuu Dama']
  when 3 then array['Carapaça de Coral', 'Névoa Alucinógena', 'Prisão de Coral', 'Maremoto da Tartaruga', 'Bijuu Dama']
  when 4 then array['Punho de Lava', 'Armadura de Lava', 'Chute do Rei Macaco', 'Vulcão da Montanha das Flores', 'Bijuu Dama']
  when 5 then array['Punho a Vapor', 'Armadura de Vapor', 'Investida dos Cinco Chifres', 'Vapor em Ebulição', 'Bijuu Dama']
  when 6 then array['Bolhas Ácidas', 'Névoa Corrosiva', 'Bolha Explosiva', 'Maré Ácida', 'Bijuu Dama']
  when 7 then array['Pó de Escamas', 'Lâminas de Asa', 'Casulo de Seda', 'Tornado das Sete Asas', 'Bijuu Dama']
  when 8 then array['Tentáculo de Chakra', 'Nuvem de Tinta', 'Lariat do Manto', 'Investida dos Oito Tentáculos', 'Bijuu Dama']
  else array['Garra do Manto', 'Rugido da Raposa', 'Braços de Chakra', 'Rasengan do Manto', 'Bijuu Dama'] end $$;
delete from kv_jutsu where grp like 'besta:%';
insert into kv_jutsu(grp, name, rk, nv, tp) select 'besta:' || t, m, (array[2, 3, 3, 4, 5])[o], null, case when m ~ 'Garra|Punho|Chute|Investida|Salto|Lariat|Tentáculo|Braços|Lâminas' then 'f' else 'j' end
  from generate_series(1, 9) t, unnest(kv_beast_moves(t)) with ordinality q(m, o) where m <> 'Bijuu Dama';

-- ===== vida do jinchuuriki =====
create or replace function kv_jin_why(r kv_residents) returns text language sql stable set search_path to 'public' as $$
  select case when r.id is null or r.status <> 'morador' then 'não está mais na vila' when r.jin is not null then 'já guarda uma besta' when r.role <> 'ninja' or r.rank < 0 then 'ainda não é ninja formado' when kv_age(r.born_at) < 12 then 'tem menos de 12 anos'
    when r.loan_from is not null then 'está emprestado' when r.captive_from is not null and r.captive_until > now() then 'está preso, à espera de resgate' when r.station_id is not null or r.busy_until > now() then 'está fora da vila ou ocupado' when r.injured_until > now() then 'está ferido' end $$;
create or replace function kv_jin_note(p_t int, k text, p_text text, d jsonb default null) returns void language sql set search_path to 'public' as $$
  update kv_jin set hist = (select jsonb_agg(z order by o) from jsonb_array_elements(jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('at', now(), 'k', k, 't', p_text, 'd', d))) || hist) with ordinality q(z, o) where o <= 40) where tails = p_t $$;
-- passa o estado para a linha do morador (só grava quando muda, para a leitura leve da vila)
create or replace function kv_jin_sync(p_t int) returns void language sql set search_path to 'public' as $$
  update kv_residents r set jin = z.n from (select j.resident_id, jsonb_strip_nulls(jsonb_build_object('t', j.tails, 's', j.stage, 'c', round(j.control, 1), 'b', round(j.bond, 1), 'e', round(j.seal), 'm', kv_jin_mult(j.control, j.bond, j.fit, j.tails), 'w', j.warn_until)) n from kv_jin j where j.tails = p_t) z
    where r.id = z.resident_id and r.jin is distinct from z.n $$;
create or replace function kv_jin_bind(p_t int, p_res bigint, p_auto boolean default false) returns void language plpgsql set search_path to 'public' as $$
declare b kv_beasts; r kv_residents; f int; w text;
begin
  select * into b from kv_beasts where tails = p_t; select * into r from kv_residents where id = p_res for update;
  f := (kv_jin_fit(r, p_t)->>'fit')::int;
  insert into kv_jin(tails, resident_id, village_id, fit, bond, seal, calm_until, p0, a0) values (p_t, r.id, b.village_id, f, b.bond0, 80 + case when exists (select 1 from kv_clans where id = r.clan_id and name = 'Uzumaki') then 10 else 0 end, now() + interval '24 hours',
    round(kv_power(r)), jsonb_build_array(r.atk, r.def, r.chakra, r.speed, r.intel, r.charisma, kv_hp(r)));
  update kv_beasts set host_until = null, bond0 = 0 where tails = p_t;
  perform kv_jin_sync(p_t); select * into r from kv_residents where id = p_res;
  w := format('%s selada em %s.%s Todos os atributos subiram %s%%.', b.name, r.name, case when p_auto then ' O prazo acabou e o conselho escolheu.' else '' end, round(100 * kv_jin_m(r)));
  perform kv_jin_note(p_t, 'selo', w); update kv_jin set track = jsonb_build_array(jsonb_build_array(floor(extract(epoch from now())), 0, round(kv_power(r)))) where tails = p_t;
  perform kv_log_add(b.village_id, 'jin', format('%s agora é jinchuuriki: guarda %s no corpo.%s Poder %s → %s. Acompanhe na aba Jinchuuriki.', r.name, b.name, case when p_auto then ' O prazo acabou e o conselho escolheu quem era mais compatível.' else '' end, (select p0 from kv_jin where tails = p_t), round(kv_power(r))));
  perform kv_feed_add('besta', format('%s, de %s, agora é jinchuuriki de %s.', r.name, (select name from kv_villages where id = b.village_id), b.name), b.village_id);
end $$;
-- a besta tomou o corpo ou foi contida: resolve o fim do sinal de perigo
create or replace function kv_jin_resolve(p_t int) returns void language plpgsql set search_path to 'public' as $$
declare j kv_jin; b kv_beasts; r kv_residents; x kv_residents; q jsonb; ok boolean; dp numeric; bp numeric; sev numeric; pop int; n int; m int := 0; feridos int := 0; mortos text[] := '{}'; pct numeric; it text; g numeric; loss jsonb := '{}'; ob text; w text; lista text;
begin
  select * into j from kv_jin where tails = p_t and warn_until is not null for update; if j.tails is null then return; end if;
  select * into b from kv_beasts where tails = p_t; select * into r from kv_residents where id = j.resident_id;
  q := kv_jin_rates(j, r); ok := random() * 100 < (q->>'resist')::numeric;
  update kv_residents set busy_until = null, xp = xp + 80 where id = any(j.guard) and status = 'morador' and busy_until >= j.warn_until;
  if ok then
    update kv_jin set warn_at = null, warn_until = null, sign = null, guard = '{}', wins = wins + 1, control = least(100, control + 4), bond = least(100, bond + 2), calm_until = now() + interval '40 hours' where tails = p_t;
    w := format('%s encarou %s por dentro e venceu. +4%% de controle.', r.name, b.name);
    perform kv_jin_note(p_t, 'venceu', w, jsonb_build_object('chance', q->'resist')); perform kv_log_add(j.village_id, 'jin', w); return;
  end if;
  -- longe de casa por mais de um dia: ninguém da vila se fere
  if r.busy_until > now() then
    update kv_jin set warn_at = null, warn_until = null, sign = null, guard = '{}', losses = losses + 1, control = greatest(0, control - 4), bond = greatest(0, bond - 5), seal = greatest(seal, 50), calm_until = now() + interval '48 hours' where tails = p_t;
    update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '24 hours') where id = r.id;
    w := format('%s perdeu o controle longe da vila. %s arrasou o lugar e só parou quando se cansou. Ninguém da vila se feriu.', r.name, b.name);
    perform kv_jin_note(p_t, 'longe', w); perform kv_log_add(j.village_id, 'jin', w); return;
  end if;
  update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '12 hours') where id = r.id;   -- já não conta na defesa
  dp := round((kv_defense_power(j.village_id)->>'total')::numeric / kv_beast_bonus(j.village_id)) + coalesce((select sum(kv_power(z)) from kv_residents z where z.id = any(j.guard) and z.status = 'morador' and not z.defender), 0);
  bp := round(kv_jin_beast_power(p_t, j.control) * (0.85 + random() * 0.3)); select count(*) into pop from kv_residents where village_id = j.village_id and status = 'morador';
  if random() < kv_win_chance(dp, bp) then
    for x in select * from kv_residents where village_id = j.village_id and status = 'morador' and role = 'ninja' and rank >= 0 and not is_kage and jin is null and coalesce(busy_until, now()) <= now() and coalesce(injured_until, now()) <= now() order by id = any(j.guard) desc, defender desc, random() limit 1 + floor(random() * 3)::int loop
      feridos := feridos + 1; update kv_residents set injured_until = now() + interval '8 hours' where id = x.id; end loop;
    foreach it in array array['food', 'wood', 'stone'] loop g := floor(kv_has(j.village_id, it) * 0.02); if g > 0 then perform kv_give(j.village_id, it, -g); loss := loss || jsonb_build_object(it, g); end if; end loop;
    update kv_residents set mood = mood - 3 where village_id = j.village_id and status = 'morador';
    update kv_jin set warn_at = null, warn_until = null, sign = null, guard = '{}', losses = losses + 1, control = greatest(0, control - 2), bond = greatest(0, bond - 3), seal = greatest(seal, 55), calm_until = now() + interval '40 hours' where tails = p_t;
    w := format('%s tomou o corpo de %s, mas os ninjas da vila conseguiram conter a besta a tempo: %s ferido%s.', b.name, r.name, feridos, case when feridos = 1 then '' else 's' end);
    perform kv_jin_note(p_t, 'contida', w, jsonb_build_object('hurt', feridos, 'loss', loss, 'dp', dp, 'bp', bp)); perform kv_log_add(j.village_id, 'jin', w);
    perform kv_feed_add('besta', format('%s tentou se soltar em %s, e os ninjas da vila seguraram a besta.', b.name, (select name from kv_villages where id = j.village_id)), j.village_id); return;
  end if;
  sev := least(1, greatest(0.35, 1.3 * bp / (bp + dp) * (0.8 + random() * 0.4)));
  n := least(25, ceil(pop * 0.03 * sev * (0.6 + p_t / 12.0)))::int;
  -- elite, nível Kage e lendários só se ferem; Kage, crianças, emprestados e prisioneiros ficam fora
  for x in select * from kv_residents z where village_id = j.village_id and status = 'morador' and not is_kage and jin is null and kv_age(born_at) >= 16 and not is_legend and tier < 3 and loan_from is null and (captive_from is null or captive_until <= now()) and station_id is null and coalesce(busy_until, now()) <= now()
      order by random() * kv_frail(z) desc limit n loop
    perform kv_lose_resident(x, 'morto', 'ataque de ' || b.name); m := m + 1; mortos := mortos || x.name; end loop;
  for x in select * from kv_residents z where village_id = j.village_id and status = 'morador' and not is_kage and jin is null and kv_age(born_at) >= 12 and station_id is null and coalesce(busy_until, now()) <= now() and coalesce(injured_until, now()) <= now()
      order by id = any(j.guard) desc, defender desc, random() limit least(60, 2 + ceil(m * 2.5)::int) loop
    feridos := feridos + 1; update kv_residents set injured_until = now() + make_interval(hours => 8 + floor(random() * 17)::int) where id = x.id; end loop;
  pct := (6 + 10 * sev) / 100;
  foreach it in array array['ryo', 'food', 'wood', 'stone'] loop g := floor(kv_has(j.village_id, it) * pct); if g > 0 then perform kv_give(j.village_id, it, -g); loss := loss || jsonb_build_object(it, g); end if; end loop;
  if sev >= 0.7 then
    update kv_buildings set level = level - 1 where (village_id, kind) = (select village_id, kind from kv_buildings where village_id = j.village_id and level >= 2 and building_until is null and kind not in ('torre', 'casa', 'academia', 'hospital') order by random() limit 1) returning kind into ob; end if;
  update kv_residents set mood = mood - 4 - round(8 * sev) where village_id = j.village_id and status = 'morador';
  update kv_jin set warn_at = null, warn_until = null, sign = null, guard = '{}', losses = losses + 1, control = greatest(0, control - 5), bond = greatest(0, bond - 8), seal = greatest(seal, 50), calm_until = now() + interval '48 hours' where tails = p_t;
  update kv_residents set injured_until = greatest(injured_until, now() + interval '24 hours'), mood = mood - 15 where id = r.id;
  lista := array_to_string(mortos[1:4], ', ') || case when m > 4 then format(' e mais %s', m - 4) else '' end;
  w := format('%s tomou o corpo de %s e atacou a vila: %s, %s feridos e %s%% dos recursos destruídos.', b.name, r.name, case m when 0 then 'nenhuma morte' when 1 then '1 morte (' || lista || ')' else m || ' mortes (' || lista || ')' end, feridos, round(100 * pct));
  perform kv_jin_note(p_t, 'furia', w, jsonb_strip_nulls(jsonb_build_object('dead', to_jsonb(mortos), 'hurt', feridos, 'loss', loss, 'bld', ob, 'dp', dp, 'bp', bp)));
  perform kv_log_add(j.village_id, 'jin', w); perform kv_feed_add('besta', format('%s tomou o corpo de %s e devastou parte de %s.', b.name, r.name, (select name from kv_villages where id = j.village_id)), j.village_id);
end $$;
-- uma passada: controle, amizade e selo andam; a besta pode dar sinal; o prazo pode vencer
create or replace function kv_jin_step(p_t int) returns void language plpgsql set search_path to 'public' as $$
declare j kv_jin; r kv_residents; b kv_beasts; q jsonb; d numeric; s int; sinais text[] := array['não dorme há duas noites e anda pela vila de madrugada', 'acordou com os olhos de outra cor e sem lembrar de nada', 'sente o selo arder como brasa', 'quebrou a mesa com um toque, sem querer',
  'ouve uma voz rindo dentro da cabeça', 'deixou marcas de garra na parede do quarto', 'explodiu de raiva por uma bobagem, e a rua inteira sentiu o chakra', 'sonhou que a vila pegava fogo e acordou sorrindo'];
begin
  select * into j from kv_jin where tails = p_t for update; if j.tails is null then return; end if;
  select * into r from kv_residents where id = j.resident_id; select * into b from kv_beasts where tails = p_t;
  d := least(3, greatest(0, extract(epoch from now() - j.tick_at) / 86400.0));
  if d >= 1 / 26.0 then
    j.fit := (kv_jin_fit(r, p_t)->>'fit')::int; q := kv_jin_rates(j, r);
    j.control := least(100, j.control + (q->>'control')::numeric * d); j.bond := kv_clamp(j.bond + (q->>'bond')::numeric * d, 0, 100); j.seal := kv_clamp(j.seal + (q->>'seal')::numeric * d, 0, 100);
    s := greatest(j.stage, kv_jin_stage(j.control, j.bond));   -- forma aprendida não se perde
    update kv_jin set fit = j.fit, control = j.control, bond = j.bond, seal = j.seal, stage = s, tick_at = now() where tails = p_t; perform kv_jin_sync(p_t);
    if s > j.stage then
      select * into r from kv_residents where id = j.resident_id;
      perform kv_jin_note(p_t, 'forma', format('%s alcançou uma forma nova: %s. Atributos +%s%%.', r.name, (array['Forma inicial', 'Manto da besta', 'Manto sombrio', 'Transformação parcial', 'Modo besta com cauda'])[s], round(100 * kv_jin_m(r))), jsonb_build_object('s', s));
      perform kv_log_add(j.village_id, 'jin', format('%s alcançou uma forma nova: %s. Todos os atributos agora sobem %s%%.', r.name, (array['Forma inicial', 'Manto da besta', 'Manto sombrio', 'Transformação parcial', 'Modo besta com cauda'])[s], round(100 * kv_jin_m(r))));
      if s = 5 then perform kv_feed_add('besta', format('%s, de %s, e %s agora lutam como um só: modo besta com cauda completo!', r.name, (select name from kv_villages where id = j.village_id), b.name), j.village_id); end if;
    end if;
    if jsonb_array_length(j.track) = 0 or extract(epoch from now()) - (j.track->-1->>0)::numeric > 6 * 3600 - 300 then
      update kv_jin set track = (select jsonb_agg(z order by o) from jsonb_array_elements(track || jsonb_build_array(jsonb_build_array(floor(extract(epoch from now())), round(j.control, 1), (select round(kv_power(z)) from kv_residents z where z.id = j.resident_id)))) with ordinality y(z, o) where o > jsonb_array_length(track) - 159) where tails = p_t; end if;
    if j.warn_until is null and s < 5 and j.calm_until <= now() and coalesce(r.busy_until, now()) < now() + interval '12 hours' and random() < 1 - power(1 - (q->>'crisis')::numeric, d) then
      j.sign := sinais[1 + floor(random() * array_length(sinais, 1))::int];
      update kv_jin set warn_at = now(), warn_until = now() + interval '12 hours', sign = j.sign, guard = '{}' where tails = p_t; perform kv_jin_sync(p_t);
      perform kv_jin_note(p_t, 'sinal', format('%s %s. %s quer sair.', r.name, j.sign, b.name));
      perform kv_log_add(j.village_id, 'jin', format('ALERTA: %s %s. %s vai tentar tomar o corpo em 12 horas. Reforce o selo ou chame uma vigília na aba Jinchuuriki.', r.name, j.sign, b.name));
      return;
    end if;
  end if;
  -- quem está fora volta antes de enfrentar a besta; depois de um dia, acontece lá mesmo
  if j.warn_until <= now() and (coalesce(r.busy_until, now()) <= now() or j.warn_until < now() - interval '24 hours') then perform kv_jin_resolve(p_t); perform kv_jin_sync(p_t); end if;
end $$;
create or replace function kv_jin_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare x record; c bigint;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_jin')) then return; end if;
  -- prazo do selo provisório: o conselho escolhe o ninja mais compatível
  for x in select b.tails, b.village_id from kv_beasts b where b.village_id is not null and b.host_until <= now() and not exists (select 1 from kv_jin j where j.tails = b.tails) loop
    begin
      perform 1 from kv_villages where id = x.village_id for update skip locked; continue when not found; c := null;
      select r.id into c from kv_residents r where r.village_id = x.village_id and r.status = 'morador' and not r.is_kage and r.role = 'ninja' and r.rank >= 0 and kv_jin_why(r) is null order by (kv_jin_fit(r, x.tails)->>'fit')::int desc, kv_power(r) desc limit 1;
      if c is null then update kv_beasts set host_until = now() + interval '12 hours' where tails = x.tails; else perform kv_jin_bind(x.tails, c, true); end if;
    exception when others then raise warning 'jinchuuriki %: %', x.tails, sqlerrm; end;
  end loop;
  for x in select tails, village_id from kv_jin where tick_at <= now() - interval '1 hour' or warn_until <= now() loop
    begin perform 1 from kv_villages where id = x.village_id for update skip locked; continue when not found; perform kv_jin_step(x.tails);
    exception when others then raise warning 'jinchuuriki %: %', x.tails, sqlerrm; end;
  end loop;
end $$;

-- ===== entradas e saídas =====
-- a besta mudou de dono: quem a guardava deixa de guardar, e a vila nova tem 48 horas para escolher
create or replace function kv_jin_beast() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare h bigint;
begin
  delete from kv_jin where tails = new.tails returning resident_id into h; if h is not null then update kv_residents set jin = null where id = h and jin is not null; end if;
  new.bond0 := 0; new.host_until := case when new.village_id is not null then now() + interval '48 hours' end; return new;
end $$;
drop trigger if exists kv_jin_beast on kv_beasts;
create trigger kv_jin_beast before update of village_id on kv_beasts for each row when (old.village_id is distinct from new.village_id) execute function kv_jin_beast();
-- morreu em casa: a vila prende a besta num selo provisório. Morreu fora, desertou ou foi embora: a besta fica à solta
create or replace function kv_jin_leave() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare j kv_jin; b kv_beasts;
begin
  new.jin := null; delete from kv_jin where resident_id = old.id returning * into j; if j.tails is null then return new; end if;
  update kv_residents set busy_until = null where id = any(j.guard) and status = 'morador' and busy_until >= j.warn_until;
  select * into b from kv_beasts where tails = j.tails; if b.village_id is distinct from old.village_id then return new; end if;
  if new.status = 'morto' and coalesce(old.busy_until, now()) <= now() then
    update kv_beasts set host_until = now() + interval '48 hours', bond0 = round(j.bond / 2) where tails = j.tails;
    perform kv_log_add(old.village_id, 'jin', format('%s se foi, e os ninjas prenderam %s num selo provisório. Escolha em até 48 horas quem vai ser jinchuuriki.', old.name, b.name));
  else
    update kv_beasts set village_id = null, unleashed_until = null where tails = j.tails;
    perform kv_log_add(old.village_id, 'jin', format('%s se foi longe da vila, e %s está à solta outra vez.', old.name, b.name)); perform kv_feed_add('besta', format('%s perdeu quem a guardava e está à solta outra vez.', b.name), null);
  end if;
  return new;
end $$;
drop trigger if exists kv_jin_leave on kv_residents;
create trigger kv_jin_leave before update of village_id, status on kv_residents for each row when (old.jin is not null and (old.village_id is distinct from new.village_id or old.status is distinct from new.status)) execute function kv_jin_leave();

-- ===== o que o jogador faz =====
create or replace function kv_jin_mine(v kv_villages) returns kv_jin language plpgsql set search_path to 'public' as $$
declare j kv_jin; begin perform 1 from kv_villages where id = v.id for update; select * into j from kv_jin where village_id = v.id for update; if j.tails is null then raise exception 'Sua vila não tem jinchuuriki.'; end if; return j; end $$;
create or replace function kv_jin_pass_risk(r kv_residents) returns int language sql stable set search_path to 'public' as $$
  select case when r.is_kage then 0 when exists (select 1 from kv_clans where id = r.clan_id and name = 'Uzumaki') then 10 when kv_age(r.born_at) >= 55 and r.char_id is null then 50 else 35 end $$;
create or replace function kv_jin_fits() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t int;
begin
  select tails into t from kv_beasts where village_id = v.id; if t is null then raise exception 'Sua vila não tem uma besta com cauda.'; end if;
  return (select coalesce(jsonb_agg(kv_jin_fit(r, t) || jsonb_strip_nulls(jsonb_build_object('id', r.id, 'why', kv_jin_why(r)))), '[]') from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and r.jin is null);
end $$;
create or replace function kv_jin_choose(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); b kv_beasts; r kv_residents; w text;
begin
  perform 1 from kv_villages where id = v.id for update; select * into b from kv_beasts where village_id = v.id for update;
  if b.tails is null then raise exception 'Sua vila não tem uma besta com cauda.'; end if;
  if exists (select 1 from kv_jin where tails = b.tails) then raise exception '% já está selada em alguém da vila.', b.name; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id; w := kv_jin_why(r); if w is not null then raise exception '% %.', coalesce(r.name, 'Esse morador'), w; end if;
  perform kv_jin_bind(b.tails, r.id);
end $$;
create or replace function kv_jin_focus(p_focus text) returns void language plpgsql security definer set search_path to 'public' as $$
declare j kv_jin := kv_jin_mine(kv_require_village());
begin if p_focus is null or p_focus not in ('equilibrio', 'dominar', 'amizade', 'selo') then raise exception 'Treino inválido.'; end if; perform kv_jin_step(j.tails); update kv_jin set focus = p_focus where tails = j.tails; end $$;
create or replace function kv_jin_seal() returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); j kv_jin; c numeric; g int; w text;
begin
  j := kv_jin_mine(v); c := kv_jin_seal_cost(j.tails);
  if j.stage = 5 then raise exception 'A besta já não luta contra o selo.'; end if; if j.seal >= 100 then raise exception 'O selo já está inteiro.'; end if;
  if j.seal_at > now() - interval '12 hours' and (j.warn_at is null or j.seal_at >= j.warn_at) then raise exception 'O selo foi reforçado há pouco. Espere 12 horas entre um reforço e outro.'; end if;
  g := case when exists (select 1 from kv_residents r join kv_clans k on k.id = r.clan_id where r.village_id = v.id and r.status = 'morador' and k.name = 'Uzumaki' and kv_age(r.born_at) >= 16) then 35 else 25 end;
  perform kv_take(v.id, 'ryo', c); update kv_jin set seal = least(100, seal + g), seal_at = now() where tails = j.tails; perform kv_jin_sync(j.tails);
  w := format('Selo reforçado: %s%% → %s%%.', round(j.seal), round(least(100, j.seal + g))); perform kv_jin_note(j.tails, 'reforco', w);
end $$;
create or replace function kv_jin_guard(p_ids bigint[]) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); j kv_jin;
begin
  j := kv_jin_mine(v); if j.warn_until is null or j.warn_until <= now() then raise exception 'Não há sinal de perigo agora.'; end if;
  if j.guard <> '{}' then raise exception 'A vigília já está montada.'; end if; if j.resident_id = any(p_ids) then raise exception 'O próprio jinchuuriki não faz a vigília.'; end if;
  perform kv_take_ninjas(v.id, p_ids, 1, 3, j.warn_until, 0, 16); update kv_jin set guard = p_ids where tails = j.tails;
end $$;
create or replace function kv_jin_face() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); j kv_jin;
begin
  j := kv_jin_mine(v); if j.warn_until is null then raise exception 'Não há sinal de perigo agora.'; end if;
  if (select busy_until > now() from kv_residents where id = j.resident_id) then raise exception 'Espere o jinchuuriki voltar para a vila.'; end if;
  perform kv_jin_resolve(j.tails); perform kv_jin_sync(j.tails); return (select hist->0 from kv_jin where tails = j.tails);
end $$;
create or replace function kv_jin_pass(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); j kv_jin; b kv_beasts; o kv_residents; r kv_residents; w text; morreu boolean;
begin
  j := kv_jin_mine(v); select * into b from kv_beasts where tails = j.tails for update;
  if j.warn_until is not null then raise exception 'Com o selo fraco assim, não dá para passar a besta. Espere o perigo passar.'; end if;
  if j.since > now() - interval '3 days' then raise exception 'O corpo ainda está se acostumando. Espere 3 dias desde o último selamento.'; end if;
  select * into o from kv_residents where id = j.resident_id for update; if o.busy_until > now() then raise exception '% precisa estar na vila.', o.name; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id; w := kv_jin_why(r); if w is not null then raise exception '% %.', coalesce(r.name, 'Esse morador'), w; end if;
  morreu := random() * 100 < kv_jin_pass_risk(o);
  delete from kv_jin where tails = j.tails; update kv_residents set jin = null, injured_until = now() + interval '48 hours' where id = o.id; update kv_beasts set bond0 = round(j.bond / 2) where tails = j.tails;
  if morreu then select * into o from kv_residents where id = o.id; perform kv_lose_resident(o, 'morto', 'extração de ' || b.name); perform kv_log_add(v.id, 'morte', format('%s não resistiu à retirada de %s.', o.name, b.name)); end if;
  perform kv_jin_bind(j.tails, r.id); return jsonb_build_object('died', morreu, 'old', o.name);
end $$;
create or replace function kv_jin_release() returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); b kv_beasts; j kv_jin;
begin
  perform 1 from kv_villages where id = v.id for update; select * into b from kv_beasts where village_id = v.id for update; if b.tails is null then raise exception 'Sua vila não tem uma besta com cauda.'; end if;
  select * into j from kv_jin where tails = b.tails; if j.warn_until is not null then raise exception 'Com o selo fraco assim, soltar a besta seria um desastre. Espere o perigo passar.'; end if;
  update kv_beasts set village_id = null, unleashed_until = null where tails = b.tails;
  if j.tails is not null then update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '24 hours') where id = j.resident_id; end if;
  perform kv_log_add(v.id, 'jin', format('A vila libertou %s. A besta voltou para a natureza.', b.name)); perform kv_feed_add('besta', format('%s libertou %s. A besta está à solta outra vez.', v.name, b.name), v.id);
end $$;
-- a tela
create or replace function kv_jin() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); b kv_beasts; j kv_jin; r kv_residents; dp numeric; q jsonb;
begin
  select * into b from kv_beasts where village_id = v.id; select * into j from kv_jin where village_id = v.id;
  if j.tails is not null then
    select * into r from kv_residents where id = j.resident_id; q := kv_jin_rates(j, r);
    dp := (kv_defense_power(v.id)->>'total')::numeric / kv_beast_bonus(v.id) - case when r.defender and coalesce(r.busy_until, now()) <= now() and coalesce(r.injured_until, now()) <= now() then kv_power(r) * kv_gear(v.id) else 0 end;
  end if;
  return jsonb_build_object('now', now(), 'me', v.id,
    'beast', case when b.tails is not null then to_jsonb(b) || jsonb_build_object('bonus', round(100 * (kv_beast_bonus(v.id) - 1))) end,
    'jin', case when j.tails is not null then to_jsonb(j) - 'village_id' || jsonb_build_object('fits', kv_jin_fit(r, j.tails), 'rates', q, 'm', kv_jin_m(r), 'power', round(kv_power(r)), 'base', round(kv_power(jsonb_populate_record(r, '{"jin": null}'))), 'hp', kv_hp(r), 'hp0', kv_hp(jsonb_populate_record(r, '{"jin": null}')),
      'cost', kv_jin_seal_cost(j.tails), 'pass_risk', kv_jin_pass_risk(r), 'dp', round(dp), 'bp', round(kv_jin_beast_power(j.tails, j.control)), 'contain', round(100 * kv_win_chance(dp, kv_jin_beast_power(j.tails, j.control))), 'moves', to_jsonb(kv_beast_moves(j.tails))) end,
    'world', (select coalesce(jsonb_agg(jsonb_build_object('tails', x.tails, 'beast', y.name, 'color', y.color, 'village_id', x.village_id, 'village', w.name, 'stage', x.stage, 'since', x.since, 'id', z.id, 'name', z.name, 'sex', z.sex, 'image', z.image, 'look', z.look, 'clan_id', z.clan_id, 'tier', z.tier, 'rank', z.rank, 'is_kage', z.is_kage, 'age', floor(kv_age(z.born_at)), 'power', round(kv_power(z))) order by x.tails), '[]')
      from kv_jin x join kv_beasts y on y.tails = x.tails join kv_residents z on z.id = x.resident_id join kv_villages w on w.id = x.village_id where x.village_id <> v.id));
end $$;

-- ===== o resto do jogo =====
-- a força da besta na guerra passa a depender de quem a guarda: sem jinchuuriki não há bônus; com ele, cresce com o controle
create or replace function kv_beast_bonus(v uuid) returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce((select 1 + case when b.unleashed_until > now() then 0.5 + 0.05 * b.tails else (0.15 + 0.02 * b.tails) * (0.4 + 0.6 * j.control / 100) end from kv_beasts b join kv_jin j on j.tails = b.tails where b.village_id = v), 1) $$;
create or replace function kv_beast_unleash() returns timestamptz language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); b kv_beasts; j kv_jin; r kv_residents;
begin
  perform 1 from kv_villages where id = v.id for update; select * into b from kv_beasts where village_id = v.id for update;
  if b.tails is null then raise exception 'Sua vila não tem uma besta com cauda.'; end if;
  select * into j from kv_jin where tails = b.tails for update; if j.tails is null then raise exception 'Escolha primeiro quem vai ser jinchuuriki.'; end if;
  select * into r from kv_residents where id = j.resident_id;
  if j.control < 50 then raise exception '% ainda não controla a besta o bastante: precisa de 50%% e tem %.', r.name, round(j.control) || '%'; end if;
  if j.warn_until is not null then raise exception 'O selo está fraco demais para soltar a besta agora.'; end if;
  if b.ready_at > now() then raise exception '% ainda está recuperando as forças.', b.name; end if;
  update kv_beasts set unleashed_until = now() + interval '2 hours', ready_at = now() + interval '3 days' where tails = b.tails;
  update kv_jin set seal = greatest(0, seal - case when stage = 5 then 0 else 15 end), bond = greatest(0, bond - case when stage = 5 then 0 else 4 end) where tails = b.tails; perform kv_jin_sync(b.tails);
  perform kv_jin_note(b.tails, 'solta', format('%s soltou o poder de %s: ataque e defesa da vila +%s%% por 2 horas.', r.name, b.name, 50 + 5 * b.tails));
  perform kv_log_add(v.id, 'jin', format('%s soltou o poder de %s! Ataque e defesa +%s%% por 2 horas.', r.name, b.name, 50 + 5 * b.tails)); perform kv_feed_add('besta', format('%s soltou %s. O chão treme.', v.name, b.name), v.id);
  return now() + interval '2 hours';
end $$;

do $do$ declare x record; d text; n int; begin
  for x in select * from (values
    -- todos os atributos sobem; o chakra sobe mais
    ('kv_power', '(r.atk * 2 + r.def + r.chakra + r.speed) *', 'case when r.jin is null then r.atk * 2 + r.def + r.chakra + r.speed else (r.atk * 2 + r.def + r.speed) * (1 + kv_jin_m(r)) + r.chakra * (1 + 1.5 * kv_jin_m(r)) end *', 1),
    ('kv_hp', E'''vigor'') else 1 end)::int', E'''vigor'') else 1 end * (1 + 0.6 * kv_jin_m(r)))::int', 1),
    ('kv_teach', 'round(r.intel * 0.4 + r.charisma * 0.25 +', 'round((r.intel * 0.4 + r.charisma * 0.25) * (1 + kv_jin_m(r)) +', 1),
    ('kv_medic_eff', '(r.intel + r.chakra) / 200.0', '(r.intel + r.chakra) * (1 + kv_jin_m(r)) / 200.0', 1),
    ('kv_process', 'execute format(''select ($1).%I'', j->>''attr'') into attrv using r;', 'execute format(''select ($1).%I'', j->>''attr'') into attrv using r; if r.jin is not null then attrv := attrv * (1 + kv_jin_m(r)); end if;', 1),
    ('kv_exam_moves', 'if r.def is not null then new.hp := kv_hp(r); end if;', 'if r.def is not null then new.hp := kv_hp(r); end if; if r.jin is not null then new.atk := round(new.atk * (1 + kv_jin_m(r))); new.def := round(new.def * (1 + kv_jin_m(r))); new.chakra := round(new.chakra * (1 + 1.5 * kv_jin_m(r))); new.speed := round(new.speed * (1 + kv_jin_m(r))); new.intel := round(new.intel * (1 + kv_jin_m(r))); new.charisma := round(new.charisma * (1 + kv_jin_m(r))); end if;', 1),
    ('kv_duel_show', '''moves'', kv_moves(jsonb_populate_record(null::kv_residents, to_jsonb(r)))));', '''moves'', kv_moves(jsonb_populate_record(null::kv_residents, to_jsonb(r)))) || case when r.jin is null then ''{}'' else (select jsonb_build_object(''atk'', round(r.atk * (1 + m)), ''def'', round(r.def * (1 + m)), ''chakra'', round(r.chakra * (1 + 1.5 * m)), ''speed'', round(r.speed * (1 + m)), ''intel'', round(r.intel * (1 + m))) from (select (r.jin->>''m'')::numeric m) z) end);', 1),
    ('kv_kit', 'if r.sage > 0 then js := js ||', 'if r.jin is not null then js := js || (select jsonb_agg(jsonb_build_object(''n'', m, ''own'', true) order by o) from unnest(kv_beast_moves((r.jin->>''t'')::int)) with ordinality z(m, o) where o <= (r.jin->>''s'')::int and not js @> jsonb_build_array(jsonb_build_object(''n'', m))); end if; if r.sage > 0 then js := js ||', 1),
    -- quem guarda a besta não sai da vila de vez, e com o selo fraco não sai nem em missão
    ('kv_pact_why', 'when r.is_legend then ''é lendário''', 'when r.is_legend then ''é lendário'' when r.jin is not null then ''guarda uma besta com cauda''', 1),
    ('kv_proposal', 'if b.is_kage then raise exception ''O Kage não pode se mudar.''; end if;', 'if b.is_kage then raise exception ''O Kage não pode se mudar.''; end if; if b.jin is not null then raise exception ''% guarda uma besta com cauda e não pode se mudar.'', b.name; end if;', 1),
    ('kv_proposal_answer', 'raise exception ''Algum dos noivos não está mais disponível.''; end if;', 'raise exception ''Algum dos noivos não está mais disponível.''; end if; if b.jin is not null then raise exception ''% guarda uma besta com cauda e não pode se mudar.'', b.name; end if;', 1),
    ('kv_resolve_attack', 'where village_id = vd.id and status = ''morador'' and not is_kage', 'where village_id = vd.id and status = ''morador'' and not is_kage and jin is null', 1),
    ('kv_take_ninjas', 'if exists (select 1 from kv_villages where id = v and (director_id', 'if exists (select 1 from kv_residents where id = any(p_ids) and jin ? ''w'') then raise exception ''O selo de % está fraco: enquanto o perigo não passar, ele fica na vila (aba Jinchuuriki).'', (select name from kv_residents where id = any(p_ids) and jin ? ''w'' limit 1); end if; if exists (select 1 from kv_villages where id = v and (director_id', 1),
    ('kv_beast_advance', 'A besta agora é a arma militar da vila.', 'Escolha em até 48 horas quem vai ser jinchuuriki, na aba Jinchuuriki.', 1),
    ('kv_beast_advance', '''besta'', format(''%s selou %s!', '''jin'', format(''%s selaram %s!', 1),
    ('kv_auction_hunt', 'perform kv_log_add(v.id, ''besta'', format(''%s foi selada na caçada comprada em leilão! A besta agora é a arma militar da vila.''', 'perform kv_log_add(v.id, ''jin'', format(''%s foi selada na caçada comprada em leilão! Escolha em até 48 horas quem vai ser jinchuuriki, na aba Jinchuuriki.''', 1),
    ('kv_beasts', '''village'', x.name, ''unleashed_until''', '''village'', x.name, ''host'', (select h.name from kv_jin q join kv_residents h on h.id = q.resident_id where q.tails = b.tails), ''stage'', (select q.stage from kv_jin q where q.tails = b.tails), ''unleashed_until''', 1),
    ('kv_state', '''council'', (select coalesce(', '''besta'', (select jsonb_build_object(''tails'', b.tails, ''name'', b.name, ''color'', b.color, ''host_until'', b.host_until, ''host'', (select q.resident_id from kv_jin q where q.tails = b.tails)) from kv_beasts b where b.village_id = v.id), ''council'', (select coalesce(', 1),
    ('kv_push_kind', 'then ''guerra'' when k in', 'then ''guerra'' when k = ''jin'' and (t like ''ALERTA%'' or t like ''%tomou o corpo%'' or t like ''%em até 48 horas%'') then ''guerra'' when k in', 1),
    ('kv_cash_cat', 'when fn in (''kv_resolve_attack'',''kv_resolve_ambush'') then ''guerra''', 'when fn in (''kv_resolve_attack'',''kv_resolve_ambush'') or fn like ''kv\_jin%'' then ''guerra''', 1),
    ('kv_minute', 'begin perform kv_push_tick();', 'begin perform kv_jin_tick(); exception when others then raise warning ''jinchuuriki: %'', sqlerrm; end;' || E'\n  ' || 'begin perform kv_push_tick();', 1)) t(f, a, b, n) loop
    select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname = x.f and p.pronamespace = 'public'::regnamespace;
    n := (length(d) - length(replace(d, x.a, ''))) / length(x.a); if n <> x.n then raise exception '% mudou (% vezes): %', x.f, n, left(x.a, 60); end if;
    execute replace(d, x.a, x.b);
  end loop;
end $do$;

do $$ declare f record; begin
  for f in select oid::regprocedure g, proname from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'kv\_jin%' and proname not in ('kv_jin_ext') or proname = 'kv_beast_moves') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.g);
    if f.proname in ('kv_jin', 'kv_jin_fits', 'kv_jin_choose', 'kv_jin_focus', 'kv_jin_seal', 'kv_jin_guard', 'kv_jin_face', 'kv_jin_pass', 'kv_jin_release') then execute format('grant execute on function %s to authenticated', f.g); end if;
  end loop;
end $$;
-- quem já tem besta (se houver) ganha o prazo para escolher
update kv_beasts set host_until = now() + interval '48 hours' where village_id is not null and host_until is null;
select kv_feed_add('mundo', 'Novidade: a vila que selar uma besta com cauda agora escolhe um ninja para ser jinchuuriki. Ele fica muito mais forte, mas precisa aprender a controlar a besta.', null);
