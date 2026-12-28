"use client";
// Provas internas da vila: Exame Chunin (todo dia, 5 vagas; a vila mestre não tem limite) e Prova Jounin (a cada 2 dias, 5 vagas). As telas da luta servem também à Prova Jounin externa.
import { NomeVila } from "@/components/Selo";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Fighter, type Hit } from "./Fight";
import { LutaAnimada as FightScene } from "./luta/LutaAnimada";
import { Golpe } from "./luta/Golpe";
import { maxDoAlvo } from "@/lib/luta/vida";
import { useFinder } from "./Finder";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Avatar, Modal } from "./ui";
import { useRpc } from "./useRpc";
import { age, until, type Clan, type Resident } from "@/lib/kv";
import { sfx, sfxMove } from "@/lib/sfx";
import { useCues, type Cue } from "@/lib/useCues";

export type N = Fighter & { vname?: string; village_id?: string | null; power: number; p1?: number; wins?: number; total?: number; place?: number };
export type D = { i: number; r: string; a: number; b: number; s: number; e: number; l?: number; w?: number; h: Hit[] };
export type Exam = { id: number; starts_at: string; ends_at: string; slots: number; test: number; over: boolean; n: N[]; duels: D[] };
type Data = { now: string; next_at: string | null; exam: Exam | null };
const ms = (x: string) => new Date(x).getTime(), mmss = (x: number) => `${Math.floor(Math.max(0, x) / 60)}:${String(Math.floor(Math.max(0, x) % 60)).padStart(2, "0")}`;
const h3 = "mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500";
const KIND = {
  jonin: { rank: 1, max: 24, wait: "Uma prova a cada 2 dias", one: "chunin", many: "chunins", tag: "JOUNIN", start: "A Prova Jounin começou!", empty: "Sua vila ainda não tem chunins. Eles saem do Exame Chunin.", about: "Passa metade dos inscritos, até 5. Quem passa ganha de +5 a +15 em cada atributo de combate e inteligência, conforme a pontuação: vá com o treino em 100%." },
  chunin: { rank: 0, max: 24, wait: "Já teve exame hoje", one: "genin", many: "genins", tag: "CHUNIN", start: "O Exame Chunin interno começou!", empty: "Nenhum genin na vila agora. Forme estudantes na Academia.", about: "Cabem até 24 genins, sem precisar de equipe. Passa metade dos inscritos, até 5. Quem passa ganha de +3 a +13 em cada atributo, conforme a pontuação: vá com o treino em 100%. Ninguém morre." },
};

