"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Item } from "@/components/ui";
import { ExpeditionForm, type MapRegion } from "@/components/World";
import { COUNTRY_NAME, REGION_KIND, until } from "@/lib/kv";

const FATE: Record<string, string> = { morto: "morreu", capturado: "foi capturado", ferido: "voltou ferido", ileso: "voltou bem", atraso: "se atrasou" };

export default function Expedicoes() {
  const { state } = useGame();
  const now = useNow();
  const s = state!;
  const { data } = useRpc<{ me: string; regions: MapRegion[] }>("kv_map");
  const [kind, setKind] = useState("floresta");
  const [regionId, setRegionId] = useState<number | null>(null);
  const home = s.village.region;
  const options = useMemo(() => (data?.regions ?? []).filter((g) => !g.village && g.kind === kind)
    .map((g) => ({ ...g, dist: home ? Math.abs(g.x - home.x) + Math.abs(g.y - home.y) : 0 })).sort((a, b) => a.dist - b.dist), [data, kind, home]);
  const region = options.find((g) => g.id === regionId) ?? options[0];
  const open = s.expeditions.filter((e) => !e.done);
  const done = s.expeditions.filter((e) => e.done);

  return (
    <div>
      <h1 className="h1">Expedições</h1>
      <p className="sub">Mande até 4 ninjas (14+ anos) explorar florestas, montanhas, ruínas e covis atrás de recursos raros, refugiados e pistas de lendários.</p>
      {open.length > 0 && (
        <div className="mb-4 space-y-2">
          {open.map((e) => {
            const pct = Math.min(100, ((now - new Date(e.started_at).getTime()) / (new Date(e.ends_at).getTime() - new Date(e.started_at).getTime())) * 100);
            return (
              <div key={e.id} className="panel p-3">
                <div className="flex items-center justify-between text-sm"><b>{e.region}</b><span className="flex items-center gap-1 text-amber-300"><Icon name="clock" size={14} />{until(e.ends_at, now)}</span></div>
                <div className="flex items-center justify-between gap-2 text-xs text-stone-500"><span className="truncate">{e.ninja_ids.map((id) => s.residents.find((r) => r.id === id)?.name ?? "—").join(", ")} · {e.hours}h</span>
                  <Link href={`/ao-vivo/?op=e${e.id}`} className="flex shrink-0 items-center gap-1 rounded-full bg-orange-600/20 px-2 py-0.5 font-semibold text-orange-300 hover:bg-orange-600/40"><Icon name="aovivo" size={12} />assistir</Link></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel space-y-3">
          <h2 className="font-bold">Destino</h2>
          <div className="flex flex-wrap gap-1">
            {Object.keys(s.defs.regions).map((k) => (
              <button key={k} onClick={() => { setKind(k); setRegionId(null); }} className={`rounded-lg border px-2 py-1 text-xs ${kind === k ? "border-red-500 bg-red-950/40" : "border-stone-700"}`}>
                <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: REGION_KIND[k]?.color }} />{s.defs.regions[k].name}
              </button>
            ))}
          </div>
          {options.length === 0 ? <p className="text-sm text-stone-500">Nenhuma região desse tipo livre no mapa.</p> : (
            <select value={region?.id} onChange={(e) => setRegionId(+e.target.value)} className="w-full rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm">
              {options.map((g) => <option key={g.id} value={g.id}>{g.name} · {COUNTRY_NAME[g.country] ?? g.country} · {g.dist} de distância</option>)}
            </select>
          )}
        </div>
        <div className="panel">{region ? <ExpeditionForm key={region.id} s={s} region={region} /> : <p className="text-sm text-stone-500">Escolha um destino.</p>}</div>
      </div>
      {done.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-bold">Relatórios</h2>
          <div className="space-y-2 text-sm">
            {done.map((e) => (
              <div key={e.id} className={`rounded-lg border px-3 py-2 ${e.result?.ok ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
                <div><b>{e.result?.ok ? "Sucesso" : "Fracasso"}</b> · {e.region} · {e.hours}h <span className="text-xs text-stone-500">({e.result?.chance}% de chance · perigo: {e.result?.peril})</span></div>
                {e.result && Object.keys(e.result.loot ?? {}).length > 0 && <div className="mt-1 flex flex-wrap gap-3">{Object.entries(e.result.loot).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</div>}
                {e.result?.refugee && <div className="text-xs text-sky-300">Encontraram {e.result.refugee} — está na entrada da vila.</div>}
                {e.result?.clue && <div className="text-xs text-amber-300">{e.result.clue}</div>}
                {e.result?.fates?.some((f) => f.fate !== "ileso") && <div className="text-xs text-red-300">{e.result.fates.filter((f) => f.fate !== "ileso").map((f) => `${f.name} ${FATE[f.fate] ?? f.fate}`).join(" · ")}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
