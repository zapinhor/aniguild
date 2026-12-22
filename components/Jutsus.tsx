"use client";
import { ELEMENTS, FX_COLOR, fxOf } from "@/lib/jutsu";
import { sfxMove } from "@/lib/sfx";

export type Kit = { elements: string[]; jutsus: { n: string; own?: boolean }[] };
export function Elements({ list }: { list: string[] }) {
  if (!list.length) return <span className="text-xs text-stone-500">sem elemento: luta com o corpo e com ferramentas</span>;
  return <div className="flex flex-wrap gap-1.5">{list.map((e) => <span key={e} className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold capitalize" style={{ borderColor: ELEMENTS[e]?.c, color: ELEMENTS[e]?.c }}><b className="font-serif text-sm">{ELEMENTS[e]?.k}</b>{e}</span>)}</div>;
}
export function JutsuList({ list }: { list: { n: string; own?: boolean }[] }) {
  return <div className="flex flex-wrap gap-1.5">{list.map((j, i) => <button key={j.n + i} title="Tocar o som" onClick={() => sfxMove(j.n)} className="rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-left text-xs hover:bg-stone-800" style={{ borderLeft: `3px solid ${FX_COLOR[fxOf(j.n)]}` }}>{j.own && <span className="mr-1 text-amber-300">★</span>}{j.n}</button>)}</div>;
}