export function InternalExam({ kind }: { kind: "jonin" | "chunin" }) {
  const { state, act, refresh } = useGame(), now = useNow(), s = state!, livre = kind === "chunin" && !!s.village.master, K = livre ? { ...KIND.chunin, max: Infinity, about: "Sem limite de participantes nem espera entre um exame e outro. Metade dos inscritos vira chunin e ganha de +3 a +13 em cada atributo, conforme a pontuação. Ninguém morre." } : KIND[kind], mark = kind === "jonin" ? s.village.jonin_exam : s.village.chunin_exam;
  const running = !!mark && ms(mark.ends_at) > now - 8000;
  const { data, reload } = useRpc<Data>("kv_jonin", { p_kind: kind }, running ? (kind === "chunin" ? 5000 : 3000) : 0);
  const off = useRef(0); useMemo(() => { if (data) off.current = off.current ? Math.max(off.current, ms(data.now) - Date.now()) : ms(data.now) - Date.now(); }, [data]);
  const [clock, setClock] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setClock(Date.now() + off.current), 500); return () => clearInterval(t); }, []);
  const [sel, setSel] = useState<number[] | null>(null), noGeral = new Set(kind === "chunin" && s.exam?.phase === 0 ? s.teams.filter((t) => s.exam!.team_ids.includes(t.id)).flatMap((t) => t.member_ids) : []), [play, setPlay] = useState<{ d: D; at: number } | null>(null);
  const clan = (id: number | null): Clan | null => s.clans.find((c) => c.id === id) ?? null;
  const able = s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank === K.rank && !r.is_kage).sort((a, b) => b.power - a.power);
  const away = (r: Resident) => (r.busy_until && ms(r.busy_until) > now ? "fora da vila" : r.injured_until && ms(r.injured_until) > now ? "ferido" : noGeral.has(r.id) ? "inscrito no exame geral" : null);
  const free = able.filter((r) => !away(r)), ok = new Set(free.map((r) => r.id)), chosen = (sel ?? free.slice(0, K.max).map((r) => r.id)).filter((id) => ok.has(id)), on = new Set(chosen);
  const half = Math.floor(chosen.length / 2), slots = livre ? half : Math.min(kind === "chunin" ? s.config.chunin_int_slots ?? 5 : s.jonin_slots ?? 5, half), f = useFinder(able, s.clans, "Mais fortes primeiro");
  const wait = data?.next_at && ms(data.next_at) > clock ? data.next_at : null, e = data?.exam ?? null, live = e && !e.over;
  const over = useRef(false); useEffect(() => { if (e && over.current === false && e.over && running) refresh(); over.current = !!e?.over; }, [e?.over]); // eslint-disable-line
  // abriu a página logo depois do fim: busca a vila de novo para soltar quem estava na prova
  const stuck = !!e?.over && e.n.some((n) => able.some((r) => r.id === n.id && !!away(r)));
  useEffect(() => { if (stuck) refresh(); }, [stuck, e?.id]); // eslint-disable-line
  const toggle = (id: number) => setSel(on.has(id) ? chosen.filter((x) => x !== id) : chosen.length < K.max ? [...chosen, id] : chosen);

  return (
    <>
      {live && e && <Live x={e} clock={clock} clan={clan} watch={(d) => setPlay({ d, at: clock })} />}

      {!live && data && <section className="panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{kind === "chunin" ? "Quem vai disputar" : "Próxima prova"}</h2>{wait && <span className="text-sm text-amber-200"><Icon name="clock" size={14} className="mr-1 inline" />libera em {until(wait, clock)}</span>}</div>
        {able.length === 0 ? <p className="text-sm text-stone-400">{K.empty}</p> : <>
          <p className="text-xs text-stone-400">{K.about}</p>
          {able.length > 12 && f.bar}
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400"><b className="text-stone-200">{chosen.length} de {free.length} {free.length === 1 ? "disponível" : "disponíveis"}</b><button className="chip" disabled={!!wait} onClick={() => setSel(free.slice(0, K.max).map((r) => r.id))}>{K.max === Infinity ? "Marcar todos" : `Marcar os ${Math.min(K.max, free.length)} mais fortes`}</button><button className="chip" disabled={!!wait} onClick={() => setSel([])}>Desmarcar todos</button></div>
          <div className="max-h-[55vh] overflow-y-auto pr-1"><div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{f.shown.map((r) => { const no = away(r), is = on.has(r.id); return (
            <button key={r.id} disabled={!!no || !!wait} onClick={() => toggle(r.id)} className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs ${is ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-50`}>
              <Avatar r={r} clan={clan(r.clan_id)} size={34} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-stone-500">{Math.floor(age(r))} anos · treino {Math.floor(r.form ?? 0)}% · poder {r.power}{no ? ` · ${no}` : ""}</span></span></button>); })}</div>{f.more}</div>
          <button className="btn w-full" disabled={!!wait || chosen.length < 2} onClick={async () => { const r = await act("kv_jonin_start", { p_ids: chosen, p_kind: kind }, K.start); if (r !== null) { sfx.gong(); setSel(null); reload(); } }}>{wait ? K.wait : chosen.length < 2 ? `Escolha pelo menos 2 ${K.many}` : `Começar com ${chosen.length} ${K.many} (${slots} ${slots === 1 ? "vaga" : "vagas"})`}</button></>}
      </section>}

      {!live && e && <section className="panel space-y-2"><h2 className="font-bold">Última prova</h2><Ranking x={e} clan={clan} tag={K.tag} />
        <h3 className={`${h3} pt-2`}>Rever as lutas</h3><div className="grid max-h-[50vh] gap-1 overflow-y-auto pr-1 sm:grid-cols-2">{e.duels.map((d) => <Line key={d.i} d={d} x={e} onClick={() => setPlay({ d, at: clock })} />)}</div></section>}
      {play && e && <Replay key={play.d.i} d={play.d} x={e} at={play.at} clock={clock} clan={clan} onClose={() => setPlay(null)} />}
    </>
  );
}

const who = (x: Exam, id: number) => x.n.find((n) => n.id === id)!;
export function Line({ d, x, onClick }: { d: D; x: Exam; onClick?: () => void }) {
  return <button onClick={onClick} disabled={!onClick || d.w === undefined} className="flex w-full items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-left text-xs enabled:hover:bg-stone-900"><span className="w-16 shrink-0 text-[10px] text-stone-500">{d.r}</span>
    <span className="min-w-0 flex-1 truncate"><b className={d.w === d.a ? "text-amber-300" : d.w ? "text-stone-500" : ""}>{who(x, d.a).name}</b> × <b className={d.w === d.b ? "text-amber-300" : d.w ? "text-stone-500" : ""}>{who(x, d.b).name}</b></span>{d.w !== undefined && onClick && <Icon name="aovivo" size={13} />}</button>;
}
export function Ranking({ x, clan, tag }: { tag: string; x: Exam; clan: (id: number | null) => Clan | null }) {
  return <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">{x.n.map((n) => { const ok = n.place! <= x.slots; return (
    <div key={n.id} className={`flex items-center gap-3 rounded-lg border px-2 py-1.5 text-sm ${ok ? "border-amber-700 bg-amber-950/30" : "border-stone-800"}`}><b className={`w-6 text-center tabular-nums ${ok ? "text-amber-300" : "text-stone-500"}`}>{n.place}º</b><Avatar r={{ ...n, is_kage: false, role: "ninja", rank: 1, age: n.age ?? 18, tier: n.tier ?? 0 }} clan={clan(n.clan_id)} size={30} />
      <span className="min-w-0 flex-1"><b className="block truncate">{n.name}</b>{n.vname && <span className="flex min-w-0 text-[10px] font-normal text-stone-500"><NomeVila name={n.vname} id={n.village_id} /></span>}{ok && <span className="rounded bg-amber-500 px-1.5 text-[10px] font-black text-stone-950">{tag}</span>}</span><span className="text-right text-xs tabular-nums text-stone-400">tática {n.p1} · {n.wins} vitória{n.wins === 1 ? "" : "s"} · <b className="text-stone-200">{n.total}</b></span></div>); })}</div>;
}
function Fight({ d, x, t, clan }: { d: D; x: Exam; t: number; clan: (id: number | null) => Clan | null }) {
  const a = who(x, d.a), b = who(x, d.b), len = d.e - d.s, done = d.w !== undefined && t >= len, hot = d.h.filter((h) => h[0] <= t).pop();
  return <div><FightScene a={[a]} b={[b]} h={d.h} t={t} end={len} win={done ? (d.w === d.a ? 1 : 2) : null} clanOf={clan} place="patio" />
    <div className="mt-2 flex justify-between text-sm"><b>{a.name}{a.vname && <span className="block text-[11px] font-normal text-stone-500">{a.vname}</span>}</b><span className="text-xs text-stone-400">{d.r}</span><b className="text-right">{b.name}{b.vname && <span className="block text-[11px] font-normal text-stone-500">{b.vname}</span>}</b></div>
    <p className="min-h-5 text-xs text-stone-300">{done ? <b className="text-amber-200">{who(x, d.w!).name} venceu!</b> : hot ? <><b>{hot[1] === 1 ? a.name : b.name}</b>: {hot[5]}! <Golpe h={hot} max={maxDoAlvo(hot, [a], [b])} /></> : t < 0 ? `começa em ${mmss(-t)}` : "Os dois se encaram…"}</p></div>;
}
export function Live({ x, clock, clan, watch }: { x: Exam; clock: number; clan: (id: number | null) => Clan | null; watch: (d: D) => void }) {
  const t0 = ms(x.starts_at), t = (clock - t0) / 1000, cur = x.duels.find((d) => !d.l && t < d.e + 5) ?? null, len = (ms(x.ends_at) - t0) / 1000, wins = (id: number) => x.duels.filter((d) => d.w === id && t >= d.e).length;
  const cues = useMemo<Cue[]>(() => x.duels.filter((d) => !d.l).flatMap((d) => [{ at: t0 + d.s * 1000, play: sfx.gong }, ...d.h.map((h) => ({ at: t0 + (d.s + h[0]) * 1000, play: () => sfxMove(h[5]) })), { at: t0 + d.e * 1000, play: sfx.win }]), [x]); // eslint-disable-line
  useCues(cues, clock);
  return (
    <section className="panel space-y-3 border-red-900">
      <div className="flex flex-wrap items-center gap-2"><span className="kv-pulse rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">ao vivo</span><b className="text-lg">{t < x.test ? "Prova tática" : "Lutas"}</b><span className="ml-auto text-xs tabular-nums text-stone-400">termina em {mmss(len - t)} · {x.slots} {x.slots === 1 ? "vaga" : "vagas"}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600 transition-all" style={{ width: `${Math.min(100, (t / len) * 100)}%` }} /></div>
      {x.duels.some((d) => d.l) && <p className="text-xs text-stone-400">São muitas lutas ao mesmo tempo. A principal aparece aqui; as outras ficam na lista e dá para rever cada uma quando acabar.</p>}
      {t < x.test || !cur ? <div className="rounded-xl border border-stone-800 bg-[#1d3b2f] p-4 text-center text-emerald-50"><div className="font-ninja text-lg">{t < x.test ? "Infiltre, leia o mapa e volte sem ser visto" : "Os jurados estão somando os pontos"}</div><p className="text-xs text-emerald-100/70">Conta a inteligência, a velocidade e o chakra: vale 40% da nota.</p></div>
        : <div className="mx-auto max-w-3xl"><Fight d={cur} x={x} t={t - cur.s} clan={clan} /></div>}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0"><h3 className={h3}>Na disputa ({x.n.length})</h3><div className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">{[...x.n].sort((a, b) => wins(b.id) - wins(a.id) || (b.p1 ?? 0) - (a.p1 ?? 0)).map((n) => <div key={n.id} className="flex items-center gap-2 text-xs"><Avatar r={{ ...n, is_kage: false, role: "ninja", rank: 1, age: n.age ?? 18, tier: n.tier ?? 0 }} clan={clan(n.clan_id)} size={26} /><b className="min-w-0 flex-1 truncate">{n.name}{n.vname && <span className="flex min-w-0 text-[10px] font-normal text-stone-500"><NomeVila name={n.vname} id={n.village_id} /></span>}</b><span className="text-stone-400">{n.p1 === undefined ? "em prova…" : `tática ${n.p1} · ${wins(n.id)}v`}</span></div>)}</div></div>
        <div className="min-w-0"><h3 className={h3}>Lutas</h3>{!x.duels.length && <p className="text-xs text-stone-500">As duplas saem depois da prova tática.</p>}<div className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">{x.duels.map((d) => <Line key={d.i} d={d} x={x} onClick={() => watch(d)} />)}</div></div>
      </div>
    </section>);
}
export function Replay({ d, x, at, clock, clan, onClose }: { d: D; x: Exam; at: number; clock: number; clan: (id: number | null) => Clan | null; onClose: () => void }) {
  const [from, setFrom] = useState(at), k = 22 / (d.e - d.s), r = useMemo<D>(() => ({ ...d, s: 0, e: 22, h: d.h.map((h) => [h[0] * k, h[1], h[2], h[3], h[4], h[5]]) }), [d, k]);
  const cues = useMemo<Cue[]>(() => [...r.h.map((h) => ({ at: from + h[0] * 1000, play: () => sfxMove(h[5]) })), { at: from + 22000, play: sfx.win }], [r, from]);
  useCues(cues, clock);
  return <Modal open wide onClose={onClose} title="Replay da luta"><Fight d={r} x={x} t={(clock - from) / 1000} clan={clan} /><button className="btn-ghost btn-sm mt-3 w-full" onClick={() => setFrom(clock)}>Ver de novo</button></Modal>;
}
