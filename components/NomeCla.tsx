"use client";
// Nome de clã que abre a ficha do clã. Funciona também dentro de cartão, botão ou link: o toque no nome não dispara o resto.
import { Fragment, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import { verCla } from "@/lib/cla";
import { EN, T } from "@/lib/idioma";
import type { Clan } from "@/lib/kv";
import { useGame } from "./Game";

export const LIGA = "underline decoration-dotted decoration-1 underline-offset-[3px]";
/** Sem clã, mostra só o texto. `className` sem LIGA tira o pontilhado (etiquetas e cartões já têm cara de botão). */
export function NomeCla({ c, children, className = LIGA, style }: { c?: Pick<Clan, "id" | "name"> | null; children?: ReactNode; className?: string; style?: CSSProperties }) {
  if (!c) return <>{children}</>;
  const abre = (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); verCla(c.id); };
  return <span role="button" tabIndex={0} data-nome-cla={c.id} title="Ver a história do clã" onClick={abre} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") abre(e); }} className={`cursor-pointer transition hover:brightness-125 ${className}`} style={style}>{children ?? c.name}</span>;
}

// Notícias e avisos chegam prontos do servidor. Só vira ligação o que vem escrito como clã ("clã Uchiha", "sangue Hyuuga e Nara"):
// Yuki, Kaguya e Haruno também são nomes de gente. Em inglês o texto é traduzido aqui, porque a página traduz pedaço por pedaço.
type Molde = { frase: RegExp; nome: RegExp; por: Map<string, Clan> };
const moldes = new WeakMap<Clan[], Molde>(), FIM = "(?![\\p{L}\\p{N}])";
function molde(clans: Clan[]) {
  let m = moldes.get(clans); if (m) return m;
  const por = new Map(clans.filter((c) => !c.custom || c.named).map((c) => [T(c.name), c])), l = [...por.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") || "(?!)";
  m = { por, nome: new RegExp(`(${l})`, "u"), frase: new RegExp(EN ? `[Mm]ix of (?:${l}) and (?:${l})${FIM}|(?<![\\p{L}\\p{N}])(?:(?:${l}) (?:and|or) )?(?:${l})(?= (?:[Cc]lans?|blood)${FIM})|the (?:${l})(?= to be )` : `(?:[Mm]istura de|[Cc]lãs?|[Ss]angue|que os) (?:${l})(?: (?:e|ou) (?:${l}))?${FIM}`, "gu") };
  moldes.set(clans, m); return m;
}
export function TextoClas({ t }: { t: string }) {
  const clans = useGame().state?.clans; if (!clans || !/cl[ãa]|mistura|sangue/i.test(t) || (EN && !window.kvT)) return <>{t}</>;
  const m = molde(clans), x = T(t), out: ReactNode[] = []; let de = 0;
  for (const a of x.matchAll(m.frase)) { out.push(x.slice(de, a.index), ...a[0].split(m.nome).map((p, i) => (i % 2 ? <NomeCla c={m.por.get(p)}>{p}</NomeCla> : p))); de = a.index + a[0].length; }
  if (!out.length) return <>{t}</>;
  return <span translate={EN ? "no" : undefined}>{[...out, x.slice(de)].map((o, i) => <Fragment key={i}>{o}</Fragment>)}</span>;
}
