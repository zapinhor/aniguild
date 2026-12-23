"use client";
// Leitos: hospitais de outras vilas que recebem seus ninjas em missão ou expedição, e os lugares que você cede a elas.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { COUNTRY_NAME, fmt, until } from "@/lib/kv";

export type Leito = { id: string; name: string; price: number };
type Offer = Leito & { country: string; level: number; cut: number; free: number; deal: boolean };
type Other = { id: string; name: string; country: string; level: number; ask: "aberto" | "recusado" | null; why: "sem_hospital" | "bloqueio" | null };
type Options = { lands: string[]; auto_max: number | null; offers: Offer[]; others: Other[] };
const pct = (x: number) => `${(x * 100).toLocaleString("pt-BR", { maximumFractionDigits: x < 0.1 ? 1 : 0 })}%`;
const preco = (x: number) => (x > 0 ? `${fmt(x)} ryō` : "de graça");
const pais = (c: string) => COUNTRY_NAME[c] ?? c;

/** Na hora de enviar: por onde a equipe passa, quem oferece leito e, se ninguém oferecer, o botão de pedir. risk = morte por ninja se a saída fracassar. */
export function LeitosEscolha({ code, region, n, risk, sel, onSel }: { code?: string; region?: number; n: number; risk: number; sel: Leito | null; onSel: (l: Leito | null) => void }) {
  const { state, act } = useGame(), s = state!, [busy, setBusy] = useState(false);
  const alvo = { p_code: code ?? null, p_region: region ?? null }, { data, reload } = useRpc<Options>("kv_hosp_options", alvo, 30000);
  const some = !!data && !!sel && !data.offers.some((o) => o.id === sel.id);
  useEffect(() => { if (some) onSel(null); }, [some]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !data.lands.length) return null;
  const q = Math.max(1, n), livres = data.others.filter((o) => !o.why && !o.ask);
  const pedir = async (ids: string[]) => { setBusy(true); const r = await act<number>("kv_hosp_ask", { p_hosts: ids, p_n: Math.min(4, n || 4), ...alvo }, ids.length > 1 ? "Pedidos enviados. A resposta chega nos avisos." : "Pedido enviado. A resposta chega nos avisos."); setBusy(false); if (r !== null) reload(); };
  const opt = (on: boolean) => `flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs disabled:opacity-50 ${on ? "border-emerald-500 bg-emerald-950/50" : "border-stone-700 hover:border-stone-500"}`;
  const outros = data.others.length > 0 && <div className="space-y-1">{data.others.map((o) => (
    <div key={o.id} className="flex items-center justify-between gap-2 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs"><span className="min-w-0"><b className="block truncate">{o.name}</b><span className="text-[11px] text-stone-500">{pais(o.country)}{o.level ? ` · hospital nível ${o.level}` : ""}</span></span>
      {o.why ? <span className="shrink-0 text-right text-[11px] text-stone-500">{o.why === "sem_hospital" ? "ainda sem hospital" : "não recebe a sua vila"}</span> : o.ask === "aberto" ? <span className="shrink-0 text-[11px] text-amber-300">pedido enviado</span> : o.ask === "recusado" ? <span className="shrink-0 text-[11px] text-stone-500">recusou há pouco</span>
        : <button type="button" className="btn-ghost btn-sm shrink-0" disabled={busy} onClick={() => pedir([o.id])}>Pedir leitos</button>}</div>))}
    {livres.length > 1 && <button type="button" className="btn-ghost btn-sm w-full" disabled={busy} onClick={() => pedir(livres.map((o) => o.id))}>Pedir a todas ({livres.length})</button>}</div>;
  return (
    <section data-leitos className="space-y-2 rounded-xl border border-emerald-900 bg-emerald-950/20 p-2.5">
      <div className="flex items-start gap-2"><Icon name="hospital" size={18} className="mt-0.5 shrink-0 text-emerald-300" /><div className="min-w-0"><b className="text-sm">Hospital de outra vila</b>
        <p className="text-[11px] text-stone-400">{region ? "Lugar:" : "Caminho:"} {data.lands.map(pais).join(" → ")}. {risk > 0 ? <>Se fracassar, cada ninja tem <b className="text-red-300">{pct(risk)}</b> de risco de morte; com um leito reservado, cai.</> : "Aqui ninguém morre, mas o ferido se recupera em 30% menos tempo."}</p></div></div>
      {data.offers.length > 0 ? <>
        {data.offers.map((o) => { const on = sel?.id === o.id, caro = o.price * q > s.village.ryo, falta = n > o.free; return (
          <button key={o.id} type="button" data-leito={o.name} aria-pressed={on} disabled={!on && (caro || falta)} onClick={() => onSel(on ? null : { id: o.id, name: o.name, price: o.price })} className={opt(on)}>
            <span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${on ? "border-emerald-400 bg-emerald-400" : "border-stone-500"}`} />
            <span className="min-w-0 flex-1"><b className="block truncate text-sm">{o.name}{o.deal && <span className="ml-1.5 rounded bg-emerald-900 px-1.5 text-[10px] text-emerald-200">aceitou seu pedido</span>}</b>
              <span className="block text-stone-400">{pais(o.country)} · hospital nível {o.level} · {o.free} leito{o.free > 1 ? "s" : ""}{falta ? `, e vão ${n}` : ""}</span>
              <span className="block text-emerald-300">{risk > 0 ? <>risco de morte {pct(risk)} → <b>{pct(risk * (1 - o.cut))}</b></> : "recuperação 30% mais rápida"}</span></span>
            <span className="shrink-0 text-right"><b className="block text-amber-300">{preco(o.price)}</b><span className="text-[11px] text-stone-500">{caro ? "falta ryō" : o.price > 0 ? (n > 1 ? `por ninja · ${fmt(o.price * n)} no total` : "por ninja") : ""}</span></span></button>); })}
        <button type="button" aria-pressed={!sel} onClick={() => onSel(null)} className={opt(!sel)}><span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${sel ? "border-stone-500" : "border-emerald-400 bg-emerald-400"}`} /><span>Ir sem hospital</span></button>
        {data.others.length > 0 && <details className="text-xs"><summary className="cursor-pointer text-stone-400">Pedir a outra vila do caminho</summary><div className="mt-1.5">{outros}</div></details>}</>
        : data.others.length > 0 ? <><p className="text-xs text-amber-200">Nenhuma vila desse caminho está oferecendo leitos para você agora.{livres.length > 0 && " Você pode pedir: elas escolhem o preço e têm 24 horas para responder."}</p>{outros}</>
          : <p className="text-xs text-stone-400">Nenhuma outra vila de jogador fica nesse caminho, então não há hospital para reservar.</p>}
    </section>);
}

type Painel = { level: number; max: number; cut: number; beds: number; price: number; auto_max: number | null; busy: number; earned: number; guests: { name: string; n: number; ends_at: string }[]; asks: { id: number; mine: boolean; name: string; n: number; dest: string; status: "aberto" | "aceito"; price: number | null; expires_at: string }[] };
const campo = "input !w-24 !py-1.5 text-center text-sm";

function Pedido({ a, preco0, reload }: { a: Painel["asks"][number]; preco0: number; reload: () => void }) {
  const { act } = useGame(), now = useNow(), [p, setP] = useState(String(preco0)), v = Number(p);
  const responder = async (ok: boolean) => { if (await act("kv_hosp_answer", { p_id: a.id, p_ok: ok, p_price: ok ? v : 0 }, ok ? `${a.name} foi avisada: leitos liberados.` : `${a.name} foi avisada.`) !== null) reload(); };
  return (
    <div data-pedido className="space-y-2 rounded-lg border border-amber-800 bg-amber-950/20 p-2.5 text-sm"><p><b>{a.name}</b> pede {a.n} leito{a.n > 1 ? "s" : ""} para uma {a.dest}. <span className="text-xs text-stone-500">Responda em {until(a.expires_at, now)}.</span></p>
      <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs text-stone-400">Preço por ninja<input type="number" min={0} max={1000} value={p} onChange={(e) => setP(e.target.value)} className={campo} /></label>
        <button className="btn btn-sm" disabled={p === "" || v < 0 || v > 1000} onClick={() => responder(true)}>Aceitar{v > 0 ? ` por ${fmt(v * a.n)} ryō` : " de graça"}</button><button className="btn-ghost btn-sm" onClick={() => responder(false)}>Recusar</button></div></div>);
}

export function LeitosPainel() {
  const { act } = useGame(), now = useNow(), { data: d, reload } = useRpc<Painel>("kv_hosp_panel", undefined, 30000);
  const [beds, setBeds] = useState<number | null>(null), [price, setPrice] = useState<string | null>(null), [auto, setAuto] = useState<string | null>(null);
  if (!d) return null;
  const b = beds ?? d.beds, p = price ?? String(d.price), au = auto ?? String(d.auto_max ?? 100), ok = (x: string) => x !== "" && Number(x) >= 0 && Number(x) <= 1000;
  const rec = d.asks.filter((a) => !a.mine && a.status === "aberto"), comb = d.asks.filter((a) => !a.mine && a.status === "aceito"), meus = d.asks.filter((a) => a.mine);
  const salvar = async () => { if (await act("kv_hosp_set", { p_beds: b, p_price: Number(p) }, b ? `${b} leitos abertos para outras vilas.` : "Você parou de ceder leitos.") !== null) { setBeds(null); setPrice(null); reload(); } };
  const salvarAuto = async (x: number | null) => { if (await act("kv_hosp_auto", { p_max: x }, x === null ? "As saídas automáticas não reservam mais leitos." : `Saídas automáticas reservam leitos de até ${preco(x)} por ninja.`) !== null) { setAuto(null); reload(); } };
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-leitos-painel>
      <section className="panel space-y-3"><div><h2 className="font-bold">Ceder leitos a outras vilas</h2><p className="text-xs text-stone-400">Ninjas de outras vilas que passam pelo seu país reservam um lugar aqui e pagam a você na partida. Vilas inimigas ou com embargo não entram.</p></div>
        {d.level === 0 ? <p className="text-sm text-stone-400">Construa o Hospital para ceder leitos. <Link href="/construcoes/" className="underline">Ir para Construções</Link></p> : <>
          {rec.map((a) => <Pedido key={a.id} a={a} preco0={d.price} reload={reload} />)}
          <label className="block text-sm">Leitos abertos: <b className="text-emerald-300">{b} de {d.max}</b><input type="range" aria-label="Leitos abertos" min={0} max={d.max} value={b} onChange={(e) => setBeds(+e.target.value)} className="mt-1 w-full accent-emerald-500" /></label>
          <div className="flex flex-wrap items-center gap-2 text-sm"><label className="flex items-center gap-2">Preço por ninja<input aria-label="Preço por ninja" type="number" min={0} max={1000} value={p} onChange={(e) => setPrice(e.target.value)} className={campo} /></label><span className="text-stone-400">ryō</span>
            <button className="btn btn-sm" disabled={!ok(p) || (b === d.beds && Number(p) === d.price)} onClick={salvar}>Salvar</button></div>
          <p className="text-xs text-stone-500">Seu hospital nível {d.level} corta {Math.round(d.cut * 100)}% das mortes de quem reserva. Cada nível dá mais 2 leitos e mais 5%. Receber hóspedes não atrasa a cura dos seus.</p>
          <div className="grid grid-cols-2 gap-2 text-center text-xs text-stone-400"><div className="rounded-lg bg-stone-950/60 p-2">Ocupados ou guardados<b className="block text-lg text-stone-100">{d.busy}</b></div><div className="rounded-lg bg-stone-950/60 p-2">Ganho em 7 dias<b className="block text-lg text-amber-300">{fmt(d.earned)}</b></div></div>
          {(d.guests.length > 0 || comb.length > 0) && <ul className="space-y-1 text-xs">{d.guests.map((g, i) => <li key={i} className="flex justify-between gap-2 rounded-lg bg-stone-950/60 px-2.5 py-1.5"><span><b>{g.name}</b> · {g.n} ninja{g.n > 1 ? "s" : ""}</span><span className="text-stone-400">até {until(g.ends_at, now)}</span></li>)}
            {comb.map((a) => <li key={a.id} className="flex justify-between gap-2 rounded-lg bg-stone-950/60 px-2.5 py-1.5"><span><b>{a.name}</b> · {a.n} guardado{a.n > 1 ? "s" : ""} por {preco(a.price ?? 0)}</span><span className="text-stone-400">vence em {until(a.expires_at, now)}</span></li>)}</ul>}</>}
      </section>
      <section className="panel h-fit space-y-3"><div><h2 className="font-bold">Leitos para os seus ninjas</h2><p className="text-xs text-stone-400">Escolha o hospital ao enviar uma <Link href="/missoes/" className="underline">missão</Link> ou <Link href="/expedicoes/" className="underline">expedição</Link>. O leito reduz as mortes e deixa a recuperação 30% mais curta.</p></div>
        {meus.map((a) => <p key={a.id} className="rounded-lg bg-stone-950/60 px-2.5 py-1.5 text-xs"><b>{a.name}</b>: {a.status === "aceito" ? <span className="text-emerald-300">aceitou até {a.n} ninja{a.n > 1 ? "s" : ""}, {preco(a.price ?? 0)}{(a.price ?? 0) > 0 ? " cada" : ""}. Vence em {until(a.expires_at, now)}.</span> : <span className="text-stone-400">pedido de {a.n} leito{a.n > 1 ? "s" : ""} aguardando resposta.</span>}</p>)}
        <div className="space-y-2 border-t border-stone-800 pt-3"><b className="text-sm">Saídas automáticas{d.auto_max !== null && <span className="ml-1.5 rounded bg-emerald-900 px-1.5 text-[10px] text-emerald-200">reservando até {preco(d.auto_max)}</span>}</b>
          <p className="text-xs text-stone-400">Vale para equipes automáticas, “Enviar todas” e “Repetir”. Reserva o melhor hospital do caminho, só onde há risco de morte. Se não houver leito nesse preço, a equipe vai assim mesmo.</p>
          <div className="flex flex-wrap items-center gap-2 text-sm"><label className="flex items-center gap-2">Pagar até<input aria-label="Pagar até" type="number" min={0} max={1000} value={au} onChange={(e) => setAuto(e.target.value)} className={campo} /></label><span className="text-stone-400">ryō por ninja</span>
            <button className="btn btn-sm" disabled={!ok(au) || Number(au) === d.auto_max} onClick={() => salvarAuto(Number(au))}>{d.auto_max === null ? "Ligar" : "Salvar"}</button>{d.auto_max !== null && <button className="btn-ghost btn-sm" onClick={() => salvarAuto(null)}>Desligar</button>}</div></div>
      </section>
    </div>);
}

export const LeitoReservado = ({ nome }: { nome: string }) => <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-300"><Icon name="hospital" size={12} />Leitos reservados no hospital de {nome}</div>;
