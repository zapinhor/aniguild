# AniGuild

Idle de anime para navegador, feito por diversão (sem fins lucrativos). Você monta um time de personagens de anime, ganha moedas mesmo offline, manda equipes em arcos e enfrenta raids semanais com sua guilda.

Personagens e imagens vêm da [AniList](https://anilist.co) (API GraphQL pública).

## Como o jogo funciona

| Sistema | Regra |
|---|---|
| **Renda idle** | Seu time de até 5 personagens gera `poder ÷ 2 + 20` moedas por hora, acumulando até 12h. |
| **Sinergia** | Cada aliado extra do mesmo anime no time dá +10% de poder para o grupo daquele anime. |
| **Multiverso** | Cada anime pertence a um universo (pelos gêneros da AniList): Arena dos Heróis (shōnen de batalha), Reinos de Fantasia (fantasia e isekai), Abismo Sombrio (mistério e terror), Fronteira Neon (sci-fi e mecha) e Cidade dos Laços (romance, escola e esporte). |
| **Fendas** | Uma fenda selada traz 5 personagens do seu universo. Você compra, guarda no inventário e abre depois, até 10 de uma vez (50 personagens saem juntos do portal). Fenda de universo: 500 moedas, L 2%, E 8%, R 30%, C 60%, 5ª carta Rara ou melhor. Nexo do Multiverso: 1.500, qualquer universo, L 5%, E 20%, R 45%, C 30%, 5ª carta Épica ou melhor. 1 fenda grátis por dia. |
| **Raridade** | Vem dos favoritos na AniList: 10 mil+ Lendário, 2,5 mil+ Épico, 500+ Raro (50+ para entrar no catálogo). |
| **Status** | Cada carta tem força física, força mágica, inteligência e resistência. O total vem da raridade (Comum 40, Raro 100, Épico 240, Lendário 600) e o arquétipo decide a divisão: Lutador, Mago, Estrategista, Tanque ou Equilibrado. Os Lendários e Épicos foram classificados à mão (`supabase/data/archetypes.txt`); os demais recebem um arquétipo fixo pelo id. **Poder = soma dos 4 status.** |
| **Cópias e fusão** | Repetidos viram cópias. Fundir sobe o nível: do nível N para N+1 usa ⌈N÷2⌉ cópias (1, 1, 2, 2, 3, 3, 4, 4, 5: 25 até o nível 10). Cada nível dá +25% em todos os status. Cópias sobrando podem ser vendidas (C 25, R 80, E 300, L 1.200). |
| **Carta** | A moldura tem a cor da raridade e mostra nível, cópias, status, poder e quanto a carta rende por hora no time (poder ÷ 2). |
| **Arcos** | Até 3 personagens fora do time em uma missão de 1h a 12h. Cada arco favorece status (Treino: resistência; Torneio: força física; Masmorra: força mágica; Guerra: inteligência e resistência). Recompensa = (poder + bônus dos status favorecidos) × multiplicador do arco, mais fendas do universo de um dos personagens enviados: Treino 50% de chance de 1; Torneio 1; Masmorra 2 e 20% de um Nexo; Guerra 3 e 50% de um Nexo. Até 3 arcos ao mesmo tempo. |
| **Empréstimo** | Leve o personagem de vitrine de um amigo no arco; ele ganha 10% da recompensa. 1 empréstimo por amigo a cada 24h. |
| **Guilda e raid** | Até 20 membros. Toda segunda nasce um chefe (um personagem Épico ou Lendário) com 30 mil de vida por membro e uma fraqueza (um dos 4 status, rodando a cada semana). Cada membro ataca a cada 4h com dano ≈ (poder do time + status da fraqueza no time) × 2. Se o chefe cai, todos ganham 2.500 moedas. |
| **Trocas** | Troque até 5 personagens de cada lado (e moedas) com amigos. Cópias extras podem ir sempre; a última cópia só se não estiver no time, num arco ou na vitrine, e vai com o nível. |
| **Avisos** | Em tempo real: propostas de troca, pedidos de amizade, alguém entrando na guilda, chefe derrotado, empréstimo da vitrine. Arco pronto e cofre cheio também avisam (com aviso do navegador, se permitido). |
| **Sons** | Sintetizados no navegador (Web Audio): fendas, portal, cartas por raridade, fusão, moedas e avisos. Botão de som no topo. |
| **Ranking** | Os 50 times mais fortes. |

Toda a lógica roda no banco (funções RPC `security definer` no Postgres), então o jogador não consegue trapacear mexendo no navegador.

## Stack

- Next.js 15 (App Router) + React 19 + Tailwind CSS 4
- Supabase: autenticação, Postgres, Realtime (feed, vida do chefe, avisos e trocas ao vivo)

## Como rodar

1. Crie um projeto grátis no [Supabase](https://supabase.com).
2. No **SQL Editor** do projeto, rode os arquivos de `supabase/migrations/` em ordem (0001 a 0005).
3. Copie `.env.example` para `.env.local` e preencha com os dados de **Project Settings → API**.
4. Instale e carregue os personagens (uns 30 segundos: 8 páginas de 25 animes da AniList):

   ```bash
   npm install
   npm run seed          # opcional: ANIMES=200 MIN_FAVORITES=30 npm run seed
   ```

5. Rode o jogo:

   ```bash
   npm run dev
   ```

6. Em **Authentication → Sign In / Providers**, se quiser testar rápido, desligue "Confirm email" para entrar logo após criar a conta.

Para publicar, suba o repositório no GitHub e importe na Vercel com as duas variáveis `NEXT_PUBLIC_…`.

## Próximas ideias

- Arena assíncrona (seu time defende enquanto você está offline)
- Guerra de territórios entre guildas por temporada
- Trocas de personagens entre amigos
- Chat da guilda (Supabase Realtime)
