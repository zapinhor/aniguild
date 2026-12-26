"use client";
// Comércio automático (a cada hora cheia: venda de % do estoque total, compra com % do ryō total) e preços por vila, relação ou país.
import { LOC } from "@/lib/idioma";
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { Item } from "./ui";
import { computeProduction, type Mods } from "@/lib/production";
import { ago, COUNTRIES, COUNTRY_NAME, fmt, stock, type Country, type GameState } from "@/lib/kv";

type Sell = { item: string; pct: number; price: number; keep: number; npc: boolean; listed: number; npc_price: number; idle: number; sold?: number; got?: number };
type Buy = { item: string; pct: number; max_price: number; prio: string[]; max_stock: number; no_enemy: boolean; npc: boolean; budget: number; stock: number; npc_price: number | null; bought?: number };
type Quote = { npc: number | null; ask: number | null; npc_limit: number | null; bid: number | null };
type Rule = { id: number; item: string | null; scope: Scope; target: string | null; pct: number; blocked: boolean };
type Scope = "vila" | "inimigo" | "aliado" | "pacto" | "amigo" | "pais";
export type Relation = "aliado" | "amigo" | "pacto" | "inimigo" | "neutro";
export type Trade = {
  torre: number; regional: string; fee: number; sells: Sell[]; buys: Buy[]; market?: Record<string, Quote>; rules: Rule[]; earned: number; spent: number;
  villages: { id: string; name: string; country: string; relation: Relation; marked: boolean }[];
  deals: { at: string; item: string; qty: number; price: number; sold: boolean; auto: boolean; other: string }[];
};
export const RELATION: Record<Relation, { l: string; c: string }> = {
  aliado: { l: "aliada", c: "#60a5fa" }, amigo: { l: "amiga", c: "#34d399" }, pacto: { l: "pacto", c: "#a5b4fc" }, inimigo: { l: "inimiga", c: "#f87171" }, neutro: { l: "neutra", c: "#a8a29e" },
};
const SCOPE: Record<Scope, string> = { aliado: "Vilas aliadas", amigo: "Vilas amigas", pacto: "Vilas com pacto", inimigo: "Vilas inimigas", pais: "Um país inteiro", vila: "Uma vila específica" };
const PRIO: Record<string, string> = { aliado: "Aliadas primeiro", amigo: "Amigas primeiro", pacto: "Com pacto primeiro", preco: "Menor preço", pais: "Meu país primeiro", perto: "Mais perto primeiro" };

const Num = ({ label, value, onChange, step = 1, min = 0, hint }: { label: string; value: number; onChange: (n: number) => void; step?: number; min?: number; hint?: string }) => (
  <label className="block text-xs text-stone-400">{label}<input type="number" min={min} step={step} value={Number.isFinite(value) ? value : ""} onChange={(e) => onChange(e.target.value === "" ? NaN : +e.target.value)} className="input mt-0.5 !rounded-lg !px-2 !py-1.5 text-sm text-stone-100" />{hint && <span className="mt-0.5 block text-[10px] text-stone-500">{hint}</span>}</label>);
const Pct = ({ value, onChange, max = 100 }: { value: number; onChange: (n: number) => void; max?: number }) => (
  <div>
    <div className="flex items-center gap-3"><input type="range" min={1} max={Math.max(1, max)} value={value} onChange={(e) => onChange(+e.target.value)} className="h-2 flex-1 accent-orange-600" aria-label="Porcentagem" /><b className="w-14 text-right text-lg tabular-nums text-orange-300">{value}%</b></div>
    <div className="mt-1 flex flex-wrap gap-1.5">{[5, 10, 15, 25, 50, 100].filter((x) => x <= max).map((x) => <button key={x} type="button" onClick={() => onChange(x)} className={`chip ${value === x ? "chip-on" : ""}`}>{x}%</button>)}</div>
  </div>);
const Check = ({ on, set, children }: { on: boolean; set: (b: boolean) => void; children: React.ReactNode }) => (
  <label className="flex cursor-pointer items-start gap-2 text-xs text-stone-300"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="mt-0.5 accent-orange-600" /><span>{children}</span></label>);

