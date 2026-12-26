// Humor dos moradores: a mesma conta do banco (kv_process), refeita no navegador a cada segundo,
// mais a emoção e o pensamento de cada um, sempre tirados da situação real dele.
import { JOB_LABEL, age, until, type GameState, type Resident, soft } from "./kv";
import { FRASES, frase } from "./frases";

const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const living = (s: GameState) => s.residents.filter((r) => r.status === "morador");
const at = (x?: string | null) => (x ? new Date(x).getTime() : 0);

export type Factor = { key: string; label: string; value: number; hint: string };
export function happinessFactors(s: GameState): Factor[] {
  const v = s.village, res = living(s), pop = res.length, lv = (k: string) => s.buildings[k]?.level ?? 0;
  const cap = lv("casa") * (s.config.house_capacity ?? 12);
  const police = res.filter((r) => r.job === "policial" && age(r) >= 16).length;
  const starving = v.starving_since ? Math.max(1, Math.ceil((Date.now() - at(v.starving_since)) / 86400000)) : 0;
  const invaded = at(v.invaded_at) > Date.now() - 3 * 86400000;
  const legend = res.some((r) => r.is_legend);
  const f: Factor[] = [
    { key: "food", label: "Comida", value: starving ? -3 * starving : 10, hint: starving ? "A comida acabou!" : "Todos comem" },
    { key: "home", label: "Moradia", value: pop > cap ? -10 : 5, hint: pop > cap ? `Superlotação: ${pop}/${cap}` : `${pop}/${cap} vagas` },
    { key: "safe", label: "Segurança", value: invaded ? -20 : pop < 15 ? 5 : police >= Math.ceil(pop / 50) ? 10 : -5, hint: invaded ? "A vila foi invadida" : pop < 15 ? "Vila pequena e tranquila" : `${police} policial(is)` },
    { key: "tax", label: "Impostos", value: v.tax === 0 ? 10 : v.tax <= 20 ? 0 : -5 * Math.ceil((v.tax - 20) / 10), hint: `${v.tax}%` },
    { key: "temple", label: "Templo", value: Math.round(soft(lv("templo"), 3, 0.2) * 5), hint: lv("templo") ? `nível ${lv("templo")}` : "sem templo" },
  ];
  if (lv("casa_cha")) f.push({ key: "tea", label: "Casa de Chá", value: Math.round(soft(lv("casa_cha"), 3, 0.25) * 4), hint: `nível ${lv("casa_cha")}` });
  if (legend) f.push({ key: "legend", label: "Lendário", value: 10, hint: "orgulho de morar com ele" });
  if (s.mods?.alegria) f.push({ key: "relic", label: "Relíquias", value: s.mods.alegria, hint: "expostas no salão" });
  return f;
}

const clamp = (x: number) => Math.min(100, Math.max(0, x));
export type Live = { happy: Map<number, number>; target: Map<number, number>; avg: number; approval: number; trend: number };
// felicidade de cada um e aprovação neste instante; trend = pontos de aprovação por hora
export function liveMood(s: GameState, now: number): Live {
  const base = 45 + happinessFactors(s).reduce((a, f) => a + f.value, 0);
  const res = living(s), // desde a última gravação de felicidade no banco
    days = Math.max(0, Math.min(1, (now - at(s.village.folk_at ?? s.now)) / 86400000));
  const happy = new Map<number, number>(), target = new Map<number, number>();
  const leaders = new Set<number>(), seen = new Set<number>();
  for (const r of [...res].sort((a, b) => at(a.born_at) - at(b.born_at))) if (r.clan_id && age(r) >= 16 && !seen.has(r.clan_id)) { seen.add(r.clan_id); leaders.add(r.id); }
  let sum = 0, w = 0, asum = 0, rate = 0;
  for (const r of res) {
    const t = clamp(base + Number(r.mood) + (r.traits.includes("leal") ? 3 : 0) + (r.traits.includes("ambicioso") && !r.is_kage && r.role === "civil" ? -5 : 0) + (r.is_kage ? 10 : 0));
    const h = clamp(Number(r.happiness) + (t - Number(r.happiness)) * Math.min(1, days * 2));
    happy.set(r.id, h); target.set(r.id, t); asum += h;
    if (age(r) >= 6) { const k = leaders.has(r.id) ? 3 : 1; sum += h * k; w += k; rate += ((t - h) * k * 2) / 24; }
  }
  return { happy, target, avg: res.length ? asum / res.length : 0, approval: w ? sum / w : Number(s.village.approval), trend: w ? rate / w : 0 };
}

