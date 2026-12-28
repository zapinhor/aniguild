"use client";
// Exame Chunin ao vivo: sala da prova, Floresta da Morte e arena, com a ficha de cada ninja ao tocar nele.
import { NomeVila } from "@/components/Selo";
import { LOC } from "@/lib/idioma";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type Fighter, type Hit } from "./Fight";
import { Golpe } from "./luta/Golpe";
import { corVida, danoNum, hpDe, maxDoAlvo, vidaTxt } from "@/lib/luta/vida";
import { LutaAnimada as FightScene } from "./luta/LutaAnimada";
import { JutsuList } from "./Jutsus";
import { sai } from "@/lib/transmissao";
import { useCues, type Cue } from "@/lib/useCues";
import { useGame } from "./Game";
import { sfx, sfxMove } from "@/lib/sfx";
import { Icon } from "./Icon";
import { Attrs, Avatar, ClanTag, Modal, TierTag, Traits } from "./ui";
import { COUNTRY_NAME, KAGE_TITLES, type Clan, type Flag, type Resident } from "@/lib/kv";
import { De, Marcado, VillageCrest, flagColor, npcFlag, useFlag } from "./VillageCrest";
import { fotoUrl } from "@/lib/passe";

export type ExamNinja = { id: number; resident_id: number | null; village_id: string | null; team_key: number; team: string; name: string; vname: string; sex: "M" | "F"; image: string | null; clan_id: number | null; tier: number;
  atk: number; def: number; chakra: number; intel: number; speed: number; charisma: number; power: number | null; kekkei: string | null; traits: string[] | null; age: number | null;
  p1: number; p2: number; p3: number; p4: number; total: number; place: number | null; out_phase: number | null; fate: "morto" | "ferido" | null; note: string | null; promoted: boolean; late?: boolean; moves?: string[] | null; hp?: number | null };
export type ExamLog = { p: number; t: string; at?: string; v?: string; r?: string; k?: string | null; n?: number; d?: number };
export type Duel = { i: number; p: number; r: string; a: number; b: number; s: string; e: string; known?: string; w?: number; f?: string | null; h: Hit[] };
export type ForestTeam = { k: number; x: number; y: number; s: string; e: string; vs: number | null; won?: boolean; tower?: string | null };
export type Exam = { id: number; phase: number; live: number | null; resolved: boolean; extra: boolean; ends_at: string; times: string[]; mins: number[]; teams: number; villages: number; ninjas: ExamNinja[]; entrants: ExamNinja[]; log: ExamLog[]; duels: Duel[]; forest: ForestTeam[];
  players: Record<string, { village: string; country: string; player: string; torre: number; kage: string | null; avatar: string | null; flag?: Flag }>;
  results: { champion?: { name: string; vname: string }; best?: { phase: number; name: string; vname: string; pts: number }[]; promoted?: number; dead?: number } | null };
