-- kv_0119: passe de batalha da Temporada 1. NÃO APLICAR antes da temporada: é um pacote preparado.
-- 125 níveis e duas trilhas. A gratuita dá recompensa de 3 em 3 níveis (e no 125); a paga dá em todos, e quem tem a paga resgata as duas.
-- Só existe com kv_config.temporada >= 1 e níveis cadastrados para a temporada. Pode ser aplicado antes ou depois da virada de 1/1.
create table if not exists kv_pass (owner uuid not null, season int not null, points int not null default 0, premium boolean not null default false, via text, free int[] not null default '{}', paid int[] not null default '{}', at timestamptz not null default now(), primary key (owner, season));
create table if not exists kv_pass_tiers (season int not null, level int not null, track text not null check (track in ('g','p')), reward jsonb not null, primary key (season, level, track));
create table if not exists kv_pass_week (owner uuid not null, week date not null, picks text[] not null, done text[] not null default '{}', primary key (owner, week));
create table if not exists kv_wardrobe (owner uuid not null, code text not null, season int not null, at timestamptz not null default now(), primary key (owner, code));
create table if not exists kv_skin_tokens (owner uuid primary key, s1 int not null default 0, s2 int not null default 0);
create table if not exists kv_skin_defs (code text primary key, char_id int not null, tipo int not null);
create table if not exists kv_skin_on (resident_id bigint primary key references kv_residents(id) on delete cascade, code text not null, owner uuid not null, at timestamptz not null default now());
create table if not exists kv_anim (ver text primary key, kind text not null, owner uuid not null, clan_id int, img text not null, at timestamptz not null default now());
create index if not exists kv_anim_o on kv_anim(owner, kind);
create table if not exists kv_monument (id bigint generated always as identity primary key, village_id uuid not null references kv_villages(id) on delete cascade, resident_id bigint not null, name text not null, sex text not null, look jsonb, image text, at timestamptz not null default now());
create index if not exists kv_monument_v on kv_monument(village_id, id);
create table if not exists kv_pass_beast (season int not null, half text not null check (half in ('yin','yang')), owner uuid not null, resident_id bigint, sealed_at timestamptz, at timestamptz not null default now(), primary key (season, half, owner));
create index if not exists kv_pass_beast_r on kv_pass_beast(resident_id) where resident_id is not null;
do $$ declare t text; begin foreach t in array array['kv_pass','kv_pass_tiers','kv_pass_week','kv_wardrobe','kv_skin_tokens','kv_skin_defs','kv_skin_on','kv_anim','kv_monument','kv_pass_beast'] loop
  execute format('alter table %I enable row level security', t); execute format('revoke all on %I from public, anon, authenticated', t); end loop; end $$;
alter table kv_residents add column if not exists raposa numeric;      -- força extra de quem guarda uma metade de Kurama
alter table kv_profiles add column if not exists skin text;
alter table kv_clans add column if not exists fx jsonb;                -- {c: efeito da logo, k: efeito da kekkei genkai, cg/kg: versão do gif}
insert into kv_config(key, value) values ('besta_passe', 9), ('passe_meta', 30), ('passe_desafio', 60), ('passe_metade', 75) on conflict (key) do nothing;

insert into kv_skin_defs(code, char_id, tipo) values ('naruto-sabio',17,2), ('naruto-kurama',17,2), ('naruto-manto',17,2), ('naruto-asura',17,2), ('naruto-seis-caudas',17,2), ('naruto-hokage',17,1), ('naruto-genin',17,1), ('sasuke-maldicao',13,2), ('sasuke-rinnegan',13,2), ('sasuke-susanoo',13,2), ('sasuke-chidori',13,2), ('sasuke-akatsuki',13,1), ('sasuke-viajante',13,1), ('sasuke-crianca',13,1), ('sakura-byakugou',145,2), ('sakura-genin',145,1), ('sakura-adulta',145,1), ('kakashi-hokage',85,2), ('kakashi-kamui',85,2), ('kakashi-anbu',85,1), ('kakashi-lobo',85,2), ('kakashi-jovem',85,1), ('itachi-susanoo',14,2), ('itachi-corvo',14,2), ('itachi-anbu',14,1), ('itachi-crianca',14,1), ('shikamaru-chunin',2007,1), ('shikamaru-conselheiro',2007,1), ('gaara-kazekage',1662,2), ('gaara-shukaku',1662,2), ('gaara-genin',1662,1), ('gaara-mesa',1662,1), ('gaara-adulto',1662,1), ('jiraiya-sabio',2423,2), ('jiraiya-jovem',2423,1), ('jiraiya-sannin',2423,1), ('minato-kurama',2535,2), ('minato-sabio',2535,2), ('minato-hokage',2535,2), ('minato-rasengan',2535,1), ('hinata-leoes',1555,2), ('hinata-byakugan',1555,1), ('pain-nagato',3180,1), ('pain-inicio',3180,1), ('lee-portoes',306,2), ('lee-bebado',306,1), ('lee-genin',306,1), ('lee-adulto',306,1), ('madara-seis',53901,2), ('madara-susanoo',53901,2), ('madara-era',53901,1), ('madara-crianca',53901,1), ('obito-juubi',3149,2), ('obito-seis',3149,2), ('obito-mascarado',3149,1), ('obito-guerra',3149,1), ('obito-crianca',3149,1), ('guy-oitavo',307,2), ('guy-setimo',307,2), ('guy-crianca',307,1), ('neji-selo',1694,1), ('neji-byakugan',1694,1), ('neji-genin',1694,1), ('tsunade-hokage',2767,2), ('tsunade-byakugou',2767,2), ('tsunade-crianca',2767,1), ('orochimaru-akatsuki',2455,1), ('orochimaru-moderno',2455,1), ('orochimaru-crianca',2455,1), ('temari-leque',2174,2), ('temari-genin',2174,1), ('temari-adulta',2174,1), ('deidara-akatsuki',1902,1), ('sasori-marionete',1900,2), ('sasori-hiruko',1900,2), ('sasori-crianca',1900,1), ('konan-papel',3179,2), ('konan-anjo',3179,2), ('konan-jovem',3179,1), ('kushina-jovem',7302,1), ('sai-adulto',1901,1), ('sai-crianca',1901,1), ('hashirama-sabio',12464,2), ('hashirama-hokage',12464,2), ('hashirama-crianca',12464,1), ('ino-adulta',2009,1), ('ino-crianca',2009,1), ('shisui-susanoo',22893,2), ('shisui-jovem',22893,1), ('haku-crianca',2039,1), ('tobirama-jovem',12465,1), ('tenten-adulta',3710,1), ('tenten-crianca',3710,1), ('kiba-crianca',3495,1), ('bee-duas-caudas',18473,2), ('bee-manto',18473,2), ('bee-hachibi',18473,2), ('bee-jovem',18473,1), ('iruka-jovem',2011,1), ('hidan-ritual',2792,2), ('kimimaro-dragao',3438,2), ('kimimaro-maldicao',3438,2), ('kisame-samehada',2672,2), ('yamato-anbu',2006,1), ('asuma-laminas',4775,1), ('anko-jovem',809,1), ('kabuto-sabio',2405,2), ('kabuto-capuz',2405,1), ('shino-adulto',3428,1), ('hiruzen-hokage',7571,2), ('hiruzen-jovem',7571,1), ('choji-borboleta',2008,2), ('kakuzu-mascaras',3178,2), ('kankuro-adulto',4694,1), ('mei-lava',23478,2), ('mei-adulta',23478,1), ('kaguya-terceiro-olho',126069,2), ('hagoromo-adulto',57883,2), ('hagoromo-jovem',57883,1), ('raikage-raio',22894,2), ('raikage-jovem',22894,1), ('suigetsu-adulto',1903,1), ('karin-genin',3151,1), ('shizune-jovem',4643,1), ('kurenai-antiga',4773,1), ('juugo-adulto',3152,1), ('danzou-jovem',23424,1) on conflict (code) do update set char_id = excluded.char_id, tipo = excluded.tipo;
do $$ begin if exists (select 1 from kv_skin_defs d where not exists (select 1 from kv_characters c where c.id = d.char_id)) then raise exception 'skin de personagem que não existe'; end if; end $$;

