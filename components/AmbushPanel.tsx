"use client";
// Detalhes de uma missão de outra vila e o envio da emboscada.
import { LOC } from "@/lib/idioma";
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Item, Modal, NinjaPicker } from "./ui";
import { REL, type Ambush, type AmbushReport, type WorldOp } from "@/lib/ops";
import { COUNTRY_NAME, stock, until, type GameState, facultyIds } from "@/lib/kv";

const clock = (iso: string) => new Date(iso).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });

export function AmbushPanel({ s, o, mine, onDone }: { s: GameState; o: WorldOp; mine?: Ambush; onDone: () => void }) {
  const { act } = useGame();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState<number[]>([]);
  const md = s.defs.missions[o.code], here = COUNTRY_NAME[s.village.country];
  const path = [o.country, ...o.route].map((k) => COUNTRY_NAME[k] ?? k);
  const pw = s.residents.filter((r) => team.includes(r.id)).reduce((a, r) => a + r.power, 0) * (1 + Math.min(0.3, stock(s.village, "armas") * 0.005)) * (s.village.country === "raio" ? 1.1 : 1) * 1.15;
  const chance = pw ? Math.min(99, Math.max(1, Math.round(100 / (1 + Math.exp((-1.7 * 3 * (pw - o.power)) / (0.25 * Math.hypot(pw, o.power))))))) : 0;
  const block = mine ? null : !o.dangerous ? "Missão sem perigo (rank D). Só missões perigosas podem ser emboscadas." : !o.in_land ? `Não passa pelo ${here}, o seu território.` : o.ambushed ? "Outra vila já preparou uma emboscada aqui."
    : !o.ambush_at ? "Já saiu do seu território ou não dá tempo de chegar." : o.relation === "aliado" ? "É da sua aliança." : o.relation === "pacto" ? "Vocês têm um pacto de não agressão." : null;
  return (
    <div className="space-y-2 border-t border-stone-800 pt-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5"><span className="rounded px-1.5 py-0.5 font-bold text-white" style={{ background: REL[o.relation].c }}>{REL[o.relation].l}</span><b>{o.village}</b>
        <span className={`rounded px-1.5 py-0.5 ${o.dangerous ? "bg-red-950 text-red-300" : "bg-emerald-950 text-emerald-300"}`}>rank {md?.rank}{o.dangerous ? " · perigosa" : ""}</span></div>
      {o.route.length > 0 && <div className="text-stone-400">Caminho: {path.map((p, i) => <span key={i}>{i > 0 && " → "}<span className={p === here ? "font-bold text-orange-300" : ""}>{p}</span></span>)}</div>}
      <div className="flex flex-wrap items-center gap-x-3 text-stone-400"><span className="flex items-center gap-1"><Icon name="sword" size={11} />força {o.power}</span><span className="flex items-center gap-1">recompensa <Item k="ryo" q={md?.ryo ?? 0} s={s} /></span>{Object.entries(md?.items ?? {}).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</div>
      {mine && !mine.resolved && <p className="rounded-lg border border-red-800 bg-red-950/40 p-2 text-red-100">Seus ninjas estão a caminho. Ataque às {clock(mine.at)}, em {until(mine.at, now)}.</p>}
      {block && <p className="rounded-lg bg-stone-950 p-2 text-stone-400">{block}</p>}
      {!mine && !block && (o.relation === "neutro" || o.relation === "amigo"
        ? <><p className="text-stone-400">Só dá para emboscar vilas inimigas. {o.relation === "amigo" ? "Vocês são amigos. " : ""}Marcar avisa a outra vila.</p>
          <button className="btn-ghost btn-sm w-full text-red-300" onClick={() => act("kv_enemy_set", { p_target: o.village_id, p_on: true }, `${o.village} agora é inimiga.`).then(onDone)}>Marcar {o.village} como inimiga</button></>
        : <button className="btn btn-sm w-full" onClick={() => setOpen(true)}><Icon name="sword" size={14} />Preparar emboscada</button>)}
      <Modal open={open} onClose={() => setOpen(false)} title={`Emboscar ${o.village}`}>
        <div className="space-y-3 text-sm">
          <p className="text-xs text-stone-400">Escolha até 3 ninjas, qualquer patente. Eles esperam a equipe no {here} e atacam por volta das {o.ambush_at ? clock(o.ambush_at) : "—"}. Se vencerem, a missão falha e vocês ficam com {o.npc ? "parte" : "60% a 100%"} da recompensa. {o.npc ? "" : "Ninjas dos dois lados podem se ferir ou morrer, e a outra vila vai saber quem foi. "}Quem perde se arrisca mais.</p>
          <div className="grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-lg bg-stone-900 p-2"><b className="block text-base">{Math.round(pw)}</b>sua força (+15% surpresa)</div><div className="rounded-lg bg-stone-900 p-2"><b className="block text-base">{o.power}</b>força deles</div>
            <div className="rounded-lg bg-stone-900 p-2"><b className={`block text-base ${chance >= 65 ? "text-emerald-400" : chance >= 40 ? "text-amber-300" : "text-red-400"}`}>{team.length ? `${chance}%` : "—"}</b>chance</div></div>
          <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={3} filter={(r) => !facultyIds(s.village).includes(r.id)} note={(r) => (r.is_kage ? "seu Kage, pode morrer" : null)} />
          <button className="btn w-full" disabled={!team.length} onClick={async () => { const r = await act<{ at: string }>("kv_ambush", { p_mission: o.id, p_ninjas: team }, "Emboscada armada. Seus ninjas partiram em silêncio."); if (r) { setOpen(false); setTeam([]); onDone(); } }}>{team.length ? `Enviar ${team.length} ninja${team.length > 1 ? "s" : ""}` : "Escolha os ninjas"}</button>
        </div>
      </Modal>
    </div>);
}

const FATE: Record<string, string> = { morto: "text-red-400", ferido: "text-amber-300", ileso: "text-emerald-300" };
export function AmbushResult({ a, s }: { a: Ambush; s: GameState }) {
  const r = a.report as AmbushReport;
  const good = a.mine === !!r.win;
  if (r.escaped) return <div className="rounded-xl border border-stone-800 p-2.5 text-xs text-stone-400">A equipe de {r.target} passou antes da sua emboscada.</div>;
  const Side = ({ t, l }: { t: string; l: { name: string; fate: string }[] }) => <div><div className="text-stone-500">{t}</div>{l.length ? l.map((x, i) => <div key={i}>{x.name} <span className={FATE[x.fate]}>{x.fate}</span></div>) : <div>guardas do comboio</div>}</div>;
  return (
    <details className={`rounded-xl border p-2.5 text-xs ${good ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
      <summary className="cursor-pointer"><b>{a.mine ? (r.win ? "Emboscada vitoriosa" : "Emboscada repelida") : r.win ? "Você foi emboscado" : "Você repeliu uma emboscada"}</b><br /><span className="text-stone-400">{a.mine ? `contra ${r.target}` : `por ${a.by}`} · {r.mission}</span></summary>
      <div className="mt-2 space-y-2">
        <div className="space-y-1">{r.rounds.map((x, i) => <div key={i} className="flex items-center gap-2"><span className="w-10 text-right tabular-nums">{x.atk}</span><div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-sky-800"><div className="bg-red-600" style={{ width: `${(x.atk / Math.max(1, x.atk + x.def)) * 100}%` }} /></div><span className="w-10 tabular-nums">{x.def}</span></div>)}</div>
        <div className="grid grid-cols-2 gap-2"><Side t="Emboscada" l={r.attackers} /><Side t={r.target} l={r.defenders} /></div>
        {Object.keys(r.loot).length > 0 && <div className="flex flex-wrap items-center gap-2">{a.mine ? "Roubado:" : "Levaram:"} {Object.entries(r.loot).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</div>}
      </div>
    </details>);
}
