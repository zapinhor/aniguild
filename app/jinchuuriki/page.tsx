"use client";
// Jinchuuriki: escolher quem guarda a besta da vila e acompanhar como essa pessoa está.
import Link from "next/link";
import { useMemo, useState } from "react";
import { BeastArt, type BeastInfo } from "@/components/Beast";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Evolucao } from "@/components/JinEvolucao";
import { Avatar, Bar, Modal, NinjaPicker, TierTag } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { FOCOS, FORMAS, MARCOS, comBesta, fazendo, humorBesta, multiplicador, poderCom, type Foco } from "@/lib/jin";
import { ATTRS, ATTR_COLOR, ATTR_LABEL, ago, fmt, rankName, roleLabel, until, type Resident } from "@/lib/kv";
import { sfx } from "@/lib/sfx";
import { useServerClock } from "@/lib/useServerClock";

type Fit = { fit: number; c: number; p: number; k: number; u: number; n: number; f: number };
type Nota = { at: string; k: string; t: string; d?: { dead?: string[]; hurt?: number } };
type Host = { tails: number; resident_id: number; since: string; fit: number; control: number; bond: number; seal: number; stage: number; focus: Foco; warn_at: string | null; warn_until: string | null; sign: string | null; guard: number[]; seal_at: string | null; wins: number; losses: number;
  p0: number; hist: Nota[]; track: [number, number, number][]; fits: Fit; rates: { control: number; bond: number; seal: number; act: number; crisis: number; vigil: number; resist: number }; m: number; power: number; base: number; hp: number; hp0: number; cost: number; pass_risk: number; dp: number; bp: number; contain: number; moves: string[] };
type Fora = { tails: number; beast: string; color: string; village_id: string; village: string; stage: number; since: string; id: number; name: string; sex: "M" | "F"; image: string | null; look: Resident["look"]; clan_id: number | null; tier: number; rank: number; is_kage: boolean; age: number; power: number };
type Data = { now: string; me: string; beast: (BeastInfo & { host_until: string | null; bond0: number; bonus: number }) | null; jin: Host | null; world: Fora[] };

