"use client";
// Miniatura de cada recompensa do passe: o cosmético aparece funcionando, com a logo e a foto da própria vila.
import { memo, useMemo } from "react";
import { CenaVila, FotoPerfil, fundoPasse } from "./Cosmeticos";
import { BeastArt } from "./Beast";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { KageFace } from "./KageFace";
import { Titulo, VillageCrest } from "./VillageCrest";
import { Esculpido } from "./VillageScene";
import { Rosto } from "./ui";
import { SUGERE, lookInicial, lookNovo, type KageLook } from "@/lib/kage";
import { fmt, type GameState } from "@/lib/kv";
import { CORES } from "@/lib/gratis";
import { METADE, RECURSO, TIPO, nomeCos, olhoUrl, partes, skinUrl, type Rec, type Rosto5 } from "@/lib/passe";
import { VILA } from "@/lib/vila";

const SEM_CENA = ["fogo", "vento", "agua", "terra", "raio"];
/** O Kage da vila como modelo: sem chapéu e olhando firme, para o olho e a roupa aparecerem. */
export function useModelo(s: GameState): KageLook {
  const k = s.residents.find((r) => r.is_kage);
  return useMemo(() => ({ ...(k?.look ? lookNovo(k.look) : lookInicial(k?.sex ?? "M", s.village.country)), chapeu: "sem", acess: "nenhum", olhos: "firme", padrao2: undefined }), [k?.look, k?.sex, s.village.country]);
}
export const CosArte = memo(function CosArte({ c, size = 72, rosto }: { c: string; size?: number; rosto?: Rosto5 }) {
  const { state } = useGame(), s = state!, v = s.village, [t, x] = partes(c), look = useModelo(s), kage = s.residents.find((r) => r.is_kage);
  const vila = { ...v, cos: {} }, foto = <FotoPerfil src={v.avatar} cos={{ [t === "aura" ? "au" : t === "borda" ? "bo" : "fo"]: x }} className={c === "aura:susanoo" ? "mt-6" : ""} size={Math.round(size * (t === "aura" ? 0.62 : 0.82))} vazio={kage ? <Rosto r={kage} /> : null} />;
  const miolo = t === "cor" ? <b translate="no" className="line-clamp-2 w-full break-words px-1 text-center text-base leading-snug" style={{ color: CORES[x]?.[1] }}>{v.name}</b>
    : t === "olho" ? <img src={olhoUrl(x)} alt="" loading="lazy" className="drop-shadow-[0_3px_6px_#000a]" style={{ width: size * 0.78, height: size * 0.78 }} />
    : t === "peca" ? (() => { const i = x.indexOf("-"), k = x.slice(0, i), p = x.slice(i + 1); return <span className="block overflow-hidden rounded-lg" style={{ width: size * 0.94, height: size * 0.94 }}><KageFace look={{ ...look, ...SUGERE[x], [k]: p }} /></span>; })()
    : t === "aura" || t === "borda" || t === "foto" ? foto
    : t === "titulo" ? <Titulo p={x} className={size < 90 ? "!whitespace-normal !rounded-lg text-center !text-[10px] [&>span]:!whitespace-normal" : "!text-sm"} />
    : t === "fundo" ? <span className="block rounded-lg border border-stone-700" style={{ width: size * 1.3, height: size * 0.72, maxWidth: "100%", ...fundoPasse(x, true) }} />
    : t === "cena" ? <span className="relative block overflow-hidden rounded-lg border border-stone-700" style={{ width: size * 1.3, height: size * 0.79, maxWidth: "100%" }}><img src={`${VILA}${v.country === "fogo" || !SEM_CENA.includes(v.country) ? "base" : `base-${v.country}`}.webp`} alt="" loading="lazy" className="h-full w-full object-cover" /><CenaVila k={x} /></span>
    : t === "moldura" ? <VillageCrest flag={{ ...vila, cos: { ml: x } }} size={Math.round(size * 0.86)} /> : t === "fx" ? <VillageCrest flag={{ ...vila, cos: { fx: x } }} size={Math.round(size * 0.66)} />
    : t === "monte" ? <svg viewBox="312 100 98 144" style={{ height: size, width: size * 0.7 }}><Esculpido d="M319 238 V142 Q325 107 361 106 Q398 107 404 142 V238Z" x={361} i={1} mat={x} f={rosto ?? { id: kage?.id ?? 0, n: kage?.name ?? "Kage", s: kage?.sex ?? "M", l: kage?.look ?? null, i: kage?.image ?? null }} /></svg>
    : t === "gif" ? <span className="relative grid place-items-center rounded-xl border-2 border-dashed border-fuchsia-500 bg-fuchsia-950/40 font-black text-fuchsia-200" style={{ width: size * 0.8, height: size * 0.8, fontSize: size * 0.26 }}><span className="kv-pulse">GIF</span></span>
    : t === "skin" ? <img src={skinUrl(x)} alt="" loading="lazy" className="rounded-lg object-cover" style={{ width: size * 0.94, height: size * 0.94 }} /> : null;
  return <span data-cos-arte={c} className="relative grid max-w-full place-items-center" style={{ minHeight: size, minWidth: size }}>{miolo}</span>;
});
/** Metade de Kurama: a mesma arte da besta, com a cor de cada metade. */
export const MetadeArte = ({ m, className = "" }: { m: "yin" | "yang"; className?: string }) => <span data-metade={m} className={`relative block overflow-hidden rounded-xl ${className}`}>
  <span className="block h-full w-full" style={{ filter: m === "yin" ? "saturate(.55) hue-rotate(-14deg) brightness(.72) contrast(1.150)" : "saturate(1.300) brightness(1.120)" }}><BeastArt b={{ tails: 9, color: m === "yin" ? "#7f1d1d" : "#f59e0b", name: METADE[m] }} className="h-full w-full" /></span>
  <span className="absolute bottom-1 right-1 grid h-6 w-6 place-items-center rounded-full border text-sm font-black" style={m === "yin" ? { background: "#0c0a09", color: "#fecaca", borderColor: "#b91c1c" } : { background: "#fef9c3", color: "#7c2d12", borderColor: "#f59e0b" }}>{m === "yin" ? "陰" : "陽"}</span></span>;