-- recompensas: uma por linha, no formato "nível trilha itens"
insert into kv_pass_tiers(season, level, track, reward)
select 1, split_part(l, ' ', 1)::int, split_part(l, ' ', 2), (select jsonb_agg(case
    when i in ('skin1','skin2') then jsonb_build_object('k', 'skin', 't', right(i, 1)::int)
    when i in ('rel1','rel2') then jsonb_build_object('k', 'rel', 't', right(i, 1)::int)
    when i in ('yin','yang') then jsonb_build_object('k', 'kurama', 'c', i)
    when i like '%:%' then jsonb_build_object('k', 'cos', 'c', i)
    when split_part(i, '*', 1) in ('ryo','perg','prest') then jsonb_build_object('k', split_part(i, '*', 1), 'q', split_part(i, '*', 2)::int)
    else jsonb_build_object('k', 'item', 'c', split_part(i, '*', 1), 'q', split_part(i, '*', 2)::int) end order by o)
  from regexp_split_to_table(split_part(l, ' ', 3), ',') with ordinality q(i, o))
from regexp_split_to_table($n$3 g ryo*1000|6 g olho:tomoe1,olho:tomoe2|9 g perg*2|12 g aura:folhas|15 g prest*20|18 g food*800,wood*800,stone*800|21 g peca:acess-anbu|24 g ryo*2500|27 g sal*30,ferro*20,borda:pergaminho|30 g olho:tomoe3|33 g perg*3|36 g borda:kunai|39 g prest*30|42 g skin1|45 g cena:folhas|48 g olho:serpente|51 g cristal_chakra*1|54 g ryo*4000|57 g fundo:noite|60 g monte:pedra|63 g perg*4|66 g skin1|69 g pergaminho*1|72 g olho:trevo|75 g titulo:nunca|78 g rel1|81 g foto:respira|84 g prest*40|87 g folha_cha*4,perola_lua*4,aura:areia|90 g skin1|93 g olho:byakugan|96 g peca:roupa-tsunade|99 g ryo*8000|102 g moldura:bambu,fx:brilho|105 g perg*8|108 g olho:espiral|111 g cena:lanternas|114 g skin1|117 g rel1,frag3*1|120 g prest*60|123 g titulo:andarilho,perg*10|125 g yin,titulo:yin
1 p olho:fenda,ryo*1500|2 p perg*5|3 p aura:petalas|4 p food*1000,wood*1000,stone*1000|5 p skin1|6 p olho:petala|7 p ryo*2000|8 p cena:petalas|9 p seda*25,ervas*25|10 p skin2|11 p perg*5|12 p olho:lamina|13 p borda:nuvem|14 p ryo*2500|15 p peca:roupa-anbu|16 p cristal_chakra*1|17 p foto:chuva|18 p olho:sapo|19 p ferro*30,metal_condutor*20|20 p skin1|21 p fundo:vale|22 p perg*6|23 p olho:turbina|24 p ryo*3000|25 p peca:roupa-jiraiya
26 p fx:petalas|27 p metal_meteoro*1|28 p cena:vagalumes|29 p papel_selo*25,polvora*25|30 p skin2|31 p olho:trindade|32 p perg*7|33 p borda:serpente|34 p ryo*4000|35 p moldura:laminas|36 p aura:sombras|37 p pergaminho*1|38 p olho:estrela|39 p food*2000,wood*2000,stone*2000|40 p skin1|41 p gif:perfil|42 p rel1|43 p olho:izuna|44 p ryo*5000|45 p peca:roupa-orochimaru|46 p fx:agua|47 p folha_cha*4,raiz_kusa*4|48 p cena:nevoa|49 p perg*8|50 p skin2,titulo:sapos
51 p olho:coroa|52 p cristal_chakra*2|53 p foto:brasas|54 p ryo*6000|55 p peca:acess-tobi|56 p aura:fogo|57 p perola_lua*4,sal_termal*4|58 p olho:shisui|59 p borda:sharingan|60 p skin1|61 p fx:brasa|62 p perg*9|63 p monte:bronze|64 p ryo*7000|65 p peca:roupa-raikage|66 p olho:madara|67 p frag3*1|68 p fundo:akatsuki|69 p rel2|70 p skin2|71 p gif:cla|72 p aura:raio|73 p ouro_po*3,po_estrela*3|74 p ryo*8000|75 p olho:kamui,foto:kamui
76 p peca:roupa-guerra|77 p perg*10|78 p cena:aurora|79 p metal_meteoro*2|80 p skin2|81 p fx:raio|82 p olho:brasa|83 p borda:dragao|84 p ryo*10000|85 p gif:kekkei|86 p frag4*1|87 p peca:roupa-setimo|88 p foto:relampago|89 p perg*12|90 p olho:itachi,titulo:herdeiro|91 p moldura:chamas|92 p brasa_tenro*3,cristal_neve*3|93 p fx:sombra|94 p ryo*12000|95 p skin2|96 p olho:sasuke|97 p monte:ouro|98 p rel2|99 p perg*15|100 p gif:vila,fundo:tsukuyomi,olho:cruz
101 p ryo*15000|102 p agua_heroi*2,aco_samurai*2|103 p olho:eterno_sasuke|104 p aura:susanoo|105 p peca:roupa-sabio,peca:chapeu-chifres|106 p frag4*1|107 p fx:tomoe|108 p skin2|109 p ryo*18000|110 p olho:eterno_madara|111 p borda:caudas|112 p selo_moryo*2,pedra_gelel*2|113 p cena:raposa|114 p rel2|115 p olho:rinnegan,titulo:rinnegan|116 p perg*20|117 p foto:brilho,moldura:caudas|118 p ryo*25000|119 p aura:kurama,fx:kurama|120 p peca:roupa-kurama,fundo:kurama|121 p veia_dragao*3,osso_ancestral*3|122 p olho:dezcaudas,monte:cristal|123 p frag5*1|124 p olho:rinnetomoe,aura:seis,borda:rinnegan,skin2|125 p yang,titulo:seis,ryo*30000$n$, '[|\n]') l on conflict (season, level, track) do update set reward = excluded.reward;
do $$ begin
  if exists (select 1 from kv_pass_tiers, jsonb_array_elements(reward) r where r->>'k' = 'item' and r->>'c' not in ('food','wood','stone') and not kv_item_defs() ? (r->>'c')) then raise exception 'item que não existe no passe'; end if;
  if (select count(*) from kv_pass_tiers where season = 1 and track = 'p') <> 125 or (select count(*) from kv_pass_tiers where season = 1 and track = 'g') <> 42 then raise exception 'faltam níveis no passe'; end if;
  if exists (select 1 from kv_pass_tiers, jsonb_array_elements(reward) r where season = 1 and r->>'k' = 'cos' group by r->>'c' having count(*) > 1) then raise exception 'cosmético repetido no passe'; end if;
