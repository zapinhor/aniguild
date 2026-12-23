"use client";
// Desenho de cada construção com o nível atual: cresce, ganha lanternas, árvores, estandartes e brilho; o que ainda não existe aparece só em silhueta.
import { CASA, PREDIO, VILA } from "@/lib/vila";
import { LAND } from "./VillageScene";

const W = 260, H = 132, CHAO = 108;
export function PredioArte({ k, level, max, building, country }: { k: string; level: number; max: number; building: boolean; country: string }) {
  const l = LAND[country] ?? LAND.fogo, id = `pa-${k}`, tem = level > 0, t = Math.min(1, Math.max(0, (level - 1) / Math.max(1, Math.min(max, 6) - 1))), some = tem ? undefined : { filter: "brightness(0)", opacity: 0.38 };
  let predio: React.ReactNode;
  if (k === "casa") {
    const n = Math.max(1, Math.min(level, 11)), casas = Array.from({ length: n }, (_, i) => { const fundo = i >= 5, q = fundo ? Math.min(n, 11) - 5 : Math.min(n, 5), j = fundo ? i - 5 : i, x = W / 2 + (j - (q - 1) / 2) * (fundo ? 36 : 46); return { x, y: fundo ? CHAO - 18 : CHAO + 6, z: fundo ? 0.15 : 0.2, i }; }).sort((a, b) => a.y - b.y);
    predio = casas.map(({ x, y, z, i }) => { const c = i % 6, [w, h, ax, ay] = CASA[c]; return <image key={i} href={`${VILA}casa_${c + 1}.webp`} x={x - ax * z} y={y - ay * z} width={w * z} height={h * z} style={some} />; });
  } else if (k === "muralha") predio = <svg x="0" y={tem ? 18 - 14 * t : 18} width={W} height={H} viewBox="230 420 540 190" preserveAspectRatio="xMidYMax slice" style={some}><image href={`${VILA}muralha.webp`} width="1000" height="610" preserveAspectRatio="none" /></svg>;
  else { const p = PREDIO[k]; if (p) { const z = Math.min(88 / p.ay, 150 / p.w) * (tem ? 0.68 + 0.32 * t : 0.8); predio = <image href={`${VILA}${k}.webp`} x={W / 2 - p.ax * z} y={CHAO - p.ay * z} width={p.w * z} height={p.h * z} style={some} />; } }
  const arvore = (x: number, y: number, r: number) => <g key={x}><rect x={x - 1.5} y={y} width="3" height="8" fill="#4b2e1a" /><circle cx={x} cy={y - r * 0.6} r={r} fill={l.tree} /></g>, lanterna = (x: number) => <g key={x}><rect x={x - 1} y={CHAO - 4} width="2" height="14" fill="#292524" /><circle cx={x} cy={CHAO - 9} r="9" fill="#fde68a" opacity=".22" /><rect x={x - 4} y={CHAO - 14} width="8" height="10" rx="3" fill="#f97316" stroke="#7c2d12" /></g>;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="block h-full w-full" role="img" aria-label={tem ? `Nível ${level}` : "Ainda não construído"}>
      <defs><linearGradient id={`${id}-c`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b3a6b" /><stop offset="1" stopColor="#d98a5b" /></linearGradient><linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={l.g[0]} /><stop offset="1" stopColor={l.g[1]} /></linearGradient><radialGradient id={`${id}-l`}><stop offset="0" stopColor="#fde68a" stopOpacity=".9" /><stop offset="1" stopColor="#fde68a" stopOpacity="0" /></radialGradient></defs>
      <rect width={W} height={H} fill={`url(#${id}-c)`} /><path d="M0 92l44-30 40 22 46-36 52 34 38-24 40 26v48H0z" fill={l.far} opacity=".65" /><path d={`M0 90q130-14 260 0v${H - 90}H0z`} fill={`url(#${id}-g)`} />
      {tem && level >= 5 && k !== "muralha" && <circle cx={W / 2} cy="62" r="66" fill={`url(#${id}-l)`} />}
      {tem && level >= 3 && k !== "muralha" && [22, 238].map((x) => arvore(x, CHAO - 6, 11))}{tem && level >= 6 && k !== "muralha" && [44, 216].map((x) => arvore(x, CHAO - 12, 8))}
      {predio}
      {tem && level >= 2 && k !== "casa" && k !== "muralha" && [56, 204].map(lanterna)}
      {tem && level >= 4 && k !== "muralha" && k !== "casa" && [34, 226].map((x) => <g key={x}><path d={`M${x} ${CHAO + 8}V${CHAO - 46}`} stroke="#292524" strokeWidth="2" /><path d={`M${x} ${CHAO - 45}h14v24l-7-5-7 5z`} fill={l.accent} stroke="#1c1917" strokeWidth=".8" /></g>)}
      {building && <g className="kv-work" stroke="#a16207" strokeWidth="2.4" fill="none"><path d={`M84 ${CHAO + 4}V30M130 ${CHAO + 4}V24M176 ${CHAO + 4}V30M78 52h104M78 80h104`} /><path d="M84 80L130 52l46 28" strokeWidth="1.4" /></g>}
    </svg>);
}
