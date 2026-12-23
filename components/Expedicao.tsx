"use client";
// Expedições: cartões de lugares que se comparam, ficha completa do lugar e envio da equipe com a chance ao vivo.
import { useMemo, useState } from "react";
import { DesignarExpedicao } from "./Automaticas";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { RelicIcon } from "./RelicIcon";
import { Item, NinjaPicker } from "./ui";
import { COUNTRY_NAME, REGION_KIND, type GameState } from "@/lib/kv";
import { GIFT, expected, oddsOf, p100, score, strengths, teamChance, usePlaces, type Goal, type Hours, type Odds, type Place, type Places } from "@/lib/places";
import { TIER } from "@/lib/relics";

export const PERIGO = ["", "Baixo", "Médio", "Alto", "Mortal"], PERIGO_COR = ["", "#4ade80", "#facc15", "#fb923c", "#f87171"];
const FALHA: Record<string, string> = { ferido_leve: "voltar ferido", atraso: "voltar ferido", ferido_grave: "ferimento grave ou morte", captura: "ferimento ou captura", morte: "ferimento ou morte" };
export const HorasTabs = ({ h, set }: { h: Hours; set: (h: Hours) => void }) => <div className="flex gap-1">{([2, 8, 24] as const).map((x) => <button key={x} type="button" aria-pressed={h === x} onClick={() => set(x)} className={`flex-1 rounded-lg border px-3 py-1.5 text-sm ${h === x ? "border-red-500 bg-red-950/40" : "border-stone-700 text-stone-400"}`}>{x} horas</button>)}</div>;
const faixa = (a: number, b: number) => (Math.round(a) === Math.round(b) ? `${Math.round(a)}` : `${Math.round(a).toLocaleString("pt-BR")} a ${Math.round(b).toLocaleString("pt-BR")}`);

