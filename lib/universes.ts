import type { IconName } from "@/components/Icon";
import type { Rarity, UniverseId } from "./game";

export type RiftKind = UniverseId | "nexo";
export type Rift = {
  id: RiftKind; name: string; kind: string; desc: string;
  c1: string; c2: string; accent: string; icon: IconName;
  price: number; odds: Record<Rarity, number>; rule: string;
};

const UNI = { price: 500, odds: { L: 2, E: 8, R: 30, C: 60 }, rule: "A 5ª carta é Rara ou melhor." };

/** Mesmos valores da tabela universes e da função rift_info (0005_multiverso.sql). */
export const RIFTS: Rift[] = [
  { id: "arena", name: "Arena dos Heróis", kind: "Shōnen de batalha", desc: "Jujutsu Kaisen, One Piece, Naruto, Demon Slayer, Bleach…",
    c1: "#431407", c2: "#ea580c", accent: "#fed7aa", icon: "time", ...UNI },
  { id: "isekai", name: "Reinos de Fantasia", kind: "Fantasia e isekai", desc: "Frieren, Re:Zero, Konosuba, Overlord, Ghibli…",
    c1: "#022c22", c2: "#059669", accent: "#a7f3d0", icon: "castelo", ...UNI },
  { id: "sombrio", name: "Abismo Sombrio", kind: "Mistério e terror", desc: "Death Note, Chainsaw Man, Tokyo Ghoul, Monster…",
    c1: "#1e0b3b", c2: "#7c3aed", accent: "#ddd6fe", icon: "fantasma", ...UNI },
  { id: "scifi", name: "Fronteira Neon", kind: "Sci-fi e mecha", desc: "Cowboy Bebop, Code Geass, Steins;Gate, Evangelion…",
    c1: "#082f49", c2: "#0891b2", accent: "#a5f3fc", icon: "cubo", ...UNI },
  { id: "cotidiano", name: "Cidade dos Laços", kind: "Romance, escola e esporte", desc: "Haikyu!!, Kaguya-sama, Horimiya, Bocchi the Rock!…",
    c1: "#4a0423", c2: "#db2777", accent: "#fbcfe8", icon: "vida", ...UNI },
  { id: "nexo", name: "Nexo do Multiverso", kind: "Todos os universos", desc: "Qualquer anime, menos Comuns.",
    c1: "#3b2405", c2: "#b45309", accent: "#fde68a", icon: "nexo", price: 1500, odds: { L: 5, E: 20, R: 45, C: 30 },
    rule: "A 5ª carta é Épica ou melhor." },
];
export const RIFT: Record<RiftKind, Rift> = Object.fromEntries(RIFTS.map((r) => [r.id, r])) as Record<RiftKind, Rift>;

/** Cores de cada raridade para brilho, raios e barras. */
export const RARITY_COLOR: Record<Rarity, string> = { C: "#a1a1aa", R: "#38bdf8", E: "#e879f9", L: "#fbbf24" };
export const RARITY_ORDER: Rarity[] = ["C", "R", "E", "L"];
export const MAX_OPEN = 10;
