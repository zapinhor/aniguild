"use client";
import { useEffect, useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { rpc } from "@/lib/supabase";
import { RumoKage, Treino } from "@/components/Evolucao";
import { Attrs, Avatar, ClanTag, Modal, SpecTag, TierTag, Traits, Bar } from "@/components/ui";
import { useSearch } from "@/components/Finder";
import { Icon } from "@/components/Icon";
import { RelicIcon } from "@/components/RelicIcon";
import { TIER, fxText, relicDef } from "@/lib/relics";
import Link from "next/link";
import { PurityTag } from "@/components/Clans";
import { GeneTag, Genes } from "@/components/Genes";
import { genePct } from "@/lib/genes";
import { AutoJobs, DismissNinjas, canDismiss, weakest } from "@/components/Jobs";
import { FamilyTree } from "@/components/FamilyTree";
import { Elements, JutsuList, type Kit } from "@/components/Jutsus";
import { FN_LABEL, FN_LIST, FN_WHY, WORK_MAX, bestFns, canDo, doing, fitColor, fitness, workBonus, workHours, workLevel, workNext, worksAs, type Fn } from "@/lib/work";
import { MoodFace } from "@/components/Mood";
import { emotionOf, liveMood, thoughtNow, thoughtsOf } from "@/lib/mood";
import { ATTR_LABEL, JOB_DESC, JOB_LABEL, age, daysTo, happyColor, TIERS, RANKS, inDays, nextRank, rankName, rankXp, roleLabel, statusOf, trainOf, until, type Resident } from "@/lib/kv";

type Grupo = "todos" | "ninjas" | "estudantes" | "civis" | "desocupados" | "criancas" | "anime" | "solteiros" | "tristes";
const GRUPOS: { k: Grupo; label: string; icon: string; is: (r: Resident, h: number) => boolean; aviso?: boolean }[] = [
  { k: "todos", label: "Todos", icon: "pop", is: () => true },
  { k: "ninjas", label: "Ninjas", icon: "sword", is: (r) => r.role === "ninja" && r.rank >= 0 },
  { k: "estudantes", label: "Estudantes", icon: "academia", is: (r) => r.role === "ninja" && r.rank < 0 },
  { k: "civis", label: "Civis", icon: "martelo", is: (r) => age(r) >= 16 && r.role === "civil" },
  { k: "desocupados", label: "Sem trabalho", icon: "clock", is: (r) => age(r) >= 16 && r.role === "civil" && !r.job, aviso: true },
  { k: "criancas", label: "Crianças", icon: "baby", is: (r) => age(r) < 16 && r.role !== "ninja" },
  { k: "tristes", label: "Infelizes", icon: "heart", is: (_r, h) => h < 40, aviso: true },
  { k: "solteiros", label: "Solteiros", icon: "casamentos", is: (r) => age(r) >= 16 && !r.spouse_id },
  { k: "anime", label: "Do anime", icon: "lendario", is: (r) => !!r.char_id },
];
type Ordem = "poder" | "genes" | "hp" | "treino" | "idade" | "felicidade" | "nome";
// patente dos ninjas; quem é ANBU também aparece na patente dele. O Kage fica de fora, porque o cargo dele é outro
const PATENTS: { k: string; label: string; is: (r: Resident) => boolean }[] = [
  { k: "estudante", label: "Estudante", is: (r) => r.rank < 0 }, ...RANKS.map((label, i) => ({ k: "p" + i, label, is: (r: Resident) => r.rank === i })), { k: "anbu", label: "ANBU", is: (r) => !!r.anbu },
];
const hasPatent = (r: Resident, k: string) => r.status === "morador" && r.role === "ninja" && !r.is_kage && !!PATENTS.find((p) => p.k === k)?.is(r);

const tempo = (x?: string | null) => (x ? new Date(x).getTime() : 0);

// cartão do morador: quem é, o que faz, como está e o próximo passo dele
function Cartao({ r, h, now, fn, onOpen }: { r: Resident; h: number; now: number; fn: Fn | ""; onOpen: () => void }) {
  const { state, act } = useGame(), s = state!, clan = s.clans.find((c) => c.id === r.clan_id) ?? null, e = emotionOf(r, h, now), adulto = age(r) >= 16, civil = r.role === "civil";
  const time = s.teams.find((t) => t.leader_id === r.id || t.member_ids.includes(r.id)), tr = trainOf(s, r), st = statusOf(r, now), volta = tempo(r.busy_until) > now ? r.busy_until : tempo(r.injured_until) > now ? r.injured_until : tempo(r.rest_until) > now ? r.rest_until ?? null : null;
  const d = doing(r), nota = d && canDo(r, d) ? fitness(r, d, s) : null, top = civil && adulto ? bestFns(r, s, 1)[0] : null;
  // sugestão: só funções civis liberadas, e só quando rende bem mais
  const melhor = top?.fns.find((f) => f !== "ninja" && f !== "medico_ninja" && s.defs.jobs[f] && !(s.defs.jobs[f].need && !s.buildings[s.defs.jobs[f].need!]?.level)), troca = melhor && !r.is_kage && (!d || (!top!.fns.includes(d) && top!.score - (nota ?? 0) >= 15));
  return (
    <div data-morador={r.id} className={`flex h-full flex-col gap-2 rounded-xl border border-stone-800 bg-stone-900/60 p-2.5 transition hover:border-stone-600 ${r.tier === 5 ? "kv-god-card" : ""}`}>
      <button onClick={onOpen} className="flex items-center gap-3 text-left" aria-label={`Abrir ficha de ${r.name}`}>
        <Avatar r={r} clan={clan} size={46} />
        <span className="min-w-0 flex-1 leading-tight"><span className="flex items-center gap-1.5"><b className={`truncate ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</b><TierTag r={r} />{r.defender && <span title="Escalado na defesa" className="text-sky-400"><Icon name="shield" size={12} /></span>}</span>
          <span className="block truncate text-xs text-stone-300">{roleLabel(r)}{civil && r.job ? ` nível ${workLevel(r, r.job)}` : ""} <span className="text-stone-500">· {Math.floor(age(r))} anos</span></span>
          <span className="mt-0.5 block"><ClanTag clan={clan} kekkei={r.kekkei} /> <GeneTag r={r} /></span></span>
        <span className="shrink-0 space-y-0.5 text-right text-xs tabular-nums"><span title="Poder" className="flex items-center justify-end gap-1 font-bold text-stone-200"><Icon name="sword" size={12} className="text-stone-500" />{r.power}</span><span title={`Felicidade: ${e.label}`} className="flex items-center justify-end gap-1" style={{ color: happyColor(h) }}><MoodFace e={e} size={16} />{Math.round(h)}%</span></span>
      </button>
      {(st || time || r.spec) && <div className="flex flex-wrap items-center gap-1.5 text-[11px]">{st && <span className="inline-flex items-center gap-1 rounded bg-amber-950/70 px-1.5 py-0.5 text-amber-200"><Icon name={st === "Ferido" ? "hospital" : "clock"} size={11} />{st}{volta ? ` · ${until(volta, now)}` : ""}</span>}{time && <span className="rounded bg-stone-800 px-1.5 py-0.5 text-stone-300">{time.leader_id === r.id ? "Lidera " : ""}{time.name}</span>}<SpecTag r={r} /></div>}
      <div className="mt-auto space-y-1.5 border-t border-stone-800 pt-2 text-[11px]">
        {fn && <div className="text-stone-400">Nota como {FN_LABEL[fn]}: <b style={{ color: fitColor(fitness(r, fn, s)) }}>{fitness(r, fn, s)}</b></div>}
        {tr ? <><Treino form={tr.form} rank={r.rank} /><div className="text-stone-500">{tr.form >= 100 ? <span className="text-emerald-300">Força máxima. Próximo passo: {nextRank(r.rank)}.</span> : <>100% em {inDays(tr.days)}{r.rank === 0 && !time ? <span className="text-amber-300"> · sem equipe treina devagar</span> : ""}</>}</div></>
          : r.role === "ninja" && r.rank < 0 ? <><div className="flex justify-between text-stone-400"><span>Preparo na academia</span><b className="text-stone-200">{r.prep ?? 0}%</b></div><Bar value={r.prep ?? 0} color="#34d399" /></>
          : r.is_kage ? <div className="text-stone-400">Comanda a vila. <Link href="/kage/" className="underline">Meu Kage</Link></div>
          : !adulto ? <div className="text-stone-400">{age(r) >= 12 ? "Já pode entrar na academia ninja." : `Pode entrar na academia em ${until(new Date(now + (daysTo(12) - daysTo(age(r))) * 86400000).toISOString(), now)}.`}</div>
          : <div className="flex items-center justify-between gap-2"><span className="text-stone-400">{d ? <>Rende <b style={{ color: fitColor(nota ?? 0) }}>{nota}</b> de 100 aqui{!troca && <span className="text-emerald-400"> · no lugar certo</span>}</> : <span className="text-amber-300">Sem trabalho</span>}</span>
              {troca && <button data-trocar className="btn-ghost btn-sm shrink-0 !px-2 !py-0.5 !text-[11px]" onClick={() => act("kv_assign", { p_id: r.id, p_role: "civil", p_job: melhor }, `${r.name} agora trabalha como ${JOB_LABEL[melhor!]}.`)}>{d ? "Trocar para" : "Colocar como"} {FN_LABEL[melhor!]} ({top!.score})</button>}</div>}
        {!adulto && age(r) >= 12 && civil && <button className="btn-ghost btn-sm w-full !py-0.5 !text-[11px]" onClick={() => act("kv_assign", { p_id: r.id, p_role: "ninja", p_job: null }, `${r.name} entrou na academia ninja.`)}>Matricular na academia</button>}
      </div>
    </div>);
}

export default function Moradores() {
  const { state } = useGame(), now = useNow(), s = state!;
  const [grupo, setGrupo] = useState<Grupo>("todos"), [pat, setPat] = useState(""), [sort, setSort] = useState<Ordem>("poder"), [open, setOpen] = useState<number | null>(null);
  useEffect(() => { const id = Number(new URLSearchParams(location.search).get("id")); if (id) setOpen(id); }, []);   // atalho de outras páginas: /moradores/?id=
  const [fn, setFn] = useState<Fn | "">(""), [place, setPlace] = useState(false), [cand, setCand] = useState(false), [filtros, setFiltros] = useState(false), [marcar, setMarcar] = useState(false);
  const [auto, setAuto] = useState(false), [sel, setSel] = useState<Set<number>>(new Set()), [out, setOut] = useState<number[] | null>(null);
  const mood = useMemo(() => liveMood(s, now), [s, now]), feliz = (r: Resident) => mood.happy.get(r.id) ?? r.happiness;
  const todos = useMemo(() => s.residents.filter((r) => r.status === "morador"), [s]);
  const list = useMemo(() => {
    let l = todos.filter((r) => GRUPOS.find((g) => g.k === grupo)!.is(r, mood.happy.get(r.id) ?? r.happiness));
    if (pat) l = l.filter((r) => hasPatent(r, pat));
    if (place) l = l.filter((r) => { const d = doing(r), b = bestFns(r, s, 1)[0]; return !!b && !r.is_kage && (!d || !b.fns.includes(d) && b.score - (canDo(r, d) ? fitness(r, d, s) : 0) >= 15); });
    if (fn) return l.filter((r) => worksAs(r, fn, s) || (cand && canDo(r, fn))).sort((a, b) => fitness(b, fn, s) - fitness(a, fn, s) || b.power - a.power);
    const k: Record<Ordem, (r: Resident) => number> = { idade: (r) => -r.age, poder: (r) => -r.power, genes: (r) => -(genePct(r) ?? 0), hp: (r) => -(r.hp ?? 0), treino: (r) => -(trainOf(s, r)?.form ?? -1), felicidade: (r) => mood.happy.get(r.id) ?? r.happiness, nome: () => 0 };
    return [...l].sort((a, b) => (sort === "nome" ? a.name.localeCompare(b.name, "pt-BR") : k[sort](a) - k[sort](b)) || (b.is_kage ? 1 : 0) - (a.is_kage ? 1 : 0));
  }, [todos, s, grupo, pat, sort, fn, place, cand, mood]);
  const se = useSearch(list, s.clans, undefined, { min: 0, hint: "Pesquisar nome, clã ou linhagem…" }), [lim, setLim] = useState(24);
  useEffect(() => setLim(24), [se.q, grupo, pat, fn, sort, place]);
  const pats = useMemo(() => PATENTS.map((p) => ({ ...p, n: todos.filter((r) => hasPatent(r, p.k)).length })).filter((p) => p.n > 0 || p.k === pat), [todos, pat]);
  const weak = useMemo(() => weakest(s.residents, s.teams, now), [s, now]);
  const limpa = () => { setPat(""); setFn(""); setPlace(false); setCand(false); setSel(new Set()); }, ativos = [pat && pats.find((p) => p.k === pat)?.label, fn && FN_LABEL[fn], place && "renderia mais em outra função"].filter(Boolean) as string[];
  const vagas = (s.buildings.casa?.level ?? 0) * (s.config.house_capacity ?? 12), media = Math.round(todos.reduce((a, r) => a + feliz(r), 0) / Math.max(1, todos.length)), parado = todos.filter((r) => GRUPOS[4].is(r, 0)).length;

  return (
    <div>
      <h1 className="h1">Moradores</h1>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className={todos.length > vagas ? "text-red-300" : ""}>{todos.length}</b> de {vagas} vagas</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1">felicidade média <b style={{ color: happyColor(media) }}>{media}%</b></span>
        <button className="btn btn-sm ml-auto" onClick={() => setAuto(true)}>{parado ? `Dar trabalho a todos (${parado} parado${parado > 1 ? "s" : ""})` : "Organizar trabalhos"}</button>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-9" data-grupos>{GRUPOS.map((g) => { const n = todos.filter((r) => g.is(r, feliz(r))).length, on = grupo === g.k; return (
        <button key={g.k} aria-pressed={on} onClick={() => { setGrupo(g.k); if (!["todos", "ninjas", "estudantes", "anime"].includes(g.k)) setPat(""); setSel(new Set()); }} className={`rounded-xl border px-1.5 py-2 text-center leading-tight ${on ? "border-red-500 bg-red-950/50" : g.aviso && n ? "border-amber-900 bg-amber-950/20 hover:border-amber-700" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"}`}>
          <span className="flex items-center justify-center gap-1.5"><Icon name={g.icon} size={14} className={g.aviso && n ? "text-amber-300" : "text-stone-500"} /><b className="tabular-nums">{n}</b></span><span className="block truncate text-[11px] text-stone-400">{g.label}</span></button>); })}</div>
      <div className="mb-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5" data-patentes>
        <div className="flex flex-wrap items-start gap-2"><div className="min-w-0 flex-1 basis-full sm:basis-48 [&>div]:mb-0">{se.box}</div>
          <select aria-label="Ordenar" value={sort} disabled={!!fn} onChange={(e) => setSort(e.target.value as Ordem)} className="input !w-auto !py-2 text-sm disabled:opacity-40"><option value="poder">Mais fortes</option><option value="genes">Melhores genes</option><option value="hp">Mais HP</option><option value="treino">Mais treinados</option><option value="felicidade">Menos felizes</option><option value="idade">Mais velhos</option><option value="nome">Nome</option></select>
          <button aria-expanded={filtros} className={`chip !py-2.5 ${filtros || ativos.length ? "chip-on" : ""}`} onClick={() => setFiltros(!filtros)}>Filtros{ativos.length ? ` (${ativos.length})` : ""}</button></div>
        {ativos.length > 0 && !filtros && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-stone-400">Mostrando só: {ativos.map((a) => <span key={a} className="chip chip-on">{a}</span>)}<button className="text-orange-300 underline" onClick={limpa}>limpar</button></div>}
        {filtros && <div className="mt-3 space-y-3 border-t border-stone-800 pt-3">
          <div><div className="mb-1.5 text-xs font-bold text-stone-300">Patente</div><div className="flex flex-wrap gap-1.5">{pats.map((p) => <button key={p.k} aria-pressed={pat === p.k} onClick={() => { setPat(pat === p.k ? "" : p.k); if (!["todos", "anime"].includes(grupo)) setGrupo("todos"); setSel(new Set()); }} className={`chip ${pat === p.k ? "chip-on" : ""}`}>{p.label} <b>{p.n}</b></button>)}</div></div>
          <div><div className="mb-1.5 text-xs font-bold text-stone-300">Função</div><div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">{FN_LIST.map((f) => <button key={f} aria-pressed={fn === f} onClick={() => setFn(fn === f ? "" : f)} className={`chip shrink-0 ${fn === f ? "chip-on" : ""}`}>{FN_LABEL[f]} <b>{todos.filter((r) => worksAs(r, f, s)).length}</b></button>)}</div>
            {fn && <p className="mt-1.5 text-[11px] text-stone-500">Do melhor para o pior em {FN_LABEL[fn]}: a nota vem de {FN_WHY[fn]}, dos traços e da experiência.</p>}</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-300">{fn && <label className="flex items-center gap-1.5"><input type="checkbox" checked={cand} onChange={(e) => setCand(e.target.checked)} className="accent-red-600" />mostrar também quem poderia assumir</label>}<label className="flex items-center gap-1.5"><input type="checkbox" checked={place} onChange={(e) => setPlace(e.target.checked)} className="accent-red-600" />só quem renderia bem mais em outra função</label>{ativos.length > 0 && <button className="text-orange-300 underline" onClick={limpa}>limpar filtros</button>}</div></div>}
      </div>
      {grupo === "ninjas" && <div className="mb-3 flex flex-wrap items-center gap-2 text-xs"><button className={`chip ${marcar ? "chip-on" : ""}`} aria-pressed={marcar} onClick={() => { setMarcar(!marcar); setSel(new Set()); }}>Tirar ninjas da função</button>
        {marcar && <>{sel.size > 0 ? <button className="btn btn-sm" onClick={() => setOut([...sel])}>Tirar da função ({sel.size})</button> : <span className="text-stone-500">Marque na lista quem deixa de ser ninja.</span>}<button className="btn-ghost btn-sm" disabled={weak.length === 0} onClick={() => setOut(weak.map((r) => r.id))}>Os 10 mais fracos fora das equipes</button></>}</div>}
      <div data-tut="lista-moradores" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {se.shown.slice(0, lim).map((r) => { const mark = marcar && grupo === "ninjas", can = canDismiss(r, now); return (
          <div key={r.id} className={mark ? "flex items-center gap-2" : ""}>{mark && <input type="checkbox" aria-label={`Marcar ${r.name}`} disabled={!can} checked={can && sel.has(r.id)} onChange={() => setSel((x) => { const n = new Set(x); if (!n.delete(r.id)) n.add(r.id); return n; })} className="h-5 w-5 shrink-0 accent-red-600 disabled:opacity-20" />}<div className="h-full min-w-0 flex-1"><Cartao r={r} h={feliz(r)} now={now} fn={fn} onOpen={() => setOpen(r.id)} /></div></div>); })}
      </div>
      {se.shown.length > lim && <button className="btn-ghost mt-3 w-full" onClick={() => setLim(lim + 24)}>Mostrar mais ({se.shown.length - lim})</button>}
      {list.length === 0 && <p className="panel text-sm text-stone-500">{fn && !cand ? `Ninguém está como ${FN_LABEL[fn]} agora${grupo !== "todos" || pat || place ? " com esses filtros" : ""}.` : ativos.length ? "Ninguém com esses filtros." : "Ninguém aqui."}{ativos.length > 0 && <button className="ml-2 text-orange-300 underline" onClick={limpa}>limpar filtros</button>}</p>}
      {auto && <AutoJobs onClose={() => setAuto(false)} />}
      {out && <DismissNinjas ids={out} onClose={() => setOut(null)} onDone={() => { setOut(null); setSel(new Set()); }} />}
      {open !== null && <Ficha id={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </div>
  );
}

type Full = Resident & { kit?: Kit };

function Ficha({ id, onClose, onOpen }: { id: number; onClose: () => void; onOpen: (id: number) => void }) {
  const { state, act } = useGame();
  const now = useNow();
  const [full, setFull] = useState<Full | null>(null);
  const [tab, setTab] = useState<"ficha" | "familia">("ficha"), [leave, setLeave] = useState(false);
  const s = state!;
  const live = s.residents.find((r) => r.id === id);
  useEffect(() => { setFull(null); rpc<Full>("kv_resident", { p_id: id }).then(setFull).catch(() => { if (!live) onClose(); }); }, [id, live?.job, live?.role, live?.spouse_id, live?.is_kage]);
  const r = live ?? full;
  const clan = (cid: number | null) => s.clans.find((c) => c.id === cid) ?? null;
  if (!r) return <Modal open onClose={onClose} title="…"><p className="text-stone-500">Carregando…</p></Modal>;
  const c = clan(r.clan_id);
  const adult = age(r) >= 16;
  const st = statusOf(r as Resident, now);
  const h = live ? liveMood(s, now).happy.get(id) ?? r.happiness : r.happiness;
  const emo = emotionOf(r as Resident, h, now), thoughts = live ? thoughtsOf(live, s, h, now).slice(0, 3) : [];
  const team = s.teams.find((t) => t.leader_id === id || t.member_ids.includes(id));
  const xpNext = r.role === "ninja" ? rankXp(r.rank) : null, treino = live ? trainOf(s, live) : null;
  const items = s.village.items ?? {};

  async function setJob(role: "civil" | "ninja", job: string | null) { await act("kv_assign", { p_id: r!.id, p_role: role, p_job: job }, role === "ninja" ? (r!.rank < 0 ? `${r!.name} entrou na academia ninja.` : `${r!.name} agora é ninja.`) : job ? `${r!.name} agora trabalha como ${JOB_LABEL[job]}.` : `${r!.name} está sem trabalho.`); }

  return (
    <Modal open wide={tab === "familia"} onClose={onClose} title={r.name}>
      <div className="mb-3 flex gap-1.5">{([["ficha", "Ficha e jutsus"], ["familia", "Árvore da família"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`chip ${tab === k ? "chip-on" : ""}`}>{l}</button>)}</div>
      {tab === "familia" ? <FamilyTree id={id} clan={clan} onOpen={onOpen} /> : <>
      <div className="flex items-start gap-3">
        <Avatar r={r} clan={c} size={56} />
        <div className="min-w-0 flex-1 space-y-1">
          {(r as Resident).is_legend && <div className="text-xs font-bold text-amber-300">LENDÁRIO do anime · não deserta · filhos com sangue lendário</div>}
          {(r as Resident).char_id && !(r as Resident).is_legend && <div className="text-xs font-semibold" style={{ color: TIERS[(r as Resident).tier]?.color ?? "#7dd3fc" }}>{TIERS[(r as Resident).tier] ? `${TIERS[(r as Resident).tier]!.label} · personagem do anime` : "Personagem do anime"}</div>}
          <div className="text-sm text-stone-400">{Math.floor(age(r))} anos · {roleLabel(r as Resident)} · {r.generation}ª geração{st ? ` · ${st}` : ""}</div>
          {r.status === "morador" && !r.char_id && age(r) < 25 && (() => { const a = age(r), alvo = a < 12 ? 12 : a < 16 ? 16 : 25; return <div className="text-[11px] text-sky-300">Cresce {a < 12 ? 4 : 2} anos por dia: faz {alvo} em {until(new Date(now + (daysTo(alvo) - daysTo(a)) * 86400000).toISOString(), now)}.</div>; })()}
          <div className="flex flex-wrap items-center gap-1"><ClanTag clan={c} kekkei={r.kekkei} kekkei2={r.kekkei2} /><PurityTag r={r} long /></div>
          <div className="flex flex-wrap items-center gap-1"><SpecTag r={r} /><Traits traits={r.traits} /></div>
          {c?.kekkei_desc && r.kekkei === c.kekkei && <p className="text-[11px] text-amber-200/80">{c.kekkei_desc}</p>}
        </div>
        <div className="text-right">
          <div className="text-lg font-bold" style={{ color: happyColor(h) }}>{Math.round(h)}%</div>
          <div className="text-[10px] text-stone-500">felicidade</div>
        </div>
      </div>
      {thoughts.length > 0 && r.status === "morador" && (
        <div className="mt-3 flex gap-3 rounded-xl border border-stone-800 bg-stone-900 p-3">
          <div className="flex w-16 shrink-0 flex-col items-center gap-1 text-center text-[11px] font-semibold" style={{ color: emo.color }}><MoodFace e={emo} size={34} />{emo.label}</div>
          <div className="space-y-1 text-sm italic">{thoughts.map((t, i) => <p key={t} className={i ? "text-xs text-stone-500" : "text-stone-200"}>“{t}”</p>)}</div>
        </div>
      )}

      <div className="mt-4"><Attrs r={r as Resident} /></div>
      <Genes r={{ ...(r as Resident), hp: r.hp ?? full?.hp, ev: full?.ev }} />
      {treino && live && <div data-treino className="mt-3 space-y-2.5 rounded-lg border border-orange-900/60 bg-orange-950/10 p-3"><Treino form={treino.form} rank={live.rank} />
        <p className="text-[11px] text-stone-400">{treino.form >= 100 ? `Força máxima de ${rankName(live.rank).toLowerCase()}. Próximo passo: ${nextRank(live.rank)}.` : `100% em ${inDays(treino.days)}, com até +${treino.gain} em cada atributo nesta patente. Missões aceleram.`}{treino.up > 0 ? <> Nesta patente já ganhou <b className="text-emerald-300">+{treino.up} de poder</b>.</> : null}{live.rank === 0 && treino.q === null && treino.form < 100 ? <b className="text-amber-300"> Sem equipe, o treino é bem mais lento.</b> : null}</p>
        <RumoKage power={live.power} alvo={s.config.kage_power ?? 800} /></div>}
      {live?.gear && <div data-reliquias className="mt-3 rounded-lg border border-fuchsia-900/60 bg-fuchsia-950/10 p-2.5"><div className="mb-1.5 flex items-center justify-between text-xs"><b className="text-fuchsia-200">Relíquias</b><Link href="/reliquias/" className="text-stone-400 underline">trocar</Link></div>
        <div className="space-y-1.5">{live.gear.it.map((c) => { const d = relicDef(s, c); return d && <div key={c} className="flex items-center gap-2 text-xs"><RelicIcon code={c} d={d} size={34} /><span className="min-w-0"><b className="block truncate" style={{ color: TIER[d.tier].c }}>{d.name}{c === live.forbidden ? " · aprendido" : ""}</b><span className="text-emerald-300">{fxText(d).join(" · ")}</span></span></div>; })}</div></div>}
      {full?.kit && r.role === "ninja" && <div className="mt-3 space-y-2 rounded-lg border border-stone-800 bg-stone-950/60 p-2.5">
        <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-stone-400">Natureza do chakra</span><Elements list={full.kit.elements} /></div>
        <JutsuList list={full.kit.jutsus} next={full.kit.next} /><p className="text-[10px] text-stone-500">★ {r.char_id ? "jutsus próprios do anime" : "jutsu do clã ou conquistado"}. São os golpes usados nas lutas ao vivo; toque para ouvir. Golpes novos vêm com a patente e com o treino, e nenhum aprendido se perde.</p></div>}
      {live && adult && <div className="mt-2 grid grid-cols-2 gap-3 rounded-lg bg-stone-900 p-2">
        {([["Ensino", live.teach, "#38bdf8", "Forma genins melhores como professor e evolui a equipe como líder. Vem de INT, CAR, talento e prática."], ["Reputação", live.rep, "#f472b6", "Sobe com missões cumpridas e alunos promovidos; cai com falhas e mortes na equipe."]] as const).map(([l, x, c, d]) => (
          <div key={l} title={d}><div className="flex justify-between text-[11px] text-stone-400"><span>{l}</span><b className="text-stone-200">{x}</b></div><Bar value={x} color={c} /><p className="mt-1 text-[10px] leading-snug text-stone-500">{d}</p></div>))}
      </div>}
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Poder</div><div className="font-bold">{r.power}</div></div>
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Vida esperada</div><div className="font-bold">{r.lifespan} anos</div></div>
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Filhos</div><div className="font-bold">{r.children}</div></div>
      </div>
      {r.inbreeding >= 2 && <p className="mt-2 text-xs text-orange-300">Consanguinidade nível {r.inbreeding}: houve casamento entre parentes na família. Os filhos têm mais chance de nascer doentes, então case fora da família (pode ser no mesmo clã).</p>}
      {r.pregnant_until && <p className="mt-2 text-sm text-pink-300">Grávida — o bebê nasce em {until(r.pregnant_until, now)}.</p>}

      {r.status === "morador" && adult && (
        <div className="mt-4 space-y-2 border-t border-stone-800 pt-3">
          <div className="text-sm font-semibold">Papel na vila</div>
          {r.role === "ninja" && (
            <div className="text-sm text-stone-300">
              {r.is_kage ? "Kage" : rankName(r.rank)}{r.anbu ? " · caçador ANBU" : ""}{r.sage ? ` · sábio ${r.sage === 2 ? "perfeito" : "imperfeito"}` : ""}{r.rank >= 0 ? ` · ${r.xp} XP` : ""}{team ? ` · ${team.leader_id === id ? "lidera" : "faz parte de"} ${team.name}` : ""}
              {xpNext && <div className="mt-1"><Bar value={r.xp} max={xpNext} color="#dc2626" /><div className="text-[10px] text-stone-500">{Math.max(0, xpNext - r.xp).toLocaleString("pt-BR")} XP para {rankName(r.rank + 1)} (missões), com o treino em 100%</div></div>}
              {r.rank === 0 && <div className="text-[10px] text-stone-500">Genin vira chunin no <Link href="/exame-interno/" className="underline">exame interno</Link>, todo dia, ou no <Link href="/exame/" className="underline">Exame Chunin</Link> geral.</div>}
              {r.rank === 1 && !r.is_kage && <div className="text-[10px] text-stone-500">Chunin vira jounin na <Link href="/jounin/" className="underline">Prova Jounin</Link>: a da vila, a cada 2 dias, ou a externa, a cada 3.</div>}
              {r.rank < 0 && <div className="mt-1"><Bar value={r.prep ?? 0} color="#34d399" /><div className="text-[11px] text-stone-400">Preparo na academia: {r.prep ?? 0}%. Quem decide a formatura é você, na aba <Link href="/academia/" className="text-emerald-300 underline">Academia</Link>.</div></div>}
              {r.rank >= 0 && <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={!!(r as Resident).defender} onChange={(e) => act("kv_set_defender", { p_id: r.id, p_on: e.target.checked }, e.target.checked ? `${r.name} vai defender a vila.` : `${r.name} saiu da defesa.`)} className="accent-sky-500" />
                <Icon name="shield" size={13} />Escalar na defesa da vila (fica em casa quando atacarem)</label>}
            </div>
          )}
          {(items.pergaminho || items.cristal_chakra || items.metal_meteoro) ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-stone-500">Treinar com item:</span>
              {items.pergaminho ? (["atk", "def", "chakra", "intel", "speed", "charisma"] as const).map((a) => (
                <button key={a} className="btn-ghost btn-sm" onClick={() => act("kv_use_item", { p_id: r.id, p_item: "pergaminho", p_attr: a }, `${r.name} estudou o pergaminho.`)}>Pergaminho +6 {ATTR_LABEL[a]}</button>
              )) : null}
              {items.cristal_chakra ? <button className="btn-ghost btn-sm" onClick={() => act("kv_use_item", { p_id: r.id, p_item: "cristal_chakra", p_attr: "chakra" }, "Chakra fortalecido.")}>Cristal +8 Chakra</button> : null}
              {items.metal_meteoro ? <button className="btn-ghost btn-sm" onClick={() => act("kv_use_item", { p_id: r.id, p_item: "metal_meteoro", p_attr: "atk" }, "Arma lendária forjada.")}>Meteoro +8 Ataque</button> : null}
            </div>
          ) : null}
          {(() => { const w = r.medic ? "medico_ninja" : r.role === "civil" ? r.job : null; if (!w) return null; const n = workNext(r as Resident, w), l = workLevel(r as Resident, w); return (
            <div className="rounded-lg border border-amber-900/60 bg-amber-950/20 p-2.5"><div className="flex items-center justify-between text-xs"><b className="text-amber-200">{FN_LABEL[w as Fn]} nível {l}</b><span className="text-emerald-300">+{Math.round(workBonus(r as Resident, w) * 100)}% de rendimento</span></div><div className="mt-1.5"><Bar value={n ? n.pct : 100} color="#fbbf24" /></div>
              <div className="mt-1 text-[11px] text-stone-400">{n ? `Faltam ${n.left < 1 ? `${Math.ceil(n.left * 60)} min` : `${Math.ceil(n.left)} h`} de trabalho para o nível ${l + 1}. Se mudar de função, a experiência aqui fica guardada.` : `Mestre: nível ${WORK_MAX}, o máximo.`}</div></div>); })()}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {!r.is_kage && ["agricultor", "pescador", "lenhador", "mineiro", "coletor", "construtor", "policial", "escolta", "medico", "professor", "ferreiro", "comerciante"].filter((j) => s.defs.jobs[j]).map((j) => {
              const need = s.defs.jobs[j].need; const locked = need && !(s.buildings[need]?.level);
              return (
                <button key={j} disabled={!!locked} title={locked ? `Precisa de ${need}` : JOB_DESC[j]} onClick={() => setJob("civil", j)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-xs ${r.role === "civil" && r.job === j ? "border-red-500 bg-red-950/50" : "border-stone-700 hover:bg-stone-800"} disabled:opacity-35`}>
                  <div className="font-semibold">{JOB_LABEL[j]}</div>
                  <div className="text-[10px] text-stone-500">{locked ? `precisa de ${need}` : <>nota <b style={{ color: fitColor(fitness(r as Resident, j as Fn, s)) }}>{fitness(r as Resident, j as Fn, s)}</b>{workHours(r as Resident, j) >= 3 ? ` · nível ${workLevel(r as Resident, j)}` : ` · ${ATTR_LABEL[s.defs.jobs[j].attr]}`}</>}</div>
                </button>
              );
            })}
            <button onClick={() => setJob("ninja", null)} className={`rounded-lg border px-2 py-1.5 text-left text-xs ${r.role === "ninja" ? "border-red-500 bg-red-950/50" : "border-stone-700 hover:bg-stone-800"}`}>
              <div className="font-semibold">Ninja</div><div className="text-[10px] text-stone-500">{r.rank < 0 ? "entra na academia" : "missões e ryō"}</div>
            </button>
          </div>
          {live && canDismiss(live, now) && <button className="btn-ghost btn-sm" onClick={() => setLeave(true)}>Tirar da função de ninja</button>}
          {leave && <DismissNinjas ids={[r.id]} onClose={() => setLeave(false)} onDone={() => setLeave(false)} />}
          {age(r) >= 30 && !r.char_id && !(r.role === "ninja" && r.rank < 0) && <p className="text-[11px] text-stone-500">{r.role === "ninja" ? "Com 30 anos ou mais, para dar outra tarefa tire antes a função de ninja. Depois não dá para voltar." : "Com 30 anos ou mais, não dá mais para virar ninja."}</p>}
          {!r.is_kage && !s.residents.some((x) => x.is_kage && x.status === "morador") && (
            <button className="btn mt-1 w-full" onClick={() => { if (confirm(`${r.name} assume como seu novo Kage? A escolha é definitiva.`)) act("kv_set_kage", { p_id: r.id }, `${r.name} é o novo Kage.`); }}>
              <Icon name="crown" size={15} />Nomear sucessor
            </button>
          )}
        </div>
      )}

      {r.status === "morador" && !adult && age(r) >= 12 && (
        <div className="mt-4 border-t border-stone-800 pt-3 text-sm">
          {r.role === "ninja" ? <p className="text-stone-300">{rankName(r.rank)}{r.rank < 0 ? ` · preparo ${r.prep ?? 0}%` : ` · ${r.xp} XP`} · <Link href="/academia/" className="text-emerald-300 underline">ver na Academia</Link></p>
            : <button className="btn-ghost btn-sm" onClick={() => setJob("ninja", null)}><Icon name="academia" size={15} />Matricular na academia ninja</button>}
        </div>
      )}
      </>}
    </Modal>
  );
}
