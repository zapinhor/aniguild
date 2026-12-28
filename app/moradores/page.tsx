"use client";
import { useEffect, useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Treino, TreinoSannin } from "@/components/Evolucao";
import { ClanTag, RetratoGrande, SpecTag, TierTag, Bar } from "@/components/ui";
import { useSearch } from "@/components/Finder";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { GeneTag } from "@/components/Genes";
import { PoderTag } from "@/components/Poderes";
import { portoes } from "@/lib/poderes";
import { genePct } from "@/lib/genes";
import { FAIXAS, FiltroTreino, PATENTS, hasPatent, naFaixa, treinoDe } from "@/components/Treinos";
import { AutoJobs, DismissNinjas, canDismiss, weakest } from "@/components/Jobs";
import { FN_LABEL, FN_LIST, FN_WHY, bestFns, canDo, doing, fitColor, fitness, workLevel, worksAs, type Fn } from "@/lib/work";
import { MoodFace } from "@/components/Mood";
import { emotionOf, liveMood } from "@/lib/mood";
import { JOB_LABEL, age, daysTo, happyColor, inDays, nextRank, roleLabel, sageOf, statusOf, trainOf, until, type Resident } from "@/lib/kv";
import { Ficha } from "@/components/Ficha";
import { BotaoFav } from "@/components/Favoritos";
import { QuemFica } from "@/components/Temporada";
import { isFav } from "@/lib/fotos";

type Grupo = "todos" | "favoritos" | "ninjas" | "estudantes" | "civis" | "desocupados" | "criancas" | "anime" | "solteiros" | "tristes" | "olho" | "poder" | "dote";
const GRUPOS: { k: Grupo; label: string; icon: string; is: (r: Resident, h: number) => boolean; aviso?: boolean }[] = [
  { k: "todos", label: "Todos", icon: "pop", is: () => true },
  { k: "favoritos", label: "Favoritos", icon: "heart", is: (r) => isFav(r) },
  { k: "ninjas", label: "Ninjas", icon: "sword", is: (r) => r.role === "ninja" && r.rank >= 0 },
  { k: "estudantes", label: "Estudantes", icon: "academia", is: (r) => r.role === "ninja" && r.rank < 0 },
  { k: "civis", label: "Civis", icon: "martelo", is: (r) => age(r) >= 16 && r.role === "civil" },
  { k: "desocupados", label: "Sem trabalho", icon: "clock", is: (r) => age(r) >= 16 && r.role === "civil" && !r.job, aviso: true },
  { k: "criancas", label: "Crianças", icon: "baby", is: (r) => age(r) < 16 && r.role !== "ninja" },
  { k: "tristes", label: "Infelizes", icon: "alert", is: (_r, h) => h < 40, aviso: true },
  { k: "solteiros", label: "Solteiros", icon: "casamentos", is: (r) => age(r) >= 16 && !r.spouse_id },
  { k: "anime", label: "Do anime", icon: "lendario", is: (r) => !!r.char_id },
  { k: "olho", label: "Sharingan", icon: "olho", is: (r) => !!r.olho && (r.olho.s > 0 || r.olho.b !== 0) },
  { k: "poder", label: "Selo ou portões", icon: "portao", is: (r) => (r.selo?.n ?? 0) > 0 || portoes(r) > 0 },
  { k: "dote", label: "Poder do clã", icon: "lendario", is: (r) => !!r.dote },
];
type Ordem = "poder" | "genes" | "hp" | "treino" | "idade" | "felicidade" | "nome";
const tempo = (x?: string | null) => (x ? new Date(x).getTime() : 0);

