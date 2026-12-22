"use client";
// Exame Chunin ao vivo: sala da prova, Floresta da Morte e arena, com a ficha de cada ninja ao tocar nele.
import Link from "next/link";
import { useState } from "react";
import { Icon } from "./Icon";
import { Attrs, Avatar, ClanTag, Modal, TierTag, Traits } from "./ui";
import { COUNTRY_NAME, KAGE_TITLES, type Clan, type Resident } from "@/lib/kv";

export type ExamNinja = { id: number; resident_id: number | null; village_id: string | null; team_key: number; team: string; name: string; vname: string; sex: "M" | "F"; image: string | null; clan_id: number | null; tier: number;
  atk: number; def: number; chakra: number; intel: number; speed: number; charisma: number; power: number | null; kekkei: string | null; traits: string[] | null; age: number | null;
  p1: number; p2: number; p3: number; p4: number; total: number; place: number | null; out_phase: number | null; fate: "morto" | "ferido" | null; note: string | null; promoted: boolean; late?: boolean };
export type ExamLog = { p: number; t: string; at?: string; v?: string; r?: string; k?: string | null; n?: number; d?: number };
export type Duel = { i: number; p: number; r: string; a: number; b: number; s: string; e: string; w?: number; f?: string | null; h: [number, 1 | 2, number, number, number, string][] };
export type ForestTeam = { k: number; x: number; y: number; s: string; e: string; vs: number | null; won?: boolean; tower?: string | null };
export type Exam = { id: number; phase: number; live: number | null; resolved: boolean; extra: boolean; ends_at: string; times: string[]; mins: number[]; teams: number; villages: number; ninjas: ExamNinja[]; entrants: ExamNinja[]; log: ExamLog[]; duels: Duel[]; forest: ForestTeam[];
  players: Record<string, { village: string; country: string; player: string; torre: number; kage: string | null; avatar: string | null }>;
  results: { champion?: { name: string; vname: string }; best?: { phase: number; name: string; vname: string; pts: number }[]; promoted?: number; dead?: number } | null };
