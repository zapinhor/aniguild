"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Item, NinjaPicker } from "@/components/ui";
import { RANKS, until } from "@/lib/kv";

export default function Missoes() {
  const { state, act, now } = useGame();
  const s = state!;
  const torre = s.buildings.torre?.level ?? 1;
  const open = s.missions.filter((m) => !m.done);
  const active = new Set(open.map((m) => m.code));
  const sorted = Object.entries(s.defs.missions).sort(([, a], [, b]) => "DCBAS".indexOf(a.rank) - "DCBAS".indexOf(b.rank) || a.minutes - b.minutes);
  const [code, setCode] = useState<string>(() => sorted.find(([k, d]) => !active.has(k) && d.torre <= torre)?.[0] ?? "d_gato");
  const [team, setTeam] = useState<number[]>([]);
  const md = s.defs.missions[code];
  const biblio = s.buildings.biblioteca?.level ?? 0;
  const power = useMemo(() => team.reduce((a, id) => a + (s.residents.find((r) => r.id === id)?.power ?? 0), 0) * (s.village.country === "raio" ? 1.1 : 1), [team, s]);
  const chance = Math.round(Math.min(0.97, Math.max(0.05, (power / md.diff) * 0.75 * (1 + 0.05 * biblio))) * 100);
  const t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  const ninjas = s.residents.filter((r) => r.status === "morador" && r.role === "ninja");
  const freeN = ninjas.filter((r) => t(r.busy_until) < now && t(r.injured_until) < now && t(r.rest_until) < now).length;
  const resting = ninjas.filter((r) => t(r.rest_until) > now && t(r.busy_until) < now).sort((a, b) => t(a.rest_until) - t(b.rest_until));
  const busyHere = active.has(code);
  const done = s.missions.filter((m) => m.done).slice(0, 8);
  const name = (id: number) => s.residents.find((r) => r.id === id)?.name ?? "—";

  async function send() {
    const ok = await act("kv_send_mission", { p_code: code, p_ninjas: team }, `Equipe enviada: ${md.name}.`);
    if (ok !== null) {
      setTeam([]);
      const next = sorted.find(([k, d]) => k !== code && !active.has(k) && d.torre <= torre);
      if (next) setCode(next[0]);
    }
  }

  return (
    <div>
      <h1 className="h1">Missões</h1>
      <p className="sub">Mande uma equipe para cada missão disponível ao mesmo tempo (uma equipe por missão). Ninjas trazem ryō e experiência, e ao voltar precisam <b>descansar</b>: quanto maiores RES, VEL e CHK, mais rápido se recuperam. Falhas podem ferir — e missões perigosas podem matar.</p>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-emerald-300">{freeN}</b> ninjas livres</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-red-300">{open.length}</b> equipe(s) em missão</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-sky-300">{resting.length}</b> descansando</span>
      </div>

      {open.length > 0 && (
        <div className="mb-4 space-y-2">
          {open.map((m) => {
            const d = s.defs.missions[m.code];
            const total = new Date(m.ends_at).getTime() - new Date(m.started_at).getTime();
            const pct = Math.min(100, ((now - new Date(m.started_at).getTime()) / total) * 100);
            return (
              <div key={m.id} className="panel p-3">
                <div className="flex items-center justify-between text-sm"><b>{d.name}</b><span className="flex items-center gap-1 text-amber-300"><Icon name="clock" size={14} />{until(m.ends_at, now)}</span></div>
                <div className="flex items-center justify-between gap-2 text-xs text-stone-500"><span className="truncate">{m.ninja_ids.map(name).join(", ")}</span>
                  <Link href={`/ao-vivo/?op=m${m.id}`} className="flex shrink-0 items-center gap-1 rounded-full bg-orange-600/20 px-2 py-0.5 font-semibold text-orange-300 hover:bg-orange-600/40"><Icon name="aovivo" size={12} />assistir</Link></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600 transition-all" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2" data-tut="missoes-lista">
          {sorted.map(([k, d]) => {
            const locked = d.torre > torre;
            const running = open.find((m) => m.code === k);
            return (
              <button key={k} disabled={locked} onClick={() => { setCode(k); if (running) setTeam([]); }}
                className={`w-full rounded-xl border p-3 text-left transition ${code === k ? "border-red-600 bg-red-950/40" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"} disabled:opacity-40`}>
                <div className="flex items-center gap-2">
                  <span className={`grid h-7 w-7 place-items-center rounded-lg text-sm font-black ${({ D: "bg-emerald-900 text-emerald-200", C: "bg-amber-900 text-amber-200", B: "bg-orange-900 text-orange-200", A: "bg-red-900 text-red-200", S: "bg-fuchsia-900 text-fuchsia-200" } as Record<string, string>)[d.rank]}`}>{d.rank}</span>
                  <span className="font-semibold">{d.name}</span>
                  {running && <span className="ml-auto flex items-center gap-1 rounded-full bg-red-950 px-2 py-0.5 text-[10px] font-bold text-red-300"><Icon name="clock" size={11} />equipe fora · {until(running.ends_at, now)}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-400">
                  <span>{d.minutes >= 60 ? `${d.minutes / 60}h` : `${d.minutes} min`}</span>
                  <span className="text-amber-300">+{d.ryo} ryō</span>
                  {d.food && <span>+{d.food} comida</span>}{d.wood && <span>+{d.wood} madeira</span>}{d.stone && <span>+{d.stone} pedra</span>}
                  <span>+{d.xp} XP</span>
                  <span>dificuldade {d.diff}</span>
                  {d.risk > 0 && <span className="text-red-400">risco de morte {Math.round(d.risk * 100)}% se falhar</span>}
                  {d.prestige > 0 && <span className="text-amber-200">+{d.prestige} prestígio</span>}
                  {d.min_rank > 0 && <span>{RANKS[d.min_rank]}+</span>}
                  {locked && <span>Torre nível {d.torre}</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div className="panel h-fit space-y-3 md:sticky md:top-20">
          <div className="text-xs text-stone-400">Missão: <b className="text-stone-100">{md.name}</b></div>
          {busyHere ? <p className="rounded-lg border border-red-900 bg-red-950/30 p-3 text-sm">Já tem uma equipe nessa missão. Escolha outra missão da lista para mandar mais uma equipe ao mesmo tempo.</p> : <>
          <div className="flex items-center justify-between"><h2 className="font-bold">Equipe ({team.length}/4)</h2>
            <span className={`text-sm font-bold ${chance >= 70 ? "text-emerald-400" : chance >= 40 ? "text-amber-300" : "text-red-400"}`}>{team.length ? `${chance}% de sucesso` : ""}</span></div>
          {md.min_rank > 0 && <p className="text-xs text-amber-300">Exige patente mínima: {RANKS[md.min_rank]} (o Kage sempre pode ir).</p>}
          {md.rank !== "D" && <p className="text-[11px] text-stone-500">Só missões rank D aceitam crianças.</p>}
          {md.items && <div className="flex flex-wrap gap-2 text-sm">Leva: {Object.entries(md.items).map(([it, q]) => <Item key={it} k={it} need={q} s={s} />)}</div>}
          <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={4} minAge={md.rank === "D" ? 12 : 16} />
          <button className="btn w-full" disabled={!team.length} onClick={send}>Enviar equipe</button>
          </>}
          {resting.length > 0 && (
            <div className="border-t border-stone-800 pt-2">
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">Descansando</div>
              <div className="space-y-0.5 text-xs">{resting.slice(0, 8).map((r) => (
                <div key={r.id} className="flex justify-between"><span>{r.name} <span className="text-stone-500">RES {r.def} · VEL {r.speed} · CHK {r.chakra}</span></span><span className="tabular-nums text-sky-300">{until(r.rest_until!, now)}</span></div>
              ))}</div>
            </div>
          )}
        </div>
      </div>

      {done.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-bold">Relatórios</h2>
          <div className="space-y-1.5 text-sm">
            {done.map((m) => (
              <div key={m.id} className={`rounded-lg border px-3 py-2 ${m.result?.ok ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
                <b>{m.result?.ok ? "Sucesso" : "Falha"}</b> · {s.defs.missions[m.code]?.name} <span className="text-xs text-stone-500">({m.result?.chance}% de chance · {m.ninja_ids.map(name).join(", ")})</span>
                {m.result?.casualty && <div className="text-xs text-red-300">{m.result.casualty}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