const meio = (n: number) => Math.ceil(n * 2) / 2;   // para cima, de 0,5 em 0,5
const preco = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
// Quanto vai para a vitrine na próxima hora: a % de tudo o que há (estoque e o que já está à venda), sem furar o mínimo guardado
const lote = (total: number, pct: number, keep: number) => Math.max(0, Math.min(Math.max(1, Math.floor((total * pct) / 100)), Math.floor(total - (keep || 0))));

// Por que esta venda está parada e qual preço resolveria
function vendaParada(x: Sell, q: Quote | undefined, tem: number, cheio: boolean): { txt: string; price?: number } | null {
  if (x.listed < 1) return tem - x.keep < 1 ? { txt: `Parada: o estoque (${fmt(tem)}) não passa do mínimo que você mandou guardar (${fmt(x.keep)}).` } : null;
  if (!q) return null;
  const top = Math.max(q.npc_limit ?? 0, q.bid ?? 0);
  if (top > 0 && x.price > top) return { txt: `Sem comprador por ${preco(x.price)}: hoje pagam até ${preco(top)}.`, price: Math.floor(top * 10) / 10 };
  if (top === 0) return { txt: "Ninguém está comprando este item agora." };
  if (cheio) return { txt: "Cofre cheio: gaste ryō ou melhore o banco para receber pelas vendas." };
  return null;
}
// Por que esta compra não está acontecendo e qual preço resolveria
function compraParada(x: Buy, q: Quote | undefined, ryo: number): { txt: string; price?: number; npc?: boolean } | null {
  if (x.stock >= x.max_stock) return { txt: `Parada: você já tem ${fmt(x.stock)}, acima do limite de ${fmt(x.max_stock)}.` };
  if (!q) return null;
  if (q.ask !== null && q.ask <= x.max_price || x.npc && q.npc !== null && q.npc <= x.max_price) return ryo < x.max_price ? { txt: "Faltam ryō na vila para comprar." } : null;
  const best = [q.ask, q.npc].filter((n): n is number => n !== null).sort((a, b) => a - b)[0];
  if (best === undefined) return { txt: "Ninguém está vendendo este item agora." };
  const npc = q.ask === null || q.npc !== null && q.npc < q.ask;
  return best <= x.max_price ? { txt: `Só vilas NPC vendem agora (${preco(best)}), e a compra delas está desligada.`, price: x.max_price, npc: true }
    : { txt: `Nenhuma oferta até ${preco(x.max_price)}: a mais barata custa ${preco(best)}.`, price: meio(best), npc: npc || x.npc };
}

