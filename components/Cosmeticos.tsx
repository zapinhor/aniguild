"use client";
// Cosméticos do passe: tudo desenhado aqui, em SVG e CSS, e só com movimento de posição, giro e transparência (leve para o celular).
// Quem pediu menos movimento no aparelho vê tudo parado.
import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { BordaViva } from "./Vivos";
import { logoStore } from "@/lib/logos";
import { fotoUrl, olhoUrl, TITULOS } from "@/lib/passe";
import { fundoCss, type Cos } from "@/lib/premios";

const volta = (n: number, de = 0) => Array.from({ length: n }, (_, i) => de + (i * 360) / n), h = (n: number) => { const x = Math.sin(n * 78.23 + 4.7) * 43758.5453; return x - Math.floor(x); };
const FOLHA = "M0 -7 C5 -5 6 2 0 8 C-6 2 -5 -5 0 -7Z", PETALA = "M0 -5 C1 -3.500 2.500 -6 4 -3 C5 1 2 5 0 6 C-2 5 -5 1 -4 -3 C-2.500 -6 -1 -3.500 0 -5Z", TOMOE = "M0 -7 A7 7 0 1 1 -5 5 C-1 6 1 9 -4 15 C-13 9 -12 -3 0 -7Z", CHAMA = "M-9 -56 C-15 -72 -3 -76 -5 -97 C7 -86 15 -76 9 -56 C5 -52 -5 -52 -9 -56Z", CAUDA = "M-6 -44 C-24 -62 -20 -86 4 -104 C2 -92 20 -86 16 -66 C14 -56 10 -50 6 -44Z";
// raio torto de dentro para fora, sempre igual para o mesmo número
const raio = (n: number, a = 56, b = 98) => { let d = `M0 ${-a}`; for (let i = 1; i <= 5; i++) d += ` L${((h(n * 9 + i) - 0.5) * 18).toFixed(1)} ${(-a - ((b - a) * i) / 5).toFixed(1)}`; return d; };
const NUVEM = "M-22 8 C-32 8 -32 -4 -22 -5 C-22 -15 -7 -17 -3 -9 C3 -17 18 -13 16 -4 C27 -5 28 8 18 8Z";

