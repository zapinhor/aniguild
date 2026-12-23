"use client";
// Três metas por dia, com prêmio em cada uma e um extra que cresce com a sequência.
import Link from "next/link";
import { useState } from "react";
import { fmt, until } from "@/lib/kv";
import { sfx } from "@/lib/sfx";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";

type Meta = { code: string; name: string; need: number; done: number; claimed: boolean; href: string; icon: string };
type Data = { resets_at: string; streak: number; best: number; full: boolean; keep_until: string | null; ryo: number; bonus: { n: number; ryo: number; scrolls: number }; goals: Meta[] } | null;

export function Metas() {
  const { act, toast } = useGame(), now = useNow(), { data: d, reload } = useRpc<Data>("kv_goals"), [busy, setBusy] = useState(false);
  if (!d?.goals) return null;
  async function pegar(m: Meta) {
    setBusy(true); const r = await act<{ ryo: number; bonus: { n: number; ryo: number; scrolls: number } | null }>("kv_goal_claim", { p_code: m.code }); setBusy(false);
    if (!r) return;
    sfx.coin(); toast(r.bonus ? `Metas do dia completas! +${fmt(r.ryo + r.bonus.ryo)} ryō e +${r.bonus.scrolls} pergaminho${r.bonus.scrolls > 1 ? "s" : ""}.` : `+${fmt(r.ryo)} ryō pela meta.`, "ok"); reload();
  }
  return (
    <section className="panel" data-metas>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 font-bold"><Icon name="lendario" className="text-amber-300" />Metas do dia</h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${d.streak ? "bg-orange-950 text-orange-300" : "bg-stone-800 text-stone-400"}`}>{d.streak ? `${d.streak} dia${d.streak > 1 ? "s" : ""} seguido${d.streak > 1 ? "s" : ""}` : "sem sequência"}</span>
        <span className="ml-auto text-xs text-stone-500">novas em {until(d.resets_at, now)}</span>
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        {d.goals.map((m) => { const ok = m.done >= m.need; return (
          <div key={m.code} data-meta className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${m.claimed ? "border-emerald-900 bg-emerald-950/20" : ok ? "border-amber-600 bg-amber-950/30" : "border-stone-800 bg-stone-950"}`}>
            <Icon name={m.icon} size={20} className={m.claimed ? "text-emerald-400" : "text-amber-200"} />
            <div className="min-w-0 flex-1 text-sm leading-tight"><b>{m.name}</b>
              <div className="mt-1.5 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800"><div className={`h-full rounded-full ${ok ? "bg-emerald-500" : "bg-orange-600"}`} style={{ width: `${Math.min(100, (100 * m.done) / m.need)}%` }} /></div><span className="text-[11px] tabular-nums text-stone-500">{m.done}/{m.need}</span></div></div>
            {m.claimed ? <span className="text-xs font-bold text-emerald-400">✓</span> : ok ? <button className="btn btn-sm shrink-0" disabled={busy} onClick={() => pegar(m)}>+{fmt(d.ryo)} ryō</button> : <Link href={m.href} className="btn-ghost btn-sm shrink-0">Ir</Link>}
          </div>); })}
      </div>
      <p className="mt-2 text-xs text-stone-500">{d.full ? <>Tudo feito por hoje. Amanhã o prêmio de completar as três será de <b className="text-stone-300">{fmt(d.bonus.ryo)} ryō e {d.bonus.scrolls} pergaminho{d.bonus.scrolls > 1 ? "s" : ""}</b>.</>
        : <>Complete as três e ganhe mais <b className="text-stone-300">{fmt(d.bonus.ryo)} ryō e {d.bonus.scrolls} pergaminho{d.bonus.scrolls > 1 ? "s" : ""}</b>. O prêmio cresce até o 7º dia seguido, que dá 3 pergaminhos.{d.keep_until ? ` Sua sequência continua se você completar nas próximas ${until(d.keep_until, now)}.` : ""}</>}</p>
    </section>
  );
}
