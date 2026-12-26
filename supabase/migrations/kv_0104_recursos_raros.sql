-- Pacote da guerra, parte 1 de 6: recursos raros, fragmentos, armas de forja e pergaminhos com número de usos.
--   Itens novos: 18 recursos das terras raras (kind terra) e 5 fragmentos dos raids (kind fragmento). O preço é só referência.
--   Relíquias: tier 0 comum, 1 rara, 2 épica, 3 lendária, 4 mítica. rec = receita da forja, fh = horas, fl = nível da ferraria. A partir da lendária há uma só no mundo.
--   Pergaminho de jutsu proibido: uses = quantos ninjas ainda podem aprender com ele. Some no último.
--   kv_brews: efeito de um recurso raro usado na vila, por um tempo. Entra nas mesmas contas dos tesouros expostos (kv_relic_sum).
set local lock_timeout = '4s';

create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin
  if n <> 1 then raise exception '% tem % vezes o trecho: %', p_fn, n, left(p_de, 60); end if;
  execute replace(d, p_de, p_para);
end $$;

---------------------------------------------------------------- listas
do $mig$
declare x jsonb; k text; y jsonb;
begin
  x := kv_item_defs() || '{"liga_takumi": {"name": "Liga dos artesãos", "price": 60, "kind": "terra", "t": 1}, "sal_termal": {"name": "Sais termais", "price": 60, "kind": "terra", "t": 1}, "raiz_kusa": {"name": "Raiz-da-lua de Kusagakure", "price": 60, "kind": "terra", "t": 1}, "perola_lua": {"name": "Pérola da lua", "price": 60, "kind": "terra", "t": 1}, "coral_chakra": {"name": "Coral de chakra", "price": 60, "kind": "terra", "t": 1}, "folha_cha": {"name": "Chá raro de Degarashi", "price": 60, "kind": "terra", "t": 1}, "tinta_uzumaki": {"name": "Tinta de selo Uzumaki", "price": 120, "kind": "terra", "t": 2}, "cristal_neve": {"name": "Cristal da neve", "price": 120, "kind": "terra", "t": 2}, "po_estrela": {"name": "Pó da estrela", "price": 120, "kind": "terra", "t": 2}, "brasa_tenro": {"name": "Brasa da Prisão Celestial", "price": 120, "kind": "terra", "t": 2}, "sutra": {"name": "Sutras do Templo do Fogo", "price": 120, "kind": "terra", "t": 2}, "ouro_po": {"name": "Ouro em pó", "price": 120, "kind": "terra", "t": 2}, "aco_samurai": {"name": "Aço samurai", "price": 200, "kind": "terra", "t": 3}, "veia_dragao": {"name": "Areia da Veia do Dragão", "price": 200, "kind": "terra", "t": 3}, "agua_heroi": {"name": "Água do Herói", "price": 200, "kind": "terra", "t": 3}, "pedra_gelel": {"name": "Pedra de Gelel", "price": 200, "kind": "terra", "t": 3}, "selo_moryo": {"name": "Lasca do selo de Mōryō", "price": 200, "kind": "terra", "t": 3}, "osso_ancestral": {"name": "Osso ancestral", "price": 200, "kind": "terra", "t": 3}, "frag1": {"name": "Fragmento comum", "price": 40, "kind": "fragmento", "t": 1}, "frag2": {"name": "Fragmento incomum", "price": 90, "kind": "fragmento", "t": 2}, "frag3": {"name": "Fragmento raro", "price": 200, "kind": "fragmento", "t": 3}, "frag4": {"name": "Fragmento lendário", "price": 600, "kind": "fragmento", "t": 4}, "frag5": {"name": "Fragmento mítico", "price": 1500, "kind": "fragmento", "t": 5}}'::jsonb;
  execute format('create or replace function kv_item_defs() returns jsonb language sql immutable set search_path to ''public'' as $f$ select %L::jsonb $f$', x::text);
  x := kv_relic_defs() || '{"f_kunai": {"kind": "arma", "name": "Kunai de aço", "tier": 0, "fx": {"pw": 0.03}, "rec": {"ferro": 15, "armas": 5}, "fh": 1, "fl": 1, "desc": "A faca de todo ninja, com fio novo e bom equilíbrio."}, "f_shuriken": {"kind": "arma", "name": "Shuriken de quatro pontas", "tier": 0, "fx": {"pw": 0.03}, "rec": {"ferro": 20, "stone": 40}, "fh": 1, "fl": 1, "desc": "Um jogo de estrelas de arremesso, leve e certeiro."}, "f_senbon": {"kind": "arma", "name": "Agulhas senbon", "tier": 0, "fx": {"pw": 0.02, "expe": 0.04}, "rec": {"ferro": 10, "ervas": 5}, "fh": 1, "fl": 1, "desc": "Finas e silenciosas. Boas para caçadores e médicos."}, "f_tanto": {"kind": "arma", "name": "Tantō", "tier": 0, "fx": {"pw": 0.04}, "rec": {"ferro": 30, "wood": 60}, "fh": 2, "fl": 2, "desc": "Lâmina curta para lutar de perto, a mesma que os ANBU levam nas costas."}, "f_papel": {"kind": "arma", "name": "Kunai com papel-bomba", "tier": 1, "fx": {"pw": 0.07}, "rec": {"ferro": 30, "papel_selo": 15, "polvora": 15, "frag1": 5}, "fh": 4, "fl": 3, "desc": "Presa no cabo vai uma etiqueta que explode ao comando.", "mv": ["Kunai explosiva: papel-bomba"]}, "f_katana": {"kind": "arma", "name": "Espada de Kumogakure", "tier": 1, "fx": {"pw": 0.09}, "rec": {"ferro": 50, "metal_condutor": 25, "frag1": 6}, "fh": 4, "fl": 3, "desc": "As espadas da Nuvem deixam o raio correr pela lâmina.", "mv": ["Corte da Nuvem: espada"]}, "f_kusarigama": {"kind": "arma", "name": "Kusarigama", "tier": 1, "fx": {"pw": 0.08, "guarda": 0.05}, "rec": {"ferro": 60, "liga_takumi": 10, "frag1": 6}, "fh": 5, "fl": 3, "desc": "Foice de um lado, peso do outro. Prende e corta.", "mv": ["Foice com corrente"]}, "f_garra": {"kind": "arma", "name": "Garra de ferro", "tier": 1, "fx": {"pw": 0.1}, "rec": {"ferro": 50, "liga_takumi": 15, "frag2": 4}, "fh": 6, "fl": 4, "desc": "A manopla usada por um dos Raikages no treino mais duro da Nuvem.", "mv": ["Garra de ferro"]}, "f_sabre": {"kind": "arma", "name": "Sabre da Luz Branca", "tier": 2, "fx": {"pw": 0.15, "guarda": 0.05}, "rec": {"metal_condutor": 60, "po_estrela": 15, "frag2": 8, "frag3": 2}, "fh": 8, "fl": 4, "desc": "A lâmina de Sakumo Hatake deixa um rastro branco de chakra.", "mv": ["Presa Branca: lâmina de luz"]}, "f_kurosawa": {"kind": "arma", "name": "Kurosawa, a lâmina negra", "tier": 2, "fx": {"pw": 0.16}, "rec": {"ferro": 100, "brasa_tenro": 20, "frag3": 4}, "fh": 10, "fl": 5, "desc": "Escura do cabo à ponta. Dizem que não reflete nem a lua.", "mv": ["Kurosawa: corte negro"]}, "f_raijin": {"kind": "arma", "name": "Espada do Deus do Trovão", "tier": 2, "fx": {"pw": 0.18}, "rec": {"metal_condutor": 80, "coral_chakra": 25, "frag3": 5}, "fh": 12, "fl": 5, "desc": "O cabo guarda uma lâmina de raio puro. Foi do Segundo Hokage.", "mv": ["Lâmina do Deus do Trovão: raio"]}, "f_armadura": {"kind": "amuleto", "name": "Armadura de chakra", "tier": 2, "fx": {"pw": 0.07, "guarda": 0.35}, "rec": {"liga_takumi": 20, "cristal_neve": 25, "frag3": 3}, "fh": 10, "fl": 4, "desc": "Os Ninjas da Neve a usam para quebrar jutsus antes do impacto.", "mv": ["Armadura de chakra: gelo"]}, "f_bashosen": {"kind": "arma", "name": "Bashōsen, o leque de bananeira", "tier": 3, "fx": {"pw": 0.27}, "rec": {"ouro_po": 40, "veia_dragao": 15, "frag4": 5}, "fh": 18, "fl": 6, "desc": "Tesouro do Sábio dos Seis Caminhos. Cada abanada solta um elemento.", "mv": ["Bashōsen: fogo, vento, água, raio e terra"]}, "f_kokinjo": {"kind": "arma", "name": "Kōkinjō, a corda dourada", "tier": 3, "fx": {"pw": 0.2, "guarda": 0.2}, "rec": {"ouro_po": 50, "tinta_uzumaki": 30, "frag4": 5}, "fh": 18, "fl": 6, "desc": "Tesouro do Sábio. Quem a corda toca perde a alma por um instante.", "mv": ["Corda dourada: arranca a alma"]}, "f_shichiseiken": {"kind": "arma", "name": "Shichiseiken, a espada das sete estrelas", "tier": 3, "fx": {"pw": 0.26}, "rec": {"aco_samurai": 25, "po_estrela": 40, "frag4": 5}, "fh": 18, "fl": 6, "desc": "Tesouro do Sábio. Transforma em maldição a palavra que o inimigo mais diz.", "mv": ["Espada das sete estrelas"]}, "f_benihisago": {"kind": "arma", "name": "Benihisago, a cabaça vermelha", "tier": 3, "fx": {"pw": 0.22, "expe": 0.15}, "rec": {"brasa_tenro": 40, "tinta_uzumaki": 20, "frag4": 5}, "fh": 18, "fl": 6, "desc": "Tesouro do Sábio. Suga para dentro quem disser a palavra proibida.", "mv": ["Cabaça vermelha: prisão da alma"]}, "f_jarro": {"kind": "amuleto", "name": "Jarro de Âmbar", "tier": 3, "fx": {"pw": 0.2, "guarda": 0.3}, "rec": {"ouro_po": 40, "pedra_gelel": 15, "frag4": 5}, "fh": 18, "fl": 6, "desc": "Tesouro do Sábio. Prende até uma besta com cauda inteira.", "mv": ["Jarro de Âmbar: prisão"]}, "f_totsuka": {"kind": "arma", "name": "Espada de Totsuka", "tier": 4, "fx": {"pw": 0.4}, "rec": {"aco_samurai": 60, "selo_moryo": 30, "frag5": 4}, "fh": 36, "fl": 8, "desc": "Lâmina espiritual que sela o que perfura num sonho sem fim.", "mv": ["Espada de Totsuka: selo do sonho eterno"]}, "f_yata": {"kind": "amuleto", "name": "Espelho de Yata", "tier": 4, "fx": {"pw": 0.18, "guarda": 0.6}, "rec": {"ouro_po": 80, "pedra_gelel": 30, "frag5": 4}, "fh": 36, "fl": 8, "desc": "Escudo que muda de natureza conforme o golpe. Nada passa.", "mv": ["Espelho de Yata: escudo total"]}, "f_gudodama": {"kind": "arma", "name": "Esferas da Busca da Verdade", "tier": 4, "fx": {"pw": 0.42}, "rec": {"osso_ancestral": 40, "veia_dragao": 40, "frag5": 5}, "fh": 36, "fl": 8, "desc": "Feitas das cinco naturezas de uma vez. Viram qualquer arma que o dono imaginar.", "mv": ["Esferas da verdade"]}, "j_jashin": {"kind": "jutsu", "name": "Pergaminho: Ritual de Jashin", "tier": 2, "fx": {"pw": 0.18, "guarda": 0.1}, "mv": ["Ritual de Jashin: maldição do sangue"], "desc": "O círculo de sangue devolve ao inimigo cada ferida. Era o segredo de Hidan.", "uses": 3, "raid": true}, "j_argila": {"kind": "jutsu", "name": "Pergaminho: Argila Explosiva", "tier": 2, "fx": {"pw": 0.21, "guarda": -0.05}, "mv": ["Argila explosiva: C3"], "desc": "Jutsu proibido roubado de Iwagakure por Deidara. A arte é uma explosão.", "uses": 3, "raid": true}, "j_marionete": {"kind": "jutsu", "name": "Pergaminho: Marionete Humana", "tier": 2, "fx": {"pw": 0.14, "guarda": 0.2}, "mv": ["Marionete humana: cem agulhas"], "desc": "Sasori transformava o próprio corpo em arma. O pergaminho ensina a parte que não mata quem aprende.", "uses": 3, "raid": true}, "j_papel": {"kind": "jutsu", "name": "Pergaminho: Dança do Papel", "tier": 2, "fx": {"pw": 0.17, "guarda": 0.1}, "mv": ["Dança do papel: mar de papéis-bomba"], "desc": "O corpo vira folhas de papel, e as folhas viram bombas. Criação de Konan.", "uses": 3, "raid": true}, "j_jiongu": {"kind": "jutsu", "name": "Pergaminho: Jiongu, os cinco corações", "tier": 3, "fx": {"pw": 0.24, "guarda": 0.35}, "mv": ["Jiongu: fios e cinco corações"], "desc": "Fios negros costuram o corpo e guardam corações de reserva. Proibido em Takigakure.", "uses": 2, "raid": true}, "j_absorver": {"kind": "jutsu", "name": "Pergaminho: Caminho Preta", "tier": 3, "fx": {"pw": 0.2, "guarda": 0.3}, "mv": ["Caminho Preta: absorção de chakra"], "desc": "Engole jutsus inteiros e devolve o chakra ao dono.", "uses": 2, "raid": true}, "j_fushi": {"kind": "jutsu", "name": "Pergaminho: Fushi Tensei", "tier": 3, "fx": {"pw": 0.18, "guarda": 0.5}, "mv": ["Fushi Tensei: serpente branca"], "desc": "A técnica com que Orochimaru enganava a morte.", "uses": 2, "raid": true}, "j_shiki": {"kind": "jutsu", "name": "Pergaminho: Selo do Ceifador da Morte", "tier": 3, "fx": {"pw": 0.34, "guarda": -0.3}, "mv": ["Selo do Ceifador da Morte"], "desc": "O selo que Minato usou contra a Nove-Caudas. A morte cobra o preço.", "uses": 2, "raid": true}, "j_rasenshuriken": {"kind": "jutsu", "name": "Pergaminho: Rasenshuriken", "tier": 3, "fx": {"pw": 0.32, "guarda": -0.05}, "mv": ["Rasenshuriken: vento"], "desc": "Tão fino que corta as células. Tsunade proibiu Naruto de usá-lo de perto.", "uses": 2, "raid": true}, "j_izanagi": {"kind": "jutsu", "name": "Pergaminho: Izanagi", "tier": 3, "fx": {"pw": 0.2, "guarda": 0.55}, "mv": ["Izanagi: reescreve o destino"], "desc": "Transforma o que doeu em ilusão e o que se sonhou em verdade.", "uses": 2, "raid": true}, "j_shinra": {"kind": "jutsu", "name": "Pergaminho: Shinra Tensei", "tier": 4, "fx": {"pw": 0.38, "guarda": 0.1}, "mv": ["Shinra Tensei: repulsão divina"], "desc": "O poder que apagou uma vila do mapa.", "uses": 1, "raid": true}, "j_limbo": {"kind": "jutsu", "name": "Pergaminho: Limbo: Prisão da Fronteira", "tier": 4, "fx": {"pw": 0.4, "guarda": 0.15}, "mv": ["Limbo: sombras invisíveis"], "desc": "Sombras que ninguém vê atacam de um mundo ao lado deste. Só Madara o dominou.", "uses": 1, "raid": true}}'::jsonb;
  for k, y in select * from jsonb_each('{"tessen": {"rec": {"wood": 200, "seda": 20, "frag1": 6}, "fh": 4, "fl": 3}, "fuma": {"rec": {"ferro": 60, "frag1": 6}, "fh": 4, "fl": 3}, "tanto_raiz": {"rec": {"ferro": 50, "papel_selo": 10, "frag1": 6}, "fh": 4, "fl": 3}, "kunai_tres": {"rec": {"ferro": 40, "tinta_uzumaki": 8, "frag1": 8}, "fh": 5, "fl": 3}, "laminas_chakra": {"rec": {"metal_condutor": 60, "liga_takumi": 25, "frag2": 10}, "fh": 8, "fl": 4}, "gunbai": {"rec": {"wood": 300, "ouro_po": 20, "frag2": 10}, "fh": 9, "fl": 4}, "bastao": {"rec": {"stone": 400, "liga_takumi": 30, "frag2": 10}, "fh": 9, "fl": 4}, "foice": {"rec": {"ferro": 80, "osso_ancestral": 10, "frag3": 3}, "fh": 10, "fl": 5}, "kiba": {"rec": {"coral_chakra": 40, "aco_samurai": 25, "frag4": 4}, "fh": 16, "fl": 6}, "nuibari": {"rec": {"seda": 60, "aco_samurai": 20, "frag4": 4}, "fh": 16, "fl": 6}, "shibuki": {"rec": {"polvora": 120, "aco_samurai": 20, "frag4": 5}, "fh": 16, "fl": 6}, "samehada": {"rec": {"coral_chakra": 60, "osso_ancestral": 20, "frag4": 5}, "fh": 18, "fl": 6}, "kabutowari": {"rec": {"ferro": 200, "aco_samurai": 25, "frag4": 4}, "fh": 16, "fl": 6}, "hiramekarei": {"rec": {"coral_chakra": 40, "cristal_neve": 30, "frag4": 4}, "fh": 16, "fl": 6}, "kubikiribocho": {"rec": {"ferro": 250, "aco_samurai": 20, "frag4": 4}, "fh": 16, "fl": 6}, "kusanagi": {"rec": {"aco_samurai": 30, "selo_moryo": 12, "frag4": 5}, "fh": 18, "fl": 6}}'::jsonb) loop x := jsonb_set(x, array[k], x->k || y); end loop;
  for k, y in select * from jsonb_each('{"j_clones": {"uses": 4}, "j_sangue": {"uses": 4}, "j_edo": {"uses": 3}, "j_selo": {"uses": 3}, "j_barreira": {"uses": 3}, "j_portoes": {"uses": 3}, "j_hiraishin": {"uses": 2}}'::jsonb) loop x := jsonb_set(x, array[k], x->k || y); end loop;
  execute format('create or replace function kv_relic_defs() returns jsonb language sql immutable set search_path to ''public'' as $f$ select %L::jsonb $f$', x::text);
