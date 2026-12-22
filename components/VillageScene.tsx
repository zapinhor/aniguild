"use client";
// A vila desenhada: a Torre do Kage no centro e em volta tudo o que já foi construído, em obra ou que ainda pode surgir.
import Link from "next/link";
import { memo, useMemo, useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { HospitalPanel } from "./Hospital";
import { NinjaFace } from "./NinjaFace";
import { Avatar, Modal } from "./ui";
import { workLevel } from "@/lib/work";
import { liveMood, thoughtNow } from "@/lib/mood";
import { BUILD_DESC, BUILD_LABEL, JOB_LABEL, KAGE_TITLES, age, facultyIds, fmt, rankName, roomOf, until, type GameState, type Resident } from "@/lib/kv";

const W = 1000, H = 610;
// lugar fixo de cada construção (x, y do chão)
const SPOT: Record<string, [number, number]> = {
  torre: [500, 352], templo: [232, 296], biblioteca: [655, 306], hospital: [345, 318], banco: [780, 318], torre_vigia: [912, 292], dojo: [150, 372], academia: [318, 412],
  delegacia: [695, 392], mercado: [500, 462], casa_cha: [650, 474], ferraria: [820, 404], fonte_termal: [92, 456], campo_treino: [212, 486], celeiro: [928, 440], fazenda: [842, 516], serraria: [68, 330], pedreira: [945, 356],
};
const KANJI: Record<string, string> = { fogo: "火", vento: "風", agua: "水", terra: "土", raio: "雷" };
export const LAND: Record<string, { g: [string, string]; hill: string; far: string; tree: string; accent: string }> = {
  fogo: { g: ["#4d7c3f", "#35592f"], hill: "#8a6a4a", far: "#5d7f56", tree: "#2f6b3c", accent: "#dc2626" },
  vento: { g: ["#c9a463", "#a37b41"], hill: "#b98a50", far: "#d2b27c", tree: "#7b8b3e", accent: "#0d9488" },
  agua: { g: ["#4b8074", "#325c58"], hill: "#5d7480", far: "#7e98a4", tree: "#2c6a63", accent: "#2563eb" },
  terra: { g: ["#8a7a4c", "#645533"], hill: "#7a5f45", far: "#97805e", tree: "#5a6b35", accent: "#65a30d" },
  raio: { g: ["#5e7d68", "#42594d"], hill: "#6b6f86", far: "#9aa0b8", tree: "#3d6655", accent: "#ca8a04" },
};
const depth = (y: number) => 0.62 + ((y - 270) / 290) * 0.52;
const hash = (n: number) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };

// terrenos das casas: espalhados em volta da torre, longe das construções, dos mais centrais para os mais distantes
const LOTS: [number, number][] = (() => {
  const out: [number, number][] = [], taken = Object.entries(SPOT).map(([k, [x, y]]) => [x, y, k === "torre" ? 88 : k === "fazenda" ? 74 : 56] as const);
  for (let i = 1; i < 6000 && out.length < 60; i++) {
    const x = 40 + hash(i) * 920, y = 282 + hash(i + 7777) * 258;
    if (((x - 500) / 480) ** 2 + ((y - 400) / 150) ** 2 > 1 || (Math.abs(x - 500) < 34 && y > 360)) continue;
    if (taken.some(([a, b, r]) => Math.hypot(x - a, (y - b) * 1.7) < r) || out.some(([a, b]) => Math.hypot(x - a, (y - b) * 1.9) < 42)) continue;
    out.push([x, y]);
  }
  return out.sort((a, b) => Math.hypot(a[0] - 500, (a[1] - 400) * 1.8) - Math.hypot(b[0] - 500, (b[1] - 400) * 1.8));
})();
const TREES = Array.from({ length: 70 }, (_, i) => { const a = hash(i + 50) * Math.PI * 2, r = 1.04 + hash(i + 90) * 0.22; return [500 + Math.cos(a) * 490 * r, 405 + Math.sin(a) * 158 * r, 0.7 + hash(i + 3) * 0.6]; }).filter(([x, y]) => y > 262 && y < 600 && x > -10 && x < 1010 && !(Math.abs(x - 500) < 60 && y > 500));

type Look = { night: boolean; lit: string; snow: boolean; accent: string };
const Roof = ({ w, y, h, c, snow }: { w: number; y: number; h: number; c: string; snow?: boolean }) => <g>
  <path d={`M${-w / 2 - 7} ${y} Q${-w / 4} ${y - h * 0.45} ${-w * 0.18} ${y - h} H${w * 0.18} Q${w / 4} ${y - h * 0.45} ${w / 2 + 7} ${y} Z`} fill={c} stroke="rgba(0,0,0,.35)" strokeWidth=".8" />
  <path d={`M${-w / 2 - 7} ${y} H${w / 2 + 7}`} stroke="rgba(255,255,255,.25)" strokeWidth="1.4" />
  {snow && <path d={`M${-w * 0.36} ${y - h * 0.62} Q${-w / 4} ${y - h * 0.8} ${-w * 0.18} ${y - h} H${w * 0.18} Q${w / 4} ${y - h * 0.8} ${w * 0.36} ${y - h * 0.62} Q${w * 0.2} ${y - h * 0.45} ${w * 0.1} ${y - h * 0.66} Q0 ${y - h * 0.4} ${-w * 0.12} ${y - h * 0.66} Q${-w * 0.22} ${y - h * 0.45} ${-w * 0.36} ${y - h * 0.62}Z`} fill="#f8fafc" />}
