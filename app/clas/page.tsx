"use client";
// Clãs e linhagens: clãs da vila, laboratório de mutações e o livro dos clãs descobertos no mundo.
import { NomeCla, TextoClas } from "@/components/NomeCla";
import { useMemo, useState } from "react";
import { ClanForm, ClanPanel, DivisaoClas, FaixaTag, RaridadeClas, useClanGroups, useCodex } from "@/components/Clans";
import { Crest } from "@/components/Crest";
import { useSearch } from "@/components/Finder";
import { useGame } from "@/components/Game";
import { PoderArte } from "@/components/Dote";
import { semPoder } from "@/lib/dote";
import { temporada } from "@/components/Temporada";
import { Tabs } from "@/components/ui";
import { PORTAO, STAGES, mixOf, mixes, stageOf } from "@/lib/clans";
import { useRpc } from "@/components/useRpc";
import type { Clan } from "@/lib/kv";

type T = "vila" | "raro" | "lab" | "livro";
export default function Clas() {
  const { state } = useGame(), s = state!, [tab, setTab] = useState<T>("vila"), [open, setOpen] = useState<number | null>(null), fresh = s.clans.filter((c) => c.mine && c.custom && !c.named), [poder, setPoder] = useState(false), faltam = semPoder(s), abre = (id: number | null, p = false) => { setPoder(p); setOpen(id); };
  return (
    <div>
      <h1 className="h1">Clãs e linhagens</h1>
      <p className="sub">Case pessoas do mesmo clã para deixar o sangue mais puro e a kekkei genkai mais forte. Case clãs diferentes para tentar uma mutação: ela cria um clã novo, com o nome que você der. Se essa mistura já criou um clã no mundo, a criança nasce desse mesmo clã. Cada país tem os seus próprios clãs: para ter sangue de fora, case com outra vila.</p>
      {fresh.map((c) => <section key={c.id} className="panel kv-pop mb-4 space-y-3 border-fuchsia-700"><h2 className="font-bold text-fuchsia-200">Um clã novo nasceu na sua vila</h2><p className="text-sm text-stone-300"><TextoClas t={`O sangue ${s.clans.find((x) => x.id === c.parent_a)?.name} e ${s.clans.find((x) => x.id === c.parent_b)?.name} criou algo nunca visto. ${c.kekkei_desc} Escolha como o mundo vai conhecer este clã.`} /></p><ClanForm clan={c} /></section>)}
      {faltam.map((c) => <section key={c.id} data-sem-poder={c.id} className="panel kv-pop mb-4 flex flex-wrap items-center gap-3 border-fuchsia-800 bg-gradient-to-r from-fuchsia-950/50 to-stone-950"><Crest clan={c} size={52} /><div className="min-w-0 flex-1 basis-56"><h2 className="font-bold text-fuchsia-200"><TextoClas t={`Monte o poder do clã ${c.name}`} /></h2><p className="text-sm text-stone-300">{c.olhar ? "Este clã pode ter um dōjutsu só dele. " : ""}Escolha o tipo, a aparência, como {c.kekkei} desperta, os benefícios e os malefícios.</p></div><button data-montar={c.id} className="btn" onClick={() => abre(c.id, true)}>Montar o poder</button></section>)}
      <Tabs value={tab} onChange={setTab} items={[["vila", "Clãs da vila"], ["raro", "Raridade"], ["lab", "Combinar clãs"], ["livro", "Clãs descobertos"]]} />
      {tab === "vila" ? <Mine open={abre} /> : tab === "raro" ? <Raridade open={abre} /> : tab === "lab" ? <Lab open={abre} /> : <Book open={abre} />}
      {open !== null && <ClanPanel key={open} id={open} poder={poder} onClose={() => abre(null)} />}
    </div>
  );
}

