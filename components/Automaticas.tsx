"use client";
// Equipes designadas para uma missão ou expedição: vão, voltam, descansam e partem de novo sozinhas, com o jogo aberto ou fechado.
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { until, type GameState, type Resident, type Team } from "@/lib/kv";

const ms = (x?: string | null) => (x ? new Date(x).getTime() : 0);
export const autoNome = (s: GameState, t: Team) => (!t.auto ? "" : t.auto.k === "m" ? s.defs.missions[t.auto.code!]?.name ?? "Missão" : `${t.auto.name} · ${t.auto.hours}h`);
/** O que a equipe automática está fazendo agora. */
export function autoStatus(s: GameState, t: Team, now: number): [string, string] {
  const ids = [t.leader_id, ...t.member_ids], m = s.missions.find((x) => !x.done && x.team_id === t.id), e = s.expeditions.find((x) => !x.done && x.ninja_ids.some((id) => ids.includes(id)));
  if (m) return [t.auto?.k === "m" && m.code === t.auto.code ? `em missão, volta em ${until(m.ends_at, now)}` : `termina outra missão em ${until(m.ends_at, now)}`, "text-amber-300"];
  if (e) return [`em expedição, volta em ${until(e.ends_at, now)}`, "text-amber-300"];
  if (t.auto_note) return [t.auto_note, "text-orange-300"];
  const g = ids.map((id) => s.residents.find((r) => r.id === id)).filter((r): r is Resident => !!r), late = (k: "injured_until" | "rest_until" | "busy_until") => g.filter((r) => ms(r[k]) > now).sort((a, b) => ms(b[k]) - ms(a[k]))[0];
  const f = late("injured_until"), d = late("rest_until"), b = late("busy_until");
  if (f) return [`espera ${f.name} se curar: ${until(f.injured_until!, now)}`, "text-red-300"];
  if (b) return [`espera ${b.name} voltar: ${until(b.busy_until!, now)}`, "text-stone-400"];
  if (d) return [`descansando, parte em ${until(d.rest_until!, now)}`, "text-sky-300"];
  return ["pronta, parte no próximo minuto", "text-emerald-300"];
}