export function RecArte({ r, size = 72 }: { r: Rec; size?: number }) {
  const { state } = useGame(), d = r.k === "item" ? state!.defs.items[r.c!] : null, caixa = "grid place-items-center rounded-xl border", q = size * 0.78;
  if (r.k === "cos") return <CosArte c={r.c!} size={size} />;
  if (r.k === "kurama") return <span style={{ width: size * 0.9, height: size }} className="block"><MetadeArte m={r.c as "yin"} className="h-full w-full" /></span>;
  if (r.k === "skin") return <span className="relative block overflow-hidden rounded-xl border-2" style={{ width: q, height: q, borderColor: r.t === 2 ? "#f59e0b" : "#38bdf8" }}><img src={skinUrl(r.t === 2 ? "naruto-sabio" : "sasuke-akatsuki")} alt="" loading="lazy" className="h-full w-full object-cover opacity-55 blur-[1.500px]" /><span className="absolute inset-0 grid place-items-center text-2xl font-black text-white drop-shadow-[0_1px_3px_#000]">?</span></span>;
  if (r.k === "rel") return <span className={caixa} style={{ width: q, height: q, color: r.t === 2 ? "#c084fc" : "#38bdf8", borderColor: "currentColor", background: "#0c0a09" }}><Icon name="lendario" size={size * 0.42} /></span>;
  const cor = r.k === "ryo" ? "#facc15" : r.k === "perg" ? "#fb923c" : r.k === "prest" ? "#fcd34d" : r.c === "food" ? "#84cc16" : r.c === "wood" ? "#b45309" : r.c === "stone" ? "#a8a29e" : d?.kind === "fragmento" ? "#c084fc" : d?.kind === "raro" ? "#e879f9" : d?.kind === "terra" ? "#2dd4bf" : "#f97316";
  return <span className={caixa} style={{ width: q, height: q, color: cor, borderColor: `${cor}77`, background: `radial-gradient(circle at 50% 35%, ${cor}33, #0c0a09 75%)` }}><Icon name={r.k === "ryo" ? "ryo" : r.k === "perg" ? "convocar" : r.k === "prest" ? "lendario" : RECURSO[r.c!]?.[1] ?? (d?.kind === "fragmento" ? "shuriken" : "bag")} size={size * 0.4} /></span>;
}
export function RecNome({ r }: { r: Rec }) {
  const { state } = useGame();
  return r.k === "cos" ? <>{nomeCos(r.c!)}</> : r.k === "skin" ? <>{r.t === 2 ? "Escolha de skin especial" : "Escolha de skin comum"}</> : r.k === "kurama" ? <>{METADE[r.c!]}</> : r.k === "rel" ? <>{r.t === 2 ? "Relíquia épica" : "Relíquia comum ou rara"}</>
    : <><span className="tabular-nums">{fmt(r.q!)}</span> {RECURSO[r.k]?.[0] ?? RECURSO[r.c!]?.[0] ?? state!.defs.items[r.c!]?.name ?? r.c}</>;
}
export const recTipo = (r: Rec) => (r.k === "cos" ? TIPO[partes(r.c!)[0]] : r.k === "skin" ? "Só visual" : r.k === "kurama" ? "Selada em um ninja" : r.k === "rel" ? "Relíquia" : "Recurso");

