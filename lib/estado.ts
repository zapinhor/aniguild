// Leitura leve da vila: o servidor manda só os moradores que mudaram desde a última leitura (e a parte fixa só quando muda). Aqui a vila é remontada inteira.
import { age, type GameState, type Resident } from "./kv";

type Fixo = Pick<GameState, "clans" | "config" | "defs">;
export type Memoria = { have: unknown; vazio: Record<string, null>; gente: Map<number, Resident>; fixo: Fixo };
export type Leve = Omit<GameState, "residents" | "clans" | "config" | "defs"> & {
  have: unknown; ids: number[]; blank: string[] | null; preps?: Record<string, number> | null; residents: Partial<Resident>[]; clans: Fixo["clans"] | null; config: Fixo["config"] | null; defs: Fixo["defs"] | null };

// nulo = faltou alguma peça na memória: é preciso pedir tudo de novo
export function remonta(m: Memoria | null, s: Leve): { memoria: Memoria; state: GameState } | null {
  const vazio = s.blank ? Object.fromEntries(s.blank.map((k) => [k, null])) as Record<string, null> : m?.vazio;
  const fixo = s.clans && s.config && s.defs ? { clans: s.clans, config: s.config, defs: s.defs } : m?.fixo;
  if (!vazio || !fixo) return null;
  const novos = new Map(s.residents.map((r) => [r.id!, { ...vazio, ...r } as unknown as Resident])), gente = new Map<number, Resident>(), agora = new Date(s.now).getTime();
  for (const id of s.ids) {
    const r = novos.get(id) ?? m?.gente.get(id);
    if (!r) return null;
    gente.set(id, { ...r, prep: s.preps?.[id] ?? r.prep, age: Math.round(age(r, agora) * 100) / 100 });
  }
  const { have, ids: _i, blank: _b, preps: _p, ...resto } = s;
  return { memoria: { have, vazio, gente, fixo }, state: { ...resto, ...fixo, residents: [...gente.values()] } };
}
