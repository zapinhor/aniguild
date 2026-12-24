"use client";
// Janela de evolução: mostra o antes e o depois de quem ficou mais forte (formatura, missão, treino completo, provas, ANBU, patente nova).
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/supabase";
import { ATTR_COLOR, ATTR_SHORT, COMBAT_ORDER, inDays, nextRank, rankName, sageOf, type Evo, type EvoWho } from "@/lib/kv";
import { temSilhueta } from "@/lib/dote";
import { OLHOS, OLHO_EV } from "@/lib/olho";
import { PORTOES } from "@/lib/poderes";
import { sfx } from "@/lib/sfx";
import { useGame } from "./Game";
import { DoteAbre, claro } from "./Dote";
import { Icon } from "./Icon";
import { Iris, OlhoAbre } from "./Olho";
import { PortaoAbre, SeloAbre } from "./Poderes";
import { Avatar, Modal } from "./ui";

const KEY = "kv-evo-abrir", OPCOES = [["sem-auto", "Tudo, menos saídas automáticas"], ["tudo", "Tudo"], ["marcos", "Só formaturas, provas, patentes e despertares"], ["nunca", "Nunca"]] as const;
type Modo = (typeof OPCOES)[number][0];
const lerModo = (): Modo => { const m = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY); return OPCOES.some(([k]) => k === m) ? (m as Modo) : "sem-auto"; };
const abre = (e: Evo, m: Modo) => m === "tudo" || (m === "sem-auto" && !(e.auto && e.kind === "missao")) || (m === "marcos" && e.kind !== "missao");
const ICONE: Record<Evo["kind"], string> = { academia: "academia", cem: "sabio", missao: "missoes", exame: "scroll", jounin: "sword", anbu: "sword", patente: "crown", olho: "olho", sabio: "sabio", sannin: "sabio", selo: "selo", portao: "portao", dote: "lendario" };
const FRASE: Record<Evo["kind"], string> = { academia: "Agora é genin", cem: "Treino em 100%", missao: "Experiência da missão", exame: "Passou na prova", jounin: "Nomeação do Kage", anbu: "+15% de poder com a máscara", patente: "Subiu de patente", olho: "Despertar do olho", sabio: "Aprendeu o Modo Sábio", sannin: "Treino sannin em 100%", selo: "O selo se formou", portao: "Mais um portão aberto", dote: "Poder do clã" };

// número que sobe do valor antigo ao novo
function useSubida(de: number, ate: number, espera = 350, dura = 1100) {
  const [v, setV] = useState(de);
  useEffect(() => {
    if (de === ate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(ate); return; }
    setV(de); let id = 0; const t0 = performance.now() + espera;
    const passo = (t: number) => { const x = Math.min(1, Math.max(0, (t - t0) / dura)); setV(de + (ate - de) * (1 - (1 - x) ** 3)); if (x < 1) id = requestAnimationFrame(passo); };
    id = requestAnimationFrame(passo); return () => cancelAnimationFrame(id);
  }, [de, ate, espera, dura]);
  return v;
}
const Sobe = ({ de, ate }: { de: number; ate: number }) => <>{Math.round(useSubida(de, ate)).toLocaleString("pt-BR")}</>;

/** Barra de treino da patente, de 0 a 100%. */
export function Treino({ form, de, rank, small }: { form: number; de?: number; rank: number; small?: boolean }) {
  const v = useSubida(de ?? form, form), ok = form >= 100;
  return (
    <div title={`Treino de ${rankName(rank).toLowerCase()}: ${form.toFixed(1).replace(".", ",")}%`}>
      {!small && <div className="mb-1 flex justify-between text-xs text-stone-400"><span>Treino de {rankName(rank).toLowerCase()}</span><b className={`tabular-nums ${ok ? "text-emerald-300" : "text-amber-200"}`}>{v.toFixed(v < 10 && v > 0 ? 1 : 0).replace(".", ",")}%</b></div>}
      <div className={`${small ? "h-1.5" : "h-2.5"} overflow-hidden rounded-full bg-stone-800`}><div className={`h-full rounded-full ${ok ? "bg-gradient-to-r from-emerald-500 to-lime-300" : "bg-gradient-to-r from-orange-600 to-amber-300"}`} style={{ width: `${Math.max(form > 0 ? 2 : 0, v)}%` }} /></div>
    </div>);
}

