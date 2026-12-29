"use client";
// Rankings: um pódio e uma lista para cada assunto, com a logo, a cor e o Kage de cada vila em destaque.
import { NomeCla } from "@/components/NomeCla";
import { NomeVila } from "@/components/Selo";
import { LOC } from "@/lib/idioma";
import { useEffect, useMemo, useState } from "react";
import { ClanPanel } from "@/components/Clans";
import { Crest } from "@/components/Crest";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Avatar, ClanTag } from "@/components/ui";
import { Titulo, VillageCrest, flagColor } from "@/components/VillageCrest";
import { PremiosDoRanking } from "@/components/Premios";
import { COUNTRY_NAME, KAGE_TITLES, ago, fmt, rankName, until, type Clan, type Flag, type Resident } from "@/lib/kv";
import { fundoDe } from "@/components/Cosmeticos";

type Card = Pick<Resident, "id" | "name" | "sex"> & { image?: string; look?: Resident["look"]; clan_id?: number; tier: number; kekkei?: string; rank: number; age: number; is_kage?: boolean };
type V = { id: string; name: string; user: string; country: string; flag: Flag; torre: number; tag: string | null; titles: string[]; kage: Card | null; prestige: number; approval: number; pop: number; ryo: number; strong: number; best: { name: string; pw: number }[] | null; clans: number; muts?: { id?: number; name: string | null; kk: string; color: string }[]; chunin: number; jonin: number;
  missions: Record<string, [number, number]>; exped: [number, number]; kage_pw: number; dead: number; desert: number; births: number; anime: number; legends: number; deals: Record<string, number> };
type Data = { at: string; since: string; villages: V[]; pure: (Card & { purity: number; pw: number; v: string })[] };
type Velho = { season: { id: number; ends_at: string } | null; alliances: { id: number; name: string; tag: string; territories: number; members: number; prestige: number }[]; lineages: { clan: string; color: string; village: string; n: number; avg: number }[] };

const pl = (n: number, um: string, varios: string) => `${fmt(n)} ${n === 1 ? um : varios}`;
const soma = (o: Record<string, number>, l: string[]) => l.reduce((a, k) => a + (o[k] ?? 0), 0);
const NIVEIS = ["D", "C", "B", "A", "S"];
const TIPOS: Record<string, [string, string]> = { venda: ["venda", "vendas"], compra: ["compra", "compras"], contratar: ["contratação", "contratações"], trocar: ["troca", "trocas"], emprestar: ["empréstimo", "empréstimos"], casal: ["casal", "casais"], par: ["casal por clã", "casais por clã"], livre: ["negócio livre", "negócios livres"], arremate: ["lote arrematado", "lotes arrematados"], lote: ["lote vendido", "lotes vendidos"] };
const DEALS: Record<string, string[]> = { "": Object.keys(TIPOS), mercado: ["venda", "compra"], negocios: ["contratar", "trocar", "emprestar", "casal", "par", "livre"], leiloes: ["arremate", "lote"] };