export function EquipesAutomaticas({ children }: { children?: React.ReactNode }) {
  const { state, act } = useGame(), now = useNow(), s = state!, on = s.teams.filter((t) => t.auto), parou = s.teams.filter((t) => !t.auto && t.auto_note);
  return (
    <section className="panel mb-4 space-y-3" data-automaticas>
      <div><h2 className="font-bold">Equipes automáticas{on.length > 0 && <span className="font-normal text-stone-500"> · {on.length} de {s.teams.length}</span>}</h2>
        <p className="text-xs text-stone-400">Designe uma equipe e ela repete a mesma saída sozinha, mesmo com o jogo fechado. Só parte com os 4 em condições: espera o descanso e a cura de todos.</p></div>
      {children}
      {on.length > 0 && <div className="max-h-[40vh] space-y-1.5 overflow-y-auto pr-1">{on.map((t) => { const [txt, c] = autoStatus(s, t, now); return (
        <div key={t.id} data-auto={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-stone-800 bg-stone-950/50 px-3 py-2 text-sm">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sky-950 text-sky-300"><Icon name={t.auto!.k === "m" ? "missoes" : "expedicao"} size={15} /></span>
          <span className="min-w-0 flex-1 basis-44"><b className="block truncate">{t.name} <span className="font-normal text-stone-400">· {autoNome(s, t)}</span></b><span className={`block text-xs ${c}`}>{txt}</span></span>
          <span className="text-xs tabular-nums text-stone-500">{t.auto_n ?? 0} saída{t.auto_n === 1 ? "" : "s"}</span>
          <button className="btn-ghost btn-sm" onClick={() => act("kv_team_auto", { p_team: t.id }, `${t.name} parou as saídas automáticas.`)}>Parar</button></div>); })}</div>}
      {parou.map((t) => <p key={t.id} className="text-xs text-orange-300"><b>{t.name}:</b> {t.auto_note}</p>)}
    </section>
  );
}

const sel = "input !w-auto min-w-0 flex-1 basis-44 !py-1.5 text-sm";
/** Escolhe a equipe e a missão que ela vai repetir. A chance vem da mesma conta da lista de missões. */
export function DesignarMissao({ plano }: { plano: (t: Team, code: string) => { chance: number; rule: string | null } }) {
  const { state, act, toast } = useGame(), s = state!, torre = s.buildings.torre?.level ?? 1, livres = s.teams.filter((t) => !t.auto);
  const [tid, setTid] = useState(0), [code, setCode] = useState(""), [busy, setBusy] = useState(false), t = livres.find((x) => x.id === tid) ?? livres[0];
  const usadas = new Set(s.teams.map((x) => x.auto?.code).filter(Boolean));
  const ms2 = Object.entries(s.defs.missions).filter(([k, d]) => d.torre <= torre && !usadas.has(k)).map(([k, d]) => ({ k, d, ...(t ? plano(t, k) : { chance: 0, rule: null }) })).filter((x) => !x.rule).sort((a, b) => "DCBAS".indexOf(a.d.rank) - "DCBAS".indexOf(b.d.rank) || a.d.minutes - b.d.minutes);
  if (!s.teams.length || !t) return null;
  const m = ms2.find((x) => x.k === code) ?? ms2[0], h = (n: number) => (n >= 60 ? `${String(n / 60).replace(".", ",")}h` : `${n} min`);
  return (
    <div className="space-y-1.5"><div className="flex flex-wrap gap-2">
      <select aria-label="Equipe" className={sel} value={t.id} onChange={(e) => setTid(+e.target.value)}>{livres.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <select aria-label="Missão" className={`${sel} !basis-64`} value={m?.k ?? ""} onChange={(e) => setCode(e.target.value)}>{ms2.map((x) => <option key={x.k} value={x.k}>{x.d.rank} · {x.d.name} · {h(x.d.minutes)} · {x.chance}%</option>)}</select>
      <button className="btn btn-sm" disabled={!m || busy} onClick={async () => {
        setBusy(true); const r = await act<{ sent: boolean; note: string | null }>("kv_team_auto", { p_team: t.id, p_kind: "m", p_code: m.k }); setBusy(false);
        if (r) toast(r.sent ? `${t.name} partiu e vai repetir: ${m.d.name}.` : `${t.name} vai repetir ${m.d.name}. ${r.note ?? "Parte assim que todos estiverem prontos."}`, "ok");
      }}>Ligar automático</button></div>
      {m && <p className="text-[11px] text-stone-500">+{m.d.ryo} ryō e +{m.d.xp} XP por sucesso, {m.chance}% de chance.{m.d.risk > 0 ? " Se falhar, alguém pode se ferir ou morrer." : " Sem risco de morte."}{m.d.cool ? ` Repete a cada ${m.d.cool} dias.` : ""}</p>}</div>
  );
}

/** Dentro do lugar escolhido: manda uma equipe completa ficar indo e voltando. */
export function DesignarExpedicao({ region, h, chance, onDone }: { region: { id: number; name: string }; h: number; chance: (ids: number[]) => number; onDone?: () => void }) {
  const { state, act, toast } = useGame(), s = state!, livres = s.teams.filter((t) => !t.auto && [t.leader_id, ...t.member_ids].every((id) => s.residents.some((r) => r.id === id && r.status === "morador"))), [tid, setTid] = useState(0), [busy, setBusy] = useState(false), t = livres.find((x) => x.id === tid) ?? livres[0];
  if (!t) return null;
  return (
    <div className="rounded-lg border border-sky-900 bg-sky-950/20 p-3"><b className="text-sm">Deixar no automático</b><p className="mb-2 text-xs text-stone-400">Uma equipe completa explora aqui por {h}h, volta e parte de novo sozinha.</p>
      <div className="flex flex-wrap gap-2"><select aria-label="Equipe da expedição automática" className={sel} value={t.id} onChange={(e) => setTid(+e.target.value)}>{livres.map((x) => <option key={x.id} value={x.id}>{x.name} · {Math.round(chance([x.leader_id, ...x.member_ids]) * 100)}%</option>)}</select>
        <button className="btn-ghost btn-sm" data-auto-expedicao disabled={busy} onClick={async () => {
          setBusy(true); const r = await act<{ sent: boolean; note: string | null }>("kv_team_auto", { p_team: t.id, p_kind: "e", p_region: region.id, p_hours: h }); setBusy(false);
          if (r) { toast(r.sent ? `${t.name} partiu para ${region.name} e vai repetir.` : `${t.name} vai repetir ${region.name}. ${r.note ?? "Parte assim que todos estiverem prontos."}`, "ok"); onDone?.(); }
        }}>Ligar automático</button></div></div>
  );
}

