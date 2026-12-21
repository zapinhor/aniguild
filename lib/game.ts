export type Rarity = "C" | "R" | "E" | "L";

export type Character = {
  id: number;
  name: string;
  image_url: string | null;
  anime_id: number | null;
  anime_title: string | null;
  rarity: Rarity;
  base_power: number;
  archetype?: Archetype | null;
  forca?: number;
  magia?: number;
  intel?: number;
  resist?: number;
  universe?: UniverseId | null;
};

export type UniverseId = "arena" | "isekai" | "sombrio" | "scifi" | "cotidiano";

export type StatKey = "forca" | "magia" | "intel" | "resist";
export type Archetype = "lutador" | "mago" | "estrategista" | "tanque" | "equilibrado";

/** Os 4 status: rótulo, ícone e cor (texto e barra). */
export const STATS: { key: StatKey; label: string; short: string; text: string; bar: string }[] = [
  { key: "forca", label: "Força física", short: "FOR", text: "text-orange-300", bar: "bg-orange-400" },
  { key: "magia", label: "Força mágica", short: "MAG", text: "text-violet-300", bar: "bg-violet-400" },
  { key: "intel", label: "Inteligência", short: "INT", text: "text-sky-300", bar: "bg-sky-400" },
  { key: "resist", label: "Resistência", short: "RES", text: "text-emerald-300", bar: "bg-emerald-400" },
];
export const STAT_LABEL: Record<StatKey, string> = { forca: "Força física", magia: "Força mágica", intel: "Inteligência", resist: "Resistência" };

export const ARCHETYPE: Record<Archetype, string> = {
  lutador: "Lutador", mago: "Mago", estrategista: "Estrategista", tanque: "Tanque", equilibrado: "Equilibrado",
};

/** Mesmo cálculo do banco (char_stat): +25% por nível. */
export const charStat = (c: Character, k: StatKey, level = 1) => Math.floor((c[k] ?? 0) * (1 + 0.25 * (level - 1)));

export type Owned = Character & { level: number; copies: number };

/** Mesmo cálculo do banco: cópias para subir do nível N (1,1,2,2,3,3,4,4,5). */
export const fuseCost = (level: number) => Math.ceil(level / 2);
/** Moedas por cópia vendida (copy_value no banco). */
export const COPY_VALUE: Record<Rarity, number> = { C: 25, R: 80, E: 300, L: 1200 };
/** Quanto a carta rende por hora no time (a renda do time é a soma disso, com sinergia, + 20). */
export const ratePerHour = (c: Character, level = 1) => Math.floor(charPower(c.base_power, level) / 2);

export type GameState = {
  username: string;
  coins: number;
  team_power: number;
  idle_rate: number;
  idle_pending: number;
  idle_seconds: number;
  free_summon: boolean;
  collection: number;
  guild_id: string | null;
  showcase_character_id: number | null;
  rifts: Record<string, number>;
  unread: number;
};

/** Visual de cada raridade; a moldura e a faixa seguem o canvas "Moldura da carta". */
export const RARITY: Record<Rarity, { label: string; ring: string; text: string; bg: string; solid: string; frame: string; glow: string; band: string }> = {
  C: { label: "Comum", ring: "ring-zinc-500", text: "text-zinc-300", bg: "from-zinc-700/60", solid: "#d4d4d8",
    frame: "linear-gradient(135deg,#e4e4e7,#71717a 40%,#d4d4d8 60%,#3f3f46)", glow: "transparent", band: "#1c1c20" },
  R: { label: "Raro", ring: "ring-sky-400", text: "text-sky-300", bg: "from-sky-700/60", solid: "#7dd3fc",
    frame: "linear-gradient(135deg,#bae6fd,#0284c7 40%,#7dd3fc 60%,#075985)", glow: "rgba(56,189,248,.22)", band: "#0b2233" },
  E: { label: "Épico", ring: "ring-fuchsia-400", text: "text-fuchsia-300", bg: "from-fuchsia-700/60", solid: "#f0abfc",
    frame: "linear-gradient(135deg,#f5d0fe,#c026d3 40%,#f0abfc 60%,#86198f)", glow: "rgba(232,121,249,.35)", band: "#2a0b2e" },
  L: { label: "Lendário", ring: "ring-amber-300", text: "text-amber-200", bg: "from-amber-600/70", solid: "#fcd34d",
    frame: "linear-gradient(135deg,#fef3c7,#f59e0b 30%,#fde68a 50%,#b45309 75%,#fef3c7)", glow: "rgba(251,191,36,.5)", band: "#2e1d06" },
};

/** Mesmo cálculo do banco (char_power). */
export const charPower = (base: number, level: number) => Math.floor(base * (1 + 0.25 * (level - 1)));

/** Mesmo cálculo do banco (team_power): +10% para cada aliado extra do mesmo anime. */
export function teamPower(members: Owned[]) {
  const byAnime = new Map<string, Owned[]>();
  for (const m of members) {
    const k = m.anime_id == null ? `solo-${m.id}` : String(m.anime_id);
    byAnime.set(k, [...(byAnime.get(k) ?? []), m]);
  }
  let total = 0;
  const synergies: { anime: string; count: number; bonus: number }[] = [];
  for (const group of byAnime.values()) {
    const sum = group.reduce((s, m) => s + charPower(m.base_power, m.level), 0);
    const bonus = group[0].anime_id == null ? 0 : 0.1 * (group.length - 1);
    total += Math.floor(sum * (1 + bonus));
    if (group.length > 1) synergies.push({ anime: group[0].anime_title ?? "?", count: group.length, bonus });
  }
  return { total, synergies };
}

export const fmt = (n: number) => new Intl.NumberFormat("pt-BR").format(Math.floor(n));

export function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "pronto";
  const m = Math.ceil(ms / 60000);
  const h = Math.floor(m / 60);
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h > 0 ? `${h}h ${m % 60}min` : `${m}min`;
}