type R = { id: string; nome: string; icon: string; de: string; un: [string, string]; val: (v: V, f: string) => number; sub?: (v: V, f: string) => string; filtros?: [string, string][] };
const GRUPOS: { nome: string; l: R[] }[] = [
  { nome: "Vila", l: [
    { id: "prestigio", nome: "Prestígio", icon: "lendario", de: "Vem de missões, exames, guerras, lendários e conquistas.", un: ["ponto", "pontos"], val: (v) => v.prestige },
    { id: "aprovacao", nome: "Aprovação do povo", icon: "heart", de: "Quanto o povo aprova o seu Kage agora.", un: ["%", "%"], val: (v) => v.approval },
    { id: "moradores", nome: "Moradores", icon: "pop", de: "Quantas pessoas moram na vila hoje.", un: ["morador", "moradores"], val: (v) => v.pop },
    { id: "ryo", nome: "Dinheiro", icon: "ryo", de: "Ryō no cofre da vila agora.", un: ["ryō", "ryō"], val: (v) => v.ryo },
    { id: "nascimentos", nome: "Nascimentos", icon: "baby", de: "Bebês que nasceram na vila desde a fundação.", un: ["bebê", "bebês"], val: (v) => v.births } ] },
  { nome: "Ninjas", l: [
    { id: "fortes", nome: "Ninjas mais fortes", icon: "sword", de: "Poder somado dos 10 ninjas mais fortes de cada vila.", un: ["de poder", "de poder"], val: (v) => v.strong, sub: (v) => (v.best ?? []).map((b) => `${b.name} ${fmt(b.pw)}`).join(" · ") },
    { id: "kage", nome: "Força do Kage", icon: "crown", de: "Poder individual de cada Kage.", un: ["de poder", "de poder"], val: (v) => v.kage_pw },
    { id: "chunins", nome: "Chunins no exame", icon: "scroll", de: "Ninjas que viraram chunin no Exame Chunin externo.", un: ["chunin", "chunins"], val: (v) => v.chunin },
    { id: "jounins", nome: "Jounins na prova", icon: "academia", de: "Ninjas que viraram jounin na Prova Jounin externa.", un: ["jounin", "jounins"], val: (v) => v.jonin },
    { id: "puros", nome: "Puro sangue", icon: "shield", de: "Os ninjas com o sangue mais puro do clã, sem contar os personagens do anime.", un: ["%", "%"], val: () => 0 },
    { id: "linhagens", nome: "Linhagens", icon: "casamentos", de: "Clãs com o maior poder médio dentro de uma vila.", un: ["", ""], val: () => 0 } ] },
  { nome: "Feitos", l: [
    { id: "missoes", nome: "Missões", icon: "missoes", de: "Missões cumpridas com sucesso, por nível.", un: ["missão", "missões"], filtros: [["", "Todos os níveis"], ...NIVEIS.map((n) => [n, `Nível ${n}`] as [string, string])], val: (v, f) => (f ? v.missions[f]?.[0] ?? 0 : NIVEIS.reduce((a, n) => a + (v.missions[n]?.[0] ?? 0), 0)),
      sub: (v, f) => { const t = f ? v.missions[f]?.[1] ?? 0 : NIVEIS.reduce((a, n) => a + (v.missions[n]?.[1] ?? 0), 0), ok = f ? v.missions[f]?.[0] ?? 0 : NIVEIS.reduce((a, n) => a + (v.missions[n]?.[0] ?? 0), 0); return t ? `${f ? "" : NIVEIS.filter((n) => v.missions[n]?.[0]).map((n) => `${n}: ${v.missions[n][0]}`).join(" · ") + " · "}${Math.round((100 * ok) / t)}% de sucesso` : ""; } },
    { id: "expedicoes", nome: "Expedições", icon: "expedicao", de: "Expedições que voltaram com sucesso.", un: ["expedição", "expedições"], val: (v) => v.exped[0], sub: (v) => v.exped[1] ? `${v.exped[1]} feitas · ${Math.round((100 * v.exped[0]) / v.exped[1])}% de sucesso` : "" },
    { id: "negocios", nome: "Negociações", icon: "mercado", de: "Negócios fechados no mercado, entre vilas e nos leilões.", un: ["negócio", "negócios"], filtros: [["", "Todas"], ["mercado", "Mercado"], ["negocios", "Negócios"], ["leiloes", "Leilões"]], val: (v, f) => soma(v.deals, DEALS[f]), sub: (v, f) => DEALS[f].filter((k) => v.deals[k]).map((k) => pl(v.deals[k], ...TIPOS[k])).join(" · ") } ] },
  { nome: "Coleção", l: [
    { id: "clas", nome: "Clãs por mutação", icon: "conselho", de: "Clãs e kekkei genkai que a vila descobriu por mutação. Toque em um para ver o poder e os moradores.", un: ["descoberto", "descobertos"], val: (v) => v.clans },
    { id: "anime", nome: "Personagens do anime", icon: "convocar", de: "Personagens do anime que moram na vila.", un: ["personagem", "personagens"], val: (v) => v.anime, sub: (v) => (v.legends ? pl(v.legends, "é lendário", "são lendários") : "") },
    { id: "lendarios", nome: "Lendários", icon: "lendario", de: "Ninjas lendários que moram na vila.", un: ["lendário", "lendários"], val: (v) => v.legends, sub: (v) => pl(v.anime, "personagem do anime", "personagens do anime") } ] },
  { nome: "Perdas", l: [
    { id: "mortes", nome: "Mortes", icon: "alert", de: "Moradores que a vila perdeu.", un: ["morte", "mortes"], val: (v) => v.dead },
    { id: "desertores", nome: "Desertores", icon: "traveler", de: "Quem abandonou a vila.", un: ["desertor", "desertores"], val: (v) => v.desert } ] },
  { nome: "Alianças", l: [{ id: "aliancas", nome: "Alianças", icon: "diplomacia", de: "Alianças com mais territórios.", un: ["", ""], val: () => 0 }] },
];
const TODOS = GRUPOS.flatMap((g) => g.l);
const MEDALHA = ["#fcd34d", "#d6d3d1", "#fb923c"];

