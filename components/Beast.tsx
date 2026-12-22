"use client";
// Bestas com cauda: desenho, luta ao vivo (1º ato: enfraquecer a besta; 2º ato: duplas disputam o selo) e faixa do evento.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useNow, useGame } from "./Game";
import { useRpc } from "./useRpc";
import { Avatar } from "./ui";
import { Icon } from "./Icon";
import { useCues, type Cue } from "@/lib/useCues";
import { sfx, sfxMove } from "@/lib/sfx";
import { until, type Clan } from "@/lib/kv";

export type BeastNinja = { id: number; name: string; sex: "M" | "F"; image: string | null; clan_id: number | null; tier: number; rank: number; is_kage: boolean; age: number; power: number };
export type BeastTeam = { i: number; v: string; vname: string; country: string; player: string; pow: number; n: BeastNinja[] };
export type BeastDuel = { i: number; r: string; a: number; b: number; s: number; e: number; w?: number; h: [number, 1 | 2, number, number, number, string][] };
export type BeastEvent = { id: number; tails: number; title: string; theme: string | null; starts_at: string; ends_at: string | null; status: number; winner: string | null; winner_name: string | null; t0: string | null; teams: BeastTeam[]; w: number | null;
  raid: { s: number; i: number; d: number; hp: number; t: string; b?: boolean }[]; duels: BeastDuel[]; mine?: number[]; entries?: { village_id: string; name: string; country: string; player: string; n: BeastNinja[] }[] };
export type BeastInfo = { tails: number; name: string; alias: string; about: string; color: string; village_id: string | null; village: string | null; unleashed_until: string | null; ready_at: string | null };
export type Beasts = { now: string; me: string; beasts: BeastInfo[]; event: BeastEvent | null; last: BeastEvent | null };

export function useBeasts() {
  const now = useNow(), [every, setEvery] = useState(0);
  const { data, reload } = useRpc<Beasts>("kv_beasts", undefined, every);
  const skew = useMemo(() => (data ? new Date(data.now).getTime() - Date.now() : 0), [data]), clock = now + skew, e = data?.event;
  const want = e && (e.status === 1 || new Date(e.starts_at).getTime() - clock < 20000) ? 5000 : 0;
  if (want !== every) setEvery(want);
  return { data, reload, clock };
}

