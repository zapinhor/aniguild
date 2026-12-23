"use client";
// Ameaça do país: um chefe que as vilas do mesmo país enfrentam juntas, cada uma mandando grupos de ninjas.
import { useState } from "react";
import { COUNTRIES, COUNTRY_NAME, fmt, until, type Country, type Resident } from "@/lib/kv";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { NinjaPicker } from "./ui";

type Grupo = { id: number; n: number; names: string; pow: number; started_at: string; ends_at: string; dmg: number | null; pts: number | null; hurt: number | null };
type Data = { country: string; me: string; size: number; groups: number; hours: number; next_at: string | null; catch: number; mine: Grupo[]; villages: { id: string; name: string; dmg: number; pts: number; out: number }[]; others: { country: string; name: string; pct: number }[];
  threat: { id: number; code: string; name: string; story: string; hp0: number; hp: number; pool: number; ends_at: string; status: number } | null };

// silhuetas simples, uma para cada ameaça (300 x 100)
const VULTO: Record<string, React.ReactNode> = {
  javali: <><path d="M92 84c-6-20 4-42 34-46 10-10 24-12 32-6 24-2 48 8 54 26 3 9 1 18-4 26h-12l-4-12h-44l-6 12h-14l-3-12-14 2-4 10z" /><path d="M126 32l6-14 8 12 8-15 7 14 9-12 5 14z" /><path d="M92 74c-10-2-12-12-8-18 2 6 8 8 14 8zM88 84c-8 0-12-6-12-10 6 3 12 2 16-1z" fill="#f5f5f4" stroke="none" /><circle cx="110" cy="56" r="3" fill="#ef4444" stroke="none" /></>,
  serpente: <><path d="M30 92c20-30 48-10 60-30 10-18 26-46 58-40 26 5 28 30 8 34-18 3-20-8-30 2-10 12 6 24 30 18 34-8 66-18 104 16z" /><path d="M150 22l8-12 4 13 12-8-2 13" /><circle cx="160" cy="38" r="3" fill="#facc15" stroke="none" /><path d="M176 48l14 3-9 3 7 5-14-4" fill="#ef4444" stroke="none" /></>,
  piratas: <><path d="M70 72h150l-18 20H92z" /><path d="M118 72V20M168 72V12" strokeWidth="4" stroke="#0c0a09" /><path d="M94 60c10-12 10-24 4-34h46c-8 10-8 24 0 34zM146 58c12-16 12-28 4-40h50c-10 12-10 28 0 40z" /><circle cx="172" cy="36" r="6" fill="#f5f5f4" stroke="none" /><path d="M164 48l16 6M180 48l-16 6" stroke="#f5f5f4" strokeWidth="2.5" /></>,
  golem: <><path d="M122 26l12-14h32l12 14v18l28 6 6 34h-22l-4-18-8 26h-20l-6-16h-8l-6 16h-20l-8-26-4 18H84l6-34 32-6z" /><path d="M134 30h10M156 30h10" stroke="#facc15" strokeWidth="5" /><path d="M140 60l10 8 10-8" stroke="#57534e" strokeWidth="3" fill="none" /></>,
  ave: <><path d="M150 34c-20-26-66-30-120-18 30 4 42 12 52 22-14-2-24 0-32 6 30-2 52 6 72 24l-12 22 26-12 14 14 14-14 26 12-12-22c20-18 42-26 72-24-8-6-18-8-32-6 10-10 22-18 52-22-54-12-100-8-120 18z" /><circle cx="150" cy="40" r="9" /><path d="M146 46l4 10 4-10z" fill="#facc15" stroke="none" /><path d="M250 50l-12 16h9l-7 14M52 54L42 68h8l-7 12" stroke="#fde047" strokeWidth="3" fill="none" /></>,
  escorpiao: <><path d="M96 78c4-20 26-28 54-28 26 0 44 10 48 24 10 0 16-10 14-24-2-16-16-22-26-16 2-18 32-22 42 2 10 26-4 52-34 54H110z" /><path d="M96 78c-20 0-30-10-28-22 8 6 14 4 18-4 6 8 4 14-2 18M106 88l-14 8M126 90l-8 8M150 90v8M174 90l8 8" stroke="#0c0a09" strokeWidth="5" fill="none" /><path d="M186 34l-10-10 14 2z" fill="#ef4444" stroke="none" /><circle cx="112" cy="68" r="3" fill="#ef4444" stroke="none" /></>,
  bando: <><path d="M58 92c0-28 8-40 22-44-6-20 26-20 20 0 14 4 22 16 22 44zM178 92c0-28 8-40 22-44-6-20 26-20 20 0 14 4 22 16 22 44z" opacity=".75" /><path d="M112 96c0-36 10-48 26-54-8-26 32-26 24 0 16 6 26 18 26 54z" /><path d="M142 32h16M84 42h12M204 42h12" stroke="#ef4444" strokeWidth="3" /><path d="M186 74l30-48M114 74L84 26" stroke="#a8a29e" strokeWidth="3" /></>,
};

