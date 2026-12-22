-- KageVillage 0029: linhagens puras, mutações entre clãs e clãs novos fundados pelos jogadores.
-- 1. Essências genéticas (18), receitas (uma para cada par) e a ficha genética de cada clã
create table if not exists kv_essences (id text primary key, ord int not null, name text not null, gift text not null, moves text[] not null);
create table if not exists kv_recipes (a text not null references kv_essences(id), b text not null references kv_essences(id), name text not null, attr text not null, story text not null, moves text[] not null, primary key (a, b));
alter table kv_essences enable row level security; alter table kv_recipes enable row level security;
alter table kv_clans add column if not exists e1 text references kv_essences(id), add column if not exists e2 text references kv_essences(id), add column if not exists gift text, add column if not exists awakens text[], add column if not exists moves text[],
  add column if not exists custom boolean not null default false, add column if not exists named boolean not null default true, add column if not exists depth int not null default 0,
  add column if not exists parent_a int references kv_clans(id), add column if not exists parent_b int references kv_clans(id), add column if not exists variant int,
  add column if not exists founder_village uuid references kv_villages(id) on delete set null, add column if not exists founder_owner uuid, add column if not exists founder_name text, add column if not exists founder_vname text, add column if not exists found_at timestamptz,
  add column if not exists crest jsonb, add column if not exists art_at timestamptz;
