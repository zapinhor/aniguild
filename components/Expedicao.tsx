"use client";
// Expedições: cartões de lugares que se comparam, ficha completa do lugar e envio da equipe com a chance ao vivo.
import { horasMin, ritmo } from "@/lib/apoio";
import { useMemo, useState } from "react";
import { DesignarExpedicao } from "./Automaticas";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { LeitosEscolha, type Leito } from "./Leitos";
import { RelicIcon } from "./RelicIcon";
import { Item, NinjaPicker } from "./ui";
import { COUNTRY_NAME, REGION_KIND, type GameState } from "@/lib/kv";
import { GIFT, expected, oddsOf, p100, score, strengths, teamChance, usePlaces, type Goal, type Hours, type Odds, type Place, type Places } from "@/lib/places";
import { TIER } from "@/lib/relics";

export const PERIGO = ["", "Fácil", "Médio", "Difícil", "Mortal"], PERIGO_COR = ["", "#4ade80", "#facc15", "#fb923c", "#f87171"];
const FALHA: Record<string, string> = { ferido_leve: "voltar ferido", atraso: "voltar ferido", ferido_grave: "ferimento grave ou morte", captura: "ferimento ou captura", morte: "ferimento ou morte" };
export function HorasTabs({ h, set }: { h: Hours; set: (h: Hours) => void }) { const k = ritmo(useGame().state!); return <div className="flex gap-1">{([2, 8, 24] as const).map((x) => <button key={x} type="button" aria-pressed={h === x} onClick={() => set(x)} className={`flex-1 rounded-lg border px-3 py-1.5 text-sm ${h === x ? "border-red-500 bg-red-950/40" : "border-stone-700 text-stone-400"}`}>{x} horas{k < 1 && <span className="block text-[11px] text-amber-200">volta em {horasMin(x * 60 * k)}</span>}</button>)}</div>; }
const faixa = (a: number, b: number) => (Math.round(a) === Math.round(b) ? `${Math.round(a)}` : `${Math.round(a).toLocaleString("pt-BR")} a ${Math.round(b).toLocaleString("pt-BR")}`);

const Dom = ({ g }: { g: string }) => <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ color: GIFT[g].c, background: GIFT[g].c + "1f" }}><Icon name={GIFT[g].icon} size={12} />{GIFT[g].l}</span>;