// criatura de chamas: orelhas e tamanho do corpo variam, as caudas são contadas
export function BeastArt({ b, hurt, className = "" }: { b: Pick<BeastInfo, "tails" | "color" | "name">; hurt?: boolean; className?: string }) {
  const c = b.color, n = b.tails, cat = n === 2, ears = [1, 2, 9].includes(n), id = `bg${b.tails}`;
  const tails = Array.from({ length: n === 7 ? 1 : n }, (_, i) => { const a = n === 1 ? 0.35 : (n === 7 ? 0.2 : -1 + (2 * i) / (n - 1)), x = 150 + a * 96, y = 22 + Math.abs(a) * 38; return `M150 165 C${150 + a * 30} 120 ${x + (a >= 0 ? 34 : -34)} ${y + 62} ${x} ${y} C${x + (a >= 0 ? 2 : -2)} ${y + 56} ${150 + a * 58} 132 162 172Z`; });
  return (
    <svg viewBox="0 0 300 250" className={`${className} ${hurt ? "kv-shake" : ""}`} role="img" aria-label={`${b.name}, besta de ${n} cauda${n > 1 ? "s" : ""}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={cat ? "#0b2a5b" : "#1c1917"} /><stop offset=".45" stopColor={c} stopOpacity=".95" /><stop offset="1" stopColor={cat ? "#dbf4ff" : c} /></linearGradient>
        <radialGradient id={id + "a"}><stop offset="0" stopColor={c} stopOpacity=".5" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="150" cy="135" rx="148" ry="112" fill={`url(#${id}a)`} className="kv-pulse" />
      <g className="kv-tails">{tails.map((d, i) => <path key={i} d={d} fill={`url(#${id})`} opacity=".92" className="kv-sway" style={{ animationDelay: `${-i * 0.6}s` }} />)}</g>
      {/* corpo agachado */}
      <path d="M78 226 C66 176 98 138 150 138 C202 138 234 176 222 226 C214 240 196 236 192 218 C190 204 176 198 150 198 C124 198 110 204 108 218 C104 236 86 240 78 226Z" fill={`url(#${id})`} />
      <path d="M84 218 l-8 16 h30 l-4-14z M216 218 l8 16 h-30 l4-14z" fill={c} />{[78, 88, 98, 202, 212, 222].map((x) => <path key={x} d={`M${x} 232 l3 9 3-9z`} fill="#f8fafc" />)}
      {/* cabeça */}
      {n === 3 && <path d="M64 206 L70 160 L88 168 L100 128 L122 146 L150 108 L178 146 L200 128 L212 168 L230 160 L236 206Z" fill="#134e4a" stroke={c} strokeWidth="2" />}
      {n === 7 && <g fill={c} opacity=".45" stroke="#ecfccb"><path className="kv-sway" d="M120 150 C60 110 20 110 8 140 C30 176 80 182 120 170Z M118 142 C70 80 40 66 22 82 C30 120 78 146 118 156Z" /><path className="kv-sway" d="M180 150 C240 110 280 110 292 140 C270 176 220 182 180 170Z M182 142 C230 80 260 66 278 82 C270 120 222 146 182 156Z" /></g>}
      {n === 8 && <path d="M104 96 C60 96 42 66 54 34 C62 62 84 74 116 76Z M196 96 C240 96 258 66 246 34 C238 62 216 74 184 76Z" fill="#e7e5e4" stroke="#57534e" />}
      {n === 4 && <path d="M106 92 C86 70 88 44 104 28 C102 54 112 68 126 80Z M194 92 C214 70 212 44 196 28 C198 54 188 68 174 80Z M132 78 l8 -26 10 18 10 -18 8 26z" fill="#fde68a" stroke="#7f1d1d" />}
      {n === 5 && <path d="M118 84 C104 60 108 40 98 22 M108 52 L90 44 M182 84 C196 60 192 40 202 22 M192 52 L210 44" stroke="#f5f5f4" strokeWidth="6" fill="none" strokeLinecap="round" />}
      {n === 6 && <g stroke={c} strokeWidth="7" strokeLinecap="round"><path d="M126 90 L112 48 M174 90 L188 48" /><circle cx="112" cy="46" r="7" fill="#fff" stroke="none" /><circle cx="188" cy="46" r="7" fill="#fff" stroke="none" /></g>}
      {n === 7 && <path d="M150 86 L143 40 L128 26 M150 86 L157 40 L172 26" stroke="#3f6212" strokeWidth="8" fill="none" strokeLinecap="round" />}
      <path d={ears ? (n === 1 ? "M100 118 C88 86 96 66 112 70 C122 72 126 80 128 87 Q150 80 172 87 C174 80 178 72 188 70 C204 66 212 86 200 118 C202 156 178 178 150 178 C122 178 98 156 100 118Z" : n === 9 ? "M100 118 L80 38 L128 88 Q150 80 172 88 L220 38 L200 118 C202 156 172 182 150 182 C128 182 98 156 100 118Z" : "M100 118 L92 60 L126 88 Q150 80 174 88 L208 60 L200 118 C202 156 178 178 150 178 C122 178 98 156 100 118Z") : "M100 118 C100 92 124 80 150 80 C176 80 200 92 200 118 C202 156 178 178 150 178 C122 178 98 156 100 118Z"} fill={`url(#${id})`} />
      {n === 2 && <path d="M100 82 L99 104 L114 92Z M200 82 L201 104 L186 92Z" fill="#082f5f" opacity=".7" />}
      {(n === 1 || n === 9) && <path d="M106 114 Q124 98 146 124 Q126 144 106 114Z M194 114 Q176 98 154 124 Q174 144 194 114Z" fill="#1c1917" opacity=".75" />}
      {n === 4 && <ellipse cx="150" cy="150" rx="34" ry="24" fill="#fecaca" opacity=".55" />}
      <path d="M112 118 Q124 106 138 122 Q124 132 112 118Z" fill={cat ? "#a3e635" : "#fee2e2"} /><path d="M188 118 Q176 106 162 122 Q176 132 188 118Z" fill={cat ? "#fde047" : "#fee2e2"} />
      <ellipse cx="126" cy="119" rx="2.4" ry="6.5" fill="#0c0a09" /><ellipse cx="174" cy="119" rx="2.4" ry="6.5" fill="#0c0a09" />
      <path d="M145 138 h10 l-5 6z" fill="#0c0a09" /><path d="M122 150 Q150 166 178 150 Q172 172 150 172 Q128 172 122 150Z" fill="#1c0a0a" /><path d="M128 153 l4 9 4-6z M172 153 l-4 9 -4-6z M141 158 l3 6 3-5z M159 158 l-3 6 -3-5z" fill="#fff" />
      {cat && <g stroke="#e0f2fe" strokeWidth="1.3" opacity=".7"><path d="M108 140 L74 134 M108 146 L76 150 M192 140 L226 134 M192 146 L224 150" /></g>}
      <g fill={c} opacity=".8">{[[60, 190], [240, 186], [96, 40], [206, 34], [150, 16]].map(([x, y], i) => <path key={i} className="kv-puff" style={{ animationDelay: `${i * 0.6}s` }} d={`M${x} ${y} q-6 -8 0 -16 q6 8 0 16Z`} />)}</g>
    </svg>
  );
}

const pair = (t?: BeastTeam) => t?.n.map((x) => x.name).join(" e ") ?? "";
export function Pair({ t, clan, size = 34, className = "" }: { t: { n: BeastNinja[] }; clan: (id: number | null) => Clan | null; size?: number; className?: string }) {
  return <span className={`flex -space-x-2 ${className}`}>{t.n.map((x) => <span key={x.id} title={x.name} className="relative block"><Avatar r={{ ...x, role: "ninja" }} clan={clan(x.clan_id)} size={size} /></span>)}</span>;
}

export function BeastBattle({ e, b, clock, me, replay }: { e: BeastEvent; b: BeastInfo; clock: number; me: string; replay?: boolean }) {
  const { state } = useGame(), clan = (id: number | null) => state!.clans.find((c) => c.id === id) ?? null;
  const t = (clock - new Date(e.t0!).getTime()) / 1000, team = (i: number) => e.teams.find((x) => x.i === i);
  const seen = e.raid.filter((x) => x.s <= t), hp = [...seen].reverse().find((x) => !x.b)?.hp ?? 100, act2 = t >= 298, last = seen[seen.length - 1];
  const dmg = new Map<number, number>(), life = new Map<number, number>();
  seen.forEach((x) => (x.b ? life.set(x.i, x.hp) : dmg.set(x.i, (dmg.get(x.i) ?? 0) + x.d)));
  const rank = [...e.teams].sort((a, c) => (dmg.get(c.i) ?? 0) - (dmg.get(a.i) ?? 0));
  const duel = e.duels.find((d) => t < d.e + 9 && t >= d.s - 14), over = e.w !== null && t >= (e.duels[e.duels.length - 1]?.e ?? 300) + 4, win = over ? team(e.w!) : null;
  const cues = useMemo<Cue[]>(() => { const z = new Date(e.t0!).getTime(); return [{ at: z + 1000, play: sfx.roar }, { at: z + 299000, play: sfx.gong },
    ...e.raid.map((x) => ({ at: z + x.s * 1000, play: x.b ? sfx.roar : () => sfxMove(x.t) })), ...e.duels.flatMap((d) => [{ at: z + d.s * 1000, play: sfx.gong }, ...d.h.map((h) => ({ at: z + (d.s + h[0]) * 1000, play: () => sfxMove(h[5]) })), { at: z + d.e * 1000, play: sfx.win }])]; }, [e]);
  useCues(cues, clock);
  const hot = last && t - last.s < 2.2 ? last : null;
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-sky-900" style={{ background: `radial-gradient(circle at 50% 30%, ${b.color}33, transparent 60%), linear-gradient(#070b1a, #101a33 60%, ${e.theme === "natal" ? "#cbd5e1" : "#1c2b1f"} 62%, ${e.theme === "natal" ? "#94a3b8" : "#111c14"})` }}>
        {e.theme === "natal" && <div className="pointer-events-none absolute inset-0 overflow-hidden">{Array.from({ length: 26 }, (_, i) => <i key={i} className="kv-snow absolute top-[-8px] h-1 w-1 rounded-full bg-white" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.7) % 12}s` }} />)}</div>}
        <div className="relative mx-auto w-full max-w-xl px-3 pt-3">
          <div className="flex items-center gap-2 text-xs"><b className="text-sky-100">{b.name}</b><div className="h-3 flex-1 overflow-hidden rounded-full border border-black/50 bg-stone-900"><div className="h-full transition-all duration-700" style={{ width: `${hp}%`, background: `linear-gradient(90deg, #7f1d1d, ${b.color})` }} /></div><span className="w-10 text-right tabular-nums text-sky-100">{Math.round(hp)}%</span></div>
          {!duel || !act2 ? <>
            <div className="relative mx-auto w-2/3 max-w-[330px]"><BeastArt b={b} hurt={!!hot && !hot.b} className={act2 ? "opacity-60" : ""} />{hot && !hot.b && <b key={hot.s} className="kv-float absolute left-1/2 top-1/3 text-2xl text-amber-200">−{String(hot.d).replace(".", ",")}%</b>}</div>
            <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-2 pb-3">{e.teams.map((x) => { const h = life.get(x.i) ?? 100, on = hot?.i === x.i; return (
              <div key={x.i} className={`relative w-[88px] rounded-lg bg-black/60 p-1 text-center ${h <= 0 ? "opacity-45 grayscale" : ""}`}>
                <div className={`flex justify-center ${on ? (hot!.b ? "kv-shake" : "kv-leap") : h > 0 && !act2 ? "kv-hop" : ""}`}><Pair t={x} clan={clan} size={34} /></div>
                {on && <b key={hot!.s} className={`kv-float absolute -top-3 left-1/2 text-xs ${hot!.b ? "text-red-400" : "text-amber-200"}`}>{hot!.b ? `−${hot!.d}` : hot!.t}</b>}
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-900"><div className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${h}%` }} /></div>
                <div className={`truncate text-[10px] font-semibold ${x.v === me ? "text-orange-300" : "text-stone-100"}`}>{x.vname}</div>
              </div>); })}</div>
          </> : <SealDuel d={duel} a={team(duel.a)!} b={team(duel.b)!} beast={b} t={t} clan={clan} />}
        </div>
        {win && <div className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center"><div className="kv-reveal"><div className="flex justify-center"><Pair t={win} clan={clan} size={64} /></div><div className="font-ninja mt-2 text-xl text-amber-200">{win.vname} selou {b.name}!</div><p className="text-sm text-stone-300">{pair(win)} venceram a disputa.</p></div></div>}
      </div>
      <p className="text-center text-xs text-stone-400">{t < 0 ? `Começa em ${Math.ceil(-t)} s` : !act2 ? `1º ato: enfraquecer a besta · ${Math.max(0, Math.ceil(295 - t))} s. As 4 duplas de pé que mais ferirem ${b.name} disputam o selo.` : over ? "Luta encerrada." : `2º ato: ${duel ? duel.r : "as melhores duplas se preparam para disputar o selo"}.`}{replay ? " (replay)" : ""}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Dano na besta</h3>{rank.map((x, i) => <div key={x.i} className="flex items-center gap-2 border-b border-stone-800 py-1 text-xs"><span className="w-4 text-stone-500">{i + 1}</span><span className={`min-w-0 flex-1 truncate ${x.v === me ? "font-bold text-orange-300" : ""}`}>{x.vname} <span className="text-stone-500">· {pair(x)}</span></span><b className="tabular-nums">{(dmg.get(x.i) ?? 0).toFixed(1).replace(".", ",")}%</b></div>)}</div>
        <div><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Narração</h3><ul className="max-h-44 space-y-1 overflow-y-auto text-xs">
          {[...e.duels.filter((d) => d.w !== undefined && t >= d.e).map((d) => ({ s: d.e, x: `${team(d.w!)?.vname} venceu a ${d.r.toLowerCase()} contra ${team(d.w === d.a ? d.b : d.a)?.vname}.`, b: false })), ...seen.map((x) => ({ s: x.s, b: !!x.b, x: x.b ? `${b.name} ${x.t} e acertou ${pair(team(x.i))}${x.hp <= 0 ? ", que caíram!" : "."}` : `${pair(team(x.i))} (${team(x.i)?.vname}): ${x.t}, −${String(x.d).replace(".", ",")}%` }))].sort((x, y) => y.s - x.s).slice(0, 30).map((l, i) => <li key={i} className={l.b ? "text-sky-300" : i === 0 ? "text-stone-100" : "text-stone-400"}>{l.x}</li>)}</ul></div>
      </div>
    </div>
  );
}