</g>;
const Win = ({ x, y, w = 6, h = 7, l }: { x: number; y: number; w?: number; h?: number; l: Look }) => <rect x={x - w / 2} y={y} width={w} height={h} rx="1" fill={l.lit} stroke="rgba(0,0,0,.4)" strokeWidth=".7" />;
const Box = ({ w, h, c }: { w: number; h: number; c: string }) => <g><rect x={-w / 2} y={-h} width={w} height={h} fill={c} stroke="rgba(0,0,0,.35)" strokeWidth=".8" /><rect x={w / 2 - w * 0.22} y={-h} width={w * 0.22} height={h} fill="rgba(0,0,0,.14)" /></g>;
const Sign = ({ x, y, t, c }: { x: number; y: number; t: string; c: string }) => <g><circle cx={x} cy={y} r="7.5" fill="#fef3c7" stroke={c} strokeWidth="1.8" /><text x={x} y={y + 3.4} fontSize="9.5" fontWeight="900" textAnchor="middle" fill={c} fontFamily="serif">{t}</text></g>;
const Smoke = ({ x, y }: { x: number; y: number }) => <g>{[0, 1, 2].map((i) => <circle key={i} className="kv-puff" cx={x} cy={y} r="4" fill="#e7e5e4" style={{ animationDelay: `${i * 1.1}s` }} />)}</g>;
const Door = ({ w = 8, h = 12, c = "#3b2415" }: { w?: number; h?: number; c?: string }) => <rect x={-w / 2} y={-h} width={w} height={h} rx="1" fill={c} />;

function House({ i, l }: { i: number; l: Look }) {
  const w = 28 + (i % 3) * 4, h = 17 + ((i * 7) % 3) * 3, roof = ["#b45309", "#9f1239", "#1d4e89", "#3f6212", "#7c2d12", "#5b4636"][(i * 5) % 6], wall = ["#e9d8b4", "#d9c39a", "#efe3cb", "#cdb58c"][(i * 3) % 4];
  return <g><Box w={w} h={h} c={wall} /><Door w={7} h={11} /><Win x={-w / 2 + 6} y={-h + 5} l={l} /><Win x={w / 2 - 6} y={-h + 5} l={l} /><Roof w={w} y={-h} h={13} c={roof} snow={l.snow} />{i % 4 === 0 && <><rect x={w * 0.18} y={-h - 17} width="4" height="9" fill="#57534e" />{l.night && <Smoke x={w * 0.18 + 2} y={-h - 19} />}</>}</g>;
}

