"use client";
// Prêmios de temporada: o que cada ranking dá e a tela para usar o que já é seu.
import { NomeVila } from "@/components/Selo";
import { useState } from "react";
import { useGame } from "./Game";
import { useRpc } from "./useRpc";
import { Icon } from "./Icon";
import { temporada } from "./Temporada";
import { Titulo, VillageCrest } from "./VillageCrest";
import { CATS, fundoCss, tituloDe, type Cos, type InfoTemporada, type Premio } from "@/lib/premios";

const ORD = ["", "1º", "2º", "3º"];
/** No Ranking: os três prêmios do assunto aberto, já com a logo da própria vila. */
export function PremiosDoRanking({ cat }: { cat: string }) {
  const { state } = useGame(), t = temporada(state!); if (!t.fim) return null;
  if (!CATS[cat]) return <p className="rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 text-xs text-stone-400">Este ranking não dá prêmio de temporada.</p>;
  return (
    <div data-premios-ranking className="rounded-xl border border-amber-800/60 bg-amber-950/20 p-2.5">
      <div className="mb-2 text-xs font-bold text-amber-200">Prêmios da Temporada 0, para sempre</div>
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">{([1, 2, 3] as const).map((n) => { const p: Premio = [0, cat, n]; return (
        <div key={n} className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 p-2 text-center" style={n === 1 ? fundoCss(p) : {}}>
          <VillageCrest flag={{ ...state!.village, cos: { m: p } }} size={52} /><Titulo p={p} inteiro className="!rounded-lg !px-1.5 text-center max-sm:!text-[10px]" />
          <span className="text-[11px] leading-tight text-stone-300">{ORD[n]} lugar<span className="block text-stone-500">{n === 1 ? "título, moldura e fundo" : "título e moldura"}</span></span></div>); })}</div>
    </div>);
}

/** No Perfil: escolhe o título, a moldura e o fundo entre os prêmios ganhos. */
export function MeusPremios() {
  const { state, act } = useGame(), { data } = useRpc<InfoTemporada>("kv_temporada"), [busy, setBusy] = useState(false), v = state!.village, t = temporada(state!), cos: Cos = v.cos ?? {};
  const P = data?.premios ?? [], agora = data?.agora ?? [];
  if (!data || (!P.length && !t.fim)) return null;
  const usar = async (k: "t" | "m" | "f", p: Premio | null) => { setBusy(true); await act("kv_set_cos", { p_kind: k, p_season: p?.[0] ?? null, p_cat: p?.[1] ?? null }, p ? `${k === "t" ? `Título "${tituloDe(p)}"` : k === "m" ? "Moldura" : "Fundo"} em uso.` : "Removido."); setBusy(false); };
  const igual = (a?: Premio, b?: Premio | null) => (!a && !b) || (!!a && !!b && a[0] === b[0] && a[1] === b[1]);
  const Op = ({ k, p, children }: { k: "t" | "m" | "f"; p: Premio | null; children: React.ReactNode }) => { const on = igual(cos[k], p); return <button type="button" data-cos={`${k}:${p?.[1] ?? "nenhum"}`} disabled={busy} aria-pressed={on} title={p ? `${p[2]}º em ${CATS[p[1]]?.nome}, Temporada ${p[0]}` : "Sem"} onClick={() => !on && usar(k, p)} className={`grid min-h-11 place-items-center rounded-xl border p-1.5 text-xs ${on ? "border-orange-400 bg-orange-950/60" : "border-stone-800 bg-stone-950 hover:border-stone-500"}`}>{children}</button>; };
  const l = P.map((x) => [x.s, x.cat, x.place] as Premio).filter((p) => CATS[p[1]]);
  return (
    <section id="premios" data-meus-premios className="panel mb-4 scroll-mt-28 space-y-4">
      <div><h2 className="flex items-center gap-2 font-bold"><Icon name="lendario" size={16} className="text-amber-300" />Títulos e cosméticos</h2>
        <p className="text-xs text-stone-500">{l.length ? "São seus para sempre. Todos veem no ranking, no mapa, nos exames e na visita à sua vila." : "Quem termina a Temporada 0 entre os 3 primeiros de um ranking ganha título e moldura. O 1º lugar ganha também um fundo."}</p></div>
      {l.length > 0 && <>
        <div className="flex items-center gap-3 rounded-xl border border-stone-700 bg-stone-950 p-3" style={fundoCss(cos.f)}><VillageCrest flag={v} size={72} /><div className="min-w-0"><b className="flex min-w-0 text-lg"><NomeVila name={v.name} cos={v.cos} /></b>{cos.t ? <Titulo p={cos.t} /> : <span className="text-xs text-stone-500">sem título</span>}</div></div>
        <div><div className="mb-1.5 text-xs font-semibold text-stone-300">Título</div><div className="flex flex-wrap gap-1.5"><Op k="t" p={null}>Nenhum</Op>{l.map((p) => <Op key={p.join()} k="t" p={p}><Titulo p={p} /></Op>)}</div></div>
        <div><div className="mb-1.5 text-xs font-semibold text-stone-300">Moldura da logo</div><div className="flex flex-wrap gap-1.5"><Op k="m" p={null}>Nenhuma</Op>{l.map((p) => <Op key={p.join()} k="m" p={p}><VillageCrest flag={{ ...v, cos: { m: p } }} size={52} /></Op>)}</div></div>
        {l.some((p) => p[2] === 1) && <div><div className="mb-1.5 text-xs font-semibold text-stone-300">Fundo do cartão (1º lugar)</div><div className="flex flex-wrap gap-1.5"><Op k="f" p={null}>Nenhum</Op>{l.filter((p) => p[2] === 1).map((p) => <Op key={p.join()} k="f" p={p}><span className="block h-10 w-24 rounded-lg bg-stone-900" style={fundoCss(p)} /></Op>)}</div></div>}</>}
      {t.fim && <div className="border-t border-stone-800 pt-3"><div className="mb-1.5 text-xs font-semibold text-stone-300">{agora.length ? "Se a Temporada 0 acabasse agora, você levaria" : "Se a Temporada 0 acabasse agora, você ainda não levaria nenhum prêmio"}</div>
        <div className="flex flex-wrap gap-2" data-agora>{[...agora].sort((a, b) => a.place - b.place).map((a) => CATS[a.cat] && <div key={a.cat} className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950 p-2"><VillageCrest flag={{ ...v, cos: { m: [0, a.cat, a.place] } }} size={44} /><span className="min-w-0"><Titulo p={[0, a.cat, a.place]} /><span className="mt-0.5 block text-[11px] text-stone-400">{ORD[a.place]} em {CATS[a.cat].nome}</span></span></div>)}</div></div>}
    </section>);
}
