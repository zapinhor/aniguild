-- Pacote da guerra, parte 5 de 6: raids.
--   Um chefe por vez para o mundo inteiro, 48 horas de luta e 24 de descanso. Só jounin ou acima. Cada vila manda até 3 grupos de até 5, e cada luta leva 3 horas.
--   O prêmio sai pela % de dano que a vila causou: comum, incomum, raro, lendário e mítico. Nunca cai o personagem: só fragmentos, recursos raros e pergaminhos de jutsu proibido.
--   A vida do chefe nasce da força dos jounins do mundo e se ajusta: caiu cedo, o próximo é mais duro; sobreviveu, o próximo é mais fraco.
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin
  if n <> 1 then raise exception '% tem % vezes o trecho: %', p_fn, n, left(p_de, 60); end if;
  execute replace(d, p_de, p_para);
end $$;

-- m = dureza; weak = elemento que machuca mais; scrolls = pergaminhos que podem cair; items = recursos raros do tema
create or replace function kv_boss_defs() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "hanzo": {"name": "Hanzō da Salamandra", "title": "Reanimado pelo Edo Tensei", "m": 0.9, "weak": "vento", "scrolls": ["j_sangue", "j_papel"], "items": ["sal_termal", "raiz_kusa"], "d": "O homem que deu o nome de sannin aos três de Konoha voltou, e o veneno de Ibuse cobre o vale."},
  "hidan": {"name": "Hidan", "title": "O imortal de Jashin", "m": 0.9, "weak": "terra", "scrolls": ["j_jashin"], "items": ["osso_ancestral", "sutra"], "d": "Ele saiu do buraco. Basta uma gota do seu sangue para o ritual começar."},
  "deidara": {"name": "Deidara", "title": "Reanimado pelo Edo Tensei", "m": 0.9, "weak": "raio", "scrolls": ["j_argila"], "items": ["ouro_po", "brasa_tenro"], "d": "A arte é uma explosão, e desta vez ele não precisa morrer para mostrar a última."},
  "sasori": {"name": "Sasori da Areia Vermelha", "title": "Reanimado pelo Edo Tensei", "m": 0.95, "weak": "fogo", "scrolls": ["j_marionete"], "items": ["liga_takumi", "ouro_po"], "d": "Cem marionetes no céu e veneno em cada lâmina."},
  "kakuzu": {"name": "Kakuzu", "title": "Reanimado pelo Edo Tensei", "m": 1, "weak": "vento", "scrolls": ["j_jiongu"], "items": ["ouro_po", "osso_ancestral"], "d": "Cinco corações, cinco elementos. É preciso parar todos."},
  "kisame": {"name": "Kisame Hoshigaki", "title": "A besta sem cauda", "m": 1, "weak": "raio", "scrolls": [], "items": ["coral_chakra", "perola_lua"], "d": "Fundido com a Samehada, ele engole chakra e transforma o campo em mar."},
  "orochimaru": {"name": "Orochimaru", "title": "A Hidra de Oito Cabeças", "m": 1.05, "weak": "fogo", "scrolls": ["j_selo", "j_edo", "j_fushi", "j_shiki"], "items": ["selo_moryo", "raiz_kusa"], "d": "Oito cabeças, oito caudas e um corpo que troca de pele a cada golpe."},
  "boro": {"name": "Boro", "title": "Membro da Kara", "m": 1, "weak": "raio", "scrolls": ["j_barreira"], "items": ["brasa_tenro", "agua_heroi"], "d": "O corpo se refaz enquanto o núcleo existir, e o núcleo não para no mesmo lugar."},
  "shin": {"name": "Shin Uchiha", "title": "O falso herdeiro", "m": 1, "weak": "água", "scrolls": ["j_izanagi"], "items": ["aco_samurai", "liga_takumi"], "d": "Dezenas de olhos roubados pelo corpo e lâminas que obedecem ao olhar."},
  "pain": {"name": "Os Seis Caminhos de Pain", "title": "O deus de Amegakure", "m": 1.15, "weak": "terra", "scrolls": ["j_absorver", "j_shinra"], "items": ["tinta_uzumaki", "sutra"], "d": "Seis corpos, um só par de olhos. O que um vê, todos veem."},
  "code": {"name": "Code", "title": "O herdeiro de Isshiki", "m": 1.1, "weak": "vento", "scrolls": ["j_portoes"], "items": ["aco_samurai", "cristal_neve"], "d": "As marcas de garra se espalham pelo chão, e de cada uma sai uma Garra-Verme."},
  "urashiki": {"name": "Urashiki Ōtsutsuki", "title": "O pescador de chakra", "m": 1.1, "weak": "fogo", "scrolls": ["j_absorver"], "items": ["po_estrela", "perola_lua"], "d": "O anzol dele não puxa peixe: puxa o chakra de dentro das pessoas."},
  "kinshiki": {"name": "Kinshiki Ōtsutsuki", "title": "O guardião de Momoshiki", "m": 1.1, "weak": "água", "scrolls": [], "items": ["aco_samurai", "veia_dragao"], "d": "Um machado de chakra vermelho e a força de abrir montanhas."},
  "momoshiki": {"name": "Momoshiki Ōtsutsuki", "title": "O que devora chakra", "m": 1.25, "weak": "terra", "scrolls": ["j_absorver", "j_rasenshuriken"], "items": ["veia_dragao", "pedra_gelel"], "d": "Todo ninjutsu que toca a mão direita dele volta mais forte pela esquerda."},
  "jigen": {"name": "Jigen", "title": "O líder da Kara", "m": 1.25, "weak": "fogo", "scrolls": ["j_absorver", "j_izanagi"], "items": ["pedra_gelel", "selo_moryo"], "d": "As estacas somem de tão pequenas e reaparecem dentro do adversário."},
  "madara": {"name": "Madara Uchiha", "title": "Reanimado pelo Edo Tensei", "m": 1.3, "weak": "água", "scrolls": ["j_limbo", "j_izanagi"], "items": ["osso_ancestral", "brasa_tenro"], "d": "Ele perguntou se os cinco Kages queriam lutar com os clones de Susanoo ou sem. Ninguém quis nenhum dos dois."},
  "isshiki": {"name": "Isshiki Ōtsutsuki", "title": "O verdadeiro dono do Karma", "m": 1.35, "weak": "raio", "scrolls": ["j_shinra", "j_absorver"], "items": ["veia_dragao", "agua_heroi"], "d": "Tudo o que ele olha encolhe. Tudo o que ele guardou volta a cair do céu."}
}'::jsonb $$;

