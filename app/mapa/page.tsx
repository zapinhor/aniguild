"use client";
import { useState } from "react";
import { useGame } from "@/components/Game";
import { useRpc } from "@/components/useRpc";
import { Modal } from "@/components/ui";
import { ExpeditionForm, VillageCard, regionStyle, type MapRegion, type Visit } from "@/components/World";
import { rpc } from "@/lib/supabase";
import { COUNTRY_NAME, REGION_KIND } from "@/lib/kv";

const COUNTRY_TINT: Record<string, string> = { fogo: "#f97316", vento: "#eab308", agua: "#38bdf8", terra: "#a16207", raio: "#a78bfa", chuva: "#64748b", grama: "#4ade80", cachoeira: "#22d3ee", ondas: "#0ea5e9" };

export default function Mapa() {
  const { state, toast } = useGame();
  const s = state!;
  const { data, reload } = useRpc<{ me: string; regions: MapRegion[] }>("kv_map");
  const [sel, setSel] = useState<MapRegion | null>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [filter, setFilter] = useState<"todos" | "vilas" | "territorio">("todos");

  async function open(g: MapRegion) {
    setSel(g); setVisit(null);
    if (g.village) { try { setVisit(await rpc<Visit>("kv_visit", { p_village: g.village.id })); } catch (e) { toast((e as Error).message, "err"); } }
  }
  const regions = data?.regions ?? [];
  const W = Math.max(16, ...regions.map((g) => g.x + 1)), H = Math.max(12, ...regions.map((g) => g.y + 1));
  const villages = regions.filter((g) => g.village).length;

  return (
    <div>
      <h1 className="h1">Mapa do mundo</h1>
      <p className="sub">{villages} vila(s) ativas em {regions.length} regiões. Toque numa região para visitar a vila ou mandar uma expedição. Alianças com Torre 6 conquistam territórios (borda colorida).</p>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] text-stone-400">
        {[["#dc2626", "Sua vila"], ["#2563eb", "Aliado"], ["#059669", "Amigo"], ["#7f1d1d", "Outra vila"]].map(([c, l]) => <span key={l} className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: c }} />{l}</span>)}
        {Object.entries(REGION_KIND).filter(([k]) => k !== "vila").map(([k, d]) => <span key={k} className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: d.color }} />{d.label}</span>)}
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="ml-auto rounded-lg border border-stone-700 bg-stone-900 px-2 py-1">
          <option value="todos">Tudo</option><option value="vilas">Só vilas</option><option value="territorio">Territórios de aliança</option>
        </select>
      </div>
      {!data ? <p className="text-stone-500">Carregando o mapa…</p> : (
        <div className="overflow-x-auto rounded-xl border border-stone-800 bg-stone-950 p-2">
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${W}, minmax(26px, 1fr))`, minWidth: W * 29 }}>
            {Array.from({ length: H }).flatMap((_, y) => Array.from({ length: W }).map((_, x) => {
              const g = regions.find((r) => r.x === x && r.y === y);
              if (!g) return <div key={`${x}-${y}`} />;
              const st = regionStyle(g, s.village.id);
              const dim = (filter === "vilas" && !g.village) || (filter === "territorio" && !g.owner_alliance);
              return (
                <button key={g.id} onClick={() => open(g)} title={`${g.name} · ${COUNTRY_NAME[g.country] ?? g.country}`}
                  className={`relative aspect-square rounded-[4px] text-[9px] font-bold text-white/90 transition hover:scale-110 hover:z-10 ${dim ? "opacity-20" : ""}`}
                  style={{ background: st.bg, boxShadow: `inset 0 -3px 0 ${COUNTRY_TINT[g.country] ?? "#333"}${g.village ? "" : "99"}${g.owner_alliance ? ", 0 0 0 2px #facc15" : ""}`, outline: st.ring && g.village?.id === s.village.id ? `2px solid ${st.ring}` : undefined }}>
                  {g.village ? <span className="grid h-full place-items-center rounded-[3px] border-2 border-white/80 text-[11px]">{g.village.torre}</span> : g.kind === "covil" ? "☠" : g.kind === "ruina_vila" ? "✕" : ""}
                  {g.owner_alliance && <span className="absolute -top-1 left-0 rounded bg-yellow-400 px-0.5 text-[7px] leading-tight text-stone-950">{g.alliance_tag}</span>}
                </button>
              );
            }))}
          </div>
        </div>
      )}
      <p className="mt-2 text-[11px] text-stone-500">O número na vila é o nível da Torre do Kage. A faixa de baixo mostra o país da região.</p>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.village?.name ?? sel?.name}>
        {sel && (
          <div className="space-y-3">
            <div className="text-xs text-stone-500">{REGION_KIND[sel.kind]?.label} · {COUNTRY_NAME[sel.country] ?? sel.country} · posição {sel.x},{sel.y}
              {sel.owner_alliance ? ` · território da aliança [${sel.alliance_tag}]` : ""}{sel.village?.protected ? " · sob proteção" : ""}</div>
            {sel.village ? (visit ? <VillageCard v={visit} s={s} onAction={reload} /> : <p className="text-sm text-stone-500">Visitando…</p>)
              : <ExpeditionForm s={s} region={sel} onDone={() => setSel(null)} />}
          </div>
        )}
      </Modal>
    </div>
  );
}
