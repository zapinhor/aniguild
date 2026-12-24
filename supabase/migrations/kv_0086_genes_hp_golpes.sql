-- Genes (IV, 0 a 31) com herança, HP próprio de cada pessoa e lutas calculadas golpe a golpe: força nos golpes físicos (gastam stamina), poder nos jutsus (gastam chakra),
-- velocidade, efeitos reais e uma tabela de golpes de rank E a S que cada um aprende subindo de patente e treinando.
set local lock_timeout = '4s';
-- iv = [hp, atk, def, chakra, intel, speed, charisma]; nos atributos o gene já vem somado na coluna: +1 a cada 3 pontos (0 a 10)
alter table kv_residents add column if not exists iv int[];
alter table kv_exam_ninjas add column if not exists hp int;

create or replace function kv_gene_pct(iv int[]) returns int language sql immutable set search_path to 'public' as $$ select round(coalesce((select sum(x) from unnest(iv) x), 0) * 100.0 / 217)::int $$;

-- sorteio de quem chega de fora: 0 a 31 em cada um; personagens fortes têm um piso
create or replace function kv_genes_roll(p_tier int, p_legend boolean) returns int[] language sql volatile set search_path to 'public' as $$
  select array_agg(f + floor(random() * (32 - f))::int) from (select case when p_legend then 16 else least(15, coalesce(p_tier, 0) * 3) end f from generate_series(1, 7)) z $$;

-- filhos: 3 genes (até 6 nas linhagens puras) vêm do melhor dos dois pais; os outros ficam na média, com sorteio; parentes próximos perdem
create or replace function kv_genes_child(a int[], b int[], p_purity int, p_inb int) returns int[] language plpgsql volatile set search_path to 'public' as $$
declare o int[] := '{}'; melhores int[]; i int; x numeric;
begin
  a := coalesce(a, array_fill(15, array[7])); b := coalesce(b, array_fill(15, array[7]));
  melhores := array(select g from generate_series(1, 7) g order by random() limit 3 + kv_pure_stage(p_purity));
  for i in 1..7 loop
    x := case when i = any(melhores) then greatest(a[i], b[i]) else (a[i] + b[i]) / 2.0 + random() * 14 - 6 end;
    if random() < 0.04 then x := greatest(x, 28 + floor(random() * 4)); end if;
    o := o || greatest(0, least(31, round(x) - 2 * coalesce(p_inb, 0)))::int;
  end loop;
  return o;
end $$;

create or replace function kv_genes_set() returns trigger language plpgsql set search_path to 'public' as $$
declare v int[]; trocou boolean := false;
begin
  if tg_op = 'INSERT' then
    if new.iv is null then
      if new.father_id is not null and new.mother_id is not null then new.iv := kv_genes_child((select iv from kv_residents where id = new.mother_id), (select iv from kv_residents where id = new.father_id), new.purity, new.inbreeding);
      else new.iv := kv_genes_roll(new.tier, new.is_legend); end if;
    end if;
    v := array_fill(0, array[7]);
  else
    if new.char_id is not distinct from old.char_id then return new; end if;
    trocou := new.char_id is not null and exists (select 1 from kv_characters where id = new.char_id and attrs is not null);
    v := case when trocou then array_fill(0, array[7]) else coalesce(old.iv, array_fill(0, array[7])) end;
    new.iv := (select array_agg(greatest(x, y) order by o) from unnest(coalesce(old.iv, kv_genes_roll(0, false)), kv_genes_roll(new.tier, new.is_legend)) with ordinality z(x, y, o));
  end if;
  new.atk := new.atk + new.iv[2] / 3 - v[2] / 3; new.def := new.def + new.iv[3] / 3 - v[3] / 3; new.chakra := new.chakra + new.iv[4] / 3 - v[4] / 3;
  new.intel := new.intel + new.iv[5] / 3 - v[5] / 3; new.speed := new.speed + new.iv[6] / 3 - v[6] / 3; new.charisma := new.charisma + new.iv[7] / 3 - v[7] / 3;
  return new;
end $$;

-- treino acumulado (EV): academia e treino por patente; o Kage não treina por patente, então vale o nível dele
create or replace function kv_ev(r kv_residents) returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce(r.trained, 0) + coalesce(r.school, 0) + case when r.is_kage then 3 * (kv_kage_level(coalesce((select xp from kv_kage where resident_id = r.id), 0)) - 1) else 0 end $$;

-- HP: base, gene (até 62), resistência, treino acumulado (EV), patente e nível do personagem; lesmas e Kage vigoroso aguentam mais
create or replace function kv_hp(r kv_residents) returns int language sql stable security definer set search_path to 'public' as $$
  select round((50 + 2 * coalesce(r.iv[1], 15) + r.def * 1.2 + 2 * kv_ev(r) + 25 * greatest(0, coalesce(r.rank, 0)) + 15 * coalesce(r.tier, 0))
    * case when r.sage > 0 and r.sage_place = 'lesmas' then case r.sage when 2 then 1.1 else 1.05 end else 1 end
    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, 'vigor') else 1 end)::int $$;

-- fora da arena (guerra, emboscada, missão, expedição) quem tem mais HP morre e se fere menos; o sábio das lesmas, menos ainda
create or replace function kv_frail(r kv_residents) returns numeric language sql stable security definer set search_path to 'public' as $$
  select least(1.3, greatest(0.6, 250.0 / greatest(1, kv_hp(r)))) * case when r.sage > 0 and r.sage_place = 'lesmas' then 0.6 else 1 end $$;

-- quem já mora no jogo: sorteia (filhos herdam dos pais), soma nos atributos e acerta os retratos do treino, para o ganho não contar como treino
create temp table g0 on commit drop as select id, round(kv_power(r)) p from kv_residents r;
do $$ declare g int; mm record; begin
  alter table kv_residents disable trigger user;
  for g in select distinct generation from kv_residents order by 1 loop
    for mm in select k.id, k.tier, k.is_legend, k.purity, k.inbreeding, m.iv mi, d.iv di from kv_residents k left join kv_residents m on m.id = k.mother_id left join kv_residents d on d.id = k.father_id where k.generation = g and k.iv is null order by k.id loop
      update kv_residents set iv = case when mm.mi is not null and mm.di is not null then kv_genes_child(mm.mi, mm.di, mm.purity, mm.inbreeding) else kv_genes_roll(mm.tier, mm.is_legend) end where id = mm.id;
    end loop;
  end loop;
  update kv_residents set atk = atk + iv[2] / 3, def = def + iv[3] / 3, chakra = chakra + iv[4] / 3, intel = intel + iv[5] / 3, speed = speed + iv[6] / 3, charisma = charisma + iv[7] / 3;
  update kv_residents r set base = base || jsonb_build_object('p', (base->>'p')::numeric + round(kv_power(r)) - g0.p, 'a', jsonb_build_array((base->'a'->>0)::int + iv[2] / 3, (base->'a'->>1)::int + iv[3] / 3, (base->'a'->>2)::int + iv[4] / 3, (base->'a'->>3)::int + iv[6] / 3, (base->'a'->>4)::int + iv[5] / 3))
    from g0 where g0.id = r.id and jsonb_typeof(r.base->'a') = 'array';
  alter table kv_residents enable trigger user;
end $$;
create temp table g1 on commit drop as select g0.id::text k, round(kv_power(r)) - g0.p d from g0 join kv_residents r on r.id = g0.id;
update kv_teams t set since = (select jsonb_object_agg(e.key, case when g1.k is null or jsonb_typeof(e.value->'p') is distinct from 'number' then e.value else e.value || jsonb_build_object('p', (e.value->>'p')::numeric + g1.d) end) from jsonb_each(t.since) e left join g1 on g1.k = e.key)
  where jsonb_typeof(since) = 'object' and since <> '{}';
