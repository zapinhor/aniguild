"use client";
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Extrato } from "@/components/Extrato";
import { useRpc } from "@/components/useRpc";
import { AutoTrade, PriceRules, type Trade } from "@/components/AutoTrade";
import { MarketFeed, useMarketLive } from "@/components/MarketLive";
import { Tabs } from "@/components/ui";
import { ago, fmt, stock } from "@/lib/kv";

type Order = { id: number; qty: number; price: number; base?: number; auto?: boolean; village: string; mine: boolean };
type Tab = "livro" | "auto" | "precos" | "extrato";
type Npc = { id: number; name: string; land: string; stock: number; max: number; sells: boolean; buys: boolean; purse: number; price: number | null };
type Oferta = { key: string; id: number; village: string; qty: number; price: number; base?: number; mine: boolean; npc?: Npc };
type Book = { item: string; fee: number; stock: number; ryo: number; npc_buy: number | null; npc_sell: number; npc_limit: number; npcs?: Npc[];
  sells: Order[]; buys: Order[]; deals: { qty: number; price: number; at: string }[];
  mine: { id: number; side: string; item: string; qty: number; filled: number; price: number; auto?: boolean }[] };

const KIND_LABEL: Record<string, string> = { basico: "Básicos", regional: "Regionais", produzido: "Produzidos", raro: "Raros", terra: "Terras raras", fragmento: "Fragmentos" };

