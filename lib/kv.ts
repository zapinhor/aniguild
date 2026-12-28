// Tipos e textos do KageVillage. As regras moram no banco (RPCs kv_*); aqui só o que a tela precisa mostrar.
import { LOC } from "./idioma";
import { OLHO_EV } from "./olho";
export type Attr = "atk" | "def" | "chakra" | "intel" | "speed" | "charisma";
export const ATTRS: Attr[] = ["atk", "def", "chakra", "intel", "speed", "charisma"];
export const ATTR_LABEL: Record<Attr, string> = {
  atk: "Ataque", def: "Resistência", chakra: "Chakra", intel: "Inteligência", speed: "Velocidade", charisma: "Carisma",
};
export const ATTR_SHORT: Record<Attr, string> = { atk: "ATQ", def: "RES", chakra: "CHK", intel: "INT", speed: "VEL", charisma: "CAR" };
export const ATTR_COLOR: Record<Attr, string> = {
  atk: "#f87171", def: "#a8a29e", chakra: "#60a5fa", intel: "#c084fc", speed: "#34d399", charisma: "#f9a8d4",
};

export type { KageLook } from "./kage";
import { ritmo } from "./apoio";
import type { KageLook } from "./kage";
export type Resident = {
  id: number; village_id: string; status: "morador" | "viajante" | "morto" | "desertor" | "capturado";
  name: string; sex: "M" | "F"; born_at: string; lifespan: number; died_at: string | null; death_cause: string | null;
  father_id: number | null; mother_id: number | null; spouse_id: number | null; clan_id: number | null; kekkei: string | null;
  generation: number; inbreeding: number;
  atk: number; def: number; chakra: number; intel: number; speed: number; charisma: number;
  traits: string[]; role: "civil" | "ninja"; job: string | null; rank: number; xp: number; iv?: number[] | null; hp?: number; ev?: number;
  happiness: number; mood: number; busy_until: string | null; rest_until?: string | null; injured_until: string | null; station_id?: number | null; guard_from?: string | null; pregnant_until: string | null;
  children: number; is_kage: boolean; age: number; power: number;
  char_id: number | null; image: string | null; look?: KageLook | null; clan_roll?: number[] | null; is_legend: boolean; defender: boolean;
  tier: number; student_since: string | null; prep: number | null; teach: number; rep: number; teacher_q: number; mentor_q: number; trained: number; form?: number; base?: { p: number; a: number[]; t: number; at: string } | null; arrived_at: string; anbu?: boolean; school?: number; sage?: number; sage_place?: string | null; sage_form?: number | null; olho?: import("./olho").Olho | null; selo?: import("./poderes").SeloP | null; portao?: import("./poderes").PortaoP | null; dote?: import("./dote").Dote | null; work?: Record<string, number>; medic?: boolean; spec?: string | null; purity?: number | null; kekkei2?: string | null; clan2_id?: number | null;
  gear?: { it: string[]; pw: number; guarda: number; expe: number; mv: string[] } | null; forbidden?: string | null;
  land?: import("./guerra").NaTerra | null; jin?: import("./jin").Jin | null; fav_by?: string | null; raposa?: number | null; loan_from?: string | null;
};
// logo e cor da vila: a = fundo, b = borda, c = desenho, d = detalhe
export type VCrest = { s: string; f: string; p?: string; t?: string; z?: number; a: string; b: string; c: string; d: string };
export type Flag = { id: string; crest?: VCrest | null; color?: string | null; art_at?: string | null; cos?: import("./premios").Cos | null };
export type RelicDef = { name: string; kind: "arma" | "amuleto" | "jutsu" | "vila"; tier: 0 | 1 | 2 | 3 | 4; uses?: number; rec?: Record<string, number>; fh?: number; fl?: number; fx: Record<string, number>; em?: string[]; mv?: string[]; desc: string };
export type Relic = { id: number; code: string; resident_id?: number; placed: boolean; lot?: number; uses?: number; plus?: number; gem?: string; finder?: string; place?: string; at: string };
export type Crest = { s: string; f: string; a: string; b: string };
export type Clan = { country?: string | null; id: number; name: string; specialty: Attr; kekkei: string | null; kekkei_desc: string | null; kekkei_attr: Attr | null; rival_id: number | null; color: string;
  grade?: number; rarity?: number; genes?: number[]; custom?: boolean; named?: boolean; mine?: boolean; depth?: number; parent_a?: number; parent_b?: number; variant?: number; crest?: Crest; art_at?: string; poder?: import("./dote").Poder | null; olhar?: boolean; fx?: { c?: string; k?: string; cg?: string; kg?: string } | null };
