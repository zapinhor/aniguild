"use client";
// Provas Jounin: a interna (a cada 2 dias) e a externa, contra as outras vilas (a cada 3 dias), e os 3 caçadores ANBU escolhidos pelo Kage.
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { InternalExam } from "@/components/InternalExam";
import { JoninExterno } from "@/components/JoninExterno";
import { PremioExterno } from "@/components/PremioExterno";
import { Attrs, Avatar, Modal, Tabs, TierTag } from "@/components/ui";
import { facultyIds, rankName, type Clan } from "@/lib/kv";

const ms = (x: string) => new Date(x).getTime();

export default function Jounin() {
  const { state, act } = useGame(), now = useNow(), s = state!, [pick, setPick] = useState(false), [aba, setAba] = useState<"interna" | "externa">(s.jonin_ext?.live ? "externa" : "interna");
  const clan = (id: number | null): Clan | null => s.clans.find((c) => c.id === id) ?? null;
  const living = s.residents.filter((r) => r.status === "morador" && r.role === "ninja");
  const anbu = living.filter((r) => r.anbu), able = living.filter((r) => r.rank >= 2 && !r.is_kage && !r.anbu).sort((a, b) => b.power - a.power);
  const staff = new Set(facultyIds(s.village));

  return (
    <div className="space-y-4">
      <div><h1 className="h1">Prova Jounin e ANBU</h1><p className="sub !mb-0">Todo chunin pode virar jounin em duas provas. A <b>interna</b> é só da sua vila: você começa quando quiser, a cada 2 dias, e até <b>{s.jonin_slots ?? 5}</b> passam. A <b>externa</b> junta chunins de todas as vilas, a cada 3 dias às 20h (horário de Brasília), e os <b>{s.config.jonin_ext_slots ?? 10} melhores</b> passam e ainda melhoram os genes e o treino. Nas duas há prova tática e 3 rodadas de lutas: o mais forte leva vantagem, mas pode perder. Ninguém morre.</p></div>

      <Tabs value={aba} onChange={setAba} items={[["interna", "Interna, na sua vila"], ["externa", "Externa, com bônus de genes"]]} />
      {aba === "interna" ? <><PremioExterno kind="jonin" interno irPara={() => setAba("externa")} /><InternalExam key="i" kind="jonin" /></> : <JoninExterno key="e" />}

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
    </div>
  );
}

const Mask = ({ className }: { className?: string }) => <svg viewBox="0 0 60 66" className={className} aria-hidden="true"><path d="M8 20 L4 2 L22 12 Q30 9 38 12 L56 2 L52 20 Q56 42 30 64 Q4 42 8 20Z" fill="#f8fafc" stroke="#475569" strokeWidth="2" /><path d="M15 29 Q22 24 27 32 Q20 36 15 29Z M45 29 Q38 24 33 32 Q40 36 45 29Z" fill="#0f172a" /><path d="M30 12 V24 M12 40 L22 43 M48 40 L38 43 M24 52 Q30 56 36 52" stroke="#dc2626" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>;