// linha compacta: o essencial para comparar; o resto fica na ficha, ao tocar
export function PlaceRow({ s, p, g, h, best, twins, onPick }: { s: GameState; p: Places; g: Place; h: Hours; best: boolean; twins: number; onPick: () => void }) {
  const o = oddsOf(p, g, h), achar = 1 + (s.mods?.achar ?? 0), itens = [...Object.entries(o.loot).map(([k, [a, b]]) => [k, a, b] as const), ...(o.loot[g.reg] ? [] : [[g.reg, o.reg[0], o.reg[1]] as const])].slice(0, 3);
  const num = (icon: string, v: number, c: string, t: string) => <span title={t} aria-label={`${t}: ${p100(v)}`} className="inline-flex items-center gap-1 tabular-nums"><span style={{ color: c }}><Icon name={icon} size={12} /></span>{p100(v)}</span>;
  return (
    <button type="button" data-lugar={`${g.kind}.${g.gift}`} onClick={onPick} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-left transition hover:border-stone-500 ${best ? "border-orange-600 bg-orange-950/20" : "border-stone-800 bg-stone-950/40"}`}>
      <span className="flex min-w-0 items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: REGION_KIND[g.kind]?.color }} /><b className="truncate text-sm">{g.name}</b><span title={GIFT[g.gift].d} className="hidden shrink-0 items-center gap-1 text-[11px] font-semibold sm:inline-flex" style={{ color: GIFT[g.gift].c }}><Icon name={GIFT[g.gift].icon} size={11} />{GIFT[g.gift].l}</span></span>
      <span className="flex items-center gap-2.5 text-xs text-stone-300">{num("reliquia", Math.min(1, o.relic * achar), "#e879f9", "Chance de relíquia")}{num("traveler", o.refugee, "#38bdf8", "Chance de gente nova")}{num("alert", o.hurt, "#f87171", "Risco de ferimento")}</span>
      <span className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-stone-500"><span>{s.defs.regions[g.kind]?.name} · {COUNTRY_NAME[g.country] ?? g.country}{twins > 0 ? ` · mais ${twins} igua${twins > 1 ? "is" : "l"}` : ""}</span><span className="sm:hidden" style={{ color: GIFT[g.gift].c }}>{GIFT[g.gift].l}</span>{itens.map(([k, a, b]) => <span key={k} className="inline-flex items-center gap-1 text-stone-300"><Item k={k} bare s={s} /><b className="tabular-nums">{faixa(a, b)}</b></span>)}{best && <b className="text-orange-300">melhor do nível</b>}</span>
    </button>);
}

// cartões do objetivo escolhido; lugares idênticos viram um só
export function bestPlaces(p: Places, goal: Goal, h: Hours, kind: string, country: string, busy: Set<number>) {
  const by = new Map<string, Place[]>();
  for (const g of p.places) if ((!kind || g.kind === kind) && (!country || g.country === country)) { const k = `${g.kind}.${g.gift}.${g.country}`; by.set(k, [...(by.get(k) ?? []), g]); }
  return [...by.values()].map((l) => { const g = l.find((x) => !busy.has(x.id)) ?? l[0], o = oddsOf(p, g, h); return { g, twins: l.length - 1, v: score(goal, o, g.reg), t: o.relic + o.refugee / 10 }; }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v || b.t - a.t);
}

function Ficha({ s, p, g, h }: { s: GameState; p: Places; g: Place; h: Hours }) {
  const o: Odds = oddsOf(p, g, h), d = s.defs.regions[g.kind], achar = 1 + (s.mods?.achar ?? 0), str = strengths(p, g, h), e = expected(o, g.reg);
  const rel = Object.entries(s.defs.relics ?? {}).filter(([, x]) => x.em?.includes(g.kind)).sort((a, b) => b[1].tier - a[1].tier);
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
  const [team, setTeam] = useState<number[]>([]), [h, setH] = useState<Hours>(h0), [busy, setBusy] = useState(false), [leito, setLeito] = useState<Leito | null>(null);
  const d = s.defs.regions[region.kind] ?? s.defs.regions.campo, torre = s.buildings.torre?.level ?? 1, g = p?.places.find((x) => x.id === region.id);
  const chance = useMemo(() => teamChance(s, s.residents.filter((r) => team.includes(r.id)), d.danger), [s, team, d]);
  // mesma conta do banco: parte de quem se machuca morre, conforme o lugar
  const risco = p && g ? oddsOf(p, g, h).fail * (d.fail === "morte" ? 0.4 : d.fail === "ferido_grave" ? 0.15 : 0) : 0;
  if (torre < 3) return <p className="text-sm text-stone-500">Expedições abrem com a Torre do Kage nível 3.</p>;
  return (
    <div className="space-y-3">
      <HorasTabs h={h} set={setH} />
      {p && g ? <Ficha s={s} p={p} g={g} h={h} /> : <p className="text-sm text-stone-500">{p ? `${d.name} · nível ${PERIGO[d.danger].toLowerCase()} · ${d.peril}` : "Lendo o relato dos batedores…"}</p>}
      <div><div className="mb-1.5 text-sm font-bold">Quem vai</div><NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={4} minAge={14} note={(r) => `INT ${r.intel} · VEL ${r.speed}${r.gear?.expe ? ` · explorador +${Math.round(r.gear.expe * 100)}%` : ""}`} /></div>
      <LeitosEscolha region={region.id} n={team.length} risk={risco} sel={leito} onSel={setLeito} />
      <div className="sticky bottom-0 -mx-1 space-y-2 rounded-t-xl border-t border-stone-800 bg-stone-950/95 px-1 pt-2">
        <div className="flex items-center gap-3 text-sm"><span className="text-stone-400">Chance de sucesso</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full transition-[width]" style={{ width: `${chance * 100}%`, background: chance >= 0.75 ? "#4ade80" : chance >= 0.45 ? "#facc15" : "#f87171" }} /></div><b data-chance className="w-10 text-right tabular-nums">{team.length ? `${Math.round(chance * 100)}%` : "—"}</b></div>
        <p className="text-[11px] text-stone-500">Conta metade inteligência, um quarto velocidade e um quarto luta. Mais gente e equipe completa ajudam. Os números acima valem quando dá certo.</p>
        <button className="btn w-full" disabled={!team.length || busy} onClick={async () => {
          setBusy(true); const r = await act("kv_hosp_go", { p_host: leito?.id ?? null, p_price: leito?.price ?? null, p_region: region.id, p_ids: team, p_hours: h }, `Expedição partiu para ${region.name}.`); setBusy(false);
          if (r !== null) { setTeam([]); onDone?.(); }
        }}><Icon name="expedicao" size={16} />Enviar expedição ({team.length}/4){leito && leito.price > 0 && team.length ? ` · leitos ${Math.round(leito.price * team.length)} ryō` : ""}</button>
      </div>
      <DesignarExpedicao region={region} h={h} chance={(ids) => teamChance(s, s.residents.filter((r) => ids.includes(r.id)), d.danger)} onDone={onDone} />
    </div>
  );
}
