-- KageVillage 0024: jutsus e elementos próprios de cada personagem do anime, treino sábio (3 lugares, 3 dias) e árvore genealógica.
alter table kv_characters add column if not exists elements text[], add column if not exists jutsus text[];
alter table kv_exam_ninjas add column if not exists moves text[];
alter table kv_residents add column if not exists sage int not null default 0, add column if not exists sage_place text;
update kv_characters c set elements = case when d.e = 'nenhum' then '{}' else string_to_array(d.e, ',') end, jutsus = string_to_array(d.j, ',')
from (select split_part(l, '|', 1) n, split_part(l, '|', 2) e, split_part(l, '|', 3) j from regexp_split_to_table($t$Hagoromo Ootsutsuki|fogo,água,vento,raio,terra,yin,yang|Criação de Todas as Coisas,Selo do Chibaku Tensei,Rinnegan: Atração Divina,Esferas da Verdade
Kaguya Ootsutsuki|fogo,água,vento,raio,terra,yin,yang|Troca de Dimensão,Osso Assassino de Cinzas,80 Deuses: Punhos de Vácuo,Esfera da Verdade em Expansão
Hamura Ootsutsuki|vento,yin,yang|Tenseigan: Explosão Prateada,Esferas da Verdade,Punho Suave Celestial
Indra Ootsutsuki|fogo,raio,yin|Susanoo de Indra,Flecha de Indra,Amaterasu
Ashura Ootsutsuki|vento,madeira,yang|Avatar de Ashura,Rasengan,Mil Braços de Madeira
Sasuke Uchiha|raio,fogo|Chidori,Kirin,Amaterasu,Bola de Fogo,Susanoo,Lâmina Chidori
Itachi Uchiha|fogo,água|Tsukuyomi,Amaterasu,Susanoo,Genjutsu dos Corvos,Bola de Fogo
Naruto Uzumaki|vento|Rasengan,Clones das Sombras,Rasenshuriken,Rasengan Gigante,Jutsu Sexy
Kakashi Hatake|raio,água,terra,fogo|Raikiri,Kamui,Dragão de Água,Invocação dos Cães Ninja,Mil Anos de Dor
Sakura Haruno|terra,água|Impacto da Flor de Cerejeira,Selo da Força de Cem,Palma Mística,Soco que racha o chão
Guy Might|fogo,raio|Tigre do Meio-dia,Pavão da Manhã,Furacão da Folha,Guy da Noite,Lótus Reversa
Gaara|vento,terra|Caixão de Areia,Funeral do Deserto,Escudo de Areia,Tsunami de Areia
Sasori|vento|Cem Marionetes Vermelhas,Areia de Ferro,Marionete Hiruko,Agulhas envenenadas
Deidara|terra|Argila Explosiva C1,Dragão de Argila C2,C4 Karura,Arte Suprema C0 explosiva
Kabuto Yakushi|água,terra|Bisturi de Chakra,Edo Tensei,Palma Mística,Modo Sábio das Cobras
Jiraiya|fogo,terra|Rasengan,Invocação: Gamabunta,Bola de Fogo com Óleo de Sapo,Pântano Escuro de terra,Agulhas de Cabelo
Orochimaru|vento,fogo,terra|Mãos de Serpentes das Sombras,Espada Kusanagi,Invocação: Rashomon,Edo Tensei
Minato Namikaze|vento,raio,fogo|Deus do Trovão Voador,Rasengan,Kunai do Relâmpago Amarelo,Selo do Ceifador
Kisame Hoshigaki|água|Tubarão de Água,Mil Tubarões famintos,Prisão de Água,Golpe da Samehada
Tsunade Senju|água,terra,fogo|Chute do Calcanhar Celestial,Renascimento: Cem Curas,Soco monstruoso,Invocação: Katsuyu
Tobi|fogo,madeira|Kamui,Explosão de Fogo em Redemoinho,Corrente do Ceifador,Intangível: ataque pelas costas
Kakuzu|terra,fogo,vento,raio,água|Máscara de Fogo: Chamas em Massa,Pele de terra,Máscara de Vento: Dano por Pressão,Fios Negros
Konan|vento|Dança do Papel de Deus,Shuriken de Papel,Mar de Papel-bomba
Pain|fogo,água,vento,raio,terra|Shinra Tensei,Chibaku Tensei,Atração Universal,Mísseis de Asura com explosão
Hiruzen Sarutobi|fogo,terra,água,vento,raio|Bala de Dragão de Fogo,Dragão de Terra,Invocação: Enma,Shuriken Clones das Sombras,Selo do Ceifador
Hashirama Senju|madeira,terra,água|Nascimento do Mundo das Árvores: madeira,Dragão de Madeira,Mil Mãos de Madeira,Golem de Madeira
Tobirama Senju|água,raio|Dragão de Água,Deus do Trovão Voador,Lâmina de Água,Edo Tensei
Izuna Uchiha|fogo|Bola de Fogo,Susanoo,Corte de espada Uchiha
Fugaku Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan,Mangekyou: Genjutsu
Killer Bee|raio,água|Lariat,Dança das Oito Espadas,Bijuu Dama,Tinta do Polvo de água
Sakumo Hatake|raio|Lâmina de Chakra Branco,Presa Branca: corte de espada,Invocação dos Cães Ninja
Shisui Uchiha|fogo|Kotoamatsukami genjutsu,Teletransporte Relâmpago,Susanoo Verde,Bola de Fogo
A|raio|Armadura de Raio,Bomba de Liger com raio,Chute Guilhotina de Raio
Rasa|vento,terra|Areia de Ouro,Sepultamento Imperial de areia dourada
Hanzou|fogo,água|Névoa Venenosa de Ibuse,Invocação: Ibuse,Foice de corrente
Yagura|água|Espelho de Água,Bijuu Dama,Coral de Água
Danzou Shimura|vento|Izanagi ilusório,Kotoamatsukami genjutsu,Esferas de Vácuo de vento,Selo dos Quatro Símbolos
Oonoki|terra,fogo,vento|Liberação de Poeira: Mundo Primário,Punho de Pedra gigante,Rocha Ultraleve
Mei Terumi|lava,água,vapor,fogo,terra|Lava: Monstro Derretido,Névoa Ácida,Dragão de Água
Madara Uchiha|fogo,madeira,terra,água,vento,raio|Grande Aniquilação de Fogo,Susanoo Perfeito,Meteoro: Choque Celestial de pedra,Limbo
Mito Uzumaki|água|Correntes Seladoras,Selo das Nove Caudas,Selo da Força de Cem
Muu|terra,fogo,vento|Liberação de Poeira: Desintegração,Invisível: ataque pelas costas,Divisão de Corpo
Third Raikage|raio|Lança do Inferno: Raio Negro,Armadura de Raio
Gengetsu Hoozuki|água,fogo|Genjutsu do Molusco,Tartaruga de Vapor explosiva,Pistola de Água
Duy Might|fogo|Oito Portões Internos,Chute da Folha,Lótus Primária
Rock Lee|nenhum|Lótus Primária,Lótus Reversa,Furacão da Folha,Punho Bêbado
Zabuza Momochi|água|Assassinato Silencioso na Névoa,Dragão de Água,Prisão de Água,Corte da Decapitadora: espada
Anko Mitarashi|fogo|Mãos de Serpentes das Sombras,Serpente Gêmea,Dragão de Fogo
Hinata Hyuuga|fogo,raio|Punhos Suaves do Leão Gêmeo,64 Palmas de Proteção,Punho Suave
Neji Hyuuga|fogo,água,terra|64 Palmas dos Oito Trigramas,Rotação Celestial,Palma de Vácuo,Punho Suave
Sai|terra,água|Pergaminho das Feras de Tinta,Leões de Tinta,Clone de Tinta
Suigetsu Houzuki|água|Corpo de Água,Pistola de Água,Corte da Decapitadora: espada
Yamato|madeira,água,terra|Casa de Madeira,Prisão de Madeira,Clone de Madeira
Shikamaru Nara|fogo,terra,yin|Possessão da Sombra,Estrangulamento da Sombra,Costura da Sombra
Chouji Akimichi|terra,fogo,yang|Tanque de Carne Humano,Expansão Total,Modo Borboleta: Soco Final
Ino Yamanaka|água,terra,yin|Transferência de Mente,Perturbação de Mente,Barreira de Flores com papel-bomba
Iruka Umino|fogo,água|Shuriken Gigante,Barreira de Selos,Armadilha de fios
Haku|gelo,água,vento|Espelhos Demoníacos de Gelo,Mil Agulhas Voadoras de Água,Agulhas certeiras
Temari|vento|Lâmina de Vento,Dança da Doninha Cortante de vento,Rede de Vento
Hidan|nenhum|Ritual de Jashin: Maldição,Foice de Três Lâminas
Tayuya|nenhum|Flauta Demoníaca: genjutsu,Invocação dos Doki
Zetsu|madeira,terra|Efêmera: emboscada pela terra,Esporos de Madeira
Karin|nenhum|Olho Mental de Kagura,Correntes de Chakra,Mordida de Cura
Juugo|terra|Transformação Sábia,Canhões de Pistão explosivos,Punho do Selo Maldito
Shino Aburame|fogo,terra,yang|Muro de Insetos,Clone de Insetos,Esfera de Insetos
Kimimaro Kaguya|nenhum|Dança das Samambaias de osso,Dança da Camélia: espada de osso,Balas de Osso
Kiba Inuzuka|terra|Presa sobre Presa,Lobo de Duas Cabeças,Clone Fera
Tenten|nenhum|Dragões Gêmeos Ascendentes: chuva de kunai,Pergaminho de Armas: shurikens,Bashosen de vento
Shizune|nenhum|Agulhas Ocultas envenenadas,Névoa Venenosa,Palma Mística
Kankuro|terra,raio|Marionete Corvo,Marionete Formiga Negra: Caixão,Marionete Salamandra
Kurenai Yuuhi|nenhum|Prisão da Árvore: genjutsu,Genjutsu das Pétalas
Asuma Sarutobi|vento,fogo|Lâminas de Chakra de vento,Cinzas Ardentes de fogo,Dança do Vento cortante
Kushina Uzumaki|água,vento|Correntes de Chakra,Selo dos Quatro Símbolos,Mechas Vermelhas da Fúria
Hayate Gekkou|nenhum|Dança da Lua Crescente: espada,Clones das Sombras
Jiroubou|terra|Prisão de Terra,Soco Esmagador,Esfera de Terra gigante
Kidoumaru|nenhum|Teia de Aranha: fios,Arco de Guerra: flecha dourada,Invocação: Kyodaigumo
Sakon|nenhum|Rajada de Socos Múltiplos,Parasita Demoníaco
Ukon|nenhum|Parasita Demoníaco,Rajada de Socos Múltiplos
Raiga Kurosuki|raio|Presas do Trovão: raio,Bola de Raio
Shibi Aburame|fogo,terra|Muro de Insetos,Tornado de Insetos
Chouza Akimichi|terra|Expansão Total,Tanque de Carne Humano,Golpe de Bastão gigante
Chiyo|nenhum|Dez Marionetes de Chikamatsu,Transferência da Própria Vida,Fios de Chakra
Yashamaru|nenhum|Chuva de kunais,Colete de papel-bomba
Furido|vento,fogo,raio|Corrente de Vento cortante,Lâmina de Vento
Hiashi Hyuuga|fogo,terra|64 Palmas dos Oito Trigramas,Palma de Vácuo,Rotação Celestial
Hizashi Hyuuga|fogo|Punho Suave,Palma de Vácuo
Yugao Uzuki|água|Dança da Lua Crescente: espada,Lâmina da Névoa Lunar
Inoichi Yamanaka|água|Transferência de Mente,Leitura de Mente
Fu Yamanaka|água|Transferência de Mente,Marionete com troca de mente
Tsume Inuzuka|terra|Presa sobre Presa,Garras Ferozes
Baki|vento|Espada de Vento,Lâmina de Vento
Yugito Nii|fogo,raio|Bola de Fogo Azul,Garras do Gato Demônio,Bijuu Dama
Chiriku|fogo|Mil Braços de Bronze: rajada de socos,Barreira do Templo do Fogo
Yakumo Kurama|nenhum|Genjutsu que vira realidade,Pintura Amaldiçoada: genjutsu
Shikaku Nara|terra,yin|Possessão da Sombra,Agulhas da Sombra
Guren|cristal,terra|Dragão de Cristal,Shuriken de Cristal,Prisão de Cristal
Samui|raio|Corte de Raio,Lâmina Samui: espada
Dan Katou|nenhum|Transformação em Espírito,Selo Espiritual
Ibiki Morino|fogo|Câmara de Tortura,Interrogatório: genjutsu
Yahiko|água|Jato de Água,Dragão de Água,Rajada de socos
Hiruko|vento,terra,raio|Quimera das Feras,Lâmina de Vento Selvagem
Utakata|água|Bolhas de Sabão de água,Clone de Bolha explosivo,Ácido do Seis Caudas
Fuu|vento|Pó de Escamas de insetos,Asas do Sete Caudas: vento
Roushi|lava,fogo,terra|Armadura de Lava,Punho de Lava
Han|vapor,fogo,água|Soco a Vapor,Armadura de Vapor
Chojuro|água|Hiramekarei: espada gigante,Lâmina de Chakra
Ao|água|Byakugan,Muralha de Água
Kurotsuchi|lava,terra,água,fogo|Lava: Cal Viva,Punho de Pedra
Darui|raio,água,tempestade|Raio Negro,Circo de Laser: raio,Muralha de Água
Shii|raio|Clarão de Raio,Genjutsu do Pilar de Luz
Torune Aburame|terra|Insetos Venenosos,Mão de Insetos venenosos
Mifune|nenhum|Saque Relâmpago da espada: Iai,Corte de espada Kurosawa
Fuguki Suikazan|água|Agulhas de Cabelo,Golpe da Samehada
Gari|explosão,terra|Punho Explosivo,Mina de Terra explosiva
Kitsuchi|terra|Montanha-sanduíche de terra,Golem de Pedra
Kagami Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan
Pakura|calor,fogo,vento|Morte Incinerante: fogo,Esferas de Calor: fogo
Iwa Kakure no Jounin|terra|Punho de Pedra,Muro de Terra
Kushimaru Kuriarare|nenhum|Nuibari: costura com fios,Teia de Fios da agulha
Jinpachi Munashi|fogo|Shibuki: espada explosiva,Explosão de papel-bomba
Ameyuri Ringo|raio|Presas do Trovão: raio,Rede de Raio
Jinin Akebino|água|Kabutowari: machado e martelo,Golpe Quebra-escudos
Kinkaku|fogo|Corda de Ouro,Espada das Sete Estrelas
Ginkaku|fogo|Cabaça Púrpura,Leque Bashosen de fogo
Dodai|borracha,terra,raio|Muralha de Borracha,Bola de Borracha
Ashina Uzumaki|água|Selo Uzumaki,Correntes de Chakra
Konohamaru Sarutobi|fogo,vento|Rasengan,Clones das Sombras,Jutsu Sexy,Bola de Fogo
Isaribi|água|Braços de Água,Mergulho do Monstro Marinho de água
Aoi Rokusho|raio|Espada do Deus do Trovão: raio,Chuva de Agulhas do guarda-chuva
Zaku Abumi|vento|Onda Cortante de Ar: vento,Onda Supersônica de vento
Dosu Kinuta|nenhum|Eco do Braço: onda de som,Golpe Ressonante
Kin Tsuchi|nenhum|Sinos e Agulhas: genjutsu,Agulhas com fios
Yoroi Akado|nenhum|Mão que Suga Chakra,Rajada de socos
Misumi Tsurugi|nenhum|Corpo Elástico: Estrangulamento,Rajada de socos
Akahoshi|nenhum|Pavão Misterioso: Método da Estrela,Asas do Pavão
Sumaru|nenhum|Pavão Misterioso: Método da Estrela
Natsuhi|nenhum|Pavão Misterioso: Método da Estrela,Prisão do Pavão
Hokuto|nenhum|Pavão Misterioso: Método da Estrela
Mizura|nenhum|Pavão Misterioso: Método da Estrela
Ebisu|fogo|Aula Rápida: Rajada de socos,Bola de Fogo
Hanabi Hyuuga|fogo|Punho Suave,64 Palmas dos Oito Trigramas
Kou Hyuuga|fogo|Punho Suave,Palma de Vácuo
Tokuma Hyuuga|fogo|Punho Suave,Byakugan
Hoheto Hyuuga|fogo|Punho Suave,Palma de Vácuo
Moegi Kazamatsuri|madeira,terra|Prisão de Madeira,Clones das Sombras
Sora|vento|Garra de Vento,Clones das Sombras
Izumo Kamizuki|água,fogo|Campo de Xarope de água,Corrente dupla
Kotetsu Hagane|água|Maça de Concha gigante,Corrente dupla
Rin Nohara|água|Palma Mística,Barreira de Água
Hana Inuzuka|nenhum|Presa sobre Presa,Palma Mística
Kamikiri Fuma|nenhum|Tesouras de Braço: lâmina,Shuriken Fuma
Sasame Fuma|nenhum|Shuriken Fuma,Pólen de Flor
Jigumo Fuma|nenhum|Teia de Fios,Shuriken Fuma
Arashi Fuuma|nenhum|Fusão de Corpos,Shuriken Fuma
Kotohime Fuuma|nenhum|Cabelos Assassinos: fios
Gouzu|água|Manopla Venenosa com corrente,Emboscada na poça de água
Meizu|água|Manopla Venenosa com corrente,Emboscada na poça de água
Gozu|água|Manopla Venenosa com corrente
Raido Namiashi|nenhum|Lâmina Negra: espada,Formação do Trovão Voador
Aoba Yamashiro|fogo|Corvos em Massa: genjutsu,Leitura de Mente
Iwashi Tatami|nenhum|Formação do Trovão Voador,Chuva de kunais
Jibachi Kamizuru|terra|Bombas de Abelhas: insetos,Mil Abelhas: insetos
Mizuki Touji|nenhum|Shuriken Gigante,Transformação do Tigre
Ranmaru|nenhum|Olhos Vermelhos: genjutsu
Mikoto Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan
Izumi Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan
Tekka Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan
Inabi Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan
Yashiro Uchiha|fogo|Bola de Fogo,Genjutsu Sharingan
Homura Mitokado|terra|Barreira de Selos,Muro de Terra
Koharu Utatane|fogo|Barreira de Selos,Chuva de agulhas
Shin|nenhum|Corte de espada tanto,Rajada de shurikens
Omoi|raio|Corte de Raio da Lua Crescente: espada,Bola de Raio
Karui|raio|Corte de espada das Nuvens,Lâmina de Raio
Atsui|fogo|Lâmina Ardente de fogo: espada
Nawaki|água|Rajada de socos,Clones das Sombras
Motoi|raio|Shuriken com fios,Choque de Raio
Mabui|raio|Transferência Celestial: relâmpago
Akatsuchi|terra|Golem de Pedra,Cuspe de Rocha: pedra
Hotaru|vento,fogo|Fogo Fátuo: explosão Tsuchigumo,Clones das Sombras
Shibuki|água|Água do Herói,Clone de Água
Matsuri|nenhum|Dardo com corda,Chuva de shurikens
Ebizou|nenhum|Fios de Chakra,Marionete antiga
Biwako Sarutobi|nenhum|Palma Mística,Selo de Proteção
Kosuke Maruboshi|água,terra|Corte de Água da espada,Muro de Terra
Hayama Shirakumo|nenhum|Chuva de kunais,Clones das Sombras
Santa Yamanaka|água|Transferência de Mente,Barreira Sensorial
Ensui Nara|terra|Possessão da Sombra,Estrangulamento da Sombra
Muta Aburame|terra|Muro de Insetos,Clone de Insetos
Nonou Yakushi|nenhum|Palma Mística,Agulhas certeiras
En Oyashiro|nenhum|Coleta de Kekkei Genkai,Corte de espada
Iwana Akame|água|Serpente de Água,Ataque pelas costas
Yukimaru|água|Controle do Três Caudas: água
Fuuka|fogo,vento,água,raio,terra|Beijo da Morte,Explosão de Fogo,Lâmina de Vento
Fudou|terra|Punho de Pedra,Muro de Terra
Chino|sangue|Dragão de Sangue: água,Prisão de Sangue
Nowaki|vento|Lâmina de Vento,Tornado de vento
Shiho|nenhum|Decifrar o Código: armadilha de fios
Fukai|raio|Rajada de Raio,Corte de espada
Idate Morino|nenhum|Corrida Relâmpago,Kunai com papel-bomba
En no Gyouja|fogo|Selo do Portal,Barreira do Templo
Tonbei|nenhum|Pergaminho de Armas: shurikens,Genjutsu da névoa
Mondai|nenhum|Lâmina dupla: espada
Haruna|nenhum|Naginata da Princesa: lâmina
Tsunami|nenhum|Coragem de mãe
Tazuna|nenhum|Martelo do Construtor
Inari|nenhum|Besta de brinquedo: flecha
Teuchi|nenhum|Faca do Ichiraku: lâmina,Caldo fervente de água
Ayame|nenhum|Tigela voadora
Jirocho Wasabi|nenhum|Voz de chefe
Karura|terra|Abraço de Areia
Gatou|nenhum|Capangas contratados
Kizashi Haruno|nenhum|Trocadilho paralisante: genjutsu
Mebuki Haruno|nenhum|Bronca de mãe$t$, E'\n') l) d where c.name = d.n;

