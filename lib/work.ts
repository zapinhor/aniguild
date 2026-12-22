// Nível de trabalho e aptidão de cada morador para as funções da vila (mesmas contas do banco: kv_work_lv, kv_work_mult).
import { JOB_LABEL, age, facultyIds, type GameState, type Resident } from "./kv";

export const WORK_MAX = 10;
export const workHours = (r: Resident, job: string) => r.work?.[job] ?? 0;
export const workLevel = (r: Resident, job: string) => Math.min(WORK_MAX, 1 + Math.floor(Math.sqrt(workHours(r, job) / 3)));
// personagem do anime rende 50% a mais no que é a especialidade dele
export const SPEC = 1.5;
export const workBonus = (r: Resident, job: string) => (1 + 0.08 * (workLevel(r, job) - 1)) * (r.spec === job ? SPEC : 1) - 1;
export function workNext(r: Resident, job: string) {
  const l = workLevel(r, job), h = workHours(r, job), a = 3 * (l - 1) ** 2, b = 3 * l ** 2;
  return l >= WORK_MAX ? null : { left: b - h, pct: ((h - a) / (b - a)) * 100 };
}

export type Fn = "ninja" | "medico_ninja" | "professor" | "medico" | "construtor" | "policial" | "escolta" | "comerciante" | "ferreiro" | "agricultor" | "pescador" | "lenhador" | "mineiro" | "coletor";
export const FN_LIST: Fn[] = ["ninja", "medico_ninja", "professor", "medico", "construtor", "policial", "escolta", "comerciante", "ferreiro", "agricultor", "pescador", "lenhador", "mineiro", "coletor"];
export const FN_LABEL: Record<Fn, string> = { ...(JOB_LABEL as Record<Fn, string>), ninja: "Ninja", medico_ninja: "Ninja médico" };
export const FN_WHY: Record<Fn, string> = {
  ninja: "ataque, resistência, chakra e velocidade", medico_ninja: "inteligência e chakra", professor: "nota de ensino", medico: "inteligência", construtor: "resistência", policial: "ataque", escolta: "ataque",
  comerciante: "carisma", ferreiro: "inteligência", agricultor: "resistência", pescador: "velocidade", lenhador: "resistência", mineiro: "resistência", coletor: "velocidade",
};
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const lv = (r: Resident, fn: Fn) => 2 * (workLevel(r, fn) - 1) + (r.spec === fn ? 25 : 0);
// nota de 0 a 100: o atributo da função, os traços e a experiência que a pessoa já tem nela
export function fitness(r: Resident, fn: Fn, s: GameState) {
  if (fn === "ninja") return clamp((r.atk * 2 + r.def + r.chakra + r.speed) / 5 + (r.kekkei ? 6 : 0) + (r.traits.includes("prodigio") ? 4 : 0) + (r.spec === fn ? 10 : 0));
  if (fn === "medico_ninja") return clamp((r.intel + r.chakra) / 2 + lv(r, fn));
  if (fn === "professor") return clamp(r.teacher_q + 2 * (workLevel(r, fn) - 1));
  const a = s.defs.jobs[fn]?.attr; if (!a) return 0;
  return clamp(r[a] * (r.traits.includes("preguicoso") ? 0.7 : 1) * (r.traits.includes("prodigio") ? 1.1 : 1) + lv(r, fn));
}
// com 30 anos ou mais não dá para trocar entre civil e ninja; o Kage é sempre ninja
export function canDo(r: Resident, fn: Fn) {
  const nin = fn === "ninja" || fn === "medico_ninja", y = age(r);
  if (y < (nin ? 12 : 16)) return false;
  if (r.is_kage) return fn === "ninja";
  if (fn === "professor") return y >= 16;
  return nin === (r.role === "ninja") || y < 30 || r.is_legend || !!r.char_id || (r.role === "ninja" && r.rank < 0);
}
export const doing = (r: Resident): Fn | null => (r.medic ? "medico_ninja" : r.role === "ninja" ? "ninja" : (r.job as Fn | null));
// quem está mesmo na função hoje: ninja que dá aula ou dirige a academia também conta como professor; estudante ainda não é ninja
export const worksAs = (r: Resident, fn: Fn, s: GameState) => (doing(r) === fn && !(fn === "ninja" && r.rank < 0)) || (fn === "professor" && facultyIds(s.village).includes(r.id));
// as funções em que a pessoa mais rende; empates do mesmo atributo aparecem juntos
export function bestFns(r: Resident, s: GameState, n = 3) {
  const by = new Map<string, { fns: Fn[]; score: number }>(), now = doing(r);
  for (const f of FN_LIST) { if (!canDo(r, f)) continue; const v = fitness(r, f, s), k = `${v}|${f === "ninja" || f === "medico_ninja" || f === "professor" ? f : s.defs.jobs[f]?.attr}`, g = by.get(k); if (g) g.fns.push(f); else by.set(k, { fns: [f], score: v }); }
  return [...by.values()].sort((a, b) => b.score - a.score || Number(b.fns.includes(now!)) - Number(a.fns.includes(now!))).slice(0, n);
}
export const fitColor = (v: number) => (v >= 80 ? "#fde68a" : v >= 60 ? "#34d399" : v >= 40 ? "#a3e635" : v >= 25 ? "#fbbf24" : "#a8a29e");
