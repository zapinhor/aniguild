"use client";
// Brasões dos clãs, desenhados em SVG. Ordem: imagem enviada > logo montado pelo jogador > símbolo do clã > kanji.
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { CLAN_KANJI } from "@/lib/clans";
import type { Clan, Crest as C } from "@/lib/kv";

/* ---------- símbolos dos clãs do anime ---------- */
const petal = (n: number, d: string, fill: string, off = 0) => Array.from({ length: n }, (_, i) => <path key={i} d={d} fill={fill} transform={`rotate(${off + (360 / n) * i} 50 50)`} />);
const spiral = (turns: number, r: number, k = 1) => { let d = ""; for (let i = 0; i <= turns * 24; i++) { const t = (i / 24) * Math.PI * 2, q = (r * i) / (turns * 24); d += `${i ? "L" : "M"}${(50 + Math.cos(t * k - 1.57) * q).toFixed(1)} ${(50 + Math.sin(t * k - 1.57) * q).toFixed(1)}`; } return d; };
const Kj = ({ k, c = "#fff", s = 58 }: { k: string; c?: string; s?: number }) => <text x="50" y={50 + s * 0.36} fontSize={s} fontWeight="900" textAnchor="middle" fill={c} fontFamily="'Noto Serif JP','Hiragino Mincho ProN','Yu Mincho',serif">{k}</text>;
const Disc = ({ f, s }: { f: string; s: string }) => <circle cx="50" cy="50" r="45" fill={f} stroke={s} strokeWidth="5" />;

const ANIME: Record<string, React.ReactNode> = {
  Uchiha: <g><path d="M45 70 H55 V96 H45Z" fill="#f5f5f4" stroke="#1c1917" strokeWidth="2.5" /><path d="M14 46 A36 36 0 0 1 86 46 Q50 34 14 46Z" fill="#dc2626" stroke="#1c1917" strokeWidth="2.5" /><path d="M14 46 Q50 34 86 46 A36 36 0 0 1 50 80 A36 36 0 0 1 14 46Z" fill="#f5f5f4" stroke="#1c1917" strokeWidth="2.5" /></g>,
  Uzumaki: <path d={spiral(3.1, 42)} fill="none" stroke="#ea580c" strokeWidth="8.5" strokeLinecap="round" />,
  Senju: <g fill="none" stroke="#e7e5e4" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"><path d="M50 8 V92" /><path d="M22 12 Q22 40 50 42 Q78 40 78 12" /><path d="M22 88 Q22 60 50 58 Q78 60 78 88" /></g>,
  Hyuuga: <g><Disc f="#f5f3ff" s="#7c3aed" /><path d="M50 14 C74 26 74 44 58 52 C74 58 70 80 50 88 C62 74 54 64 44 62 C26 58 26 38 44 34 C52 32 54 24 50 14Z" fill="#7c3aed" /><circle cx="48" cy="48" r="6.5" fill="#f5f3ff" /></g>,
  Nara: <g fill="none" stroke="#e7e5e4" strokeWidth="6.5" strokeLinecap="round"><circle cx="50" cy="50" r="40" /><path d="M50 84 V54 M50 54 C34 52 26 40 28 22 M50 54 C66 52 74 40 72 22 M33 41 L20 38 M67 41 L80 38 M30 30 L40 26 M70 30 L60 26" /></g>,
  Akimichi: <g><Disc f="#7f1d1d" s="#fef3c7" /><Kj k="食" c="#fef3c7" /></g>,
  Yamanaka: <g>{petal(5, "M50 50 C34 36 38 14 50 10 C62 14 66 36 50 50Z", "#a78bfa")}<circle cx="50" cy="50" r="9" fill="#fde047" /></g>,
  Aburame: <g fill="none" stroke="#a3e635" strokeWidth="6" strokeLinecap="round"><path d="M50 26 C30 30 28 70 50 86 C72 70 70 30 50 26Z" fill="#1a2e05" /><path d="M50 26 V86 M42 24 Q34 12 24 14 M58 24 Q66 12 76 14 M32 44 L14 36 M30 58 H12 M35 72 L20 84 M68 44 L86 36 M70 58 H88 M65 72 L80 84" /></g>,
  Inuzuka: <g fill="#dc2626"><path d="M20 14 L42 14 L31 84Z" /><path d="M80 14 L58 14 L69 84Z" /></g>,
  Sarutobi: <g><Disc f="#1c1917" s="#facc15" /><Kj k="猿" c="#facc15" /></g>,
  Hatake: <g fill="none" stroke="#e2e8f0" strokeWidth="6"><path d="M50 8 L92 50 L50 92 L8 50Z" /><path d="M29 29 L71 71 M71 29 L29 71" /></g>,
  Haruno: <circle cx="50" cy="50" r="36" fill="none" stroke="#fce7f3" strokeWidth="11" />,
  Kaguya: <g><Disc f="#f5f5f4" s="#7f1d1d" /><circle cx="35" cy="42" r="9" fill="#b91c1c" /><circle cx="65" cy="42" r="9" fill="#b91c1c" /><path d="M30 68 Q50 80 70 68" stroke="#7f1d1d" strokeWidth="5" fill="none" strokeLinecap="round" /></g>,
  Hoozuki: <g><Disc f="#0c4a6e" s="#bae6fd" /><path d="M20 58 Q32 42 46 56 T74 54 Q82 48 84 40 Q88 76 50 82 Q26 80 20 58Z" fill="#7dd3fc" /><circle cx="60" cy="32" r="9" fill="#e0f2fe" /></g>,
  Hoshigaki: <g><Disc f="#1e3a5f" s="#93c5fd" /><path d="M20 66 Q42 60 44 24 Q66 36 78 66Z" fill="#93c5fd" /><path d="M16 74 Q33 64 50 74 T84 74" stroke="#e0f2fe" strokeWidth="5" fill="none" /></g>,
  Yuki: <g stroke="#e0f2fe" strokeWidth="6" strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} d="M50 8 V92 M50 24 L38 14 M50 24 L62 14 M50 76 L38 86 M50 76 L62 86" transform={`rotate(${a} 50 50)`} fill="none" />)}</g>,
  Namikaze: <g fill="#fde047"><path d="M58 6 L24 54 H46 L38 94 L78 40 H54Z" stroke="#1d4ed8" strokeWidth="4" strokeLinejoin="round" /></g>,
  Kazekage: <g><Disc f="#78350f" s="#fcd34d" /><path d="M30 22 H70 L54 50 L70 78 H30 L46 50Z" fill="#fcd34d" stroke="#451a03" strokeWidth="3" strokeLinejoin="round" /></g>,
  Ootsutsuki: <g><circle cx="50" cy="50" r="15" fill="#fef3c7" />{Array.from({ length: 6 }, (_, i) => <path key={i} d="M50 8 a7.5 7.5 0 1 1 -1 15 q8 -2 5 -10" fill="#fef3c7" transform={`rotate(${i * 60} 50 50)`} />)}</g>,
};