const ms = (x?: string | null) => (x ? new Date(x).getTime() : 0), pc = (n: number) => `${Math.round(n)}%`, dia = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1).replace(".", ",")} por dia`;
const corFit = (f: number) => (f >= 70 ? "#34d399" : f >= 45 ? "#fbbf24" : "#fb923c");
const PARTES: [keyof Fit, string, string][] = [["c", "Chakra", "de 40"], ["p", "Poder", "de 30"], ["k", "Carisma", "de 30"], ["u", "Sangue Uzumaki", ""], ["n", "Guardou esta besta no anime", ""], ["f", "Kage ou parente dele", ""]];
const partes = (f: Fit) => PARTES.filter(([k]) => "cpk".includes(k) || f[k] > 0).map(([k, l, de]) => ({ l, v: `${"cpk".includes(k) ? "" : "+"}${f[k]}${de ? ` ${de}` : ""}` }));

export default function Jinchuuriki() {
  const { state } = useGame(), now = useNow(), s = state!;
  const { data, reload } = useRpc<Data>("kv_jin"), clock = useServerClock(data?.now, now);
  if (!data) return <div><h1 className="h1">Jinchuuriki</h1><p className="text-stone-500">Carregando…</p></div>;
  const r = data.jin ? s.residents.find((x) => x.id === data.jin!.resident_id) : null;
  return (
    <div className="space-y-4">
      <div><h1 className="h1">Jinchuuriki</h1><p className="sub !mb-0">O ninja que guarda no corpo a besta com cauda da vila. Ele continua sendo um morador comum, com a função de sempre, mas precisa aprender a controlar a besta.</p></div>
      {!data.beast ? <SemBesta /> : data.jin && r ? <Painel d={data} j={data.jin} r={r} clock={clock} now={now} reload={reload} /> : <Escolher b={data.beast} clock={clock} reload={reload} />}
      <Formas atual={data.jin?.stage} />
      <Mundo l={data.world} />
    </div>
  );
}

function SemBesta() {
  return <section className="panel"><h2 className="font-bold">Sua vila ainda não guarda uma besta</h2>
    <p className="mt-1 text-sm text-stone-300">Há dois caminhos: vencer o evento em que uma besta aparece ou comprar em leilão o direito de caçar uma. Depois disso, você escolhe um ninja, genérico ou do anime, para guardar a besta.</p>
    <div className="mt-3 flex flex-wrap gap-2"><Link href="/bestas/" className="btn">Ver bestas e eventos</Link><Link href="/leilao/" className="btn-ghost">Casa de leilões</Link></div></section>;
}

function Formas({ atual }: { atual?: number }) {
  return <section className="panel"><h2 className="mb-2 font-bold">As cinco formas</h2><ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{FORMAS.map((f, i) => { const on = !!atual && i < atual; return (
    <li key={f.nome} aria-current={atual === i + 1 ? "step" : undefined} className={`rounded-lg border p-2.5 text-xs ${atual === i + 1 ? "border-orange-500 bg-orange-950/40" : "border-stone-800 bg-stone-950/60"}`}>
      <b className={`block text-sm ${on ? "text-orange-200" : "text-stone-300"}`}>{i + 1}. {f.nome}</b><span className="text-stone-400">{f.desc}</span><span className="mt-1 block text-stone-500">{atual === i + 1 ? "forma atual" : on ? "alcançada" : f.de}</span></li>); })}</ol></section>;
}

function Mundo({ l }: { l: Fora[] }) {
  const { state } = useGame(), s = state!;
  return <section className="panel"><h2 className="mb-2 font-bold">Jinchuurikis de outras vilas</h2>{!l.length ? <p className="text-sm text-stone-500">Nenhum por enquanto.</p> :
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{l.map((x) => <div key={x.tails} className="flex items-center gap-3 rounded-lg border bg-stone-950/60 p-2" style={{ borderColor: x.color + "88" }}><Avatar r={{ ...x, role: "ninja" }} clan={s.clans.find((c) => c.id === x.clan_id)} size={42} />
      <div className="min-w-0 text-xs"><b className="block truncate text-sm">{x.name}</b><span className="block truncate text-amber-200">{x.village}</span><span className="text-stone-400">{x.beast} · {FORMAS[x.stage - 1].nome} · poder {fmt(x.power)}</span></div></div>)}</div>}</section>;
}

/* ===== escolha ===== */
function useCompativeis() {
  const { state } = useGame(), s = state!, { data } = useRpc<(Fit & { id: number; why?: string })[]>("kv_jin_fits");
  return useMemo(() => data && data.map((q) => ({ ...q, r: s.residents.find((x) => x.id === q.id && x.status === "morador")! })).filter((q) => q.r).sort((a, b) => Number(!!a.why) - Number(!!b.why) || b.fit - a.fit || b.r.power - a.r.power), [data, s.residents]);
}
type Cand = NonNullable<ReturnType<typeof useCompativeis>>[number];
function Lista({ sel, onSel, tails }: { sel: Cand | null; onSel: (c: Cand) => void; tails: number }) {
  const { state } = useGame(), s = state!, l = useCompativeis(), f = useSearch(l ?? [], s.clans, (q) => q.r), clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  if (!l) return <p className="text-sm text-stone-500">Vendo quem é compatível…</p>;
  if (!l.length) return <p className="text-sm text-stone-400">Nenhum ninja formado na vila. Forme estudantes na <Link href="/academia/" className="underline">Academia</Link>.</p>;
  return <>{f.box}<div className="max-h-[52vh] space-y-1.5 overflow-y-auto overscroll-contain pr-1" data-candidatos>{f.shown.map((q) => { const on = sel?.id === q.id; return (
    <button key={q.id} disabled={!!q.why} aria-pressed={on} onClick={() => onSel(q)} className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left disabled:opacity-45 ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"}`}>
      <Avatar r={q.r} clan={clan(q.r.clan_id)} size={38} /><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5"><b className="truncate text-sm">{q.r.name}</b><TierTag r={q.r} /></span>
        <span className="block text-[11px] text-stone-400">{q.why ? <span className="text-orange-300">{q.why}</span> : <>{roleLabel(q.r)} · poder {fmt(q.r.power)} → <b className="text-emerald-300">{fmt(poderCom(q.r, q.r.power, multiplicador(0, 0, q.fit, tails)))}</b> no começo</>}</span></span>
      <span className="shrink-0 text-right"><b className="block text-lg leading-none tabular-nums" style={{ color: corFit(q.fit) }}>{q.fit}</b><span className="text-[10px] text-stone-500">de 100</span></span></button>); })}</div></>;
}
function Previa({ q, tails, name }: { q: Cand; tails: number; name: string }) {
  const m0 = multiplicador(0, 0, q.fit, tails), m1 = multiplicador(100, 100, q.fit, tails);
  return <div className="rounded-xl border border-stone-700 bg-stone-950 p-3 text-sm"><b>{q.r.name} com {name}</b>
    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">{partes(q).map((x) => <div key={x.l} className="flex justify-between gap-2"><span className="text-stone-400">{x.l}</span><b className="tabular-nums">{x.v}</b></div>)}</div>
    <p className="mt-2 text-xs text-stone-400">Todos os atributos começam com <b className="text-emerald-300">+{Math.round(100 * m0)}%</b> e podem chegar a <b className="text-emerald-300">+{Math.round(100 * m1)}%</b> com controle e amizade completos. O chakra sobe uma vez e meia isso.</p>
    {q.r.is_kage && <p className="mt-2 text-xs text-orange-300">Seu Kage não morre se a besta for retirada, mas uma crise o tira de ação por um dia.</p>}</div>;
}
function Escolher({ b, clock, reload }: { b: NonNullable<Data["beast"]>; clock: number; reload: () => void }) {
  const { act } = useGame(), [sel, setSel] = useState<Cand | null>(null), [busy, setBusy] = useState(false);
  const selar = async () => { if (!sel) return; setBusy(true); const x = await act("kv_jin_choose", { p_id: sel.id }, `${b.name} foi selada em ${sel.r.name}.`); setBusy(false); if (x !== null) { sfx.sage(); reload(); } };
  return <section className="panel" style={{ borderColor: b.color, background: `radial-gradient(circle at 12% 0%, ${b.color}26, transparent 45%), #0c0a09` }}>
    <div className="flex flex-wrap items-start gap-4"><BeastArt b={b} className="h-36 w-24 shrink-0" /><div className="min-w-0 flex-1 basis-56"><h2 className="font-ninja text-xl">Quem vai guardar {b.name}?</h2>
      <p className="mt-1 text-sm text-stone-300">O selo provisório dura mais <b className="text-amber-300">{until(b.host_until, clock)}</b>. Se você não escolher até lá, o conselho sela a besta no ninja mais compatível.</p>
      <p className="mt-1 text-xs text-stone-400">Compatibilidade alta significa aprender mais rápido, ficar mais forte e correr menos risco. Ela vem do chakra, do poder e do carisma.{b.bond0 > 0 && ` A besta ainda lembra de quem a guardou: a amizade começa em ${pc(b.bond0)}.`}</p></div></div>
    <div className="mt-4 grid gap-3 lg:grid-cols-[1.2fr_1fr]"><div><Lista sel={sel} onSel={setSel} tails={b.tails} /></div>
      <div className="space-y-3">{sel ? <Previa q={sel} tails={b.tails} name={b.name} /> : <p className="rounded-xl border border-dashed border-stone-700 p-3 text-sm text-stone-400">Toque em um ninja para ver como ele fica com a besta.</p>}
        <button className="btn w-full" disabled={!sel || busy} onClick={selar}>{sel ? `Selar ${b.name} em ${sel.r.name}` : "Escolha um ninja"}</button>
        <Libertar b={b} reload={reload} /></div></div>
  </section>;
}
function Libertar({ b, reload, off }: { b: { name: string }; reload: () => void; off?: boolean }) {
  const { act } = useGame();
  return <button className="btn-ghost btn-sm w-full" disabled={off} onClick={async () => { if (confirm(`Libertar ${b.name}? A vila perde a besta, e ela volta a ficar à solta.`)) { await act("kv_jin_release", {}, `${b.name} foi libertada.`); reload(); } }}>Libertar {b.name}</button>;
}