create table if not exists kv_raids(id bigint generated always as identity primary key, boss text not null, k numeric not null default 2.2, hp0 numeric, hp numeric, starts_at timestamptz not null, ends_at timestamptz not null, status int not null default 0, closed_at timestamptz);   -- 0 anunciado, 1 aberto, 2 vencido, 3 escapou
create table if not exists kv_raid_groups(id bigint generated always as identity primary key, raid_id bigint not null references kv_raids(id) on delete cascade, village_id uuid not null, ids bigint[] not null, stance text not null, pow numeric not null, bonus numeric not null default 0, starts_at timestamptz not null default now(), ends_at timestamptz not null, dmg numeric, report jsonb);
create table if not exists kv_raid_shares(raid_id bigint not null references kv_raids(id) on delete cascade, village_id uuid not null, dmg numeric not null default 0, pct numeric, prizes jsonb, primary key (raid_id, village_id));
create index if not exists kv_raid_groups_open on kv_raid_groups(ends_at) where dmg is null; create index if not exists kv_raid_groups_vila on kv_raid_groups(village_id, raid_id); create index if not exists kv_raids_status on kv_raids(status) where status < 2;
alter table kv_raids enable row level security; alter table kv_raid_groups enable row level security; alter table kv_raid_shares enable row level security;

create or replace function kv_raid_stances() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "cauteloso": {"name": "Cauteloso", "dmg": 0.8, "risk": 0.4, "d": "Bate e recua. Menos dano, quase ninguém se fere."},
  "firme": {"name": "Firme", "dmg": 1, "risk": 1, "d": "O equilíbrio entre bater e se proteger."},
  "total": {"name": "Tudo ou nada", "dmg": 1.25, "risk": 2.2, "d": "Todo o chakra de uma vez. Muito dano, muitos feridos e risco de morte."}
}'::jsonb $$;
-- cada ninja do grupo com o elemento que o chefe teme soma 4%, até 20%
create or replace function kv_raid_bonus(p_boss text, p_ids bigint[]) returns numeric language sql stable set search_path to 'public' as $$ select least(0.2, 0.04 * count(*)) from kv_residents r where id = any(p_ids) and kv_kit(r)->'elements' ? (kv_boss_defs()->p_boss->>'weak') $$;
create or replace function kv_raid_world() returns numeric language sql stable set search_path to 'public' as $$
  select coalesce(sum(z.p * kv_gear(v.id)), 0) from kv_villages v, lateral (select coalesce(sum(q.pw), 0) p from (select kv_power(r) pw from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 2 and not r.is_kage order by 1 desc limit 15) q) z where kv_work_active(v) $$;
