"use client";
// Logo da vila: imagem enviada > logo montado pelo jogador > logo automático (fixo por vila, para nenhuma ficar igual à outra).
import { createContext, useContext, useId } from "react";
import { KANJI, Kj, SHAPES, petal } from "./Crest";
import { logoStore } from "@/lib/logos";
import { CATS, ENFEITE, metalDe, tituloDe, type Premio } from "@/lib/premios";
import type { Flag, VCrest } from "@/lib/kv";
import { NomeVila } from "./Selo";
import { Aura, FX_COR, MOLDURA_COR, MolduraPasse, Tira, TituloPasse, useGif } from "./Cosmeticos";

/* ---------- peças ---------- */
const MOLDE: Record<string, React.ReactNode> = {
  circulo: <circle cx="50" cy="50" r="45" />,
  escudo: <path d="M9 9 H91 V50 Q89 80 50 96 Q11 80 9 50Z" />,
  escudoponta: <path d="M50 4 L90 18 V52 Q86 82 50 97 Q14 82 10 52 V18Z" />,
  hexagono: <path d="M50 4 L91 27 V73 L50 96 L9 73 V27Z" />,
  losango: <path d="M50 3 L97 50 L50 97 L3 50Z" />,
  quadrado: <rect x="7" y="7" width="86" height="86" rx="16" />,
  estandarte: <path d="M12 6 H88 V94 L50 78 L12 94Z" />,
  bandana: <path d="M6 28 Q50 20 94 28 V72 Q50 80 6 72Z" />,
  flor: <path d={Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 - Math.PI / 8, b = a + Math.PI / 4, p = (x: number, r: number) => `${(50 + Math.cos(x) * r).toFixed(1)} ${(50 + Math.sin(x) * r).toFixed(1)}`; return `${i ? "" : `M${p(a, 40)}`}A17 17 0 0 1 ${p(b, 40)}`; }).join("") + "Z"} />,
  sol: <path d={Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, r = i % 2 ? 39 : 47; return `${i ? "L" : "M"}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`; }).join("") + "Z"} />,
  gota: <path d="M50 3 C62 24 90 38 90 62 A40 35 0 0 1 10 62 C10 38 38 24 50 3Z" />,
  leque: <path d="M44 84 L41 97 H59 L56 84 A42 42 0 1 0 44 84Z" />,
};
export const VFRAMES = Object.keys(MOLDE);
const TRACO: Record<string, (d: string) => React.ReactNode> = {
  liso: () => null,
  metade: (d) => <rect x="50" width="50" height="100" fill={d} />,
  faixa: (d) => <rect y="34" width="100" height="32" fill={d} />,
  diagonal: (d) => <path d="M0 100 L100 0 V100Z" fill={d} />,
  listras: (d) => <g fill={d}>{[4, 28, 52, 76].map((x) => <rect key={x} x={x} width="12" height="100" />)}</g>,
  raios: (d) => <g fill={d}>{Array.from({ length: 8 }, (_, i) => <path key={i} d="M50 50 L38 -20 H62Z" transform={`rotate(${i * 45} 50 50)`} />)}</g>,
  ondas: (d) => <g fill="none" stroke={d} strokeWidth="5">{[18, 36, 54, 72, 90].map((y) => <path key={y} d={`M-5 ${y} q13 -11 26 0 t26 0 t26 0 t32 0`} />)}</g>,
  xadrez: (d) => <g fill={d}>{Array.from({ length: 25 }, (_, i) => i % 2 === 0 && <rect key={i} x={(i % 5) * 20} y={Math.floor(i / 5) * 20} width="20" height="20" />)}</g>,
  anel: (d) => <circle cx="50" cy="50" r="33" fill="none" stroke={d} strokeWidth="5" />,
  centro: (d) => <circle cx="50" cy="50" r="31" fill={d} />,
  escamas: (d) => <g fill="none" stroke={d} strokeWidth="3">{Array.from({ length: 35 }, (_, i) => <circle key={i} cx={(i % 5) * 25 + (Math.floor(i / 5) % 2 ? 12.5 : 0)} cy={Math.floor(i / 5) * 16} r="12" />)}</g>,
  petalas: (d) => <g>{petal(6, "M50 50 C32 30 36 6 50 2 C64 6 68 30 50 50Z", d)}</g>,
};
export const VPATTERNS = Object.keys(TRACO);
const EXTRA: Record<string, (c: string) => React.ReactNode> = {
  folha: (c) => <g fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><path d="M66 60 A20 20 0 1 1 66 40 L82 30 V54 A32 32 0 0 1 26 72 L16 80" /><path d="M54 50 A6 6 0 1 0 48 56" /></g>,
  ampulheta: (c) => <path d="M28 20 H72 L55 50 L72 80 H28 L45 50Z" fill={c} />,
  nevoa: (c) => <g fill="none" stroke={c} strokeWidth="7" strokeLinecap="round">{[0, 18, 36].map((y) => <path key={y} d={`M${24 + y / 4} ${32 + y} q9 -10 18 0 t18 0 t16 0`} />)}</g>,
  rochas: (c) => <g fill={c}><path d="M18 74 L36 34 L52 74Z" /><path d="M46 74 L64 26 L84 74Z" /></g>,
  nuvem: (c) => <path d="M30 70 A14 14 0 0 1 28 43 A20 20 0 0 1 66 36 A17 17 0 0 1 72 70Z" fill={c} />,
  nota: (c) => <g fill={c}><path d="M40 22 L74 16 V28 L48 33 V68 H40Z" /><ellipse cx="38" cy="70" rx="11" ry="9" /><path d="M66 28 H74 V60 H66Z" /><ellipse cx="64" cy="62" rx="11" ry="9" /></g>,
  torii: (c) => <path d="M16 24 Q50 34 84 24 V34 H74 V44 H80 V52 H72 V82 H62 V52 H38 V82 H28 V52 H20 V44 H26 V34 H16Z M36 35 V44 H64 V35Z" fill={c} fillRule="evenodd" />,
  kunai: (c) => <g fill={c}><path d="M50 12 L64 46 L50 60 L36 46Z" /><rect x="46" y="58" width="8" height="18" /><path d="M50 74 a8 8 0 1 0 .1 0Z M50 78 a4 4 0 1 1 -.1 0Z" fillRule="evenodd" /></g>,
  pergaminho: (c) => <g fill={c}><rect x="22" y="20" width="56" height="10" rx="5" /><rect x="22" y="70" width="56" height="10" rx="5" /><path d="M30 32 H70 V68 H30Z M37 39 V44 H63 V39Z M37 50 V55 H63 V50Z" fillRule="evenodd" /></g>,
  coroa: (c) => <path d="M18 70 L14 32 L34 48 L50 22 L66 48 L86 32 L82 70Z M18 74 H82 V82 H18Z" fill={c} />,
  sol: (c) => <g fill={c}><circle cx="50" cy="50" r="15" />{petal(8, "M45 30 L50 14 L55 30Z", c)}</g>,
  garra: (c) => <g fill={c}>{[0, 18, 36].map((x) => <path key={x} d={`M${28 + x} 18 Q${46 + x} 44 ${30 + x} 82 Q${32 + x} 48 ${22 + x} 24Z`} />)}</g>,
  dragao: (c) => <path d="M22 76 C18 52 34 46 44 50 C54 54 60 46 52 40 C44 34 34 38 30 30 L42 30 L36 18 L52 26 C72 28 82 44 74 58 C68 68 54 66 48 64 C40 62 34 68 38 82Z M58 36 a3 3 0 1 0 .1 0Z" fill={c} fillRule="evenodd" />,
  raposa: (c) => <path d="M20 18 L40 34 H60 L80 18 L78 54 L50 84 L22 54Z M36 48 L46 53 L36 56Z M64 48 L54 53 L64 56Z" fill={c} fillRule="evenodd" />,
  sapo: (c) => <g fill={c}><circle cx="33" cy="32" r="11" /><circle cx="67" cy="32" r="11" /><path d="M18 54 Q18 36 50 36 Q82 36 82 54 Q82 76 50 76 Q18 76 18 54Z M28 56 Q50 72 72 56 Q50 64 28 56Z" fillRule="evenodd" /></g>,
  cobra: (c) => <path d="M30 80 H66 A15 15 0 0 0 66 50 H42 A8 8 0 0 1 42 34 H56 L68 40 L76 28 L64 18 H42 A24 24 0 0 0 42 66 H62" fill="none" stroke={c} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />,
  aguia: (c) => <path d="M50 26 L56 36 Q74 34 90 20 Q86 52 62 58 L68 78 L50 70 L32 78 L38 58 Q14 52 10 20 Q26 34 44 36Z" fill={c} />,
  gota: (c) => <path d="M50 14 C58 32 74 44 74 60 A24 24 0 0 1 26 60 C26 44 42 32 50 14Z" fill={c} />,
  caveira: (c) => <path d="M50 16 C72 16 82 32 80 48 C79 58 72 62 70 66 V80 H60 V72 H55 V80 H45 V72 H40 V80 H30 V66 C28 62 21 58 20 48 C18 32 28 16 50 16Z M38 42 a8 8 0 1 0 .1 0Z M62 42 a8 8 0 1 0 .1 0Z" fill={c} fillRule="evenodd" />,
  bola: (c) => <path d="M50 18 a32 32 0 1 0 .1 0Z M50 36 L64 46 L59 62 H41 L36 46Z M50 22 L58 26 L50 31 L42 26Z M22 46 L28 42 L31 50 L24 56Z M78 46 L72 42 L69 50 L76 56Z M36 74 L38 67 H45 L46 77Z M64 74 L62 67 H55 L54 77Z" fill={c} fillRule="evenodd" />,
};
const DESENHOS: Record<string, (c: string) => React.ReactNode> = { ...EXTRA, ...SHAPES };
export const VSHAPES = Object.keys(DESENHOS);
export const VKANJI = [...KANJI, ..."葉砂霧岩雲音村力勇王龍誠忍義和鬼剣月花雪"].filter((x, i, a) => a.indexOf(x) === i);