end $$;

-- ---------- pontos e níveis ----------
create or replace function kv_pass_season() returns int language sql stable set search_path to 'public' as $$ select s from (select kv_cfg('temporada')::int s) x where s >= 1 and exists (select 1 from kv_pass_tiers where season = s) and exists (select 1 from kv_seasons where id = s and not closed) $$;
create or replace function kv_pass_level(p int) returns int language sql immutable as $$ select case when p < 10000 then greatest(0, p) / 100 else least(125, 100 + (p - 10000) / 160) end $$;   -- 100 pontos por nível até o 100, depois 160
create or replace function kv_pass_add(p_owner uuid, p int) returns void language plpgsql set search_path to 'public' as $$
declare s int := kv_pass_season();
begin
  if s is null or p_owner is null or p <= 0 or exists (select 1 from kv_villages where owner = p_owner and status = 'ativa' and master) then return; end if;
  insert into kv_pass(owner, season, points) values (p_owner, s, least(14000, p)) on conflict (owner, season) do update set points = least(14000, kv_pass.points + p);
end $$;
/* Abre a trilha paga. Só o servidor chama: hoje, um código de resgate com {"passe": 1}. */
create or replace function kv_pass_unlock(p_owner uuid, p_via text) returns void language plpgsql set search_path to 'public' as $$
declare s int := kv_pass_season();
begin
  if s is null then raise exception 'O passe ainda não começou. Guarde o código para quando a temporada abrir.'; end if;
  insert into kv_pass(owner, season, premium, via) values (p_owner, s, true, p_via) on conflict (owner, season) do update set premium = true, via = excluded.via where not kv_pass.premium;
  if not found then raise exception 'Sua conta já tem a trilha paga desta temporada.'; end if;
end $$;

-- desafios da semana (segunda a domingo, horário de Brasília): 7 por jogador, contados sozinhos
create or replace function kv_pass_week_defs() returns jsonb language sql immutable as $$ select '{
  "metas": {"name": "Receba 12 metas do dia", "need": 12, "href": "/", "icon": "check"},
  "dias": {"name": "Complete todas as metas em 4 dias", "need": 4, "href": "/", "icon": "calendar"},
  "missao": {"name": "Envie 20 missões", "need": 20, "href": "/missoes/", "icon": "missoes"},
  "expedicao": {"name": "Envie 5 expedições", "need": 5, "href": "/expedicoes/", "icon": "expedicao"},
  "pedido": {"name": "Responda 8 pedidos do povo", "need": 8, "href": "/", "icon": "conselho"},
  "convocar": {"name": "Convoque 5 ninjas", "need": 5, "href": "/convocar/", "icon": "convocar"},
  "kage": {"name": "Treine ou lute 5 vezes com o seu Kage", "need": 5, "href": "/kage/", "icon": "crown"},
  "morador": {"name": "Receba 8 viajantes na vila", "need": 8, "href": "/", "icon": "traveler"},
  "exame": {"name": "Tenha 1 equipe em um Exame Chunin", "need": 1, "href": "/exame/", "icon": "scroll"},
  "obra": {"name": "Termine 3 construções", "need": 3, "href": "/construcoes/", "icon": "construcoes"},
  "raid": {"name": "Lute em 1 raid", "need": 1, "href": "/raid/", "icon": "sword"}}'::jsonb $$;
create or replace function kv_pass_week_day() returns date language sql stable as $$ select date_trunc('week', now() at time zone 'America/Sao_Paulo')::date $$;
create or replace function kv_pass_count(p_v uuid, p_code text, p_week date) returns int language sql stable set search_path to 'public' as $$
  select case p_code
    when 'metas' then (select coalesce(sum(cardinality(claimed)), 0) from kv_daily where village_id = p_v and day >= p_week)
    when 'dias' then (select count(*) from kv_daily where village_id = p_v and day >= p_week and full_at is not null)
    when 'raid' then (select count(distinct f.raid_id) from kv_raid_fighters f join kv_raids q on q.id = f.raid_id where f.village_id = p_v and q.starts_at >= p_week::timestamp at time zone 'America/Sao_Paulo')
    else kv_goal_done(p_v, p_code, p_week::timestamp at time zone 'America/Sao_Paulo') end::int $$;
