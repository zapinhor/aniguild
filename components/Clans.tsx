"use client";
// Bairros dos clãs, painel de cada clã (moradores, cônjuges e árvore) e a fundação de clãs novos.
import { NomeVila } from "@/components/Selo";
import Link from "next/link";
import { useMemo, useState } from "react";
import { rpc } from "@/lib/supabase";
import { verCla } from "@/lib/cla";
import { FAIXAS, STAGES, faixa, stageOf, tituloCla, type Codex, type Gene } from "@/lib/clans";
import { GENE_PURO } from "@/lib/genes";
import { ATTR_LABEL, COUNTRIES, EV_PURO, age, evMult, rankName, type Clan, type Country, type Crest as C, type Flag, type Resident } from "@/lib/kv";
import { Built, Crest, FRAMES, SYMBOLS, shrink } from "./Crest";
import { FamilyTree } from "./FamilyTree";
import { useSearch } from "./Finder";
import { useGame, useNow } from "./Game";
import { doCla } from "./Genes";
import { semPoder } from "@/lib/dote";
import { useRpc } from "./useRpc";
import { DoteTag } from "./Dote";
import { NomeCla } from "./NomeCla";
import { SobreCla } from "./SobreCla";
import { PoderDoCla } from "./DoteEditor";
import { Avatar, Modal } from "./ui";
import { VillageCrest } from "./VillageCrest";
import { LAND } from "./VillageScene";

let book: Codex | null = null, bookKey = "";
// o livro genético quase não muda: uma leitura por visita, ou quando surge um clã
export function useCodex() {
  const { state } = useGame(), key = String(state?.clans.length ?? 0) + (state?.clans.filter((c) => c.custom && c.named).length ?? 0), [, tick] = useState(0);
  useMemo(() => { if (book && bookKey === key) return; bookKey = key; rpc<Codex>("kv_codex").then((r) => { book = r; tick((n) => n + 1); }).catch(() => { bookKey = ""; }); }, [key]);
  return book;
}

export function PurityTag({ r, long }: { r: Pick<Resident, "purity" | "clan_id">; long?: boolean }) {
  if (!r.clan_id) return null; const s = STAGES[stageOf(r.purity)];
  return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: s.color + "22", color: s.color }}>{long ? `Linhagem ${s.label.toLowerCase()} · ` : `${s.label} `}{r.purity ?? 0}%</span>;
}

export function FaixaTag({ c }: { c: Clan }) { const f = faixa(c); return <span title="Raridade do clã" className="rounded border px-1.5 text-[10px] font-bold uppercase" style={{ borderColor: `${f.c}88`, color: f.c }}>{f.l}</span>; }

