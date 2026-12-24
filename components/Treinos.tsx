"use client";
// Patente e treino: o mesmo filtro em Moradores e na Academia, e a lista de quem está perto dos 100%.
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { useSearch } from "@/components/Finder";
import { Avatar } from "@/components/ui";
import { TreinoSannin } from "./Evolucao";
import { NO_SCHOOL, RANKS, age, inDays, nextRank, rankName, sageOf, trainOf, type GameState, type Resident } from "@/lib/kv";

// patente dos ninjas; quem é ANBU também aparece na patente dele. O Kage fica de fora, porque o cargo dele é outro
export const PATENTS: { k: string; label: string; is: (r: Resident) => boolean }[] = [
  { k: "estudante", label: "Estudante", is: (r) => r.rank < 0 }, ...RANKS.map((label, i) => ({ k: "p" + i, label, is: (r: Resident) => r.rank === i })), { k: "anbu", label: "ANBU", is: (r) => !!r.anbu },
];
export const hasPatent = (r: Resident, k: string) => r.status === "morador" && r.role === "ninja" && !r.is_kage && !!PATENTS.find((p) => p.k === k)?.is(r);
export const FAIXAS: { k: string; label: string; is: (v: number) => boolean }[] = [
  { k: "100", label: "em 100%", is: (v) => v >= 100 }, { k: "75", label: "de 75 a 99%", is: (v) => v >= 75 && v < 100 }, { k: "50", label: "de 50 a 74%", is: (v) => v >= 50 && v < 75 }, { k: "25", label: "de 25 a 49%", is: (v) => v >= 25 && v < 50 }, { k: "0", label: "abaixo de 25%", is: (v) => v < 25 },
];
/** Treino da patente (ou preparo, para estudante), de 0 a 100, e quantos dias faltam. null para quem não treina. */
export function treinoDe(s: GameState, r: Resident): { v: number; dias: number } | null {
  if (r.status !== "morador" || r.role !== "ninja" || r.is_kage) return null;
  if (r.rank >= 0) { const t = trainOf(s, r); return t && { v: t.form, dias: t.days }; }
  const sc = s.village.school ?? NO_SCHOOL, v = r.prep ?? 0; return { v, dias: v >= 100 ? 0 : (100 - v) / 100 / (1 + 0.25 * sc.level + 0.1 * sc.helpers + 0.005 * sc.q) };
}
export const naFaixa = (s: GameState, r: Resident, k: string) => { const t = treinoDe(s, r); return !!t && !!FAIXAS.find((f) => f.k === k)?.is(t.v); };

/** Dois seletores lado a lado. As contagens de um respeitam a escolha do outro. */
export function FiltroTreino({ list, pat, faixa, onPat, onFaixa }: { list: Resident[]; pat: string; faixa: string; onPat: (k: string) => void; onFaixa: (k: string) => void }) {
  const { state } = useGame(), s = state!;
  const pats = useMemo(() => { const l = faixa ? list.filter((r) => naFaixa(s, r, faixa)) : list; return PATENTS.map((p) => ({ ...p, n: l.filter((r) => hasPatent(r, p.k)).length, tem: list.some((r) => hasPatent(r, p.k)) })).filter((p) => p.tem || p.k === pat); }, [list, s, faixa, pat]);
  const fx = useMemo(() => { const l = pat ? list.filter((r) => hasPatent(r, pat)) : list; return FAIXAS.map((f) => ({ ...f, n: l.filter((r) => naFaixa(s, r, f.k)).length })); }, [list, s, pat]);
  const cls = (on: boolean) => `input min-w-0 !w-full !py-2 text-sm ${on ? "!border-red-500 !bg-red-950/50" : ""}`;
  return <div data-filtro-treino className="grid grid-cols-2 gap-2">
    <select aria-label="Filtrar por patente" className={cls(!!pat)} value={pat} onChange={(e) => onPat(e.target.value)}><option value="">Todas as patentes</option>{pats.map((p) => <option key={p.k} value={p.k}>{p.label} ({p.n})</option>)}</select>
    <select aria-label="Filtrar por treino" className={cls(!!faixa)} value={faixa} onChange={(e) => onFaixa(e.target.value)}><option value="">Qualquer treino</option>{fx.map((f) => <option key={f.k} value={f.k}>Treino {f.label} ({f.n})</option>)}</select></div>;
}

