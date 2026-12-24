"use client";
// Notas da versão: o que mudou em cada atualização.
import { LOC } from "@/lib/idioma";
import { useEffect } from "react";
import { useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { NOTAS, marcarLida } from "@/lib/notas";

export default function Novidades() {
  const now = useNow(); useEffect(marcarLida, []);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div><h1 className="h1">Notas da versão</h1><p className="sub !mb-0">O que muda no jogo a cada atualização.</p></div>
      {NOTAS.map((n) => { const futura = n.v === "1.0" && new Date(n.em).getTime() > now; return (
        <article key={n.v} data-nota={n.v} className="panel space-y-4 border-orange-900/70">
          <header className="border-b border-stone-800 pb-3"><div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="font-ninja text-2xl text-orange-200">Versão {n.v}: {n.titulo}</h2><time dateTime={n.em} className="text-sm text-stone-400">{(futura ? "Temporada 1 começa dia " : "") + new Date(n.em).toLocaleDateString(LOC, { day: "numeric", month: "long", year: "numeric" })}</time></div>
            <p className="mt-1 text-sm text-stone-300">{n.resumo}</p>
            {futura && <p className="mt-2 rounded-lg border border-orange-800 bg-orange-950/40 px-3 py-2 text-sm text-orange-100">A temporada nova ainda não começou. Os poderes novos já valem na Temporada 0.</p>}</header>
          {n.partes.filter((p) => !p.site || (typeof window !== "undefined" && location.hostname === p.site)).map((p) => <section key={p.t}><h3 className="mb-1.5 flex items-center gap-2 font-bold"><Icon name={p.icon} size={18} className="text-orange-300" />{p.t}</h3>
            <ul className="space-y-1.5 pl-7 text-sm leading-relaxed text-stone-300">{p.l.map((x) => <li key={x} className="list-disc marker:text-stone-600">{x}</li>)}</ul></section>)}
        </article>); })}
    </div>);
}
