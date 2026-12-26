// Produção da vila por hora — a mesma conta do banco (kv_process), com os multiplicadores que kv_production devolve.
import type { GameState, Resident } from "./kv";
import { workBonus } from "./work";

export type Mods = { region_mult: number; approval_mult: number; country_food: number; country_fish: number; country_wood: number; country_mine: number;
  farm: number; ferraria: number; serraria?: number; pedreira?: number; celeiro?: number; regional: string; adult_age: number; food_per_resident: number; income_per_adult: number;
  country_reg?: number; miss?: number; alegria?: number; expe?: number; achar?: number };

export function perDay(r: Resident, job: string, s: GameState, m: Mods) {
  const j = s.defs.jobs[job];
  if (!j?.res) return 0;
  let x = j.base * (1 + (r[j.attr] * (1 + (r.jin?.m ?? 0))) / 100) * (0.7 + (0.6 * r.happiness) / 100) * m.region_mult * m.approval_mult * (1 + workBonus(r, job));
  if (r.traits.includes("preguicoso")) x *= 0.7;
  if (r.traits.includes("prodigio")) x *= 1.1;
  if (job === "agricultor") x *= m.country_food * (1 + 0.2 * m.farm) * (1 + 0.15 * (m.celeiro ?? 0));
  if (job === "pescador") x *= m.country_fish * (1 + 0.15 * (m.celeiro ?? 0));
  if (job === "lenhador") x *= m.country_wood * (1 + 0.2 * (m.serraria ?? 0));
  if (job === "mineiro") x *= m.country_mine * (1 + 0.2 * (m.pedreira ?? 0));
  if (job === "coletor") x *= m.country_reg ?? 1;
  if (job === "ferreiro") x *= 1 + 0.25 * (m.ferraria - 1);
  return x;
}
export const working = (r: Resident, now: number) => !r.injured_until || new Date(r.injured_until).getTime() < now;

// Recursos que a vila consegue produzir sozinha (armas só com Ferraria)
export const producible = (m: Mods) => ["food", "wood", "stone", "ryo", m.regional, ...(m.ferraria > 0 ? ["armas"] : [])];

// ninjas em casa sem nada para fazer: o ryō da patrulha entra de hora em hora (mesma regra de kv_patrol_ids)
export function patrulhaPorHora(s: GameState, now: number) {
  const v = s.village, c = s.config, t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  if (!v.patrol || v.master) return 0;
  return s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank >= 0 && !r.is_kage && !r.medic && !r.station_id && !r.land && r.id !== v.director_id && !(v.prof_ids ?? []).includes(r.id) && t(r.busy_until) < now && t(r.injured_until) < now && t(r.rest_until) < now)
    .reduce((a, r) => a + (r.rank === 0 ? c.patrol_genin ?? 1.5 : r.rank === 1 ? c.patrol_chunin ?? 3 : c.patrol_jounin ?? 5), 0);
}

export function computeProduction(s: GameState, m: Mods, now: number) {
  const living = s.residents.filter((r) => r.status === "morador");
  const adults = living.filter((r) => r.age >= (m.adult_age ?? 16));
  const keys = producible(m);
  const rate: Record<string, { h: number; who: { r: Resident; job: string; h: number }[] }> = {};
  for (const k of [...keys, "armas"]) rate[k] = { h: 0, who: [] };
  for (const r of adults) {
    if (r.role !== "civil" || !r.job) continue;
    const res = r.job === "coletor" ? m.regional : r.job === "ferreiro" ? "armas" : s.defs.jobs[r.job]?.res;
    if (!res || !rate[res]) continue;
    const h = working(r, now) ? perDay(r, r.job, s, m) / 24 : 0;
    rate[res].h += h; rate[res].who.push({ r, job: r.job, h });
  }
  const tax = (adults.length * m.income_per_adult * s.village.tax) / 100 / 24, wage = (s.wages ?? 0) / 24;
  rate.ryo.h = tax;
  const eat = ((adults.length + (living.length - adults.length) * 0.5) * m.food_per_resident) / 24;
  // o salário só sai do que passa do piso, e com o cofre cheio a renda para (mesma regra do banco)
  const ryo = s.village.ryo, floor = s.config.wage_floor ?? 3000, full = s.vault != null && ryo >= s.vault;
  const ryoNet = ryo < floor ? tax : full && tax > wage ? 0 : ryo <= floor + 1 ? Math.max(0, tax - wage) : tax - wage;
  const net = (k: string) => (k === "ryo" ? ryoNet : (rate[k]?.h ?? 0) - (k === "food" ? eat : 0));
  const patrol = full ? 0 : patrulhaPorHora(s, now);
  // o que aparece como "por hora"; net() fica sem a patrulha porque ela não pinga aos poucos
  const shown = (k: string) => net(k) + (k === "ryo" ? patrol : 0);
  return { keys, rate, eat, net, shown, patrol, adults, living, tax, wage, full };
}

export function fmtRate(n: number) { return `${n >= 0 ? "+" : ""}${n.toFixed(n !== 0 && Math.abs(n) < 10 ? 2 : 0)}`; }