/* ---------- presets ---------- */
const p = (s: string, f: string, pt: string, a: string, b: string, c: string, d: string): VCrest => ({ s, f, p: pt, a, b, c, d, z: 1 });
export const VPRESETS: [string, VCrest][] = [
  ["Folha ardente", p("folha", "circulo", "liso", "#7f1d1d", "#fbbf24", "#fef3c7", "#991b1b")], ["Dunas", p("ampulheta", "escudo", "ondas", "#78350f", "#fcd34d", "#fef3c7", "#92400e")],
  ["Névoa fria", p("nevoa", "gota", "liso", "#0c4a6e", "#7dd3fc", "#f0f9ff", "#075985")], ["Montanha", p("rochas", "hexagono", "metade", "#44403c", "#d6d3d1", "#fafaf9", "#57534e")],
  ["Trovão", p("raio", "losango", "raios", "#1e1b4b", "#facc15", "#fef08a", "#312e81")], ["Nuvem", p("nuvem", "circulo", "centro", "#334155", "#e2e8f0", "#f8fafc", "#475569")],
  ["Raposa", p("raposa", "escudoponta", "liso", "#431407", "#fb923c", "#fdba74", "#7c2d12")], ["Dragão jade", p("dragao", "circulo", "escamas", "#064e3b", "#34d399", "#d1fae5", "#065f46")],
  ["Águia real", p("aguia", "escudo", "faixa", "#111827", "#f59e0b", "#fde68a", "#7f1d1d")], ["Serpente", p("cobra", "hexagono", "listras", "#1a2e05", "#a3e635", "#ecfccb", "#365314")],
  ["Lua de sangue", p("lua", "circulo", "liso", "#0c0a09", "#dc2626", "#ef4444", "#450a0a")], ["Cerejeira", p("flor", "flor", "liso", "#831843", "#f9a8d4", "#fce7f3", "#9d174d")],
  ["Império do sol", p("sol", "sol", "liso", "#b91c1c", "#fde047", "#fef9c3", "#991b1b")], ["Portal", p("torii", "estandarte", "metade", "#450a0a", "#f87171", "#fecaca", "#7f1d1d")],
  ["Lâminas", p("espadas", "escudoponta", "diagonal", "#1f2937", "#9ca3af", "#f9fafb", "#374151")], ["Sapo sábio", p("sapo", "quadrado", "anel", "#14532d", "#86efac", "#bbf7d0", "#166534")],
  ["Garra", p("garra", "losango", "liso", "#18181b", "#e879f9", "#f5d0fe", "#3b0764")], ["Olhos do clã", p("tomoe", "circulo", "anel", "#b91c1c", "#fecaca", "#1c1917", "#7f1d1d")],
  ["Caveira", p("caveira", "bandana", "liso", "#27272a", "#a1a1aa", "#f4f4f5", "#3f3f46")], ["Onda gigante", p("onda", "circulo", "metade", "#1e3a8a", "#bfdbfe", "#eff6ff", "#1d4ed8")],
  ["Torcida", p("bola", "escudo", "listras", "#0a0a0a", "#fafafa", "#fafafa", "#404040")], ["Coroa dourada", p("coroa", "escudoponta", "raios", "#3b0764", "#fbbf24", "#fde68a", "#581c87")],
  ["Pergaminho", p("pergaminho", "quadrado", "liso", "#713f12", "#fde68a", "#fef3c7", "#854d0e")], ["Kunai", p("kunai", "estandarte", "faixa", "#164e63", "#67e8f9", "#ecfeff", "#0e7490")],
];
// cores de destaque bem diferentes entre si, legíveis no escuro e no mapa claro
export const VCOLORS = ["#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16", "#22c55e", "#14b8a6", "#06b6d4", "#3b82f6", "#8b5cf6", "#d946ef", "#ec4899"];
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
export const flagColor = (f: Flag) => f.color ?? VCOLORS[hash(f.id) % VCOLORS.length];
export const autoCrest = (f: Flag): VCrest => { const h = hash(f.id + "#"), [, c] = VPRESETS[h % VPRESETS.length]; return { ...c, b: flagColor(f) }; };
// vilas NPC não têm conta: as conhecidas têm marca própria e as outras ganham uma pelo nome
const NPC: [RegExp, string, VCrest][] = [
  [/folha/i, "#22c55e", p("folha", "circulo", "liso", "#14532d", "#86efac", "#dcfce7", "#166534")], [/areia/i, "#eab308", p("ampulheta", "circulo", "liso", "#713f12", "#fde047", "#fef9c3", "#854d0e")],
  [/n[ée]voa/i, "#38bdf8", p("nevoa", "circulo", "liso", "#0c4a6e", "#7dd3fc", "#f0f9ff", "#075985")], [/pedra/i, "#c08457", p("rochas", "circulo", "liso", "#44403c", "#d6b08c", "#fafaf9", "#57534e")],
  [/nuvem/i, "#facc15", p("nuvem", "circulo", "liso", "#1e3a8a", "#facc15", "#fefce8", "#1d4ed8")], [/chuva/i, "#818cf8", p("gota", "hexagono", "listras", "#1e1b4b", "#a5b4fc", "#e0e7ff", "#312e81")],
  [/som|arroz/i, "#c084fc", p("nota", "circulo", "liso", "#3b0764", "#d8b4fe", "#faf5ff", "#581c87")], [/grama/i, "#84cc16", p("flor", "circulo", "liso", "#1a2e05", "#bef264", "#ecfccb", "#365314")],
  [/cachoeira/i, "#2dd4bf", p("onda", "gota", "liso", "#134e4a", "#5eead4", "#f0fdfa", "#115e59")], [/termais|fontes/i, "#fb7185", p("chama", "flor", "liso", "#881337", "#fda4af", "#ffe4e6", "#9f1239")],
  [/ferro/i, "#94a3b8", p("espadas", "escudo", "liso", "#1e293b", "#cbd5e1", "#f8fafc", "#334155")], [/ondas/i, "#60a5fa", p("onda", "quadrado", "metade", "#1e3a8a", "#bfdbfe", "#eff6ff", "#1d4ed8")],
];
export const npcFlag = (name: string): Flag => { const m = NPC.find(([r]) => r.test(name)); return { id: "npc:" + name, color: m?.[1], crest: m?.[2] }; };