-- elementos e jutsus: do anime para os personagens; do clã e do próprio elemento para os outros (ninguém comum aprende Rasengan ou Chidori)
create or replace function kv_kit(r kv_residents) returns jsonb language plpgsql stable set search_path = public as $$
declare c kv_characters; cl text; el text[]; e2 text; js jsonb := '[]'; el5 text[] := array['fogo','água','vento','raio','terra']; pool jsonb := '{"fogo":["Bola de Fogo","Flor de Fênix de fogo","Dragão de Fogo"],"água":["Pistola de Água","Prisão de Água","Dragão de Água"],"vento":["Lâmina de Vento","Vendaval de vento","Grande Rajada de Vento"],"raio":["Choque de Raio","Agulhas de Raio","Fera de Raio"],"terra":["Punho de Pedra","Muro de Terra","Dragão de Terra"]}';
  k int := greatest(0, least(2, r.rank));
begin
  if r.char_id is not null then select * into c from kv_characters where id = r.char_id; end if;
  if c.jutsus is not null then
    el := c.elements; js := (select jsonb_agg(jsonb_build_object('n', x, 'own', true)) from unnest(c.jutsus) x);
  else
    select name into cl from kv_clans where id = r.clan_id;
    el := array[coalesce(case cl when 'Uchiha' then 'fogo' when 'Sarutobi' then 'fogo' when 'Senju' then 'água' when 'Uzumaki' then 'vento' when 'Nara' then 'terra' when 'Akimichi' then 'terra' when 'Yamanaka' then 'água' when 'Aburame' then 'terra' when 'Inuzuka' then 'terra'
      when 'Hatake' then 'raio' when 'Yotsuki' then 'raio' when 'Hoozuki' then 'água' when 'Hoshigaki' then 'água' when 'Yuki' then 'água' when 'Momochi' then 'água' when 'Terumi' then 'fogo' when 'Kazekage' then 'vento' when 'Namikaze' then 'vento' when 'Família do Tsuchikage' then 'terra' when 'Kamizuru' then 'terra' end, el5[1 + r.id % 5])];
    js := coalesce((select jsonb_agg(jsonb_build_object('n', x, 'own', true)) from unnest(case
        when cl = 'Hyuuga' then array['Punho Suave','64 Palmas dos Oito Trigramas'] when cl = 'Nara' then array['Possessão da Sombra','Estrangulamento da Sombra'] when cl = 'Inuzuka' then array['Presa sobre Presa','Clone Fera'] when cl = 'Akimichi' then array['Expansão Corporal','Tanque de Carne Humano']
        when cl = 'Yamanaka' then array['Transferência de Mente','Perturbação de Mente'] when cl = 'Aburame' then array['Muro de Insetos','Clone de Insetos'] when cl = 'Uzumaki' then array['Correntes de Chakra','Selo Uzumaki'] when cl = 'Hoozuki' then array['Corpo de Água','Pistola de Água']
        when cl = 'Kaguya' and r.kekkei is not null then array['Balas de Osso','Dança dos Ossos'] when cl = 'Yuki' and r.kekkei is not null then array['Agulhas de Gelo','Espelhos de Gelo'] when cl = 'Senju' and r.kekkei is not null then array['Muralha de Madeira','Prisão de Madeira']
        when cl = 'Uchiha' and r.kekkei is not null then array['Genjutsu Sharingan','Shuriken com fios'] when cl = 'Kamizuru' then array['Mil Abelhas: insetos','Bombas de Abelhas: insetos'] when cl = 'Kurama' then array['Genjutsu da Família Kurama','Pintura Amaldiçoada: genjutsu']
        when cl = 'Fuuma' then array['Shuriken Fuma','Teia de Fios'] else '{}' end) with ordinality q(x, o) where o <= case when k >= 1 then 2 else 1 end), '[]');
    js := js || coalesce((select jsonb_agg(jsonb_build_object('n', x)) from jsonb_array_elements_text(pool->el[1]) with ordinality q(x, o) where o <= k + 1), '[]');
    if k >= 2 then select x into e2 from unnest(el5) x where x <> el[1] order by (ascii(x) * 7 + length(x) * 31 + r.id * 13) % 11, x limit 1; el := el || e2; js := js || jsonb_build_object('n', pool->e2->>0); end if;
  end if;
  if r.sage > 0 then js := js || jsonb_build_object('n', case r.sage_place when 'sapos' then 'Modo Sábio: Kata dos Sapos' when 'cobras' then 'Modo Sábio: Serpente Branca' else 'Modo Sábio: Lesma Gigante' end, 'own', true); end if;
  return jsonb_build_object('elements', to_jsonb(el), 'jutsus', js);
