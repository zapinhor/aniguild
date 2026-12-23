"use client";
// Kage ferido: cura na hora com pergaminhos sem sair de Meu Kage. Mesma conta e mesma ação do Hospital.
import Link from "next/link";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { until, type Resident } from "@/lib/kv";
import { sfx } from "@/lib/sfx";

type Data = { level: number; patients: { id: number; eta: string; cost: number }[] };

export function KageFerido({ r, onHeal }: { r: Resident; onHeal: () => void }) {
  const { state, act } = useGame(), now = useNow(), s = state!;
  const { data } = useRpc<Data>("kv_hospital", undefined, 60000);   // o custo cai conforme ele se recupera
  const p = data?.patients.find((x) => x.id === r.id), sc = s.village.scrolls, falta = !!p && !s.village.master && sc < p.cost;
  const heal = async () => { if (await act("kv_heal", { p_id: r.id }, `${r.name} está de pé de novo!`) !== null) { sfx.heal(); onHeal(); } };
  return (
    <div data-kage-ferido className="panel mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 !border-red-800 !bg-red-950/30 !p-3">
      <Icon name="hospital" size={22} className="shrink-0 text-red-300" />
      <div className="min-w-0 flex-1 basis-48 text-sm"><b className="text-red-200">O Kage está ferido</b>
        <div className="text-xs text-stone-300">Fica bom sozinho em {until(p?.eta ?? r.injured_until!, now)}. Até lá, não treina nem luta.</div>
        {falta && <div className="text-xs text-amber-300">Faltam {p.cost - sc} pergaminho(s): você tem {sc}.</div>}</div>
      {data && !data.level ? <Link href="/construcoes/" className="btn btn-sm">Construir o hospital</Link>
        : <button className="btn-scroll" disabled={!p || falta} onClick={heal}><Icon name="convocar" size={14} />{p ? `Curar agora · ${p.cost}` : "Curar agora"}</button>}
    </div>);
}