function Building({ k, lv, l }: { k: string; lv: number; l: Look }) {
  const up = Math.min(lv, 6);
  switch (k) {
    case "torre": { const n = Math.max(1, up), base = 74 + n * 5; let y = 0; const red = "#b91c1c";
      return <g><ellipse cx="0" cy="2" rx={base * 0.8} ry="13" fill="rgba(0,0,0,.25)" />
        {Array.from({ length: Math.min(4, 1 + Math.ceil(n / 2)) }, (_, i) => { const w = base * (1 - i * 0.19), h = 26 - i * 2, yy = y; y -= h + 12; return <g key={i} transform={`translate(0 ${yy})`}><path d={`M${-w / 2} 0 V${-h} H${w / 2} V0 Q0 7 ${-w / 2} 0Z`} fill={i % 2 ? "#dc2626" : red} stroke="#450a0a" /><path d={`M${w * 0.28} 3 V${-h} H${w / 2} V0Z`} fill="rgba(0,0,0,.18)" />{[-0.32, -0.12, 0.12, 0.32].map((p) => <Win key={p} x={w * p} y={-h + 8} w={7} h={8} l={l} />)}<Roof w={w} y={-h} h={13} c="#d6a75c" snow={l.snow && true} /></g>; })}
        <g transform={`translate(0 ${y + 10})`}><circle r="13" cy="-8" fill="#fef3c7" stroke="#7f1d1d" strokeWidth="2.5" /><text y="-3" fontSize="16" fontWeight="900" textAnchor="middle" fill="#b91c1c" fontFamily="serif">影</text><path d="M0 -21 V-44" stroke="#57534e" strokeWidth="2" /><path className="kv-flag" d="M1 -44 L25 -39 L1 -31Z" fill={l.accent} /></g>
        <Door w={13} h={16} c="#450a0a" /></g>; }
    case "academia": return <g><Box w={74} h={26 + up * 2} c="#f1e3c2" /><Door w={11} h={15} /><g transform={`translate(0 ${-26 - up * 2})`}>{[-28, -17, 17, 28].map((x) => <Win key={x} x={x} y={8} l={l} />)}<Roof w={74} y={0} h={15} c="#c2410c" snow={l.snow} /></g><Sign x={0} y={-36 - up * 2} t="忍" c="#b91c1c" /></g>;
    case "hospital": return <g><Box w={58} h={30 + up * 3} c="#f8fafc" /><Door w={11} h={14} c="#0f766e" />{[-20, -9, 9, 20].map((x) => <Win key={x} x={x} y={-24 - up * 3} l={l} />)}<Roof w={58} y={-30 - up * 3} h={12} c="#0f766e" snow={l.snow} /><Sign x={0} y={-38 - up * 3} t="医" c="#0f766e" /></g>;
    case "delegacia": return <g><Box w={50} h={26 + up * 2} c="#cbd5e1" /><Door w={11} h={14} c="#1e3a8a" /><Win x={-16} y={-20} l={l} /><Win x={16} y={-20} l={l} /><Roof w={50} y={-26 - up * 2} h={13} c="#1e3a8a" snow={l.snow} /><Sign x={0} y={-35 - up * 2} t="警" c="#1e3a8a" /></g>;
    case "banco": return <g><Box w={46} h={28 + up * 3} c="#e7dcc0" />{[-17, -6, 6, 17].map((x) => <rect key={x} x={x - 2} y={-26 - up * 3} width="4" height={26 + up * 3} fill="#fffbeb" />)}<Roof w={46} y={-28 - up * 3} h={13} c="#a16207" snow={l.snow} /><Sign x={0} y={-37 - up * 3} t="両" c="#a16207" /></g>;
    case "biblioteca": return <g><Box w={54} h={24} c="#d6c4a1" /><Door w={10} h={13} /><Win x={-17} y={-17} l={l} /><Win x={17} y={-17} l={l} /><Roof w={54} y={-24} h={12} c="#4c1d95" snow={l.snow} /><g transform="translate(0 -34)"><Box w={30} h={9 + up * 3} c="#d6c4a1" /><Roof w={30} y={-9 - up * 3} h={11} c="#4c1d95" snow={l.snow} /></g><Sign x={0} y={-26} t="書" c="#4c1d95" /></g>;
    case "templo": return <g><path d="M-34 0 V-26 M34 0 V-26 M-42 -28 Q0 -22 42 -28 M-37 -20 H37" stroke="#dc2626" strokeWidth="5" fill="none" />{Array.from({ length: 1 + up }, (_, i) => <g key={i} transform={`translate(0 ${-8 - i * 17})`}><Box w={36 - i * 6} h={10} c="#fef3c7" /><Roof w={36 - i * 6} y={-10} h={9} c="#374151" snow={l.snow} /></g>)}</g>;
    case "dojo": return <g><Box w={66} h={24 + up * 2} c="#c8a878" /><path d={`M-26 0 V${-24 - up * 2} M-9 0 V${-24 - up * 2} M9 0 V${-24 - up * 2} M26 0 V${-24 - up * 2}`} stroke="#78350f" strokeWidth="2.5" /><Door w={14} h={15} /><Roof w={66} y={-24 - up * 2} h={17} c="#1f2937" snow={l.snow} /><Sign x={0} y={-35 - up * 2} t="武" c="#1f2937" /></g>;
    case "mercado": return <g>{Array.from({ length: 1 + up }, (_, i) => { const x = (i - up / 2) * 30, c = ["#dc2626", "#0ea5e9", "#f59e0b", "#16a34a"][i % 4]; return <g key={i} transform={`translate(${x} ${i % 2 ? 5 : 0})`}><rect x="-12" y="-9" width="24" height="9" fill="#92400e" />{[-8, -3, 2, 7].map((q, j) => <circle key={q} cx={q + 1} cy="-11" r="2.3" fill={["#f97316", "#84cc16", "#facc15", "#ef4444"][(j + i) % 4]} />)}<path d="M-12 -9 V-24 M12 -9 V-24" stroke="#57534e" strokeWidth="1.5" /><path d="M-15 -20 L-11 -29 H11 L15 -20Z" fill={c} /><path d="M-6 -20 L-4 -29 H1 L1 -20Z M7 -20 L6 -29 H11 L15 -20Z" fill="#fff7ed" /></g>; })}</g>;
    case "casa_cha": return <g><Box w={42} h={20 + up * 2} c="#fde8d0" /><Door w={9} h={13} c="#9d174d" /><Win x={-13} y={-16} l={l} /><Win x={13} y={-16} l={l} /><Roof w={42} y={-20 - up * 2} h={14} c="#be185d" snow={l.snow} />{[-22, 22].map((x) => <g key={x}><path d={`M${x} ${-19 - up * 2} v5`} stroke="#444" /><ellipse cx={x} cy={-11 - up * 2} rx="3.5" ry="4.5" fill={l.night ? "#fb923c" : "#ef4444"} /></g>)}<Sign x={0} y={-28 - up * 2} t="茶" c="#9d174d" /></g>;
    case "ferraria": return <g><Box w={46} h={24} c="#78716c" /><path d="M-9 0 V-13 Q0 -19 9 -13 V0Z" fill="#f97316" className="kv-pulse" /><Roof w={46} y={-24} h={12} c="#292524" snow={l.snow} /><rect x="11" y="-48" width="8" height="19" fill="#44403c" /><Smoke x={15} y={-50} /><Sign x={-12} y={-31} t="刀" c="#44403c" />{up > 1 && <path d="M-32 0 h10 l-2 -5 h4 v-3 h-14 v3 h4z" fill="#57534e" />}</g>;
    case "fonte_termal": return <g><ellipse rx={34 + up * 3} ry={13 + up} fill="#78716c" /><ellipse rx={28 + up * 3} ry={9 + up} fill="#67e8f9" opacity=".85" />{[-14, 0, 14].map((x) => <Smoke key={x} x={x} y={-6} />)}<g transform="translate(34 -4)"><Box w={24} h={14} c="#e9d8b4" /><Roof w={24} y={-14} h={10} c="#0369a1" snow={l.snow} /></g></g>;
    case "campo_treino": return <g><ellipse rx="46" ry="16" fill="#b08d57" opacity=".8" />{Array.from({ length: Math.min(5, 1 + up) }, (_, i) => <g key={i} transform={`translate(${-32 + i * 16} ${i % 2 ? 5 : -4})`}><path d="M0 0 V-19 M-6 -13 H6" stroke="#78350f" strokeWidth="4" /><circle cy="-21" r="4" fill="#d6a75c" /></g>)}<g transform="translate(38 0)"><path d="M0 2 V-12" stroke="#57534e" strokeWidth="2" /><circle cy="-15" r="8" fill="#fff" /><circle cy="-15" r="5" fill="#dc2626" /><circle cy="-15" r="2" fill="#fff" /></g></g>;
    case "torre_vigia": return <g><path d={`M-11 0 L-7 ${-44 - up * 8} M11 0 L7 ${-44 - up * 8} M-10 -12 L9 -30 M10 -12 L-9 -30`} stroke="#78350f" strokeWidth="3.5" /><g transform={`translate(0 ${-42 - up * 8})`}><Box w={26} h={12} c="#a16207" /><Win x={0} y={-10} w={12} h={6} l={l} /><Roof w={26} y={-12} h={12} c="#7c2d12" snow={l.snow} /></g></g>;
    case "celeiro": return <g><Box w={42} h={24 + up} c="#b45309" /><path d={`M-10 0 V-15 H10 V0 M-10 0 L10 -15 M10 0 L-10 -15`} stroke="#fef3c7" strokeWidth="1.6" fill="none" /><Roof w={42} y={-24 - up} h={17} c="#7f1d1d" snow={l.snow} />{Array.from({ length: up }, (_, i) => <ellipse key={i} cx={-30 + i * 6} cy="-2" rx="5" ry="4" fill="#e3c17a" stroke="#a16207" />)}</g>;
    case "fazenda": return <g>{Array.from({ length: 2 + up }, (_, i) => <g key={i} transform={`translate(${-10 + i * 3} ${-18 + i * 7})`}><path d="M-46 0 H46 L50 5 H-50Z" fill="#6b4423" />{Array.from({ length: 13 }, (_, j) => <path key={j} className="kv-sway" d={`M${-44 + j * 7.2} 1 q-2 -5 0 -8 q2 3 0 8`} fill={i % 2 ? "#84cc16" : "#eab308"} />)}</g>)}</g>;
    case "serraria": return <g><Box w={38} h={19} c="#a47148" /><Roof w={38} y={-19} h={11} c="#3f6212" snow={l.snow} />{Array.from({ length: 2 + up }, (_, i) => <g key={i} transform={`translate(${28 + (i % 3) * 8} ${-4 - Math.floor(i / 3) * 7})`}><circle r="4" fill="#d6a06a" stroke="#78350f" /><circle r="1.6" fill="none" stroke="#78350f" /></g>)}</g>;
    case "pedreira": return <g><path d="M-38 2 L-24 -22 L-8 -14 L4 -34 L22 -16 L38 2Z" fill="#78716c" stroke="#44403c" /><path d="M4 -34 L22 -16 L38 2 H10Z" fill="rgba(0,0,0,.18)" />{Array.from({ length: 1 + up }, (_, i) => <rect key={i} x={-34 + i * 11} y={-4 + (i % 2) * 4} width="9" height="7" fill="#a8a29e" stroke="#57534e" />)}</g>;
    default: return <House i={3} l={l} />;
  }
}
const Scaffold = ({ w = 40, h = 34 }: { w?: number; h?: number }) => <g className="kv-work"><path d={`M${-w / 2} 0 V${-h} M0 0 V${-h - 4} M${w / 2} 0 V${-h} M${-w / 2 - 3} ${-h * 0.35} H${w / 2 + 3} M${-w / 2 - 3} ${-h * 0.75} H${w / 2 + 3} M${-w / 2} ${-h * 0.35} L0 ${-h * 0.75} L${w / 2} ${-h * 0.35}`} stroke="#d6a75c" strokeWidth="2.6" fill="none" /><g className="kv-hammer" style={{ transformOrigin: "0 -6px" }}><path d="M0 -6 L13 -19" stroke="#78350f" strokeWidth="2.6" /><rect x="9" y="-26" width="11" height="7" fill="#a8a29e" transform="rotate(45 14 -22)" /></g></g>;

