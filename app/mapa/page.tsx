"use client";
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Item, Modal } from "@/components/ui";
import { ExpeditionForm, VillageCard, type MapRegion, type Visit } from "@/components/World";
import { rpc } from "@/lib/supabase";
import { BASE, LANDMARKS, LANDS, villageSpot, type Land } from "@/lib/geo";
import { COUNTRIES, REGION_KIND, type Country } from "@/lib/kv";

const DANGER = ["", "baixo", "médio", "alto", "mortal"];

export default function Mapa() {
  const { state, toast } = useGame();
  const s = state!;
  const { data, reload } = useRpc<{ me: string; regions: MapRegion[] }>("kv_map");
  const [sel, setSel] = useState<string>(s.village.region?.country ?? s.village.country);
  const [hover, setHover] = useState<string | null>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [visitOpen, setVisitOpen] = useState(false);
  const [explore, setExplore] = useState<MapRegion | null>(null);

  const regions = data?.regions ?? [];
  const byLand = useMemo(() => {
    const m: Record<string, MapRegion[]> = {};
    for (const g of regions) (m[g.country] ??= []).push(g);
    return m;
  }, [regions]);
  const land = LANDS.find((l) => l.key === sel) ?? LANDS[0];
  const villagesIn = (k: string) => (byLand[k] ?? []).filter((g) => g.village?.status === "ativa");

  async function openVillage(id: string) {
    setVisitOpen(true); setVisit(null);
    try { setVisit(await rpc<Visit>("kv_visit", { p_village: id })); } catch (e) { toast((e as Error).message, "err"); setVisitOpen(false); }
  }

  return (
    <div>
      <h1 className="h1">Mapa do mundo ninja</h1>
      <p className="sub">Toque num país para ver as vilas dos jogadores, os melhores recursos, os clãs e os locais de exploração. Toque num ponto para visitar a vila.</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="self-start overflow-hidden rounded-2xl border border-stone-700 bg-[#8fb0cc] shadow-xl" data-tut="mapa">
          <svg viewBox="0 0 1200 706" className="block h-auto w-full select-none">
            <defs>
              <pattern id="waves" width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0,10 q10,-6 20,0 t20,0" fill="none" stroke="#a6c3da" strokeWidth="1.2" /></pattern>
              <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity=".35" /></filter>
            </defs>
            <rect width="1200" height="706" fill="url(#waves)" />
            <g filter="url(#shadow)">{BASE.map((d, i) => <path key={i} d={d} fill="#cfc5a5" stroke="#7d7d7d" strokeWidth="2" strokeLinejoin="round" />)}</g>
            {LANDS.map((l) => {
              const on = sel === l.key, hv = hover === l.key;
              return (
                <g key={l.key} onClick={() => setSel(l.key)} onMouseEnter={() => setHover(l.key)} onMouseLeave={() => setHover(null)} className="cursor-pointer">
                  {l.shapes.map((d, i) => (
                    <path key={i} d={d} fill={l.color} stroke={on ? "#fff" : "#6b6b6b"} strokeWidth={on ? 4 : 2} strokeLinejoin="round"
                      style={{ filter: on || hv ? "brightness(1.12) saturate(1.15)" : undefined, transition: "filter .15s" }} />
                  ))}
                  <text x={l.label[0]} y={l.label[1]} textAnchor="middle" dominantBaseline="middle" fontSize={l.playable ? (["chuva", "grama", "cachoeira", "ondas"].includes(l.key) ? 26 : 70) : 20}
                    fontWeight={900} fill={l.playable ? "#2b2b2b" : "#555"} opacity={l.playable ? 0.85 : 0.6} style={{ pointerEvents: "none", fontFamily: "serif" }}>{l.kanji}</text>
                </g>
              );
            })}
            {LANDMARKS.map((m) => (
              <g key={m.name} style={{ pointerEvents: "none" }}>
                <text x={m.x} y={m.y} fontSize="13" textAnchor="middle" fill="#3f3f3f">∴</text>
                <text x={m.x} y={m.y + 12} fontSize="12" textAnchor="middle" fill="#3f3f3f" opacity=".8">{m.name}</text>
              </g>
            ))}
            {LANDS.filter((l) => l.playable).map((l) => villagesIn(l.key).map((g, n) => {
              const [x, y] = villageSpot(l, n);
              const v = g.village!;
              const mine = v.id === s.village.id;
              const fill = mine ? "#facc15" : v.ally ? "#3b82f6" : v.friend ? "#10b981" : "#dc2626";
              return (
                <g key={g.id} transform={`translate(${x},${y})`} className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSel(l.key); openVillage(v.id); }}>
                  <title>{v.name} · Kage {v.kage} · Torre {v.torre}</title>
                  {mine && <circle r="17" fill="none" stroke="#facc15" strokeWidth="2" className="kv-pulse" />}
                  <circle r="10" fill={fill} stroke="#fff" strokeWidth="3" />
                  <text y="-15" textAnchor="middle" fontSize="17" fontWeight={700} fill="#111" stroke="#fff" strokeWidth="3" paintOrder="stroke">{v.name}</text>
                </g>
              );
            }))}
          </svg>
          <div className="flex flex-wrap gap-3 bg-stone-950/80 px-3 py-1.5 text-[11px] text-stone-300">
            {[["#facc15", "Sua vila"], ["#3b82f6", "Aliada"], ["#10b981", "Amiga"], ["#dc2626", "Outras"]].map(([c, l]) => <span key={l} className="flex items-center gap-1"><span className="h-3 w-3 rounded-full border-2 border-white" style={{ background: c }} />{l}</span>)}
            <span className="ml-auto">∴ locais famosos</span>
          </div>
        </div>
        <LandPanel land={land} regions={byLand[land.key] ?? []} s={s} onVillage={openVillage} onExplore={setExplore} />
      </div>

      <Modal open={visitOpen} onClose={() => setVisitOpen(false)} title={visit?.name ?? "Visitando…"}>
        {visit ? <VillageCard v={visit} s={s} onAction={reload} /> : <p className="text-sm text-stone-500">Carregando…</p>}
      </Modal>
      <Modal open={!!explore} onClose={() => setExplore(null)} title={explore ? `Explorar: ${explore.name}` : ""}>
        {explore && <ExpeditionForm s={s} region={explore} onDone={() => setExplore(null)} />}
      </Modal>
    </div>
  );
}