end $mig$;

---------------------------------------------------------------- relíquias: usos do pergaminho, melhoria e poder fundido da arma
alter table kv_relics add column if not exists uses int;                    -- pergaminho: quantos ainda podem aprender
alter table kv_relics add column if not exists plus int not null default 0; -- arma: reforços da forja (0 a 5), +2% de poder cada
alter table kv_relics add column if not exists gem text;                    -- arma: relíquia fundida nela; metade do efeito vale para quem usa
create or replace function kv_relic_uses() returns trigger language plpgsql set search_path to 'public' as $$
begin if new.uses is null then new.uses := (kv_relic_defs()->new.code->>'uses')::int; end if; return new; end $$;
drop trigger if exists kv_relic_uses on kv_relics;
create trigger kv_relic_uses before insert on kv_relics for each row execute function kv_relic_uses();
update kv_relics set uses = (kv_relic_defs()->code->>'uses')::int where uses is null and kv_relic_defs()->code ? 'uses';

create or replace function kv_gear_calc(p_id bigint, p_forbidden text) returns jsonb language sql stable set search_path to 'public' as $$
  with g as (select code, plus, gem from kv_relics where resident_id = p_id and lot is null union all select p_forbidden, 0, null where p_forbidden is not null),
    d as (select code, plus, gem, kv_relic_defs()->code j, kv_relic_defs()->gem k from g)
  select case when count(*) = 0 then null else jsonb_strip_nulls(jsonb_build_object('it', jsonb_agg(code order by j->>'kind'),
    'pw', coalesce(sum(coalesce((j->'fx'->>'pw')::numeric, 0) + 0.02 * plus + coalesce((k->'fx'->>'pw')::numeric, 0) / 2), 0),
    'guarda', least(0.7, coalesce(sum(coalesce((j->'fx'->>'guarda')::numeric, 0) + coalesce((k->'fx'->>'guarda')::numeric, 0) / 2), 0)),
    'expe', coalesce(sum(coalesce((j->'fx'->>'expe')::numeric, 0) + coalesce((k->'fx'->>'expe')::numeric, 0) / 2), 0),
    'mv', (select coalesce(jsonb_agg(m), '[]') from d d2, jsonb_array_elements_text(d2.j->'mv') m))) end from d $$;