create unique index if not exists kv_clans_mix on kv_clans(parent_a, parent_b, variant) where custom;
create index if not exists kv_clans_founder on kv_clans(founder_owner) where custom;
create table if not exists kv_clan_art (clan_id int primary key references kv_clans(id) on delete cascade, logo text, image text);
alter table kv_clan_art enable row level security;
insert into kv_essences values
('olhar', 0, 'Olhar', 'Doujutsu Hereditário', array['Leitura do Chakra','Olhar Penetrante: genjutsu','Olho Desperto do Clã']),
('osso', 1, 'Osso', 'Ossos Vivos', array['Lança de Osso','Floresta de Ossos','Armadura do Primeiro Osso']),
('madeira', 2, 'Madeira', 'Seiva Viva', array['Raízes Prendedoras: madeira','Floresta Nascente: madeira','Gigante de Madeira']),
('sombra', 3, 'Sombra', 'Sombra Hereditária', array['Passo da Sombra','Mil Mãos de Sombra','Eclipse do Clã: sombra']),
('fera', 4, 'Fera', 'Instinto Feroz', array['Garras Gêmeas','Fúria da Matilha','Forma da Fera Ancestral']),
('selo', 5, 'Selo', 'Marca Seladora', array['Selo de Contenção','Selo das Quatro Direções','Selo do Fundador']),
('corpo', 6, 'Corpo', 'Vigor Hereditário', array['Punho de Ferro','Primeiro Portão da Linhagem','Corpo Sem Limite']),
('mente', 7, 'Mente', 'Mente Afiada', array['Leitura de Pensamento: mente','Prisão da Mente','Domínio Mental do Clã']),
('inseto', 8, 'Inseto', 'Enxame Interior', array['Enxame Rastreador: insetos','Casulo Devorador: insetos','Rainha do Enxame: insetos']),
('fogo', 9, 'Fogo', 'Chama Hereditária', array['Chama Dançante de fogo','Coluna de Fogo','Sol do Clã: fogo']),
('agua', 10, 'Água', 'Maré Hereditária', array['Chicote de Água','Turbilhão de Água','Maré do Fundador: água']),
('vento', 11, 'Vento', 'Sopro Hereditário', array['Corte de Vento','Ciclone de vento','Tufão do Fundador: vento']),
('raio', 12, 'Raio', 'Centelha Hereditária', array['Palma de Raio','Rede de Raio','Trovão do Fundador: raio']),
('terra', 13, 'Terra', 'Rocha Hereditária', array['Lança de Terra','Terremoto: terra','Montanha do Fundador: terra']),
('gelo', 14, 'Gelo', 'Frio Hereditário', array['Lança de Gelo','Tempestade de Gelo','Inverno Eterno: gelo']),
('lamina', 15, 'Lâmina', 'Fio Hereditário', array['Corte Relâmpago da espada','Dança das Mil Lâminas','Corte do Fundador: espada']),
('ilusao', 16, 'Ilusão', 'Véu Hereditário', array['Névoa Falsa: genjutsu','Labirinto de genjutsu','Mundo do Fundador: genjutsu']),
('divino', 17, 'Divino', 'Centelha Divina', array['Palma Celeste: chakra','Asas de Chakra','Julgamento do Clã Celeste'])
on conflict (id) do update set name = excluded.name, gift = excluded.gift, moves = excluded.moves;
insert into kv_recipes values
('olhar', 'olhar', 'Olho das Duas Luas', 'intel', 'Dois doujutsus no mesmo olhar: um vê o chakra, o outro a intenção.', array['Leitura Dupla','Lua Crescente: genjutsu','Eclipse das Duas Luas']),
('olhar', 'osso', 'Olhar de Marfim', 'def', 'A pupila branca enxerga fraturas antes que elas aconteçam.', array['Ponto de Fratura','Agulhas de Osso guiadas','Jaula de Marfim']),
('olhar', 'madeira', 'Olho da Floresta', 'chakra', 'Vê por meio de cada folha ligada à própria seiva.', array['Folhas Vigias','Raízes que Enxergam: madeira','Bosque Onisciente']),
('olhar', 'sombra', 'Olho do Eclipse', 'intel', 'Enxerga no escuro total e prende quem cruza o olhar.', array['Pupila Negra','Olhar que Prende a Sombra','Noite Absoluta']),
('olhar', 'fera', 'Olhar Predador', 'speed', 'Segue o cheiro com os olhos e nunca perde a presa.', array['Mira da Presa','Salto do Predador','Caçada Sem Fim']),
('olhar', 'selo', 'Olho Selador', 'chakra', 'Cada piscar grava uma marca seladora no alvo.', array['Marca do Olhar','Piscar Selador','Selo da Pupila Eterna']),
('olhar', 'corpo', 'Olho do Punho Celeste', 'atk', 'Lê os músculos do rival e responde antes do golpe.', array['Contragolpe Previsto','Oito Pontos Vitais','Punho que Tudo Vê']),
('olhar', 'mente', 'Olho da Alma', 'intel', 'Lê memórias de quem o encara.', array['Ler a Memória: mente','Olhar Confessor','Biblioteca das Almas']),
('olhar', 'inseto', 'Olho Composto', 'speed', 'Mil facetas mostram todas as direções ao mesmo tempo.', array['Visão de Mil Facetas','Enxame Guiado: insetos','Colmeia do Olhar: insetos']),
('olhar', 'fogo', 'Olho Solar', 'atk', 'O que ele fixa por três segundos começa a queimar.', array['Faísca do Olhar de fogo','Coroa Solar de fogo','Sol na Pupila: fogo']),
('olhar', 'agua', 'Olho da Maré', 'chakra', 'Vê a água dentro dos corpos e a faz obedecer.', array['Reflexo na Água','Pressão Interna: água','Maré da Pupila: água']),
('olhar', 'vento', 'Olho do Furacão', 'speed', 'Enxerga as correntes de ar e o caminho de cada lâmina.', array['Corrente Visível: vento','Centro do Furacão: vento','Céu Sem Ponto Cego']),
('olhar', 'raio', 'Olho Relâmpago', 'speed', 'Percebe o mundo devagar, como entre dois trovões.', array['Instante de Raio','Reflexo Relâmpago','Mil Quadros de Raio']),
('olhar', 'terra', 'Olho de Gema', 'def', 'A íris de cristal vê através da pedra.', array['Visão da Rocha','Olhar Petrificante: terra','Gema Primordial']),
('olhar', 'gelo', 'Olho Glacial', 'chakra', 'Congela o movimento de quem é encarado.', array['Olhar Frio: gelo','Lágrimas de Gelo','Era Glacial da Pupila: gelo']),
('olhar', 'lamina', 'Olho do Corte', 'atk', 'Enxerga a linha por onde tudo pode ser cortado.', array['Linha do Corte','Corte Previsto da espada','Lâmina que Corta o Destino']),
('olhar', 'ilusao', 'Olho do Sonho', 'intel', 'Quem olha de volta já está dormindo.', array['Sonho Breve: genjutsu','Labirinto da Íris: genjutsu','Sonho Sem Saída: genjutsu']),
('olhar', 'divino', 'Olho do Firmamento', 'chakra', 'Um olhar que lembra o do primeiro clã celeste.', array['Gravidade do Olhar','Estrelas Obedientes','Decreto do Firmamento']),
('osso', 'osso', 'Esqueleto Perfeito', 'def', 'Ossos duplicados que se refazem em instantes.', array['Segunda Costela','Exército de Costelas de osso','Trono de Ossos']),
('osso', 'madeira', 'Osso de Cerne', 'def', 'O esqueleto cresce como árvore e nunca quebra.', array['Galho de Osso','Raiz de Marfim: madeira','Árvore dos Ancestrais']),
('osso', 'sombra', 'Ossada Sombria', 'atk', 'Ossos negros que só ferem onde há sombra.', array['Costela Negra','Mãos do Túmulo: sombra','Cemitério Sem Lua']),
('osso', 'fera', 'Presa de Marfim', 'atk', 'Garras e presas de osso crescem à vontade.', array['Garra de Osso','Mordida de Marfim','Fera de Mil Presas']),
('osso', 'selo', 'Osso Rúnico', 'chakra', 'Os selos nascem gravados no próprio esqueleto.', array['Runa da Costela','Corrente de Vértebras','Relicário Selador']),
('osso', 'corpo', 'Corpo de Titânio', 'def', 'Osso e músculo formam uma só armadura.', array['Punho Blindado','Avalanche de osso','Colosso Inquebrável']),
('osso', 'mente', 'Crânio Oráculo', 'intel', 'Os ossos guardam a memória dos antepassados.', array['Conselho dos Antigos: mente','Ossos que Lembram','Oráculo do Crânio Branco']),
('osso', 'inseto', 'Exoesqueleto Vivo', 'def', 'Uma carapaça cresce e se solta como um enxame.', array['Carapaça','Lascas Vivas: insetos','Rainha de Quitina: insetos']),
('osso', 'fogo', 'Osso em Brasa', 'atk', 'Ossos incandescentes que cauterizam ao cortar.', array['Lança em Brasa: fogo','Costelas de Fogo','Pira dos Ancestrais: fogo']),
('osso', 'agua', 'Coral Vivo', 'def', 'Ossos porosos que crescem na água como recife.', array['Espinho de Coral','Recife Cortante: água','Atol dos Ossos: água']),
('osso', 'vento', 'Flauta de Osso', 'speed', 'O vento atravessa os ossos ocos e corta como navalha.', array['Assobio Cortante de vento','Sopro das Costelas: vento','Réquiem do Vendaval: vento']),
('osso', 'raio', 'Medula Elétrica', 'speed', 'A medula conduz raio até a ponta dos dedos.', array['Agulha Condutora de raio','Vértebra Trovejante: raio','Dragão de Osso e Raio']),
('osso', 'terra', 'Osso Fóssil', 'def', 'Pedra e osso se misturam há milhares de anos.', array['Espinho Fóssil: terra','Muralha de Fósseis: terra','Titã Fossilizado']),
('osso', 'gelo', 'Osso de Permafrost', 'def', 'Ossos gelados que congelam ao toque.', array['Lança Gelada de osso','Costelas de Gelo','Mamute de Permafrost: gelo']),
('osso', 'lamina', 'Espada da Espinha', 'atk', 'A própria coluna vira uma lâmina viva.', array['Saque da Espinha: espada','Dança da Espada de osso','Lâmina Vertebral Suprema']),
('osso', 'ilusao', 'Dança Macabra', 'intel', 'Esqueletos que podem ou não estar ali.', array['Convite Macabro: genjutsu','Baile dos Ossos','Carnaval dos Mortos: genjutsu']),
('osso', 'divino', 'Relíquia Celeste', 'chakra', 'Ossos brancos como os da deusa ancestral.', array['Cinza Celeste','Osso que Desfaz','Relíquia do Fim dos Tempos']),
('madeira', 'madeira', 'Floresta Primordial', 'chakra', 'A seiva mais antiga do mundo corre nas veias.', array['Broto Gigante: madeira','Mar de Árvores: madeira','Árvore do Mundo']),
('madeira', 'sombra', 'Bosque Sombrio', 'intel', 'Árvores negras que se alimentam de luz.', array['Galhos Noturnos','Copa sem Luz: madeira','Bosque que Devora']),
('madeira', 'fera', 'Fera Silvestre', 'atk', 'Animais de madeira respondem ao chamado.', array['Lobo de Madeira','Manada de Raízes: madeira','Guardião da Mata']),
('madeira', 'selo', 'Totem Ancestral', 'charisma', 'Totens vivos que selam bestas.', array['Totem Selador','Portal de Madeira','Totem dos Mil Selos']),
('madeira', 'corpo', 'Corpo de Carvalho', 'def', 'Pele de casca que cicatriza sozinha.', array['Casca Dura','Punho de Carvalho: madeira','Gigante de Carvalho']),
('madeira', 'mente', 'Rede das Raízes', 'intel', 'Todas as árvores compartilham o mesmo pensamento.', array['Sussurro das Folhas','Mente da Floresta','Consciência Verde: mente']),
('madeira', 'inseto', 'Jardim Voraz', 'chakra', 'Plantas e insetos vivem no mesmo corpo.', array['Pólen Vivo: insetos','Flor Carnívora','Jardim dos Mil Enxames: insetos']),
('madeira', 'fogo', 'Brasa Eterna', 'atk', 'Madeira que queima sem nunca se consumir.', array['Lenha Viva de fogo','Floresta em Chamas: fogo','Fênix de Brasa: fogo']),
('madeira', 'agua', 'Manguezal', 'chakra', 'Raízes que bebem rios e os devolvem em onda.', array['Raiz que Bebe','Pântano Vivo: água','Manguezal do Dilúvio: água']),
('madeira', 'vento', 'Pétalas Cortantes', 'speed', 'Pétalas levadas pelo vento cortam aço.', array['Pétalas ao vento','Tempestade de Flores: vento','Primavera Mortal']),
('madeira', 'raio', 'Árvore do Trovão', 'chakra', 'Galhos que chamam o raio do céu.', array['Galho Condutor de raio','Copa Elétrica: raio','Carvalho do Trovão: raio']),
('madeira', 'terra', 'Terra Fértil', 'def', 'Transforma qualquer chão em floresta.', array['Solo Vivo: terra','Colina de Raízes: madeira','Continente Verde']),
('madeira', 'gelo', 'Pinheiro de Inverno', 'def', 'Agulhas congeladas nunca caem.', array['Agulhas de Pinho e gelo','Bosque Nevado: gelo','Taiga Sem Fim: gelo']),
('madeira', 'lamina', 'Lâmina de Bambu', 'atk', 'Bambus que crescem afiados como espadas.', array['Brotar de Lâminas','Bambuzal Cortante','Espada da Árvore Sagrada']),
('madeira', 'ilusao', 'Perfume Onírico', 'intel', 'O perfume das flores faz sonhar acordado.', array['Perfume Doce: genjutsu','Jardim Falso: genjutsu','Floresta que Não Existe: genjutsu']),
('madeira', 'divino', 'Fruto Divino', 'chakra', 'Um eco da árvore que deu chakra ao mundo.', array['Semente Sagrada','Flor de Chakra','Fruto Proibido']),
('sombra', 'sombra', 'Vazio Negro', 'intel', 'Sombra tão densa que tem peso.', array['Sombra Dupla','Poço Negro: sombra','Vazio Absoluto']),
('sombra', 'fera', 'Fera Noturna', 'speed', 'A sombra toma a forma de animais.', array['Corvo de Sombra','Matilha Negra: sombra','Besta da Meia-Noite']),
('sombra', 'selo', 'Corrente da Penumbra', 'chakra', 'Prende o alvo pela própria sombra.', array['Algema de Sombra','Selo da Penumbra','Prisão sem Luz: sombra']),
('sombra', 'corpo', 'Corpo Umbral', 'speed', 'Vira sombra por um instante e atravessa golpes.', array['Passo Umbral','Punho da Sombra','Gigante Umbral']),
('sombra', 'mente', 'Pesadelo Vivo', 'intel', 'Os medos do alvo ganham corpo.', array['Medo na Sombra: mente','Pesadelo Acordado','Senhor dos Pesadelos: mente']),
('sombra', 'inseto', 'Mariposa Lunar', 'chakra', 'Mariposas feitas de sombra bebem chakra.', array['Pó da Lua: insetos','Nuvem de Mariposas: insetos','Eclipse de Asas: insetos']),
('sombra', 'fogo', 'Chama Negra', 'atk', 'Fogo sem luz que não se apaga.', array['Fagulha Negra: fogo','Fogo sem Luz','Incêndio da Noite: fogo']),
('sombra', 'agua', 'Abismo Marinho', 'chakra', 'A escuridão do fundo do mar.', array['Tinta do Abismo: água','Pressão Abissal: água','Boca do Oceano: água']),
('sombra', 'vento', 'Sussurro Noturno', 'speed', 'O vento que ninguém ouve chegar.', array['Lâmina Muda de vento','Névoa Negra','Vendaval da Meia-Noite: vento']),
('sombra', 'raio', 'Raio Negro', 'atk', 'Relâmpagos escuros passados de mestre a herdeiro.', array['Fagulha Negra de raio','Pantera Negra de raio','Trovão sem Luz: raio']),
('sombra', 'terra', 'Obsidiana', 'def', 'Vidro negro nasce da terra e corta a luz.', array['Lasca de Obsidiana','Espelho Negro: terra','Fortaleza de Obsidiana']),
('sombra', 'gelo', 'Noite Polar', 'chakra', 'Frio e escuridão que duram meses.', array['Geada Escura: gelo','Sombra Congelada','Seis Meses de Noite: gelo']),
('sombra', 'lamina', 'Lâmina Oculta', 'atk', 'A espada só aparece depois do corte.', array['Saque Invisível: espada','Mil Cortes no Escuro','Lâmina da Última Sombra']),
('sombra', 'ilusao', 'Teatro das Sombras', 'intel', 'Sombras encenam o que o rival quer ver.', array['Primeiro Ato: genjutsu','Marionetes de Sombra','Ato Final: genjutsu']),
('sombra', 'divino', 'Lua Oculta', 'chakra', 'O lado da lua que nunca foi visto.', array['Face Oculta','Maré de Sombra','Lua Selada']),
('fera', 'fera', 'Rei das Feras', 'atk', 'Duas linhagens animais no mesmo sangue.', array['Rugido','Presa Dupla','Rei de Todas as Feras']),
('fera', 'selo', 'Pacto Selvagem', 'charisma', 'Um contrato de invocação passado no sangue.', array['Chamado do Pacto','Invocação Dupla','Rei Invocado']),
('fera', 'corpo', 'Corpo de Tigre', 'atk', 'Força de fera sem perder a razão.', array['Pata do Tigre','Salto e Mordida','Tigre do Oitavo Portão']),
('fera', 'mente', 'Voz da Matilha', 'charisma', 'Fala com qualquer animal e luta em grupo.', array['Uivo de Comando','Matilha Unida','Mente Coletiva: mente']),
('fera', 'inseto', 'Quimera', 'atk', 'Cada parte do corpo pertence a um bicho.', array['Ferrão e Garra','Asas de Quimera','Quimera Suprema']),
('fera', 'fogo', 'Raposa Flamejante', 'atk', 'Pelos em chamas e nove brasas na cauda.', array['Pata em Brasa: fogo','Cauda de Fogo','Raposa das Nove Brasas: fogo']),
('fera', 'agua', 'Tubarão-Rei', 'atk', 'Caça melhor quanto mais fundo estiver.', array['Mordida da Maré: água','Cardume Feroz: água','Rei dos Mares: água']),
('fera', 'vento', 'Falcão da Tempestade', 'speed', 'Asas de vento e garras de aço.', array['Mergulho do Falcão: vento','Asas Cortantes','Ave da Tempestade: vento']),
('fera', 'raio', 'Lobo Trovejante', 'speed', 'Corre junto com o relâmpago.', array['Mordida de Raio','Corrida do Trovão: raio','Lobo que Come Raios: raio']),
('fera', 'terra', 'Urso da Montanha', 'def', 'Peso de rocha e paciência de inverno.', array['Patada de Terra','Pele de Rocha','Urso-Montanha: terra']),
('fera', 'gelo', 'Lobo Branco', 'speed', 'Caça na nevasca sem deixar rastro.', array['Presa de Gelo','Uivo da Nevasca: gelo','Alcateia do Inverno: gelo']),
('fera', 'lamina', 'Garra de Aço', 'atk', 'Garras que cortam como espadas famosas.', array['Cinco Lâminas','Garra Giratória','Fera das Cem Espadas']),
('fera', 'ilusao', 'Kitsune', 'intel', 'Muda de forma e de voz como a raposa das lendas.', array['Truque da Raposa: genjutsu','Mil Disfarces','Kitsune de Prata: genjutsu']),
('fera', 'divino', 'Besta Sagrada', 'chakra', 'O sangue lembra o das bestas de cauda.', array['Manto de Chakra','Esfera da Besta','Besta Sagrada Desperta']),
('selo', 'selo', 'Mandala Infinita', 'chakra', 'Selos dentro de selos, sem fim.', array['Mandala Menor','Selo em Espiral','Mandala do Infinito']),
('selo', 'corpo', 'Tatuagem Viva', 'def', 'Selos na pele liberam força guardada.', array['Marca de Força','Pele Selada','Libertação das Cem Marcas']),
('selo', 'mente', 'Juramento da Mente', 'intel', 'Uma palavra dita vira lei para o alvo.', array['Voto de Silêncio: mente','Ordem Selada','Juramento Eterno: mente']),
('selo', 'inseto', 'Casulo Selador', 'chakra', 'Fios de seda viram correntes.', array['Fio Selador','Casulo de Seda: insetos','Teia dos Mil Selos']),
('selo', 'fogo', 'Selo Solar', 'atk', 'Fogo guardado em papel, pronto para explodir.', array['Papel em Brasa: fogo','Selo Explosivo de fogo','Sol Selado: fogo']),
('selo', 'agua', 'Lago Selado', 'chakra', 'Um lago inteiro cabe num pergaminho.', array['Gota Selada: água','Comporta: água','Lago no Pergaminho: água']),
('selo', 'vento', 'Espiral do Vento', 'chakra', 'Vento em espiral preso na palma.', array['Espiral de vento','Correntes de Vento','Furacão Selado: vento']),
('selo', 'raio', 'Selo do Trovão', 'speed', 'Marcas que levam o portador num clarão.', array['Marca de Raio','Salto do Clarão','Trovão Mil Vezes Marcado: raio']),
('selo', 'terra', 'Magnetismo Dourado', 'def', 'Areia e metal obedecem às marcas.', array['Areia Marcada: terra','Funeral de Areia','Deserto Selador: terra']),
('selo', 'gelo', 'Selo do Inverno', 'def', 'O que é selado fica congelado no tempo.', array['Lacre de Gelo','Caixão de Gelo','Inverno Selado: gelo']),
('selo', 'lamina', 'Espada Seladora', 'atk', 'Cada corte tranca um pouco do chakra.', array['Corte Lacrador','Sete Selos na espada','Espada que Sela Almas']),
('selo', 'ilusao', 'Selo Onírico', 'intel', 'Tranca a mente dentro de um sonho.', array['Lacre do Sonho: genjutsu','Caixa de Sonhos','Sonho Selado: genjutsu']),
('selo', 'divino', 'Decreto Celeste', 'chakra', 'Selos que nem os deuses quebram.', array['Letra Celeste','Seis Pilares','Decreto do Céu']),
('corpo', 'corpo', 'Corpo Supremo', 'atk', 'Só músculo, disciplina e sangue forte.', array['Punho Duplo','Quinto Portão da Linhagem','Corpo Supremo Desperto']),
('corpo', 'mente', 'Corpo em Harmonia', 'intel', 'Pensar e agir acontecem juntos.', array['Golpe Pensado','Fluxo Perfeito: mente','Unidade Total']),
('corpo', 'inseto', 'Força da Formiga', 'atk', 'Ergue cem vezes o próprio peso.', array['Investida da Formiga','Casca Dupla: insetos','Força de Cem']),
('corpo', 'fogo', 'Punho Incandescente', 'atk', 'O sangue ferve e os punhos também.', array['Soco em Brasa: fogo','Pele de Fogo','Punho do Sol: fogo']),
('corpo', 'agua', 'Corpo Fluido', 'def', 'Vira água ao ser atingido.', array['Corpo de Água','Braço da Maré: água','Gigante Fluido: água']),
('corpo', 'vento', 'Passo do Vendaval', 'speed', 'Chuta o ar e anda sobre ele.', array['Chute de vento','Passo Aéreo','Dragão do Vendaval: vento']),
('corpo', 'raio', 'Armadura Elétrica', 'speed', 'O raio acelera cada músculo.', array['Impulso de Raio','Armadura de Raio','Corpo do Trovão: raio']),
('corpo', 'terra', 'Corpo de Aço', 'def', 'Pele que vira aço escuro.', array['Pele de Aço','Soco de Rocha: terra','Titã de Aço']),
('corpo', 'gelo', 'Sangue Frio', 'def', 'Não sente dor nem frio.', array['Abraço Gelado: gelo','Pele de Geada','Coração de Gelo']),
('corpo', 'lamina', 'Corpo-Espada', 'atk', 'As mãos cortam como lâminas.', array['Mão de Lâmina','Chute Cortante','Mil Armas em Um Corpo']),
('corpo', 'ilusao', 'Dança da Miragem', 'speed', 'Move-se de um jeito que os olhos não acompanham.', array['Passo Falso: genjutsu','Sete Miragens','Dança sem Corpo: genjutsu']),
('corpo', 'divino', 'Corpo Celestial', 'atk', 'Um corpo que aguenta chakra de deus.', array['Sopro Celestial','Punho do Céu','Avatar Celestial']),
('mente', 'mente', 'Mente Absoluta', 'intel', 'Dois dons mentais que se somam.', array['Eco Mental: mente','Mil Pensamentos','Mente Absoluta Desperta']),
('mente', 'inseto', 'Mente-Colmeia', 'intel', 'Pensa com milhares de cabeças pequenas.', array['Ordem à Colmeia: insetos','Pensamento Repartido','Rainha Mental: insetos']),
('mente', 'fogo', 'Vontade Ardente', 'charisma', 'A vontade de fogo contagia os aliados.', array['Ânimo de Fogo','Coragem em Chamas: fogo','Vontade que Não se Apaga: fogo']),
('mente', 'agua', 'Mente Serena', 'intel', 'Calma como lago, fundo como mar.', array['Espelho de Água','Correnteza da Mente: água','Oceano Interior']),
('mente', 'vento', 'Voz do Vento', 'charisma', 'Leva pensamentos a quilômetros de distância.', array['Recado no vento','Grito Mental','Coro dos Ventos: vento']),
('mente', 'raio', 'Impulso Nervoso', 'speed', 'Controla os sinais do corpo alheio.', array['Choque Nervoso: raio','Comando de Raio','Sistema em Colapso: raio']),
('mente', 'terra', 'Memória da Pedra', 'intel', 'Lê o que as pedras viram.', array['Toque na Rocha','Eco da Terra','Memória do Mundo: terra']),
('mente', 'gelo', 'Mente Glacial', 'intel', 'Nenhuma emoção atrapalha o plano.', array['Cálculo Frio: gelo','Pensamento Congelado','Lógica Absoluta: gelo']),
('mente', 'lamina', 'Lâmina Mental', 'atk', 'Cem espadas movidas só pelo pensamento.', array['Espada Flutuante','Dez Lâminas da Mente','Arsenal Mental']),
('mente', 'ilusao', 'Tecelão de Sonhos', 'intel', 'Entra nos sonhos e muda o enredo.', array['Fio do Sonho: genjutsu','Roteiro Falso: genjutsu','Autor dos Sonhos: genjutsu']),
('mente', 'divino', 'Voz dos Deuses', 'charisma', 'A voz que ninguém consegue desobedecer.', array['Palavra Suave','Ordem Divina','Verbo Primordial']),
('inseto', 'inseto', 'Enxame Imperial', 'chakra', 'Duas espécies de enxame com uma só rainha.', array['Enxame Duplo: insetos','Império Alado: insetos','Imperatriz do Enxame: insetos']),
('inseto', 'fogo', 'Vaga-lume Infernal', 'atk', 'Insetos em chamas que explodem no alvo.', array['Vaga-lumes de fogo','Bombas Vivas: insetos','Verão Infernal: fogo']),
('inseto', 'agua', 'Libélula d''Água', 'speed', 'Nasce na água e ataca do céu.', array['Ninfa da Água','Chuva de Libélulas: insetos','Pântano Alado: água']),
('inseto', 'vento', 'Gafanhoto Cortante', 'speed', 'Uma nuvem que devora tudo no caminho.', array['Salto de vento','Nuvem Cortante: insetos','Praga dos Ventos: insetos']),
('inseto', 'raio', 'Vespa Elétrica', 'speed', 'Ferrões carregados de raio.', array['Ferrão de Raio','Vespeiro Elétrico: insetos','Tempestade de Ferrões: raio']),
('inseto', 'terra', 'Escaravelho Real', 'def', 'Carapaças de pedra e túneis sem fim.', array['Escavar: terra','Muralha de Besouros: insetos','Escaravelho do Sol: terra']),
('inseto', 'gelo', 'Mariposa de Neve', 'chakra', 'Asas de cristal que roubam o calor.', array['Pó de Neve: gelo','Asas de Gelo','Nevasca de Mariposas: insetos']),
('inseto', 'lamina', 'Louva-a-deus', 'atk', 'Braços de foice e paciência de caçador.', array['Foice Dupla','Bote do Louva-a-deus','Ceifador de Quitina']),
('inseto', 'ilusao', 'Borboleta do Sono', 'intel', 'O bater das asas faz adormecer.', array['Pó do Sono: genjutsu','Asas Hipnóticas','Reino das Borboletas: genjutsu']),
('inseto', 'divino', 'Cigarra Eterna', 'chakra', 'Renasce da própria casca.', array['Casca Vazia','Canto da Cigarra','Renascimento Eterno']),
('fogo', 'fogo', 'Sol Interior', 'atk', 'Um fogo tão quente que fica branco.', array['Chama Branca de fogo','Erupção Solar: fogo','Supernova: fogo']),
('fogo', 'agua', 'Liberação de Vapor Rubro', 'chakra', 'Vapor corrosivo que derrete armaduras.', array['Névoa Quente','Vapor Corrosivo','Caldeira do Fundador']),
('fogo', 'vento', 'Liberação de Calor Seco', 'atk', 'Calor que seca o alvo por dentro.', array['Sopro Quente de vento','Esfera Escaldante: fogo','Deserto em Chamas: fogo']),
('fogo', 'raio', 'Liberação de Plasma', 'atk', 'Fogo e raio fundidos num só brilho.', array['Arco de Plasma: raio','Lança de Plasma: fogo','Estrela de Plasma']),
('fogo', 'terra', 'Liberação de Magma', 'atk', 'Rocha derretida que endurece ao tocar o chão.', array['Cuspe de Magma: fogo','Rio de Magma: terra','Vulcão do Fundador: fogo']),
('fogo', 'gelo', 'Chama Gelada', 'chakra', 'Chamas azuis que queimam de frio.', array['Labareda Azul: gelo','Incêndio Gelado','Fênix de Gelo e fogo']),
('fogo', 'lamina', 'Lâmina Forjada', 'atk', 'A espada nasce em brasa na mão.', array['Corte em Brasa: espada','Forja Viva de fogo','Espada do Sol Poente: fogo']),
('fogo', 'ilusao', 'Fogo-Fátuo', 'intel', 'Luzes que atraem o rival para a armadilha.', array['Luz Enganosa: genjutsu','Cem Fogos-Fátuos','Procissão das Chamas: genjutsu']),
('fogo', 'divino', 'Fogo Sagrado', 'chakra', 'A chama que os templos guardam.', array['Vela Sagrada: fogo','Pássaro de Fogo Sagrado','Fogo do Primeiro Dia: fogo']),
('agua', 'agua', 'Oceano Interior', 'chakra', 'Carrega um mar inteiro no chakra.', array['Onda Dupla: água','Maremoto: água','Oceano Desperto: água']),
('agua', 'vento', 'Liberação de Geada', 'speed', 'Névoa cortante de cristais finos.', array['Sopro de Geada: gelo','Cristais ao vento','Era da Geada: gelo']),
('agua', 'raio', 'Liberação de Tempestade Viva', 'chakra', 'Nuvens negras que obedecem ao herdeiro.', array['Chuva Elétrica: raio','Feixe da Tempestade','Olho da Tempestade: raio']),
('agua', 'terra', 'Liberação de Lodo', 'def', 'Lama viva que engole exércitos.', array['Lodo Preso: terra','Mar de Lama: água','Pântano do Fundador']),
('agua', 'gelo', 'Coração da Geleira', 'chakra', 'A água vira gelo no meio do golpe.', array['Onda que Congela: gelo','Geleira Viva: gelo','Icebergue do Fundador: gelo']),
('agua', 'lamina', 'Lâmina da Maré', 'atk', 'Água fina que corta aço.', array['Fio de Água','Maré Cortante: espada','Lâmina das Sete Marés: água']),
('agua', 'ilusao', 'Miragem da Névoa', 'intel', 'A névoa mostra quem você mais teme.', array['Névoa Fina: genjutsu','Mil Reflexos na Água','Mar de Miragens: genjutsu']),
('agua', 'divino', 'Chuva Celestial', 'chakra', 'Uma chuva que cura os seus e pesa nos outros.', array['Gota Celestial: água','Chuva que Vigia','Dilúvio Celestial: água']),
('vento', 'vento', 'Tufão Gêmeo', 'speed', 'Dois ventos contrários no mesmo sopro.', array['Corte Cruzado de vento','Tufão Gêmeo de vento','Fim da Calmaria: vento']),
('vento', 'raio', 'Tempestade Seca', 'speed', 'Trovões sem chuva, rápidos demais para ver.', array['Faísca ao vento','Trovoada Seca: raio','Céu Partido: raio']),
('vento', 'terra', 'Liberação de Areia', 'def', 'O deserto protege o herdeiro sozinho.', array['Escudo de Areia','Onda de Areia','Tempestade do Deserto: terra']),
('vento', 'gelo', 'Nevasca Cortante', 'speed', 'Flocos afiados como navalhas.', array['Floco Cortante: gelo','Nevasca Afiada: vento','Zero Absoluto: gelo']),
('vento', 'lamina', 'Corte Invisível', 'atk', 'O golpe chega antes do som.', array['Corte de Ar: vento','Lâmina sem Fio','Corte que Divide o Céu: vento']),
('vento', 'ilusao', 'Eco Fantasma', 'intel', 'Sons que confundem os sentidos.', array['Som Falso: genjutsu','Sino do Eco','Sinfonia Fantasma: genjutsu']),
('vento', 'divino', 'Sopro Divino', 'chakra', 'O vento que protegeu nações.', array['Brisa Sagrada: vento','Muralha de Ar','Sopro dos Deuses: vento']),
('raio', 'raio', 'Trovão Gêmeo', 'speed', 'Dois relâmpagos que caem no mesmo lugar.', array['Raio Duplo','Rede de Trovões: raio','Juízo do Trovão: raio']),
('raio', 'terra', 'Liberação de Detonação', 'atk', 'Tudo que ele toca pode explodir.', array['Argila Viva','Punho Detonante: terra','Obra Final']),
('raio', 'gelo', 'Aurora', 'chakra', 'Luzes frias que paralisam quem olha.', array['Luz Fria: gelo','Véu da Aurora','Aurora Polar: raio']),
('raio', 'lamina', 'Lâmina do Trovão', 'atk', 'A espada conduz o raio e o raio guia a espada.', array['Fio de Raio','Presas do Trovão: espada','Corte Relâmpago Supremo: raio']),
('raio', 'ilusao', 'Clarão Hipnótico', 'intel', 'Um clarão basta para apagar o rival.', array['Flash: genjutsu','Pisca-pisca de Raio','Clarão Eterno: genjutsu']),
('raio', 'divino', 'Ira dos Céus', 'atk', 'O raio que cai quando o herdeiro manda.', array['Dedo do Céu: raio','Lança dos Céus: raio','Ira Suprema: raio']),
('terra', 'terra', 'Coração da Montanha', 'def', 'Pesa como a serra onde nasceu.', array['Punho Duplo de Terra','Desfiladeiro: terra','Coração da Montanha Desperto']),
('terra', 'gelo', 'Tundra', 'def', 'O chão congelado obedece.', array['Chão Gelado: gelo','Muralha da Tundra: terra','Era da Tundra: gelo']),
('terra', 'lamina', 'Lâmina de Cristal', 'def', 'Cristais afiados brotam do chão.', array['Lasca de Cristal','Jardim de Cristal: terra','Espada de Cristal Puro']),
('terra', 'ilusao', 'Miragem do Deserto', 'intel', 'Cidades inteiras que somem ao chegar perto.', array['Poeira Falsa: genjutsu','Oásis Falso: genjutsu','Cidade de Areia: genjutsu']),
('terra', 'divino', 'Poeira Primordial', 'chakra', 'Desfaz a matéria até virar pó.', array['Cubo de Poeira','Cone de Poeira','Volta ao Pó']),
('gelo', 'gelo', 'Zero Eterno', 'chakra', 'O frio do começo de tudo.', array['Toque Zero: gelo','Espelhos de Gelo Duplos','Zero Eterno Desperto: gelo']),
('gelo', 'lamina', 'Espada de Gelo', 'atk', 'Lâminas que não derretem nem no fogo.', array['Fio Gelado da espada','Chuva de Lâminas de gelo','Espada do Inverno: gelo']),
('gelo', 'ilusao', 'Espelho de Neve', 'intel', 'Ninguém sabe em qual espelho ele está.', array['Reflexo de Gelo: genjutsu','Sala de Espelhos','Palácio de Neve: genjutsu']),
('gelo', 'divino', 'Neve Celestial', 'chakra', 'Neve que cai mesmo no verão.', array['Floco Celestial: gelo','Coroa de Gelo','Inverno dos Deuses: gelo']),
('lamina', 'lamina', 'Mestre das Mil Espadas', 'atk', 'Toda arma cortante responde ao sangue.', array['Duas Espadas','Chuva de Espadas','Mil Espadas em Uma']),
('lamina', 'ilusao', 'Lâmina Fantasma', 'atk', 'O corte que parece real é o falso.', array['Finta: espada','Corte Fantasma: genjutsu','Execução Invisível']),
('lamina', 'divino', 'Espada Celeste', 'atk', 'Uma lâmina de chakra puro, sem punho.', array['Fio de Chakra','Espada de Luz','Lâmina que Fere Deuses']),
('ilusao', 'ilusao', 'Realidade Falsa', 'intel', 'Ilusão dentro de ilusão.', array['Camada Dupla: genjutsu','Labirinto Infinito: genjutsu','Realidade Trocada: genjutsu']),
('ilusao', 'divino', 'Sonho Infinito', 'intel', 'Um sonho do tamanho do mundo.', array['Luz da Lua: genjutsu','Sonho Coletivo: genjutsu','Mundo dos Sonhos: genjutsu']),
('divino', 'divino', 'Sangue Primordial', 'chakra', 'O mais perto que um mortal chega dos deuses.', array['Aura Primordial','Criação','Fim e Começo'])
on conflict (a, b) do update set name = excluded.name, attr = excluded.attr, story = excluded.story, moves = excluded.moves;
update kv_clans c set e1 = x.e1, e2 = x.e2, awakens = x.aw, moves = x.mv from (values
('Hyuuga', 'olhar', 'corpo', array['Byakugan Nobre','Byakugan Puro','Byakugan Primordial'], array['128 Palmas dos Oito Trigramas','Leões Gêmeos do Punho Suave','361 Pontos: Palma Celestial']),
('Uchiha', 'olhar', 'fogo', array['Sharingan de 3 Tomoe','Mangekyou Sharingan','Mangekyou Eterno'], array['Amaterasu: chama negra de fogo','Susanoo','Susanoo Completo']),
('Senju', 'madeira', 'agua', array['Liberação de Madeira Nobre','Liberação de Madeira Pura','Seiva do Primeiro Senju'], array['Nascimento da Floresta: madeira','Golem de Madeira','Estátua das Mil Mãos: madeira']),
('Nara', 'sombra', 'mente', array['Controle de Sombras Nobre','Controle de Sombras Puro','Senhor das Sombras'], array['Costura de Sombras','Reunião das Sombras','Eclipse dos Nara: sombra']),
('Kaguya', 'osso', 'corpo', array['Shikotsumyaku Nobre','Shikotsumyaku Puro','Shikotsumyaku Primordial'], array['Dança da Camélia: osso','Dança da Clematite: osso','Dança das Samambaias: osso']),
('Inuzuka', 'fera', 'vento', array['Presas Nobres','Presas Puras','Sangue do Lobo Ancestral'], array['Presa Perfuradora Dupla','Lobo de Duas Cabeças','Lobo de Três Cabeças']),
('Uzumaki', 'selo', 'vento', array['Correntes de Chakra Nobres','Correntes de Chakra Puras','Correntes Adamantinas'], array['Correntes Seladoras','Selo dos Oito Trigramas','Selo do Ceifador']),
('Akimichi', 'corpo', 'terra', array['Expansão Corporal Nobre','Expansão Corporal Pura','Modo Borboleta'], array['Super Expansão Corporal','Tanque de Carne com Espinhos','Punho da Borboleta']),
('Yamanaka', 'mente', 'ilusao', array['Transferência Nobre','Transferência Pura','Mente Una dos Yamanaka'], array['Dança da Mente: mente','Transmissão de Mente em Massa','Controle de Mil Mentes: mente']),
('Aburame', 'inseto', 'sombra', array['Colmeia Nobre','Colmeia Pura','Rainha dos Aburame'], array['Tornado de Insetos','Insetos Venenosos Nanométricos','Colmeia Gigante: insetos']),
('Sarutobi', 'fogo', 'fera', null::text[], array['Dragão de Fogo dos Sarutobi','Cinco Elementos do Professor','Rei Macaco: Bastão de Diamante']),
('Hatake', 'raio', 'lamina', null::text[], array['Mil Pássaros: raio','Corte Relâmpago: raio','Relâmpago Púrpura: raio']),
('Hoozuki', 'agua', 'corpo', null::text[], array['Pistola de Água Dupla','Braço Hidráulico: água','Demônio de Óleo e água']),
('Yuki', 'gelo', 'vento', null::text[], array['Espelhos Demoníacos de Gelo','Prisão de Gelo','Mil Agulhas de Gelo Voadoras']),
('Kazekage', 'terra', 'raio', null::text[], array['Escudo de Areia','Funeral do Deserto: areia','Areia de Ferro']),
('Namikaze', 'vento', 'selo', null::text[], array['Rasengan','Deus Trovão Voador','Rasengan do Clarão']),
('Ootsutsuki', 'divino', 'olhar', array['Chakra Divino Nobre','Chakra Divino Puro','Chakra da Deusa Ancestral'], array['Atração Celeste','Esferas da Verdade','Dimensão da Deusa']),
('Kurama', 'ilusao', 'mente', null::text[], array['Pintura Viva: genjutsu','Ilusão que Fere: genjutsu','Demônio Interior: genjutsu']),
('Clã de Juugo', 'corpo', 'fera', null::text[], array['Forma do Selo','Canhões do Corpo','Fúria Sábia']),
('Kamizuru', 'inseto', 'vento', null::text[], null::text[]),
('Abumi', 'vento', 'corpo', null::text[], null::text[]),
('Akado', 'selo', 'sombra', null::text[], null::text[]),
('Akame', 'agua', 'mente', null::text[], null::text[]),
('Akebino', 'lamina', 'fogo', null::text[], null::text[]),
('Família do Tsuchikage', 'terra', 'divino', null::text[], array['Rocha Leve: terra','Corpo de Rocha','Liberação de Poeira: Mundo Primitivo']),
('Fuuma', 'lamina', 'vento', null::text[], null::text[]),
('Gekkou', 'lamina', 'sombra', null::text[], null::text[]),
('Hagane', 'lamina', 'fera', null::text[], null::text[]),
('Haruno', 'corpo', 'mente', null::text[], null::text[]),
('Hijiri', 'terra', 'selo', null::text[], null::text[]),
('Hoshigaki', 'agua', 'fera', null::text[], array['Tubarão de Água','Prisão do Tubarão: água','Grande Tubarão de Água']),
('Ichiraku', 'corpo', 'fogo', null::text[], null::text[]),
('Irmãos Honrados', 'mente', 'lamina', null::text[], null::text[]),
('Kamizuki', 'vento', 'lamina', null::text[], null::text[]),
('Katou', 'mente', 'sombra', null::text[], null::text[]),
('Kazamatsuri', 'vento', 'agua', null::text[], null::text[]),
('Kinuta', 'vento', 'ilusao', null::text[], null::text[]),
('Kuriarare', 'lamina', 'selo', null::text[], null::text[]),
('Kurosuki', 'raio', 'lamina', null::text[], null::text[]),
('Maruboshi', 'agua', 'lamina', null::text[], null::text[]),
('Might', 'corpo', 'vento', null::text[], array['Lótus Primária','Pavão da Manhã: fogo','Elefante do Entardecer']),
('Mitarashi', 'fera', 'sombra', null::text[], null::text[]),
('Mitokado', 'selo', 'mente', null::text[], null::text[]),
('Momochi', 'agua', 'lamina', null::text[], array['Névoa Oculta','Dragão de Água Duplo','Execução Silenciosa: espada']),
('Morino', 'mente', 'sombra', null::text[], null::text[]),
('Munashi', 'lamina', 'terra', null::text[], null::text[]),
('Namiashi', 'sombra', 'lamina', null::text[], null::text[]),
('Nii', 'fogo', 'fera', null::text[], null::text[]),
('Nohara', 'agua', 'mente', null::text[], null::text[]),
('Oyashiro', 'lamina', 'terra', null::text[], null::text[]),
('Ringo', 'raio', 'corpo', null::text[], null::text[]),
('Rokusho', 'raio', 'agua', null::text[], null::text[]),
('Shimura', 'vento', 'sombra', null::text[], null::text[]),
('Shirakumo', 'vento', 'raio', null::text[], null::text[]),
('Suikazan', 'agua', 'selo', null::text[], null::text[]),
('Tatami', 'vento', 'fera', null::text[], null::text[]),
('Tazuna', 'madeira', 'agua', null::text[], null::text[]),
('Terumi', 'fogo', 'agua', null::text[], array['Cuspe de Lava: fogo','Névoa Ácida: vapor','Derretimento Total: lava']),
('Tobitake', 'mente', 'olhar', null::text[], null::text[]),
('Touji', 'lamina', 'fera', null::text[], null::text[]),
('Tsuchi', 'ilusao', 'vento', null::text[], null::text[]),
('Tsuchigumo', 'selo', 'inseto', null::text[], null::text[]),
('Tsurugi', 'corpo', 'agua', null::text[], null::text[]),
('Umino', 'agua', 'selo', null::text[], null::text[]),
('Utatane', 'mente', 'agua', null::text[], null::text[]),
('Uzuki', 'sombra', 'agua', null::text[], null::text[]),
('Wasabi', 'fera', 'terra', null::text[], null::text[]),
('Yakushi', 'mente', 'corpo', null::text[], null::text[]),
('Yamashiro', 'fera', 'sombra', null::text[], null::text[]),
('Yotsuki', 'raio', 'corpo', null::text[], array['Braço de Raio','Bomba de Raio','Oito Caudas de Raio']),
('Yuuhi', 'ilusao', 'madeira', null::text[], null::text[])
) x(name, e1, e2, aw, mv) where c.name = x.name;
update kv_clans c set gift = coalesce(c.kekkei, e.gift || ' ' || regexp_replace(c.name, '^.* ', '')), moves = coalesce(c.moves, e.moves) from kv_essences e where e.id = c.e1;

