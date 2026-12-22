"use client";
// Aviso no topo do Exame Chunin: equipes inscritas que perdem a vaga se nada mudar até a hora da prova, com o motivo e a saída.
import Link from "next/link";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { RushButton } from "./ui";
import { equipesEmRisco, hora, lista, type Falta } from "@/lib/exame";
import { until } from "@/lib/kv";

// mesmo motivo e mesma volta: uma frase só
const juntar = (l: Falta[]) => l.reduce<{ names: string[]; why: string; back: string | null }[]>((a, f) => { const g = a.find((x) => x.why === f.why && x.back === f.back && f.name !== "Uma vaga"); if (g) g.names.push(f.name); else a.push({ names: [f.name], why: f.why, back: f.back }); return a; }, []);

export function ExameRisco({ soltar }: { soltar: (team: number) => void }) {
  const { state, act, toast } = useGame(), now = useNow(), s = state!, l = equipesEmRisco(s);
  if (!l.length) return null;
  const start = s.exam!.starts_at;
  return (
    <section data-risco className="mb-4 rounded-xl border border-red-600 bg-red-950/40 p-3">
      <h2 className="flex items-center gap-2 font-bold text-red-100"><span className="kv-pulse text-red-300"><Icon name="alert" size={18} /></span>{l.length > 1 ? `${l.length} equipes podem ser desclassificadas` : "Uma equipe pode ser desclassificada"}</h2>
      <p className="mt-0.5 text-xs text-red-200/80">Os 3 genins precisam estar na vila quando a prova começar, {hora(start, now)} (em {until(start, now)}). Quem não estiver faz a equipe toda perder a vaga.</p>
      <div className="mt-3 grid gap-2 md:grid-cols-2">{l.map(({ team, faltas, mission }) => (
        <div key={team.id} className="flex flex-col gap-2 rounded-lg border border-red-900 bg-stone-950/70 p-3 text-xs">
          <b className="text-sm">{team.name}</b>
          <ul className="flex-1 space-y-1 text-stone-300">{juntar(faltas).map((f, i) => <li key={i}><b className="text-stone-100">{lista(f.names)}</b> {f.names.length > 1 ? f.why.replace(/^está /, "estão ").replace(/^já é /, "já são ").replace(/^saiu /, "saíram ") : f.why}{f.back && <>, {f.names.length > 1 ? "voltam" : "volta"} <span className="text-red-300">{hora(f.back, now)}</span></>}</li>)}</ul>
          <div className="flex flex-wrap items-center gap-1.5">
            {mission && <RushButton end={mission.ends_at} now={now} scrolls={s.village.scrolls} label="Concluir missão agora" onClick={async () => { const r = await act<{ ok: boolean; casualty: string | null }>("kv_mission_now", { p_id: mission.id }); if (r) toast(`${team.name} ${r.ok ? "cumpriu a missão!" : "falhou na missão."}${r.casualty ? ` ${r.casualty}.` : ""}`, r.ok ? "ok" : "err"); }} />}
            <Link href={`/academia/?equipe=${team.id}`} className="btn-ghost btn-sm">Trocar ninjas</Link>
            <button className="btn-ghost btn-sm" onClick={() => soltar(team.id)}>Tirar do exame</button>
          </div>
        </div>))}</div>
    </section>
  );
}