-- chance de cada raridade (comum, incomum, raro, lendário, mítico) e quantos prêmios, pela % de dano; se o chefe escapa: metade dos prêmios e nada acima de raro
create or replace function kv_raid_odds(p numeric) returns jsonb language sql immutable set search_path to 'public' as $$
  select case when p >= 35 then '{"n": 6, "w": [10, 25, 38, 20, 7]}' when p >= 20 then '{"n": 5, "w": [18, 32, 32, 14, 4]}' when p >= 10 then '{"n": 4, "w": [30, 35, 25, 8, 2]}' when p >= 5 then '{"n": 3, "w": [45, 33, 18, 3.5, 0.5]}' else '{"n": 2, "w": [60, 30, 9, 1, 0]}' end::jsonb $$;

create or replace function kv_raid_prize(v uuid, p_boss text, p_won boolean, p_w jsonb) returns jsonb language plpgsql set search_path to 'public' as $$
declare b jsonb := kv_boss_defs()->p_boss; x numeric; r int := 1; tot numeric := 0; i int; c text; q numeric; it text; tt int;
begin
  for i in 0..4 loop if p_won or i < 3 then tot := tot + (p_w->>i)::numeric; end if; end loop; x := random() * tot; tot := 0;
  for i in 0..4 loop if p_won or i < 3 then tot := tot + (p_w->>i)::numeric; if x < tot then r := i + 1; exit; end if; end if; end loop;
  -- pergaminho do tema: lendário dá os de nível épico ou lendário, mítico dá o melhor que ainda estiver livre no mundo
  if r >= 4 and random() < (case when r = 5 then 0.6 else 0.5 end) then
    select s into c from jsonb_array_elements_text(b->'scrolls') s where case when r = 5 then kv_relic_tier(s) >= 3 else kv_relic_tier(s) <= 3 end and (kv_relic_tier(s) < 3 or kv_relic_free_code(s)) order by case when r = 5 then -kv_relic_tier(s) else 0 end, random() limit 1;
    if c is not null then insert into kv_relics(code, village_id, finder, place) values (c, v, 'quem lutou no raid', 'raid'); return jsonb_build_object('r', r, 'k', 'relic', 'code', c, 'q', 1); end if;
  end if;
  if r <= 3 and random() < 0.4 or r = 4 and random() < 0.35 then
    tt := case r when 1 then 1 when 2 then 1 + (random() < 0.5)::int when 3 then 2 else 3 end;
    select s into it from jsonb_array_elements_text(b->'items') s where (kv_item_defs()->s->>'t')::int <= tt order by random() limit 1;
    if it is null then select key into it from jsonb_each(kv_item_defs()) where value->>'kind' = 'terra' and (value->>'t')::int = tt order by random() limit 1; end if;
    q := case r when 1 then 5 + floor(random() * 6) when 2 then 8 + floor(random() * 8) when 3 then 10 + floor(random() * 9) else 12 + floor(random() * 9) end;
  else it := 'frag' || r; q := case r when 1 then 3 + floor(random() * 4) when 2 then 3 + floor(random() * 3) when 3 then 2 + floor(random() * 3) else 1 + (random() < 0.4)::int end; end if;
  perform kv_give(v, it, q); return jsonb_build_object('r', r, 'k', 'item', 'code', it, 'q', q);
end $$;