// uma chance em barra, para comparar no olho
function Chance({ icon, l, v, max, c, on }: { icon: string; l: string; v: number; max: number; c: string; on?: boolean }) {
  return <div className={`flex items-center gap-1.5 text-[11px] ${on ? "font-bold text-stone-50" : "text-stone-400"}`}><span style={{ color: c }}><Icon name={icon} size={12} /></span><span className="w-[74px] shrink-0 truncate">{l}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (v / Math.max(max, 0.0001)) * 100)}%`, background: c }} /></span><span className="w-9 text-right tabular-nums">{p100(v)}</span></div>;
}
const Dom = ({ g }: { g: string }) => <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ color: GIFT[g].c, background: GIFT[g].c + "1f" }}><Icon name={GIFT[g].icon} size={12} />{GIFT[g].l}</span>;

export function PlaceCard({ s, p, g, h, goal, best, twins, onPick }: { s: GameState; p: Places; g: Place; h: Hours; goal: Goal; best: boolean; twins: number; onPick: () => void }) {
  const o = oddsOf(p, g, h), d = s.defs.regions[g.kind], all = Object.values(p.odds).map((x) => x[h]), top = strengths(p, g, h).slice(0, 3), achar = 1 + (s.mods?.achar ?? 0);
  const max = (k: "relic" | "refugee" | "clue" | "scroll" | "fail") => Math.max(...all.map((x) => x[k]));
  return (
    <button type="button" data-lugar={`${g.kind}.${g.gift}`} onClick={onPick} className={`flex flex-col gap-2.5 rounded-xl border p-3 text-left transition hover:border-stone-500 ${best ? "border-orange-600 bg-orange-950/20" : "border-stone-800 bg-stone-900/50"}`}>
      <div className="flex items-start gap-2"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: REGION_KIND[g.kind]?.color }} />
        <div className="min-w-0 flex-1"><b className="block truncate leading-tight">{g.name}</b><span className="block truncate text-[11px] text-stone-500">{d?.name} · {COUNTRY_NAME[g.country] ?? g.country}{twins > 0 ? ` · mais ${twins} igua${twins > 1 ? "is" : "l"}` : ""}</span></div>
        <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ color: PERIGO_COR[d.danger], background: PERIGO_COR[d.danger] + "1a" }}>perigo {PERIGO[d.danger].toLowerCase()}</span></div>
      <div className="flex flex-wrap items-center gap-1.5"><Dom g={g.gift} />{best && <span className="rounded-full bg-orange-600 px-2 py-0.5 text-[11px] font-bold text-white">melhor para o que você busca</span>}</div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{Object.entries(o.loot).map(([k, [a, b]]) => <span key={k} className="inline-flex items-center gap-1"><Item k={k} bare s={s} /><b className="tabular-nums text-stone-200">{faixa(a, b)}</b></span>)}<span className="inline-flex items-center gap-1"><Item k={g.reg} bare s={s} /><b className="tabular-nums text-stone-200">{faixa(o.reg[0], o.reg[1])}</b></span></div>
      <div className="space-y-1"><Chance icon="reliquia" l="relíquia" v={Math.min(1, o.relic * achar)} max={max("relic") * achar} c="#e879f9" on={goal === "relic"} /><Chance icon="traveler" l="gente nova" v={o.refugee} max={1} c="#38bdf8" on={goal === "refugee"} /><Chance icon="convocar" l="convocação" v={Math.min(1, o.scroll)} max={1} c="#fb923c" on={goal === "scroll"} /><Chance icon="lendario" l="pista" v={o.clue} max={1} c="#fbbf24" on={goal === "clue"} /><Chance icon="alert" l="ferimento" v={o.hurt} max={max("fail") / 4} c="#f87171" on={goal === "safe"} /></div>
      <div className="mt-auto border-t border-stone-800 pt-2 text-[11px] leading-snug text-stone-400"><b className="text-emerald-300">Melhor em:</b> {top.length ? top.map((x) => x.t).join(", ") : "equilibrado, sem um ponto forte sobre os parecidos"}</div>
    </button>
  );
}

// cartões do objetivo escolhido; lugares idênticos viram um só
export function bestPlaces(p: Places, goal: Goal, h: Hours, kind: string, country: string, busy: Set<number>) {
  const by = new Map<string, Place[]>();
  for (const g of p.places) if ((!kind || g.kind === kind) && (!country || g.country === country)) { const k = `${g.kind}.${g.gift}.${g.country}`; by.set(k, [...(by.get(k) ?? []), g]); }
  return [...by.values()].map((l) => { const g = l.find((x) => !busy.has(x.id)) ?? l[0], o = oddsOf(p, g, h); return { g, twins: l.length - 1, v: score(goal, o, g.reg), t: o.relic + o.refugee / 10 }; }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v || b.t - a.t);
}

function Ficha({ s, p, g, h }: { s: GameState; p: Places; g: Place; h: Hours }) {
  const o: Odds = oddsOf(p, g, h), d = s.defs.regions[g.kind], achar = 1 + (s.mods?.achar ?? 0), str = strengths(p, g, h), e = expected(o, g.reg);
  const rel = Object.entries(s.defs.relics ?? {}).filter(([, x]) => x.em.includes(g.kind)).sort((a, b) => b[1].tier - a[1].tier);
  const L = ({ l, v }: { l: React.ReactNode; v: React.ReactNode }) => <div className="flex items-center justify-between gap-2 border-t border-stone-800 py-1.5 first:border-0"><span className="min-w-0 text-stone-300">{l}</span><span className="shrink-0 text-right tabular-nums">{v}</span></div>;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><Dom g={g.gift} /><span className="text-xs text-stone-400">{GIFT[g.gift].d}</span></div>
      {str.length > 0 && <div className="rounded-lg border border-emerald-900 bg-emerald-950/20 p-2 text-xs"><b className="text-emerald-300">No que é melhor</b><ul className="mt-1 list-disc space-y-0.5 pl-4 text-stone-300">{str.map((x) => <li key={x.t}>{x.t}{x.top ? <b className="text-amber-200"> · o melhor do mapa</b> : null}</li>)}</ul></div>}
      <div className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs">
        {Object.entries(o.loot).map(([k, [a, b, c]]) => <L key={k} l={<Item k={k} bare s={s} />} v={<><b>{faixa(a, b)}</b> <span className="text-stone-500">· {c >= 1 ? "certo" : p100(c)}</span></>} />)}
        <L l={<Item k={g.reg} bare s={s} />} v={<><b>{faixa(o.reg[0], o.reg[1])}</b> <span className="text-stone-500">· certo{o.loot[g.reg] ? ` (média ${Math.round(e[g.reg])})` : ""}</span></>} />
        <L l="Relíquia (item raro)" v={<><b className="text-fuchsia-300">{p100(Math.min(1, o.relic * achar))}</b> <span className="text-stone-500">· {o.tiers.map((t, i) => (t > 0 ? `${TIER[(i + 1) as 1].l.toLowerCase()} ${Math.round(t * 100)}%` : "")).filter(Boolean).join(", ")}</span></>} />
        <L l="Alguém para morar na vila" v={<b>{p100(o.refugee)}</b>} /><L l="Pergaminho de convocação" v={<b>{o.scroll > 1 ? `1 certo, 2 com ${p100(o.scroll - 1)}` : p100(o.scroll)}</b>} /><L l="Pista de lendário" v={<b>{p100(o.clue)}</b>} />
        <L l={<span className="text-red-300">{d.peril}: {FALHA[d.fail]}</span>} v={<><b className="text-red-300">{p100(o.hurt)}</b> <span className="text-stone-500">por ninja, ou {p100(o.fail)} se fracassar</span></>} />
      </div>
      {rel.length > 0 && <details className="rounded-lg border border-stone-800 p-2 text-xs"><summary className="cursor-pointer font-semibold text-stone-300">Relíquias que existem aqui ({rel.length})</summary><div className="mt-2 grid gap-1.5 sm:grid-cols-2">{rel.map(([k, x]) => <span key={k} className="flex items-center gap-2"><RelicIcon code={k} d={x} size={28} /><span className="min-w-0 truncate" style={{ color: TIER[x.tier].c }}>{x.name}</span></span>)}</div></details>}
    </div>
  );
}

export function ExpeditionForm({ s, region, h0 = 8, onDone }: { s: GameState; region: { id: number; kind: string; name: string }; h0?: Hours; onDone?: () => void }) {
  const { act } = useGame(), now = useNow(), p = usePlaces();
  const [team, setTeam] = useState<number[]>([]), [h, setH] = useState<Hours>(h0), [busy, setBusy] = useState(false);
  const d = s.defs.regions[region.kind] ?? s.defs.regions.campo, torre = s.buildings.torre?.level ?? 1, g = p?.places.find((x) => x.id === region.id);
  const chance = useMemo(() => teamChance(s, s.residents.filter((r) => team.includes(r.id)), d.danger), [s, team, d]);
  if (torre < 3) return <p className="text-sm text-stone-500">Expedições abrem com a Torre do Kage nível 3.</p>;
  return (
    <div className="space-y-3">
      <HorasTabs h={h} set={setH} />
      {p && g ? <Ficha s={s} p={p} g={g} h={h} /> : <p className="text-sm text-stone-500">{p ? `${d.name} · perigo ${PERIGO[d.danger].toLowerCase()} · ${d.peril}` : "Lendo o relato dos batedores…"}</p>}
      <div><div className="mb-1.5 text-sm font-bold">Quem vai</div><NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={4} minAge={14} note={(r) => `INT ${r.intel} · VEL ${r.speed}${r.gear?.expe ? ` · explorador +${Math.round(r.gear.expe * 100)}%` : ""}`} /></div>
      <div className="sticky bottom-0 -mx-1 space-y-2 rounded-t-xl border-t border-stone-800 bg-stone-950/95 px-1 pt-2">
        <div className="flex items-center gap-3 text-sm"><span className="text-stone-400">Chance de sucesso</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full transition-[width]" style={{ width: `${chance * 100}%`, background: chance >= 0.75 ? "#4ade80" : chance >= 0.45 ? "#facc15" : "#f87171" }} /></div><b data-chance className="w-10 text-right tabular-nums">{team.length ? `${Math.round(chance * 100)}%` : "—"}</b></div>
        <p className="text-[11px] text-stone-500">Conta metade inteligência, um quarto velocidade e um quarto luta. Mais gente e equipe completa ajudam. Os números acima valem quando dá certo.</p>
        <button className="btn w-full" disabled={!team.length || busy} onClick={async () => {
          setBusy(true); const r = await act("kv_expedition", { p_region: region.id, p_ninjas: team, p_hours: h }, `Expedição partiu para ${region.name}.`); setBusy(false);
          if (r !== null) { setTeam([]); onDone?.(); }
        }}><Icon name="expedicao" size={16} />Enviar expedição ({team.length}/4)</button>
      </div>
      <DesignarExpedicao region={region} h={h} chance={(ids) => teamChance(s, s.residents.filter((r) => ids.includes(r.id)), d.danger)} onDone={onDone} />
    </div>
  );
}