// raridade dos clãs do país: chance da faixa, dividida por igual entre os clãs dela
export function RaridadeClas({ odds, open }: { odds: number[]; open?: (id: number) => void }) {
  const s = useGame().state!, pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: n < 1 ? 2 : 1 })}%`;
  const list = s.clans.filter((c) => !c.custom && (c.rarity ?? 0) > 0 && (!c.country || c.country === s.village.country));
  return <div data-raridade className="space-y-2.5">{[4, 3, 2, 1].map((g) => { const f = FAIXAS[g - 1], l = list.filter((c) => c.grade === g); if (!l.length) return null; return <div key={g}>
    <div className="mb-1 flex items-baseline justify-between text-sm"><b style={{ color: f.c }}>{f.l}</b><span className="tabular-nums"><b>{pct(odds[g - 1])}</b>{l.length > 1 && <span className="ml-1 text-[11px] text-stone-500">{pct(odds[g - 1] / l.length)} cada</span>}</span></div>
    <div className="flex flex-wrap gap-1.5">{l.map((c) => { const in_ = <><Crest clan={c} size={18} />{c.name}</>, cl = "inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950/60 px-2 py-1 text-xs"; return <button key={c.id} type="button" onClick={() => (open ?? verCla)(c.id)} className={`${cl} hover:border-stone-600`} style={{ color: c.color }}>{in_}</button>; })}</div></div>; })}</div>;
}

// a divisão dos clãs do anime entre os países nesta temporada (kv_clan_draw)
export function DivisaoClas({ n, open }: { n: number; open: (id: number) => void }) {
  const s = useGame().state!, meu = s.village.country, todos = s.clans.filter((c) => !c.custom && (c.grade ?? 1) < 5), paises = [meu, ...(Object.keys(COUNTRIES) as Country[]).filter((p) => p !== meu)];
  const Lista = ({ de }: { de: Clan[] }) => { const some = de.filter((c) => !(c.rarity ?? 0)); return <>
    <div className="mt-2 space-y-1.5">{[4, 3, 2, 1].map((g) => { const l = de.filter((c) => c.grade === g && (c.rarity ?? 0) > 0); if (!l.length) return null; const f = FAIXAS[g - 1]; return <div key={g}><span className="text-[11px] font-bold uppercase" style={{ color: f.c }}>{f.l}</span>
      <div className="flex flex-wrap gap-1">{l.map((c) => <button key={c.id} onClick={() => open(c.id)} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950/60 px-2 text-xs hover:border-stone-600" style={{ color: c.color }}><Crest clan={c} size={16} />{c.name}</button>)}</div></div>; })}</div>
    {some.length > 0 && <p className="mt-2 text-[11px] leading-snug text-stone-500"><b>Só com personagens do anime:</b> <span>{some.map((c, i) => <span key={c.id}>{i > 0 && ", "}<NomeCla c={c} /></span>)}</span></p>}</>; };
  return <section data-divisao className="mt-5"><h2 className="text-lg font-bold">Clãs por país na Temporada {n}</h2><p className="mb-3 text-sm text-stone-400">Todo país tem o mesmo número de clãs de cada raridade. Cada temporada traz um sorteio novo.</p>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {paises.map((p) => <section key={p} data-pais={p} className="panel" style={p === meu ? { borderColor: COUNTRIES[p].color } : {}}><h3 className="font-bold" style={{ color: COUNTRIES[p].color }}>{COUNTRIES[p].name}{p === meu && <span className="ml-1.5 text-xs font-normal text-stone-400">seu país</span>}</h3><Lista de={todos.filter((c) => c.country === p)} /></section>)}
      <section data-pais="nomades" className="panel"><h3 className="font-bold text-stone-200">Clãs nômades</h3><p className="text-xs text-stone-400">Sobraram na divisão por 5 e aparecem em todos os países.</p><Lista de={todos.filter((c) => !c.country)} /></section></div></section>;
}

type Group = { clan: Clan; who: Resident[]; best: number };
export function useClanGroups(): Group[] {
  const s = useGame().state!;
  return useMemo(() => {
    const m = new Map<number, Resident[]>(); s.residents.forEach((r) => { if (r.status === "morador" && r.clan_id) m.set(r.clan_id, [...(m.get(r.clan_id) ?? []), r]); });
    return [...m].map(([id, who]) => ({ clan: s.clans.find((c) => c.id === id)!, who: who.sort((a, b) => (b.purity ?? 0) - (a.purity ?? 0) || b.power - a.power), best: Math.max(...who.map((r) => r.purity ?? 0)) })).filter((g) => g.clan)
      .sort((a, b) => Number(!!b.clan.mine) - Number(!!a.clan.mine) || b.who.length - a.who.length || b.best - a.best);
  }, [s.residents, s.clans]);
}

const shade = (hex: string, k: number) => "#" + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");
// um bairro: muro, casas com o telhado na cor do clã, portão e o estandarte com o símbolo
function Compound({ g, night, land, wide }: { g: Group; night: boolean; land: (typeof LAND)[string]; wide: boolean }) {
  const { clan, who } = g, W = wide ? 420 : 200, n = Math.min(wide ? 11 : 5, 1 + Math.ceil(who.length / 2)), roof = shade(clan.color, 0.62), dark = shade(clan.color, 0.36), lit = night ? "#fcd34d" : "#57534e";
  // as casas começam na frente, dos lados do portão, para o estandarte não cobrir ninguém
  const spots = (wide ? [[70, 92], [350, 92], [138, 95], [282, 95], [104, 66], [316, 66], [48, 68], [372, 68], [165, 66], [255, 66], [210, 62]] : [[52, 92], [148, 92], [66, 66], [134, 66], [34, 72]]).slice(0, n).map(([x, y]) => ({ x, y, s: y > 80 ? 1 : 0.8 })).sort((a, b) => a.y - b.y);
  return <svg viewBox={`0 0 ${W} 132`} className="block h-auto w-full" aria-hidden>
    <ellipse cx={W / 2} cy="84" rx={W / 2 - 5} ry="44" fill="rgba(0,0,0,.16)" /><ellipse cx={W / 2} cy="81" rx={W / 2 - 8} ry="41" fill={clan.color} opacity=".17" />
    <path d={`M${W / 2 - 13} 122 Q${W / 2 - 8} 92 ${W / 2 - 6} 62 H${W / 2 + 6} Q${W / 2 + 8} 92 ${W / 2 + 13} 122Z`} fill="#d6bd8d" opacity=".55" />
    <path d={`M10 74 Q${W / 2} 22 ${W - 10} 74`} fill="none" stroke="#292524" strokeWidth="9" /><path d={`M10 70 Q${W / 2} 18 ${W - 10} 70`} fill="none" stroke={roof} strokeWidth="4" />
    {[[16, 66], [W - 16, 66], [34, 50], [W - 34, 50]].map(([x, y], i) => <g key={i}><path d={`M${x} ${y} v-9`} stroke="#57341a" strokeWidth="3" /><circle cx={x} cy={y - 15} r="9" fill={land.tree} /><circle cx={x - 3} cy={y - 18} r="5" fill="#fff" opacity=".1" /></g>)}
    {spots.map((p, i) => <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}><rect x="-13" y="-13" width="26" height="15" fill="#e7dcc3" stroke="#44403c" strokeWidth=".8" /><rect x="-3.5" y="-9" width="7" height="11" fill="#44301c" /><rect x="-10.5" y="-9" width="5" height="5" fill={lit} /><rect x="5.5" y="-9" width="5" height="5" fill={lit} />
      <path d="M-18 -12 Q-9 -16 -5 -26 H5 Q9 -16 18 -12Z" fill={roof} stroke={dark} strokeWidth="1" /><path d="M-18 -12 H18" stroke="#fff" strokeOpacity=".25" strokeWidth="1.2" /></g>)}
    <path d={`M12 104 Q${W / 4} 124 ${W / 2 - 22} 122 M${W - 12} 104 Q${(W * 3) / 4} 124 ${W / 2 + 22} 122`} fill="none" stroke="#292524" strokeWidth="9" /><path d={`M12 100 Q${W / 4} 120 ${W / 2 - 22} 118 M${W - 12} 100 Q${(W * 3) / 4} 120 ${W / 2 + 22} 118`} fill="none" stroke={roof} strokeWidth="3.5" />
    <g transform={`translate(${W / 2} 126)`}><path d="M-20 0 V-32 M20 0 V-32" stroke={dark} strokeWidth="5" /><path d="M-29 -33 Q0 -41 29 -33 L26 -28 Q0 -35 -26 -28Z" fill={roof} stroke={dark} /><path d="M-22 -23 H22" stroke={dark} strokeWidth="3.5" /></g>
  </svg>;
}

export function ClanDistricts() {
  const { state } = useGame(), now = useNow(), s = state!, groups = useClanGroups(), [open, setOpen] = useState<number | null>(null), [all, setAll] = useState(false);
  const land = LAND[s.village.country] ?? LAND.fogo, h = new Date(now).getHours(), night = h < 6 || h >= 19, shown = all ? groups : groups.slice(0, 12), fresh = s.clans.filter((c) => c.mine && c.custom && !c.named);
  if (!groups.length) return null;
  return (
    <section className="panel overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"><h2 className="font-bold">Bairros dos clãs</h2><span className="text-xs text-stone-400">{groups.length} {groups.length === 1 ? "clã mora" : "clãs moram"} aqui. Toque num bairro para ver as famílias.</span><Link href="/clas/" className="ml-auto text-xs text-red-400 hover:underline">linhagens e mutações →</Link></div>
      {fresh.length > 0 && <Link href="/clas/" className="mx-4 mb-2.5 block rounded-xl border border-fuchsia-700 bg-fuchsia-950/50 px-3 py-2 text-sm text-fuchsia-100">Uma kekkei genkai nunca vista nasceu na sua vila. Dê nome, logo e imagem ao novo clã →</Link>}
      {semPoder(s).length > 0 && <Link href="/clas/" data-sem-poder className="mx-4 mb-2.5 block rounded-xl border border-fuchsia-800 bg-gradient-to-r from-fuchsia-950/70 to-stone-950 px-3 py-2 text-sm text-fuchsia-100">Monte o poder do clã {semPoder(s).map((c) => c.name).join(", ")}: tipo, aparência, despertar, benefícios e malefícios →</Link>}
      <div className="relative grid grid-cols-2 gap-x-1 gap-y-3 px-2 pb-4 pt-3 sm:grid-cols-4 lg:grid-cols-6" style={{ background: `${night ? "linear-gradient(#0b1022aa,#0b1022aa)," : ""}radial-gradient(circle at 20% 10%, rgba(255,255,255,.08), transparent 40%), linear-gradient(${land.g[0]}, ${land.g[1]})` }}>
        {shown.map((g) => { const wide = g.who.length >= 9; return (
          <button key={g.clan.id} onClick={() => setOpen(g.clan.id)} aria-label={`Bairro do clã ${g.clan.name}`} className={`group relative flex flex-col justify-end rounded-xl text-center transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 ${wide ? "col-span-2" : ""}`}>
            <Compound g={g} night={night} land={land} wide={wide} />
            <span className="absolute left-1/2 top-0 grid -translate-x-1/2 place-items-center rounded-b-lg border border-t-4 bg-stone-950/85 p-1 shadow-lg transition group-hover:scale-110" style={{ borderColor: g.clan.color }}><Crest clan={g.clan} size={wide ? 42 : 34} /></span>
            <span className="-mt-1 flex justify-center">{g.who.slice(0, wide ? 7 : 4).map((r) => <span key={r.id} className="-mx-1"><Avatar r={r} clan={g.clan} size={24} /></span>)}</span>
            <span className="mx-auto mt-1.5 max-w-full truncate rounded-md bg-stone-950/80 px-2 py-0.5 text-xs"><b style={{ color: g.clan.color }}>{g.clan.name}</b> <span className="text-stone-300">{g.who.length}</span>{g.best >= 60 && <span className="ml-1" style={{ color: STAGES[stageOf(g.best)].color }}>{g.best}%</span>}</span>
          </button>); })}
      </div>
      {groups.length > 12 && <button className="w-full border-t border-stone-800 py-2 text-xs text-stone-300 hover:bg-stone-800" onClick={() => setAll(!all)}>{all ? "Mostrar só os 12 maiores" : `Mostrar os outros ${groups.length - 12} clãs`}</button>}
      {open !== null && <ClanPanel id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

type Mundo = { id: string; name: string; country: string; flag: Flag; n: number; list: Resident[] }[];
// todos os moradores do clã, vila por vila; os da própria vila abrem a árvore da família
function NoMundo({ c, me, onOpen }: { c: Clan; me: string; onOpen: (id: number) => void }) {
  const { data } = useRpc<Mundo>("kv_clan_people", { p_clan: c.id });
  if (!data) return <p className="text-sm text-stone-500">Carregando…</p>;
  if (!data.length) return <p className="text-sm text-stone-500">Ninguém deste clã está vivo hoje.</p>;
  return <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">{data.map((v) => <section key={v.id} data-cla-vila><h3 className="mb-1.5 flex items-center gap-2 text-sm"><VillageCrest flag={v.flag} size={24} /><b className="flex min-w-0"><NomeVila name={v.name} id={v.id} /></b><span className="shrink-0 text-xs text-stone-400">{v.n} {v.n === 1 ? "morador" : "moradores"}{v.id === me ? " · sua vila" : ""}</span></h3>
    <div className="grid gap-1.5 sm:grid-cols-2">{v.list.map((r) => { const meu = v.id === me, corpo = <><Avatar r={r} clan={c} size={38} country={v.country} /><span className="min-w-0"><b className="block truncate text-sm">{r.name}</b><span className="block truncate text-[11px] text-stone-400">{Math.floor(age(r))} anos · {r.is_kage ? "Kage" : r.role === "ninja" ? rankName(r.rank) : "civil"} · poder {r.power}</span><span className="flex flex-wrap gap-1"><PurityTag r={r} /><DoteTag d={r.dote} /></span></span></>, cl = "flex min-w-0 items-center gap-2 rounded-xl border border-stone-800 bg-stone-900/60 p-1.5 text-left";
      return meu ? <button key={r.id} onClick={() => onOpen(r.id)} className={`${cl} hover:border-stone-600`}>{corpo}</button> : <div key={r.id} className={cl}>{corpo}</div>; })}</div></section>)}</div>;
}

export function ClanPanel({ id, onClose, mundo, poder, volta }: { id: number; onClose: () => void; mundo?: boolean; poder?: boolean; volta?: () => void }) {
  const { state } = useGame(), s = state!, c = s.clans.find((x) => x.id === id), codex = useCodex(), gene = codex?.clans.find((g) => g.id === id);
  const { data: page } = useRpc<{ image: string | null; world: number; top: { village: string; n: number; purity: number }[] }>("kv_clan_page", { p_clan: id });
  const [who, setWho] = useState<number | null>(null), [tab, setTab] = useState<"mundo" | "gente" | "poder" | "sangue">(poder ? "poder" : mundo ? "mundo" : "gente"), [edit, setEdit] = useState(false), [lim, setLim] = useState(40);
  const clan = (x: number | null) => s.clans.find((k) => k.id === x) ?? null, living = s.residents.filter((r) => r.status === "morador"), by = new Map(living.map((r) => [r.id, r]));
  const members = living.filter((r) => r.clan_id === id).sort((a, b) => (b.purity ?? 0) - (a.purity ?? 0) || b.power - a.power), sel = who === null ? null : by.get(who);
  const done = new Set<number>(), rows = members.flatMap((r) => { if (done.has(r.id)) return []; const m = r.spouse_id ? by.get(r.spouse_id) ?? null : null; done.add(r.id); if (m) done.add(m.id); return [{ r, m }]; });
  const fc = useSearch(rows, s.clans, ({ r, m }) => m ? [r, m] : [r]);
  if (!c) return null;
  const chip = (r: Resident) => <button key={r.id} onClick={() => setWho(r.id)} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left hover:bg-stone-800"><Avatar r={r} clan={clan(r.clan_id)} size={38} /><span className="min-w-0"><b className="block truncate text-sm">{r.name}</b><span className="block truncate text-[11px] text-stone-400">{Math.floor(age(r))} anos · {r.is_kage ? "Kage" : r.role === "ninja" ? rankName(r.rank) : "civil"} · poder {r.power}</span>{r.clan_id === id ? <span className="flex flex-wrap gap-1"><PurityTag r={r} /><DoteTag d={r.dote} /></span> : <span className="text-[11px] font-semibold" style={{ color: clan(r.clan_id)?.color ?? "#a8a29e" }}><NomeCla c={clan(r.clan_id)}>{clan(r.clan_id)?.name ?? "sem clã"}</NomeCla></span>}</span></button>;
  return (
    <Modal open wide onClose={onClose} title={c.custom && !c.named ? `Clã ${c.name} (sem nome oficial)` : tituloCla(c.name)}>
      {volta && <button data-volta-cla className="btn-ghost btn-sm mb-2" onClick={volta}>← Clã anterior</button>}
      <div className="relative mb-3 overflow-hidden rounded-xl border p-3" style={{ borderColor: c.color + "66", background: `radial-gradient(circle at 12% 30%, ${c.color}33, #0c0a09 70%)` }}>
        {page?.image && <img src={page.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />}
        <div className="relative flex items-center gap-3"><Crest clan={c} size={76} /><div className="min-w-0"><div className="font-bold" style={{ color: c.color }}>{c.kekkei ?? gene?.gift ?? "Herança do clã"} <FaixaTag c={c} />{!c.kekkei && <span className="ml-1 text-xs font-normal text-stone-400">desperta com 60% de pureza</span>}</div>
          {!c.custom && c.kekkei_desc && <p className="text-xs text-stone-300">{c.kekkei_desc}</p>}
          <p className="mt-1 text-xs text-stone-400">Aqui: {members.length} · No mundo: {page?.world ?? "…"} · Forte em {ATTR_LABEL[c.specialty]}{c.kekkei_attr && c.kekkei_attr !== c.specialty ? ` e ${ATTR_LABEL[c.kekkei_attr]}` : ""}</p>
          {c.genes && <p className="text-xs text-stone-400">Genes de quem é do clã: <span className="text-stone-200">{doCla(c)}</span>{evMult(c) > 1 && <> · treino <span className="text-stone-200">+{Math.round((evMult(c) - 1) * 100)}%</span></>}{!c.custom && !c.rarity && " · só chega com um personagem do anime"}</p>}</div></div>
      </div>
      {!sel && !edit && tab !== "poder" && <SobreCla c={c} gene={codex ? gene ?? null : undefined} />}
      {sel ? <><div className="mb-2 flex items-center gap-2"><button className="btn-ghost btn-sm" onClick={() => setWho(null)}>← Voltar ao clã</button><b className="truncate">{sel.name}</b><PurityTag r={sel} /></div><FamilyTree id={sel.id} clan={clan} onOpen={(x) => { if (by.has(x)) setWho(x); }} /></>
        : <><div className="mb-3 flex flex-wrap gap-1.5">{([...(c.custom ? [["mundo", `No mundo (${page?.world ?? "…"})`] as const] : []), ["gente", c.custom ? `Na sua vila (${members.length})` : `Moradores (${members.length})`] as const, ...(c.custom ? [["poder", "Poder do clã"] as const] : []), ["sangue", "Sangue e golpes"] as const]).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`chip ${tab === k ? "chip-on" : ""}`}>{l}</button>)}{(s.village.master || (c.mine && c.named)) && <button className="chip" onClick={() => setEdit(!edit)}>{edit ? "Fechar edição" : "Trocar logo e imagem"}</button>}</div>
          {edit && <div className="mb-3"><ClanForm clan={c} onDone={() => setEdit(false)} /></div>}
          {tab === "mundo" ? <NoMundo c={c} me={s.village.id} onOpen={(x) => { if (by.has(x)) setWho(x); }} /> : tab === "gente" ? <><p className="mb-2 text-xs text-stone-500">Toque em alguém para abrir a árvore da família.</p>{fc.box}<div className="grid max-h-[55vh] overflow-y-auto pr-1 gap-1.5 sm:grid-cols-2">{fc.shown.slice(0, lim).map(({ r, m }) => <div key={r.id} className={`flex items-center gap-1 rounded-xl border border-stone-800 bg-stone-900/60 p-1 ${m ? "sm:col-span-2" : ""}`}>{chip(r)}{m && <><span className="shrink-0 text-pink-400" title="casados">♥</span>{chip(m)}</>}</div>)}</div>
            {fc.shown.length > lim && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setLim(lim + 60)}>Mostrar mais</button>}{!members.length && <p className="text-sm text-stone-500">Ninguém deste clã mora na sua vila.</p>}</>
          : tab === "poder" ? <PoderDoCla c={c} abre={poder} /> : <Blood c={c} gene={gene} top={page?.top ?? []} />}</>}
    </Modal>
  );
}

