"use client";
// Funções automáticas dos civis e retirada de ninjas da função (aba Moradores).
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Avatar, Modal } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { planJobs } from "@/lib/auto";
import type { Mods } from "@/lib/production";
import { FN_LABEL, FN_LIST, type Fn } from "@/lib/work";
import { useSearch } from "./Finder";
import { JOB_LABEL, age, facultyIds, rankName, type Resident } from "@/lib/kv";

export function AutoJobs({ onClose }: { onClose: () => void }) {
  const { state, act } = useGame(), s = state!, [busy, setBusy] = useState(false);
  const mods = useGame().state?.mods ?? null;
  const planos = useMemo(() => (mods ? { parados: planJobs(s, mods, Date.now(), true), todos: planJobs(s, mods, Date.now()) } : null), [s, mods]);
  const [escolha, setEscolha] = useState<"parados" | "todos" | null>(null), modo = escolha ?? (planos && planos.parados.total === 0 ? "todos" : "parados"), plan = planos?.[modo] ?? null;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const fm = useSearch(plan?.moves ?? [], s.clans, (m) => m.r);
  const before = (j: string) => s.residents.filter((r) => r.status === "morador" && r.role === "civil" && r.job === j && age(r) >= 16).length;
  return (
    <Modal open wide onClose={onClose} title="Dar trabalho">
      {planos && planos.todos.total > 0 && <div role="radiogroup" aria-label="Quem recebe função" className="mb-3 grid gap-2 sm:grid-cols-2">{([["parados", "Só quem está sem trabalho", planos.parados.total ? `${planos.parados.total} ${planos.parados.total === 1 ? "pessoa parada recebe" : "pessoas paradas recebem"} função. Quem já trabalha não muda.` : "Ninguém está parado agora."], ["todos", "Todos os civis", `Reorganiza os ${planos.todos.total} civis, inclusive quem já tem função.`]] as const).map(([k, l, d]) => (
        <button key={k} role="radio" aria-checked={modo === k} data-modo={k} disabled={k === "parados" && !planos.parados.total} onClick={() => setEscolha(k)} className={`flex items-start gap-2.5 rounded-xl border p-3 text-left disabled:opacity-40 ${modo === k ? "border-red-500 bg-red-950/40" : "border-stone-700 bg-stone-900 hover:border-stone-500"}`}>
          <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${modo === k ? "border-red-400" : "border-stone-600"}`}>{modo === k && <span className="h-2 w-2 rounded-full bg-red-400" />}</span><span><b className="block text-sm">{l}</b><span className="text-xs text-stone-400">{d}</span></span></button>))}</div>}
      {!plan ? <p className="text-sm text-stone-500">Calculando…</p> : plan.total === 0 ? <p className="text-sm text-stone-400">Nenhum civil adulto livre na vila agora. Ninjas não entram aqui: para usar um ninja em outra tarefa, tire a função dele na aba Ninjas.</p> : <>
        <p className="mb-3 text-sm text-stone-400">{modo === "parados" ? "Cada pessoa parada" : "Cada civil"} vai para a função em que rende mais. Antes disso, a vila garante comida para todos e pelo menos uma pessoa em cada serviço com prédio pronto. Ninjas, Kage e professores da academia não mudam.</p>
        <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">{FN_LIST.filter((j) => s.defs.jobs[j] && (before(j) || plan.count[j])).map((j) => { const a = before(j), b = plan.count[j] ?? 0; return (
          <div key={j} className="flex items-center justify-between rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs"><span className="text-stone-400">{FN_LABEL[j]}</span><b className="tabular-nums">{a === b ? b : <>{a} → <span className={b > a ? "text-emerald-300" : "text-orange-300"}>{b}</span></>}</b></div>); })}</div>
        {plan.food.made < plan.food.eat && <p className="mb-3 rounded-lg border border-orange-900 bg-orange-950/30 p-2 text-xs text-orange-200">Mesmo com essa divisão, a vila come mais do que produz. Faltam civis: aceite mais moradores ou tire alguns ninjas da função.</p>}
        {plan.moves.length === 0 ? <p className="text-sm text-emerald-300">Todo mundo já está no melhor lugar. Nada para mudar.</p> : <>
          <div className="mb-1.5 text-sm font-bold">{plan.moves.length} {modo === "parados" ? (plan.moves.length === 1 ? "pessoa começa a trabalhar" : "pessoas começam a trabalhar") : <>{plan.moves.length === 1 ? "pessoa muda" : "pessoas mudam"} de função</>}{plan.kept > 0 && <span className="font-normal text-stone-500"> · {plan.kept} {plan.kept === 1 ? "continua" : "continuam"} onde {plan.kept === 1 ? "está" : "estão"}</span>}</div>
          {fm.box}<div className="grid max-h-[38vh] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">{fm.shown.map(({ r, from, to }) => (
            <div key={r.id} className="flex items-center gap-2 rounded-lg border border-stone-800 p-1.5 text-xs"><Avatar r={r} clan={clan(r.clan_id)} size={30} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-stone-500">{from ? JOB_LABEL[from] : "Desocupado"} → <b className="text-emerald-300">{JOB_LABEL[to]}</b></span></span></div>))}</div>
          {modo === "todos" && <p className="mt-2 text-[11px] text-stone-500">A experiência na função antiga fica guardada.</p>}
          <button className="btn mt-3 w-full" disabled={busy} onClick={async () => { setBusy(true); const n = plan.moves.length; const x = await act<number>("kv_jobs_set", { p: plan.moves.map((q) => ({ id: q.r.id, job: q.to })) }, `Funções atribuídas: ${n} ${n === 1 ? "mudança" : "mudanças"}.`); setBusy(false); if (x !== null) onClose(); }}>{modo === "parados" ? `Dar trabalho a ${plan.moves.length === 1 ? "1 pessoa" : `${plan.moves.length} pessoas`}` : "Aplicar as mudanças"}</button></>}
      </>}
    </Modal>
  );
}

// quem pode deixar de ser ninja agora
export const canDismiss = (r: Resident, now: number) => r.status === "morador" && r.role === "ninja" && !r.is_kage && age(r) >= 16 && !(r.busy_until && new Date(r.busy_until).getTime() > now);
// os mais fracos entre os já formados e fora das equipes: estudante ainda não rendeu o que pode, e tirar um sensei ou membro deixaria a equipe parada
export const weakest = (l: Resident[], teams: { leader_id: number; member_ids: number[] }[], now: number, n = 10) => { const busy = new Set(teams.flatMap((t) => [t.leader_id, ...t.member_ids])); return l.filter((r) => canDismiss(r, now) && r.rank >= 0 && !busy.has(r.id)).sort((a, b) => a.power - b.power || a.id - b.id).slice(0, n); };

export function DismissNinjas({ ids, onClose, onDone }: { ids: number[]; onClose: () => void; onDone: () => void }) {
  const { state, act, toast } = useGame(), s = state!, [keep, setKeep] = useState<Set<number>>(new Set()), [busy, setBusy] = useState(false);
  const list = s.residents.filter((r) => ids.includes(r.id) && r.role === "ninja").sort((a, b) => a.power - b.power), go = list.filter((r) => !keep.has(r.id)), staff = new Set(facultyIds(s.village));
  const team = (r: Resident) => s.teams.find((t) => t.leader_id === r.id || t.member_ids.includes(r.id)), old = go.filter((r) => age(r) >= 30 && !r.is_legend && !r.char_id).length, broken = new Set(go.map((r) => team(r)?.name).filter(Boolean));
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  return (
    <Modal open onClose={onClose} title={`Tirar ${go.length} ${go.length === 1 ? "ninja" : "ninjas"} da função`}>
      <p className="mb-2 text-sm text-stone-400">Eles ficam desempregados e livres para outra tarefa na vila. A patente e os atributos continuam guardados. Desmarque quem você quer manter como ninja.</p>
      <div className="max-h-[42vh] space-y-1.5 overflow-y-auto pr-1">{list.map((r) => { const t = team(r); return (
        <label key={r.id} className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-2 text-xs ${keep.has(r.id) ? "border-stone-800 opacity-50" : "border-red-900 bg-red-950/20"}`}>
          <input type="checkbox" className="h-4 w-4 accent-red-600" checked={!keep.has(r.id)} onChange={() => setKeep((k) => { const n = new Set(k); if (!n.delete(r.id)) n.add(r.id); return n; })} /><Avatar r={r} clan={clan(r.clan_id)} size={32} />
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-stone-500">{Math.floor(age(r))} anos · {rankName(r.rank)} · poder {r.power}{t ? ` · ${t.name}` : ""}{r.medic ? " · ninja médico" : ""}{r.anbu ? " · ANBU" : ""}{staff.has(r.id) ? " · academia" : ""}</span></span></label>); })}</div>
      {broken.size > 0 && <p className="mt-2 text-xs text-orange-300">{broken.size === 1 ? "Fica uma vaga aberta em" : "Ficam vagas abertas em"} {[...broken].join(", ")}. Preencha na Academia antes da próxima missão ou exame.</p>}
      {old > 0 && <p className="mt-2 text-xs text-orange-300">{old === 1 ? "1 pessoa tem" : `${old} pessoas têm`} 30 anos ou mais e não {old === 1 ? "poderá" : "poderão"} voltar a ser ninja.</p>}
      <div className="mt-3 flex gap-2"><button className="btn-ghost flex-1" onClick={onClose}>Cancelar</button>
        <button className="btn flex-1" disabled={busy || go.length === 0} onClick={async () => { setBusy(true); const x = await act<{ done: number; skipped: { name: string; why: string }[] }>("kv_ninjas_dismiss", { p_ids: go.map((r) => r.id) }); setBusy(false); if (!x) return;
          if (x.done) toast(`${x.done} ${x.done === 1 ? "ninja ficou" : "ninjas ficaram"} sem função.`, "ok"); if (x.skipped.length) toast(`Não saíram: ${x.skipped.map((q) => `${q.name} (${q.why})`).join(", ")}.`, "err"); onDone(); }}>Tirar da função</button></div>
    </Modal>
  );
}
