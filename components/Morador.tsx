"use client";
// Morador nas telas de negócios: ficha curta, vontade de se mudar e aviso de casamento.
import { PurityTag } from "@/components/Clans";
import { useGame } from "@/components/Game";
import { PoderTag } from "@/components/Poderes";
import { Avatar, ClanTag, SpecTag } from "@/components/ui";
import { JOB_LABEL, rankName, type Resident } from "@/lib/kv";

export type P = Resident & { worth: number; will: number; pure: boolean; why?: string | null; mate?: string | null };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const chance = (p: P, ryo: number) => clamp(p.will + clamp((ryo / Math.max(1, p.worth) - 1) * 0.4, -0.5, 0.35), 0.05, 0.95);
const role = (p: P) => p.role === "ninja" ? `${rankName(p.rank)}${p.medic ? " médico" : ""}${p.anbu ? " ANBU" : ""}` : p.job ? JOB_LABEL[p.job] : "sem trabalho";

export const casado = (p: P) => `${p.sex === "F" ? "casada" : "casado"} com ${p.mate}`;
/** Aviso de que o casamento acaba quando a pessoa muda de vila. */
export function Separa({ l }: { l: P[] }) {
  const c = l.filter((p) => p.mate);
  return c.length ? <p data-separa className="rounded-lg border border-amber-700/50 bg-amber-950/30 p-2 text-xs text-amber-200">{c.map((p) => `${p.name} é ${casado(p)}.`).join(" ")} {c.length > 1 ? "Os casamentos acabam" : "O casamento acaba"} se o negócio for fechado.</p> : null;
}

export function Pessoa({ p, country, right, sub }: { p: P; country?: string; right?: React.ReactNode; sub?: string }) {
  const s = useGame().state!, clan = s.clans.find((c) => c.id === p.clan_id) ?? null;
  return <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left"><Avatar r={p} clan={clan} size={40} country={country} />
    <span className="min-w-0 flex-1 text-sm"><b className="block truncate">{p.name}</b><span className="block text-[11px] text-stone-400">{p.age}a · {role(p)} · poder {p.power}{sub ? ` · ${sub}` : ""}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-1"><ClanTag clan={clan} kekkei={p.kekkei} kekkei2={p.kekkei2} olho={p.olho} id={p.id} /><PoderTag r={p} /><PurityTag r={p} /><SpecTag r={p} /></span></span>{right}</span>;
}