create or replace function kv_raid_send(p_ids bigint[], p_stance text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids; fim timestamptz := now() + interval '3 hours'; pw numeric; bo numeric;
begin
  if v.master then raise exception 'A vila mestre fica de fora dos raids.'; end if; if p_stance is null or not kv_raid_stances() ? p_stance then raise exception 'Escolha como o grupo vai lutar.'; end if;
  perform kv_process(v.id); select * into r from kv_raids where status = 1 and ends_at > now() order by id desc limit 1 for share; if r.id is null then raise exception 'Nenhum chefe apareceu agora.'; end if;
  perform 1 from kv_villages where id = v.id for update; p_ids := array(select distinct unnest(p_ids));
  if (select count(*) from kv_raid_groups where raid_id = r.id and village_id = v.id and dmg is null) >= 3 then raise exception 'Você já tem 3 grupos lutando. Espere um voltar.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and is_kage) then raise exception 'O Kage não vai com o grupo.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and rank < 2) then raise exception 'Só jounin ou acima aguenta essa luta.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and captive_from is not null) then raise exception 'Prisioneiros não lutam pela vila.'; end if;
  perform kv_take_ninjas(v.id, p_ids, 1, 5, fim, 2, 14); update kv_residents set defender = false where id = any(p_ids) and defender;
  bo := kv_raid_bonus(r.boss, p_ids); pw := round(kv_group_power(p_ids, v.id) * case when kv_legend_bonus(v.id, 'ataque') then 1.2 else 1 end);
  insert into kv_raid_groups(raid_id, village_id, ids, stance, pow, bonus, ends_at) values (r.id, v.id, p_ids, p_stance, pw, bo, fim);
  return jsonb_build_object('ends_at', fim, 'pow', pw, 'bonus', bo);
end $$;