type Sel = { kind: "b"; k: string } | { kind: "r"; id: number };
const Scene = memo(function Scene({ s, hour, xmas, pick }: { s: GameState; hour: number; xmas: boolean; pick: (x: Sel) => void }) {
  const c = s.village.country, land = LAND[c] ?? LAND.fogo, night = hour >= 19 || hour < 5, dusk = !night && (hour >= 17 || hour < 7);
  const l: Look = { night, lit: night ? "#fde047" : dusk ? "#fcd34d" : "#475569", snow: xmas && c !== "vento", accent: land.accent };
  const lv = (k: string) => s.buildings[k]?.level ?? 0, making = (k: string) => !!s.buildings[k]?.building_until;
  const houses = Math.min(lv("casa"), LOTS.length), wall = lv("muralha");
  const sky = night ? ["#0b1026", "#28325c"] : dusk ? ["#7c3f58", "#f2a65a"] : ["#6cb6e8", "#d7eefa"];
  const items: { y: number; el: React.ReactNode }[] = [];
  for (const [k, [x, y]] of Object.entries(SPOT)) {
    if (!lv(k) && !making(k)) continue;
    const z = depth(y) * (k === "torre" ? 1.18 : 1.08);
    items.push({ y, el: <g key={k} data-build={k} role="button" aria-label={BUILD_LABEL[k]} tabIndex={0} className="kv-bld" onClick={() => pick({ kind: "b", k })} onKeyDown={(e) => e.key === "Enter" && pick({ kind: "b", k })} transform={`translate(${x} ${y}) scale(${z})`}>
      <ellipse rx="40" ry="8" cy="2" fill="rgba(0,0,0,.18)" />{lv(k) > 0 && <Building k={k} lv={lv(k)} l={l} />}{making(k) && <Scaffold w={k === "torre" ? 96 : 52} h={lv(k) ? 40 : 30} />}</g> });
  }
  for (let i = 0; i < houses + (making("casa") && houses < LOTS.length ? 1 : 0); i++) {
    const [x, y] = LOTS[i];
    items.push({ y, el: <g key={`h${i}`} data-build="casa" className="kv-bld" onClick={() => pick({ kind: "b", k: "casa" })} transform={`translate(${x} ${y}) scale(${depth(y)})`}><ellipse rx="21" ry="5" cy="1" fill="rgba(0,0,0,.18)" />{i < houses ? <House i={i} l={l} /> : <Scaffold w={34} h={26} />}</g> });
  }
  TREES.forEach(([x, y, z], i) => items.push({ y, el: <g key={`t${i}`} transform={`translate(${x} ${y}) scale(${z * depth(y)})`}><rect x="-2" y="-9" width="4" height="9" fill="#5b3a1e" />{c === "vento" ? <path d="M0 -8 V-26 M0 -16 H-7 V-22 M0 -13 H7 V-20" stroke={land.tree} strokeWidth="5" fill="none" strokeLinecap="round" /> : i % 2 ? <><circle cy="-19" r="12" fill={land.tree} /><circle cx="-4" cy="-22" r="7" fill="rgba(255,255,255,.08)" />{l.snow && <path d="M-10 -23 Q0 -37 10 -23 Q0 -28 -10 -23Z" fill="#f8fafc" />}</> : <><path d="M0 -40 L11 -19 H-11Z M0 -30 L14 -7 H-14Z" fill={land.tree} />{l.snow && <path d="M0 -40 L6 -29 L0 -32 L-6 -29Z" fill="#f8fafc" />}</>}</g> }));
  if (xmas) items.push({ y: 420, el: <g key="natal" transform="translate(424 424)"><rect x="-3" y="-8" width="6" height="8" fill="#5b3a1e" /><path d="M0 -58 L13 -38 H-13Z M0 -46 L18 -22 H-18Z M0 -32 L23 -7 H-23Z" fill="#14532d" />{[[-7, -40], [6, -41], [-10, -25], [2, -28], [11, -24], [-15, -10], [-3, -13], [8, -10], [17, -9]].map(([a, b], i) => <circle key={i} className="kv-pulse" style={{ animationDelay: `${i * 0.23}s` }} cx={a} cy={b} r="2.3" fill={["#fde047", "#ef4444", "#38bdf8"][i % 3]} />)}<path d="M0 -67 l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z" fill="#fde047" /></g> });
  items.sort((a, b) => a.y - b.y);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full min-w-[680px] select-none" role="group" aria-label={`Desenho da vila ${s.village.name}`}>
      <defs>
        <linearGradient id="vs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
        <radialGradient id="vs-g" cx=".5" cy=".35" r=".75"><stop offset="0" stopColor={land.g[0]} /><stop offset="1" stopColor={land.g[1]} /></radialGradient>
      </defs>
      <rect width={W} height="330" fill="url(#vs-sky)" />
      {night ? <>{Array.from({ length: 46 }, (_, i) => <circle key={i} cx={hash(i) * W} cy={hash(i + 40) * 190} r={0.6 + hash(i + 9)} fill="#fff" opacity=".8" />)}<circle cx="820" cy="70" r="27" fill="#fef9c3" /><circle cx="830" cy="63" r="24" fill={sky[0]} opacity=".85" /></> : <circle cx="830" cy={dusk ? 165 : 72} r="30" fill={dusk ? "#fde68a" : "#fff7c2"} />}
      {!night && [[140, 60, 1], [430, 42, 0.8], [650, 95, 1.1]].map(([x, y, z], i) => <g key={i} className="kv-cloud" style={{ animationDelay: `${-i * 21}s` }}><path transform={`translate(${x} ${y}) scale(${z})`} d="M-40 10 Q-44 -6 -24 -6 Q-18 -24 4 -18 Q22 -28 32 -8 Q50 -8 46 10Z" fill="#fff" opacity=".75" /></g>)}
      <path d="M0 235 L90 165 L170 215 L260 150 L330 225 H700 L770 160 L850 215 L930 145 L1000 205 V330 H0Z" fill={land.far} opacity=".75" />
      {/* monumento dos Kages: a montanha atrás da torre ganha rostos conforme a patente */}
      <path d="M262 300 L300 172 Q350 112 420 122 L455 108 L548 110 L590 124 Q664 114 702 176 L742 300Z" fill={land.hill} stroke="rgba(0,0,0,.25)" />
      <path d="M702 176 L742 300 H640 L655 130Z" fill="rgba(0,0,0,.14)" />
      {l.snow && <path d="M300 172 Q350 112 420 122 L455 108 L548 110 L590 124 Q664 114 702 176 Q660 142 620 152 Q560 128 500 136 Q430 130 390 148 Q340 140 300 172Z" fill="#f8fafc" />}
      {Array.from({ length: Math.min(4, Math.max(0, lv("torre") - 1)) }, (_, i) => <g key={i} transform={`translate(${380 + i * 80} 186)`} opacity=".9"><path d="M-24 -20 Q-20 -42 0 -40 Q20 -42 24 -20 L20 14 Q0 34 -20 14Z" fill="rgba(255,255,255,.16)" stroke="rgba(0,0,0,.35)" strokeWidth="1.5" /><path d="M-24 -20 L-14 -30 L-5 -20 L4 -31 L13 -20 L24 -22" stroke="rgba(0,0,0,.4)" strokeWidth="2" fill="none" /><path d="M-14 -7 H-4 M4 -7 H14 M0 -4 L-3 6 H2 M-7 14 Q0 17 7 14" stroke="rgba(0,0,0,.45)" strokeWidth="2.2" fill="none" /></g>)}
      <path d={`M0 268 Q250 240 500 250 T1000 262 V${H} H0Z`} fill="url(#vs-g)" />
      {l.snow && <path d={`M0 268 Q250 240 500 250 T1000 262 V${H} H0Z`} fill="#eef4fa" opacity=".6" />}
      {(c === "agua" || c === "fogo") && <path d="M-10 545 C120 505 170 575 300 560 S420 610 500 618" stroke="#5fb4d6" strokeWidth="17" fill="none" opacity=".85" />}
      <g fill="none" stroke={l.snow ? "#c9b795" : "#d2b583"} strokeLinecap="round" opacity=".85"><path d={`M500 ${H} V360`} strokeWidth="34" /><ellipse cx="500" cy="410" rx="335" ry="88" strokeWidth="13" /><path d="M165 410 H835 M250 350 L745 470 M750 348 L250 472" strokeWidth="9" /></g>
      <ellipse cx="500" cy="425" rx="96" ry="34" fill={l.snow ? "#d8c9ab" : "#dcc293"} />
      {items.map((x) => x.el)}
      {/* muralha e portão */}
      {wall > 0 && [[8, 452], [548, 992]].map(([a, b], i) => <g key={i} data-build="muralha" className="kv-bld" onClick={() => pick({ kind: "b", k: "muralha" })}><rect x={a} y={574 - wall * 4} width={b - a} height={26 + wall * 4} fill="#8d8478" stroke="#44403c" />{Array.from({ length: 15 }, (_, j) => <rect key={j} x={a + 4 + j * 29.6} y={568 - wall * 4} width="17" height="9" fill="#a39a8c" stroke="#44403c" />)}<path d={`M${a} 588 H${b}`} stroke="rgba(0,0,0,.25)" /></g>)}
      {making("muralha") && [150, 850].map((x) => <g key={x} transform={`translate(${x} 598)`}><Scaffold w={70} h={40} /></g>)}
      <g transform="translate(500 602)"><rect x="-47" y="-52" width="12" height="52" fill="#15803d" stroke="#052e16" /><rect x="35" y="-52" width="12" height="52" fill="#15803d" stroke="#052e16" /><path d="M-62 -51 Q0 -62 62 -51 L54 -66 H-54Z" fill="#b91c1c" stroke="#450a0a" /><circle cy="-62" r="10" fill="#fef3c7" stroke="#7f1d1d" strokeWidth="2" /><text y="-57.5" fontSize="12" fontWeight="900" textAnchor="middle" fill={land.accent} fontFamily="serif">{KANJI[c] ?? "忍"}</text></g>
      {night && <rect width={W} height={H} fill="#0b1026" opacity=".28" pointerEvents="none" />}
      {l.snow && <g pointerEvents="none">{Array.from({ length: 40 }, (_, i) => <circle key={i} className="kv-snow" cx={hash(i + 200) * W} cy={-10} r={1.4 + hash(i + 5) * 1.8} fill="#fff" opacity=".85" style={{ animationDelay: `${-hash(i + 77) * 14}s`, animationDuration: `${9 + hash(i + 31) * 8}s` }} />)}</g>}
    </svg>
  );
});

