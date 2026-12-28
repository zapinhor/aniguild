"use client";
// Extrato do ryō: entradas e saídas por motivo e a lista dos últimos lançamentos. No Mercado mostra só vendas e compras.
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { ago, fmt, itemName } from "@/lib/kv";

type Row = { id: number; at: string; cat: string; v: number; back: boolean; item: string | null; qty: number | null; price: number | null; other: string | null };
type Data = { since: string | null; cats: { cat: string; in: number; out: number; n: number }[]; rows: Row[]; items: { item: string; sq: number; sv: number; bq: number; bv: number }[] | null };
const CAT: Record<string, [string, string]> = {
  imposto: ["Impostos", "ryo"], salario: ["Salário dos ninjas", "moradores"], patrulha: ["Patrulha", "shield"], missao: ["Missões", "missoes"], expedicao: ["Expedições", "expedicao"],
  venda: ["Vendas", "mercado"], compra: ["Compras", "bag"], rota: ["Rotas de comércio", "mapa"], leilao: ["Leilões", "mercado"], aposta: ["Apostas", "ranking"], construcao: ["Construções", "martelo"],
  kage: ["Meu Kage", "crown"], reserva: ["Reserva natural", "reserva"], hospital: ["Leitos de hospital", "hospital"], negocio: ["Negócios entre vilas", "diplomacia"], casamento: ["Casamentos", "heart"], cla: ["Rituais de clã", "sabio"], guerra: ["Ataques e emboscadas", "guerra"], terra: ["Terras raras", "globo"], forja: ["Forja", "martelo"],
  ameaca: ["Ameaça do país", "guerra"], lendario: ["Lendários", "lendario"], presente: ["Presentes", "heart"], alianca: ["Aliança", "diplomacia"], festival: ["Festival", "fest"], conselho: ["Pedidos do povo", "conselho"],
  obrapais: ["Obra do país", "obrapais"], meta: ["Metas do dia", "lendario"], codigo: ["Códigos e convites", "scroll"], fundacao: ["Fundação da vila", "shield"], passe: ["Passe de batalha", "lendario"], outros: ["Outros", "ryo"],
};
const cat = (c: string) => CAT[c] ?? CAT.outros;
const val = (n: number) => (Math.abs(n) < 100 ? Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : fmt(Math.abs(n)));
const Valor = ({ n }: { n: number }) => <b className={`shrink-0 tabular-nums ${n >= 0 ? "text-emerald-300" : "text-red-300"}`}>{n >= 0 ? "+" : "−"}{val(n)}</b>;