// cartão do morador: quem é, o que faz, como está e o próximo passo dele
function Cartao({ r, h, now, fn, onOpen }: { r: Resident; h: number; now: number; fn: Fn | ""; onOpen: () => void }) {
  const { state, act } = useGame(), s = state!, clan = s.clans.find((c) => c.id === r.clan_id) ?? null, e = emotionOf(r, h, now), adulto = age(r) >= 16, civil = r.role === "civil";
  const time = s.teams.find((t) => t.leader_id === r.id || t.member_ids.includes(r.id)), tr = trainOf(s, r), sn = sageOf(s, r), st = statusOf(r, now), volta = r.land ? (tempo(r.injured_until) > now ? r.injured_until : null) : tempo(r.busy_until) > now ? r.busy_until : tempo(r.injured_until) > now ? r.injured_until : tempo(r.rest_until) > now ? r.rest_until ?? null : null;
  const d = doing(r), nota = d && canDo(r, d) ? fitness(r, d, s) : null, top = civil && adulto ? bestFns(r, s, 1)[0] : null;
  // sugestão: só funções civis liberadas, e só quando rende bem mais
  const melhor = top?.fns.find((f) => f !== "ninja" && f !== "medico_ninja" && s.defs.jobs[f] && !(s.defs.jobs[f].need && !s.buildings[s.defs.jobs[f].need!]?.level)), troca = melhor && !r.is_kage && (!d || (!top!.fns.includes(d) && top!.score - (nota ?? 0) >= 15));
  return (
    <div data-morador={r.id} className={`flex h-full flex-col gap-2 rounded-xl border p-2.5 transition ${isFav(r) ? "border-rose-500/60 bg-rose-950/25 hover:border-rose-400" : "border-stone-800 bg-stone-900/60 hover:border-stone-600"} ${r.tier === 5 ? "kv-god-card" : ""}`}>
      <div className="flex items-center gap-1"><span className="mr-2 flex"><RetratoGrande r={r} clan={clan} size={46} ficha={onOpen} /></span><button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Abrir ficha de ${r.name}`}>
        <span className="min-w-0 flex-1 leading-tight"><span className="flex items-center gap-1.5"><b className={`truncate ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</b><TierTag r={r} />{r.jin && <span title="Jinchuuriki" className={r.jin.w ? "kv-pulse text-red-400" : "text-orange-300"}><Icon name="besta" size={13} /></span>}{!!r.raposa && <span title="Guarda uma parte de Kurama" className="text-orange-400"><Icon name="besta" size={13} /></span>}{r.defender && <span title="Escalado na defesa" className="text-sky-400"><Icon name="shield" size={12} /></span>}</span>
          <span className="block truncate text-xs text-stone-300">{roleLabel(r)}{civil && r.job ? ` nível ${workLevel(r, r.job)}` : ""} <span className="text-stone-500">· {Math.floor(age(r))} anos</span></span>
          <span className="mt-0.5 block"><ClanTag clan={clan} kekkei={r.kekkei} olho={r.olho} id={r.id} /> <PoderTag r={r} /> <GeneTag r={r} /></span></span>
        <span className="shrink-0 space-y-0.5 text-right text-xs tabular-nums"><span title="Poder" className="flex items-center justify-end gap-1 font-bold text-stone-200"><Icon name="sword" size={12} className="text-stone-500" />{r.power}</span><span title={`Felicidade: ${e.label}`} className="flex items-center justify-end gap-1" style={{ color: happyColor(h) }}><MoodFace e={e} size={16} />{Math.round(h)}%</span></span>
      </button><BotaoFav r={r} /></div>
      {(st || time || r.spec) && <div className="flex flex-wrap items-center gap-1.5 text-[11px]">{st && <span className="inline-flex items-center gap-1 rounded bg-amber-950/70 px-1.5 py-0.5 text-amber-200"><Icon name={st === "Ferido" ? "hospital" : "clock"} size={11} />{st}{volta ? ` · ${until(volta, now)}` : ""}</span>}{time && <span className="rounded bg-stone-800 px-1.5 py-0.5 text-stone-300">{time.leader_id === r.id ? "Lidera " : ""}{time.name}</span>}<SpecTag r={r} /></div>}
      <div className="mt-auto space-y-1.5 border-t border-stone-800 pt-2 text-[11px]">
        {fn && <div className="text-stone-400">Nota como {FN_LABEL[fn]}: <b style={{ color: fitColor(fitness(r, fn, s)) }}>{fitness(r, fn, s)}</b></div>}
        {tr ? <><Treino form={tr.form} rank={r.rank} /><div className="text-stone-500">{tr.form >= 100 ? <span className="text-emerald-300">Força máxima. Próximo passo: {nextRank(r.rank)}.</span> : <>100% em {inDays(tr.days)}{r.rank === 0 && !time ? <span className="text-amber-300"> · em equipe ganha mais força</span> : ""}</>}</div></>
          : r.role === "ninja" && r.rank < 0 ? <><div className="flex justify-between text-stone-400"><span>Preparo na academia</span><b className="text-stone-200">{r.prep ?? 0}%</b></div><Bar value={r.prep ?? 0} color="#34d399" /></>
          : r.is_kage ? <div className="text-stone-400">Comanda a vila. <Link href="/kage/" className="underline">Meu Kage</Link></div>
          : !adulto ? <div className="text-stone-400">{age(r) >= 12 ? "Já pode entrar na academia ninja." : `Pode entrar na academia em ${until(new Date(now + (daysTo(12) - daysTo(age(r))) * 86400000).toISOString(), now)}.`}</div>
          : <div className="flex items-center justify-between gap-2"><span className="text-stone-400">{d ? <>Rende <b style={{ color: fitColor(nota ?? 0) }}>{nota}</b> de 100 aqui{!troca && <span className="text-emerald-400"> · no lugar certo</span>}</> : <span className="text-amber-300">Sem trabalho</span>}</span>
              {troca && <button data-trocar className="btn-ghost btn-sm shrink-0 !px-2 !py-0.5 !text-[11px]" onClick={() => act("kv_assign", { p_id: r.id, p_role: "civil", p_job: melhor }, `${r.name} agora trabalha como ${JOB_LABEL[melhor!]}.`)}>{d ? "Trocar para" : "Colocar como"} {FN_LABEL[melhor!]} ({top!.score})</button>}</div>}
        {sn && <div><TreinoSannin t={sn} /><div className="mt-1 text-stone-500">{sn.form >= 100 ? <span className="text-emerald-300">Potencial máximo do Modo Sábio.</span> : `100% em ${inDays(sn.days)}`}</div></div>}
        {!adulto && age(r) >= 12 && civil && <button className="btn-ghost btn-sm w-full !py-0.5 !text-[11px]" onClick={() => act("kv_assign", { p_id: r.id, p_role: "ninja", p_job: null }, `${r.name} entrou na academia ninja.`)}>Matricular na academia</button>}
      </div>
    </div>);
}

