// Lugares das expedições: o que cada um pode trazer (números do banco, kv_places) e no que ele é melhor que os outros.
import { useEffect, useState } from "react";
import { rpc } from "./supabase";
import { COUNTRY_NAME, itemName, type GameState, type Resident } from "./kv";

export type Hours = 2 | 8 | 24;
export type Odds = { loot: Record<string, [number, number, number]>; reg: [number, number]; relic: number; tiers: [number, number, number]; refugee: number; clue: number; scroll: number; hurt: number; fail: number };
export type Place = { id: number; kind: string; name: string; country: string; gift: string; reg: string };
export type Places = { places: Place[]; odds: Record<string, Record<string, Odds>> };

export const GIFT: Record<string, { l: string; d: string; icon: string; c: string }> = {
  farto: { l: "Terra farta", d: "+50% em todos os recursos", icon: "bag", c: "#84cc16" }, tesouro: { l: "Rastro de tesouro", d: "+80% de chance de relíquia", icon: "reliquia", c: "#e879f9" },
  refugio: { l: "Abrigo de viajantes", d: "+60% de chance de trazer alguém", icon: "traveler", c: "#38bdf8" }, calmo: { l: "Caminho calmo", d: "metade do risco para a equipe", icon: "shield", c: "#34d399" },
  lenda: { l: "Rumores antigos", d: "o dobro de pistas de lendários", icon: "lendario", c: "#fbbf24" }, selos: { l: "Selos esquecidos", d: "+0,5 pergaminho de convocação em média", icon: "convocar", c: "#fb923c" },
  veio: { l: "Veio raro", d: "materiais raros garantidos e em dobro", icon: "stone", c: "#a78bfa" },
};
let cache: { at: number; data: Places } | null = null, vindo: Promise<Places> | null = null;
export function usePlaces() {
  const [data, setData] = useState<Places | null>(cache?.data ?? null);
  useEffect(() => {
    if (cache && Date.now() - cache.at < 600000) return;
    let vivo = true; vindo ??= rpc<Places>("kv_places").then((d) => { cache = { at: Date.now(), data: d }; return d; }).finally(() => { vindo = null; });
    vindo.then((d) => vivo && setData(d)).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return data;
}
export const oddsOf = (p: Places, g: { kind: string; gift: string }, h: Hours) => p.odds[`${g.kind}.${g.gift}`]?.[h];
// quanto se espera trazer de cada item, em média (chance × meio do intervalo)
export function expected(o: Odds, reg: string) {
  const e: Record<string, number> = {};
  for (const [k, [a, b, c]] of Object.entries(o.loot)) e[k] = ((a + b) / 2) * c;
  e[reg] = (e[reg] ?? 0) + (o.reg[0] + o.reg[1]) / 2; return e;
}
const RAROS = ["pergaminho", "cristal_chakra", "metal_meteoro"];
export type Goal = "relic" | "ryo" | "basico" | "raro" | "reg" | "armas" | "refugee" | "clue" | "scroll" | "safe";
export const GOALS: { k: Goal; l: string; icon: string }[] = [
  { k: "relic", l: "Relíquias", icon: "reliquia" }, { k: "refugee", l: "Gente nova", icon: "traveler" }, { k: "scroll", l: "Convocação", icon: "convocar" }, { k: "ryo", l: "Ryō", icon: "ryo" }, { k: "basico", l: "Comida, madeira e pedra", icon: "food" },
  { k: "raro", l: "Materiais raros", icon: "stone" }, { k: "reg", l: "Recurso típico", icon: "bag" }, { k: "armas", l: "Armas", icon: "sword" }, { k: "clue", l: "Pistas de lendários", icon: "lendario" }, { k: "safe", l: "Menos risco", icon: "shield" },
];
export function score(g: Goal, o: Odds, reg: string) {
  const e = expected(o, reg), sum = (l: string[]) => l.reduce((a, k) => a + (o.loot[k] ? e[k] : 0), 0);
  switch (g) {
    case "ryo": return e.ryo ?? 0; case "basico": return sum(["food", "wood", "stone"]); case "raro": return sum(RAROS); case "armas": return e.armas ?? 0;
    case "reg": return e[reg]; case "safe": return 1 - o.hurt; default: return o[g];
  }
}
// no que este lugar passa dos outros do mesmo tipo (e, se for o caso, de todos)
export function strengths(p: Places, g: Place, h: Hours) {
  const o = oddsOf(p, g, h), same = p.places.filter((x) => x.kind === g.kind).map((x) => oddsOf(p, x, h)), all = Object.values(p.odds).map((x) => x[h]), out: { t: string; top: boolean }[] = [];
  const reg = "\u0000", L: Record<Goal, string> = { relic: "achar relíquias", refugee: "trazer gente nova", scroll: "pergaminhos de convocação", ryo: "ryō", basico: "comida, madeira e pedra", raro: "materiais raros", reg: "recurso típico do país", armas: "armas", clue: "pistas de lendários", safe: "segurança da equipe" };
  for (const { k } of GOALS) {
    const v = score(k, o, reg); if (v <= 0) continue;
    const avg = same.reduce((a, x) => a + score(k, x, reg), 0) / same.length, max = Math.max(...all.map((x) => score(k, x, reg))), min = Math.min(...all.map((x) => score(k, x, reg)));
    const top = v >= max - 1e-9 && max > min, better = v > avg * 1.04 + 1e-9;
    if (top || better) out.push({ t: k === "safe" ? L[k] : better && avg > 0 ? `${L[k]} (+${Math.round((v / avg - 1) * 100)}%)` : L[k], top });
  }
  return out.sort((a, b) => Number(b.top) - Number(a.top));
}
// chance de dar certo com a equipe escolhida (mesma conta de kv_resolve_expedition)
export function teamChance(s: GameState, team: Resident[], danger: number) {
  const n = team.length; if (!n) return 0;
  const avg = (f: (r: Resident) => number) => team.reduce((a, r) => a + f(r), 0) / n, ids = new Set(team.map((r) => r.id));
  const full = s.teams.some((t) => ids.has(t.leader_id) && t.member_ids.every((m) => ids.has(m))), gear = Math.min(0.5, team.reduce((a, r) => a + (r.gear?.expe ?? 0), 0));
  const base = avg((r) => r.intel) * 0.5 + avg((r) => r.speed) * 0.25 + avg((r) => ((r.atk + r.def) / 2) * (1 + (r.gear?.pw ?? 0))) * 0.25;
  return Math.min(0.95, Math.max(0.1, ((base * (1 + 0.1 * (n - 1))) / (20 + danger * 12)) * (s.mods?.expe ?? 1) * (1 + gear) * (full ? 1.15 : 1)));
}
export const regName = (s: GameState, g: Place) => `${itemName(s, g.reg)} (${COUNTRY_NAME[g.country] ?? g.country})`;
export const p100 = (n: number) => { const x = n * 100; return `${x < 10 && x % 1 > 0.05 ? x.toFixed(1).replace(".", ",") : Math.round(x)}%`; };
