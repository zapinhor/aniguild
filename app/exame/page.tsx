"use client";
import { LOC } from "@/lib/idioma";
import Link from "next/link";
import { memo, useEffect, useMemo, useState } from "react";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Tabs, Avatar } from "@/components/ui";
import { DuelLine, DuelReplay, ForestInside, ExamNinjaCard, ExamStage, Face, type ClanOf, type Duel, type Exam, type ExamNinja } from "@/components/ExamLive";
import { De, FlagsProvider, Marcado } from "@/components/VillageCrest";
import { Apostas } from "@/components/Apostas";
import { PremioExterno } from "@/components/PremioExterno";
import { ExameRisco } from "@/components/ExameRisco";
import { hora, riscoDaEquipe } from "@/lib/exame";
import { until, rankName } from "@/lib/kv";
import { naHora, situacao } from "@/lib/transmissao";
import { useServerClock } from "@/lib/useServerClock";

type N = ExamNinja;
type Data = { now: string; torre: number; me: string; current: Exam; last?: Exam | null; last_id: number | null; mine: number[] };

const PH = [
  { n: "Prova escrita", icon: "scroll", d: "Dez perguntas quase impossíveis. Conta a inteligência; quem não sabe tenta colar sem ser visto. A 10ª pergunta testa a coragem: quem desiste está fora." },
  { n: "Floresta da Morte", icon: "expedicao", d: "Cinco dias na Área 44. Cada equipe leva um pergaminho e precisa tomar o outro. Contam resistência, velocidade, inteligência e a força do time. É onde mais se morre." },
  { n: "Lutas preliminares", icon: "sword", d: "Um contra um, sem revanche. Vencer rende muitos pontos, mas lutar bem e perder também conta." },
  { n: "Torneio final", icon: "crown", d: "Mata-mata diante dos Kages. Os juízes avaliam a estratégia (inteligência) e cada vitória." },
];
const when = (iso: string) => new Date(iso).toLocaleString(LOC, { weekday: "short", hour: "2-digit", minute: "2-digit" });

