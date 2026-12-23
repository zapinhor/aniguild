// Conta uma missão ou expedição do começo ao fim. Os horários são os da viagem de verdade (os mesmos trechos da tela Ao vivo);
// o desfecho, os ganhos, os feridos e as emboscadas vêm do banco. As cenas do caminho dão cor e não mudam nada.
import { COUNTRY_NAME } from "./kv";
import { FOE, rng, tripSegs, type AmbushReport } from "./ops";

export type Crew = { id: number; name: string; sex: "M" | "F"; image?: string | null; clan_id?: number | null; tier?: number; rank: number; age: number; power: number; xp?: number; fate: "bem" | "ferido" | "morto" | "capturado"; injured_until?: string; rest_until?: string };
export type Report = {
  kind: "m" | "e"; id: number; full: boolean; team: string | null; auto: boolean; started_at: string; ends_at: string; crew: Crew[]; loot?: Record<string, number>; lost?: number | null; prestige?: number | null;
  code?: string; route?: string[] | null; power?: number; diff?: number; team_bonus?: boolean;
  region?: string; place?: string; country?: string; hours?: number; danger?: number;
  result: { ok: boolean; chance: number; casualty?: string | null; ambush?: string; refugee?: string | null; clue?: string | null; peril?: string; relic?: { code: string; who: string } | null; fates?: { name: string; fate: string; salvo?: string }[] } | null;
  ambushes: { at: string; by: string; land: string; report: AmbushReport }[];
};
export type Passo = { at: number; tom: "saida" | "caminho" | "luta" | "emboscada" | "bom" | "ruim" | "volta"; titulo: string; texto: string };

