"use client";
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/ui";
import { RANKS, age, until, type Resident } from "@/lib/kv";

export default function Missoes() {
  const { state, act, now } = useGame();
  const s = state!;
  const torre = s.buildings.torre?.level ?? 1;
  const [code, setCode] = useState<string>("d_gato");
  const [team, setTeam] = useState<number[]>([]);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const free = (r: Resident) => (!r.busy_until || new Date(r.busy_until).getTime() < now) && (!r.injured_until || new Date(r.injured_until).getTime() < now);
  const ninjas = s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && age(r) >= 12);
  const md = s.defs.missions[code];
  const power = useMemo(() => team.reduce((a, id) => a + (s.residents.find((r) => r.id === id)?.power ?? 0), 0) * (s.village.country === "raio" ? 1.1 : 1), [team, s]);
  const chance = Math.round(Math.min(0.97, Math.max(0.05, (power / md.diff) * 0.75)) * 100);
  const open = s.missions.filter((m) => !m.done);
  const done = s.missions.filter((m) => m.done).slice(0, 8);
  const name = (id: number) => s.residents.find((r) => r.id === id)?.name ?? "—";

  async function send() {
    const ok = await act("kv_send_mission", { p_code: code, p_ninjas: team }, `Equipe enviada: ${md.name}.`);
    if (ok !== null) setTeam([]);
  }

  return (
    <div>
      <h1 className="h1">Missões</h1>
      <p className="sub">Ninjas trazem ryō e ganham experiência. A chance de sucesso vem do poder somado da equipe. Falhas podem ferir — e missões perigosas podem matar.</p>

      {open.length > 0 && (
        <div className="mb-4 space-y-2">
          {open.map((m) => {
            const d = s.defs.missions[m.code];
            const total = new Date(m.ends_at).getTime() - new Date(m.started_at).getTime();
            const pct = Math.min(100, ((now - new Date(m.started_at).getTime()) / total) * 100);
            return (
              <div key={m.id} className="panel p-3">
                <div className="flex items-center justify-between text-sm"><b>{d.name}</b><span className="flex items-center gap-1 text-amber-300"><Icon name="clock" size={14} />{until(m.ends_at, now)}</span></div>
                <div className="text-xs text-stone-500">{m.ninja_ids.map(name).join(", ")}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600 transition-all" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          {Object.entries(s.defs.missions).sort(([, a], [, b]) => a.rank.localeCompare(b.rank) || a.minutes - b.minutes).map(([k, d]) => {
            const locked = d.torre > torre;
            return (
              <button key={k} disabled={locked} onClick={() => setCode(k)}
                className={`w-full rounded-xl border p-3 text-left transition ${code === k ? "border-red-600 bg-red-950/40" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"} disabled:opacity-40`}>
                <div className="flex items-center gap-2">
                  <span className={`grid h-7 w-7 place-items-center rounded-lg text-sm font-black ${d.rank === "D" ? "bg-emerald-900 text-emerald-200" : "bg-amber-900 text-amber-200"}`}>{d.rank}</span>
                  <span className="font-semibold">{d.name}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-400">
                  <span>{d.minutes >= 60 ? `${d.minutes / 60}h` : `${d.minutes} min`}</span>
                  <span className="text-amber-300">+{d.ryo} ryō</span>
                  {d.food && <span>+{d.food} comida</span>}{d.wood && <span>+{d.wood} madeira</span>}{d.stone && <span>+{d.stone} pedra</span>}
                  <span>+{d.xp} XP</span>
                  <span>dificuldade {d.diff}</span>
                  {d.risk > 0 && <span className="text-red-400">risco de morte {Math.round(d.risk * 100)}% se falhar</span>}
                  {locked && <span>Torre nível {d.torre}</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div className="panel h-fit space-y-3 md:sticky md:top-20">
          <div className="flex items-center justify-between"><h2 className="font-bold">Equipe ({team.length}/4)</h2>
            <span className={`text-sm font-bold ${chance >= 70 ? "text-emerald-400" : chance >= 40 ? "text-amber-300" : "text-red-400"}`}>{team.length ? `${chance}% de sucesso` : ""}</span></div>
          {ninjas.length === 0 && <p className="text-sm text-stone-500">Nenhum ninja. Transforme um jovem em ninja na aba Moradores.</p>}
          <div className="space-y-1.5">
            {ninjas.map((r) => {
              const on = team.includes(r.id); const ok = free(r);
              return (
                <button key={r.id} disabled={!ok} onClick={() => setTeam(on ? team.filter((x) => x !== r.id) : team.length < 4 ? [...team, r.id] : team)}
                  className={`flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-40`}>
                  <Avatar r={r} clan={clan(r.clan_id)} size={30} />
                  <div className="flex-1"><div className="font-semibold">{r.name}</div><div className="text-[11px] text-stone-500">{r.is_kage ? "Kage" : RANKS[r.rank]} · {Math.floor(r.age)}a{!ok ? (r.busy_until && new Date(r.busy_until).getTime() > now ? " · em missão" : " · ferido") : ""}</div></div>
                  <span className="flex items-center gap-1 text-xs text-stone-400"><Icon name="sword" size={12} />{r.power}</span>
                </button>
              );
            })}
          </div>
          <button className="btn w-full" disabled={!team.length} onClick={send}>Enviar equipe</button>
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
