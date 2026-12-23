-- Itens raros (relíquias), dom de cada lugar, logo da vila, leilão de relíquias e personagens, obra do país mais forte.

/* ---------- 1. relíquias ---------- */
create table if not exists kv_relics (
  id bigint generated always as identity primary key, code text not null,
  village_id uuid not null references kv_villages(id) on delete cascade, resident_id bigint references kv_residents(id) on delete set null,   -- com quem está
  placed boolean not null default false,   -- exposta no salão da vila
  lot bigint,                              -- leilão em que está
  finder text, place text, at timestamptz not null default now());
create index if not exists kv_relics_village on kv_relics(village_id);
create index if not exists kv_relics_resident on kv_relics(resident_id) where resident_id is not null;
alter table kv_relics enable row level security;
alter table kv_residents add column if not exists gear jsonb, add column if not exists forbidden text;

-- fx: pw = poder, guarda = menos mortes e feridos, expe = expedições; nas da vila: prod, ryo, def, cura, alegria (pontos), miss, xp, expe
create or replace function kv_relic_defs() returns jsonb language sql immutable as $$ select '{
  "kunai_tres": {"name":"Kunai de três pontas","kind":"arma","tier":1,"fx":{"pw":0.08},"em":["floresta","campo","fronteira"],"mv":["Chuva de kunais marcadas"],"desc":"Leve, rápida e fácil de encontrar no meio da luta."},
  "fuma": {"name":"Shuriken Fuma de aço","kind":"arma","tier":1,"fx":{"pw":0.08},"em":["montanha","ruina_vila","campo"],"mv":["Shuriken Fuma: sombra dupla"],"desc":"Quatro lâminas dobráveis que voltam para a mão."},
  "tessen": {"name":"Leque de guerra","kind":"arma","tier":1,"fx":{"pw":0.07,"expe":0.05},"em":["ilha","montanha"],"mv":["Vendaval do leque: vento"],"desc":"Abre caminho no mato e derruba quem vem atrás."},
  "tanto_raiz": {"name":"Tantō da Raiz","kind":"arma","tier":1,"fx":{"pw":0.06,"guarda":0.1},"em":["ruinas","fronteira","covil"],"mv":["Corte silencioso: espada"],"desc":"Curta e sem brilho, feita para não ser vista."},
  "laminas_chakra": {"name":"Lâminas de chakra","kind":"arma","tier":2,"fx":{"pw":0.14},"em":["fronteira","ruinas","ruina_vila"],"mv":["Lâminas de chakra: corte de vento"],"desc":"O metal bebe o chakra do dono e corta pedra."},
  "bastao": {"name":"Bastão adamantino","kind":"arma","tier":2,"fx":{"pw":0.12,"guarda":0.15},"em":["floresta","montanha","campo"],"mv":["Bastão adamantino gigante"],"desc":"Cresce até o tamanho de uma árvore e nunca quebra."},
  "gunbai": {"name":"Leque Gunbai","kind":"arma","tier":2,"fx":{"pw":0.12,"guarda":0.2},"em":["ilha","covil","fronteira"],"mv":["Reflexo do Gunbai: vento"],"desc":"Devolve em vento o golpe do inimigo."},
  "foice": {"name":"Foice de três lâminas","kind":"arma","tier":2,"fx":{"pw":0.17,"guarda":-0.1},"em":["covil","ruina_vila"],"mv":["Foice tripla do ritual"],"desc":"Assusta de longe. Quem usa costuma se arriscar demais."},
  "samehada": {"name":"Samehada","kind":"arma","tier":3,"fx":{"pw":0.22,"guarda":0.2},"em":["ilha","covil"],"mv":["Samehada devora o chakra: água"],"desc":"Uma das sete espadas da Névoa. Come chakra e cura o dono."},
  "kubikiribocho": {"name":"Kubikiribōchō","kind":"arma","tier":3,"fx":{"pw":0.24,"guarda":0.1},"em":["fronteira","ruina_vila","ilha"],"mv":["Corte do carrasco: espada"],"desc":"A espada do carrasco. Conserta a lâmina com o ferro do sangue."},
  "kiba": {"name":"Lâminas Kiba","kind":"arma","tier":3,"fx":{"pw":0.26},"em":["montanha","covil"],"mv":["Presas do Trovão: raio"],"desc":"Espadas gêmeas cheias de raio, das mais afiadas que existem."},
  "nuibari": {"name":"Nuibari","kind":"arma","tier":3,"fx":{"pw":0.2,"expe":0.15},"em":["floresta","ruinas"],"mv":["Costura mortal: agulha e fios"],"desc":"A espada-agulha. Seu fio marca o caminho de volta."},
  "shibuki": {"name":"Shibuki","kind":"arma","tier":3,"fx":{"pw":0.28,"guarda":-0.1},"em":["ruinas","covil"],"mv":["Espada explosiva: bomba"],"desc":"Cada golpe solta um pergaminho explosivo. Perigosa para os dois lados."},
  "kabutowari": {"name":"Kabutowari","kind":"arma","tier":3,"fx":{"pw":0.23},"em":["fronteira","montanha"],"mv":["Quebra-elmo: corte duplo"],"desc":"Machado e martelo. Não existe defesa que segure."},
  "hiramekarei": {"name":"Hiramekarei","kind":"arma","tier":3,"fx":{"pw":0.22,"guarda":0.1},"em":["ilha","campo"],"mv":["Libertação da Hiramekarei: espada de chakra"],"desc":"Guarda chakra e muda de forma conforme o golpe."},
  "kusanagi": {"name":"Espada de Kusanagi","kind":"arma","tier":3,"fx":{"pw":0.27,"expe":0.05},"em":["ruinas","floresta"],"mv":["Kusanagi: espada longa do céu"],"desc":"A lâmina que se estica e corta quase tudo."},
  "colete": {"name":"Colete reforçado","kind":"amuleto","tier":1,"fx":{"guarda":0.2},"em":["fronteira","ruina_vila","campo"],"desc":"Placas de aço por baixo do tecido."},
  "sandalias": {"name":"Sandálias do mensageiro","kind":"amuleto","tier":1,"fx":{"expe":0.12,"pw":0.02},"em":["floresta","campo","ilha"],"desc":"Quem usa não se perde e chega antes da chuva."},
  "mascara": {"name":"Máscara ANBU antiga","kind":"amuleto","tier":1,"fx":{"pw":0.05,"guarda":0.08},"em":["ruinas","covil","montanha"],"desc":"Rachada, mas ainda impõe respeito."},
  "colar": {"name":"Colar do Primeiro Hokage","kind":"amuleto","tier":2,"fx":{"pw":0.06,"guarda":0.35},"em":["floresta","ruinas"],"desc":"Dizem que traz azar. Aqui, trouxe muita gente viva de volta."},
  "anel": {"name":"Anel da Akatsuki","kind":"amuleto","tier":2,"fx":{"pw":0.12},"em":["covil","fronteira"],"desc":"Um dos dez anéis. O chakra corre mais forte com ele."},
  "karasu": {"name":"Marionete Karasu","kind":"amuleto","tier":2,"fx":{"pw":0.09,"guarda":0.2},"em":["ruina_vila","montanha"],"mv":["Marionete Karasu: agulhas venenosas"],"desc":"Luta na frente enquanto o dono fica protegido."},
  "bolsa_sapo": {"name":"Carteira do sapo Gama","kind":"amuleto","tier":2,"fx":{"expe":0.25,"guarda":0.1},"em":["campo","ilha","floresta"],"desc":"Sempre cabe mais uma coisa. Ótima para exploradores."},
  "manto_seis": {"name":"Manto dos Seis Caminhos","kind":"amuleto","tier":3,"fx":{"pw":0.16,"guarda":0.4,"expe":0.1},"em":["ruinas","covil"],"mv":["Esfera da verdade"],"desc":"Só existe um. O tecido parece respirar."},
  "coroa_neve": {"name":"Armadura de chakra da Neve","kind":"amuleto","tier":3,"fx":{"pw":0.12,"guarda":0.5},"em":["montanha"],"mv":["Armadura de chakra: gelo"],"desc":"Desvia ninjutsu e aquece no frio das montanhas."},
  "j_clones": {"name":"Pergaminho: Multiclones das Sombras","kind":"jutsu","tier":1,"fx":{"pw":0.08},"em":["floresta","campo","ruina_vila"],"mv":["Multiclones das Sombras"],"desc":"O primeiro jutsu do Pergaminho Proibido."},
  "j_sangue": {"name":"Pergaminho: Prisão de sangue","kind":"jutsu","tier":1,"fx":{"pw":0.09},"em":["fronteira","ilha"],"mv":["Prisão de sangue: água"],"desc":"Um jutsu apagado dos registros da Névoa."},
  "j_portoes": {"name":"Pergaminho: Oito Portões","kind":"jutsu","tier":2,"fx":{"pw":0.18,"guarda":-0.1},"em":["montanha","floresta","fronteira"],"mv":["Oito Portões: Lótus Reversa"],"desc":"Força além do limite do corpo. O corpo cobra depois."},
  "j_selo": {"name":"Pergaminho: Selo Amaldiçoado","kind":"jutsu","tier":2,"fx":{"pw":0.22,"guarda":-0.25},"em":["covil"],"mv":["Selo Amaldiçoado: segundo nível"],"desc":"Muito poder, com um preço alto em ferimentos."},
  "j_edo": {"name":"Pergaminho: Edo Tensei","kind":"jutsu","tier":2,"fx":{"pw":0.14,"guarda":0.15},"em":["ruinas","ruina_vila"],"mv":["Edo Tensei: guerreiros do passado"],"desc":"Outros lutam no lugar de quem o conhece."},
  "j_barreira": {"name":"Pergaminho: Barreira de cristal","kind":"jutsu","tier":2,"fx":{"pw":0.08,"guarda":0.35},"em":["ilha","montanha","campo"],"mv":["Barreira de cristal"],"desc":"Um escudo que poucos sabem erguer."},
  "j_hiraishin": {"name":"Pergaminho: Trovão Voador","kind":"jutsu","tier":3,"fx":{"pw":0.28,"guarda":0.3},"em":["ruinas","fronteira"],"mv":["Trovão Voador"],"desc":"O jutsu do Relâmpago Amarelo. Só um ninja do mundo o domina por vez."},
  "arado": {"name":"Arado dos ancestrais","kind":"vila","tier":1,"fx":{"prod":0.06},"em":["campo","floresta"],"desc":"A terra responde melhor a quem respeita o passado."},
  "estatua": {"name":"Estátua do Daimyō","kind":"vila","tier":1,"fx":{"ryo":0.1},"em":["ruina_vila","fronteira"],"desc":"Lembra a todos de pagar o imposto com um sorriso."},
  "incenso": {"name":"Incensário do templo","kind":"vila","tier":1,"fx":{"alegria":4},"em":["montanha","ruinas"],"desc":"O cheiro acalma a vila inteira ao entardecer."},
  "tratado": {"name":"Tratado de ervas da Tsunade","kind":"vila","tier":1,"fx":{"cura":0.3},"em":["floresta","ilha"],"desc":"Receitas que os hospitais esqueceram."},
  "mapa_velho": {"name":"Mapa dos exploradores","kind":"vila","tier":1,"fx":{"expe":0.12},"em":["ruinas","ilha","montanha"],"desc":"Marca atalhos que nenhum outro mapa mostra."},
  "semente": {"name":"Semente do Primeiro Hokage","kind":"vila","tier":2,"fx":{"prod":0.12},"em":["floresta","campo"],"desc":"Plantada na praça, faz tudo crescer mais rápido."},
  "cofre": {"name":"Cofre do Daimyō","kind":"vila","tier":2,"fx":{"ryo":0.2},"em":["ruina_vila","fronteira","covil"],"desc":"Os comerciantes confiam em quem guarda um destes."},
  "selo_barreira": {"name":"Selo de barreira","kind":"vila","tier":2,"fx":{"def":0.15},"em":["ruinas","fronteira"],"desc":"Cobre a vila com uma barreira quase invisível."},
  "livro_bingo": {"name":"Livro Bingo completo","kind":"vila","tier":2,"fx":{"miss":0.1},"em":["covil","fronteira"],"desc":"Todos os alvos, com hábitos e pontos fracos."},
  "chama": {"name":"Chama da Vontade do Fogo","kind":"vila","tier":2,"fx":{"alegria":6,"xp":0.1},"em":["montanha","campo"],"desc":"Enquanto ela queimar, ninguém desiste."},
  "concha": {"name":"Concha do Rei do Mar","kind":"vila","tier":2,"fx":{"prod":0.07,"expe":0.15},"em":["ilha"],"desc":"Quem escuta com atenção ouve o próximo tesouro."},
  "fruto": {"name":"Fruto da Árvore Divina","kind":"vila","tier":3,"fx":{"prod":0.18,"alegria":5},"em":["floresta","ruinas"],"desc":"O chakra dele alcança cada canto da vila."},
  "gedo": {"name":"Estátua Gedō","kind":"vila","tier":3,"fx":{"def":0.3,"miss":0.1},"em":["covil","ruina_vila"],"desc":"O casco vazio de algo antigo. Os inimigos sentem de longe."},
  "tabua": {"name":"Tábua de pedra dos Uchiha","kind":"vila","tier":3,"fx":{"xp":0.25,"miss":0.08},"em":["ruinas","montanha"],"desc":"Cada ninja lê nela o que ainda precisa aprender."},
  "tesouro_mar": {"name":"Tesouro do País das Ondas","kind":"vila","tier":3,"fx":{"ryo":0.35},"em":["ilha","campo"],"desc":"Moedas de um reino que afundou."}
}'::jsonb $$;