export type ClanOf = (id: number | null) => Clan | null;
export const EXAM_PH = ["Prova escrita", "Floresta da Morte", "Lutas preliminares", "Torneio final"];
const ms = (iso: string) => new Date(iso).getTime();
const mmss = (t: number) => { const s = Math.max(0, Math.round(t / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function Face({ n, clan, size, country, onClick, className = "" }: { n: ExamNinja; clan: ClanOf; size: number; country?: string; onClick?: () => void; className?: string }) {
  return <button type="button" onClick={onClick} aria-label={`Ver ${n.name}`} className={`shrink-0 rounded-full transition hover:brightness-125 ${n.fate === "morto" ? "grayscale" : ""} ${className}`}>
    <Marcado n={n} size={size}><Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14, kekkei: n.kekkei }} clan={clan(n.clan_id)} size={size} country={country} /></Marcado></button>;
}

const Selo = ({ n }: { n: ExamNinja }) => <VillageCrest flag={useFlag(n)} size={13} />;
// etiqueta da equipe na mata: logo e nome da vila, com a faixa na cor dela
function Placa({ n, fight }: { n: ExamNinja; fight: boolean }) {
  const f = useFlag(n);
  return <span className={`mx-auto mt-0.5 flex w-fit max-w-[120px] items-center gap-1 rounded border-b-2 px-1 text-[9px] font-semibold text-white ${fight ? "bg-red-800/90" : "bg-black/75"}`} style={{ borderColor: flagColor(f) }}><VillageCrest flag={f} size={13} /><NomeVila name={n.vname} id={n.village_id} /></span>;
}

// ───────── ficha do ninja ─────────
export function ExamNinjaCard({ x, n, clan, onClose, onDuel }: { x: Exam; n: ExamNinja | null; clan: ClanOf; onClose: () => void; onDuel: (d: Duel) => void }) {
  if (!n) return null;
  const p = n.village_id ? x.players[n.village_id] : null, by = new Map(x.ninjas.map((q) => [q.id, q]));
  const duels = x.duels.filter((d) => d.a === n.id || d.b === n.id);
  const started = x.phase > 0 || x.live;
  const st = n.fate === "morto" ? ["Morto no exame", "text-red-400"] : n.promoted ? ["Virou Chunin!", "text-emerald-300"] : n.out_phase ? [`Eliminado: ${EXAM_PH[n.out_phase - 1]}`, "text-stone-400"] : x.resolved ? ["Campeão do torneio", "text-amber-300"] : started ? ["Na disputa", "text-sky-300"] : ["Inscrito", "text-emerald-300"];
  return (
    <Modal open onClose={onClose} title={n.name}>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <Face n={n} clan={clan} size={76} country={p?.country} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5"><ClanTag clan={clan(n.clan_id)} kekkei={n.kekkei} /><TierTag r={n} /></div>
            <div className="text-xs text-stone-400">Genin{n.age !== null ? ` · ${n.age} anos` : ""} · {n.team}</div>
            <div className={`text-sm font-bold ${st[1]}`}>{st[0]}{n.fate === "ferido" && <span className="ml-1.5 font-normal text-amber-300">· ferido</span>}</div>
            {n.note && <div className="text-xs text-stone-500">Na prova: {n.note}</div>}
          </div>
          <div className="rounded-xl bg-stone-900 px-3 py-2 text-center"><div className="text-2xl font-black tabular-nums text-orange-300">{n.power ?? "—"}</div><div className="text-[10px] text-stone-500">poder</div></div>
        </div>
        {!!n.moves?.length && <JutsuList list={n.moves.map((m) => ({ n: m }))} />}
        <div className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/60 p-2.5 text-sm">
          {p ? <>
            {p.avatar ? <img src={fotoUrl(p.avatar)!} alt="" className="h-11 w-11 shrink-0 rounded-lg border-2 border-orange-600 object-cover object-top" /> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 border-orange-600 text-stone-500"><Icon name="perfil" size={20} /></span>}
            <div className="min-w-0"><div>Jogador: <b className="text-orange-200">{p.player}</b></div><div className="truncate text-xs text-stone-400"><De n={n} size={14} className="align-bottom font-bold" /> · {COUNTRY_NAME[p.country]} · {KAGE_TITLES[p.torre] ?? "Vila"}{p.kage ? ` · Kage ${p.kage}` : ""}</div></div>
          </> : <><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 bg-stone-950" style={{ borderColor: flagColor(npcFlag(n.vname)) }}><VillageCrest flag={npcFlag(n.vname)} size={34} /></span>
            <div><b>{n.vname}</b><div className="text-xs text-stone-400">Vila NPC: esse genin não pertence a nenhum jogador.</div></div></>}
        </div>
        <Attrs r={n as unknown as Resident} />
        {n.traits && n.traits.length > 0 && <Traits traits={n.traits} />}
        {started ? <div className="grid grid-cols-5 gap-1.5 text-center">{EXAM_PH.map((l, i) => { const v = n[`p${i + 1}` as "p1"]; return <div key={l} className="rounded-lg bg-stone-900 p-1.5"><div className="font-bold tabular-nums">{v ? Math.round(v) : "—"}</div><div className="text-[9px] leading-tight text-stone-500">{["Escrita", "Floresta", "Prelim.", "Final"][i]}</div></div>; })}
          <div className="rounded-lg bg-orange-950/40 p-1.5"><div className="font-bold tabular-nums text-orange-200">{Number(n.total).toFixed(1).replace(".", ",")}</div><div className="text-[9px] text-stone-500">Média</div></div></div> : null}
        {duels.length > 0 && <div><div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Lutas</div>{duels.map((d) => { const o = by.get(d.a === n.id ? d.b : d.a); return (
          <button key={d.i} onClick={() => onDuel(d)} className="flex w-full items-center gap-2 border-t border-stone-800 py-1.5 text-left text-xs first:border-0 hover:bg-stone-900"><span className="text-stone-500">{d.r}</span><span>contra <b>{o?.name}</b> {o && <De n={o} className="align-bottom" />}</span>
            <span className={`ml-auto ${d.w === undefined ? "text-sky-300" : d.w === n.id ? "text-emerald-300" : "text-red-300"}`}>{d.w === undefined ? "por decidir" : d.w === n.id ? "venceu" : "perdeu"}</span></button>); })}</div>}
        {p && n.village_id && <Link href="/mapa/" className="btn-ghost block w-full text-center text-sm">Ver a vila no mapa</Link>}
      </div>
    </Modal>
  );
}

// ───────── luta: barras de vida e golpes ─────────
export function DuelView({ d, x, clan, clock, open, big }: { d: Duel; x: Exam; clan: ClanOf; clock: number; open: (n: ExamNinja) => void; big?: boolean }) {
  const a = x.ninjas.find((n) => n.id === d.a), b = x.ninjas.find((n) => n.id === d.b);
  if (!a || !b) return null;
  const t = (clock - ms(d.s)) / 1000, done = d.w !== undefined && clock >= ms(d.e), hits = d.h.filter((h) => h[0] <= t), last = hits[hits.length - 1], now = t >= 0 && !done, flash = now && last && t - last[0] < 3;
  const hp = last ? [last[3], last[4]] : [100, 100];
  const Side = (n: ExamNinja, i: 0 | 1) => {
    const win = done && d.w === n.id, lose = done && d.w !== n.id, hit = flash && last[1] === (i ? 1 : 2);
    return (
      <div className={`min-w-0 flex-1 ${i ? "text-right" : ""} ${lose ? "opacity-60" : ""}`}>
        <div className={`flex items-center gap-2 ${i ? "flex-row-reverse" : ""}`}>
          <span className="relative"><span className={now ? (flash && !hit ? (i ? "kv-clash-r block" : "kv-clash block") : hit ? "kv-bump block" : "") : ""}><Face n={n} clan={clan} size={big ? 64 : 40} onClick={() => open(n)} country={n.village_id ? x.players[n.village_id]?.country : undefined} /></span>
            {hit && <b key={last[0]} className="kv-float absolute -top-3 left-1/2 text-lg text-red-400">{last[6] === "esquiva" ? "esquivou" : `−${danoNum(last, hpDe([n]))}`}</b>}</span>
          <button onClick={() => open(n)} className={`min-w-0 ${i ? "text-right" : "text-left"}`}><div className={`truncate font-bold ${big ? "" : "text-sm"} ${win ? "text-amber-300" : ""}`}>{n.name}</div><div className={`flex items-center gap-1 text-[10px] text-stone-500 ${i ? "justify-end" : ""}`}><De n={n} /><span className="hidden truncate sm:inline">{n.village_id && x.players[n.village_id] ? ` · ${x.players[n.village_id].player}` : ""}</span></div>{big && <div className="text-[10px] text-stone-400">poder {n.power}</div>}</button>
        </div>
        <div className={`mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone-800 ${i ? "flex justify-end" : ""}`}><div className="h-full rounded-full transition-all duration-700" style={{ width: `${hp[i]}%`, background: corVida(hp[i]) }} /></div>
        <div className="text-[11px] tabular-nums text-stone-300">{vidaTxt(hp[i], hpDe([n]))}</div>
      </div>);
  };
  return (
    <div className={big ? "rounded-xl border border-orange-900/70 bg-[radial-gradient(circle_at_50%_0%,rgba(234,88,12,.18),transparent_60%)] p-3 sm:p-4" : "rounded-xl border border-stone-800 bg-stone-950/60 p-2.5"}>
      <div className="mb-2 flex items-center justify-between text-[11px]"><b className="uppercase tracking-wider text-orange-300">{d.r}</b><span className="tabular-nums text-stone-400">{done ? "encerrada" : t < 0 ? `começa em ${mmss(-t * 1000)}` : `lutando · ${mmss(t * 1000)}`}</span></div>
      <div className="flex items-start gap-2 sm:gap-4">{Side(a, 0)}<div className={`shrink-0 pt-3 font-black text-stone-600 ${big ? "text-2xl" : ""}`}>VS</div>{Side(b, 1)}</div>
      {big && <div className="mt-2 min-h-[64px] space-y-0.5 text-xs text-stone-400">
        {done && <p className="font-bold text-amber-200">{d.w === a.id ? a.name : b.name} venceu!{d.f === "morto" ? ` ${d.w === a.id ? b.name : a.name} não resistiu ao golpe.` : d.f === "ferido" ? ` ${d.w === a.id ? b.name : a.name} saiu ferido.` : ""}</p>}
        {hits.slice(-3).reverse().map((h, i) => <p key={h[0]} className={i === 0 && !done ? "text-stone-100" : ""}><b>{h[1] === 1 ? a.name : b.name}</b>: {h[5]}! <Golpe h={h} max={maxDoAlvo(h, [a], [b])} /></p>)}
        {!hits.length && t >= 0 && <p>Os dois se encaram…</p>}
      </div>}
    </div>
  );
}

const fighter = (n: ExamNinja, x: Exam): Fighter => ({ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, clan_id: n.clan_id, tier: n.tier, age: n.age ?? 14, kekkei: n.kekkei, hp: n.hp, country: n.village_id ? x.players[n.village_id]?.country : undefined });
const Names = ({ l, r, x }: { l: ExamNinja[]; r: ExamNinja[]; x: Exam }) => <div className="mt-2 flex items-start justify-between gap-3 text-sm">{[l, r].map((ns, i) => ns.length > 0 && <div key={i} className={`min-w-0 ${i ? "ml-auto text-right" : ""}`}><b className="block truncate">{ns.length === 1 ? ns[0].name : ns[0].team}</b><span className={`flex items-center gap-1 text-[11px] text-stone-400 ${i ? "justify-end" : ""}`}><De n={ns[0]} size={16} />{ns[0].village_id && x.players[ns[0].village_id] ? ` · ${x.players[ns[0].village_id].player}` : ""}</span>{ns.length > 1 && <span className="block text-[11px] text-stone-500">{ns.map((n) => n.name).join(", ")}</span>}</div>)}</div>;

// a luta por dentro: arena, ninjas de corpo inteiro e cada golpe
export function DuelArena({ d, x, clan, clock, open }: { d: Duel; x: Exam; clan: ClanOf; clock: number; open: (n: ExamNinja) => void }) {
  const a = x.ninjas.find((n) => n.id === d.a), b = x.ninjas.find((n) => n.id === d.b);
  if (!a || !b) return null;
  const t = (clock - ms(d.s)) / 1000, done = d.w !== undefined && clock >= ms(d.e), last = d.h.filter((h) => h[0] <= t).slice(-3).reverse();
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs"><b className="uppercase tracking-wider text-orange-300">{d.r}</b><span className="tabular-nums text-stone-400">{done ? "encerrada" : t < 0 ? `começa em ${mmss(-t * 1000)}` : `lutando · ${mmss(t * 1000)}`}</span></div>
      <FightScene a={[fighter(a, x)]} b={[fighter(b, x)]} h={d.h} t={t} win={done ? (d.w === d.a ? 1 : 2) : null} end={(ms(d.e) - ms(d.s)) / 1000} clanOf={clan} place="arena" onPick={(f) => open(f.id === fighter(a, x).id ? a : b)} />
      <Names l={[a]} r={[b]} x={x} />
      <div className="mt-1 min-h-[52px] space-y-0.5 text-xs text-stone-400">
        {done && <p className="font-bold text-amber-200">{d.w === a.id ? a.name : b.name} venceu!{d.f === "morto" ? ` ${d.w === a.id ? b.name : a.name} não resistiu ao golpe.` : d.f === "ferido" ? ` ${d.w === a.id ? b.name : a.name} saiu ferido.` : ""}</p>}
        {last.map((h, i) => <p key={h[0]} className={i === 0 && !done ? "text-stone-100" : ""}><b>{h[1] === 1 ? a.name : b.name}</b>: {h[5]}! <Golpe h={h} max={maxDoAlvo(h, [a], [b])} /></p>)}
        {!last.length && t >= 0 && <p>Os dois se encaram…</p>}
      </div>
    </div>);
}

// ───────── 1ª fase: sala da prova ─────────
const LINES = ["Quem decifrar a mensagem cifrada…", "Qual a trajetória da shuriken?", "Calcule o alcance do inimigo B.", "Qual a força do vento na árvore?", "Descreva o gasto de chakra.", "Quantos vigias cobrem o portão?", "Decifre o código do pergaminho.", "Qual a distância segura do papel-bomba?", "Explique a formação em cunha.", "Aceita a 10ª pergunta?"];
const testAt = (x: Exam, clock: number) => { const f = (clock - ms(x.times[0])) / (x.mins[0] * 60000); return { q: Math.max(0, Math.min(10, Math.floor((f - 0.05) / 0.085) + 1)), over: f >= 0.95 }; };
const answered = (n: ExamNinja, q: number) => Math.max(0, Math.min(q, Math.round(q * (0.55 + Math.min(1, n.intel / 90) * 0.45))));
const evOf = (x: Exam, n: ExamNinja, clock: number) => x.log.find((l) => l.p === 1 && l.n === n.id && l.at && clock - ms(l.at) < 25000 && clock >= ms(l.at))?.t;
function Classroom({ x, clan, clock, open }: LiveProps) {
  const { q, over } = testAt(x, clock), [pick, setPick] = useState<number | null>(null), sheet = x.ninjas.find((n) => n.id === pick);
  const seats = [...x.ninjas].sort((a, b) => a.team_key - b.team_key);
  return (
    <div className="overflow-hidden rounded-xl border-4 border-[#3b2817]" style={{ background: "linear-gradient(#cdbb95 0, #b9a57c 190px, #7a5a38 190px, #5d4128 100%)" }}>
      <div className="relative h-[190px]">
        {[4, 82].map((l) => <div key={l} className="absolute top-5 hidden h-28 w-[13%] border-4 border-[#5b3a1e] bg-gradient-to-b from-sky-300 to-sky-100 sm:block" style={{ left: `${l}%` }}><i className="absolute inset-y-0 left-1/2 w-1 bg-[#5b3a1e]" /><i className="absolute inset-x-0 top-1/2 h-1 bg-[#5b3a1e]" /></div>)}
        <div className="absolute inset-x-3 top-3 mx-auto max-w-[560px] rounded border-[6px] border-[#5b3a1e] bg-[#1d3b2f] px-3 py-3 text-center text-emerald-50 shadow-lg sm:inset-x-[20%]">
          <div className="text-[11px] text-emerald-200/70">第一試験 · Prova escrita</div><div className="font-ninja text-sm sm:text-lg">{over ? "Entreguem as provas!" : q < 1 ? "Leiam as regras em silêncio" : q >= 10 ? "10ª pergunta: aceitar… ou desistir?" : `Pergunta ${q} de 10`}</div>
          <div className="mt-2 flex justify-center gap-1">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`h-2 w-4 rounded-full sm:w-6 ${i < q ? "bg-emerald-300" : "bg-emerald-950"}`} />)}</div></div>
        {/* fiscal andando pela frente da sala */}
        <svg viewBox="0 0 60 90" className="kv-stroll absolute bottom-0 left-[44%] h-[74px]" role="img" aria-label="Fiscal da prova"><path d="M12 90 L16 40 Q30 30 44 40 L48 90Z" fill="#26303f" stroke="#0f172a" /><path d="M16 42 L6 70 M44 42 L54 70" stroke="#26303f" strokeWidth="8" strokeLinecap="round" /><circle cx="30" cy="22" r="13" fill="#d9a47a" /><path d="M16 21 Q14 6 30 6 Q46 6 44 21 L42 17 H18Z" fill="#1f2937" /><rect x="22" y="11" width="16" height="6" rx="1" fill="#cbd5e1" /><path d="M24 23 h4 M33 23 h4 M22 16 L27 27 M26 30 h8" stroke="#3b2415" strokeWidth="1.6" /></svg>
      </div>
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 p-3 sm:grid-cols-6">
        {seats.map((n, i) => {
          const out = n.out_phase === 1, ev = out ? undefined : evOf(x, n, clock), caught = ev?.includes("pego"), busy = !out && !over;
          return (
            <button key={n.id} onClick={() => setPick(n.id)} aria-label={`Ver a prova de ${n.name}`} className="group relative text-center transition hover:-translate-y-0.5">
              {ev && <span className="kv-pop absolute -top-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-stone-950">{caught ? "pego colando!" : "colando…"}</span>}
              <span className={`mx-auto block w-fit ${out ? "opacity-20 grayscale" : busy ? "kv-bob" : ""}`} style={{ animationDelay: `${-(i % 7) * 0.17}s` }}><Marcado n={n} size={44}><Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14 }} clan={clan(n.clan_id)} size={44} /></Marcado></span>
              <span className={`relative -mt-2 block rounded-t-md border-t-4 px-1 pb-1.5 pt-2.5 shadow-md ${ev ? "border-amber-400 bg-[#8a5a24]" : "border-[#c89b63] bg-[#8f6539] group-hover:bg-[#a17443]"}`}>
                <i className="absolute left-1/2 top-[-9px] h-2.5 w-8 -translate-x-1/2 -skew-x-12 bg-stone-50 shadow" />{busy && <i className="kv-write absolute left-1/2 top-[-17px] h-3.5 w-[2.5px] bg-stone-900" />}
                <b className="block truncate text-[11px] text-white">{n.name}</b><span className="flex items-center justify-center gap-1 text-[9px] text-amber-100/90"><Selo n={n} /><NomeVila name={n.vname} id={n.village_id} /></span>
                <span className={`block text-[10px] font-semibold ${out ? "text-red-200" : "text-amber-50"}`}>{out ? (n.note?.startsWith("desist") ? "desistiu" : "reprovado") : over ? `nota ${Math.round(n.p1)}` : `${answered(n, q)}/${q}`}</span></span>
            </button>);
        })}
      </div>
      {sheet && <ExamPaper x={x} n={sheet} clan={clan} clock={clock} onClose={() => setPick(null)} open={(n) => { setPick(null); open(n); }} />}
    </div>
  );
}
// a carteira de perto: a folha vai sendo preenchida
function ExamPaper({ x, n, clan, clock, onClose, open }: LiveProps & { n: ExamNinja; onClose: () => void }) {
  const { q, over } = testAt(x, clock), done = answered(n, q), ev = evOf(x, n, clock), out = n.out_phase === 1, calm = n.intel >= 70 ? "Responde com segurança." : n.intel >= 45 ? "Franze a testa, mas segue escrevendo." : "Sua frio e olha para os lados.";
  useEffect(() => { if (!over && !out) sfx.pencil(); }, [done, over, out]);
  return (
    <Modal open wide onClose={onClose} title={`A prova de ${n.name}`}>
      <div className="grid gap-4 rounded-xl p-4 sm:grid-cols-[170px_minmax(0,1fr)]" style={{ background: "repeating-linear-gradient(90deg,#8f6539 0 46px,#845b32 46px 48px)" }}>
        <div className="flex items-center gap-3 sm:flex-col sm:text-center"><span className={over || out ? "" : "kv-bob"}><Face n={n} clan={clan} size={104} onClick={() => open(n)} /></span><div className="text-sm text-amber-50"><b>{n.name}</b><div className="text-xs text-amber-100/80"><De n={n} className="align-bottom" /> · INT {n.intel}</div>
          <p className="mt-2 rounded-lg bg-black/45 px-2 py-1 text-xs italic">{out ? `“${n.note === "desistiu na 10ª pergunta" ? "Eu… não consigo. Desisto." : "Fui pego. Acabou."}”` : ev ? ev : over ? "Entregou a prova." : q >= 10 ? "“Se eu errar, nunca mais viro Chunin…”" : calm}</p></div></div>
        <div className="relative -rotate-1 rounded bg-[#fdf8e7] p-4 text-stone-800 shadow-xl">
          <div className="mb-2 flex items-end justify-between border-b-2 border-stone-800 pb-1"><b className="font-ninja">Exame Chunin</b><span className="text-xs">Nome: <u>{n.name}</u></span></div>
          <ol className="space-y-1 text-[13px]">{LINES.map((l, i) => { const w = i < done, writing = !over && !out && i === done && i < q; return <li key={l} className={`flex items-center gap-2 ${i < q ? "" : "opacity-30"}`}><span className="w-5 text-right font-bold">{i + 1}.</span><span className="min-w-0 flex-1 truncate">{l}</span>
            <span className="relative w-28 shrink-0 border-b border-dotted border-stone-500 text-right font-serif italic text-blue-900">{w ? ["～〜∽〜～", "⌒∿∿⌒", "∾〜⌇〜"][(i + n.id) % 3] : writing ? <i className="kv-write inline-block h-4 w-[3px] bg-stone-800" /> : i < q ? "?" : ""}</span></li>; })}</ol>
          {(over || out) && <div className={`kv-reveal absolute bottom-6 right-6 rotate-[-14deg] rounded border-4 px-3 py-1 text-2xl font-black ${out ? "border-red-600 text-red-600" : "border-emerald-700 text-emerald-700"}`}>{out ? "失格 FORA" : `${Math.round(n.p1)}`}</div>}
        </div>
      </div>
      <button className="btn-ghost btn-sm mt-3" onClick={() => open(n)}>Ver a ficha completa</button>
    </Modal>);
}