-- 2. Pureza: 0 a 100. Quem chega de fora tem sangue comum; casar dentro do clã soma 20 por geração.
alter table kv_residents add column if not exists purity int, add column if not exists blood numeric, add column if not exists kekkei2 text, add column if not exists clan2_id int references kv_clans(id);
create or replace function kv_pure_stage(p int) returns int language sql immutable as $$ select case when coalesce(p, 0) >= 95 then 3 when p >= 80 then 2 when p >= 60 then 1 else 0 end $$;
create or replace function kv_pure_cap(p int) returns int language sql immutable as $$ select (array[100, 110, 125, 150])[kv_pure_stage(p) + 1] $$;
create or replace function kv_blood_set() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.clan_id is null then new.purity := 0;
  elsif new.purity is null or (new.father_id is null and new.mother_id is null and (tg_op = 'INSERT' or new.clan_id is distinct from old.clan_id or new.char_id is distinct from old.char_id)) then
    new.purity := case when new.char_id is not null and new.kekkei is not null then 55 when new.kekkei is not null then 50 else 35 end;
  end if;
  new.blood := case when new.kekkei is null then 1 else (array[1.1, 1.18, 1.28, 1.4])[kv_pure_stage(new.purity) + 1] + coalesce((select 0.03 * least(depth, 5) from kv_clans where id = new.clan_id), 0) end + case when new.kekkei2 is not null then 0.10 else 0 end;
  return new;
