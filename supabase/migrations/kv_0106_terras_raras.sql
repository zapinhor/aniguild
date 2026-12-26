-- Pacote da guerra, parte 3 de 6: terras raras.
--   18 lugares do anime que nenhuma vila de jogador tem no começo. Cada um dá um recurso raro e é guardado por um grupo de fora (NPC).
--   Dominar: grupo de 3 a 12 ninjas. A guarnição perde força a cada ataque e se recompõe em 20 horas, então dá para derrubar em mais de uma investida.
--   Manter: civis extraem, ninjas guardam, médicos cuidam dos guardas no lugar. De 10 em 10 a 16 horas vem um ataque de fora, com aviso 1 hora antes. Duas derrotas seguidas, ou ficar sem guarda, e a terra se perde.
--   Outra vila também pode tomar a terra. Quem acabou de conquistar fica 24 horas sem poder ser atacado por jogadores.
--   A carga volta pela estrada com guardas tirados do posto: enquanto viajam, não defendem.
--   kv_residents.land = {c: terra, r: obra | guarda | medico, at: quando chega, j: trabalho antigo, m: era médico de plantão, cg: carga que escolta}
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin
  if n <> 1 then raise exception '% tem % vezes o trecho: %', p_fn, n, left(p_de, 60); end if;
  execute replace(d, p_de, p_para);
end $$;

create or replace function kv_land_defs() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "takumi": {"name": "Vila dos Artesãos", "lugar": "Fronteira do País dos Rios", "item": "liga_takumi", "t": 1, "npc": "Os Quatro Artesãos Celestiais", "gar": 5000, "raid": 1000, "mins": 70, "d": "Aqui nasceram as armas ninja mais finas do mundo. Os fornos ainda estão acesos."},
  "yugakure": {"name": "Fontes de Yugakure", "lugar": "País das Águas Termais", "item": "sal_termal", "t": 1, "npc": "Bandidos das termas", "gar": 4500, "raid": 900, "mins": 60, "d": "A vila que esqueceu a guerra. O vapor das fontes cura o corpo e o ânimo."},
  "kusa": {"name": "Bosques de Kusagakure", "lugar": "País da Grama", "item": "raiz_kusa", "t": 1, "npc": "Ninjas renegados da Grama", "gar": 5500, "raid": 1100, "mins": 65, "d": "Cogumelos do tamanho de casas escondem raízes que fecham qualquer ferida."},
  "lua": {"name": "Reino da Lua Crescente", "lugar": "Ilha ao sul do continente", "item": "perola_lua", "t": 1, "npc": "Mercenários de Ishidate", "gar": 6000, "raid": 1200, "mins": 100, "d": "Praias, cassinos e pérolas que valem mais que ouro no porto."},
  "mar": {"name": "Ilhas do País do Mar", "lugar": "Arquipélago ao leste", "item": "coral_chakra", "t": 1, "npc": "Experimentos de Amachi", "gar": 6000, "raid": 1200, "mins": 95, "d": "Recifes que guardam chakra. Orochimaru fez laboratório no fundo do mar por causa deles."},
  "cha": {"name": "Porto de Degarashi", "lugar": "País do Chá", "item": "folha_cha", "t": 1, "npc": "Família Wagarashi", "gar": 5000, "raid": 1000, "mins": 75, "d": "A corrida de Todoroki decide quem manda no porto e nas plantações de chá."},
  "uzushio": {"name": "Ruínas de Uzushiogakure", "lugar": "País do Redemoinho", "item": "tinta_uzumaki", "t": 2, "npc": "Saqueadores de selos", "gar": 13000, "raid": 2100, "mins": 110, "d": "A terra natal dos Uzumaki, destruída por medo dos selos que faziam. A tinta sobreviveu."},
  "neve": {"name": "Geleiras do País da Neve", "lugar": "Extremo norte", "item": "cristal_neve", "t": 2, "npc": "Ninjas da Neve de Dotō", "gar": 14000, "raid": 2200, "mins": 130, "d": "Os cristais das geleiras viram as armaduras de chakra que quebram jutsus."},
  "hoshi": {"name": "Vila Oculta da Estrela", "lugar": "País dos Ursos", "item": "po_estrela", "t": 2, "npc": "Guardas de Akahoshi", "gar": 13000, "raid": 2100, "mins": 105, "d": "Uma estrela caiu aqui há 200 anos. Quem treina perto dela ganha chakra e perde anos de vida."},
  "hozuki": {"name": "Castelo Hōzuki", "lugar": "Ilha-prisão no País da Grama", "item": "brasa_tenro", "t": 2, "npc": "Carcereiros de Mui", "gar": 15000, "raid": 2400, "mins": 120, "d": "A prisão de sangue, cercada de mar. O fogo dos selos de lá nunca apaga."},
  "templo": {"name": "Templo do Fogo", "lugar": "Montanhas do País do Fogo", "item": "sutra", "t": 2, "npc": "Monges renegados", "gar": 12000, "raid": 2000, "mins": 80, "d": "Os monges guardam o Dom dos Eremitas nos sutras. Asuma e Sora passaram por aqui."},
  "deserto": {"name": "Deserto do Demônio", "lugar": "País do Vento", "item": "ouro_po", "t": 2, "npc": "Bandidos do deserto", "gar": 14000, "raid": 2300, "mins": 115, "d": "O pai de Gaara tirava ouro desta areia para pagar as contas da Vila da Areia."},
  "ferro": {"name": "Três Lobos, País do Ferro", "lugar": "País do Ferro", "item": "aco_samurai", "t": 3, "npc": "Samurais sem mestre", "gar": 28000, "raid": 3800, "mins": 125, "d": "A montanha onde os cinco Kages se reuniram. O aço daqui conduz chakra como nenhum outro."},
  "roran": {"name": "Rōran, a cidade das torres", "lugar": "Deserto do País do Vento", "item": "veia_dragao", "t": 3, "npc": "Marionetes de Mukade", "gar": 30000, "raid": 4000, "mins": 140, "d": "Debaixo das torres corre a Veia do Dragão, um rio de chakra selado por Minato."},
  "taki": {"name": "Árvore de Takigakure", "lugar": "País da Cachoeira", "item": "agua_heroi", "t": 3, "npc": "Ninjas de Suien", "gar": 27000, "raid": 3700, "mins": 110, "d": "A Água do Herói nasce uma vez a cada cem anos e multiplica o chakra de quem bebe."},
  "gelel": {"name": "Ruínas de Gelel", "lugar": "Costa oeste", "item": "pedra_gelel", "t": 3, "npc": "Cavaleiros de Haido", "gar": 30000, "raid": 4100, "mins": 150, "d": "Um povo antigo tirou vida das pedras e quase acabou com o mundo por causa disso."},
  "demonio": {"name": "Santuário do País dos Demônios", "lugar": "País dos Demônios", "item": "selo_moryo", "t": 3, "npc": "Exército fantasma de Mōryō", "gar": 29000, "raid": 3900, "mins": 135, "d": "Soldados de pedra marcham por um demônio selado. As lascas do selo cortam até espírito."},
  "ossos": {"name": "Cemitério das Montanhas", "lugar": "Além do País do Fogo", "item": "osso_ancestral", "t": 3, "npc": "Zetsus Brancos", "gar": 31000, "raid": 4200, "mins": 145, "d": "Entre ossos de feras gigantes fica o esconderijo onde Madara esperou por Obito."}
}'::jsonb $$;

