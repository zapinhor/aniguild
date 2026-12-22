"use client";
// Mercado ao vivo: busca o livro e os acontecimentos a cada poucos segundos enquanto a aba está visível.
import { useCallback, useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/supabase";
import { ago, fmt, type GameState } from "@/lib/kv";
import { useNow } from "./Game";
import { Icon } from "./Icon";

const EVERY = 4000;
export type MarketEvent = { id: number; at: string; kind: "venda" | "compra" | "negocio" | "retirou" | "estoque"; item: string; qty: number; price: number | null; auto: boolean; seller: string | null; buyer: string | null; npc: boolean; mine: boolean; sold: boolean };
export type LiveMarket<B> = { book: B; items: Record<string, { n: number; min: number }>; events: MarketEvent[] };

export function useMarketLive<B>(item: string, onDeal: (e: MarketEvent[]) => void) {
  const [data, setData] = useState<LiveMarket<B> | null>(null);
  const [online, setOnline] = useState(true);
  const [fresh, setFresh] = useState<Set<number>>(new Set());   // ids que chegaram agora, para piscar
  const seq = useRef(0), shown = useRef(0), top = useRef<number | null>(null), deal = useRef(onDeal);
  deal.current = onDeal;
  const load = useCallback(async () => {
    const n = ++seq.current;
    try {
      const r = await rpc<LiveMarket<B>>("kv_market_live", { p_item: item });
      if (n < shown.current) return;   // resposta atrasada
      shown.current = n;
      if (top.current !== null) {
        const news = r.events.filter((e) => e.id > top.current!);
        if (news.length) { setFresh(new Set(news.map((e) => e.id))); const mine = news.filter((e) => e.mine && e.kind === "negocio"); if (mine.length) deal.current(mine); }
      }
      top.current = Math.max(top.current ?? 0, r.events[0]?.id ?? 0);
      setData(r); setOnline(true);
    } catch { setOnline(false); }
  }, [item]);
  useEffect(() => {
    let stop = false, t: ReturnType<typeof setTimeout>;
    const loop = async () => { if (document.visibilityState === "visible") await load(); if (!stop) t = setTimeout(loop, EVERY); };
    const back = () => { if (document.visibilityState === "visible") load(); };
    shown.current = seq.current + 1;   // ignora respostas do item anterior
    loop(); document.addEventListener("visibilitychange", back);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", back); };
  }, [load]);
  useEffect(() => { if (!fresh.size) return; const t = setTimeout(() => setFresh(new Set()), 2600); return () => clearTimeout(t); }, [fresh]);
  return { data, online, fresh, reload: load };
}

const KIND: Record<MarketEvent["kind"], { icon: string; color: string }> = {
  venda: { icon: "mercado", color: "#fca5a5" }, compra: { icon: "bag", color: "#7dd3fc" }, negocio: { icon: "ryo", color: "#fbbf24" }, retirou: { icon: "logout", color: "#78716c" }, estoque: { icon: "stone", color: "#d6a35c" },
};
type Who = "tudo" | "item" | "jogadores" | "npc" | "meus";

export function MarketFeed({ s, events, fresh, online, item, pick }: { s: GameState; events: MarketEvent[]; fresh: Set<number>; online: boolean; item: string; pick: (k: string) => void }) {
  const now = useNow();
  const [f, setF] = useState<Who>("tudo");
  const name = (k: string) => s.defs.items[k]?.name ?? k;
  const list = events.filter((e) => f === "tudo" || (f === "item" ? e.item === item : f === "npc" ? e.npc : f === "meus" ? e.mine : !e.npc));
  const line = (e: MarketEvent) => {
    const what = <><b className="text-stone-100">{fmt(e.qty)} {name(e.item)}</b></>;
    const who = (n: string | null, me: boolean) => <b className={me ? "text-amber-200" : "text-stone-300"}>{me ? "Você" : n ?? "Uma vila"}</b>;
    if (e.kind === "venda") return <>{who(e.seller, e.mine)} pôs à venda {what}</>;
    if (e.kind === "compra") return <>{who(e.buyer, e.mine)} quer comprar {what}</>;
    if (e.kind === "retirou") return <>{who(e.seller ?? e.buyer, e.mine)} retirou {what}</>;
    if (e.kind === "estoque") return <>{who(e.seller, false)} repôs {what}</>;
    if (e.mine && e.sold) return <>{who("", true)} vendeu {what} para {who(e.buyer, false)}</>;
    return <>{who(e.buyer, e.mine)} comprou {what} de {who(e.seller, false)}</>;
  };
  return (
    <section className="panel min-w-0">
      <div className="mb-2 flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${online ? "kv-pulse bg-emerald-400" : "bg-stone-600"}`} />
        <h2 className="text-sm font-bold">{online ? "Ao vivo" : "Reconectando…"}</h2>
        <span className="ml-auto text-[10px] text-stone-500">atualiza sozinho</span>
      </div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {([["tudo", "Tudo"], ["item", name(item)], ["jogadores", "Jogadores"], ["npc", "NPCs"], ["meus", "Meus"]] as [Who, string][]).map(([k, l]) => <button key={k} onClick={() => setF(k)} className={`chip !px-2 !py-0.5 ${f === k ? "chip-on" : ""}`}>{l}</button>)}
      </div>
      {list.length === 0 ? <p className="py-2 text-xs text-stone-500">Nada por aqui ainda. Ofertas e negócios aparecem na hora.</p> : (
        <div className="max-h-52 divide-y divide-stone-800/70 overflow-y-auto xl:max-h-[70vh]">
          {list.map((e) => (
            <button key={e.id} onClick={() => pick(e.item)} className={`flex w-full items-start gap-2 px-1 py-1.5 text-left text-xs text-stone-400 hover:bg-stone-900 ${fresh.has(e.id) ? "kv-new" : ""}`}>
              <span className="mt-0.5 shrink-0" style={{ color: KIND[e.kind].color }}><Icon name={KIND[e.kind].icon} size={14} /></span>
              <span className="min-w-0 flex-1">{line(e)}
                <span className="block text-[10px] text-stone-500">{e.price !== null && `${e.kind === "compra" ? "até " : ""}${e.price} ryō cada · `}{ago(e.at, now)}{e.auto && " · automático"}</span></span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
