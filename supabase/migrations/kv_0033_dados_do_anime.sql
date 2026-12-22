-- Rodada 14: jutsus, elementos e família dos personagens do anime. Fonte: Dattebayo API (dados da wiki de fãs), traduzidos.
-- Os golpes que já existiam ficam na frente e nenhum é removido.
alter table kv_characters add column if not exists family jsonb;
-- uma linha por personagem: id | golpes novos | elementos (só para quem não tinha) | parentesco=id do parente ou nome
with d as (select split_part(l, '|', 1)::int id, nullif(split_part(l, '|', 2), '') j, nullif(split_part(l, '|', 3), '') e, nullif(split_part(l, '|', 4), '') f from regexp_split_to_table(trim(both E'\n' from $dados$
269851|Amenomihashira;Muralha de Vento Veloz;Mil Mãos de Madeira;Senjutsu dos Seis Caminhos;Esferas da Verdade;Palma Mística;Transferência de Chakra||avó=126069;avô=Tenji;pai=57883;tio=165868;irmão=197843;esposa=Kanna
57883|Broca de Mão com raio;Poder Yang dos Seis Caminhos;Chibaku Tensei;Poder Yin dos Seis Caminhos;Caminho Animal: invocação;Caminho Asura do Rinnegan||mãe=126069;pai=Tenji;irmão=165868;filho=197843;criação=Bestas com cauda
165868|Poder Yin dos Seis Caminhos;Chibaku Tensei dos Seis Caminhos;Senjutsu dos Seis Caminhos;Invocação;Transferência de Chakra||mãe=126069;pai=Tenji;irmão=57883;sobrinho=197843
197843|Hinokagutsuchi: lança de fogo;Susanoo;Genjutsu Sharingan||avó=126069;avô=Tenji;pai=57883;tio=165868;irmão=269851
126069|Amenominaka: troca de dimensão;Nascimento do Mundo das Árvores: madeira;Yomotsu Hirasaka: portal;Prisão de Cabelo: fios;Tsukuyomi Infinito;Paralisia: genjutsu||filho=165868;neto=197843;amor=Tenji;criação=Black Zetsu
22894|Voadora;Cotovelada de Raio;Garra de Ferro;Lariat Horizontal;Golpe Horizontal de Raio;Dragão de Água com raio;Lariat Duplo||pai=65133;irmão adotivo=18473;primo=Blue B
30924|Pistola de Água;Modo Sábio|água|
23424|Selo Reverso dos Quatro Símbolos;Brotar de Árvores: madeira;Invocação: Baku;Espada de Vento;Grande Esfera de Vácuo de vento;Onda de Vácuo de vento||
1902|Bomba de Argila C3;Clone de Argila;Bonecos de Argila;Clone de Argila explosivo;Toupeira Escondida: terra;Clones das Sombras||
149716|||filho=307
16973|||filho=13;neta=Sarada Uchiha;esposa=21122
1662|Muralha Aérea de Areia;Armadura de Areia;Gato de Areia;Rochedo de Areia explosivo;Braço Monstruoso de Areia;Prisão de Areia||pai=22920;mãe=22248;irmão=4694;irmã=2174;sobrinho=Shikadai Nara;tio=13017;filho adotivo=Shinki
307|Ação Dinâmica;Oito Portões Internos;Elefante do Entardecer;Vento Enrolado da Folha;Grande Clarão da Folha: chute||pai=149716
23055|Formação de Chamas||
12464|Portão do Grande Deus: selo;Invocação: Cinco Rashomon;Mil Braços de Madeira;Escudo de Madeira;Mãos do Hokage: selo de madeira;Invocação: Rashomon||pai=Butsuma Senju;irmão=12465;esposa=56691;neta=2767;neto=22884
7571|Rio de Lama: terra;Combo dos Cinco Elementos;Shuriken de Telhas;Decapitação Subterrânea: terra;Selo das Três Direções||pai=Sasuke Sarutobi;filho=4775;neta=Mirai Sarutobi;esposa=56693;neto=3889
14|Grande Explosão do Clone;Clone de Corvos;Genjutsu do Espelho do Céu e da Terra;Efêmera: emboscada pela terra;Flor de Fênix com shurikens de fogo||pai=16973;mãe=21122;irmão=13;sobrinha=Sarada Uchiha
16406|Genjutsu Sharingan||pai=Tajima Uchiha;irmão=53901
2423|Prisão da Cabaça do Sapo;Selo do Fogo;Inferno de Agulhas;Invocação: Estômago do Sapo;Prisão da Boca do Sapo||clone=Koji Kashin;afilhado=17
2405|Ataque dos Demônios Gêmeos;Recriação do Corpo;Serpentes que Sugam Chakra;Selo Dreno de Chakra;Clone de Serpentes;Dança das Samambaias de osso||mãe adotiva=269534;filho adotivo=Shin Uchiha;irmão adotivo=Urushi
85|Onda de Terra;Presas de Broca de pedra;Selo Contra a Maldição;Rachadura no chão;Raikiri com Kamui||pai=20894
18473|Acrobata;Cabeçada;Clone de Tentáculo do Polvo;Selo do Polvo;Tornado da Bijuu;Lariat da Bijuu||pai adotivo=65133;irmão adotivo=22894;primo adotivo=Blue B
2672|Viagem Subterrânea: terra;Invocação: Tubarões;Dança do Tubarão na Prisão de Água;Cinco Tubarões famintos;Chuva de Quatro Tubarões;Grande Onda de Água explosiva||
3179|Chakram de Papel;Clone de Papel||
53901|Selo de Absorção;Canção do Dragão de Fogo;Grande Destruição de Fogo;Camuflagem nas Cinzas;Selo Paralisante;Vento do Leque de Guerra||pai=Tajima Uchiha;irmão=16406
2535|Trovão Voador: Segundo Passo;Trovão Voador: Barreira;Clarão em Espiral: relâmpago;Invocação;Selo dos Oito Trigramas;Trovão Voador em Dupla||filho=17;neto=Boruto Uzumaki;neta=Himawari Uzumaki;esposa=7302
56691|||marido=12464;neta=2767;neto=22884
64453|Pó de Escamas de insetos;Liberação de Poeira: Mundo Primário;Rocha Ultraleve||
17|Shurikens em Todas as Direções;Modo Baryon;Rasenshuriken Gigante;Rasengans Gigantes em Série;Golpe do Clone||pai=2535;mãe=7302;filho=Boruto Uzumaki;filha=Himawari Uzumaki;esposa=1555;filho adotivo=Kawaki;padrinho=2423
23475|||avô=Ishikawa;neta=23474;neto=Kozuchi;clone=Kū;criação=Sekiei
2455|Oito Cabeças: serpente gigante;Selo dos Cinco Elementos;Dez Mil Serpentes;Barreira das Quatro Serpentes;Armadilha de selo;Reunião das Serpentes||clone e filho=Mitsuki
22920|Muralha de Areia de Ouro;Terceiro Olho de Areia||filho=4694;filha=2174;neto=Shikadai Nara;esposa=22248;neto adotivo=Shinki
20894|||filho=85
145|Cura Básica;Nevasca de Cerejeiras;Renascimento: Cem Curas;Marionete antiga;Liberação do Selo Yin;Katsuyu: cura em massa||pai=67287;mãe=67289;filha=Sarada Uchiha;marido=13
1900|Areia da Memória;Marionete: Agulhas do Braço;Mundo da Areia de Ferro;Asas da Areia de Ferro;Marionete Humana;Clone de Areia||avó=12676;tio-avô=31825
13|Amenotejikara: troca de lugar do Rinnegan;Atração Universal;Chamas Negras: Honoikazuchi;Chamas Negras: Kagutsuchi||pai=16973;mãe=21122;irmão=14;filha=Sarada Uchiha;esposa=145
22893|Clone de Imagem Residual;Invocação: Corvos;Genjutsu Sharingan||ancestral=63189
57877|Montanha das Flores: lava;Incêndio do Macaco: fogo;Investida da Bijuu;Bijuu Dama;Transferência de Chakra|lava,fogo,terra|criador=57883;irmão=Kurama
65133|Raio Negro;Soco Direto de Raio;Teletransporte Relâmpago||filho=22894;sobrinho=Blue B;filho adotivo=18473
12465|Chuva de Agulhas Celestial;Papel-bomba em cadeia;Trovão Voador em Dupla;Corte do Trovão Voador;Onda de Água;Genjutsu da Escuridão||pai=Butsuma Senju;irmão=Kawarama Senju;sobrinha-neta=2767;sobrinho-neto=22884
2767|Desordem dos Nervos;Ativação das Células: cura;Chute da Lança Celestial;Prisão de genjutsu;Selo da Força de Cem;Liberação do Selo Yin||bisavô=Butsuma Senju;avô=12464;tio-avô=Kawarama Senju;avó=56691;irmão=22884;amor=22876
23222|Tufão Passageiro: vento||neto=Kagura Karatachi
64459|Carga Profunda de Raio;Presa de Raio;Portão do Trovão;Espadas do Trovão: raio;Assassinato Silencioso na Névoa||
809|Selo Maldito do Céu;Serpentes Gêmeas: Morte Mútua;Mil Serpentes das Sombras;Clone de Serpente;Invocação: Serpentes||
23420|Barreira do Olho: selo;Onda de Água;Esfera Sensorial de Água||
4775|Lâmina de Chakra;Nuvem de Poeira: vento;Vendaval da Montanha: vento;Torre de Fogo;Mil Braços Assassinos||avô=Sasuke Sarutobi;pai=7571;mãe=56693;filha=Mirai Sarutobi;sobrinho=3889;cônjuge=4773
15365|Selo Contra o Mal;Muralha de Ferro;Mil Braços Assassinos||
12676|Marionetes Pai e Mãe;Dez Marionetes de Uematsu;Marionetes Brancas: Ilusões;Escudo de Luz da Marionete;Marionete Humana||neto=1900;irmão mais novo=31825
23418|Corte da Névoa Sangrenta: osso;Presa de Água;Espinhos de Água;Grande Cachoeira de água;Muralha de Água;Assassinato Silencioso na Névoa||
2008|Roda de Água Balística;Bombardeio da Bala Borboleta;Tanque de Carne com Espinhos;Tapa Gigante;Tanque de Carne Duplo||pai=10699;filha=Chōchō Akimichi;esposa=22874;tio=Chōbee Akimichi
10699|Tanque de Carne Duplo;Expansão Corporal;Expansão Parcial;Formação Ino-Shika-Cho;Controle de Calorias||filho=2008;neta=Chōchō Akimichi
22876||fogo,vento,terra,yin,yang|sobrinha=4643;amor=2767
23476|Panteras Negras Gêmeas: raio;Pantera Negra: raio;Onda de Raio;Clones das Sombras||
77437|Corda de Borracha||
40403|Técnica de Assassinato: corte||
40785|Lança de Cabelo;Assassinato Silencioso na Névoa||
24486|Corte de Língua;Genjutsu do Canto dos Sapos;Técnica Anfíbia;Canto dos Sapos: onda de som;Goemon: óleo, vento e fogo;Kata dos Sapos;Invocação Reversa;Modo Sábio|vento,água,yin|esposa=24487
65141|||irmão=65139
2039|Lanças de Gelo Mortais;Cúpula de Gelo;Assassinato Silencioso na Névoa||
23223|Chute da Erupção: lava;Punho da Erupção: lava;Quebra-chifres;Vapor: Força Incomparável;Braços de Chakra da Bijuu||
7738|Espada Secreta: Luar;Camuflagem Total||amor=15045
15039|||irmão=22880;sobrinho=1694;filha=1555;neto=Boruto Uzumaki;neta=Himawari Uzumaki;neto adotivo=Kawaki
1555|64 Palmas dos Oito Trigramas;32 Palmas dos Oito Trigramas;Ataque dos Leões Gêmeos;Palma de Vácuo;Muralha da Palma de Vácuo||pai=15039;tio=22880;primo=1694;irmã=12563;filho=Boruto Uzumaki;filha=Himawari Uzumaki;marido=17;filho adotivo=Kawaki
22880|||irmão=15039;sobrinha=1555;filho=1694;sobrinho-neto=Boruto Uzumaki;sobrinha-neta=Himawari Uzumaki
22923|Invocação: Dama de Ferro;Invocação||irmão mais novo=31197
2009|Armadilha de Cabelo: fios;Clones de Mente;Chuva de Tijolos de pedra;Ioiô Humano;Transmissão de Mente||pai=15072;filho=Inojin Yamanaka;marido=1901
15072|Perturbação de Mente;Transmissão de Mente;Esfera Sensorial de Água;Formação Ino-Shika-Cho||filha=2009;neto=Inojin Yamanaka
2011|Selo de Contenção;Genjutsu da Visão do Inferno;Fios de Luz||pai=Ikkaku Umino;mãe=Kohari Umino
64461|Assassinato Silencioso na Névoa||
64457|Assassinato Silencioso na Névoa||
3152|Corrente Seladora;Punho do Machado;Salto a Jato de Vapor;Lótus em Série;Punho Pistão explosivo||
63189|||descendente=22893
4694|Marionetes em Dupla: Corvo e Formiga;Marionetes em Trio;Névoa Venenosa: Cem Disparos;Marionetes Vermelhas: Triângulo;Escudo de Luz da Marionete||pai=22920;mãe=22248;irmão=1662;irmã=2174;sobrinho=Shikadai Nara;tio=13017;sobrinho adotivo=Shinki
3151|Palma Mística;Transferência de Chakra|terra,água,yin,yang|
3495|Armadilha de fios;Presa do Lobo;Lobo de Três Cabeças;Grande Presa do Lobo;Presa Giratória do Lobo||mãe=15074;irmã=15073;amor=23150
65139|Leque Bashosen de fogo||irmão=65141
62641|||filha=23474
4773||yin|pai=Shinku Yūhi;filha=Mirai Sarutobi;cônjuge=4775
23474|Lava: Pedra de Cinzas;Escavação da Terra;Abrigo de Rocha;Jato de Água;Lanças de Terra;Toupeira Escondida: terra||pai=62641;trisavô=Ishikawa;avô=23475
64455|Costura com fios da Aranha;Massacre com fios;Assassinato Silencioso na Névoa||
7302|||filho=17;neto=Boruto Uzumaki;neta=Himawari Uzumaki;marido=2535
23830|Corte da Onda de Chakra;Dança das Lâminas;Clarão: ataque relâmpago;Lâmina Samui: espada||
1694|||pai=22880;tio=15039;prima=1555;prima de segundo grau=Himawari Uzumaki
40689|Genjutsu do Gato|yin|
8771|Dragão de Raio em Tornado;Avalanche de Rochas;Banquete de Raio;Armadura de Raio;Assassinato Silencioso na Névoa||filha=Buntan Kurosuki
306|Formação da Asa da Garça;Queda da Folha;Chute Relâmpago da Folha;Chute Ascendente da Folha||filho=Metal Lee
1901|Névoa de Tinta;Deuses de Tinta;Selo do Tigre;Técnica de Assassinato: corte;Toupeira Escondida: terra||filho=Inojin Yamanaka;irmão adotivo=22817;esposa=2009
22873|||irmão=66541
10697|||filho=3428;filho adotivo=23647
18056|||filho=2007;neto=Shikadai Nara;esposa=22247
2007|Agarrão da Sombra;Shuriken da Sombra;Coleta da Sombra;Chuva de Tijolos de pedra;Ioiô Humano||pai=18056;mãe=22247;filho=Shikadai Nara;esposa=2174
24487|Prisão da Língua;Nuvem de Poeira: vento;Genjutsu do Canto dos Sapos;Técnica Anfíbia;Canto dos Sapos: onda de som;Goemon: óleo, vento e fogo;Kata dos Sapos;Invocação: Sapos|fogo,vento,yin|marido=24486
3428|Casulo Humano;Corda de Insetos;Encontrão da Montanha;Insetos Parasitas;Mordida do Inseto Gigante||pai=10697;irmão adotivo=23647
4643|Disparo Oculto de Agulhas;Barreira de Selos;Regeneração: cura em equipe;Clones das Sombras em Massa;Clones das Sombras||tio=22876
1903|Massa de Água Sufocante;Pistola de Água Dupla;Granizo de Água;Braços de Água;Clone de Água||irmão mais velho=Mangetsu Hōzuki
3052|Formação de Barreira: selo;Flauta Demoníaca: Melodia dos Doki;Barreira das Quatro Névoas;Fúria do Mundo Demoníaco;Selo Maldito do Quarteto do Som;Invocação das Quatro Feras|yin|
2174|Vento de Poeira;Invocação: Kamatari;Invocação: Dança da Decapitação;Grande Rede de Vento;Muralha de Vento||pai=22920;mãe=22248;irmão=4694;filho=Shikadai Nara;tio=13017;marido=2007;sobrinho adotivo=Shinki
3710|Golpe do Dragão explosivo;Ferramentas com fios: Meteoro;Ferramentas com fios: Corrente do Céu;Cúpula de Ferro;Leque Bashosen de fogo||
23647|Pote de Veneno: insetos;Insetos Parasitas;Nuvem de Veneno: névoa;Clone de Insetos;Técnica de Assassinato: corte||pai=Shikuro Aburame;irmão adotivo=3428;pai adotivo=10697
15074|Técnica das Quatro Patas;Presa Perfurante||filha=15073;filho=3495
23219|Infiltração Ácida;Bolhas Cegantes de água;Cúpula de Bolhas;Bolha de Afogamento: água;Bolha explosiva||
23050|Cerco de Pilares de Água;Onda Selvagem de Água||
17545|||pai=Murakumo Kurama;mãe=Uroko Kurama;tio=Unkai Kurama
2006|Bola de Luz explosiva;Fenda na Terra;Selo da Bijuu;Teletransporte pela madeira;Torrente de Água Dilacerante||
13017|||irmã=22248;sobrinha=2174;sobrinho=1662;sobrinho-neto=Shikadai Nara;sobrinho-neto adotivo=Shinki
15045|Noite da Lua Nublada;Selo de Contenção;Clones das Sombras||amor=7738
728|Espada Giratória Voadora;Grande Cachoeira de água;Bala de Água;Clone de Água||
30190|Quebra de Barreira;Furacão e Trovão;Efemeridade do Mundo: genjutsu;Abraços Infinitos em Massa;Corda da Sombra;Clarão do Telegrama: relâmpago|raio|
6598|Onda de Choque do guarda-chuva;Chuva de agulhas||
17316|Marionete de Combate||primo mais novo=15177
66541|Corte Flamejante das Nuvens||irmã=22873
41208|Selo da Boca;Castigo Celestial||
30189|Quebra de Barreira;Furacão e Trovão;Efemeridade do Mundo: genjutsu;Abraços Infinitos em Massa;Corda da Sombra;Clarão do Telegrama: relâmpago|raio|
56693|||filho=4775;neta=Mirai Sarutobi;marido=7571;neto=3889
84623|||neta=84625
280254|||pai=280256
84621|Marionetes Pai e Mãe;Dez Marionetes de Uematsu;Marionetes Brancas: Ilusões||neto=1900;irmão mais novo=31825
70989|Ataque Aéreo do Avestruz;Meteoro do Avestruz;Dragão Ascendente do Avestruz;Furacão do Avestruz;Chute Brilhante do Avestruz||
9244|Broca de Eco: onda de som||
31825|||irmã=12676;sobrinho-neto=1900
280256|Palma Mística||filha=280254
30185|Fúria||neta=30084
64449|Prisão da Sombra;Costura da Sombra||
33618|Caixão de Rocha;Projétil de Rocha;Fissura na Terra;Prensa de Pedra||
33619|Mudança do Terreno: terra;Pilares de Rocha;Genjutsu da Mariposa;Camuflagem na Rocha|terra,yin|
26933|Tridente explosivo||
20274|||esposa=Agari
16164|||irmão gêmeo=16165
33791|Emboscada na poça de água||irmão gêmeo=16165
15073|Presa Giratória;Técnica das Quatro Patas||mãe=15074;irmão=3495
12563|||pai=15039;tio=22880;primo=1694;irmã=1555;sobrinho=Boruto Uzumaki;sobrinha=Himawari Uzumaki;sobrinho adotivo=Kawaki
31268|Bolhas de Sabão de água|água|
39605|Espada de Vento|vento|
30084|||avô=30185
22898|Técnica de Assassinato: corte||
31197|||irmão mais velho=22923
5737|Forma de Monstro Marinho||
231418|||mãe=Hazuki Uchiha
14032|Correntes: Corte das Presas Gêmeas;Corte das Presas Gêmeas||
41209|Líquido de Chakra||
17557|Clone de Cera de Abelha;Camuflagem Total||irmã=Suzumebachi;irmão mais velho=Kurobachi;avô=Ishikawa
17313|Substituição: Casca da Cigarra;Aranha de Vento||
23056||terra,yin,água|
23152|Interrogatório: genjutsu;Destruição de Rocha|terra,yin|
39570|Invocação: Rei Concha;Canhão de Concha: água;Chicote de Concha;Prisão de Névoa: genjutsu;Emboscada na poça de água|água,yin|
17302|||mãe=Sanshō
22874|Corte Frontal das Nuvens||filha=Chōchō Akimichi;marido=2008
33792|Prisão de Fumaça;Prisão de Fumaça Fedorenta;Disparo de Chamas explosivo;Clones de Fumaça;Clone de Fumaça|fogo|
33790|Esfera de Fumaça Negra;Dragão de Fumaça||
9680|Agulhas da Sombra|yin|
3889|Meteoros de Fogo;Grande Chama de fogo||bisavô=Sasuke Sarutobi;avô=7571;avó=56693;tio=4775;prima=Mirai Sarutobi
39604|Salgueiro da Folha;Shuriken Clones das Sombras;Toupeira Escondida: terra;Bala de Água||
16304|Correntes: Corte das Presas Gêmeas;Genjutsu do Falso Cenário;Corte das Presas Gêmeas||
27688|Prisão de Cabelo: fios||
22881|Presa sobre Presa;Presa Perfurante||
38455|Rajada de shurikens||
64447|Capa de Camuflagem;Cúpula de Tecido;Prisão de Tecido||
7310|Meteoro de Ferramentas Ninja|vento|
43972|Meteoro de Ferramentas Ninja|vento|
16165|||irmão gêmeo=16164
22921||água|
19253|Selo Maldito da Fera;Genjutsu da névoa;Peixe Subterrâneo: terra;Corpo Elástico: Estrangulamento|terra,yin|
17540|Superataque Hiper Excelente||
54685|||pai=Furui
44981|Insetos Parasitas;Bloqueio de Insetos||
17541|Assimilação de Toda a Criação;Nevasca de Rochas;Tanque de Rocha;Caixão de Areia Assimilada;Funeral de Areia Assimilada;Camuflagem Total|terra|
41211|||parente=Daimyō do Fogo
17543|||irmã=50957
17542|Transformação||
30187|Corpo de barro;Quebra de Barreira;Furacão e Trovão;Efemeridade do Mundo: genjutsu;Abraços Infinitos em Massa;Corda da Sombra|terra,raio|
77693|||filho=82609;marido=Hotarubi
22884|||irmã=2767;avô=12464;tio-avô=Kawarama Senju;bisavô=Butsuma Senju;avó=56691
269534|||filho adotivo=Urushi;neto adotivo=Shin Uchiha
280255|Tufão: Rajadas de vento;Grande Tufão: vento||
33793|Massa de Água Viscosa;Marionete de Combate;Corpo Elástico: Estrangulamento;Camuflagem Total|água|
17619||terra,yin,água|
22872|Corte da Lua Crescente das Nuvens;Corte Reverso das Nuvens;Trovoada: raio;Corte Ilusório das Nuvens||
50957|||irmão=17543
73781|||irmão=17543
17414|Fantasma de Chakra;Transferência de Chakra|yin|
22184|Controle de Morcegos;Morcegos: Onda Ultrassônica||
17305|Barreira de Ferramentas Ninja||
41212|Separação da Alma e do Corpo;Clones das Sombras||
41213|Deslizamento de Terra;Endurecimento de pedra;Camuflagem na Rocha;Muro de Terra|terra|
15177|||primo=17316
17546|Saque Relâmpago da espada: Iai||
46605|Tornado de Água;Corte de Água da espada;Bala de Água;Dragão de Água||pai=Hisen
15179|Chuva de agulhas||
23155|Leitura de Mente||
22817|Técnica de Assassinato: corte||irmão adotivo=1901;sobrinho adotivo=Inojin Yamanaka
77005|||marido=Dokku;filho adotivo=Faz;filha adotiva=13483
13483|Palma do Vendaval Dilacerante: vento;Palma Dilacerante de vento;Andorinha Voadora: lâmina de chakra;Onda de Choque da Bijuu||pai=Kazuma
63979|Camuflagem na Garoa: água;Chuva de agulhas|água|
39571|||filho=39572;esposa=39573
82609|||pai=Hotarubi;mãe=77693
23150|||avó=23149;amor=3495
39572|||pai=39571;mãe=39573
23143|||esposa=23144
17200|||irmão=10700
52055|Prisão do Punho de pedra|terra|
23140|Leitura de Mente||
41215|||filha=62639
31269|Camuflagem na Chuva: água|água|
23052||água|
23144|||marido=23143
17552|Saque Relâmpago da espada: Iai||
9699||água,yin|
22247|Golpe de Frigideira||filho=2007;neto=Shikadai Nara;marido=18056
20621|Chakra do Três Caudas: água;Assassinato Silencioso na Névoa||
22931|Saque Relâmpago da espada: Iai||
10700|||irmão=17200
84625|||avô=84623
62631|Camuflagem na Geada: névoa;Assassinato Silencioso na Névoa|água|
17199|Genjutsu do Desabamento;Invocação;Castigo Celestial|yin|
40418|Leitura de Mente||
17424|Camuflagem Total||
50553|Selo da Besta||
21365|||avô=17197;mãe=15077;padrasto=22996
38454|Boneco de Madeira||
62637|Núcleo de Terra Móvel;Abrigo de Rocha|terra|
22996|||esposa=15077;enteado=21365
22248|||filho=4694;filha=2174;neto=Shikadai Nara;marido=22920;irmão=13017;neto adotivo=Shinki
38459|||irmão=Kageki
15364|Prisão de Raio;Dragão Limelight: raio|raio|
67287|||filha=145;neta=Sarada Uchiha;esposa=67289
52959|||criador=Iwa Doctor;origem genética=White Zetsu
38458|Marionetes||
43923|||pai=43924
43924|||filho=43923
67289|Golpe de Frigideira||filha=145;neta=Sarada Uchiha;marido=67287
16974|Servos da Névoa: genjutsu;Clone de Neblina;Peixe Subterrâneo: terra;Clone de Água|terra,yin,água|
67285|Lâmina Samui: espada;Saque Relâmpago da espada: Iai||
17425|Disco de Gelo||irmão mais novo=Jiga;irmão caçula=Ruiga
23215|||pai=Ōwashi;irmã=16321
10524|Canhão de Vácuo: vento;Furacão do Pavão;Vento Giratório Feroz|vento,fogo|
30427|Prisão de Letras: selo;Espionagem do Dragão;Fogo Fátuo: explosão Tsuchigumo;Fúria;Abraço Infinito;Camuflagem Total||pai=Hāto
52053||vento|amor=Sagiri
52051|Aranha Rubra de fogo;Explosão de Fogo em Redemoinho;Prisão de Rede: fios;Invocação: Kyodaigumo;Bola de Fogo|fogo|
84619|Ruptura;Corte da Onda de Chakra;Lâmina Samui: espada;Saque Relâmpago da espada: Iai||
17197|||filha=15077;neto=21365
16321|||pai=Ōwashi;irmão=23215
38461|Corte de Choque de Chakra||parente distante=Shikazo
15077|||pai=17197;filho=21365;marido=22996
38457|Marionetes||
39573|||filho=39572;marido=39571
15145|Pavão Misterioso: Método da Estrela||
$dados$), E'\n') l),
p as (select d.id, string_to_array(j, ';') j, string_to_array(e, ',') e, (select jsonb_agg(case when k.id is null then jsonb_build_object('r', split_part(x, '=', 1), 'n', split_part(x, '=', 2)) else jsonb_build_object('r', split_part(x, '=', 1), 'n', k.name, 'id', k.id) end order by o)
    from unnest(string_to_array(f, ';')) with ordinality q(x, o) left join kv_characters k on k.id::text = split_part(x, '=', 2)) f from d)
