"use client";
import { useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { useOwned } from "@/lib/useOwned";
import { rpc } from "@/lib/supabase";
import { STATS, charStat, fmt, teamPower } from "@/lib/game";
import { Stat } from "@/components/Icon";
import { StatBars } from "@/components/StatBars";

export default function Time() {
  const { act } = useGame();
  const { owned, team, busyIds, loading, reload } = useOwned();
  const [pick, setPick] = useState<number[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => { setPick(team); }, [team]);

  const members = useMemo(() => pick.map((id) => owned.find((o) => o.id === id)).filter(Boolean) as typeof owned, [pick, owned]);
  const { total, synergies } = teamPower(members);
  const changed = pick.join() !== team.join();
  const teamStats = Object.fromEntries(STATS.map((s) => [s.key, members.reduce((t, m) => t + charStat(m, s.key, m.level), 0)]));

  function toggle(id: number) {
    setPick((p) => p.includes(id) ? p.filter((x) => x !== id) : p.length >= 5 ? p : [...p, id]);
  }
  async function save() {
    const r = await act(() => rpc<number>("set_team", { p_characters: pick }), (pw) => `Time salvo! Poder ${fmt(pw)}. A renda acumulada foi coletada antes da troca.`);
    if (r !== undefined) reload();
  }

  const pool = owned.filter((c) => !busyIds.includes(c.id) &&
    (!q || `${c.name} ${c.anime_title}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div>
      <h1 className="h1">Time</h1>
      <p className="sub">Até 5 personagens. O poder (soma dos 4 status) define sua renda idle e o dano na raid. Cada aliado extra do mesmo anime dá +10%. Na raid, o status que é a fraqueza do chefe da semana soma ao dano.</p>

      <section className="panel mb-5">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <p className="text-lg font-bold"><Stat icon="poder" className="text-fuchsia-300">{fmt(total)}</Stat></p>
          <p className="text-sm text-zinc-400">Renda: <Stat icon="moeda" className="text-amber-300">{fmt(Math.floor(total / 2) + 20)}/h</Stat></p>
          {synergies.map((s) => (
            <span key={s.anime} className="rounded-full bg-emerald-600/20 px-3 py-1 text-xs text-emerald-300">
              {s.anime} ×{s.count} · +{Math.round(s.bonus * 100)}%
            </span>
          ))}
          <button className="btn ml-auto" disabled={!changed} onClick={save}>Salvar time</button>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }).map((_, i) => members[i]
            ? <CharCard key={members[i].id} c={members[i]} onClick={() => toggle(members[i].id)} />
            : <div key={i} className="grid aspect-[3/4] place-items-center rounded-xl border-2 border-dashed border-zinc-700 text-zinc-600">{i + 1}</div>)}
        </div>
        {members.length > 0 && <div className="mt-4 max-w-md"><StatBars values={teamStats} /></div>}
        </section>

      <input className="input mb-3 max-w-xs" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
      {loading ? <p className="text-zinc-400">Carregando…</p> : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {pool.map((c) => (
            <CharCard key={c.id} c={c} selected={pick.includes(c.id)} dim={!pick.includes(c.id) && pick.length >= 5} onClick={() => toggle(c.id)} />
          ))}
        </div>
      )}
      {busyIds.length > 0 && <p className="mt-3 text-xs text-zinc-500">Personagens em arcos não aparecem aqui até voltarem.</p>}
    </div>
  );
}