export default function Moradores() {
  const { state } = useGame(), now = useNow(), s = state!;
  const [grupo, setGrupo] = useState<Grupo>("todos"), [pat, setPat] = useState(""), [faixa, setFaixa] = useState(""), [sort, setSort] = useState<Ordem>("poder"), [open, setOpen] = useState<number | null>(null);
  useEffect(() => { const q = new URLSearchParams(location.search), id = Number(q.get("id")); if (id) setOpen(id); const g = q.get("grupo"); if (g === "olho" || g === "dote") setGrupo(g); }, []);   // atalho de outras páginas: /moradores/?id=
  const [fn, setFn] = useState<Fn | "">(""), [place, setPlace] = useState(false), [cand, setCand] = useState(false), [filtros, setFiltros] = useState(false), [marcar, setMarcar] = useState(false);
  const [auto, setAuto] = useState(false), [sel, setSel] = useState<Set<number>>(new Set()), [out, setOut] = useState<number[] | null>(null);
  const mood = useMemo(() => liveMood(s, now), [s, now]), feliz = (r: Resident) => mood.happy.get(r.id) ?? r.happiness;
  const todos = useMemo(() => s.residents.filter((r) => r.status === "morador"), [s]);
  const list = useMemo(() => {
    let l = todos.filter((r) => GRUPOS.find((g) => g.k === grupo)!.is(r, mood.happy.get(r.id) ?? r.happiness));
    if (pat) l = l.filter((r) => hasPatent(r, pat));
    if (faixa) l = l.filter((r) => naFaixa(s, r, faixa));
    if (place) l = l.filter((r) => { const d = doing(r), b = bestFns(r, s, 1)[0]; return !!b && !r.is_kage && (!d || !b.fns.includes(d) && b.score - (canDo(r, d) ? fitness(r, d, s) : 0) >= 15); });
    if (fn) return l.filter((r) => worksAs(r, fn, s) || (cand && canDo(r, fn))).sort((a, b) => fitness(b, fn, s) - fitness(a, fn, s) || b.power - a.power);
    const k: Record<Ordem, (r: Resident) => number> = { idade: (r) => -r.age, poder: (r) => -r.power, genes: (r) => -(genePct(r) ?? 0), hp: (r) => -(r.hp ?? 0), treino: (r) => -(treinoDe(s, r)?.v ?? -1), felicidade: (r) => mood.happy.get(r.id) ?? r.happiness, nome: () => 0 };
    return [...l].sort((a, b) => (sort === "nome" ? a.name.localeCompare(b.name, "pt-BR") : k[sort](a) - k[sort](b)) || (b.is_kage ? 1 : 0) - (a.is_kage ? 1 : 0));
  }, [todos, s, grupo, pat, faixa, sort, fn, place, cand, mood]);
  const se = useSearch(list, s.clans, undefined, { min: 0, hint: "Pesquisar nome, clã ou linhagem…" }), [lim, setLim] = useState(24);
  useEffect(() => setLim(24), [se.q, grupo, pat, faixa, fn, sort, place]);
  const weak = useMemo(() => weakest(s.residents, s.teams, now), [s, now]);
  const limpa = () => { setPat(""); setFaixa(""); setFn(""); setPlace(false); setCand(false); setSel(new Set()); }, ativos = [pat && PATENTS.find((p) => p.k === pat)?.label, faixa && `treino ${FAIXAS.find((f) => f.k === faixa)?.label}`, fn && FN_LABEL[fn], place && "renderia mais em outra função"].filter(Boolean) as string[];
  const vagas = (s.buildings.casa?.level ?? 0) * (s.config.house_capacity ?? 12), media = Math.round(todos.reduce((a, r) => a + feliz(r), 0) / Math.max(1, todos.length)), parado = todos.filter((r) => GRUPOS.find((g) => g.k === "desocupados")!.is(r, 0)).length;

  return (
    <div>
      <h1 className="h1">Moradores</h1>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className={todos.length > vagas ? "text-red-300" : ""}>{todos.length}</b> de {vagas} vagas</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1">felicidade média <b style={{ color: happyColor(media) }}>{media}%</b></span>
        <button className="btn btn-sm ml-auto" onClick={() => setAuto(true)}>{parado ? `Dar trabalho (${parado} parado${parado > 1 ? "s" : ""})` : "Organizar trabalhos"}</button>
      </div>
      <QuemFica />
      <div className="mb-3 grid grid-cols-5 gap-1.5 lg:grid-cols-11" data-grupos>{GRUPOS.filter((g) => (g.k !== "olho" && g.k !== "dote") || todos.some((r) => g.is(r, 0))).map((g) => { const n = todos.filter((r) => g.is(r, feliz(r))).length, on = grupo === g.k; return (
        <button key={g.k} aria-pressed={on} onClick={() => { setGrupo(g.k); if (!["todos", "favoritos", "ninjas", "estudantes", "anime"].includes(g.k)) { setPat(""); setFaixa(""); } setSel(new Set()); }} className={`rounded-xl border px-0.5 py-2 text-center leading-tight ${on ? "border-red-500 bg-red-950/50" : g.aviso && n ? "border-amber-900 bg-amber-950/20 hover:border-amber-700" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"}`}>
          <span className="flex items-center justify-center gap-1.5"><Icon name={g.icon} size={14} className={g.aviso && n ? "text-amber-300" : "text-stone-500"} /><b className="tabular-nums">{n}</b></span><span className="block truncate text-[10px] tracking-tight text-stone-400 sm:text-[11px] sm:tracking-normal">{g.label}</span></button>); })}</div>
      <div className="mb-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5" data-patentes>
        <div className="flex flex-wrap items-start gap-2"><div className="min-w-0 flex-1 basis-full sm:basis-48 [&>div]:mb-0">{se.box}</div>
          <select aria-label="Ordenar" value={sort} disabled={!!fn} onChange={(e) => setSort(e.target.value as Ordem)} className="input !w-auto !py-2 text-sm disabled:opacity-40"><option value="poder">Mais fortes</option><option value="genes">Melhores genes</option><option value="hp">Mais HP</option><option value="treino">Mais treinados</option><option value="felicidade">Menos felizes</option><option value="idade">Mais velhos</option><option value="nome">Nome</option></select>
          <button aria-expanded={filtros} className={`chip !py-2.5 ${filtros || fn || place ? "chip-on" : ""}`} onClick={() => setFiltros(!filtros)}>Mais filtros{fn || place ? ` (${Number(!!fn) + Number(place)})` : ""}</button></div>
        <div className="mt-2"><FiltroTreino list={todos} pat={pat} faixa={faixa} onPat={(k) => { setPat(k); if (k && !["todos", "favoritos", "anime"].includes(grupo)) setGrupo("todos"); setSel(new Set()); }} onFaixa={(k) => { setFaixa(k); if (k) { setSort("treino"); if (!["todos", "favoritos", "ninjas", "estudantes", "anime"].includes(grupo)) setGrupo("todos"); } setSel(new Set()); }} /></div>
        {ativos.length > 0 && !filtros && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-stone-400">Mostrando só: {ativos.map((a) => <span key={a} className="chip chip-on">{a}</span>)}<button className="text-orange-300 underline" onClick={limpa}>limpar</button></div>}
        {filtros && <div className="mt-3 space-y-3 border-t border-stone-800 pt-3">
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
      {list.length === 0 && <p className="panel text-sm text-stone-500">{fn && !cand ? `Ninguém está como ${FN_LABEL[fn]} agora${grupo !== "todos" || pat || faixa || place ? " com esses filtros" : ""}.` : ativos.length ? "Ninguém com esses filtros." : grupo === "favoritos" ? "Você ainda não tem favoritos. Toque no coração de um morador: ele ganha um anel rosa em todas as telas e fica no topo das listas." : "Ninguém aqui."}{ativos.length > 0 && <button className="ml-2 text-orange-300 underline" onClick={limpa}>limpar filtros</button>}</p>}
      {auto && <AutoJobs onClose={() => setAuto(false)} />}
      {out && <DismissNinjas ids={out} onClose={() => setOut(null)} onDone={() => { setOut(null); setSel(new Set()); }} />}
      {open !== null && <Ficha id={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </div>
  );
}