// ───────── 2ª fase: Área 44 ─────────
const rnd = (n: number) => { const z = Math.sin(n * 127.1 + 11.7) * 43758.5453; return z - Math.floor(z); };
const WOOD = Array.from({ length: 210 }, (_, i) => { const a = rnd(i) * 6.283, r = Math.sqrt(rnd(i + 500)) * 1.04; return [500 + Math.cos(a) * 478 * r, 352 + Math.sin(a) * 232 * r, i % 4]; }).sort((a, b) => a[1] - b[1]);
const SIMPLE = ["Chuva de shurikens", "Armadilha de fios", "Kunai com papel-bomba", "Ataque pelas costas", "Chute giratório", "Substituição e contra-ataque"], BEASTS = ["Garras ferozes", "Investida do urso gigante", "Bote da serpente", "Rugido que derruba galhos"];
// golpes do combate na mata: iguais para todo mundo que assiste; o resultado só aparece quando o servidor revela
export function forestHits(t: ForestTeam, secs: number, n: number, A: ExamNinja[] = [], B: ExamNinja[] = []): Hit[] {
  const k = Math.min(t.k, t.vs ?? 99) * 31 + (t.vs ?? 7), out: Hit[] = []; let a = 100, b = 100;
  for (let i = 0; i < n; i++) { const side = rnd(k + i * 3) < 0.5 ? 1 : 2, d = Math.max(2, Math.round((130 / n) * (0.6 + rnd(k + i * 7) * 0.8))); if (side === 1) b = Math.max(14, b - d); else a = Math.max(14, a - d); 
    const at = Math.round(((i + 0.6) / n) * secs * 10) / 10, team = side === 1 ? A : B, mv = team[Math.round(at) % Math.max(1, team.length)]?.moves ?? [], own = mv.length && rnd(k + i * 13) < 0.7;
    out.push([at, side, d, a, b, team.length ? (own ? mv[Math.floor(rnd(k + i * 11) * mv.length)] : SIMPLE[Math.floor(rnd(k + i * 11) * SIMPLE.length)]) : BEASTS[Math.floor(rnd(k + i * 11) * BEASTS.length)]]); }
  return out;
}
const membersOf = (x: Exam, k: number) => x.ninjas.filter((n) => n.team_key === k && (n.out_phase === null || n.out_phase >= 2));
const WALKS = ["pula de galho em galho, sem fazer barulho.", "encontra pegadas frescas na lama.", "arma uma cilada com fios de aço.", "ouve um rugido e se esconde nas raízes.", "divide a última barra de ração.", "atravessa o rio por cima da água.", "fareja o ar: alguém esteve aqui.", "monta guarda enquanto os outros descansam.", "desvia de uma centopeia gigante."];
export function ForestInside({ x, t, clan, clock, open, onClose }: LiveProps & { t: ForestTeam; onClose: () => void }) {
  const foe = t.vs !== null ? x.forest.find((f) => f.k === t.vs) ?? null : null, flip = !!foe && t.k > foe.k, A = membersOf(x, flip ? foe!.k : t.k), B = foe ? membersOf(x, flip ? t.k : foe.k) : [], s = ms(t.s), e = ms(t.e);
  const past = t.won !== undefined && clock > e + 6000, [from, setFrom] = useState(past ? clock : 0), len = 24;
  const rt = from ? (clock - from) / 1000 : 0, replay = from > 0, secs = replay ? len : (e - s) / 1000, h = useMemo(() => forestHits(t, secs, replay ? 9 : Math.max(8, Math.min(60, Math.round(secs / 7))), A, B), [t.k, t.vs, secs, replay]); // eslint-disable-line
  const now = replay ? rt : (clock - s) / 1000, fighting = replay || (clock >= s && (clock < e + 6000 || t.won === undefined));
  const firstWon = flip ? foe!.won : t.won, win: 0 | 1 | 2 | null = t.won === undefined ? null : foe ? (firstWon ? 1 : 2) : t.won ? 1 : 2;
  const me = membersOf(x, t.k), who = me[Math.floor(clock / 9000) % Math.max(1, me.length)], hot = h.filter((z) => z[0] <= now).pop();
  const base = replay ? from : s, cues = useMemo<Cue[]>(() => (fighting ? h.map((z) => ({ at: base + z[0] * 1000, play: () => sfxMove(z[5]) })) : []), [h, base, fighting]);
  useCues(cues, clock);
  return (
    <Modal open wide onClose={onClose} title={fighting && foe ? `${A[0]?.team} × ${B[0]?.team}` : me[0]?.team ?? "Floresta da Morte"}>
      <FightScene place="mata" a={(fighting ? A : me).map((n) => fighter(n, x))} b={(fighting ? B : []).map((n) => fighter(n, x))} beast={fighting && !foe ? "Feras gigantes" : undefined} h={fighting ? h : []} t={now} win={fighting ? win : null} end={secs} clanOf={clan} onPick={(f) => { const n = x.ninjas.find((z) => fighter(z, x).id === f.id); if (n) open(n); }}
        quiet={fighting ? undefined : clock < s ? `${who?.name} ${WALKS[Math.floor(rnd(Math.floor(clock / 9000) + t.k) * WALKS.length)]}` : t.tower && clock >= ms(t.tower) ? "A equipe chegou à torre com os dois pergaminhos." : t.tower ? "Os pergaminhos estão na mochila. Agora é correr até a torre." : "Sem pergaminho, a equipe procura outra chance."} />
      {fighting ? <><Names l={A} r={B} x={x} />
        <p className="mt-2 min-h-5 text-sm">{win !== null && now >= secs ? <b className="text-amber-200">{win === 1 ? `${A[0]?.team} (${A[0]?.vname}) venceu e ficou com os pergaminhos.` : foe ? `${B[0]?.team} (${B[0]?.vname}) venceu e ficou com os pergaminhos.` : "As feras encurralaram a equipe."}</b> : hot ? <><b>{hot[1] === 1 ? A[Math.round(hot[0]) % Math.max(1, A.length)]?.name : B[Math.round(hot[0]) % Math.max(1, B.length)]?.name ?? "As feras"}</b>: {hot[5]}! <Golpe h={hot} max={maxDoAlvo(hot, A, B)} /></> : "As equipes se estudam entre as árvores…"}</p></> : null}
      {past && <button className="btn-ghost btn-sm mt-3" onClick={() => setFrom(clock)}>Ver a luta de novo</button>}
    </Modal>);
}
function Forest({ x, clan, clock, open }: LiveProps) {
  const [pick, setPick] = useState<number | null>(null), s = ms(x.times[1]), len = x.mins[1] * 60000, teams = x.forest;
  const pos = (t: ForestTeam, i: number): [number, number, string] => {
    const g = (i / teams.length) * Math.PI * 2 - Math.PI / 2, gate = [50 + 45 * Math.cos(g), 50 + 45 * Math.sin(g)], side = t.k < (t.vs ?? 0) ? -1 : 1;
    const meet = [t.x * 100 + side * 5, t.y * 100], a = ms(t.s), b = ms(t.e), mix = (p: number[], q: number[], f: number) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const wob = (k: number) => [Math.sin(clock / 9000 + t.k * k) * 2.2, Math.cos(clock / 7000 + t.k * k) * 2.2];
    if (clock < a) { const f = Math.max(0, (clock - s) / (a - s)), p = mix(gate, meet, f), w = wob(2), m = Math.sin(f * Math.PI); return [p[0] + w[0] * m * 2, p[1] + w[1] * m * 2, "avançando na mata"]; }
    if (clock < b || t.won === undefined) return [meet[0], meet[1], "em combate"];
    const spot = [50 + 7 * Math.cos(g), 57 + 6 * Math.sin(g)];
    if (t.tower) { const e = ms(t.tower), from = t.won ? b : e - len * 0.05, f = Math.max(0, Math.min(1, (clock - from) / (e - from))), p = mix(meet, spot, f); return [p[0], p[1], f >= 1 ? "na torre" : t.won ? "indo para a torre" : "virou o jogo! indo para a torre"]; }
    const w = wob(3); return [meet[0] + side * 5 + w[0], meet[1] + 4 + w[1], clock > s + len * 0.95 ? "eliminada" : "sem pergaminho"];
  };
  const live = teams.map((t, i) => ({ t, m: membersOf(x, t.k), p: pos(t, i) })), day = Math.max(1, Math.min(5, Math.ceil(((clock - s) / len) * 5))), night = Math.floor(((clock - s) / len) * 10) % 2 === 1;
  const Y = (y: number) => 57 + (y - 50) * 0.76, clear = teams.map((t) => [t.x * 1000, Y(t.y * 100) * 6.2]);
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_230px]">
      <div className="overflow-x-auto rounded-xl border-4 border-[#2b2016]"><div className="relative min-w-[640px]">
        <svg viewBox="0 0 1000 620" className="block w-full">
          <defs><linearGradient id="fs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={night ? "#070d1c" : "#203a3a"} /><stop offset="1" stopColor={night ? "#142a33" : "#5c7a5a"} /></linearGradient><radialGradient id="fg" cx=".5" cy=".5" r=".6"><stop offset="0" stopColor="#25523a" /><stop offset="1" stopColor="#0d2219" /></radialGradient><radialGradient id="fw"><stop offset="0" stopColor="#fb923c" stopOpacity=".75" /><stop offset="1" stopColor="#fb923c" stopOpacity="0" /></radialGradient></defs>
          <rect width="1000" height="620" fill="url(#fs)" />{night ? <circle cx="835" cy="58" r="26" fill="#fef3c7" /> : <circle cx="835" cy="66" r="24" fill="#fde68a" opacity=".6" />}
          <path d="M0 170 L110 80 L220 150 L340 60 L470 140 L620 50 L760 140 L880 70 L1000 150 V260 H0Z" fill={night ? "#0c1a22" : "#35544a"} />
          <ellipse cx="500" cy="352" rx="498" ry="250" fill="url(#fg)" stroke="#6b5130" strokeWidth="5" strokeDasharray="14 7" />
          <path d="M30 250 C230 280 300 400 520 410 S840 470 960 420" fill="none" stroke="#2f7d9a" strokeWidth="20" opacity=".85" /><path d="M30 246 C230 276 300 396 520 406 S840 466 960 416" fill="none" stroke="#a5e3f5" strokeWidth="2.5" opacity=".5" strokeDasharray="16 22" />
          {clear.map(([a, b], i) => <ellipse key={i} cx={a} cy={b + 10} rx="62" ry="24" fill="#3f5a2e" opacity=".85" />)}
          {live.filter((l) => l.p[2] === "em combate").map(({ t }) => <circle key={t.k} cx={t.x * 1000} cy={Y(t.y * 100) * 6.2} r="75" fill="url(#fw)" />)}
          {/* torre central */}
          <g transform="translate(500 372)"><ellipse cy="6" rx="74" ry="18" fill="#0b1710" /><path d="M-58 4 L-50 -46 H50 L58 4Z" fill="#8a7657" stroke="#241a0f" strokeWidth="2" /><path d="M-70 -44 Q0 -66 70 -44 L48 -62 H-48Z" fill="#7f1d1d" stroke="#240808" /><path d="M-38 -60 L-32 -98 H32 L38 -60Z" fill="#9c8662" stroke="#241a0f" strokeWidth="2" /><path d="M-50 -96 Q0 -118 50 -96 L30 -116 H-30Z" fill="#7f1d1d" stroke="#240808" /><path d="M-20 -114 L-15 -146 H15 L20 -114Z" fill="#a8916b" stroke="#241a0f" strokeWidth="2" /><path d="M-34 -143 L0 -178 L34 -143Z" fill="#991b1b" stroke="#240808" /><path d="M-11 4 V-24 Q0 -34 11 -24 V4Z" fill="#1c1208" />{[-32, 32].map((q) => <rect key={q} x={q - 5} y="-34" width="10" height="13" fill="#fde047" />)}{[-15, 15].map((q) => <rect key={q} x={q - 4} y="-86" width="8" height="11" fill="#fde047" />)}</g>
          {WOOD.filter(([a, b]) => !(Math.hypot(a - 500, (b - 345) * 1.2) < 92) && !clear.some(([p, q]) => Math.hypot(a - p, (b - q) * 1.7) < 64)).map(([a, b, k], i) => { const z = 0.62 + ((b - 120) / 470) * 0.75, c = night ? ["#123527", "#17402f", "#0e2b20", "#1b4a35"][k] : ["#1f5a3a", "#2a6b43", "#184a30", "#357a4c"][k]; return <g key={i} transform={`translate(${a} ${b}) scale(${z})`}>{k % 2 ? <><rect x="-3" y="-16" width="6" height="16" fill="#2b1c10" /><path d="M0 -76 L15 -46 H8 L20 -26 H11 L25 -8 H-25 L-11 -26 H-20 L-8 -46 H-15Z" fill={c} /></> : <><path d="M-5 0 L-3 -34 H4 L7 0Z" fill="#33220f" /><circle cy="-46" r="20" fill={c} /><circle cx="-14" cy="-35" r="13" fill={c} /><circle cx="14" cy="-36" r="14" fill={c} /><circle cx="-5" cy="-53" r="9" fill="rgba(255,255,255,.07)" /></>}</g>; })}
          {[210, 330, 470].map((y, i) => <ellipse key={y} cx={300 + i * 210} cy={y} rx="330" ry="26" fill="#cfe8dd" opacity={night ? 0.1 : 0.14} />)}
        </svg>
        <span className="absolute left-3 top-2 rounded bg-black/60 px-2 py-0.5 text-xs font-bold text-stone-100">{night ? "Noite" : "Dia"} {day} de 5</span>
        {live.map(({ t, m, p }) => { const fight = p[2] === "em combate"; return (
          <button key={t.k} onClick={() => setPick(t.k)} aria-label={`Ver de perto ${m[0]?.team} de ${m[0]?.vname}`} className={`mata absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-1000 [transition-timing-function:steps(5)] hover:z-30 hover:brightness-125 ${p[2] === "eliminada" ? "opacity-40 grayscale" : ""}`} style={{ left: `${p[0]}%`, top: `${Y(p[1])}%`, zIndex: 10 + Math.round(p[1] / 8) }}>
            {fight && <span className="kv-pulse absolute -top-4 left-1/2 -translate-x-1/2 text-amber-300"><Icon name="sword" size={16} /></span>}
            <span className={`flex justify-center -space-x-2 drop-shadow-[0_3px_3px_#000] ${fight ? (t.k < (t.vs ?? 0) ? "kv-clash" : "kv-clash-r") : p[2] === "na torre" || p[2] === "eliminada" ? "" : "kv-hop"}`}>{m.map((n) => <span key={n.id} className={n.fate === "morto" ? "grayscale" : ""}><Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14 }} clan={clan(n.clan_id)} size={28} /></span>)}</span>
            {m[0] && <Placa n={m[0]} fight={fight} />}
          </button>); })}
      </div></div>
      <div className="max-h-[560px] space-y-1.5 overflow-y-auto">
        <p className="text-[11px] text-stone-500">Toque em uma equipe para ver de perto o que ela está vivendo.</p>
        {live.map(({ t, m, p }) => <button key={t.k} onClick={() => setPick(t.k)} className="block w-full rounded-lg border border-stone-800 bg-stone-950/60 p-2 text-left text-xs hover:border-emerald-800">
          <span className="flex items-center justify-between gap-2"><b className="truncate">{m[0]?.team}</b><span className={`shrink-0 text-[10px] ${p[2] === "na torre" ? "text-emerald-300" : p[2] === "em combate" ? "text-red-300" : p[2] === "eliminada" ? "text-stone-500" : "text-amber-200"}`}>{p[2]}</span></span>
          <span className="flex items-center gap-1 text-[10px] text-stone-500">{m[0] && <De n={m[0]} className="shrink-0" />}<span className="truncate">{m.map((n) => n.name + (n.fate === "morto" ? " †" : "")).join(", ")}</span></span></button>)}
      </div>
      {pick !== null && teams.some((t) => t.k === pick) && <ForestInside x={x} t={teams.find((t) => t.k === pick)!} clan={clan} clock={clock} onClose={() => setPick(null)} open={(n) => { setPick(null); open(n); }} />}
    </div>
  );
}

