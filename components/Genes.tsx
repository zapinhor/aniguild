"use client";
// Genes, treino e HP de uma pessoa, e a previsão dos genes dos filhos.
import { GENES, GENE_MAX, geneBonus, geneNota, genePct, genesFilhos, reservas, treinoGanho } from "@/lib/genes";
import type { Resident } from "@/lib/kv";

type G = Pick<Resident, "iv" | "hp">;
export function GeneTag({ r }: { r: G }) {
  const p = genePct(r); if (p === null) return null; const n = geneNota(p);
  return <span title={`Genes ${n.l.toLowerCase()}: ${p}% do máximo`} className="inline-flex items-center rounded border px-1.5 text-[10px] font-bold tabular-nums" style={{ borderColor: `${n.c}88`, color: n.c }}>genes {p}%</span>;
}
export function Genes({ r }: { r: Resident }) {
  const p = genePct(r); if (p === null) return null; const n = geneNota(p), res = reservas(r), ev = r.role === "ninja" ? treinoGanho(r) : 0;
  return (
    <div data-genes className="mt-3 rounded-lg border border-stone-800 bg-stone-950/60 p-3">
      <div className="flex items-end justify-between gap-3"><div><div className="text-[11px] text-stone-500">HP nas lutas</div><b className="text-2xl tabular-nums text-emerald-300">{r.hp ?? "…"}</b></div>
        <div className="text-right"><div className="text-[11px] text-stone-500">Genes</div><b className="text-lg tabular-nums" style={{ color: n.c }}>{p}% <span className="text-sm">{n.l}</span></b></div></div>
      {r.role === "ninja" && <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-stone-400"><span title="Paga os jutsus na luta">Reserva de chakra <b className="tabular-nums text-sky-300">{res.chakra}</b></span><span title="Paga os golpes físicos na luta">Stamina <b className="tabular-nums text-amber-300">{res.stamina}</b></span></div>}
      <div className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">{GENES.map((g, i) => { const v = r.iv![i]; return (
        <div key={g.k}><div className="flex justify-between text-[11px]"><span className="text-stone-400">{g.l}</span><span className="tabular-nums"><b className={v >= 28 ? "text-amber-300" : "text-stone-200"}>{v}</b><span className="text-stone-500">/{GENE_MAX} · +{g.k === "hp" ? v * 2 : geneBonus(v)}</span></span></div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${(v / GENE_MAX) * 100}%`, background: g.c }} /></div></div>); })}</div>
      <p className="mt-2 text-[11px] leading-snug text-stone-500">Os genes já estão somados nos atributos acima. {ev > 0 ? <>{r.is_kage ? "Os treinos e lutas do Kage" : "Academia e treino"} já deram <b className="text-amber-200">+{ev * 2}</b> de HP. </> : null}Os genes melhoram de duas formas: nos filhos, que puxam os pontos fortes dos pais, e ao virar chunin ou jounin em um exame externo.</p>
    </div>);
}
export function GenesFilhos({ a, b, pureza, consang }: { a: Resident; b: Resident; pureza: number; consang: number }) {
  const f = genesFilhos(a, b, pureza, consang); if (!f) return null;
  const n = geneNota(f.pct), top = GENES.map((g, i) => ({ ...g, v: f.iv[i] })).sort((x, y) => y.v - x.v).slice(0, 2);
  return <div data-genes-filhos style={{ color: n.c }}>Genes dos filhos: cerca de <b>{f.pct}%</b> <span className="text-stone-500">(pais {genePct(a)}% e {genePct(b)}%) · fortes em {top.map((t) => t.l).join(" e ")}</span></div>;
}
