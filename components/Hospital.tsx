"use client";
// Hospital: feridos em recuperação, cura na hora com pergaminhos e os ninjas médicos de plantão.
import Link from "next/link";
import { useState } from "react";
import { useSearch } from "./Finder";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { useRpc } from "./useRpc";
import { SeloArte } from "./Poderes";
import { Avatar, Bar } from "./ui";
import { inDays, rankName, until, type Resident } from "@/lib/kv";
import { SELO_CONTROLE, SELO_COR, controle, seloCheio, seloDias, seloEnche } from "@/lib/poderes";
import { sfx } from "@/lib/sfx";
import { workLevel } from "@/lib/work";

type Data = { level: number; slots: number; rate: number; fonte: number; patients: { id: number; eta: string; cost: number }[]; medics: { id: number; ninja: boolean; eff: number; lv: number; off: boolean }[]; options: { id: number; eff: number }[] };
// o chakra guardado na testa de quem está de plantão
function SeloPlantao({ r, now }: { r: Resident; now: number }) {
  const c = r.selo?.c ?? 0, cheio = seloCheio(r);
  return <span data-selo-plantao={Math.floor(c)} className="flex basis-full items-center gap-2 border-t border-emerald-900/60 pt-1.5 text-[11px] text-stone-400"><SeloArte c={c} size={16} id={`h${r.id}`} />
    {cheio ? <b style={{ color: SELO_COR }}>Selo Byakugou cheio: cura em dobro</b> : seloEnche(r, now) ? <><span className="min-w-12 flex-1"><Bar value={c} color="#a855f7" /></span><span className="shrink-0">Selo Byakugou {Math.floor(c)}% · {inDays(seloDias(r))}</span></> : <span>{c > 0 ? `Selo Byakugou parado em ${Math.floor(c)}%` : `Selo Byakugou: controle ${Math.floor(controle(r))} de ${SELO_CONTROLE}`}</span>}</span>;
}
const n2 = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");

