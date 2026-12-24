"use client";
// Cena de luta vista de perto: serve para a arena (1×1), a Floresta da Morte (3×3) e as provas da vila.
import { danoNum, hpDe, maxDoAlvo, selo, vidaTxt } from "@/lib/luta/vida";
import { useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "./ui";
import { OlhoDoCla } from "./Dote";
import { FX_COLOR, PROPRIAS, corDoGolpe, fxOf, type Fx as Kind } from "@/lib/jutsu";
import type { Clan } from "@/lib/kv";

export type Fighter = { id: number; name: string; sex: "M" | "F"; image: string | null; clan_id: number | null; tier?: number; age?: number | null; kekkei?: string | null; rank?: number; country?: string; hp?: number | null };
export type Hit = [number, 1 | 2, number, number, number, string, (string | null)?, number?, number?, (string | null)?];   // segundo, quem ataca, dano %, vida % do lado 1, vida % do lado 2, golpe, efeito (kv_move_fx, critico, cansado ou esquiva), chakra % e stamina % de quem bateu, rank (E a S)
// os três dojutsus: Sharingan, Byakugan e Rinnegan
export function Eye({ move, className }: { move: string; className?: string }) {
  const m = move.toLowerCase(), t = /byakugan/.test(m) ? "b" : /rinnegan|tenseigan|limbo/.test(m) ? "r" : "s";
  return <svg viewBox="-50 -30 100 60" className={className} style={{ filter: "drop-shadow(0 0 8px #ef4444)" }}><path d="M-48 0 Q0 -40 48 0 Q0 40 -48 0Z" fill={t === "r" ? "#c4b5fd" : "#f8fafc"} stroke="#0b0b0b" strokeWidth="3" />
    {t === "b" ? <><circle r="19" fill="#e9e5ff" stroke="#a5a0c8" strokeWidth="2" /><path d="M-48 0 l-10 -7 M-46 4 l-12 5 M48 0 l10 -7 M46 4 l12 5" stroke="#94a3b8" strokeWidth="2.5" /></> : t === "r" ? <g fill="none" stroke="#4c1d95" strokeWidth="2">{[6, 11, 16, 21].map((r) => <circle key={r} r={r} />)}<circle r="3" fill="#1e1b4b" /></g>
      : <g><circle r="20" fill="#dc2626" stroke="#0b0b0b" strokeWidth="2.5" /><circle r="12" fill="none" stroke="#7f1d1d" /><circle r="4.5" fill="#0b0b0b" /><g className="kv-tomoe">{[0, 120, 240].map((a) => <path key={a} transform={`rotate(${a}) translate(0 -12)`} d="M0 -4.5 A4.5 4.5 0 1 1 -4 2 Q-7 -2 -9 1 Q-7 -6 0 -4.5Z" fill="#0b0b0b" />)}</g></g>}</svg>;
}
function Fx({ kind, move }: { kind: Kind; move: string }) {
  const c = FX_COLOR[kind];
  return <svg viewBox="-50 -50 100 100" className="h-full w-full overflow-visible" style={{ filter: `drop-shadow(0 0 7px ${c})` }}>{
    kind === "fogo" ? <g><path d="M-46 0 Q-20 -30 18 -22 Q34 -14 38 0 Q34 14 18 22 Q-20 30 -46 0Z" fill="#ea580c" /><path d="M-26 0 Q-6 -18 18 -13 Q29 -7 30 0 Q28 8 18 13 Q-6 18 -26 0Z" fill="#fde047" /><circle cx="17" r="8" fill="#fffbeb" /></g>
    : kind === "raio" ? <g fill="none" stroke={c} strokeWidth="5" strokeLinejoin="round"><path d="M-48 6 L-24 -14 L-14 10 L8 -16 L14 8 L42 -6" /><path d="M-40 -14 L-18 4 L0 -10 L22 12 L40 4" strokeWidth="2.5" stroke="#fff" /><circle cx="30" r="13" fill="#e0f2fe" stroke={c} strokeWidth="3" /></g>
    : kind === "agua" ? <g fill="none" stroke={c} strokeLinecap="round"><path d="M-48 8 Q-34 -22 -18 4 T12 2 T40 -4" strokeWidth="13" /><path d="M-46 4 Q-32 -24 -16 0 T14 -2 T40 -8" strokeWidth="4" stroke="#e0f2fe" /><circle cx="40" cy="-22" r="4" fill="#bae6fd" stroke="none" /><circle cx="28" cy="24" r="3" fill="#bae6fd" stroke="none" /></g>
    : kind === "vento" ? <g fill="none" stroke={c} strokeWidth="5" strokeLinecap="round"><path d="M-30 -26 Q22 -34 36 0 Q22 34 -30 26" /><path d="M-40 -10 Q4 -18 16 0 Q4 18 -40 10" stroke="#fff" strokeWidth="3" /></g>
    : kind === "terra" ? <g fill={c} stroke="#44260f" strokeWidth="2">{[[-26, 10, 13], [-4, -12, 16], [18, 8, 19], [36, -16, 9], [-34, -14, 8]].map(([x, y, r], i) => <path key={i} d={`M${x - r} ${y} L${x - r * 0.4} ${y - r} L${x + r * 0.7} ${y - r * 0.7} L${x + r} ${y + r * 0.3} L${x} ${y + r}Z`} />)}</g>
    : kind === "arma" ? <g fill={c} stroke="#475569" strokeWidth="1.2">{[[-24, -16], [6, 0], [30, 17], [-34, 18]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><path className="kv-shuri" d="M0 -13 L3 -3 L13 0 L3 3 L0 13 L-3 3 L-13 0 L-3 -3Z" /></g>)}</g>
    : kind === "olho" ? <foreignObject x="-60" y="-40" width="120" height="80"><Eye move={move} className="h-full w-full" /></foreignObject>
    : kind === "rasengan" ? <g><circle r="34" fill="#1d4ed8" opacity=".35" /><circle r="26" fill="#60a5fa" /><circle r="13" fill="#eff6ff" /><g className="kv-tomoe" fill="none" stroke="#eff6ff" strokeWidth="3">{[0, 60, 120].map((a) => <ellipse key={a} rx="30" ry="11" transform={`rotate(${a})`} />)}</g></g>
    : kind === "madeira" ? <g fill="none" stroke="#7c4a1e" strokeLinecap="round"><path d="M-48 14 Q-20 -20 6 4 T44 -12" strokeWidth="11" /><path d="M-46 24 Q-10 4 14 18 T46 14" strokeWidth="7" /><path d="M6 4 l6 -22 M28 -4 l12 -18" strokeWidth="4" /><g fill="#65a30d" stroke="none"><circle cx="12" cy="-20" r="8" /><circle cx="41" cy="-24" r="8" /><circle cx="46" cy="12" r="6" /></g></g>
    : kind === "areia" ? <g fill={c}>{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={-44 + ((i * 37) % 90)} cy={-24 + ((i * 23) % 50)} r={3 + (i % 4) * 2.2} opacity={0.6 + (i % 3) * 0.2} />)}<path d="M-30 20 Q0 -34 34 -8 Q44 8 20 22Z" opacity=".85" /></g>
    : kind === "insetos" ? <g fill="#171717" stroke="#525252">{Array.from({ length: 24 }, (_, i) => <ellipse key={i} className="kv-bob" style={{ animationDelay: `${-i * 0.11}s` }} cx={-44 + ((i * 41) % 90)} cy={-28 + ((i * 29) % 58)} rx="5" ry="3" />)}</g>
    : kind === "sombra" ? <g fill="#0b1020" stroke={c} strokeWidth="2"><path d="M-48 26 Q-20 14 -8 18 Q4 -20 14 14 Q26 -34 34 10 Q46 -8 46 26Z" /></g>
    : kind === "ilusao" ? <g fill="none" stroke={c} strokeWidth="4"><circle r="38" opacity=".5" /><circle r="26" opacity=".75" /><circle r="14" /><path d="M0 -14 Q9 -6 0 0 Q-9 6 0 14 M-38 0 Q-18 -14 0 0 T38 0" /></g>
    : <path d="M0 -46 L9 -17 L36 -32 L20 -6 L48 2 L19 11 L32 38 L6 21 L-6 47 L-12 20 L-39 31 L-22 7 L-48 -4 L-19 -11 L-30 -38 L-7 -20Z" fill={c} stroke="#ea580c" strokeWidth="3" />}</svg>;
}