create or replace function kv_pass_week_credit(v kv_villages) returns kv_pass_week language plpgsql set search_path to 'public' as $$
declare w kv_pass_week; d date := kv_pass_week_day(); novos text[]; t int;
begin
  if kv_pass_season() is null or v.owner is null or v.master then return null; end if;
  select * into w from kv_pass_week where owner = v.owner and week = d for update;
  if w.owner is null then
    t := kv_torre(v.id);
    insert into kv_pass_week(owner, week, picks) values (v.owner, d, (select array_agg(k) from (select k from jsonb_object_keys(kv_pass_week_defs()) k
      where (k <> 'obra' or t < 5) and (k <> 'expedicao' or t >= 3) order by k <> 'metas', md5(v.owner::text || d || k) limit 7) z)) on conflict (owner, week) do update set picks = kv_pass_week.picks returning * into w;
  end if;
  select array_agg(k) into novos from unnest(w.picks) k where not k = any(w.done) and kv_pass_count(v.id, k, d) >= (kv_pass_week_defs()->k->>'need')::int;
  if novos is not null then
    update kv_pass_week set done = done || novos where owner = w.owner and week = d returning * into w;
    perform kv_pass_add(v.owner, cardinality(novos) * kv_cfg('passe_desafio')::int);
  end if;
  return w;
end $$;
/* No fim do domingo, conta os desafios de quem não abriu a tela. */
create or replace function kv_pass_week_all() returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages;
begin
  if kv_pass_season() is null then return; end if;
  for v in select * from kv_villages where status = 'ativa' and not master and owner is not null order by id loop perform kv_pass_week_credit(v); end loop;
end $$;

-- ---------- Kurama dividida ----------
-- Cada metade vale passe_metade % de força, dividida por igual entre todos que a têm. As duas metades no mesmo ninja somam.
create or replace function kv_kurama_calc() returns void language sql set search_path to 'public' as $$
  with n as (select season, half, count(*) q from kv_pass_beast group by 1, 2), z as (select b.resident_id, round(sum(kv_cfg('passe_metade') / n.q) / 100, 4) p from kv_pass_beast b join n using (season, half) where b.resident_id is not null group by 1),
  t as (select r.id, z.p from kv_residents r join z on z.resident_id = r.id where r.raposa is distinct from z.p order by r.id for update of r)
  update kv_residents r set raposa = t.p from t where r.id = t.id $$;
create or replace function kv_kurama_seal(p_half text, p_resident bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); b kv_pass_beast; r kv_residents; w text; old bigint;
begin
  select * into b from kv_pass_beast where owner = v.owner and half = p_half order by season desc limit 1 for update;
  if b.owner is null then raise exception 'Você ainda não tem essa metade de Kurama.'; end if;
  select * into r from kv_residents where id = p_resident and village_id = v.id for update;
  if r.id is null then raise exception 'Escolha um ninja da sua vila.'; end if;
  if b.resident_id = r.id then raise exception '% já guarda essa metade.', r.name; end if;
  w := kv_jin_why(r); if w is not null then raise exception '% %.', r.name, w; end if;
  if b.resident_id is not null and b.sealed_at > now() - interval '3 days' then raise exception 'O selo precisa de 3 dias para firmar antes de passar para outra pessoa.'; end if;
  old := b.resident_id;
  update kv_pass_beast set resident_id = r.id, sealed_at = now() where season = b.season and half = b.half and owner = b.owner;
  if old is not null then update kv_residents set raposa = null where id = old; end if;
  perform kv_kurama_calc();
  perform kv_log_add(v.id, 'jin', format('A metade %s de Kurama foi selada em %s.', case p_half when 'yin' then 'Yin' else 'Yang' end, r.name));
  return jsonb_build_object('id', r.id, 'raposa', (select raposa from kv_residents where id = r.id));
end $$;
create or replace function kv_kurama_fits() returns jsonb language sql stable security definer set search_path to 'public' as $$ select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'why', kv_jin_why(r))), '[]') from kv_residents r where r.village_id = (select id from kv_villages where owner = auth.uid() and status = 'ativa') and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 $$;
/* Quem morre, foge ou muda de vila perde o selo e a skin; a metade volta para a mão do dono. */
create or replace function kv_pass_leave() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if old.raposa is not null then new.raposa := null; update kv_pass_beast set resident_id = null, sealed_at = null where resident_id = old.id; end if;
  delete from kv_skin_on where resident_id = old.id;
  return new;
end $$;
drop trigger if exists kv_pass_leave on kv_residents;
create trigger kv_pass_leave before update of village_id, status on kv_residents for each row when (old.village_id is distinct from new.village_id or (old.status = 'morador' and new.status <> 'morador')) execute function kv_pass_leave();

-- ---------- resgate ----------
create or replace function kv_pass_give(p_owner uuid, v uuid, p_season int, p jsonb) returns jsonb language plpgsql set search_path to 'public' as $$
declare r jsonb; o jsonb := '[]'; c text; q numeric;
begin
  for r in select * from jsonb_array_elements(p) loop
    c := r->>'c'; q := (r->>'q')::numeric;
    case r->>'k'
      when 'cos' then insert into kv_wardrobe(owner, code, season) values (p_owner, c, p_season) on conflict do nothing;
      when 'skin' then insert into kv_skin_tokens(owner, s1, s2) values (p_owner, ((r->>'t') = '1')::int, ((r->>'t') = '2')::int) on conflict (owner) do update set s1 = kv_skin_tokens.s1 + excluded.s1, s2 = kv_skin_tokens.s2 + excluded.s2;
      when 'kurama' then
        insert into kv_pass_beast(season, half, owner) values (p_season, c, p_owner) on conflict do nothing;
        if found then perform kv_kurama_calc(); perform kv_feed_add('besta', format('%s conquistou a metade %s de Kurama! A força dela agora se divide entre %s.', coalesce((select name from kv_villages where id = v), 'Uma vila'), case c when 'yin' then 'Yin' else 'Yang' end,
          (select case when count(*) = 1 then '1 vila' else count(*) || ' vilas' end from kv_pass_beast where season = p_season and half = c)), v); end if;
      else
        if v is null then continue; end if;   -- sem vila, só o que é da conta
        if r->>'k' = 'ryo' then update kv_villages set ryo = ryo + q where id = v;
        elsif r->>'k' = 'perg' then update kv_villages set scrolls = scrolls + q::int where id = v;
        elsif r->>'k' = 'prest' then update kv_villages set prestige = prestige + q where id = v;
        elsif r->>'k' = 'item' then perform kv_give(v, c, q);
        elsif r->>'k' = 'rel' then
          c := kv_relic_pick(null, (r->>'t')::int); insert into kv_relics(code, village_id, finder, place) values (c, v, 'o passe de batalha', 'passe'); r := r || jsonb_build_object('c', c);
        else raise exception 'Recompensa desconhecida: %', r->>'k'; end if;
    end case;
    o := o || r;
  end loop;
  return o;
