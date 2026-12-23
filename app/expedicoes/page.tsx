"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ExpeditionForm, HorasTabs, PERIGO, PERIGO_COR, PlaceRow, bestPlaces } from "@/components/Expedicao";
import { EquipesAutomaticas } from "@/components/Automaticas";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { LeitoReservado } from "@/components/Leitos";
import { RelicIcon } from "@/components/RelicIcon";
import { BotaoRelatorio } from "@/components/Relatorio";
import { Item, Modal } from "@/components/ui";
import { useAntigos } from "@/components/useAntigos";
import { plain } from "@/components/Finder";
import { COUNTRY_NAME, REGION_KIND, hm, until, type Resident } from "@/lib/kv";
import { GOALS, teamChance, usePlaces, type Goal, type Hours, type Place } from "@/lib/places";
import { TIER, relicDef } from "@/lib/relics";

const FATE: Record<string, string> = { morto: "morreu", capturado: "foi capturado", ferido: "voltou ferido", ileso: "voltou bem", atraso: "se atrasou" };

export default function Expedicoes() {
  const { state } = useGame(), now = useNow(), s = state!, p = usePlaces();
  const [goal, setGoal] = useState<Goal>("relic"), [h, setH] = useState<Hours>(8), [kind, setKind] = useState(""), [country, setCountry] = useState(""), [nivel, setNivel] = useState(0), [mais, setMais] = useState<number[]>([]), [filtros, setFiltros] = useState(false), [q, setQ] = useState(""), [go, setGo] = useState<Place | null>(null);
  useEffect(() => setMais([]), [goal, kind, country, q, nivel]);
  const open = s.expeditions.filter((e) => !e.done), torre = s.buildings.torre?.level ?? 1;
  const rel = useAntigos("e", s.expeditions.filter((e) => e.done), 6), done = rel.lista;
  const busy = useMemo(() => new Set(s.expeditions.filter((e) => !e.done).map((e) => e.region_id)), [s.expeditions]);
  const list = useMemo(() => (p ? bestPlaces(p, goal, h, kind, country, busy) : []), [p, goal, h, kind, country, busy]);
  const niveis = [1, 2, 3, 4].map((d) => ({ d, l: list.filter((x) => s.defs.regions[x.g.kind].danger === d && (!q || plain(x.g.name).includes(plain(q)))) }));
  // a melhor chance entre as equipes que podem sair agora, em cada nível
  const livres = s.teams.filter((t) => !t.auto).map((t) => [t.leader_id, ...t.member_ids].map((id) => s.residents.find((r) => r.id === id && r.status === "morador"))).filter((l): l is Resident[] => l.every((r) => !!r && !r.is_kage && r.age >= 14 && [r.busy_until, r.injured_until, r.rest_until].every((x) => !x || new Date(x).getTime() < now)));
  const melhor = (d: number) => (livres.length ? Math.round(Math.max(...livres.map((l) => teamChance(s, l, d))) * 100) : null), extra = [kind, country].filter(Boolean).length;
  const paises = useMemo(() => [...new Set((p?.places ?? []).map((g) => g.country))].sort((a, b) => (COUNTRY_NAME[a] ?? a).localeCompare(COUNTRY_NAME[b] ?? b, "pt-BR")), [p]);

  return (
    <div>
      <h1 className="h1">Expedições</h1>
      <p className="sub">Escolha o nível e o que você procura (a % é a chance da sua melhor equipe livre); toque em um lugar para ver tudo e mandar a equipe. As <Link href="/reliquias/" className="text-fuchsia-300 underline">relíquias</Link> só saem daqui e dos leilões.</p>
      {torre < 3 && <p className="panel mb-4 text-sm text-amber-300">Para mandar expedições, sua vila precisa da Torre do Kage nível 3. Você já pode ver os lugares.</p>}
      {open.length > 0 && (
        <div className="mb-5 grid gap-2 md:grid-cols-2">
          {open.map((e) => {
            const pct = Math.min(100, ((now - new Date(e.started_at).getTime()) / (new Date(e.ends_at).getTime() - new Date(e.started_at).getTime())) * 100);
            return (
              <div key={e.id} className="panel p-3">
                <div className="flex items-center justify-between text-sm"><b>{e.team_name && <span className="text-orange-300">{e.team_name} · </span>}{e.region}{e.auto && <span className="ml-1.5 rounded bg-sky-950 px-1.5 text-[10px] font-bold text-sky-300">automática</span>}</b><span className="flex items-center gap-1 text-amber-300"><Icon name="clock" size={14} />{until(e.ends_at, now)}</span></div>
                <div className="flex items-center justify-between gap-2 text-xs text-stone-500"><span className="truncate">{e.ninja_ids.map((id) => s.residents.find((r) => r.id === id)?.name ?? "—").join(", ")} · {e.hours}h</span>
                  <Link href={`/ao-vivo/?op=e${e.id}`} className="flex shrink-0 items-center gap-1 rounded-full bg-orange-600/20 px-2 py-0.5 font-semibold text-orange-300 hover:bg-orange-600/40"><Icon name="aovivo" size={12} />assistir</Link></div>
                {e.hosp_name && <LeitoReservado nome={e.hosp_name} />}
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}
      <div className="panel mb-3 space-y-3" data-filtros-expedicao>
        <div className="grid grid-cols-5 gap-1.5">{[0, 1, 2, 3, 4].map((d) => { const m = d ? melhor(d) : null, on = nivel === d; return (
          <button key={d} type="button" aria-pressed={on} onClick={() => setNivel(d)} className={`rounded-xl border px-1 py-2 text-center leading-tight ${on ? "bg-stone-800" : "border-stone-800 bg-stone-950/50 hover:border-stone-600"}`} style={on ? { borderColor: d ? PERIGO_COR[d] : "#f97316" } : undefined}>
            <b className="block text-xs sm:text-sm" style={{ color: d ? PERIGO_COR[d] : "#fdba74" }}>{d ? PERIGO[d] : "Todos"}</b><span className="block text-[10px] text-stone-400 sm:text-[11px]">{d ? (m === null ? "nível " + d : <><span className="hidden sm:inline">sua equipe: </span>{m}%</>) : <>{niveis.reduce((a, x) => a + x.l.length, 0)}<span className="hidden sm:inline"> lugares</span></>}</span></button>); })}</div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] sm:flex-wrap sm:pb-0">{GOALS.map((g) => <button key={g.k} type="button" aria-pressed={goal === g.k} onClick={() => setGoal(g.k)} className={`chip inline-flex shrink-0 items-center gap-1.5 ${goal === g.k ? "chip-on" : ""}`}><Icon name={g.icon} size={13} />{g.l}</button>)}</div>
        <div className="flex flex-wrap items-center gap-2"><div className="min-w-0 flex-1 basis-full sm:basis-56"><HorasTabs h={h} set={setH} /></div><button type="button" aria-expanded={filtros} className={`chip !py-2 ${filtros || extra || q ? "chip-on" : ""}`} onClick={() => setFiltros(!filtros)}>Mais filtros{extra ? ` (${extra})` : ""}</button></div>
        {filtros && <div className="grid gap-2 sm:grid-cols-3"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do lugar…" aria-label="Pesquisar lugar" className="input !py-1.5 text-sm" />
          <select aria-label="Tipo de lugar" value={kind} onChange={(e) => setKind(e.target.value)} className="input !py-1.5 text-sm"><option value="">Todo tipo de lugar</option>{Object.keys(s.defs.regions).map((k) => <option key={k} value={k}>{s.defs.regions[k].name}</option>)}</select>
          <select aria-label="País" value={country} onChange={(e) => setCountry(e.target.value)} className="input !py-1.5 text-sm"><option value="">Todos os países</option>{paises.map((c) => <option key={c} value={c}>{COUNTRY_NAME[c] ?? c}</option>)}</select></div>}
      </div>
      {!p ? <p className="text-stone-500">Lendo o relato dos batedores…</p> : niveis.every((x) => !x.l.length || (nivel && x.d !== nivel)) ? <p className="panel text-sm text-stone-500">Nenhum lugar com esses filtros traz o que você procura.</p> : <div className="space-y-3">
        {niveis.filter((x) => x.l.length && (!nivel || x.d === nivel)).map(({ d, l }) => { const n = mais.includes(d) ? 40 : nivel ? 10 : 4; return (
          <section key={d} data-nivel={d} className="rounded-2xl border border-stone-800 bg-stone-900/50 p-2.5"><div className="mb-2 flex items-center justify-between gap-2 px-1 text-xs"><b style={{ color: PERIGO_COR[d] }}>Nível {d} · {PERIGO[d]}</b><span className="text-stone-500">{l.length} lugar{l.length === 1 ? "" : "es"}</span></div>
            <div className="grid gap-1.5 lg:grid-cols-2">{l.slice(0, n).map(({ g, twins }, i) => <PlaceRow key={g.id} s={s} p={p} g={g} h={h} best={i === 0} twins={twins} onPick={() => setGo(g)} />)}</div>
            {l.length > n && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setMais([...mais, d])}>Mostrar mais ({l.length - n})</button>}</section>); })}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500"><span className="inline-flex items-center gap-1"><Icon name="reliquia" size={12} className="text-fuchsia-400" />chance de relíquia</span><span className="inline-flex items-center gap-1"><Icon name="traveler" size={12} className="text-sky-400" />chance de gente nova</span><span className="inline-flex items-center gap-1"><Icon name="alert" size={12} className="text-red-400" />risco de ferimento</span></p></div>}
      {torre >= 3 && <details className="mt-4" open={s.teams.some((t) => t.auto?.k === "e")}><summary className="mb-2 cursor-pointer text-sm font-bold">Equipes automáticas</summary><EquipesAutomaticas><p className="text-xs text-stone-300">Para ligar, abra um lugar da lista, escolha as horas e toque em <b>Ligar automático</b>.</p></EquipesAutomaticas></details>}
      {done.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-bold">Relatórios</h2>
          <div className="space-y-2 text-sm">
            {done.map((e) => { const rd = relicDef(s, e.result?.relic?.code); return (
              <div key={e.id} className={`rounded-lg border px-3 py-2 ${e.result?.ok ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
                <div className="flex flex-wrap items-baseline gap-x-1"><span className="inline-block h-2 w-2 rounded-full" style={{ background: REGION_KIND[e.kind ?? "campo"]?.color }} /><b>{e.result?.ok ? "Sucesso" : "Fracasso"}</b> · {e.team_name ? `${e.team_name} · ` : ""}{e.region} · {e.hours}h <span className="text-xs text-stone-500">({e.result?.chance}% de chance · perigo: {e.result?.peril})</span></div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500"><span className="tabular-nums">saiu {hm(e.started_at)} · voltou {hm(e.ends_at)}</span><BotaoRelatorio kind="e" id={e.id} /></div>
                {rd && <Link href="/reliquias/" className="mt-1.5 flex items-center gap-2 rounded-lg border p-1.5 text-xs" style={{ borderColor: TIER[rd.tier].c + "66" }}><RelicIcon code={e.result!.relic!.code} d={rd} size={34} /><span><b style={{ color: TIER[rd.tier].c }}>{rd.name}</b><span className="block text-stone-400">{e.result!.relic!.who} achou essa relíquia {TIER[rd.tier].l.toLowerCase()}.</span></span></Link>}
                {e.result && Object.keys(e.result.loot ?? {}).length > 0 && <div className="mt-1 flex flex-wrap gap-3">{Object.entries(e.result.loot).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</div>}
                {e.result?.refugee && <div className="text-xs text-sky-300">Encontraram {e.result.refugee}, que espera na entrada da vila.</div>}
                {e.result?.clue && <div className="text-xs text-amber-300">{e.result.clue}</div>}
                {e.result?.fates?.some((f) => f.fate !== "ileso") && <div className="text-xs text-red-300">{e.result.fates.filter((f) => f.fate !== "ileso").map((f) => `${f.name} ${FATE[f.fate] ?? f.fate}${f.salvo ? ` (o hospital de ${f.salvo} salvou da morte)` : ""}`).join(" · ")}</div>}
              </div>); })}
          </div>
          {rel.tem && <button className="btn-ghost btn-sm mt-3 w-full" disabled={rel.busy} onClick={rel.mais}>Ver relatórios anteriores</button>}
        </div>
      )}
      <Modal open={!!go} onClose={() => setGo(null)} title={go?.name}>{go && <ExpeditionForm s={s} region={go} h0={h} onDone={() => { setGo(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}</Modal>
    </div>
  );
}