create or replace function kv_raid_tick() returns void language plpgsql set search_path to 'public' as $$
declare g kv_raid_groups; r kv_raids; s jsonb; d numeric; fa jsonb; x record; o jsonb; i int; n int; pz jsonb; nk numeric; b text; won boolean; best record; hs numeric; fury boolean;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_raid')) then return; end if;
  for g in select q.* from kv_raid_groups q where q.dmg is null and q.ends_at <= now() order by q.ends_at, q.id limit 60 for update skip locked loop
    select * into r from kv_raids where id = g.raid_id for update; s := kv_raid_stances()->g.stance;
    update kv_residents set busy_until = null where id = any(g.ids) and village_id = g.village_id and status = 'morador';
    if r.status <> 1 or r.hp <= 0 then update kv_raid_groups set dmg = 0, report = '{"off": true}' where id = g.id; continue; end if;
    -- abaixo de 30% o chefe luta com tudo: o risco sobe
    fury := r.hp < r.hp0 * 0.3; d := round(least(r.hp, g.pow * (1 + g.bonus) * (s->>'dmg')::numeric * (0.85 + random() * 0.3)));
    fa := kv_battle_fates(g.ids, g.village_id, 0.008 * (s->>'risk')::numeric * case when fury then 1.5 else 1 end, 0.1 * (s->>'risk')::numeric * case when fury then 1.5 else 1 end, 8, 'raid', 'lutando contra ' || (kv_boss_defs()->r.boss->>'name'));
    update kv_residents set xp = xp + 120, rest_until = greatest(coalesce(rest_until, now()), now() + interval '1 hour') where id = any(g.ids) and village_id = g.village_id and status = 'morador';
    perform kv_train(array(select id from kv_residents where id = any(g.ids) and village_id = g.village_id and status = 'morador'), 0.4, 25); perform kv_feel(g.ids, 2.5, 'num raid');
    update kv_raid_groups set dmg = d, report = jsonb_build_object('attackers', fa, 'fury', fury) where id = g.id; update kv_raids set hp = hp - d where id = r.id;
    insert into kv_raid_shares(raid_id, village_id, dmg) values (r.id, g.village_id, d) on conflict (raid_id, village_id) do update set dmg = kv_raid_shares.dmg + excluded.dmg;
    perform kv_log_add(g.village_id, 'raid', format('O grupo voltou da luta contra %s: %s de dano. Feridos: %s. Mortos: %s.', kv_boss_defs()->r.boss->>'name', d, kv_fate_n(fa, 'ferido'), kv_fate_n(fa, 'morto')));
  end loop;
  -- abre o anunciado
  for r in select * from kv_raids where status = 0 and starts_at <= now() for update loop
    hs := greatest(6000, round(kv_raid_world() * r.k * (kv_boss_defs()->r.boss->>'m')::numeric, -2)); update kv_raids set status = 1, hp0 = hs, hp = hs, ends_at = now() + interval '48 hours' where id = r.id;
    perform kv_feed_add('raid', format('%s apareceu! %s Todas as vilas têm 48 horas para derrubar.', kv_boss_defs()->r.boss->>'name', kv_boss_defs()->r.boss->>'d'));
    insert into kv_log(village_id, kind, text) select id, 'raid', format('Raid aberto: %s! Mande seus jounins na aba Raids. Quanto mais dano, melhor o prêmio.', kv_boss_defs()->r.boss->>'name') from kv_villages where status = 'ativa' and owner is not null and not master;
  end loop;
  -- fecha: caiu, ou acabou o tempo e todos já voltaram
  for r in select * from kv_raids q where status = 1 and (hp <= 0 or ends_at <= now() and not exists (select 1 from kv_raid_groups where raid_id = q.id and dmg is null)) for update loop
    won := r.hp <= 0; o := kv_boss_defs()->r.boss; update kv_raids set status = case when won then 2 else 3 end, closed_at = now(), hp = greatest(0, hp) where id = r.id;
    for g in select * from kv_raid_groups where raid_id = r.id and dmg is null loop update kv_residents set busy_until = null where id = any(g.ids) and village_id = g.village_id and status = 'morador'; update kv_raid_groups set dmg = 0, report = '{"off": true}' where id = g.id; end loop;
    select h.village_id, vv.name, h.dmg into best from kv_raid_shares h join kv_villages vv on vv.id = h.village_id where h.raid_id = r.id and h.dmg > 0 order by h.dmg desc limit 1;
    for x in select h.village_id, h.dmg, round(100 * h.dmg / r.hp0, 1) p from kv_raid_shares h join kv_villages vv on vv.id = h.village_id where h.raid_id = r.id and h.dmg > 0 and vv.status = 'ativa' order by h.dmg desc loop
      pz := '[]'; n := (kv_raid_odds(x.p)->>'n')::int; if not won then n := greatest(1, n / 2); elsif x.village_id = best.village_id then n := n + 1; end if;
      for i in 1..n loop pz := pz || kv_raid_prize(x.village_id, r.boss, won, kv_raid_odds(x.p)->'w'); end loop;
      update kv_raid_shares set pct = x.p, prizes = pz where raid_id = r.id and village_id = x.village_id;
      update kv_villages set prestige = prestige + case when won then 10 + round(x.p / 2) else 3 end where id = x.village_id;
      perform kv_log_add(x.village_id, 'raid', format(case when won then '%s caiu! Sua vila causou %s%% do dano. Prêmios: %s.' else '%s escapou. Sua vila causou %s%% do dano. Prêmios: %s.' end, o->>'name', x.p,
        (select string_agg(case when z->>'k' = 'relic' then kv_relic_name(z->>'code') else format('%s × %s', z->>'q', kv_item_defs()->(z->>'code')->>'name') end, ', ') from jsonb_array_elements(pz) z)));
    end loop;
    perform kv_tree_feed(case when won then -1 else 3 end);
    perform kv_feed_add('raid', case when won then format('%s foi derrotado! Quem mais bateu: %s, com %s%% do dano.', o->>'name', best.name, round(100 * best.dmg / r.hp0)) else format('%s venceu o mundo ninja e foi embora com %s%% da vida. A Árvore Divina bebeu esse chakra.', o->>'name', ceil(100 * r.hp / r.hp0)) end, case when won then best.village_id end);
  end loop;
  -- marca o próximo, 24 horas depois
  if not exists (select 1 from kv_raids where status < 2) and exists (select 1 from kv_villages q where kv_work_active(q)) then
    select * into r from kv_raids order by id desc limit 1; nk := coalesce(r.k, 2.2);
    if r.status = 2 then nk := nk * case when r.closed_at < r.ends_at - interval '24 hours' then 1.2 when r.closed_at < r.ends_at - interval '12 hours' then 1.08 else 1 end; elsif r.status = 3 then nk := nk * case when r.hp > r.hp0 * 0.3 then 0.75 else 0.9 end; end if;
    select key into b from jsonb_each(kv_boss_defs()) where key not in (select boss from kv_raids order by id desc limit 8) order by random() limit 1;
    insert into kv_raids(boss, k, starts_at, ends_at) values (b, round(kv_clamp(nk, 0.6, 8), 2), now() + case when r.id is null then interval '6 hours' else interval '24 hours' end, now() + interval '72 hours');
  end if;
  delete from kv_raids where status >= 2 and closed_at < now() - interval '40 days';
