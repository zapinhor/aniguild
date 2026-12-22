"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Avatar, Bar, Modal } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { VillageCard, type MapRegion, type Visit } from "@/components/World";
import { WorldBoard } from "@/components/WorldBoard";
import { rpc } from "@/lib/supabase";
import { buildOps, events, villageDots, whereIs } from "@/lib/ops";
import { until } from "@/lib/kv";

const ICON = { missao: "missoes", expedicao: "expedicao", ataque: "guerra", invasao: "alert" } as const;

export default function AoVivo() {
  const { state, now, toast } = useGame();
  const s = state!;
  const { data } = useRpc<{ me: string; regions: MapRegion[] }>("kv_map");
  const dots = useMemo(() => villageDots(data?.regions ?? [], s.village.id), [data, s.village.id]);
  const country = useMemo(() => new Map((data?.regions ?? []).map((g) => [g.id, g.country])), [data]);
  const minute = Math.floor(now / 60000);
  const ops = useMemo(() => (data ? buildOps(s, dots, country, Date.now()) : []), [s, dots, country, data, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { setSel(new URLSearchParams(window.location.search).get("op")); }, []);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [open, setOpen] = useState(false);
  const op = ops.find((o) => o.key === sel) ?? null;
  const w = op ? whereIs(op, now) : null, log = op ? events(op, now) : [];
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;

  async function openVillage(id: string) {
    setOpen(true); setVisit(null);
    try { setVisit(await rpc<Visit>("kv_visit", { p_village: id })); } catch (e) { toast((e as Error).message, "err"); setOpen(false); }
  }

  return (
    <div>
      <h1 className="h1">Ao vivo</h1>
      <p className="sub">O mundo ninja na mesa. Cada ficha é um ninja seu, andando pelo mapa em tempo real. Toque numa equipe para acompanhar, numa vila para visitar; arraste para mover e aproxime para ver as lutas.</p>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_290px]">
        <div className="space-y-3">
          <WorldBoard ops={ops} dots={dots} sel={sel} onOp={setSel} onVillage={openVillage} clans={s.clans} country={s.village.country} now={now} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-400">
            {[["#dc2626", "sua vila"], ["#2563eb", "aliada"], ["#059669", "amiga"], ["#57534e", "outras vilas"]].map(([c, l]) => <span key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}
            <span className="ml-auto">✕ destino da equipe</span>
          </div>
        </div>
        <div className="space-y-3">
          {op && w && (
            <div className="panel space-y-2 border-orange-800">
              <div className="flex items-start justify-between gap-2"><b className="text-sm">{op.title}</b><button onClick={() => setSel(null)} aria-label="Fechar" className="px-1 text-lg leading-none text-stone-500 hover:text-stone-200">×</button></div>
              <div className="flex items-center justify-between text-xs"><span className={w.foes ? "font-semibold text-red-300" : "text-stone-300"}>{op.done ? (op.ok ? "concluída" : "falhou") : now >= op.end ? "chegando à vila…" : w.phase}</span>
                {!op.done && <span className="flex items-center gap-1 text-amber-300"><Icon name="clock" size={13} />{until(new Date(op.end).toISOString(), now)}</span>}</div>
              <Bar value={Math.min(100, ((now - op.start) / (op.end - op.start)) * 100)} color={op.done ? (op.ok ? "#10b981" : "#ef4444") : "#f97316"} />
              {op.ninjas.map((n) => <div key={n.id} className="flex items-center gap-2 text-xs"><Avatar r={n} clan={clan(n.clan_id)} size={28} /><span className="flex-1 truncate font-semibold">{n.name}</span><span className="flex items-center gap-1 text-stone-400"><Icon name="sword" size={11} />{n.power}</span></div>)}
              <div className="border-t border-stone-800 pt-2"><div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">Diário</div>
                <ul className="space-y-0.5 text-xs">{log.slice(-7).reverse().map((l, i) => <li key={log.length - i} className={i === 0 ? "text-stone-100" : "text-stone-500"}>{l}</li>)}</ul></div>
            </div>)}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Equipes no mapa</div>
            {ops.length === 0 && <div className="panel text-center text-sm text-stone-400">Nenhuma equipe fora da vila agora.<div className="mt-3 flex justify-center gap-2"><Link href="/missoes/" className="btn btn-sm">Enviar missão</Link><Link href="/expedicoes/" className="btn-ghost btn-sm">Explorar</Link></div></div>}
            {ops.map((o) => {
              const pct = Math.min(100, Math.max(0, ((now - o.start) / (o.end - o.start)) * 100));
              return (
                <button key={o.key} onClick={() => setSel(o.key)} className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${o.key === sel ? "border-orange-500 bg-orange-950/30" : o.kind === "invasao" ? "border-red-700 bg-red-950/30" : "border-stone-800 bg-stone-900/60 hover:border-stone-600"}`}>
                  <div className="flex items-center gap-1.5"><Icon name={ICON[o.kind]} size={13} /><b className="truncate">{o.title}</b>
                    {o.done && <span className={`ml-auto rounded px-1 text-[9px] font-bold ${o.ok ? "bg-emerald-900 text-emerald-200" : "bg-red-900 text-red-200"}`}>{o.ok ? "OK" : "FALHOU"}</span>}</div>
                  <div className="mt-0.5 truncate text-stone-500">{o.ninjas.map((n) => n.name).join(", ") || (o.count ? `${o.count} inimigos` : "—")}</div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-stone-800"><div className={`h-full ${o.done ? (o.ok ? "bg-emerald-500" : "bg-red-500") : o.kind === "invasao" ? "bg-red-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} /></div>
                </button>);
            })}
          </div>
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={visit?.name ?? "Visitando…"}>{visit ? <VillageCard v={visit} s={s} /> : <p className="text-sm text-stone-500">Carregando…</p>}</Modal>
    </div>
  );
}