create or replace function kv_relic_slots(p_torre int) returns int language sql immutable as $$ select case when p_torre >= 6 then 4 when p_torre = 5 then 3 when p_torre = 4 then 2 else 1 end $$;
create or replace function kv_relic_sum(v uuid, p_fx text) returns numeric language sql stable set search_path to 'public' as $$
  select coalesce(sum((kv_relic_defs()->code->'fx'->>p_fx)::numeric), 0) from kv_relics where village_id = v and placed and lot is null $$;
-- multiplicador da produção: obra do país pronta + relíquias
create or replace function kv_boost(v uuid, p_k text) returns numeric language sql stable set search_path to 'public' as $$
  select case p_k when 'reg' then case when w then (1 + kv_cfg('work_reg')) / (1 + kv_cfg('work_prod')) else 1 end
    else (1 + case when w then kv_cfg('work_' || p_k) else 0 end) * (1 + kv_relic_sum(v, p_k)) end from (select kv_work_until(v) is not null w) z $$;
insert into kv_config(key, value) values ('work_prod', 0.25), ('work_ryo', 0.25), ('work_reg', 0.5) on conflict (key) do nothing;

-- o que o ninja carrega, somado e guardado nele
create or replace function kv_gear_calc(p_id bigint, p_forbidden text) returns jsonb language sql stable set search_path to 'public' as $$
  with g as (select code from kv_relics where resident_id = p_id and lot is null union all select p_forbidden where p_forbidden is not null), d as (select code, kv_relic_defs()->code j from g)
  select case when count(*) = 0 then null else jsonb_build_object('it', jsonb_agg(code order by j->>'kind'), 'pw', coalesce(sum((j->'fx'->>'pw')::numeric), 0), 'guarda', least(0.7, coalesce(sum((j->'fx'->>'guarda')::numeric), 0)), 'expe', coalesce(sum((j->'fx'->>'expe')::numeric), 0),
    'mv', (select coalesce(jsonb_agg(m), '[]') from d d2, jsonb_array_elements_text(d2.j->'mv') m)) end from d $$;
