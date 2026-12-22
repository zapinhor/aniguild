# KageVillage: aplicar as batalhas animadas no jogo

Para a instância do Claude que vai mexer no jogo. Leia tudo antes de tocar em qualquer arquivo.

- Repositório: `https://github.com/zapinhor/aniguild` (Next.js 15 estático + Supabase). O jogo fica na `main`.
- Este pacote: branch `pacote/batalhas-animadas` do mesmo repositório. Ele tem **só o pacote**, nas mesmas pastas do jogo, e não tem histórico em comum com a `main`. **Nunca faça merge dele**: copie os arquivos como na seção 5.
- Conferido sobre o commit `7401039` da `main` (22/12/2026). Se a `main` andou, confira de novo as linhas citadas aqui.
- Fale com o usuário em português do Brasil, curto e direto.

## 1. O que muda

A luta desenhada em SVG (`FightScene`) dá lugar a uma luta animada em canvas (`LutaAnimada`). **É só visual.** O servidor continua decidindo tudo.

A Etapa 1 mexe em **2 arquivos do jogo** (uma linha de import em cada) e acrescenta arquivos novos. As telas que mudam:

| Tela | Arquivo | Cenário (`place`) |
|---|---|---|
| Duelo do Exame Chunin, ao vivo e replay | `components/ExamLive.tsx:116` | `arena` |
| Floresta 3x3, feras e passeio da equipe | `components/ExamLive.tsx:207` | `mata` |
| Prova Jounin e Exame Chunin interno, ao vivo e replay | `components/InternalExam.tsx:79` | `patio` |

## 2. O que NÃO mexer

- **Banco, migrations, RPCs e regras de combate.** Nada neste trabalho precisa de SQL.
- **Mapa ao vivo**: `components/WorldBoard.tsx` e `app/ao-vivo/page.tsx`. O usuário gosta dele como está.
- **`components/Fight.tsx`**: fica inteiro. É a reserva da cena nova e dá os tipos `Fighter`, `Hit` e o `Eye`.
- **`lib/jutsu.ts`, `lib/sfx.ts`, `lib/useCues.ts`**: o som já toca pelo relógio das telas. Não toque som na animação, senão sai dobrado.
- **Fotos dos personagens do anime.** Continuam como estão.
- **Branch `main`**: push nela publica o site sozinho (`.github/workflows/pages.yml`). Trabalhe em outro branch.
- Sem dependência nova, sem arte gerada por IA, sem comprar créditos.
- Commit, push e merge **só com autorização do usuário**.

## 3. Regras de combate

### Quem decide
O vencedor é decidido **no servidor, antes de a luta ser mostrada**. A tela nunca calcula vencedor, dano ou vida. Se a animação e o servidor discordarem, a animação está errada.

### Como o servidor monta a luta
`kv_exam_rounds(x, y, p_xwins, p_ratio, p_secs)`: `supabase/migrations/kv_0017_npc_e_exame_ao_vivo.sql:120`, alterada em `kv_0024_jutsus_sabios_familia.sql:267`.

- São 6 a 9 golpes. O vencedor dá 55% deles (arredondado para cima); o perdedor, o resto.
- Os dois começam com 100 de vida. A do perdedor chega a 0 no último golpe, que é sempre do vencedor, em 96% do tempo.
- A vida final do vencedor é `greatest(6, 90 - 78 * ratio)`: quanto mais parelha a luta, menos sobra.
- Em 68% das vezes o golpe é um jutsu do próprio ninja; no resto, um golpe simples conforme o atributo.

Poder (`kv_power`, `kv_0024:284`, com o bônus de sangue de `kv_0029_linhagens.sql:423`): `(atk*2 + def + chakra + speed) * (1 + 0.1*rank)`, com bônus de kekkei, prodígio, ANBU, sábio e Kage. Jutsus de cada ninja: `kv_kit` e `kv_moves` (`kv_0024:222` e `:245`; `kv_0029:428` acrescenta os golpes de linhagem e `kv_0033_dados_do_anime.sql:261` ajusta os elementos).

| Luta | Regra | Onde |
|---|---|---|
| Duelo do Exame Chunin | O perdedor pode sair ferido ou morto. O servidor só revela golpes que já aconteceram, e o vencedor `w` só no fim | `kv_0017:262-274` e `kv_exam_json` em `:362` |
| Prova Jounin / Chunin interno | Vence o maior `poder * (0.75 + random * 0.5)`. São 3 rodadas de 24 a 45 s. Ninguém morre | `kv_0023_academia_jounin_anbu.sql:195-212`, alterada em `kv_0028` |
| Floresta 3x3 | O servidor decide só `won`. Os golpes vêm de `forestHits()`, igual para todos; a vida não passa de 14 para baixo até o fim | `components/ExamLive.tsx:187` |
| Feras | Como a floresta, com `b = []` e `beast="Feras gigantes"` | `components/ExamLive.tsx:207` |

Conferido até a migration 0035: `kv_exam_rounds` e o formato dos golpes não mudaram desde a 0024. Se houver migrations mais novas, confira de novo.

