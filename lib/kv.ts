// Tipos e textos do KageVillage. As regras moram no banco (RPCs kv_*); aqui só o que a tela precisa mostrar.
export type Attr = "atk" | "def" | "chakra" | "intel" | "speed" | "charisma";
export const ATTRS: Attr[] = ["atk", "def", "chakra", "intel", "speed", "charisma"];
export const ATTR_LABEL: Record<Attr, string> = {
  atk: "Ataque", def: "Resistência", chakra: "Chakra", intel: "Inteligência", speed: "Velocidade", charisma: "Carisma",
};
export const ATTR_SHORT: Record<Attr, string> = { atk: "ATQ", def: "RES", chakra: "CHK", intel: "INT", speed: "VEL", charisma: "CAR" };
export const ATTR_COLOR: Record<Attr, string> = {
  atk: "#f87171", def: "#a8a29e", chakra: "#60a5fa", intel: "#c084fc", speed: "#34d399", charisma: "#f9a8d4",
};

export type Resident = {
  id: number; village_id: string; status: "morador" | "viajante" | "morto" | "desertor";
  name: string; sex: "M" | "F"; born_at: string; lifespan: number; died_at: string | null; death_cause: string | null;
  father_id: number | null; mother_id: number | null; spouse_id: number | null; clan_id: number | null; kekkei: string | null;
  generation: number; inbreeding: number;
  atk: number; def: number; chakra: number; intel: number; speed: number; charisma: number;
  traits: string[]; role: "civil" | "ninja"; job: string | null; rank: number; xp: number;
  happiness: number; mood: number; busy_until: string | null; injured_until: string | null; pregnant_until: string | null;
  children: number; is_kage: boolean; age: number; power: number;
};
export type Clan = { id: number; name: string; specialty: Attr; kekkei: string | null; kekkei_desc: string | null; kekkei_attr: Attr | null; rival_id: number | null; color: string };
export type Village = {
  id: string; name: string; country: Country; status: string; tax: number;
  food: number; wood: number; stone: number; ryo: number; approval: number;
  low_since: string | null; starving_since: string | null; last_tick: string; next_traveler_at: string; tutorial: number;
  record: { births?: number }; created_at: string;
};
export type Mission = { id: number; code: string; ninja_ids: number[]; started_at: string; ends_at: string; done: boolean; result: { ok: boolean; chance: number; casualty: string | null } | null };
export type LogEntry = { id: number; at: string; kind: string; text: string };
export type JobDef = { res: "food" | "wood" | "stone" | null; base: number; attr: Attr; need?: string };
export type BuildDef = { wood: number; stone: number; ryo: number; hours: number; max: number; torre: number };
export type MissionDef = { rank: "D" | "C"; name: string; minutes: number; ryo: number; xp: number; diff: number; risk: number; torre: number; food?: number; wood?: number; stone?: number };
export type GameState = {
  now: string; village: Village; buildings: Record<string, { level: number; building_until: string | null }>;
  residents: Resident[]; dead: number; missions: Mission[]; log: LogEntry[]; clans: Clan[]; config: Record<string, number>;
  defs: { jobs: Record<string, JobDef>; buildings: Record<string, BuildDef>; missions: Record<string, MissionDef> };
};
export type Fallen = {
  id: string; name: string; ended_at: string; created_at: string; record: { births?: number };
  generations: number; population: number; survivors: { id: number; name: string; clan: string | null; age: number; power: number }[];
};

export type Country = "fogo" | "vento" | "agua" | "terra" | "raio";
export const COUNTRIES: Record<Country, { name: string; color: string; bonus: string; weak: string; res: string }> = {
  fogo: { name: "País do Fogo", color: "#f97316", bonus: "+10% comida", weak: "Sem ferro (Fase 2)", res: "Ervas medicinais, arroz extra" },
  vento: { name: "País do Vento", color: "#eab308", bonus: "Missões 10% mais rápidas", weak: "Comida −20% (deserto)", res: "Pólvora, vidro" },
  agua: { name: "País da Água", color: "#38bdf8", bonus: "+10% pesca", weak: "Pouca madeira", res: "Peixe raro, sal" },
  terra: { name: "País da Terra", color: "#a16207", bonus: "+10% mineração", weak: "Comida −10%", res: "Ferro, pedra, aço" },
  raio: { name: "País do Raio", color: "#a78bfa", bonus: "+10% poder em missões", weak: "Pouca erva medicinal", res: "Metal condutor, cristais" },
};

export const JOB_LABEL: Record<string, string> = {
  agricultor: "Agricultor", pescador: "Pescador", lenhador: "Lenhador", mineiro: "Mineiro",
  construtor: "Construtor", policial: "Policial", medico: "Médico", professor: "Professor",
};
export const JOB_DESC: Record<string, string> = {
  agricultor: "Produz comida. Resistência ajuda.", pescador: "Produz comida. Velocidade ajuda.",
  lenhador: "Produz madeira. Resistência ajuda.", mineiro: "Produz pedra. Resistência ajuda.",
  construtor: "Cada construtor toca uma obra; mais construtores aceleram.", policial: "Segurança: 1 para cada 50 moradores.",
  medico: "Cuida dos feridos (Fase 2).", professor: "Ensina as crianças (Fase 2).",
};
export const BUILD_LABEL: Record<string, string> = {
  casa: "Casas", fazenda: "Fazenda", templo: "Templo", torre: "Torre do Kage", academia: "Academia", hospital: "Hospital", delegacia: "Delegacia",
};
export const BUILD_DESC: Record<string, string> = {
  casa: "Cada casa abriga 10 moradores. Superlotação deixa todos infelizes.",
  fazenda: "+20% na comida dos agricultores por nível.",
  templo: "+5 de felicidade para toda a vila por nível.",
  torre: "Patente do Kage. Libera construções e missões novas.",
  academia: "Filhos nascem com +2 em todos os atributos por nível. Libera professores.",
  hospital: "Feridos se recuperam em metade do tempo. Libera médicos.",
  delegacia: "Libera policiais, que mantêm a segurança.",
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
export const RANKS = ["Genin", "Chunin", "Jounin"];
export const KAGE_TITLES = ["", "Acampamento", "Aldeia", "Vila"];

export const fmt = (n: number) => Math.floor(n).toLocaleString("pt-BR");
export const age = (r: { born_at: string }, now = Date.now()) => (now - new Date(r.born_at).getTime()) / 86400000;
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
  if (age(r) < 16) return age(r) < 6 ? "Bebê" : "Criança";
  if (r.is_kage) return "Kage";
  if (r.role === "ninja") return RANKS[r.rank] ?? "Ninja";
  return r.job ? JOB_LABEL[r.job] : "Desocupado";
}
export function statusOf(r: Resident, now = Date.now()) {
  if (r.busy_until && new Date(r.busy_until).getTime() > now) return "Em missão";
  if (r.injured_until && new Date(r.injured_until).getTime() > now) return "Ferido";
  if (r.pregnant_until) return "Grávida";
  return null;
}