export function BarraTreino({ v }: { v: number }) {
  return <span className="flex items-center gap-2"><span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-stone-800"><span className={`block h-full rounded-full ${v >= 100 ? "bg-emerald-400" : "bg-amber-400"}`} style={{ width: `${Math.max(v > 0 ? 2 : 0, Math.min(100, v))}%` }} /></span><b className={`w-10 shrink-0 text-right text-xs tabular-nums ${v >= 100 ? "text-emerald-300" : "text-amber-200"}`}>{Math.floor(v)}%</b></span>;
}

/** Academia: resumo por patente e, ao tocar, a lista de cada ninja com a % do treino. */
export function TreinoDosNinjas({ onVer }: { onVer: (id: number) => void }) {
  const { state } = useGame(), s = state!, [pat, setPat] = useState(""), [faixa, setFaixa] = useState(""), [aberto, setAberto] = useState(false);
  const todos = useMemo(() => s.residents.map((r) => ({ r, t: treinoDe(s, r)! })).filter((x) => x.t), [s]);
  const grupos = useMemo(() => PATENTS.map((p) => { const l = todos.filter((x) => hasPatent(x.r, p.k)); return { ...p, n: l.length, media: l.reduce((a, x) => a + Math.min(100, x.t.v), 0) / Math.max(1, l.length), prontos: l.filter((x) => x.t.v >= 100).length }; }).filter((p) => p.n), [todos]);
  // quem está mais perto de completar vem primeiro; quem já completou fica no fim, a não ser que se peça só os 100%
  const lista = useMemo(() => todos.filter((x) => (!pat || hasPatent(x.r, pat)) && (!faixa || naFaixa(s, x.r, faixa))).sort((a, b) => Number(a.t.v >= 100) - Number(b.t.v >= 100) || b.t.v - a.t.v || b.r.power - a.r.power), [todos, pat, faixa, s]);
  const f = useSearch(lista, s.clans, (x) => x.r), time = (r: Resident) => s.teams.find((t) => t.leader_id === r.id || t.member_ids.includes(r.id));
  if (!todos.length) return null;
  return <section className="panel mb-4" data-treinos><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Treino dos ninjas</h2><button className="btn-ghost btn-sm" aria-expanded={aberto} onClick={() => { setAberto(!aberto); setPat(""); setFaixa(""); }}>{aberto ? "Fechar a lista" : "Ver a lista"}</button></div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{grupos.map((g) => { const on = aberto && pat === g.k; return <button key={g.k} aria-pressed={on} onClick={() => { setPat(on ? "" : g.k); setAberto(true); }} className={`rounded-lg border p-2 text-left ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 bg-stone-950/60 hover:border-stone-600"}`}><span className="flex items-baseline justify-between gap-1 text-sm"><b className="truncate">{g.label}</b><b className="tabular-nums">{g.n}</b></span><BarraTreino v={g.media} /><span className="text-[11px] text-stone-400">{g.prontos ? `${g.prontos} em 100%` : "ninguém em 100%"}</span></button>; })}</div>
    {aberto && <div className="mt-3 space-y-2 border-t border-stone-800 pt-3"><FiltroTreino list={todos.map((x) => x.r)} pat={pat} faixa={faixa} onPat={setPat} onFaixa={setFaixa} />{f.box}
      {!lista.length ? <p className="text-sm text-stone-500">Ninguém com esses filtros.</p> : <div className="grid max-h-[60vh] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">{f.shown.map(({ r, t }) => <button key={r.id} data-treino-de={r.id} title="Ver a ficha" onClick={() => onVer(r.id)} className="flex items-center gap-2.5 rounded-lg border border-stone-800 p-2 text-left hover:border-stone-600"><Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={38} />
        <span className="min-w-0 flex-1"><span className="flex items-baseline gap-1.5"><b className="truncate text-sm">{r.name}</b><span className="shrink-0 text-[11px] text-stone-400">{rankName(r.rank)}{r.anbu ? " · ANBU" : ""} · poder {r.power}</span></span><BarraTreino v={t.v} />{sageOf(s, r) && <span className="mt-1 block"><TreinoSannin t={sageOf(s, r)!} /></span>}
          <span className="block truncate text-[11px] text-stone-400">{t.v >= 100 ? (r.rank < 0 ? (age(r) < 12 ? "espera fazer 12 anos" : "pronto para virar genin") : `próximo passo: ${nextRank(r.rank)}`) : `100% em ${inDays(t.dias)}`}{time(r) ? ` · ${time(r)!.name}` : r.rank === 0 ? " · sem equipe, treina mais devagar" : ""}</span></span></button>)}</div>}</div>}
  </section>;
}