**Fora deste pacote:** guerra, emboscada, ondas do Kage e bestas com cauda (`components/Beast.tsx`). Elas não usam `FightScene`. O duelo de selamento já tem golpes no mesmo formato e seria o próximo candidato; os outros só têm o resultado final. Não invente golpes para eles.

### O formato de um golpe
`[segundo, quem bate (1 ou 2), dano, vida do lado 1, vida do lado 2, "nome do golpe"]`

As props são as da `FightScene`, sem mudança: `a, b, h, t, win, end, clanOf, place, onPick, beast, quiet`.

- `t`: segundos desde o início. Pode ser negativo (ainda não começou).
- `win`: `null` até o servidor revelar; depois `1` ou `2`.
- `quiet`: frase do passeio. Com ela, não há luta.
- No 3x3, quem age é `Math.round(segundo) % tamanho da equipe`. O texto embaixo da cena usa a mesma conta. **Se mudar uma, mude a outra**, ou o texto cita um ninja e outro ataca.

## 4. Como o golpe vira animação

```
servidor -> h, win -> agenda.ts (quando mostrar) -> cena.ts (quem, onde, pose) -> efeitos.ts (o golpe)
                                                         ^ golpes.ts (nome -> família -> jeito)
```

| Arquivo | Papel |
|---|---|
| `components/luta/LutaAnimada.tsx` | Componente: canvas, barras, retratos, nome do golpe, reserva |
| `lib/luta/agenda.ts` | Fila de golpes no tempo. Funções puras e testadas |
| `lib/luta/golpes.ts` | Liga a família (`fxOf`) ao jeito de animar |
| `lib/luta/cena.ts` | Posições, poses, câmera, queda e vitória |
| `lib/luta/efeitos.ts` | Desenho de cada golpe |
| `lib/luta/elenco.ts` | Escolhe o corpo por sexo e id; crianças ficam menores |
| `lib/luta/arte.ts` | Carrega as imagens com o prefixo `NEXT_PUBLIC_BASE_PATH` |
| `lib/luta/pincel.ts` | Ferramentas de desenho |

| Família (`fxOf`) | Jeito | O que aparece |
|---|---|---|
| corpo | corre e bate | soco ou chute, impacto |
| rasengan | corre e bate | esfera na mão, explosão azul |
| fogo, agua, raio | jato da mão | labareda, jato d'água, raio com descarga |
| vento, arma, insetos | arremessa | lâminas de vento, shurikens, enxame |
| terra, madeira, areia, sombra | mão no chão | pilares, bambus, onda de areia, garras |
| olho, ilusao | prende a mente | tela escura, anéis no alvo; `olho` mostra também o `Eye` |
| fera | dá o bote | investida e arranhão |

**Jutsu novo no jogo:** basta o `fxOf` reconhecer o nome. **Família nova:** acrescente uma linha em `T` (`lib/luta/golpes.ts`) e o desenho em `efeitos.ts`; o TypeScript acusa se faltar a linha em `T`.

Garantias da agenda (não quebre):
- Todo golpe revelado aparece, na ordem, mesmo que cheguem vários juntos.
- A vida só muda na pancada, com os números do servidor.
- Quem abre a tela no meio vê a vida certa, sem repetir golpes antigos.
- Ninguém cai nem comemora antes de `win`, salvo quando a vida chega a 0.

## 5. Etapa 1: as batalhas

Rode tudo na raiz do repositório. Os comandos servem no Windows, no Linux e na nuvem.

**1. Confira o ponto de partida.** Não pode haver alterações pendentes. Se houver, pare e pergunte.

```
git status -sb
git remote -v
git fetch origin
```

**2. Crie o branch a partir da `main` do GitHub.** A cópia local pode estar atrasada.

```
git switch --no-track -c feat/batalhas-animadas origin/main
```

**3. Traga só o que a luta usa** (cerca de 13 MB). Os arquivos caem direto no lugar certo.

```
git checkout origin/pacote/batalhas-animadas -- lib/luta components/luta public/arte/luta
```

**4. Troque o import** em `components/ExamLive.tsx:5` e `components/InternalExam.tsx:4`. A linha é igual nos dois:

```ts
import { FightScene, type Fighter, type Hit } from "./Fight";
```

vira:

```ts
import { type Fighter, type Hit } from "./Fight";
import { LutaAnimada as FightScene } from "./luta/LutaAnimada";
```

Nada mais muda nesses arquivos.

**5. Teste** (seção 6), mostre o resultado ao usuário e espere o OK para commit. Mensagem sugerida: `feat(batalhas): lutas animadas no exame, na floresta e na prova interna`.

**Para desfazer:** volte os 2 imports. A cena antiga retorna na hora.

**Se a arte falhar:** imagem ausente, canvas indisponível ou erro no desenho fazem a cena antiga aparecer, com um aviso no console. Se o carregamento passar de 1,5 s, a antiga aparece enquanto isso. Se você só vê a antiga, olhe o console e a aba de rede.