end $$;
drop trigger if exists kv_zz_blood on kv_residents;
create trigger kv_zz_blood before insert or update of clan_id, kekkei, kekkei2, purity, char_id on kv_residents for each row execute function kv_blood_set();

create or replace function kv_kin(a bigint, b bigint) returns boolean language sql stable set search_path to 'public' as $$
  with recursive ua(id, d) as (select a, 0 union select x, d + 1 from ua join kv_residents r on r.id = ua.id, unnest(array[r.father_id, r.mother_id]) x where x is not null and d < 3),
    ub(id, d) as (select b, 0 union select x, d + 1 from ub join kv_residents r on r.id = ub.id, unnest(array[r.father_id, r.mother_id]) x where x is not null and d < 3)
  select exists (select 1 from ua join ub using (id)) $$;
create or replace function kv_child_purity(mom kv_residents, dad kv_residents, p_clan int) returns int language sql immutable as $$
  select case when p_clan is null then 0 when mom.clan_id = dad.clan_id then least(100, round((coalesce(mom.purity, 0) + coalesce(dad.purity, 0)) / 2.0)::int + 20)
    else round(coalesce(case when mom.clan_id = p_clan then mom.purity else dad.purity end, 0) / 2.0)::int + 10 end $$;

-- 3. Clã novo: junta os dois nomes, sorteia uma das 4 variantes e usa a receita das essências
create or replace function kv_mix_name(a text, b text) returns text language sql immutable as $$
  with p as (select regexp_replace(regexp_replace(a, '( [0-9]+)+$', ''), '^.* ', '') x, regexp_replace(regexp_replace(b, '( [0-9]+)+$', ''), '^.* ', '') y) select initcap(left(left(x, greatest(2, ceil(length(x) / 2.0)::int)) || lower(right(y, greatest(2, ceil(length(y) / 2.0)::int))), 16)) from p $$;
