"use client";
// Prova Jounin externa: chunins de todas as vilas, a cada 3 dias às 20h. O jogador inscreve até 5; a prova roda sozinha no servidor.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFinder } from "./Finder";
import { useGame } from "./Game";
import { PremioExterno } from "./PremioExterno";
import { Icon } from "./Icon";
import { Line, Live, Ranking, Replay, type D, type Exam, type N } from "./InternalExam";
import { Avatar } from "./ui";
import { useRpc } from "./useRpc";
import { age, hm, until, type Clan, type Resident } from "@/lib/kv";

type Data = { now: string; max: number; slots: number; next_at: string | null; mine: number[]; entries: N[]; exam: Exam | null };
const ms = (x: string) => new Date(x).getTime();

export function JoninExterno() {
  const { state, act, refresh } = useGame(), s = state!, soon = !!s.jonin_ext && (s.jonin_ext.live || ms(s.jonin_ext.starts_at) - Date.now() < 90000);
  const { data, reload } = useRpc<Data>("kv_jonin_ext_view", undefined, soon ? 5000 : 0);
  const off = useRef(0); useMemo(() => { if (data) off.current = off.current ? Math.max(off.current, ms(data.now) - Date.now()) : ms(data.now) - Date.now(); }, [data]);
  const [clock, setClock] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setClock(Date.now() + off.current), 500); return () => clearInterval(t); }, []);
  const [sel, setSel] = useState<number[] | null>(null), [play, setPlay] = useState<{ d: D; at: number } | null>(null), [busy, setBusy] = useState(false);
  const clan = (id: number | null): Clan | null => s.clans.find((c) => c.id === id) ?? null;
  const able = s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank === 1 && !r.is_kage).sort((a, b) => b.power - a.power), f = useFinder(able, s.clans, "Mais fortes primeiro");
  const e = data?.exam ?? null, live = !!e && !e.over, over = useRef(live);
  useEffect(() => { if (over.current && !live) refresh(); over.current = live; }, [live]); // eslint-disable-line
  if (!data) return <p className="panel text-sm text-stone-500">Chamando os jurados…</p>;
  const ids = new Set(able.map((r) => r.id)), chosen = (sel ?? data.mine).filter((id) => ids.has(id)), on = new Set(chosen), mudou = sel !== null && (chosen.length !== data.mine.length || chosen.some((x) => !data.mine.includes(x)));
  // só entra quem estiver na vila na hora marcada
  const tarde = (r: Resident) => (!data.next_at ? null : r.busy_until && ms(r.busy_until) > ms(data.next_at) ? "só volta depois da prova" : r.injured_until && ms(r.injured_until) > ms(data.next_at) ? "ainda ferido na hora" : null);
  const vilas = [...new Set(data.entries.map((n) => n.vname!))];
  return (
    <>
      {live && e && <Live x={e} clock={clock} clan={clan} watch={(d) => setPlay({ d, at: clock })} />}
      {!live && <PremioExterno kind="jonin" />}
      {!live && data.next_at && <section className="panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Inscrições abertas</h2><span className="text-sm text-amber-200"><Icon name="clock" size={14} className="mr-1 inline" />{hm(data.next_at)}, em {until(data.next_at, clock)}</span></div>
        <p className="text-xs text-stone-400">Cada vila manda até <b>{data.max} chunins</b>. Os {data.slots} melhores no geral viram jounin, com +6 a +16 em cada atributo, conforme a pontuação. Só vilas de jogadores participam. Se entrarem poucos chunins, todos os que couberem nas vagas passam. Com menos de 2 chunins prontos, a prova passa para a próxima data. Quem estiver em missão ou ferido na hora fica de fora.</p>
        {!able.length ? <p className="text-sm text-stone-400">Sua vila ainda não tem chunins. Eles saem do Exame Chunin.</p> : <>
          {able.length > 12 && f.bar}
          <div className="max-h-[55vh] overflow-y-auto pr-1"><div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{f.shown.map((r) => { const is = on.has(r.id), t = tarde(r); return (
            <button key={r.id} data-candidato aria-pressed={is} disabled={!is && chosen.length >= data.max} onClick={() => setSel(is ? chosen.filter((x) => x !== r.id) : [...chosen, r.id])} className={`flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left text-xs ${is ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-50`}>
              <Avatar r={r} clan={clan(r.clan_id)} size={34} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-stone-500">{Math.floor(age(r))} anos · INT {r.intel} · poder {r.power}</span>{t && <span className="block text-amber-300">{t}</span>}</span></button>); })}</div>{f.more}</div>
          <button className="btn w-full" disabled={!mudou || busy} onClick={async () => { setBusy(true); const r = await act("kv_jonin_ext_enter", { p_ids: chosen }, chosen.length ? `${chosen.length} chunin${chosen.length > 1 ? "s inscritos" : " inscrito"} na Prova Jounin externa!` : "Inscrição cancelada."); setBusy(false); if (r !== null) { setSel(null); reload(); } }}>
            {!mudou ? (data.mine.length ? `${data.mine.length} de ${data.max} inscritos` : "Escolha quem vai representar a vila") : chosen.length ? `Inscrever ${chosen.length} de ${data.max}` : "Cancelar inscrição"}</button></>}
        {data.entries.length > 0 && <div className="border-t border-stone-800 pt-3"><h3 className="mb-2 text-sm font-bold">Quem já se inscreveu ({data.entries.length})</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{vilas.map((v) => <div key={v} className="min-w-0 rounded-lg border border-stone-800 bg-stone-950/60 p-2 text-xs"><b className="block truncate text-stone-300">{v}</b><div className="mt-1.5 space-y-1">{data.entries.filter((n) => n.vname === v).map((n) => <div key={n.id} className="flex items-center gap-2"><Avatar r={{ ...n, is_kage: false, role: "ninja", rank: 1, age: n.age ?? 18, tier: n.tier ?? 0 }} clan={clan(n.clan_id)} size={26} /><span className="min-w-0 flex-1 truncate">{n.name}</span><span className="tabular-nums text-stone-500">poder {n.power}</span></div>)}</div></div>)}</div></div>}
      </section>}
      {!live && e && <section className="panel space-y-2"><h2 className="font-bold">Última prova externa</h2><Ranking x={e} clan={clan} tag="JOUNIN" />
        <h3 className="pt-2 text-[10px] font-bold uppercase tracking-wider text-stone-500">Rever as lutas</h3><div className="grid max-h-[50vh] grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">{e.duels.map((d) => <Line key={d.i} d={d} x={e} onClick={() => setPlay({ d, at: clock })} />)}</div></section>}
      {play && e && <Replay key={play.d.i} d={play.d} x={e} at={play.at} clock={clock} clan={clan} onClose={() => setPlay(null)} />}
    </>
  );
}
