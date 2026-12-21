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
};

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

export type Owned = Character & { level: number; shards: number };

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
};

export const RARITY: Record<Rarity, { label: string; ring: string; text: string; bg: string }> = {
  C: { label: "Comum", ring: "ring-zinc-500", text: "text-zinc-300", bg: "from-zinc-700/60" },
  R: { label: "Raro", ring: "ring-sky-400", text: "text-sky-300", bg: "from-sky-700/60" },
  E: { label: "Épico", ring: "ring-fuchsia-400", text: "text-fuchsia-300", bg: "from-fuchsia-700/60" },
  L: { label: "Lendário", ring: "ring-amber-300", text: "text-amber-200", bg: "from-amber-600/70" },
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