end $$;
create or replace function kv_pass_claim(p_track text default null, p_level int default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); s int := kv_pass_season(); p kv_pass; t kv_pass_tiers; o jsonb := '[]'; n int := 0; lv int;
begin
  if s is null then raise exception 'O passe não está aberto agora.'; end if;
  select * into p from kv_pass where owner = v.owner and season = s for update; lv := kv_pass_level(coalesce(p.points, 0));
  if p_level is not null then
    if p_track is null or p_track not in ('g', 'p') then raise exception 'Trilha inválida.'; end if;
    if not exists (select 1 from kv_pass_tiers where season = s and level = p_level and track = p_track) then raise exception 'Esse nível não tem recompensa nessa trilha.'; end if;
    if p_level > lv then raise exception 'Você ainda não chegou ao nível %.', p_level; end if;
    if p_track = 'p' and not p.premium then raise exception 'Essa recompensa é da trilha paga.'; end if;
    if p_level = any(case p_track when 'g' then p.free else p.paid end) then raise exception 'Você já pegou essa recompensa.'; end if;
  end if;
  for t in select * from kv_pass_tiers x where x.season = s and x.level <= lv and (p_level is null or x.level = p_level and x.track = p_track)
      and case x.track when 'g' then not x.level = any(p.free) else p.premium and not x.level = any(p.paid) end order by x.level, x.track loop
    o := o || kv_pass_give(v.owner, v.id, s, t.reward); n := n + 1;
    if t.track = 'g' then update kv_pass set free = free || t.level where owner = v.owner and season = s; else update kv_pass set paid = paid || t.level where owner = v.owner and season = s; end if;
  end loop;
  if n = 0 then raise exception 'Nada para pegar agora.'; end if;
  return jsonb_build_object('n', n, 'l', o);
end $$;
/* Fim da temporada: o que ficou sem resgatar é entregue sozinho. */
create or replace function kv_pass_end(p_season int) returns void language plpgsql set search_path to 'public' as $$
declare p kv_pass; t kv_pass_tiers; v uuid; n int;
begin
  for p in select * from kv_pass where season = p_season order by owner for update loop
    select id into v from kv_villages where owner = p.owner and status = 'ativa'; n := 0;
    for t in select * from kv_pass_tiers x where x.season = p_season and x.level <= kv_pass_level(p.points) and case x.track when 'g' then not x.level = any(p.free) else p.premium and not x.level = any(p.paid) end order by x.level, x.track loop
      perform kv_pass_give(p.owner, v, p_season, t.reward); n := n + 1;
      if t.track = 'g' then update kv_pass set free = free || t.level where owner = p.owner and season = p_season; else update kv_pass set paid = paid || t.level where owner = p.owner and season = p_season; end if;
    end loop;
    if n > 0 and v is not null then perform kv_log_add(v, 'passe', format('A temporada acabou e as recompensas do passe que faltavam foram entregues: %s.', n)); end if;
  end loop;
end $$;

