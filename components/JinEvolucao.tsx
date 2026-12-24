"use client";
// Linha do controle da besta ao longo dos dias, com o poder de cada momento ao tocar.
import { LOC } from "@/lib/idioma";
import { useEffect, useRef, useState } from "react";
import { FORMAS, MARCOS } from "@/lib/jin";
import { fmt } from "@/lib/kv";

type P = [number, number, number];   // segundos, controle, poder
const H = 220, E = 34, D = 12, T = 12, B = 26;
const quando = (t: number) => new Date(t * 1000).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
export function Evolucao({ track, agora }: { track: P[]; agora: P }) {
  const [i, setI] = useState<number | null>(null), [W, setW] = useState(640), caixa = useRef<HTMLElement>(null), svg = useRef<SVGSVGElement>(null), l = [...track.filter((p) => p[0] < agora[0] - 600), agora];
  // desenha na largura real, para o texto ter o mesmo tamanho no celular e no computador
  useEffect(() => { const c = caixa.current; if (!c) return; const o = new ResizeObserver(() => setW(Math.max(260, Math.round(c.clientWidth)))); o.observe(c); return () => o.disconnect(); }, [l.length < 2]);
  if (l.length < 2) return <p className="text-sm text-stone-500">A linha aparece depois das primeiras horas. Hoje: {Math.round(agora[1])}% de controle e {fmt(agora[2])} de poder.</p>;
  const t0 = l[0][0], t1 = Math.max(l[l.length - 1][0], t0 + 3600), x = (t: number) => E + ((t - t0) / (t1 - t0)) * (W - E - D), y = (c: number) => T + (1 - c / 100) * (H - T - B);
  const perto = (cx: number) => { const r = svg.current!.getBoundingClientRect(), t = t0 + (((cx - r.left) / r.width) * W - E) / (W - E - D) * (t1 - t0); let k = 0; l.forEach((p, n) => { if (Math.abs(p[0] - t) < Math.abs(l[k][0] - t)) k = n; }); setI(k); };
  const q = i === null ? null : l[Math.min(i, l.length - 1)], fim = l[l.length - 1], linha = l.map((p, n) => `${n ? "L" : "M"}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("");
  return <figure ref={caixa} className="relative" data-evolucao><figcaption className="mb-1 text-xs text-stone-400">Controle da besta (%). As linhas finas marcam quando cada forma chega.</figcaption>
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y" role="img" aria-label={`Controle foi de ${Math.round(l[0][1])}% para ${Math.round(fim[1])}%`} onPointerMove={(e) => perto(e.clientX)} onPointerDown={(e) => perto(e.clientX)} onPointerLeave={() => setI(null)}>
      {MARCOS.map((m, k) => <g key={m}><line x1={E} x2={W - D} y1={y(m)} y2={y(m)} stroke="#44403c" strokeWidth="1" strokeDasharray={k ? "3 4" : undefined} /><text x={E - 6} y={y(m) + 4} textAnchor="end" fontSize="11" fill="#a8a29e">{m}</text>{k > 0 && <text x={E + 4} y={y(m) - 4} fontSize="11" fill="#a8a29e">{FORMAS[k].nome}</text>}</g>)}
      <path d={linha} fill="none" stroke="#fb923c" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {q && <line x1={x(q[0])} x2={x(q[0])} y1={T} y2={H - B} stroke="#78716c" />}{[fim, ...(q ? [q] : [])].map((p, k) => <circle key={k} cx={x(p[0])} cy={y(p[1])} r="4.5" fill="#fb923c" stroke="#1c1917" strokeWidth="2" />)}
      <text x={E} y={H - 8} fontSize="11" fill="#a8a29e">{quando(t0)}</text><text x={W - D} y={H - 8} textAnchor="end" fontSize="11" fill="#a8a29e">agora</text></svg>
    <p className="mt-1 text-xs tabular-nums text-stone-300">{q ? quando(q[0]) : "Agora"}: <b>{Math.round((q ?? fim)[1])}%</b> de controle, <b>{fmt((q ?? fim)[2])}</b> de poder</p></figure>;
}