update kv_teams t set hist = (select jsonb_agg(h || jsonb_build_object('m', (select coalesce(jsonb_object_agg(e.key, case when g1.k is null or jsonb_typeof(e.value) <> 'number' then e.value else to_jsonb((e.value #>> '{}')::numeric + g1.d) end), '{}') from jsonb_each(h->'m') e left join g1 on g1.k = e.key)) order by o) from jsonb_array_elements(t.hist) with ordinality z(h, o))
  where jsonb_typeof(hist) = 'array' and hist <> '[]' and jsonb_typeof(hist->0->'m') = 'object';
drop trigger if exists kv_zy_genes on kv_residents;
create trigger kv_zy_genes before insert or update of char_id on kv_residents for each row execute function kv_genes_set();

-- efeito de cada golpe, pelo nome; os golpes básicos dos elementos não têm efeito
create or replace function kv_move_fx(m text) returns text language sql immutable set search_path to 'public' as $$
  select case
    when m = any(array['Bola de Fogo','Flor de Fênix de fogo','Dragão de Fogo','Pistola de Água','Prisão de Água','Dragão de Água','Lâmina de Vento','Vendaval de vento','Grande Rajada de Vento','Choque de Raio','Agulhas de Raio','Fera de Raio','Punho de Pedra','Muro de Terra','Dragão de Terra']) then null
    when s ~ 'modo sábio|kata dos sapos' then case when s ~ 'cobra|serpente' then 'cobras' when s ~ 'lesma' then 'lesmas' else 'sapos' end
    when s ~ 'chidori|raikiri|quebra-|quebra de|mil pássaros' then 'perfura'
    when s ~ 'palma mística|cura|katsuyu|regenera|recriação|força de cem|própria vida' then 'cura'
    when s ~ 'susanoo|muro|muralha|escudo|kamui|izanagi|rotação|kaiten|substitu|esferas? da verdade|armadura|rashomon|corpo de|proteção|barreira|casulo humano|cúpula|abrigo|carapaça|pele de|endurecimento|limbo|camuflagem|intangível|fortaleza|troca de dimensão' then 'escudo'
    when s ~ 'genjutsu|tsukuyomi|prisão|possessão|estrangulamento|mente|selo|teia|rede de|corrente seladora|correntes de chakra|correntes seladoras|caixão|kotoamatsukami|ilus|armadilha|fios|pântano|paralis|flauta|olhar|costura|cervo|campo de sombras|corda|véu|gelo|agarrão|caixa de|labirinto|mangekyou' then 'prende'
    when s ~ 'relâmpago|raio|trovão|trovoada|kirin|lâmina|espada|lança|agulha|presa|garra|flecha|broca|lariat|kunai|shuriken|osso|samehada|foice|cort(e|ante)|perfura|vácuo|mordida' then 'perfura'
    when s ~ 'fogo|amaterasu|chama|lava|explos|bomba|ardente|incinera|incêndio|veneno|ácid|inseto|abelha|vapor|argila|magma|vulcão|corrosiv' then 'queima'
    when s ~ 'rasen|bijuu|baryon|shinra|atração|meteoro|tensei|dragão|dragões|palmas|lótus|expansão|tanque|portão|portões|pavão|tigre|guy|invocação|gigante|madeira|golem|funeral|punho|soco|esmagador|tubar|deserto|serpente|tsunami|onda|cachoeira|avalanche|terremoto|tornado|tufão|furacão|sábia|dilúvio|jato|bala|lama|continente|montanha|rocha|oceano|marinho|noite|flamejante' then 'impacto'
    else 'golpe' end from (select lower(m) s) z $$;

-- golpes de rank E a S (0 a 5). grp: todos, el:<elemento>, cla:<clã> ou cla:~<estilo>, base (nome já existente, só para o rank). nv = patente + treino/100 em que se aprende (-1 = academia)
create table if not exists kv_jutsu (grp text not null, name text not null, rk int not null, nv numeric, tp text not null, kk boolean not null default false, primary key (grp, name));
create index if not exists kv_jutsu_name on kv_jutsu(name);
alter table kv_jutsu enable row level security;
revoke all on kv_jutsu from anon, authenticated;
insert into kv_jutsu(grp, name, rk, nv, tp, kk) values
  ('todos','Soco Direto',0,-1,'f',false), ('todos','Chute Alto da Folha',0,-0.9,'f',false), ('todos','Mil Anos de Dor',0,-0.7,'f',false), ('todos','Entrada Dinâmica',1,0,'f',false), ('todos','Furacão da Folha',1,0.03,'f',false), ('todos','Rasteira da Folha',1,0.1,'f',false), ('todos','Chuva de Kunais',1,0.2,'f',false), ('todos','Ascensão da Folha',1,0.35,'f',false), ('todos','Grande Furacão da Folha',2,0.6,'f',false), ('todos','Rajada de Leões',2,0.8,'f',false), ('todos','Shuriken Manipulada com fios',2,0.95,'f',false), ('todos','Sombra da Folha Dançante',2,1.1,'f',false), ('todos','Corte Silencioso: espada',3,1.3,'f',false), ('todos','Lótus Primária',3,1.6,'f',false), ('todos','Punho de Ferro da Folha',3,2,'f',false), ('todos','Chute do Calcanhar Celestial',3,2.3,'f',false), ('todos','Lótus Reversa',4,2.6,'f',false), ('todos','Dança da Lua Crescente: espada',4,2.9,'f',false), ('todos','Pavão da Manhã',4,3.2,'f',false), ('todos','Tigre do Meio-Dia',4,3.6,'f',false), ('todos','Punho dos Oito Portões',5,4.2,'f',false), ('todos','Substituição e contra-ataque',0,-1,'j',false), ('todos','Clones ilusórios',0,-0.8,'j',false), ('todos','Genjutsu da Visão do Inferno',1,0.15,'j',false), ('todos','Clone das Sombras',3,1.4,'j',false), ('todos','Paralisia Temporal: genjutsu',3,1.9,'j',false), ('todos','Clones das Sombras em Massa',4,2.8,'j',false), ('todos','Grande Explosão do Clone',4,3.4,'j',false),
  ('el:fogo','Brasas Rasteiras de fogo',1,0.05,'j',false), ('el:fogo','Chamas do Dragão: fogo',2,0.7,'j',false), ('el:fogo','Cinzas Ardentes de fogo',3,1.35,'j',false), ('el:fogo','Grande Dragão de Fogo',3,1.9,'j',false), ('el:fogo','Grande Destruição de Fogo',4,2.6,'j',false), ('el:fogo','Grande Aniquilação de Fogo',4,3.2,'j',false), ('el:fogo','Mar de Fogo Celeste',5,4,'j',false),
  ('el:água','Jato de Água',1,0.05,'j',false), ('el:água','Bala de Água',2,0.7,'j',false), ('el:água','Muralha de Água',3,1.35,'j',false), ('el:água','Presa de Água',3,1.9,'j',false), ('el:água','Grande Cachoeira de água',4,2.6,'j',false), ('el:água','Grande Onda de Água explosiva',4,3.2,'j',false), ('el:água','Dilúvio do Fim do Mundo: água',5,4,'j',false),
  ('el:vento','Sopro Cortante de vento',1,0.05,'j',false), ('el:vento','Palma do Vendaval: vento',2,0.7,'j',false), ('el:vento','Esferas de Vácuo de vento',3,1.35,'j',false), ('el:vento','Onda de Vácuo de vento',3,1.9,'j',false), ('el:vento','Grande Esfera de Vácuo de vento',4,2.6,'j',false), ('el:vento','Dança da Foice de Vento',4,3.2,'j',false), ('el:vento','Tempestade Cortante de vento',5,4,'j',false),
  ('el:raio','Faísca nas Mãos: raio',1,0.05,'j',false), ('el:raio','Onda de Raio',2,0.7,'j',false), ('el:raio','Escuridão Falsa: raio',3,1.35,'j',false), ('el:raio','Prisão dos Quatro Pilares: raio',3,1.9,'j',false), ('el:raio','Cão Relâmpago: raio',4,2.6,'j',false), ('el:raio','Dança dos Trovões',4,3.2,'j',false), ('el:raio','Trovão do Céu Aberto',5,4,'j',false),
  ('el:terra','Decapitação Subterrânea: terra',1,0.05,'j',false), ('el:terra','Onda de Terra',2,0.7,'j',false), ('el:terra','Rio de Lama: terra',3,1.35,'j',false), ('el:terra','Montanha-sanduíche de terra',3,1.9,'j',false), ('el:terra','Pântano do Submundo: terra',4,2.6,'j',false), ('el:terra','Golem de Rocha',4,3.2,'j',false), ('el:terra','Continente Partido: terra',5,4,'j',false),
  ('cla:Hyuuga','32 Palmas dos Oito Trigramas',2,0.5,'f',false), ('cla:Hyuuga','Rotação Celestial',3,1.4,'f',false), ('cla:Hyuuga','Palma de Vácuo dos Oito Trigramas',4,2.7,'j',false), ('cla:Hyuuga','Muralha da Palma de Vácuo',5,3.9,'j',false),
  ('cla:Nara','Agarrão da Sombra',2,0.5,'j',false), ('cla:Nara','Agulhas da Sombra',3,1.4,'j',false), ('cla:Nara','Campo de Sombras',4,2.7,'j',false), ('cla:Nara','Cervo Negro da Sombra',5,3.9,'j',false),
  ('cla:Uchiha','Flor de Fênix com shurikens de fogo',3,0.6,'j',true), ('cla:Uchiha','Prisão do Olhar: genjutsu Sharingan',3,1.4,'j',true), ('cla:Uchiha','Chamas Majestosas de fogo',4,2.7,'j',true), ('cla:Uchiha','Olhos do Fim: genjutsu Sharingan',5,3.9,'j',true),
  ('cla:Inuzuka','Presa Giratória',2,0.5,'f',false), ('cla:Inuzuka','Presa do Lobo',3,1.4,'f',false), ('cla:Inuzuka','Presa Giratória do Lobo',4,2.7,'f',false), ('cla:Inuzuka','Alcateia Infernal: garras',5,3.9,'f',false),
  ('cla:Akimichi','Expansão Parcial: punho',2,0.5,'f',false), ('cla:Akimichi','Palma Esmagadora',3,1.4,'f',false), ('cla:Akimichi','Bombardeio da Bala Borboleta',4,2.7,'f',false), ('cla:Akimichi','Titã Akimichi: punho gigante',5,3.9,'f',false),
  ('cla:Yamanaka','Leitura de Mente',2,0.5,'j',false), ('cla:Yamanaka','Troca Forçada de Mente',3,1.4,'j',false), ('cla:Yamanaka','Rede Sensorial da Mente',4,2.7,'j',false), ('cla:Yamanaka','Ruptura da Mente',5,3.9,'j',false),
  ('cla:Aburame','Esfera de Insetos',2,0.5,'j',false), ('cla:Aburame','Enxame Perfurante: insetos',3,1.4,'j',false), ('cla:Aburame','Mão de Insetos venenosos',4,2.7,'j',false), ('cla:Aburame','Praga Devoradora: insetos',5,3.9,'j',false),
  ('cla:Uzumaki','Corrente Perfurante de Chakra',2,0.5,'j',false), ('cla:Uzumaki','Barreira Uzumaki',3,1.4,'j',false), ('cla:Uzumaki','Selo Espiral',4,2.7,'j',false), ('cla:Uzumaki','Prisão Adamantina: correntes',5,3.9,'j',false),
  ('cla:Senju','Lança de Madeira',2,0.5,'j',true), ('cla:Senju','Casa de Madeira',3,1.4,'j',true), ('cla:Senju','Dragão de Madeira',4,2.7,'j',true), ('cla:Senju','Mil Mãos de Madeira',5,3.9,'j',true),
  ('cla:Kaguya','Dança do Salgueiro: osso',2,0.5,'f',true), ('cla:Kaguya','Dança do Lariço: osso',3,1.4,'f',true), ('cla:Kaguya','Broca de Osso',4,2.7,'f',true), ('cla:Kaguya','Floresta de Ossos',5,3.9,'f',true),
  ('cla:Yuki','Mil Agulhas Voadoras de Água',2,0.5,'j',true), ('cla:Yuki','Cúpula de Gelo',3,1.4,'j',true), ('cla:Yuki','Dragão de Gelo',4,2.7,'j',true), ('cla:Yuki','Era do Gelo',5,3.9,'j',true),
  ('cla:Hoozuki','Braços de Água',2,0.5,'j',false), ('cla:Hoozuki','Prisão do Corpo de Água',3,1.4,'j',false), ('cla:Hoozuki','Bombardeio de Pistolas de Água',4,2.7,'j',false), ('cla:Hoozuki','Monstro Marinho de água',5,3.9,'j',false),
  ('cla:Hoshigaki','Cinco Tubarões famintos',3,0.6,'j',false), ('cla:Hoshigaki','Pele de Tubarão',3,1.4,'j',false), ('cla:Hoshigaki','Mil Tubarões famintos',4,2.7,'j',false), ('cla:Hoshigaki','Mar da Prisão dos Tubarões: água',5,3.9,'j',false),
  ('cla:Momochi','Assassinato Silencioso na Névoa',2,0.5,'f',false), ('cla:Momochi','Corte da Decapitadora: espada',3,1.4,'f',false), ('cla:Momochi','Demônio da Névoa: espada',4,2.7,'f',false), ('cla:Momochi','Névoa de Sangue: espada',5,3.9,'f',false),
  ('cla:Hatake','Corte de Raio',2,0.5,'j',false), ('cla:Hatake','Invocação dos Cães Ninja',3,1.4,'j',false), ('cla:Hatake','Lâmina de Chakra Branco',4,2.7,'f',false), ('cla:Hatake','Presa Branca: corte de espada',5,3.9,'f',false),
  ('cla:Sarutobi','Queima das Cinzas: fogo',2,0.5,'j',false), ('cla:Sarutobi','Lâminas de Chakra de vento',3,1.4,'f',false), ('cla:Sarutobi','Invocação: Enma',4,2.7,'j',false), ('cla:Sarutobi','Selo do Terceiro: Ceifador',5,3.9,'j',false),
  ('cla:Kamizuru','Ferrão da Abelha Gigante',2,0.5,'j',false), ('cla:Kamizuru','Prisão de Mel: abelhas',3,1.4,'j',false), ('cla:Kamizuru','Colmeia Blindada: insetos',4,2.7,'j',false), ('cla:Kamizuru','Rainha Dourada: abelhas',5,3.9,'j',false),
  ('cla:Fuuma','Moinho da Sombra: shuriken',2,0.5,'f',false), ('cla:Fuuma','Tempestade de Shurikens Fuma',3,1.4,'f',false), ('cla:Fuuma','Corte das Quatro Lâminas',4,2.7,'f',false), ('cla:Fuuma','Ciclone de Lâminas',5,3.9,'f',false),
  ('cla:Kazekage','Shuriken de Areia',2,0.5,'j',false), ('cla:Kazekage','Prisão de Areia',3,1.4,'j',false), ('cla:Kazekage','Grande Funeral do Deserto',4,2.7,'j',false), ('cla:Kazekage','Tsunami de Areia',5,3.9,'j',false),
  ('cla:Família do Tsuchikage','Punho de Rocha',2,0.5,'f',false), ('cla:Família do Tsuchikage','Clone de Rocha',3,1.4,'j',false), ('cla:Família do Tsuchikage','Rocha Pesada: terra',4,2.7,'j',false), ('cla:Família do Tsuchikage','Liberação de Poeira: Desintegração',5,3.9,'j',false),
  ('cla:Yotsuki','Cotovelada de Raio',2,0.5,'f',false), ('cla:Yotsuki','Lariat',3,1.4,'f',false), ('cla:Yotsuki','Chute Guilhotina de Raio',4,2.7,'f',false), ('cla:Yotsuki','Armadura de Raio',5,3.9,'j',false),
  ('cla:Might','Chute Relâmpago da Folha',2,0.5,'f',false), ('cla:Might','Oito Portões Internos',3,1.4,'f',false), ('cla:Might','Asas do Pavão',4,2.7,'f',false), ('cla:Might','Guy da Noite',5,4.4,'f',false),
  ('cla:Clã de Juugo','Machado do Braço',2,0.5,'f',false), ('cla:Clã de Juugo','Punho de Pistão',3,1.4,'f',false), ('cla:Clã de Juugo','Canhões de Pistão explosivos',4,2.7,'j',false), ('cla:Clã de Juugo','Fera Sábia: esmagador',5,3.9,'f',false),
  ('cla:Terumi','Lava: Cal Viva',2,0.5,'j',false), ('cla:Terumi','Armadura de Vapor',3,1.4,'j',false), ('cla:Terumi','Lava: Monstro Derretido',4,2.7,'j',false), ('cla:Terumi','Névoa Corrosiva: vapor',5,3.9,'j',false),
  ('cla:Chinoike','Prisão de Sangue',2,0.5,'j',false), ('cla:Chinoike','Agulhas de Sangue',3,1.4,'j',false), ('cla:Chinoike','Lago de Sangue Fervente',4,2.7,'j',false), ('cla:Chinoike','Ilusão Escarlate: genjutsu',5,3.9,'j',false),
  ('cla:Kurama','Genjutsu da névoa',2,0.5,'j',false), ('cla:Kurama','Tela do Pesadelo: genjutsu',3,1.4,'j',false), ('cla:Kurama','Genjutsu que vira realidade',4,2.7,'j',false), ('cla:Kurama','Mundo Pintado: genjutsu',5,3.9,'j',false),
  ('cla:Shirogane','Marionete: Agulhas do Braço',2,0.5,'j',false), ('cla:Shirogane','Prisão da Marionete',3,1.4,'j',false), ('cla:Shirogane','Dez Marionetes de Chikamatsu',4,2.7,'j',false), ('cla:Shirogane','Cem Marionetes Vermelhas',5,3.9,'j',false),
  ('cla:Ootsutsuki','Braços de Chakra',2,0.5,'j',false), ('cla:Ootsutsuki','Osso Assassino de Cinzas',3,1.4,'j',false), ('cla:Ootsutsuki','Jardim da Deusa: madeira',4,2.7,'j',false), ('cla:Ootsutsuki','Verdade em Expansão',5,3.9,'j',false),
  ('cla:~espada','Saque Rápido: espada',2,0.5,'f',false), ('cla:~espada','Corte Cruzado: espada',3,1.4,'f',false), ('cla:~espada','Dança das Oito Espadas',4,2.7,'f',false), ('cla:~espada','Corte que Parte o Céu: espada',5,3.9,'f',false),
  ('cla:~punho','Quebra-guarda: punho',2,0.5,'f',false), ('cla:~punho','Sequência de Cem Golpes',3,1.4,'f',false), ('cla:~punho','Punho que Racha a Terra',4,2.7,'f',false), ('cla:~punho','Punho do Ancestral',5,3.9,'f',false),
  ('cla:~fera','Mordida Feroz',2,0.5,'f',false), ('cla:~fera','Garras Ferozes',3,1.4,'f',false), ('cla:~fera','Bote do Predador: garras',4,2.7,'f',false), ('cla:~fera','Rei das Feras',5,3.9,'f',false),
  ('cla:~mente','Sussurro na Mente',2,0.5,'j',false), ('cla:~mente','Paralisia da Mente',3,1.4,'j',false), ('cla:~mente','Labirinto da Mente',4,2.7,'j',false), ('cla:~mente','Mente em Pedaços',5,3.9,'j',false),
  ('cla:~selo','Selo de Bloqueio',2,0.5,'j',false), ('cla:~selo','Barreira de Selos',3,1.4,'j',false), ('cla:~selo','Prisão de Letras: selo',4,2.7,'j',false), ('cla:~selo','Selo do Juízo Final',5,3.9,'j',false),
  ('cla:~genjutsu','Genjutsu das Pétalas',2,0.5,'j',false), ('cla:~genjutsu','Genjutsu do Falso Cenário',3,1.4,'j',false), ('cla:~genjutsu','Genjutsu do Desabamento',4,2.7,'j',false), ('cla:~genjutsu','Genjutsu da Noite Eterna',5,3.9,'j',false),
  ('cla:~sombra','Véu de Escuridão: sombra',2,0.5,'j',false), ('cla:~sombra','Corda da Sombra',3,1.4,'j',false), ('cla:~sombra','Lâminas do Eclipse',4,2.7,'j',false), ('cla:~sombra','Noite Sem Lua: sombra',5,3.9,'j',false),
  ('cla:~insetos','Nuvem de insetos',2,0.5,'j',false), ('cla:~insetos','Carapaça de insetos',3,1.4,'j',false), ('cla:~insetos','Tempestade de insetos',4,2.7,'j',false), ('cla:~insetos','Rainha Ancestral: insetos',5,3.9,'j',false),
  ('cla:~madeira','Cipós Prendedores: madeira',2,0.5,'j',false), ('cla:~madeira','Escudo de Madeira',3,1.4,'j',false), ('cla:~madeira','Esporos de Madeira',4,2.7,'j',false), ('cla:~madeira','Árvore do Mundo: madeira',5,3.9,'j',false),
  ('cla:~fogo','Roda de Fogo',2,0.5,'j',false), ('cla:~fogo','Lança de Chamas',3,1.4,'j',false), ('cla:~fogo','Fênix Flamejante',4,2.7,'j',false), ('cla:~fogo','Sol Poente: fogo',5,3.9,'j',false),
  ('cla:~água','Lâmina de Água',2,0.5,'j',false), ('cla:~água','Coral de Água',3,1.4,'j',false), ('cla:~água','Serpente dos Mares: água',4,2.7,'j',false), ('cla:~água','Abismo do Oceano: água',5,3.9,'j',false),
  ('cla:~vento','Garra de Vento',2,0.5,'j',false), ('cla:~vento','Muralha de Vento',3,1.4,'j',false), ('cla:~vento','Mil Lâminas de Vento',4,2.7,'j',false), ('cla:~vento','Olho do Furacão: vento',5,3.9,'j',false),
  ('cla:~raio','Lança de Raio',2,0.5,'j',false), ('cla:~raio','Prisão de Raio',3,1.4,'j',false), ('cla:~raio','Tigre do Trovão: raio',4,2.7,'j',false), ('cla:~raio','Juízo do Trovão: raio',5,3.9,'j',false),
  ('cla:~terra','Pilares de Rocha',2,0.5,'j',false), ('cla:~terra','Escudo de Rocha',3,1.4,'j',false), ('cla:~terra','Avalanche de Rochas',4,2.7,'j',false), ('cla:~terra','Queda da Montanha: rocha',5,3.9,'j',false),
  ('base','Bola de Fogo',2,null,'j',false), ('base','Flor de Fênix de fogo',2,null,'j',false), ('base','Dragão de Fogo',3,null,'j',false), ('base','Pistola de Água',1,null,'j',false), ('base','Prisão de Água',2,null,'j',false), ('base','Dragão de Água',3,null,'j',false), ('base','Lâmina de Vento',1,null,'j',false), ('base','Vendaval de vento',2,null,'j',false), ('base','Grande Rajada de Vento',3,null,'j',false), ('base','Choque de Raio',1,null,'j',false), ('base','Agulhas de Raio',2,null,'j',false), ('base','Fera de Raio',3,null,'j',false), ('base','Punho de Pedra',1,null,'j',false), ('base','Muro de Terra',2,null,'j',false), ('base','Dragão de Terra',3,null,'j',false), ('base','Rajada de socos',0,null,'f',false), ('base','Chute giratório',0,null,'f',false), ('base','Gancho de baixo para cima',0,null,'f',false), ('base','Ataque pelas costas',0,null,'f',false), ('base','Kunai com papel-bomba',0,null,'f',false), ('base','Chuva de shurikens',0,null,'f',false)
on conflict (grp, name) do update set rk = excluded.rk, nv = excluded.nv, tp = excluded.tp, kk = excluded.kk;

-- quanto a pessoa já pode aprender: patente + treino da patente; o Kage usa o nível dele (5 = jounin, 12 = elite, 20 = sannin)
create or replace function kv_learn(r kv_residents) returns numeric language sql stable security definer set search_path to 'public' as $$
  select greatest(coalesce(r.rank, 0) + least(100, greatest(0, coalesce(r.form, 0))) / 100.0,
    case when r.is_kage then (select case when l < 5 then 1 + (l - 1) / 4.0 when l < 12 then 2 + (l - 5) / 7.0 when l < 20 then 3 + (l - 12) / 8.0 else 4 + (l - 20) / 10.0 end from (select kv_kage_level(coalesce((select xp from kv_kage where resident_id = r.id), 0)) l) z) end) $$;

-- clã sem lista própria (inclusive os que nascem no jogo) usa a do estilo dele, tirado do nome dos golpes
create or replace function kv_clan_style(p_clan int) returns text language sql stable security definer set search_path to 'public' as $$
  select case when exists (select 1 from kv_jutsu where grp = 'cla:' || c.name) then 'cla:' || c.name
    when s ~ 'espada|lâmina' then 'cla:~espada' when s ~ 'inseto|abelha|quitina' then 'cla:~insetos' when s ~ 'selo|selador' then 'cla:~selo' when s ~ 'genjutsu|ilus' then 'cla:~genjutsu' when s ~ 'mente|pensamento' then 'cla:~mente'
    when s ~ 'madeira|raiz' then 'cla:~madeira' when s ~ 'garra|\mfera|lobo|tigre' then 'cla:~fera' when s ~ 'raio|trov' then 'cla:~raio' when s ~ 'fogo|chama|magma|lava|calor|brasa' then 'cla:~fogo'
    when s ~ 'água|maré|vapor|névoa' then 'cla:~água' when s ~ 'vento|vendaval' then 'cla:~vento' when s ~ 'sombra|noite|negr' then 'cla:~sombra' when s ~ 'terra|rocha|montanha' then 'cla:~terra' else 'cla:~punho' end
  from (select name, lower(coalesce(kekkei, '') || ' ' || coalesce(array_to_string(moves, ' '), '')) s from kv_clans where id = p_clan) c $$;

-- rank e tipo de qualquer golpe; os dos personagens que não estão na tabela saem do nome
create or replace function kv_move_info(m text, out rk int, out tp text) language sql stable security definer set search_path to 'public' as $$
  select coalesce(j.rk, case
      when s ~ 'mil anos|substitu|sexy|bronca|cabeçada|rajada de socos|ataque pelas costas' then 0
      when s ~ 'amaterasu|tsukuyomi|susanoo|kirin|rasenshuriken|edo tensei|trovão voador|shinra|chibaku|kamui|izanagi|kotoamatsukami|baryon|bijuu dama|esferas? da verdade|limbo|guy da noite|elefante do|seis caminhos|todas as coisas|toda a criação|liberação de poeira|suprema|raikiri|ceifador|indra|ameno|mil mãos|mundo das árvores|cem marionetes|dimensão|estátua das mil' then 5
      when s ~ 'rasengan|chidori|lótus reversa|pavão|tigre do meio|portões|em massa|katsuyu|cachoeira|golem|aniquilação|modo sábio|kata dos sapos|mil |cem |asura|ashura|mangekyou|meteoro|rei |gamabunta|c3|funeral|mística|completo|celestial|da fera ancestral|do fundador|devorador|domínio' then 4
      when s ~ 'dragão|dragões|lótus|prisão|presa|palmas|invocação|marionete|clones das sombras|selo|rotação|corrente|corte relâmpago|lariat|dança|duas cabeças|três cabeças|estrangulamento|grande|dupl|lava|gelo|osso|madeira' then 3
      when s ~ 'kunai|shuriken|chute|soco|armadilha|camuflagem|fumaça|golpe|clone' then 1 else 2 end),
    coalesce(j.tp, case when s !~ 'fogo|água|raio|vento|chakra|mística|vácuo|lava|gelo|areia|terra|genjutsu|clone|invocação|selo|mente|sombra|inseto|abelha|trovão voador|chidori|bijuu|asura|marionete|liberação|susanoo|chama|argila|papel|barreira|muralha|escudo|cabelo'
      and s ~ 'soco|chute|punho|palmas|lótus|furacão d|pavão d|tigre|elefante|guy|presa|garra|tanque|expansão|cabeçada|cotovel|lariat|corte|espada|lâmina|kunai|shuriken|agulha|foice|bastão|golpe|osso|portões|dança|lobo|fera|machado|martelo|ataque pelas costas|mordida|esmaga|rasteira|investida|flecha' then 'f' else 'j' end)
  from (select lower(m) s) z left join lateral (select k.rk, k.tp from kv_jutsu k where k.name = m limit 1) j on true $$;

-- a luta inteira. Golpe físico usa a força (ataque) e gasta stamina; jutsu usa o poder e gasta chakra; quanto maior o rank, mais dano e mais custo. Vida, chakra e stamina voltam em %.
-- {"w": 1|2, "r": quão apertada foi (0,1 a 0,97), "h": [[segundo, lado, dano %, vida 1 %, vida 2 %, golpe, efeito, chakra % de quem bateu, stamina % de quem bateu, rank], ...]}
create or replace function kv_fight(x kv_exam_ninjas, y kv_exam_ninjas, p_secs numeric) returns jsonb language plpgsql volatile security definer set search_path to 'public' as $$
declare n0 numeric := least(11, greatest(5, p_secs / 5)); q kv_exam_ninjas; mx numeric[] := '{}'; hp numeric[]; pw numeric[] := '{}'; fo numeric[] := '{}'; sp numeric[] := '{}'; it numeric[] := '{}'; cx numeric[] := '{}'; sx numeric[] := '{}'; ck numeric[]; st numeric[]; sg text[] := array['', '']; bz numeric;
  nm1 text[]; rk1 int[]; tp1 text[]; fx1 text[]; nm2 text[]; rk2 int[]; tp2 text[]; fx2 text[]; nm text[]; rk int[]; tp text[]; fx text[]; custo int[] := array[12, 20, 30, 42, 56, 74]; forca numeric[] := array[0.72, 0.88, 1.05, 1.2, 1.38, 1.6];
  forma numeric[]; queima int[] := array[0, 0]; preso int[] := array[0, 0]; imune boolean[] := array[false, false]; escudo numeric[] := array[1, 1]; curas int[] := array[0, 0]; seguidas int := 0; ult int := 0; px numeric; ref numeric; k numeric; i int := 0; j int; s int; o int; d numeric; m text; f text; e text; t text; g int; best numeric; w numeric; ev jsonb := '[]';
begin
  for i in 1..2 loop
    if i = 1 then q := x; else q := y; end if;
    mx := mx || greatest(40, coalesce(q.hp, 100 + coalesce(q.def, 50)))::numeric; pw := pw || greatest(1, q.pow + coalesce(q.intel, 0) * 0.5)::numeric; sp := sp || greatest(5, coalesce(q.speed, 40))::numeric; it := it || coalesce(q.intel, 0)::numeric;
    -- força: o mesmo poder, puxado para cima ou para baixo pelo ataque comparado aos outros atributos
    bz := greatest(20, coalesce(q.atk, 40) * 2 + coalesce(q.def, 40) + coalesce(q.chakra, 40) + coalesce(q.speed, 40)); fo := fo || (pw[i] * least(1.8, greatest(0.5, 5.0 * coalesce(q.atk, 40) / bz)))::numeric;
    cx := cx || (10 + coalesce(q.chakra, 40))::numeric; sx := sx || (10 + (coalesce(q.atk, 40) + coalesce(q.def, 40) + coalesce(q.speed, 40)) / 3.0)::numeric;
    select array_agg(z), array_agg(v.rk), array_agg(v.tp), array_agg(coalesce(kv_move_fx(z), '')) into nm, rk, tp, fx from unnest(coalesce(q.moves, '{}') || array['Rajada de socos', 'Chute giratório', 'Kunai com papel-bomba', 'Clones ilusórios']) z, kv_move_info(z) v;
    if i = 1 then nm1 := nm; rk1 := rk; tp1 := tp; fx1 := fx; else nm2 := nm; rk2 := rk; tp2 := tp; fx2 := fx; end if;
    sg[i] := coalesce((select z from unnest(fx) z where z in ('sapos', 'cobras', 'lesmas') limit 1), ''); if sg[i] = 'cobras' then sp[i] := sp[i] * 1.1; end if;
  end loop;
  hp := mx; ck := cx; st := sx; ref := sqrt(mx[1] * mx[2]); k := 1.5 / n0; i := 0;
  -- inspiração do dia: a zebra existe
  forma := array[exp((random() + random() - 1) * 0.8), exp((random() + random() - 1) * 0.8)];
  px := least(0.56, greatest(0.44, 0.5 + 0.09 * ln(sp[1] / sp[2])));
  loop
    i := i + 1;
    -- o mais rápido costuma abrir a luta e age mais vezes; ninguém age 3 vezes seguidas
    if i = 1 then s := case when sp[1] * (0.8 + random() * 0.4) >= sp[2] * (0.8 + random() * 0.4) then 1 else 2 end;
    elsif preso[1] > 0 then s := 2; preso[1] := 0; elsif preso[2] > 0 then s := 1; preso[2] := 0;
    elsif seguidas >= 2 then s := 3 - ult; else s := case when random() < px then 1 else 2 end; end if;
    seguidas := case when s = ult then seguidas + 1 else 1 end; ult := s; o := 3 - s; imune[s] := false;
    if queima[s] > 0 then hp[s] := greatest(1, hp[s] - mx[s] * 0.03); queima[s] := queima[s] - 1; end if;
    if sg[s] = 'lesmas' then hp[s] := least(mx[s], hp[s] + mx[s] * 0.006); end if;
    if s = 1 then nm := nm1; rk := rk1; tp := tp1; fx := fx1; else nm := nm2; rk := rk2; tp := tp2; fx := fx2; end if;
    -- físico ou jutsu: cada um puxa para o que faz melhor; dentro do tipo, entre os que ainda dá para pagar, os de rank maior saem mais
    t := case when random() < least(0.8, greatest(0.2, 0.5 + 0.7 * ln(fo[s] / pw[s]) + 0.45 * (st[s] / sx[s] - ck[s] / cx[s]) + 0.2 * ln(sx[s] / cx[s]))) then 'f' else 'j' end; g := 0;
    for z in 1..2 loop
      best := 0;
      for j in 1..cardinality(nm) loop
        if tp[j] = t and custo[rk[j] + 1] <= (case t when 'f' then st[s] else ck[s] end) and not (fx[j] in ('cura', 'lesmas') and (curas[s] >= 2 or hp[s] > mx[s] * 0.85)) then
          w := random() ^ (1.0 / (0.4 + rk[j] + case when fx[j] in ('sapos', 'cobras', 'lesmas') then 4 else 0 end)); if w > best then best := w; g := j; end if;
        end if;
      end loop;
      exit when g > 0; t := case t when 'f' then 'j' else 'f' end;
    end loop;
    e := null; f := null;
    if g = 0 then
      -- sem chakra e sem stamina: bate cansado e recupera um pouco
      m := 'Golpe cansado'; e := 'cansado'; d := 0.55; g := 0; st[s] := least(sx[s], st[s] + sx[s] * 0.2); ck[s] := least(cx[s], ck[s] + cx[s] * 0.2); t := 'f';
    else
      m := nm[g]; f := nullif(fx[g], ''); d := forca[rk[g] + 1];
      if t = 'f' then st[s] := st[s] - custo[rk[g] + 1]; ck[s] := least(cx[s], ck[s] + 4); else ck[s] := ck[s] - custo[rk[g] + 1]; st[s] := least(sx[s], st[s] + 4); end if;
      d := d * case f when 'sapos' then 1.25 when 'impacto' then 1.12 when 'perfura' then 1.04 when 'golpe' then 1.04 when 'cobras' then 0.72 when 'queima' then 0.95 when 'escudo' then 0.88 when 'prende' then 0.7 when 'cura' then 0.65 when 'lesmas' then 0.62 else 1.05 end * case t when 'j' then 1.06 else 1 end;
    end if;
    d := d * k * ref * forma[s] / sqrt(forma[1] * forma[2]) * power(case t when 'f' then fo[s] else pw[s] end / pw[o], 0.34) * (0.72 + random() * 0.56) * case when sg[s] = 'sapos' then 1.05 else 1 end * case when i > n0 * 1.5 then 1 + 0.12 * (i - n0 * 1.5) else 1 end;
    if e is null and random() < 0.03 + it[s] / 2000.0 then d := d * 1.45; e := 'critico'; end if;
    -- esquiva: depende de quem é mais rápido; golpe que perfura ou prende não dá para desviar
    if coalesce(f, '') not in ('perfura', 'prende', 'cobras') and random() < least(0.14, greatest(0.04, 0.08 + 0.05 * ln(sp[o] / sp[s]))) then
      d := 0; e := 'esquiva';
    else
      if coalesce(f, '') not in ('perfura', 'cobras') then d := d * escudo[o]; end if; escudo[o] := 1;
      hp[o] := greatest(0, hp[o] - d);
      if hp[o] > 0 then
        if f = 'queima' then queima[o] := 2; elsif f in ('prende', 'cobras') and not imune[o] then preso[o] := 1; imune[o] := true; elsif f = 'escudo' then escudo[s] := 0.6;
        elsif f in ('cura', 'lesmas') then hp[s] := least(mx[s], hp[s] + mx[s] * 0.1); curas[s] := curas[s] + 1; end if;
      end if;
    end if;
    ev := ev || jsonb_build_array(jsonb_build_array(i, s, d, hp[1], hp[2], m, coalesce(e, f), round(ck[s] * 20 / cx[s]) * 5, round(st[s] * 20 / sx[s]) * 5, case when g > 0 then substr('EDCBAS', rk[g] + 1, 1) end));
    exit when hp[o] <= 0;
  end loop;
  return jsonb_build_object('w', s, 'r', round(least(0.97, greatest(0.1, 1.06 - hp[s] / mx[s])), 3), 'h', (select jsonb_agg(jsonb_build_array(round((0.1 + 0.86 * (h->>0)::numeric / i) * p_secs), h->1, round((h->>2)::numeric * 100 / mx[3 - (h->>1)::int], 1), case when (h->>3)::numeric > 0 then greatest(0.1, round((h->>3)::numeric * 100 / mx[1], 1)) else 0 end, case when (h->>4)::numeric > 0 then greatest(0.1, round((h->>4)::numeric * 100 / mx[2], 1)) else 0 end, h->5, h->6, h->7, h->8, h->9) order by z) from jsonb_array_elements(ev) with ordinality q(h, z)));
end $$;

-- o que entra na luta: tudo que a pessoa já tinha (próprios, clã, elemento) e os melhores aprendidos: 5 físicos e 6 jutsus
create or replace function kv_moves(r kv_residents) returns text[] language sql stable security definer set search_path to 'public' as $$
  select array(select n from (select x->>'n' n, x ? 'nv' ap, (x->>'rk')::int rk, row_number() over (partition by x ? 'nv', x->>'tp' order by (x->>'rk')::int desc, (x->>'nv')::numeric desc) p, x->>'tp' tp from jsonb_array_elements(kv_kit(r)->'jutsus') x) z where not ap or p <= case tp when 'f' then 5 else 6 end) $$;

revoke all on function kv_gene_pct(int[]), kv_genes_roll(int, boolean), kv_genes_child(int[], int[], int, int), kv_genes_set(), kv_hp(kv_residents), kv_frail(kv_residents), kv_move_fx(text), kv_fight(kv_exam_ninjas, kv_exam_ninjas, numeric), kv_ev(kv_residents), kv_learn(kv_residents), kv_clan_style(int), kv_move_info(text), kv_moves(kv_residents) from public, anon, authenticated;

do $do$
declare p record; d text;
begin
  for p in select * from (values
    -- nascimento: a média dos pais vale sem o gene deles, que já é herdado à parte
    ('kv_birth', $a$into pa, ma using mom, dad;$a$, $b$into pa, ma using mom, dad; pa := pa - coalesce(mom.iv[i + 1], 0) / 3; ma := ma - coalesce(dad.iv[i + 1], 0) / 3;$b$),
    ('kv_birth', $a$case when 'prodigio' = any(tr) then ' Um prodígio!' else '' end));$a$, $b$case when 'prodigio' = any(tr) then ' Um prodígio!' else '' end) || format(' Genes: %s%%.', (select kv_gene_pct(iv) from kv_residents where id = rid)));$b$),
    -- o teto do treino sobe com o gene
    ('kv_form_add', $a$atk = least(greatest(t.cap, atk), atk + g), def = least(greatest(t.cap, def), def + g), chakra = least(greatest(t.cap, chakra), chakra + g), speed = least(greatest(t.cap, speed), speed + g), intel = least(greatest(t.cap, intel), intel + g)$a$,
      $b$atk = least(greatest(t.cap + r.iv[2] / 3, atk), atk + g), def = least(greatest(t.cap + r.iv[3] / 3, def), def + g), chakra = least(greatest(t.cap + r.iv[4] / 3, chakra), chakra + g), speed = least(greatest(t.cap + r.iv[6] / 3, speed), speed + g), intel = least(greatest(t.cap + r.iv[5] / 3, intel), intel + g)$b$),
    ('kv_score_gain', $a$atk = least(greatest(c.cap, atk), atk + z.b), def = least(greatest(c.cap, def), def + z.b), chakra = least(greatest(c.cap, chakra), chakra + z.b), speed = least(greatest(c.cap, speed), speed + z.b), intel = least(greatest(c.cap, intel), intel + z.b)$a$,
      $b$atk = least(greatest(c.cap + r.iv[2] / 3, atk), atk + z.b), def = least(greatest(c.cap + r.iv[3] / 3, def), def + z.b), chakra = least(greatest(c.cap + r.iv[4] / 3, chakra), chakra + z.b), speed = least(greatest(c.cap + r.iv[6] / 3, speed), speed + z.b), intel = least(greatest(c.cap + r.iv[5] / 3, intel), intel + z.b)$b$),
    ('kv_graduate_in', $a$atk = least(greatest(kv_pure_cap(purity), atk)$a$, $b$atk = least(greatest(kv_pure_cap(purity) + iv[2] / 3, atk)$b$), ('kv_graduate_in', $a$def = least(greatest(kv_pure_cap(purity), def)$a$, $b$def = least(greatest(kv_pure_cap(purity) + iv[3] / 3, def)$b$),
    ('kv_graduate_in', $a$chakra = least(greatest(kv_pure_cap(purity), chakra)$a$, $b$chakra = least(greatest(kv_pure_cap(purity) + iv[4] / 3, chakra)$b$), ('kv_graduate_in', $a$speed = least(greatest(kv_pure_cap(purity), speed)$a$, $b$speed = least(greatest(kv_pure_cap(purity) + iv[6] / 3, speed)$b$),
    ('kv_graduate_in', $a$intel = least(greatest(kv_pure_cap(purity), intel)$a$, $b$intel = least(greatest(kv_pure_cap(purity) + iv[5] / 3, intel)$b$),
    -- o que as telas recebem
    ('kv_state', $a$'power', round(kv_power(r)), 'prep'$a$, $b$'power', round(kv_power(r)), 'hp', kv_hp(r), 'prep'$b$),
    ('kv_resident', $a$'power', round(kv_power(r)), 'kit'$a$, $b$'power', round(kv_power(r)), 'hp', kv_hp(r), 'kit'$b$),
    ('kv_card', $a$'power', round(kv_power(r)),$a$, $b$'power', round(kv_power(r)), 'hp', kv_hp(r), 'iv', r.iv,$b$),
    ('kv_proposal_view', $a$'power', round(kv_power(x)),$a$, $b$'power', round(kv_power(x)), 'hp', kv_hp(x), 'iv', x.iv,$b$),
    ('kv_exam_json', $a$'power', round(kv_power(r)), 'kekkei'$a$, $b$'power', round(kv_power(r)), 'hp', kv_hp(r), 'kekkei'$b$),
    ('kv_worth', $a$greatest(0, coalesce(r.purity, 0) - 50) * 20)$a$, $b$greatest(0, coalesce(r.purity, 0) - 50) * 20 + greatest(0, kv_gene_pct(r.iv) - 50) * 20)$b$),
    ('kv_kit', $a$k int := greatest(0, least(2, r.rank));$a$, $b$k int := greatest(0, least(2, r.rank)); lv numeric := kv_learn(r); prox jsonb; tem text[];$b$),
    ('kv_kit', $a$return jsonb_build_object('elements', to_jsonb(case when cardinality(c.elements) > 0 then c.elements else el end), 'jutsus', js);$a$, $b$el := case when cardinality(c.elements) > 0 then c.elements else el end; tem := array(select j->>'n' from jsonb_array_elements(js) j);
  js := (select coalesce(jsonb_agg(j || jsonb_build_object('fx', kv_move_fx(j->>'n'), 'rk', v.rk, 'tp', v.tp) order by o), '[]') from jsonb_array_elements(js) with ordinality z(j, o), kv_move_info(j->>'n') v);
  with g as (select distinct on (name) * from kv_jutsu where nv is not null and name <> all(tem) and (not kk or r.kekkei is not null)
      and (grp = 'todos' or grp = 'el:' || el[1] or (grp = 'el:' || el[2] and nv >= 1.3) or grp = kv_clan_style(r.clan_id)) order by name, grp)
  select js || coalesce(jsonb_agg(jsonb_build_object('n', name, 'fx', kv_move_fx(name), 'rk', rk, 'tp', tp, 'nv', nv) || case when grp like 'cla:%' then '{"own":true}'::jsonb else '{}' end order by nv, name) filter (where nv <= lv), '[]'),
    (select coalesce(jsonb_agg(jsonb_build_object('n', p.name, 'rk', p.rk, 'tp', p.tp, 'nv', p.nv, 'own', p.grp like 'cla:%') order by p.nv, p.name), '[]') from (select * from g where nv > lv order by nv, name limit 5) p) into js, prox from g;
  return jsonb_build_object('elements', to_jsonb(el), 'jutsus', js, 'next', prox, 'lv', round(lv, 2));$b$),
    ('kv_evo_add', $a$'k0', b.v->'k', 'k1', r.rank)$a$, $b$'k0', b.v->'k', 'k1', r.rank, 'mv', case when r.rank + r.form / 100.0 > (b.v->>'k')::int + (b.v->>'f')::numeric / 100 then (select jsonb_agg(j->>'n') from jsonb_array_elements(kv_kit(r)->'jutsus') j where (j->>'nv')::numeric > (b.v->>'k')::int + (b.v->>'f')::numeric / 100) end)$b$),
    ('kv_resident', $a$'kit', kv_kit(r),$a$, $b$'kit', kv_kit(r), 'ev', kv_ev(r),$b$),
    ('kv_exam_moves', $a$'rank', 0, 'sage', 0)$a$, $b$'rank', 0, 'form', 60, 'sage', 0)$b$),
    ('kv_kage_done', $a$'foe', def->'waves'->i,$a$, $b$'foe', def->'waves'->i, 'mv', (select m from unnest(kv_moves(r)) m order by random() limit 1),$b$),
    -- lutas
    ('kv_exam_moves', $a$new.moves := kv_moves(r); return new;$a$, $b$new.moves := kv_moves(r); if r.def is not null then new.hp := kv_hp(r); end if; return new;$b$),
    ('kv_exam_step', $a$ang numeric; len numeric;$a$, $b$ang numeric; len numeric; lu jsonb;$b$),
    ('kv_exam_step', $a$select sum(pow) * (1 + avg(intel) / 400.0), max(team || ' (' || vname || ')') into sa, nm1$a$, $b$select sum(pow) * (1 + avg(intel) / 400.0) * power(avg(coalesce(hp, 250)) / 250.0, 0.4), max(team || ' (' || vname || ')') into sa, nm1$b$),
    ('kv_exam_step', $a$select sum(pow) * (1 + avg(intel) / 400.0), max(team || ' (' || vname || ')') into sb, nm2$a$, $b$select sum(pow) * (1 + avg(intel) / 400.0) * power(avg(coalesce(hp, 250)) / 250.0, 0.4), max(team || ' (' || vname || ')') into sb, nm2$b$),
    ('kv_exam_step', $a$if random() < kv_win_chance(pa, pb) then w := x; l := y; ratio := kv_fight_ratio(pa, pb); else w := y; l := x; ratio := kv_fight_ratio(pb, pa); end if;$a$, $b$len := slot * 0.86 * case when rname = 'Final' then 1.8 else 1 end; lu := kv_fight(x, y, len); ratio := (lu->>'r')::numeric; if lu->>'w' = '1' then w := x; l := y; else w := y; l := x; end if;$b$),
    ('kv_exam_step', $a$kv_exam_rounds(x, y, w.id = x.id, ratio, len)$a$, $b$lu->'h'$b$),
    ('kv_duel_show', $a$declare n int := 0;$a$, $b$declare lu jsonb; n int := 0;$b$),
    ('kv_duel_show', $a$'power', round(kv_power(jsonb_populate_record(null::kv_residents, to_jsonb(r)))))$a$, $b$'power', round(kv_power(jsonb_populate_record(null::kv_residents, to_jsonb(r)))), 'hp', kv_hp(jsonb_populate_record(null::kv_residents, to_jsonb(r))))$b$),
    ('kv_duel_show', $a$jsonb_build_object('resident_id', r.id, 'pow',$a$, $b$jsonb_build_object('resident_id', r.id, 'hp', kv_hp(jsonb_populate_record(null::kv_residents, to_jsonb(r))), 'pow',$b$),
    ('kv_duel_show', $a$x.charisma := 40;$a$, $b$x.charisma := 40; x.hp := 130 + x.def;$b$),
    ('kv_duel_show', $a$'power', round(x.pow),$a$, $b$'power', round(x.pow), 'hp', x.hp,$b$),
    ('kv_duel_show', $a$w := case when random() < kv_win_chance(pa, pb) then a else b end;$a$, $b$lu := kv_fight(f[a], f[b], len); w := case when lu->>'w' = '1' then a else b end;$b$),
    ('kv_duel_show', $a$ra := case when w = a then kv_fight_ratio(pa, pb) else kv_fight_ratio(pb, pa) end;$a$, $b$ra := (lu->>'r')::numeric;$b$),
    ('kv_duel_show', $a$kv_exam_rounds(f[a], f[b], w = a, ra, len)$a$, $b$lu->'h'$b$),
    ('kv_beast_fight', $a$out_ids bigint[] := '{}';$a$, $b$out_ids bigint[] := '{}'; lu jsonb;$b$),
    ('kv_beast_fight', $a$sum(r.def * 2 + r.chakra) st,$a$, $b$sum(kv_hp(r)) st, sum(r.def)::int def,$b$),
    ('kv_beast_fight', $a$'pow', round(x.pow), 'atk', x.atk,$a$, $b$'pow', round(x.pow), 'hp', round(x.st), 'def', x.def, 'atk', x.atk,$b$),
    ('kv_beast_fight', $a$w := case when random() < kv_win_chance(pa, pb) then a else b end;$a$, $b$lu := kv_fight(ka, kb, len); w := case when lu->>'w' = '1' then a else b end;$b$),
    ('kv_beast_fight', $a$kv_exam_rounds(ka, kb, w = a, case when w = a then kv_fight_ratio(pa, pb) else kv_fight_ratio(pb, pa) end, len)$a$, $b$lu->'h'$b$),
    -- HP contra a morte fora da arena
    ('kv_resolve_attack', $a$if random() < ok_die then$a$, $b$if random() < ok_die * kv_frail(r) then$b$), ('kv_resolve_attack', $a$elsif random() < ok_inj then$a$, $b$elsif random() < ok_inj * kv_frail(r) then$b$),
    ('kv_resolve_attack', $a$(case when win then 0.08 else 0.02 end)$a$, $b$(case when win then 0.08 else 0.02 end) * kv_frail(r)$b$), ('kv_resolve_attack', $a$(case when win then 0.35 else 0.12 end)$a$, $b$(case when win then 0.35 else 0.12 end) * kv_frail(r)$b$),
    ('kv_resolve_ambush', $a$where id = any(a.ninja_ids) and status = 'morador' loop
    if random() < die then$a$, $b$where id = any(a.ninja_ids) and status = 'morador' loop
    if random() < die * kv_frail(r) then$b$),
    ('kv_resolve_ambush', $a$where id = any(m.ninja_ids) and status = 'morador' loop
      if random() < die then$a$, $b$where id = any(m.ninja_ids) and status = 'morador' loop
      if random() < die * kv_frail(r) then$b$),
    ('kv_process', $a$random() < (md->>'risk')::numeric * ($a$, $b$random() < (md->>'risk')::numeric * kv_frail(r) * ($b$),
    ('kv_resolve_expedition', $a$if rd->>'fail' = 'morte' and random() < 0.4 or$a$, $b$if rd->>'fail' = 'morte' and random() < 0.4 * kv_frail(r) or$b$),
    ('kv_kage_done', $a$dmg := round(70 * power(need / greatest(pw, 1), 1.3)$a$, $b$dmg := round(70 * least(1.25, greatest(0.8, (150 + pw * 0.18) / kv_hp(r))) * power(need / greatest(pw, 1), 1.3)$b$),
    ('kv_kage_done', $a$'power', round(pw), 'need', need,$a$, $b$'power', round(pw), 'hp_max', kv_hp(r), 'need', need,$b$)) z(f, a, b) loop
    select pg_get_functiondef(q.oid) into strict d from pg_proc q where q.proname = p.f and q.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, p.a, ''))) / length(p.a) <> 1 then raise exception '% mudou: %', p.f, left(p.a, 60); end if;
    execute replace(d, p.a, p.b);
  end loop;
end $do$;