-- ---------- guarda-roupa ----------
create or replace function kv_own(p_code text) returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from kv_wardrobe where owner = auth.uid() and code = p_code) $$;
create or replace function kv_wear(p_slot text, p_code text default null, p_clan int default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare pre text := '{"ti":"titulo","ml":"moldura","fx":"fx","bo":"borda","au":"aura","fo":"foto","fu":"fundo","ce":"cena","mo":"monte","c":"fx","k":"fx"}'::jsonb->>p_slot; d jsonb; x text := split_part(p_code, ':', 2);
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if pre is null then raise exception 'Cosmético inválido.'; end if;
  if p_code is not null and (split_part(p_code, ':', 1) <> pre or not kv_own(p_code)) then raise exception 'Você ainda não tem esse cosmético.'; end if;
  if p_slot in ('c', 'k') then
    update kv_clans set fx = nullif((coalesce(fx, '{}') - p_slot) || case when p_code is null then '{}'::jsonb else jsonb_build_object(p_slot, x) end, '{}') where id = p_clan and custom and founder_owner = auth.uid() returning coalesce(fx, '{}') into d;
    if not found then raise exception 'Só quem criou o clã muda a logo dele.'; end if;
    return d;
  end if;
  -- título, moldura e fundo de ranking e do passe ocupam o mesmo lugar: um troca o outro
  insert into kv_cos(owner, data) values (auth.uid(), case when p_code is null then '{}'::jsonb else jsonb_build_object(p_slot, x) end)
    on conflict (owner) do update set data = (kv_cos.data - p_slot - case when p_code is null then '' else coalesce('{"ti":"t","ml":"m","fu":"f"}'::jsonb->>p_slot, '') end) || excluded.data returning data into d;
  return d;
end $$;
/* Gif: o navegador já manda como uma tira de quadros ("quadros|milissegundos|imagem"). */
create or replace function kv_anim_set(p_kind text, p_img text default null, p_clan int default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); nv text; d jsonb; a text[]; k text;
begin
  if p_kind is null or p_kind not in ('vila', 'perfil', 'cla', 'kekkei') then raise exception 'Imagem inválida.'; end if;
  if not kv_own('gif:' || p_kind) then raise exception 'Você ainda não tem a imagem animada desse lugar.'; end if;
  if p_kind in ('cla', 'kekkei') and not exists (select 1 from kv_clans where id = p_clan and custom and founder_owner = v.owner) then raise exception 'Só quem criou o clã muda a logo dele.'; end if;
  if p_img is not null then
    a := regexp_match(p_img, '^(\d{1,2})\|(\d{2,4})\|(data:.+)$');
    if a is null or a[1]::int not between 2 and 30 or a[2]::int not between 40 and 1000 or not kv_art_ok(a[3], 200000) then raise exception 'Imagem inválida ou grande demais.'; end if;
    nv := md5(gen_random_uuid()::text);
  end if;
  delete from kv_anim where owner = v.owner and kind = p_kind and (p_kind in ('vila', 'perfil') or clan_id = p_clan);
  if nv is not null then insert into kv_anim(ver, kind, owner, clan_id, img) values (nv, p_kind, v.owner, case when p_kind in ('cla', 'kekkei') then p_clan end, p_img); end if;
  k := case p_kind when 'cla' then 'cg' when 'kekkei' then 'kg' when 'vila' then 'gv' else 'gp' end;
  if p_kind in ('cla', 'kekkei') then update kv_clans set fx = nullif((coalesce(fx, '{}') - k) || jsonb_strip_nulls(jsonb_build_object(k, nv)), '{}') where id = p_clan returning coalesce(fx, '{}') into d;
  else insert into kv_cos(owner, data) values (v.owner, jsonb_strip_nulls(jsonb_build_object(k, nv))) on conflict (owner) do update set data = (kv_cos.data - k) || excluded.data returning data into d; end if;
  return d;
end $$;
create or replace function kv_anims(p_ids text[]) returns jsonb language sql stable security definer set search_path to 'public' as $$ select coalesce(jsonb_object_agg(ver, img), '{}') from kv_anim where ver = any(p_ids[1:10]) $$;

-- skins: outra foto para o personagem do anime. Só visual
create or replace function kv_skin_unlock(p_code text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d kv_skin_defs;
begin
  select * into d from kv_skin_defs where code = p_code; if d.code is null then raise exception 'Skin não encontrada.'; end if;
  if kv_own('skin:' || d.code) then raise exception 'Você já tem essa skin.'; end if;
  update kv_skin_tokens set s1 = s1 - (d.tipo = 1)::int, s2 = s2 - (d.tipo = 2)::int where owner = v.owner and case d.tipo when 1 then s1 else s2 end > 0;
  if not found then raise exception 'Você não tem escolha de skin %.', case d.tipo when 1 then 'comum' else 'especial' end; end if;
  insert into kv_wardrobe(owner, code, season) values (v.owner, 'skin:' || d.code, kv_cfg('temporada')::int);
  return (select jsonb_build_object('s1', s1, 's2', s2) from kv_skin_tokens where owner = v.owner);
end $$;
create or replace function kv_skin_set(p_resident bigint, p_code text default null) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  select * into r from kv_residents where id = p_resident and village_id = v.id and status = 'morador'; if r.id is null then raise exception 'Essa pessoa não é da sua vila.'; end if;
  if p_code is null then delete from kv_skin_on where resident_id = r.id; return true; end if;
  if not kv_own('skin:' || p_code) then raise exception 'Você ainda não tem essa skin.'; end if;
  if not exists (select 1 from kv_skin_defs where code = p_code and char_id = r.char_id) then raise exception 'Essa skin é de outro personagem.'; end if;
  insert into kv_skin_on(resident_id, code, owner) values (r.id, p_code, v.owner) on conflict (resident_id) do update set code = excluded.code, owner = excluded.owner, at = now();
  return true;   -- sem isto a tela acha que falhou e não busca a foto nova
end $$;
create or replace function kv_avatar_skin(p_code text) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare d kv_skin_defs;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  select * into d from kv_skin_defs where code = p_code; if d.code is null or not kv_own('skin:' || p_code) then raise exception 'Você ainda não tem essa skin.'; end if;
  insert into kv_profiles(owner, char_id, skin) values (auth.uid(), d.char_id, d.code) on conflict (owner) do update set char_id = excluded.char_id, skin = excluded.skin, updated_at = now();
  return true;
end $$;
create or replace function kv_avatar(p_owner uuid) returns text language sql stable set search_path to 'public' as $$ select coalesce('/arte/skins/' || p.skin || '.webp', c.image) from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = p_owner $$;

-- monumento dos Kages: cada pessoa que assume o cargo é esculpida
create or replace function kv_monument_add() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if (select resident_id from kv_monument where village_id = new.village_id order by id desc limit 1) is distinct from new.id then insert into kv_monument(village_id, resident_id, name, sex, look, image) values (new.village_id, new.id, new.name, new.sex, new.look, new.image); end if;
  return null;
end $$;
drop trigger if exists kv_monument_u on kv_residents; drop trigger if exists kv_monument_i on kv_residents;
create trigger kv_monument_u after update of is_kage on kv_residents for each row when (new.is_kage and not old.is_kage and new.village_id is not null and new.status = 'morador') execute function kv_monument_add();
create trigger kv_monument_i after insert on kv_residents for each row when (new.is_kage and new.village_id is not null and new.status = 'morador') execute function kv_monument_add();
insert into kv_monument(village_id, resident_id, name, sex, look, image) select r.village_id, r.id, r.name, r.sex, r.look, r.image from kv_residents r join kv_villages v on v.id = r.village_id where r.is_kage and r.status = 'morador' and v.status = 'ativa' and not exists (select 1 from kv_monument m where m.village_id = r.village_id);
/* Até 4 rostos, um por nicho do morro: quem fundou e os 3 mais recentes. Quem ainda é o Kage aparece com a aparência de agora. */
create or replace function kv_monte(p_v uuid) returns jsonb language sql stable set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.resident_id, 'n', q.name, 's', q.sex, 'l', case when r.is_kage and r.village_id = p_v then r.look else q.look end, 'i', q.image) order by q.id), '[]') from (select *, row_number() over (order by id) a, row_number() over (order by id desc) z from kv_monument where village_id = p_v) q left join kv_residents r on r.id = q.resident_id where q.a = 1 or q.z <= 3 $$;

-- ---------- leituras ----------
create or replace function kv_pass_brief(v kv_villages) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare s int := kv_pass_season(); p kv_pass; lv int;
begin
  if v.master or s is null then return case when exists (select 1 from kv_wardrobe where owner = v.owner) then '{"s": 0}'::jsonb end; end if;
  select * into p from kv_pass where owner = v.owner and season = s; lv := kv_pass_level(coalesce(p.points, 0));
  return jsonb_build_object('s', s, 'lv', lv, 'pt', coalesce(p.points, 0), 'pago', coalesce(p.premium, false), 'n', (select count(*) from kv_pass_tiers where season = s and level <= lv and (track = 'g' or p.premium)) - coalesce(cardinality(p.free) + cardinality(p.paid), 0));
