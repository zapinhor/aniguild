"use client";
// Temporada 0 (playtest) e a contagem para a Temporada 1. Tudo sai do que a leitura normal da vila já traz, sem chamada extra.
import Link from "next/link";
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Avatar, ClanTag, Modal } from "./ui";
import { useSearch } from "./Finder";
import { age, fmt, roleLabel, until, type GameState, type Resident } from "@/lib/kv";

export function temporada(s: GameState) { const n = s.config.temporada, f = s.config.temporada_fim; return { n: n ?? 0, fim: n === 0 && f ? new Date(f * 1000).toISOString() : null }; }
const falta = (fim: string, now: number) => { const h = (new Date(fim).getTime() - now) / 3600000; return h <= 0 ? null : until(fim, now); };
export const podeFicar = (r: Resident) => r.status === "morador" && !r.char_id && !r.is_legend && !r.is_kage && !r.loan_from && !r.portao?.m;   // quem abriu o 8º portão não chega lá
const maisForte = (s: GameState) => s.residents.filter(podeFicar).reduce<Resident | null>((a, r) => (!a || r.power > a.power ? r : a), null);
/** Quem fica: o escolhido, ou o genérico mais forte se ninguém foi escolhido. */
export function quemFica(s: GameState) { const e = s.residents.find((r) => r.id === s.village.keep && podeFicar(r)) ?? null; return { escolhido: e, fica: e ?? maisForte(s) }; }

/** Selo pequeno do menu: em que temporada estamos e quanto falta para a próxima. */
export function SeloTemporada() {
  const { state } = useGame(), now = useNow(), t = temporada(state!), f = t.fim && falta(t.fim, now);
  return <Link href={t.fim ? "/#temporada" : "/ranking/"} data-temporada className="mx-1 mb-2 block rounded-lg border border-orange-800/70 bg-gradient-to-r from-orange-950/70 to-stone-950 px-2.5 py-1.5 leading-tight hover:border-orange-600">
    <b className="block text-xs text-orange-200">Temporada {t.n}{t.n === 0 && <span className="font-normal text-stone-400"> · playtest</span>}</b>
    {t.fim && <span className="block text-[11px] text-stone-400">{f ? <>Temporada 1 em <b className="tabular-nums text-stone-200">{f}</b></> : "Temporada 1 começando…"}</span>}</Link>;
}

/** Aviso grande na tela da Vila enquanto a Temporada 0 não acaba. */
export function FaixaTemporada() {
  const { state } = useGame(), now = useNow(), s = state!, t = temporada(s); if (!t.fim) return null;
  const f = falta(t.fim, now), { escolhido, fica } = quemFica(s);
  return (
    <section id="temporada" data-faixa-temporada className="panel scroll-mt-28 border-orange-700/70 bg-gradient-to-br from-orange-950/70 via-stone-900 to-red-950/40">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-64"><h2 className="font-ninja text-xl leading-tight text-orange-100">Temporada 0 <span className="text-sm text-stone-400">(playtest)</span></h2>
          <p className="mt-1 text-sm text-stone-300">À meia-noite de 1º de janeiro começa a <b>Temporada 1</b>, a versão 1.0: todas as vilas recomeçam do zero. O país de cada vila e os clãs de cada país passam a ser sorteados.</p></div>
        <div className="text-center"><b className="block text-2xl font-black tabular-nums leading-none text-orange-300">{f ?? "Começando…"}</b><span className="text-xs text-stone-400">{f ? "para a Temporada 1" : "aguarde na página"}</span></div></div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <Link href="/moradores/#quem-fica" className={`flex items-center gap-2.5 rounded-xl border p-2.5 hover:brightness-125 ${escolhido ? "border-emerald-800 bg-emerald-950/30" : "border-amber-700 bg-amber-950/40"}`}>
          {fica ? <Avatar r={fica} clan={s.clans.find((c) => c.id === fica.clan_id) ?? null} size={36} /> : <Icon name="pop" size={22} />}
          <span className="min-w-0">{escolhido ? <><b className="block truncate">{escolhido.name} vai com você</b><span className="text-xs text-stone-400">Toque para trocar.</span></> : <><b className="block">Escolha quem vai com você</b><span className="text-xs text-stone-400">1 morador genérico segue para a Temporada 1.</span></>}</span></Link>
        <Link href="/ranking/" className="flex items-center gap-2.5 rounded-xl border border-stone-700 bg-stone-950/50 p-2.5 hover:brightness-125"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-950 text-amber-300"><Icon name="ranking" size={20} /></span>
          <span className="min-w-0"><b className="block">Termine no topo</b><span className="text-xs text-stone-400">Os 3 primeiros de cada ranking levam título e cosméticos para sempre.</span></span></Link></div>
    </section>);
}

