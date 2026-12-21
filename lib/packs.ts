import type { IconName } from "@/components/Icon";
import type { Rarity } from "./game";

export type PackId = "aventureiro" | "heroi" | "lenda";
export type Pack = {
  id: PackId; name: string; price: number; odds: Record<Rarity, number>; rule: string;
  c1: string; c2: string; accent: string; icon: IconName;
};

/** Mesmos valores da função open_pack no banco (0003_packs.sql). */
export const PACKS: Pack[] = [
  { id: "aventureiro", name: "Aventureiro", price: 450, odds: { L: 2, E: 8, R: 30, C: 60 },
    rule: "A 5ª carta é Rara ou melhor.", c1: "#082f49", c2: "#0369a1", accent: "#7dd3fc", icon: "arcos" },
  { id: "heroi", name: "Herói", price: 1200, odds: { L: 5, E: 20, R: 45, C: 30 },
    rule: "A 5ª carta é Épica ou melhor.", c1: "#4a044e", c2: "#a21caf", accent: "#f5d0fe", icon: "time" },
  { id: "lenda", name: "Lenda", price: 3500, odds: { L: 12, E: 33, R: 55, C: 0 },
    rule: "Nenhum Comum. A 5ª carta é Épica ou melhor.", c1: "#451a03", c2: "#b45309", accent: "#fde68a", icon: "coroa" },
];

/** Cores de cada raridade para brilho, raios e barras. */
export const RARITY_COLOR: Record<Rarity, string> = { C: "#a1a1aa", R: "#38bdf8", E: "#e879f9", L: "#fbbf24" };
export const RARITY_ORDER: Rarity[] = ["C", "R", "E", "L"];
