"use client";
import { useState } from "react";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { useRpc } from "@/components/useRpc";
import { Tabs } from "@/components/ui";
import { VillageCrest, flagColor } from "@/components/VillageCrest";
import { COUNTRY_NAME, KAGE_TITLES, until, type Flag } from "@/lib/kv";

type R = {
  season: { id: number; ends_at: string; podium: unknown } | null;
  villages: { id: string; name: string; kage: string; prestige: number; torre: number; country: string; titles: string[]; alliance: string | null; pop: number; legends: number; flag?: Flag }[];
  alliances: { id: number; name: string; tag: string; territories: number; members: number; prestige: number }[];
  lineages: { clan: string; color: string; village: string; n: number; avg: number }[];
};

export default function Ranking() {
  const { state } = useGame();
  const now = useNow();
  const { data } = useRpc<R>("kv_ranking");
  const [tab, setTab] = useState<"vilas" | "aliancas" | "linhagens">("vilas");
  const fv = useSearch(data?.villages ?? [], [], (v) => [v, { name: v.kage }], { hint: "Pesquisar vila ou Kage…" });
  if (!data) return <p className="text-stone-500">Carregando…</p>;
  const me = state!.village.id;
  return (
    <div>
      <h1 className="h1">Ranking</h1>
      <p className="sub">Prestígio vem de missões, exames, guerras, lendários e conquistas. {data.season ? <>Temporada {data.season.id} acaba em <b>{until(data.season.ends_at, now)}</b>: as 3 primeiras vilas ganham títulos eternos e o prestígio de todos zera.</> : null}</p>
      <Tabs value={tab} onChange={setTab} items={[["vilas", "Vilas"], ["aliancas", "Alianças"], ["linhagens", "Linhagens mais fortes"]]} />
      {tab === "vilas" && (
        <div className="space-y-1.5">
          {fv.box}{fv.shown.map((v) => { const i = data.villages.indexOf(v); return (
            <div key={v.id} className={`flex items-center gap-3 rounded-xl border p-2.5 text-sm ${v.id === me ? "border-red-600 bg-red-950/30" : "border-stone-800 bg-stone-900/50"}`}>
              <span className={`w-7 text-center text-lg font-black ${i === 0 ? "text-amber-300" : i === 1 ? "text-stone-300" : i === 2 ? "text-orange-400" : "text-stone-600"}`}>{i + 1}</span>
              <VillageCrest flag={v.flag ?? { id: v.id }} size={38} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold"><span style={{ color: flagColor(v.flag ?? { id: v.id }) }}>{v.name}</span> {v.alliance && <span className="text-xs text-sky-300">[{v.alliance}]</span>}</div>
                <div className="text-[11px] text-stone-500">Kage {v.kage} · {COUNTRY_NAME[v.country]} · {KAGE_TITLES[v.torre]} · {v.pop} moradores{v.legends ? ` · ${v.legends} lendário(s)` : ""}</div>
                {v.titles?.length > 0 && <div className="mt-0.5 flex flex-wrap gap-1">{v.titles.map((t) => <span key={t} className="rounded bg-amber-950 px-1.5 text-[10px] text-amber-300">{t}</span>)}</div>}
              </div>
              <span className="text-lg font-bold tabular-nums text-amber-200">{v.prestige}</span>
            </div>
          ); })}
        </div>
      )}
      {tab === "aliancas" && (
        <div className="space-y-1.5">
          {data.alliances.length === 0 && <p className="text-sm text-stone-500">Nenhuma aliança ainda.</p>}
          {data.alliances.map((a, i) => (
            <div key={a.id} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 text-sm">
              <span className="w-7 text-center text-lg font-black text-stone-500">{i + 1}</span>
              <div className="flex-1"><b>[{a.tag}] {a.name}</b><div className="text-[11px] text-stone-500">{a.members} vila(s) · {a.prestige} prestígio somado</div></div>
              <span className="text-right"><b className="text-lg">{a.territories}</b><div className="text-[10px] text-stone-500">territórios</div></span>
            </div>
          ))}
        </div>
      )}
      {tab === "linhagens" && (
        <div className="space-y-1.5">
          {data.lineages.map((l, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 text-sm">
              <span className="w-7 text-center font-black text-stone-500">{i + 1}</span>
              <span className="rounded px-1.5 py-0.5 text-xs font-semibold" style={{ background: l.color + "22", color: l.color }}>{l.clan}</span>
              <span className="flex-1">{l.village} <span className="text-xs text-stone-500">· {l.n} membros</span></span>
              <span className="text-xs text-stone-400">poder médio <b className="text-stone-100">{l.avg}</b></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