end $$;
create or replace function kv_passe() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); s int := kv_pass_season(); p kv_pass; w kv_pass_week;
begin
  if not v.master and s is not null then w := kv_pass_week_credit(v); end if;
  select * into p from kv_pass where owner = v.owner and season = s;
  return jsonb_build_object('s', case when not v.master then s end, 'fim', (select ends_at from kv_seasons where id = s), 'pontos', coalesce(p.points, 0), 'lv', kv_pass_level(coalesce(p.points, 0)), 'pago', coalesce(p.premium, false), 'g', to_jsonb(coalesce(p.free, '{}')), 'p', to_jsonb(coalesce(p.paid, '{}')),
    'niveis', case when not v.master then (select jsonb_agg(jsonb_build_array(level, track, reward) order by level, track) from kv_pass_tiers where season = s) end,
    'semana', (select jsonb_agg((kv_pass_week_defs()->k) || jsonb_build_object('code', k, 'done', case when k = any(w.done) then (kv_pass_week_defs()->k->>'need')::int else kv_pass_count(v.id, k, w.week) end, 'ok', k = any(w.done)) order by o) from unnest(w.picks) with ordinality q(k, o)),
    'semana_fim', case when w.week is not null then (w.week + 7)::timestamp at time zone 'America/Sao_Paulo' end,
    'valor', jsonb_build_object('meta', kv_cfg('passe_meta'), 'desafio', kv_cfg('passe_desafio')),
    'tem', (select coalesce(jsonb_agg(code order by at, code), '[]') from kv_wardrobe where owner = v.owner),
    'escolhas', (select jsonb_build_array(s1, s2) from kv_skin_tokens where owner = v.owner),
    'skins', (select coalesce(jsonb_object_agg(o.resident_id, o.code), '{}') from kv_skin_on o join kv_residents r on r.id = o.resident_id where r.village_id = v.id),
    'avatar', (select jsonb_build_object('char', p2.char_id, 'skin', p2.skin, 'img', kv_avatar(v.owner)) from kv_profiles p2 where p2.owner = v.owner),
    'monte', kv_monte(v.id),
    'kurama', (select coalesce(jsonb_object_agg(h, jsonb_build_object('n', (select count(*) from kv_pass_beast b where b.half = h and b.season = coalesce(x.season, s)), 'meu', x.owner is not null, 'id', x.resident_id, 'at', x.sealed_at)), '{}') from (values ('yin'), ('yang')) q(h)
       left join lateral (select * from kv_pass_beast b where b.owner = v.owner and b.half = h order by season desc limit 1) x on true),
    'metade', kv_cfg('passe_metade'));
end $$;