export function Ameaca() {
  const { state, act } = useGame(), now = useNow(), { data: d, reload } = useRpc<Data>("kv_threat", undefined, 20000), [ids, setIds] = useState<number[]>([]), [abre, setAbre] = useState(false), [busy, setBusy] = useState(false);
  if (!d || !state) return null;
  const t = d.threat, cor = COUNTRIES[d.country as Country]?.color, s = state, ms = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  if (!t) return <section className="panel mb-4 text-sm text-stone-400" data-ameaca><h2 className="font-bold text-stone-100">Ameaça do país</h2><p className="mt-1">Nenhuma ameaça no {COUNTRY_NAME[d.country]} por enquanto. Ela aparece quando há vilas ativas com ninjas formados.</p></section>;
  const viva = t.status === 0 && ms(t.ends_at) > now, pct = (100 * t.hp) / t.hp0, fora = d.mine.filter((g) => g.dmg === null), total = d.villages.reduce((a, x) => a + x.pts, 0), eu = d.villages.find((x) => x.id === d.me);
  const emEquipe = new Set(s.teams.flatMap((x) => [x.leader_id, ...x.member_ids]));
  const livre = (r: Resident) => r.status === "morador" && r.role === "ninja" && r.rank >= 0 && r.age >= 12 && !r.is_kage && !r.medic && ms(r.busy_until) < now && ms(r.injured_until) < now && ms(r.rest_until) < now && r.id !== s.village.director_id && !(s.village.prof_ids ?? []).includes(r.id);
  const parados = s.residents.filter(livre).sort((a, b) => Number(emEquipe.has(a.id)) - Number(emEquipe.has(b.id)) || b.power - a.power), poder = s.residents.filter((r) => ids.includes(r.id)).reduce((a, r) => a + r.power, 0);
  async function enviar() {
    setBusy(true); const r = await act("kv_threat_send", { p_ids: ids }, `${ids.length} ninjas partiram contra ${t!.name}.`); setBusy(false);
    if (r !== null) { setIds([]); reload(); }
  }
  return (
    <section className="panel mb-4 overflow-hidden !p-0" data-ameaca>
      <div className="relative" style={{ background: `linear-gradient(180deg, ${cor}55, #1c1917 85%)` }}>
        <svg viewBox="0 0 300 100" className="mx-auto block h-32 w-full max-w-lg md:h-40" role="img" aria-label={t.name}><g fill="#0c0a09" stroke="#0c0a09" strokeLinejoin="round" opacity={t.status === 1 ? 0.35 : 1}>{VULTO[t.code] ?? VULTO.bando}</g></svg>
        <span className="absolute right-3 top-3 rounded-full bg-stone-950/80 px-2.5 py-1 text-xs font-bold">{viva ? `vai embora em ${until(t.ends_at, now)}` : t.status === 1 ? "vencida!" : t.status === 2 ? "foi embora" : "últimos grupos voltando"}</span>
      </div>
      <div className="space-y-4 p-4">
        <div><h2 className="text-lg font-bold">{t.name}</h2><p className="text-sm text-stone-400">{t.story}</p>
          <div className="mt-2 h-4 overflow-hidden rounded-full bg-stone-800" role="progressbar" aria-label="Vida da ameaça" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.ceil(pct)}><div className="h-full rounded-full bg-gradient-to-r from-red-700 to-red-500 transition-[width] duration-700" style={{ width: `${pct}%` }} /></div>
          <div className="mt-1 flex justify-between text-xs tabular-nums text-stone-400"><span>{fmt(t.hp)} de {fmt(t.hp0)} de vida</span><span>prêmio dividido: <b className="text-amber-200">{fmt(t.pool)} ryō</b></span></div></div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            {viva ? <div data-enviar>
              <div className="mb-2 flex flex-wrap items-center gap-2"><h3 className="font-bold">Mandar um grupo</h3><span className="text-xs text-stone-500">até {d.size} ninjas, {d.hours} h fora, {fora.length} de {d.groups} grupos na luta</span></div>
              {fora.length >= d.groups ? <p className="rounded-lg bg-stone-950 p-3 text-sm text-stone-400">Seus {d.groups} grupos estão lutando. O próximo volta em <b className="text-stone-100">{until([...fora].sort((a, b) => ms(a.ends_at) - ms(b.ends_at))[0].ends_at, now)}</b>.</p> : <>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost btn-sm" disabled={!parados.length} onClick={() => setIds(parados.slice(0, d.size).map((r) => r.id))}>Escolher os {Math.min(d.size, parados.length)} melhores parados</button>
                  <button className="btn-ghost btn-sm" onClick={() => setAbre(!abre)}>{abre ? "Fechar a lista" : "Escolher um por um"}</button></div>
                {abre && <div className="mt-2"><NinjaPicker s={s} now={now} value={ids} onChange={setIds} max={d.size} filter={(r) => !r.is_kage} note={(r) => (emEquipe.has(r.id) ? "é de uma equipe" : null)} /></div>}
                {!abre && ids.length > 0 && <p className="mt-2 text-xs text-stone-400">{s.residents.filter((r) => ids.includes(r.id)).map((r) => r.name).join(", ")}</p>}
                <button className="btn mt-3 w-full" disabled={!ids.length || busy} onClick={enviar}><Icon name="sword" size={16} />{ids.length ? `Enviar ${ids.length} ninja${ids.length > 1 ? "s" : ""} (poder ${fmt(poder)})` : "Escolha quem vai"}</button></>}
              <p className="mt-2 text-[11px] text-stone-500">Genin sem equipe também vai, não precisa de jounin. Ninguém morre: no máximo volta ferido por 6 horas. Cada ninja ganha 60 de XP.</p></div>
              : <p className="rounded-lg bg-stone-950 p-3 text-sm text-stone-400">{t.status === 0 ? "O prazo acabou. O resultado sai quando os últimos grupos voltarem." : d.next_at && ms(d.next_at) > now ? <>A próxima ameaça aparece em <b className="text-stone-100">{until(d.next_at, now)}</b>.</> : "A próxima ameaça aparece em instantes."}</p>}
            {d.mine.length > 0 && <div><h3 className="mb-1 text-sm font-bold">Seus grupos</h3><div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">{d.mine.map((g) => <div key={g.id} className="rounded-lg bg-stone-950 p-2"><div className="flex justify-between gap-2"><b>{g.n} ninja{g.n > 1 ? "s" : ""} · poder {fmt(g.pow)}</b>{g.dmg === null ? <span className="text-amber-300">volta em {until(g.ends_at, now)}</span> : <span className="text-emerald-300">{fmt(g.dmg)} de dano{g.hurt ? ` · ${g.hurt} ferido${g.hurt > 1 ? "s" : ""}` : ""}</span>}</div><div className="truncate text-stone-500">{g.names}</div></div>)}</div></div>}
          </div>
          <div className="min-w-0 space-y-3">
            <div><h3 className="mb-1.5 font-bold">Vilas na luta</h3>
              <div className="space-y-2">{d.villages.map((x) => <div key={x.id} data-vila className={`rounded-xl border p-2.5 text-sm ${x.id === d.me ? "border-red-600 bg-red-950/30" : "border-stone-800 bg-stone-900/50"}`}>
                <div className="flex items-baseline justify-between gap-2"><b className="min-w-0 truncate">{x.name}</b><span className="shrink-0 tabular-nums text-stone-300">{total ? Math.round((100 * x.pts) / total) : 0}% dos pontos</span></div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${total ? (100 * x.pts) / total : 0}%`, background: cor }} /></div>
                <div className="mt-1 text-[11px] text-stone-500">{fmt(x.dmg)} de dano{x.out ? ` · ${x.out} grupo${x.out > 1 ? "s" : ""} lutando` : ""}</div></div>)}</div></div>
            {viva && d.catch > 1.05 && (eu?.dmg ?? 0) >= 0 && <p className="rounded-lg border border-emerald-900 bg-emerald-950/30 p-2.5 text-xs text-emerald-200">Sua vila está atrás das outras: seus próximos ataques valem <b>{d.catch.toFixed(1).replace(".", ",")}x pontos</b> na divisão do prêmio.</p>}
            <p className="text-xs text-stone-400">Vencendo, cada vila que lutou leva a sua parte do ryō (no mínimo 10%), 2 pergaminhos e 15 de prestígio. Quem fizer mais pontos leva 1 pergaminho extra. Se a ameaça for embora, só uma parte pequena do ryō é paga.</p>
            {d.others.length > 0 && <div className="text-xs"><h3 className="mb-1 text-sm font-bold">Nos outros países</h3>{d.others.map((o) => <div key={o.country} className="flex justify-between gap-2 py-0.5"><span className="min-w-0 truncate"><b style={{ color: COUNTRIES[o.country as Country]?.color }}>{COUNTRY_NAME[o.country]}</b> <span className="text-stone-400">{o.name}</span></span><span className="tabular-nums">{o.pct}% de vida</span></div>)}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