-- expedições, leilões e a fusão de 3 raras não sorteiam o que só sai da forja ou dos raids
select pg_temp.troca('kv_relic_pick(text,integer)', $q$where (value->>'tier')::int = t and$q$, $q$where (value->>'tier')::int = t and value ? 'em' and$q$);
select pg_temp.troca('kv_relic_news()', $q$oq := (array['rara', 'épica', 'lendária'])[t];$q$, $q$oq := (array['rara', 'épica', 'lendária', 'mítica'])[t];$q$);
select pg_temp.troca('kv_relic_news()', $q$when new.place = 'forja' then 'forja' else 'expedicao' end;$q$, $q$when new.place = 'forja' then 'forja' when new.place = 'raid' then 'raid' else 'expedicao' end;$q$);
select pg_temp.troca('kv_relic_news()', $q$when 'forja' then format('%s forjou uma relíquia %s: %s.', v.name, oq, kv_relic_name(new.code))$q$,
  $q$when 'forja' then format('%s forjou uma relíquia %s: %s.', v.name, oq, kv_relic_name(new.code)) when 'raid' then format('%s ganhou uma relíquia %s no raid: %s.', v.name, oq, kv_relic_name(new.code))$q$);
-- uma lendária em produção na forja também conta como ocupada (kv_forge nasce na parte 4)
create table if not exists kv_forge(id bigint generated always as identity primary key, village_id uuid not null, code text not null, resident_id bigint, started_at timestamptz not null default now(), ends_at timestamptz not null);
create index if not exists kv_forge_vila on kv_forge(village_id); create index if not exists kv_forge_fim on kv_forge(ends_at);
alter table kv_forge enable row level security;
create or replace function kv_relic_free_code(p_code text) returns boolean language sql stable set search_path to 'public' as $$
  select not exists (select 1 from kv_relics where code = p_code) and not exists (select 1 from kv_forge where code = p_code)
    and not exists (select 1 from kv_residents r join kv_villages v on v.id = r.village_id where r.forbidden = p_code and r.status = 'morador' and v.status = 'ativa') $$;