end $$;
select pg_temp.troca('kv_minute()', $q$  begin perform kv_push_tick();$q$, $q$  begin perform kv_raid_tick(); exception when others then raise warning 'raids: %', sqlerrm; end;
  begin perform kv_push_tick();$q$);

create or replace function kv_raid() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_raids; p kv_raids;
begin
  select * into r from kv_raids where status = 1 order by id desc limit 1; select * into p from kv_raids where status = 0 order by id desc limit 1;
  return jsonb_build_object('defs', kv_boss_defs(), 'stances', kv_raid_stances(), 'odds', (select jsonb_agg(kv_raid_odds(z) || jsonb_build_object('de', z) order by z) from unnest(array[0, 5, 10, 20, 35]) z),
    'now', case when r.id is not null then jsonb_build_object('id', r.id, 'boss', r.boss, 'hp', r.hp, 'hp0', r.hp0, 'ends_at', r.ends_at, 'dmg', coalesce((select dmg from kv_raid_shares where raid_id = r.id and village_id = v.id), 0),
      'groups', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'names', (select string_agg(name, ', ' order by name) from kv_residents where id = any(g.ids)), 'n', cardinality(g.ids), 'stance', g.stance, 'pow', g.pow, 'bonus', g.bonus, 'starts_at', g.starts_at, 'ends_at', g.ends_at, 'dmg', g.dmg, 'report', g.report) order by g.id desc), '[]') from kv_raid_groups g where g.raid_id = r.id and g.village_id = v.id),
      'rank', (select coalesce(jsonb_agg(jsonb_build_object('id', h.village_id, 'name', w.name, 'crest', w.crest, 'color', w.color, 'dmg', h.dmg, 'pct', round(100 * h.dmg / r.hp0, 1)) order by h.dmg desc), '[]') from kv_raid_shares h join kv_villages w on w.id = h.village_id where h.raid_id = r.id and h.dmg > 0)) end,
    'next', case when p.id is not null then jsonb_build_object('boss', p.boss, 'starts_at', p.starts_at) end,
    'past', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'boss', q.boss, 'won', q.status = 2, 'at', q.closed_at, 'left', round(100 * q.hp / q.hp0), 'best', (select w.name from kv_raid_shares h join kv_villages w on w.id = h.village_id where h.raid_id = q.id and h.dmg > 0 order by h.dmg desc limit 1), 'mine', (select jsonb_build_object('pct', pct, 'dmg', dmg, 'prizes', prizes) from kv_raid_shares where raid_id = q.id and village_id = v.id)) order by q.id desc), '[]') from (select * from kv_raids where status >= 2 order by id desc limit 10) q));
end $$;
-- quem da vila tem o elemento que fere o chefe: cálculo pesado, a tela pede só ao abrir
create or replace function kv_raid_fit() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(q.id), '[]') from (select boss from kv_raids where status = 1 order by id desc limit 1) b, kv_residents q where q.village_id = (kv_require_village()).id and q.status = 'morador' and q.role = 'ninja' and q.rank >= 2 and not q.is_kage and kv_kit(q)->'elements' ? (kv_boss_defs()->b.boss->>'weak') $$;
select pg_temp.troca('kv_push_kind(text,text)', $q$when k = 'ameaca' then 'pais'$q$, $q$when k = 'raid' and (t like 'Raid aberto%' or t like '%Prêmios:%') then 'pais' when k = 'ameaca' then 'pais'$q$);
select pg_temp.troca('kv_state(jsonb)', $q$'terra', (select count(*)$q$, $q$'raid', (select count(*) from kv_raids q where q.status = 1 and q.ends_at > now() and not exists (select 1 from kv_raid_groups z where z.raid_id = q.id and z.village_id = v.id)), 'terra', (select count(*)$q$);
revoke all on function kv_raid_bonus(text,bigint[]), kv_raid_world(), kv_raid_prize(uuid,text,boolean,jsonb), kv_raid_tick() from public, anon, authenticated;
revoke all on function kv_raid_send(bigint[],text), kv_raid(), kv_raid_fit() from public, anon; grant execute on function kv_raid_send(bigint[],text), kv_raid(), kv_raid_fit() to authenticated;