create table if not exists kv_lands(
  code text primary key, village_id uuid, since timestamptz, level int not null default 1, up_until timestamptz,
  hp numeric, hp_at timestamptz not null default now(), stock numeric not null default 0, stock_at timestamptz not null default now(), full_told boolean not null default false,
  auto_n int, raid_at timestamptz, raid_pw numeric, raid_told boolean not null default false, losses int not null default 0, shield_until timestamptz);
create index if not exists kv_lands_vila on kv_lands(village_id) where village_id is not null;
create table if not exists kv_land_moves(
  id bigint generated always as identity primary key, code text not null, village_id uuid not null, kind text not null, ids bigint[] not null default '{}', qty numeric not null default 0,
  starts_at timestamptz not null default now(), ends_at timestamptz not null, done boolean not null default false, win boolean, report jsonb);
create index if not exists kv_land_moves_open on kv_land_moves(ends_at) where not done; create index if not exists kv_land_moves_vila on kv_land_moves(village_id, id desc); create index if not exists kv_land_moves_terra on kv_land_moves(code, id desc);
alter table kv_lands enable row level security; alter table kv_land_moves enable row level security;
alter table kv_residents add column if not exists land jsonb;
create index if not exists kv_residents_land on kv_residents((land->>'c')) where land is not null;

---------------------------------------------------------------- contas
create or replace function kv_land_scale() returns numeric language sql stable set search_path to 'public' as $$ select round((1 + 0.02 * least(75, greatest(0, extract(epoch from now() - coalesce((select starts_at from kv_seasons where not closed and id > 0 order by id desc limit 1), now())) / 86400)))::numeric, 2) $$;
create or replace function kv_land_gar(p_code text) returns numeric language sql stable set search_path to 'public' as $$ select round((kv_land_defs()->p_code->>'gar')::numeric * kv_land_scale()) $$;
-- força que resta na guarnição: sem ataque, volta 5% por hora
create or replace function kv_land_hp(l kv_lands) returns numeric language sql stable set search_path to 'public' as $$ select round(least(kv_land_gar(l.code), coalesce(l.hp, kv_land_gar(l.code)) + kv_land_gar(l.code) * 0.05 * greatest(0, extract(epoch from now() - l.hp_at)) / 3600)) $$;
create or replace function kv_land_slots(p_role text, p_level int) returns int language sql immutable set search_path to 'public' as $$ select case p_role when 'medico' then p_level else 3 + 3 * p_level end $$;
create or replace function kv_land_max(p_torre int) returns int language sql immutable set search_path to 'public' as $$ select case when p_torre >= 6 then 3 when p_torre >= 5 then 2 when p_torre >= 3 then 1 else 0 end $$;
create or replace function kv_land_torre(p_code text) returns int language sql immutable set search_path to 'public' as $$ select 2 + (kv_land_defs()->p_code->>'t')::int $$;
create or replace function kv_land_rate(l kv_lands) returns numeric language sql stable set search_path to 'public' as $$
  select round((array[0.5, 0.3, 0.2])[(kv_land_defs()->l.code->>'t')::int] * (1 + 0.25 * (l.level - 1)) * coalesce(sum(kv_work_mult(r, 'extracao')), 0), 2) from kv_residents r
    where r.land->>'c' = l.code and r.village_id = l.village_id and r.status = 'morador' and r.land->>'r' = 'obra' and (r.land->>'at')::timestamptz <= now() and coalesce(r.injured_until, now()) <= now() $$;
