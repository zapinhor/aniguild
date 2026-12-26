// Foto oficial da arma quando existe; senão o desenho da relíquia (48×48), na cor do nível dela.
import { fotoArma } from "@/lib/guerra";
import { TIER } from "@/lib/relics";
import type { RelicDef } from "@/lib/kv";

const cabo = "M22 34h4v10h-4z";
const D: Record<string, React.ReactNode> = {
  kunai_tres: <path d="M24 3l5 15-5 7-5-7zM14 12l4 12-6-3zM34 12l-4 12 6-3zM22 24h4v12h-4zM24 36a4 4 0 100 8 4 4 0 000-8z" />,
  fuma: <path d="M24 24L18 4l14 9zM24 24l20-6-9 14zM24 24l6 20-14-9zM24 24L4 30l9-14z" />,
  tessen: <path d="M24 42L5 16a27 27 0 0138 0zM22 40h4v6h-4z" />, gunbai: <path d="M24 3c14 0 19 9 13 17-3 4-5 6-10 8v17h-6V28c-5-2-7-4-10-8C5 12 10 3 24 3z" />,
  tanto_raiz: <path d="M34 4l3 3-19 23-4-4zM12 26l10 10-3 2-3-3-7 8-4-4 8-7-3-3z" />, laminas_chakra: <path d="M6 28L28 4l-5 20-9 9zM20 44l22-24-5 20-9 5zM8 32l6 6-4 4-6-6zM36 6l6 6-4 4-6-6z" />,
  bastao: <path d="M38 3l7 7L10 45l-7-7zM33 8l7 7" />, foice: <path d="M20 4c14-2 23 5 24 16-6-7-12-9-20-8v32h-4zM20 14c10-1 17 4 18 12-5-5-10-7-18-6zM20 24c7-1 12 3 13 9-4-4-8-5-13-4z" />,
  samehada: <path d="M22 2h7l5 6-3 3 4 4-4 4 3 4-4 4H18l-4-4 3-4-4-4 4-4-3-3zM22 29h5v17h-5z" />, kubikiribocho: <path d="M14 3h14l8 8v23H14zM20 9a4 4 0 100 8 4 4 0 000-8zM22 34h5v12h-5z" fillRule="evenodd" />,
  kiba: <path d="M12 3l4 8 4 1-3 4 3 14h-7L9 16zM36 3l-4 8-4 1 3 4-3 14h7l4-14zM14 31h4v13h-4zM30 31h4v13h-4z" />, nuibari: <path d="M24 2l3 28v10a3 3 0 01-6 0V30zM30 38c10 0 12-8 6-12s-14 2-8 6" stroke="currentColor" strokeWidth="2" />,
  shibuki: <path d="M12 4h24v26H12zM16 8v18h7V8zM26 8v18h6V8zM22 31h4v14h-4z" fillRule="evenodd" />, kabutowari: <path d="M4 8h16v14H4zM28 6c12 0 16 8 16 14H28zM10 22h4v22h-4zM32 20h4v24h-4zM14 32h18v3H14z" />,
  hiramekarei: <path d="M24 2c10 4 14 14 10 26l-6 5h-8l-6-5C10 16 14 6 24 2zM20 34h3v11h-3zM26 34h3v11h-3z" />, kusanagi: <path d="M40 2l3 3-24 28-4-4zM12 27l9 9-2 2-9-9zM11 34l4 4-7 7-4-4z" />,
  colete: <path d="M14 4l6 5h8l6-5 8 8-5 6v26H11V18l-5-6zM17 20v7h5v-7zM26 20v7h5v-7z" fillRule="evenodd" />, sandalias: <path d="M8 18c0-10 11-10 11 0 0 6-2 9-2 16 0 9-9 9-9 0 0-6 0-10 0-16zM29 14c0-10 11-10 11 0 0 6 0 10 0 16 0 9-9 9-9 0 0-7-2-10-2-16z" />,
  mascara: <path d="M10 4l9 7h10l9-7 2 18c0 12-7 20-16 22C15 42 8 34 8 22zM15 21l7 3-7 3zM33 21l-7 3 7 3zM21 33h6l-3 3z" fillRule="evenodd" />, colar: <path d="M8 4c0 16 6 22 14 24l-4 8 6 10 6-10-4-8c8-2 14-8 14-24h-4c0 12-5 19-12 20C17 23 12 16 12 4z" />,
  anel: <path d="M24 16a14 14 0 100 28 14 14 0 000-28zm0 6a8 8 0 110 16 8 8 0 010-16zM17 4h14l4 7-11 8-11-8z" fillRule="evenodd" />, karasu: <path d="M14 8L8 2l8 2h16l8-2-6 6v12l-6 6v4l10 4v12H10V34l10-4v-4l-6-6zM19 13v4h3v-4zM27 13v4h3v-4z" fillRule="evenodd" />,
  bolsa_sapo: <path d="M14 8a5 5 0 119 3h2a5 5 0 119 3c7 4 10 11 10 17 0 9-9 13-20 13S4 40 4 31c0-6 3-13 10-17zM12 28c8 7 16 7 24 0-8 3-16 3-24 0z" fillRule="evenodd" />, manto_seis: <path d="M18 3h12l3 6 11 8-5 9-4-2 3 21H10l3-21-4 2-5-9 11-8zM24 18a3 3 0 100 6 3 3 0 000-6zM19 28a3 3 0 100 6 3 3 0 000-6zM29 28a3 3 0 100 6 3 3 0 000-6z" fillRule="evenodd" />,
  coroa_neve: <path d="M12 6h24l8 10-6 5v23H10V21l-6-5zM24 14l-2 6-6-1 4 5-4 5 6-1 2 6 2-6 6 1-4-5 4-5-6 1z" fillRule="evenodd" />,
  arado: <path d="M4 10l3-3 17 15h12l8 8-8 4-6-6-6 12-14 4 8-16z" />, estatua: <path d="M24 3a7 7 0 015 12l7 6 2 14h4v9H6v-9h4l2-14 7-6a7 7 0 015-12z" />, incenso: <path d="M8 26h32l-4 14h-4l2 4H14l2-4h-4zM18 22c-4-5 4-7 0-14M24 22c-4-5 4-7 0-16M30 22c-4-5 4-7 0-14" stroke="currentColor" strokeWidth="2.500" />,
  tratado: <path d="M8 4h28a4 4 0 014 4v36H12a4 4 0 01-4-4zM24 12c-8 4-8 14 0 20 8-6 8-16 0-20z" fillRule="evenodd" />, mapa_velho: <path d="M4 10l13-5 14 5 13-5v33l-13 5-14-5-13 5zM14 20l4 4-4 4 3 3 4-4 4 4 3-3-4-4 4-4-3-3-4 4-4-4z" fillRule="evenodd" />,
  semente: <path d="M24 20c-10 0-14-7-13-14 9-1 13 5 13 10 0-7 5-12 14-11 1 9-4 15-12 15v6c8 1 12 6 12 11 0 6-6 9-14 9s-14-3-14-9c0-5 5-10 14-11z" />, cofre: <path d="M6 18c0-8 5-12 12-12h12c7 0 12 4 12 12v4H28v-3h-8v3H6zM6 25h14v5h8v-5h14v18H6z" />,
  selo_barreira: <path d="M24 2l19 11v22L24 46 5 35V13zM24 9L11 17v14l13 8 13-8V17zM24 15l8 5v9l-8 5-8-5v-9z" fillRule="evenodd" />, livro_bingo: <path d="M8 4h30v40H8zM14 10v6h18v-6zM17 22a3 3 0 100 6 3 3 0 000-6zM29 22a3 3 0 100 6 3 3 0 000-6zM17 33a3 3 0 100 6 3 3 0 000-6zM29 33a3 3 0 100 6 3 3 0 000-6z" fillRule="evenodd" />,
  chama: <path d="M26 2c2 10 14 15 14 27a16 16 0 01-32 0c0-7 5-10 6-17 4 3 5 6 5 9 5-5 7-11 7-19z" />, concha: <path d="M24 5c12 0 20 9 20 18L30 41H18L4 23C4 14 12 5 24 5zM23 9l-2 28h6L25 9zM13 13l6 23M35 13l-6 23" fillRule="evenodd" />,
  fruto: <path d="M26 12c3-6 8-9 13-9-1 6-5 9-10 10 9 1 14 8 14 16 0 10-9 16-19 16S5 39 5 29c0-9 7-16 16-16 0-3-2-6-4-8l4-2c3 3 5 6 5 9z" />, gedo: <path d="M24 3l4 6 6-4 1 8 7 2-4 7 3 21H7l3-21-4-7 7-2 1-8 6 4zM16 20l6 3-6 3zM32 20l-6 3 6 3zM15 32h18v4H15z" fillRule="evenodd" />,
  tabua: <path d="M10 6l6-3h18l5 5-1 36H9zM16 13v3h16v-3zM16 20v3h16v-3zM16 27v3h16v-3zM16 34v3h9v-3z" fillRule="evenodd" />, tesouro_mar: <path d="M4 34c4-4 8 0 12-3s8-3 12 0 8 0 16 0v12H4zM14 18a8 5 0 1016 0 8 5 0 10-16 0zM22 9a8 5 0 1016 0 8 5 0 10-16 0zM10 25a8 5 0 1016 0 8 5 0 10-16 0z" />,
};
const ROLO = <path d="M8 5h28a5 5 0 010 10h-2v18h4a5 5 0 010 10H12a5 5 0 01-5-5 5 5 0 015-5h2V15H8a5 5 0 010-10zM20 18v12h8V18zM22 20h4v8h-4z" fillRule="evenodd" />;