create or replace function kv_gear_sync(p_id bigint) returns void language sql set search_path to 'public' as $$
  update kv_residents set gear = kv_gear_calc(id, forbidden) where id = p_id $$;
-- quem sai da vila (morte, troca, empréstimo, captura) deixa as relíquias; o jutsu aprendido vai junto
create or replace function kv_gear_leave() returns trigger language plpgsql set search_path to 'public' as $$
begin
  update kv_relics set resident_id = null where resident_id = new.id;
  new.gear := kv_gear_calc(new.id, new.forbidden); return new;
end $$;
drop trigger if exists kv_gear_leave on kv_residents;
create trigger kv_gear_leave before update of village_id, status on kv_residents for each row when (old.gear is not null and (old.village_id is distinct from new.village_id or old.status is distinct from new.status)) execute function kv_gear_leave();
-- vila que cai perde as relíquias: as únicas voltam para o mundo
create or replace function kv_relic_free() returns trigger language plpgsql set search_path to 'public' as $$
begin
  update kv_residents set gear = null where id in (select resident_id from kv_relics where village_id = new.id and resident_id is not null);
  delete from kv_relics where village_id = new.id and lot is null; return new;
end $$;
drop trigger if exists kv_relic_free on kv_villages;
create trigger kv_relic_free after update of status on kv_villages for each row when (old.status = 'ativa' and new.status <> 'ativa') execute function kv_relic_free();

create or replace function kv_power(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select (r.atk * 2 + r.def + r.chakra + r.speed) * (1 + 0.1 * r.rank)
    * coalesce(r.blood, case when r.kekkei is not null then 1.1 else 1 end)
    * case when 'prodigio' = any(r.traits) then 1.05 else 1 end
    * case when r.spec = 'ninja' then 1.1 else 1 end
    * case when r.anbu then 1.15 else 1 end
    * case r.sage when 2 then 1.35 when 1 then 1.15 else 1 end
    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, 'poder') else 1 end
    * case when r.gear is not null then 1 + (r.gear->>'pw')::numeric else 1 end $$;

-- relíquia única livre no mundo: ninguém tem, e nenhum ninja vivo domina o jutsu
create or replace function kv_relic_free_code(p_code text) returns boolean language sql stable set search_path to 'public' as $$
  select not exists (select 1 from kv_relics where code = p_code) and not exists (select 1 from kv_residents r join kv_villages v on v.id = r.village_id where r.forbidden = p_code and r.status = 'morador' and v.status = 'ativa') $$;
-- sorteia uma relíquia do nível pedido (ou abaixo) que exista naquele tipo de lugar; sem lugar, vale qualquer uma
create or replace function kv_relic_pick(p_kind text, p_tier int) returns text language plpgsql set search_path to 'public' as $$
declare c text; t int := p_tier;
begin
  if t = 3 and not pg_try_advisory_xact_lock(hashtext('kv_relic3')) then t := 2; end if;
  while t >= 1 loop
    select key into c from jsonb_each(kv_relic_defs()) where (value->>'tier')::int = t and (p_kind is null or value->'em' ? p_kind) and (t < 3 or kv_relic_free_code(key)) order by random() limit 1;
    if c is not null then return c; end if; t := t - 1;
  end loop;
  return null;
end $$;

create or replace function kv_relic_mine(p_id bigint, v uuid) returns kv_relics language plpgsql set search_path to 'public' as $$
declare x kv_relics;
begin
  select * into x from kv_relics where id = p_id and village_id = v for update;
  if x.id is null then raise exception 'Relíquia não encontrada.'; end if;
  if x.lot is not null then raise exception 'Essa relíquia está em leilão.'; end if;
  if x.resident_id is not null and exists (select 1 from kv_residents where id = x.resident_id and busy_until > now()) then raise exception 'Ela está com um ninja fora da vila. Espere ele voltar.'; end if;
  return x;