create or replace function kv_mutate(v uuid, ca int, cb int, p_child text, p_variant int default null) returns int language plpgsql set search_path to 'public' as $$
declare a kv_clans; b kv_clans; vl kv_villages; k int; x text; y text; rc kv_recipes; cid int; nm text; kk text; i int := 1; z double precision := random();
begin
  select * into a from kv_clans where id = least(ca, cb); select * into b from kv_clans where id = greatest(ca, cb);
  if a.id is null or b.id is null or a.id = b.id or a.e1 is null or b.e1 is null then return null; end if;
  k := coalesce(p_variant, case when z < 0.40 then 1 when z < 0.65 then 2 when z < 0.90 then 3 else 4 end);
  select id into cid from kv_clans where custom and parent_a = a.id and parent_b = b.id and variant = k;
  if cid is not null then return cid; end if;
  x := case when k in (2, 4) then a.e2 else a.e1 end; y := case when k in (3, 4) then b.e2 else b.e1 end;
  select * into rc from kv_recipes r where (r.a = x and r.b = y) or (r.a = y and r.b = x);
  select * into vl from kv_villages where id = v;
  nm := case when k in (2, 4) then kv_mix_name(b.name, a.name) else kv_mix_name(a.name, b.name) end;
  while exists (select 1 from kv_clans where lower(name) = lower(nm || case when i > 1 then ' ' || i else '' end)) loop i := i + 1; end loop;
  if i > 1 then nm := nm || ' ' || i; end if;
  kk := rc.name || case when exists (select 1 from kv_clans where kekkei = rc.name) then ' ' || nm else '' end;
  insert into kv_clans(name, specialty, kekkei, gift, kekkei_desc, kekkei_attr, color, rarity, e1, e2, moves, custom, named, depth, parent_a, parent_b, variant, founder_village, founder_owner, founder_name, founder_vname, found_at)
  values (nm, case when k in (2, 4) then b.specialty else a.specialty end, kk, kk, rc.story, rc.attr,
    '#' || (select string_agg(lpad(to_hex((('x' || substr(a.color, p, 2))::bit(8)::int * (5 - k) + ('x' || substr(b.color, p, 2))::bit(8)::int * k) / 5), 2, '0'), '' order by p) from unnest(array[2, 4, 6]) p),
    0, x, case when x <> y then y when a.e1 <> x then a.e1 when a.e2 <> x then a.e2 else b.e2 end, rc.moves, true, false, greatest(a.depth, b.depth) + 1, a.id, b.id, k, v, vl.owner, p_child, vl.name, now())
  on conflict (parent_a, parent_b, variant) where custom do nothing returning id into cid;
  if cid is null then select id into cid from kv_clans where custom and parent_a = a.id and parent_b = b.id and variant = k; end if;
  return cid;