export function RelicIcon({ code, d, size = 48, dim }: { code: string; d: RelicDef; size?: number; dim?: boolean }) {
  const c = TIER[d.tier].c, foto = fotoArma(code, size < 90);
  if (foto) return <span className={`relative block shrink-0 overflow-hidden rounded-xl border-2 bg-stone-950 ${dim ? "opacity-45 grayscale" : ""}`} style={{ width: size, height: size, borderColor: c + "cc", boxShadow: d.tier >= 3 && !dim ? `0 0 14px ${c}66` : undefined }}><img src={foto} alt="" loading="lazy" className="h-full w-full object-cover" /></span>;
  return <span className={`grid shrink-0 place-items-center rounded-xl border ${dim ? "opacity-45 grayscale" : ""}`} style={{ width: size, height: size, color: c, borderColor: c + "88", background: `radial-gradient(circle at 50% 30%, ${c}33, #0c0a09 75%)`, boxShadow: d.tier >= 3 && !dim ? `0 0 14px ${c}55` : undefined }}>
    <svg viewBox="0 0 48 48" width={size * 0.66} height={size * 0.66} fill="currentColor" aria-hidden>{D[code] ?? (d.kind === "jutsu" ? ROLO : <path d={cabo} />)}</svg></span>;
}
export const TierBadge = ({ d }: { d: RelicDef }) => <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: TIER[d.tier].c, background: TIER[d.tier].c + "1f" }}>{TIER[d.tier].l}{d.tier >= 3 ? " · única" : ""}</span>;