create or replace function kv_land_cap(l kv_lands) returns numeric language sql immutable set search_path to 'public' as $$ select (array[90, 60, 40])[(kv_land_defs()->l.code->>'t')::int] * l.level $$;
create or replace function kv_land_stock(l kv_lands) returns numeric language sql stable set search_path to 'public' as $$ select case when l.village_id is null then 0 else greatest(l.stock, round(least(kv_land_cap(l), l.stock + kv_land_rate(l) * greatest(0, extract(epoch from now() - l.stock_at)) / 3600), 3)) end $$;
create or replace function kv_land_guards(p_code text, v uuid) returns bigint[] language sql stable set search_path to 'public' as $$
  select coalesce(array_agg(r.id order by kv_power(r) desc), '{}') from kv_residents r where r.land->>'c' = p_code and r.village_id = v and r.status = 'morador' and r.land->>'r' = 'guarda' and not r.land ? 'cg' and (r.land->>'at')::timestamptz <= now() and coalesce(r.injured_until, now()) <= now() $$;
create or replace function kv_land_def(l kv_lands) returns numeric language sql stable set search_path to 'public' as $$ select round(kv_group_power(kv_land_guards(l.code, l.village_id), l.village_id) * (1 + 0.2 * (l.level - 1))) $$;
-- cuidado médico no lugar: cada médico tira até 25% das mortes e do tempo de cura, 75% no máximo
create or replace function kv_land_care(l kv_lands) returns numeric language sql stable set search_path to 'public' as $$
  select round(least(0.75, coalesce(sum(least(0.25, 0.12 + (r.intel + r.chakra) / 2500.0 + case when (r.land->>'m')::boolean then 0.05 else 0 end)), 0)), 2) from kv_residents r where r.land->>'c' = l.code and r.village_id = l.village_id and r.status = 'morador' and r.land->>'r' = 'medico' and (r.land->>'at')::timestamptz <= now() and coalesce(r.injured_until, now()) <= now() $$;
-- posto bem guardado quase não cai: de 5% a 97%
create or replace function kv_land_hold(a numeric, b numeric) returns numeric language sql immutable set search_path to 'public' as $$ select least(0.97, greatest(0.05, 1 / (1 + power(greatest(1, b) / greatest(1, a), 1.7)))) $$;
create or replace function kv_land_name(p_code text) returns text language sql immutable set search_path to 'public' as $$ select kv_land_defs()->p_code->>'name' $$;

-- manda gente do lugar para casa
create or replace function kv_land_home(p_ids bigint[], p_mins int) returns void language sql set search_path to 'public' as $$
  update kv_residents set job = case when land->>'r' = 'obra' and job = 'extracao' then land->>'j' else job end, medic = medic or coalesce((land->>'m')::boolean, false) and role = 'ninja', busy_until = now() + make_interval(mins => p_mins), land = null where id = any(p_ids) and land is not null $$;
create or replace function kv_land_settle(p_code text) returns kv_lands language plpgsql set search_path to 'public' as $$
declare l kv_lands;
begin
  if not kv_land_defs() ? p_code then raise exception 'Terra não encontrada.'; end if;
  insert into kv_lands(code) values (p_code) on conflict do nothing; select * into l from kv_lands where code = p_code for update;
  if l.village_id is not null then update kv_lands set stock = kv_land_stock(l), stock_at = now() where code = p_code returning * into l; end if;
  return l;
end $$;
create or replace function kv_land_free(p_code text, p_npc boolean) returns void language plpgsql set search_path to 'public' as $$
begin
  perform kv_land_home(array(select id from kv_residents where land->>'c' = p_code), (kv_land_defs()->p_code->>'mins')::int);
  update kv_lands set village_id = null, since = null, level = 1, up_until = null, hp = round(kv_land_gar(p_code) * case when p_npc then 1 else 0.4 end), hp_at = now(), stock = 0, stock_at = now(), full_told = false, auto_n = null, raid_at = null, raid_pw = null, raid_told = false, losses = 0, shield_until = null where code = p_code;
end $$;