end $$;

-- 4. Nascimento
create or replace function kv_birth(mom kv_residents) returns bigint language plpgsql as $function$
declare
  dad kv_residents; cm kv_clans; cd kv_clans; ck kv_clans; child_clan int; child_kk text := null; kk2 text := null; clan2 int; z double precision := random(); mut int; fresh boolean := false;
  s text := case when random() < 0.5 then 'M' else 'F' end; inb int := 0; tr text[]; pur int := 0; st int; cap int;
  attrs text[] := array['atk','def','chakra','intel','speed','charisma']; vals int[] := '{}';
  i int; pa numeric; ma numeric; val numeric; bonus numeric; profs int; legend boolean; rid bigint; nm text;
begin
  select * into dad from kv_residents where id = mom.spouse_id;
  if dad.id is null then return null; end if;
  select * into cm from kv_clans where id = mom.clan_id;
  select * into cd from kv_clans where id = dad.clan_id;
  nm := kv_pick_name(mom.village_id, s);
  -- consanguinidade: só conta quando os pais têm um antepassado em comum nas últimas 3 gerações
  inb := case when kv_kin(mom.id, dad.id) then greatest(mom.inbreeding, dad.inbreeding) + 1 else greatest(0, greatest(mom.inbreeding, dad.inbreeding) - 1) end;
  if cm.id is not null and cd.id is not null and cm.id = cd.id then
    child_clan := cm.id; pur := kv_child_purity(mom, dad, child_clan);
    if (cm.kekkei is not null and (pur >= 80 or random() < 0.9)) or (cm.kekkei is null and pur >= 60) then child_kk := coalesce(cm.kekkei, cm.gift); end if;
    -- dentro do clã, a segunda habilidade de um dos pais segue adiante em 30% dos filhos
    if coalesce(dad.kekkei2, mom.kekkei2) is not null and child_kk is not null and random() < 0.3 then kk2 := coalesce(dad.kekkei2, mom.kekkei2); clan2 := case when dad.kekkei2 is not null then dad.clan2_id else mom.clan2_id end; end if;
  elsif cm.id is not null and cd.id is not null then
    -- clãs diferentes: 10% mutação (clã novo), 30% herda as duas habilidades sem misturar, 60% só a de um dos pais
    if z < 0.10 then
      mut := kv_mutate(mom.village_id, dad.clan_id, mom.clan_id, nm);
    end if;
    if mut is not null then child_clan := mut; pur := 60; select kekkei, found_at = now() into child_kk, fresh from kv_clans where id = mut;
    else
      -- sangue mutante domina: o clã novo tem mais chance de seguir adiante
      if random() < (case when cd.depth > cm.depth then 0.75 when cd.depth < cm.depth then 0.25 else 0.5 end) then child_clan := cd.id; child_kk := dad.kekkei; else child_clan := cm.id; child_kk := mom.kekkei; end if;
      if z >= 0.10 and z < 0.40 then
        if child_kk is null then child_clan := case when child_clan = cm.id then cd.id else cm.id end; child_kk := coalesce(mom.kekkei, dad.kekkei);
        else kk2 := nullif(case when child_clan = cm.id then dad.kekkei else mom.kekkei end, child_kk); clan2 := case when kk2 is not null then case when child_clan = cm.id then cd.id else cm.id end end; end if;
      end if;
      pur := kv_child_purity(mom, dad, child_clan);
    end if;
  elsif cm.id is not null or cd.id is not null then
    child_clan := coalesce(cm.id, cd.id); pur := kv_child_purity(mom, dad, child_clan);
    if coalesce(mom.kekkei, dad.kekkei) is not null and random() < 0.4 then child_kk := coalesce(mom.kekkei, dad.kekkei); end if;
  end if;
  tr := kv_rand_traits(inb, mom.traits || dad.traits);
  legend := 'sangue_lendario' = any(mom.traits || dad.traits);
  if legend and not 'sangue_lendario' = any(tr) then tr := ('sangue_lendario' || tr)[1:2]; end if;
  select count(*) into profs from kv_residents where village_id = mom.village_id and status = 'morador' and job = 'professor';
  bonus := kv_bld(mom.village_id, 'academia') * 2 + least(profs, 3);
  select * into ck from kv_clans where id = child_clan;
  st := kv_pure_stage(pur); cap := greatest(kv_pure_cap(pur), case when legend then 120 else 100 end);
  for i in 1..6 loop
    execute format('select ($1).%I, ($2).%I', attrs[i], attrs[i]) into pa, ma using mom, dad;
    val := (pa + ma) / 2.0 * (1 + (-0.10 + random() * 0.25)) + bonus;
    if legend then val := val * 1.2; end if;
    val := val + (array[0, 1, 3, 6])[st + 1];
    if attrs[i] in (ck.specialty, ck.kekkei_attr) then val := val + (array[0, 3, 7, 12])[st + 1]; end if;
    if child_kk is not null and ck.kekkei_attr = attrs[i] then val := val + 3; end if;
    if kk2 is not null and attrs[i] = (select kekkei_attr from kv_clans where id = clan2) then val := val + 3; end if;
    if mut is not null then val := val + 4 + 2 * least(ck.depth, 5); end if;
    vals := vals || kv_clamp(round(val), 1, cap)::int;
  end loop;
  insert into kv_residents(village_id, name, sex, born_at, lifespan, father_id, mother_id, clan_id, kekkei, generation, inbreeding,
      atk, def, chakra, intel, speed, charisma, traits, role, happiness, purity, kekkei2, clan2_id)
  values (mom.village_id, nm, s, now(), kv_lifespan(tr) + case when ck.name = 'Uzumaki' then 10 else 0 end,
      dad.id, mom.id, child_clan, child_kk, greatest(mom.generation, dad.generation) + 1, inb,
      vals[1], vals[2], vals[3], vals[4], vals[5], vals[6], tr, 'civil', 70, pur, kk2, clan2)
  returning id into rid;
  update kv_residents set children = children + 1, pregnant_until = null where id = mom.id;
  update kv_residents set children = children + 1 where id = dad.id;
  update kv_residents set mood = mood + 8 where id in (mom.id, dad.id);
  perform kv_log_add(mom.village_id, 'nascimento',
    format('%s nasceu, filh%s de %s e %s%s.%s%s', nm, case when s='M' then 'o' else 'a' end, dad.name, mom.name,
      case when child_kk is not null then ' — herdou ' || child_kk || coalesce(' e também ' || kk2, '') else '' end,
      case when mut is not null and fresh then format(' MUTAÇÃO! O sangue %s e %s criou uma kekkei genkai nunca vista. Dê um nome ao novo clã na aba Clãs e linhagens.', cd.name, cm.name) when mut is not null then format(' Mutação: o sangue do clã %s despertou.', ck.name)
        when st = 3 then format(' Linhagem primordial do clã %s!', ck.name) when st = 2 then format(' Linhagem pura do clã %s.', ck.name) else '' end,
      case when 'prodigio' = any(tr) then ' Um prodígio!' else '' end));
  if 'prodigio' = any(tr) or mut is not null or legend or st = 3 then
    perform kv_feed_add('nascimento', format('Nasceu %s em %s%s.', nm, (select name from kv_villages where id = mom.village_id),
      case when mut is not null then ', com uma mutação de ' || cd.name || ' e ' || cm.name when st = 3 then ', de linhagem primordial ' || ck.name when legend then ', com sangue de lendário' else ', um prodígio' end), mom.village_id);
  end if;
  update kv_villages set record = jsonb_set(record, '{births}', to_jsonb(coalesce((record->>'births')::int,0) + 1)) where id = mom.village_id;
  return rid;