export default function Exame() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const [every, setEvery] = useState(0);
  // na transmissão ao vivo só vem o exame atual; o anterior fica guardado aqui
  const { data, reload } = useRpc<Data>("kv_exam", every ? { p_light: true } : undefined, every, (p, n) => ("last" in n ? n : { ...n, last: p?.last?.id === n.last_id ? p?.last : p?.current.id === n.last_id ? p?.current : p?.last ?? null }));
  // relógio do servidor: a transmissão tem hora marcada para cada golpe
  const clock = useServerClock(data?.now, now);
  const [who, setWho] = useState<{ x: Exam; n: N } | null>(null);
  const [duel, setDuel] = useState<{ x: Exam; d: Duel } | null>(null);
  const [wood, setWood] = useState<{ x: Exam; k: number } | null>(null);
  const cur = data?.current, near = cur ? cur.live !== null || cur.times.some((t, i) => i === cur.phase && new Date(t).getTime() - clock < 15000) : false;
  // nas lutas o servidor manda os golpes 25 s adiantados, então dá para perguntar menos
  const lutas = !!cur?.live && cur.live >= 3;
  useEffect(() => setEvery(near ? (lutas ? 12000 : 7000) : 0), [near, lutas]);
  // muda só quando alguma luta começa, termina ou é anunciada
  const fase = cur?.live ? cur.duels.map((d) => situacao(d, cur.duels, clock)).join("") : "";
  const vivo = useMemo(() => (cur ? naHora(cur, clock) : null), [cur, fase]); // eslint-disable-line
  const flags = useMemo(() => ({ ...data?.last?.players, ...cur?.players }), [data?.last, cur]);
  const [sel, setSel] = useState<number[] | null>(null);
  const [tab, setTab] = useState<"atual" | "ultimo">("atual");
  if (!data) return <div><h1 className="h1">Exame Chunin</h1><p className="text-stone-500">Carregando…</p></div>;
  const e = vivo!, open = e.phase === 0 && !e.live && new Date(e.times[0]).getTime() > clock;
  const next = Math.min(3, e.live ? e.live - 1 : e.phase);
  const picked = sel ?? data.mine;
  const alive = (id: number) => s.residents.find((r) => r.id === id && r.status === "morador");
  const clan: ClanOf = (id) => s.clans.find((c) => c.id === id) ?? null;

  const board = (e.phase > 0 || e.live) && (tab === "atual" || !data.last) ? e : data.last;
  // a ficha aberta acompanha o que vai acontecendo com o ninja
  const fresh = (x: Exam) => (x.id === e.id ? e : data.last?.id === x.id ? data.last : x);
  const card = who && { x: fresh(who.x), n: fresh(who.x).ninjas.find((n) => n.id === who.n.id && n.name === who.n.name) ?? who.n };

  return (
    <FlagsProvider value={flags}>
      <h1 className="h1">Exame Chunin</h1>
      <p className="sub">Toque em qualquer ninja para ver de quem ele é. <b>A cada 2 dias às 22h</b> (horário de Brasília), até 4 equipes de genins por vila enfrentam as quatro fases, uma atrás da outra, em cerca de 1h25. A nota é individual: a média das 4 fases define o ranking e os <b>{s.config.exam_slots ?? 15} melhores vivos</b> viram Chunin, no máximo metade de quem participou. Só vilas de jogadores disputam, e com menos de 2 equipes prontas o exame passa para a próxima data. Quer promover sem sair da vila? Todo dia tem o <Link href="/exame-interno/" className="text-orange-300 underline">exame interno</Link>, sem o bônus de genes e treino. Nas lutas, HP, velocidade, ataque, poder, chakra, stamina e os golpes de cada um decidem. Ser mais forte ajuda, mas não garante: com o dobro da força, a chance de vencer é de uns 76%. As mortes são de verdade.</p>

      {!e.live && <div className="mb-4"><PremioExterno kind="chunin" /></div>}
      {open && <ExameRisco soltar={async (id) => { const l = data.mine.filter((x) => x !== id); const r = await act("kv_exam_enter", { p_teams: l }, "Equipe retirada do exame."); if (r !== null) { setSel(null); reload(); } }} />}
      <ExamStage x={e} clan={clan} clock={clock} open={(n) => setWho({ x: e, n })} watch={(d) => setDuel({ x: e, d })} />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {PH.map((p, i) => {
          const done = e.phase > i, cur = i === next;
          return (
            <div key={p.n} className={`rounded-xl border p-3 ${cur ? "border-orange-500 bg-orange-950/25" : done ? "border-emerald-900 bg-emerald-950/20" : "border-stone-800 bg-stone-900/60"}`}>
              <div className="flex items-center gap-2 font-bold"><span className={cur ? "text-orange-300" : done ? "text-emerald-300" : "text-stone-500"}><Icon name={p.icon} size={18} /></span>{i + 1}. {p.n}</div>
              <div className="mt-0.5 text-xs text-amber-200">{done ? "encerrada" : e.live === i + 1 ? <span className="kv-pulse font-bold text-red-300">● ao vivo agora</span> : `${when(e.times[i])} · em ${until(e.times[i], clock)}`}</div>
              <p className="mt-1 text-[11px] text-stone-400">{p.d}</p>
            </div>
          );
        })}
      </div>

      <Apostas clock={clock} />
      {!e.live && <div className="panel mb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{open ? "Inscrições abertas" : "Exame em andamento"}</h2>
          <span className="text-xs text-stone-400">{e.teams} equipe{e.teams === 1 ? "" : "s"} de {e.villages} vila{e.villages === 1 ? "" : "s"}{open ? ` · fecham em ${until(e.times[0], clock)}` : ""}</span></div>
        {open && <p className="text-xs text-stone-300">O exame não tem limite de equipes. O único limite é por vila: <b>até 4 equipes cada</b>, com qualquer nível de Torre do Kage.</p>}
        {open ? <>
          <p className="text-xs text-stone-400">Os genins precisam estar na vila quando a prova escrita começar (sem missão em andamento), ou a equipe perde a vaga. Feridos entram com 70% da força. Quem se inscreve pode morrer, mesmo sendo personagem do anime. Só ninjas da mesma vila não se matam: no pior caso, um deles sai ferido.</p>
          {s.teams.length === 0 ? <p className="text-sm text-stone-500">Você ainda não tem equipes. <Link href="/academia/" className="text-orange-300 underline">Monte uma na Academia</Link>.</p> : (
            <div className="grid gap-2 sm:grid-cols-2">{s.teams.map((t) => {
              const ms = t.member_ids.map(alive), ok = ms.every((r) => r && r.rank === 0), on = picked.includes(t.id), lead = alive(t.leader_id), fora = ok ? riscoDaEquipe(s, t, e.times[0]) : null;
              return (
                <button key={t.id} disabled={!on && (!ok || picked.length >= 4)} onClick={() => setSel(on ? picked.filter((x) => x !== t.id) : picked.length < 4 ? [...picked, t.id] : picked)}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-40`}>
                  <div className="flex -space-x-2">{ms.map((r, i) => r ? <Avatar key={i} r={r} clan={clan(r.clan_id)} size={34} /> : null)}</div>
                  <div className="min-w-0 flex-1 text-xs"><b className="text-sm">{t.name}</b><div className="truncate text-stone-400">{ms.map((r) => r?.name ?? "vaga").join(", ")}</div>
                    <div className="text-stone-500">{ok ? `Líder ${lead?.name ?? "—"} · INT média ${Math.round(ms.reduce((a, r) => a + r!.intel, 0) / 3)} · poder ${ms.reduce((a, r) => a + r!.power, 0)}` : <span className="text-amber-300">{ms.filter((r) => r && r.rank > 0).map((r) => `${r!.name} já é ${rankName(r!.rank)}`).concat(ms.some((r) => !r) ? ["falta membro"] : []).join(", ")}. Só entram equipes com 3 genins: troque na Academia.</span>}</div>{fora && <div className="text-red-300">{fora.faltas.length === 1 ? `${fora.faltas[0].name} só volta` : `${fora.faltas.length} ninjas só voltam`} {hora(fora.faltas.map((f) => f.back!).sort().at(-1)!, now)}, depois da prova</div>}</div>
                  <span className={`grid h-5 w-5 place-items-center rounded border text-xs ${on ? "border-orange-400 bg-orange-600" : "border-stone-600"}`}>{on ? "✓" : ""}</span>
                </button>);
            })}</div>)}
          {s.teams.length > 0 && <p className="text-xs text-stone-500">{picked.length >= 4 && s.teams.length > 4 ? "Você já escolheu 4 equipes, o máximo por vila. Desmarque uma para trocar. " : ""}<Link href="/academia/" className="text-orange-300 underline">Montar ou editar equipes na Academia</Link></p>}
          {s.teams.length > 0 && (picked.length > 0 || data.mine.length > 0) && <button className="btn w-full" disabled={sel === null || (sel.length === data.mine.length && sel.every((x) => data.mine.includes(x)))}
            onClick={async () => { const r = await act("kv_exam_enter", { p_teams: picked }, picked.length ? `${picked.length} equipe(s) inscrita(s) no Exame Chunin!` : "Inscrição cancelada."); if (r !== null) { setSel(null); reload(); } }}>
            {picked.length ? `Inscrever ${picked.length}/4 equipes` : "Cancelar inscrição"}</button>}
          {data.mine.length > 0 && sel === null && <p className="text-center text-sm text-emerald-300">{data.mine.length} equipe(s) da sua vila já estão inscritas.</p>}
        </> : <p className="text-sm text-stone-400">Próxima fase: <b className="text-stone-200">{PH[next]?.n}</b>, em {until(e.times[next] ?? e.ends_at, clock)}. As inscrições para o próximo exame abrem depois da final.</p>}
        {open && e.extra && <p className="rounded-lg border border-orange-800 bg-orange-950/30 p-2 text-xs text-orange-100"><b>Exame extraordinário!</b> Este foi marcado fora do horário das 22h. Equipe inscrita que estiver em missão na hora da prova fica para o próximo exame.</p>}
        {open && e.entrants.length > 0 && <div className="border-t border-stone-800 pt-3"><h3 className="mb-2 text-sm font-bold">Quem já se inscreveu</h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{Object.values(e.entrants.reduce<Record<string, N[]>>((a, n) => { (a[n.team_key] ??= []).push(n); return a; }, {})).map((t) => (
            <div key={t[0].team_key} className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 p-2 text-xs"><div className="flex -space-x-1.5">{t.map((n) => <Face key={n.id} n={n} clan={clan} size={34} onClick={() => setWho({ x: e, n })} country={e.players[n.village_id!]?.country} />)}</div>
              <div className="min-w-0"><b>{t[0].team}</b><div><De n={t[0]} size={15} /></div><div className="truncate text-[10px] text-stone-500">{e.players[t[0].village_id!]?.player} · poder {t.reduce((a, n) => a + (n.power ?? 0), 0)}</div>{t.some((n) => n.late) && <div className="text-[10px] text-amber-300">em missão até depois da prova</div>}</div></div>))}</div></div>}
      </div>}

      {(e.phase > 0 || e.live || data.last) && <>
        {(e.phase > 0 || e.live) && data.last && <Tabs value={tab} onChange={setTab} items={[["atual", "Exame de agora"], ["ultimo", "Exame anterior"]]} />}
        <Board key={board!.id} x={board!} me={data.me} clan={clan} open={(n) => setWho({ x: board!, n })} watch={(d) => setDuel({ x: board!, d })} forest={(k) => setWood({ x: board!, k })} />
      </>}
      {wood && <ForestInside x={fresh(wood.x)} t={fresh(wood.x).forest.find((f) => f.k === wood.k)!} clan={clan} clock={clock} onClose={() => setWood(null)} open={(n) => { setWood(null); setWho({ x: wood.x, n }); }} />}
      {duel && <DuelReplay d={duel.d} x={fresh(duel.x)} clan={clan} now={now} onClose={() => setDuel(null)} open={(n) => { setDuel(null); setWho({ x: duel.x, n }); }} />}
      {card && <ExamNinjaCard x={card.x} n={card.n} clan={clan} onClose={() => setWho(null)} onDuel={(d) => { setWho(null); if (d.w !== undefined) setDuel({ x: card.x, d }); }} />}
      {e.phase === 0 && !e.live && !data.last && <p className="panel text-sm text-stone-500">Nenhum exame encerrado ainda. O ranking completo aparece aqui depois da prova escrita.</p>}
    </FlagsProvider>
  );
}

// o relógio da transmissão anda a cada segundo; o ranking só redesenha quando o exame muda
const Board = memo(BoardBase, (a, b) => a.x === b.x && a.me === b.me);
function BoardBase({ x, me, clan, open, watch, forest }: { forest: (k: number) => void; x: Exam; me: string; clan: ClanOf; open: (n: N) => void; watch: (d: Duel) => void }) {
  const [sort, setSort] = useState<"total" | "p1" | "p2" | "p3" | "p4">("total");
  const [mine, setMine] = useState(false), ficha = (r: { name: string; vname: string }) => x.ninjas.find((n) => n.name === r.name && n.vname === r.vname) ?? r;
  const [ph, setPh] = useState(Math.min(4, Math.max(1, x.live ?? x.phase)));
  const rows = useMemo(() => [...x.ninjas].sort((a, b) => (sort === "total" && x.resolved ? (a.place ?? 99) - (b.place ?? 99) : b[sort] - a[sort] || b.total - a.total)).filter((n) => !mine || n.village_id === me), [x, sort, mine, me]);
  const fr = useSearch(rows, [], (n) => [{ name: `${n.name} ${n.vname} ${n.team}` }], { hint: "Pesquisar ninja, vila ou equipe…" });
  const best = [1, 2, 3, 4].map((i) => Math.max(...x.ninjas.map((n) => n[`p${i}` as "p1"])));
  const log = x.log.filter((l) => l.p === ph);
  const cell = (n: N, i: 1 | 2 | 3 | 4) => {
    const v = n[`p${i}`]; if ((x.phase < i && !v) || (!v && n.out_phase !== null && n.out_phase < i)) return <span className="text-stone-700">—</span>;
    return <span className={v === best[i - 1] ? "rounded bg-amber-500/20 px-1 font-bold text-amber-300" : ""}>{Math.round(v)}</span>;
  };
  const status = (n: N) => n.fate === "morto" ? <span className="text-red-400">morreu †</span> : n.promoted ? <span className="font-bold text-emerald-300">Chunin!</span> : n.out_phase ? <span className="text-stone-500">fase {n.out_phase}</span> : x.resolved ? <span className="text-amber-300">campeão</span> : <span className="text-sky-300">na disputa</span>;
  return (
    <div className="space-y-4">
      {x.resolved && x.results?.champion && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-amber-600 bg-amber-950/30 p-3"><div className="text-[11px] uppercase text-amber-400">Campeão do torneio</div><b>{x.results.champion.name}</b><div className="text-xs text-stone-400"><De n={ficha(x.results.champion)} size={16} /></div></div>
          {x.results.best?.map((b) => <div key={b.phase} className="rounded-xl border border-stone-800 bg-stone-900/60 p-3"><div className="text-[11px] uppercase text-stone-500">Melhor: {PH[b.phase - 1].n}</div><b>{b.name}</b> <span className="text-amber-300">{Math.round(b.pts)}</span><div className="text-xs text-stone-400"><De n={ficha(b)} size={16} /></div></div>)}
        </div>)}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="panel overflow-x-auto p-0">
          <div className="flex items-center justify-between p-3"><h2 className="font-bold">Ranking geral{x.resolved ? "" : " (parcial)"}</h2>
            <label className="flex items-center gap-1.5 text-xs text-stone-400"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="accent-orange-500" />só minha vila</label></div>
          <div className="px-3">{fr.box}</div>
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="border-y border-stone-800 text-[11px] text-stone-500"><th className="p-2 text-left">#</th><th className="text-left">Ninja</th>
              {(["p1", "p2", "p3", "p4", "total"] as const).map((k, i) => <th key={k} className="px-1"><button onClick={() => setSort(k)} className={sort === k ? "text-orange-300" : "hover:text-stone-300"}>{["Escrita", "Floresta", "Prelim.", "Final", "Média"][i]}</button></th>)}<th className="pr-3 text-right">Situação</th></tr></thead>
            <tbody>{fr.shown.map((n) => { const i = rows.indexOf(n); return (
              <tr key={n.id} className={`border-b border-stone-900 ${n.village_id === me ? "bg-orange-950/25" : ""} ${n.fate === "morto" ? "opacity-60" : ""}`}>
                <td className="p-2 tabular-nums text-stone-500">{x.resolved && sort === "total" ? n.place : i + 1}</td>
                <td className="py-1.5"><button onClick={() => open(n)} className="flex items-center gap-2 text-left hover:brightness-125"><Marcado n={n} size={28}><Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14 }} clan={clan(n.clan_id)} size={28} country={n.village_id ? x.players[n.village_id]?.country : undefined} /></Marcado>
                  <div className="min-w-0"><div className="font-semibold">{n.name}</div><div className="text-[10px] text-stone-500"><De n={n} className="align-bottom" /> · {n.team}{n.note ? ` · ${n.note}` : ""}</div></div></button></td>
                {([1, 2, 3, 4] as const).map((k) => <td key={k} className="px-1 text-center tabular-nums">{cell(n, k)}</td>)}
                <td className="px-1 text-center font-bold tabular-nums text-orange-200">{Number(n.total).toFixed(1).replace(".", ",")}</td>
                <td className="whitespace-nowrap pr-3 text-right text-xs">{status(n)}</td>
              </tr>); })}</tbody>
          </table>
        </div>
        <div className="panel min-w-0">
          <h2 className="mb-2 font-bold">O que aconteceu</h2>
          <div className="mb-2 flex flex-wrap gap-1">{PH.map((p, i) => <button key={p.n} disabled={(x.live ?? x.phase) <= i} onClick={() => setPh(i + 1)} className={`chip ${ph === i + 1 ? "chip-on" : ""} disabled:opacity-30`}>{p.n}</button>)}</div>
          <ul className="max-h-[560px] space-y-1 overflow-y-auto text-xs">
            {log.map((l, i) => <li key={i} className={l.k === "morto" || l.k === "morte" ? "text-red-300" : "text-stone-300"}>{l.r && (i === 0 || log[i - 1].r !== l.r) && <div className="mb-0.5 mt-2 text-[11px] font-bold uppercase text-stone-500">{l.r}</div>}{l.t}</li>)}
            {!log.length && <li className="text-stone-500">Nada de especial nesta fase.</li>}
          </ul>
          {ph === 2 && x.forest.some((f) => f.won !== undefined) && <div className="mt-3 space-y-1"><h3 className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Rever os combates na mata</h3>{x.forest.filter((f) => f.won !== undefined && (f.vs === null || f.k < f.vs)).map((f) => { const nm = (k: number) => { const n = x.ninjas.find((z) => z.team_key === k); return `${n?.team} (${n?.vname})`; }; return <button key={f.k} onClick={() => forest(f.k)} className="flex w-full items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-left text-xs hover:bg-stone-900"><span className="min-w-0 flex-1">{nm(f.k)} × {f.vs === null ? "feras gigantes" : nm(f.vs)}</span><Icon name="aovivo" size={13} /></button>; })}</div>}
          {x.duels.some((d) => d.p === ph && d.w !== undefined) && <div className="mt-3 space-y-1"><h3 className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Rever as lutas</h3>{x.duels.filter((d) => d.p === ph && d.w !== undefined).map((d) => <DuelLine key={d.i} d={d} x={x} onClick={() => watch(d)} />)}</div>}
        </div>
      </div>
    </div>
  );
}