export type Village = {
  patrol?: boolean; auto_def?: boolean; auto_grad?: boolean; shield_off?: boolean;
  spill_mat?: number; crest?: VCrest | null; color?: string | null; art_at?: string | null;
  id: string; name: string; country: Country; status: string; tax: number;
  food: number; wood: number; stone: number; ryo: number; approval: number;
  low_since: string | null; starving_since: string | null; last_tick: string; folk_at?: string; next_traveler_at: string; tutorial: number; scrolls: number;
  record: { births?: number }; created_at: string;
  master?: boolean; items: Record<string, number>; prestige: number; protected_until: string | null; invaded_at: string | null;
  traitor_until: string | null; alliance_id: number | null; titles: string[]; kage_level: number; professor_id?: number | null; director_id?: number | null; prof_ids?: number[]; school?: School; chunin_exam?: { starts_at: string; ends_at: string } | null; jonin_exam?: { starts_at: string; ends_at: string; next_at: string } | null; jonin_picks: number; region_id: number | null;
  conv?: number; cos?: import("./premios").Cos | null; monte?: import("./passe").Rosto5[] | null; keep?: number | null;
  region: Region | null; alliance: { id: number; name: string; tag: string } | null; username: string; avatar?: string | null;
};
export type Region = { id: number; x: number; y: number; country: string; kind: string; name: string; village_id: string | null; owner_alliance: number | null };
export type Expedition = { id: number; region_id: number; region: string; kind?: string; ninja_ids: number[]; auto?: boolean; team_id?: number | null; team_name?: string | null; hosp_name?: string | null; hours: number; started_at: string; ends_at: string; done: boolean;
  result: { ok: boolean; chance: number; loot: Record<string, number>; refugee: string | null; clue: string | null; fates: { name: string; fate: string; salvo?: string }[]; peril: string; relic?: { code: string; who: string } | null } | null };