// ───────── 3ª e 4ª fases: arena ─────────
// Nas preliminares várias lutas correm ao mesmo tempo: cada uma vira um cartão leve e a animação só roda na luta aberta.
function LutaCartao({ d, x, clan, clock, meu, onClick }: { d: Duel; x: Exam; clan: ClanOf; clock: number; meu: boolean; onClick: () => void }) {
  const a = x.ninjas.find((n) => n.id === d.a), b = x.ninjas.find((n) => n.id === d.b);
  if (!a || !b) return null;
  const t = (clock - ms(d.s)) / 1000, done = d.w !== undefined && clock >= ms(d.e), last = d.h.filter((h) => h[0] <= t).at(-1), hp = last ? [last[3], last[4]] : [100, 100];
  const lado = (n: ExamNinja, i: 0 | 1) => <span className={`flex min-w-0 flex-1 flex-col gap-1.5 ${i ? "items-end text-right" : ""} ${done && d.w !== n.id ? "opacity-50" : ""}`}>
    <span className={`flex w-full min-w-0 items-center gap-2 ${i ? "flex-row-reverse" : ""}`}><Marcado n={n} size={40}><Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14, kekkei: n.kekkei }} clan={clan(n.clan_id)} size={40} country={n.village_id ? x.players[n.village_id]?.country : undefined} /></Marcado>
      <span className="min-w-0"><b className={`block truncate text-sm ${done && d.w === n.id ? "text-amber-300" : ""}`}>{n.name}</b><span className="flex text-[10px] text-stone-500"><De n={n} /></span></span></span>
    <span className={`flex h-2 w-full overflow-hidden rounded-full bg-stone-800 ${i ? "justify-end" : ""}`}><span className="h-full rounded-full" style={{ width: `${hp[i]}%`, background: corVida(hp[i]) }} /></span><span className="text-[11px] tabular-nums text-stone-300">{vidaTxt(hp[i], hpDe([n]))}</span></span>;
  return (
    <button type="button" data-luta={d.i} onClick={onClick} className={`block w-full rounded-xl border bg-stone-950/60 p-3 text-left hover:bg-stone-900 ${meu ? "border-orange-600" : "border-stone-800 hover:border-stone-600"}`}>
      <span className="mb-2 flex items-center justify-between gap-2 text-[11px]"><b className="uppercase tracking-wider text-orange-300">{meu ? "Sua vila está lutando" : d.r}</b><span className="tabular-nums text-stone-400">{done ? "encerrada" : t < 0 ? `começa em ${mmss(-t * 1000)}` : `lutando · ${mmss(t * 1000)}`}</span></span>
      <span className="flex items-start gap-3">{lado(a, 0)}<span className="shrink-0 pt-2.5 text-xs font-black text-stone-600">VS</span>{lado(b, 1)}</span>
      <span className="mt-2 flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate text-stone-400">{done ? `${d.w === a.id ? a.name : b.name} venceu!${d.f === "morto" ? " O adversário não resistiu." : d.f === "ferido" ? " O adversário saiu ferido." : ""}` : last ? `${last[1] === 1 ? a.name : b.name}: ${last[5]}!` : "Os dois se encaram…"}</span><span className="flex shrink-0 items-center gap-1 font-bold text-orange-300"><Icon name="aovivo" size={13} />Assistir</span></span>
    </button>);
}