export type ClanOf = (id: number | null) => Clan | null;
export const EXAM_PH = ["Prova escrita", "Floresta da Morte", "Lutas preliminares", "Torneio final"];
const ms = (iso: string) => new Date(iso).getTime();
const mmss = (t: number) => { const s = Math.max(0, Math.round(t / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function Face({ n, clan, size, country, onClick, className = "" }: { n: ExamNinja; clan: ClanOf; size: number; country?: string; onClick?: () => void; className?: string }) {
  return <button type="button" onClick={onClick} aria-label={`Ver ${n.name}`} className={`shrink-0 rounded-full transition hover:brightness-125 ${n.fate === "morto" ? "grayscale" : ""} ${className}`}>
    <Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14, kekkei: n.kekkei }} clan={clan(n.clan_id)} size={size} country={country} /></button>;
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
        <div className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/60 p-2.5 text-sm">
          {p ? <>
            {p.avatar ? <img src={p.avatar} alt="" className="h-11 w-11 shrink-0 rounded-lg border-2 border-orange-600 object-cover object-top" /> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 border-orange-600 text-stone-500"><Icon name="perfil" size={20} /></span>}
            <div className="min-w-0"><div>Jogador: <b className="text-orange-200">{p.player}</b></div><div className="truncate text-xs text-stone-400"><b className="text-stone-200">{p.village}</b> · {COUNTRY_NAME[p.country]} · {KAGE_TITLES[p.torre] ?? "Vila"}{p.kage ? ` · Kage ${p.kage}` : ""}</div></div>
          </> : <><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 border-stone-700 text-stone-500"><Icon name="mapa" size={20} /></span>
            <div><b>{n.vname}</b><div className="text-xs text-stone-400">Vila NPC: esse genin não pertence a nenhum jogador.</div></div></>}
        </div>
        <Attrs r={n as unknown as Resident} />
        {n.traits && n.traits.length > 0 && <Traits traits={n.traits} />}
        {started ? <div className="grid grid-cols-5 gap-1.5 text-center">{EXAM_PH.map((l, i) => { const v = n[`p${i + 1}` as "p1"]; return <div key={l} className="rounded-lg bg-stone-900 p-1.5"><div className="font-bold tabular-nums">{v ? Math.round(v) : "—"}</div><div className="text-[9px] leading-tight text-stone-500">{["Escrita", "Floresta", "Prelim.", "Final"][i]}</div></div>; })}
          <div className="rounded-lg bg-orange-950/40 p-1.5"><div className="font-bold tabular-nums text-orange-200">{Number(n.total).toFixed(1).replace(".", ",")}</div><div className="text-[9px] text-stone-500">Média</div></div></div> : null}
        {duels.length > 0 && <div><div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Lutas</div>{duels.map((d) => { const o = by.get(d.a === n.id ? d.b : d.a); return (
          <button key={d.i} onClick={() => onDuel(d)} className="flex w-full items-center gap-2 border-t border-stone-800 py-1.5 text-left text-xs first:border-0 hover:bg-stone-900"><span className="text-stone-500">{d.r}</span><span>contra <b>{o?.name}</b> <span className="text-stone-500">({o?.vname})</span></span>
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
            {hit && <b key={last[0]} className="kv-float absolute -top-3 left-1/2 text-lg text-red-400">−{last[2]}</b>}</span>
          <button onClick={() => open(n)} className={`min-w-0 ${i ? "text-right" : "text-left"}`}><div className={`truncate font-bold ${big ? "" : "text-sm"} ${win ? "text-amber-300" : ""}`}>{n.name}</div><div className="truncate text-[10px] text-stone-500">{n.vname}{n.village_id && x.players[n.village_id] ? ` · ${x.players[n.village_id].player}` : ""}</div>{big && <div className="text-[10px] text-stone-400">poder {n.power}</div>}</button>
        </div>
        <div className={`mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone-800 ${i ? "flex justify-end" : ""}`}><div className="h-full rounded-full transition-all duration-700" style={{ width: `${hp[i]}%`, background: hp[i] > 50 ? "#4ade80" : hp[i] > 22 ? "#facc15" : "#ef4444" }} /></div>
        <div className="text-[10px] tabular-nums text-stone-500">{hp[i]} de vida</div>
      </div>);
  };
  return (
    <div className={big ? "rounded-xl border border-orange-900/70 bg-[radial-gradient(circle_at_50%_0%,rgba(234,88,12,.18),transparent_60%)] p-3 sm:p-4" : "rounded-xl border border-stone-800 bg-stone-950/60 p-2.5"}>
      <div className="mb-2 flex items-center justify-between text-[11px]"><b className="uppercase tracking-wider text-orange-300">{d.r}</b><span className="tabular-nums text-stone-400">{done ? "encerrada" : t < 0 ? `começa em ${mmss(-t * 1000)}` : `lutando · ${mmss(t * 1000)}`}</span></div>
      <div className="flex items-start gap-2 sm:gap-4">{Side(a, 0)}<div className={`shrink-0 pt-3 font-black text-stone-600 ${big ? "text-2xl" : ""}`}>VS</div>{Side(b, 1)}</div>
      {big && <div className="mt-2 min-h-[64px] space-y-0.5 text-xs text-stone-400">
        {done && <p className="font-bold text-amber-200">{d.w === a.id ? a.name : b.name} venceu!{d.f === "morto" ? ` ${d.w === a.id ? b.name : a.name} não resistiu ao golpe.` : d.f === "ferido" ? ` ${d.w === a.id ? b.name : a.name} saiu ferido.` : ""}</p>}
        {hits.slice(-3).reverse().map((h, i) => <p key={h[0]} className={i === 0 && !done ? "text-stone-100" : ""}><b>{h[1] === 1 ? a.name : b.name}</b>: {h[5]}! <span className="text-red-300">−{h[2]}</span></p>)}
        {!hits.length && t >= 0 && <p>Os dois se encaram…</p>}
      </div>}
    </div>
  );
}

// ───────── 1ª fase: sala da prova ─────────
function Classroom({ x, clan, clock, open }: LiveProps) {
  const s = ms(x.times[0]), f = (clock - s) / (x.mins[0] * 60000), q = Math.max(0, Math.min(10, Math.floor((f - 0.05) / 0.085) + 1)), over = f >= 0.95;
  const recent = new Map(x.log.filter((l) => l.p === 1 && l.n && l.at && clock - ms(l.at) < 25000 && clock >= ms(l.at)).map((l) => [l.n!, l.t]));
  return (
    <div>
      <div className="mb-3 rounded-lg border-4 border-[#5b3a1e] bg-[#1d3b2f] px-3 py-2 text-center font-mono text-sm text-emerald-50">{over ? "Entreguem as provas!" : q < 1 ? "Leiam as regras. A prova já vai começar." : q >= 10 ? "10ª pergunta: aceitar… ou desistir?" : `Pergunta ${q} de 10`}
        <div className="mt-1.5 flex justify-center gap-1">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`h-1.5 w-5 rounded-full ${i < q ? "bg-emerald-300" : "bg-emerald-950"}`} />)}</div></div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {[...x.ninjas].sort((a, b) => a.team_key - b.team_key).map((n, i) => {
          const out = n.out_phase === 1, ev = recent.get(n.id), caught = ev && ev.includes("pego");
          const ans = Math.max(0, Math.min(q, Math.round(q * (0.55 + Math.min(1, n.intel / 90) * 0.45))));
          return (
            <button key={n.id} onClick={() => open(n)} className={`relative rounded-lg border p-1.5 text-center transition ${out ? "border-red-950 bg-red-950/20 opacity-50" : ev ? "border-amber-500 bg-amber-950/40" : "border-stone-800 bg-stone-900/70 hover:border-stone-600"}`}>
              <span className={`mx-auto block w-fit ${!out && !over ? "kv-hop" : ""}`} style={{ animationDelay: `${(i % 7) * 0.13}s` }}><Avatar r={{ id: n.resident_id ?? 100000 + n.id, name: n.name, sex: n.sex, image: n.image, is_kage: false, tier: n.tier, role: "ninja", rank: 0, age: n.age ?? 14 }} clan={clan(n.clan_id)} size={36} /></span>
              <span className="mt-1 block truncate text-[11px] font-semibold">{n.name}</span><span className="block truncate text-[9px] text-stone-500">{n.vname}</span>
              <span className={`mt-0.5 block text-[9px] ${out ? "text-red-300" : ev ? "text-amber-300" : "text-stone-400"}`}>{out ? (n.note?.startsWith("desist") ? "desistiu" : "reprovado") : ev ? (caught ? "pego colando!" : "colando…") : over ? `nota ${Math.round(n.p1)}` : `${ans}/${q} respondidas`}</span>
            </button>);
        })}
      </div>
    </div>
  );
}

// ───────── 2ª fase: Área 44 ─────────
const TREES = Array.from({ length: 90 }, (_, i) => { const a = i * 2.399, r = 47 * Math.sqrt((i + 0.5) / 90); return [50 + r * Math.cos(a), 50 + r * Math.sin(a), 2 + ((i * 7) % 5) * 0.45]; }).filter(([x, y]) => Math.hypot(x - 50, y - 50) > 9);
function Forest({ x, clan, clock, open }: LiveProps) {
  const s = ms(x.times[1]), len = x.mins[1] * 60000, teams = x.forest;
  const pos = (t: ForestTeam, i: number): [number, number, string] => {
    const g = (i / teams.length) * Math.PI * 2 - Math.PI / 2, gate = [50 + 45 * Math.cos(g), 50 + 45 * Math.sin(g)], side = t.k < (t.vs ?? 0) ? -1 : 1;
    const meet = [t.x * 100 + side * 4.5, t.y * 100], a = ms(t.s), b = ms(t.e), mix = (p: number[], q: number[], f: number) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const wob = (k: number) => [Math.sin(clock / 9000 + t.k * k) * 2.2, Math.cos(clock / 7000 + t.k * k) * 2.2];
    if (clock < a) { const f = Math.max(0, (clock - s) / (a - s)), p = mix(gate, meet, f), w = wob(2); const m = Math.sin(f * Math.PI); return [p[0] + w[0] * m * 2, p[1] + w[1] * m * 2, "avançando na mata"]; }
    if (clock < b || t.won === undefined) return [meet[0], meet[1], "em combate"];
    const spot = [50 + 5 * Math.cos(g), 50 + 5 * Math.sin(g)];
    if (t.tower) { const e = ms(t.tower), from = t.won ? b : e - len * 0.05, f = Math.max(0, Math.min(1, (clock - from) / (e - from))), p = mix(meet, spot, f); return [p[0], p[1], f >= 1 ? "na torre" : t.won ? "indo para a torre" : "virou o jogo! indo para a torre"]; }
    const w = wob(3); return [meet[0] + side * 5 + w[0], meet[1] + 4 + w[1], clock > s + len * 0.95 ? "eliminada" : "sem pergaminho"];
  };
  const live = teams.map((t, i) => ({ t, m: x.ninjas.filter((n) => n.team_key === t.k && (n.out_phase === null || n.out_phase >= 2)), p: pos(t, i) }));
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_230px]">
      <div className="relative mx-auto aspect-square w-full max-w-[620px] overflow-hidden rounded-xl border-4 border-[#3b2a17] bg-[#10261a]">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <circle cx="50" cy="50" r="47" fill="#17382a" stroke="#6b5130" strokeWidth="1" strokeDasharray="2 1.2" />
          <path d="M8 30 C30 38 36 62 58 66 S84 82 92 72" fill="none" stroke="#2b6f8a" strokeWidth="2.6" opacity=".8" />
          {TREES.map(([a, b, r], i) => <circle key={i} cx={a} cy={b} r={r} fill={i % 3 ? "#1f5a3a" : "#2a6b43"} opacity=".75" />)}
          <circle cx="50" cy="50" r="7.5" fill="#2b2118" opacity=".85" />
          <path d="M46 53 h8 l-1-4 h-6z M47 49 h6 l-1-3.4 h-4z M48.3 45.6 h3.4 l-1.7-3z" fill="#b45309" stroke="#fde68a" strokeWidth=".3" />
          {live.filter((l) => l.p[2] === "em combate").map(({ t }) => <g key={t.k} className="kv-hit"><path transform={`translate(${t.x * 100} ${t.y * 100})`} d="M0-5 1.4-1.4 5 0 1.4 1.4 0 5-1.4 1.4-5 0-1.4-1.4z" fill="#fbbf24" /></g>)}
        </svg>
        {live.map(({ t, m, p }) => (
          <div key={t.k} className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-all duration-1000 ease-linear ${p[2] === "eliminada" ? "opacity-40 grayscale" : ""}`} style={{ left: `${p[0]}%`, top: `${p[1]}%` }}>
            <div className={`flex -space-x-2 ${p[2] === "em combate" ? (t.k < (t.vs ?? 0) ? "kv-clash" : "kv-clash-r") : p[2] === "na torre" || p[2] === "eliminada" ? "" : "kv-hop"}`}>{m.map((n) => <Face key={n.id} n={n} clan={clan} size={24} onClick={() => open(n)} />)}</div>
            <div className="mx-auto mt-0.5 w-fit max-w-[92px] truncate rounded bg-black/70 px-1 text-center text-[8px] text-stone-200">{m[0]?.team} · {m[0]?.vname}</div>
          </div>))}
      </div>
      <div className="max-h-[560px] space-y-1.5 overflow-y-auto">
        {live.map(({ t, m, p }) => <div key={t.k} className="rounded-lg border border-stone-800 bg-stone-950/60 p-2 text-xs">
          <div className="flex items-center justify-between gap-2"><b className="truncate">{m[0]?.team}</b><span className={`shrink-0 text-[10px] ${p[2] === "na torre" ? "text-emerald-300" : p[2] === "em combate" ? "text-red-300" : p[2] === "eliminada" ? "text-stone-500" : "text-amber-200"}`}>{p[2]}</span></div>
          <div className="truncate text-[10px] text-stone-500">{m[0]?.vname}{m[0]?.village_id && x.players[m[0].village_id] ? ` · ${x.players[m[0].village_id].player}` : ""}</div>
          <div className="mt-1 flex gap-1.5">{m.map((n) => <span key={n.id} className="relative"><Face n={n} clan={clan} size={28} onClick={() => open(n)} />{n.fate && <span className={`absolute -top-1 -right-1 text-[10px] font-black ${n.fate === "morto" ? "text-red-500" : "text-amber-400"}`}>{n.fate === "morto" ? "†" : "+"}</span>}</span>)}</div></div>)}
      </div>
    </div>
  );
}

// ───────── 3ª e 4ª fases: arena ─────────
function Arena({ x, clan, clock, open, watch }: LiveProps & { watch: (d: Duel) => void }) {
  const list = x.duels.filter((d) => d.p === x.live), run = list.filter((d) => ms(d.s) <= clock && clock < ms(d.e) + 6000), next = list.filter((d) => ms(d.s) > clock), past = list.filter((d) => clock >= ms(d.e) + 6000).reverse();
  return (
    <div className="space-y-3">
      {run.length > 0 ? run.map((d) => <DuelView key={d.i} d={d} x={x} clan={clan} clock={clock} open={open} big />) : next[0] ? <DuelView d={next[0]} x={x} clan={clan} clock={clock} open={open} big /> : <p className="py-6 text-center text-sm text-stone-400">As lutas desta fase terminaram. Aguardando o anúncio dos juízes…</p>}
      <div className="grid gap-3 md:grid-cols-2">
        <div><h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">Próximas lutas</h3>{(run.length ? next : next.slice(1)).length === 0 ? <p className="text-xs text-stone-500">{x.live === 4 && next.length === 0 && run.length ? "Os próximos confrontos saem no fim desta rodada." : "Nenhuma."}</p> : <div className="space-y-2">{(run.length ? next : next.slice(1)).slice(0, 6).map((d) => <DuelView key={d.i} d={d} x={x} clan={clan} clock={clock} open={open} />)}</div>}</div>
        <div><h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">Já lutaram</h3>{past.length === 0 ? <p className="text-xs text-stone-500">Ninguém ainda.</p> : <div className="space-y-1">{past.map((d) => <DuelLine key={d.i} d={d} x={x} onClick={() => watch(d)} />)}</div>}</div>
      </div>
    </div>
  );
}
export function DuelLine({ d, x, onClick }: { d: Duel; x: Exam; onClick: () => void }) {
  const a = x.ninjas.find((n) => n.id === d.a), b = x.ninjas.find((n) => n.id === d.b);
  return <button onClick={onClick} className="flex w-full items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1.5 text-left text-xs hover:bg-stone-900"><span className="w-16 shrink-0 text-[10px] text-stone-500">{d.r}</span>
    <span className="min-w-0 flex-1 truncate"><b className={d.w === d.a ? "text-amber-300" : "text-stone-500"}>{a?.name}</b> × <b className={d.w === d.b ? "text-amber-300" : "text-stone-500"}>{b?.name}</b></span>{d.f && <span className={d.f === "morto" ? "text-red-400" : "text-amber-400"}>{d.f}</span>}<Icon name="aovivo" size={13} /></button>;
}

type LiveProps = { x: Exam; clan: ClanOf; clock: number; open: (n: ExamNinja) => void };
export function ExamStage({ x, clan, clock, open, watch }: LiveProps & { watch: (d: Duel) => void }) {
  if (!x.live) return null;
  const i = x.live - 1, end = ms(x.times[i]) + x.mins[i] * 60000, log = x.log.filter((l) => l.p === x.live && l.at && ms(l.at) <= clock).slice(-40).reverse();
  return (
    <section className="panel mb-4 border-red-900">
      <div className="mb-3 flex flex-wrap items-center gap-2"><span className="kv-pulse rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black uppercase text-white">ao vivo</span><h2 className="font-bold">{x.live}ª fase: {EXAM_PH[i]}</h2>
        <span className="ml-auto text-xs tabular-nums text-stone-400">termina em {mmss(end - clock)}</span></div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600 transition-all duration-1000 ease-linear" style={{ width: `${Math.min(100, 100 - ((end - clock) / (x.mins[i] * 60000)) * 100)}%` }} /></div>
      {x.live === 1 ? <Classroom {...{ x, clan, clock, open }} /> : x.live === 2 ? <Forest {...{ x, clan, clock, open }} /> : <Arena {...{ x, clan, clock, open, watch }} />}
      <div className="mt-3 border-t border-stone-800 pt-2"><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Narração</h3>
        <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">{log.map((l, k) => <li key={`${l.at}${l.t}`} className={l.k === "morto" || l.k === "morte" ? "text-red-300" : k === 0 ? "text-stone-100" : "text-stone-400"}><span className="mr-1.5 tabular-nums text-stone-600">{new Date(l.at!).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>{l.t}</li>)}{!log.length && <li className="text-stone-500">Começando…</li>}</ul></div>
    </section>
  );
}

// replay de uma luta já encerrada, em cerca de 20 segundos
export function DuelReplay({ d, x, clan, now, onClose, open }: { d: Duel | null; x: Exam; clan: ClanOf; now: number; onClose: () => void; open: (n: ExamNinja) => void }) {
  const [t0, setT0] = useState<[number, number]>([-1, 0]);
  if (!d) return null;
  if (t0[0] !== d.i) setT0([d.i, now]);
  const len = ms(d.e) - ms(d.s), clock = t0[0] === d.i ? ms(d.s) + (now - t0[1]) * Math.max(1, len / 20000) : ms(d.s);
  return <Modal open onClose={() => { setT0([-1, 0]); onClose(); }} title="Replay da luta"><DuelView d={d} x={x} clan={clan} clock={clock} open={open} big /><button className="btn-ghost btn-sm mt-3 w-full" onClick={() => setT0([d.i, now])}>Ver de novo</button></Modal>;
}
