"use client";
// Selo e estilo do nome de quem apoia o jogo. Nos textos corridos o selo entra sozinho (lib/selos.ts); aqui é para onde o nome da vila tem lugar próprio.
import { CORES } from "@/lib/gratis";
import { SELO, useSelado } from "@/lib/selos";
import type { Cos } from "@/lib/premios";
import { NomeFx, useNomeVivo } from "./NomeFx";

export const Selo = ({ className = "" }: { className?: string }) => <span data-selo="1" role="img" aria-label="Apoiador do jogo" title="Apoiador do jogo" translate="no" className={`kv-selo shrink-0 ${className}`}>{SELO}</span>;
// atrás, os elementos do estilo; depois um contorno escuro, para o nome continuar legível; na frente, o texto
const Estilo = ({ e, name, className = "", quebra, fim, livre }: { e: string; name: string; className?: string; quebra?: boolean; livre?: boolean; fim?: React.ReactNode }) => { const r = useNomeVivo(); return <span ref={r} data-n={name} data-livre={livre || undefined} className={`kv-nf ${quebra ? "kv-nf-quebra" : ""} ${className}`}><NomeFx e={e} /><span translate="no" className={`kv-nm kv-nm-${e} ${quebra ? "" : "block truncate"}`}>{name}</span>{fim}<NomeFx e={e} frente /></span>; };
/** Só o nome, com o estilo escolhido (e sem selo). Serve de amostra, e nome longo desce de linha. */
export const NomeEstilo = ({ e, name, className = "" }: { e: string; name: string; className?: string }) => <span data-selo data-estilo={e} className="min-w-0 max-w-full"><Estilo e={e} name={name} quebra livre className={className} /></span>;
/** Nome da vila. Quem apoia aparece com o selo e o estilo do nome; os outros, como sempre. */
/** quebra: nome longo desce de linha, com o selo junto da última palavra, em vez de ser cortado. */
export function NomeVila({ name, id, cos, className = "", style: st, quebra }: { name: string; id?: string | null; cos?: Cos | null; className?: string; style?: React.CSSProperties; quebra?: boolean }) {
  const s = useSelado(id), ap = !!cos?.ap || !!s, e = cos?.nm ?? s?.e, cor = cos?.nc && CORES[cos.nc]?.[1], style = cor ? { ...st, color: cor } : st;   // a cor grátis vale para todos; o estilo de quem apoia fica por cima
  if (!ap) return <span className={`truncate ${className}`} style={style}>{name}</span>;
  if (quebra) return <span data-selo className="min-w-0">{e ? <Estilo e={e} name={name} quebra className={className} fim={<Selo />} /> : <><span translate="no" className={className} style={style}>{name}</span><Selo /></>}</span>;
  return <span data-selo className="inline-flex min-w-0 max-w-full items-center">{e ? <Estilo e={e} name={name} className={className} /> : <span translate="no" className={`truncate ${className}`} style={style}>{name}</span>}<Selo /></span>;
}