update kv_characters c set family = p.f, jutsus = case when p.j is null then c.jutsus else coalesce(c.jutsus, '{}') || p.j end,
  elements = case when p.e is not null and coalesce(cardinality(c.elements), 0) = 0 then p.e when coalesce(p.j, c.jutsus) is not null then coalesce(c.elements, '{}') else c.elements end
from p where p.id = c.id;

-- quem tem elemento conhecido mas nenhum jutsu próprio também mostra o elemento certo
do $do$ declare d text; a text := '''elements'', to_jsonb(el)'; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_kit' and pronamespace = 'public'::regnamespace;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'kv_kit mudou'; end if;
  execute replace(d, a, '''elements'', to_jsonb(case when cardinality(c.elements) > 0 then c.elements else el end)');
end $do$;

-- família do anime de um morador: quem é, e onde está agora (na sua vila, em outra ou livre)
create or replace function kv_canon_family(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); fam jsonb;
begin
  select c.family into fam from kv_residents r join kv_characters c on c.id = r.char_id where r.id = p_id and r.village_id = v.id;
  return coalesce((select jsonb_agg(jsonb_build_object('r', x->>'r', 'n', x->>'n', 'image', k.image, 'tier', k.tier, 'here', h.id,
      'at', case when k.id is null or k.blocked is not null then null when h.id is not null then 'aqui'
        when exists (select 1 from kv_residents o join kv_villages w on w.id = o.village_id where o.char_id = k.id and o.status in ('morador','viajante','capturado') and not w.master) then 'fora' else 'livre' end) order by o)
    from jsonb_array_elements(coalesce(fam, '[]')) with ordinality q(x, o) left join kv_characters k on k.id = (x->>'id')::int
      left join lateral (select r.id from kv_residents r where r.char_id = k.id and r.village_id = v.id and r.status = 'morador' order by r.id limit 1) h on true), '[]');
end $$;
revoke all on function kv_canon_family(bigint) from public, anon; grant execute on function kv_canon_family(bigint) to authenticated;
notify pgrst, 'reload schema';