---------------------------------------------------------------- dominar
create or replace function kv_land_attack(p_code text, p_ids bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_lands; o kv_villages; m int; fim timestamptz; sp numeric; n int;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; select * into v from kv_villages where id = v.id;
  if v.master then raise exception 'A vila mestre fica de fora das terras raras.'; end if;
  l := kv_land_settle(p_code); perform kv_need_torre(v.id, kv_land_torre(p_code), kv_land_name(p_code));
  if l.village_id = v.id then raise exception 'Essa terra já é sua.'; end if;
  if exists (select 1 from kv_land_moves where village_id = v.id and kind = 'ataque' and not done) then raise exception 'Você já tem um grupo a caminho de uma terra rara.'; end if;
  if (select count(*) from kv_lands where village_id = v.id) >= kv_land_max(kv_torre(v.id)) then raise exception 'Sua Torre do Kage permite manter % terra(s) rara(s). Suba a Torre ou deixe uma antes.', kv_land_max(kv_torre(v.id)); end if;
  if l.village_id is not null then
    select * into o from kv_villages where id = l.village_id;
    if l.shield_until > now() then raise exception '% acabou de tomar essa terra. Ela não pode ser atacada até %.', o.name, to_char(l.shield_until at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'); end if;
    if v.alliance_id is not null and v.alliance_id = o.alliance_id then raise exception 'Não dá para atacar um aliado.'; end if;
    if kv_treaty_active(v.id, o.id) then raise exception 'Há um pacto de não agressão com %. Quebre o pacto primeiro.', o.name; end if;
    if v.created_at + make_interval(days => kv_cfg('beginner_days')::int) > now() then update kv_villages set protected_until = now(), shield_off = true where id = v.id; end if;
  end if;
  p_ids := array(select distinct unnest(p_ids)); if exists (select 1 from kv_residents where id = any(p_ids) and is_kage) then raise exception 'O Kage não sai da vila para isso.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and (captive_from is not null or loan_from is not null)) then raise exception 'Prisioneiros e ninjas emprestados não vão.'; end if;
  select avg(speed), count(*) into sp, n from kv_residents where id = any(p_ids);
  m := greatest(15, round((kv_land_defs()->p_code->>'mins')::numeric * kv_clamp(1.3 - coalesce(sp, 100) / 250, 0.5, 1.2)))::int; fim := now() + make_interval(mins => m);
  perform kv_take_ninjas(v.id, p_ids, 3, 12, fim, 0, 16); update kv_residents set defender = false where id = any(p_ids) and defender;
  insert into kv_land_moves(code, village_id, kind, ids, ends_at) values (p_code, v.id, 'ataque', p_ids, fim);
  if l.village_id is not null then perform kv_log_add(l.village_id, 'terra', format('ALERTA: %s mandou %s ninjas para tomar %s. Chegam em %s min. Reforce os guardas na aba Terras raras!', v.name, n, kv_land_name(p_code), m)); end if;
  return jsonb_build_object('ends_at', fim);
end $$;
create or replace function kv_land_fight(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare m kv_land_moves; l kv_lands; v kv_villages; o kv_villages; d jsonb; pw numeric; dmg numeric; hp0 numeric; hp1 numeric; ok boolean := false; fa jsonb; fd jsonb := '[]'; x numeric; ficam bigint[]; care numeric; defs bigint[]; why text; mortos int;
begin
  select * into m from kv_land_moves where id = p_id and not done for update skip locked; if m.id is null then return; end if;
  select * into v from kv_villages where id = m.village_id for update; l := kv_land_settle(m.code); d := kv_land_defs()->m.code;
  m.ids := array(select id from kv_residents where id = any(m.ids) and village_id = v.id and status = 'morador'); update kv_residents set busy_until = null where id = any(m.ids);
  if l.village_id is not null then select * into o from kv_villages where id = l.village_id; end if;
  why := case when v.status <> 'ativa' or cardinality(m.ids) = 0 then 'O grupo se desfez.' when l.village_id = v.id then 'A terra já era sua.' when (select count(*) from kv_lands where village_id = v.id) >= kv_land_max(kv_torre(v.id)) then 'Sua vila já mantém o máximo de terras.'
    when o.id is not null and l.shield_until > now() then format('%s tinha acabado de tomar o lugar.', o.name) when o.id is not null and (v.alliance_id is not null and v.alliance_id = o.alliance_id or kv_treaty_active(v.id, o.id)) then format('%s agora é de paz com vocês.', o.name) end;
  if why is not null then update kv_land_moves set done = true, win = false, report = jsonb_build_object('off', why) where id = m.id; perform kv_log_add(v.id, 'terra', format('O grupo voltou de %s sem lutar. %s', d->>'name', why)); return; end if;
  pw := kv_group_power(m.ids, v.id) * case when kv_legend_bonus(v.id, 'ataque') then 1.2 else 1 end * case when v.country = 'raio' then 1.1 else 1 end;
  if o.id is null then
    hp0 := kv_land_hp(l); dmg := round(pw * (0.85 + random() * 0.3)); hp1 := greatest(0, hp0 - dmg); ok := hp1 <= 0; x := least(1.6, hp0 / greatest(1, pw));
    fa := kv_battle_fates(m.ids, v.id, 0.02 * x, 0.18 * x, 12, 'batalha', 'em ' || (d->>'name'));
    if not ok then update kv_lands set hp = hp1, hp_at = now() where code = m.code; end if;
  else
    hp0 := kv_land_def(l); care := kv_land_care(l); defs := kv_land_guards(l.code, o.id); ok := random() < kv_win_chance(pw, hp0 + 300);
    fa := kv_battle_fates(m.ids, v.id, case when ok then 0.03 else 0.08 end, case when ok then 0.25 else 0.4 end, 18, 'batalha', 'em ' || (d->>'name'));
    fd := kv_battle_fates(defs, o.id, case when ok then 0.06 else 0.02 end * (1 - care), 0.3, 18 * (1 - care), 'batalha', 'defendendo ' || (d->>'name'));
  end if;
  mortos := kv_fate_n(fa, 'morto') + kv_fate_n(fd, 'morto');
  update kv_residents set xp = xp + case when ok then 150 else 80 end, rest_until = greatest(coalesce(rest_until, now()), now() + interval '1 hour') where id = any(m.ids) and status = 'morador';
  perform kv_train(array(select id from kv_residents where id = any(m.ids) and status = 'morador'), 0.4, 25); perform kv_feel(m.ids || coalesce(defs, '{}'), 3, 'na luta por uma terra rara');
  if o.id is not null then perform kv_tree_feed(0.3 + 0.1 * mortos); insert into kv_attacks(attacker, defender, region_id, objective, ninja_ids, started_at, arrives_at, resolved, report) values (v.id, o.id, o.region_id, 'invasao', '{}', m.starts_at, now(), true, jsonb_build_object('win', ok)); end if;
  if ok then
    if o.id is not null then perform kv_land_free(m.code, true); end if;
    update kv_lands set village_id = v.id, since = now(), level = 1, up_until = null, hp = null, stock = 0, stock_at = now(), full_told = false, auto_n = null, losses = 0, raid_at = now() + make_interval(mins => 720 + floor(random() * 360)::int), raid_told = false, shield_until = now() + interval '24 hours' where code = m.code;
    -- quem venceu fica de guarda; o que passa das vagas volta para casa
    ficam := array(select r.id from kv_residents r where r.id = any(m.ids) and r.status = 'morador' and coalesce(r.injured_until, now()) <= now() and r.jin is null order by kv_power(r) desc limit kv_land_slots('guarda', 1));
    update kv_residents set land = jsonb_build_object('c', m.code, 'r', 'guarda', 'at', now()), busy_until = now() + interval '400 days', rest_until = null where id = any(ficam);
    update kv_villages set prestige = prestige + 8 + 6 * (d->>'t')::int where id = v.id;
    perform kv_log_add(v.id, 'terra', format('Terra conquistada: %s! Ninjas que ficaram de guarda: %s. Mande trabalhadores na aba Terras raras.', d->>'name', cardinality(ficam)));
    if o.id is not null then perform kv_log_add(o.id, 'terra', format('%s tomou %s da sua vila. Quem estava lá está voltando para casa.', v.name, d->>'name')); end if;
    perform kv_feed_add('terra', case when o.id is null then format('%s dominou %s e tirou %s de lá.', v.name, d->>'name', d->>'npc') else format('%s tomou %s de %s.', v.name, d->>'name', o.name) end, v.id);
  else
    perform kv_log_add(v.id, 'terra', case when o.id is null then format('O grupo recuou de %s. A guarnição de %s ficou com %s%% da força. Ataque de novo antes que ela se recomponha.', d->>'name', d->>'npc', ceil(100 * hp1 / kv_land_gar(m.code))) else format('Os guardas de %s seguraram %s. O grupo recuou.', o.name, d->>'name') end);
    if o.id is not null then perform kv_log_add(o.id, 'terra', format('Seus guardas seguraram %s contra %s!', d->>'name', v.name)); update kv_lands set shield_until = now() + interval '6 hours' where code = m.code; end if;
  end if;
  update kv_land_moves set done = true, win = ok, report = jsonb_strip_nulls(jsonb_build_object('att', round(pw), 'def', round(hp0), 'dmg', dmg, 'left', hp1, 'gar', case when o.id is null then kv_land_gar(m.code) end, 'npc', case when o.id is null then d->>'npc' end, 'other', o.name, 'attackers', fa, 'defenders', fd)) where id = m.id;
  if o.id is not null then insert into kv_land_moves(code, village_id, kind, ends_at, done, win, report) values (m.code, o.id, 'defesa', now(), true, not ok, jsonb_build_object('att', round(pw), 'def', round(hp0), 'other', v.name, 'attackers', '[]'::jsonb, 'defenders', fd, 'lost', ok)); end if;
end $$;

---------------------------------------------------------------- manter
create or replace function kv_land_mine(p_code text, v uuid) returns kv_lands language plpgsql set search_path to 'public' as $$
declare l kv_lands := kv_land_settle(p_code); begin if l.village_id is distinct from v then raise exception 'Essa terra não é sua.'; end if; return l; end $$;
create or replace function kv_land_staff(p_code text, p_role text, p_ids bigint[]) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_lands; r kv_residents; ids bigint[]; w text; m int; mv bigint[];
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; select * into v from kv_villages where id = v.id; l := kv_land_mine(p_code, v.id); m := (kv_land_defs()->p_code->>'mins')::int;
  if p_role is null or p_role not in ('obra', 'guarda', 'medico') then raise exception 'Função inválida.'; end if;
  select coalesce(array_agg(distinct x), '{}') into ids from unnest(coalesce(p_ids, '{}')) x;
  if cardinality(ids) > kv_land_slots(p_role, l.level) then raise exception 'O posto nível % tem % vaga(s) para essa função.', l.level, kv_land_slots(p_role, l.level); end if;
  if (select count(*) from kv_residents where id = any(ids) and village_id = v.id and status = 'morador') <> cardinality(ids) then raise exception 'Morador não encontrado.'; end if;
  if exists (select 1 from kv_residents where land->>'c' = p_code and village_id = v.id and land->>'r' = p_role and land ? 'cg' and not id = any(ids)) then raise exception 'Alguém que você tirou está escoltando uma carga. Espere a carga chegar.'; end if;
  for r in select * from kv_residents where id = any(ids) and (land is null or land->>'c' <> p_code or land->>'r' <> p_role) loop
    w := case when r.is_kage then 'é o Kage' when r.land is not null then 'já está em uma terra rara' when p_role = 'obra' and r.role <> 'civil' then 'é ninja: só civis trabalham na extração' when p_role <> 'obra' and (r.role <> 'ninja' or r.rank < 0) then 'não é ninja formado' when kv_age(r.born_at) < 16 then 'tem menos de 16 anos'
      when p_role = 'medico' and not r.medic and (r.intel + r.chakra) / 2.0 < 75 then 'não tem controle de chakra para ser médico (precisa de 75)' when r.jin is not null then 'guarda uma besta com cauda e fica na vila' when r.busy_until > now() then 'está fora da vila' when r.injured_until > now() then 'está ferido' when r.id = v.director_id or r.id = any(coalesce(v.prof_ids, '{}')) then 'trabalha na academia'
      when r.captive_from is not null and r.captive_until > now() then 'está preso, à espera de resgate' when r.loan_from is not null then 'está emprestado' when r.medic and p_role = 'guarda' then 'é médico de plantão. Mande como médico' end;
    if w is not null then raise exception '% %.', r.name, w; end if;
  end loop;
  perform kv_land_home(array(select id from kv_residents where land->>'c' = p_code and village_id = v.id and land->>'r' = p_role and not id = any(ids)), m);
  mv := array(select id from kv_residents where id = any(ids) and land is null);
  update kv_residents set land = jsonb_strip_nulls(jsonb_build_object('c', p_code, 'r', p_role, 'at', now() + make_interval(mins => m), 'j', case when p_role = 'obra' then job end, 'm', case when medic then true end)), job = case when p_role = 'obra' then 'extracao' else job end, medic = false, defender = false, busy_until = now() + interval '400 days', rest_until = null where id = any(mv);
end $$;
create or replace function kv_land_up(p_code text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_lands; k int;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; l := kv_land_mine(p_code, v.id);
  if l.up_until is not null then raise exception 'A obra já está em andamento.'; end if; if l.level >= 3 then raise exception 'O posto já está no nível máximo.'; end if;
  k := case l.level when 1 then 1 else 3 end; perform kv_take(v.id, 'ryo', 3000 * k); perform kv_take(v.id, 'wood', 1200 * k); perform kv_take(v.id, 'stone', 1200 * k); perform kv_take(v.id, 'ferro', 60 * k);
  update kv_lands set up_until = now() + make_interval(hours => 6 * l.level) where code = p_code;
end $$;
create or replace function kv_land_leave(p_code text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_lands;
begin
  l := kv_land_mine(p_code, v.id); if exists (select 1 from kv_land_moves where code = p_code and kind = 'carga' and not done) then raise exception 'Espere a carga que está na estrada chegar.'; end if;
  perform kv_land_free(p_code, false); perform kv_log_add(v.id, 'terra', format('A vila deixou %s. Todos estão voltando para casa.', kv_land_name(p_code)));
end $$;
create or replace function kv_land_auto(p_code text, p_n int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_lands := kv_land_mine(p_code, v.id);
begin if p_n is not null and (p_n < 0 or p_n > 6) then raise exception 'De 0 a 6 guardas na escolta.'; end if; update kv_lands set auto_n = p_n where code = l.code; end $$;
create or replace function kv_land_cargo_go(l kv_lands, p_n int) returns timestamptz language plpgsql set search_path to 'public' as $$
declare q numeric := floor(kv_land_stock(l)); g bigint[] := kv_land_guards(l.code, l.village_id); mv bigint; fim timestamptz := now() + make_interval(mins => (kv_land_defs()->l.code->>'mins')::int);
begin
  if q < 5 then raise exception 'Junte pelo menos 5 unidades antes de enviar.'; end if;
  if exists (select 1 from kv_land_moves where code = l.code and kind = 'carga' and not done) then raise exception 'Já tem uma carga na estrada.'; end if;
  if coalesce(p_n, 0) < 0 or p_n > 6 then raise exception 'De 0 a 6 guardas na escolta.'; end if; if p_n > cardinality(g) then raise exception 'Só há % guarda(s) no posto agora.', cardinality(g); end if;
  g := g[1:coalesce(p_n, 0)];
  insert into kv_land_moves(code, village_id, kind, ids, qty, ends_at) values (l.code, l.village_id, 'carga', g, q, fim) returning id into mv;
  update kv_residents set land = land || jsonb_build_object('cg', mv) where id = any(g); update kv_lands set stock = kv_land_stock(l) - q, stock_at = now(), full_told = false where code = l.code;
  return fim;
end $$;
create or replace function kv_land_send(p_code text, p_n int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l kv_lands;
begin perform 1 from kv_villages where id = v.id for update; l := kv_land_mine(p_code, v.id); return jsonb_build_object('ends_at', kv_land_cargo_go(l, p_n)); end $$;
create or replace function kv_land_cargo_in(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare m kv_land_moves; d jsonb; it text; nm text; pw numeric; won boolean := true; lost numeric := 0; f jsonb := '[]'; att boolean; b numeric; g bigint[];
begin
  select * into m from kv_land_moves where id = p_id and not done for update skip locked; if m.id is null then return; end if;
  d := kv_land_defs()->m.code; it := d->>'item'; nm := kv_item_defs()->it->>'name'; att := random() < 0.2 + 0.1 * (d->>'t')::int;
  g := array(select id from kv_residents where id = any(m.ids) and village_id = m.village_id and status = 'morador');
  if att then
    pw := kv_group_power(g, m.village_id); b := (250 + random() * 450) * (d->>'t')::int * kv_land_scale(); won := pw > 0 and random() < kv_win_chance(pw, b);
    if not won then lost := ceil(m.qty * case when pw > 0 then 0.2 + random() * 0.3 else 0.4 + random() * 0.4 end); end if;
    f := kv_battle_fates(g, m.village_id, case when won then 0.003 else 0.02 end, case when won then 0.08 else 0.3 end, 8, 'emboscada', 'escoltando uma carga');
  end if;
  update kv_residents set land = land - 'cg' where id = any(g) and land is not null;
  update kv_land_moves set done = true, win = won, report = jsonb_build_object('item', it, 'qty', m.qty, 'lost', lost, 'att', att, 'attackers', f) where id = m.id;
  if exists (select 1 from kv_villages where id = m.village_id and status = 'ativa') then
    perform kv_give(m.village_id, it, m.qty - lost);
    perform kv_log_add(m.village_id, 'terra', format('Chegou a carga de %s: %s × %s.', d->>'name', (m.qty - lost)::int, nm) || case when lost > 0 then format(' Bandidos levaram %s no caminho%s.', lost::int, case when cardinality(m.ids) = 0 then ', e não havia escolta' else '' end) when att then ' Os guardas venceram os bandidos na estrada!' else '' end);
  end if;
end $$;

-- ataque de fora
create or replace function kv_land_raid(p_code text) returns void language plpgsql set search_path to 'public' as $$
declare l kv_lands := kv_land_settle(p_code); d jsonb := kv_land_defs()->p_code; def numeric := kv_land_def(l); care numeric := kv_land_care(l); g bigint[] := kv_land_guards(p_code, l.village_id); ok boolean; f jsonb; lost numeric := 0; cai boolean; o bigint[]; n int; q numeric;
begin
  if l.village_id is null then return; end if;
  ok := def > 0 and random() < kv_land_hold(def, coalesce(l.raid_pw, 1000)); q := l.stock;
  f := kv_battle_fates(g, l.village_id, case when ok then 0.006 else 0.04 end * (1 - care), case when ok then 0.1 else 0.35 end, 12 * (1 - care), 'batalha', 'defendendo ' || (d->>'name'));
  update kv_residents set xp = xp + 40, mood = mood + case when ok then 1 else -2 end where id = any(g) and status = 'morador'; perform kv_train(array(select id from kv_residents where id = any(g) and status = 'morador'), 0.3, 20);
  if not ok then
    lost := ceil(q * 0.5); o := array(select id from kv_residents where land->>'c' = p_code and village_id = l.village_id and land->>'r' = 'obra' and status = 'morador' and random() < 0.2);
    update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + make_interval(hours => greatest(1, (10 * (1 - care))::int))) where id = any(o); get diagnostics n = row_count;
  end if;
  cai := not ok and (l.losses >= 1 or cardinality(g) = 0);
  insert into kv_land_moves(code, village_id, kind, ends_at, done, win, report) values (p_code, l.village_id, 'defesa', now(), true, ok, jsonb_build_object('att', l.raid_pw, 'def', def, 'npc', d->>'npc', 'stock', lost, 'hurt', coalesce(n, 0), 'defenders', f, 'lost', cai));
  if cai then
    perform kv_land_free(p_code, true); perform kv_log_add(l.village_id, 'terra', format('Terra perdida: %s caiu para %s%s. Quem sobrou está voltando para casa.', d->>'name', d->>'npc', case when cardinality(g) = 0 then ', porque não havia guardas no posto' else ' depois de duas derrotas seguidas' end));
    perform kv_feed_add('terra', format('%s perdeu %s para %s. A terra está livre para quem conseguir dominar.', (select name from kv_villages where id = l.village_id), d->>'name', d->>'npc'), l.village_id);
  else
    update kv_lands set stock = stock - lost, losses = case when ok then 0 else losses + 1 end, raid_at = now() + make_interval(mins => 600 + floor(random() * 360)::int), raid_told = false, raid_pw = null where code = p_code;
    perform kv_log_add(l.village_id, 'terra', case when ok then format('Os guardas de %s venceram o ataque de %s.', d->>'name', d->>'npc') else format('Derrota em %s contra %s%s. Mais uma derrota seguida e a terra se perde. Reforce os guardas!', d->>'name', d->>'npc', case when lost > 0 then format(': o depósito perdeu %s', lost::int) else '' end) end);
  end if;
end $$;

create or replace function kv_land_tick() returns void language plpgsql set search_path to 'public' as $$
declare m record; l kv_lands; st numeric;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_land')) then return; end if;
  for m in select id, kind from kv_land_moves where not done and ends_at <= now() order by ends_at limit 30 loop
    begin if m.kind = 'carga' then perform kv_land_cargo_in(m.id); else perform kv_land_fight(m.id); end if; exception when others then raise warning 'terra rara, viagem %: %', m.id, sqlerrm; end;
  end loop;
  -- quem morreu, foi levado ou mudou de vila deixa o posto; vila que caiu perde as terras
  update kv_residents r set job = case when land->>'r' = 'obra' and job = 'extracao' then land->>'j' else job end, busy_until = case when status = 'morador' and busy_until > now() + interval '300 days' then null else busy_until end, land = null
    where land is not null and (status <> 'morador' or not exists (select 1 from kv_lands x where x.code = r.land->>'c' and x.village_id = r.village_id));
  for l in select * from kv_lands where village_id is not null loop
    begin
      if not exists (select 1 from kv_villages where id = l.village_id and status = 'ativa') then perform kv_land_free(l.code, true); continue; end if;
      if l.up_until <= now() then l := kv_land_settle(l.code); update kv_lands set level = level + 1, up_until = null where code = l.code; perform kv_log_add(l.village_id, 'terra', format('O posto em %s chegou ao nível %s: mais vagas, mais produção e muros melhores.', kv_land_name(l.code), l.level + 1)); end if;
      if l.raid_at <= now() + interval '1 hour' and not l.raid_told then
        update kv_lands set raid_told = true, raid_pw = round((kv_land_defs()->l.code->>'raid')::numeric * kv_land_scale() * (0.8 + random() * 0.45)), raid_at = greatest(raid_at, now() + interval '30 minutes') where code = l.code;
        perform kv_log_add(l.village_id, 'terra', format('ALERTA: batedores viram %s perto de %s. Atacam às %s. Confira os guardas na aba Terras raras!', kv_land_defs()->l.code->>'npc', kv_land_name(l.code), to_char(greatest(l.raid_at, now() + interval '30 minutes') at time zone 'America/Sao_Paulo', 'HH24:MI')));
      elsif l.raid_at <= now() and l.raid_told then perform kv_land_raid(l.code); continue; end if;
      st := kv_land_stock(l);
      -- acerta o depósito de 10 em 10 minutos: a equipe muda (feridos, quem chega) e a conta acompanha
      if l.stock_at < now() - interval '10 minutes' then update kv_lands set stock = st, stock_at = now() where code = l.code returning * into l; end if;
      if l.auto_n is not null and st >= kv_land_cap(l) * 0.5 then begin perform kv_land_cargo_go(l, least(l.auto_n, cardinality(kv_land_guards(l.code, l.village_id)))); continue; exception when raise_exception then null; end; end if;
      if st >= kv_land_cap(l) and not l.full_told then update kv_lands set full_told = true where code = l.code; perform kv_log_add(l.village_id, 'terra', format('O depósito de %s encheu e a extração parou. Envie a carga.', kv_land_name(l.code))); end if;
    exception when others then raise warning 'terra rara %: %', l.code, sqlerrm; end;
  end loop;
  delete from kv_land_moves where done and ends_at < now() - interval '15 days';
end $$;
select pg_temp.troca('kv_minute()', $q$  begin perform kv_push_tick();$q$, $q$  begin perform kv_land_tick(); exception when others then raise warning 'terras raras: %', sqlerrm; end;
  begin perform kv_push_tick();$q$);

create or replace function kv_terras() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return jsonb_build_object('defs', kv_land_defs(), 'torre', kv_torre(v.id), 'max', kv_land_max(kv_torre(v.id)), 'scale', kv_land_scale(),
    'lands', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('code', k, 'torre', kv_land_torre(k), 'gar', kv_land_gar(k), 'hp', case when l.village_id is null then coalesce(kv_land_hp(l), kv_land_gar(k)) end, 'owner', o.id, 'name', o.name, 'kage', kv_username(o.id), 'level', case when o.id is not null then l.level end, 'since', l.since, 'shield', case when l.shield_until > now() then l.shield_until end,
        'ally', case when o.id <> v.id and (v.alliance_id is not null and v.alliance_id = o.alliance_id or kv_treaty_active(v.id, o.id)) then true end))
        || case when l.village_id = v.id then jsonb_strip_nulls(jsonb_build_object('stock', round(kv_land_stock(l), 1), 'cap', kv_land_cap(l), 'rate', kv_land_rate(l), 'def', kv_land_def(l), 'care', kv_land_care(l), 'raid_at', case when l.raid_told then l.raid_at end, 'raid_pw', l.raid_pw, 'losses', l.losses, 'up_until', l.up_until, 'auto_n', l.auto_n,
          'slots', jsonb_build_object('obra', kv_land_slots('obra', l.level), 'guarda', kv_land_slots('guarda', l.level), 'medico', kv_land_slots('medico', l.level)))) else '{}' end order by (kv_land_defs()->k->>'t')::int, k)
      from jsonb_object_keys(kv_land_defs()) k left join kv_lands l on l.code = k left join kv_villages o on o.id = l.village_id),
    'moves', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'code', m.code, 'kind', m.kind, 'n', cardinality(m.ids), 'ids', to_jsonb(m.ids), 'qty', m.qty, 'starts_at', m.starts_at, 'ends_at', m.ends_at) order by m.ends_at), '[]') from kv_land_moves m where m.village_id = v.id and not m.done),
    'coming', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'code', m.code, 'from', x.name, 'n', cardinality(m.ids), 'ends_at', m.ends_at) order by m.ends_at), '[]') from kv_land_moves m join kv_lands l on l.code = m.code and l.village_id = v.id join kv_villages x on x.id = m.village_id where m.kind = 'ataque' and not m.done and m.village_id <> v.id),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'code', m.code, 'kind', m.kind, 'at', m.ends_at, 'win', m.win, 'report', m.report) order by m.id desc), '[]') from (select * from kv_land_moves where village_id = v.id and done order by id desc limit 20) m));
