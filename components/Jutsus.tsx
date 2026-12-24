"use client";
import { useState } from "react";
import { ELEMENTS, FX_COLOR, fxOf } from "@/lib/jutsu";
import { sfxMove } from "@/lib/sfx";
import { EFEITO } from "@/lib/luta/vida";
import { CUSTO, RANKJ, RANK_COR, quando } from "@/lib/genes";

export type Jutsu = { n: string; own?: boolean; fx?: string | null; rk?: number; tp?: string; nv?: number };
export type Kit = { elements: string[]; jutsus: Jutsu[]; next?: Jutsu[]; lv?: number };
export function Elements({ list }: { list: string[] }) {
  if (!list.length) return <span className="text-xs text-stone-500">sem elemento: luta com o corpo e com ferramentas</span>;
  return <div className="flex flex-wrap gap-1.5">{list.map((e) => <span key={e} className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold capitalize" style={{ borderColor: ELEMENTS[e]?.c, color: ELEMENTS[e]?.c }}><b className="font-serif text-sm">{ELEMENTS[e]?.k}</b>{e}</span>)}</div>;
}
export const Rank = ({ rk }: { rk: number }) => <b title={`Rank ${RANKJ[rk]}`} className="mr-1.5 inline-grid h-4 w-4 shrink-0 place-items-center rounded text-[10px] text-stone-950" style={{ background: RANK_COR[RANKJ[rk]] }}>{RANKJ[rk]}</b>;
function Botoes({ list }: { list: Jutsu[] }) {
  const [tudo, setTudo] = useState(false), ord = [...list].sort((a, b) => (b.rk ?? 0) - (a.rk ?? 0)), corta = !tudo && ord.length > 12;
  return <div className="flex flex-wrap gap-1.5">{(corta ? ord.slice(0, 10) : ord).map((j, i) => <button key={j.n + i} title={j.fx && EFEITO[j.fx] ? EFEITO[j.fx].d : undefined} onClick={() => sfxMove(j.n)} className="rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-left text-xs hover:bg-stone-800" style={{ borderLeft: `3px solid ${FX_COLOR[fxOf(j.n)]}` }}>
    <span className="flex items-center">{j.rk !== undefined && <Rank rk={j.rk} />}{j.own && <span className="mr-1 text-amber-300">★</span>}{j.n}</span>{j.rk !== undefined && <span className="block text-[10px] text-stone-500">{j.fx && EFEITO[j.fx] && <b style={{ color: EFEITO[j.fx].c }}>{EFEITO[j.fx].l} · </b>}gasta {CUSTO[j.rk]}</span>}</button>)}
    {corta && <button className="rounded-lg border border-dashed border-stone-700 px-2 py-1 text-xs text-stone-300 hover:bg-stone-800" onClick={() => setTudo(true)}>Mostrar mais {ord.length - 10}</button>}</div>;
}
export function JutsuList({ list, next, dica = true }: { list: Jutsu[]; next?: Jutsu[]; dica?: boolean }) {
  if (!list.some((j) => j.tp)) return <Botoes list={list} />;
  const fx = [...new Set(list.map((j) => j.fx).filter((k): k is string => !!k && !!EFEITO[k]))];
  return <div data-golpes className="space-y-2.5">{([["j", "Jutsus", "força vem do Poder, gastam chakra"], ["f", "Golpes físicos", "força vem do Ataque, gastam stamina"]] as const).map(([k, l, d]) => { const x = list.filter((j) => j.tp === k); return x.length > 0 && <div key={k}><div className="mb-1 text-xs"><b>{l} ({x.length})</b> <span className="text-stone-500">{d}</span></div><Botoes list={x} /></div>; })}
    {!!next?.length && <div data-proximos><div className="mb-1 text-xs"><b>Próximos a aprender</b></div><ul className="space-y-1 text-xs text-stone-400">{next.map((j) => <li key={j.n} className="flex flex-wrap items-center gap-x-2"><span className="flex items-center text-stone-300">{j.rk !== undefined && <Rank rk={j.rk} />}{j.own && <span className="mr-1 text-amber-300">★</span>}{j.n}</span><span className="text-stone-500">{quando(j.nv ?? 0)}</span></li>)}</ul></div>}
    {dica && fx.length > 0 && <details className="text-[11px] text-stone-400"><summary className="cursor-pointer text-stone-300">O que cada efeito faz</summary><ul className="mt-1 space-y-0.5">{fx.map((k) => <li key={k}><b style={{ color: EFEITO[k].c }}>{EFEITO[k].l}:</b> {EFEITO[k].d}</li>)}</ul></details>}</div>;
}