end $$;
create or replace function kv_moves(r kv_residents) returns text[] language sql stable set search_path = public as $$
  select array(select x->>'n' from jsonb_array_elements(kv_kit(r)->'jutsus') x) $$;
create or replace function kv_exam_moves() returns trigger language plpgsql set search_path = public as $$
declare r kv_residents;
begin
  if new.resident_id is not null then select * into r from kv_residents where id = new.resident_id;
  else r := jsonb_populate_record(null::kv_residents, jsonb_build_object('id', new.id, 'clan_id', new.clan_id, 'rank', 0, 'sage', 0)); end if;
  new.moves := kv_moves(r); return new;
end $$;
drop trigger if exists kv_exam_moves on kv_exam_ninjas;
create trigger kv_exam_moves before insert on kv_exam_ninjas for each row execute function kv_exam_moves();

create or replace function pg_temp.kv_patch(fn text, a text, b text) returns void language plpgsql as $$
declare d text; n int;
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = fn and pronamespace = 'public'::regnamespace;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  if n <> 1 then raise exception 'trecho de % apareceu % vezes: %', fn, n, left(a, 60); end if;
  execute replace(d, a, b);
end $$;
do $do$ begin
  -- nas lutas, cada um usa os próprios jutsus (e golpes simples sem elemento)
  perform pg_temp.kv_patch('kv_exam_rounds', $q$    out := out || jsonb_build_array($q$, $q$    if cardinality(w.moves) > 0 then mv := case when random() < 0.68 then w.moves[1 + floor(random() * cardinality(w.moves))::int]
      else case a when 'atk' then (array['Rajada de socos','Chute giratório'])[1 + floor(random() * 2)::int] when 'chakra' then 'Clones ilusórios' when 'speed' then (array['Ataque pelas costas','Kunai com papel-bomba','Chuva de shurikens'])[1 + floor(random() * 3)::int] else (array['Armadilha de fios','Substituição e contra-ataque'])[1 + floor(random() * 2)::int] end end; end if;
    out := out || jsonb_build_array($q$);
  perform pg_temp.kv_patch('kv_jonin_start', $q$jsonb_build_object('resident_id', r.id, 'pow', kv_power(r))$q$, $q$jsonb_build_object('resident_id', r.id, 'pow', kv_power(r), 'moves', kv_moves(r))$q$);
  perform pg_temp.kv_patch('kv_beast_fight', $q$sum(r.intel)::int intel,$q$, $q$sum(r.intel)::int intel, array(select z from kv_residents rr, unnest(kv_moves(rr)) z where rr.id = any(en.ninja_ids)) moves,$q$);
  perform pg_temp.kv_patch('kv_beast_fight', $q$group by 1, 2, 3, v.id order by random()$q$, $q$group by 1, 2, 3, v.id, en.ninja_ids order by random()$q$);
  perform pg_temp.kv_patch('kv_beast_fight', $q$'intel', x.intel, 'n', x.ns)$q$, $q$'intel', x.intel, 'moves', to_jsonb(x.moves), 'n', x.ns)$q$);
  perform pg_temp.kv_patch('kv_beast_fight', $q$hit[1 + floor(random() * array_length(hit, 1))::int]$q$, $q$coalesce(teams->(i - 1)->'moves'->>floor(random() * jsonb_array_length(teams->(i - 1)->'moves'))::int, hit[1 + floor(random() * array_length(hit, 1))::int])$q$);
  perform pg_temp.kv_patch('kv_resident', $q$'power', round(kv_power(r)),$q$, $q$'power', round(kv_power(r)), 'kit', kv_kit(r),$q$);
