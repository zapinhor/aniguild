"use client";
// Ranking de dano de um raid: % por vila e, ao tocar, o dano de cada ninja dela.
import { useState } from "react";
import { useGame } from "./Game";
import { VillageCrest, flagColor } from "./VillageCrest";
import { NomeVila } from "./Selo";
import { Avatar, Modal } from "./ui";
import { useRpc } from "./useRpc";
import { fmt, rankName, type Resident } from "@/lib/kv";
import type { RaidLado } from "@/lib/guerra";

type Lado = Pick<RaidLado, "id" | "name" | "crest" | "color" | "dmg"> & { n?: number };
type Quem = Pick<Resident, "id" | "name" | "sex" | "age" | "rank" | "clan_id" | "kekkei" | "image" | "look" | "tier" | "is_legend" | "role"> & { dmg: number; st: string; fate: string | null };
const pct = (d: number, t: number) => ((100 * d) / Math.max(1, t)).toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function RankRaid({ raid, sides, hp0, luta }: { raid: number; sides: Lado[]; hp0: number; luta?: boolean }) {
  const s = useGame().state!, [ver, setVer] = useState<Lado | null>(null), l = [...sides].sort((a, b) => b.dmg - a.dmg), top = Math.max(1, l[0]?.dmg ?? 1), total = Math.max(hp0, l.reduce((a, x) => a + x.dmg, 0));
  if (!l.length) return <p className="text-sm text-stone-500">Nenhuma vila entrou ainda.</p>;
  return <><ol className="space-y-1" data-rank-raid>{l.map((x, i) => { const c = flagColor(x), eu = x.id === s.village.id; return <li key={x.id}>
    <button data-vila-raid={x.id} onClick={() => setVer(x)} className={`relative flex w-full items-center gap-2 overflow-hidden rounded-lg border p-1.5 text-left text-xs hover:brightness-125 ${eu ? "border-orange-600" : "border-stone-800"}`}>
      <span className="absolute inset-y-0 left-0 transition-all duration-700" style={{ width: `${(x.dmg / top) * 100}%`, background: c + "2e" }} />
      <b className="relative w-4 text-center text-stone-500">{i + 1}</b><span className="relative"><VillageCrest flag={x} name={x.name} size={22} /></span><b className="relative flex min-w-0 flex-1" translate="no"><NomeVila name={x.name} id={x.id} /></b>
      {luta && x.n !== undefined && <span className="relative text-[10px] text-stone-400">{x.n ? `${x.n} em pé` : "todos caíram"}</span>}<b className="relative w-12 text-right text-sm tabular-nums text-orange-300">{pct(x.dmg, total)}%</b></button></li>; })}</ol>
    <p className="mt-1.5 text-[11px] text-stone-500">Toque em uma vila para ver o dano de cada ninja.</p>
    {ver && <Quem raid={raid} v={ver} onClose={() => setVer(null)} />}</>;
}

function Quem({ raid, v, onClose }: { raid: number; v: Lado; onClose: () => void }) {
  const s = useGame().state!, { data } = useRpc<Quem[]>("kv_raid_who", { p_raid: raid, p_village: v.id }, 20000), top = Math.max(1, data?.[0]?.dmg ?? 1), tot = Math.max(1, (data ?? []).reduce((a, x) => a + x.dmg, 0));
  return <Modal open onClose={onClose} title={`Dano de ${v.name}`}>{!data ? <p className="text-sm text-stone-500">Contando os golpes…</p> : <ol className="space-y-1" data-dano-ninjas>{data.map((x, i) => { const clan = s.clans.find((c) => c.id === x.clan_id) ?? null; return <li key={x.id} className="relative flex items-center gap-2 overflow-hidden rounded-lg border border-stone-800 p-1.5 text-xs">
    <span className="absolute inset-y-0 left-0 bg-orange-500/15" style={{ width: `${(x.dmg / top) * 100}%` }} /><b className="relative w-5 text-center text-stone-500">{i + 1}</b><span className="relative"><Avatar r={{ ...x, is_kage: false }} clan={clan} size={32} /></span>
    <span className="relative min-w-0 flex-1"><b className="block truncate" translate="no">{x.name}</b><span className="text-[11px] text-stone-400">{x.rank != null ? rankName(x.rank) : ""}{x.fate === "morto" ? <span className="text-red-400"> · morreu na luta</span> : x.st === "caiu" ? <span className="text-amber-300"> · caiu</span> : null}</span></span>
    <span className="relative text-right"><b className="block text-sm tabular-nums text-orange-300">{fmt(x.dmg)}</b><span className="text-[10px] tabular-nums text-stone-400">{pct(x.dmg, tot)}% da vila</span></span></li>; })}</ol>}</Modal>;
}