end $$;
-- entrega a um ninja (nulo = guarda de volta)
create or replace function kv_relic_equip(p_id bigint, p_resident bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_relics; r kv_residents; d jsonb; o kv_relics;
begin
  perform kv_process(v.id); x := kv_relic_mine(p_id, v.id); d := kv_relic_defs()->x.code;
  if p_resident is not null then
    if d->>'kind' not in ('arma','amuleto') then raise exception 'Essa relíquia não é de carregar.'; end if;
    select * into r from kv_residents where id = p_resident and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0;
    if r.id is null then raise exception 'Escolha um ninja formado da vila.'; end if;
    if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
    for o in select * from kv_relics where resident_id = r.id and id <> x.id loop
      if kv_relic_defs()->o.code->>'kind' = d->>'kind' then update kv_relics set resident_id = null where id = o.id; end if;
    end loop;
  end if;
  update kv_relics set resident_id = p_resident, placed = false where id = x.id;
  if x.resident_id is not null then perform kv_gear_sync(x.resident_id); end if;
  if p_resident is not null then perform kv_gear_sync(p_resident); end if;
end $$;
create or replace function kv_relic_place(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_relics; n int;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; x := kv_relic_mine(p_id, v.id);
  if kv_relic_defs()->x.code->>'kind' <> 'vila' then raise exception 'Essa relíquia é para um ninja usar.'; end if;
  if p_on then
    n := kv_relic_slots(kv_torre(v.id));
    if exists (select 1 from kv_relics where village_id = v.id and placed and code = x.code and id <> x.id) then raise exception 'Uma igual já está exposta. O efeito não soma.'; end if;
    if (select count(*) from kv_relics where village_id = v.id and placed and id <> x.id) >= n then raise exception 'O salão tem % lugar(es) com a sua Torre do Kage. Guarde uma relíquia antes ou melhore a torre.', n; end if;
  end if;
  update kv_relics set placed = p_on where id = x.id;
end $$;
-- o pergaminho some e o jutsu fica no ninja para sempre
create or replace function kv_relic_learn(p_id bigint, p_resident bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_relics; r kv_residents; d jsonb;
begin
  perform kv_process(v.id); x := kv_relic_mine(p_id, v.id); d := kv_relic_defs()->x.code;
  if d->>'kind' <> 'jutsu' then raise exception 'Isso não é um pergaminho de jutsu.'; end if;
  select * into r from kv_residents where id = p_resident and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 1 for update;
  if r.id is null then raise exception 'Só chunins, jounins e ANBU aguentam um jutsu proibido.'; end if;
  if r.loan_from is not null then raise exception '% está na vila por empréstimo.', r.name; end if;
  if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if r.forbidden is not null then raise exception '% já domina um jutsu proibido. Cada ninja aguenta só um.', r.name; end if;
  delete from kv_relics where id = x.id; update kv_residents set forbidden = x.code where id = r.id; perform kv_gear_sync(r.id);
  perform kv_log_add(v.id, 'treino', format('%s aprendeu um jutsu proibido: %s.', r.name, replace(d->>'name', 'Pergaminho: ', '')));
end $$;
-- três raras viram uma épica
create or replace function kv_relic_merge(p_ids bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_relics; i bigint; c text; n bigint;
begin
  perform kv_process(v.id);
  if (select count(distinct z) from unnest(p_ids) z) <> 3 or cardinality(p_ids) <> 3 then raise exception 'Escolha 3 relíquias raras.'; end if;
  foreach i in array p_ids loop
    x := kv_relic_mine(i, v.id);
    if (kv_relic_defs()->x.code->>'tier')::int <> 1 then raise exception 'Só relíquias raras entram na forja.'; end if;
    if x.resident_id is not null or x.placed then raise exception 'Guarde as relíquias antes de levar à forja.'; end if;
  end loop;
  delete from kv_relics where id = any(p_ids); c := kv_relic_pick(null, 2);
  insert into kv_relics(code, village_id, finder, place) values (c, v.id, 'os ferreiros da vila', 'forja') returning id into n;
  perform kv_log_add(v.id, 'reliquia', format('Três relíquias raras viraram uma épica na forja: %s!', kv_relic_defs()->c->>'name'));
  return jsonb_build_object('id', n, 'code', c);
end $$;

/* ---------- 2. lugares das expedições ---------- */
-- cada lugar tem um ponto forte fixo
create or replace function kv_place_gift(p_id int) returns text language sql immutable as $$
  select (array['farto','tesouro','refugio','calmo','lenda','selos','veio'])[1 + (hashint4(p_id)::bigint + 2147483648) % 7] $$;
-- tudo o que uma expedição pode trazer dali: a mesma conta para mostrar e para sortear
create or replace function kv_place_odds(p_kind text, p_gift text, p_hours int) returns jsonb language sql stable set search_path to 'public' as $$
  with b as (select kv_region_defs()->p_kind d, p_hours / 2.0 m), z as (select b.*, (d->>'danger')::int dg, case when p_gift = 'farto' then 1.5 else 1 end f, case when p_gift = 'calmo' then 0.5 else 1 end c from b)
  select jsonb_build_object(
    'loot', (select jsonb_object_agg(it, case when kv_item_defs()->it->>'kind' = 'raro' then jsonb_build_array(case when p_gift = 'veio' then 2 else 1 end, greatest(1, ceil(m / 3) - 1) + case when p_gift = 'veio' then 1 else 0 end, case when p_gift = 'veio' then 1 else 0.7 end)
        else jsonb_build_array(ceil(5 * m * f * k), ceil(20 * m * f * k), 0.7) end) from (select it, case when it = 'ryo' then 20 when it in ('food','wood','stone') then 3 else 1 end k from jsonb_array_elements_text(d->'loot') it) q),
    'reg', jsonb_build_array(1, ceil(4 * m * f)),
    'relic', round(least(0.75, (0.01 + 0.01 * dg) * case p_hours when 2 then 1 when 8 then 3 else 7 end * case when p_gift = 'tesouro' then 1.8 else 1 end), 3),
    'tiers', to_jsonb((array[array[.85,.15,0],array[.75,.22,.03],array[.62,.32,.06],array[.52,.38,.10]])[dg:dg]) -> 0,
    'refugee', round(least(0.95, least(0.8, 0.15 * m + 0.1) * case when p_gift = 'refugio' then 1.6 else 1 end), 3),
    'clue', round(least(1, 0.15 * m * case when p_gift = 'lenda' then 2 else 1 end), 3),
    'scroll', round(least(2, least(1.3, 0.08 + 0.07 * m + dg * 0.02) + case when p_gift = 'selos' then 0.5 else 0 end), 3),
    'hurt', round(0.04 * dg * c, 3), 'fail', round(0.175 * dg * c, 3)) from z $$;
create or replace function kv_places() returns jsonb language sql stable security definer set search_path to 'public' as $$
  with g as (select id, kind, name, country, kv_place_gift(id) gift from kv_regions where kind <> 'vila' and not exists (select 1 from kv_villages x where x.region_id = kv_regions.id and x.status = 'ativa'))
  select jsonb_build_object('places', (select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'name', name, 'country', country, 'gift', gift, 'reg', kv_regional(country)) order by name, id) from g),
    'odds', (select jsonb_object_agg(kind || '.' || gift, jsonb_build_object('2', kv_place_odds(kind, gift, 2), '8', kv_place_odds(kind, gift, 8), '24', kv_place_odds(kind, gift, 24))) from (select distinct kind, gift from g) q)) $$;

create or replace function kv_resolve_expedition(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare
  e kv_expeditions; v kv_villages; reg kv_regions; rd jsonb; od jsonb; danger int; g_int numeric; g_spd numeric; g_fight numeric; g_exp numeric; n int;
  chance numeric; ok boolean; loot jsonb := '{}'; it text; a jsonb; q numeric; mult numeric; r kv_residents; fates jsonb := '[]';
  refugee bigint; refname text; clue text; ev record; rc text; who text; roll numeric; rel jsonb;
begin
  select * into e from kv_expeditions where id = p_id and not done for update skip locked;
  if e.id is null then return; end if;
  select * into v from kv_villages where id = e.village_id;
  select * into reg from kv_regions where id = e.region_id;
  rd := kv_region_defs() -> reg.kind;
  if rd is null then reg.kind := 'campo'; rd := kv_region_defs() -> 'campo'; end if;   -- nasceu uma vila ali enquanto a equipe viajava
  danger := coalesce((rd->>'danger')::int, 1); od := kv_place_odds(reg.kind, kv_place_gift(reg.id), e.hours);
  select avg(intel), avg(speed), avg((atk + def) / 2.0 * (1 + coalesce((gear->>'pw')::numeric, 0))), coalesce(sum((gear->>'expe')::numeric), 0), count(*) into g_int, g_spd, g_fight, g_exp, n
    from kv_residents where id = any(e.ninja_ids) and status = 'morador';
  chance := kv_clamp((g_int * 0.5 + g_spd * 0.25 + g_fight * 0.25) * (1 + 0.1 * (n - 1)) / (20 + danger * 12)
    * kv_expe_mult(v.id) * (1 + least(0.5, g_exp)) * kv_team_bonus(v.id, e.ninja_ids), 0.1, 0.95);
  ok := random() < chance;
  mult := e.hours / 2.0;   -- 2h = 1×, 8h = 4×, 24h = 12×
  if ok then
    for it, a in select key, value from jsonb_each(od->'loot') loop
      if random() < (a->>2)::numeric then
        q := floor((a->>0)::numeric + random() * ((a->>1)::numeric - (a->>0)::numeric + 1));
        if it = 'ryo' then q := floor(kv_earn(v.id, q)); elsif q > 0 then perform kv_give(v.id, it, q); end if;
        if q > 0 then loot := loot || jsonb_build_object(it, q); end if;
      end if;
    end loop;
    it := kv_regional(reg.country);
    q := 1 + floor(random() * (od->'reg'->>1)::numeric); perform kv_give(v.id, it, q); loot := loot || jsonb_build_object(it, coalesce((loot->>it)::numeric, 0) + q);
    -- relíquia: explorador bom e mapa certo ajudam a achar
    if random() < (od->>'relic')::numeric * (1 + least(0.5, g_exp) + kv_relic_sum(v.id, 'expe')) then
      roll := random(); rc := kv_relic_pick(reg.kind, case when roll < (od->'tiers'->>2)::numeric then 3 when roll < (od->'tiers'->>2)::numeric + (od->'tiers'->>1)::numeric then 2 else 1 end);
      if rc is not null then
        select name into who from kv_residents where id = any(e.ninja_ids) and status = 'morador' order by random() limit 1;
        insert into kv_relics(code, village_id, finder, place) values (rc, v.id, who, reg.name); rel := jsonb_build_object('code', rc, 'who', who);
        perform kv_log_add(v.id, 'reliquia', format('%s achou uma relíquia %s em %s: %s!', who, (array['rara','épica','lendária'])[(kv_relic_defs()->rc->>'tier')::int], reg.name, kv_relic_defs()->rc->>'name'));
        if (kv_relic_defs()->rc->>'tier')::int >= 2 then perform kv_feed_add('reliquia', format('%s encontrou uma relíquia %s: %s.', v.name, (array['rara','épica','lendária'])[(kv_relic_defs()->rc->>'tier')::int], kv_relic_defs()->rc->>'name'), v.id); end if;
      end if;
    end if;
    -- refugiado ou órfão (às vezes um personagem do anime)
    if random() < (od->>'refugee')::numeric then
      refugee := kv_new_stranger(v.id, 'viajante', 8 + floor(random()*25));
      select name into refname from kv_residents where id = refugee;
    end if;
    -- pista de lendário
    if random() < (od->>'clue')::numeric then
      select k.name, l.next_event_at into ev from kv_legends l join kv_characters k on k.id = l.char_id where l.status = 'disponivel' order by l.next_event_at, random() limit 1;
      if ev.name is not null then clue := format('Rumores dizem que %s vai aparecer em breve.', ev.name); end if;
    end if;
    update kv_residents set xp = xp + (20 * mult * (1 + kv_relic_sum(v.id, 'xp')))::int, mood = mood + 2 where id = any(e.ninja_ids);
    q := floor(random() + (od->>'scroll')::numeric);
    if q > 0 then update kv_villages set scrolls = scrolls + q where id = v.id; loot := loot || jsonb_build_object('scrolls', q); end if;
    update kv_villages set prestige = prestige + danger where id = v.id;
  end if;
  -- perigos
  for r in select * from kv_residents where id = any(e.ninja_ids) and status = 'morador' loop
    if random() < (od->>case when ok then 'hurt' else 'fail' end)::numeric * (1 - coalesce((r.gear->>'guarda')::numeric, 0)) then
      if rd->>'fail' = 'morte' and random() < 0.4 or rd->>'fail' = 'ferido_grave' and random() < 0.15 then
        perform kv_lose_resident(r, 'morto', 'expedição: ' || reg.name);
        perform kv_log_add(v.id, 'morte', format('%s morreu na expedição a %s.', r.name, reg.name));
        fates := fates || jsonb_build_object('name', r.name, 'fate', 'morto');
      elsif rd->>'fail' = 'captura' and random() < 0.5 then
        perform kv_lose_resident(r, 'capturado', 'capturado na fronteira');
        perform kv_log_add(v.id, 'guerra', format('%s foi capturado por uma patrulha na fronteira.', r.name));
        fates := fates || jsonb_build_object('name', r.name, 'fate', 'capturado');
      else
        update kv_residents set injured_until = now() + make_interval(hours => case when rd->>'fail' = 'ferido_grave' then 48 else 18 end
          / case when kv_legend_bonus(v.id, 'cura') or kv_bld(v.id, 'hospital') > 0 then 2 else 1 end) where id = r.id;
        fates := fates || jsonb_build_object('name', r.name, 'fate', 'ferido');
      end if;
    end if;
  end loop;
  update kv_residents set busy_until = null where id = any(e.ninja_ids);
  update kv_expeditions set done = true, result = jsonb_build_object('ok', ok, 'chance', round(chance * 100), 'loot', loot, 'relic', rel,
    'refugee', refname, 'clue', clue, 'fates', fates, 'peril', rd->>'peril') where id = e.id;
  perform kv_log_add(v.id, 'expedicao', format('Expedição a %s %s%s%s', reg.name, case when ok then 'voltou com espólios' else 'fracassou' end,
    case when refname is not null then '. Trouxe ' || refname || ' (na entrada da vila)' else '' end,
    case when clue is not null then '. ' || clue else '.' end));
end $$;
-- o que a vila soma à chance das expedições
create or replace function kv_expe_mult(v uuid) returns numeric language sql stable set search_path to 'public' as $$
  select case when kv_legend_bonus(v, 'expedicao') then 1.25 else 1 end * (1 + 0.08 * kv_soft(kv_bld(v, 'torre_vigia'), 3, 0.25)) * (1 + kv_relic_sum(v, 'expe')) $$;

/* ---------- 3. logo e cor da vila ---------- */
alter table kv_villages add column if not exists crest jsonb, add column if not exists color text, add column if not exists art_at timestamptz;
create table if not exists kv_village_art (village_id uuid primary key references kv_villages(id) on delete cascade, logo text);
alter table kv_village_art enable row level security;
create or replace function kv_village_crest_set(p_crest jsonb, p_color text, p_logo text default null) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); k text;
begin
  if p_color is not null and p_color !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor inválida.'; end if;
  if not kv_art_ok(p_logo, 45000) then raise exception 'Imagem inválida ou grande demais.'; end if;
  if p_crest is not null then
    if jsonb_typeof(p_crest) <> 'object' or length(p_crest::text) > 260 or coalesce(p_crest->>'s', '') !~ '^[a-z0-9_]{1,20}$' or coalesce(p_crest->>'f', '') !~ '^[a-z]{1,14}$' or coalesce(p_crest->>'p', 'liso') !~ '^[a-z]{1,12}$'
      or coalesce(p_crest->>'t', '') !~ '^[[:alnum:]]{0,3}$' or coalesce(p_crest->>'z', '1') !~ '^[0-9](\.[0-9]{1,2})?$' then raise exception 'Logo inválido.'; end if;
    foreach k in array array['a','b','c','d'] loop if coalesce(p_crest->>k, '#000000') !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor inválida.'; end if; end loop;
  end if;
  -- nulo mantém o que estava; texto vazio apaga a imagem
  if p_logo is not null then
    insert into kv_village_art(village_id, logo) values (v.id, nullif(p_logo, '')) on conflict (village_id) do update set logo = excluded.logo;
  end if;
  update kv_villages set crest = coalesce(p_crest, crest), color = coalesce(lower(p_color), color), art_at = case when p_logo is null then art_at when p_logo = '' then null else now() end where id = v.id;
  return true;
end $$;
create or replace function kv_village_logos(p_ids uuid[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(village_id, logo), '{}') from kv_village_art where village_id = any(p_ids[1:60]) and logo is not null $$;
create or replace function kv_flag(x kv_villages) returns jsonb language sql immutable as $$ select jsonb_build_object('id', x.id, 'crest', x.crest, 'color', x.color, 'art_at', x.art_at) $$;

/* ---------- 4. leilão de relíquias e de personagens do anime ---------- */
alter table kv_auctions add column if not exists relic_id bigint references kv_relics(id) on delete set null, add column if not exists resident_id bigint references kv_residents(id) on delete set null;
alter table kv_auctions drop constraint if exists kv_auctions_kind_check;
alter table kv_auctions add constraint kv_auctions_kind_check check (kind in ('item','convocacao','besta','reliquia','personagem'));
create or replace function kv_auction_title(a kv_auctions) returns text language sql stable set search_path to 'public' as $$
  select case a.kind when 'besta' then format('Direito de caçar %s', (select name from kv_beasts where tails = a.tails)) when 'convocacao' then format('%s pergaminhos de convocação', a.qty::int)
    when 'reliquia' then kv_relic_defs()->a.item->>'name' when 'personagem' then a.item else format('%s %s', a.qty::int, kv_item_defs()->a.item->>'name') end $$;
-- devolve ao dono o que não foi vendido
create or replace function kv_auction_back(a kv_auctions) returns void language plpgsql set search_path to 'public' as $$
begin
  if a.kind = 'reliquia' then
    delete from kv_relics where id = a.relic_id and not exists (select 1 from kv_villages where id = a.seller and status = 'ativa'); update kv_relics set lot = null where id = a.relic_id;
  elsif a.kind = 'personagem' then update kv_residents set busy_until = null where id = a.resident_id and village_id = a.seller and status = 'morador';
  else perform kv_give(a.seller, a.item, a.qty); end if;
end $$;
-- o lote ainda pode ser entregue?
create or replace function kv_auction_good(a kv_auctions) returns boolean language sql stable set search_path to 'public' as $$
  select case when a.seller is null then true when a.kind = 'reliquia' then exists (select 1 from kv_relics where id = a.relic_id and lot = a.id)
    when a.kind = 'personagem' then exists (select 1 from kv_residents r join kv_villages v on v.id = r.village_id where r.id = a.resident_id and r.village_id = a.seller and r.status = 'morador' and not r.is_kage and not r.is_legend and r.loan_from is null and v.status = 'ativa') else true end $$;
create or replace function kv_auction_put(p_kind text, p_id bigint, p_min numeric, p_hours int) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_auctions; x kv_relics; r kv_residents; w text; fim timestamptz := now() + make_interval(hours => coalesce(p_hours, 0));
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'A casa de leilões'); perform 1 from kv_villages where id = v.id for update;
  if v.master then raise exception 'A vila mestre não vende na casa de leilões.'; end if;
  p_min := floor(coalesce(p_min, 0));
  if p_min < 100 or p_min > 1000000 then raise exception 'O lance inicial vai de 100 a 1.000.000 de ryō.'; end if;
  if coalesce(p_hours, 0) not in (3, 6, 12, 24) then raise exception 'Duração inválida.'; end if;
  if (select count(*) from kv_auctions where seller = v.id and status = 'aberto') >= 3 then raise exception 'Você já tem 3 lotes abertos.'; end if;
  if p_kind = 'reliquia' then
    x := kv_relic_mine(p_id, v.id);
    update kv_relics set resident_id = null, placed = false where id = x.id;
    if x.resident_id is not null then perform kv_gear_sync(x.resident_id); end if;
    insert into kv_auctions(kind, item, seller, min_bid, ends_at, relic_id) values ('reliquia', x.code, v.id, p_min, fim, x.id) returning * into a;
    update kv_relics set lot = a.id where id = x.id;
  elsif p_kind = 'personagem' then
    select * into r from kv_residents where id = p_id and village_id = v.id for update;
    if r.id is null or r.char_id is null then raise exception 'Escolha um personagem do anime que more na sua vila.'; end if;
    w := kv_pact_why(r); if w is not null then raise exception '% %.', r.name, w; end if;
    if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and kv_age(born_at) >= 16) <= 5 then raise exception 'Sua vila ficaria com menos de 5 adultos.'; end if;
    insert into kv_auctions(kind, item, seller, min_bid, ends_at, resident_id) values ('personagem', r.name, v.id, p_min, fim, r.id) returning * into a;
    update kv_relics set resident_id = null where resident_id = r.id;
    update kv_residents set busy_until = fim + interval '5 minutes', defender = false, gear = kv_gear_calc(id, forbidden) where id = r.id;   -- espera o fim do leilão na vila
  else raise exception 'Escolha o que leiloar.'; end if;
  perform kv_feed_add('leilao', format('%s pôs em leilão: %s, a partir de %s ryō.', v.name, kv_auction_title(a), p_min), v.id);
  return a.id;
end $$;
-- entrega o lote ao vencedor
create or replace function kv_auction_deliver(a kv_auctions, p_to uuid) returns void language plpgsql set search_path to 'public' as $$
declare r kv_residents; ex text; de text := (select name from kv_villages where id = a.seller);
begin
  if a.kind = 'item' then perform kv_give(p_to, a.item, a.qty);
  elsif a.kind = 'convocacao' then update kv_villages set scrolls = scrolls + a.qty where id = p_to;
  elsif a.kind = 'reliquia' then
    if a.relic_id is null then insert into kv_relics(code, village_id, finder, place) values (a.item, p_to, 'leiloeiro', 'casa de leilões');
    else update kv_relics set village_id = p_to, lot = null, resident_id = null, placed = false where id = a.relic_id; end if;
  elsif a.kind = 'personagem' then
    select * into r from kv_residents where id = a.resident_id; ex := kv_unwed(r.id);
    if ex is not null then perform kv_log_add(a.seller, 'casamento', format('%s foi morar em outra vila e o casamento com %s acabou.', r.name, ex)); end if;
    perform kv_pact_move(r.id, p_to); update kv_residents set arrived_at = now(), mood = mood + 5 where id = r.id;
    perform kv_log_add(p_to, 'negocio', format('%s chegou de %s: a vila venceu o leilão.', r.name, de));
  end if;
end $$;

/* ---------- 5. trechos trocados nas funções que já existem ---------- */
do $mig$
declare x record; cur text; d text; n int;
begin
  for x in select * from (values
    ('kv_process', 'region_mult := region_mult * early * kv_cfg(''prod_mult'');', 'region_mult := region_mult * early * kv_cfg(''prod_mult'') * kv_boost(v.id, ''prod'');'),
    ('kv_process', 'earned := old_ryo + adults * kv_cfg(', 'earned := old_ryo + kv_boost(v.id, ''ryo'') * adults * kv_cfg('),
    ('kv_process', 'perform kv_auto_income(v.id, adults * kv_cfg(', 'perform kv_auto_income(v.id, kv_boost(v.id, ''ryo'') * adults * kv_cfg('),
    ('kv_process', 'food_need := (adults + (pop - adults) * 0.5)', 'prod_reg := prod_reg * kv_boost(v.id, ''reg''); food_need := (adults + (pop - adults) * 0.5)'),
    ('kv_process', 'xpm := 1 + 0.25 * kv_soft(kv_bld(v.id, ''dojo''), 3, 0.4);', 'xpm := (1 + 0.25 * kv_soft(kv_bld(v.id, ''dojo''), 3, 0.4)) * (1 + kv_relic_sum(v.id, ''xp''));'),
    ('kv_process', 'chance := kv_clamp(pw / (md->>''diff'')::numeric * 0.75', 'chance := kv_clamp(pw / (md->>''diff'')::numeric * 0.75 * (1 + kv_relic_sum(v.id, ''miss''))'),
    ('kv_process', '(case when r.kekkei = ''Controle de Sombras'' then 0.5 else 1 end)', '(case when r.kekkei = ''Controle de Sombras'' then 0.5 else 1 end) * (1 - coalesce((r.gear->>''guarda'')::numeric, 0))'),
    ('kv_process', 'elsif md->>''rank'' <> ''D'' and random() < 0.5 then', 'elsif md->>''rank'' <> ''D'' and random() < 0.5 * (1 - coalesce((r.gear->>''guarda'')::numeric, 0)) then'),
    ('kv_process', '+ kv_soft(b_cha, 3, 0.25) * 4 + legend_eff;', '+ kv_soft(b_cha, 3, 0.25) * 4 + legend_eff + kv_relic_sum(v.id, ''alegria'');'),
    ('kv_production', 'region_mult := region_mult * kv_early(v.created_at) * kv_cfg(''prod_mult'');', 'region_mult := region_mult * kv_early(v.created_at) * kv_cfg(''prod_mult'') * kv_boost(v.id, ''prod'');'),
    ('kv_production', '''income_per_adult'', kv_cfg(', '''country_reg'', kv_boost(v.id, ''reg''), ''miss'', kv_relic_sum(v.id, ''miss''), ''alegria'', kv_relic_sum(v.id, ''alegria''), ''expe'', kv_expe_mult(v.id), ''achar'', kv_relic_sum(v.id, ''expe''), ''income_per_adult'', kv_boost(v.id, ''ryo'') * kv_cfg('),
    ('kv_defense_power', '* kv_beast_bonus(v) + allies', '* kv_beast_bonus(v) * (1 + kv_relic_sum(v, ''def'')) + allies'),
    ('kv_medic_rate', 'select case when kv_bld(v, ''hospital'') = 0', 'select kv_relic_sum(v, ''cura'') + case when kv_bld(v, ''hospital'') = 0'),
    ('kv_kit', 'if r.sage > 0 then js := js', 'if r.gear is not null then js := js || coalesce((select jsonb_agg(jsonb_build_object(''n'', x, ''own'', true)) from jsonb_array_elements_text(r.gear->''mv'') x), ''[]''); end if; if r.sage > 0 then js := js'),
    ('kv_state', '''kv_region_defs''))));', '''kv_region_defs'', ''kv_relic_defs''))));'),
    ('kv_state', '''regions'', kv_region_defs())', '''regions'', kv_region_defs(), ''relics'', kv_relic_defs())'),
    ('kv_state', '''council'', (select', '''relics'', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(''id'', q.id, ''code'', q.code, ''resident_id'', q.resident_id, ''placed'', q.placed, ''lot'', q.lot, ''finder'', q.finder, ''place'', q.place, ''at'', q.at)) order by q.id desc), ''[]'') from kv_relics q where q.village_id = v.id),
    ''council'', (select'),
    ('kv_exam_json', '''torre'', kv_torre(x.id),', '''torre'', kv_torre(x.id), ''flag'', kv_flag(x.*),'),
    ('kv_map', '''prestige'', x.prestige, ''status'', x.status,', '''prestige'', x.prestige, ''status'', x.status, ''flag'', kv_flag(x.*),'),
    ('kv_visit', '''reserva'', not x.master,', '''reserva'', not x.master, ''flag'', kv_flag(x),'),
    ('kv_ranking', '''country'', x.country, ''titles'', x.titles,', '''country'', x.country, ''flag'', kv_flag(x.*), ''titles'', x.titles,'),
    ('kv_auction_cancel', 'perform kv_give(v.id, a.item, a.qty);', 'perform kv_auction_back(a);'),
    ('kv_auction_bid', 'p_amount := floor(coalesce(p_amount, 0)); nx', 'if a.kind = ''personagem'' and kv_room(v.id) - (select count(*) from kv_auctions o where o.bidder = v.id and o.status = ''aberto'' and o.kind = ''personagem'' and o.id <> a.id) < 1 then raise exception ''Sua vila precisa de uma vaga livre nas casas para receber %.'', a.item; end if;
  p_amount := floor(coalesce(p_amount, 0)); nx'),
    ('kv_auction_bid', 'insert into kv_auction_bids(', 'if a.kind = ''personagem'' then update kv_residents set busy_until = greatest(busy_until, now() + interval ''7 minutes'') where id = a.resident_id and village_id = a.seller; end if;
  insert into kv_auction_bids('),
    ('kv_auction_tick', 'elsif z.k = ''pergaminhos'' and random() < 0.5 then', 'elsif z.k = ''raro'' and random() < 0.4 then t := case when random() < 0.7 then 1 else 2 end; it := kv_relic_pick(null, t); insert into kv_auctions(kind, item, min_bid, ends_at, slot) values (''reliquia'', it, (array[1500, 6000])[t], z.ends, z.slot) returning * into a;
    elsif z.k = ''pergaminhos'' and random() < 0.5 then'),
    ('kv_auction_tick', 'w := kv_auction_title(a);', 'w := kv_auction_title(a);
    if not kv_auction_good(a) then
      if a.bidder is not null then perform kv_give(a.bidder, ''ryo'', a.bid); perform kv_log_add(a.bidder, ''leilao'', format(''O leilão de %s foi cancelado: não pode mais ser entregue. Seus %s ryō voltaram.'', w, a.bid)); end if;
      update kv_auctions set status = ''vazio'' where id = a.id; perform kv_auction_back(a); perform kv_log_add(a.seller, ''leilao'', format(''O leilão de %s foi cancelado.'', w)); continue;
    end if;'),
    ('kv_auction_tick', 'if a.kind = ''item'' then perform kv_give(best, a.item, a.qty); elsif a.kind = ''convocacao'' then update kv_villages set scrolls = scrolls + a.qty where id = best; end if;', 'perform kv_auction_deliver(a, best);'),
    ('kv_auction_tick', 'if a.seller is not null then perform kv_give(a.seller, a.item, a.qty);', 'if a.seller is not null then perform kv_auction_back(a);'),
    ('kv_auction_house', '''tails'', a.tails, ''title'',', '''tails'', a.tails, ''who'', case when a.kind = ''personagem'' then (select kv_card(r) from kv_residents r where r.id = a.resident_id) end, ''title'','),
    ('kv_work_check', '|| '' dias, a chance máxima das suas missões sobe para '' || round((kv_cfg(''mission_cap'') + kv_cfg(''work_bonus'')) * 100) || ''%.''', '|| '' dias: +'' || round(kv_cfg(''work_ryo'') * 100) || ''% de ryō por hora, +'' || round(kv_cfg(''work_prod'') * 100) || ''% em toda a produção, +'' || round(kv_cfg(''work_reg'') * 100) || ''% no recurso típico do país e missões com até '' || round((kv_cfg(''mission_cap'') + kv_cfg(''work_bonus'')) * 100) || ''% de chance.''')
  ) t(f, a, b) loop
    if x.f is distinct from cur then if cur is not null then execute d; end if; cur := x.f; select pg_get_functiondef(oid) into strict d from pg_proc where proname = x.f and pronamespace = 'public'::regnamespace; end if;
    n := (length(d) - length(replace(d, x.a, ''))) / length(x.a);
    if n <> 1 then raise exception 'trecho achado % vezes em %: %', n, x.f, left(x.a, 80); end if;
    d := replace(d, x.a, x.b);
  end loop;
  execute d;
end $mig$;

revoke all on function kv_relic_defs(), kv_relic_slots(int), kv_relic_sum(uuid, text), kv_boost(uuid, text), kv_gear_calc(bigint, text), kv_gear_sync(bigint), kv_gear_leave(), kv_relic_free(), kv_relic_free_code(text), kv_relic_pick(text, int), kv_relic_mine(bigint, uuid),
  kv_relic_equip(bigint, bigint), kv_relic_place(bigint, boolean), kv_relic_learn(bigint, bigint), kv_relic_merge(bigint[]), kv_place_gift(int), kv_place_odds(text, text, int), kv_places(), kv_expe_mult(uuid), kv_village_crest_set(jsonb, text, text), kv_village_logos(uuid[]), kv_flag(kv_villages),
  kv_auction_back(kv_auctions), kv_auction_good(kv_auctions), kv_auction_put(text, bigint, numeric, int), kv_auction_deliver(kv_auctions, uuid) from public, anon, authenticated;
grant execute on function kv_relic_equip(bigint, bigint), kv_relic_place(bigint, boolean), kv_relic_learn(bigint, bigint), kv_relic_merge(bigint[]), kv_places(), kv_village_crest_set(jsonb, text, text), kv_village_logos(uuid[]), kv_auction_put(text, bigint, numeric, int) to authenticated;