// quem está em cada construção agora e o que ela está fazendo
const WORKERS: Record<string, string> = { fazenda: "agricultor", serraria: "lenhador", pedreira: "mineiro", ferraria: "ferreiro", mercado: "comerciante", delegacia: "policial" };
type Who = { r: Resident; note: string };
function inside(b: string, s: GameState, now: number): { title?: string; who: Who[]; empty?: string; facts: string[] } {
  const home = s.residents.filter((r) => r.status === "morador"), t = (x?: string | null) => (x ? new Date(x).getTime() : 0), j = WORKERS[b];
  if (j) return { title: `Trabalhando aqui`, who: home.filter((r) => r.job === j).map((r) => ({ r, note: t(r.injured_until) > now ? "ferido" : `${JOB_LABEL[j]} nível ${workLevel(r, j)}` })), empty: `Nenhum ${JOB_LABEL[j].toLowerCase()} na vila.`, facts: b === "delegacia" ? [`Defesa: cada policial soma força à vila`] : [] };
  const happy = Math.round(home.reduce((a, r) => a + r.happiness, 0) / Math.max(1, home.length)), out = (x: { done: boolean }[]) => x.filter((m) => !m.done).length;
  switch (b) {
    case "academia": { const f = facultyIds(s.village), st = home.filter((r) => r.role === "ninja" && r.rank < 0); return { title: "Na academia", who: [...home.filter((r) => f.includes(r.id)).map((r) => ({ r, note: r.id === s.village.director_id ? "Direção" : "Professor(a)" })), ...st.map((r) => ({ r, note: `Estudante · ${r.prep ?? 0}%` }))], empty: "Sem professores nem estudantes.", facts: [] }; }
    case "campo_treino": case "fonte_termal": return { title: "Descansando", who: home.filter((r) => t(r.rest_until) > now && t(r.busy_until) < now).map((r) => ({ r, note: `pronto em ${until(r.rest_until!, now)}` })), empty: "Ninguém cansado agora.", facts: [] };
    case "muralha": return { title: "Escalados na defesa", who: home.filter((r) => r.defender).map((r) => ({ r, note: `poder ${r.power}` })), empty: "Ninguém escalado na defesa.", facts: [] };
    case "torre": return { title: "No comando", who: home.filter((r) => r.is_kage).map((r) => ({ r, note: t(r.busy_until) > now ? "em treino ou batalha" : "Kage no gabinete" })), empty: "A vila está sem Kage.", facts: [`${out(s.missions)} missões e ${out(s.expeditions)} expedições em andamento`] };
    case "torre_vigia": { const ids = new Set(s.expeditions.filter((e) => !e.done).flatMap((e) => e.ninja_ids)); return { title: "Em expedição", who: home.filter((r) => ids.has(r.id)).map((r) => ({ r, note: `volta em ${until(r.busy_until, now)}` })), empty: "Nenhuma expedição em andamento.", facts: [] }; }
    case "biblioteca": case "dojo": { const ids = new Set(s.missions.filter((e) => !e.done).flatMap((e) => e.ninja_ids)); return { title: "Em missão", who: home.filter((r) => ids.has(r.id)).map((r) => ({ r, note: `${rankName(r.rank)} · volta em ${until(r.busy_until, now)}` })), empty: "Nenhuma missão em andamento.", facts: [] }; }
    case "casa": { const room = roomOf(s); return { who: [], facts: [`${home.length} moradores`, room > 0 ? `${room} vagas livres` : "vila cheia: construa mais casas"] }; }
    case "templo": case "casa_cha": return { who: [], facts: [`Felicidade média: ${happy}%`] };
    case "banco": return { who: [], facts: [`Tesouro: ${fmt(s.village.ryo)} ryō`, `Imposto: ${s.village.tax}%`] };
    case "celeiro": return { who: [], facts: [`Estoque: ${fmt(s.village.food)} de comida`] };
    default: return { who: [], facts: [] };
  }
}