end $function$;

-- 5. Força, golpes e limites acompanham a pureza (textos trocados nas funções atuais)
create or replace function pg_temp.kv_sub(fn text, x text, y text, n int default 1) returns void language plpgsql as $$
declare d text; c int; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = fn and pronamespace = 'public'::regnamespace;
  c := (length(d) - length(replace(d, x, ''))) / length(x);
  if c <> n then raise exception '%: esperava % trecho(s), achei %: %', fn, n, c, x; end if;
  execute replace(d, x, y);
end $$;
do $do$ begin
  perform pg_temp.kv_sub('kv_power', $q$case when r.kekkei is not null then 1.1 else 1 end$q$, $q$coalesce(r.blood, case when r.kekkei is not null then 1.1 else 1 end)$q$);
  perform pg_temp.kv_sub('kv_train', 'greatest(100,', 'greatest(kv_pure_cap(purity),', 5);
  perform pg_temp.kv_sub('kv_graduate', 'greatest(100,', 'greatest(kv_pure_cap(purity),', 5);
  perform pg_temp.kv_sub('kv_jonin_apply', 'greatest(100,', 'greatest(kv_pure_cap(purity),', 5);
  perform pg_temp.kv_sub('kv_pick_jonin', 'greatest(100,', 'greatest(kv_pure_cap(purity),', 5);
  perform pg_temp.kv_sub('kv_kit', $q$  if r.sage > 0 then$q$, $q$  -- golpes de linhagem: só para quem despertou o sangue do clã
  if r.kekkei is not null and r.purity >= 60 then js := js || coalesce((select jsonb_agg(jsonb_build_object('n', m, 'own', true) order by o) from kv_clans k2, unnest(k2.moves) with ordinality q2(m, o) where k2.id = r.clan_id and o <= kv_pure_stage(r.purity) and not js @> jsonb_build_array(jsonb_build_object('n', m))), '[]'); end if;
  if r.kekkei2 is not null then js := js || coalesce((select jsonb_build_array(jsonb_build_object('n', k3.moves[1], 'own', true)) from kv_clans k3 where k3.id = r.clan2_id and k3.moves is not null), '[]'); end if;
  if r.sage > 0 then$q$);
  perform pg_temp.kv_sub('kv_family', $q$'kekkei', r.kekkei,$q$, $q$'kekkei', r.kekkei, 'purity', r.purity,$q$);
  perform pg_temp.kv_sub('kv_state', $q$(select jsonb_agg(to_jsonb(c) order by c.id) from kv_clans c)$q$, $q$(select jsonb_agg(jsonb_strip_nulls(to_jsonb(c) - '{moves,awakens,e1,e2,gift,founder_village,founder_owner,founder_name,founder_vname,found_at,hiden}'::text[] || case when c.founder_owner = v.owner then '{"mine":true}' else '{}'::jsonb end) order by c.id) from kv_clans c)$q$);
