"use client";
// De onde vem o clã, quem é conhecido dele e o que o torna diferente. Clã criado no jogo conta a própria história.
import { CLA_ANIME, DE_ONDE, fotoAnime } from "@/lib/clas-anime";
import type { Gene } from "@/lib/clans";
import type { Clan } from "@/lib/kv";
import { useGame } from "./Game";
import { TextoClas } from "./NomeCla";

const Quadro = ({ t, children, foto }: { t: string; children: React.ReactNode; foto?: string }) => (
  <div data-sobre={t} className="flex min-w-0 gap-2.5 rounded-xl border border-stone-800 bg-stone-900/60 p-2.5">
    {foto && <img src={foto} alt="" loading="lazy" className="h-[84px] w-14 shrink-0 rounded-lg bg-stone-800 object-cover object-top" />}
    <div className="min-w-0"><h3 className="text-xs font-bold text-amber-300">{t}</h3>{children}</div>
  </div>);

export function SobreCla({ c, gene }: { c: Clan; gene?: Gene | null }) {
  const s = useGame().state!, a = c.custom ? undefined : CLA_ANIME[c.name], de = (id?: number | null) => s.clans.find((x) => x.id === id), grade = "mb-3 grid gap-2 text-sm leading-snug text-stone-200 sm:grid-cols-3";
  if (a) return (
    <section data-sobre-cla={c.name} className={grade}>
      <Quadro t="De onde vem"><p>{a.o}</p><p className="mt-1 text-[11px] text-stone-500">{DE_ONDE[a.t]}</p></Quadro>
      <Quadro t="Personagem conhecido" foto={a.f ? fotoAnime(a.f) : undefined}>{a.p && <b className="block" translate="no">{a.p}</b>}<p className={a.p ? "text-stone-300" : ""}>{a.q}</p></Quadro>
      <Quadro t="O diferencial"><p>{a.d}</p></Quadro>
    </section>);
  if (!c.custom) return null;
  const pa = de(c.parent_a), pb = de(c.parent_b);
  return (
    <section data-sobre-cla={c.name} className={grade}>
      <Quadro t="De onde vem"><p>Não vem do anime: nasceu neste mundo.</p>{pa && pb && <p className="mt-1"><TextoClas t={`Mistura de ${pa.name} e ${pb.name}`} /></p>}</Quadro>
      <Quadro t="Primeira pessoa do clã">{gene?.founder ? <><b className="block" translate="no">{gene.founder}</b>{gene.village && <p className="text-stone-300">Nasceu em {gene.village}</p>}</> : <p className="text-stone-400">{gene === undefined ? "Carregando…" : "Ninguém sabe ao certo."}</p>}</Quadro>
      <Quadro t="O diferencial">{c.kekkei && <b className="block text-fuchsia-200">✦ {c.kekkei}</b>}{c.poder?.d ? <p translate="no">{c.poder.d}</p> : <p>{c.kekkei_desc ?? "O poder deste clã ainda não foi montado."}</p>}</Quadro>
    </section>);
}