end $$;

select pg_temp.troca('kv_legacy_apply(uuid)', $q$r.station_job := null;$q$, $q$r.station_job := null; r.land := null;$q$);
select pg_temp.troca('kv_push_kind(text,text)', $q$when k = 'ameaca' then 'pais'$q$, $q$when k = 'ameaca' then 'pais' when k = 'terra' and (t like 'ALERTA%' or t like 'Terra conquistada%' or t like 'Terra perdida%' or t like 'Derrota em%' or t like '%tomou%' or t like '%encheu%') then 'guerra'$q$);
-- aviso de ataque às suas terras entra no contador da aba
select pg_temp.troca('kv_state(jsonb)', $q$'offers', (select$q$, $q$'terra', (select count(*) from kv_lands l where l.village_id = v.id and (l.raid_told or exists (select 1 from kv_land_moves m where m.code = l.code and m.kind = 'ataque' and not m.done and m.village_id <> v.id))), 'offers', (select$q$);

revoke all on function kv_land_gar(text), kv_land_hp(kv_lands), kv_land_rate(kv_lands), kv_land_stock(kv_lands), kv_land_guards(text,uuid), kv_land_def(kv_lands), kv_land_care(kv_lands), kv_land_home(bigint[],int), kv_land_settle(text), kv_land_free(text,boolean), kv_land_fight(bigint), kv_land_mine(text,uuid), kv_land_cargo_go(kv_lands,int), kv_land_cargo_in(bigint), kv_land_raid(text), kv_land_tick(), kv_land_scale() from public, anon, authenticated;
revoke all on function kv_land_attack(text,bigint[]), kv_land_staff(text,text,bigint[]), kv_land_up(text), kv_land_leave(text), kv_land_auto(text,int), kv_land_send(text,int), kv_terras() from public, anon;
grant execute on function kv_land_attack(text,bigint[]), kv_land_staff(text,text,bigint[]), kv_land_up(text), kv_land_leave(text), kv_land_auto(text,int), kv_land_send(text,int), kv_terras() to authenticated;
