"use client";
// Tudo o que pode ser desbloqueado, num lugar só, dizendo de onde vem cada coisa: de graça, passe gratuito, passe pago ou apoio.
import Link from "next/link";
import { memo, useMemo, useState } from "react";
import { FotoPerfil } from "./Cosmeticos";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { CosArte, MetadeArte, RecArte } from "./PasseArte";
import { Capa } from "./ApoioArte";
import { NomeEstilo, Selo } from "./Selo";
import { FundoVivo } from "./Vivos";
import { Rosto } from "./ui";
import { EXCL, type Pessoa } from "@/lib/apoio";
import { GRATIS } from "@/lib/gratis";
import { fmt } from "@/lib/kv";
import { METADE, OLHOS, RECURSO, SKINS, TIPO, nomeCos, partes, type Passe, type Rec } from "@/lib/passe";

export type Origem = "gratis" | "passe" | "pago" | "apoio";
export const ORIGEM: Record<Origem, [string, string, string]> = {   // nome, cor do texto e do fundo
  gratis: ["De graça", "#a7f3d0", "#064e3b"], passe: ["Passe gratuito", "#bae6fd", "#0c4a6e"], pago: ["Passe pago", "#fde68a", "#78350f"], apoio: ["Apoiador", "#fecaca", "#7f1d1d"],
};
/** Etiqueta de onde vem: sempre com texto, nunca só a cor. */
export const Etiqueta = ({ o, n, className = "" }: { o: Origem; n?: number; className?: string }) => <span data-origem={o} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold leading-tight ${className}`} style={{ color: ORIGEM[o][1], background: ORIGEM[o][2] }}>{o === "apoio" && <Selo />}{ORIGEM[o][0]}{n ? ` · nível ${n}` : ""}</span>;

/** Amostra de um cosmético só de apoiador, com o nome e a foto da própria vila. */
export const ExclArte = memo(function ExclArte({ t, c, size = 76 }: { t: string; c: string; size?: number }) {
  const { state } = useGame(), s = state!, v = s.village, kage = s.residents.find((r) => r.is_kage);
  const gente = useMemo(() => [...s.residents].filter((r) => r.status === "morador" && (r.image || r.is_kage)).sort((a, b) => b.power - a.power).slice(0, 3) as unknown as Pessoa[], [s.residents]);
  if (t === "nm") return <span className="grid w-full place-items-center px-2" style={{ minHeight: size }}><NomeEstilo e={c} name={v.name} className="text-center text-base leading-snug" /></span>;
  if (t === "bv") return <span className="grid place-items-center" style={{ minHeight: size, minWidth: size }}><FotoPerfil src={v.avatar} cos={{ bv: c }} size={Math.round(size * 0.78)} vazio={kage ? <Rosto r={kage} /> : null} /></span>;
  if (t === "pc") return <span className="grid place-items-center" style={{ minHeight: size }}><CosArte c={`peca:${c}`} size={size} /></span>;
  if (t === "fv") return <span className="relative isolate block w-full overflow-hidden rounded-lg border border-stone-700" style={{ height: size }}><FundoVivo k={c} puro mini /></span>;
  return <span className="block w-full overflow-hidden rounded-lg border border-stone-700" style={{ height: size }}><span className="block origin-top-left" style={{ width: 340, transform: `scale(${size / 208})`, transformOrigin: "50% 0", marginLeft: "calc(50% - 170px)" }}><Capa k={c} l={gente} clans={s.clans} fv={v.cos?.fv} /></span></span>;
});
export const EXCL_NOME: Record<string, [string, string]> = { nm: ["Estilo do nome da vila", "Aparece em ranking, exame, conversa, raid e perfil."], bv: ["Bordas vivas da foto", "Molduras que se mexem em volta da sua foto."], fv: ["Fundos vivos", "Atrás do perfil e do cartão de visitas."], cp: ["Capas do cartão de visitas", "Mostram até 6 pessoas da sua vila."], pc: ["Roupas do Kage", "Para vestir em Meu Kage. Mesmo sem apoio depois, a roupa que ele já usa continua."] };

type Item = { k: string; g: string; o: Origem; n?: number; nome: string; tem: boolean; arte: React.ReactNode; extra?: string };
const ORDEM = ["cor", "olho", "peca", "aura", "borda", "foto", "titulo", "fundo", "cena", "monte", "moldura", "fx", "gif", "skin"];
export function Catalogo({ d }: { d: Passe | null }) {
  const { state } = useGame(), apoia = !!state!.apoio?.on, [f, setF] = useState<"tudo" | Origem | "tenho" | "falta">("tudo");
  const { itens, soma } = useMemo(() => {
    const l: Item[] = [], tem = new Set(d?.tem ?? []), soma: Record<"g" | "p", Map<string, Rec>> = { g: new Map(), p: new Map() }, vistos = new Set<string>();
    for (const [n, t, rs] of [...(d?.niveis ?? [])].sort((a, b) => a[0] - b[0])) for (const r of rs) {
      const o: Origem = t === "g" ? "passe" : "pago";
      if (r.k === "cos") { vistos.add(r.c!); l.push({ k: `${t}${n}${r.c}`, g: partes(r.c!)[0], o, n, nome: nomeCos(r.c!), tem: tem.has(r.c!), arte: <CosArte c={r.c!} size={76} /> }); }
      else if (r.k === "kurama") l.push({ k: `${t}${n}`, g: "kurama", o, n, nome: METADE[r.c!], tem: !!d?.kurama[r.c as "yin"]?.meu, arte: <span className="block h-20 w-16"><MetadeArte m={r.c as "yin"} className="h-full w-full" /></span> });
      else { const k = r.k === "item" ? `item:${r.c}` : r.k === "rel" || r.k === "skin" ? `${r.k}:${r.t}` : r.k, a = soma[t].get(k); soma[t].set(k, { ...r, q: (a?.q ?? 0) + (r.q ?? 1) }); }
    }
    for (const c of tem) if (!vistos.has(c) && !c.startsWith("skin:")) l.push({ k: c, g: partes(c)[0], o: "passe", nome: nomeCos(c), tem: true, arte: <CosArte c={c} size={76} />, extra: "de outra temporada" });
    for (const c of GRATIS) l.push({ k: c, g: partes(c)[0], o: "gratis", nome: nomeCos(c), tem: true, arte: <CosArte c={c} size={76} /> });
    if (state!.apoio) {
      for (const x of Object.keys(OLHOS)) if (!vistos.has(`olho:${x}`) && !tem.has(`olho:${x}`)) l.push({ k: `a:${x}`, g: "olho", o: "apoio", nome: OLHOS[x], tem: apoia, arte: <CosArte c={`olho:${x}`} size={76} /> });
      for (const [g, m] of Object.entries(EXCL)) for (const [c, nome] of Object.entries(m)) l.push({ k: `${g}:${c}`, g, o: "apoio", nome, tem: apoia, arte: <ExclArte t={g} c={c} /> });
    }
    return { itens: l, soma };
  }, [d, apoia, state!.apoio === undefined]);   // eslint-disable-line react-hooks/exhaustive-deps
  const vale = (i: Item) => f === "tudo" || (f === "tenho" ? i.tem : f === "falta" ? !i.tem : i.o === f), n = (o: Origem) => itens.filter((i) => i.o === o).length;
  const grupos = [...Object.keys(EXCL), ...ORDEM, "kurama"].map((g) => [g, itens.filter((i) => i.g === g && vale(i))] as const).filter(([, l]) => l.length);
  const chips: [typeof f, string][] = [["tudo", `Tudo (${itens.length})`], ["gratis", `De graça (${n("gratis")})`], ["passe", `Passe gratuito (${n("passe")})`], ["pago", `Passe pago (${n("pago")})`], ...(state!.apoio ? [["apoio", `Apoiador (${n("apoio")})`] as [typeof f, string]] : []), ["tenho", `Já tenho (${itens.filter((i) => i.tem).length})`], ["falta", "Falta"]];
  return <div className="space-y-4" data-catalogo>
    <section className="panel space-y-2 text-sm"><h2 className="font-bold">De onde vem cada coisa</h2>
      <ul className="grid gap-2 sm:grid-cols-2">{([["gratis", <>Cores do nome, bordas, auras, fundos, títulos e molduras, mais a aparência do Kage, a logo da vila e os prêmios de ranking. Todo mundo tem, sem passe. <Link href="/perfil/#personalizar" className="underline">Personalizar</Link> · <Link href="/kage/?editar=1" className="underline">Vestir o Kage</Link> · <Link href="/perfil/#logo" className="underline">Fazer a logo</Link></>], ["passe", "Jogando, uma recompensa a cada 3 níveis, até o 125."], ["pago", "Uma recompensa em todos os níveis, além das gratuitas."], ["apoio", "Libera tudo na hora, enquanto o apoio estiver valendo."]] as [Origem, React.ReactNode][]).filter(([o]) => o !== "apoio" || state!.apoio).map(([o, t]) => <li key={o} className="flex items-start gap-2"><Etiqueta o={o} className="mt-0.5 shrink-0" /><span className="text-stone-300">{t}</span></li>)}</ul></section>
    <div className="flex flex-wrap gap-1.5" data-filtros>{chips.map(([k, t]) => <button key={k} data-filtro={k} className={`chip ${f === k ? "chip-on" : ""}`} aria-pressed={f === k} onClick={() => setF(k)}>{t}</button>)}</div>
    {!d?.niveis && <p className="text-xs text-stone-500">As recompensas do passe aparecem aqui quando a temporada dele estiver aberta.</p>}
    {grupos.map(([g, l]) => <section key={g} className="panel" data-grupo-cat={g}><h2 className="font-bold">{EXCL_NOME[g]?.[0] ?? (g === "kurama" ? "Kurama dividida em duas" : TIPO[g])} <span className="text-xs font-normal text-stone-500">{l.filter((i) => i.tem).length} de {l.length}</span></h2>{(EXCL_NOME[g]?.[1] || g === "olho" && state!.apoio) && <p className="text-xs text-stone-400">{EXCL_NOME[g]?.[1] ?? "Os olhos do passe são seus para sempre. Quem apoia usa todos enquanto o apoio valer, até um diferente de cada lado."}</p>}
      <div className={`mt-2 grid gap-2 ${g === "nm" || g === "cor" || g === "fv" || g === "cp" ? "grid-cols-[repeat(auto-fill,minmax(150px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(116px,1fr))]"}`}>{l.map((i) => <div key={i.k} data-item={i.k} data-tem={i.tem} className={`relative flex min-w-0 flex-col items-center gap-1.5 overflow-hidden rounded-xl border-2 bg-stone-950 p-2 text-center text-[11px] leading-tight [contain-intrinsic-size:auto_140px] [content-visibility:auto] ${i.tem ? "border-emerald-700" : "border-stone-800"}`}>
        <span className="grid w-full flex-1 place-items-center">{i.arte}</span>{g !== "titulo" && <b className="line-clamp-2">{i.nome}</b>}<Etiqueta o={i.o} n={i.n} />{i.extra && <span className="text-[10px] text-stone-500">{i.extra}</span>}
        <span className={`absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full ${i.tem ? "bg-emerald-600 text-white" : "bg-stone-900/90 text-stone-400"}`} title={i.tem ? "Você tem" : "Ainda não liberado"}><Icon name={i.tem ? "check" : "lock"} size={11} /></span></div>)}</div></section>)}
    {(f === "tudo" || f === "passe" || f === "pago") && d?.niveis && <section className="panel" data-grupo-cat="recursos"><h2 className="font-bold">Recursos do passe inteiro</h2><p className="text-xs text-stone-400">A soma de todos os níveis de cada trilha.</p>
      <div className="mt-2 grid gap-3 lg:grid-cols-2">{(["g", "p"] as const).filter((t) => f === "tudo" || (f === "passe" ? t === "g" : t === "p")).map((t) => <div key={t} className="rounded-xl border border-stone-800 bg-stone-950 p-2.5"><Etiqueta o={t === "g" ? "passe" : "pago"} /><div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-1.5">{[...soma[t].values()].map((r, i) => <span key={i} className="flex items-center gap-2 text-xs"><RecArte r={r} size={38} /><span className="min-w-0"><b className="tabular-nums">{fmt(r.q ?? 1)}</b> {r.k === "skin" ? (r.t === 2 ? "escolhas de skin especial" : "escolhas de skin comum") : r.k === "rel" ? (r.t === 2 ? "relíquias épicas" : "relíquias comuns ou raras") : RECURSO[r.k]?.[0] ?? RECURSO[r.c!]?.[0] ?? state!.defs.items[r.c!]?.name ?? r.c}</span></span>)}</div></div>)}</div>
      <p className="mt-2 text-xs text-stone-500">Cada escolha de skin libera uma das {Object.keys(SKINS).length} skins de personagem.</p></section>}
  </div>;
}