export type Council = { id: number; code: string; text: string; data: Record<string, unknown>; expires_at: string };
export type Incoming = { id: number; from: string; from_id: string; objective: string; started_at: string; arrives_at: string; n: number };
export type Outgoing = { id: number; to: string | null; to_id: string | null; region_id: number | null; objective: string; started_at: string; arrives_at: string; ninja_ids: number[] };
export type ItemDef = { name: string; price: number; kind: "basico" | "regional" | "produzido" | "raro" | "terra" | "fragmento"; t?: number; country?: string };
export type RegionDef = { danger: number; name: string; peril: string; fail: string; loot: string[] };
export type Mission = { id: number; code: string; team_id: number | null; team_name: string | null; auto?: boolean; ninja_ids: number[]; started_at: string; ends_at: string; done: boolean; route?: string[] | null; hosp_name?: string | null; result: { ok: boolean; chance: number; casualty: string | null; ambush?: string } | null };
export type LogEntry = { id: number; at: string; kind: string; text: string };
export type JobDef = { res: "food" | "wood" | "stone" | "regional" | "armas" | null; base: number; attr: Attr; need?: string };
export type BuildDef = { wood: number; stone: number; ryo: number; hours: number; max: number; base?: number; torre: number; items?: Record<string, number> };
export type MissionDef = { cool?: number; rank: "D" | "C" | "B" | "A" | "S"; name: string; minutes: number; ryo: number; xp: number; diff: number; risk: number; torre: number; food?: number; wood?: number; stone?: number; min_rank: number; prestige: number; chunin?: number; jonin?: number; anbu?: number; items?: Record<string, number> };
// como o banco (0011d): preparo + professor na formatura; treino diário pelo líder da equipe
export type School = { level: number; director: number | null; dq: number; profs: { id: number; q: number; eff: number; best: Attr }[]; q: number; power: number; helpers: number; helpw?: number };
export const NO_SCHOOL: School = { level: 0, director: null, dq: 0, profs: [], q: 0, power: 1, helpers: 0 };
export const gradeGain = (prep: number, sc: School, mult = 1) => Math.round((2 + Math.floor(prep * 0.13)) * (1 + sc.q / 100) * sc.power * mult);
/** Quanto o sangue aumenta o treino (EV): raridade do clã e pureza da linhagem, igual a kv_ev_mult. */
export const evMult = (c: Clan | null | undefined, purity?: number | null) => (c ? 1 + [0, 0.05, 0.1, 0.15, 0.2][(c.grade ?? 1) - 1] + EV_PURO[(purity ?? 0) >= 95 ? 3 : (purity ?? 0) >= 80 ? 2 : (purity ?? 0) >= 60 ? 1 : 0] : 1);
export const EV_PURO = [0, 0.05, 0.1, 0.2];
/** O sangue mais o que o Sharingan soma: vale para academia, treino e Kage. */
export const evDe = (c: Clan | null | undefined, r: { purity?: number | null; olho?: import("./olho").Olho | null }) => evMult(c, r.purity) + OLHO_EV[r.olho?.s ?? 0] / 100;
// treino de cada patente, de 0 a 100% (mesmas contas de kv_teams_train e kv_form_gain)
const FORM_DAYS = [1, 2, 3, 12, 16], stage = (rank: number) => Math.max(0, Math.min(4, rank));
export const COMBAT_ORDER = ["atk", "def", "chakra", "speed", "intel"] as const;
/** % por dia. q = qualidade do líder quando é membro de equipe; leads = lidera uma equipe. */
export const formRate = (rank: number, q: number | null, leads = false) => (100 / FORM_DAYS[stage(rank)]) * (q !== null ? Math.max(1, 0.7 + 0.008 * q) : leads ? 1.2 : 1);
export const formGain = (rank: number, q: number | null) => Math.round(rank <= 0 ? 10 + 0.2 * (q ?? 0) : rank === 1 ? 12 + 0.1 * (q ?? 0) : 14);
export const nextRank = (rank: number) => ["Exame Chunin", "Prova Jounin", "Jounin de elite", "Sannin", "auge da carreira"][stage(rank)];
export const rankXp = (rank: number) => (rank === 2 ? 5000 : rank === 3 ? 12000 : null);
/** Pontos de treino que uma missão dá, já no ritmo da patente. */
export const missionForm = (xp: number, rank: number) => (xp / 40) * 3 / FORM_DAYS[stage(rank)];
/** Situação do treino de um morador: null para quem não treina (civis, estudantes e o Kage). */
export function trainOf(s: GameState, r: Resident) {
  if (r.role !== "ninja" || r.rank < 0 || r.is_kage || r.status !== "morador") return null;
  const t = s.teams.find((x) => x.member_ids.includes(r.id)), lead = t && s.residents.find((x) => x.id === t.leader_id && x.status === "morador"), q = lead ? lead.mentor_q : null, form = r.form ?? 0;
  const rate = formRate(r.rank, q, s.teams.some((x) => x.leader_id === r.id)) / ritmo(s);
  return { form, rate, q, days: form >= 100 ? 0 : (100 - form) / rate, gain: Math.round(formGain(r.rank, q) * evDe(s.clans.find((c) => c.id === r.clan_id), r)), up: r.base ? Math.round(r.power / (r.portao?.m ? 3 : 1)) - r.base.p : 0 };
}
/** Treino sannin: barra própria de quem tem o Modo Sábio, separada da patente (mesmas contas de kv_sage_rate e kv_sage_gain). */
export function sageOf(s: GameState, r: Resident) {
  if (!r.sage || r.role !== "ninja" || r.rank < 0 || r.status !== "morador") return null;
  const form = Number(r.sage_form ?? 0), rate = (100 / (r.sage === 2 ? 7 : 10.5)) * (1 + 0.15 * Math.min(4, r.rank)) / ritmo(s);
  return { form, sage: r.sage, days: form >= 100 ? 0 : (100 - form) / rate, gain: Math.round((r.sage === 2 ? 20 : 10) * evDe(s.clans.find((c) => c.id === r.clan_id), r)) };
}
export const inDays = (d: number) => (d < 1 ? `${Math.max(1, Math.round(d * 24))} h` : `${d.toFixed(1).replace(".", ",").replace(",0", "")} dia${d >= 1.95 ? "s" : ""}`);
export const facultyIds = (v: Village) => [v.director_id, ...(v.prof_ids ?? [])].filter((x): x is number => !!x);
export const quality = (q: number) => (q >= 80 ? { l: "Lendário", c: "#fde68a" } : q >= 65 ? { l: "Excelente", c: "#34d399" } : q >= 50 ? { l: "Bom", c: "#a3e635" } : q >= 35 ? { l: "Mediano", c: "#fbbf24" } : { l: "Fraco", c: "#fb923c" });
export const COMBAT = ["atk", "def", "chakra", "speed", "intel"] as const;
export const bestAttr = (r: Resident) => COMBAT.reduce((a, k) => (r[k] > r[a] ? k : a), "atk" as (typeof COMBAT)[number]);
// vagas livres na vila (negativo = acima do limite)
export const roomOf = (s: GameState) => (s.buildings.casa?.level ?? 0) * (s.config.house_capacity ?? 12) - s.residents.filter((r) => r.status === "morador").length;
// pergaminhos para terminar agora: 1 a cada 6 h (ou parte) que faltam, igual ao banco (kv_rush_cost)
export const rushCost = (end: string, now: number) => Math.max(1, Math.ceil((new Date(end).getTime() - now) / 21600000));
// saída automática da equipe: missão (k "m") ou expedição (k "e")
export type Auto = { k: "m" | "e"; code?: string; region?: number; name?: string; hours?: number };
export type Team = { id: number; name: string; leader_id: number; member_ids: number[]; auto?: Auto | null; auto_note?: string | null; auto_n?: number; gain?: number };
// antes (0) e depois (1) de cada ninja: a = [atk, def, chakra, speed, intel], p = poder, t = ensino, f = treino %, k = patente
export type EvoWho = { id: number; n: string; a0: number[]; a1: number[]; p0: number; p1: number; t0: number; t1: number; f0: number; f1: number; k0: number; k1: number; g0?: number | null; g1?: number | null; e0?: number | null; e1?: number | null; mv?: string[] | null; o0?: number; o1?: number; w?: string; sg?: number; h0?: number; h1?: number; c?: number };
export type Evo = { id: number; kind: "academia" | "cem" | "missao" | "exame" | "jounin" | "anbu" | "patente" | "olho" | "sabio" | "sannin" | "selo" | "portao" | "dote"; title: string; at: string; auto: boolean; who: EvoWho[] };
export type GameState = {
  evo?: Evo[];
  teams: Team[]; exam: { phase: number; ends_at: string; starts_at: string; live?: boolean; team_ids: number[] } | null;
  now: string; mods?: import("./production").Mods | null; village: Village; buildings: Record<string, { level: number; building_until: string | null; queue?: number; each?: number | null }>;
  residents: Resident[]; dead: number; missions: Mission[]; vault?: number | null; wages?: number; shield?: string; jonin_slots?: number; jonin_ext?: { starts_at: string; live: boolean; mine: number[] } | null; cooldowns?: Record<string, string>; log: LogEntry[]; clans: Clan[]; config: Record<string, number>;
  expeditions: Expedition[]; incoming: Incoming[]; raid?: number; raide?: { id: number; c: string; boss: string; at: string; end: string; on: boolean; in: boolean; first: boolean; auto: boolean } | null;   // o raid marcado ou aberto
  terra?: number; gw?: { status: number; at: string | null; turn: number; order: boolean } | null;   // order: falta a ordem deste turno
  offers?: number; passe?: import("./passe").PasseMini | null; apoio?: import("./apoio").ApoioMini | null; reserva?: number; leitos?: number; work?: { until: string | null; todo: boolean }; outgoing: Outgoing[]; council: Council[]; relics?: Relic[]; besta?: { tails: number; name: string; color: string; host_until: string | null; host: number | null } | null;
  defs: { jobs: Record<string, JobDef>; buildings: Record<string, BuildDef>; missions: Record<string, MissionDef>; items: Record<string, ItemDef>; regions: Record<string, RegionDef>; relics?: Record<string, RelicDef> };
};
/** Ainda na proteção de vila nova (que acaba no prazo ou quando a própria vila ataca). */
export const novaVila = (s: GameState, now: number) => !s.village.shield_off && !s.village.master && !!s.shield && new Date(s.village.created_at).getTime() + (s.config.beginner_days ?? 7) * 86400000 > now;
export type Fallen = {
  id: string; name: string; ended_at: string; created_at: string; record: { births?: number };
  generations: number; population: number; kage_level?: number; prestige?: number; legends?: string[];
  survivors: { id: number; name: string; clan: string | null; age: number; power: number; image?: string | null }[];
};

