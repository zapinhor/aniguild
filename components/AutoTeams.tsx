"use client";
// Montagem automática de equipes: um critério para o líder e um para cada uma das 3 vagas.
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Avatar, Modal } from "@/components/ui";
import { CRITS, planTeams, teamPool, type Crit, type Slot, type SlotRank } from "@/lib/auto";
import { rankName, type Resident } from "@/lib/kv";

const RANK: [SlotRank, string][] = [["normal", "Genin ou chunin"], ["genin", "Só genin"], ["chunin", "Só chunin"], ["jounin", "Jounin"]];
const START: Slot[] = [{ crit: "mentor_q", rank: "jounin", clan: null }, { crit: "atk", rank: "normal", clan: null }, { crit: "intel", rank: "normal", clan: null }, { crit: "power", rank: "normal", clan: null }];

export function AutoTeams({ onClose }: { onClose: () => void }) {
  const { state, act } = useGame(), s = state!;
  const [slots, setSlots] = useState(START), [want, setWant] = useState(1), [even, setEven] = useState(false), [busy, setBusy] = useState(false);
  const pool = useMemo(() => teamPool(s, Date.now()), [s]);
  const max = useMemo(() => planTeams(pool, slots, Math.min(60, pool.filter((r) => r.rank >= 2).length, Math.floor(pool.length / 4)), even).length, [pool, slots, even]);
  const n = Math.min(want, max), teams = useMemo(() => (n ? planTeams(pool, slots, n, even) : []), [pool, slots, n, even]);
  const clans = useMemo(() => s.clans.filter((c) => pool.some((r) => r.clan_id === c.id)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")), [s.clans, pool]);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null, set = (i: number, x: Partial<Slot>) => setSlots(slots.map((o, k) => (k === i ? { ...o, ...x } : o)));
  const sel = "w-full min-w-0 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1.5 text-xs text-stone-200", label = (c: Crit) => CRITS.find((x) => x.k === c)!.l, name = (i: number) => (i ? `Vaga ${i}` : "Líder");
  const person = (r: Resident, i: number) => (
    <div key={r.id} className="flex min-w-0 flex-col items-center gap-0.5 text-center text-[11px]"><Avatar r={r} clan={clan(r.clan_id)} size={i ? 36 : 42} /><b className="w-full truncate">{r.name}</b><span className="text-stone-500">{rankName(r.rank)}</span><span className="text-amber-200">{label(slots[i].crit).replace(/ \(.*/, "")} {Math.round(r[slots[i].crit])}</span></div>);
  return (
    <Modal open wide onClose={onClose} title="Montar equipes automáticas">
      <p className="mb-3 text-sm text-stone-400">Escolha o que procurar no líder e em cada vaga. Entram só ninjas formados, na vila e sem equipe.</p>
      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">{slots.map((x, i) => (
        <div key={i} className={`space-y-1.5 rounded-xl border p-2.5 ${i ? "border-stone-800 bg-stone-900/50" : "border-amber-800 bg-amber-950/20"}`}>
          <div className="text-xs font-bold">{name(i)}{!i && <span className="font-normal text-stone-500"> · jounin</span>}</div>
          <select aria-label={`${name(i)}: mais`} value={x.crit} onChange={(e) => set(i, { crit: e.target.value as Crit })} className={sel}>{CRITS.map((c) => <option key={c.k} value={c.k}>Mais {c.l.toLowerCase()}</option>)}</select>
          {i > 0 && <select aria-label={`${name(i)}: patente`} value={x.rank} onChange={(e) => set(i, { rank: e.target.value as SlotRank })} className={sel}>{RANK.map(([k, l]) => <option key={k} value={k} disabled={k === "jounin" && slots.some((o, j) => j > 0 && j !== i && o.rank === "jounin")}>{l}</option>)}</select>}
          <select aria-label={`${name(i)}: clã`} value={x.clan ?? ""} onChange={(e) => set(i, { clan: e.target.value ? Number(e.target.value) : null })} className={sel}><option value="">Todo clã</option>{clans.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </div>))}</div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="flex items-center gap-2">Equipes<button className="btn-ghost btn-sm" aria-label="Menos equipes" disabled={n <= 1} onClick={() => setWant(n - 1)}>−</button><b className="w-6 text-center tabular-nums">{n}</b><button className="btn-ghost btn-sm" aria-label="Mais equipes" disabled={n >= max} onClick={() => setWant(n + 1)}>+</button><button className="text-xs text-orange-300 underline disabled:opacity-40" disabled={n >= max} onClick={() => setWant(max)}>máximo ({max})</button></span>
        {n > 1 && <label className="flex items-center gap-1.5 text-xs text-stone-300"><input type="checkbox" checked={even} onChange={(e) => setEven(e.target.checked)} className="accent-red-600" />dividir os melhores entre as equipes</label>}
      </div>
      {teams.length === 0 ? <p className="rounded-lg border border-orange-900 bg-orange-950/30 p-3 text-sm text-orange-200">Não dá para formar uma equipe com esses filtros. Livres agora: {pool.filter((r) => r.rank >= 2).length} jounins, {pool.filter((r) => r.rank === 1).length} chunins e {pool.filter((r) => r.rank === 0).length} genins.</p>
        : <div className="grid max-h-[40vh] gap-2 overflow-y-auto pr-1 md:grid-cols-2">{teams.map((t, i) => <div key={t.leader.id} className="rounded-xl border border-stone-800 bg-stone-950/60 p-2"><div className="mb-2.5 text-[11px] font-bold text-stone-500">{i + 1}ª equipe</div><div className="grid grid-cols-4 gap-1.5">{[t.leader, ...t.members].map(person)}</div></div>)}</div>}
      <p className="mt-2 text-[11px] text-stone-500">Para o Exame Chunin, use &ldquo;Só genin&rdquo; nas 3 vagas. O nome e os membros podem ser mudados depois em Editar.</p>
      <button className="btn mt-3 w-full" disabled={busy || !teams.length} onClick={async () => { setBusy(true); const k = teams.length, x = await act<number>("kv_teams_save_many", { p: teams.map((t) => ({ leader: t.leader.id, members: t.members.map((r) => r.id) })) }, k === 1 ? "Equipe montada!" : `${k} equipes montadas!`); setBusy(false); if (x !== null) onClose(); }}>{teams.length > 1 ? `Montar ${teams.length} equipes` : "Montar equipe"}</button>
    </Modal>
  );
}
