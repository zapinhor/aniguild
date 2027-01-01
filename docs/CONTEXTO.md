# KageVillage: contexto completo do jogo

Retrato do jogo em 01/01/2027, com o banco na migração **0123** e as 0119 a 0121 aplicadas depois dela (passe, apoio e pagamentos, no ar desde a abertura da Temporada 1). Feito lendo o repositório inteiro (121 migrações, 42 telas, 800 funções do banco) e as configurações do banco no ar.

Para que serve: quem pegar este arquivo (pessoa ou IA) entende o que o jogo é, como cada parte funciona e onde mexer, sem precisar reler tudo.

**Sumário**

1. [O jogo em um minuto](#1-o-jogo-em-um-minuto)
2. [Endereços e tecnologia](#2-endereços-e-tecnologia)
3. [Mapa do repositório](#3-mapa-do-repositório)
4. [Menu e telas](#4-menu-e-telas)
5. [Tempo e relógios do servidor](#5-tempo-e-relógios-do-servidor)
6. [Moradores](#6-moradores)
7. [Clãs, linhagens e genes](#7-clãs-linhagens-e-genes)
8. [Ninjas: academia, treino e patentes](#8-ninjas-academia-treino-e-patentes)
9. [Exames](#9-exames)
10. [Lutas](#10-lutas)
11. [Missões, expedições e patrulha](#11-missões-expedições-e-patrulha)
12. [Kage do jogador](#12-kage-do-jogador)
13. [Vila: felicidade, construções e hospital](#13-vila-felicidade-construções-e-hospital)
14. [Economia](#14-economia)
15. [Negócios entre vilas](#15-negócios-entre-vilas)
16. [País: obra, ameaça e reserva natural](#16-país-obra-ameaça-e-reserva-natural)
17. [Guerra e diplomacia](#17-guerra-e-diplomacia)
18. [Personagens do anime, lendários e bestas](#18-personagens-do-anime-lendários-e-bestas)
19. [Relíquias](#19-relíquias)
20. [Avisos, notícias e rankings](#20-avisos-notícias-e-rankings)
21. [Vila mestre](#21-vila-mestre)
22. [Banco de dados](#22-banco-de-dados)
23. [Como desenvolver, testar e publicar](#23-como-desenvolver-testar-e-publicar)
24. [Combinados com o dono do jogo](#24-combinados-com-o-dono-do-jogo)
25. [Histórico](#25-histórico)
26. [Jinchuuriki](#26-jinchuuriki)
27. [Fotos dos moradores e favoritos](#27-fotos-dos-moradores-e-favoritos-migração-0094)
28. [Foto grande ao tocar no retrato](#28-foto-grande-ao-tocar-no-retrato-migração-0095)
29. [Ninjas sem limite de atributo](#29-ninjas-sem-limite-de-atributo-migração-0096)
30. [Temporadas e a virada para a 1.0](#30-temporadas-e-a-virada-para-a-10-migração-0097)
31. [Sharingan que desperta e evolui](#31-sharingan-que-desperta-e-evolui-migração-0098)
32. [Treino sannin separado da patente](#32-treino-sannin-separado-da-patente-migração-0099)
33. [Notas da versão](#33-notas-da-versão)
34. [Inglês e português](#34-inglês-e-português-migração-0100)
35. [Domínio kagevillage.com](#35-domínio-kagevillagecom-migração-0101)
36. [Selo Byakugou](#36-selo-byakugou-migração-0102)
37. [Oito Portões](#37-oito-portões-migração-0102)
38. [Poder dos clãs criados](#38-poder-dos-clãs-criados-migração-0103)
39. [Pacote da guerra](#39-pacote-da-guerra-migrações-0104-a-0109)
40. [Passe de batalha](#40-passe-de-batalha-migração-0119)
41. [Apoie aqui](#41-apoie-aqui-migração-0120)

---

## 1. O jogo em um minuto

KageVillage é um idle de navegador, feito por fã e sem fins lucrativos, no mundo de Naruto. O jogador **é o Kage** de uma vila que continua viva com o jogo fechado: moradores nascem, crescem, trabalham, casam, viram ninjas, lutam, envelhecem e morrem. As vilas de jogadores convivem no mesmo mundo: negociam, fazem alianças, guerreiam e disputam exames ao vivo.

- **Como se perde:** aprovação do povo abaixo de 15% por 3 dias dá golpe de Estado. A vila cai e o jogador recomeça levando 1 sobrevivente.
- **Como se cresce:** gente boa (clã, genes, treino), construções, Torre do Kage (níveis 1 a 6 liberam as áreas), comércio e exames.
- **Dinheiro:** ryō. Pergaminhos de convocação são a segunda moeda. Não há nada pago com dinheiro real.

## 2. Endereços e tecnologia

| Item | Valor |
|---|---|
| Site | https://kagevillage.com (o antigo, https://zapinhor.github.io/aniguild, redireciona para ele) |
| Repositório | `zapinhor/aniguild` (público) |
| Site no ar | `main`, publicado pelo GitHub Actions (`.github/workflows/pages.yml`) a cada envio |
| Desenvolvimento | branch `claude/great-darwin-jznoz8` |
| Tela | Next.js 15 em exportação estática (`output: "export"`, `basePath` vazio no domínio próprio), React 19, Tailwind 4 |
| Banco e login | Supabase (Postgres, Auth, Realtime), plano gratuito |
| Avisos no celular | função de borda `kv-push` (Web Push), chamada pelo banco só quando há fila |

**Regra de ouro da arquitetura:** o navegador não decide nada. Tudo o que vale (sorteio, custo, luta, prêmio) acontece em funções `kv_*` do Postgres (`security definer`). A tela só lê o estado e refaz contas para mostrar previsões.

- `kv_state(p_have)` devolve a vila. Na leitura leve o servidor manda **só os moradores que mudaram** desde a última leitura, usando o `xmin` da linha. Por isso, o que muda na ficha de um morador precisa gravar a linha dele. O preparo dos estudantes, que anda sozinho, vai em `preps` (id e %) quando a página pede com a chave `p`.
- `kv_process(vila)` faz o tempo passar em uma vila: produção, impostos, missões que voltaram, nascimentos, mortes, felicidade.
- Lutas e exames são **decididos inteiros quando começam** e transmitidos aos poucos, com hora marcada para cada golpe.

## 3. Mapa do repositório

| Pasta | O que tem |
|---|---|
| `app/` | 35 telas, uma pasta por rota |
| `components/` | peças das telas: `Game.tsx` (estado e ações), `Shell.tsx` (moldura, menu, topo), `Ficha.tsx` (ficha do morador), `Sino.tsx`, `Beast.tsx`, `ExamLive.tsx`, `Fight.tsx`, `World.tsx` e outras |
| `components/luta/`, `lib/luta/` | motor de desenho das lutas em canvas |
| `lib/` | tipos e textos (`kv.ts`), menu (`nav.ts`), avisos e sons (`avisos.ts`, `sfx.ts`), leitura leve (`estado.ts`), humor ao vivo (`mood.ts`), produção (`production.ts`), genes (`genes.ts`) |
| `public/arte/` | vila, Kage (185 peças), lutas, bichos das ameaças; `public/clas/` tem os símbolos dos clãs |
| `supabase/migrations/` | `kv_NNNN_nome.sql`, em ordem; o cabeçalho de cada uma explica a mudança |
| `supabase/functions/kv-push/` | envio de avisos ao celular |
| `supabase/legacy-aniguild/` | banco do jogo antigo (AniGuild), só histórico |
| `scripts/`, `data/` | importação dos personagens (AniList) e geração da arte do Kage |

## 4. Menu e telas

| Área | Telas |
|---|---|
| Vila | Vila · Recursos · Relíquias · Forja |
| Moradores | Moradores · Casamentos · Clãs e linhagens · Hospital |
| Construções | Construções |
| Missões | Missões · Expedições (Torre 3) · Ao vivo |
| Academia | Academia e equipes · Exame Chunin · Exame interno · Prova Jounin e ANBU · Treino sábio · Selo e portões |
| Convocar | Convocar |
| Meu Kage | Meu Kage · Perfil e avisos |
| Mapa | Mapa · Meu país · Reserva natural (Torre 2) |
| Comércio (Torre 2) | Mercado · Negócios · Leilões |
| Guerra | Guerra e invasões (Torre 4) · Terras raras (Torre 3) · Raids · Grande Guerra · Diplomacia (Torre 3) · Bestas com cauda · Jinchuuriki |
| Lendários | Lendários (Torre 5) |
| Notícias, Ranking, Convites e códigos | uma tela cada (convites e códigos são duas) |

O menu mora em `lib/nav.ts`. Os selos (números e "AO VIVO") saem da função `selos()` do mesmo arquivo. O topo da tela traz recursos com produção por hora, sino, chat e volume. Há tutorial guiado e o resumo "enquanto você esteve fora".

## 5. Tempo e relógios do servidor

- **Idade:** até os 12 anos passam 4 anos por dia real; dos 12 aos 25, 2 por dia; depois, 1 por dia (`kv_age`). Personagens do anime têm idade fixa e não morrem de velhice. Vida: 60 a 90 anos.
- **Gravidez:** 40% de chance por dia real (`birth_chance_year`, kv_0126; eram 85%) e 6 horas de gestação. Fertilidade dos 18 aos 40 anos, até 4 filhos por mulher.
- **Viajantes:** uma leva de 2 a 5 a cada 2 horas, em toda vila (`traveler_minutes` e `traveler_hours`, kv_0126), até 10 na fila. A primeira chega 1 minuto depois de fundar.
- **Vila nova:** produção até 2× na primeira semana e 7 dias de proteção (acaba se a vila atacar).

| Relógio (pg_cron) | Quando | O que faz |
|---|---|---|
| `kv_tick` | 10 min | `kv_world_tick`: todas as vilas, mercado, rotas, eventos, limpeza |
| `kv-minuto` | 1 min | `kv_minute`: obra do país, leilões, apostas, negócios, ameaça, prova jounin externa, saídas automáticas, reserva, avisos no celular |
| `kv_exame` | 1 min | Exame Chunin |
| `kv_besta` | 1 min | eventos das bestas com cauda |
| `kv_lendarios` | 1 min | eventos de lendários |

## 6. Moradores

- **Atributos:** ataque, resistência, chakra, inteligência, velocidade e carisma.
- **Traços** (até 2): Prodígio, Preguiçoso, Leal, Ambicioso, Frágil, Abençoado, Doente (consanguinidade) e Sangue de lendário.
- **Poder** (`kv_power`) = (2×ataque + resistência + chakra + velocidade) × (1 + 10% por patente) × sangue × Prodígio 1,05 × vocação ninja 1,1 × ANBU 1,15 × sábio 1,15 ou 1,35 × técnica do Kage × relíquias.
- **HP** (`kv_hp`) = 50 + 2×gene de HP + 1,2×resistência + 2×treino + 25 por patente + 15 por nível do personagem.
- **Profissões civis** (a partir dos 16): agricultor, pescador, lenhador, mineiro, coletor (recurso do país), ferreiro, construtor, comerciante, policial, guarda de escolta, médico e professor. Cada uma usa um atributo e sobe de nível com horas de trabalho, até o 10 (+8% por nível).
- **Virar ninja:** só até os 30 anos. Quem sai da função depois dos 30 não volta.
- **Chegada:** viajantes na entrada, convocação, nascimento, negócios, lendários, refugiados de expedição. O limite é 12 moradores por casa.
- **Casamento:** homem e mulher de 16 anos ou mais, sem parentesco próximo, inclusive entre vilas. O Kage pode separar casais.
- **Humor:** cada pessoa tem felicidade, emoção e pensamentos próprios (`lib/mood.ts`, `lib/frases.ts`).

## 7. Clãs, linhagens e genes

- **Clãs:** os do anime, com países próprios, raridade (comum, incomum, raro, lendário, divino) e kekkei genkai, mais os criados pelos jogadores.
- **Sorteio da temporada (kv_0112):** a partir da Temporada 1, `kv_clan_draw` divide os clãs do anime entre os 5 países, com o mesmo número de cada raridade. Os que sobram na divisão por 5 são nômades (`country` nulo) e aparecem em todos. Entre 60 sorteios vale o que melhor divide a força dos personagens. Clãs criados, moradores e vilas não mudam de lugar.
- **Pureza** (0 a 100): quem chega de fora começa em 35 ou 50. Casar dentro do clã soma 20 por geração. Faixas: 60 nobre, 80 pura, 95 primordial. A pureza aumenta o máximo de cada atributo ao nascer (100, 110, 125, 150), o poder do sangue e os golpes de linhagem.
- **Mutação:** pais de clãs diferentes têm 10% de chance de gerar um **clã novo**, com 18 essências. **Mesma mistura, mesmo clã (kv_0110):** a primeira mutação entre dois clãs sorteia uma de 4 combinações de essências; depois disso, toda mutação entre os mesmos dois, em qualquer vila, dá alguém desse clã, com a mesma kekkei genkai. Quem funda dá nome, logo e imagem. Clã criado só cresce por nascimento ou acordo; nunca aparece em sorteio de outra vila.
- **Genes (IV):** 7 valores de 0 a 31 (HP e os 6 atributos), somando +1 no atributo a cada 3 pontos. Filhos herdam 3 genes do melhor dos pais, até 6 nas linhagens puras; parentes próximos perdem genes. O clã e a pureza somam nos genes sem se acumular por geração.
- **Treino (EV):** pontos ganhos em academia, treino e missões. Clã raro e linhagem pura rendem mais (até +20% cada).

## 8. Ninjas: academia, treino e patentes

Patentes: estudante (−1), genin (0), chunin (1), jounin (2), jounin de elite (3), sannin (4). ANBU e sábio são condições extras.

- **Academia:** estudante se prepara até 100% em cerca de 1 dia, mais rápido com prédio, diretor, até 3 professores e assistentes. A formatura pode ser automática.
- **Matrícula** (`components/Matricula.tsx`, na Academia): lista as crianças de 12 a 15 anos ainda civis, da mais forte para a mais fraca, com filtro por clã e busca. Dá para matricular todas as da lista, as 5, 10 ou 15 mais fortes, ou uma só, em uma chamada (`kv_enroll`). Estudante não paga salário.
- **Equipes:** líder jounin ou mais e 3 membros, com no máximo 1 outro jounin. Equipe completa ganha 15% de poder. Existe montagem automática, nome próprio e relatório de evolução.
- **Treino da patente** (0 a 100%): genin 1 dia, chunin 2, jounin 3, elite 12, sannin 16. Líder bom acelera. Não há limite de atributo: cada patente soma o ganho inteiro (0096).
- **Subida:** genin → chunin e chunin → jounin por exame; jounin → elite com 5.000 XP e treino em 100%; elite → sannin com 12.000 XP e treino em 100%.
- **ANBU:** até 3 por vila, escolhidos pelo Kage entre jounins ou patentes acima (+15% de poder).
- **Treino sábio:** Monte Myoboku (sapos), Caverna Ryuchi (cobras) e Floresta Shikkotsu (lesmas). 3 dias fora, uma tentativa por lugar. Chance de base 10% perfeito e 15% imperfeito, que cresce com a história da pessoa.
- **Golpes:** tabela de rank E a S aprendida com patente e treino, golpes de clã e elemento, e jutsus próprios dos personagens do anime (Dattebayo API).

## 9. Exames

| Exame | Quando | Quem | Vagas |
|---|---|---|---|
| Chunin geral | a cada 2 dias, 22h de Brasília | equipes de 3 genins | até 15 (e no máximo metade) |
| Chunin interno | 1 por dia, quando o Kage quiser | 2 a 24 genins da vila | 5 |
| Prova Jounin interna | a cada 2 dias | 2 a 24 chunins da vila | 5 |
| Prova Jounin externa | a cada 3 dias, 20h de Brasília | até 5 chunins por vila | 10 primeiros, sempre (sem o limite de metade, desde a 0113) |

- O geral tem prova escrita, Floresta da Morte, preliminares e final, ao vivo, por cerca de 1h24. Só entram vilas de jogadores; com menos de 2 equipes prontas ele passa para a próxima data. Nas lutas e na floresta, ninjas da **mesma vila não se matam** (0115): o perdedor pode sair ferido. Contra outras vilas há risco de morte.
- Quem se gradua nos **externos** ganha genes e treino na hora: base 3 no Chunin e 4 no Jounin, com +2 para o 1º e +1 para o 2º e o 3º.
- Há apostas em ryō do jogo no Exame Chunin (mínimo 100, limite de 500 por nível da Torre).

## 10. Lutas

`kv_fight` calcula golpe a golpe. Golpes físicos gastam stamina e usam força; jutsus gastam chakra e usam poder. A velocidade define quem abre, a frequência e a esquiva; a inteligência, os críticos. Efeitos: queima, prende, perfura, escudo, cura e modos sábios.

- O poder dá vantagem sem garantir: 1,5× o poder vence cerca de 67% e nunca mais de 90%.
- Fora da arena (missão, guerra) vale a comparação de poder, e quem tem mais HP morre e se fere menos (`kv_frail`).
- O desenho das lutas fica em `components/luta/` e `lib/luta/`; o servidor já manda o resultado.

## 11. Missões, expedições e patrulha

- **Missões** de rank D a S com equipe ou grupo livre. Chance = poder ÷ dificuldade × 0,75, com biblioteca, relíquias e técnica do Kage, a partir de 5%. Acima de 75% a chance sobe mais devagar, até o sucesso certo com umas 2,3 vezes a dificuldade; a obra do país soma 5 pontos (seção 44). Ninguém morre em D e C. Não há idade mínima em nenhum rank (0118), só patente e líder. A e S têm intervalo (2 e 7 dias).
- **Expedições** (Torre 3): lugares do mapa com perigos, tesouros e um ponto forte fixo; trazem recursos, relíquias, refugiados e pistas.
- **Emboscadas:** até 3 ninjas interceptam missões de outras vilas no mapa ao vivo.
- **Automáticas:** cada equipe pode repetir uma missão ou expedição sozinha, com o jogo fechado. "Enviar todas" escolhe a melhor missão para cada equipe.
- **Patrulha:** ninjas parados rendem ryō e XP por hora e ajudam na defesa.

| Rank | Missões | Duração | Ryō | Torre |
|---|---|---|---|---|
| D | 9 | 5 min a 3 h | 120 a 680 | 1 |
| C | 9 | 2 h a 24 h | 750 a 4.600 | 2 e 3 |
| B | 6 | 5 h a 12 h | 1.800 a 4.800 | 3 e 4 |
| A | 5 | 10 h a 24 h | 4.500 a 8.750 | 4 e 5 |
| S | 3 | 24 h a 48 h | 19.000 a 23.000 | 6 |

## 12. Kage do jogador

- O Kage é o personagem do jogador e não pode ser trocado; só há sucessão se ele morrer.
- **Treinos:** leve, puxado ou extremo, e o treino AFK, que leva um atributo até o limite em até 28 horas.
- **Batalhas solo:** 10 lugares, de 120 a 1.800 de poder. O Kage não morre nelas.
- **Níveis** de 1 a 30 e 5 técnicas (poder, vigor, disciplina, fortuna, liderança).
- **Clã:** sorteio de 3 clãs do anime para escolher 1. **Aparência** montada em peças, com qualquer cor.

## 13. Vila: felicidade, construções e hospital

- **Felicidade** parte de 45 e soma comida, moradia, segurança (1 policial para 50 moradores), impostos, templo, casa de chá, lendário, relíquias e humor. A aprovação é a média, com líder de clã valendo 3.
- **Pedidos do povo:** um a cada 4 horas, até 3 abertos. Recusar ou ignorar custa felicidade.
- **Festival:** 1 por dia, +12 de humor.

| Construção | Torre | Efeito |
|---|---|---|
| Casas | 1 | 12 moradores cada, fila de até 20 |
| Fazenda, celeiro, serraria, pedreira | 1 | +20% ou +15% de produção por nível |
| Templo · Casa de chá | 1 · 2 | felicidade |
| Academia · Dojo | 2 · 4 | preparo e nascimentos · XP em missões |
| Mercado · Ferraria | 2 | comércio · armas (até +30% de poder) |
| Campo de treino · Fonte termal | 2 · 3 | descanso e cura |
| Hospital · Delegacia | 3 | cura e médicos · policiais e escolta |
| Banco · Biblioteca · Torre de vigia | 3 | ryō e cofre · missões · expedições |
| Muralha | 4 | +15% de defesa por nível |
| Torre do Kage (1 a 6) | — | libera áreas e aumenta o cofre |

Níveis acima do antigo máximo valem só uma parte (`kv_soft`). Pergaminhos terminam obras, missões e curas na hora: 1 para cada 6 horas que faltam.

- **Hospital:** médicos civis e ninjas médicos aceleram a cura.
- **Leitos:** uma vila cede leitos, por um preço, a ninjas de outras vilas em viagem pelo país dela. O leito pode salvar da morte.

## 14. Economia

- **Recursos:** ryō, comida, madeira, pedra; regionais (ferro, ervas, pólvora, sal, metal condutor, seda, papel de selo); armas; raros (cristal de chakra, metal de meteoro, pergaminho proibido).
- **Países:** Fogo, Vento, Água, Terra e Raio, cada um com recurso, vantagem e fraqueza.
- **Impostos** por adulto, de 0 a 60%. **Salários** a partir de 40 moradores: genin 30, chunin 80, jounin 240, elite ou mais 500 por dia; o salário nunca leva a vila abaixo de 3.000 ryō.
- **Cofre:** 15.000 por nível da Torre e 20.000 por nível do Banco. A sobra compra madeira e pedra.
- **Mercado:** livro de ofertas entre jogadores e vilas NPC, "comprar até X", regras de preço por vila, relação e país. Taxa de 5% (2% com comerciante).
- **Comércio automático por hora:** a cada hora cheia, a vitrine recebe a % escolhida do estoque e a verba recebe a % do ryō total. O que sobra na vitrine conta no total e não acumula.
- **Rotas** diárias entre vilas e **extrato** do ryō com o motivo de cada movimento (7 dias).

## 15. Negócios entre vilas

- **Contratar, trocar, emprestar** ninja e **casal de puro sangue** (funda bairro do clã na vila compradora).
- **Pedido por clã:** a vila diz qual clã procura, quantos e quanto paga.
- **Negócio livre:** cada lado monta ryō, itens, relíquias, moradores e casais. Há contraproposta.
- Tudo fica guardado até fechar e volta se não der certo. Taxa de 5% sobre o ryō.
- Não entram em negócio: Kage, lendário, menor de 16, emprestado, preso ou ocupado.
- **Leilões:** relíquia ou item raro (10h às 18h e 18h às 21h45), pergaminhos (14h às 20h) e, aos sábados, o direito de caçar uma besta (12h às 21h). Jogadores também vendem itens, relíquias e personagens.

## 16. País: obra, ameaça e reserva natural

- **Obra do país:** as vilas ativas do país juntam ryō. Quem doa o mínimo ganha 3 dias de +25% de ryō e produção, +50% do recurso típico e missões até 90%.
- **Ameaça do país:** um bicho do anime por vez (3 por país, em rodízio), 3 dias, até 3 grupos de 12 ninjas por vila, 2 horas por ataque.
- **Reserva natural:** a vila aluga lotes a outras, que montam estação (nível 1 a 3), mandam trabalhadores e levam a carga pela estrada, com escolta contra bandidos. Tela em `app/reserva`, cenas do anime em `public/arte/reserva` (uma por país, mais estrada, escolta, bandidos e guardas) via `components/ReservaCena.tsx`.

## 17. Guerra e diplomacia

- **Ataques** (Torre 4, vilas com diferença máxima de 1 nível): saque leva 20% dos recursos. O sequestro virou **invasão com alvo**, em silêncio ou lutando (seção 39). **Conquista** de regiões exige Torre 6 e aliança.
- **Defesa** = ninjas escalados (completados sozinhos até 6), patrulha, policiais, muralha, besta, relíquias e 25% da defesa dos aliados.
- Depois de sofrer um ataque a vila fica 12 horas protegida.
- **Diplomacia:** amizade, pacto de não agressão, alianças de até 8 vilas (Torre 5; criar custa 1.000 ryō; têm cofre, chat e embargos), inimigos e **chat** direto entre Kages, com bloqueio.

## 18. Personagens do anime, lendários e bestas

- **Personagens** (AniList): cada um é **único no mundo**, tem país, clã, especialidade e atributos fixos. Níveis: comum, elite, nível Kage e deus shinobi. Voltam ao mundo ao morrer ou quando a vila cai (7 dias).
- **Convocação** (1 pergaminho): deus 0,02%, Kage 0,3%, elite 2%, anime 8%, prodígio raro 8%, o resto ninja habilidoso. Viajantes: 0,01%, 0,09%, 0,5% e 4,4%.
- **Lendários** (Torre 5): 4 eventos por dia (8h, 12h, 16h e 20h de Brasília), de 12 horas cada: captura, escolta, resgate e aliança. Dão um bônus permanente à vila enquanto vivem lá.
- **Bestas com cauda:** as nove, uma por vila. Chegam por evento ao vivo (2 ninjas por vila; todos enfraquecem a besta e as 4 melhores duplas disputam o selo) ou pelo direito de caça comprado em leilão. A vila escolhe um jinchuuriki para guardá-la; a força na guerra depende do controle dele (seção 26).

## 19. Relíquias

Desde o pacote da guerra (seção 39) há também peças comuns e míticas, feitas na forja ou ganhas em raids. As de expedição têm 3 níveis (rara, épica, lendária). Armas, amuletos e pergaminhos de jutsu vão para um ninja; relíquias de vila ficam expostas (1 a 4 lugares, conforme a Torre). As lendárias são únicas no mundo. Três raras viram uma épica. Achar uma épica ou lendária avisa todas as vilas, que podem fazer oferta.

## 20. Avisos, notícias e rankings

- **Registro** (`kv_log`): tudo o que acontece na vila. Alimenta o **sino**, os sons e o **aviso no celular** (guerra, missões, exames, país e negócios).
- **Sino em tempo real:** o banco manda um sinal vazio quando outra pessoa ou o relógio gera um aviso; a tela só adianta a leitura normal, com intervalo mínimo e teto para nunca virar ciclo.
- **Notícias** (`kv_feed`): o que acontece entre as vilas, 30 dias.
- **Rankings:** vilas, exames, ninjas de sangue puro (só genéricos) e clãs descobertos por mutação, com ficha. Conta refeita no máximo a cada 5 minutos.
- **Metas do dia:** 3 por dia, com sequência. **Temporadas** de 90 dias. Na virada (`kv_close_season`) os clãs são sorteados de novo, o número da temporada sobe e as vilas continuam.

## 21. Vila mestre

Conta do dono do jogo: recursos infinitos, todos os personagens como cópias, treinos na hora. Fica **fora** dos rankings, da reserva, dos negócios, das apostas e da ameaça, e não pode ser saqueada.

## 22. Banco de dados

- 107 tabelas `kv_*`, com leitura restrita (RLS) e escrita só pelas funções. Balanceamento em `kv_config` e nas funções `kv_jobs`, `kv_build_defs`, `kv_mission_defs`, `kv_item_defs`, `kv_region_defs`, `kv_relic_defs`, `kv_kage_defs`, `kv_goal_defs` e `kv_threat_def`.

| Assunto | Tabelas |
|---|---|
| Vila e gente | `kv_villages`, `kv_residents`, `kv_buildings`, `kv_kage`, `kv_teams`, `kv_council`, `kv_daily`, `kv_districts` |
| Clãs | `kv_clans`, `kv_essences`, `kv_recipes`, `kv_clan_art` |
| Personagens | `kv_characters`, `kv_legends`, `kv_events`, `kv_event_entries`, `kv_jutsu` |
| Viagens | `kv_missions`, `kv_expeditions`, `kv_regions`, `kv_ambushes`, `kv_route_plan`, `kv_sage_tries` |
| Exames | `kv_exams`, `kv_exam_teams`, `kv_exam_ninjas`, `kv_exam_cache`, `kv_jonin_exams`, `kv_jonin_ext`, `kv_jonin_ext_in`, `kv_bets`, `kv_bet_pot` |
| Comércio | `kv_orders`, `kv_deals`, `kv_market_events`, `kv_auto_sell`, `kv_auto_buy`, `kv_price_rules`, `kv_routes`, `kv_npc_villages`, `kv_cash` |
| Negócios | `kv_pacts`, `kv_pact_asks`, `kv_barters`, `kv_relic_deals`, `kv_auctions`, `kv_auction_bids`, `kv_proposals` |
| País | `kv_works`, `kv_work_shares`, `kv_threats`, `kv_threat_groups`, `kv_leases`, `kv_cargo`, `kv_escort_cfg` |
| Guerra e diplomacia | `kv_attacks`, `kv_treaties`, `kv_friends`, `kv_enemies`, `kv_alliances`, `kv_alliance_chat`, `kv_alliance_requests`, `kv_embargoes`, `kv_chat`, `kv_chat_blocks` |
| Bestas e relíquias | `kv_beasts`, `kv_beast_events`, `kv_beast_entries`, `kv_relics` |
| Hospital | `kv_hosp`, `kv_hosp_asks` |
| Avisos | `kv_log`, `kv_feed`, `kv_evo`, `kv_push_subs`, `kv_push_queue`, `kv_push_keys` |
| Resto | `kv_config`, `kv_codes`, `kv_code_uses`, `kv_invites`, `kv_referrals`, `kv_profiles`, `kv_seasons`, `kv_rank_cache`, `kv_names`, `kv_village_art` |

**Funções centrais:** `kv_state`, `kv_process`, `kv_power`, `kv_hp`, `kv_fight`, `kv_defense_power`, `kv_resolve_attack`, `kv_birth`, `kv_kit` (golpes), `kv_lose_resident` (morte, deserção), `kv_take_ninjas` (confere e ocupa ninjas), `kv_log_add`, `kv_feed_add`, `kv_evo_add` (janela de evolução).

## 23. Como desenvolver, testar e publicar

```bash
npm install
NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... npm run dev
```

1. **Migração nova:** `supabase/migrations/kv_NNNN_nome.sql`, com cabeçalho dizendo o que muda. Funções grandes são ajustadas trocando um trecho exato, com conferência de que ele aparece uma única vez.
2. **Testar em cópia:** Postgres local com o esquema do jogo, testes em SQL e telas no Chromium (Playwright), no celular e no computador. Nada de teste em contas ou vilas reais.
3. **Enviar ao branch** e pedir o OK do dono. Só depois do OK: aplicar no Supabase, conferir que cada função no ar é igual à testada, fazer um teste desfeito no fim (rollback), enviar para `main` e conferir o site.
4. **Horários:** não aplicar durante exame, luta de besta ou na virada da hora.

**Cuidados aprendidos**

- Nada de leitura em ciclo: já houve lentidão por excesso de chamadas. Preferir a leitura leve, sinais vazios e contas guardadas.
- Valores com muitas casas decimais incham o banco: arredondar.
- Nome de coluna igual ao de variável ou função já quebrou telas (`x`, `tier`).
- Função com sorteio dentro de um `where` roda uma vez por linha.
- O repositório é público: nenhuma senha, chave privada, e-mail ou código de presente entra aqui.

## 24. Combinados com o dono do jogo

- Responder em português, curto e direto.
- Pacote novo só vai ao ar depois do "Publicar". Preparar no branch não é publicar.
- Não abrir pull request sem pedido.
- Manter os dados e fotos que vieram das APIs do anime como estão.
- Antes de trocar retratos, Kage, emblemas ou a vila desenhada, perguntar.
- Sons são feitos no próprio jogo; as gravações do anime não são usadas.
- Fazer sempre de forma leve, sem sobrecarregar o servidor.
- Não mexer em contas, conversas, embargos ou configurações dos jogadores.
- Não revelar resultado de exame ou luta que ainda está sendo transmitida.
- Cópias de personagens fora da vila mestre foram uma exceção única.

## 25. Histórico

| Quando | O que entrou |
|---|---|
| 21/12 | De manhã e à tarde, AniGuild, o jogo anterior (coleção de personagens). À noite, KageVillage do zero: vila, mundo, conflito e lendários, mapa, tutorial, aba Recursos, início rápido, convocação, códigos e convites (0001 a 0008) |
| 22/12 | Perfil do Kage, vilas NPC no mercado, academia, Exame Chunin em fases e ao vivo, comércio automático, Meu Kage, bestas com cauda, vila visual, jutsus próprios, treino sábio, hospital, vila mestre, linhagens, funções automáticas, convocação mais difícil, clãs novos, lutas animadas, aparência e clã do Kage, exame diário, lutas equilibradas, chat, pedidos do povo, personagens únicos, 4 lendários por dia, negócios entre vilas, leilões, apostas e reserva natural (0009 a 0055) |
| 23/12 | Troca de casados e separação, ajustes da economia, obra do país, leitura leve, relíquias, crescimento por fase, patrulha, metas do dia, ameaça do país, avisos no celular, exames novos e automáticos, evolução de 0 a 100% por patente, comércio em lotes, treino AFK, extrato do ryō, leitos do hospital, clãs criados e pedido por clã (0056 a 0078) |
| 24/12 | Contraproposta e sino em tempo real, rankings, exames só com vilas de jogadores, ficha do clã, avisos de relíquia, negócio livre, genes, HP e golpes, bichos da ameaça, bônus dos exames externos, mercado automático por hora, treino mais rápido, clã e linhagem nos genes (0079 a 0091) |

A lista exata sai de `git log --reverse --format='%cs %s'`; cada migração explica a sua mudança no cabeçalho.

## 26. Jinchuuriki

**Situação:** no ar desde 24/12 (migração `kv_0092_jinchuuriki.sql`, tela `/jinchuuriki/`). Substitui a regra de bônus fixo da seção 18.

### O pedido
- Quando a vila tiver uma besta com cauda, escolhe um ninja, genérico ou do anime, para ser jinchuuriki.
- Todos os atributos sobem muito, mas não de uma vez: já sobe bem no começo e cresce com o tempo e com o controle da besta. O ritmo depende principalmente de poder, chakra e carisma.
- Aprender a controlar leva tempo. Se falhar, a besta toma o corpo e pode atacar a vila, com muitas baixas e perdas.
- Uma tela mostra como ele está, o que aumentou e o que está fazendo. Ele segue como morador normal, na função que já tinha.

### Escolha
- A vila que sela a besta tem **48 horas** para escolher. Serve ninja formado, com 12 anos ou mais, livre e sem ferimento. O Kage pode ser escolhido pelo jogador.
- Se o prazo vencer, o conselho escolhe o mais compatível (nunca o Kage).
- **Compatibilidade, de 0 a 100:** chakra até 40, poder até 30, carisma até 30; +15 para sangue Uzumaki, +25 para quem guardou aquela besta no anime, +5 para o Kage e parentes dele.

### Força
| Forma | Quando chega | Atributos (média) |
|---|---|---|
| Forma inicial | ao selar | +25% |
| Manto da besta | 15% de controle | +40% |
| Manto sombrio | 35% de controle | +65% |
| Transformação parcial | 60% de controle | +100% |
| Modo besta com cauda | 85% de controle e 60% de amizade | +125% a +150% |

- Compatibilidade e número de caudas ajustam esses valores. O chakra sobe uma vez e meia isso; o HP, 60%.
- Vale em missão, exame, guerra, aula, hospital e trabalho. Os filhos não herdam. Cada forma libera um golpe próprio da besta.
- Forma aprendida não se perde.

### Controle, amizade e selo
- **Controle** sobe de 2 a 8% por dia, conforme a compatibilidade; em ação sobe 25% mais, ferido sobe metade.
- **Amizade** sobe com carisma e felicidade.
- **Selo** começa em 80% e gasta todo dia. Reforçar custa 2.500 ryō + 500 por cauda e devolve 25% (35% com um Uzumaki adulto na vila), a cada 12 horas.
- Quatro treinos, sem custo e sem ocupar o ninja: equilibrado, dominar à força, fazer amizade, cuidar do selo.
- Na simulação, a forma completa leva de 12 a 26 dias.

### Crise
- O risco diário cai com controle, selo e amizade. Aparece um sinal **12 horas antes**, com aviso no sino e no celular.
- O jogador pode reforçar o selo, chamar até 3 ninjas de vigília (até +20% de chance) ou enfrentar na hora. Enquanto isso, o jinchuuriki não sai da vila.
- **Segurou:** +4% de controle. **A vila conteve:** poucos feridos e 2% da comida, madeira e pedra. **A besta venceu:** até 25 mortes conforme o tamanho da vila, até 60 feridos, de 6 a 16% dos recursos e, nos casos graves, um nível de uma construção.
- Kage, crianças, emprestados e prisioneiros ficam de fora; lendários e os níveis mais altos só se ferem.

### Vila e besta
- O bônus de guerra passa a depender do controle: de 40% a 100% de (15% + 2% por cauda). Sem jinchuuriki, não há bônus.
- Soltar o poder (50% + 5% por cauda, por 2 horas) exige 50% de controle, gasta 15% do selo e pede 3 dias de descanso.
- **Passar a besta** para outro ninja só depois de 3 dias: 35% de chance de quem a guardava morrer (10% para Uzumaki, 50% a partir de 55 anos, zero para o Kage). O controle recomeça do zero e fica metade da amizade.
- Se o jinchuuriki morrer na vila, há mais 48 horas para escolher outro; se morrer fora, a besta fica à solta. Também dá para libertar a besta.
- Jinchuuriki não pode ser negociado, emprestado, leiloado, sequestrado nem casar para fora.

### Publicado junto
- **Dar trabalho:** em Moradores, escolher entre só quem está sem trabalho e todos os civis.
- **Patente e treino:** filtro em Moradores e na Academia por patente e por % do treino, com o resumo de cada patente e o tempo que falta para cada ninja.

## 27. Fotos dos moradores e favoritos (migração 0094)
Publicado em 24/12/2026.
- **Fotos:** na ficha de qualquer morador da própria vila, "Escolher fotos". São três por pessoa: criança (até 11 anos), adolescente (12 a 15) e adulto (16 em diante). A foto troca sozinha com a idade; se faltar a da fase atual, continua a da fase anterior. Fase que já passou não recebe foto nova.
- A imagem é recortada e diminuída no aparelho (até 256×256 e 40 mil caracteres). Todos os jogadores veem. A foto original (API ou desenho) nunca é alterada: tirar a foto escolhida volta para ela.
- Quem está na vila por empréstimo só troca de foto na vila de origem. Limite de 200 fotos por vila; no limite, saem primeiro as de quem já se foi.
- **Como chega às telas:** `kv_photo_index` devolve quem tem foto e a versão que vale agora (lido ao entrar e a cada 5 minutos, vazio se nada mudou). `components/ui.tsx` (`Rosto`/`Avatar`) procura pelo número da pessoa, então vale em todas as telas, no mapa ao vivo e nas lutas desenhadas. A imagem fica guardada no aparelho e é baixada uma vez por versão (`lib/logos.ts`, `lib/fotos.ts`).
- **Favoritos:** coração no cartão e na ficha, até 30 por vila. Anel rosa e coração no retrato em todas as telas, primeiro lugar nas listas e escolhas de ninja (`components/Finder.tsx`), grupo próprio em Moradores, faixa na tela da vila e passeio garantido no desenho da vila. Só o dono vê. A marca guarda a vila (`fav_by`), então quem muda de vila deixa de ser destaque.

## 28. Foto grande ao tocar no retrato (migração 0095)
Publicado em 24/12/2026.
- Tocar no retrato abre a foto em tamanho grande (`components/FotoGrande.tsx`, uma janela só para o jogo todo, aberta por `verFoto` em `lib/fotos.ts`). Fecha no botão, tocando fora ou com Esc.
- Vale em todo retrato que não faz parte de um botão. Onde tocar no retrato já escolhe alguém ou abre a ficha, continua assim; na ficha, a foto abre grande. No cartão de Moradores, o retrato abre a foto (com o botão "Abrir a ficha") e o resto do cartão abre a ficha.
- Foto enviada pelo jogador: além da pequena das listas (256 px), guarda uma de até 640 px e 90 mil caracteres (`kv_resident_art.big`), baixada só por quem abre e guardada no aparelho. Sem a grande, mostra a pequena. Se a tabela passar de 120 MB, só a pequena é guardada.
- Foto do anime aparece inteira, sem o corte do círculo (a API só oferece perto de 230×350). Kage e desenhos crescem sem perder qualidade.

## 29. Ninjas sem limite de atributo (migração 0096)
Publicado em 24/12/2026.
- **Antes:** cada atributo parava em 100 a 150 (pela pureza), mais 10 por patente, e o que passava se perdia. Quem nascia acima disso não ganhava nada na formatura nem no treino de genin.
- **Agora:** formatura (`kv_graduate_in`), treino da patente (`kv_form_add`), provas (`kv_score_gain`), bônus dos exames externos (`kv_exam_boost`) e nomeação (`kv_pick_jonin`) somam o ganho inteiro. Vale para todas as vilas.
- **Não vira infinito:** cada ganho acontece uma vez por patente, e o treino da patente para em 100%. O crescimento termina no sannin com 100%.
- **Não mudou:** o máximo de cada atributo ao nascer (`kv_birth`) e o limite do treino solo do Kage (100 + 4 por nível). Sem o de nascença, cada geração nasceria mais forte sem parar: na simulação, passa de 1.000 por atributo na 3ª geração com sangue lendário.
- O ganho perdido no teto antes da mudança não volta. `kv_rank_cap` ficou sem uso.
- **Simulação** (criança de 696 de poder, escola com qualidade 120): sannin com 1.337 antes e 2.522 agora. Nas lutas, 1,5 vez o poder do rival vence 84%, e o dobro vence 97%.

## 30. Temporadas e a virada para a 1.0 (migração 0097)
Publicado em 24/12/2026.
- **Temporada 0** é o playtest. **Temporada 1** é a versão 1.0 e começa em 01/01/2027 à 0h de Brasília (03:00 UTC). O menu mostra a temporada e a contagem; a tela da Vila tem o quadro com quem fica e os prêmios que a vila está ganhando.
- **Relógio:** publicar a 0097 já agenda a virada no `pg_cron` (`kv_temporada_vira`, tenta a cada minuto das 03:00 às 03:59 UTC). Avisos em 30/12 às 21h, 31/12 às 12h e às 23h de Brasília. Para adiar: mudar `temporada_fim` em `kv_config` e os quatro agendamentos `kv_temporada_*`.
- **`kv_season_reset`:** copia todas as tabelas `kv_*` (menos as chaves dos avisos) para o esquema `kv_temporada0`, entrega os prêmios, guarda o que fica em `kv_legacy` e zera o resto. Tudo numa transação: se algo falhar, nada muda.
- **País sorteado (kv_0112):** desde a Temporada 1, `kv_found` ignora o país pedido e usa `kv_land_draw`, que sorteia entre os países com menos vilas e com lugar livre. Vale também para quem recomeça depois de um golpe.
- **O que some:** vilas, moradores, construções, dinheiro, relíquias, negócios, guerras, alianças, amizades, chat e notícias. Os códigos de resgate antigos ficam desligados.
- **O que fica:** contas, perfis, avisos do celular, nome, logo e cor da vila (o nome fica reservado para o dono), títulos e cosméticos, e **1 morador genérico** por jogador.
- **Quem fica** (`kv_keep`, `kv_set_keep`): só genéricos moradores fixos. Sem escolha, vai o mais forte. Volta com a idade, a patente, os genes, os atributos, as fotos, o Sharingan e o Modo Sábio que tinha; sem cônjuge, cargo, besta ou relíquia.
- **Clã criado por mutação:** se quem fica é de um clã assim (primeiro ou segundo sangue), o clã, o poder, a logo e a imagem continuam. Os outros clãs criados são apagados.
- **Prêmios** (`kv_awards`): os 3 primeiros de 18 rankings. Mortes e desertores não dão prêmio. Título e moldura do 1º ao 3º, fundo só para o 1º. O jogador escolhe o que usar no Perfil (`kv_set_cos`, `kv_cos`).

## 31. Sharingan que desperta e evolui (migração 0098)
Publicado em 24/12/2026.
- **Coluna `olho`** em `kv_residents`: `s` nível, `x` o que já viveu, `b` de onde vem o sangue (0 = não evolui), `h` história, `c` quando recebeu células Senju.
- **Níveis:** adormecido, 1, 2 e 3 tomoe, Mangekyō, Mangekyō Eterno e Rinnegan. Cada nível soma genes (IV) e treino na hora e aumenta todo ganho futuro (EV): +5, 10, 15, 25, 35 e 50%.
- **O que conta:** missão, expedição, emboscada, guerra, defesa da vila, exames chunin e jounin (internos e externos), ameaça do país, besta com cauda, lendários, batalhas e treinos do Kage, festival, promoção, ferimento, casamento, filho e treino completo (`kv_eye_event`, chamado por gatilhos). A chance cresce com o que a pessoa já viveu, e a barra cheia garante até 3 tomoe.
- **Mangekyō:** vem quase sempre de perder alguém da família ou da equipe (`kv_eye_loss`), a partir de 12 anos. **Eterno:** cirurgia no Hospital nível 2 com os olhos de pai, mãe, filho ou irmão com Mangekyō, vivo ou morto. **Rinnegan:** Eterno + linhagem Senju (células implantadas há 5 dias, sangue de nascença ou o Sábio dos Seis Caminhos na vila) + beira da morte ou velhice.
- **Avisos:** janela na tela, sino, celular e, do Mangekyō em diante, notícias. A ficha mostra o olho, o nível, a barra e a história. Moradores tem o grupo Sharingan.
- Quem já tinha o Sharingan começou com 1 tomoe; Uchiha sem ele começou com o olho dormindo. Personagens do anime chegam com o olho que têm no anime.
- **Ritmo medido:** metade dos Uchiha ativos chega ao Mangekyō em cerca de 50 dias.

## 32. Treino sannin separado da patente (migração 0099)
Publicado em 24/12/2026.
- Quem aprende o Modo Sábio ganha a barra `sage_form`, logo abaixo da barra da patente. Quem não aprendeu não vê.
- **Dias para 100%** (genin, chunin, jounin, jounin de elite, nível Kage): perfeito 7,0 / 6,1 / 5,4 / 4,8 / 4,4; imperfeito 10,5 / 9,1 / 8,1 / 7,2 / 6,6.
- Completa, a pessoa luta como patente máxima (perfeito) ou jounin (imperfeito) mesmo sendo genin, e ganha +20 ou +10 em cada atributo, mais o bônus do sangue e do olho. Exemplo medido: genin perfeito de 478 para 1.200 de poder.

## 33. Notas da versão
Publicado em 24/12/2026.
- Página `/novidades/`, ao lado de Notícias. O texto mora em `lib/notas.ts`, a nota mais nova em cima. **Toda atualização publicada a partir da 1.0 ganha uma nota**, em português ali e em inglês no dicionário. Uma parte com `site: "kagevillage.com"` só aparece quando o jogo abre por esse endereço.

## 34. Inglês e português (migração 0100)
Publicado em 24/12/2026.
- **O código e o banco continuam em português.** Em inglês, `public/i18n/pagina.js` troca os textos da tela usando o dicionário `public/i18n/en.json` (frase em português → inglês, com lacunas `{0}`) e o motor `public/i18n/motor.js`. Em português nada disso é baixado.
- **Detecção:** aparelho em português abre em português; qualquer outro idioma abre em inglês. `?lang=en` ou `?lang=pt` no endereço também troca. O botão com o globo fica no menu, no login e na criação da vila. A escolha fica em `localStorage` (`kv-lang`).
- **Fica como o jogador escreveu:** chat e nomes (`translate="no"` ou a lista de nomes lida das respostas do banco, em `lib/supabase.ts`).
- **Também em inglês:** datas (`LOC`), falas dos moradores (`lib/frases.en.ts`), textos dentro das lutas, caixas de confirmação e avisos do celular (`public/sw.js`).
- **Ao criar um texto novo:** acrescentar a linha em `en.json` e rodar `node scripts/i18n/testa.mjs`. `scripts/i18n/extrai.mjs` lista os textos do código. Texto sem tradução aparece em português, sem quebrar nada.
- **0100:** os enigmas dos lendários aceitam a resposta nas duas línguas, com ou sem acento.

## 35. Domínio kagevillage.com (migração 0101)
No ar em kagevillage.com desde 24/12/2026, às 19h57 de Brasília.
- O site descobre sozinho o caminho em que mora: `pages.yml` usa o que o GitHub Pages informa (`/aniguild` no github.io, vazio no domínio próprio). **Depois de ligar o domínio nas configurações do GitHub Pages é preciso publicar de novo** (rodar a ação "Publicar no GitHub Pages"); até isso terminar, o site fica sem estilo por alguns minutos.
- **Cloudflare:** os registros em `@` levam ao GitHub Pages (185.199.108.153, .109.153, .110.153, .111.153) com o proxy ligado (nuvem laranja), e é a Cloudflare que dá o certificado de segurança. Com o proxy ligado, o GitHub não cria o certificado dele e a caixa Enforce HTTPS fica indisponível: isso é esperado. O `www` (CNAME para `zapinhor.github.io`, também com o proxy ligado) redireciona para kagevillage.com. No GitHub, o DNS aparece como certo. A opção Always Use HTTPS da Cloudflare fica ligada, porque o endereço antigo redireciona para a versão sem cadeado. Passar para a nuvem cinza deixa o site com aviso de segurança até o GitHub criar o certificado dele.
- **Supabase:** Site URL `https://kagevillage.com` e `https://kagevillage.com/**` nos Redirect URLs, senão os e-mails de senha voltam para o endereço antigo.
- O endereço antigo redireciona. O navegador trata o novo como outro site: cada jogador entra de novo e religa os avisos do celular.
- **0101:** os avisos do celular guardam de qual endereço vieram; quem liga no novo deixa de receber pelo antigo. O link do aviso é relativo.

## 36. Selo Byakugou (migração 0102)
Publicado em 24/12/2026.
- **Coluna `selo`** em `kv_residents`: `c` carga de 0 a 100, `n` quantas vezes encheu, `at` quando encheu pela última vez.
- **Quem pode:** ninja médico de plantão, sem ferimento, com controle de chakra de 105 ou mais. Controle é a média de inteligência e chakra. Não depende de clã.
- **Tempo:** 10 dias para um genin; cada patente acelera 15% e o controle até 50%. Depois de formado, enche de novo no dobro do ritmo, em qualquer lugar.
- **Ao formar:** chakra, inteligência e genes de HP, chakra e inteligência sobem. **Cheio:** HP ×1,15, poder ×1,08, cura em dobro no hospital e o jutsu Cem Curas (cura 10% da vida, até 2 vezes por luta). Numa luta, segura a queda uma vez.
- **Salva da morte** (`kv_selo_save`) em missão, expedição, emboscada, ataque, defesa, exame chunin e ataque de besta: a carga zera e a pessoa fica 24 h ferida. Não salva da velhice nem do 8º portão.

## 37. Oito Portões (migração 0102)
Publicado em 24/12/2026.
- **Coluna `portao`** em `kv_residents`: `g` portões abertos, `x` progresso do próximo, `on` treinando, `at` último portão, `m` hora da morte (só com o 8º aberto).
- **Quem pode:** ninja formado, 12 anos ou mais, com força física para o portão seguinte: 100, 104, 109, 115, 122, 130 e 140. Força física = (2 × ataque + defesa + velocidade) ÷ 4. O clã Might pede 8 a menos e treina 25% mais rápido.
- **Tempo:** 15 dias para um genin chegar ao 7º. O Campo de Treino dá 2 vagas por nível; quem entra no plantão do hospital libera a vaga.
- **Cada portão:** +5% de poder, ataque, defesa, velocidade e genes maiores, golpe novo, +5% de descanso depois das missões. Na luta, cada um dá +6% de força, +4% de stamina e +2% de velocidade; o golpe do portão cobra vida de quem usa.
- **8º portão** (`kv_gate_eighth`): só adulto com os 7 abertos, com duas confirmações. Poder ×3 por 3 h e depois a morte (`kv_gate_end`), que espera a volta se a pessoa estiver em combate. Fora do alcance: Kage, jinchuuriki, emprestados e quem foi escolhido para ficar na próxima temporada. Rankings, prêmios e preço usam `kv_power_base`, sem o triplo.
- **Telas:** `/poderes/` (área Academia), painel na ficha, faixa no Hospital, filtro em Moradores, janela de evolução, sino, celular e notícias. Cálculos em `lib/poderes.ts`, iguais aos do banco.
- **Personagens do anime** chegam com o que têm no anime: Sakura, Tsunade e Mito com o selo; Guy, Duy, Lee e Kakashi com portões.
- **Equilíbrio medido** (vitórias contra uma cópia igual sem o poder): 1 portão 59%, 3 portões 67%, 5 portões 74%, 7 portões 78%, selo cheio 73%.

## 38. Poder dos clãs criados (migração 0103)
Publicado em 24/12/2026.
- **O que é:** quem fundou um clã por mutação monta o poder da kekkei genkai dele, no estilo dos traços do Project Zomboid. Vale para clãs novos e para os que já existem; quem tem um clã sem poder recebe aviso no sino e uma faixa em Clãs e linhagens.
- **Colunas:** `kv_clans.poder` (regras e aparência), `kv_clan_art.poder` (imagem enviada), `kv_residents.dote` (o poder em cada pessoa: `s` 0 dormindo, 1 desperto, 2 forma plena; `x` barra; `p`, `h`, `t`, `r` percentuais que já valem).
- **6 tipos:** dōjutsu (só com a essência do olhar), poder físico, poder de jutsu, arma do clã, transformação (6 pontos cada) e manto gigante (3 pontos, já vem com o manto).
- **9 jeitos de despertar, com pontos:** imediato 0, aos 12 anos 1, treino completo 2, ritual do clã 2 (4.000 ryō e 12 h de descanso), no calor da batalha 3, um grande feito 3, sangue puro 4, à beira da morte 5, pela perda 6.
- **Traços** (`kv_dote_traits()`, iguais em `lib/dote.ts`): 18 benefícios que custam pontos e 12 malefícios que devolvem. Até 6 e 4, saldo nunca negativo, pares opostos não combinam. Alguns valem em tudo (poder, HP, treino, descanso), os outros só nas lutas ao vivo.
- **Níveis:** desperto dá +3% de poder e metade dos traços; forma plena dá +6% e os traços inteiros. A forma plena enche com o que a pessoa vive, pelos mesmos acontecimentos do Sharingan. Enquanto dorme, nada muda na força da pessoa.
- **Técnicas:** 2, com nome dado pelo jogador. A primeira vem ao despertar (rank B, rank A na forma plena) e a segunda, rank S, na forma plena. O manto corta pela metade os 4 golpes seguintes.
- **Trocar:** desenho, nomes e descrição quando quiser. Tipo, despertar e traços: livre na primeira hora, depois de 7 em 7 dias, e a troca faz todos do clã recomeçarem.
- **Herança:** filhos do clã nascem com o poder dormindo (ou desperto, se for imediato). Na virada de temporada, quem fica leva o clã, o poder e o nível.
- **Telas:** `components/DoteEditor.tsx` (editor e aba Poder do clã), `components/Dote.tsx` (olho, marca, manto, painel da ficha, janela), `lib/mantos.ts` (silhuetas usadas no SVG e no canvas das lutas). `lib/jutsu.ts` guarda em `PROPRIAS` a cor, a arma e o manto de cada técnica.
- **Funções dos jogadores:** `kv_poder_set`, `kv_dote_ritual` e `kv_clan_poderes`. As outras `kv_dote_*` são internas.
- **Equilíbrio medido** (vitórias contra uma cópia igual sem poder, na forma plena): sem traços 56%, imediato com 6 pontos 63%, batalha com 9 pontos 67% sem malefícios e 78% com 4, pela perda até 85%.

## 39. Pacote da guerra (migrações 0104 a 0109)

**Pedido:** dar motivos para as vilas lutarem entre si e criar um inimigo que só cai com todas juntas. Personagens de Boruto entram só como vilões e nunca viram moradores. Tudo zera na virada da temporada.

### Recursos raros e uso na vila (0104)
- 18 recursos das terras raras (`kind terra`) e 5 fragmentos (`kind fragmento`). Dá para guardar, negociar, doar e pôr no mercado.
- Cada recurso serve para a forja, e 14 deles também podem ser usados na vila (tela Recursos): curar feridos, produção, impostos, academia, exames, felicidade, vigilância, defesa, missões. `kv_brew_defs`, `kv_brew_use`, `kv_brew_view`, tabela `kv_brews`. O efeito entra nas mesmas contas dos tesouros expostos (`kv_relic_sum`).
- Relíquias ganharam os níveis comum (0) e mítica (4), receita (`rec`, `fh` horas, `fl` nível da Ferraria), reforço (`plus`), relíquia fundida (`gem`) e número de usos (`uses`) nos pergaminhos.

### Invasões (0105)
- Abre na Torre 4, contra vilas de Torre ±1. Uma por vez (duas na Torre 6). O alvo é alguém de um clã, um lendário, o jinchuuriki, uma relíquia ou um prisioneiro seu.
- **Em silêncio:** 1 a 4 ninjas, chunin ou acima, a partir de 16 anos. Quatro passos: muro (velocidade), guardas (carisma), achar o alvo (inteligência) e fuga (velocidade). Uma falha é perdoada, a segunda toca o alarme. Teto de 85%.
- **Lutando:** 4 a 12 ninjas, viagem direta, a outra vila recebe alerta na saída. Vale a força contra metade da defesa. Teto de 50%.
- Vigilância (`kv_watch`): inteligência e velocidade de quem defende, muralha, polícia e Torre. `kv_inv_alert` dobra a guarda por 6 h, com 6 h de descanso depois.
- Quem é levado fica 7 dias à espera de resgate, como no sequestro antigo. O sequestro sorteado acabou.

### Terras raras (0106)
- 18 lugares do anime em `kv_land_defs`, em 3 níveis (Torre 3, 4 e 5). A vila mantém 1, 2 ou 3 terras nas Torres 3, 5 e 6.
- Ataque com 3 a 12 ninjas. A guarnição se recompõe 5% por hora. Terra recém-tomada fica 24 h protegida de outros jogadores.
- Posto de 3 níveis: civis extraem, ninjas guardam, médicos (inteligência e chakra com média 75) evitam mortes. Quem mora lá ataca de 10 em 10 a 16 horas, com aviso antes. Duas derrotas seguidas, ou ficar sem guarda, e a terra se perde.
- A carga volta pela estrada com guardas do posto na escolta; enquanto viajam, não defendem. Dá para deixar automático.
- `kv_residents.land` diz onde a pessoa está; `kv_lands` e `kv_land_moves` guardam o resto.

### Forja (0107)
- 36 peças com receita. A Ferraria decide quantas bigornas (1, 2 no nível 4, 3 no nível 7), quais peças e a velocidade. Lendárias e míticas são únicas no mundo.
- Reforço de +1 a +5 com fragmentos; fusão de um acessório ou tesouro na arma; 5 fragmentos viram 1 do nível de cima.

### Raids ao vivo (0108, refeito na 0111)
- Um chefe por vez para o mundo inteiro, às 22h de São Paulo nas noites sem Exame Chunin. A luta dura até 2 horas e todas as vilas batem juntas. 17 chefes em `kv_boss_defs`.
- Sala de espera 1 hora antes (`kv_raid_join`). Até 15 ninjas por vila, só jounin ou acima, e cada um entra no máximo 2 vezes. Dá para mandar mais ou recuar alguém durante a luta.
- `kv_raid_tick` roda a cada minuto: todos batem sozinhos e o chefe revida, mirando mais em quem bate mais. Abaixo de 30% da vida ele entra em fúria.
- Cada ninja leva até 4 jutsus (`kv_loadouts`, `kv_raid_kit`, `kv_raid_set`). O clique é um golpe a mais: E a S recarregam em 20, 30, 45, 75, 120 e 180 s. O elemento que o chefe teme bate 50% mais forte.
- A tela junta os cliques e manda em lotes de 2 s (`kv_raid_cast`, até 60 por vez). O servidor faz a conta e confere a recarga. Sem cliques, uma leitura leve (`kv_raid_now`) a cada 15 s, só com a aba visível.
- Posturas: cauteloso (ninguém morre), firme, tudo ou nada. Quem cai fica 4 h ferido; recuar pede 30 min de descanso e o fim da luta, 1 h.
- `kv_villages.raid_auto` liga a entrada automática com os 15 mais fortes livres. Vem desligada, e só o jogador liga.
- A vida nasce da força dos jounins do mundo × `k`. O `k` do próximo se ajusta ao resultado do anterior.
- Prêmio pela % do dano da vila, de comum a mítico: fragmentos, recursos e pergaminhos proibidos. Nunca o personagem.
- Telas: `app/raid/page.tsx`, `components/RaidArena.tsx` (luta), `RaidRank.tsx` (% por vila e dano por ninja) e `RaidPopup.tsx` (convite para o primeiro raid).

### Grande Guerra e Árvore Divina (0109)
- Da última sexta-feira da temporada, 18h de São Paulo, até segunda, 18h. Aviso 7 dias antes. `kv_gw_call(data)` antecipa, só pelo banco.
- Todas as vilas ativas entram sozinhas, com todos os ninjas livres. O Kage pode recusar antes do começo.
- 12 turnos de 6 h, 3 fases: Zetsus e Kages reanimados; a Akatsuki; Obito dos Seis Caminhos, ou Madara se a árvore estiver cheia (100).
- Três frentes por turno, uma crítica (+25%). Frente com menos de 18% das forças cede. Sem ordem, a vila cobre a frente mais vazia. Só no automático, o mundo perde.
- Medalha pelo esforço (dano comparado ao tamanho da vila): ouro 1,15, prata 0,95. Vitória dá bênção de 3 dias; derrota, 3 dias de Tsukuyomi. A árvore volta a 0 na vitória e a 30 na derrota.
- Mortes em guerras, invasões e terras tomadas alimentam a árvore (`kv_tree`). Raids e novas invasões param perto da guerra.

### Telas e fotos
- `/guerra/` (invadir, defesa e vigilância, saque, região, relatórios), `/terras/`, `/forja/`, `/raid/` e `/grande-guerra/`. Tipos e rótulos em `lib/guerra.ts`.
- Fotos do anime em `public/arte/armas`, `public/arte/terras` e `public/arte/chefes`, com versão menor `-p.webp`.

## 40. Passe de batalha (migração 0119)

**No ar desde 01/01/2027**, na versão 1.5.0. A trilha paga abre só por código enquanto a venda estiver fechada (seção 42). Só funciona com `temporada >= 1`; a conta mestre não participa.

- **Pontos:** 30 por meta do dia recebida, mais 30 por receber as três, e 60 por desafio da semana (7 por jogador, de segunda a domingo, contados sozinhos). Do nível 1 ao 100 são 100 pontos por nível; do 101 ao 125, 160. Total de 14.000.
- **Trilhas:** a gratuita dá recompensa a cada 3 níveis (e no 125); a paga, em todos. Quem abre a paga no meio leva o que já passou. Ela abre com um código de resgate do tipo `passe` ou por função interna. Também pode ser comprado pelo Stripe, quando a venda abrir (seção 42).
- **O que dá:** ryō, recursos, pergaminhos, relíquias até épica, fragmentos, escolhas de skin e cosméticos. Prestígio só na gratuita, para o ranking não ser comprado. Nada de relíquia lendária ou mítica.
- **Cosméticos (`lib/passe.ts`, `components/Cosmeticos.tsx`):** 28 olhos, roupas e máscaras do Kage, auras, bordas, fundos, títulos, cena da vila, efeito das logos, monumento dos Kages (quem fundou e os 3 mais recentes), gif próprio em quatro lugares e 127 skins de personagens com outras fotos das APIs. Skin não muda a força.
- **Kurama:** no nível 125, a metade Yin (gratuita) e a Yang (paga). Cada metade vale +75% de força, divididos por igual entre todas as contas que a têm. Selada em um ninja; trocar de pessoa exige 3 dias. Fica para a temporada seguinte.
- **Fim da temporada:** o que faltou pegar é entregue sozinho. Os cosméticos ficam na conta.
- **Tela:** `/passe/` (recompensas, desafios, guarda-roupa, Kurama e a lista de tudo que se desbloqueia).

## 41. Apoie aqui (migração 0120)

Benefícios de quem apoia o jogo. **No ar desde 01/01/2027**, na versão 1.5.0. O apoio abre com um código do tipo `apoio` (dias) ou pela função interna `kv_apoio_dar(conta, dias, via)`; 0 dias quer dizer sem prazo. Também pode ser comprado pelo Stripe, quando a venda abrir (seção 42).

- **Tempo:** `kv_ritmo(vila)` devolve 0,8 para quem apoia e multiplica o tempo em 18 funções (missão, expedição, obra, forja, viagem, treino, ferimento, gravidez). O descanso cai pela metade. Exames, raids, invasões, leilões, Grande Guerra, chefe do país e o intervalo das missões não mudam. A tela usa `ritmo(s)` de `lib/apoio.ts` para mostrar o tempo certo.
- **Convocação:** a cada 100, uma traz personagem do anime de nível raro ou melhor (`kv_villages.conv`).
- **Convite:** ryō, recursos e pergaminhos em dobro. O personagem continua um só.
- **Fotos de moradores:** até 5 para todos e 10 para quem apoia. O Kage não conta, e quem já passou do limite não perde nada.
- **Imagem de personagem do anime:** só por pedido (`kv_img_ask`), com até 5 esperando. Quem está em `kv_staff` vê a fila em `/apoie/?aba=aprovar` e decide.
- **Olhos:** quem apoia usa os 28 e pode ter um de cada lado. Se o apoio acabar, o olhar em uso continua.
- **Só de apoiador:** 23 estilos de nome, 9 bordas vivas, 10 fundos vivos, 6 capas e 2 roupas do Kage (`components/Vivos.tsx`, `components/ApoioArte.tsx`). A conta na tela sai de `EXCL`.
- **Estilos de nome:** cada um tem a cor do texto (`.kv-nm-*` em `app/globals.css`) e os elementos que se mexem atrás dele (`components/NomeFx.tsx`: pétalas, chuva, sangue, chamas, raios, olhos girando). Os desenhos são azulejos SVG de `public/arte/nomes`, feitos por `scripts/nomes/pinta.mjs`. Tudo em `em`, só posição, giro e transparência se movem, e no máximo 8 nomes à vista se mexem ao mesmo tempo (as amostras da lista de escolha não contam). Para criar outro: `NOMES` em `lib/apoio.ts`, `FX`, a cor e o código em `kv_apoio_lista()`.
- **Conjunto da Akatsuki (só de apoiador):** nome, borda, fundo e capa com o código `akatsuki`, mais `roupa-akatsuki` e `chapeu-akatsuki` (`PECA_APOIO` em `lib/passe.ts`, lista `pc` em `kv_apoio_lista`, regra em `kv_look_own`). A nuvem veio da imagem do dono e virou vetor em `scripts/nomes/nuvem.mjs`; todas as peças usam esse mesmo desenho. O fundo vivo usa a imagem que o dono enviou (lua vermelha e o grupo no penhasco): `ceu.webp` é a foto e `frente.webp` é o recorte das figuras, para as nuvens passarem por trás. O dono não quer personagens desenhados por nós nessa cena.
- **Miniaturas que se mexem:** cena com `mini` em `CENAS` usa `mini0..2.webp` (o olho da Lua da ilusão gira também na lista). Para refazer uma cena: `scripts/fundos/pinta.mjs` e depois `scripts/fundos/webp.py`.
- **Faixa com a cena inteira:** `FaixaViva` (`components/Vivos.tsx`) usa o formato da cena (16:7), com foto e nome embaixo. Está em Personalizar e no perfil; a capa "cena" do cartão usa o mesmo formato.
- **Fundos vivos:** cada um é uma cena original em camadas (`public/arte/fundos/<código>/`), desenhada por `scripts/fundos/cenas.mjs` em 1600x700. O movimento fica no CSS (`.kv-cx-*`) e nas partículas do `Vivos.tsx`: chuva, neve, pétalas, lanternas, areia, olhos piscando, vaga-lumes. Códigos: cerejas, neve, lanternas, floresta, chuva, deserto, lua, mar e ilusao (lua vermelha com o Mangekyou enviado pelo dono, `public/arte/olhos/itachi.webp`, girando). Enquanto as camadas carregam aparece a `mini.webp`, e a cena entra inteira. Para usar uma imagem pronta no lugar do desenho, pôr o arquivo em `public/arte/fundos/` e o nome em `foto` na cena: ela ganha zoom lento e as mesmas partículas.
- **Capa "Cena viva"** (`cena`): as pessoas flutuam dentro do fundo vivo escolhido.
- **Cartão de visitas:** capa, foto, até 3 títulos, ninja, ranking e até 8 informações. Aparece na visita à vila.
- **Selo:** um caractere (U+E900) de uma fonte própria. `lib/selos.ts` o coloca depois do nome da vila em qualquer texto da tela; onde o nome tem lugar próprio, use `NomeVila` de `components/Selo.tsx`, senão o corte do texto esconde o selo. A lista de quem apoia vem de `kv_selos` e só é lida de novo quando a versão muda. Nomes de vila de uma palavra comum não ganham selo em texto corrido (`public/i18n/palavras.json`, gerado por `scripts/selo/palavras.py`).
- **Quem aprova imagens:** a conta mestre. Para outra conta aprovar também, incluir em `kv_staff` por SQL (fora do repositório).

## 42. Pagamentos com o Stripe (migração 0121, venda aberta)
**A venda está aberta desde 01/01/2027** (`kv_loja.venda = true`, versão 1.5.2), com o webhook da conta real conferido por um aviso de teste. A conta real do Stripe existe desde 01/01/2027, com cartão e Pix. Links de pagamento do Stripe, além do código. Apoio: R$ 15,00 por mês. Passe: R$ 10,00 uma vez, vale a temporada. Pacote: R$ 11,90 por mês (preço de lançamento, "para os primeiros apoiadores"), e a trilha paga é a da temporada da compra; o preço cheio planejado é R$ 19,90 no primeiro mês. No cartão renova sozinho; no Pix paga-se um mês por vez, pelos mesmos preços. Passo a passo em `docs/STRIPE.md`.

- **Caminho:** `components/Comprar.tsx` abre o link com `client_reference_id=<item>_<conta>`; o Stripe avisa `supabase/functions/kv-stripe`, que confere a assinatura e chama `kv_pago` (compra), `kv_renova` (mês seguinte), `kv_assina_muda` (cartão recusado, cancelada, encerrada), `kv_fatura` (liga cobrança e fatura) ou `kv_estorno`. Só o papel do servidor pode chamar essas funções. O item vem do metadado `jogo` do link, não do navegador.
- **Banco:** `kv_loja` (links, preços, venda aberta, portal), `kv_assinas`, `kv_pagos` e `kv_faturas`, sem dados pessoais. As quatro sobrevivem ao recomeço da temporada. `kv_loja_tela` é a única função que o jogador chama.
- **Pix de mês em mês:** itens `apoio_pix`, `pacote_pix` e `mes_pix`, sem assinatura. `kv_pix_pacote` decide quem paga R$ 11,90. `kv_apoio_avisa` roda uma vez por dia e avisa quem está a até 3 dias do fim. Cada item abre ou fecha a venda sozinho em `kv_loja`.
- **Cancelar:** pelo portal do Stripe, com o botão em `/apoie/`. Quem cancela segue apoiador até o fim do mês pago.
- **Sem venda aberta**, a tela mostra só "Usar um código".

## 43. Menu do passe e do apoio

- A prévia que existia em `/previa/`, só para uma vila, foi retirada quando o passe entrou no ar.
- **Menu:** Passe de batalha e Apoie aqui formam um grupo separado no fim do menu da esquerda (`Area.so` em `lib/nav.ts`, `data-grupo-extra` no `Shell.tsx`) e dois botões no topo do "Mais" no celular. Só aparecem quando o passe ou o apoio existem para aquela conta.
- **Aura de Susanoo:** usa a imagem enviada pelo dono (`public/arte/auras/susanoo.webp`), atrás da foto. `folgaAura` abre espaço em volta; em fotos pequenas fica só o brilho verde.

## 44. Força nas missões (migração 0122)

- **Motivo:** com o teto de 85%, uma equipe com 11 vezes a dificuldade falhava como uma com 1,2 vez, e na falha todos tinham 50% de se ferir, fosse qual fosse o poder.
- **Chance** (`kv_mission_curve`, igual a `chanceMissao` em `lib/kv.ts`): até 75% nada muda. Daí em diante continua subindo: 1,2 vez 86%, 1,5 vez 94%, 2 vezes 99% e sucesso certo a partir de umas 2,3 vezes. O que aparece como 100% não falha. A obra do país soma 5 pontos em vez de só subir o teto. Em nenhum ponto a chance fica menor do que era.
- **Perigo de cada ninja** (`kv_mission_harm`): quando dá errado, o risco de ferimento e de morte usa o poder do ninja contra a parte dele (um quarto da dificuldade). Até a parte dele, risco de antes. Com 2 vezes cai para um terço, com 5 vezes ou mais é zero.
- **Medido em cópia:** equipe de 1 forte e 3 fracos contra rank B: na falha o forte se fere 7,5% (era 51%) e cada fraco 54% (era 50%).
- A 0122 não depende das 0119 a 0121, aplicadas depois dela: antes ou depois, o resultado é o mesmo. Expedições e emboscadas não mudam.

## 45. Nome de clã clicável, com a origem no anime

No ar para todos desde a versão 1.4.0 (29/12/2026). Não mexe no banco.

- **O que faz:** o nome de um clã, em qualquer tela, abre a ficha dele por cima do que estiver aberto, sem disparar o cartão, botão ou link onde o nome está.
- **Peças:** `lib/cla.ts` (qual clã está aberto, com volta ao anterior), `components/NomeCla.tsx` (`NomeCla` para um nome solto, `TextoClas` para uma frase inteira) e `components/JanelaCla.tsx` (janela única, montada no Shell). A janela usa o mesmo `ClanPanel` da página de clãs e só é baixada, junto com as leituras `kv_clan_page` e `kv_codex`, quando alguém abre o primeiro clã.
- **Quadro** (`components/SobreCla.tsx`): de onde vem, personagem conhecido e diferencial. Os textos dos 83 clãs estão em `lib/clas-anime.ts`, conferidos na Narutopedia. Cada um diz se o clã é do mangá, dos livros, só do anime, só dos jogos ou se no anime é apenas um sobrenome. Clã criado por mutação mostra a mistura, a primeira pessoa e o poder.
- **Killer Bee e os Yotsuki:** no anime só Kiyoi tem esse sobrenome. A ficha diz que Killer Bee é do clã neste jogo.
- **Ao escrever uma frase com nome de clã, use `TextoClas` com a frase inteira.** A tradução junta cada frase num texto só (`scripts/i18n/fundir.cjs`); um elemento no meio dela parte o texto e o inglês sai pela metade. `TextoClas` traduz primeiro e liga os nomes depois.
- **Notícias do banco:** só viram ligação os nomes escritos como clã ("clã Uchiha", "mistura de X e Y", "sangue X e Y", "que os X"), porque Yuki, Kaguya e Haruno também são nomes de gente.
- **Clã novo no banco:** acrescentar o texto dele em `lib/clas-anime.ts` e em `public/i18n/en.json`. Sem isso a ficha abre normalmente, só sem o quadro.

## 46. Quando o servidor não responde

O limite de 20 segundos e o botão Tentar agora estão no ar desde a versão 1.4.1 (29/12/2026). Não mexe no banco.

- **Três causas diferentes, com o mesmo aviso na tela.** Para separar, olhar nos registros de borda do Supabase (`edge_logs`) o tempo total (`response.origin_time`) contra o tempo no banco (`x_envoy_upstream_service_time`):
  - total alto e banco baixo, ou status 520/522: o pedido se perdeu no caminho entre a rede e o Supabase. Costuma pegar só quem passa por aquela rota (29/12, 9h18 UTC: uma conta parada, as outras normais);
  - banco alto e status 500 (`57014`): o banco passou do limite de 8 segundos;
  - nenhum registro da conta: o pedido nem saiu da rede do jogador.
- **Banco sem fôlego:** se rotinas mínimas do `pg_cron` (normalmente 0,01 s) levam 2 a 3 s e começam segundos atrasadas, o provável é a máquina do plano gratuito (processador dividido, até 0,5 GB de memória) e não uma consulta do jogo: em cópia local a mesma leitura leva menos de 0,1 s, na primeira vez ou nas seguintes. Aconteceu em 29/12 às 1h55, das 3h00 às 3h05 e às 9h41 UTC. Daqui não dá para ver se faltou processador ou memória; o gráfico fica no painel do Supabase, em Reports > Database.
- **No navegador:** `kv_state` tem limite de 20 segundos (`LIMITE` em `components/Game.tsx`), acima do tempo em que o banco desiste sozinho, para não repetir pedido que ainda está rodando. As novas tentativas esperam 2, 4, 8… até 30 segundos. `tentar()` larga o pedido preso e pergunta de novo; é usado pelo botão da tela de espera e quando a internet volta (evento `online`).

## 47. Jogo fechado até o reset (migração 0123)
No ar e fechado de 31/12/2026 às 18h33 até 01/01/2027 à 0h00 de Brasília. O reset rodou na hora, em 9,8 s, e a Temporada 1 abriu: 10 vilas guardadas, 57 prêmios e os 8 escolhidos idênticos à cópia em `kv_temporada0`.
Pedido em 31/12/2026: ninguém joga até a virada para a Temporada 1.
- **Quem fecha é o banco.** Enquanto `kv_config.fechado` for igual à `temporada` atual, `kv_porta` (chamada pela API antes de cada pedido, `pgrst.db_pre_request`) recusa tudo com 403 e código `KVFEC`. Passam só `kv_abertura` (a pergunta da contagem) e o servidor dos avisos do celular.
- **Abre sozinho:** o reset troca a temporada e a porta abre na mesma transação. Para abrir antes: `delete from kv_config where key = 'fechado'`. Para fechar: inserir a linha com o número da temporada atual.
- **O mundo para junto:** as rotinas do `pg_cron` só rodam com `not kv_fechado()`. Missões, exames, raids e negócios esperam, e quem foi escolhido para ficar chega ao reset como estava. Os avisos do celular continuam saindo.
- **Tela** (`components/Fechado.tsx`, `fechado.css`, imagem `arte/fundos/reset.webp`): cobre o site todo, inclusive login e `/previa/`, sem carregar o jogo. A hora vem do servidor. No zero ela pergunta a cada poucos segundos se abriu; quando abre, a cena racha, aparece "Temporada 1" e o jogo já carrega por baixo. Uma aba aberta antes cai nela ao receber `KVFEC`.
- **Quem não estava no site na virada** vê a abertura uma vez por navegador, na primeira visita dentro de 30 dias (`kv-abertura-1` no `localStorage`). Aba escondida espera a pessoa voltar, e link de e-mail (`/nova-senha/`) entra direto.
- **Nas visitas seguintes** o site abre direto, sem perguntar nada. O componente pode sair do `app/layout.tsx` ou ficar para o próximo reset (trocar a data `RESET`).

## 48. Personalizar no Perfil e olhos especiais em todos os formatos
Versão 1.5.1 (01/01/2027). Não mexe no banco.
- **`components/Personalizar.tsx`, em `/perfil/`:** junta num lugar só o que vem de ranking (`kv_set_cos`), do passe (`kv_wear`) e do apoio (`kv_apoio_usa`), em oito abas: nome da vila, cartão de visitas, foto, fundo, título, logo, Kage e vila. O cartão usa `components/EditorCartao.tsx`, o mesmo de `/apoie/?aba=cartao` (desde a 1.5.3); quem não apoia monta e vê a prévia, e o link "apoiar" leva a `/apoie/#apoiar`, onde estão os botões de compra. Substituiu a antiga lista de prêmios de ranking do Perfil.
- **O que já é da vila** entra em uso no toque. **O que ainda não é** só aparece como prévia no cartão do próprio perfil (`Prova`), com aviso de onde vem. Cena da vila e monumento não têm prévia no cartão: a miniatura é a prévia.
- **Um lugar, um item:** borda viva (`bv`) cobre a borda do passe (`bo`), então escolher uma do passe tira a viva. Título, moldura e fundo de ranking e do passe já se trocam no banco.
- **Itens grátis (1.5.3, migração `kv_0125_gratis.sql`):** 39 itens que qualquer conta usa, sem passe nem apoio, inclusive a Mestre: 8 cores do nome, 6 bordas, 4 auras, 3 efeitos da foto, 6 fundos, 8 títulos e 4 molduras da logo. A lista vive em `kv_gratis()` no banco e em `lib/gratis.ts` no site, e as duas têm de ser iguais. `kv_own` responde sim para eles, então `kv_wear` e o título do cartão de visitas aceitam sem mudar mais nada. Os desenhos são parados (menos o brilho das auras) para os do passe e do apoio continuarem especiais.
- **Cor do nome (`nc`):** lugar novo em `kv_cos.data`, grátis. O estilo de quem apoia (`nm`) fica por cima; escolher uma cor tira o estilo. Só aparece onde a tela recebe a marca da vila (ranking, mapa, visita, perfil, topo e nomes com logo), não em conversa, raid e exame.
- **Efeitos de clã e skins** continuam no guarda-roupa do passe. O envio de gif virou `components/Gifs.tsx`, usado nos dois lugares.
- **Olhos do passe e do apoio:** antes o editor escondia a lista quando o formato do olho era Raposa, Cansado ou Fechado. Agora ela é a primeira coisa da aba Olhos, com os 28 olhos. Os que a vila não tem mostram o nível do passe ou "apoio", dá para experimentar, e o botão de salvar fica travado.
- **Desenho (`components/KageFace.tsx`):** em Raposa e Cansado o olho especial é menor e recortado pela abertura (`ABERTO`, os mesmos traços de `scripts/arte-kage/pecas.mjs`), com a pálpebra redesenhada por cima. Em Fechado não aparece, e escolher um olho troca o formato para Firme.
- **`/kage/?editar=olhos`** abre o editor direto na aba (também `roupa`, `cabeca`, `cabelo`, `rosto`, `extras`).
