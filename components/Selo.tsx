"use client";
// Selo e estilo do nome de quem apoia o jogo. Nos textos corridos o selo entra sozinho (lib/selos.ts); aqui é para onde o nome da vila tem lugar próprio.
import { SELO, useSelado } from "@/lib/selos";
import type { Cos } from "@/lib/premios";

export const Selo = ({ className = "" }: { className?: string }) => <span data-selo="1" role="img" aria-label="Apoiador do jogo" title="Apoiador do jogo" translate="no" className={`kv-selo shrink-0 ${className}`}>{SELO}</span>;
/** Só o nome, com o estilo escolhido (e sem selo). Serve de amostra. */
export const NomeEstilo = ({ e, children, className = "" }: { e?: string | null; children: React.ReactNode; className?: string }) => <span data-selo data-estilo={e ?? undefined} translate="no" className={`${e ? `kv-nm kv-nm-${e}` : ""} ${className}`}>{children}</span>;
/** Nome da vila. Quem apoia aparece com o selo e o estilo do nome; os outros, como sempre. */
/** quebra: nome longo desce de linha, com o selo junto da última palavra, em vez de ser cortado. */
export function NomeVila({ name, id, cos, className = "", style, quebra }: { name: string; id?: string | null; cos?: Cos | null; className?: string; style?: React.CSSProperties; quebra?: boolean }) {
  const s = useSelado(id), ap = !!cos?.ap || !!s, e = cos?.nm ?? s?.e;
  if (!ap) return <span className={`truncate ${className}`} style={style}>{name}</span>;
  if (quebra) return <span data-selo className="min-w-0"><span translate="no" className={`${e ? `kv-nm kv-nm-${e}` : ""} ${className}`} style={e ? undefined : style}>{name}</span><Selo /></span>;
  return <span data-selo className="inline-flex min-w-0 max-w-full items-center"><span translate="no" className={`truncate ${e ? `kv-nm kv-nm-${e}` : ""} ${className}`} style={e ? undefined : style}>{name}</span><Selo /></span>;
}