export default function Ranking() {
  const { state } = useGame(), now = useNow(), me = state!.village.id;
  const { data } = useRpc<Data>("kv_rankings"), { data: velho } = useRpc<Velho>("kv_ranking");
  const [id, setId] = useState("prestigio"), [f, setF] = useState("");
  useEffect(() => { const x = window.location.hash.slice(1); if (TODOS.some((r) => r.id === x)) setId(x); }, []);
  const r = TODOS.find((x) => x.id === id)!, abrir = (x: string) => { setId(x); setF(""); window.history.replaceState(null, "", `#${x}`); };
  const lista = useMemo(() => {
    const l = (data?.villages ?? []).map((v) => ({ v, n: r.val(v, f) })).sort((a, b) => b.n - a.n || a.v.name.localeCompare(b.v.name, "pt-BR"));
    return l.map((x) => ({ ...x, pos: 1 + l.filter((y) => y.n > x.n).length }));   // empate divide a mesma posição
  }, [data, r, f]);
  return (
    <div>
      <h1 className="h1">Ranking</h1>
      <p className="sub">{velho?.season?.id === 0 ? <>Estamos na <b>Temporada 0</b>, o playtest. A Temporada 1 começa em <b>{until(velho.season.ends_at, now)}</b> e zera tudo, mas os 3 primeiros de cada ranking levam título e cosméticos para sempre.</> : velho?.season ? <>A temporada {velho.season.id} acaba em <b>{until(velho.season.ends_at, now)}</b>: as 3 vilas com mais prestígio ganham títulos eternos e o prestígio de todos zera.</> : "Quem lidera em cada assunto do mundo ninja."}</p>
      <div className="grid items-start gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
        <label className="block lg:hidden"><span className="sr-only">Ranking</span><select data-rank-select value={id} onChange={(e) => abrir(e.target.value)} className="input font-semibold">{GRUPOS.map((g) => <optgroup key={g.nome} label={g.nome}>{g.l.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>)}</select></label>
        <nav aria-label="Rankings" className="panel hidden space-y-3 !p-2 lg:sticky lg:top-24 lg:block">{GRUPOS.map((g) => <div key={g.nome}><h2 className="px-2 pb-1 text-xs font-bold text-stone-500">{g.nome}</h2>{g.l.map((x) => <button key={x.id} data-rank={x.id} aria-current={x.id === id} onClick={() => abrir(x.id)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${x.id === id ? "bg-red-950/70 font-semibold text-white" : "text-stone-300 hover:bg-stone-800"}`}><Icon name={x.icon} size={16} className={x.id === id ? "text-orange-300" : "text-stone-500"} />{x.nome}</button>)}</div>)}</nav>
        <section className="min-w-0 space-y-3">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-950 text-orange-300"><Icon name={r.icon} size={24} /></span><div className="min-w-0"><h2 className="text-lg font-bold leading-tight">{r.nome}</h2><p className="text-sm text-stone-400">{r.de}</p></div></div>
          {r.filtros && <div className="flex flex-wrap gap-1.5">{r.filtros.map(([k, l]) => <button key={k} data-filtro={k || "todos"} aria-pressed={f === k} onClick={() => setF(k)} className={`chip ${f === k ? "chip-on" : ""}`}>{l}</button>)}</div>}
          <PremiosDoRanking cat={id} />
          {!data ? <p className="text-stone-500">Carregando…</p> : id === "puros" ? <Puros d={data} me={me} clans={state!.clans} /> : id === "linhagens" ? <Linhagens clans={state!.clans} l={velho?.lineages ?? []} vs={data.villages} me={me} /> : id === "aliancas" ? <Aliancas l={velho?.alliances ?? []} />
            : !lista.some((x) => x.n > 0) ? <p className="panel text-sm text-stone-400">Nenhuma vila marcou aqui ainda. A primeira a conseguir assume o topo.</p>
            : <Vilas key={id + f} l={lista} r={r} f={f} me={me} clans={state!.clans} />}
          {data && <p className="text-xs text-stone-500">Atualizado {ago(data.at, now)}. Os totais contam desde {new Date(data.since).toLocaleDateString(LOC, { day: "numeric", month: "long" })}, início do jogo.</p>}
        </section>
      </div>
    </div>
  );
}

const Rosto = ({ c, size, country, clans }: { c: Card; size: number; country: string; clans: Clan[] }) => <Avatar r={{ ...c, is_kage: !!c.is_kage, role: "ninja" }} clan={clans.find((x) => x.id === c.clan_id) ?? null} size={size} country={country} />;
type Linha = { v: V; n: number; pos: number };

function Vilas({ l, r, f, me, clans }: { l: Linha[]; r: R; f: string; me: string; clans: Clan[] }) {
  const [cla, setCla] = useState<number | null>(null), muts = r.id === "clas" ? (v: V) => <Muts v={v} clans={clans} open={setCla} /> : null;
  const topo = l.slice(0, 3).filter((x) => x.n > 0), resto = l.slice(topo.length), max = l[0].n;
  const valor = (n: number) => r.un[0] === "%" ? `${fmt(n)}%` : fmt(n);
  return (<>
    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3 sm:gap-3">{topo.map((x, i) => { const cor = flagColor(x.v.flag); return (
      <article key={x.v.id} data-podio={x.pos} className={`relative overflow-hidden rounded-2xl border-2 bg-stone-900 p-3 text-center ${i === 0 ? "col-span-2 sm:order-2 sm:col-span-1 sm:pb-7 sm:pt-5" : i === 1 ? "sm:order-1" : "sm:order-3"} ${topo.length === 1 ? "sm:col-start-2" : ""}`} style={{ borderColor: cor, ...fundoDe(x.v.flag.cos, `linear-gradient(180deg, ${cor}55, ${cor}12 62%, transparent)`) }}>
        <b className="absolute left-2 top-2 grid h-8 w-8 place-items-center rounded-full text-base font-black text-stone-950" style={{ background: MEDALHA[x.pos - 1] }}>{x.pos}</b>
        {x.v.id === me && <span className="absolute right-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">sua vila</span>}
        <div className="relative mx-auto mb-2 w-fit">{x.v.kage ? <span className="block rounded-full border-4" style={{ borderColor: cor }}><Rosto c={{ ...x.v.kage, is_kage: true }} size={i === 0 ? 92 : 68} country={x.v.country} clans={clans} /></span> : <VillageCrest flag={x.v.flag} size={i === 0 ? 92 : 68} />}
          {x.v.kage && <span className="absolute -bottom-2 -left-4 drop-shadow-[0_2px_3px_#000]"><VillageCrest flag={x.v.flag} size={i === 0 ? 46 : 36} /></span>}</div>
        <b className={`flex justify-center leading-tight ${i === 0 ? "text-lg" : "text-sm"}`}><NomeVila name={x.v.name} id={x.v.id} cos={x.v.flag.cos} /></b>
        <Titulo p={x.v.flag.cos?.t ?? x.v.flag.cos?.ti} className="my-0.5" />
        <span className="block truncate text-xs text-stone-300">{x.v.kage?.name ?? "Sem Kage"}</span>
        <b className={`mt-1 block font-black tabular-nums text-amber-200 ${i === 0 ? "text-3xl" : "text-xl"}`}>{valor(x.n)}</b>
        {r.un[0] !== "%" && <span className="block text-xs text-stone-400">{x.n === 1 ? r.un[0] : r.un[1]}</span>}
        {r.sub?.(x.v, f) && <p className="mt-1 text-xs leading-snug text-stone-400">{r.sub(x.v, f)}</p>}
        {muts?.(x.v)}
      </article>); })}</div>
    <div className="space-y-1.5">{resto.map((x) => { const cor = flagColor(x.v.flag); return (
      <div key={x.v.id} data-linha={x.pos} className={`relative flex items-center gap-2.5 overflow-hidden rounded-xl border border-l-4 p-2.5 text-sm sm:gap-3 ${x.v.id === me ? "outline outline-1 outline-red-600" : ""}`} style={{ borderColor: `${cor}55`, borderLeftColor: cor, ...fundoDe(x.v.flag.cos, `linear-gradient(90deg, ${cor}38, ${cor}0a 55%, transparent)`) }}>
        <span className="w-6 shrink-0 text-center text-base font-black text-stone-400">{x.n > 0 ? x.pos : "–"}</span>
        <span className="relative shrink-0">{x.v.kage ? <Rosto c={{ ...x.v.kage, is_kage: true }} size={44} country={x.v.country} clans={clans} /> : <VillageCrest flag={x.v.flag} size={44} />}{x.v.kage && <span className="absolute -bottom-1 -left-2 drop-shadow-[0_1px_2px_#000]"><VillageCrest flag={x.v.flag} size={24} /></span>}</span>
        <span className="min-w-0 flex-1"><b className="flex items-baseline"><NomeVila name={x.v.name} id={x.v.id} cos={x.v.flag.cos} />{x.v.tag && <span className="ml-1 text-xs font-normal text-sky-300">[{x.v.tag}]</span>}{x.v.id === me && <span className="ml-1.5 text-xs font-normal text-red-300">sua vila</span>}</b>
          <Titulo p={x.v.flag.cos?.t ?? x.v.flag.cos?.ti} className="my-0.5" />
          <span className="block truncate text-xs text-stone-400">{x.v.kage?.name ?? "Sem Kage"} · {COUNTRY_NAME[x.v.country]}{KAGE_TITLES[x.v.torre] ? ` · ${KAGE_TITLES[x.v.torre]}` : ""}</span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-stone-800"><span className="block h-full rounded-full" style={{ width: `${max ? Math.max(x.n > 0 ? 2 : 0, (100 * x.n) / max) : 0}%`, background: cor }} /></span>
          {r.sub?.(x.v, f) && <span className="mt-0.5 block text-xs text-stone-500">{r.sub(x.v, f)}</span>}{muts?.(x.v)}</span>
        <b className="shrink-0 text-right text-lg tabular-nums text-amber-200">{valor(x.n)}</b>
      </div>); })}</div>
    {cla !== null && <ClanPanel id={cla} mundo onClose={() => setCla(null)} />}</>);
}

// os clãs que a vila descobriu: cada um abre a ficha com o logo, o poder e os moradores
function Muts({ v, clans, open }: { v: V; clans: Clan[]; open: (id: number) => void }) {
  if (!v.muts?.length) return null;
  return <span className="mt-2 flex flex-wrap justify-center gap-1.5 [[data-linha]_&]:justify-start">{v.muts.map((m) => { const c = clans.find((k) => k.id === m.id); return (
    <button key={m.kk} type="button" data-mut disabled={!c} onClick={() => c && open(c.id)} className="flex max-w-full items-center gap-2 rounded-lg border bg-stone-950/70 py-1 pl-1 pr-2.5 text-left transition hover:bg-stone-800" style={{ borderColor: `${m.color}99` }}>
      {c && <Crest clan={c} size={32} />}<span className="min-w-0"><b className="block truncate text-xs" style={{ color: m.color }}>{m.name ?? "Clã sem nome"}</b><span className="block truncate text-[11px] text-stone-300">{m.kk}</span></span></button>); })}</span>;
}

function Puros({ d, me, clans }: { d: Data; me: string; clans: Clan[] }) {
  const [so, setSo] = useState(false), base = so ? d.pure.filter((p) => p.v === me) : d.pure;
  const f = useSearch(base, clans, (p) => [{ name: p.name, clan_id: p.clan_id ?? null, kekkei: p.kekkei }, { name: d.villages.find((v) => v.id === p.v)?.name ?? "" }], { hint: "Pesquisar ninja, clã ou vila…" });
  return (<>
    <div className="flex flex-wrap gap-1.5"><button aria-pressed={!so} className={`chip ${!so ? "chip-on" : ""}`} onClick={() => setSo(false)}>Todas as vilas</button><button aria-pressed={so} className={`chip ${so ? "chip-on" : ""}`} onClick={() => setSo(true)}>Só a minha</button></div>
    {f.box}
    <div className="grid gap-2 xl:grid-cols-2">{f.shown.map((p) => { const v = d.villages.find((x) => x.id === p.v), i = d.pure.indexOf(p), cor = v ? flagColor(v.flag) : "#78716c"; return (
      <div key={p.id} data-puro className="flex items-center gap-2.5 rounded-xl border border-l-4 p-2.5 text-sm" style={{ borderColor: `${cor}55`, borderLeftColor: cor, backgroundImage: `linear-gradient(90deg, ${cor}30, transparent 65%)` }}>
        <span className="w-6 shrink-0 text-center text-base font-black" style={{ color: MEDALHA[i] ?? "#a8a29e" }}>{i + 1}</span>
        <Rosto c={p} size={46} country={v?.country ?? "fogo"} clans={clans} />
        <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="flex flex-wrap items-center gap-x-1.5 text-xs text-stone-400"><ClanTag clan={clans.find((c) => c.id === p.clan_id) ?? null} />{rankName(p.rank)} · {fmt(p.pw)} de poder</span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-stone-300">{v && <VillageCrest flag={v.flag} size={16} />}<span className="truncate">{v?.name}</span></span></span>
        <span className="w-16 shrink-0 text-right"><b className="text-xl tabular-nums text-amber-200">{p.purity}%</b><span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-stone-800"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, p.purity)}%` }} /></span></span>
      </div>); })}</div>
    {!f.shown.length && <p className="text-sm text-stone-500">Nenhum ninja encontrado entre os 60 mais puros.</p>}</>);
}