end $do$;

-- 6. Quem já existe: recalcula por geração
do $$ declare g int; begin
  update kv_residents set purity = null where father_id is null and mother_id is null;
  for g in 2..(select coalesce(max(generation), 1) from kv_residents) loop
    update kv_residents k set purity = kv_child_purity(m, d, k.clan_id), inbreeding = case when kv_kin(m.id, d.id) then greatest(m.inbreeding, d.inbreeding) + 1 else 0 end
    from kv_residents m, kv_residents d where k.generation = g and m.id = k.mother_id and d.id = k.father_id;
  end loop;
  update kv_residents set purity = null where purity is null;
end $$;
do $$ declare r record; cid int; begin
  for r in select k.id, k.village_id, k.name, m.clan_id mc, d.clan_id dc from kv_residents k join kv_residents m on m.id = k.mother_id join kv_residents d on d.id = k.father_id where k.kekkei like 'Mutação%' and m.clan_id <> d.clan_id loop
    cid := kv_mutate(r.village_id, r.dc, r.mc, r.name, 1);
    update kv_residents set clan_id = cid, kekkei = (select kekkei from kv_clans where id = cid), purity = 60 where id = r.id;
  end loop;
end $$;

-- 7. Dar nome, logo e imagem ao clã
create or replace function kv_art_ok(p text, p_max int) returns boolean language sql immutable as $$ select p is null or p = '' or (length(p) <= p_max and p ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$') $$;
create or replace function kv_clan_found(p_clan int, p_name text, p_kekkei text, p_color text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c kv_clans; nm text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'); kk text := regexp_replace(btrim(coalesce(p_kekkei, '')), '\s+', ' ', 'g');
begin
  select * into c from kv_clans where id = p_clan and custom for update;
  if c.id is null or c.founder_owner is distinct from v.owner then raise exception 'Só quem criou este clã pode dar nome a ele.'; end if;
  if c.named then raise exception 'Este clã já tem nome.'; end if;
  if nm !~ '^[[:alpha:]][[:alpha:] ''-]{1,18}[[:alpha:]]$' then raise exception 'O nome do clã precisa ter de 3 a 20 letras.'; end if;
  if kk !~ '^[[:alpha:]][[:alpha:][:digit:] :''-]{2,38}$' then raise exception 'O nome da kekkei genkai precisa ter de 4 a 40 letras.'; end if;
  if exists (select 1 from kv_clans where id <> c.id and lower(name) = lower(nm)) then raise exception 'Já existe um clã com esse nome.'; end if;
  if exists (select 1 from kv_clans where id <> c.id and lower(coalesce(kekkei, gift)) = lower(kk)) then raise exception 'Já existe uma kekkei genkai com esse nome.'; end if;
  if p_color !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor inválida.'; end if;
  update kv_clans set name = nm, kekkei = kk, gift = kk, color = lower(p_color), named = true, rarity = 0.3 where id = c.id;
  update kv_residents set kekkei = kk where kekkei = c.kekkei;
  update kv_residents set kekkei2 = kk where kekkei2 = c.kekkei;
  update kv_villages set prestige = prestige + 50 where id = v.id;
  perform kv_log_add(v.id, 'nascimento', format('Nasce o clã %s, com a kekkei genkai %s! (+50 prestígio)', nm, kk));
  perform kv_feed_add('nascimento', format('%s fundou o clã %s, com a kekkei genkai %s (%s + %s).', v.name, nm, kk, (select name from kv_clans where id = c.parent_a), (select name from kv_clans where id = c.parent_b)), v.id);
  return jsonb_build_object('id', c.id);
end $$;
create or replace function kv_clan_art_set(p_clan int, p_crest jsonb default null, p_logo text default null, p_image text default null) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c kv_clans;
begin
  select * into c from kv_clans where id = p_clan for update;
  if c.id is null then raise exception 'Clã não encontrado.'; end if;
  if not v.master and (not c.custom or c.founder_owner is distinct from v.owner) then raise exception 'Só quem criou este clã pode trocar o logo e a imagem.'; end if;
  if not kv_art_ok(p_logo, 45000) or not kv_art_ok(p_image, 160000) then raise exception 'Imagem inválida ou grande demais.'; end if;
  if p_crest is not null and (jsonb_typeof(p_crest) <> 'object' or length(p_crest::text) > 160 or coalesce(p_crest->>'s', '') !~ '^[a-z0-9_]{1,20}$' or coalesce(p_crest->>'f', '') !~ '^[a-z]{1,12}$' or coalesce(p_crest->>'a', '') !~ '^#[0-9a-fA-F]{6}$' or coalesce(p_crest->>'b', '') !~ '^#[0-9a-fA-F]{6}$') then raise exception 'Logo inválido.'; end if;
  -- null mantém o que estava; texto vazio apaga
  insert into kv_clan_art(clan_id, logo, image) values (c.id, nullif(p_logo, ''), nullif(p_image, ''))
  on conflict (clan_id) do update set logo = case when p_logo is null then kv_clan_art.logo else nullif(p_logo, '') end, image = case when p_image is null then kv_clan_art.image else nullif(p_image, '') end;
  update kv_clans set crest = coalesce(p_crest, crest), art_at = case when exists (select 1 from kv_clan_art where clan_id = c.id and (logo is not null or image is not null)) then now() end where id = c.id;
  return true;
end $$;
create or replace function kv_clan_logos(p_ids int[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(clan_id, logo), '{}') from kv_clan_art where clan_id = any(p_ids[1:60]) and logo is not null $$;
create or replace function kv_clan_page(p_clan int) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform kv_require_village();
  return (select jsonb_build_object('image', a.image, 'world', (select count(*) from kv_residents r join kv_villages x on x.id = r.village_id where r.clan_id = c.id and r.status = 'morador' and x.status = 'ativa'),
    'top', (select coalesce(jsonb_agg(t), '[]') from (select x.name village, count(*) n, max(r.purity) purity from kv_residents r join kv_villages x on x.id = r.village_id where r.clan_id = c.id and r.status = 'morador' and x.status = 'ativa' and not x.master group by x.name order by max(r.purity) desc, count(*) desc limit 5) t))
    from kv_clans c left join kv_clan_art a on a.clan_id = c.id where c.id = p_clan);
end $$;
-- livro genético: essências, ficha de cada clã e o que o mundo já descobriu
create or replace function kv_codex() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform kv_require_village();
  return jsonb_build_object('essences', (select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by ord) from kv_essences), 'recipes', (select count(*) from kv_recipes),
    'clans', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id, 'e1', e1, 'e2', e2, 'gift', gift, 'awakens', awakens, 'moves', moves, 'founder', founder_name, 'village', founder_vname, 'at', found_at)) order by id) from kv_clans));
end $$;
-- antepassados (3 gerações) de quem nasceu na vila, para avisar de parentesco na tela de casamentos
create or replace function kv_ancestors() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return (with recursive up(root, id, d) as (select id, id, 0 from kv_residents where village_id = v.id and status = 'morador' and (father_id is not null or mother_id is not null)
      union select root, x, d + 1 from up join kv_residents r on r.id = up.id, unnest(array[r.father_id, r.mother_id]) x where x is not null and d < 3)
    select coalesce(jsonb_object_agg(root, l), '{}') from (select root, jsonb_agg(distinct id) l from up where d > 0 group by root) q);
end $$;
do $do$ declare f text; begin
  foreach f in array array['kv_blood_set()','kv_kin(bigint,bigint)','kv_child_purity(kv_residents,kv_residents,int)','kv_mix_name(text,text)','kv_mutate(uuid,int,int,text,int)','kv_birth(kv_residents)','kv_art_ok(text,int)','kv_pure_stage(int)','kv_pure_cap(int)'] loop execute 'revoke all on function ' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['kv_clan_found(int,text,text,text)','kv_clan_art_set(int,jsonb,text,text)','kv_clan_logos(int[])','kv_clan_page(int)','kv_codex()','kv_ancestors()'] loop execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated'; end loop;
end $do$;
notify pgrst, 'reload schema';