-- o pergaminho perde um uso e só some no último
select pg_temp.troca('kv_relic_learn(bigint,bigint)', $q$delete from kv_relics where id = x.id; update$q$, $q$if coalesce(x.uses, 1) <= 1 then delete from kv_relics where id = x.id; else update kv_relics set uses = uses - 1 where id = x.id; end if; update$q$);
select pg_temp.troca('kv_relic_learn(bigint,bigint)', $q$format('%s aprendeu um jutsu proibido: %s.', r.name, replace(d->>'name', 'Pergaminho: ', ''))$q$,
  $q$format('%s aprendeu um jutsu proibido: %s.', r.name, replace(d->>'name', 'Pergaminho: ', '')) || case when coalesce(x.uses, 1) > 2 then format(' O pergaminho ainda ensina mais %s ninjas.', x.uses - 1) when x.uses = 2 then ' O pergaminho ainda ensina mais 1 ninja.' else ' O pergaminho se desfez.' end$q$);
select pg_temp.troca('kv_state(jsonb)', $q$'place', q.place, 'at', q.at)$q$, $q$'place', q.place, 'at', q.at, 'uses', q.uses, 'plus', nullif(q.plus, 0), 'gem', q.gem)$q$);

---------------------------------------------------------------- usar um recurso raro na vila
create table if not exists kv_brews(village_id uuid not null, code text not null, until timestamptz not null, primary key (village_id, code));
alter table kv_brews enable row level security;
-- q = quanto gasta, h = por quantas horas, fx = efeito na mesma escala dos tesouros da vila; at = efeito na hora
create or replace function kv_brew_defs() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "sal_termal": {"q": 15, "h": 24, "fx": {"alegria": 8}, "at": "feridos", "txt": "Banho termal para todos: +8 de felicidade por 24 h e 6 h a menos para cada ferido."},
  "raiz_kusa": {"q": 15, "h": 24, "fx": {"cura": 1}, "txt": "Remédio forte: o hospital cura o dobro por 24 h."},
  "perola_lua": {"q": 15, "h": 24, "fx": {"ryo": 0.25}, "txt": "Festa no porto: +25% de ryō dos impostos por 24 h."},
  "coral_chakra": {"q": 15, "h": 24, "fx": {"miss": 0.12}, "txt": "Coral moído nas armas: +12% na chance das missões por 24 h."},
  "folha_cha": {"q": 15, "h": 0, "at": "academia", "txt": "Chá na hora do estudo: cada estudante da academia ganha 12 h de aula na hora."},
  "tinta_uzumaki": {"q": 12, "h": 24, "fx": {"vigia": 0.3}, "txt": "Selos nos muros: +30% de vigilância contra invasores por 24 h."},
  "cristal_neve": {"q": 12, "h": 24, "fx": {"def": 0.2}, "txt": "Muralha de cristal: +20% de defesa da vila por 24 h."},
  "po_estrela": {"q": 12, "h": 24, "fx": {"xp": 0.5}, "txt": "Treino da Estrela: +50% de experiência por 24 h."},
  "sutra": {"q": 12, "h": 48, "fx": {"exame": 0.12}, "txt": "Meditação guiada: suas equipes entram 12% mais fortes no Exame Chunin e na Prova Jounin externa por 48 h."},
  "ouro_po": {"q": 12, "h": 0, "at": "ouro", "txt": "Vende o ouro ao banco do país: +2.400 ryō na hora."},
  "veia_dragao": {"q": 8, "h": 24, "fx": {"prod": 0.3}, "txt": "Chakra da terra nos campos: +30% em toda a produção por 24 h."},
  "agua_heroi": {"q": 8, "h": 12, "fx": {"pw": 0.12}, "txt": "Água do Herói: +12% de poder para os grupos que lutarem nas próximas 12 h."},
  "pedra_gelel": {"q": 8, "h": 0, "at": "cura", "txt": "Energia vital: todos os feridos da vila se curam na hora."},
  "osso_ancestral": {"q": 8, "h": 0, "at": "arvore", "txt": "Selo de ossos: a Árvore Divina perde 2 pontos."}
}'::jsonb $$;
create or replace function kv_brew(v uuid, p_fx text) returns numeric language sql stable set search_path to 'public' as $$
  select coalesce(sum((kv_brew_defs()->code->'fx'->>p_fx)::numeric), 0) from kv_brews where village_id = v and until > now() $$;