/* ---------- desenho ---------- */
export function VBuilt({ c }: { c: VCrest }) {
  const id = useId(), k = c.s[0] === "k" && /^k\d+$/.test(c.s) ? VKANJI[+c.s.slice(1)] : undefined, z = c.z ?? 1, frame = MOLDE[c.f] ?? MOLDE.circulo;
  return <>
    <clipPath id={id}>{frame}</clipPath>
    <g fill={c.a}>{frame}</g><g clipPath={`url(#${id})`}>{(TRACO[c.p ?? "liso"] ?? TRACO.liso)(c.d)}</g>
    <g transform={`translate(50 50) scale(${z * 0.92}) translate(-50 -50)`}>{c.t ? <text x="50" y={c.t.length > 1 ? 63 : 70} fontSize={[0, 58, 42, 31][c.t.length] ?? 31} fontWeight="900" textAnchor="middle" fill={c.c} fontFamily="system-ui,sans-serif">{c.t}</text> : k ? <Kj k={k} c={c.c} s={50} /> : (DESENHOS[c.s] ?? DESENHOS.shuriken)(c.c)}</g>
    <g fill="none" stroke={c.b} strokeWidth="6" strokeLinejoin="round">{frame}</g>
  </>;
}
const useLogo = logoStore("kv_village_logos");
export const useVillageLogo = (f: Flag) => useLogo(f.id, f.art_at);