// moradores passeando: cada um vai e volta por um trecho da rua
const WALK: [number, number, number, number][] = [[44, 74, 56, 74], [30, 67, 45, 70], [56, 70, 72, 66], [50, 88, 50, 64], [22, 72, 36, 78], [64, 78, 78, 74], [38, 58, 30, 63], [60, 59, 70, 62], [46, 80, 34, 84], [55, 84, 66, 87]];
export function VillageScene() {
  const { state } = useGame();
  const now = useNow(), s = state!;
  const [sel, setSel] = useState<Sel | null>(null);
  const d = new Date(now), hour = d.getHours(), xmas = d.getMonth() === 11 && d.getDate() >= 10 || d.getMonth() === 0 && d.getDate() <= 6;
  const slot = Math.floor(now / 600000);
  const people = useMemo(() => { const home = s.residents.filter((r) => r.status === "morador" && !(r.busy_until && new Date(r.busy_until).getTime() > Date.now()) && age(r) >= 3); return [...home].sort((a, b) => hash(a.id + slot * 7) - hash(b.id + slot * 7)).slice(0, Math.min(WALK.length, 3 + Math.floor(home.length / 8))); }, [s.residents, slot]);
  const b = sel?.kind === "b" ? sel.k : null, r: Resident | null = sel?.kind === "r" ? s.residents.find((x) => x.id === sel.id) ?? null : null;
  const lvl = b ? s.buildings[b]?.level ?? 0 : 0, end = b ? s.buildings[b]?.building_until ?? null : null;
  const inn = b && lvl ? inside(b, s, now) : null;
  const works = Object.entries(s.buildings).filter(([, x]) => x.building_until);
  return (
    <section className="panel overflow-hidden p-0" data-tut="vila-visual">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm"><h2 className="font-bold">{s.village.name}</h2><span className="text-xs text-stone-400">{KAGE_TITLES[s.buildings.torre?.level ?? 1]} · {s.buildings.casa?.level ?? 0} casas · {Object.values(s.buildings).filter((x) => x.level > 0).length} tipos de construção</span>
        {works.length > 0 ? <span className="ml-auto text-xs text-amber-300">{works.length} em obra</span> : <Link href="/construcoes/" className="ml-auto text-xs text-red-400 hover:underline">construir algo novo →</Link>}</div>
      <div className="relative">
        <div className="overflow-x-auto [scrollbar-width:thin]" ref={(el) => { if (el && !el.dataset.ok) { el.dataset.ok = "1"; el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; } }}>
          <div className="relative min-w-[680px]">
            <Scene s={s} hour={hour} xmas={xmas} pick={setSel} />
            {people.map((p, i) => { const [x1, y1, x2, y2] = WALK[i]; return (
              <button key={p.id} aria-label={p.name} onClick={() => setSel({ kind: "r", id: p.id })} className="kv-walk absolute h-6 w-6 md:h-8 md:w-8" style={{ "--x1": `${x1}%`, "--y1": `${y1}%`, "--x2": `${x2}%`, "--y2": `${y2}%`, animationDuration: `${15 + (p.id % 9)}s`, animationDelay: `${-(p.id % 13)}s` } as React.CSSProperties}>
                <span className={`kv-hop block h-full w-full overflow-hidden rounded-full border-2 bg-stone-200 shadow-md ${p.is_kage ? "border-amber-400" : p.role === "ninja" ? "border-orange-700" : "border-stone-600"}`}>{p.image ? <img src={p.image} alt="" className="h-full w-full object-cover object-top" /> : <NinjaFace p={{ id: p.id, sex: p.sex, age: age(p), clan: s.clans.find((c) => c.id === p.clan_id)?.name, kekkei: p.kekkei, role: p.role, rank: p.rank, is_kage: p.is_kage, country: s.village.country }} />}</span>
              </button>); })}
          </div>
        </div>
        {sel && (b && !(b === "hospital" && lvl) || r) && (
          <div className="kv-pop absolute inset-x-2 bottom-2 rounded-xl border border-stone-700 bg-stone-950/95 p-3 text-sm shadow-xl sm:left-3 sm:right-auto sm:w-80">
            <button aria-label="Fechar" onClick={() => setSel(null)} className="absolute right-2 top-1.5 px-1 text-stone-500 hover:text-stone-200">✕</button>
            {b && <><b>{BUILD_LABEL[b]}</b> <span className="text-xs text-stone-400">{b === "casa" ? `${lvl} casa${lvl === 1 ? "" : "s"}` : lvl ? `nível ${lvl}` : "em construção"}</span><p className="mt-1 text-xs text-stone-300">{BUILD_DESC[b]}</p>
              {end && <p className="mt-1 flex items-center gap-1 text-xs text-amber-300"><Icon name="clock" size={13} />Obra termina em {until(end, now)}</p>}
              {inn && inn.facts.length > 0 && <p className="mt-1.5 text-xs text-stone-200">{inn.facts.join(" · ")}</p>}
              {inn?.title && <div className="mt-2 border-t border-stone-800 pt-2"><div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">{inn.title} ({inn.who.length})</div>
                {inn.who.length === 0 ? <p className="text-xs text-stone-500">{inn.empty}</p> : <div className="max-h-36 space-y-1 overflow-y-auto">{inn.who.map(({ r: p, note }) => <button key={p.id} onClick={() => setSel({ kind: "r", id: p.id })} className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left text-xs hover:bg-stone-800"><Avatar r={p} clan={s.clans.find((c) => c.id === p.clan_id)} size={24} /><b className="min-w-0 flex-1 truncate">{p.name}</b><span className="shrink-0 text-stone-400">{note}</span></button>)}</div>}</div>}
              <Link href={b === "academia" ? "/academia/" : b === "mercado" ? "/mercado/" : "/construcoes/"} className="mt-2 inline-block text-xs text-red-400 hover:underline">{b === "academia" ? "Ir para a Academia →" : b === "mercado" ? "Ir para o Mercado →" : "Ver em Construções →"}</Link></>}
            {r && <><b>{r.name}</b> <span className="text-xs text-stone-400">{Math.floor(age(r))} anos</span><p className="mt-1 text-xs italic text-stone-200">“{thoughtNow(r, s, liveMood(s, now).happy.get(r.id) ?? 50, now)}”</p></>}
          </div>)}
      </div>
      <Modal open={b === "hospital" && lvl > 0} wide onClose={() => setSel(null)} title={`Hospital · nível ${lvl}`}><HospitalPanel /></Modal>
    </section>
  );
}