/* ---------- editor de logo ---------- */
const SHAPES: Record<string, (c: string) => React.ReactNode> = {
  espiral: (c) => <path d={spiral(2.4, 27)} fill="none" stroke={c} strokeWidth="6.5" strokeLinecap="round" />,
  olho: (c) => <g><path d="M20 50 Q50 22 80 50 Q50 78 20 50Z" fill="none" stroke={c} strokeWidth="5" /><circle cx="50" cy="50" r="11" fill={c} /></g>,
  lua: (c) => <path d="M62 24 A29 29 0 1 0 62 76 A22 26 0 1 1 62 24Z" fill={c} />,
  estrela: (c) => <path d="M50 20 L58 41 L80 42 L62 56 L69 78 L50 65 L31 78 L38 56 L20 42 L42 41Z" fill={c} />,
  chama: (c) => <path d="M52 18 C58 34 76 42 72 62 C70 76 60 82 50 82 C38 82 28 74 28 60 C28 50 36 46 38 36 C44 40 46 44 46 50 C52 42 54 30 52 18Z" fill={c} />,
  onda: (c) => <path d="M22 44 Q32 32 42 44 T62 44 T80 42 M22 58 Q32 46 42 58 T62 58 T80 56" fill="none" stroke={c} strokeWidth="7" strokeLinecap="round" />,
  shuriken: (c) => <g>{petal(4, "M50 50 L42 40 L50 18 L58 40Z", c)}<circle cx="50" cy="50" r="6" fill="#0c0a09" /></g>,
  flor: (c) => <g>{petal(6, "M50 50 C40 40 42 24 50 20 C58 24 60 40 50 50Z", c)}</g>,
  presas: (c) => <g fill={c}><path d="M30 26 H46 L38 76Z" /><path d="M70 26 H54 L62 76Z" /></g>,
  raio: (c) => <path d="M56 18 L32 54 H47 L42 82 L68 44 H52Z" fill={c} />,
  montanha: (c) => <path d="M18 72 L40 32 L52 52 L60 40 L82 72Z" fill={c} />,
  tomoe: (c) => <g>{[0, 120, 240].map((a) => <path key={a} d="M50 22 a8.5 8.5 0 1 1 -2 17 q10 -2 6 -13" fill={c} transform={`rotate(${a} 50 50)`} />)}</g>,
  arvore: (c) => <g stroke={c} strokeWidth="6" strokeLinecap="round" fill="none"><path d="M50 80 V34 M50 58 L32 42 M50 50 L68 34 M50 40 L40 26 M36 80 H64" /></g>,
  espadas: (c) => <g stroke={c} strokeWidth="6" strokeLinecap="round"><path d="M28 24 L70 74 M72 24 L30 74 M60 74 L74 62 M40 74 L26 62" fill="none" /></g>,
};
export const KANJI = [..."眼骨木影獣封体心虫火水風土氷刃幻神星龍虎狐鷹蛇狼桜鬼魂炎海嵐闇光天夢鉄毒血王"];
export const SYMBOLS = [...Object.keys(SHAPES), ...KANJI.map((_, i) => `k${i}`)];
export const FRAMES: Record<string, (a: string, b: string) => React.ReactNode> = {
  circulo: (a, b) => <Disc f={a} s={b} />,
  losango: (a, b) => <path d="M50 4 L96 50 L50 96 L4 50Z" fill={a} stroke={b} strokeWidth="5" strokeLinejoin="round" />,
  escudo: (a, b) => <path d="M10 10 H90 V50 Q88 80 50 96 Q12 80 10 50Z" fill={a} stroke={b} strokeWidth="5" strokeLinejoin="round" />,
  hexagono: (a, b) => <path d="M50 4 L91 27 V73 L50 96 L9 73 V27Z" fill={a} stroke={b} strokeWidth="5" strokeLinejoin="round" />,
  flor: (a, b) => <g>{petal(8, "M50 50 C34 34 38 6 50 4 C62 6 66 34 50 50Z", b)}<circle cx="50" cy="50" r="36" fill={a} /></g>,
  leque: (a, b) => <g><path d="M45 78 H55 V97 H45Z" fill={b} /><circle cx="50" cy="45" r="40" fill={a} stroke={b} strokeWidth="5" /></g>,
};
export function Built({ c }: { c: C }) {
  const f = FRAMES[c.f] ?? FRAMES.circulo, sh = SHAPES[c.s], k = c.s?.[0] === "k" ? KANJI[+c.s.slice(1)] : undefined;
  return <>{f(c.a, c.b)}{sh ? sh(c.b) : <Kj k={k ?? "族"} c={c.b} s={48} />}</>;
}

