"use client";
import { CartaoVisitas } from "./ApoioArte";
import { useRpc } from "./useRpc";
import type { Cartao } from "@/lib/apoio";
import { openChat } from "@/lib/chat";
import { useState } from "react";
import Link from "next/link";
import { useSearch } from "./Finder";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Avatar, ClanTag, Item, Tabs, TierTag } from "./ui";
import { Titulo, VillageCrest, flagColor } from "./VillageCrest";
import { BUILD_LABEL, COUNTRY_NAME, JOB_LABEL, KAGE_TITLES, REGION_KIND, TIERS, happyColor, rankName, type Flag, type GameState, type KageLook } from "@/lib/kv";
import { FotoPerfil, fundoDe } from "./Cosmeticos";

export type MapRegion = {
  id: number; x: number; y: number; country: string; kind: string; name: string; owner_alliance: number | null; alliance_tag: string | null;
  village: { id: string; name: string; kage: string; torre: number; prestige: number; status: string; alliance: string | null; ally: boolean; friend: boolean; protected: boolean; traitor: boolean; flag?: Flag } | null;
};
export type Visit = { cartao?: boolean | null;
  id: string; name: string; country: string; kage: string; status: string; prestige: number; approval: number; titles: string[]; torre: number;
  alliance: { id: number; name: string; tag: string } | null; traitor: boolean; created_at: string; buildings: Record<string, number>; population: number;
  residents: { id: number; name: string; sex: "M" | "F"; age: number; clan_id: number | null; kekkei: string | null; power: number; image: string | null; look?: KageLook | null; is_legend: boolean; is_kage: boolean; single: boolean; role: string; job: string | null; rank: number; tier: number; char_id: number | null; generation: number }[];
  avatar?: string | null; monte?: import("@/lib/passe").Rosto5[] | null; happiness: number | null; missions_ok: number; teams: number; reserva?: boolean; flag?: Flag;
};

type Res = Visit["residents"][number];
const RESIDENT_ROLE = (r: Res) => r.is_kage ? "Kage" : r.age < 16 ? (r.role === "ninja" ? (r.rank < 0 ? "Estudante" : rankName(r.rank)) : "Criança") : r.role === "ninja" ? rankName(r.rank) : r.job ? JOB_LABEL[r.job] ?? r.job : "Desocupado";