export type Country = "fogo" | "vento" | "agua" | "terra" | "raio";
export const COUNTRIES: Record<Country, { name: string; color: string; bonus: string; weak: string; res: string }> = {
  fogo: { name: "País do Fogo", color: "#f97316", bonus: "+10% comida", weak: "Sem ferro", res: "Ervas medicinais" },
  vento: { name: "País do Vento", color: "#eab308", bonus: "Missões 10% mais rápidas", weak: "Comida −20% (deserto)", res: "Pólvora" },
  agua: { name: "País da Água", color: "#38bdf8", bonus: "+10% pesca", weak: "Pouca madeira", res: "Sal" },
  terra: { name: "País da Terra", color: "#a16207", bonus: "+10% mineração", weak: "Comida −10%", res: "Ferro" },
  raio: { name: "País do Raio", color: "#a78bfa", bonus: "+10% poder em missões", weak: "Pouca erva medicinal", res: "Metal condutor" },
};

export const JOB_LABEL: Record<string, string> = {
  agricultor: "Agricultor", pescador: "Pescador", lenhador: "Lenhador", mineiro: "Mineiro",
  construtor: "Construtor", policial: "Policial", medico: "Médico", professor: "Professor",
  coletor: "Coletor", ferreiro: "Ferreiro", comerciante: "Comerciante", escolta: "Guarda de escolta", extracao: "Extrator",
};
export const JOB_DESC: Record<string, string> = {
  agricultor: "Produz comida. Resistência ajuda.", pescador: "Produz comida. Velocidade ajuda.",
  lenhador: "Produz madeira. Resistência ajuda.", mineiro: "Produz pedra. Resistência ajuda.",
  construtor: "Cada construtor toca uma obra; mais construtores e nível de trabalho alto aceleram.", policial: "Segurança: 1 para cada 50 moradores.",
  medico: "Cada médico acelera a cura dos feridos em 25% (até 4), e mais com o nível de trabalho.", professor: "Assistentes da academia: crianças nascem melhores e estudantes se preparam 10% mais rápido (até 3). O professor titular você escolhe na aba Academia.",
  coletor: "Coleta o recurso típico do seu país (ervas, ferro, sal...).", ferreiro: "Forja kunais e shurikens com ferro. Precisa de Ferraria.",
  escolta: "Fica de prontidão na delegacia. Outras vilas pagam para proteger a carga delas na estrada. Ataque ajuda.",
  comerciante: "Baixa a taxa do mercado para 2% e o preço dos comerciantes.",
};
export const BUILD_LABEL: Record<string, string> = {
  casa: "Casas", fazenda: "Fazenda", templo: "Templo", torre: "Torre do Kage", academia: "Academia", hospital: "Hospital", delegacia: "Delegacia",
  ferraria: "Ferraria", mercado: "Mercado", dojo: "Dojo", muralha: "Muralha",
  serraria: "Serraria", pedreira: "Pedreira", celeiro: "Celeiro", casa_cha: "Casa de Chá", campo_treino: "Campo de Treino",
  fonte_termal: "Fonte Termal", banco: "Banco de Ryō", biblioteca: "Biblioteca de Pergaminhos", torre_vigia: "Torre de Vigia",
};
/** Níveis acima do antigo máximo valem só uma parte do efeito (kv_soft no banco). */
// chance de missão, igual a kv_mission_curve no banco: x = poder / dificuldade * 0,75 com os bônus; o que passar de 0,85 em cap soma na chance
export const chanceMissao = (x: number, cap = 0.85) => { const c = Math.max(0.05, Math.min(x, 0.85), 1 - 0.25 * Math.exp(-4 * (Math.max(x, 0) - 0.75))) + Math.max(0, cap - 0.85); return c >= 0.995 ? 1 : c; };
export const soft = (l: number, m: number, f: number) => Math.min(l, m) + f * Math.max(0, l - m);
/** Custo do nível n: ryō cresce com n², madeira e pedra com n^1,3 (mesma conta de kv_build). */
export const buildCost = (d: BuildDef, n: number) => ({ wood: Math.round(d.wood * n ** 1.3), stone: Math.round(d.stone * n ** 1.3), ryo: d.ryo * n * n });
export const BUILD_DESC: Record<string, string> = {
  casa: "Cada casa abriga 12 moradores. Com a vila cheia, ninguém novo entra, e superlotação deixa todos infelizes.",
  fazenda: "+20% na comida dos agricultores por nível.",
  templo: "+5 de felicidade para toda a vila por nível (+1 a partir do 4).",
  torre: "Patente do Kage e +15.000 no limite do cofre por nível. Nível 2: mercado · 3: expedições e rotas · 4: ataques · 5: alianças e lendários · 6: conquistar regiões.",
  ferraria: "Libera ferreiros, que transformam ferro em armas (+0,5% de poder por arma, até +30%).",
  mercado: "Libera comerciantes (taxa menor no mercado).",
  dojo: "+25% de experiência em missões por nível (+10% a partir do 4).",
  muralha: "+15% de defesa da vila por nível (+5% a partir do 6).",
  academia: "Estudantes se preparam 25% mais rápido e filhos nascem com +2 em todos os atributos, por nível (+1 a partir do 4). Libera professores assistentes.",
  hospital: "Feridos se recuperam em metade do tempo. Libera médicos e 2 vagas de ninja médico por nível.",
  delegacia: "Libera policiais, que mantêm a segurança, e guardas de escolta, que protegem cargas na estrada.",
  serraria: "+20% de madeira dos lenhadores por nível.",
  pedreira: "+20% de pedra dos mineiros por nível.",
  celeiro: "+15% de comida de agricultores e pescadores por nível.",
  casa_cha: "+4 de felicidade para toda a vila por nível (+1 a partir do 4).",
  campo_treino: "Ninjas descansam 12% mais rápido depois das missões e abre 2 vagas de treino dos Oito Portões, por nível.",
  fonte_termal: "Feridos saram 25% mais rápido e ninjas descansam 8% mais rápido, por nível.",
  banco: "+15% de ryō dos impostos e +20.000 no limite do cofre, por nível.",
  biblioteca: "+5% de chance de sucesso em missões por nível (+1% a partir do 4).",
  torre_vigia: "+8% de chance de sucesso em expedições por nível (+2% a partir do 4).",
};
export const TRAIT: Record<string, { label: string; desc: string; good: boolean }> = {
  prodigio: { label: "Prodígio", desc: "Produz e luta melhor; passa adiante", good: true },
  preguicoso: { label: "Preguiçoso", desc: "Produz 30% menos", good: false },
  leal: { label: "Leal", desc: "Nunca deserta; mais feliz", good: true },
  ambicioso: { label: "Ambicioso", desc: "Infeliz como civil; deserta se a aprovação cair", good: false },
  fragil: { label: "Frágil", desc: "Vive 15 anos a menos", good: false },
  abencoado: { label: "Abençoado", desc: "Vive 15 anos a mais", good: true },
  doente: { label: "Doente", desc: "Consanguinidade: vive 20 anos a menos", good: false },
  sangue_lendario: { label: "Sangue de lendário", desc: "Filhos nascem 20% mais fortes", good: true },
};
export const RANKS = ["Genin", "Chunin", "Jounin", "Jounin de elite", "Sannin"];
export const rankName = (rank: number) => (rank < 0 ? "Estudante" : RANKS[rank] ?? "Ninja");
// nível de poder dos personagens do anime (0 = morador comum)
export const TIERS: Record<number, { label: string; color: string } | undefined> = {
  3: { label: "Elite", color: "#c084fc" }, 4: { label: "Nível Kage", color: "#fb923c" }, 5: { label: "Deus shinobi", color: "#fde68a" },
};
export const KAGE_TITLES = ["", "Acampamento", "Aldeia", "Vila", "Vila oculta", "Grande vila", "Nação ninja"];
export const REGION_KIND: Record<string, { label: string; color: string }> = {
  campo: { label: "Campo", color: "#65a30d" }, vila: { label: "Vila", color: "#dc2626" }, floresta: { label: "Floresta", color: "#15803d" },
  montanha: { label: "Montanha", color: "#78716c" }, ruinas: { label: "Ruínas", color: "#a16207" }, fronteira: { label: "Fronteira", color: "#7c2d12" },
  covil: { label: "Covil", color: "#581c87" }, ilha: { label: "Ilha", color: "#0369a1" }, ruina_vila: { label: "Vila caída", color: "#44403c" },
};
export const COUNTRY_NAME: Record<string, string> = {
  fogo: "País do Fogo", vento: "País do Vento", agua: "País da Água", terra: "País da Terra", raio: "País do Raio",
  chuva: "País da Chuva", grama: "País da Grama", cachoeira: "País da Cachoeira", ondas: "País das Ondas",
  som: "País do Som", geada: "País da Geada", termas: "País das Termas", rio: "País do Rio", passaro: "País dos Pássaros",
};
export const METHOD: Record<string, { label: string; desc: string }> = {
  captura: { label: "Captura", desc: "Mande até 4 ninjas. Contam ataque e velocidade; a Torre de Vigia ajuda. Cada um tem 25% de chance de voltar ferido." },
  escolta: { label: "Escolta", desc: "Mande até 4 ninjas. Contam resistência e ataque; a Muralha ajuda. Cada um tem 15% de chance de voltar ferido." },
  resgate: { label: "Resgate", desc: "Mande até 4 ninjas. Contam inteligência e chakra; Hospital e médicos ajudam. Cada um tem 15% de chance de voltar ferido." },
  alianca: { label: "Aliança", desc: "Mande 1 embaixador com um presente. Contam o carisma dele, o valor do presente e a felicidade do seu povo. Se ele escolher outra vila, metade do presente volta." },
  duelo: { label: "Duelo", desc: "Mande 1 ninja. O mais poderoso (com equipamento) vence." },
  estrategia: { label: "Enigma", desc: "Responda ao enigma. A primeira vila que acertar leva." },
  cura: { label: "Cura", desc: "Ele está ferido. Mande até 4 ninjas inteligentes; hospital e médicos ajudam." },
  felicidade: { label: "Felicidade", desc: "Inscreva a vila. Ele escolhe a vila mais feliz quando o evento acabar." },
  comboio: { label: "Comboio", desc: "Escolte-o com até 4 ninjas resistentes; a muralha ajuda." },
};
export const BONUS: Record<string, string> = {
  ataque: "+20% de ataque", defesa: "+20% de defesa", expedicao: "+25% de sucesso em expedições", cura: "Feridos curam 2× mais rápido",
  missao: "+15% de sucesso em missões", producao: "+15% de produção", aprovacao: "Aprovação nunca cai abaixo de 30%",
};
export const OBJECTIVE: Record<string, string> = { saque: "Saque", sequestro: "Sequestro", conquista: "Conquista", invasao: "Invasão", espioes: "Espiões na vila" };
/** Dia e hora curtos: 23/12 14:05 */
export const hm = (x: string) => new Date(x).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
export const itemName = (s: { defs: { items: Record<string, ItemDef> } } | null, k: string) =>
  ({ ryo: "Ryō", food: "Comida", wood: "Madeira", stone: "Pedra", scrolls: "Pergaminho de convocação" } as Record<string, string>)[k] ?? s?.defs.items[k]?.name ?? k;
