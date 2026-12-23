"use client";
import { useEffect, useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { rpc } from "@/lib/supabase";
import { Attrs, Avatar, ClanTag, Modal, ResidentRow, SpecTag, Traits, Bar } from "@/components/ui";
import { useSearch } from "@/components/Finder";
import { Icon } from "@/components/Icon";
import { RelicIcon } from "@/components/RelicIcon";
import { TIER, fxText, relicDef } from "@/lib/relics";
import Link from "next/link";
import { PurityTag } from "@/components/Clans";
import { AutoJobs, DismissNinjas, canDismiss, weakest } from "@/components/Jobs";
import { FamilyTree } from "@/components/FamilyTree";
import { Elements, JutsuList, type Kit } from "@/components/Jutsus";
import { FN_LABEL, FN_LIST, FN_WHY, WORK_MAX, bestFns, canDo, doing, fitColor, fitness, workBonus, workHours, workLevel, workNext, worksAs, type Fn } from "@/lib/work";
import { MoodFace } from "@/components/Mood";
import { emotionOf, liveMood, thoughtNow, thoughtsOf } from "@/lib/mood";
import { ATTR_LABEL, JOB_DESC, JOB_LABEL, age, daysTo, happyColor, TIERS, RANKS, rankName, roleLabel, statusOf, until, type Resident } from "@/lib/kv";

const FILTERS = [
  { k: "todos", label: "Todos" }, { k: "desocupados", label: "Desocupados" }, { k: "ninjas", label: "Ninjas" }, { k: "anime", label: "Do anime" },
  { k: "civis", label: "Civis" }, { k: "criancas", label: "Crianças" }, { k: "solteiros", label: "Solteiros" },
] as const;
// patente dos ninjas; quem é ANBU também aparece na patente dele. O Kage fica de fora, porque o cargo dele é outro
const PATENTS: { k: string; label: string; is: (r: Resident) => boolean }[] = [
  { k: "estudante", label: "Estudante", is: (r) => r.rank < 0 }, ...RANKS.map((label, i) => ({ k: "p" + i, label, is: (r: Resident) => r.rank === i })), { k: "anbu", label: "ANBU", is: (r) => !!r.anbu },
];
const hasPatent = (r: Resident, k: string) => r.status === "morador" && r.role === "ninja" && !r.is_kage && !!PATENTS.find((p) => p.k === k)?.is(r);

export default function Moradores() {
  const { state } = useGame();
  const now = useNow();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["k"]>("todos"), [pat, setPat] = useState("");
  const [sort, setSort] = useState<"idade" | "poder" | "felicidade" | "nome">("idade");
  const [open, setOpen] = useState<number | null>(null);
  const [fn, setFn] = useState<Fn | "">(""), [place, setPlace] = useState(false), [cand, setCand] = useState(false);
  const [auto, setAuto] = useState(false), [sel, setSel] = useState<Set<number>>(new Set()), [out, setOut] = useState<number[] | null>(null);
  const s = state!;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const mood = useMemo(() => liveMood(s, now), [s, now]);
  const list = useMemo(() => {
    let l = s.residents.filter((r) => r.status === "morador");
    if (filter === "desocupados") l = l.filter((r) => age(r) >= 16 && r.role === "civil" && !r.job);
    if (filter === "ninjas") l = l.filter((r) => (pat || age(r) >= 16) && r.role === "ninja");
    if (pat) l = l.filter((r) => hasPatent(r, pat));
    if (filter === "anime") l = l.filter((r) => r.char_id);
    if (filter === "civis") l = l.filter((r) => age(r) >= 16 && r.role === "civil");
    if (filter === "criancas") l = l.filter((r) => age(r) < 16);
    if (filter === "solteiros") l = l.filter((r) => age(r) >= 16 && !r.spouse_id);
    if (place) l = l.filter((r) => { const d = doing(r), b = bestFns(r, s, 1)[0]; return !!b && !r.is_kage && (!d || !b.fns.includes(d) && b.score - (canDo(r, d) ? fitness(r, d, s) : 0) >= 15); });
    if (fn) return l.filter((r) => worksAs(r, fn, s) || (cand && canDo(r, fn))).sort((a, b) => fitness(b, fn, s) - fitness(a, fn, s) || b.power - a.power);
    const k = { idade: (r: Resident) => -r.age, poder: (r: Resident) => -r.power, felicidade: (r: Resident) => r.happiness, nome: () => 0 }[sort];
    return [...l].sort((a, b) => (sort === "nome" ? a.name.localeCompare(b.name) : k(a) - k(b)) || (b.is_kage ? 1 : 0) - (a.is_kage ? 1 : 0));
  }, [s, filter, pat, sort, fn, place, cand]);

  const se = useSearch(list, s.clans, undefined, { min: 0, hint: "Pesquisar morador por nome, clã ou linhagem…" }), [lim, setLim] = useState(40);
  useEffect(() => setLim(40), [se.q, filter, pat, fn, sort, place]);
  const pats = useMemo(() => PATENTS.map((p) => ({ ...p, n: s.residents.filter((r) => hasPatent(r, p.k)).length })).filter((p) => p.n > 0 || p.k === pat), [s, pat]);
  const weak = useMemo(() => weakest(s.residents, s.teams, now), [s, now]);

  return (
    <div>
      <h1 className="h1">Moradores</h1>
      <p className="sub">Cada morador é único. Veja o que cada um está sentindo e pensando, dê trabalho aos civis e cuide da felicidade de todos.</p>
      {se.box}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => <button key={f.k} onClick={() => { setFilter(f.k); if (f.k === "civis" || f.k === "desocupados") setPat(""); setSel(new Set()); }} className={`chip ${filter === f.k ? "chip-on" : ""}`}>{f.label}</button>)}
        <select value={sort} disabled={!!fn} onChange={(e) => setSort(e.target.value as typeof sort)} className="ml-auto disabled:opacity-40 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-xs">
          <option value="idade">Mais velhos</option><option value="poder">Mais fortes</option><option value="felicidade">Menos felizes</option><option value="nome">Nome</option>
        </select>
      </div>
      {pats.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-1.5" data-patentes>
        <span className="text-xs text-stone-500">Patente:</span>
        {pats.map((p) => <button key={p.k} aria-pressed={pat === p.k} onClick={() => { setPat(pat === p.k ? "" : p.k); if (filter === "civis" || filter === "desocupados") setFilter("todos"); setSel(new Set()); }} className={`chip ${pat === p.k ? "chip-on" : ""}`}>{p.label} <b>{p.n}</b></button>)}
      </div>}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn btn-sm" onClick={() => setAuto(true)}>Atribuir funções automáticas</button>
        {filter === "ninjas" ? <><button className="btn-ghost btn-sm" disabled={weak.length === 0} onClick={() => setOut(weak.map((r) => r.id))}>Tirar os 10 mais fracos fora das equipes</button>
          {sel.size > 0 ? <><button className="btn btn-sm" onClick={() => setOut([...sel])}>Tirar da função ({sel.size})</button><button className="text-xs text-stone-400 underline" onClick={() => setSel(new Set())}>limpar</button></> : <span className="text-[11px] text-stone-500">{weak.length === 0 ? "todos os ninjas livres já estão em equipes; " : "quem lidera ou faz parte de equipe não entra; "}ou marque na lista quem deixa de ser ninja</span>}</>
          : <span className="text-[11px] text-stone-500">coloca cada civil onde ele rende mais; ninjas não mudam</span>}
      </div>
      <div className="mb-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs"><b className="text-stone-300">Funções</b><label className="flex items-center gap-1.5 text-stone-400"><input type="checkbox" checked={place} onChange={(e) => setPlace(e.target.checked)} className="accent-red-600" />só quem renderia bem mais em outra função</label></div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">{FN_LIST.map((f) => <button key={f} onClick={() => setFn(fn === f ? "" : f)} className={`chip shrink-0 ${fn === f ? "chip-on" : ""}`}>{FN_LABEL[f]}</button>)}</div>
        {fn && <label className="mt-1.5 flex w-fit items-center gap-1.5 text-xs text-stone-400"><input type="checkbox" checked={cand} onChange={(e) => setCand(e.target.checked)} className="accent-red-600" />mostrar também quem poderia assumir esta função</label>}
        <p className="mt-1.5 text-[11px] text-stone-500">{fn ? `${cand ? "Quem está na função e quem poderia assumir" : "Só quem está nesta função agora"}, do melhor para o pior em ${FN_LABEL[fn]}. A nota vem de ${FN_WHY[fn]}, dos traços e da experiência na função.` : "Escolha uma função para ver quem trabalha nela. Ao lado de cada morador aparecem as funções em que ele mais rende (nota de 0 a 100)."}</p>
      </div>
      <div className="max-h-[75vh] space-y-2 overflow-y-auto pr-1" data-tut="lista-moradores">
        {se.shown.slice(0, lim).map((r) => {
          const h = mood.happy.get(r.id) ?? r.happiness, e = emotionOf(r, h, now);
          const top = fn ? [{ fns: [fn] as Fn[], score: fitness(r, fn, s) }] : bestFns(r, s, 2), d = doing(r);
          const mark = filter === "ninjas" && canDismiss(r, now);
          return <div key={r.id} className={filter === "ninjas" ? "flex items-center gap-2" : ""}>{filter === "ninjas" && <input type="checkbox" aria-label={`Marcar ${r.name}`} disabled={!mark} checked={mark && sel.has(r.id)} onChange={() => setSel((x) => { const n = new Set(x); if (!n.delete(r.id)) n.add(r.id); return n; })} className="h-5 w-5 shrink-0 accent-red-600 disabled:opacity-20" />}<div className="min-w-0 flex-1"><ResidentRow r={{ ...r, happiness: h }} clan={clan(r.clan_id)} now={now} onClick={() => setOpen(r.id)} emotion={e} thought={thoughtNow(r, s, h, now)}
            extra={top.length > 0 ? <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]"><span className="text-stone-500">{fn ? "Nota:" : "Melhor em:"}</span>{top.map((b) => <span key={b.fns.join()} className="rounded-full border px-2 py-px" style={{ borderColor: fitColor(b.score) + "88" }}>{b.fns.map((f) => FN_LABEL[f]).join(" / ")} <b style={{ color: fitColor(b.score) }}>{b.score}</b></span>)}{!fn && d && top[0].fns.includes(d) && <span className="text-emerald-400">✓ no lugar certo</span>}</div> : undefined} /></div></div>;
        })}
        {se.shown.length > lim && <button className="btn-ghost btn-sm w-full" onClick={() => setLim(lim + 40)}>Mostrar mais ({se.shown.length - lim})</button>}
        {list.length === 0 && <p className="text-sm text-stone-500">{fn && !cand ? `Ninguém está como ${FN_LABEL[fn]} agora${filter !== "todos" || pat || place ? " com esses filtros" : ""}.` : pat ? "Ninguém com essa patente nesses filtros." : "Ninguém aqui."}</p>}
      </div>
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
  const xpNext = r.rank === 2 ? 5000 : null;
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
      {live?.gear && <div data-reliquias className="mt-3 rounded-lg border border-fuchsia-900/60 bg-fuchsia-950/10 p-2.5"><div className="mb-1.5 flex items-center justify-between text-xs"><b className="text-fuchsia-200">Relíquias</b><Link href="/reliquias/" className="text-stone-400 underline">trocar</Link></div>
        <div className="space-y-1.5">{live.gear.it.map((c) => { const d = relicDef(s, c); return d && <div key={c} className="flex items-center gap-2 text-xs"><RelicIcon code={c} d={d} size={34} /><span className="min-w-0"><b className="block truncate" style={{ color: TIER[d.tier].c }}>{d.name}{c === live.forbidden ? " · aprendido" : ""}</b><span className="text-emerald-300">{fxText(d).join(" · ")}</span></span></div>; })}</div></div>}
      {full?.kit && r.role === "ninja" && <div className="mt-3 space-y-2 rounded-lg border border-stone-800 bg-stone-950/60 p-2.5">
        <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-stone-400">Natureza do chakra</span><Elements list={full.kit.elements} /></div>
        <JutsuList list={full.kit.jutsus} /><p className="text-[10px] text-stone-500">★ {r.char_id ? "jutsus próprios do anime" : "jutsu do clã ou conquistado"}. São os golpes usados nas lutas ao vivo; toque para ouvir.{!r.char_id && r.rank < 2 && r.rank >= 0 ? " Novos jutsus vêm com a patente." : ""}</p></div>}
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
              {xpNext && <div className="mt-1"><Bar value={r.xp} max={xpNext} color="#dc2626" /><div className="text-[10px] text-stone-500">{Math.max(0, xpNext - r.xp)} XP para {rankName(r.rank + 1)} (missões)</div></div>}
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