export function AutoTrade({ s, t, reload }: { s: GameState; t: Trade; reload: () => Promise<void> }) {
  const { act } = useGame();
  const now = useNow();
  const mods = useGame().state?.mods ?? null;
  const prod = mods ? computeProduction(s, mods, now) : null;
  const perDay = (k: string) => (prod?.rate[k]?.h ?? 0) * 24;
  const name = (k: string) => s.defs.items[k]?.name ?? k;
  const mine = ["food", "wood", "stone", t.regional, "armas"];
  const locked = t.torre < 2;

  const [si, setSi] = useState<string>(t.regional);
  const cur = t.sells.find((x) => x.item === si);
  const [sf, setSf] = useState({ pct: cur?.pct ?? 10, price: cur?.price ?? s.defs.items[t.regional].price, keep: cur?.keep ?? 0, npc: cur?.npc ?? true });
  const pickSell = (k: string) => { const c = t.sells.find((x) => x.item === k); setSi(k); setSf({ pct: c?.pct ?? 10, price: c?.price ?? s.defs.items[k].price, keep: c?.keep ?? (k === "food" ? 300 : 0), npc: c?.npc ?? true }); };

  const [bi, setBi] = useState<string>(t.buys[0]?.item ?? (t.regional === "ferro" ? "ervas" : "ferro"));
  const cb = t.buys.find((x) => x.item === bi);
  const fresh = (k: string, c?: Buy) => ({ pct: c?.pct ?? 10, max: c?.max_price ?? meio(Math.max((s.defs.items[k]?.price ?? 10) * 1.5, t.market?.[k]?.npc ?? 0)), prio: c?.prio ?? ["aliado", "preco"], stock: c?.max_stock ?? 500, noEnemy: c?.no_enemy ?? true, npc: c?.npc ?? true });
  const [bf, setBf] = useState(fresh(bi, cb));
  const pickBuy = (k: string) => { setBi(k); setBf(fresh(k, t.buys.find((x) => x.item === k))); };
  const used = t.buys.filter((x) => x.item !== bi).reduce((a, x) => a + x.pct, 0), room = 100 - used;
  const cheia = (Math.floor(now / 3600000) + 1) * 3600000, hora = new Date(cheia).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }), falta = Math.max(1, Math.ceil((cheia - now) / 60000));
  const total = (k: string) => Math.floor(stock(s.village, k)) + (t.sells.find((x) => x.item === k)?.listed ?? 0);
  // se tudo vender, quanto sobra depois de 24 h (a produção continua entrando)
  const sobra = (k: string, pct: number, keep: number) => { let q = total(k); for (let i = 0; i < 24; i++) { q -= lote(q, pct, keep); q = Math.max(0, q + perDay(k) / 24); } return q; };
  const prioName = (p: string) => (p.startsWith("vila:") ? `${t.villages.find((v) => v.id === p.slice(5))?.name ?? "vila"} primeiro` : PRIO[p]);

  const saveSell = async () => { if (await act("kv_auto_sell_set", { p_item: si, p_pct: sf.pct, p_price: sf.price, p_keep: sf.keep || 0, p_npc: sf.npc }, `Venda automática de ${name(si)}: ${sf.pct}% do estoque a cada hora.`) !== null) reload(); };
  const saveBuy = async () => { if (await act("kv_auto_buy_set", { p_item: bi, p_pct: Math.min(bf.pct, room), p_max_price: bf.max, p_prio: bf.prio, p_max_stock: bf.stock, p_no_enemy: bf.noEnemy, p_npc: bf.npc }, `Compra automática de ${name(bi)}: ${Math.min(bf.pct, room)}% do ryō a cada hora.`) !== null) reload(); };
  // corrige só o preço, mantendo o resto da configuração
  const fixSell = async (x: Sell, price: number) => { if (await act("kv_auto_sell_set", { p_item: x.item, p_pct: x.pct, p_price: price, p_keep: x.keep, p_npc: x.npc }, `${name(x.item)} agora sai por ${preco(price)} ryō.`) !== null) { if (si === x.item) setSf((f) => ({ ...f, price })); reload(); } };
  const fixBuy = async (x: Buy, max: number, npc: boolean) => { if (await act("kv_auto_buy_set", { p_item: x.item, p_pct: x.pct, p_max_price: max, p_prio: x.prio, p_max_stock: x.max_stock, p_no_enemy: x.no_enemy, p_npc: npc }, `Compra de ${name(x.item)}: até ${preco(max)} ryō cada.`) !== null) { if (bi === x.item) setBf((f) => ({ ...f, max, npc })); reload(); } };
  const stopSell = async (k: string) => { await act("kv_auto_sell_set", { p_item: k, p_pct: 0, p_price: 0, p_keep: 0, p_npc: false }, `Venda automática de ${name(k)} desligada.`); reload(); };
  const stopBuy = async (k: string) => { await act("kv_auto_buy_set", { p_item: k, p_pct: 0, p_max_price: 0, p_prio: [], p_max_stock: 0, p_no_enemy: true, p_npc: false }, `Compra automática de ${name(k)} desligada.`); reload(); };

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-400">Funciona sozinho, mesmo com o jogo fechado. A cada hora cheia, a % que você escolher de tudo o que a vila tem vai para a venda ou para a verba de compras. Próxima: <b className="text-orange-300">{hora}</b>, em {falta} min. Os negócios são fechados a cada 10 minutos. Nas últimas 24 h: <b className="text-emerald-300">+{fmt(t.earned)} ryō</b> em vendas e <b className="text-red-300">−{fmt(t.spent)} ryō</b> em compras automáticas.</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="panel space-y-3">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="mercado" />Vender parte do estoque</h2>
          {t.sells.map((x) => {
            const w = vendaParada(x, t.market?.[x.item], stock(s.village, x.item), s.vault != null && s.village.ryo >= s.vault), prox = lote(total(x.item), x.pct, x.keep);
            return (
              <div key={x.item} data-venda={x.item} className={`rounded-lg border px-2.5 py-2 text-xs ${w ? "border-amber-800 bg-amber-950/20" : "border-emerald-900 bg-emerald-950/20"}`}>
                <div className="flex items-center gap-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => pickSell(x.item)}><b className="text-sm">{name(x.item)}</b> <span className="text-orange-300">{x.pct}% do estoque por hora</span><br />
                    <span className="text-stone-400">{preco(x.price)} ryō cada · {fmt(x.listed)} à venda agora{x.keep > 0 ? ` · guarda ${fmt(x.keep)}` : ""}{x.npc ? " · parado 24 h vai para NPC" : ""}</span></button>
                  <button className="btn-ghost btn-sm" onClick={() => stopSell(x.item)}>Desligar</button>
                </div>
                {x.sold !== undefined && <div className="mt-1 text-stone-300">Em 24 h: <b className="text-emerald-300">vendeu {fmt(x.sold)}</b> por {fmt(x.got ?? 0)} ryō{prox > 0 && <> · às {hora} a vitrine fica com <b>{fmt(prox)}</b></>}</div>}
                {w && <div className="mt-1.5 flex flex-wrap items-center gap-2 text-amber-200"><span className="min-w-0 flex-1">{w.txt}</span>{w.price && <button className="btn btn-sm" onClick={() => fixSell(x, w.price!)}>Vender por {preco(w.price)}</button>}</div>}
              </div>); })}
          <div className="flex flex-wrap gap-1.5">{mine.map((k) => <button key={k} onClick={() => pickSell(k)} className={`chip ${si === k ? "chip-on" : ""}`}><Item k={k} s={s} bare /></button>)}</div>
          <Pct value={sf.pct} onChange={(pct) => setSf({ ...sf, pct })} />
          <p data-previa="venda" className="text-xs text-stone-400">Você tem <b className="text-stone-200">{fmt(total(si))}</b> de {name(si)}: às {hora}, <b className="text-orange-300">{fmt(lote(total(si), sf.pct, sf.keep))}</b> ficam à venda{sf.price > 0 ? <> (até {fmt(lote(total(si), sf.pct, sf.keep) * sf.price)} ryō)</> : null}. O que não vender continua na vitrine e entra na conta da hora seguinte. Se tudo vender, em 24 h sobram cerca de <b className="text-stone-200">{fmt(sobra(si, sf.pct, sf.keep))}</b>, já com a produção.</p>
          <div className="grid grid-cols-2 gap-2">
            <Num label="Preço de cada um" step={0.5} value={sf.price} onChange={(price) => setSf({ ...sf, price })} hint={`tabela ${s.defs.items[si]?.price}${t.market?.[si]?.npc_limit ? ` · NPC paga até ${preco(t.market[si].npc_limit!)}` : ""}${t.market?.[si]?.bid ? ` · jogador até ${preco(t.market[si].bid!)}` : ""}`} />
            <Num label="Nunca deixar o estoque abaixo de" value={sf.keep} onChange={(keep) => setSf({ ...sf, keep })} hint={`você tem ${fmt(stock(s.village, si))}`} />
          </div>
          <Check on={sf.npc} set={(npc) => setSf({ ...sf, npc })}>Se passar 24 horas sem esgotar a vitrine, o que estiver nela vai para vilas NPC (elas pagam pouco{cur?.npc_price ? `, ${cur.npc_price} cada` : ""})</Check>
          <button className="btn w-full" disabled={locked || !(sf.price > 0)} onClick={saveSell}>{cur ? "Salvar venda" : "Ligar venda"} de {name(si)}</button>
        </section>

        <section className="panel space-y-3">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="bag" />Comprar com parte do ryō</h2>
          {t.buys.map((x) => {
            const w = compraParada(x, t.market?.[x.item], s.village.ryo);
            return (
              <div key={x.item} data-compra={x.item} className={`rounded-lg border px-2.5 py-2 text-xs ${w ? "border-amber-800 bg-amber-950/20" : "border-sky-900 bg-sky-950/20"}`}>
                <div className="flex items-center gap-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => pickBuy(x.item)}><b className="text-sm">{name(x.item)}</b> <span className="text-orange-300">{x.pct}% do ryō por hora</span><br />
                    <span className="text-stone-400">até {preco(x.max_price)} cada · verba desta hora {fmt(x.budget)} ryō{x.prio.length ? ` · ${x.prio.map(prioName).join(", ").toLowerCase()}` : ""}</span></button>
                  <button className="btn-ghost btn-sm" onClick={() => stopBuy(x.item)}>Desligar</button>
                </div>
                {x.bought !== undefined && <div className="mt-1 text-stone-300">Em 24 h: <b className="text-sky-300">comprou {fmt(x.bought)}</b></div>}
                {w && <div className="mt-1.5 flex flex-wrap items-center gap-2 text-amber-200"><span className="min-w-0 flex-1">{w.txt}</span>{w.price && <button className="btn btn-sm" onClick={() => fixBuy(x, w.price!, w.npc ?? x.npc)}>{w.npc && !x.npc && w.price === x.max_price ? "Comprar de NPC" : `Pagar até ${preco(w.price)}`}</button>}</div>}
              </div>); })}
          <div className="flex flex-wrap gap-1.5">{["basico", "regional", "produzido", "raro", "terra", "fragmento"].flatMap((g) => Object.keys(s.defs.items).filter((k) => s.defs.items[k].kind === g)).map((k) => <button key={k} onClick={() => pickBuy(k)} className={`chip ${bi === k ? "chip-on" : ""}`}><Item k={k} s={s} bare /></button>)}</div>
          {room < 1 ? <p className="text-sm text-amber-300">As outras compras já usam 100% do ryō. Diminua uma delas.</p> : <Pct value={Math.min(bf.pct, room)} max={room} onChange={(pct) => setBf({ ...bf, pct })} />}
          <p className="text-xs text-stone-400">Você tem <b className="text-stone-200">{fmt(s.village.ryo)} ryō</b>: às {hora}, a verba passa a ser de <b className="text-orange-300">{fmt(Math.floor((s.village.ryo * Math.min(bf.pct, Math.max(0, room))) / 100))} ryō</b> para {name(bi)}. O que não for gasto continua no cofre, e a verba é refeita a cada hora. A compra para sozinha no limite de estoque abaixo.</p>
          <div className="grid grid-cols-2 gap-2">
            <Num label="Pagar no máximo, cada" step={0.5} value={bf.max} onChange={(max) => setBf({ ...bf, max })} hint={`tabela ${s.defs.items[bi]?.price}${t.market?.[bi]?.npc ? ` · NPC vende a ${preco(t.market[bi].npc!)}` : ""}${t.market?.[bi]?.ask ? ` · jogador a ${preco(t.market[bi].ask!)}` : ""}`} />
            <Num label="Parar quando tiver" value={bf.stock} onChange={(x) => setBf({ ...bf, stock: x })} hint={`você tem ${fmt(stock(s.village, bi))}`} />
          </div>
          <div>
            <div className="mb-1 text-xs text-stone-400">De quem comprar primeiro (na ordem em que tocar, até 3)</div>
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(PRIO).map((p) => { const i = bf.prio.indexOf(p); return <button key={p} onClick={() => setBf({ ...bf, prio: i >= 0 ? bf.prio.filter((x) => x !== p) : bf.prio.length < 3 ? [...bf.prio, p] : bf.prio })} className={`chip ${i >= 0 ? "chip-on" : ""}`}>{i >= 0 && <b className="mr-1 text-orange-300">{i + 1}º</b>}{PRIO[p]}</button>; })}
              {bf.prio.filter((p) => p.startsWith("vila:")).map((p) => <button key={p} onClick={() => setBf({ ...bf, prio: bf.prio.filter((x) => x !== p) })} className="chip chip-on"><b className="mr-1 text-orange-300">{bf.prio.indexOf(p) + 1}º</b>{prioName(p)}</button>)}
              <select aria-label="Preferir uma vila" value="" disabled={bf.prio.length >= 3} onChange={(e) => e.target.value && setBf({ ...bf, prio: [...bf.prio, `vila:${e.target.value}`] })} className="rounded-full border border-stone-700 bg-stone-900 px-2 py-1 text-xs text-stone-400 disabled:opacity-40">
                <option value="">+ uma vila…</option>{t.villages.filter((v) => !bf.prio.includes(`vila:${v.id}`)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
            </div>
          </div>
          <Check on={bf.noEnemy} set={(noEnemy) => setBf({ ...bf, noEnemy })}>Nunca comprar de vilas inimigas</Check>
          <Check on={bf.npc} set={(npc) => setBf({ ...bf, npc })}>Se nenhum jogador vender, comprar de vilas NPC ({t.market?.[bi]?.npc ? `a partir de ${preco(t.market[bi].npc!)} cada, ` : ""}da mais barata para a mais cara; respeita o preço máximo)</Check>
          <button className="btn w-full" disabled={locked || room < 1 || !(bf.max > 0) || !(bf.stock >= 1)} onClick={saveBuy}>{cb ? "Salvar compra" : "Ligar compra"} de {name(bi)}</button>
        </section>
      </div>
      <section className="panel">
        <h2 className="mb-2 font-bold">Seus últimos negócios</h2>
        {t.deals.length === 0 ? <p className="text-sm text-stone-500">Nenhum negócio ainda.</p> : <div className="divide-y divide-stone-800 text-xs">{t.deals.map((d, i) => (
          <div key={i} className="flex flex-wrap items-center gap-x-2 py-1.5"><span className={d.sold ? "text-emerald-300" : "text-sky-300"}>{d.sold ? "vendeu" : "comprou"}</span><b>{fmt(d.qty)} {name(d.item)}</b><span>{d.sold ? "para" : "de"} {d.other}</span><span className="text-stone-400">{d.price} cada</span>{d.auto && <span className="rounded bg-orange-950 px-1 text-[9px] font-bold text-orange-300">AUTO</span>}<span className="ml-auto text-stone-500">{ago(d.at)}</span></div>))}</div>}
      </section>
    </div>);
}

