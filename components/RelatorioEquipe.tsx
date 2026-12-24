"use client";
// Relatório da equipe: evolução geral (poder por dia) e de cada ninja desde que entrou.
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { ATTR_SHORT, COMBAT_ORDER, ago, inDays, nextRank, rankName, rankXp, sageOf, trainOf, type Team } from "@/lib/kv";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { RumoKage, Treino, TreinoSannin } from "./Evolucao";
import { Avatar, Modal } from "./ui";

type Conta = { ok: number; fail: number };
type Dados = { id: number; created_at: string; since: Record<string, { p: number; k: number; at: string }>; hist: { d: string; m: Record<string, number> }[]; missions: Conta; expeditions: Conta; last: { code: string; ok: boolean; at: string }[] };

function Linha({ pts }: { pts: { d: string; v: number }[] }) {
  const [hi, setHi] = useState<number | null>(null), W = typeof window !== "undefined" && window.innerWidth < 640 ? 320 : 700, H = 130, L = 40, R = 12, T = 12, B = 22;
  const vs = pts.map((p) => p.v), lo0 = Math.min(...vs), hi0 = Math.max(...vs), folga = Math.max(10, (hi0 - lo0) * 0.15), lo = Math.max(0, lo0 - folga), top = hi0 + folga;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, pts.length - 1), y = (v: number) => T + (1 - (v - lo) / (top - lo)) * (H - T - B), dia = (d: string) => d === "agora" ? "agora" : `${d.slice(8)}/${d.slice(5, 7)}`;
  const at = hi ?? pts.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={`Poder da equipe por dia: de ${vs[0]} para ${vs[vs.length - 1]}`} onPointerLeave={() => setHi(null)}
      onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * W; setHi(Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / (W - L - R)) * (pts.length - 1))))); }}>
      {[lo, (lo + top) / 2, top].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#292524" /><text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#a8a29e">{Math.round(v)}</text></g>)}
      {pts.map((p, i) => (i === 0 || i === pts.length - 1 || (pts.length > 6 && i === Math.floor(pts.length / 2))) && <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"} fontSize="10" fill="#a8a29e">{dia(p.d)}</text>)}
      {hi !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="#57534e" />}
      <polyline fill="none" stroke="#ea580c" strokeWidth="2" strokeLinejoin="round" points={pts.map((p, i) => `${x(i)},${y(p.v)}`).join(" ")} />
      <circle cx={x(at)} cy={y(pts[at].v)} r="4.5" fill="#ea580c" stroke="#0c0a09" strokeWidth="2" />
      <text x={Math.min(W - R - 4, Math.max(L + 30, x(at)))} y={Math.max(10, y(pts[at].v) - 9)} textAnchor={at === pts.length - 1 ? "end" : "middle"} fontSize="12" fontWeight="700" fill="#e7e5e4">{hi !== null ? `${dia(pts[at].d)}: ` : ""}{pts[at].v}</text>
    </svg>);
}

export function RelatorioEquipe({ team, onClose, onVer }: { onVer: (id: number) => void; team: Team; onClose: () => void }) {
  const { state, toast } = useGame(), now = useNow(), s = state!, [d, setD] = useState<Dados | null>(null);
  useEffect(() => { let vivo = true; rpc<Dados>("kv_team_report", { p_id: team.id }).then((x) => { if (vivo) setD(x); }).catch((e) => { toast((e as Error).message, "err"); onClose(); }); return () => { vivo = false; }; }, [team.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const gente = [team.leader_id, ...team.member_ids].map((id) => s.residents.find((r) => r.id === id && r.status === "morador")).filter((r) => !!r);
  const total = gente.reduce((a, r) => a + r.power, 0), entrou = d ? gente.reduce((a, r) => a + (d.since[r.id]?.p ?? r.power), 0) : total, ms = gente.filter((r) => r.id !== team.leader_id);
  const media = ms.length ? ms.reduce((a, r) => a + (r.form ?? 0), 0) / ms.length : 0, prontos = ms.filter((r) => (r.form ?? 0) >= 100).length, falta = Math.max(0, ...ms.map((r) => trainOf(s, r)?.days ?? 0));
  // só soma quem está na equipe hoje, nos dias em que todos já estavam: assim a linha não pula quando alguém entra
  const dias = (d?.hist ?? []).filter((h) => gente.every((r) => h.m[r.id] !== undefined)).map((h) => ({ d: h.d, v: gente.reduce((a, r) => a + h.m[r.id], 0) })), pts = [...dias, { d: "agora", v: total }];
  const conta = (c?: Conta) => (c ? c.ok + c.fail : 0), pct = d && conta(d.missions) ? Math.round((d.missions.ok / conta(d.missions)) * 100) : null;
  return (
    <Modal open wide onClose={onClose} title={`Relatório: ${team.name}`}>
      {!d ? <p className="py-8 text-center text-stone-500">Carregando…</p> : <div className="space-y-4" data-relatorio>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Poder da equipe", total.toLocaleString("pt-BR"), total > entrou ? `+${total - entrou} desde que entraram` : "sem mudança ainda"], ["Treino dos membros", `${Math.round(media)}%`, prontos === ms.length ? "todos em 100%" : `${prontos} de ${ms.length} em 100%`],
            ["Todos em 100%", falta > 0 ? inDays(falta) : "pronto", falta > 0 ? "missões aceleram" : ms.every((r) => r.rank === 0) ? "força máxima para o exame" : "força máxima"], ["Missões", String(conta(d.missions)), pct === null ? "nenhuma ainda" : `${pct}% de sucesso${conta(d.expeditions) ? ` · ${conta(d.expeditions)} expedições` : ""}`]].map(([l, v, h]) => (
            <div key={l} className="rounded-xl border border-stone-800 bg-stone-900/60 p-3"><div className="text-[11px] text-stone-500">{l}</div><b className="text-xl tabular-nums">{v}</b><div className="text-[11px] text-stone-400">{h}</div></div>))}
        </div>
        <section className="rounded-xl border border-stone-800 bg-stone-900/40 p-3"><h3 className="mb-1 text-sm font-bold">Evolução geral <span className="font-normal text-stone-500">poder somado, por dia</span></h3>
          {pts.length > 1 ? <><Linha pts={pts} /><details className="text-xs text-stone-500"><summary className="cursor-pointer">Ver em números</summary><ul className="mt-1 grid grid-cols-2 gap-x-4 tabular-nums sm:grid-cols-4">{pts.map((p) => <li key={p.d}>{p.d === "agora" ? "agora" : `${p.d.slice(8)}/${p.d.slice(5, 7)}`}: {p.v}</li>)}</ul></details></> : <p className="text-xs text-stone-500">O gráfico aparece a partir de amanhã, com um ponto por dia.</p>}</section>
        <section><h3 className="mb-2 text-sm font-bold">Cada ninja</h3><div className="grid gap-2 md:grid-cols-2">{gente.map((r) => {
          const i = d.since[r.id], up = r.power - (i?.p ?? r.power), t = trainOf(s, r), b = r.base?.a, xp = rankXp(r.rank);
          return (
            <div key={r.id} className="rounded-xl border border-stone-800 bg-stone-900/60 p-3">
              <div className="flex items-center gap-3"><button data-ficha={r.id} title="Ver a ficha" onClick={() => onVer(r.id)} className="group flex min-w-0 flex-1 items-center gap-3 text-left"><Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={44} />
                <div className="min-w-0 flex-1 leading-tight"><b className="block truncate group-hover:text-orange-300">{r.name}</b><span className="text-[11px] text-stone-400">{r.id === team.leader_id ? "Líder · " : ""}{rankName(r.rank)}{i && i.k !== r.rank ? ` (entrou ${rankName(i.k).toLowerCase()})` : ""}{i ? ` · na equipe ${ago(i.at, now)}` : ""}</span></div></button>
                <div className="text-right leading-tight"><b className="text-lg tabular-nums">{r.power}</b><div className={`text-xs font-bold tabular-nums ${up > 0 ? "text-emerald-300" : "text-stone-500"}`}>{up > 0 ? `+${up}` : "igual"}</div></div></div>
              {t && <div className="mt-2.5 space-y-2.5"><Treino form={t.form} rank={r.rank} />
                <p className="text-[11px] text-stone-400">{t.form >= 100 ? `Força máxima de ${rankName(r.rank).toLowerCase()}. Próximo passo: ${nextRank(r.rank)}${xp ? ` com ${xp.toLocaleString("pt-BR")} de experiência (tem ${r.xp.toLocaleString("pt-BR")})` : ""}.` : `100% em ${inDays(t.days)} · até +${t.gain} em cada atributo nesta patente`}</p>
                {b && r.power !== r.base!.p && <div className="flex flex-wrap gap-1 text-[10px]">{COMBAT_ORDER.map((a, k) => <span key={a} className="rounded bg-stone-950 px-1.5 py-0.5 tabular-nums text-stone-400">{ATTR_SHORT[a]} {r[a]} {r[a] > b[k] && <b className="text-emerald-300">+{r[a] - b[k]}</b>}</span>)}</div>}
                {sageOf(s, r) && <TreinoSannin t={sageOf(s, r)!} texto />}
                <RumoKage power={r.power} alvo={s.config.kage_power ?? 800} /></div>}
              {r.id === team.leader_id && <p className="mt-2 text-[11px] text-stone-400">Ensino {r.teach} · Reputação {r.rep}. Quanto melhores, mais rápido os membros treinam.</p>}
            </div>); })}</div></section>
        {d.last.length > 0 && <section><h3 className="mb-1.5 text-sm font-bold">Últimas missões</h3><div className="space-y-1 text-xs">{d.last.map((m, i) => <div key={i} className="flex items-center gap-2 rounded-lg bg-stone-900/60 px-2.5 py-1.5"><Icon name="missoes" size={13} className="text-stone-500" /><span className="min-w-0 flex-1 truncate">{s.defs.missions[m.code]?.name ?? "Missão"}</span><b className={m.ok ? "text-emerald-300" : "text-red-300"}>{m.ok ? "Cumprida" : "Falhou"}</b><span className="text-stone-600">{ago(m.at, now)}</span></div>)}</div></section>}
      </div>}
    </Modal>);
}
