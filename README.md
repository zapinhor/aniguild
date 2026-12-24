# KageVillage

Idle ninja de navegador: você é o Kage de uma vila que atravessa gerações. Moradores envelhecem, casam, têm filhos que herdam atributos e kekkei genkai, e o povo julga cada decisão — se a aprovação ficar abaixo de 15% por 3 dias, acontece um golpe e você perde a vila.

**O jogo inteiro, como está hoje, está descrito em [docs/CONTEXTO.md](docs/CONTEXTO.md).** O texto abaixo é da primeira fase e ficou como registro.

Fan game sem fins lucrativos. Substitui o AniGuild no mesmo repositório (as migrações antigas estão em `supabase/legacy-aniguild/`).

## Fase 1 · Vila solo (pronta)

- **Tempo real:** 1 dia real = 1 ano na vila. Um tick de hora em hora (`pg_cron`, função `kv_tick_all`) processa todas as vilas; cada ação do jogador também processa a vila dele na hora.
- **Moradores únicos:** 6 atributos, até 2 traços (Prodígio, Preguiçoso, Leal, Ambicioso, Frágil, Abençoado), clã e kekkei genkai.
- **Herança:** filho = média dos pais × (−10% a +15%) + bônus da academia. Mesmo clã: 90% de herdar a kekkei genkai, mas consanguinidade acumula. Clãs diferentes: 50/50 e 5% de mutação. Sem clã + clã: 40%.
- **Economia:** agricultor, pescador, lenhador, mineiro, construtor (policial, médico e professor liberados por construções). Produção = base × (1 + atributo/100) × (0,7 + 0,6 × felicidade).
- **Felicidade e aprovação:** comida, moradia, segurança, impostos, templo, humor (casamentos, luto, festivais). Líderes de clã pesam 3×. Avisos em 40% (protestos), 25% (deserção) e 15% (golpe em 3 dias).
- **Golpe:** resumo da era e recomeço em outro país levando 1 sobrevivente.
- **Construções:** casas, fazenda, templo, Torre do Kage (patente), academia, hospital, delegacia.
- **Missões rank D e C** com chance pelo poder da equipe, ferimentos e mortes.
- **Viajantes** a cada 3 horas na entrada da vila.

Todo o balanceamento fica na tabela `kv_config` e nas funções `kv_jobs`, `kv_build_defs` e `kv_mission_defs`.

## Próximas fases (GDD)

2. Mundo: mapa e países, expedições e perigos, mercado e rotas.
3. Conflito: amizades e alianças, ataque e defesa, Exame Chunin.
4. Lendários: eventos únicos, ranking e temporada, pedidos do conselho.

## Rodar

```bash
npm install
NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... npm run dev
```

O banco está em `supabase/migrations/kv_0001_vila.sql` (tabelas `kv_*`, RLS só leitura da própria vila, regras em RPCs `security definer`).