create or replace function kv_relic_sum(v uuid, p_fx text) returns numeric language sql stable set search_path to 'public' as $$
  select coalesce(sum((kv_relic_defs()->code->'fx'->>p_fx)::numeric), 0) + kv_brew(v, p_fx) from kv_relics where village_id = v and placed and lot is null $$;
create or replace function kv_gear(v uuid) returns numeric language sql stable set search_path to 'public' as $$ select 1 + least(0.3, kv_has(v, 'armas') * 0.005) + kv_brew(v, 'pw') $$;
select pg_temp.troca('kv_exam_step(integer)', $q$kv_power(z) * case when z.injured_until > now() then 0.7 else 1 end, round(kv_power(z))$q$, $q$kv_power(z) * case when z.injured_until > now() then 0.7 else 1 end * (1 + kv_brew(t.village_id, 'exame')), round(kv_power(z))$q$);
select pg_temp.troca('kv_duel_show(bigint[],integer,boolean,boolean)', $q$'pow', kv_power(jsonb_populate_record(null::kv_residents, to_jsonb(r)))$q$, $q$'pow', kv_power(jsonb_populate_record(null::kv_residents, to_jsonb(r))) * case when p_vname then 1 + kv_brew(r.village_id, 'exame') else 1 end$q$);

---------------------------------------------------------------- Árvore Divina: o sangue das batalhas entre ninjas a alimenta
create table if not exists kv_tree(season int primary key, blood numeric not null default 0, told int not null default 0);
alter table kv_tree enable row level security;
create or replace function kv_tree_now() returns numeric language sql stable set search_path to 'public' as $$ select coalesce((select blood from kv_tree where season = kv_cfg('temporada')), 0) $$;
create or replace function kv_tree_feed(p_q numeric) returns void language plpgsql set search_path to 'public' as $$
declare a numeric; b numeric; m int;
begin
  insert into kv_tree(season) values (kv_cfg('temporada')::int) on conflict do nothing;
  select blood into a from kv_tree where season = kv_cfg('temporada')::int for update;
  update kv_tree set blood = round(kv_clamp(blood + p_q, 0, 100), 2) where season = kv_cfg('temporada')::int returning blood, told into b, m;
  if floor(b / 25) > m then
    update kv_tree set told = floor(b / 25) where season = kv_cfg('temporada')::int;
    perform kv_feed_add('arvore', (array['As raízes da Árvore Divina brotaram. O sangue das guerras entre as vilas já passa por elas.', 'O tronco da Árvore Divina rasgou a terra. Obito já consegue ouvir o Dez-Caudas.', 'A flor da Árvore Divina apareceu no alto. Cada nova guerra deixa o vilão mais forte.', 'A flor da Árvore Divina se abriu. Madara Uchiha vai chegar à Grande Guerra com o poder dos Seis Caminhos.'])[floor(b / 25)::int]);
  end if;