function Raridade({ open }: { open: (id: number) => void }) {
  const { data } = useRpc<{ clas: number[] }>("kv_summon_odds"), { n } = temporada(useGame().state!);
  return <><p className="mb-3 text-sm text-stone-400">Chance de cada clã do seu país quando chega alguém de clã. Clã mais raro soma mais nos genes e faz o treino render mais. Toque em um clã para ver o que ele dá.</p>
    <div className="grid gap-3 lg:grid-cols-2"><section className="panel"><h2 className="mb-2 font-bold">No portão</h2><RaridadeClas odds={PORTAO} open={open} /></section>{data?.clas && <section className="panel"><h2 className="mb-2 font-bold">Na convocação</h2><RaridadeClas odds={data.clas} open={open} /></section>}</div>{n >= 1 && <DivisaoClas n={n} open={open} />}</>;
}

function Mine({ open }: { open: (id: number) => void }) {
  const groups = useClanGroups();
  const fc = useSearch(groups, [], (g) => ({ name: g.clan.name, kekkei: g.clan.kekkei }), { hint: "Pesquisar clã ou linhagem…" });
  if (!groups.length) return <p className="panel text-sm text-stone-400">Ninguém da sua vila tem clã ainda. Eles chegam com os viajantes e com as convocações, sempre de clãs do seu país.</p>;
  return <>{fc.box}<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{fc.shown.map(({ clan: c, who, best }) => { const st = STAGES[stageOf(best)], n = [0, 1, 2, 3].map((k) => who.filter((r) => stageOf(r.purity) === k).length); return (
    <button key={c.id} onClick={() => open(c.id)} className="panel flex items-center gap-3 p-3 text-left hover:border-stone-600"><Crest clan={c} size={48} /><span className="min-w-0 flex-1"><b style={{ color: c.color }}>{c.name}</b> <span className="text-xs text-stone-400">{who.length} {who.length === 1 ? "pessoa" : "pessoas"}</span> <FaixaTag c={c} /><span className="block truncate text-xs text-stone-400">{c.poder && <span className="mr-1 inline-block align-middle"><PoderArte clan={c} size={15} /></span>}{c.kekkei ?? "herança adormecida"}</span>
      <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-stone-800">{n.map((x, k) => <span key={k} style={{ width: `${(x / who.length) * 100}%`, background: STAGES[k].color }} />)}</span><span className="mt-1 block text-[11px]" style={{ color: st.color }}>Mais pura: {best}% ({st.label.toLowerCase()})</span></span></button>); })}</div></>;
}

function Lab({ open }: { open: (id: number) => void }) {
  const { state } = useGame(), s = state!, codex = useCodex(), groups = useClanGroups(), names = useMemo(() => [...s.clans].filter((c) => !c.custom || c.named || c.mine).sort((a, b) => a.name.localeCompare(b.name, "pt")), [s.clans]);
  const [a, setA] = useState(groups[0]?.clan.id ?? 1), [b, setB] = useState(groups[1]?.clan.id ?? 5), list = codex ? mixes(a, b, codex) : [], known = a === b ? null : mixOf(a, b, s.clans), dono = codex?.clans.find((c) => c.id === known?.id), ess = (id: string) => codex?.essences.find((e) => e.id === id)?.name ?? id;
  const n = codex?.clans.length ?? 0, sel = (v: number, set: (n: number) => void, label: string) => { const c = s.clans.find((x) => x.id === v); return <div className="flex min-w-0 flex-1 items-center gap-2">{c && <Crest clan={c} size={52} />}<select aria-label={label} value={v} onChange={(e) => set(+e.target.value)} className="w-full min-w-0 rounded-lg border border-stone-700 bg-stone-950 px-2 py-2 text-sm">{names.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>; };
  return <section className="panel space-y-3">
    <p className="text-xs text-stone-400">Cada clã carrega duas essências genéticas. A primeira mutação entre dois clãs junta uma essência de cada lado e cria um clã novo. Depois disso, a mesma mistura dá sempre o mesmo clã, com a mesma kekkei genkai, em qualquer vila. Clãs novos também se misturam entre si, e cada mistura sai mais forte. Com os {n} clãs que existem hoje são {((n * (n - 1)) / 2).toLocaleString("pt-BR")} misturas possíveis.</p>
    <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">{sel(a, setA, "Primeiro clã")}<span className="text-center text-2xl text-fuchsia-300">+</span>{sel(b, setB, "Segundo clã")}</div>
    {a === b ? <p className="text-sm text-amber-200">Mesmo clã não gera mutação: gera uma linhagem mais pura.</p> : <>
      <div className="text-sm"><div className="flex h-7 overflow-hidden rounded-lg text-[11px] font-bold text-stone-950"><span className="grid place-items-center bg-fuchsia-400" style={{ width: "10%" }}>10%</span><span className="grid place-items-center bg-sky-400" style={{ width: "30%" }}>30%</span><span className="grid flex-1 place-items-center bg-stone-400">60%</span></div>
        <p className="mt-1.5 text-xs text-stone-300">Em cada filho: <b className="text-fuchsia-300">10%</b> {known ? <TextoClas t={`mutação, que dá o clã ${known.name}`} /> : "mutação, que cria um clã novo"}; <b className="text-sky-300">30%</b> herda as habilidades dos dois pais, sem misturar; <b>60%</b> herda só a de um deles.</p></div>
      {known ? <button data-mistura={known.id} onClick={() => open(known.id)} className="flex w-full items-center gap-3 rounded-xl border border-fuchsia-800 bg-fuchsia-950/20 p-3 text-left hover:border-fuchsia-500"><Crest clan={known} size={52} /><span className="min-w-0 flex-1"><span className="block text-xs text-stone-400">Esta mistura já foi descoberta</span><b className="text-fuchsia-100">{known.name}</b> <span className="text-sm text-stone-300">{known.kekkei}</span><span className="block text-xs text-stone-400">Toda mutação entre esses dois clãs nasce deste clã.{dono?.village && <> Descoberto em {dono.village}.</>}</span></span></button>
        : <><p className="text-sm text-stone-300">Ninguém descobriu esta mistura ainda. A primeira mutação sorteia uma destas combinações, e quem conseguir dá o nome ao clã.</p>
          <div className="grid gap-2 sm:grid-cols-2">{list.map((m) => <div key={m.k} className="flex items-center gap-2 rounded-xl border border-dashed border-stone-700 p-3 text-xs"><span className="rounded bg-stone-800 px-1.5 py-0.5">{ess(m.ea)}</span>+<span className="rounded bg-stone-800 px-1.5 py-0.5">{ess(m.eb)}</span><span className="ml-auto text-stone-400">{Math.round(m.w * 100)}%</span></div>)}</div></>}</>}
  </section>;
}

function Book({ open }: { open: (id: number) => void }) {
  const s = useGame().state!, codex = useCodex(), list = s.clans.filter((c) => c.custom).sort((a, b) => b.id - a.id), name = (id?: number) => <NomeCla c={s.clans.find((c) => c.id === id)}>{s.clans.find((c) => c.id === id)?.name ?? "?"}</NomeCla>;
  const fc = useSearch(list, [], undefined, { hint: "Pesquisar clã ou linhagem…" });
  if (!list.length) return <p className="panel text-sm text-stone-400">Nenhum clã novo foi descoberto no mundo. O primeiro pode ser o seu.</p>;
  return <>{fc.box}<div className="grid gap-2 sm:grid-cols-2">{fc.shown.map((c: Clan) => { const g = codex?.clans.find((x) => x.id === c.id); return <button key={c.id} onClick={() => open(c.id)} className="panel flex items-center gap-3 p-3 text-left hover:border-fuchsia-800"><Crest clan={c} size={60} /><span className="min-w-0 flex-1"><b style={{ color: c.color }}>{c.named ? c.name : `${c.name} (sem nome oficial)`}</b><span className="block text-sm text-stone-200">{c.kekkei}</span><span className="block text-xs text-stone-400">{name(c.parent_a)} + {name(c.parent_b)}{(c.depth ?? 1) > 1 ? ` · ${c.depth}ª geração de mutação` : ""}</span>{g?.village && <span className="block text-[11px] text-stone-500">Descoberto em {g.village}</span>}</span>{c.poder && <PoderArte clan={c} size={44} />}</button>; })}</div></>;
}