// Visita a uma vila: resumo, moradores, quem trabalha em quê e os personagens do anime que moram lá
/** Cartão de visitas de quem apoia: abre junto com a visita. */
function CartaoDe({ id, vazio }: { id: string; vazio?: React.ReactNode }) { const s = useGame().state!, { data } = useRpc<Cartao | null>("kv_cartao", { p_village: id }); return data ? <CartaoVisitas c={data} clans={s.clans} vazio={vazio} /> : null; }
export function VillageCard({ v, s, onAction }: { v: Visit; s: GameState; onAction?: () => void }) {
  const { act } = useGame();
  const [tab, setTab] = useState<"resumo" | "moradores" | "trabalho" | "anime">("resumo");
  const mine = v.id === s.village.id;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const R = v.residents, anime = R.filter((r) => r.char_id), adults = R.filter((r) => r.age >= 16);
  const ninjas = R.filter((r) => r.role === "ninja" && r.rank >= 0), students = R.filter((r) => r.role === "ninja" && r.rank < 0);
  const workers = adults.filter((r) => r.role === "civil" && r.job), idle = adults.filter((r) => r.role === "civil" && !r.job && !r.is_kage);
  const group = (l: Res[], k: (r: Res) => string) => Object.entries(l.reduce<Record<string, Res[]>>((a, r) => { (a[k(r)] ??= []).push(r); return a; }, {})).sort((a, b) => b[1].length - a[1].length);
  const clans = group(R.filter((r) => r.clan_id), (r) => clan(r.clan_id)?.name ?? "?");
  const kage = R.find((r) => r.is_kage);
  const fr = useSearch(R, s.clans), hit = new Set(fr.shown.map((r) => r.id)), only = (l: Res[]) => l.filter((r) => hit.has(r.id)), scroll = "max-h-[60vh] overflow-y-auto pr-1";
  const Person = (r: Res) => (
    <div key={r.id} className={`flex items-center gap-2 rounded-lg border border-stone-800 p-1.5 text-xs ${r.tier === 5 ? "kv-god-card" : ""}`}>
      <Avatar r={r} clan={clan(r.clan_id)} size={30} country={v.country} />
      <div className="min-w-0 flex-1"><div className={`truncate font-semibold ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</div>
        <div className="truncate text-[10px] text-stone-500">{r.age}a · {RESIDENT_ROLE(r)}{r.single && r.age >= 16 ? " · solteir" + (r.sex === "F" ? "a" : "o") : ""}</div></div>
      <span className="flex items-center gap-1 text-stone-400"><Icon name="sword" size={11} />{r.power}</span>
    </div>);
  const Stat = ({ l, x, c }: { l: string; x: React.ReactNode; c?: string }) => <div className="rounded-lg bg-stone-900 p-2 text-center"><div className="text-lg font-black tabular-nums" style={{ color: c }}>{x}</div><div className="text-[10px] text-stone-500">{l}</div></div>;
  return (
    <div className="space-y-3">
      {v.cartao && <CartaoDe id={v.id} vazio={kage && <Avatar r={kage} clan={clan(kage.clan_id)} size={100} country={v.country} />} />}
      <div className={`flex items-center gap-3 text-sm text-stone-300 ${v.flag?.cos?.f || v.flag?.cos?.fu ? "rounded-xl border border-stone-700 p-2.5" : ""}`} style={fundoDe(v.flag?.cos)}>
        {!v.cartao && v.flag && <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border-2 bg-stone-950" style={{ borderColor: flagColor(v.flag) }}><VillageCrest flag={v.flag} size={44} name={v.name} /></span>}
        {!v.cartao && (v.avatar || kage) && <FotoPerfil src={v.avatar} cos={v.flag?.cos} size={56} mini className="mx-1" vazio={kage && <span className="grid h-full w-full place-items-center"><Avatar r={kage} clan={clan(kage.clan_id)} size={44} country={v.country} /></span>} />}
        <div className="min-w-0"><Titulo p={v.flag?.cos?.t ?? v.flag?.cos?.ti} className="mb-0.5" /><div>Kage: <b>{v.kage}</b>{kage ? <span className="text-stone-500"> · personagem {kage.name}</span> : null}</div>
          <div className="text-xs text-stone-400">{COUNTRY_NAME[v.country]} · {KAGE_TITLES[v.torre] ?? "Vila"} (Torre {v.torre}) · prestígio {v.prestige}{v.alliance ? ` · [${v.alliance.tag}] ${v.alliance.name}` : ""}</div>
          {v.traitor && <div className="text-xs text-red-400">Traidora: quebrou um pacto</div>}
          {v.titles?.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{v.titles.map((t) => <span key={t} className="rounded bg-amber-950 px-1.5 text-[10px] text-amber-300">{t}</span>)}</div>}</div>
      </div>
      {!mine && (
        <div className="flex flex-wrap gap-2">
          {v.status === "ativa" && <button data-abrir-chat className="btn btn-sm" onClick={() => openChat(v.id)}><Icon name="chat" size={15} />Abrir chat</button>}
          <button className="btn-ghost btn-sm" onClick={() => act("kv_friend_request", { p_target: v.id }, "Pedido de amizade enviado.").then(onAction)}>Pedir amizade</button>
          <button className="btn-ghost btn-sm" onClick={() => act("kv_treaty_propose", { p_target: v.id }, "Pacto de não agressão proposto.").then(onAction)}>Propor pacto</button>
          <button className="btn-ghost btn-sm text-red-300" onClick={() => act("kv_enemy_set", { p_target: v.id, p_on: true }, `${v.name} agora é inimiga. Você pode emboscar as missões dela.`).then(onAction)}>Marcar inimiga</button>
          <Link href={`/guerra/?alvo=${v.id}`} className="btn-ghost btn-sm text-red-300">Atacar</Link>
          <Link href={`/diplomacia/?vila=${v.id}`} className="btn-ghost btn-sm">Rota / casamento</Link>
          {/* a vila mestre vem com reserva=false: fica fora dos negócios e da reserva */}
          {v.reserva !== false && <><Link href={`/negocios/?vila=${v.id}`} className="btn-ghost btn-sm">Negociar moradores</Link>
          <Link href={`/reserva/?vila=${v.id}`} className="btn-ghost btn-sm">Alugar lote na reserva</Link></>}
        </div>
      )}
      <Tabs value={tab} onChange={setTab} items={[["resumo", "Resumo"], ["moradores", `Moradores (${R.length})`], ["trabalho", `Trabalhadores (${workers.length})`], ["anime", `Do anime (${anime.length})`]]} />
      {tab === "resumo" && <>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <Stat l="moradores" x={v.population} /><Stat l="aprovação" x={`${v.approval}%`} c={happyColor(v.approval)} /><Stat l="felicidade" x={`${v.happiness ?? 0}%`} c={happyColor(v.happiness ?? 0)} /><Stat l="poder ninja" x={ninjas.reduce((a, r) => a + r.power, 0)} />
          <Stat l="ninjas" x={ninjas.length} /><Stat l="estudantes" x={students.length} /><Stat l="trabalhadores" x={workers.length} /><Stat l="crianças" x={R.filter((r) => r.age < 16).length} />
          <Stat l="equipes" x={v.teams} /><Stat l="missões cumpridas" x={v.missions_ok} /><Stat l="geração" x={`${Math.max(1, ...R.map((r) => r.generation))}ª`} /><Stat l="do anime" x={anime.length} c={anime.some((r) => r.tier === 5) ? "#fde68a" : undefined} />
        </div>
        {clans.length > 0 && <div><div className="mb-1 text-xs font-bold text-stone-400">Clãs e famílias</div><div className="flex flex-wrap gap-1.5 text-xs">{clans.map(([n, l]) => <span key={n} className="flex items-center gap-1"><ClanTag clan={clan(l[0].clan_id)} /><span className="text-stone-500">{l.length}</span></span>)}</div></div>}
        <div><div className="mb-1 text-xs font-bold text-stone-400">Construções</div><div className="flex flex-wrap gap-1.5 text-xs">{Object.entries(v.buildings).filter(([, l]) => l > 0).map(([k, l]) => <span key={k} className="rounded-full bg-stone-800 px-2 py-0.5">{BUILD_LABEL[k] ?? k} <b className="text-orange-300">{l}</b></span>)}</div></div>
      </>}
      {tab !== "resumo" && fr.box}
      {tab === "moradores" && <div className={`grid gap-1.5 sm:grid-cols-2 ${scroll}`}>{fr.shown.map(Person)}</div>}
      {tab === "trabalho" && <div className={`space-y-3 ${scroll}`}>
        {group(only(workers), (r) => JOB_LABEL[r.job!] ?? r.job!).map(([n, l]) => <div key={n}><div className="mb-1 text-xs font-bold text-stone-300">{n} <span className="text-orange-300">{l.length}</span></div><div className="grid gap-1.5 sm:grid-cols-2">{l.map(Person)}</div></div>)}
        {!workers.length && <p className="text-sm text-stone-500">Ninguém trabalhando nesta vila.</p>}
        {idle.length > 0 && <div><div className="mb-1 text-xs font-bold text-stone-500">Desocupados {idle.length}</div><div className="grid gap-1.5 sm:grid-cols-2">{only(idle).map(Person)}</div></div>}
      </div>}
      {tab === "anime" && (anime.length ? <div className={`grid gap-1.5 sm:grid-cols-2 ${scroll}`}>{only(anime).map((r) => (
        <div key={r.id} className={`flex items-center gap-3 rounded-xl border border-stone-800 p-2 text-xs ${r.tier === 5 ? "kv-god-card" : ""}`} style={TIERS[r.tier] ? { borderColor: TIERS[r.tier]!.color + "66" } : undefined}>
          <Avatar r={r} clan={clan(r.clan_id)} size={46} country={v.country} />
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1"><b className="text-sm">{r.name}</b><TierTag r={r} /></div><ClanTag clan={clan(r.clan_id)} kekkei={r.kekkei} /><div className="text-stone-500">{RESIDENT_ROLE(r)} · poder {r.power}</div></div>
        </div>))}</div> : <p className="text-sm text-stone-500">Nenhum personagem do anime mora aqui.</p>)}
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