function Blood({ c, gene, top }: { c: Clan; gene?: Gene; top: { village: string; n: number; purity: number }[] }) {
  const power = c.kekkei ?? gene?.gift ?? "herança do clã";
  return <div className="space-y-2">
    {STAGES.map((st, i) => <div key={st.label} className="rounded-xl border border-stone-800 bg-stone-900/60 p-2.5 text-sm"><div className="flex flex-wrap items-center gap-2"><b style={{ color: st.color }}>{st.label}</b><span className="text-xs text-stone-500">{i === 0 ? "menos de 60%" : `${st.min}% ou mais`}</span><span className="ml-auto text-xs text-stone-300">+{st.power + 3 * Math.min(c.depth ?? 0, 5)}% de poder · nasce com até {st.cap} em cada atributo, mais os genes{i > 0 && ` · genes +${GENE_PURO[i]} em todos · treino +${Math.round(EV_PURO[i] * 100)}%`}</span></div>
      <p className="mt-0.5 text-xs text-stone-400">{i === 0 ? (c.kekkei ? `${power} na forma básica.` : "A herança do clã ainda dorme.") : <>{gene?.awakens?.[i - 1] ?? `${power} ${["", "nobre", "em forma pura", "em forma primordial"][i]}`}. Golpe novo: <b className="text-stone-200">{gene?.moves?.[i - 1]?.replace(/: ?(genjutsu|insetos|madeira|sombra|osso|fogo|água|vento|raio|terra|gelo|espada|mente|chakra|areia|vapor|lava|chama negra de fogo)$/, "") ?? "…"}</b></>}</p></div>)}
    <p className="text-xs text-stone-500">Casar duas pessoas do clã dá ao filho a média da pureza dos pais mais 20. Casar fora divide a pureza por dois e soma 10. O aumento de poder vale para quem herda a kekkei genkai.</p>
    {top.length > 0 && <div className="text-xs text-stone-400"><b className="text-stone-300">Vilas com o sangue mais puro:</b> {top.map((t) => `${t.village} (${t.purity}%, ${t.n})`).join(" · ")}</div>}
  </div>;
}