/* ---------- energia em volta de alguma coisa: aura do Kage e efeito da logo ---------- */
// caixa de -100 a 100; o que está no meio ocupa até 60
function Energia({ k }: { k: string }) {
  const id = useId().replace(/:/g, "");
  const orbita = (n: number, d: string, cores: string[], r: number, seg: number, z = 1, inv = false) => <g className="kv-cx-gira" style={{ animationDuration: `${seg}s`, animationDirection: inv ? "reverse" : undefined }}>{volta(n, inv ? 13 : 0).map((a, i) => <path key={a} transform={`rotate(${a}) translate(0 ${-r - (i % 3) * 7}) rotate(${h(i + n) * 360}) scale(${z * (0.8 + h(i) * 0.6)})`} d={d} fill={cores[i % cores.length]} stroke="#0006" strokeWidth=".6" />)}</g>;
  const halo = (c: string, op = 0.75, r = 98) => <><radialGradient id={id}><stop offset=".45" stopColor={c} stopOpacity={op} /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient><circle r={r} fill={`url(#${id})`} className="kv-cx-pulsa" /></>;
  const chamas = (n: number, f: string, z: number, cl: string) => <g className={cl}>{volta(n).map((a, i) => <path key={a} transform={`rotate(${a}) scale(${z * (0.9 + h(i + n) * 0.22)})`} d={CHAMA} fill={f} />)}</g>;
  const caudas = (a: string, b: string) => <>{Array.from({ length: 9 }, (_, i) => <g key={i} className="kv-cx-cauda" style={{ animationDelay: `${-i * 0.37}s` }}><g transform={`rotate(${(i - 4) * 25}) scale(${1 - Math.abs(i - 4) * 0.02})`}><path d={CAUDA} fill={a} stroke="#0c0a0966" strokeWidth="1" /><path d="M-9 -84 C-6 -94 0 -98 4 -104 C2 -94 12 -89 14 -78 C6 -84 -3 -82 -9 -84Z" fill={b} /></g></g>)}</>;
  switch (k) {
    case "folhas": return <>{halo("#65a30d", 0.4)}{orbita(9, FOLHA, ["#65a30d", "#4d7c0f", "#84cc16"], 66, 16, 1.1)}{orbita(6, FOLHA, ["#a3e635", "#65a30d"], 78, 24, 0.9, true)}</>;
    case "petalas": return <>{halo("#f9a8d4", 0.5)}{orbita(10, PETALA, ["#fbcfe8", "#f9a8d4", "#f472b6"], 66, 18, 1.3)}{orbita(7, PETALA, ["#fff1f2", "#f9a8d4"], 80, 26, 1, true)}</>;
    case "areia": return <>{halo("#d6a65a", 0.55)}{[[60, 11, 12], [71, 15, 18], [83, 19, 26]].map(([r, n, s], j) => <g key={r} className="kv-cx-gira" style={{ animationDuration: `${s}s`, animationDirection: j % 2 ? "reverse" : undefined }}><circle r={r} fill="none" stroke="#e9c98a" strokeOpacity=".55" strokeWidth={7 - j * 2} strokeDasharray={`${40 - j * 8} ${22 + j * 9}`} strokeLinecap="round" />{volta(n).map((a, i) => <circle key={a} transform={`rotate(${a}) translate(0 ${-r + (h(i + r) - 0.5) * 14})`} r={0.9 + h(i * 3) * 1.8} fill={i % 2 ? "#f0d9a4" : "#b98a50"} />)}</g>)}</>;
    case "sombras": case "sombra": return <>{halo("#3b0764", 0.95)}<g className="kv-cx-treme">{chamas(13, "#1e0a33", 0.98, "")}</g>{chamas(11, "#581c87", 0.86, "kv-cx-treme2")}</>;
    case "fogo": case "brasa": return <>{halo("#f97316", 0.75)}{chamas(15, "#c2410c", 1, "kv-cx-treme")}{chamas(13, "#f97316", 0.9, "kv-cx-treme2")}{chamas(11, "#fde047", 0.78, "kv-cx-treme")}</>;
    case "raio": return <>{halo("#38bdf8", 0.6)}{[0, 1, 2].map((g) => <g key={g} className="kv-cx-pisca" style={{ animationDelay: `${-g * 0.43}s` }}>{volta(4, g * 31).map((a, i) => <g key={a} transform={`rotate(${a})`}><path d={raio(g * 5 + i)} fill="none" stroke="#38bdf8" strokeOpacity=".6" strokeWidth="5" strokeLinejoin="round" /><path d={raio(g * 5 + i)} fill="none" stroke="#f0f9ff" strokeWidth="1.800" strokeLinejoin="round" /></g>)}</g>)}</>;
    case "agua": return <>{halo("#0ea5e9", 0.45)}{[0, 1, 2].map((i) => <circle key={i} r="96" fill="none" stroke={i % 2 ? "#e0f2fe" : "#38bdf8"} strokeWidth="5" className="kv-cx-onda" style={{ animationDelay: `${-i * 1.1}s` }} />)}</>;
    case "brilho": return <>{halo("#fde68a", 0.65)}<g className="kv-cx-gira" style={{ animationDuration: "22s" }}>{volta(12).map((a, i) => <path key={a} transform={`rotate(${a})`} d={`M-${i % 2 ? 4 : 7} -50 L0 ${i % 2 ? -84 : -100} L${i % 2 ? 4 : 7} -50Z`} fill="#fef3c7" fillOpacity=".6" />)}</g>{[0, 1, 2, 3].map((i) => <path key={i} className="kv-cx-pisca2" style={{ animationDelay: `${-i * 0.8}s` }} transform={`rotate(${40 + i * 90}) translate(0 -76) scale(${1.3 + h(i) * 0.7})`} d="M0 -7 L1.500 -1.500 L7 0 L1.500 1.500 L0 7 L-1.500 1.500 L-7 0 L-1.500 -1.500Z" fill="#fffbeb" />)}</>;
    case "tomoe": return <>{halo("#dc2626", 0.6)}<g className="kv-cx-gira" style={{ animationDuration: "7s" }}><circle r="78" fill="none" stroke="#dc2626" strokeWidth="2.500" strokeOpacity=".8" />{volta(3).map((a) => <path key={a} transform={`rotate(${a}) translate(0 -78) scale(1.500)`} d={TOMOE} fill="#0c0a09" stroke="#ef4444" strokeWidth="1.300" />)}</g></>;
    case "kurama": return <>{halo("#ea580c", 0.8)}{caudas("#f97316", "#fff7ed")}<g className="kv-cx-treme2">{chamas(12, "#fb923c", 0.74, "")}</g></>;
    case "seis": return <>{halo("#fde68a", 0.8)}<g className="kv-cx-gira" style={{ animationDuration: "30s" }}><circle r="72" fill="none" stroke="#fde047" strokeOpacity=".8" strokeWidth="2" />{volta(12, 15).map((a) => <path key={a} transform={`rotate(${a}) translate(0 -72) scale(.500)`} d={TOMOE} fill="#0c0a09" />)}</g><g className="kv-cx-gira" style={{ animationDuration: "14s", animationDirection: "reverse" }}>{volta(9).map((a) => <g key={a} transform={`rotate(${a}) translate(0 -87)`}><circle r="8.500" fill="#fef9c3" fillOpacity=".4" /><circle r="6.500" fill="#0c0a09" stroke="#facc15" strokeWidth="1" /><circle cx="-2" cy="-2" r="1.600" fill="#fff" fillOpacity=".6" /></g>)}</g></>;
    default: return null;
  }
}
/** Espaço em volta da foto do Kage para a aura não encostar no texto. */
export const folgaAura = (au: string | null | undefined, sem = "") => (!au ? sem : au === "susanoo" ? "mx-12 mb-3 mt-16" : "mx-7 my-4");
/** Energia atrás de um retrato ou logo. Quem chama precisa ser relative. */
export function Aura({ k, folga = 0.32, mini }: { k?: string | null; folga?: number; mini?: boolean }) {
  if (!k) return null; const p = `${-folga * 100}%`;
  // imagem enviada pelo dono do jogo: o rosto fica acima da foto e os braços aparecem dos lados; em foto pequena, só o brilho
  if (k === "susanoo") return mini ? <span aria-hidden data-aura={k} className="kv-cx-brilha pointer-events-none absolute inset-0 rounded-xl" style={{ boxShadow: "0 0 10px 4px #22c55ecc" }} />
    : <span aria-hidden data-aura={k} className="pointer-events-none absolute" style={{ left: "-44%", width: "196%", bottom: "26%", aspectRatio: "10 / 7" }}><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/auras/susanoo.webp`} alt="" decoding="async" className="kv-cx-brilha h-full w-full max-w-none" style={{ filter: "drop-shadow(0 0 5px #22c55e88)" }} /></span>;
  return <svg aria-hidden data-aura={k} viewBox="-100 -100 200 200" className="kv-cx pointer-events-none absolute max-w-none" style={{ left: p, top: p, right: p, bottom: p, width: `${100 + folga * 200}%`, height: `${100 + folga * 200}%` }}><Energia k={k} /></svg>;
}
// cor do brilho simples, para a logo pequena demais para a energia inteira
export const FX_COR: Record<string, string> = { brilho: "#fde68a", petalas: "#f9a8d4", agua: "#38bdf8", brasa: "#f97316", raio: "#7dd3fc", sombra: "#9333ea", tomoe: "#ef4444", kurama: "#fb923c" };

/* ---------- moldura da logo ---------- */
export const MOLDURA_COR: Record<string, string> = { bambu: "#65a30d", laminas: "#a8b3c4", chamas: "#f97316", caudas: "#ea580c" };
export function MolduraPasse({ k }: { k: string }) {
  const anel = (a: string, b: string, w = 6) => <><circle r="42" fill="none" stroke="#0c0a09" strokeWidth={w + 3} /><circle r="42" fill="none" stroke={a} strokeWidth={w} /><circle r={42 - w / 2 + 1} fill="none" stroke={b} strokeWidth="1.200" /></>;
  return <svg aria-hidden data-moldura-passe={k} viewBox="-50 -50 100 100" className="kv-cx pointer-events-none absolute inset-0 h-full w-full overflow-visible">
    {k === "bambu" ? <>{anel("#4d7c0f", "#a3e635")}{volta(12).map((a) => <path key={a} transform={`rotate(${a})`} d="M-1.200 -46.500 V-37.500 H1.200 V-46.500Z" fill="#bef264" stroke="#1a2e05" strokeWidth=".5" />)}{[-128, -52, 52, 128].map((a) => <g key={a} transform={`rotate(${a}) translate(0 -45)`}>{[-38, 0, 38].map((b) => <path key={b} transform={`rotate(${b}) translate(0 -4) scale(.72)`} d={FOLHA} fill="#84cc16" stroke="#1a2e05" strokeWidth=".8" />)}</g>)}</>
      : k === "laminas" ? <><g className="kv-cx-gira" style={{ animationDuration: "40s" }}>{volta(16).map((a, i) => <path key={a} transform={`rotate(${a})`} d={i % 2 ? "M-3 -42 L0 -51 L3 -42Z" : "M-3.500 -42 L-1 -55 L3.500 -42Z"} fill="#dbe4ee" stroke="#0c0a09" strokeWidth=".9" />)}</g>{anel("#7b8798", "#f1f5f9")}{volta(4, 45).map((a) => <circle key={a} transform={`rotate(${a}) translate(0 -42)`} r="2.200" fill="#b91c1c" stroke="#0c0a09" strokeWidth=".7" />)}</>
      : k === "chamas" ? <>{[["#c2410c", 0.54, "kv-cx-treme"], ["#f97316", 0.5, "kv-cx-treme2"], ["#fde047", 0.445, "kv-cx-treme"]].map(([c, z, cl], j) => <g key={j} className={cl as string}>{volta(16 - j * 2, j * 9).map((a, i) => <path key={a} transform={`rotate(${a}) scale(${(z as number) * (0.96 + h(i + j) * 0.1)})`} d="M-9 -78 C-13 -86 -3 -90 -4 -104 C7 -96 14 -88 9 -78Z" fill={c as string} />)}</g>)}{anel("#7c2d12", "#fdba74", 5)}</>
      : <>{Array.from({ length: 9 }, (_, i) => <g key={i} className="kv-cx-cauda" style={{ animationDelay: `${-i * 0.4}s` }}><path transform={`rotate(${(i - 4) * 24}) scale(.56)`} d={CAUDA} fill="#ea580c" stroke="#431407" strokeWidth="2" /><path transform={`rotate(${(i - 4) * 24}) scale(.56)`} d="M-9 -84 C-6 -94 0 -98 4 -104 C2 -94 12 -89 14 -78 C6 -84 -3 -82 -9 -84Z" fill="#fff7ed" /></g>)}{anel("#9a3412", "#fed7aa")}<path transform="translate(0 42) scale(.62)" d={TOMOE} fill="#fde047" stroke="#0c0a09" /></>}
  </svg>;
}

/* ---------- borda da foto (quadrada, cantos redondos) ---------- */
export function BordaFoto({ k }: { k: string }) {
  const quadro = (a: string, b: string, w = 7) => <><rect x="-44" y="-44" width="88" height="88" rx="15" fill="none" stroke="#0c0a09" strokeWidth={w + 3} /><rect x="-44" y="-44" width="88" height="88" rx="15" fill="none" stroke={a} strokeWidth={w} /><rect x={-44 + w / 2 - 1} y={-44 + w / 2 - 1} width={90 - w} height={90 - w} rx={14 - w / 2} fill="none" stroke={b} strokeWidth="1.200" /></>, cantos = [[-42, -42, -45], [42, -42, 45], [42, 42, 135], [-42, 42, -135]];
  const olho = (x: string, r: number, gira?: boolean) => cantos.map(([a, b], i) => <g key={i} transform={`translate(${a} ${b})`}><circle r={r + 2} fill="#0c0a09" /><g className={gira ? "kv-cx-gira" : undefined} style={{ animationDuration: "6s" }}><image href={olhoUrl(x)} x={-r} y={-r} width={r * 2} height={r * 2} /></g></g>);
  const bicho = (cor: string, claro: string, esc: string) => <><rect x="-44" y="-44" width="88" height="88" rx="20" fill="none" stroke="#0c0a09" strokeWidth="11" /><rect x="-44" y="-44" width="88" height="88" rx="20" fill="none" stroke={cor} strokeWidth="8" /><rect x="-44" y="-44" width="88" height="88" rx="20" fill="none" stroke={claro} strokeWidth="8" strokeDasharray="1.600 4.400" className="kv-cx-anda" /><rect x="-47" y="-47" width="94" height="94" rx="22" fill="none" stroke={esc} strokeWidth="1.400" /></>;
  return <svg aria-hidden data-borda={k} viewBox="-50 -50 100 100" className="kv-cx pointer-events-none absolute inset-0 h-full w-full overflow-visible">
    {k === "pergaminho" ? <>{quadro("#e7d3a4", "#8a6a3a", 8)}{[-1, 1].map((s) => <g key={s}><rect x="-52" y={s * 45 - 5} width="104" height="10" rx="5" fill="#c9a765" stroke="#3b2415" strokeWidth="1.800" /><rect x="-56" y={s * 45 - 3.500} width="7" height="7" rx="2" fill="#9a2a1e" stroke="#3b2415" strokeWidth="1.400" /><rect x="49" y={s * 45 - 3.500} width="7" height="7" rx="2" fill="#9a2a1e" stroke="#3b2415" strokeWidth="1.400" /></g>)}</>
      : k === "kunai" ? <>{quadro("#64748b", "#e2e8f0", 6)}{cantos.map(([a, b, r], i) => <g key={i} transform={`translate(${a} ${b}) rotate(${r})`}><path d="M0 -17 L6 -3 L0 2 L-6 -3Z" fill="#cbd5e1" stroke="#0c0a09" strokeWidth="1.400" /><path d="M0 -17 V2 L-6 -3Z" fill="#94a3b8" /><path d="M-1.500 2 H1.500 V10 H-1.500Z" fill="#7f1d1d" stroke="#0c0a09" strokeWidth=".9" /><circle cy="13" r="3" fill="none" stroke="#94a3b8" strokeWidth="1.800" /></g>)}</>
      : k === "nuvem" ? <>{quadro("#18181b", "#b91c1c", 7)}{[[-40, -42, 0.72], [41, -30, 0.52], [38, 43, 0.74], [-42, 30, 0.5]].map(([a, b, z], i) => <g key={i} className="kv-cx-boia" style={{ animationDelay: `${-i * 1.3}s` }}><path transform={`translate(${a} ${b}) scale(${z})`} d={NUVEM} fill="#c81e1e" stroke="#fff" strokeWidth="2.600" /></g>)}</>
      : k === "serpente" ? <>{bicho("#4d7c5b", "#d9f0dc", "#1f3b2a")}<g transform="translate(40 -42) rotate(24)"><path d="M-14 -7 C-4 -13 12 -10 17 0 C12 9 -4 12 -14 7Z" fill="#5f9270" stroke="#0c0a09" strokeWidth="1.800" /><ellipse cx="4" cy="-4" rx="3.200" ry="2.300" fill="#fde047" stroke="#0c0a09" strokeWidth=".8" /><path d="M4 -6 V-2" stroke="#0c0a09" strokeWidth="1.200" /><path className="kv-cx-pisca2" d="M17 1 H25 L29 -2 M25 1 L29 4" fill="none" stroke="#dc2626" strokeWidth="1.400" /></g></>
      : k === "sharingan" ? <>{quadro("#7f1d1d", "#f87171", 6)}{olho("tomoe3", 9.500, true)}</>
      : k === "dragao" ? <>{bicho("#b8860b", "#fff3b0", "#7c4a03")}{Array.from({ length: 9 }, (_, i) => <path key={i} transform={`translate(${-30 + i * 7.500} -50)`} d="M-3 2 L0 -6 L3 2Z" fill="#dc2626" stroke="#0c0a09" strokeWidth=".8" />)}
        <g transform="translate(38 -44) rotate(16)"><path d="M-10 -9 C-14 -20 -4 -24 0 -21 C-6 -19 -4 -13 -1 -10Z M2 -10 C2 -21 12 -23 16 -18 C10 -18 9 -13 9 -9Z" fill="#fef3c7" stroke="#0c0a09" strokeWidth="1.300" /><path d="M-16 -4 C-10 -14 8 -14 18 -6 L24 -4 L22 3 L10 4 L20 8 C10 14 -10 12 -16 5Z" fill="#d4a017" stroke="#0c0a09" strokeWidth="1.800" /><ellipse cx="5" cy="-5" rx="3" ry="2.200" fill="#dc2626" stroke="#0c0a09" strokeWidth=".8" /><path d="M20 0 C28 2 30 8 26 14 M17 8 C22 12 22 18 17 21" fill="none" stroke="#fde68a" strokeWidth="1.500" strokeLinecap="round" /></g></>
      : k === "caudas" ? <>{Array.from({ length: 9 }, (_, i) => <g key={i} transform="translate(0 6)"><g className="kv-cx-cauda" style={{ animationDelay: `${-i * 0.4}s` }}><path transform={`rotate(${(i - 4) * 23}) scale(.66)`} d={CAUDA} fill="#ea580c" stroke="#431407" strokeWidth="2" /><path transform={`rotate(${(i - 4) * 23}) scale(.66)`} d="M-9 -84 C-6 -94 0 -98 4 -104 C2 -94 12 -89 14 -78 C6 -84 -3 -82 -9 -84Z" fill="#fff7ed" /></g></g>)}{quadro("#c2410c", "#fed7aa", 7)}</>
      : <>{quadro("#6d5aa8", "#ddd6fe", 8)}{[39, 34.500].map((r) => <rect key={r} x={-r} y={-r} width={r * 2} height={r * 2} rx="9" fill="none" stroke="#a78bfa" strokeOpacity=".5" strokeWidth=".9" />)}{olho("rinnegan", 9.500)}</>}
  </svg>;
}

/* ---------- foto que se mexe ---------- */
export function EfeitoFoto({ k, children }: { k?: string | null; children: ReactNode }) {
  if (!k) return <>{children}</>;
  const cima = "pointer-events-none absolute inset-0 overflow-hidden";
  return <span data-foto-efeito={k} className="relative block h-full w-full overflow-hidden">
    <span className={`block h-full w-full ${k === "respira" ? "kv-cx-respira" : k === "kamui" ? "kv-cx-kamui" : k === "relampago" ? "kv-cx-clarao" : ""}`}>{children}</span>
    {k === "chuva" && <span className={cima} style={{ background: "linear-gradient(#0f172a55, #1e293b22)" }}>{Array.from({ length: 16 }, (_, i) => <i key={i} className="kv-cx-chuva" style={{ left: `${h(i) * 110}%`, animationDelay: `${-h(i + 40) * 1.2}s`, animationDuration: `${0.7 + h(i + 9) * 0.5}s` }} />)}</span>}
    {k === "brasas" && <span className={cima} style={{ background: "linear-gradient(transparent 45%, #ea580c66)" }}>{Array.from({ length: 13 }, (_, i) => <i key={i} className="kv-cx-brasa" style={{ left: `${h(i + 3) * 96}%`, animationDelay: `${-h(i + 60) * 3.5}s`, animationDuration: `${2.4 + h(i) * 2}s` }} />)}</span>}
    {k === "kamui" && <span className={cima}><svg viewBox="-50 -50 100 100" className="kv-cx-vortice h-full w-full">{volta(6).map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0 C16 -4 26 -22 12 -46 C40 -30 34 8 0 0Z" fill="#0b1220" fillOpacity=".62" />)}</svg></span>}
    {k === "relampago" && <span className={cima}><svg viewBox="0 0 100 100" className="h-full w-full">{[0, 1].map((i) => <path key={i} className="kv-cx-pisca" style={{ animationDelay: `${-i * 0.9}s`, animationDuration: "2.600s" }} d={["M22 -4 L34 26 L24 30 L42 62 L33 64 L48 104", "M82 -4 L70 20 L80 25 L62 54 L72 58 L58 104"][i]} fill="none" stroke="#e0f2fe" strokeWidth="2.200" />)}</svg></span>}
    {k === "brilho" && <span className={cima}><i className="kv-cx-passa" /></span>}
  </span>;
}

/* ---------- foto de perfil inteira: aura, borda, gif e efeito ---------- */
const useTira = logoStore("kv_anims", 10);
/** O gif do jogador: "quadros|milissegundos|imagem", uma tira de quadros lado a lado. */
export function useGif(ver?: string | null) { const t = useTira(ver ?? "", ver ? "1" : null); return useMemo(() => { const m = t?.match(/^(\d+)\|(\d+)\|(data:image.+)$/); return m ? { n: +m[1], ms: +m[2], img: m[3] } : null; }, [t]); }
export const Tira = ({ g, className = "", style }: { g: { n: number; ms: number; img: string }; className?: string; style?: CSSProperties }) => <span data-gif={g.n} className={`relative block overflow-hidden ${className}`} style={style}><img src={g.img} alt="" draggable={false} className="kv-cx-tira absolute left-0 top-0 h-full max-w-none" style={{ width: `${g.n * 100}%`, animationDuration: `${g.n * g.ms}ms`, animationTimingFunction: `steps(${g.n})` }} /></span>;
export function FotoPerfil({ src, cos, size, mini, alt = "", vazio, className = "", cor = "#ea580c" }: { src?: string | null; cos?: Cos | null; size: number; mini?: boolean; alt?: string; vazio?: ReactNode; className?: string; cor?: string }) {
  const g = useGif(cos?.gp), u = fotoUrl(src), borda = (cos?.bv || cos?.bo) && size >= 34, dentro = borda ? "11%" : 0;
  return <span data-foto-perfil className={`relative isolate inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
    {cos?.au && size >= 34 && <span className="absolute inset-0 -z-10"><Aura k={cos.au} folga={0.3} mini={mini ?? size < 44} /></span>}
    <span className={`absolute block overflow-hidden bg-stone-900 ${size > 60 ? "rounded-xl" : "rounded-lg"}`} style={{ inset: dentro, border: borda ? undefined : `2px solid ${cor}` }}>
      <EfeitoFoto k={size >= 34 ? cos?.fo : null}>{g ? <Tira g={g} className="h-full w-full" /> : u ? <img src={u} alt={alt} className="h-full w-full object-cover object-top" /> : vazio}</EfeitoFoto></span>
    {borda && (cos!.bv ? <BordaViva k={cos!.bv} /> : <BordaFoto k={cos!.bo!} />)}</span>;
}