export function stock(v: Village, k: string) {
  if (k === "ryo" || k === "food" || k === "wood" || k === "stone") return v[k];
  return v.items?.[k] ?? 0;
}

// a vila mestre tem recursos sem fim (o banco repõe 999.999.999 a cada gasto)
export const fmt = (n: number) => (n >= 999_000_000 ? "∞" : Math.floor(n).toLocaleString("pt-BR"));
// 4 anos por dia até os 12, 2 por dia até os 25 e 1 por dia depois (mesma conta de kv_age)
export const yearsIn = (days: number) => Math.min(days * 4, 6 + days * 2, 15.5 + days);
export const daysTo = (years: number) => Math.max(years / 4, (years - 6) / 2, years - 15.5);
export const age = (r: { born_at: string }, now = Date.now()) => yearsIn((now - new Date(r.born_at).getTime()) / 86400000);
export const isAdult = (r: Resident, now?: number) => age(r, now) >= 16;
export function until(iso: string | null, now = Date.now()) {
  if (!iso) return "";
  let s = Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60); s %= 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}min`;
  if (m) return `${m}min ${s}s`;
  return `${s}s`;
}
export function ago(iso: string, now = Date.now()) {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} d`;
}
export function happyColor(h: number) { return h >= 60 ? "#4ade80" : h >= 40 ? "#facc15" : h >= 25 ? "#fb923c" : "#f87171"; }
export function roleLabel(r: Resident) {
  if (age(r) < 16) return age(r) < 6 ? "Bebê" : r.role === "ninja" ? (r.rank < 0 ? "Estudante da academia" : rankName(r.rank)) : "Criança";
  if (r.is_kage) return "Kage";
  if (r.medic) return "Ninja médico · " + rankName(r.rank);
  if (r.anbu) return "Caçador ANBU · " + rankName(r.rank);
  if (r.is_legend) return "Lendário · " + rankName(r.rank);
  if (r.role === "ninja") return r.rank < 0 ? "Estudante da academia" : rankName(r.rank);
  return r.job ? JOB_LABEL[r.job] : "Desocupado";
}
export function statusOf(r: Resident, now = Date.now()) {
  if (r.station_id) return "Na estação da reserva";
  if (r.land) return r.injured_until && new Date(r.injured_until).getTime() > now ? "Ferido em terra rara" : "Em terra rara";
  if (r.busy_until && new Date(r.busy_until).getTime() > now) return "Fora da vila";
  if (r.injured_until && new Date(r.injured_until).getTime() > now) return "Ferido";
  if (r.rest_until && new Date(r.rest_until).getTime() > now) return "Descansando";
  if (r.pregnant_until) return "Grávida";
  return null;
}
