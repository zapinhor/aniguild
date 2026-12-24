"use client";
// Ameaça do país: um chefe que as vilas do mesmo país enfrentam juntas, cada uma mandando grupos de ninjas.
import { useState } from "react";
import { BICHOS, bichoDe, fotoBicho } from "@/lib/bichos";
import { COUNTRIES, COUNTRY_NAME, fmt, until, type Country, type Resident } from "@/lib/kv";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { NinjaPicker } from "./ui";

type Grupo = { id: number; n: number; names: string; pow: number; started_at: string; ends_at: string; dmg: number | null; pts: number | null; hurt: number | null };
type Data = { country: string; me: string; size: number; groups: number; hours: number; next_at: string | null; catch: number; mine: Grupo[]; villages: { id: string; name: string; dmg: number; pts: number; out: number }[]; others: { country: string; code?: string; name: string; pct: number }[];
  threat: { id: number; code: string; name: string; story: string; hp0: number; hp: number; pool: number; ends_at: string; status: number } | null };

export function Ameaca() {
  const { state, act } = useGame(), now = useNow(), { data: d, reload } = useRpc<Data>("kv_threat", undefined, 20000), [ids, setIds] = useState<number[]>([]), [abre, setAbre] = useState(false), [busy, setBusy] = useState(false);
  if (!d || !state) return null;
  const t = d.threat, cor = COUNTRIES[d.country as Country]?.color, s = state, ms = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  if (!t) return <section className="panel mb-4 text-sm text-stone-400" data-ameaca><h2 className="font-bold text-stone-100">Ameaça do país</h2><p className="mt-1">Nenhuma ameaça no {COUNTRY_NAME[d.country]} por enquanto. Ela aparece quando há vilas ativas com ninjas formados.</p></section>;
  const bicho = bichoDe(t.code, d.country), viva = t.status === 0 && ms(t.ends_at) > now, pct = (100 * t.hp) / t.hp0, fora = d.mine.filter((g) => g.dmg === null), total = d.villages.reduce((a, x) => a + x.pts, 0), eu = d.villages.find((x) => x.id === d.me);
  const emEquipe = new Set(s.teams.flatMap((x) => [x.leader_id, ...x.member_ids]));
  const livre = (r: Resident) => r.status === "morador" && r.role === "ninja" && r.rank >= 0 && r.age >= 12 && !r.is_kage && !r.medic && ms(r.busy_until) < now && ms(r.injured_until) < now && ms(r.rest_until) < now && r.id !== s.village.director_id && !(s.village.prof_ids ?? []).includes(r.id);
  const parados = s.residents.filter(livre).sort((a, b) => Number(emEquipe.has(a.id)) - Number(emEquipe.has(b.id)) || b.power - a.power), poder = s.residents.filter((r) => ids.includes(r.id)).reduce((a, r) => a + r.power, 0);
  async function enviar() {
    setBusy(true); const r = await act("kv_threat_send", { p_ids: ids }, `${ids.length} ninjas partiram contra ${t!.name}.`); setBusy(false);
    if (r !== null) { setIds([]); reload(); }
  }
  return (
    <section className="panel mb-4 overflow-hidden !p-0" data-ameaca>
      <figure className="relative h-60 overflow-hidden md:h-80" style={{ background: `linear-gradient(180deg, ${cor}55, #1c1917)` }} data-bicho={bicho}>
        {/* a cena do anime; vencida, perde a cor */}
        <img src={fotoBicho(bicho)} alt={BICHOS[bicho].nome} className={`h-full w-full object-cover ${viva ? "kv-bicho" : ""}`} style={{ objectPosition: BICHOS[bicho].foco, filter: t.status === 1 ? "grayscale(1) brightness(.55)" : undefined }} />
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 38%, #0c0a09e6 88%, #0c0a09), linear-gradient(0deg, ${cor}22, ${cor}22)` }} />
        <span className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold text-stone-950" style={{ background: cor }}>Ameaça do {COUNTRY_NAME[d.country]}</span>
        <span className="absolute right-3 top-3 rounded-full bg-stone-950/85 px-2.5 py-1 text-xs font-bold tabular-nums">{viva ? `vai embora em ${until(t.ends_at, now)}` : t.status === 1 ? "vencida!" : t.status === 2 ? "foi embora" : "últimos grupos voltando"}</span>
        {t.status === 1 && <b className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 -rotate-6 rounded-lg border-4 border-emerald-400 px-4 py-1 [font-family:var(--font-ninja)] text-3xl text-emerald-300 md:text-5xl">Vencida!</b>}
        <figcaption className="absolute inset-x-0 bottom-0 p-4 pb-1"><h2 className="[font-family:var(--font-ninja)] text-2xl leading-tight drop-shadow-[0_2px_4px_#000] md:text-4xl">{t.name}</h2><p className="mt-1 text-xs text-stone-300">No anime: {BICHOS[bicho].nome}</p></figcaption>
      </figure>
      <div className="space-y-4 p-4 pt-2">
        <div><p className="text-sm text-stone-300">{t.story}</p>
          <div className="relative mt-3 h-6 overflow-hidden rounded-full border border-red-950 bg-stone-950" role="progressbar" aria-label="Vida da ameaça" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.ceil(pct)}><div className="h-full rounded-full bg-gradient-to-r from-red-800 to-red-500 transition-[width] duration-700" style={{ width: `${pct}%` }} />
            <b className="absolute inset-0 grid place-items-center text-xs tabular-nums [text-shadow:0_1px_3px_#000]">{fmt(t.hp)} / {fmt(t.hp0)} HP · {Math.ceil(pct)}%</b></div>
          <p className="mt-1.5 text-right text-xs text-stone-400">prêmio dividido: <b className="text-amber-200">{fmt(t.pool)} ryō</b></p></div>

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
            {d.others.length > 0 && <div><h3 className="mb-1.5 text-sm font-bold">Nos outros países</h3><div className="space-y-2">{d.others.map((o) => { const b = bichoDe(o.code, o.country), c = COUNTRIES[o.country as Country]?.color; return (
              <div key={o.country} data-outro className="flex items-center gap-3 overflow-hidden rounded-xl border border-stone-800 bg-stone-900/50 pr-3">
                <img src={fotoBicho(b, true)} alt="" loading="lazy" className="h-14 w-20 shrink-0 object-cover" style={{ objectPosition: BICHOS[b].foco }} />
                <div className="min-w-0 flex-1 text-xs"><div className="flex justify-between gap-2"><b className="min-w-0 truncate" style={{ color: c }}>{COUNTRY_NAME[o.country]}</b><span className="shrink-0 tabular-nums">{o.pct}% de vida</span></div>
                  <div className="truncate text-stone-300">{o.name}</div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${o.pct}%`, background: c }} /></div></div>
              </div>); })}</div></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