end $do$;

-- ───────── treino sábio ─────────
create table if not exists kv_sage_tries (resident_id bigint not null references kv_residents(id) on delete cascade, place text not null check (place in ('sapos','cobras','lesmas')), village_id uuid not null references kv_villages(id) on delete cascade,
  started_at timestamptz not null default now(), ends_at timestamptz not null, p numeric not null, i numeric not null, result text, primary key (resident_id, place));
create index if not exists kv_sage_tries_village on kv_sage_tries(village_id);
alter table kv_sage_tries enable row level security;

create or replace function kv_power(r kv_residents) returns numeric language sql stable set search_path = public as $$
  select (r.atk * 2 + r.def + r.chakra + r.speed) * (1 + 0.1 * r.rank)
    * case when r.kekkei is not null then 1.1 else 1 end
    * case when 'prodigio' = any(r.traits) then 1.05 else 1 end
    * case when r.anbu then 1.15 else 1 end
    * case r.sage when 2 then 1.35 when 1 then 1.15 else 1 end
    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, 'poder') else 1 end $$;

-- de onde vem a chance: 10% perfeito e 15% imperfeito de base, mais o que a pessoa viveu
create or replace function kv_sage_parts(r kv_residents) returns jsonb language plpgsql stable set search_path = public as $$
declare t kv_teams; m numeric := 0; ex numeric := 0; an numeric := 0; s jsonb; cl text; mi int; ep int;
begin
  select * into t from kv_teams where village_id = r.village_id and (leader_id = r.id or r.id = any(member_ids)) limit 1;
  if t.leader_id is not null and t.leader_id <> r.id then select least(2, kv_mentor_q(l) / 45) into m from kv_residents l where l.id = t.leader_id and l.status = 'morador';
  else s := kv_school(r.village_id); m := least(2, (s->>'q')::numeric / 60); end if;
  if exists (select 1 from kv_residents where village_id = r.village_id and status = 'morador' and sage = 2 and id <> r.id) then m := coalesce(m, 0) + 2; end if;
  if exists (select 1 from kv_exam_ninjas where resident_id = r.id and promoted) then ex := ex + 2; end if;
  if exists (select 1 from kv_exam_ninjas where resident_id = r.id and place = 1) then ex := ex + 1; end if;
  if exists (select 1 from kv_jonin_exams j, jsonb_array_elements(j.show->'n') x where j.village_id = r.village_id and j.applied and r.id = any(j.ids) and (x->>'id')::bigint = r.id and (x->>'place')::int <= j.slots) then ex := ex + 2; end if;
  select count(*) into mi from kv_missions where village_id = r.village_id and done and r.id = any(ninja_ids) and (result->>'ok')::boolean;
  select count(*) into ep from kv_expeditions where village_id = r.village_id and done and r.id = any(ninja_ids) and (result->>'ok')::boolean;
  select name into cl from kv_clans where id = r.clan_id;
  an := least(2, (r.generation - 1) * 0.5) + case when r.kekkei is not null then 1 else 0 end + case when 'sangue_lendario' = any(r.traits) then 1 else 0 end + case when cl in ('Uzumaki', 'Senju', 'Clã de Juugo') then 1 else 0 end
    + case when exists (select 1 from kv_residents a where a.sage > 0 and (a.id in (r.father_id, r.mother_id) or a.id in (select unnest(array[p.father_id, p.mother_id]) from kv_residents p where p.id in (r.father_id, r.mother_id)))) then 2 else 0 end;
  return jsonb_build_array(
    jsonb_build_object('k', 'Academia', 'v', round(least(4, r.school / 8), 1), 'm', 4), jsonb_build_object('k', 'Treino da equipe', 'v', round(least(4, r.trained / 8), 1), 'm', 4),
    jsonb_build_object('k', 'Exames chunin e jounin', 'v', ex, 'm', 5), jsonb_build_object('k', 'Missões', 'v', round(least(5, mi * 0.25), 1), 'm', 5), jsonb_build_object('k', 'Expedições', 'v', round(least(3, ep * 0.3), 1), 'm', 3),
    jsonb_build_object('k', 'Ancestralidade', 'v', round(least(5, an), 1), 'm', 5), jsonb_build_object('k', 'Mestres', 'v', round(coalesce(m, 0), 1), 'm', 4));