function Arena({ x, clan, clock, open, watch, pick, setPick }: LiveProps & { watch: (d: Duel) => void; pick: number | null; setPick: (i: number | null) => void }) {
  const me = useGame().state?.village.id, dela = (d: Duel) => !!me && x.ninjas.some((n) => (n.id === d.a || n.id === d.b) && n.village_id === me), aberta = x.duels.find((d) => d.i === pick);
  const list = x.duels.filter((d) => d.p === x.live), run = list.filter((d) => ms(d.s) <= clock && clock < sai(d, list)), next = list.filter((d) => ms(d.s) > clock), past = list.filter((d) => clock >= sai(d, list)).reverse();
  return (
    <div className="space-y-3">
      {x.live === 3 && run.length > 0 ? <div><p className="mb-2 text-xs text-stone-400">Toque em uma luta para assistir. As outras continuam rolando.</p><div className="grid gap-3 lg:grid-cols-2">{[...run].sort((a, b) => Number(dela(b)) - Number(dela(a)) || a.i - b.i).map((d) => <LutaCartao key={d.i} d={d} x={x} clan={clan} clock={clock} meu={dela(d)} onClick={() => setPick(d.i)} />)}</div></div>
        : run.length > 0 ? <div className="mx-auto max-w-4xl">{run.map((d) => <DuelArena key={d.i} d={d} x={x} clan={clan} clock={clock} open={open} />)}</div> : next[0] ? <div className="mx-auto max-w-4xl"><DuelArena d={next[0]} x={x} clan={clan} clock={clock} open={open} /></div> : <p className="py-6 text-center text-sm text-stone-400">As lutas desta fase terminaram. Aguardando o anúncio dos juízes…</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        <div className="min-w-0"><h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">Próximas lutas</h3>{(run.length ? next : next.slice(1)).length === 0 ? <p className="text-xs text-stone-500">{x.live === 4 && next.length === 0 && run.length ? "Os próximos confrontos saem no fim desta rodada." : "Nenhuma."}</p> : <div className="space-y-2">{(run.length ? next : next.slice(1)).slice(0, 6).map((d) => <DuelView key={d.i} d={d} x={x} clan={clan} clock={clock} open={open} />)}</div>}</div>
        <div><h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">Já lutaram</h3>{past.length === 0 ? <p className="text-xs text-stone-500">Ninguém ainda.</p> : <div className="space-y-1">{past.map((d) => <DuelLine key={d.i} d={d} x={x} onClick={() => watch(d)} />)}</div>}</div>
      </div>
      {aberta && x.live === 3 && <Modal open wide onClose={() => setPick(null)} title="Luta ao vivo"><DuelArena key={aberta.i} d={aberta} x={x} clan={clan} clock={clock} open={(n) => { setPick(null); open(n); }} />
        {run.some((d) => d.i !== aberta.i) && <div className="mt-3 space-y-1 border-t border-stone-800 pt-3"><h3 className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{clock >= ms(aberta.e) ? "Lutando agora" : "Lutando ao mesmo tempo"}</h3>{run.filter((d) => d.i !== aberta.i).map((d) => <DuelLine key={d.i} d={d} x={x} onClick={() => setPick(d.i)} />)}</div>}</Modal>}
    </div>
  );
}
export function DuelLine({ d, x, onClick }: { d: Duel; x: Exam; onClick: () => void }) {
  const a = x.ninjas.find((n) => n.id === d.a), b = x.ninjas.find((n) => n.id === d.b);
  return <button onClick={onClick} className="flex w-full items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-left text-xs hover:bg-stone-900"><span className="w-16 shrink-0 text-[10px] text-stone-500">{d.r}</span>
    <span className="min-w-0 flex-1 truncate"><b className={d.w === d.a ? "text-amber-300" : "text-stone-500"}>{a?.name}</b> × <b className={d.w === d.b ? "text-amber-300" : "text-stone-500"}>{b?.name}</b></span>{d.f && <span className={d.f === "morto" ? "text-red-400" : "text-amber-400"}>{d.f}</span>}<Icon name="aovivo" size={13} /></button>;
}

type LiveProps = { x: Exam; clan: ClanOf; clock: number; open: (n: ExamNinja) => void };
const ambient = (live: number | null) => (live === 1 ? sfx.pencil() : live === 2 ? (Math.random() < 0.3 ? sfx.owl() : sfx.leaves()) : undefined);
export function ExamStage({ x, clan, clock, open, watch }: LiveProps & { watch: (d: Duel) => void }) {
  const [pick, setPick] = useState<number | null>(null);   // preliminares: a luta que está aberta
  const cues = useMemo<Cue[]>(() => !x.live ? [] : [
    ...x.log.filter((l) => l.p === x.live && l.at).map((l) => ({ at: ms(l.at!), play: l.k === "morte" || l.k === "morto" ? sfx.death : x.live === 1 ? sfx.gasp : /torre/.test(l.t) ? sfx.ok : /encontraram|deu de cara/.test(l.t) ? sfx.kunai : () => {} })),
    ...x.duels.filter((d) => d.p === x.live && (x.live !== 3 || d.i === pick)).flatMap((d) => [{ at: ms(d.s), play: sfx.gong }, ...d.h.map((h) => ({ at: ms(d.s) + h[0] * 1000, play: () => sfxMove(h[5]) })), { at: ms(d.e), play: sfx.win }])], [x, pick]);
  useCues(cues, clock);
  const beat = Math.floor(clock / 8000), live = x.live;
  useEffect(() => { if (live && document.visibilityState === "visible") ambient(live); }, [beat, live]);
  if (!x.live) return null;
  const i = x.live - 1, end = ms(x.times[i]) + x.mins[i] * 60000, log = x.log.filter((l) => l.p === x.live && l.at && ms(l.at) <= clock).slice(-40).reverse();
  return (
    <section className="panel mb-4 border-red-900">
      <div className="mb-3 flex flex-wrap items-center gap-2"><span className="kv-pulse rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black uppercase text-white">ao vivo</span><h2 className="font-bold">{x.live}ª fase: {EXAM_PH[i]}</h2>
        <span className="ml-auto text-xs tabular-nums text-stone-400">termina em {mmss(end - clock)}</span></div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600" style={{ width: `${Math.min(100, 100 - ((end - clock) / (x.mins[i] * 60000)) * 100)}%` }} /></div>
      {x.live === 1 ? <Classroom {...{ x, clan, clock, open }} /> : x.live === 2 ? <Forest {...{ x, clan, clock, open }} /> : <Arena {...{ x, clan, clock, open, watch, pick, setPick }} />}
      <div className="mt-3 border-t border-stone-800 pt-2"><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Narração</h3>
        <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">{log.map((l, k) => <li key={`${l.at}${l.t}`} className={l.k === "morto" || l.k === "morte" ? "text-red-300" : k === 0 ? "text-stone-100" : "text-stone-400"}><span className="mr-1.5 tabular-nums text-stone-600">{new Date(l.at!).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })}</span>{l.t}</li>)}{!log.length && <li className="text-stone-500">Começando…</li>}</ul></div>
    </section>
  );
}

// replay de uma luta já encerrada, em cerca de 24 segundos
export function DuelReplay({ d, x, clan, now, onClose, open }: { d: Duel | null; x: Exam; clan: ClanOf; now: number; onClose: () => void; open: (n: ExamNinja) => void }) {
  return d ? <Replay key={d.i} {...{ d, x, clan, now, onClose, open }} /> : null;
}
function Replay({ d, x, clan, now, onClose, open }: { d: Duel; x: Exam; clan: ClanOf; now: number; onClose: () => void; open: (n: ExamNinja) => void }) {
  const [from, setFrom] = useState(now), len = 24;
  const r = useMemo<Duel>(() => { const k = len / Math.max(1, (ms(d.e) - ms(d.s)) / 1000); return { ...d, s: new Date(from).toISOString(), e: new Date(from + len * 1000).toISOString(), h: d.h.map((h) => [h[0] * k, h[1], h[2], h[3], h[4], h[5]]) }; }, [d, from]);
  const cues = useMemo<Cue[]>(() => [{ at: from + 400, play: sfx.gong }, ...r.h.map((h) => ({ at: from + h[0] * 1000, play: () => sfxMove(h[5]) })), { at: from + len * 1000, play: sfx.win }], [r, from]);
  useCues(cues, now);
  return <Modal open wide onClose={onClose} title="Replay da luta"><DuelArena d={r} x={x} clan={clan} clock={now} open={open} /><button className="btn-ghost btn-sm mt-3 w-full" onClick={() => setFrom(now)}>Ver de novo</button></Modal>;
}