function SealDuel({ d, a, b, beast, t, clan }: { d: BeastDuel; a: BeastTeam; b: BeastTeam; beast: BeastInfo; t: number; clan: (id: number | null) => Clan | null }) {
  const hits = d.h.filter((h) => d.s + h[0] <= t), l = hits[hits.length - 1], hot = l && t - d.s - l[0] < 2.2, done = t >= d.e && d.w !== undefined, hp = l ? [l[3], l[4]] : [100, 100];
  const side = (x: BeastTeam, i: 0 | 1) => { const hit = hot && l[1] === (i ? 1 : 2), atk = hot && !hit, won = done && d.w === x.i; return (
    <div className={`min-w-0 flex-1 text-center ${done && !won ? "opacity-50 grayscale" : ""}`}>
      <div className={`relative flex justify-center ${hit ? "kv-shake" : atk ? (i ? "kv-dash-l" : "kv-dash-r") : "kv-hop"}`}><Pair t={x} clan={clan} size={58} />{hit && <b key={l[0]} className="kv-float absolute -top-4 text-xl text-red-400">−{l[2]}</b>}</div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-900"><div className="h-full transition-all duration-500" style={{ width: `${hp[i]}%`, background: hp[i] > 50 ? "#4ade80" : hp[i] > 22 ? "#facc15" : "#ef4444" }} /></div>
      <div className={`mt-1 truncate text-sm font-bold ${won ? "text-amber-300" : "text-stone-100"}`}>{x.vname}</div><div className="truncate text-[11px] text-stone-300">{pair(x)}</div>
    </div>); };
  return <div className="pb-4"><div className="mx-auto w-1/3 max-w-[180px] opacity-70"><BeastArt b={beast} /></div><div className="mb-2 text-center text-sm font-bold text-amber-200">{d.r}</div>
    <div className="flex items-start gap-3 rounded-xl bg-black/60 p-3">{side(a, 0)}<span className="pt-4 text-xl font-black text-stone-400">×</span>{side(b, 1)}</div>
    {(done || hot || t < d.s) && <p className="mx-auto mt-2 w-fit rounded bg-black/70 px-2 text-center text-sm font-bold text-orange-200">{done ? `${d.w === a.i ? a.vname : b.vname} venceu!` : hot ? `${l[1] === 1 ? a.vname : b.vname}: ${l[5]}!` : t < d.s ? "As duplas se encaram…" : ""}</p>}</div>;
}