end $$;
-- quem já tem laço com o lugar no anime
create or replace function kv_sage_bond(r kv_residents, p_place text) returns numeric language sql stable set search_path = public as $$
  select case when exists (select 1 from kv_characters c where c.id = r.char_id and c.name = any(case p_place when 'sapos' then array['Naruto Uzumaki','Jiraiya','Minato Namikaze','Hashirama Senju'] when 'cobras' then array['Orochimaru','Kabuto Yakushi','Sasuke Uchiha','Anko Mitarashi','Juugo'] else array['Tsunade Senju','Sakura Haruno','Shizune','Hashirama Senju'] end)) then 15 else 0 end::numeric $$;

create or replace function kv_sage_apply(v uuid) returns void language plpgsql security definer set search_path = public as $$
declare t kv_sage_tries; r kv_residents; x numeric; res text; nm text;
begin
  for t in select * from kv_sage_tries where village_id = v and result is null and ends_at <= now() for update skip locked loop
    select * into r from kv_residents where id = t.resident_id;
    x := random() * 100; res := case when x < t.p then 'perfeito' when x < t.p + t.i then 'imperfeito' else 'falhou' end;
    update kv_sage_tries set result = res where resident_id = t.resident_id and place = t.place;
    continue when r.status <> 'morador' or r.village_id <> v;
    nm := case t.place when 'sapos' then 'Monte Myoboku' when 'cobras' then 'Caverna Ryuchi' else 'Floresta Shikkotsu' end;
    update kv_residents set busy_until = null, rest_until = greatest(coalesce(rest_until, now()), t.ends_at + interval '6 hours'), mood = mood + case res when 'perfeito' then 25 when 'imperfeito' then 10 else -10 end,
      sage_place = case when res = 'perfeito' or res = 'imperfeito' and sage = 0 then t.place else sage_place end, sage = greatest(sage, case res when 'perfeito' then 2 when 'imperfeito' then 1 else 0 end) where id = r.id;
    perform kv_log_add(v, 'sabio', case res when 'perfeito' then format('%s dominou o Modo Sábio perfeito no %s!', r.name, nm) when 'imperfeito' then format('%s voltou do %s com um Modo Sábio imperfeito.', r.name, nm) else format('%s não aprendeu o Modo Sábio no %s e nunca mais poderá tentar lá.', r.name, nm) end);
    if res = 'perfeito' then perform kv_feed_add('sabio', format('%s, de %s, dominou o Modo Sábio perfeito!', r.name, (select name from kv_villages where id = v)), v); end if;
  end loop;