// cena principal de cada missão: [deu certo, deu errado]. {n} é um ninja da equipe.
const CENA: Record<string, [string, string]> = {
  d_gato: ["{n} encurralou o gato em cima de um telhado e voltou cheio de arranhões, mas com ele no colo.", "O gato escapou por uma fresta e ninguém o viu mais."],
  d_neto: ["{n} inventou uma brincadeira de esconde-esconde ninja e o menino dormiu cedo.", "O neto do ancião fugiu pela janela e foi parar no telhado da casa de banhos."],
  d_carta: ["{n} entregou a carta nas mãos do destinatário, com o lacre inteiro.", "A carta chegou molhada e ninguém conseguiu ler."],
  d_ervas: ["{n} achou um canteiro inteiro numa encosta que quase ninguém conhece.", "A equipe trouxe a erva errada, e o curandeiro mandou tudo de volta."],
  d_lobos: ["{n} acendeu tochas em volta do pasto e os lobos não chegaram perto.", "Os lobos cercaram o rebanho por dois lados e levaram três ovelhas."],
  d_colheita: ["{n} usou clones para colher uma fileira inteira de uma vez.", "A chuva chegou antes e metade da colheita se perdeu."],
  d_escolta: ["{n} abriu caminho e o mercador chegou à estrada com toda a carga.", "O mercador se assustou com um barulho e voltou para casa."],
  d_festival: ["{n} pegou um ladrão de carteiras no meio da multidão, sem ninguém perceber.", "Uma briga começou perto dos fogos e o festival acabou mais cedo."],
  d_telhado: ["{n} terminou a última telha antes de a chuva voltar.", "Uma viga cedeu e o conserto ficou pela metade."],
  c_bandidos: ["{n} derrubou o chefe dos bandidos, e o resto largou as armas.", "Os bandidos conheciam a estrada melhor e sumiram com a carga."],
  c_caravana: ["{n} guiou a caravana pelas estrelas quando a tempestade de areia apagou a trilha.", "A tempestade de areia separou a caravana e a carga se perdeu."],
  c_fronteira: ["{n} encontrou pegadas antes do amanhecer e o grupo invasor foi expulso.", "Um grupo passou pela fronteira durante a troca de turno."],
  c_ladrao: ["{n} seguiu o ladrão até o esconderijo e pegou o pergaminho enquanto ele dormia.", "O ladrão queimou o pergaminho quando se viu cercado."],
  c_mina: ["{n} segurou a entrada da mina até o último mineiro sair.", "Um desabamento fechou a galeria e a mina parou."],
  c_navio: ["{n} descobriu que o fantasma era um genjutsu de contrabandistas.", "A névoa subiu de repente e o navio sumiu com os contrabandistas dentro."],
  c_ponte: ["{n} enfrentou o espadachim na névoa enquanto o construtor terminava a obra.", "O espadachim da névoa quebrou a formação e a obra parou."],
  c_ruinas: ["{n} percebeu o fio da armadilha a tempo e a equipe chegou à última sala.", "Uma armadilha fechou a passagem e foi preciso voltar."],
  c_sequestro: ["{n} entrou pela janela dos fundos e saiu com a menina nas costas.", "Os sequestradores mudaram de esconderijo na véspera."],
  b_antidoto: ["{n} correu a noite inteira e o antídoto chegou antes do amanhecer.", "O frasco se quebrou na fuga."],
  b_espiao: ["{n} copiou o mapa do esconderijo e saiu antes da troca da guarda.", "Um sentinela percebeu o disfarce e deu o alarme."],
  b_fortaleza: ["{n} abriu o portão por dentro e a fortaleza caiu em minutos.", "Os mercenários esperavam o ataque e seguraram a muralha."],
  b_laboratorio: ["{n} achou os pergaminhos da pesquisa e o laboratório foi selado.", "O laboratório tinha sido esvaziado e estava cheio de armadilhas."],
  b_refem: ["{n} trocou de lugar com o refém usando uma substituição perfeita.", "O sequestrador descobriu o plano e fugiu com o refém."],
  b_sabotagem: ["{n} colocou papéis-bomba na fornalha e a ferraria parou.", "Os selos molharam e só uma parede caiu."],
  a_cacada: ["{n} alcançou o desertor antes da fronteira. Ninguém ouviu nada.", "O desertor atravessou a fronteira com uma hora de vantagem."],
  a_daimyo: ["{n} percebeu o assassino entre os criados, e o Daimyo chegou em segurança.", "A comitiva foi obrigada a voltar depois do ataque do assassino."],
  a_espadas: ["{n} desarmou o portador e a espada foi recuperada.", "O portador usou a névoa para fugir com a espada."],
  a_golpe: ["{n} leu a carta dos traidores diante do conselho e o golpe acabou ali.", "Os traidores tomaram o portão norte antes de a equipe chegar."],
  a_renegado: ["{n} reconheceu o selo do renegado e a armadilha fechou em volta dele.", "O renegado deixou um clone de sombra no lugar e desapareceu."],
  s_akatsuki: ["{n} separou a dupla de nuvens vermelhas, e um deles recuou ferido.", "A dupla lutou em perfeita sintonia e a equipe teve que recuar."],
  s_bijuu: ["{n} completou o círculo de selos no último instante e o chakra se acalmou.", "Os selos se romperam e a onda de chakra varreu o vale."],
  s_sombra: ["{n} cumpriu a ordem e a lua não viu nada.", "Alguém avisou o alvo e a casa estava vazia."],
};
const LUGAR: Record<string, [string, string]> = {
  floresta: ["{n} achou uma clareira que não está em nenhum mapa.", "A mata fechou a trilha e a equipe andou em círculos."], montanha: ["{n} escalou a última parede de gelo e viu o que procuravam.", "A avalanche cobriu a passagem e foi preciso recuar."],
  ruinas: ["{n} leu os selos da porta na ordem certa e ela se abriu.", "A porta selada reagiu e o corredor desabou."], fronteira: ["{n} cruzou as linhas de noite e voltou com o que importava.", "A patrulha inimiga cortou o caminho."],
  covil: ["{n} encontrou o depósito dos renegados sem acordar ninguém.", "Os renegados estavam em maior número do que se esperava."], ilha: ["{n} mergulhou até o fundo da enseada e achou o que a maré escondia.", "A tempestade virou o barco antes da praia."],
  ruina_vila: ["{n} revirou o porão da antiga torre e valeu a pena.", "Os saqueadores tinham passado antes e levado tudo."], campo: ["{n} seguiu marcas antigas de carroça até um abrigo esquecido.", "Os bandidos já tinham limpado o lugar."],
};
const LUTA = ["{n} derrubou {i} com um golpe só.", "{n} e {m} atacaram juntos, e {i} recuou.", "{n} usou uma substituição e pegou {i} pelas costas.", "{m} distraiu {i} enquanto {n} fechava o caminho.", "{n} segurou {i} até a equipe se reagrupar.", "{n} armou fios de aço entre as árvores, e {i} caiu neles."];
const VEZES = ["Primeiro encontro", "Segundo encontro", "Terceiro encontro", "Quarto encontro"];
const lista = (l: string[]) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1]);
const pais = (k: string) => COUNTRY_NAME[k] ?? k;
export const REVES: Record<string, string> = { morto: "morreu", capturado: "foi capturado", ferido: "voltou ferido", atraso: "se atrasou" };