export function ClanForm({ clan, onDone }: { clan: Clan; onDone?: () => void }) {
  const { act, toast } = useGame(), naming = !!clan.custom && !clan.named && !!clan.mine;
  const [name, setName] = useState(naming ? clan.name.replace(/ \d+$/, "") : clan.name), [kk, setKk] = useState(clan.kekkei ?? ""), [color, setColor] = useState(clan.color), [cr, setCr] = useState<C>(clan.crest ?? { s: "espiral", f: "circulo", a: "#1c1917", b: clan.color });
  const [logo, setLogo] = useState<string | null>(null), [img, setImg] = useState<string | null>(null), [busy, setBusy] = useState(false), [touched, setTouched] = useState(naming);
  const mark = (x: Partial<C>) => { setCr({ ...cr, ...x }); setTouched(true); };
  const pick = (cover: boolean) => async (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { if (cover) setImg(await shrink(f, 720, 300, 160000, true)); else setLogo(await shrink(f, 192, 192, 45000, false)); } catch (x) { toast((x as Error).message || "Não consegui abrir essa imagem.", "err"); } };
  const save = async () => {
    setBusy(true);
    try {
      if (naming && (await act("kv_clan_found", { p_clan: clan.id, p_name: name, p_kekkei: kk, p_color: color }, `O clã ${name} foi fundado!`)) === null) return;
      if (touched || logo !== null || img !== null) { if ((await act("kv_clan_art_set", { p_clan: clan.id, p_crest: touched ? cr : null, p_logo: logo, p_image: img }, naming ? undefined : "Logo e imagem salvos.")) === null) return; }
      onDone?.();
    } finally { setBusy(false); }
  };
  const inp = "w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm";
  return (
    <div className="space-y-3 rounded-xl border border-fuchsia-900 bg-fuchsia-950/20 p-3">
      {naming && <div className="grid gap-2 sm:grid-cols-[1fr_1.3fr_auto]"><label className="text-xs text-stone-400">Nome do clã<input className={inp} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} /></label><label className="text-xs text-stone-400">Nome da kekkei genkai<input className={inp} value={kk} maxLength={40} onChange={(e) => setKk(e.target.value)} /></label><label className="text-xs text-stone-400">Cor do clã<input type="color" className="block h-[38px] w-16 rounded-lg border border-stone-700 bg-stone-950" value={color} onChange={(e) => { setColor(e.target.value); setCr({ ...cr, b: e.target.value }); }} /></label></div>}
      <div className="flex flex-wrap items-start gap-4">
        <div className="text-center"><div className="grid h-28 w-28 place-items-center rounded-xl border border-stone-700 bg-stone-950">{logo ? <img src={logo} alt="Logo escolhido" className="h-24 w-24 object-contain" /> : touched ? <svg viewBox="0 0 100 100" width={96} height={96} aria-label="Prévia do logo"><Built c={cr} /></svg> : <Crest clan={clan} size={96} />}</div>
          <label className="btn-ghost btn-sm mt-2 cursor-pointer">Enviar logo<input type="file" accept="image/*" className="hidden" onChange={pick(false)} /></label>{(logo || clan.art_at) && <button className="mt-1 block w-full text-[11px] text-stone-400 underline" onClick={() => { setLogo(""); setTouched(true); }}>usar o logo montado</button>}</div>
        <div className="min-w-0 flex-1 basis-64 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">{Object.keys(FRAMES).map((f) => <button key={f} aria-label={`Moldura ${f}`} onClick={() => mark({ f })} className={`rounded-lg border p-1 ${cr.f === f ? "border-fuchsia-400 bg-fuchsia-950" : "border-stone-700"}`}><svg viewBox="0 0 100 100" width={26} height={26}>{FRAMES[f](cr.a, cr.b)}</svg></button>)}
            <label className="ml-1 flex items-center gap-1 text-xs text-stone-400">Fundo<input type="color" value={cr.a} onChange={(e) => mark({ a: e.target.value })} className="h-7 w-9 bg-transparent" /></label><label className="flex items-center gap-1 text-xs text-stone-400">Desenho<input type="color" value={cr.b} onChange={(e) => mark({ b: e.target.value })} className="h-7 w-9 bg-transparent" /></label></div>
          <div className="flex max-h-32 flex-wrap gap-1 overflow-y-auto rounded-lg border border-stone-800 p-1.5">{SYMBOLS.map((x) => <button key={x} aria-label={`Símbolo ${x}`} onClick={() => mark({ s: x })} className={`rounded-md border p-0.5 ${cr.s === x ? "border-fuchsia-400 bg-fuchsia-950" : "border-transparent hover:border-stone-600"}`}><svg viewBox="0 0 100 100" width={32} height={32}><Built c={{ ...cr, s: x }} /></svg></button>)}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">{img ? <img src={img} alt="Imagem do clã escolhida" className="h-20 w-48 rounded-lg object-cover" /> : <span className="grid h-20 w-48 place-items-center rounded-lg border border-dashed border-stone-700 text-xs text-stone-500">Imagem do clã</span>}<label className="btn-ghost btn-sm cursor-pointer">Enviar imagem<input type="file" accept="image/*" className="hidden" onChange={pick(true)} /></label>{clan.art_at && <button className="text-[11px] text-stone-400 underline" onClick={() => setImg("")}>apagar a imagem atual</button>}</div>
      <button className="btn w-full" disabled={busy || (naming && (name.trim().length < 3 || kk.trim().length < 4))} onClick={save}>{busy ? "Salvando…" : naming ? "Fundar o clã" : "Salvar"}</button>
      <p className="text-[11px] text-stone-500">{naming ? "O nome do clã e da kekkei genkai não mudam depois; o logo e a imagem podem mudar. " : ""}Todos os jogadores veem o que você enviar. Use só imagens que possam aparecer para qualquer pessoa.</p>
    </div>
  );
}