export function VillageCrest({ flag, size = 24, name, className = "" }: { flag: Flag; size?: number; name?: string; className?: string }) {
  const url = useVillageLogo(flag), gif = useGif(flag.cos?.gv), m = flag.cos?.m, ml = m ? undefined : flag.cos?.ml, fx = flag.cos?.fx, forte = !!fx && size >= 36, inteira = (!!(m || ml) && size >= 28) || forte, s = !inteira ? size : m || ml ? Math.round(size * 0.7) : Math.round(size * 0.84);
  // pequena demais para a moldura inteira: só um contorno no metal da posição
  const c = m ? metalDe(m)[1] : ml ? MOLDURA_COR[ml] : fx ? FX_COR[fx] : null, fio = c && !inteira ? { filter: `drop-shadow(0 0 1px ${c}) drop-shadow(0 0 1px ${c})` } : {}, cls = inteira ? "" : className;
  const logo = gif ? <Tira g={gif} className={`shrink-0 ${cls}`} style={{ width: s, height: s, ...fio }} /> : url ? <img src={url} alt={name ? `Logo de ${name}` : ""} width={s} height={s} className={`shrink-0 object-contain ${cls}`} style={{ width: s, height: s, ...fio }} />
    : <svg viewBox="0 0 100 100" width={s} height={s} role="img" aria-label={name ? `Logo de ${name}` : undefined} aria-hidden={!name} className={`shrink-0 ${cls}`} style={fio}><VBuilt c={flag.crest ?? autoCrest(flag)} /></svg>;
  return inteira ? <span data-moldura={m?.join("-") ?? ml ?? fx} className={`relative isolate inline-grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>{forte && <span className="absolute inset-0 -z-10"><Aura k={fx} folga={0.26} /></span>}{logo}{m ? <Moldura p={m} /> : ml ? <MolduraPasse k={ml} /> : null}</span> : logo;
}
/** Moldura de prêmio, por cima da logo: o metal diz a posição e o enfeite diz o ranking. */
export function Moldura({ p }: { p: Premio }) {
  const id = useId(), [a, b, c] = metalDe(p), cat = CATS[p[1]], n = p[2] === 1 ? 12 : p[2] === 2 ? 8 : 6, d = ENFEITE[p[1]];
  if (!cat) return null;
  return <svg viewBox="0 0 100 100" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset=".45" stopColor={b} /><stop offset=".6" stopColor={a} /><stop offset="1" stopColor={c} /></linearGradient></defs>
    {p[2] === 1 && <circle cx="50" cy="50" r="46" fill="none" stroke={cat.cor} strokeOpacity=".35" strokeWidth="7" />}
    <circle cx="50" cy="50" r="42" fill="none" stroke="#0c0a09" strokeWidth="7" /><circle cx="50" cy="50" r="42" fill="none" stroke={`url(#${id})`} strokeWidth={p[2] === 1 ? 4.5 : 3.5} />
    {p[2] < 3 && <circle cx="50" cy="50" r="37.5" fill="none" stroke={b} strokeWidth="1" />}
    {Array.from({ length: n }, (_, i) => { const maior = i % (n / (p[2] === 1 ? 4 : 2)) === 0; return <path key={i} d={d} fillRule="evenodd" fill={maior ? cat.cor : a} stroke="#0c0a09" strokeWidth={maior ? 0.7 : 1} transform={`rotate(${(i * 360) / n} 50 50) translate(50 ${maior ? 7.5 : 8}) scale(${maior ? 1.35 : 0.72})`} />; })}
  </svg>;
}
/** O título que a vila está usando, na cor do metal da posição. */
export function Titulo({ p, className = "", inteiro }: { p?: Premio | string | null; className?: string; inteiro?: boolean }) {
  if (typeof p === "string") return <TituloPasse k={p} className={className} />;
  const t = tituloDe(p); if (!p || !t) return null; const [a, b, c] = metalDe(p);
  return <span data-titulo title={`${p[2]}º em ${CATS[p[1]].nome} na Temporada ${p[0]}`} className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold leading-tight ${className}`} style={{ color: a, borderColor: b, background: `linear-gradient(90deg, ${c}99, #0c0a09cc)` }}>
    <svg viewBox="-6 -6 12 12" width="11" height="11" aria-hidden className="shrink-0"><path d={ENFEITE[p[1]]} fill={CATS[p[1]].cor} fillRule="evenodd" /></svg><span className={inteiro ? "whitespace-normal" : "truncate"}>{t}</span></span>;
}
// brilho dourado no mapa para a vila de quem apoia
const Destaque = ({ x, y, r }: { x: number; y: number; r: number }) => <g data-destaque-mapa transform={`translate(${x} ${y}) scale(${r / 50})`} className="kv-destaque">
  <g className="kv-cx-gira" style={{ animationDuration: "26s", transformOrigin: "0 0" }}>{Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5})`} d={i % 2 ? "M-6 -56 L0 -84 L6 -56Z" : "M-8 -56 L0 -106 L8 -56Z"} fill="#fbbf24" fillOpacity=".85" stroke="#7c2d12" strokeOpacity=".55" strokeWidth="1.6" />)}</g>
  <circle r="66" fill="none" stroke="#fde68a" strokeWidth="5" /><circle r="70" fill="none" stroke="#92400e" strokeWidth="2.500" /></g>;
// a mesma marca dentro de outro desenho (mapa)
export function CrestMark({ flag, x, y, r }: { flag: Flag; x: number; y: number; r: number }) {
  const url = useVillageLogo(flag);
  return <g style={{ pointerEvents: "none" }}>{flag.cos?.ap ? <Destaque x={x} y={y} r={r} /> : null}<circle cx={x} cy={y} r={r * 1.08} fill="#fff7e0" stroke={flagColor(flag)} strokeWidth={r * 0.2} />{(flag.cos?.m || flag.cos?.ml) && <circle cx={x} cy={y} r={r * 1.24} fill="none" stroke={flag.cos.m ? metalDe(flag.cos.m)[1] : MOLDURA_COR[flag.cos.ml!]} strokeWidth={r * 0.13} />}
    {url ? <image href={url} x={x - r * 0.8} y={y - r * 0.8} width={r * 1.6} height={r * 1.6} /> : <svg x={x - r * 0.86} y={y - r * 0.86} width={r * 1.72} height={r * 1.72} viewBox="0 0 100 100"><VBuilt c={flag.crest ?? autoCrest(flag)} /></svg>}</g>;
}
// nome da vila com o logo e a cor dela
export function VillageName({ flag, name, size = 14, className = "" }: { flag: Flag; name: string; size?: number; className?: string }) {
  return <span className={`inline-flex min-w-0 max-w-full items-center gap-1 ${className}`}><VillageCrest flag={flag} size={size} /><NomeVila name={name} id={flag.id} cos={flag.cos} style={{ color: flagColor(flag) }} /></span>;
}

/* ---------- Exame Chunin: de que vila é cada ninja ---------- */
const Flags = createContext<Record<string, { flag?: Flag }>>({});
export const FlagsProvider = Flags.Provider;
type De = { village_id?: string | null; vname: string };
export function useFlag(n: De): Flag { const f = useContext(Flags); return n.village_id ? f[n.village_id]?.flag ?? { id: n.village_id } : npcFlag(n.vname); }
// nome da vila de um ninja do exame, com logo e cor
export function De({ n, size = 13, className }: { n: De; size?: number; className?: string }) { return <VillageName flag={useFlag(n)} name={n.vname} size={size} className={className} />; }
// anel na cor da vila e o logo no canto do retrato
export function Marcado({ n, size, children }: { n: De; size: number; children: React.ReactNode }) {
  const f = useFlag(n), c = flagColor(f), b = Math.max(13, Math.round(size * 0.4));
  return <span data-marca className="relative inline-block rounded-full" style={{ boxShadow: `0 0 0 ${size > 60 ? 3 : 2}px ${c}` }}>{children}<span className="absolute -bottom-1 -left-1 grid place-items-center rounded-full bg-stone-950" style={{ width: b, height: b, boxShadow: `0 0 0 1px ${c}` }}><VillageCrest flag={f} size={b - 2} /></span></span>;
}