end $$;

create or replace function kv_brew_use(p_item text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d jsonb := kv_brew_defs()->p_item; n int := 0; nm text;
begin
  if d is null then raise exception 'Esse recurso não tem uso na vila. Ele serve para a forja.'; end if;
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; nm := kv_item_defs()->p_item->>'name';
  if exists (select 1 from kv_brews where village_id = v.id and code = p_item and until > now()) then raise exception 'Esse efeito já está valendo. Espere acabar.'; end if;
  if d->>'at' = 'academia' and not exists (select 1 from kv_residents where village_id = v.id and status = 'morador' and role = 'ninja' and rank < 0 and student_since is not null) then raise exception 'Nenhum estudante na academia agora.'; end if;
  if d->>'at' = 'cura' and not exists (select 1 from kv_residents where village_id = v.id and status = 'morador' and injured_until > now()) then raise exception 'Ninguém está ferido agora.'; end if;
  if d->>'at' = 'arvore' and kv_tree_now() <= 0 then raise exception 'A Árvore Divina ainda não brotou.'; end if;
  perform kv_take(v.id, p_item, (d->>'q')::numeric);
  if (d->>'h')::int > 0 then insert into kv_brews values (v.id, p_item, now() + make_interval(hours => (d->>'h')::int)) on conflict (village_id, code) do update set until = excluded.until; end if;
  case d->>'at'
    when 'feridos' then update kv_residents set injured_until = greatest(now(), injured_until - interval '6 hours') where village_id = v.id and status = 'morador' and injured_until > now(); get diagnostics n = row_count;
    when 'academia' then update kv_residents set student_since = student_since - interval '12 hours' where village_id = v.id and status = 'morador' and role = 'ninja' and rank < 0 and student_since is not null; get diagnostics n = row_count;
    when 'cura' then update kv_residents set injured_until = null where village_id = v.id and status = 'morador' and injured_until > now(); get diagnostics n = row_count;
    when 'ouro' then n := kv_earn(v.id, 2400);
    when 'arvore' then perform kv_tree_feed(-2);
    else null; end case;
  perform kv_log_add(v.id, 'terra', format('A vila usou %s. %s', nm, d->>'txt'));
  return jsonb_build_object('n', n);
end $$;
create or replace function kv_brew_view() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin return jsonb_build_object('defs', kv_brew_defs(), 'on', (select coalesce(jsonb_object_agg(code, until), '{}') from kv_brews where village_id = v.id and until > now())); end $$;

---------------------------------------------------------------- apoio das partes seguintes
-- quem luta fora da vila: morre, se fere ou volta inteiro. p_die e p_hurt são chances de 0 a 1. Devolve [{id, name, fate}]
create or replace function kv_battle_fates(p_ids bigint[], v uuid, p_die numeric, p_hurt numeric, p_hours numeric, p_cause text, p_where text) returns jsonb language plpgsql set search_path to 'public' as $$
declare r kv_residents; o jsonb := '[]'; g numeric; f numeric;
begin
  for r in select * from kv_residents where id = any(p_ids) and village_id = v and status = 'morador' loop
    g := 1 - coalesce((r.gear->>'guarda')::numeric, 0); f := kv_frail(r) * g;
    if random() < p_die * f then
      if kv_selo_save(r, p_where) then o := o || jsonb_build_object('id', r.id, 'name', r.name, 'fate', 'ferido'); continue; end if;
      perform kv_lose_resident(r, 'morto', p_cause); perform kv_log_add(v, 'morte', format('%s morreu %s.', r.name, p_where));
      o := o || jsonb_build_object('id', r.id, 'name', r.name, 'fate', 'morto');
    elsif random() < p_hurt * f then
      update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + make_interval(secs => (p_hours * 3600)::int)) where id = r.id;
      o := o || jsonb_build_object('id', r.id, 'name', r.name, 'fate', 'ferido');
    else o := o || jsonb_build_object('id', r.id, 'name', r.name, 'fate', 'ileso'); end if;
  end loop;
  return o;
end $$;
create or replace function kv_fate_n(p jsonb, k text) returns int language sql immutable set search_path to 'public' as $$ select count(*)::int from jsonb_array_elements(coalesce(p, '[]')) x where x->>'fate' = k $$;

revoke all on function kv_relic_uses(), kv_brew(uuid,text), kv_tree_feed(numeric), kv_tree_now(), kv_battle_fates(bigint[],uuid,numeric,numeric,numeric,text,text) from public, anon, authenticated;
revoke all on function kv_brew_use(text), kv_brew_view() from public, anon; grant execute on function kv_brew_use(text), kv_brew_view() to authenticated;
