// Montagem automática: funções dos civis e equipes ninja. Só calcula a proposta; quem aplica é o banco (kv_jobs_set, kv_teams_save_many).
import { age, facultyIds, type Attr, type GameState, type Resident } from "./kv";
import { perDay, type Mods } from "./production";
import { fitness, workHours, type Fn } from "./work";

export type JobMove = { r: Resident; from: string | null; to: string };
const free = (r: Resident, now: number) => !r.busy_until || new Date(r.busy_until).getTime() <= now;

// Cada civil vai para a função em que rende mais, com três limites da vila: primeiro a comida não pode faltar, depois cada
// serviço com prédio pronto recebe ao menos uma pessoa, e ninguém entra em serviço que já tem gente suficiente.
// soParados = só quem está sem trabalho recebe função; quem já trabalha fica onde está e conta como lugar ocupado.
export function planJobs(s: GameState, m: Mods, now: number, soParados = false) {
  const living = s.residents.filter((r) => r.status === "morador"), staff = new Set(facultyIds(s.village));
  const livres = living.filter((r) => r.role === "civil" && !r.is_kage && age(r) >= 16 && free(r, now) && !staff.has(r.id) && r.job !== "escolta"), pool = soParados ? livres.filter((r) => !r.job) : livres, fixed = living.filter((r) => r.role === "civil" && r.job && age(r) >= 16 && !pool.includes(r));
  const jobs = (Object.keys(s.defs.jobs) as Fn[]).filter((j) => { if (j === "escolta") return false; const n = s.defs.jobs[j].need; return !n || (s.buildings[n]?.level ?? 0) > 0; });
  const n = livres.length, guards = Math.ceil(living.length / 50);
  const cap: Partial<Record<Fn, number>> = { comerciante: 1, medico: 4, professor: 3, construtor: 1 + Math.floor(n / 8), ferreiro: 1 + Math.floor(n / 12), policial: guards + Math.floor(n / 12) };
  const min: [Fn, number][] = [["construtor", 1], ["policial", living.length < 15 ? 0 : guards], ["medico", 1], ["comerciante", 1], ["ferreiro", 1], ["professor", 1]];
  const count: Partial<Record<Fn, number>> = {}, to = new Map<number, Fn>(), left = new Map(pool.map((r) => [r.id, r]));
  for (const r of fixed) count[r.job as Fn] = (count[r.job as Fn] ?? 0) + 1;
  const score = new Map(pool.map((r) => [r.id, Object.fromEntries(jobs.map((j) => [j, fitness(r, j, s)])) as Record<Fn, number>]));
  const best = (r: Resident) => Math.max(...jobs.map((j) => score.get(r.id)![j]));
  const put = (r: Resident, j: Fn) => { to.set(r.id, j); left.delete(r.id); count[j] = (count[j] ?? 0) + 1; };
  // quem perde menos ao assumir a função; no empate, o melhor nela e depois o mais experiente
  const pick = (js: Fn[]) => {
    let b: { r: Resident; j: Fn; k: number[] } | null = null;
    for (const r of left.values()) for (const j of js) {
      const v = score.get(r.id)![j], k = [v - best(r), v, workHours(r, j), -r.id], c = b ? k.findIndex((x, i) => x !== b!.k[i]) : 0;
      if (!b || (c >= 0 && k[c] > b.k[c])) b = { r, j, k };
    }
    return b;
  };
  const adults = living.filter((r) => age(r) >= 16).length, eat = (adults + (living.length - adults) * 0.5) * m.food_per_resident * 1.1;
  const food = jobs.filter((j) => s.defs.jobs[j].res === "food");
  let made = fixed.reduce((t, r) => t + (food.includes(r.job as Fn) ? perDay(r, r.job!, s, m) : 0), 0);
  while (made < eat && left.size) { const b = pick(food); if (!b) break; put(b.r, b.j); made += perDay(b.r, b.j, s, m); }
  for (const [j, k] of min) if (jobs.includes(j)) while ((count[j] ?? 0) < k && left.size) { const b = pick([j])!; put(b.r, j); }
  // o resto: maior nota primeiro; entre funções com a mesma nota, a que tem menos gente (com vantagem para a atual, para não trocar à toa)
  for (const r of [...left.values()].sort((a, b) => best(b) - best(a) || a.id - b.id)) {
    const sc = score.get(r.id)!, open = jobs.filter((j) => (count[j] ?? 0) < (cap[j] ?? Infinity)), top = Math.max(...open.map((j) => sc[j]));
    const size = (j: Fn) => (count[j] ?? 0) - (r.job === j ? 2.5 : 0);
    put(r, open.filter((j) => sc[j] >= top - 1).sort((a, b) => size(a) - size(b) || sc[b] - sc[a])[0]);
  }
  const moves: JobMove[] = pool.filter((r) => to.get(r.id) !== r.job).map((r) => ({ r, from: r.job, to: to.get(r.id)! }));
  return { moves, count, kept: pool.length - moves.length, total: pool.length, food: { made, eat: eat / 1.1 } };
}