/** Barra do treino sannin, de quem tem o Modo Sábio. Fica logo abaixo da barra da patente. */
export function TreinoSannin({ t, small, texto }: { t: NonNullable<ReturnType<typeof sageOf>>; small?: boolean; texto?: boolean }) {
  const ok = t.form >= 100, nome = `Treino sannin (${t.sage === 2 ? "perfeito" : "imperfeito"})`;
  return (
    <div data-sannin title={`${nome}: ${t.form.toFixed(1).replace(".", ",")}%`}>
      {!small && <div className="mb-1 flex justify-between text-xs text-stone-400"><span className="flex items-center gap-1"><Icon name="sabio" size={13} className="text-amber-300" />{nome}</span><b className={`tabular-nums ${ok ? "text-emerald-300" : "text-amber-200"}`}>{Math.floor(t.form)}%</b></div>}
      <div className={`${small ? "h-1.5" : "h-2.5"} overflow-hidden rounded-full bg-stone-800`}><div className={`h-full rounded-full ${ok ? "bg-gradient-to-r from-emerald-500 to-lime-300" : "bg-gradient-to-r from-rose-500 to-amber-200"}`} style={{ width: `${Math.max(t.form > 0 ? 2 : 0, t.form)}%` }} /></div>
      {texto && <p className="mt-1.5 text-[11px] text-stone-400">{ok ? (t.sage === 2 ? "Potencial máximo: luta com a força da patente Sannin, seja qual for a patente." : "Limite do modo imperfeito: luta com a força de um jounin ou da própria patente, a que for maior.")
        : <>100% em {inDays(t.days)}, com +{t.gain} em cada atributo. {t.sage === 2 ? "Não depende da patente: um genin também chega à força de um Sannin." : "Não depende da patente: um genin chega à força de um jounin."} Patente mais alta treina mais rápido.</>}</p>}
    </div>);
}

/** Quanto falta para o nível de um Kage. */
export function RumoKage({ power, alvo }: { power: number; alvo: number }) {
  const p = Math.min(100, (power / alvo) * 100);
  return power >= alvo ? <p className="flex items-center gap-1.5 text-sm font-bold text-amber-200"><Icon name="crown" size={15} />Nível Kage alcançado</p>
    : <div><div className="mb-1 flex justify-between text-xs text-stone-400"><span className="flex items-center gap-1"><Icon name="crown" size={13} />Rumo ao nível Kage</span><span className="tabular-nums">{power} de {alvo}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full bg-amber-500" style={{ width: `${p}%` }} /></div></div>;
}

function Rosto({ w, size }: { w: EvoWho; size: number }) {
  const { state } = useGame(), r = state!.residents.find((x) => x.id === w.id), clan = r && state!.clans.find((c) => c.id === r.clan_id);
  return r ? <Avatar r={r} clan={clan} size={size} /> : <span className="grid shrink-0 place-items-center rounded-full bg-stone-800 font-bold" style={{ width: size, height: size }}>{w.n[0]}</span>;
}