export function PriceRules({ s, t, reload }: { s: GameState; t: Trade; reload: () => Promise<void> }) {
  const { act } = useGame();
  const [f, setF] = useState<{ item: string; scope: Scope; target: string; pct: number; mode: "menos" | "mais" | "bloquear" }>({ item: "", scope: "aliado", target: "", pct: 30, mode: "menos" });
  const name = (k: string) => s.defs.items[k]?.name ?? k;
  const who = (r: Rule) => (r.scope === "vila" ? t.villages.find((v) => v.id === r.target)?.name ?? "vila que não existe mais" : r.scope === "pais" ? COUNTRY_NAME[r.target ?? ""] : SCOPE[r.scope]);
  const need = f.scope === "vila" || f.scope === "pais";
  const max = f.mode === "menos" ? 90 : 400, base = s.defs.items[f.item || t.regional].price;
  const save = async () => { if (await act("kv_price_rule_set", { p_item: f.item || null, p_scope: f.scope, p_target: need ? f.target : null, p_pct: f.mode === "bloquear" ? 0 : f.mode === "menos" ? -f.pct : f.pct, p_blocked: f.mode === "bloquear" }, "Regra de preço salva.") !== null) reload(); };
  const enemy = async (id: string, on: boolean) => { await act("kv_enemy_set", { p_target: id, p_on: on }, on ? "Vila marcada como inimiga." : "Vila não é mais inimiga."); reload(); };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="panel space-y-3">
        <h2 className="font-bold">Quanto cobrar de cada um</h2>
        <p className="text-xs text-stone-400">Vale para tudo o que você põe à venda, manual ou automático. Cada vila vê e paga o preço que você definiu para ela. Se duas regras servirem, vale a mais específica: vila, depois relação, depois país.</p>
        <label className="block text-xs text-stone-400">Produto<select value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} className="input mt-0.5 !py-1.5 text-sm text-stone-100"><option value="">Todos os produtos</option>{Object.entries(s.defs.items).map(([k, d]) => <option key={k} value={k}>{d.name}</option>)}</select></label>
        <div><div className="mb-1 text-xs text-stone-400">Para quem</div><div className="flex flex-wrap gap-1.5">{(Object.keys(SCOPE) as Scope[]).map((k) => <button key={k} onClick={() => setF({ ...f, scope: k, target: "" })} className={`chip ${f.scope === k ? "chip-on" : ""}`}>{SCOPE[k]}</button>)}</div></div>
        {f.scope === "vila" && <select aria-label="Vila" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} className="input !py-1.5 text-sm"><option value="">Escolha a vila…</option>{t.villages.map((v) => <option key={v.id} value={v.id}>{v.name} ({RELATION[v.relation].l})</option>)}</select>}
        {f.scope === "pais" && <div className="flex flex-wrap gap-1.5">{(Object.keys(COUNTRIES) as Country[]).map((k) => <button key={k} onClick={() => setF({ ...f, target: k })} className={`chip ${f.target === k ? "chip-on" : ""}`}><span style={{ color: COUNTRIES[k].color }}>●</span> {COUNTRIES[k].name}</button>)}</div>}
        <div className="flex flex-wrap gap-1.5">{([["menos", "Mais barato"], ["mais", "Mais caro"], ["bloquear", "Não vender"]] as const).map(([k, l]) => <button key={k} onClick={() => setF({ ...f, mode: k, pct: Math.min(f.pct, k === "menos" ? 90 : 400) })} className={`chip ${f.mode === k ? "chip-on" : ""}`}>{l}</button>)}</div>
        {f.mode !== "bloquear" && <><Num label={`Quantos % ${f.mode === "menos" ? "mais barato" : "mais caro"} (até ${max})`} min={1} value={f.pct} onChange={(pct) => setF({ ...f, pct })} />
          <p className="text-xs text-stone-400">Exemplo: {name(f.item || t.regional)} anunciado a {base} sai por <b className="text-orange-300">{(base * (1 + ((f.mode === "menos" ? -1 : 1) * (f.pct || 0)) / 100)).toFixed(2)}</b> para {f.scope === "vila" ? t.villages.find((v) => v.id === f.target)?.name ?? "a vila" : f.scope === "pais" ? COUNTRY_NAME[f.target] ?? "o país" : SCOPE[f.scope].toLowerCase()}.</p></>}
        <button className="btn w-full" disabled={(need && !f.target) || (f.mode !== "bloquear" && !(f.pct >= 1 && f.pct <= max))} onClick={save}>Salvar regra</button>
      </section>
      <div className="space-y-4">
        <section className="panel space-y-2">
          <h2 className="font-bold">Regras ativas</h2>
          {t.rules.length === 0 && <p className="text-sm text-stone-500">Nenhuma. Todo mundo paga o preço anunciado.</p>}
          {t.rules.map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-lg border border-stone-800 px-2.5 py-2 text-xs"><span className="min-w-0 flex-1"><b>{who(r)}</b> <span className="text-stone-500">· {r.item ? name(r.item) : "todos os produtos"}</span></span>
              <b className={r.blocked ? "text-red-400" : r.pct < 0 ? "text-emerald-300" : "text-amber-300"}>{r.blocked ? "não vende" : `${Math.abs(r.pct)}% ${r.pct < 0 ? "mais barato" : "mais caro"}`}</b>
              <button className="btn-ghost btn-sm" onClick={async () => { await act("kv_price_rule_del", { p_id: r.id }, "Regra apagada."); reload(); }}>Apagar</button></div>))}
        </section>
        <section className="panel space-y-2">
          <h2 className="font-bold">Relações com as outras vilas</h2>
          <p className="text-xs text-stone-400">Amizade, aliança e pacto se fazem na Diplomacia. Quem atacou ou emboscou a sua vila nos últimos 14 dias já conta como inimigo.</p>
          <Villages t={t} enemy={enemy} />
        </section>
      </div>
    </div>);
}

function Villages({ t, enemy }: { t: Trade; enemy: (id: string, on: boolean) => void }) {
  if (!t.villages.length) return <p className="text-sm text-stone-500">Ainda não há outras vilas.</p>;
  return <div className="max-h-80 space-y-1 overflow-y-auto">{t.villages.map((v) => (
    <div key={v.id} className="flex items-center gap-2 rounded-lg bg-stone-950/60 px-2.5 py-1.5 text-xs"><span className="min-w-0 flex-1 truncate"><b>{v.name}</b> <span className="text-stone-500">{COUNTRY_NAME[v.country]}</span></span>
      <span style={{ color: RELATION[v.relation].c }}>{RELATION[v.relation].l}</span>
      {v.marked ? <button className="btn-ghost btn-sm" onClick={() => enemy(v.id, false)}>Tirar inimizade</button> : (v.relation === "neutro" || v.relation === "amigo") && <button className="btn-ghost btn-sm" onClick={() => enemy(v.id, true)}>Marcar inimiga</button>}</div>))}</div>;
}
