"use client";
// O bônus de quem se gradua nos exames externos: genes (IV) e treino (EV). Nos internos ele não existe, e a tela avisa.
import Link from "next/link";
import { useGame } from "./Game";
import { Icon } from "./Icon";

export function PremioExterno({ kind, interno, irPara }: { kind: "chunin" | "jonin"; interno?: boolean; irPara?: () => void }) {
  const c = useGame().state!.config, b = kind === "chunin" ? c.ext_boost_chunin ?? 3 : c.ext_boost_jonin ?? 4, nome = kind === "chunin" ? "Exame Chunin entre vilas" : "Prova Jounin externa";
  if (interno) return (
    <div data-premio="interno" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-800/70 bg-gradient-to-r from-amber-950/50 to-stone-950 p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-900/60 text-amber-200"><Icon name="sabio" size={20} /></span>
      <p className="min-w-0 flex-1 basis-56 text-sm text-stone-300"><b className="text-amber-200">Aqui não há bônus de genes nem de treino.</b> Quem se gradua no externo ganha +{b} a +{b + 2} em cada gene e no treino.</p>
      {irPara ? <button className="btn btn-sm" onClick={irPara}>Ver a prova externa</button> : <Link href="/exame/" className="btn btn-sm">Ir para o externo</Link>}</div>);
  return (
    <section data-premio="externo" className="panel overflow-hidden border-amber-700/80" style={{ background: "radial-gradient(circle at 0% 0%, #b4530955, transparent 60%), #0c0a09" }}>
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-600 text-stone-950"><Icon name="sabio" size={22} /></span>
        <div className="min-w-0"><h2 className="font-bold text-amber-200">Quem se gradua aqui fica mais forte para sempre</h2><p className="text-xs text-stone-400">Vale só no {nome === "Prova Jounin externa" ? "externo" : "exame entre vilas"}, na hora da graduação. O interno não dá esse bônus.</p></div></div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">{([["1º lugar", b + 2], ["2º e 3º", b + 1], ["Outros aprovados", b]] as const).map(([l, n], i) => (
        <div key={l} className={`rounded-xl border p-2 ${i === 0 ? "border-amber-500 bg-amber-950/60" : "border-stone-800 bg-stone-950/70"}`}><div className="text-[11px] text-stone-400">{l}</div><b className="block text-2xl leading-tight tabular-nums text-amber-200">+{n}</b><div className="text-[11px] leading-tight text-stone-300">em cada gene<br />e no treino</div></div>))}</div>
      <p className="mt-2 text-xs text-stone-400">Os genes vão até 31 e passam para os filhos. O treino aumenta os atributos e o HP.</p>
    </section>);
}