export type Emotion = { key: string; label: string; color: string; level: number };
export const LEVELS: Emotion[] = [
  { key: "furioso", label: "Revoltado", color: "#f87171", level: 0 }, { key: "chateado", label: "Chateado", color: "#fb923c", level: 1 },
  { key: "calmo", label: "Tranquilo", color: "#facc15", level: 2 }, { key: "feliz", label: "Feliz", color: "#4ade80", level: 3 },
  { key: "radiante", label: "Radiante", color: "#34d399", level: 4 },
];
export const levelOf = (h: number) => (h >= 80 ? 4 : h >= 60 ? 3 : h >= 40 ? 2 : h >= 25 ? 1 : 0);
const fem = (r: Resident, w: string) => (r.sex === "F" ? w.replace(/o$/, "a") : w);

export function emotionOf(r: Resident, h: number, now: number): Emotion {
  const l = LEVELS[levelOf(h)];
  if (at(r.injured_until) > now) return { key: "dor", label: "Com dor", color: "#f87171", level: 1 };
  if (Number(r.mood) <= -6) return { key: "triste", label: "Triste", color: "#60a5fa", level: 1 };
  if (r.pregnant_until) return { key: "ansioso", label: "Ansiosa", color: "#f9a8d4", level: 3 };
  if (at(r.rest_until) > now) return { key: "cansado", label: fem(r, "Cansado"), color: "#a8a29e", level: 2 };
  if (Number(r.mood) >= 12 && h >= 40) return { key: "empolgado", label: fem(r, "Empolgado"), color: "#fbbf24", level: 4 };
  return { ...l, label: fem(r, l.label) };
}