function Linhagens({ l, vs, me, clans }: { l: Velho["lineages"]; vs: V[]; me: string; clans: Clan[] }) {
  return <div className="space-y-1.5">{l.map((x, i) => { const v = vs.find((y) => y.name === x.village), cor = v ? flagColor(v.flag) : x.color; return (
    <div key={i} className="flex items-center gap-3 rounded-xl border border-l-4 p-2.5 text-sm" style={{ borderColor: `${cor}55`, borderLeftColor: cor, backgroundImage: `linear-gradient(90deg, ${cor}30, transparent 65%)` }}>
      <span className="w-6 text-center text-base font-black" style={{ color: MEDALHA[i] ?? "#a8a29e" }}>{i + 1}</span>{v && <VillageCrest flag={v.flag} size={36} />}
      <span className="min-w-0 flex-1"><b className="block truncate"><NomeCla c={clans.find((c) => c.name === x.clan)}>{x.clan}</NomeCla></b><span className="block truncate text-xs text-stone-400">{x.village}{v?.id === me ? " (sua vila)" : ""} · {x.n} membros</span></span>
      <span className="text-right"><b className="text-lg tabular-nums text-amber-200">{fmt(x.avg)}</b><span className="block text-xs text-stone-500">poder médio</span></span></div>); })}{!l.length && <p className="text-sm text-stone-500">Nenhuma linhagem ainda.</p>}</div>;
}
function Aliancas({ l }: { l: Velho["alliances"] }) {
  return <div className="space-y-1.5">{l.map((a, i) => <div key={a.id} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 text-sm"><span className="w-6 text-center text-base font-black" style={{ color: MEDALHA[i] ?? "#a8a29e" }}>{i + 1}</span><span className="min-w-0 flex-1"><b>[{a.tag}] {a.name}</b><span className="block text-xs text-stone-400">{pl(a.members, "vila", "vilas")} · {fmt(a.prestige)} de prestígio somado</span></span><span className="text-right"><b className="text-lg text-amber-200">{a.territories}</b><span className="block text-xs text-stone-500">{a.territories === 1 ? "território" : "territórios"}</span></span></div>)}{!l.length && <p className="text-sm text-stone-500">Nenhuma aliança ainda.</p>}</div>;
}