// desconto ou acréscimo que a vila dona dá para a sua
function Ajuste({ o }: { o: { price: number; base?: number } }) {
  if (o.base === undefined || o.base === o.price) return null;
  const menos = o.price < o.base;
  return <span title={menos ? "Desconto para a sua vila" : "Preço mais alto para a sua vila"} className={`ml-1 rounded px-1 text-[9px] font-bold ${menos ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>{menos ? "−" : "+"}{Math.round(Math.abs(o.price / o.base - 1) * 100)}%</span>;
}

export default function Mercado() {
  const { state, act, toast, refresh } = useGame();
  const now = useNow();
  const s = state!;
  const [tab, setTab] = useState<Tab>("livro");
  const { data: trade, reload: reloadTrade } = useRpc<Trade>("kv_trade", undefined, tab === "livro" || tab === "extrato" ? 0 : 8000);
  const [item, setItem] = useState("ferro");
  useEffect(() => { const t = new URLSearchParams(window.location.search).get("aba"); if (t === "auto" || t === "precos" || t === "extrato") setTab(t); }, []);
  // ?item=... vindo da aba Recursos (lido depois da navegação, quando a URL já mudou)
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("item"); if (q && s.defs.items[q]) setItem(q); }, [s.defs.items]);
  // negócio fechado com a sua vila: atualiza os recursos do topo; os automáticos não têm aviso próprio
  const { data: live, online, fresh, reload } = useMarketLive<Book>(item, (es) => {
    refresh();
    es.filter((e) => e.auto).slice(0, 2).forEach((e) => toast(e.sold ? `Vendeu ${fmt(e.qty)} ${name(e.item)} para ${e.buyer} por ${e.price} ryō cada.` : `Comprou ${fmt(e.qty)} ${name(e.item)} de ${e.seller} por ${e.price} ryō cada.`, "ok"));
  });
  const b = live?.book.item === item ? live.book : null;
  const pick = (k: string) => { setItem(k); setPrice(0); setAte(0); };
  const [qty, setQty] = useState(10);
  const [price, setPrice] = useState(0), [ate, setAte] = useState(0);   // venda: preço pedido · compra: o máximo por unidade
  const torre = s.buildings.torre?.level ?? 1;
  const name = (k: string) => s.defs.items[k]?.name ?? k;
  const best = b?.sells[0]?.price, bestBuy = b?.buys[0]?.price;
  const p = price || best || s.defs.items[item]?.price || 1, teto = ate || best || b?.npc_buy || s.defs.items[item]?.price || 1;
  // o que já dá para comprar agora até esse valor
  const jaTem = b ? b.sells.filter((o) => !o.mine && o.price <= teto).reduce((t, o) => t + o.qty, 0) + (b.npcs ?? []).reduce((t, n) => t + (n.sells && (n.price ?? b.npc_buy ?? Infinity) <= teto ? n.stock : 0), 0) : 0;

  async function order(side: "compra" | "venda") {
    const r = await act<{ filled: number; left: number; paid: number | null }>("kv_order", { p_side: side, p_item: item, p_qty: qty, p_price: side === "compra" ? teto : p });
    if (r) { toast(side === "compra"
      ? r.filled > 0 ? `Comprou ${fmt(r.filled)} ${name(item)} por ${r.paid} ryō cada.${r.left > 0 ? ` Os outros ${fmt(r.left)} entram sozinhos quando alguém vender por até ${teto}.` : ""}` : `Pedido feito: compra sozinho quando alguém vender ${name(item)} por até ${teto} ryō.`
      : r.filled > 0 ? `Vendeu na hora: ${fmt(r.filled)}.${r.left > 0 ? ` ${fmt(r.left)} ficaram à venda.` : ""}` : "Colocado à venda.", "ok"); await reload(); }
  }
  // todas as ofertas juntas, de jogadores e de vilas NPC
  const ofertas: Oferta[] = b ? [...b.sells.map((o) => ({ key: `o${o.id}`, id: o.id, village: o.village, qty: o.qty, price: o.price, base: o.base, mine: o.mine })),
    ...(b.npcs ?? []).flatMap((n) => { const c = n.price ?? b.npc_buy; return n.sells && c !== null ? [{ key: `n${n.id}`, id: n.id, village: n.name, qty: n.stock, price: c, mine: false, npc: n }] : []; })].sort((x, y) => x.price - y.price) : [];
  async function buyFrom(o: Oferta, n: number) {
    const r = await act<{ qty: number; price: number; total: number; village: string }>("kv_buy_from", { p_order: o.id, p_qty: n });
    if (r) toast(`Comprou ${fmt(r.qty)} ${name(item)} de ${r.village} por ${r.price} ryō cada.`, "ok");
    reload();
  }
  async function npc(side: "compra" | "venda", who: Npc | undefined, n = qty) {
    const r = await act<number>("kv_npc", { p_side: side, p_item: item, p_qty: n, p_npc: who?.id ?? null },
      side === "compra" ? `Comprou ${fmt(n)} ${name(item)}${who ? ` de ${who.name}` : ""}.` : `Vendeu ${fmt(n)} ${name(item)}${who ? ` para ${who.name}` : ""}.`);
    if (r !== null) reload();
  }

  return (
    <div>
      <h1 className="h1">Mercado</h1>
      <p className="sub">Compre e venda com outras vilas. Escolha de qual vila comprar, ou diga até quanto paga e o jogo compra sozinho de quem vender por esse valor ou menos. Taxa de {b ? Math.round(b.fee * 100) : 5}% (comerciantes e alianças baixam). As vilas NPC produzem e negociam sempre, mas cobram caro e pagam pouco — negociar com outros jogadores rende bem mais.</p>
      {torre < 2 && <p className="panel mb-3 border-amber-800 bg-amber-950/30 text-sm">O mercado abre com a Torre do Kage nível 2.</p>}
      <Tabs value={tab} onChange={setTab} items={[["livro", "Comprar e vender"], ["auto", "Comércio automático"], ["precos", "Meus preços"], ["extrato", "Entradas e saídas"]]} />
      {tab === "extrato" && <section className="panel"><Extrato market /></section>}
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
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Maior pedido, até</div><b>{bestBuy ?? "—"}</b></div>
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Vilas NPC, a partir de</div><b className="text-red-300">{b.npc_buy ?? "não vendem"}</b></div>
                <div className="rounded-lg bg-stone-950 p-2"><div className="text-[10px] text-stone-500">Vilas NPC pagam</div><b className="text-stone-400">{b.npc_sell}</b></div>
              </div>
              <label className="block text-xs text-stone-400">Quantidade<input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Math.floor(+e.target.value) || 1))} className="mt-0.5 block w-28 rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2 rounded-xl border border-stone-800 bg-stone-950/60 p-3">
                  <label className="text-xs text-stone-400">Comprar até (ryō cada)<input data-ate type="number" min={0.1} step={0.5} value={ate || ""} placeholder={String(teto)} onChange={(e) => setAte(Math.max(0, +e.target.value))} className="mt-0.5 block w-full rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm" /></label>
                  <p className="flex-1 text-[11px] text-stone-500">Compra sozinho de qualquer vila que vender por até <b className="text-emerald-300">{teto}</b>, começando pela mais barata. {jaTem > 0 ? <>Agora há <b className="text-stone-300">{fmt(jaTem)}</b> dentro desse valor.</> : "Ninguém vende por esse valor agora: o pedido fica esperando."}</p>
                  <button className="btn btn-sm" disabled={torre < 2} onClick={() => order("compra")}>Comprar até {teto} cada</button>
                  <p className="text-[11px] text-stone-500">Reserva {fmt(qty * teto)} ryō. Se sair mais barato, a diferença volta para você.</p>
                </div>
                <div className="flex flex-col gap-2 rounded-xl border border-stone-800 bg-stone-950/60 p-3">
                  <label className="text-xs text-stone-400">Vender por (ryō cada)<input data-por type="number" min={0.1} step={0.5} value={price || ""} placeholder={String(p)} onChange={(e) => setPrice(Math.max(0, +e.target.value))} className="mt-0.5 block w-full rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm" /></label>
                  <p className="flex-1 text-[11px] text-stone-500">Vende para quem aceita pagar <b className="text-red-300">{p}</b> ou mais. {bestBuy !== undefined ? <>O maior pedido de compra vai até <b className="text-stone-300">{bestBuy}</b>.</> : "Ninguém está pedindo este item agora."}</p>
                  <button className="btn-ghost btn-sm" disabled={torre < 2} onClick={() => order("venda")}>Vender por {p} cada</button>
                  <p className="text-[11px] text-stone-500">Total {fmt(qty * p)} ryō, menos {Math.round(b.fee * 100)}% de taxa.</p>
                </div>
              </div>
            </div>
            <div className="panel space-y-2" data-quem>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h3 className="flex items-center gap-1.5 text-sm font-bold"><Icon name="mercado" size={15} />Escolha de quem comprar</h3><span className="text-[11px] text-stone-500">do mais barato ao mais caro</span></div>
              {!ofertas.length ? <p className="text-xs text-stone-500">Ninguém vende {name(item)} agora. Faça um pedido em &quot;Comprar até&quot; e ele fica esperando.</p> : ofertas.map((o) => { const n = Math.min(qty, Math.floor(o.qty)), custo = Math.ceil(n * o.price); return (
                <div key={o.key} className={`flex flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 text-xs ${o.mine ? "border-amber-800 bg-amber-950/20" : "border-stone-800 bg-stone-950/60"}`}>
                  <span className="min-w-0 flex-1 basis-40"><b className="text-sm">{o.mine ? "Sua venda" : o.village}</b>{o.npc && <span className="ml-1.5 rounded bg-stone-800 px-1 text-[9px] font-bold text-stone-400">NPC</span>}<Ajuste o={o} />
                    <br /><span className="text-stone-500"><b className="text-amber-200">{o.price}</b> ryō cada · tem <b className="text-stone-300">{fmt(o.qty)}</b></span></span>
                  {!o.mine && <button className="btn-ghost btn-sm" disabled={torre < 2 || n < 1 || b.ryo < custo} title={b.ryo < custo ? "Faltam ryō" : undefined} onClick={() => (o.npc ? npc("compra", o.npc, n) : buyFrom(o, n))}>Comprar {fmt(n)} ({fmt(custo)} ryō)</button>}
                </div>); })}
            </div>
            <div className="panel space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold"><Icon name="mapa" size={15} />Quem compra de você</h3>
              {b.buys.length === 0 && !b.npcs?.some((n) => n.buys) && <p className="text-xs text-stone-500">Ninguém está comprando {name(item)} agora.</p>}
              {b.buys.slice(0, 12).map((o) => <div key={o.id} className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs ${o.mine ? "border-amber-800 bg-amber-950/20" : "border-stone-800 bg-stone-950/60"}`}><span className="min-w-0 flex-1 truncate"><b className="text-sm">{o.mine ? "Seu pedido" : o.village}</b><Ajuste o={o} /></span><span className="text-stone-400">quer <b className="text-stone-200">{fmt(o.qty)}</b> por até <b className="text-emerald-300">{o.price}</b></span></div>)}
              {b.npcs?.filter((n) => n.buys).map((n) => <div key={n.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-xs"><span className="min-w-0 flex-1 basis-40"><b className="text-sm">{n.name}</b><span className="ml-1.5 rounded bg-stone-800 px-1 text-[9px] font-bold text-stone-400">NPC</span><br /><span className="text-stone-500">paga <b className="text-amber-200">{b.npc_sell}</b> na hora · caixa {fmt(n.purse)} ryō</span></span>
                <button className="btn-ghost btn-sm" disabled={torre < 2 || b.stock < qty} onClick={() => npc("venda", n)}>Vender {fmt(qty)} ({fmt(Math.floor(qty * b.npc_sell))} ryō)</button></div>)}
              <p className="text-[11px] text-stone-500">As vilas NPC produzem sem parar, negociam entre si e também compram as suas ordens de venda que custem até <b className="text-amber-200">{b.npc_limit} cada</b>, enquanto tiverem ryō em caixa.</p>
            </div>
            {b.mine.length > 0 && (
              <div className="panel">
                <h3 className="mb-2 text-sm font-bold">Suas ordens abertas</h3>
                {b.mine.map((o) => (
                  <div key={o.id} className="flex items-center gap-2 border-t border-stone-800 py-1.5 text-xs first:border-0">
                    <span className={o.side === "compra" ? "text-emerald-300" : "text-red-300"}>{o.side}</span>
                    <span>{name(o.item)}</span><span className="tabular-nums">{fmt(o.qty - o.filled)}/{fmt(o.qty)} {o.side === "compra" ? "até" : "por"} {o.price}</span>{o.auto && <span className="rounded bg-orange-950 px-1 text-[9px] font-bold text-orange-300">AUTO</span>}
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
