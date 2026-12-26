"use client";
// Defesa contra invasões: o quanto a vila vigia em cada passo, guarda dobrada e os relatórios.
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Lutaram } from "./Cena";
import { KIND, PASSO, type InvReport, type Invasoes } from "@/lib/guerra";
import { ago, fmt, until } from "@/lib/kv";

export function Vigilancia({ d, reload }: { d: Invasoes; reload: () => void }) {
  const { act } = useGame(), now = useNow(), w = d.watch, [busy, setBusy] = useState(false), fim = d.alert_until ? new Date(d.alert_until).getTime() : 0, descanso = fim + 6 * 3600000, on = fim > now, topo = Math.max(150, w.muro, w.guardas, w.alvo, w.fuga);
  const linhas = [["muro", w.muro, "inteligência e velocidade dos defensores, mais a Muralha"], ["guardas", w.guardas, "inteligência dos defensores, mais os policiais"], ["alvo", w.alvo, "inteligência dos defensores, mais a Torre do Kage"], ["fuga", w.fuga, "velocidade dos defensores"]] as const;
  return <div className="panel space-y-3" data-vigilancia>
    <div><h2 className="flex items-center gap-2 font-bold"><Icon name="olho" />Vigilância contra espiões</h2><p className="text-xs text-stone-400">Quem invade em silêncio passa por quatro passos. Cada barra mostra o quanto a sua vila atrapalha.</p></div>
    {linhas.map(([k, v, por]) => <div key={k} className="text-xs"><div className="flex justify-between"><b>{PASSO[k].l}</b><span className="tabular-nums text-sky-300">{fmt(v)}</span></div><div className="my-0.5 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-sky-500" style={{ width: `${Math.min(100, (v / topo) * 100)}%` }} /></div><span className="text-[10px] text-stone-500">{por}</span></div>)}
    {w.n === 0 && <p className="text-xs text-amber-300">Ninguém está de guarda. Escale defensores inteligentes e rápidos.</p>}
    <div className="rounded-xl border border-stone-800 p-2 text-xs"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1"><b className="block text-sm">Guarda dobrada</b><span className="text-stone-400">{on ? <>Vale por mais <b className="text-emerald-300">{until(d.alert_until, now)}</b>.</> : "+30% de vigilância e +15% contra ataques abertos por 6 horas. Os ninjas ficam um pouco cansados."}</span></span>
      <button data-dobrar className="btn btn-sm" disabled={busy || on || descanso > now} onClick={async () => { setBusy(true); const r = await act("kv_inv_alert", {}, "Guarda dobrada por 6 horas!"); setBusy(false); if (r !== null) reload(); }}>{on ? "Ligada" : descanso > now ? `Vigias descansando: ${until(new Date(descanso).toISOString(), now)}` : `Dobrar por ${fmt(d.alert_cost)} ryō`}</button></div>
      {w.seal && <p className="mt-1 text-emerald-300">Os selos Uzumaki nos muros estão ativos: +30% de vigilância.</p>}</div>
  </div>;
}

export function RelatoInvasao({ r, plans }: { r: InvReport; plans: Invasoes["plans"] }) {
  const now = useNow(), p = r.report, bom = r.mine ? !!p.win : !p.win, nome = <span translate="no">{r.other}</span>;
  if (p.off) return <div className="rounded-xl border border-stone-800 p-3 text-sm text-stone-400"><div className="flex flex-wrap items-baseline gap-2"><b>Voltaram sem agir</b> · {nome}<span className="ml-auto text-xs text-stone-500">{ago(r.at, now)}</span></div><p className="text-xs">{p.off}</p></div>;
  return <div data-relato className={`rounded-xl border p-3 text-sm ${bom ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
    <div className="flex flex-wrap items-baseline gap-x-2"><b>{r.mine ? (p.win ? (p.home ? "Resgate completo" : "Invasão completa") : "Invasão falhou") : p.win ? (p.home ? "Vieram buscar um dos seus prisioneiros" : "Levaram algo da vila") : "Invasores repelidos"}</b><span>· {nome}{r.label && <> · {KIND[r.kind].l}: <span translate="no">{r.label}</span></>}</span><span className="ml-auto text-xs text-stone-500">{ago(r.at, now)}</span></div>
    <p className="text-xs text-stone-400">{p.style === "assalto" ? "Chegaram lutando" : `Em silêncio${p.plan ? ` · ${plans[p.plan]?.name}` : ""}`}{p.silent ? " · ninguém viu" : ""}{p.got && <> · {r.mine ? "trouxe" : "levou"} <b className="text-amber-200" translate="no">{p.got}</b></>}</p>
    {!!p.steps?.length && <ol className="mt-2 grid gap-1 text-xs sm:grid-cols-4">{p.steps.map((x) => <li key={x.k} className={`rounded-lg border p-1.5 ${x.ok ? "border-emerald-900" : "border-red-800"}`}><b className={x.ok ? "text-emerald-300" : "text-red-300"}>{x.ok ? "✓" : "✕"} {PASSO[x.k]?.l}</b><span className="block text-[10px] text-stone-500">{x.who && <span translate="no">{x.who}</span>}{r.mine && ` · ${x.p}%`}</span></li>)}</ol>}
    {!!p.rounds?.length && <div className="mt-2 grid gap-1 text-xs sm:grid-cols-3">{p.rounds.map((x, i) => <div key={i} className="rounded-lg border border-stone-800 p-1.5">{i + 1}º assalto: <b className={x.atk >= x.def ? "text-orange-300" : "text-stone-400"}>{fmt(x.atk)}</b> × <b className={x.def > x.atk ? "text-sky-300" : "text-stone-400"}>{fmt(x.def)}</b></div>)}</div>}
    {!!p.taken?.length && <p className="mt-1 text-xs text-fuchsia-300">{r.mine ? "Ficaram presos lá" : "Prisioneiros"}: <span translate="no">{p.taken.join(", ")}</span></p>}
    <div className="mt-1 grid gap-1 sm:grid-cols-2"><Lutaram t="Invasores" l={p.attackers} /><Lutaram t="Defensores" l={p.defenders} /></div></div>;
}
