// Equipes inscritas no Exame Chunin que, do jeito que estão, perdem a vaga na hora da prova. Mesma regra do banco (kv_exam_step): os 3 membros genins e dentro da vila.
import { LOC } from "./idioma";
import { rankName, type GameState, type Mission, type Team } from "./kv";

export type Falta = { name: string; why: string; back: string | null };
export type Risco = { team: Team; faltas: Falta[]; mission: Mission | null };   // mission: a única coisa que segura a equipe, e dá para concluir com pergaminho

export function riscoDaEquipe(s: GameState, t: Team, start: string): Risco | null {
  const at = new Date(start).getTime(), faltas: Falta[] = [], ms = new Set<Mission | null>();
  for (const id of t.member_ids) {
    const r = s.residents.find((x) => x.id === id && x.status === "morador");
    if (!r) { faltas.push({ name: "Uma vaga", why: "está vazia na equipe", back: null }); ms.add(null); continue; }
    if (r.rank !== 0) { faltas.push({ name: r.name, why: `já é ${rankName(r.rank)}`, back: null }); ms.add(null); continue; }
    if (!r.busy_until || new Date(r.busy_until).getTime() <= at) continue;
    const m = s.missions.find((x) => !x.done && x.ninja_ids.includes(id)) ?? null, x = s.expeditions.find((e) => !e.done && e.ninja_ids.includes(id)), o = s.outgoing.find((a) => a.ninja_ids.includes(id));
    faltas.push({ name: r.name, back: r.busy_until, why: m ? `está em missão (${s.defs.missions[m.code]?.name ?? "missão"})` : x ? `está em expedição (${x.region})` : o ? "saiu para atacar" : "está fora da vila" });
    ms.add(m);
  }
  if (!faltas.length) return null;
  return { team: t, faltas, mission: ms.size === 1 ? [...ms][0] : null };
}
export function equipesEmRisco(s: GameState): Risco[] {
  const e = s.exam; if (!e || e.phase !== 0 || e.live) return [];
  return s.teams.filter((t) => e.team_ids.includes(t.id)).map((t) => riscoDaEquipe(s, t, e.starts_at)).filter((x): x is Risco => !!x);
}
const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function hora(iso: string, now: number) {
  const d = new Date(iso), n = Math.round((dia(d) - dia(new Date(now))) / 86400000), h = d.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
  return n === 0 ? `hoje às ${h}` : n === 1 ? `amanhã às ${h}` : `${d.toLocaleDateString(LOC, { weekday: "long", day: "2-digit", month: "2-digit" })} às ${h}`;
}
export const lista = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
