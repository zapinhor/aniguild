"use client";
// Recursos das terras raras que podem ser usados na hora: o que cada um faz, quanto gasta e o que está valendo.
import Link from "next/link";
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { Item } from "./ui";
import { fmt, itemName, stock, until } from "@/lib/kv";

type Brew = { on: Record<string, string>; defs: Record<string, { h: number; q?: number; txt: string; hide?: boolean }> };
export function Preparos() {
  const { state, act } = useGame(), s = state!, now = useNow(), { data: d, reload } = useRpc<Brew>("kv_brew_view"), [busy, setBusy] = useState(""), [tudo, setTudo] = useState(false);
  if (!d) return null;
  const vale = (k: string) => !!d.on[k] && new Date(d.on[k]).getTime() > now, mundo = Object.entries(d.defs).filter(([k, x]) => x.hide && vale(k)), l = Object.entries(d.defs).filter(([, x]) => !x.hide && x.q).sort((a, b) => +vale(b[0]) - +vale(a[0]) || stock(s.village, b[0]) / b[1].q! - stock(s.village, a[0]) / a[1].q!), tem = l.filter(([k]) => stock(s.village, k) > 0 || vale(k)), show = tudo ? l : tem;
  return <section className="mt-8" data-preparos><h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Icon name="globo" size={18} />Recursos das terras raras</h2><p className="mb-3 text-xs text-stone-500">Além de virarem armas na <Link href="/forja/" className="text-orange-300 underline">forja</Link>, eles podem ser usados pela vila. Vêm das <Link href="/terras/" className="text-orange-300 underline">terras raras</Link>, dos raids e do mercado.</p>
    {mundo.map(([k, x]) => <p key={k} className={`mb-2 rounded-xl border p-2.5 text-sm ${k === "vitoria" ? "border-amber-600 bg-amber-950/30" : "border-red-800 bg-red-950/30"}`}>{x.txt} <b>Faltam {until(d.on[k], now)}.</b></p>)}
    {!show.length && <p className="text-sm text-stone-500">Sua vila ainda não tem nenhum desses recursos.</p>}
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{show.map(([k, x]) => { const have = stock(s.village, k), on = vale(k), ok = have >= x.q!; return <div key={k} data-preparo={k} className={`flex flex-col gap-1.5 rounded-xl border p-3 text-xs ${on ? "border-teal-600 bg-teal-950/30" : "border-stone-800 bg-stone-950/60"}`}><div className="flex items-center justify-between gap-2"><span className="font-bold"><Item k={k} s={s} bare /></span><span className={`tabular-nums ${ok ? "text-stone-200" : "text-stone-500"}`}>{fmt(have)} de {x.q}</span></div><p className="flex-1 text-stone-400">{x.txt}</p>
      {on ? <b className="text-teal-300">Valendo por mais {until(d.on[k], now)}</b> : <button className="btn-ghost btn-sm" disabled={!!busy || !ok} onClick={async () => { setBusy(k); const r = await act("kv_brew_use", { p_item: k }, `${itemName(s, k)}: usado!`); setBusy(""); if (r !== null) reload(); }}>{ok ? `Usar ${x.q}` : `Faltam ${fmt(Math.ceil(x.q! - have))}`}</button>}</div>; })}</div>
    <button className="mt-2 text-xs text-orange-300 hover:underline" onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar só o que eu tenho" : `Ver os ${l.length} recursos e o que fazem`}</button></section>;
}
