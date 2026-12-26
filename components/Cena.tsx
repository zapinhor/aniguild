"use client";
// Peças comuns das telas de guerra: cena do anime com texto por cima, quem lutou e o que caiu.
import { Icon } from "./Icon";
import { RelicIcon } from "./RelicIcon";
import { FRAG_COR, RARO, type Fate, type Premio } from "@/lib/guerra";
import { TIER, relicDef } from "@/lib/relics";
import { fmt, itemName, type GameState } from "@/lib/kv";

/** Foto do anime com o título embaixo. */
export function Cena({ src, alt, children, className = "", foco = "50% 35%", apagada, alta }: { src: string; alt: string; children?: React.ReactNode; className?: string; foco?: string; apagada?: boolean; alta?: boolean }) {
  return <div className={`relative overflow-hidden rounded-xl border border-stone-800 bg-stone-950 ${className}`}>
    <img src={src} alt={alt} loading="lazy" className={`w-full object-cover ${alta ? "h-52 sm:h-72" : "aspect-[16/9]"} ${apagada ? "opacity-50 grayscale" : ""}`} style={{ objectPosition: foco }} />
    {children && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-3 pt-10">{children}</div>}</div>;
}

const COR: Record<string, string> = { morto: "text-red-400", ferido: "text-amber-300", capturado: "text-fuchsia-300", ileso: "text-stone-400" };
const TXT: Record<string, string> = { morto: "morto", ferido: "ferido", capturado: "preso" };
/** Lista de quem lutou: primeiro quem morreu, ficou preso ou se feriu. */
export function Lutaram({ t, l }: { t: string; l?: Fate[] }) {
  if (!l?.length) return null;
  const peso = { morto: 0, capturado: 1, ferido: 2 } as Record<string, number>, o = [...l].sort((a, b) => (peso[a.fate] ?? 3) - (peso[b.fate] ?? 3));
  return <div className="text-[11px] leading-relaxed text-stone-400"><span className="text-stone-500">{t}: </span>{o.map((f, i) => <span key={i}>{i ? ", " : ""}<span className={COR[f.fate] ?? ""}><span translate="no">{f.name}</span>{TXT[f.fate] ? ` (${TXT[f.fate]})` : ""}</span></span>)}</div>;
}

/** Um prêmio: relíquia com foto ou recurso com a quantidade. */
export function PremioTag({ p, s }: { p: Premio; s: GameState }) {
  const r = p.r ? RARO[p.r] : null, d = p.k === "relic" ? relicDef(s, p.code) : undefined, frag = /^frag(\d)$/.exec(p.code)?.[1], c = r?.c ?? (d ? TIER[d.tier].c : frag ? FRAG_COR[+frag] : "#2dd4bf");
  return <span className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs" style={{ borderColor: c + "66", background: c + "14" }}>
    {d ? <RelicIcon code={p.code} d={d} size={26} /> : <span style={{ color: c }}><Icon name={frag ? "shuriken" : "bag"} size={14} /></span>}
    <span><b>{d ? d.name : `${fmt(p.q)} × ${itemName(s, p.code)}`}</b>{r && <span className="ml-1 text-[10px]" style={{ color: c }}>{r.l}</span>}</span></span>;
}

/** Barra com texto em cima, para vida de chefe e fases da guerra. */
export const Vida = ({ v, max, c = "#ef4444", h = 10 }: { v: number; max: number; c?: string; h?: number }) => <div className="w-full overflow-hidden rounded-full bg-stone-800" style={{ height: h }}><div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(v > 0 ? 1 : 0, Math.min(100, (v / Math.max(1, max)) * 100))}%`, background: `linear-gradient(90deg, ${c}, ${c}bb)` }} /></div>;