function Destaque({ w, kind, alvo }: { w: EvoWho; kind: Evo["kind"]; alvo: number }) {
  const { state } = useGame(), pessoa = kind === "sabio" || kind === "sannin" ? state!.residents.find((x) => x.id === w.id) : undefined, sannin = pessoa && sageOf(state!, pessoa), cla = kind === "dote" ? state!.clans.find((c) => c.id === w.c && c.poder) : undefined;
  const d = w.p1 - w.p0, mudou = w.k1 !== w.k0;
  return (
    <div className="text-center">
      {kind === "olho" && <OlhoAbre s={w.o1 ?? 1} id={w.id} className="mx-auto mb-3 h-24 w-48" />}
      {kind === "selo" && <SeloAbre className="mx-auto mb-1 h-28 w-full max-w-xs" />}{kind === "portao" && <PortaoAbre g={w.o1 ?? 1} className="mx-auto mb-2 h-36 w-full max-w-xs" />}{cla && <DoteAbre clan={cla} s={w.o1 ?? 1} className={(w.o1 ?? 1) >= 2 && temSilhueta(cla.poder!.t, cla.poder!.tr) ? "mx-auto mb-2 h-52 w-64" : "mx-auto mb-3 h-28 w-full max-w-xs"} />}
      <div className="relative mx-auto grid h-28 w-28 place-items-center">{d > 0 && <span className="kv-aura absolute inset-1 rounded-full bg-[radial-gradient(circle,rgba(251,146,60,.75),transparent_68%)]" />}<Rosto w={w} size={92} /></div>
      <b className="mt-1 block text-lg">{w.n}</b>
      {kind === "olho" ? <div data-olho-evolui><span className="kv-carimbo mt-1 inline-flex items-center gap-1.5 rounded-lg border-2 border-red-600 px-2.5 py-0.5 text-sm font-black uppercase tracking-wide text-red-300"><Iris s={w.o1 ?? 1} id={w.id} size={18} />{OLHOS[w.o1 ?? 1].nome}</span><p className="mt-1.5 text-sm text-stone-300">{(w.o0 ?? 0) === 0 ? "O Sharingan despertou" : "O olho evoluiu"} {w.w}.</p><p className="text-xs text-stone-500">Treino e ganhos: +{OLHO_EV[w.o1 ?? 1]}% daqui em diante.</p></div>
        : kind === "selo" ? <div data-selo-evolui><span className="kv-carimbo mt-1 inline-flex items-center gap-1.5 rounded-lg border-2 border-purple-500 px-2.5 py-0.5 text-sm font-black uppercase tracking-wide text-purple-200">Selo Byakugou</span><p className="mt-1.5 text-sm text-stone-300">Anos de chakra guardado num ponto só. Se {w.n} for morrer, o selo se abre e salva a vida.</p></div>
        : kind === "portao" ? <div data-portao-evolui={w.o1}><span className="kv-carimbo mt-1 inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-0.5 text-sm font-black uppercase tracking-wide" style={{ borderColor: PORTOES[(w.o1 ?? 1) - 1].cor, color: PORTOES[(w.o1 ?? 1) - 1].cor }}>{PORTOES[(w.o1 ?? 1) - 1].nome}</span><p className="mt-1.5 text-sm text-stone-300">{w.o1 === 8 ? `Por 3 horas, ninguém segura ${w.n}. Depois, não volta mais.` : (w.o1 ?? 1) - (w.o0 ?? 0) > 1 ? `Abriu ${(w.o1 ?? 1) - (w.o0 ?? 0)} portões de uma vez.` : w.o1 === 7 ? "É o último que o treino alcança. O 8º não tem volta." : "O corpo aguentou mais um limite."}</p></div>
        : cla ? <div data-dote-evolui={w.o1}><span className="kv-carimbo mt-1 inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-0.5 text-sm font-black uppercase tracking-wide" style={{ borderColor: cla.poder!.cor, color: claro(cla.poder!.cor) }}>{cla.kekkei}{(w.o1 ?? 1) >= 2 && <span>· Forma plena</span>}</span><p className="mt-1.5 text-sm text-stone-300">{(w.o1 ?? 1) >= 2 ? "O poder do clã chegou ao máximo" : "O poder do clã despertou"} {w.w}.</p><p className="text-xs text-stone-500">Técnica nova: <b style={{ color: claro(cla.poder!.cor) }}>{(w.o1 ?? 1) >= 2 ? cla.poder!.g2 : cla.poder!.g1}</b></p></div>
        : mudou ? <span className="kv-carimbo mt-1 inline-flex items-center gap-1.5 rounded-lg border-2 border-orange-500 px-2.5 py-0.5 text-sm font-black uppercase tracking-wide text-orange-300">{rankName(w.k0)} → {rankName(w.k1)}</span> : <span className="text-sm text-stone-400">{rankName(w.k1)} · {FRASE[kind]}</span>}
      <div className="mt-3 flex items-end justify-center gap-3"><span className="pb-1 text-lg tabular-nums text-stone-500 line-through decoration-stone-700">{w.p0}</span><span className="text-5xl font-black tabular-nums text-orange-200"><Sobe de={w.p0} ate={w.p1} /></span><span className={`pb-1 text-lg font-bold tabular-nums ${d > 0 ? "text-emerald-300" : "text-stone-500"}`}>{d > 0 ? `+${d}` : "igual"}</span></div>
      <p className="text-xs text-stone-500">poder</p>
      {(w.h1 ?? 0) > (w.h0 ?? w.h1 ?? 0) && <p data-hp className="mt-1 text-sm text-stone-300">HP {w.h0} → <b className="text-emerald-300">{w.h1}</b></p>}
      <div className="mt-4 space-y-1.5 text-left">{COMBAT_ORDER.map((a, i) => { const x = w.a0[i], y = w.a1[i], max = Math.max(110, ...w.a1); return (
        <div key={a} className="kv-sobe flex items-center gap-2 text-xs" style={{ animationDelay: `${0.25 + i * 0.09}s` }}><span className="w-8 text-stone-500">{ATTR_SHORT[a]}</span>
          <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-stone-800"><BarraDupla x={x / max} y={y / max} cor={ATTR_COLOR[a]} /></span>
          <span className="w-8 text-right font-semibold tabular-nums"><Sobe de={x} ate={y} /></span><b className={`w-8 tabular-nums ${y > x ? "text-emerald-300" : "text-stone-600"}`}>{y > x ? `+${y - x}` : "–"}</b></div>); })}
        {(w.g1 ?? 0) > (w.g0 ?? w.g1 ?? 0) && <div data-genes-novos className="kv-sobe !mt-3 rounded-xl border border-amber-600 bg-amber-950/50 p-2.5 text-sm" style={{ animationDelay: "0.9s" }}><b className="text-amber-200">{kind === "olho" ? "O que o olho deu" : kind === "selo" ? "O que o selo deu" : kind === "portao" ? "O que o portão deu" : kind === "dote" ? "O que o poder deu" : "Bônus do exame externo"}</b><div className="mt-0.5 text-xs text-stone-200">Genes {w.g0}% → <b className="text-emerald-300">{w.g1}%</b>{(w.e1 ?? 0) > (w.e0 ?? 0) && <> · treino <b className="text-emerald-300">+{Math.round(w.e1! - w.e0!)}</b> em cada atributo e no HP</>}</div></div>}
        {w.t1 !== w.t0 && <p className="pt-1 text-xs text-stone-400">Ensino <span className="tabular-nums">{w.t0} → <b className="text-emerald-300">{w.t1}</b></span>: ensina melhor como sensei ou professor.</p>}</div>
      <div className="mt-4 space-y-3 rounded-xl border border-stone-800 bg-stone-900/60 p-3 text-left">
        {w.k1 >= 0 && <Treino form={w.f1} de={mudou ? 0 : w.f0} rank={w.k1} />}
        {sannin && <TreinoSannin t={sannin} texto />}
        {sannin || kind === "dote" || kind === "olho" || kind === "selo" || kind === "portao" ? null : <p className="text-xs text-stone-400">{w.f1 >= 100 ? `Força máxima desta patente. Próximo passo: ${nextRank(w.k1)}.` : mudou ? "O treino da patente nova começa agora. Complete para ficar bem mais forte." : `+${(w.f1 - w.f0).toFixed(1).replace(".", ",")}% de treino.`}</p>}
        {!!w.mv?.length && <p data-golpe-novo className="text-xs text-stone-300"><b className="text-amber-300">{w.mv.length === 1 ? "Aprendeu um golpe:" : `Aprendeu ${w.mv.length} golpes:`}</b> {w.mv.slice(0, 12).join(", ")}{w.mv.length > 12 ? ` e mais ${w.mv.length - 12}` : ""}.</p>}
        <RumoKage power={w.p1} alvo={alvo} /></div>
    </div>);
}
function BarraDupla({ x, y, cor }: { x: number; y: number; cor: string }) {
  const v = useSubida(x, y, 450, 1000);
  return <><span className="absolute inset-y-0 left-0 rounded-full bg-emerald-300" style={{ width: `${v * 100}%` }} /><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(x, v) * 100}%`, background: cor }} /></>;
}

export function Evolucao() {
  const { state, volta } = useGame(), path = usePathname() ?? "", [fila, setFila] = useState<Evo[]>([]), [i, setI] = useState(0), [quem, setQuem] = useState<number | null>(null), [n, setN] = useState(12), [modo, setModo] = useState<Modo>("sem-auto");
  const visto = useRef(0), vila = state?.village.id, aoVivo = /^\/(exame|ao-vivo|jounin|exame-interno)/.test(path), evo = state?.evo;
  useEffect(() => { setModo(lerModo()); }, []);
  useEffect(() => { visto.current = 0; setFila([]); }, [vila]);
  useEffect(() => {
    if (!evo?.length || volta || fila.length || !state ) return;
    const tenta = () => {
      const novos = evo.filter((e) => e.id > visto.current); if (!novos.length) return true;
      const m = lerModo(), abrir = novos.filter((e) => abre(e, m));
      // não interrompe quem está escrevendo, com outra janela aberta ou assistindo a uma luta
      if (abrir.length) {
        const foco = document.activeElement?.tagName ?? "";
        if (document.visibilityState !== "visible" || /INPUT|TEXTAREA|SELECT/.test(foco) || document.querySelector(".fixed.inset-0.z-50") || (aoVivo && abrir.every((e) => e.kind === "missao" || e.kind === "cem"))) return false;
      }
      visto.current = Math.max(...novos.map((e) => e.id)); rpc("kv_evo_seen", { p_upto: visto.current }).catch(() => {});
      if (abrir.length) { setI(0); setQuem(null); setN(12); setFila(abrir); (abrir[0].kind === "sabio" || abrir[0].kind === "sannin" || abrir[0].kind === "selo" ? sfx.sage() : sfx.reveal(abrir[0].kind !== "missao")); }
      return true;
    };
    if (tenta()) return;
    const t = setInterval(() => { if (tenta()) clearInterval(t); }, 1200);
    return () => clearInterval(t);
  }, [evo, volta, fila.length, aoVivo, state]);
  const e = fila[i];
  if (!e || !state) return null;
  const alvo = state.config.kage_power ?? 800, um = e.who.length === 1 ? e.who[0] : e.who.find((w) => w.id === quem), fim = i >= fila.length - 1;
  const soma = e.who.reduce((a, w) => a + w.p1 - w.p0, 0), fecha = () => { setFila([]); (document.activeElement as HTMLElement | null)?.blur?.(); };
  const segue = () => { if (quem && e.who.length > 1) return setQuem(null); if (fim) return fecha(); setI(i + 1); setQuem(null); setN(12); sfx.reveal(false); };
  return (
    <Modal open onClose={fecha} title="Evolução">
      <div data-evolucao={e.kind}>
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-orange-900/70 bg-gradient-to-r from-orange-950/70 to-transparent p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-orange-900/60 text-orange-200"><Icon name={ICONE[e.kind]} size={22} /></span>
          <div className="min-w-0 flex-1 leading-tight"><b className="block">{e.title}</b><span className="text-xs text-stone-400">{e.who.length === 1 ? FRASE[e.kind] : `${e.who.length} ninjas`}{soma > 0 && <> · <b className="text-emerald-300">+{soma.toLocaleString("pt-BR")} de poder</b></>}</span></div>
          {fila.length > 1 && <span className="shrink-0 rounded-full bg-stone-800 px-2 py-0.5 text-xs tabular-nums text-stone-300">{i + 1} de {fila.length}</span>}
        </div>
        {um ? <Destaque key={`${e.id}-${um.id}`} w={um} kind={e.kind} alvo={alvo} /> : <>
          <div key={e.id} className="grid gap-2 sm:grid-cols-2">{e.who.slice(0, n).map((w, k) => { const d = w.p1 - w.p0; return (
            <button key={w.id} onClick={() => setQuem(w.id)} className="kv-sobe flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-900/60 p-2.5 text-left hover:border-orange-700" style={{ animationDelay: `${Math.min(k, 10) * 0.07}s` }}>
              <Rosto w={w} size={44} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{w.n}</b><span className="block text-[11px] text-stone-400">{w.k1 !== w.k0 ? <b className="text-orange-300">{rankName(w.k0)} → {rankName(w.k1)}</b> : rankName(w.k1)} · treino {Math.floor(w.f1)}%</span><span className="mt-1 block"><Treino form={w.f1} de={w.k1 !== w.k0 ? 0 : w.f0} rank={w.k1} small /></span></span>
              <span className="text-right leading-tight"><b className="block text-lg tabular-nums text-orange-200"><Sobe de={w.p0} ate={w.p1} /></b><span className={`text-xs font-bold tabular-nums ${d > 0 ? "text-emerald-300" : "text-stone-600"}`}>{d > 0 ? `+${d}` : "igual"}</span></span>
            </button>); })}</div>
          {e.who.length > n && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setN(n + 24)}>Mostrar mais ({e.who.length - n})</button>}
          <p className="mt-2 text-center text-xs text-stone-500">Toque em um ninja para ver cada atributo.</p></>}
        <div className="mt-4 flex gap-2">{!fim && <button className="btn-ghost" onClick={fecha}>Fechar tudo</button>}<button className="btn flex-1" onClick={segue}>{quem && e.who.length > 1 ? "Voltar à lista" : fim ? "Continuar" : "Próxima"}</button></div>
        <label className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500">Abrir esta janela sozinha:
          <select value={modo} onChange={(x) => { const m = x.target.value as Modo; localStorage.setItem(KEY, m); setModo(m); }} className="rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-stone-300">{OPCOES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
    </Modal>);
}