/* ---------- logos enviados pelos jogadores (busca em grupo e guarda na memória) ---------- */
const cache = new Map<string, string | null>(), subs = new Set<() => void>(); let want = new Map<number, string>(), timer: ReturnType<typeof setTimeout> | null = null;
function ask(id: number, at: string) {
  const k = id + at; if (cache.has(k) || want.has(id)) return; want.set(id, k);
  timer ??= setTimeout(async () => {
    const batch = want; want = new Map(); timer = null; const ids = [...batch.keys()];
    for (let i = 0; i < ids.length; i += 60) { const part = ids.slice(i, i + 60); try { const r = await rpc<Record<string, string>>("kv_clan_logos", { p_ids: part }); part.forEach((x) => cache.set(batch.get(x)!, r?.[x] ?? null)); } catch { /* tenta de novo na próxima vez que aparecer */ } }
    subs.forEach((f) => f());
  }, 60);
}
export function Crest({ clan, size = 28, className = "" }: { clan: Clan; size?: number; className?: string }) {
  const [, tick] = useState(0), at = clan.art_at, url = at ? cache.get(clan.id + at) : null;
  useEffect(() => { if (!at) return; const f = () => tick((n) => n + 1); subs.add(f); ask(clan.id, at); return () => { subs.delete(f); }; }, [clan.id, at]);
  if (url) return <img src={url} alt={`Logo do clã ${clan.name}`} width={size} height={size} className={`shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
  return <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Símbolo do clã ${clan.name}`} className={`shrink-0 ${className}`}>
    {clan.crest ? <Built c={clan.crest} /> : ANIME[clan.name] ?? <><Disc f="#1c1917" s={clan.color} /><Kj k={CLAN_KANJI[clan.name] ?? "族"} c={clan.color} s={52} /></>}</svg>;
}

// diminui a foto no próprio aparelho antes de enviar
export async function shrink(file: File, w: number, h: number, max: number, cover: boolean): Promise<string> {
  const img = await createImageBitmap(file), cv = document.createElement("canvas"), k = cover ? Math.max(w / img.width, h / img.height) : Math.min(1, w / img.width, h / img.height);
  for (let s = 1; s > 0.3; s -= 0.15) {
    const W = cover ? w * s : img.width * k * s, H = cover ? h * s : img.height * k * s; cv.width = Math.round(W); cv.height = Math.round(H);
    const g = cv.getContext("2d")!, iw = img.width * k * s, ih = img.height * k * s; g.drawImage(img, (cv.width - iw) / 2, (cv.height - ih) / 2, iw, ih);
    for (const q of [0.86, 0.7, 0.5]) { let u = cv.toDataURL("image/webp", q); if (!u.startsWith("data:image/webp") && cover) u = cv.toDataURL("image/jpeg", q); if (u.length <= max) return u; }
  }
  throw new Error("Não consegui diminuir essa imagem. Tente outra.");
}
