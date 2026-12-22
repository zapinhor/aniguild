"use client";
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { AutoTrade, PriceRules, type Trade } from "@/components/AutoTrade";
import { MarketFeed, useMarketLive } from "@/components/MarketLive";
import { Tabs } from "@/components/ui";
import { ago, fmt, stock } from "@/lib/kv";

type Order = { id: number; qty: number; price: number; base?: number; auto?: boolean; village: string; mine: boolean };
type Tab = "livro" | "auto" | "precos";
type Npc = { id: number; name: string; land: string; stock: number; max: number; sells: boolean; buys: boolean; purse: number };
type Book = { item: string; fee: number; stock: number; ryo: number; npc_buy: number | null; npc_sell: number; npc_limit: number; npcs?: Npc[];
  sells: Order[]; buys: Order[]; deals: { qty: number; price: number; at: string }[];
  mine: { id: number; side: string; item: string; qty: number; filled: number; price: number; auto?: boolean }[] };

const KIND_LABEL: Record<string, string> = { basico: "Básicos", regional: "Regionais", produzido: "Produzidos", raro: "Raros" };

export default function Mercado() {
  const { state, act, toast, refresh } = useGame();
  const now = useNow();
  const s = state!;
  const [tab, setTab] = useState<Tab>("livro");
  const { data: trade, reload: reloadTrade } = useRpc<Trade>("kv_trade", undefined, tab === "livro" ? 0 : 8000);
  const [item, setItem] = useState("ferro");
  useEffect(() => { const t = new URLSearchParams(window.location.search).get("aba"); if (t === "auto" || t === "precos") setTab(t); }, []);
  // ?item=... vindo da aba Recursos (lido depois da navegação, quando a URL já mudou)
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("item"); if (q && s.defs.items[q]) setItem(q); }, [s.defs.items]);
  // negócio fechado com a sua vila: atualiza os recursos do topo; os automáticos não têm aviso próprio
  const { data: live, online, fresh, reload } = useMarketLive<Book>(item, (es) => {
    refresh();
    es.filter((e) => e.auto).slice(0, 2).forEach((e) => toast(e.sold ? `Vendeu ${fmt(e.qty)} ${name(e.item)} para ${e.buyer} por ${e.price} ryō cada.` : `Comprou ${fmt(e.qty)} ${name(e.item)} de ${e.seller} por ${e.price} ryō cada.`, "ok"));
  });
  const b = live?.book.item === item ? live.book : null;
  const pick = (k: string) => { setItem(k); setPrice(0); };
  const [qty, setQty] = useState(10);
  const [price, setPrice] = useState(0);
  const torre = s.buildings.torre?.level ?? 1;
  const name = (k: string) => s.defs.items[k]?.name ?? k;
  const best = b?.sells[0]?.price, bestBuy = b?.buys[0]?.price;
  const p = price || best || b?.npc_sell || 1;

  async function order(side: "compra" | "venda") {
    const r = await act<{ filled: number; left: number }>("kv_order", { p_side: side, p_item: item, p_qty: qty, p_price: p });
    if (r) { toast(r.filled > 0 ? `Negociado na hora: ${fmt(r.filled)}. ${r.left > 0 ? `${fmt(r.left)} ficaram no livro.` : ""}` : "Ordem colocada no livro.", "ok"); await reload(); }
  }
  async function npc(side: "compra" | "venda", who?: Npc) {
    const r = await act<number>("kv_npc", { p_side: side, p_item: item, p_qty: qty, p_npc: who?.id ?? null },
      side === "compra" ? `Comprou ${qty} ${name(item)}${who ? ` de ${who.name}` : ""}.` : `Vendeu ${qty} ${name(item)}${who ? ` para ${who.name}` : ""}.`);
    if (r !== null) reload();
  }

  return (
    <div>
      <h1 className="h1">Mercado</h1>
      <p className="sub">Livro de ofertas entre jogadores: ordens de compra e venda se cruzam sozinhas pelo melhor preço. Taxa de {b ? Math.round(b.fee * 100) : 5}% (comerciantes e alianças baixam). As vilas NPC produzem e negociam sempre, mas cobram caro e pagam pouco — negociar com outros jogadores rende bem mais.</p>
      {torre < 2 && <p className="panel mb-3 border-amber-800 bg-amber-950/30 text-sm">O mercado abre com a Torre do Kage nível 2.</p>}
      <Tabs value={tab} onChange={setTab} items={[["livro", "Comprar e vender"], ["auto", "Comércio automático"], ["precos", "Meus preços"]]} />
      {tab === "auto" && (trade ? <AutoTrade s={s} t={trade} reload={reloadTrade} /> : <p className="text-stone-500">Carregando…</p>)}
      {tab === "precos" && (trade ? <PriceRules s={s} t={trade} reload={reloadTrade} /> : <p className="text-stone-500">Carregando…</p>)}
      {tab === "livro" && <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_270px]" data-tut="mercado">
        <div className="md:col-span-2 xl:order-last xl:col-span-1 xl:sticky xl:top-20"><MarketFeed s={s} events={live?.events ?? []} fresh={fresh} online={online} item={item} pick={pick} /></div>
        <div className="space-y-3">
          {Object.entries(KIND_LABEL).map(([kind, label]) => (
            <div key={kind}>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">{label}</div>
              <div className="space-y-1">
                {Object.entries(s.defs.items).filter(([, d]) => d.kind === kind).map(([k, d]) => (
                  <button key={k} onClick={() => pick(k)} className={`flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-xs ${item === k ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-900"}`}>
                    <span>{d.name}{d.country === s.village.country && <span className="ml-1 text-[9px] text-emerald-400">seu país</span>}{live?.items[k] && <span title={`${live.items[k].n} à venda, a partir de ${live.items[k].min} ryō`} className="ml-1 rounded bg-emerald-950 px-1 text-[9px] font-bold text-emerald-300">{live.items[k].n} à venda</span>}</span>
                    <span className="tabular-nums text-stone-400">{fmt(stock(s.village, k))}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {!b ? <p className="text-stone-500">Carregando…</p> : (
          <div className="space-y-4">
            <div className="panel space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">{name(item)}</h2>
                <span className="text-sm text-stone-400">Você tem <b className="text-stone-100">{fmt(b.stock)}</b> · {fmt(b.ryo)} ryō</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Menor venda</div><b>{best ?? "—"}</b></div>
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Maior compra</div><b>{bestBuy ?? "—"}</b></div>
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Vilas NPC vendem por</div><b className="text-red-300">{b.npc_buy ?? "não vendem"}</b></div>
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Vilas NPC pagam</div><b className="text-stone-400">{b.npc_sell}</b></div>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-stone-400">Quantidade<input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value))} className="mt-0.5 block w-24 rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm" /></label>
                <label className="text-xs text-stone-400">Preço unitário<input type="number" min={0.1} step={0.5} value={price || ""} placeholder={String(p)} onChange={(e) => setPrice(+e.target.value)} className="mt-0.5 block w-24 rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm" /></label>
                <span className="pb-2 text-xs text-stone-500">total {fmt(qty * p)} ryō</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn btn-sm" disabled={torre < 2} onClick={() => order("compra")}>Ordem de compra</button>
                <button className="btn-ghost btn-sm" disabled={torre < 2} onClick={() => order("venda")}>Ordem de venda</button>
              </div>
            </div>
            <div className="panel space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold"><Icon name="mapa" size={15} />Vilas NPC</h3>
              <p className="text-[11px] text-stone-500">Produzem sem parar e repõem o estoque com o tempo. Compram por {b.npc_sell} e vendem por {b.npc_buy ?? "—"} cada — bem pior que o livro de ofertas. Elas também negociam entre si e compram as suas ordens de venda que custem até <b className="text-amber-200">{b.npc_limit} cada</b>, enquanto tiverem ryō em caixa.</p>
              {!b.npcs?.length ? <p className="text-xs text-stone-500">Nenhuma vila NPC negocia esse item.</p> : b.npcs.map((n) => (
                <div key={n.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-xs">
                  <span className="min-w-0 flex-1"><b className="text-sm">{n.name}</b>
                    <br /><span className="text-stone-500">{n.sells ? <>estoque <b className="text-stone-300">{fmt(n.stock)}</b>/{fmt(n.max)}</> : "não vende"}{n.buys ? <> · compra (caixa {fmt(n.purse)} ryō)</> : ""}</span></span>
                  {n.sells && b.npc_buy !== null && <button className="btn-ghost btn-sm" disabled={torre < 2 || n.stock < qty} onClick={() => npc("compra", n)}>Comprar {fmt(qty)} ({fmt(Math.ceil(qty * b.npc_buy))})</button>}
                  {n.buys && <button className="btn-ghost btn-sm" disabled={torre < 2 || b.stock < qty} onClick={() => npc("venda", n)}>Vender {fmt(qty)} ({fmt(Math.floor(qty * b.npc_sell))})</button>}
                </div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {([["Vendendo", b.sells, "text-red-300"], ["Comprando", b.buys, "text-emerald-300"]] as const).map(([t, list, c]) => (
                <div key={t} className="panel">
                  <h3 className="mb-2 text-sm font-bold">{t}</h3>
                  {list.length === 0 ? <p className="text-xs text-stone-500">Ninguém.</p> : (
                    <table className="w-full text-xs"><tbody>
                      {list.slice(0, 12).map((o) => <tr key={o.id} className={o.mine ? "text-amber-200" : ""}><td className={`tabular-nums ${c}`}>{o.price}{o.base !== undefined && o.base !== o.price && <span title={o.price < o.base ? "Desconto para a sua vila" : "Preço mais alto para a sua vila"} className={`ml-1 rounded px-1 text-[9px] font-bold ${o.price < o.base ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>{o.price < o.base ? "−" : "+"}{Math.round(Math.abs(o.price / o.base - 1) * 100)}%</span>}</td><td className="tabular-nums">{fmt(o.qty)}</td><td className="truncate text-right text-stone-500">{o.mine ? "você" : o.village}</td></tr>)}
                    </tbody></table>
                  )}
                </div>
              ))}
            </div>
            {b.mine.length > 0 && (
              <div className="panel">
                <h3 className="mb-2 text-sm font-bold">Suas ordens abertas</h3>
                {b.mine.map((o) => (
                  <div key={o.id} className="flex items-center gap-2 border-t border-stone-800 py-1.5 text-xs first:border-0">
                    <span className={o.side === "compra" ? "text-emerald-300" : "text-red-300"}>{o.side}</span>
                    <span>{name(o.item)}</span><span className="tabular-nums">{fmt(o.qty - o.filled)}/{fmt(o.qty)} @ {o.price}</span>{o.auto && <span className="rounded bg-orange-950 px-1 text-[9px] font-bold text-orange-300">AUTO</span>}
                    <button className="ml-auto text-stone-400 hover:text-red-300" onClick={() => act("kv_order_cancel", { p_id: o.id }, "Ordem cancelada.").then(() => reload())}><Icon name="logout" size={13} /> cancelar</button>
                  </div>
                ))}
              </div>
            )}
            {b.deals.length > 0 && (
              <div className="panel">
                <h3 className="mb-2 text-sm font-bold">Últimos negócios</h3>
                <div className="flex flex-wrap gap-2 text-xs">{b.deals.map((d, i) => <span key={i} className="rounded bg-stone-900 px-2 py-1">{fmt(d.qty)} @ {d.price} <span className="text-stone-500">{ago(d.at, now)}</span></span>)}</div>
              </div>
            )}
          </div>
        )}
      </div>}
    </div>
  );
}