// ninja de corpo inteiro: a cabeça é o retrato, o corpo muda com a ação
function Body({ f, clan, size, act, side, color, onClick }: { f: Fighter; clan: Clan | null; size: number; act: "idle" | "atk" | "hit" | "ko" | "win"; side: 0 | 1; color: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Ver ${f.name}`} className={`relative block shrink-0 ${act === "ko" ? "kv-ko" : act === "atk" ? (side ? "kv-dash-l" : "kv-dash-r") : act === "hit" ? "kv-shake" : "kv-bob"}`} style={{ width: size, height: size * 1.75, animationDelay: act === "idle" ? `${-(f.id % 9) * 0.17}s` : undefined }}>
      <svg viewBox="0 0 80 140" className="absolute inset-0 h-full w-full overflow-visible" style={{ transform: side ? "scaleX(-1)" : undefined }}>
        <ellipse cx="40" cy="137" rx="30" ry="5" fill="rgba(0,0,0,.45)" />
        <path d={act === "atk" ? "M34 98 L14 122 L8 135 H22 L27 126 L44 106 M46 98 L64 114 L62 135 H76 L74 110 L52 92Z" : "M30 98 L22 135 H36 L41 108 L48 135 H62 L52 98Z"} fill="#1e2a44" stroke="#0b1220" strokeWidth="1.5" />
        <path d={act === "win" ? "M26 74 L8 44 L17 40 L34 66 M54 74 L72 44 L63 40 L46 66" : act === "atk" ? "M26 72 L6 84 L10 92 L32 84 M54 68 L80 64 L80 74 L54 82" : "M24 72 L15 98 L24 102 L32 82 M54 70 L68 86 L58 96 L50 84"} fill="#26365a" stroke="#0b1220" strokeWidth="1.5" />
        <path d="M22 66 Q40 58 58 66 L54 102 H26Z" fill={color} stroke="#0b1220" strokeWidth="1.5" /><path d="M40 62 V102 M29 76 H37 M43 76 H51" stroke="rgba(0,0,0,.4)" strokeWidth="2" /><path d="M25 96 H55 V102 H25Z" fill="#111827" />
      </svg>
      <span className="absolute left-1/2 top-0 -translate-x-1/2"><Avatar r={{ id: f.id, name: f.name, sex: f.sex, image: f.image, is_kage: false, tier: f.tier, age: f.age ?? 16, kekkei: f.kekkei, role: "ninja", rank: f.rank ?? 0 }} clan={clan} size={size * 0.86} country={f.country} /></span>
    </button>
  );
}

function Backdrop({ place }: { place: "arena" | "mata" | "patio" }) {
  if (place === "mata") return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs><linearGradient id="fm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a1f1a" /><stop offset=".6" stopColor="#1f4d3a" /><stop offset="1" stopColor="#0f2219" /></linearGradient><radialGradient id="fl"><stop offset="0" stopColor="#d9f99d" stopOpacity=".5" /><stop offset="1" stopColor="#d9f99d" stopOpacity="0" /></radialGradient></defs>
      <rect width="800" height="420" fill="url(#fm)" /><ellipse cx="430" cy="110" rx="300" ry="170" fill="url(#fl)" />
      {[70, 190, 330, 520, 640, 750].map((x, i) => <path key={i} d={`M${x - 16} 330 Q${x - 6} 170 ${x - 14} 0 H${x + 16} Q${x + 8} 180 ${x + 24} 330Z`} fill="#17362a" opacity=".8" />)}
      {[[10, 58], [770, 64], [255, 34], [585, 38]].map(([x, w], i) => <g key={i}><path d={`M${x - w} 372 Q${x - w * 0.35} 320 ${x - w * 0.45} 180 T${x - w * 0.6} -10 H${x + w * 0.6} Q${x + w * 0.35} 160 ${x + w * 0.5} 220 T${x + w * 1.1} 372 Q${x + w * 0.4} 350 ${x} 366 Q${x - w * 0.5} 350 ${x - w} 372Z`} fill="#2b2016" stroke="#120d08" strokeWidth="3" /><path d={`M${x - w * 0.2} 0 V330 M${x + w * 0.15} 20 V340`} stroke="#120d08" strokeWidth="2.5" opacity=".6" /></g>)}
      <path d="M0 40 Q120 110 250 34 T520 40 T800 26 V-5 H0Z" fill="#0b2418" /><path d="M120 60 Q180 150 262 90 M560 50 Q640 150 760 70" stroke="#2f6b3c" strokeWidth="5" fill="none" />
      <path d="M0 345 Q200 318 420 338 T800 330 V420 H0Z" fill="#1c3a26" /><path d="M0 378 Q240 352 480 372 T800 362 V420 H0Z" fill="#142a1b" />
      {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M${i * 38} 420 q-4 -${18 + (i % 4) * 8} 3 -${28 + (i % 5) * 7} q4 14 5 ${28 + (i % 5) * 7}Z`} fill={i % 2 ? "#2f6b3c" : "#20502f"} />)}
      {Array.from({ length: 9 }, (_, i) => <circle key={i} className="kv-pulse" style={{ animationDelay: `${i * 0.4}s` }} cx={60 + i * 86} cy={130 + ((i * 67) % 150)} r="2.6" fill="#fef08a" />)}
    </svg>);
  if (place === "patio") return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <rect width="800" height="420" fill="#2c3350" /><circle cx="640" cy="80" r="38" fill="#fef9c3" opacity=".9" /><path d="M0 240 L160 130 L300 210 L470 110 L640 220 L800 150 V420 H0Z" fill="#20263e" />
      {[90, 710].map((x) => <g key={x}><rect x={x - 70} y="170" width="140" height="130" fill="#7c2d12" stroke="#1c1917" strokeWidth="3" /><path d={`M${x - 100} 176 Q${x} 110 ${x + 100} 176Z`} fill="#292524" /><rect x={x - 16} y="230" width="32" height="70" fill="#1c1917" />{[-44, 44].map((q) => <rect key={q} x={x + q - 11} y="200" width="22" height="24" fill="#fcd34d" />)}</g>)}
      <rect x="180" y="250" width="440" height="50" fill="#57483a" /><path d="M180 250 H620" stroke="#a18a6b" strokeWidth="5" /><rect y="300" width="800" height="120" fill="#a98b5f" /><ellipse cx="400" cy="362" rx="330" ry="44" fill="#bd9e70" /><ellipse cx="400" cy="362" rx="330" ry="44" fill="none" stroke="#f5e6c8" strokeWidth="4" strokeDasharray="14 9" />
    </svg>);
  return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs><linearGradient id="aw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d2b2b" /><stop offset="1" stopColor="#41574f" /></linearGradient></defs>
      <rect width="800" height="420" fill="url(#aw)" />{Array.from({ length: 11 }, (_, i) => <rect key={i} x={i * 80 - 6} y="0" width="12" height="300" fill="rgba(0,0,0,.22)" />)}
      {/* plateia */}
      {[96, 122].map((y, r) => <g key={y}>{Array.from({ length: 33 }, (_, i) => <circle key={i} className="kv-bob" style={{ animationDelay: `${-((i * 7 + r * 3) % 11) * 0.13}s` }} cx={12 + i * 24.5 + r * 11} cy={y} r="8.5" fill={["#57534e", "#7c6f64", "#4b5563", "#6b4c3a", "#3f4a3a"][(i * 3 + r) % 5]} />)}</g>)}
      <rect y="130" width="800" height="15" fill="#7f1d1d" /><rect y="145" width="800" height="7" fill="#d6a75c" />
      {/* estátua das mãos em selo */}
      <g transform="translate(400 262)" fill="#8d9a8f" stroke="#2f3b35" strokeWidth="3"><path d="M-74 40 V-26 Q-74 -46 -54 -46 H54 Q74 -46 74 -26 V40Z" /><path d="M-26 -40 V-128 Q-26 -142 -14 -142 Q-3 -142 -3 -128 V-40 M3 -40 V-128 Q3 -142 14 -142 Q26 -142 26 -128 V-40" /><path d="M-70 -22 H-8 M-70 -4 H-8 M-70 14 H-8 M70 -22 H8 M70 -4 H8 M70 14 H8" fill="none" /></g>
      <rect y="300" width="800" height="120" fill="#b7a27c" /><path d="M0 300 H800" stroke="#5b4b33" strokeWidth="6" />{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${400 + (i - 4) * 90} 300 L${400 + (i - 4) * 210} 420`} stroke="rgba(0,0,0,.12)" strokeWidth="2.5" />)}<path d="M0 340 H800 M0 382 H800" stroke="rgba(0,0,0,.12)" strokeWidth="2.5" />
    </svg>);
}

export function FightScene({ a, b, h, t, win, end, clanOf, place, onPick, colors = ["#c2410c", "#1d4ed8"], beast, quiet }: {
  a: Fighter[]; b: Fighter[]; h: Hit[]; t: number; win: 1 | 2 | 0 | null; end: number; clanOf: (id: number | null) => Clan | null; place: "arena" | "mata" | "patio"; onPick?: (f: Fighter) => void; colors?: [string, string]; beast?: string; quiet?: string;
}) {
  const hits = h.filter((x) => x[0] <= t), last = hits[hits.length - 1], over = win !== null && t >= end, age = last ? t - last[0] : 99, hot = !over && last && age < 2.4 ? last : null, fx = hot ? fxOf(hot[5]) : "corpo", still = fx === "ilusao" || fx === "corpo" || fx === "olho" || fx === "sombra" || fx === "madeira";
  const team = (list: Fighter[], i: 0 | 1) => {
    const atk = hot && hot[1] === i + 1, hit = hot && hot[1] !== i + 1, who = last ? Math.round(last[0]) % list.length : 0, size = list.length > 1 ? 13 : 19;
    if (!list.length && beast) return <div className={`text-center ${hit ? "kv-shake" : atk ? "kv-dash-l" : "kv-bob"}`}><svg viewBox="0 0 200 130" className="w-[clamp(110px,30cqw,250px)]"><path d="M20 120 Q4 60 50 44 L44 14 L72 34 Q100 22 128 34 L156 14 L150 44 Q196 60 180 120Z" fill="#3b2a1a" stroke="#120d08" strokeWidth="3" /><path d="M62 62 l22 7 -20 8z M138 62 l-22 7 20 8z" fill="#fde047" /><path d="M60 92 Q100 112 140 92 L134 110 H66Z" fill="#450a0a" /><path d="M68 95 l5 10 6-8 M88 99 l5 9 6-8 M108 99 l5 9 6-8 M124 96 l5 9 5-10" fill="#fff" /></svg><div className="text-[11px] font-bold text-stone-200">{beast}</div></div>;
    return <div className={`flex ${i ? "flex-row-reverse" : ""} items-end`} style={{ gap: 0 }}>{list.map((f, k) => <div key={f.id} style={{ width: `clamp(${list.length > 1 ? 34 : 58}px, ${size}cqw, ${list.length > 1 ? 92 : 128}px)`, marginLeft: k && !i ? "-1.5%" : 0, marginRight: k && i ? "-1.5%" : 0 }}><Fit>{(s) => <Body f={f} clan={clanOf(f.clan_id)} size={s} side={i} color={colors[i]} onClick={onPick ? () => onPick(f) : undefined} act={over ? (win === i + 1 ? "win" : win === 0 ? "idle" : "ko") : hit && k === who ? "hit" : atk && k === who ? "atk" : "idle"} />}</Fit></div>)}</div>;
  };
  const hp = over && win ? [win === 1 ? last?.[3] ?? 100 : 0, win === 2 ? last?.[4] ?? 100 : 0] : last ? [last[3], last[4]] : [100, 100];
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-stone-700 sm:aspect-[16/8.4]" style={{ containerType: "inline-size" }}>
      <div className={`absolute inset-0 ${hot && (fx === "terra" || fx === "fogo" || fx === "rasengan" || hot[2] > 28) ? "kv-quake" : ""}`}><Backdrop place={place} /></div>
      {hot && <div key={`f${hot[0]}`} className="kv-flashbg pointer-events-none absolute inset-0" style={{ background: `radial-gradient(circle at ${hot[1] === 1 ? 74 : 26}% 65%, ${corDoGolpe(hot[5])}77, transparent 55%)` }} />}
      {quiet ? <p key={quiet} className="kv-pop absolute inset-x-[6%] top-[7%] mx-auto w-fit rounded-lg bg-black/70 px-3 py-1.5 text-center text-xs text-stone-100 sm:text-sm">{quiet}</p> : <div className="absolute inset-x-[4%] top-[4%] flex items-start gap-3">{[0, 1].map((i) => <div key={i} className={`flex-1 ${i ? "text-right" : ""}`}><div className={`h-3 overflow-hidden rounded-full border border-black/60 bg-stone-900/90 ${i ? "flex justify-end" : ""}`}><div className="h-full transition-all duration-500" style={{ width: `${hp[i]}%`, background: hp[i] > 50 ? "#4ade80" : hp[i] > 22 ? "#facc15" : "#ef4444" }} /></div><div className="mt-0.5 text-[11px] font-bold tabular-nums text-white [text-shadow:0_1px_3px_#000]">{vidaTxt(hp[i], hpDe(i ? b : a))}</div></div>)}</div>}
      <div className={`absolute inset-x-[7%] bottom-[7%] flex items-end ${quiet ? "kv-stroll justify-center" : "justify-between"}`}>{team(a, 0)}{team(b, 1)}</div>
      {hot && <>
        <div key={hot[0]} className={`pointer-events-none absolute top-[48%] h-[26%] w-[20%] ${still ? "kv-burst" : hot[1] === 1 ? "kv-shot-r" : "kv-shot-l"}`} style={still ? { left: hot[1] === 1 ? "68%" : "12%" } : undefined}><Fx kind={fx} move={hot[5]} /></div>
        <b key={`d${hot[0]}`} className="kv-float absolute text-2xl text-red-400 [text-shadow:0_2px_4px_#000] sm:text-3xl" style={{ left: hot[1] === 1 ? "76%" : "18%", top: "36%" }}>{hot[6] === "esquiva" ? "esquivou" : `−${danoNum(hot, maxDoAlvo(hot, a, b))}`}</b>
        <div key={`n${hot[0]}`} className="kv-move absolute inset-x-0 top-[20%] text-center"><span className="font-ninja inline-block border-y px-5 py-0.5 text-sm text-white sm:text-xl" style={{ background: `linear-gradient(90deg, transparent, ${corDoGolpe(hot[5])}aa, #000c, ${corDoGolpe(hot[5])}aa, transparent)`, borderColor: corDoGolpe(hot[5]) }}>{hot[5]}!{selo(hot) && ` · ${selo(hot)}`}</span>{fx === "olho" && (PROPRIAS.has(hot[5]) ? <OlhoDoCla clan={clanOf(PROPRIAS.get(hot[5])!.clan)} className="mx-auto mt-1 w-[clamp(70px,16cqw,130px)]" /> : <Eye move={hot[5]} className="mx-auto mt-1 w-[clamp(70px,16cqw,130px)]" />)}</div>
      </>}
    </div>
  );
}
// mede a coluna para desenhar o ninja no tamanho certo em qualquer tela
function Fit({ children }: { children: (s: number) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(60);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; const o = new ResizeObserver(() => setW(el.clientWidth)); o.observe(el); setW(el.clientWidth); return () => o.disconnect(); }, []);
  return <div ref={ref} className="w-full">{children(w)}</div>;
}