end $$;
create or replace function kv_sage_send(p_id bigint, p_place text) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; s numeric; p numeric; i numeric;
begin
  perform 1 from kv_villages where id = v.id for update;
  perform kv_sage_apply(v.id);
  if p_place is null or p_place not in ('sapos', 'cobras', 'lesmas') then raise exception 'Lugar inválido.'; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.role <> 'ninja' or r.rank < 0 or kv_age(r.born_at) < 12 then raise exception 'Só ninjas formados aguentam o treino sábio.'; end if;
  if r.sage = 2 then raise exception '% já é sábio perfeito.', r.name; end if;
  if exists (select 1 from kv_sage_tries where resident_id = r.id and place = p_place) then raise exception '% já tentou nesse lugar e não pode tentar de novo.', r.name; end if;
  if exists (select 1 from kv_sage_tries where village_id = v.id and place = p_place and result is null) then raise exception 'Já tem um morador da vila treinando nesse lugar.'; end if;
  s := (select sum((x->>'v')::numeric) from jsonb_array_elements(kv_sage_parts(r)) x) + kv_sage_bond(r, p_place);
  p := least(60, 10 + s); i := least(35, 15 + s / 2);
  perform kv_take_ninjas(v.id, array[r.id], 1, 1, now() + interval '3 days');
  insert into kv_sage_tries(resident_id, place, village_id, ends_at, p, i) values (r.id, p_place, v.id, now() + interval '3 days', p, i);
  perform kv_log_add(v.id, 'sabio', format('%s partiu para 3 dias de treino sábio.', r.name));