export function HospitalPanel() {
  const { state, act } = useGame(), now = useNow(), s = state!;
  const hurt = s.residents.filter((r) => r.status === "morador" && r.injured_until && new Date(r.injured_until).getTime() > now);
  const { data, reload } = useRpc<Data>("kv_hospital");
  const [pick, setPick] = useState(false);
  const fo = useSearch(data?.options ?? [], s.clans, (o) => s.residents.find((r) => r.id === o.id) ?? { name: "" });
  if (!data) return <p className="py-6 text-center text-sm text-stone-500">Abrindo o hospital…</p>;
  const by = (id: number) => s.residents.find((r) => r.id === id), clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null, sc = s.village.scrolls;
  const patients = data.patients.filter((p) => by(p.id) && new Date(p.eta).getTime() > now), all = patients.reduce((a, p) => a + p.cost, 0), nin = data.medics.filter((m) => m.ninja), civ = data.medics.filter((m) => !m.ninja);
  const heal = async (id: number | null, name: string, cost: number) => {
    if (id === null && !confirm(`Curar ${patients.length} feridos agora por ${cost} pergaminhos?`)) return;
    if (await act("kv_heal", { p_id: id }, id === null ? "Todos os feridos foram curados!" : `${name} está de pé de novo!`) !== null) { sfx.heal(); reload(); } };
  const inTeam = (id: number) => s.teams.find((t) => t.leader_id === id || t.member_ids.includes(id));
  if (!data.level) return <div className="space-y-3 text-sm"><p className="text-stone-300">A vila ainda não tem hospital. Os feridos se recuperam em casa, bem devagar.</p>
    {hurt.length > 0 && <ul className="space-y-1">{hurt.map((r) => <li key={r.id} className="flex justify-between rounded-lg border border-stone-800 px-3 py-2"><b>{r.name}</b><span className="text-stone-400">melhora em {until(r.injured_until, now)}</span></li>)}</ul>}
    <Link href="/construcoes/" className="btn inline-block">Construir o hospital</Link></div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-stone-900 p-2 text-stone-400">Ritmo da cura<b className="block text-lg text-emerald-300">{n2(data.rate)}×</b></div>
        <div className="rounded-lg bg-stone-900 p-2 text-stone-400">Ninjas médicos<b className="block text-lg text-stone-100">{nin.length}/{data.slots}</b></div>
        <div className="rounded-lg bg-stone-900 p-2 text-stone-400">Pergaminhos<b className="block text-lg text-orange-300">{sc}</b></div>
      </div>

      <section><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Em recuperação ({patients.length})</h3>
        {patients.length > 1 && <button className="btn-scroll" disabled={sc < all} title={sc < all ? `Você tem ${sc} pergaminho(s)` : ""} onClick={() => heal(null, "", all)}><Icon name="convocar" size={14} />Curar todos · {all}</button>}</div>
        {patients.length === 0 ? <p className="rounded-xl border border-dashed border-stone-700 p-4 text-center text-sm text-stone-500">Nenhum ferido. Camas vazias, vila tranquila.</p>
          : <div className="space-y-1.5">{patients.map((p) => { const r = by(p.id)!; return (
            <div key={p.id} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5"><Avatar r={r} clan={clan(r.clan_id)} size={40} />
              <div className="min-w-0 flex-1 text-sm"><b className="block truncate">{r.name}</b><span className="text-xs text-stone-400">fica bom em {until(p.eta, now)}</span></div>
              <button className="btn-scroll" disabled={sc < p.cost} title={sc < p.cost ? `Você tem ${sc} pergaminho(s)` : "Usa pergaminhos de convocação"} onClick={() => heal(p.id, r.name, p.cost)}><Icon name="convocar" size={14} />Curar · {p.cost}</button></div>); })}</div>}</section>

      <section><div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Equipe do hospital</h3>
        <button className="btn btn-sm" disabled={!pick && nin.length >= data.slots} onClick={() => setPick(!pick)}>{pick ? "Fechar lista" : nin.length >= data.slots ? "Vagas cheias" : "Escalar ninja médico"}</button></div>
        <p className="mb-2 text-xs text-stone-500">Ninja médico fica de plantão, sem sair em missões, e cura muito mais que um médico civil. Vale a inteligência e o chakra; quem sabe jutsu de cura rende 50% a mais. São 2 vagas por nível do hospital. Quem tem {SELO_CONTROLE} de controle de chakra (média de inteligência e chakra) guarda chakra na testa durante o plantão, até formar o <Link href="/poderes/" className="underline">Selo Byakugou</Link>.</p>
        {pick && <div className="mb-3 rounded-xl border border-stone-800 p-2">{fo.box}<div className="max-h-64 space-y-1.5 overflow-y-auto">{data.options.length === 0 && <p className="text-sm text-stone-500">Nenhum ninja formado disponível.</p>}{fo.shown.map((o) => { const r = by(o.id); if (!r) return null; const t = inTeam(r.id), no = t ? `está na ${t.name}` : r.busy_until && new Date(r.busy_until).getTime() > now ? "fora da vila" : r.injured_until && new Date(r.injured_until).getTime() > now ? "ferido" : null; return (
          <button key={o.id} disabled={!!no} onClick={async () => { if (await act("kv_medic_set", { p_id: r.id, p_on: true }, `${r.name} assumiu o plantão.`) !== null) { setPick(false); reload(); } }} className="flex w-full items-center gap-2.5 rounded-lg border border-stone-800 p-2 text-left text-sm hover:bg-stone-800 disabled:opacity-40"><Avatar r={r} clan={clan(r.clan_id)} size={32} /><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="text-[11px] text-stone-500">{rankName(r.rank)} · INT {r.intel} · CHK {r.chakra}{no ? ` · ${no}` : ""}</span></span><b className="text-xs text-emerald-300">+{Math.round(o.eff * 100)}%</b></button>); })}</div></div>}
        <div className="space-y-1.5">{[...nin, ...civ].map((m) => { const r = by(m.id); return r && (
          <div key={m.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border p-2 text-sm ${m.ninja ? "border-emerald-800 bg-emerald-950/30" : "border-stone-800"} ${m.off ? "opacity-50" : ""}`}><Avatar r={r} clan={clan(r.clan_id)} size={36} /><div className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="text-[11px] text-stone-400">{m.ninja ? "Ninja médico" : "Médico"} · nível {workLevel(r, m.ninja ? "medico_ninja" : "medico")}{m.off ? " · ferido" : ""}</span></div>
            <b className="text-xs text-emerald-300">+{Math.round(m.eff * 100)}%</b>{m.ninja && <button className="text-xs text-stone-500 hover:text-red-300" onClick={async () => { if (await act("kv_medic_set", { p_id: r.id, p_on: false }, `${r.name} saiu do plantão.`) !== null) reload(); }}>dispensar</button>}{m.ninja && <SeloPlantao r={r} now={now} />}</div>); })}
          {data.medics.length === 0 && <p className="text-sm text-stone-500">Ninguém trabalha aqui ainda.</p>}</div>
        {civ.length > 4 && <p className="mt-2 text-[11px] text-amber-300">Só os 4 melhores médicos civis contam ao mesmo tempo.</p>}</section>
    </div>);
}
