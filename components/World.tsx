"use client";
import { useState } from "react";
import Link from "next/link";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Avatar, Item, NinjaPicker } from "./ui";
import { COUNTRY_NAME, REGION_KIND, type GameState } from "@/lib/kv";

export type MapRegion = {
  id: number; x: number; y: number; country: string; kind: string; name: string; owner_alliance: number | null; alliance_tag: string | null;
  village: { id: string; name: string; kage: string; torre: number; prestige: number; status: string; alliance: string | null; ally: boolean; friend: boolean; protected: boolean; traitor: boolean } | null;
};
export type Visit = {
  id: string; name: string; country: string; kage: string; status: string; prestige: number; approval: number; titles: string[]; torre: number;
  alliance: { id: number; name: string; tag: string } | null; traitor: boolean; created_at: string; buildings: Record<string, number>; population: number;
  residents: { id: number; name: string; sex: "M" | "F"; age: number; clan_id: number | null; kekkei: string | null; power: number; image: string | null; is_legend: boolean; is_kage: boolean; single: boolean; role: string }[];
};

const DANGER = ["", "Baixo", "Médio", "Alto", "Mortal"];

export function ExpeditionForm({ s, region, onDone }: { s: GameState; region: { id: number; kind: string; name: string }; onDone?: () => void }) {
  const { act, now } = useGame();
  const [team, setTeam] = useState<number[]>([]);
  const [hours, setHours] = useState(8);
  const d = s.defs.regions[region.kind] ?? s.defs.regions.campo;
  const torre = s.buildings.torre?.level ?? 1;
  if (torre < 3) return <p className="text-sm text-stone-500">Expedições abrem com a Torre do Kage nível 3.</p>;
  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-stone-900 p-2 text-xs text-stone-300">
        <div><b>{d.name}</b> · perigo {DANGER[d.danger]} · {d.peril}</div>
        <div className="mt-1 flex flex-wrap gap-2">Pode trazer: {d.loot.map((l) => <Item key={l} k={l} bare s={s} />)}</div>
        <div className="mt-1 text-stone-500">Inteligência acha o caminho, velocidade foge do perigo e ataque vence brigas. Mais horas = mais espólios e mais risco. Às vezes acham refugiados (personagens do anime) e pistas de lendários.</div>
      </div>
      <div className="flex gap-1">{[2, 8, 24].map((h) => <button key={h} onClick={() => setHours(h)} className={`flex-1 rounded-lg border py-1.5 text-sm ${hours === h ? "border-red-500 bg-red-950/40" : "border-stone-700"}`}>{h}h</button>)}</div>
      <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={4} minAge={14} />
      <button className="btn w-full" disabled={!team.length} onClick={async () => {
        const r = await act("kv_expedition", { p_region: region.id, p_ninjas: team, p_hours: hours }, `Expedição partiu para ${region.name}.`);
        if (r !== null) { setTeam([]); onDone?.(); }
      }}><Icon name="expedicao" size={16} />Enviar expedição ({team.length}/4)</button>
    </div>
  );
}

export function VillageCard({ v, s, onAction }: { v: Visit; s: GameState; onAction?: () => void }) {
  const { act } = useGame();
  const mine = v.id === s.village.id;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  return (
    <div className="space-y-3">
      <div className="text-sm text-stone-300">
        <div>Kage: <b>{v.kage}</b> · {COUNTRY_NAME[v.country]} · Torre {v.torre} · {v.population} moradores · aprovação {v.approval}%</div>
        <div>Prestígio {v.prestige}{v.alliance ? ` · Aliança [${v.alliance.tag}] ${v.alliance.name}` : ""}{v.traitor ? " · " : ""}{v.traitor && <span className="text-red-400">Traidora (quebrou pacto)</span>}</div>
        {v.titles?.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{v.titles.map((t) => <span key={t} className="rounded bg-amber-950 px-1.5 text-[10px] text-amber-300">{t}</span>)}</div>}
      </div>
      {!mine && (
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost btn-sm" onClick={() => act("kv_friend_request", { p_target: v.id }, "Pedido de amizade enviado.").then(onAction)}>Pedir amizade</button>
          <button className="btn-ghost btn-sm" onClick={() => act("kv_treaty_propose", { p_target: v.id }, "Pacto de não agressão proposto.").then(onAction)}>Propor pacto</button>
          <Link href={`/guerra/?alvo=${v.id}`} className="btn-ghost btn-sm text-red-300">Atacar</Link>
          <Link href={`/diplomacia/?vila=${v.id}`} className="btn-ghost btn-sm">Rota / casamento</Link>
        </div>
      )}
      <div className="grid gap-1.5 sm:grid-cols-2">
        {v.residents.slice(0, 30).map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-lg border border-stone-800 p-1.5 text-xs">
            <Avatar r={{ ...r, sex: r.sex }} clan={clan(r.clan_id)} size={28} country={v.country} />
            <div className="min-w-0 flex-1"><div className={`truncate font-semibold ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</div>
              <div className="text-[10px] text-stone-500">{r.age}a · {r.is_kage ? "Kage" : r.role === "ninja" ? "ninja" : "civil"}{r.single && r.age >= 16 ? " · solteiro(a)" : ""}</div></div>
            <span className="text-stone-400"><Icon name="sword" size={11} />{r.power}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function regionStyle(g: MapRegion, myVillage: string) {
  if (g.village) {
    if (g.village.id === myVillage) return { bg: "#dc2626", ring: "#fde047" };
    if (g.village.ally) return { bg: "#2563eb", ring: "#93c5fd" };
    if (g.village.friend) return { bg: "#059669", ring: "#6ee7b7" };
    return { bg: "#7f1d1d", ring: "#f87171" };
  }
  return { bg: REGION_KIND[g.kind]?.color ?? "#444", ring: null };
}