export type Crit = "power" | "mentor_q" | Attr;
export const CRITS: { k: Crit; l: string }[] = [
  { k: "power", l: "Poder" }, { k: "atk", l: "Força (ataque)" }, { k: "intel", l: "Inteligência" }, { k: "def", l: "Resistência" }, { k: "chakra", l: "Chakra" }, { k: "speed", l: "Velocidade" }, { k: "charisma", l: "Carisma" }, { k: "mentor_q", l: "Liderança (ensino)" },
];
export type SlotRank = "normal" | "genin" | "chunin" | "jounin";
export type Slot = { crit: Crit; rank: SlotRank; clan: number | null };
export type AutoTeam = { leader: Resident; members: Resident[] };

// quem pode entrar em uma equipe nova: formado, na vila, fora de equipe, do hospital e da academia
export function teamPool(s: GameState, now: number) {
  const out = new Set([...s.teams.flatMap((t) => [t.leader_id, ...t.member_ids]), ...facultyIds(s.village)]);
  return s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank >= 0 && !r.is_kage && !r.medic && age(r) >= 12 && free(r, now) && !out.has(r.id));
}
const fits = (r: Resident, x: Slot, lead: boolean) => (x.clan === null || r.clan_id === x.clan) && (lead ? r.rank >= 2 : x.rank === "genin" ? r.rank === 0 : x.rank === "chunin" ? r.rank === 1 : x.rank === "jounin" ? r.rank >= 2 : r.rank < 2);

// slots[0] é o líder. even = reparte os melhores entre as equipes, em vez de concentrar na primeira
export function planTeams(all: Resident[], slots: Slot[], want: number, even: boolean): AutoTeam[] {
  const build = (n: number): AutoTeam[] | null => {
    const used = new Set<number>(), t: Resident[][] = Array.from({ length: n }, () => []);
    const take = (i: number, k: number) => {
      const x = slots[k], r = all.filter((p) => !used.has(p.id) && fits(p, x, k === 0)).sort((a, b) => b[x.crit] - a[x.crit] || b.power - a.power || a.id - b.id)[0];
      if (!r) return false; used.add(r.id); t[i][k] = r; return true;
    };
    // vagas mais exigentes escolhem antes, para uma vaga aberta a todos não levar a única pessoa que servia em outra
    const order = [0, 1, 2, 3].sort((a, b) => Number(!!slots[b].clan) - Number(!!slots[a].clan) || Number(slots[a].rank === "normal") - Number(slots[b].rank === "normal") || a - b);
    if (even) { for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) if (!take(q % 2 ? n - 1 - i : i, order[q])) return null; }
    else for (let i = 0; i < n; i++) for (const k of order) if (!take(i, k)) return null;
    return t.map(([leader, ...members]) => ({ leader, members }));
  };
  for (let n = want; n > 0; n--) { const r = build(n); if (r) return r; }
  return [];
}
