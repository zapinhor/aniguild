# AniGuild

Idle de anime para navegador, feito por diversão (sem fins lucrativos). Você monta um time de personagens de anime, ganha moedas mesmo offline, manda equipes em arcos e enfrenta raids semanais com sua guilda.

Personagens e imagens vêm da [AniList](https://anilist.co) (API GraphQL pública).

## Como o jogo funciona

| Sistema | Regra |
|---|---|
| **Renda idle** | Seu time de até 5 personagens gera `poder ÷ 2 + 20` moedas por hora, acumulando até 12h. |
| **Sinergia** | Cada aliado extra do mesmo anime no time dá +10% de poder para o grupo daquele anime. |
| **Invocação simples** | 1 grátis por dia; depois 100 moedas. Chances: Lendário 2%, Épico 8%, Raro 30%, Comum 60%. |
| **Pacotes de 5** | Aventureiro (450): chances normais, 5ª carta Rara ou melhor. Herói (1.200): L 5%, E 20%, R 45%, C 30%, 5ª carta Épica ou melhor. Lenda (3.500): L 12%, E 33%, R 55%, sem Comuns, 5ª carta Épica ou melhor. A abertura tem animação: o pacote brilha na cor da melhor carta, rasga, e as cartas caem viradas da pior para a melhor. |
| **Raridade** | Vem dos favoritos na AniList: 10 mil+ Lendário, 2,5 mil+ Épico, 500+ Raro (50+ para entrar no catálogo). |
| **Status** | Cada carta tem força física, força mágica, inteligência e resistência. O total vem da raridade (Comum 40, Raro 100, Épico 240, Lendário 600) e o arquétipo decide a divisão: Lutador, Mago, Estrategista, Tanque ou Equilibrado. Os Lendários e Épicos foram classificados à mão (`supabase/data/archetypes.txt`); os demais recebem um arquétipo fixo pelo id. **Poder = soma dos 4 status.** |
| **Nível** | Repetidos viram fragmentos. Do nível N para N+1 custa N×3 fragmentos; cada nível dá +25% em todos os status (máx. 10). |
| **Arcos** | Até 3 personagens fora do time em uma missão de 1h a 12h. Cada arco favorece status (Treino: resistência; Torneio: força física; Masmorra: força mágica; Guerra: inteligência e resistência). Recompensa = (poder + bônus dos status favorecidos) × multiplicador do arco. Até 3 arcos ao mesmo tempo. |
| **Empréstimo** | Leve o personagem de vitrine de um amigo no arco; ele ganha 10% da recompensa. 1 empréstimo por amigo a cada 24h. |
| **Guilda e raid** | Até 20 membros. Toda segunda nasce um chefe (um personagem Épico ou Lendário) com 30 mil de vida por membro e uma fraqueza (um dos 4 status, rodando a cada semana). Cada membro ataca a cada 4h com dano ≈ (poder do time + status da fraqueza no time) × 2. Se o chefe cai, todos ganham 2.500 moedas. |
| **Ranking** | Os 50 times mais fortes. |

Toda a lógica roda no banco (funções RPC `security definer` no Postgres), então o jogador não consegue trapacear mexendo no navegador.

## Stack

- Next.js 15 (App Router) + React 19 + Tailwind CSS 4
- Supabase: autenticação, Postgres, Realtime (feed e vida do chefe ao vivo)

## Como rodar

1. Crie um projeto grátis no [Supabase](https://supabase.com).
2. No **SQL Editor** do projeto, cole e rode o arquivo `supabase/migrations/0001_init.sql`.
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