## 6. Testes antes de dizer "pronto"

O projeto não tem lint nem testes próprios.

Traga os testes para a pasta de trabalho, sem entrar no commit:
```
git restore --source=origin/pacote/batalhas-animadas --worktree -- testes
```

**Agenda** (Node 22.18 ou mais novo; roda sobre o `lib/luta` do jogo):
```
node --test testes/agenda.test.mjs
```

**Tipos e build**, depois de `npm ci`:
```
npx tsc --noEmit
```
```powershell
$env:NEXT_PUBLIC_BASE_PATH = "/aniguild"; npm run build
```
No Linux: `NEXT_PUBLIC_BASE_PATH=/aniguild npm run build`. No Windows, use PowerShell: o Git Bash transforma `/aniguild` em `C:/Program Files/Git/aniguild` e o build falha. O build também precisa das variáveis públicas do Supabase; use as que o projeto já usa e não as copie para outro lugar.

**Página de teste** (temporária): copie `testes/pagina-de-teste.tsx` para `app/luta-teste/page.tsx` e `testes/simula.ts` para `app/luta-teste/simula.ts`, rode `npm run dev` e abra, já logado:
- `/luta-teste/`: 1x1, golpes atrasados, 3x3, fera e passeio.
- `/luta-teste/?folha=1x1` e `?folha=3x3`: cada família quadro a quadro.

**Apague `app/luta-teste` e `testes` antes do commit.** As lutas dali são inventadas e não podem ir ao ar.

**No jogo de verdade**, no computador e em largura de celular (390 px):
- [ ] Replay de um duelo do Exame Chunin: vencedor e vidas iguais ao texto embaixo.
- [ ] Floresta 3x3: o ninja que ataca é o citado no texto. Tocar no retrato abre a ficha.
- [ ] Luta contra feras e equipe passeando.
- [ ] Prova interna: replay e "Ver de novo".
- [ ] Uma luta ao vivo, se houver exame aberto. Não abra um exame só para testar sem perguntar: ele mexe na vila do usuário.
- [ ] Sem erro no console e sem rolagem lateral.
- [ ] `git status` mostra só os arquivos desta etapa.

## 7. O que já foi testado e o que não foi

Testado numa cópia do commit `1ba6354`, com servidor simulado. Sobre o `7401039`, foram refeitos só o `tsc` e o build; as telas de luta são iguais nos dois.
- 6 testes da agenda, com 60 lutas sorteadas no formato do servidor, em replay e com atraso de 3 e 5 s.
- `tsc` sem erro e build de produção com `/aniguild`, aberto no Chromium.
- `DuelArena`, `ForestInside` e `InternalExam` reais, com os imports trocados.
- As 14 famílias e a fera, vistas quadro a quadro em 1x1 e 3x3.
- Larguras de 1600, 1280 e 390 px, sem arte (reserva) e com movimento reduzido.

**Não testado:** celular de verdade, Safari e Firefox, banco real, exame ao vivo real e internet lenta.

Limitações conhecidas:
- São 12 corpos (6 por sexo), escolhidos pelo id. **Corpo e retrato não combinam**: cabelo, pele, clã e olhos podem diferir. Personagens do anime mostram a foto na barra e um corpo original na arena.
- Peso: cada luta baixa 1,4 MB de golpes, o cenário e 0,7 a 1,2 MB por ninja. Um 3x3 fica perto de 7 MB na primeira vez.
- Memória: as folhas abertas de um 3x3 podem passar de 100 MB (estimativa). É o ponto a vigiar em celular fraco.
- O texto embaixo da cena segue o relógio do servidor e aparece cerca de 1 s antes da pancada.

## 8. Etapas seguintes: só com o OK do usuário

O resto da arte está em `public/arte` deste branch, sem código de integração. Cada item é um trabalho separado e depende de uma decisão dele:

| Arte | Onde entraria | Decisão pendente |
|---|---|---|
| `retratos/` (12) | `components/NinjaFace.tsx`, usado pelo `Avatar` em `components/ui.tsx` | Os atuais mostram clã, olhos e país; os novos não. `NinjaFace` também aparece no mapa ao vivo, que não pode mudar |
| `kage/` (peças em camadas) | `app/kage/page.tsx` | Salvar a aparência exige campo novo no banco |
| `emblemas/` (19) | `components/Crest.tsx` | **Provavelmente dispensados**: a `main` já usa os símbolos em `public/clas`. Os daqui têm nomes originais, sem clã correspondente |
| `vila/` (base, muralha, 18 prédios, casas) | `components/VillageScene.tsx` | Só há versão ao entardecer, sem variação por país. Manter obras, níveis, moradores e cliques |
| `bairros/` (4) | a definir | Não cobre todos os clãs |

Apresente opções e riscos antes de começar qualquer uma.

## 9. Resumo final para o usuário

Diga o que foi feito, o que falhou, o que não foi testado e o que você supôs. Não diga "funciona" sem ter rodado.