/* ===== acompanhamento ===== */
function Medidor({ l, v, d, cor, t }: { l: string; v: number; d: number; cor: string; t: string }) {
  return <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-3"><div className="flex items-baseline justify-between"><span className="text-sm text-stone-300">{l}</span><b className="text-xl tabular-nums">{pc(v)}</b></div><Bar value={v} color={cor} />
    <div className="mt-1.5 text-[11px] text-stone-400">{v >= 100 && d >= 0 ? "no máximo" : d === 0 ? "estável" : <span className={d > 0 ? "text-emerald-300" : "text-orange-300"}>{dia(d)}</span>} · {t}</div></div>;
}
function Painel({ d, j, r, clock, now, reload }: { d: Data; j: Host; r: Resident; clock: number; now: number; reload: () => void }) {
  const { state, act } = useGame(), s = state!, b = d.beast!, [passar, setPassar] = useState(false), [tudo, setTudo] = useState(false);
  const time = s.teams.find((t) => t.leader_id === r.id || t.member_ids.includes(r.id)), prox = j.stage < 5 ? FORMAS[j.stage] : null, alvo = MARCOS[j.stage] ?? 100, de = MARCOS[j.stage - 1], ele = r.sex === "F" ? "ela" : "ele", raging = ms(b.unleashed_until) > clock, resting = ms(b.ready_at) > clock, espera = ms(j.since) + 3 * 86400000;
  const hist = tudo ? j.hist : j.hist.slice(0, 6);
  return <>
    {j.warn_until && <Perigo b={b} j={j} r={r} clock={clock} now={now} reload={reload} />}
    <section className="panel" style={{ borderColor: b.color + "aa", background: `radial-gradient(circle at 85% 0%, ${b.color}2e, transparent 50%), #0c0a09` }}>
      <div className="flex flex-wrap items-center gap-4"><Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={76} />
        <div className="min-w-0 flex-1 basis-52"><b className="font-ninja text-xl font-normal">{r.name}</b><div className="text-sm text-orange-200">{FORMAS[j.stage - 1].nome} de {b.name}</div><div className="text-xs text-stone-400">guarda a besta {clock - ms(j.since) < 60000 ? "desde agora" : ago(j.since, clock)} · compatibilidade <b style={{ color: corFit(j.fits.fit) }}>{j.fits.fit}</b> de 100</div></div>
        <BeastArt b={b} className="h-28 w-20 shrink-0" hurt={!!j.warn_until || raging} /></div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3" data-medidores>
        <Medidor l="Controle da besta" v={j.control} d={j.rates.control} cor="#fb923c" t={j.control >= 100 ? "domínio completo" : `quanto maior, mais forte ${ele} fica`} />
        <Medidor l="Amizade" v={j.bond} d={j.rates.bond} cor="#34d399" t={`${b.name} ${humorBesta(j.bond)}`} />
        <Medidor l="Selo" v={j.seal} d={j.rates.seal} cor="#38bdf8" t={j.stage === 5 ? "a besta não força mais" : j.seal < 35 ? "fraco: reforce logo" : "é o que segura a besta"} /></div>
      <div className="mt-3 rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-sm">{prox ? <><div className="flex justify-between gap-3"><span className="text-stone-300">Próxima forma: <b>{prox.nome}</b></span><span className="text-xs text-stone-400">{prox.de}</span></div><Bar value={j.control - de} max={alvo - de} color="#fb923c" />
        {j.stage === 4 && <div className="mt-1 text-xs text-stone-400">Amizade: {pc(j.bond)} de 60%.</div>}</> : <span className="text-emerald-300">Forma completa. {r.name} e {b.name} lutam como um só, e não há mais risco de crise.</span>}</div>
    </section>

    <div className="grid gap-4 lg:grid-cols-2">
      <section className="panel" data-aumento><h2 className="mb-2 font-bold">O que aumentou</h2>
        <table className="w-full text-sm"><thead><tr className="text-left text-[11px] text-stone-500"><th className="font-normal">Atributo</th><th className="text-right font-normal">sem a besta</th><th className="text-right font-normal">agora</th><th className="text-right font-normal">ganho</th></tr></thead><tbody className="tabular-nums">
          {[{ k: "Poder", a: j.base, b: j.power, c: "#e7e5e4" }, { k: "HP", a: j.hp0, b: j.hp, c: "#f87171" }, ...ATTRS.map((a) => ({ k: ATTR_LABEL[a], a: r[a], b: comBesta(r[a], j.m, a), c: ATTR_COLOR[a] }))].map((x) => <tr key={x.k} className="border-t border-stone-800"><td className="py-1.5"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: x.c }} />{x.k}</td><td className="text-right text-stone-400">{fmt(x.a)}</td><td className="text-right font-bold">{fmt(x.b)}</td><td className="text-right text-emerald-300">+{Math.round(100 * (x.b / Math.max(1, x.a) - 1))}%</td></tr>)}</tbody></table>
        <p className="mt-2 text-xs text-stone-500">Vale em tudo: missões, exames, guerras, aulas, hospital e trabalho. Os filhos não herdam esse aumento.</p>
        <h3 className="mb-1.5 mt-3 text-sm font-bold">Golpes da besta</h3><div className="flex flex-wrap gap-1.5">{j.moves.map((m, i) => <span key={m} className={`rounded-lg border px-2 py-1 text-xs ${i < j.stage ? "border-orange-700 bg-orange-950/40 text-orange-100" : "border-stone-800 text-stone-500"}`}>{m}{i >= j.stage && ` · ${i + 1}ª forma`}</span>)}</div></section>

      <div className="space-y-4">
        <section className="panel" data-agora><h2 className="mb-2 font-bold">O que está fazendo</h2><p className="text-sm text-stone-200">{fazendo(s, r, now)}{ms(r.busy_until) > now ? ` · volta em ${until(r.busy_until, now)}` : ms(r.injured_until) > now ? ` · até ${until(r.injured_until, now)}` : ""}</p>
          <p className="mt-1 text-xs text-stone-400">{[r.is_kage ? "Kage da vila" : r.medic ? "Ninja médico" : rankName(r.rank), time && `${time.leader_id === r.id ? "lidera" : "faz parte de"} ${time.name}`, r.defender && `${r.sex === "F" ? "escalada" : "escalado"} na defesa`].filter(Boolean).join(" · ")}. {j.rates.act > 1 ? `Em ação ${ele} aprende 25% mais rápido.` : j.rates.act < 1 ? `${r.sex === "F" ? "Ferida" : "Ferido"}, ${ele} aprende pela metade.` : "Missões aceleram o controle em 25%."}</p>
          <Link href={`/moradores/?id=${r.id}`} className="mt-2 inline-block text-xs underline">Abrir a ficha</Link></section>
        <section className="panel"><h2 className="mb-1 font-bold">Treino com a besta</h2><p className="mb-2 text-xs text-stone-400">Não ocupa o ninja nem custa nada. Troque quando quiser.</p><div role="radiogroup" className="grid gap-1.5 sm:grid-cols-2">{FOCOS.map((f) => <button key={f.k} role="radio" aria-checked={j.focus === f.k} disabled={j.stage === 5 && f.k === "selo"} onClick={async () => { if (f.k !== j.focus) { await act("kv_jin_focus", { p_focus: f.k }, `Treino: ${f.nome.toLowerCase()}.`); reload(); } }} className={`rounded-lg border p-2 text-left text-xs disabled:opacity-40 ${j.focus === f.k ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"}`}><b className="block text-sm">{f.nome}</b><span className="text-stone-400">{f.desc}</span></button>)}</div></section>
        <section className="panel"><h2 className="mb-2 font-bold">Força para a vila</h2><p className="text-sm text-stone-300">Ataque e defesa <b className="text-emerald-300">+{b.bonus}%</b>{raging ? ` por mais ${until(b.unleashed_until, clock)}` : ". O bônus cresce com o controle"}.</p><p className="mt-1 text-xs text-stone-400">Com 50% de controle dá para soltar o poder da besta: +{50 + 5 * b.tails}% por 2 horas. Custa 15% do selo e um pouco da amizade.</p>
        <button className="btn mt-3 w-full" disabled={j.control < 50 || resting || !!j.warn_until} onClick={async () => { if (confirm(`Soltar o poder de ${b.name} por 2 horas?`)) { await act("kv_beast_unleash", {}, `${r.name} soltou o poder de ${b.name}!`); reload(); } }}>{raging ? "Poder solto agora" : j.control < 50 ? `Falta controle: ${pc(j.control)} de 50%` : resting ? `Descansa ${until(b.ready_at, clock)}` : `Soltar o poder de ${b.name}`}</button></section>
      </div>
    </div>

      {!j.warn_until && <section className="panel" data-risco><h2 className="mb-2 font-bold">Risco de a besta se soltar</h2>{j.stage === 5 ? <p className="text-sm text-emerald-300">Nenhum. {b.name} já não quer sair.</p> : <>
        <dl className="grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-lg bg-stone-950 p-2"><dd className="text-lg font-bold">{pc(100 * j.rates.crisis)}</dd><dt className="text-stone-400">de ter um sinal de perigo por dia</dt></div><div className="rounded-lg bg-stone-950 p-2"><dd className="text-lg font-bold">{pc(j.rates.resist)}</dd><dt className="text-stone-400">de {r.name.split(" ")[0]} segurar a besta</dt></div><div className="rounded-lg bg-stone-950 p-2"><dd className="text-lg font-bold">{pc(j.contain)}</dd><dt className="text-stone-400">de a vila conter, se {ele} falhar</dt></div></dl>
        <p className="mt-2 text-xs text-stone-400">O sinal chega 12 horas antes. Se ninguém segurar, a besta ataca a vila: há mortes, feridos e perda de recursos.</p></>}
        {j.stage < 5 && <Reforcar j={j} clock={clock} reload={reload} />}</section>}

    <section className="panel"><h2 className="mb-2 font-bold">Evolução</h2><Evolucao track={j.track} agora={[Math.floor(clock / 1000), j.control, j.power]} /></section>
    <section className="panel" data-historia><h2 className="mb-2 font-bold">História</h2><p className="mb-2 text-xs text-stone-400">Segurou a besta {j.wins} {j.wins === 1 ? "vez" : "vezes"} e perdeu o controle {j.losses}.</p><ul className="space-y-1.5 text-sm">{hist.map((h, i) => <li key={h.at + i} className="flex gap-3 border-b border-stone-800 pb-1.5 last:border-0"><span className="w-20 shrink-0 text-xs text-stone-500">{ago(h.at, clock)}</span><span className={h.k === "furia" ? "text-red-300" : h.k === "sinal" ? "text-amber-200" : h.k === "forma" || h.k === "venceu" ? "text-emerald-300" : "text-stone-300"}>{h.t}</span></li>)}</ul>
      {j.hist.length > 6 && <button className="mt-2 text-xs underline" onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar menos" : `Mostrar tudo (${j.hist.length})`}</button>}</section>
    <section className="panel"><h2 className="font-bold">Trocar de jinchuuriki</h2><p className="mt-1 text-sm text-stone-300">Retirar a besta é perigoso: {r.name} tem <b className={j.pass_risk ? "text-red-300" : "text-emerald-300"}>{j.pass_risk}%</b> de chance de morrer e fica 48 horas {r.sex === "F" ? "ferida" : "ferido"} se sobreviver. A besta guarda metade da amizade, mas o controle recomeça do zero.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2"><button className="btn-ghost btn-sm" disabled={!!j.warn_until || espera > clock || ms(r.busy_until) > now} onClick={() => setPassar(true)}>{j.warn_until ? "Espere o perigo passar" : espera > clock ? `Disponível em ${until(new Date(espera).toISOString(), clock)}` : ms(r.busy_until) > now ? `Espere ${ele} voltar` : `Passar ${b.name} para outro ninja`}</button><Libertar b={b} reload={reload} off={!!j.warn_until} /></div></section>
    {passar && <Passar b={b} j={j} r={r} onClose={() => setPassar(false)} reload={reload} />}
  </>;
}
function Reforcar({ j, clock, reload }: { j: Host; clock: number; reload: () => void }) {
  const { state, act } = useGame(), ryo = state!.village.ryo, livre = ms(j.seal_at) + 12 * 3600000, novo = !!j.warn_at && ms(j.seal_at) < ms(j.warn_at), espera = !novo && livre > clock;
  return <button className="btn-ghost btn-sm mt-3 w-full" disabled={espera || j.seal >= 100 || ryo < j.cost} onClick={async () => { await act("kv_jin_seal", {}, "Selo reforçado."); reload(); }}>{j.seal >= 100 ? "O selo está inteiro" : espera ? `Novo reforço em ${until(new Date(livre).toISOString(), clock)}` : `Reforçar o selo · ${fmt(j.cost)} ryō`}</button>;
}
function Perigo({ b, j, r, clock, now, reload }: { b: BeastInfo; j: Host; r: Resident; clock: number; now: number; reload: () => void }) {
  const { state, act } = useGame(), s = state!, [abrir, setAbrir] = useState(false), [ids, setIds] = useState<number[]>([]), fora = ms(r.busy_until) > now, guarda = s.residents.filter((x) => j.guard.includes(x.id));
  const total = Math.round(j.rates.resist + (100 - j.rates.resist) * j.contain / 100);
  return <section data-perigo role="alert" className="panel border-red-700 bg-red-950/40"><div className="flex flex-wrap items-center gap-3"><Icon name="besta" size={30} className="kv-pulse text-red-300" /><div className="min-w-0 flex-1 basis-56"><h2 className="font-bold text-red-100">{r.name} {j.sign}</h2><p className="text-sm text-stone-200">{ms(j.warn_until) > clock ? <>{b.name} tenta tomar o corpo em <b className="text-amber-300">{until(j.warn_until, clock)}</b>.</> : <>{b.name} está pronta para sair{fora ? `. Vai acontecer quando ${r.name} voltar` : ""}.</>}</p></div></div>
    <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-lg bg-stone-950/70 p-2"><dd className="text-lg font-bold">{pc(j.rates.resist)}</dd><dt className="text-stone-400">{r.name.split(" ")[0]} segura a besta</dt></div><div className="rounded-lg bg-stone-950/70 p-2"><dd className="text-lg font-bold">{pc(j.contain)}</dd><dt className="text-stone-400">a vila contém, se falhar</dt></div><div className="rounded-lg bg-stone-950/70 p-2"><dd className="text-lg font-bold">{pc(100 - total)}</dd><dt className="text-stone-400">a besta devasta a vila</dt></div></dl>
    <div className="mt-3 grid gap-2 sm:grid-cols-3"><Reforcar j={j} clock={clock} reload={reload} />
      <button className="btn-ghost btn-sm sm:mt-3" disabled={!!j.guard.length || ms(j.warn_until) <= clock} onClick={() => setAbrir(true)}>{j.guard.length ? `Vigília: +${j.rates.vigil}%` : "Chamar vigília"}</button>
      <button className="btn btn-sm sm:mt-3" disabled={fora} onClick={async () => { if (confirm(`Enfrentar ${b.name} agora, sem esperar o prazo?`)) { const x = await act<Nota>("kv_jin_face"); if (x) (x.k === "venceu" ? sfx.win : sfx.gong)(); reload(); } }}>Enfrentar agora</button></div>
    <p className="mt-2 text-xs text-stone-400">{guarda.length ? `De vigília: ${guarda.map((x) => x.name).join(", ")}.` : <>A vigília tem até 3 ninjas ao lado {r.sex === "F" ? "dela" : "dele"} até a hora marcada; quanto mais fortes, mais ajudam.</>} Defesa da vila {fmt(j.dp)} contra {fmt(j.bp)} da besta. Até passar, {r.name} não sai da vila.</p>
    {abrir && <Modal open onClose={() => setAbrir(false)} title="Quem fica de vigília?"><NinjaPicker s={s} now={now} value={ids} onChange={setIds} max={3} minAge={16} noTeams filter={(x) => x.id !== r.id} /><button className="btn sticky bottom-0 mt-3 w-full" disabled={!ids.length} onClick={async () => { const x = await act("kv_jin_guard", { p_ids: ids }, "Vigília montada."); if (x !== null) { setAbrir(false); reload(); } }}>Montar a vigília</button></Modal>}
  </section>;
}
function Passar({ b, j, r, onClose, reload }: { b: BeastInfo; j: Host; r: Resident; onClose: () => void; reload: () => void }) {
  const { act } = useGame(), [sel, setSel] = useState<Cand | null>(null), [busy, setBusy] = useState(false), [fim, setFim] = useState<{ died: boolean; old: string } | null>(null);
  if (fim) return <Modal open onClose={onClose} title={fim.died ? `${fim.old} não resistiu` : "A besta mudou de corpo"}><p className="text-sm text-stone-300">{fim.died ? `A retirada de ${b.name} foi demais para ${fim.old}.` : `${fim.old} sobreviveu e se recupera por 48 horas.`} {sel?.r.name} agora guarda {b.name}.</p><button className="btn mt-3 w-full" onClick={onClose}>Fechar</button></Modal>;
  return <Modal open wide onClose={onClose} title={`Passar ${b.name} para outro ninja`}><div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]"><div><Lista sel={sel} onSel={setSel} tails={b.tails} /></div><div className="space-y-3">{sel && <Previa q={sel} tails={b.tails} name={b.name} />}<p className="text-sm text-orange-200">{r.name} tem {j.pass_risk}% de chance de morrer na retirada.</p>
    <button className="btn w-full" disabled={!sel || busy} onClick={async () => { if (!sel) return; setBusy(true); const x = await act<{ died: boolean; old: string }>("kv_jin_pass", { p_id: sel.id }); setBusy(false); if (x) { (x.died ? sfx.gong : sfx.sage)(); setFim(x); reload(); } }}>{sel ? `Passar para ${sel.r.name}` : "Escolha um ninja"}</button></div></div></Modal>;
}