-- ---------- encaixes no que já existe ----------
do $m$
declare f text; n int;
begin
  -- metas do dia dão pontos
  f := pg_get_functiondef('kv_goal_claim(text)'::regprocedure);
  if f not like '%kv_pass_add%' then
    n := (length(f) - length(replace(f, $a$  return jsonb_build_object('ryo', round(q), 'bonus', b);$a$, ''))) / length($a$  return jsonb_build_object('ryo', round(q), 'bonus', b);$a$); if n <> 1 then raise exception 'kv_goal_claim mudou: %', n; end if;
    execute replace(f, $a$  return jsonb_build_object('ryo', round(q), 'bonus', b);$a$, $b$  perform kv_pass_add(v.owner, kv_cfg('passe_meta')::int * case when b is null then 1 else 2 end);
  return jsonb_build_object('ryo', round(q), 'bonus', b);$b$);
  end if;
  -- código de resgate que abre a trilha paga
  f := pg_get_functiondef('kv_redeem(text)'::regprocedure);
  if f not like '%kv_pass_unlock%' then
    if f not like $a$%    if it = 'scrolls' then%$a$ then raise exception 'kv_redeem mudou'; end if;
    execute replace(f, $a$    if it = 'scrolls' then$a$, $b$    if it = 'passe' then perform kv_pass_unlock(auth.uid(), 'codigo');
    elsif it = 'scrolls' then$b$);
  end if;
  -- força da metade de Kurama
  f := pg_get_functiondef('kv_power(kv_residents)'::regprocedure);
  if f not like '%raposa%' then
    if f not like $a$%    * case when r.anbu then 1.15 else 1 end%$a$ then raise exception 'kv_power mudou'; end if;
    execute replace(f, $a$    * case when r.anbu then 1.15 else 1 end$a$, $b$    * case when r.anbu then 1.15 else 1 end * (1 + coalesce(r.raposa, 0))$b$);
  end if;
  -- Kurama sai das caçadas enquanto é a recompensa do passe
  f := pg_get_functiondef('kv_beast_advance()'::regprocedure);
  if f not like '%besta_passe%' then
    if f not like '%where village_id is null order by tails = 9, random() limit 1%' then raise exception 'kv_beast_advance mudou'; end if;
    execute replace(f, 'where village_id is null order by tails = 9, random() limit 1', $b$where village_id is null and tails <> coalesce(kv_cfg('besta_passe'), 0) order by tails = 9, random() limit 1$b$);
  end if;
  -- fim de temporada entrega o que faltou
  f := pg_get_functiondef('kv_close_season()'::regprocedure);
  if f not like '%kv_pass_end%' then
    if f not like '%  update kv_seasons set closed = true, podium = pod where id = s.id;%' then raise exception 'kv_close_season mudou'; end if;
    execute replace(f, '  update kv_seasons set closed = true, podium = pod where id = s.id;', $b$  update kv_seasons set closed = true, podium = pod where id = s.id;
  perform kv_pass_end(s.id);$b$);
  end if;
  -- a virada de 1/1 não apaga as tabelas do passe
  f := pg_get_functiondef('kv_season_reset()'::regprocedure);
  if f not like '%kv_pass_tiers%' then
    if f not like $a$%'kv_awards','kv_cos'];%$a$ then raise exception 'kv_season_reset mudou'; end if;
    execute replace(f, $a$'kv_awards','kv_cos'];$a$, $b$'kv_awards','kv_cos','kv_pass','kv_pass_tiers','kv_pass_week','kv_wardrobe','kv_skin_tokens','kv_skin_defs','kv_anim','kv_pass_beast'];$b$);
  end if;
  -- foto de perfil com skin
  for f in select pg_get_functiondef(oid) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('kv_chat_open','kv_chat_list','kv_state','kv_visit','kv_exam_json','kv_vface') and prosrc like '%select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = %' loop
    execute regexp_replace(f, '\(select c\.image from kv_profiles p join kv_characters c on c\.id = p\.char_id where p\.owner = ([a-z]+\.owner)\)', 'kv_avatar(\1)', 'g');
  end loop;
  f := pg_get_functiondef('kv_profile()'::regprocedure);
  if f not like '%/arte/skins/%' then
    if f not like $a$%'image', c.image) from kv_profiles p%$a$ then raise exception 'kv_profile mudou'; end if;
    execute replace(f, $a$'image', c.image) from kv_profiles p$a$, $b$'image', coalesce('/arte/skins/' || p.skin || '.webp', c.image), 'skin', p.skin) from kv_profiles p$b$);
  end if;
  f := pg_get_functiondef('kv_set_avatar(integer)'::regprocedure);
  if f not like '%skin = null%' then
    if f not like '%set char_id = excluded.char_id, updated_at = now()%' then raise exception 'kv_set_avatar mudou'; end if;
    execute replace(f, 'set char_id = excluded.char_id, updated_at = now()', 'set char_id = excluded.char_id, skin = null, updated_at = now()');
  end if;
  -- resumo do passe e monumento no estado e na visita
  f := pg_get_functiondef('kv_state(jsonb)'::regprocedure);
  if f not like '%kv_pass_brief%' then
    if f not like $a$%'leitos', (select count(*) from kv_hosp_asks%$a$ or f not like $a$%'avatar', kv_avatar(v.owner))%$a$ then raise exception 'kv_state mudou'; end if;
    f := replace(f, $a$'leitos', (select count(*) from kv_hosp_asks$a$, $b$'passe', kv_pass_brief(v), 'leitos', (select count(*) from kv_hosp_asks$b$);
    execute replace(f, $a$'avatar', kv_avatar(v.owner))$a$, $b$'avatar', kv_avatar(v.owner), 'monte', (select kv_monte(v.id) from kv_cos where owner = v.owner and data ? 'mo'))$b$);
  end if;
  f := pg_get_functiondef('kv_visit(uuid)'::regprocedure);
  if f not like '%kv_monte%' then
    if f not like $a$%'avatar', kv_avatar(x.owner),%$a$ then raise exception 'kv_visit mudou'; end if;
    execute replace(f, $a$'avatar', kv_avatar(x.owner),$a$, $b$'avatar', kv_avatar(x.owner), 'monte', (select kv_monte(x.id) from kv_cos where owner = x.owner and data ? 'mo'),$b$);
  end if;
  -- o ryō do passe aparece com nome próprio no extrato
  f := pg_get_functiondef('kv_cash_cat(text)'::regprocedure);
  if f not like '%''passe''%' then
    if f not like '%    else ''outros'' end%' then raise exception 'kv_cash_cat mudou'; end if;
    execute replace(f, '    else ''outros'' end', '    when fn like ''kv\_pass%'' then ''passe''
    else ''outros'' end');
  end if;
  -- skins entram no mesmo índice das fotos: "s:código" é uma imagem do próprio site
  f := pg_get_functiondef('kv_photo_index(text)'::regprocedure);
  if f not like '%kv_skin_on%' then
    if f not like $a$%jsonb_object_agg(resident_id, ver), '{}') f from kv_photo_now(null)%$a$ then raise exception 'kv_photo_index mudou'; end if;
    execute replace(f, $a$jsonb_object_agg(resident_id, ver), '{}') f from kv_photo_now(null)$a$, $b$jsonb_object_agg(resident_id, ver), '{}') || (select coalesce(jsonb_object_agg(resident_id, 's:' || code), '{}') from kv_skin_on) f from kv_photo_now(null)$b$);
  end if;
  -- títulos de ranking e do passe no mesmo lugar
  f := pg_get_functiondef('kv_set_cos(text,integer,text)'::regprocedure);
  if f not like '%"t":"ti"%' then
    if f not like '%set data = (kv_cos.data - p_kind) || excluded.data%' then raise exception 'kv_set_cos mudou'; end if;
    execute replace(f, 'set data = (kv_cos.data - p_kind) || excluded.data', $b$set data = (kv_cos.data - p_kind - case when p_cat is null then '' else '{"t":"ti","m":"ml","f":"fu"}'::jsonb->>p_kind end) || excluded.data$b$);
  end if;
  -- aparência do Kage: olhos e peças do guarda-roupa, e um olho especial de cada lado
  f := pg_get_functiondef('kv_kage_look(jsonb)'::regprocedure);
  if f not like '%kv_look_own%' then
    if f not like '%not (opts -> k) ? (p_look ->> k) then raise%' or f not like '%    if not p_look ? ''corte'' then%' then raise exception 'kv_kage_look mudou'; end if;
    f := replace(f, 'not (opts -> k) ? (p_look ->> k) then raise', 'not ((opts -> k) ? (p_look ->> k) or kv_look_own(k, p_look ->> k)) then raise');
    execute replace(f, '    if not p_look ? ''corte'' then', $b$    if p_look ->> 'padrao2' is not null and not p_look ? 'corte' and p_look ->> 'padrao2' <> p_look ->> 'padrao' then
      if not ((novo -> 'padrao') ? (p_look ->> 'padrao2') or kv_look_own('padrao', p_look ->> 'padrao2')) then raise exception 'Aparência inválida: %.', 'padrao'; end if;
      n := n || jsonb_build_object('padrao2', p_look ->> 'padrao2');
    end if;
    if not p_look ? 'corte' then$b$);
  end if;
end $m$;
create or replace function kv_look_own(k text, x text) returns boolean language sql stable set search_path to 'public' as $$ select kv_own(case when k = 'padrao' and x like 'p-%' then 'olho:' || substr(x, 3) else 'peca:' || k || '-' || x end) $$;

revoke all on function kv_pass_season(), kv_pass_level(int), kv_pass_add(uuid, int), kv_pass_unlock(uuid, text), kv_pass_week_defs(), kv_pass_week_day(), kv_pass_count(uuid, text, date), kv_pass_week_credit(kv_villages), kv_pass_week_all(), kv_kurama_calc(), kv_kurama_seal(text, bigint), kv_kurama_fits(), kv_pass_leave(), kv_pass_give(uuid, uuid, int, jsonb), kv_pass_claim(text, int), kv_pass_end(int), kv_own(text), kv_wear(text, text, int), kv_anim_set(text, text, int), kv_anims(text[]), kv_skin_unlock(text), kv_skin_set(bigint, text), kv_avatar_skin(text), kv_avatar(uuid), kv_monument_add(), kv_monte(uuid), kv_pass_brief(kv_villages), kv_passe(), kv_look_own(text, text) from public, anon, authenticated;
grant execute on function kv_kurama_seal(text, bigint), kv_kurama_fits(), kv_pass_claim(text, int), kv_wear(text, text, int), kv_anim_set(text, text, int), kv_anims(text[]), kv_skin_unlock(text), kv_skin_set(bigint, text), kv_avatar_skin(text), kv_passe() to authenticated;
do $$ begin perform cron.schedule('kv_passe_semana', '55 2 * * 1', 'select public.kv_pass_week_all()'); exception when others then raise warning 'relógio do passe: %', sqlerrm; end $$;