// faixa na tela da vila enquanto há inscrição aberta ou luta rolando
export function BeastBanner() {
  const { data, clock } = useBeasts();
  const e = data?.event, b = e && data!.beasts.find((x) => x.tails === e.tails);
  if (!e || !b) return null;
  const owns = data!.beasts.some((x) => x.village_id === data!.me);
  return (
    <Link href="/bestas/" className="panel kv-pop flex items-center gap-3 overflow-hidden border-sky-800 py-2" style={{ background: `linear-gradient(90deg, ${b.color}26, transparent), #0c0a09` }}>
      <BeastArt b={b} className="h-16 w-20 shrink-0" />
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 text-sm font-bold">{e.theme === "natal" && <span className="rounded bg-red-700 px-1.5 text-[10px] uppercase">Evento de Natal</span>}{b.name}, a besta de {b.alias}</div>
        <p className="text-xs text-stone-400">{e.status === 1 ? <b className="kv-pulse text-red-300">● A luta está ao vivo agora</b> : <>Aparece em {until(e.starts_at, clock)}. {owns ? "Sua vila já tem uma besta: desta vez só dá para assistir." : e.mine?.length ? "Sua dupla está inscrita." : "Escolha 2 ninjas para disputar."}</>}</p></div>
      <Icon name="besta" className="shrink-0 text-sky-300" />
    </Link>
  );
}