// Pensamentos: [peso, texto(s), da vila?]. Os da vila (fome, invasão, impostos) são iguais para todos, então cada um fala de um jeito
// e eles dividem espaço com a vida pessoal. Quem está ferido, de luto, ansioso ou empolgado pensa primeiro nisso.
export function thoughtsOf(r: Resident, s: GameState, h: number, now: number): string[] {
  const own: [number, string][] = [], town: [number, string][] = [];
  const day = Math.floor(now / 86400000);
  const pick = (t: string | string[], salt: number) => (typeof t === "string" ? t : t[Math.floor(hash(r.id, salt * 31 + day) * t.length)]);
  const add = (w: number, t: string | string[]) => own.push([w, pick(t, own.length)]);
  const all = (w: number, t: string[]) => town.push([w, pick(t, town.length * 3)]);
  // banco grande de frases: cada pessoa troca de frase a cada 20 minutos
  const slot = Math.floor(now / 1200000), gg = r.sex === "F" ? "a" : "o";
  const say = (w: number, k: string, vars: Record<string, string> = {}) => own.push([w, frase(k, r.id, slot * 17 + own.length, { gg, ...vars })]);
  const v = s.village, a = age(r), g = (m: string, f: string) => (r.sex === "F" ? f : m);
  const fx = Object.fromEntries(happinessFactors(s).map((f) => [f.key, f]));
  const by = (id?: number | null) => s.residents.find((x) => x.id === id && x.status === "morador");
  const spouse = by(r.spouse_id), kids = s.residents.filter((x) => x.status === "morador" && (x.father_id === r.id || x.mother_id === r.id));
  const kage = s.residents.find((x) => x.is_kage && x.status === "morador");
  const clan = s.clans.find((c) => c.id === r.clan_id);
  const team = (s.teams ?? []).find((t) => t.leader_id === r.id || t.member_ids.includes(r.id));
  const mission = s.missions.find((m) => !m.done && m.ninja_ids.includes(r.id));
  const ninja = r.role === "ninja" && r.rank >= 0, emo = emotionOf(r, h, now).key;

  if (a < 6) return [fx.food.value < 0 ? "Buááá… fome!" : h >= 60 ? pick(["Gugu! Quero brincar na praça.", "Olha, uma borboleta!", "De novo! De novo!"], 0) : pick(["Quero colo.", "Cadê minha mãe?"], 0)];

  // ── o que a vila inteira vive ──
  if (fx.food.value < 0) all(100, ["Estou com fome. Faz tempo que não tem comida para todo mundo.", "Hoje o jantar foi água quente. De novo.", "Dividi meu último bolinho de arroz com o vizinho.", "Com a barriga vazia, ninguém pensa direito."]);
  if (at(v.invaded_at) > now - 3 * 86400000) all(92, [`Ainda tenho pesadelos com a invasão. Não me sinto segur${g("o", "a")} aqui.`, "Ainda dá para ver as marcas da invasão nas paredes.", ninja ? "Da próxima vez que invadirem, vou estar na linha de frente." : "Durmo com a porta trancada desde a invasão.", "Levaram tanta coisa da gente… vamos precisar de tempo."]);
  if (s.incoming.length) all(90, ninja ? ["Inimigos a caminho? Meus kunais já estão prontos.", "Que venham. Ninguém passa do portão.", "Quero saber quem está na defesa. Posso ajudar!"] : ["Dizem que inimigos estão a caminho. Quem vai nos defender?", "Já escondi as crianças e a comida. Só por garantia.", "Será que a muralha aguenta?", "Vi os ninjas correndo para o portão. Coisa boa não é."]);
  if (fx.home.value < 0) all(70, ["Somos muitos para poucas casas. Dormi no chão de novo.", "Tem oito pessoas no meu quarto. Oito!", "Uma casa nova resolveria metade das brigas desta vila.", "Fila para tudo: para o banho, para a cama, para o chá."]);
  if (v.tax > 20) all(66 + v.tax / 5, [`${v.tax}% de imposto? Trabalho o dia todo e não sobra nada.`, "O cobrador de impostos já sabe meu nome de cor.", `Será que o Kage vive com ${100 - v.tax}% do salário também?`]);
  if (fx.safe.value === -5) all(48, ["Não vejo um policial na rua. À noite dá medo.", "Sumiu uma galinha do quintal. Falta polícia aqui.", "Faz tempo que ninguém faz a ronda no meu bairro."]);
  if (v.food < living(s).length * 2 && fx.food.value > 0) all(55, ["O celeiro está quase vazio. Será que a comida dura até amanhã?", "Precisamos de mais gente na plantação, e rápido."]);
  if (!r.is_kage && v.approval < 25) all(64, [`${kage?.name ?? "O Kage"} perdeu o rumo. Já tem gente falando em golpe.`, "Ouvi cochichos na taverna. O Kage devia tomar cuidado."]);
  if (fx.temple.value === 0 && a >= 40) all(30, ["Falta um templo para rezarmos pelos que partiram.", "No meu tempo, toda vila tinha um templo."]);
  if (v.tax === 0) all(32, ["Sem imposto! Esse Kage pensa no povo.", "Sem imposto, deu até para comprar um quimono novo."]);
  if (h >= 75) all(35, [`Não troco ${v.name} por vila nenhuma.`, `Tenho orgulho de dizer que sou de ${v.name}.`, "Acordo com vontade de viver aqui para sempre."]); else if (h < 40) all(43, ["Se as coisas não melhorarem, vou pensar em ir embora.", "Já fui mais feliz do que isso.", "Dizem que a vila vizinha trata melhor os moradores…"]);

  // ── a vida de cada um ──
  if (at(r.injured_until) > now) add(98, [`Ai… esse machucado dói. ${s.buildings.hospital?.level ? "O hospital disse que" : "Sem hospital,"} levo mais ${until(r.injured_until!, now)} para sarar.`, `Mais ${until(r.injured_until!, now)} de repouso. Odeio ficar parad${g("o", "a")}.`]);
  if (Number(r.mood) <= -6) add(96, ["Ando com o coração pesado. Sinto falta de quem se foi e ninguém parece notar.", "Deixei uma flor no memorial hoje. Dói menos quando alguém vai junto.", "Tem dias em que sorrir dá trabalho demais.", "Se eu tivesse sido mais forte, talvez ainda estivessem aqui."]);
  if (r.pregnant_until) add(94, [`O bebê nasce em ${until(r.pregnant_until, now)}! Já pensei em mil nomes.`, `Chutou de novo! Faltam ${until(r.pregnant_until, now)}.`]);
  if (r.land) add(79, r.land.r === "obra" ? ["Nunca vi uma terra assim. Aqui até as pedras brilham.", "O posto é longe de casa, mas o depósito está enchendo.", "Enquanto os guardas estiverem ali fora, eu consigo trabalhar."] : r.land.r === "medico" ? ["Aqui no posto não tem cama sobrando. Curo quem dá, onde dá.", "Hoje ninguém morreu. Para mim, isso já é uma vitória."] : ["Eles vão voltar para tomar esta terra. Vou estar acordad" + g("o", "a") + ".", "O vento daqui traz passos de longe. Durmo com um olho aberto.", "Esta terra agora é nossa. Quem quiser que venha buscar."]);
  else if (s.gw?.status === 1 && ninja && !r.is_kage && at(r.busy_until) > now) add(91, ["Hoje, ninguém aqui pergunta de que país você veio.", "Tem tanto inimigo na costa que não dá para ver o mar.", "Vi um rosto conhecido do outro lado. Ele já tinha morrido.", "Se a gente cair, não sobra vila nenhuma para voltar."]);
  else if (at(r.busy_until) > now) add(78, mission ? [`${s.defs.missions[mission.code]?.name ?? "A missão"}: volto em ${until(mission.ends_at, now)}, se tudo der certo.`, `Comida de acampamento outra vez… chego em casa em ${until(mission.ends_at, now)}.`, `Olhos abertos. Faltam ${until(mission.ends_at, now)} para a missão acabar.`] : [`Estou longe de casa. Volto em ${until(r.busy_until!, now)}.`, "Nunca tinha visto um lugar assim. O mundo é grande demais."]);
  if (at(r.rest_until) > now) add(76, ["Que missão cansativa… só preciso de um chá e da minha cama.", `Me chamem daqui a ${until(r.rest_until!, now)}. Antes disso, estou dormindo.`, "Meus pés estão me matando, mas valeu a pena."]);
  if (emo === "empolgado") add(75, r.rank === 2 && team?.leader_id !== r.id ? ["Jounin! Ainda não acredito. Quero logo a minha equipe.", "Confiaram em mim. Vou honrar essa patente."] : r.rank === 1 ? ["Eu sou Chunin! Minha família vai morrer de orgulho.", "Passei no exame! Valeu cada noite de treino."] : spouse ? [`A vida com ${spouse.name} é boa demais.`, `${spouse.name} me fez rir até a barriga doer hoje.`] : ["Hoje nada me segura!", "Que dia! Quero contar para todo mundo."]);
  if (r.is_kage) add(74, v.approval >= 60 ? ["O povo confia em mim. Não posso decepcionar ninguém.", "Este chapéu pesa, mas eu não trocaria por nada.", "A vila é a minha família. Todos eles."] : v.approval >= 25 ? ["Preciso ouvir mais os moradores antes que seja tarde.", "Quanta papelada… e ainda tem gente reclamando lá fora."] : ["Se eu não mudar algo agora, vão me tirar da torre."]);

  if (r.is_kage) say(73, "kage");
  if (r.role === "ninja" && r.rank < 0) {
    say(a < 12 ? 49 : 60, a < 12 ? "crianca" : "estudante");
    if (a < 12) add(50, ["Quando eu crescer, vou ser o Kage!", "O professor disse que eu tenho talento!"]);
    else if ((r.prep ?? 0) >= 100) add(68, ["Já aprendi tudo o que a academia tinha para ensinar. Quando vai ser a minha formatura?", "Fiz três clones perfeitos hoje. Estou pront" + g("o", "a") + " para a bandana!", "Treino na frente do espelho como vou amarrar a bandana."]);
    else add(56, (r.prep ?? 0) >= 50 ? ["Já consigo fazer clones! Falta pouco para virar genin.", "Acertei oito de dez kunais no alvo!"] : ["Errei todos os jutsus na aula de hoje. Amanhã treino em dobro.", "Ficar sentad" + g("o", "a") + " na aula é a parte mais difícil de ser ninja.", "Meu clone saiu com três braços. O professor riu."]);
  } else if (r.role === "ninja" && r.rank <= 1 && !r.is_kage) {
    say(58, r.rank === 1 ? "chunin" : "genin");
    const lead = team && by(team.leader_id), mates = team ? team.member_ids.filter((i) => i !== r.id).map(by).filter((x): x is Resident => !!x) : [];
    if (team && s.exam?.team_ids.includes(team.id)) add(77, s.exam.phase > 0 ? ["Estou no Exame Chunin. É agora ou nunca!", "Não vou voltar para casa sem o colete de Chunin."] : [`Estou inscrit${g("o", "a")} no Exame Chunin. Dizem que tem gente que não volta…`, "O exame está chegando. Treinei até a mão sangrar."]);
    if (team && lead) add(57, [`O treino com ${lead.name} é puxado, mas a ${team.name} está cada vez mais unida.`, mates[0] ? `${mates[0].name} e eu brigamos o tempo todo, mas confio minha vida a ${mates[0].sex === "F" ? "ela" : "ele"}.` : `A ${team.name} precisa de gente nova.`, `${lead.name} chegou atrasad${lead.sex === "F" ? "a" : "o"} de novo com uma desculpa ridícula.`, `A ${team.name} vai ser a melhor equipe da vila!`]);
    else add(56, ["Todo ninja tem uma equipe e um líder jounin. Quando vai ser a minha vez?", "Treino sozinh" + g("o", "a") + " todo dia. Queria colegas de equipe.", "Vi uma equipe saindo em missão. Deu uma pontinha de inveja."]);
  } else if (ninja && !r.is_kage) {
    say(56, "jounin");
    if (r.tier === 5) add(79, ["Vi mundos nascerem e morrerem. Esta vila… talvez valha a pena proteger.", "Os humanos vivem tão pouco e, ainda assim, sonham tão alto.", "O chakra nasceu para unir as pessoas. Aqui eles quase entenderam."]);
    else if (r.tier === 4) add(58, ["Poucos aqui aguentariam lutar comigo. Que venham os inimigos.", "Já enfrentei exércitos. Esta paz me incomoda um pouco.", "Um dia, talvez, essa torre precise de mim."]);
    if (team?.leader_id === r.id) { const k = by(team.member_ids[(r.id + day) % 3]); add(57, k ? [`${k.name} me lembra de quando eu era genin. Preciso proteger essa equipe.`, `${k.name} tem potencial. Só falta acreditar mais em si.`, `Quem abandona os companheiros é pior que lixo. É isso que ensino à ${team.name}.`] : `A ${team.name} perdeu alguém. A culpa é minha.`); }
    else add(48, ["Eu poderia liderar uma equipe de genins, se me dessem a chance.", "Meus kunais estão afiados. Só falta a missão.", "Os genins de hoje são barulhentos demais. Gosto disso."]);
  } else if (a >= 16 && !r.job && !r.is_kage) add(63, r.traits.includes("preguicoso") ? [`Ninguém me deu trabalho… e, para ser sincer${g("o", "a")}, está ótimo assim.`, "Se perguntarem por mim, estou doente."] : ["Fico o dia inteiro à toa. Queria um trabalho para ajudar a vila.", "Contei as telhas da casa hoje. São 214.", "Sei fazer de tudo um pouco. Alguém me dá uma chance?"]);
  else if (a < 16) { say(57, "crianca"); add(56, a >= 12 ? ["Já tenho idade para a academia. Quero ser ninja!", "Meus amigos já estão na academia. E eu?"] : ["Será que já posso entrar na academia?", "Brinquei de ninja o dia inteiro. Eu era o Kage!", "Quero um lámen gigante no meu aniversário."]); }
  else if (r.job) {
    const J: Record<string, string[]> = {
      agricultor: ["A plantação está bonita. Esta terra é generosa.", "Choveu na medida certa esta semana.", "Os nabos deste ano vão ficar enormes."], pescador: ["O rio amanheceu cheio de peixe hoje.", "O peixe que escapou era deste tamanho!"], lenhador: ["Cada tronco vira uma parede da nossa vila.", "O cheiro de madeira cortada me acalma."],
      extracao: ["Trabalhar em terra dos outros é estranho, mas o depósito está enchendo.", "Sinto falta da comida de casa. Aqui é só arroz e poeira.", "Hoje rendeu! A carga vai sair pesada."],
      escolta: ["A estrada estava quieta demais. Fiquei de olho até o portão.", "Carga entregue é carga que ninguém tocou.", "Hoje ninguém contratou escolta. Afiei a lança e esperei."],
      mineiro: ["Minhas mãos doem de quebrar pedra, mas alguém tem que fazer.", "Achei uma pedra que brilha. Guardei para mim."], construtor: ["Quando eu olho as casas, lembro que fui eu que levantei.", "Medir duas vezes, martelar uma."], policial: ["De olho em tudo. Nada passa por mim.", "Noite calma. Calma demais."],
      medico: ["Espero que hoje ninguém volte ferido.", "Chakra na mão e calma na cabeça."], professor: ["Tem um aluno que me surpreende toda semana.", "Se eles prestassem atenção em metade do que eu falo…"], coletor: ["Achei um lugar ótimo para coletar, bem depois do rio.", "Voltei com a cesta cheia hoje."],
      ferreiro: ["Um bom kunai começa com um bom ferro.", "O segredo é bater enquanto está quente."], comerciante: ["Comprar barato, vender caro. Simples assim.", "Um cliente regateou por meia hora. Respeito."],
    };
    if (r.traits.includes("ambicioso")) add(57, [`${JOB_LABEL[r.job]}? Eu nasci para muito mais do que isso.`, "Um dia vão saber o meu nome."]);
    add(50, r.traits.includes("preguicoso") ? ["Será que alguém repara se eu tirar um cochilo?", "Hoje eu trabalho dobrado… amanhã."] : J[r.job] ?? "Mais um dia de trabalho.");
    if (FRASES[r.job]) say(58, r.job);
  }

  if (Number(r.mood) >= 8 && emo !== "empolgado") add(54, ["Que dias bons! A praça nunca esteve tão animada.", "Assobiei o caminho inteiro hoje."]);
  if (now - at(r.arrived_at) < 86400000 && !r.is_kage && r.mother_id === null) add(47, [`Acabei de chegar em ${v.name}. As pessoas parecem ${h >= 50 ? "acolhedoras" : "preocupadas"}.`, "Ainda me perco nas ruas daqui.", `Vim de longe. Espero que ${v.name} seja o meu lar.`]);
  if (kids.length) add(52, kids.length === 1 ? [`${kids[0].name} cresce tão rápido… quero um futuro bom para ${kids[0].sex === "F" ? "ela" : "ele"}.`, `${kids[0].name} tem os meus olhos. Coitad${kids[0].sex === "F" ? "a" : "o"}.`] : [`Tenho ${kids.length} filhos nesta vila. Tudo o que faço é por eles.`, `${kids.length} filhos e nenhum minuto de silêncio.`]);
  if (spouse) say(49, "casado", { amor: spouse.name, ag: spouse.sex === "F" ? "a" : "o" }); else if (a >= 18 && a < 45 && !r.is_kage) say(42, "solteiro");
  if (kids.length) say(50, "pais", { filho: kids[(r.id + slot) % kids.length].name });
  if (r.lifespan < 900 && a >= 55) say(60, "idoso");
  say(53, ["furioso", "chateado", "calmo", "feliz", "radiante"][levelOf(h)]);
  const dt = new Date(now), hr = dt.getHours();
  say(51, "geral"); say(37, "geral"); say(41, hr >= 21 || hr < 5 ? "tarde" : hr < 10 ? "manha" : "clima"); say(39, "sonho");
  if (ninja && r.power >= 350) say(47, "forte");
  if (dt.getMonth() === 11 && dt.getDate() >= 15 && dt.getDate() <= 26) say(59, "natal");
  if (spouse) add(46, [`Hoje quero voltar cedo e jantar com ${spouse.name}.`, `Preciso achar um presente para ${spouse.name}.`, `${spouse.name} ronca. Ninguém me avisou antes do casamento.`]);
  else if (a >= 18 && a < 45 && !r.is_kage) add(40, ["Às vezes me sinto só. Será que alguém aqui gostaria de casar comigo?", "Todo mundo pergunta quando eu vou casar. Que canseira.", "Alguém sorriu para mim na praça hoje. Será?"]);
  if (clan?.rival_id) { const rv = s.residents.find((x) => x.status === "morador" && x.clan_id === clan.rival_id); if (rv) add(45, `Não confio nos ${s.clans.find((c) => c.id === clan.rival_id)!.name}. ${rv.name} me olhou torto hoje.`); }
  if (clan) add(38, [`O nome ${clan.name} ainda vai ser respeitado no mundo inteiro.`, `Meu avô sempre dizia: ${g("um", "uma")} ${clan.name} nunca recua.`]);
  if (r.lifespan < 900 && a > r.lifespan - 6) add(59, ["Já vivi bastante. Quero ver a próxima geração brilhar.", "Meus joelhos avisam a chuva melhor que qualquer ninja sensor."]);
  add(20, ["Um lámen bem quente resolveria o meu dia.", "O pôr do sol daqui é o mais bonito que já vi.", "Preciso lembrar de regar as plantas.", "Ouvi uma história ótima na casa de chá."]);

  own.sort((x, y) => y[0] - x[0]); town.sort((x, y) => y[0] - x[0]);
  // intercala: pessoal, vila, pessoal, vila… emergências da vila (fome) vêm antes
  const o = own.map((x) => x[1]), t = town.map((x) => x[1]), out: string[] = [];
  if (town[0]?.[0] === 100 && own[0][0] < 90) out.push(t.shift()!);
  while (o.length || t.length) { if (o.length) out.push(o.shift()!); if (t.length) out.push(t.shift()!); }
  return out;
}
// o que aparece agora: emoções fortes ficam fixas; o resto alterna entre os 6 principais a cada 5 minutos
export function thoughtNow(r: Resident, s: GameState, h: number, now: number) {
  const t = thoughtsOf(r, s, h, now); if (!t.length) return "…";
  if (["dor", "triste", "ansioso", "cansado", "empolgado"].includes(emotionOf(r, h, now).key)) return t[0];
  return t[Math.floor(hash(r.id, Math.floor(now / 300000)) * Math.min(6, t.length))];
}