export function passos(r: Report, nome: string): Passo[] {
  const a = new Date(r.started_at).getTime(), b = new Date(r.ends_at).getTime(), rota = r.route ?? [], t = tripSegs(r.kind, (r.kind === "m" ? r.code : r.place) ?? "", rota.length > 0), rd = rng(r.id * 41 + 7);
  const vivos = r.crew.length ? r.crew.map((c) => c.name) : ["A equipe"], sorte = () => vivos[Math.floor(rd() * vivos.length)], par = () => { const n = sorte(), o = vivos.filter((x) => x !== n); return [n, o.length ? o[Math.floor(rd() * o.length)] : n]; };
  const fala = (x: string, i = "") => { const [n, m] = par(); return x.replace("{n}", n).replace("{m}", m).replace("{i}", i); };
  const roubada = r.ambushes.find((x) => x.report.win), fim = roubada ? new Date(roubada.at).getTime() : b, em = (f: number) => a + (b - a) * f;
  // quando a emboscada acaba com a missão, a volta aconteceu antes do previsto: a conta do caminho não vale
  const out: Passo[] = [{ at: a, tom: "saida", titulo: "Partida", texto: `${r.team ?? "A equipe"} saiu da vila com ${r.crew.length} ninja${r.crew.length === 1 ? "" : "s"}: ${lista(vivos)}.${r.result ? ` A chance de dar certo era de ${r.result.chance}%.` : ""}` }];
  if (!roubada) {
    rota.forEach((k, i) => out.push({ at: em((0.68 * (i + 0.5)) / rota.length), tom: "caminho", titulo: `Entrada no ${pais(k)}`, texto: i === rota.length - 1 ? "A equipe chegou ao país do objetivo." : "A equipe atravessou a fronteira e seguiu viagem." }));
    let k = 0; const foe = t.foe ? FOE[t.foe].name : "inimigo";
    for (const g of t.segs) if (g.type === "fight") { out.push({ at: em((g.a + g.b) / 2), tom: "luta", titulo: VEZES[k] ?? "Outro encontro", texto: `${g.foes} ${g.foes > 1 ? "inimigos" : "inimigo"} no caminho. ${fala(LUTA[Math.floor(rd() * LUTA.length)], (foe.startsWith("fera") || foe.startsWith("criatura") ? "uma " : "um ") + foe)}` }); k++; }
    const f = t.segs.find((g) => g.type === "final"), ok = !!r.result?.ok, cena = (r.kind === "m" ? CENA[r.code ?? ""] : LUGAR[r.place ?? ""]) ?? ["{n} cumpriu o objetivo.", "O objetivo não foi cumprido."];
    if (f) out.push({ at: em((f.a + f.b) / 2), tom: ok ? "bom" : "ruim", titulo: r.kind === "m" ? nome : `Exploração: ${nome}`, texto: fala(cena[ok ? 0 : 1]) });
  }
  for (const x of r.ambushes) out.push({ at: new Date(x.at).getTime(), tom: "emboscada", titulo: `Emboscada de ${x.by}`, texto: `${x.report.attackers.length} ninja${x.report.attackers.length === 1 ? " atacou" : "s atacaram"} no ${pais(x.land)}, com ${x.report.attack} de poder contra ${x.report.defense}. ${x.report.win ? "A equipe perdeu e a recompensa foi roubada." : "A equipe resistiu e a missão continuou."}${x.report.defenders.some((d) => d.fate !== "ileso") ? ` ${lista(x.report.defenders.filter((d) => d.fate !== "ileso").map((d) => `${d.name} ${d.fate === "morto" ? "morreu" : "se feriu"}`))}.` : ""}` });
  const mal = r.result?.fates?.length ? r.result.fates.filter((x) => x.fate !== "ileso").map((x) => `${x.name} ${REVES[x.fate] ?? x.fate}${x.salvo ? ` (o hospital de ${x.salvo} salvou da morte)` : ""}`) : r.result?.casualty ? [r.result.casualty] : [];
  if (r.result?.peril && !r.result.ok) out.push({ at: em(0.86), tom: "ruim", titulo: `Perigo do lugar: ${r.result.peril.toLowerCase()}`, texto: mal.length ? `${lista(mal)}.` : "A equipe escapou sem ferimentos." });
  if (r.result?.refugee) out.push({ at: em(0.88), tom: "bom", titulo: "Encontro no caminho", texto: `${r.result.refugee} pediu para vir junto e agora espera na entrada da vila.` });
  if (r.result?.clue) out.push({ at: em(0.9), tom: "bom", titulo: "Pista de um lendário", texto: r.result.clue });
  out.push({ at: Math.min(fim, b), tom: "volta", titulo: "Volta à vila", texto: roubada ? "A equipe voltou de mãos vazias." : r.result?.ok ? `Missão cumprida.${mal.length && !r.result.peril ? ` ${lista(mal)}.` : mal.length ? ` ${lista(mal)}.` : " Todos voltaram bem."}`.replace("Missão", r.kind === "m" ? "Missão" : "Expedição").replace("cumprida", r.kind === "m" ? "cumprida" : "concluída") : mal.length && r.kind === "m" ? `${lista(mal)}.` : "Voltaram sem a recompensa." });
  return out.sort((x, y) => x.at - y.at);
}
