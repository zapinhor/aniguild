"use client";
// Prova Jounin interna (1 por semana, até 4 aprovados) e os 3 caçadores ANBU escolhidos pelo Kage.
import { useEffect, useMemo, useRef, useState } from "react";
import { FightScene, type Fighter, type Hit } from "@/components/Fight";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Attrs, Avatar, Modal, TierTag } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { age, facultyIds, rankName, until, type Clan, type Resident } from "@/lib/kv";
import { sfx, sfxMove } from "@/lib/sfx";
import { useCues, type Cue } from "@/lib/useCues";

type N = Fighter & { power: number; p1?: number; wins?: number; total?: number; place?: number };
type D = { i: number; r: string; a: number; b: number; s: number; e: number; w?: number; h: Hit[] };
type Exam = { id: number; starts_at: string; ends_at: string; slots: number; test: number; over: boolean; n: N[]; duels: D[] };
type Data = { now: string; next_at: string | null; exam: Exam | null };
const ms = (x: string) => new Date(x).getTime(), mmss = (x: number) => `${Math.floor(Math.max(0, x) / 60)}:${String(Math.floor(Math.max(0, x) % 60)).padStart(2, "0")}`;
const h3 = "mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500";

export default function Jounin() {
  const { state, act, refresh } = useGame(), now = useNow(), s = state!;
  const running = !!s.village.jonin_exam && ms(s.village.jonin_exam.ends_at) > now - 8000;
  const { data, reload } = useRpc<Data>("kv_jonin", undefined, running ? 3000 : 0);
  const off = useRef(0); useMemo(() => { if (data) off.current = ms(data.now) - Date.now(); }, [data]);
  const [clock, setClock] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setClock(Date.now() + off.current), 500); return () => clearInterval(t); }, []);
  const [sel, setSel] = useState<number[] | null>(null), [pick, setPick] = useState(false), [play, setPlay] = useState<{ d: D; at: number } | null>(null);
  const clan = (id: number | null): Clan | null => s.clans.find((c) => c.id === id) ?? null;
  const living = s.residents.filter((r) => r.status === "morador" && r.role === "ninja"), chunins = living.filter((r) => r.rank === 1 && !r.is_kage).sort((a, b) => b.power - a.power);
  const away = (r: Resident) => (r.busy_until && ms(r.busy_until) > now ? "fora da vila" : r.injured_until && ms(r.injured_until) > now ? "ferido" : null);
  const free = chunins.filter((r) => !away(r)).slice(0, 24), chosen = (sel ?? free.map((r) => r.id)).filter((id) => free.some((r) => r.id === id)), slots = Math.min(4, Math.floor(chosen.length / 2));
  const wait = data?.next_at && ms(data.next_at) > clock ? data.next_at : null, e = data?.exam ?? null, live = e && !e.over;
  const over = useRef(false); useEffect(() => { if (e && over.current === false && e.over && running) refresh(); over.current = !!e?.over; }, [e?.over]); // eslint-disable-line
  const anbu = living.filter((r) => r.anbu), able = living.filter((r) => r.rank >= 2 && !r.is_kage && !r.anbu).sort((a, b) => b.power - a.power);
  const staff = new Set(facultyIds(s.village));

  return (
    <div className="space-y-4">
      <div><h1 className="h1">Prova Jounin e ANBU</h1><p className="sub !mb-0">A prova é interna, uma vez por semana. Todo chunin da vila pode disputar: primeiro a prova tática, depois 3 rodadas de lutas. Ninguém morre, e só os melhores viram jounin.</p></div>

      {live && e && <Live x={e} clock={clock} clan={clan} watch={(d) => setPlay({ d, at: clock })} />}

      {!live && data && <section className="panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Próxima prova</h2>{wait && <span className="text-sm text-amber-200"><Icon name="clock" size={14} className="mr-1 inline" />libera em {until(wait, clock)}</span>}</div>
        {chunins.length === 0 ? <p className="text-sm text-stone-400">Sua vila ainda não tem chunins. Eles saem do Exame Chunin.</p> : <>
          <p className="text-xs text-stone-400">Passa metade dos inscritos, no máximo 4: com 8 ou mais chunins, são as 4 vagas. Os aprovados ganham +5 nos atributos de combate e inteligência.</p>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{chunins.map((r) => { const no = away(r), on = chosen.includes(r.id); return (
            <button key={r.id} disabled={!!no || !!wait} onClick={() => setSel(on ? chosen.filter((x) => x !== r.id) : [...chosen, r.id])} className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-50`}>
              <Avatar r={r} clan={clan(r.clan_id)} size={34} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-stone-500">{Math.floor(age(r))} anos · INT {r.intel} · poder {r.power}{no ? ` · ${no}` : ""}</span></span></button>); })}</div>
          <button className="btn w-full" disabled={!!wait || chosen.length < 2} onClick={async () => { const r = await act("kv_jonin_start", { p_ids: chosen }, "A Prova Jounin começou!"); if (r !== null) { sfx.gong(); setSel(null); reload(); } }}>{wait ? "Uma prova por semana" : chosen.length < 2 ? "Escolha pelo menos 2 chunins" : `Começar com ${chosen.length} chunins (${slots} ${slots === 1 ? "vaga" : "vagas"})`}</button></>}
      </section>}

      {!live && e && <section className="panel space-y-2"><h2 className="font-bold">Última prova</h2><Ranking x={e} clan={clan} />
        <h3 className={`${h3} pt-2`}>Rever as lutas</h3><div className="grid gap-1 sm:grid-cols-2">{e.duels.map((d) => <Line key={d.i} d={d} x={e} onClick={() => setPlay({ d, at: clock })} />)}</div></section>}

      <section className="panel space-y-3" style={{ background: "radial-gradient(circle at 85% 0%, #33415566, transparent 55%), #0c0a09" }}>
        <div><h2 className="font-bold">Caçadores ANBU ({anbu.length}/3)</h2><p className="text-xs text-stone-400">Você escolhe a dedo, entre os jounins. Cada caçador ganha +15% de poder e abre as missões da ANBU.</p></div>
        <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((k) => { const r = anbu[k]; return r ? (
          <div key={k} className="rounded-xl border border-slate-600 bg-slate-950/70 p-3 text-center"><div className="relative mx-auto w-fit"><Avatar r={r} clan={clan(r.clan_id)} size={72} /><Mask className="absolute -bottom-2 -right-4 w-10" /></div>
            <b className="mt-3 block truncate">{r.name}</b><div className="mb-2 text-[11px] text-stone-400">{rankName(r.rank)} · poder {r.power}{staff.has(r.id) ? " · na academia" : ""}</div><Attrs r={r} compact />
            <button className="btn-ghost btn-sm mt-2" onClick={() => { if (confirm(`Tirar a máscara de ${r.name}?`)) act("kv_anbu_set", { p_id: r.id, p_on: false }, `${r.name} deixou a ANBU.`); }}>Dispensar</button></div>
        ) : <button key={k} onClick={() => setPick(true)} disabled={!able.length} className="grid min-h-44 place-items-center rounded-xl border border-dashed border-slate-700 p-3 text-center text-sm text-stone-400 hover:border-slate-400 disabled:opacity-60"><span><Mask className="mx-auto mb-2 w-14 opacity-50" />{able.length ? "Escolher caçador" : "Nenhum jounin disponível"}</span></button>; })}</div>
      </section>

      <Modal open={pick} onClose={() => setPick(false)} title="Quem recebe a máscara?"><div className="space-y-1.5">{able.map((r) => (
        <button key={r.id} disabled={!!(r.busy_until && ms(r.busy_until) > now)} onClick={async () => { const x = await act("kv_anbu_set", { p_id: r.id, p_on: true }, `${r.name} agora é caçador ANBU.`); if (x !== null) setPick(false); }} className="flex w-full items-center gap-3 rounded-lg border border-stone-800 p-2 text-left text-sm hover:bg-stone-800 disabled:opacity-40">
          <Avatar r={r} clan={clan(r.clan_id)} size={36} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1"><b>{r.name}</b><TierTag r={r} /></span><span className="block text-[11px] text-stone-500">{rankName(r.rank)} · ATQ {r.atk} · VEL {r.speed} · CHK {r.chakra}{r.busy_until && ms(r.busy_until) > now ? " · fora da vila" : ""}</span></span><b className="text-xs text-stone-300">{r.power}</b></button>))}</div></Modal>
      {play && e && <Replay key={play.d.i} d={play.d} x={e} at={play.at} clock={clock} clan={clan} onClose={() => setPlay(null)} />}
    </div>
  );
}

const Mask = ({ className }: { className?: string }) => <svg viewBox="0 0 60 66" className={className} aria-hidden="true"><path d="M8 20 L4 2 L22 12 Q30 9 38 12 L56 2 L52 20 Q56 42 30 64 Q4 42 8 20Z" fill="#f8fafc" stroke="#475569" strokeWidth="2" /><path d="M15 29 Q22 24 27 32 Q20 36 15 29Z M45 29 Q38 24 33 32 Q40 36 45 29Z" fill="#0f172a" /><path d="M30 12 V24 M12 40 L22 43 M48 40 L38 43 M24 52 Q30 56 36 52" stroke="#dc2626" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>;
const who = (x: Exam, id: number) => x.n.find((n) => n.id === id)!;
function Line({ d, x, onClick }: { d: D; x: Exam; onClick?: () => void }) {
  return <button onClick={onClick} disabled={!onClick || d.w === undefined} className="flex w-full items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-left text-xs enabled:hover:bg-stone-900"><span className="w-16 shrink-0 text-[10px] text-stone-500">{d.r}</span>
    <span className="min-w-0 flex-1 truncate"><b className={d.w === d.a ? "text-amber-300" : d.w ? "text-stone-500" : ""}>{who(x, d.a).name}</b> × <b className={d.w === d.b ? "text-amber-300" : d.w ? "text-stone-500" : ""}>{who(x, d.b).name}</b></span>{d.w !== undefined && onClick && <Icon name="aovivo" size={13} />}</button>;
}
function Ranking({ x, clan }: { x: Exam; clan: (id: number | null) => Clan | null }) {
  return <div className="space-y-1">{x.n.map((n) => { const ok = n.place! <= x.slots; return (
    <div key={n.id} className={`flex items-center gap-3 rounded-lg border px-2 py-1.5 text-sm ${ok ? "border-amber-700 bg-amber-950/30" : "border-stone-800"}`}><b className={`w-6 text-center tabular-nums ${ok ? "text-amber-300" : "text-stone-500"}`}>{n.place}º</b><Avatar r={{ ...n, is_kage: false, role: "ninja", rank: 1, age: n.age ?? 18, tier: n.tier ?? 0 }} clan={clan(n.clan_id)} size={30} />
      <span className="min-w-0 flex-1"><b className="block truncate">{n.name}</b>{ok && <span className="rounded bg-amber-500 px-1.5 text-[10px] font-black text-stone-950">JOUNIN</span>}</span><span className="text-right text-xs tabular-nums text-stone-400">tática {n.p1} · {n.wins} vitória{n.wins === 1 ? "" : "s"} · <b className="text-stone-200">{n.total}</b></span></div>); })}</div>;
}
function Fight({ d, x, t, clan }: { d: D; x: Exam; t: number; clan: (id: number | null) => Clan | null }) {
  const a = who(x, d.a), b = who(x, d.b), len = d.e - d.s, done = d.w !== undefined && t >= len, hot = d.h.filter((h) => h[0] <= t).pop();
  return <div><FightScene a={[a]} b={[b]} h={d.h} t={t} end={len} win={done ? (d.w === d.a ? 1 : 2) : null} clanOf={clan} place="patio" />
    <div className="mt-2 flex justify-between text-sm"><b>{a.name}</b><span className="text-xs text-stone-400">{d.r}</span><b>{b.name}</b></div>
    <p className="min-h-5 text-xs text-stone-300">{done ? <b className="text-amber-200">{who(x, d.w!).name} venceu!</b> : hot ? <><b>{hot[1] === 1 ? a.name : b.name}</b>: {hot[5]}! <span className="text-red-300">−{hot[2]}</span></> : t < 0 ? `começa em ${mmss(-t)}` : "Os dois se encaram…"}</p></div>;
}
function Live({ x, clock, clan, watch }: { x: Exam; clock: number; clan: (id: number | null) => Clan | null; watch: (d: D) => void }) {
  const t0 = ms(x.starts_at), t = (clock - t0) / 1000, cur = x.duels.find((d) => t < d.e + 5) ?? null, len = (ms(x.ends_at) - t0) / 1000, wins = (id: number) => x.duels.filter((d) => d.w === id && t >= d.e).length;
  const cues = useMemo<Cue[]>(() => x.duels.flatMap((d) => [{ at: t0 + d.s * 1000, play: sfx.gong }, ...d.h.map((h) => ({ at: t0 + (d.s + h[0]) * 1000, play: () => sfxMove(h[5]) })), { at: t0 + d.e * 1000, play: sfx.win }]), [x]); // eslint-disable-line
  useCues(cues, clock);
  return (
    <section className="panel space-y-3 border-red-900">
      <div className="flex flex-wrap items-center gap-2"><span className="kv-pulse rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">ao vivo</span><b className="text-lg">{t < x.test ? "Prova tática" : "Lutas"}</b><span className="ml-auto text-xs tabular-nums text-stone-400">termina em {mmss(len - t)} · {x.slots} {x.slots === 1 ? "vaga" : "vagas"}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600 transition-all" style={{ width: `${Math.min(100, (t / len) * 100)}%` }} /></div>
      {t < x.test || !cur ? <div className="rounded-xl border border-stone-800 bg-[#1d3b2f] p-4 text-center text-emerald-50"><div className="font-ninja text-lg">{t < x.test ? "Infiltre, leia o mapa e volte sem ser visto" : "Os jurados estão somando os pontos"}</div><p className="text-xs text-emerald-100/70">Conta a inteligência, a velocidade e o chakra: vale 40% da nota.</p></div>
        : <div className="mx-auto max-w-3xl"><Fight d={cur} x={x} t={t - cur.s} clan={clan} /></div>}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0"><h3 className={h3}>Na disputa</h3><div className="space-y-1">{[...x.n].sort((a, b) => wins(b.id) - wins(a.id) || (b.p1 ?? 0) - (a.p1 ?? 0)).map((n) => <div key={n.id} className="flex items-center gap-2 text-xs"><Avatar r={{ ...n, is_kage: false, role: "ninja", rank: 1, age: n.age ?? 18, tier: n.tier ?? 0 }} clan={clan(n.clan_id)} size={26} /><b className="min-w-0 flex-1 truncate">{n.name}</b><span className="text-stone-400">{n.p1 === undefined ? "em prova…" : `tática ${n.p1} · ${wins(n.id)}v`}</span></div>)}</div></div>
        <div className="min-w-0"><h3 className={h3}>Lutas</h3>{!x.duels.length && <p className="text-xs text-stone-500">As duplas saem depois da prova tática.</p>}<div className="space-y-1">{x.duels.map((d) => <Line key={d.i} d={d} x={x} onClick={() => watch(d)} />)}</div></div>
      </div>
    </section>);
}
function Replay({ d, x, at, clock, clan, onClose }: { d: D; x: Exam; at: number; clock: number; clan: (id: number | null) => Clan | null; onClose: () => void }) {
  const [from, setFrom] = useState(at), k = 22 / (d.e - d.s), r = useMemo<D>(() => ({ ...d, s: 0, e: 22, h: d.h.map((h) => [h[0] * k, h[1], h[2], h[3], h[4], h[5]]) }), [d, k]);
  const cues = useMemo<Cue[]>(() => [...r.h.map((h) => ({ at: from + h[0] * 1000, play: () => sfxMove(h[5]) })), { at: from + 22000, play: sfx.win }], [r, from]);
  useCues(cues, clock);
  return <Modal open wide onClose={onClose} title="Replay da luta"><Fight d={r} x={x} t={(clock - from) / 1000} clan={clan} /><button className="btn-ghost btn-sm mt-3 w-full" onClick={() => setFrom(clock)}>Ver de novo</button></Modal>;
}