/* ---------- título e fundo ---------- */
export function TituloPasse({ k, className = "" }: { k: string; className?: string }) {
  const t = TITULOS[k]; if (!t) return null;
  return <span data-titulo={k} title="Título do passe de batalha" className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold leading-tight ${className}`} style={{ color: t[1], borderColor: t[2], background: `linear-gradient(90deg, ${t[2]}77, #0c0a09cc)` }}>
    <svg viewBox="-10 -9 20 26" width="9" height="11" aria-hidden className="shrink-0"><path d={TOMOE} fill={t[1]} /></svg><span className="truncate">{t[0]}</span></span>;
}
const bg = (svg: string, w: number, a: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${a}' viewBox='0 0 ${w} ${a}' preserveAspectRatio='xMidYMid slice'>${svg}</svg>`)}")`;
const FUNDOS: Record<string, CSSProperties> = {
  noite: { backgroundImage: [bg(`${Array.from({ length: 34 }, (_, i) => `<circle cx='${(h(i) * 400).toFixed(0)}' cy='${(h(i + 50) * 130).toFixed(0)}' r='${(0.5 + h(i + 9)).toFixed(1)}' fill='#fff' fill-opacity='.8'/>`).join("")}<circle cx='340' cy='42' r='46' fill='#fef6d0' fill-opacity='.12'/><circle cx='340' cy='42' r='24' fill='#fef6d0'/><path d='M0 160 V118 L40 98 L82 124 L130 86 L190 126 L246 100 L300 130 L356 104 L400 126 V160Z' fill='#0b1026'/>`, 400, 160), "linear-gradient(#141b45, #2c3a7a)"].join(","), backgroundSize: "cover" },
  vale: { backgroundImage: [bg("<path d='M172 0 H228 V160 H172Z' fill='#dff3ff' fill-opacity='.75'/><path d='M182 0 V160 M196 0 V160 M212 0 V160' stroke='#8cc7e6' stroke-width='3' stroke-opacity='.7'/><path d='M0 0 H168 V160 H0Z M232 0 H400 V160 H232Z' fill='#2e3a34'/><g fill='#6f7d72' stroke='#1c2520' stroke-width='3'><path d='M88 160 V84 C80 76 80 66 90 60 C84 36 112 28 122 44 C132 50 128 66 120 70 L144 90 L168 74 L172 84 L148 108 V160Z'/><path d='M312 160 V84 C320 76 320 66 310 60 C316 36 288 28 278 44 C268 50 272 66 280 70 L256 90 L232 74 L228 84 L252 108 V160Z'/></g>", 400, 160), "linear-gradient(#7fb6d6, #2f5f74)"].join(","), backgroundSize: "cover" },
  akatsuki: { backgroundImage: [bg(`<g fill='#b91c1c' stroke='#fff' stroke-width='2.500'><path transform='translate(58 46)' d='${NUVEM}'/><path transform='translate(170 104) scale(1.200)' d='${NUVEM}'/></g>`, 230, 150), "linear-gradient(#101014, #1c1013)"].join(","), backgroundSize: "210px auto, cover" },
  tsukuyomi: { backgroundImage: [bg(`<circle cx='300' cy='56' r='44' fill='#120305'/><circle cx='300' cy='56' r='44' fill='none' stroke='#fecaca' stroke-opacity='.8' stroke-width='2'/><g transform='translate(300 56)'>${[0, 120, 240].map((a) => `<path transform='rotate(${a}) translate(0 -24) scale(.8)' d='${TOMOE}' fill='#dc2626'/>`).join("")}</g><g stroke='#120305' stroke-width='4'>${[30, 82, 134, 190].map((x, i) => `<path d='M${x} 160 V${78 + i * 6} M${x - 13} ${94 + i * 6} H${x + 13}'/>`).join("")}</g><path d='M0 160 V146 Q200 130 400 146 V160Z' fill='#120305'/>`, 400, 160), "linear-gradient(#7f0d12, #d4311f 70%, #3b0608)"].join(","), backgroundSize: "cover" },
  kurama: { backgroundImage: [bg(`<g fill='none' stroke='#1c0a04' stroke-opacity='.75' stroke-width='4' transform='translate(200 80)'><path d='M0 0 C10 -12 26 2 14 16 C-2 32 -32 16 -28 -8 C-22 -40 24 -44 40 -14'/>${volta(8).map((a) => `<path transform='rotate(${a})' d='M-9 -58 H9 M-9 -66 H${a % 90 ? 9 : -2} M${a % 90 ? 0 : 2} -66 H9 M-9 -74 H9'/>`).join("")}</g><g fill='#fef08a'><path d='M50 58 Q84 38 116 70 Q80 78 50 58Z M350 58 Q316 38 284 70 Q320 78 350 58Z' fill='#7f1d1d'/></g><g fill='#120305'><path d='M83 48 L87 75 L79 75Z M317 48 L321 75 L313 75Z'/></g>`, 400, 160), "radial-gradient(circle at 50% 40%, #f59e0b, #c2410c 60%, #431407)"].join(","), backgroundSize: "cover" },
};
/** Fundo do cartão da vila. O escuro por cima deixa o texto legível. */
export function fundoPasse(k?: string | null, puro = false): CSSProperties {
  const f = k && FUNDOS[k]; if (!f) return {};
  return puro ? { ...f, backgroundPosition: "center" } : { backgroundImage: `linear-gradient(90deg, #0c0a09e0, #0c0a09a6 60%, #0c0a0966), ${f.backgroundImage}`, backgroundSize: `cover, ${f.backgroundSize}`, backgroundPosition: "center 35%" };
}

/** Fundo em uso: o do 1º lugar de um ranking ou o do passe. */
export const fundoDe = (c?: Cos | null, base = ""): CSSProperties => (c?.fu && !c.f ? fundoPasse(c.fu) : fundoCss(c?.f, base));

/* ---------- cena da vila ---------- */
export function CenaVila({ k }: { k?: string | null }) {
  if (!k) return null;
  const voa = (n: number, d: string, cores: string[], cl: string, z: number) => Array.from({ length: n }, (_, i) => <i key={i} className={cl} style={{ left: `${h(i + 1) * 100}%`, top: cl === "kv-cx-vento" ? `${4 + h(i + 30) * 66}%` : undefined, animationDelay: `${-h(i + 70) * 14}s`, animationDuration: `${9 + h(i + 12) * 8}s` }}><svg viewBox="-8 -8 16 16" style={{ width: `clamp(4px, ${(1.5 * z * (0.7 + h(i + 5) * 0.7)).toFixed(2)}cqw, 22px)` }} className="kv-cx-rola block"><path d={d} fill={cores[i % cores.length]} stroke="#0004" strokeWidth=".6" /></svg></i>);
  return <span aria-hidden data-cena={k} className="kv-cx-cena pointer-events-none absolute inset-0 overflow-hidden">
    {k === "folhas" ? voa(16, FOLHA, ["#84cc16", "#65a30d", "#d9a514"], "kv-cx-vento", 1.3) : k === "petalas" ? <><span className="absolute inset-0" style={{ background: "linear-gradient(#f9a8d433, transparent 50%)" }} />{voa(26, PETALA, ["#fbcfe8", "#f9a8d4", "#fff1f2"], "kv-cx-cai", 1.2)}</>
      : k === "lanternas" ? Array.from({ length: 11 }, (_, i) => <i key={i} className="kv-cx-sobe" style={{ left: `${3 + h(i + 2) * 94}%`, animationDelay: `${-h(i + 20) * 22}s`, animationDuration: `${17 + h(i) * 10}s` }}><svg viewBox="-12 -16 24 34" className="block" style={{ width: `clamp(6px, ${(1.9 + h(i + 8) * 1.500).toFixed(2)}cqw, 32px)` }}><circle r="12" fill="#fb923c" fillOpacity=".35" /><path d="M-7 -11 H7 L9 8 H-9Z" fill="#fdba74" stroke="#7c2d12" strokeWidth="1" /><path d="M-5 3 H5 L6 8 H-6Z" fill="#fff7ed" /><path d="M-9 8 H9" stroke="#7c2d12" strokeWidth="2" /></svg></i>)
      : k === "vagalumes" ? Array.from({ length: 24 }, (_, i) => <i key={i} className="kv-cx-vaga" style={{ left: `${h(i + 4) * 98}%`, top: `${34 + h(i + 44) * 60}%`, animationDelay: `${-h(i + 9) * 6}s`, animationDuration: `${3.5 + h(i + 21) * 4}s` }} />)
      : k === "nevoa" ? [[26, 26, 34], [46, 30, 46], [66, 34, 58]].map(([t, a, s], i) => <i key={i} className="kv-cx-nevoa" style={{ top: `${t}%`, height: `${a}%`, animationDuration: `${s}s`, animationDirection: i % 2 ? "alternate-reverse" : "alternate" }} />)
      : k === "aurora" ? [["#34d399", -4, 16], ["#22d3ee", 4, 21], ["#a78bfa", 11, 27]].map(([c, t, s], i) => <i key={i} className="kv-cx-aurora" style={{ top: `${t}%`, background: `linear-gradient(${96 + i * 4}deg, transparent 4%, ${c} 26%, transparent 46%, ${c} 68%, transparent 94%)`, animationDuration: `${s}s` }} />)
      : k === "raposa" ? <svg viewBox="-500 -120 1000 610" className="absolute inset-0 h-full w-full"><Raposa /></svg> : null}
  </span>;
}
/** A raposa de chakra que se ergue atrás da torre. Na vila, ela entra no próprio desenho, antes dos prédios. */
export const Raposa = () => <g className="kv-cx" style={{ mixBlendMode: "screen" }}><g className="kv-cx-pulsa"><g transform="scale(1.350)">{Array.from({ length: 9 }, (_, i) => <g key={i} className="kv-cx-cauda" style={{ animationDelay: `${-i * 0.5}s`, animationDuration: "6s" }}><path transform={`translate(0 50) rotate(${(i - 4) * 19}) scale(2.500)`} d={CAUDA} fill="#ea580c" fillOpacity=".5" /></g>)}
        <path d="M-74 60 C-80 0 -84 -40 -62 -110 C-44 -96 -30 -74 -22 -58 H22 C30 -74 44 -96 62 -110 C84 -40 80 0 74 60 C40 84 -40 84 -74 60Z" fill="#f97316" fillOpacity=".62" /><path d="M-52 -18 Q-28 -32 -12 -4 Q-34 2 -52 -18Z M52 -18 Q28 -32 12 -4 Q34 2 52 -18Z" fill="#fef08a" /><path d="M-31 -21 L-28 -2 L-34 -3Z M31 -21 L28 -2 L34 -3Z" fill="#450a0a" /><path d="M-40 30 Q0 52 40 30 L32 40 L24 34 L14 44 L6 37 L0 45 L-6 37 L-14 44 L-24 34 L-32 40Z" fill="#fff7ed" fillOpacity=".8" /></g></g></g>;

/* ---------- monumento: rostos dos Kages esculpidos ---------- */
export const PEDRA: Record<string, [string, string, string]> = { pedra: ["#3d2c26", "#a07a60", "#e3c6a4"], bronze: ["#2c1608", "#a65f2a", "#f3bd7e"], ouro: ["#4a2c04", "#d49a1c", "#fff0a8"], cristal: ["#123048", "#4f9ec8", "#e8fbff"] };
const feitos = new Map<string, Promise<string | null>>();
/** Monta o desenho do Kage numa tela escondida e pinta tudo no mesmo material. */
export function useEsculpido(look: import("@/lib/kage").KageLook | null, mat: string) {
  const [u, setU] = useState<string | null>(null), k = look ? JSON.stringify(look) : "";
  useEffect(() => { let vivo = true; if (!look) return; const c = k + mat; if (!feitos.has(c)) feitos.set(c, import("@/lib/esculpe").then((m) => m.esculpe(look, PEDRA[mat] ?? PEDRA.pedra)).catch(() => null)); feitos.get(c)!.then((x) => vivo && setU(x)); return () => { vivo = false; }; }, [k, mat]);   // eslint-disable-line react-hooks/exhaustive-deps
  return u;
}