function LandPanel({ land, regions, s, onVillage, onExplore }: { land: Land; regions: MapRegion[]; s: NonNullable<ReturnType<typeof useGame>["state"]>;
  onVillage: (id: string) => void; onExplore: (g: MapRegion) => void }) {
  const villages = regions.filter((g) => g.village?.status === "ativa");
  const spots = regions.filter((g) => !g.village && g.kind !== "vila")
    .sort((a, b) => (s.defs.regions[a.kind]?.danger ?? 0) - (s.defs.regions[b.kind]?.danger ?? 0));
  const regional = Object.entries(s.defs.items).filter(([, d]) => d.country === land.key).map(([k]) => k);
  const loot = [...new Set(spots.flatMap((g) => s.defs.regions[g.kind]?.loot ?? []))].filter((k) => !regional.includes(k));
  const c = COUNTRIES[land.key as Country];
  const clans = land.clans.map((n) => ({ n, c: s.clans.find((x) => x.name === n) }));
  const territories = regions.filter((g) => g.owner_alliance);
  return (
    <div className="panel space-y-4 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto">
      <div>
        <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-xl text-3xl font-black text-stone-900" style={{ background: land.color, fontFamily: "serif" }}>{land.kanji}</span>
          <div><h2 className="text-lg font-black leading-tight">{land.name}</h2><div className="text-xs text-stone-400">{land.village}</div></div></div>
        <p className="mt-2 text-sm text-stone-300">{land.lore}</p>
        {land.famous.length > 0 && <p className="mt-1 text-xs text-stone-500">Famosos daqui: {land.famous.join(", ")}</p>}
      </div>
      {!land.playable ? <p className="rounded-lg bg-stone-950 p-3 text-sm text-stone-400">Território neutro: não dá para fundar vilas aqui (ainda).</p> : <>
        <section>
          <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-bold"><Icon name="moradores" size={15} />Vilas de jogadores ({villages.length})</h3>
          {villages.length === 0 ? <p className="text-xs text-stone-500">Nenhuma vila ainda. Terra livre!</p> : (
            <div className="space-y-1">{villages.map((g) => (
              <button key={g.id} onClick={() => onVillage(g.village!.id)} className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-xs ${g.village!.id === s.village.id ? "border-amber-600 bg-amber-950/30" : "border-stone-800 hover:bg-stone-800"}`}>
                <span className="min-w-0 flex-1"><b className="text-sm">{g.village!.name}</b>{g.village!.alliance && <span className="ml-1 text-sky-300">[{g.village!.alliance}]</span>}<br /><span className="text-stone-500">Kage {g.village!.kage} · Torre {g.village!.torre} · {g.village!.prestige} prestígio{g.village!.protected ? " · protegida" : ""}</span></span>
                <Icon name="mapa" size={14} className="text-stone-500" />
              </button>
            ))}</div>
          )}
        </section>
        <section>
          <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-bold"><Icon name="bag" size={15} />Melhores recursos</h3>
          {c && <div className="mb-1 text-xs"><span className="text-emerald-400">{c.bonus}</span> · <span className="text-red-300">{c.weak}</span></div>}
          <div className="flex flex-wrap gap-2 text-sm">
            {regional.map((k) => <span key={k} className="rounded-lg border border-sky-900 bg-sky-950/40 px-2 py-0.5"><Item k={k} bare s={s} /><span className="ml-1 text-[10px] text-sky-300">típico</span></span>)}
          </div>
          {loot.length > 0 && <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-stone-400">Em expedições: {loot.map((k) => <Item key={k} k={k} bare s={s} />)}</div>}
          <p className="mt-1 text-[10px] text-stone-500">Vilas fundadas aqui têm coletores do recurso típico.</p>
        </section>
        <section>
          <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-bold"><Icon name="casamentos" size={15} />Clãs</h3>
          {clans.length === 0 ? <p className="text-xs text-stone-500">Nenhum clã ninja famoso mora aqui — viajantes de outros países chegam sem clã ou de clãs estrangeiros.</p> : (
            <div className="flex flex-wrap gap-1">{clans.map(({ n, c }) => (
              <span key={n} title={c?.kekkei ? `${c.kekkei}: ${c.kekkei_desc ?? ""}` : "clã do anime"} className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: (c?.color ?? "#888") + "22", color: c?.color ?? "#bbb" }}>{n}{c?.kekkei ? ` · ${c.kekkei}` : ""}</span>
            ))}</div>
          )}
        </section>
        <section>
          <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-bold"><Icon name="expedicao" size={15} />Locais de exploração</h3>
          {land.spots.length > 0 && <p className="mb-1 text-[11px] text-stone-500">Famosos: {land.spots.join(" · ")}</p>}
          <div className="space-y-1">{spots.map((g) => {
            const d = s.defs.regions[g.kind];
            return (
              <button key={g.id} onClick={() => onExplore(g)} className="flex w-full items-center gap-2 rounded-lg border border-stone-800 px-2 py-1 text-left text-xs hover:bg-stone-800">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: REGION_KIND[g.kind]?.color }} />
                <span className="flex-1"><b>{g.name}</b> <span className="text-stone-500">· {REGION_KIND[g.kind]?.label} · perigo {DANGER[d?.danger ?? 1]}</span></span>
                {g.owner_alliance && <span className="rounded bg-yellow-500 px-1 text-[9px] font-bold text-stone-950">{g.alliance_tag}</span>}
              </button>
            );
          })}</div>
          {territories.length > 0 && <p className="mt-1 text-[10px] text-stone-500">{territories.length} território(s) conquistado(s) por alianças.</p>}
        </section>
      </>}
    </div>
  );
}