/** Moradores: a escolha da única pessoa que segue para a Temporada 1. */
export function QuemFica() {
  const { state } = useGame(), s = state!, t = temporada(s), [abre, setAbre] = useState(false); if (!t.fim) return null;
  const { escolhido, fica } = quemFica(s), clan = (r: Resident) => s.clans.find((c) => c.id === r.clan_id) ?? null;
  return (
    <section id="quem-fica" data-quem-fica className={`mb-3 flex scroll-mt-28 flex-wrap items-center gap-3 rounded-xl border p-3 ${escolhido ? "border-emerald-700 bg-emerald-950/30" : "border-amber-600 bg-gradient-to-r from-amber-950/60 to-red-950/40"}`}>
      {fica ? <Avatar r={fica} clan={clan(fica)} size={52} /> : <span className="grid h-12 w-12 place-items-center rounded-full bg-stone-800 text-stone-400"><Icon name="pop" size={24} /></span>}
      <div className="min-w-0 flex-1 basis-52"><h2 className="font-bold leading-tight">{escolhido ? `${escolhido.name} fica na vila` : "Quem fica com você na Temporada 1?"}</h2>
        <p className="mt-0.5 text-xs leading-snug text-stone-300">{escolhido ? "Vai com você para a Temporada 1 com o mesmo poder, patente, genes, clã e fotos. Dá para trocar até a meia-noite de 1º de janeiro." : fica ? `Escolha 1 morador genérico para levar. Se você não escolher, vai o mais forte: ${fica.name}, com ${fmt(fica.power)} de poder.` : "Você ainda não tem nenhum morador genérico para levar."}</p></div>
      {fica && <button data-escolher-fica className={escolhido ? "btn-ghost btn-sm" : "btn btn-sm"} onClick={() => setAbre(true)}>{escolhido ? "Trocar" : "Escolher"}</button>}
      {abre && <Escolha onClose={() => setAbre(false)} />}
    </section>);
}

function Escolha({ onClose }: { onClose: () => void }) {
  const { state, act } = useGame(), s = state!, [sel, setSel] = useState<number | null>(s.village.keep ?? null), [busy, setBusy] = useState(false), [lim, setLim] = useState(40);
  const lista = s.residents.filter(podeFicar).sort((a, b) => b.power - a.power), f = useSearch(lista, s.clans, undefined, { hint: "Pesquisar nome, clã ou linhagem…" }), r = lista.find((x) => x.id === sel);
  const salvar = async () => { if (!r) return; setBusy(true); const ok = await act("kv_set_keep", { p_id: r.id }, `${r.name} vai com você para a Temporada 1.`); setBusy(false); if (ok !== null) onClose(); };
  return (
    <Modal open onClose={onClose} title="Quem fica com você">
      <p className="mb-3 text-sm text-stone-300">Só 1 pessoa. Leva poder, patente, treino, genes, clã, traços e fotos. Volta solteira, sem trabalho e sem relíquias. Personagens do anime, lendários e emprestados não podem ficar.</p>
      {f.box}
      <div role="radiogroup" aria-label="Quem fica" className="max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">{f.shown.slice(0, lim).map((x) => { const on = x.id === sel; return (
        <button key={x.id} type="button" role="radio" aria-checked={on} data-fica={x.id} onClick={() => setSel(x.id)} className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-left text-sm ${on ? "border-emerald-500 bg-emerald-950/50" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"}`}>
          <Avatar r={x} clan={s.clans.find((c) => c.id === x.clan_id) ?? null} size={40} />
          <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{x.name}</b><span className="block truncate text-xs text-stone-400">{roleLabel(x)} · {Math.floor(age(x))} anos</span><ClanTag clan={s.clans.find((c) => c.id === x.clan_id) ?? null} kekkei={x.kekkei} /></span>
          <span className="flex shrink-0 items-center gap-1 font-bold tabular-nums"><Icon name="sword" size={13} className="text-stone-500" />{fmt(x.power)}</span></button>); })}
        {f.shown.length > lim && <button type="button" className="btn-ghost btn-sm w-full" onClick={() => setLim(lim + 40)}>Mostrar mais ({f.shown.length - lim})</button>}</div>
      <button data-confirma-fica className="btn mt-3 w-full" disabled={!r || busy} onClick={salvar}>{busy ? "Salvando…" : r ? `Levar ${r.name}` : "Escolha uma pessoa"}</button>
    </Modal>);
}