export function Extrato({ market = false }: { market?: boolean }) {
  const { state } = useGame(), now = useNow(), s = state!;
  const [days, setDays] = useState(1), [f, setF] = useState<string | null>(null);
  const { data } = useRpc<Data>("kv_cashflow", { p_days: days, p_market: market, p_cat: f }, 30000);
  if (s.village.master) return <p className="text-sm text-stone-400">A vila Mestre tem ryō infinito, então não tem extrato.</p>;
  if (!data) return <p className="py-6 text-center text-sm text-stone-500">Abrindo o extrato…</p>;
  const ent = data.cats.reduce((a, c) => a + c.in, 0), sai = data.cats.reduce((a, c) => a + c.out, 0), saldo = ent - sai, max = Math.max(1, ...data.cats.map((c) => Math.max(c.in, c.out)));
  const novo = !market && data.since && now - new Date(data.since).getTime() < days * 86400000;
  const nome = (k: string) => itemName(s, k);
  const detalhe = (r: Row) => {
    if (r.item && r.cat === "venda") return `${fmt(r.qty ?? 0)} ${nome(r.item)} para ${r.other ?? "outra vila"}, a ${val(r.price ?? 0)} cada`;
    if (r.item && r.other === "pedido") return `Pedido de ${fmt(r.qty ?? 0)} ${nome(r.item)}, até ${val(r.price ?? 0)} cada`;
    if (r.item) return `${fmt(r.qty ?? 0)} ${nome(r.item)} de ${r.other ?? "outra vila"}, a ${val(r.price ?? 0)} cada`;
    if (r.back) return r.cat === "compra" ? "Voltou: pagou menos que o limite ou cancelou o pedido" : "Devolvido";
    return ["imposto", "salario", "patrulha"].includes(r.cat) ? "Soma da hora" : null;
  };
  const Lista = ({ lado }: { lado: "in" | "out" }) => {
    const l = data.cats.filter((c) => c[lado] >= 0.5).sort((a, b) => b[lado] - a[lado]);
    return (
      <div className="min-w-0"><h3 className={`mb-1.5 text-sm font-bold ${lado === "in" ? "text-emerald-300" : "text-red-300"}`}>{lado === "in" ? "Entradas" : "Saídas"}</h3>
        {l.length === 0 ? <p className="text-xs text-stone-500">Nada neste período.</p> : <div className="space-y-1">{l.map((c) => (
          <button key={c.cat} data-cat={c.cat} aria-pressed={f === c.cat} onClick={() => setF(f === c.cat ? null : c.cat)} className={`block w-full rounded-lg border px-2 py-1.5 text-left text-xs ${f === c.cat ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}>
            <span className="flex items-center gap-1.5"><Icon name={cat(c.cat)[1]} size={14} className="text-stone-400" /><span className="min-w-0 flex-1 truncate">{cat(c.cat)[0]}</span><Valor n={lado === "in" ? c.in : -c.out} /></span>
            <span className="mt-1 block h-1 overflow-hidden rounded-full bg-stone-800"><span className={`block h-full rounded-full ${lado === "in" ? "bg-emerald-600" : "bg-red-700"}`} style={{ width: `${Math.max(2, (c[lado] / max) * 100)}%` }} /></span>
          </button>))}</div>}</div>);
  };
  return (
    <div data-extrato className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">{([[1, "24 horas"], [7, "7 dias"]] as [number, string][]).map(([d, l]) => <button key={d} onClick={() => setDays(d)} className={`chip ${days === d ? "chip-on" : ""}`}>{l}</button>)}</div>
      <div className="grid grid-cols-3 gap-2 text-center text-xs text-stone-400">
        <div className="rounded-lg bg-stone-900 p-2">{market ? "Vendeu" : "Entrou"}<b className="block text-base tabular-nums text-emerald-300 sm:text-lg">+{val(ent)}</b></div>
        <div className="rounded-lg bg-stone-900 p-2">{market ? "Comprou" : "Saiu"}<b className="block text-base tabular-nums text-red-300 sm:text-lg">−{val(sai)}</b></div>
        <div className="rounded-lg bg-stone-900 p-2">Saldo<b className={`block text-base tabular-nums sm:text-lg ${saldo >= 0 ? "text-stone-100" : "text-red-300"}`}>{saldo >= 0 ? "+" : "−"}{val(saldo)}</b></div>
      </div>
      {novo && <p className="text-xs text-amber-200">O extrato começou {ago(data.since!, now)}. Do mercado já há negócios anteriores; impostos, missões e o resto contam a partir daí.</p>}
      {!market && <div className="grid grid-cols-2 gap-3"><Lista lado="in" /><Lista lado="out" /></div>}
      {market && <>
        <div className="flex flex-wrap gap-1.5">{([[null, "Tudo"], ["venda", "Vendas"], ["compra", "Compras"]] as [string | null, string][]).map(([k, l]) => <button key={l} onClick={() => setF(k)} className={`chip ${f === k ? "chip-on" : ""}`}>{l}</button>)}</div>
        {!!data.items?.length && <div><h3 className="mb-1.5 text-sm font-bold">Por item</h3><div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{data.items.filter((i) => f === null || (f === "venda" ? i.sq > 0 : i.bq > 0)).map((i) => (
          <div key={i.item} className="rounded-lg border border-stone-800 px-2.5 py-2 text-xs"><b className="text-sm">{nome(i.item)}</b>
            {i.sq > 0 && f !== "compra" && <div className="flex justify-between gap-2 text-stone-300"><span>vendeu {fmt(i.sq)}</span><Valor n={i.sv} /></div>}
            {i.bq > 0 && f !== "venda" && <div className="flex justify-between gap-2 text-stone-300"><span>comprou {fmt(i.bq)}</span><Valor n={-i.bv} /></div>}</div>))}</div>
          <p className="mt-1 text-[11px] text-stone-500">Por item é o valor do negócio, antes da taxa. O total e a lista abaixo já descontam a taxa das vendas.</p></div>}
      </>}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2"><h3 className="text-sm font-bold">{f && !market ? cat(f)[0] : "Últimos lançamentos"}</h3>{f && !market && <button className="text-xs text-stone-400 underline" onClick={() => setF(null)}>ver tudo</button>}</div>
        {data.rows.length === 0 ? <p className="text-sm text-stone-500">Nada neste período.</p> : <div className="max-h-80 divide-y divide-stone-800 overflow-y-auto rounded-lg border border-stone-800">{data.rows.map((r) => { const d = detalhe(r); return (
          <div key={r.id} className="flex items-center gap-2 px-2.5 py-1.5 text-xs"><Icon name={cat(r.cat)[1]} size={15} className="text-stone-500" />
            <div className="min-w-0 flex-1"><div className="font-semibold">{cat(r.cat)[0]}</div>{d && <div className="text-[11px] text-stone-400">{d}</div>}</div>
            <div className="shrink-0 text-right"><Valor n={r.v} /><div className="text-[10px] text-stone-500">{ago(r.at, now)}</div></div></div>); })}</div>}
      </div>
    </div>);
}