end $$;
create or replace function kv_sage() returns jsonb language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_sage_apply(v.id);
  return jsonb_build_object('now', now(),
    'tries', (select coalesce(jsonb_agg(jsonb_build_object('id', t.resident_id, 'name', r.name, 'place', t.place, 'started_at', t.started_at, 'ends_at', t.ends_at, 'p', round(t.p), 'i', round(t.i), 'result', t.result) order by t.started_at desc), '[]') from kv_sage_tries t join kv_residents r on r.id = t.resident_id where t.village_id = v.id),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'parts', z.parts, 'base', z.s, 'bond', jsonb_build_object('sapos', kv_sage_bond(z.r, 'sapos'), 'cobras', kv_sage_bond(z.r, 'cobras'), 'lesmas', kv_sage_bond(z.r, 'lesmas'))) order by z.s desc), '[]')
      from (select r.id, r, q.parts, (select sum((x->>'v')::numeric) from jsonb_array_elements(q.parts) x) s from kv_residents r, lateral (select kv_sage_parts(r) parts) q where r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and r.sage < 2 and kv_age(r.born_at) >= 12) z));
end $$;

-- árvore genealógica: 3 gerações para cima, 3 para baixo, irmãos e cônjuges
create or replace function kv_family(p_id bigint) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); ids bigint[];
begin
  if not exists (select 1 from kv_residents where id = p_id and village_id = v.id) then raise exception 'Morador não encontrado.'; end if;
  with recursive up(id, d) as (select p_id, 0 union select x, up.d + 1 from up join kv_residents r on r.id = up.id, unnest(array[r.father_id, r.mother_id]) x where x is not null and up.d < 3),
    down(id, d) as (select p_id, 0 union select k.id, down.d + 1 from down join kv_residents k on k.father_id = down.id or k.mother_id = down.id where down.d < 3),
    sib(id) as (select s.id from kv_residents r join kv_residents s on s.id <> r.id and (s.mother_id = r.mother_id or s.father_id = r.father_id) where r.id = p_id),
    core as (select id from up union select id from down union select id from sib)
  select array_agg(distinct x) into ids from (select id x from core union select r.spouse_id from kv_residents r join core c on c.id = r.id union select unnest(array[k.father_id, k.mother_id]) from kv_residents k join down d on d.id = k.id where d.d > 0) q where x is not null;
  return (select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'status', r.status, 'clan_id', r.clan_id, 'image', r.image, 'tier', r.tier, 'age', floor(kv_age(coalesce(r.born_at, now())) - case when r.died_at is not null then kv_age(r.died_at) else 0 end), 'rank', r.rank, 'role', r.role, 'is_kage', r.is_kage, 'kekkei', r.kekkei, 'sage', r.sage,
    'father_id', r.father_id, 'mother_id', r.mother_id, 'spouse_id', r.spouse_id, 'generation', r.generation, 'here', r.village_id = v.id and r.status = 'morador') order by r.born_at) from kv_residents r where r.id = any(ids));
end $$;
do $do$ begin
  perform pg_temp.kv_patch('kv_process', $q$perform kv_jonin_apply(v.id);$q$, $q$perform kv_jonin_apply(v.id); perform kv_sage_apply(v.id);$q$);
end $do$;
revoke all on function kv_kit(kv_residents), kv_moves(kv_residents), kv_exam_moves(), kv_power(kv_residents), kv_sage_parts(kv_residents), kv_sage_bond(kv_residents, text), kv_sage_apply(uuid) from public, anon, authenticated;
revoke all on function kv_sage(), kv_sage_send(bigint, text), kv_family(bigint) from public, anon;
grant execute on function kv_sage(), kv_sage_send(bigint, text), kv_family(bigint) to authenticated;
