"use client";
// Invasão com objetivo: escolher a vila, o que buscar, como entrar e quem vai.
import { NomeCla } from "./NomeCla";
import { useEffect, useRef, useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Crest } from "./Crest";
import { RelicIcon, TierBadge } from "./RelicIcon";
import { useRpc } from "./useRpc";
import { Avatar, NinjaPicker } from "./ui";
import { useSearch } from "./Finder";
import { rpc } from "@/lib/supabase";
import { KIND, PASSO, PASSOS, chance, horas, type Alvos, type Invasoes, type Kind, type Palpite, type Style } from "@/lib/guerra";
import { KIND as TIPO, fxText, relicDef } from "@/lib/relics";
import { COUNTRY_NAME, TIERS, fmt, until } from "@/lib/kv";

export function Invadir({ d, reload, inicio }: { d: Invasoes; reload: () => void; inicio?: string }) {
  const now = useNow();
  const [alvo, setAlvo] = useState(inicio ?? ""), topo = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-4">
      {d.torre < 4 && <p className="panel border-amber-800 bg-amber-950/30 text-sm">Invadir vilas exige a Torre do Kage nível 4.</p>}
      {d.out.map((o) => { const cheg = new Date(o.arrives_at).getTime() > now; return (
        <div key={o.id} className="panel border-orange-900 bg-orange-950/20" data-invasao-fora>
          <div className="flex flex-wrap items-center gap-2 text-sm"><Icon name={o.style === "sombra" ? "olho" : "guerra"} /><b>{KIND[o.kind].l}: <span translate="no">{o.label}</span></b><span className="text-stone-400">em <span translate="no">{o.to}</span></span><span className="ml-auto text-xs text-stone-300">{cheg ? "a caminho, " : o.style === "sombra" ? "dentro da vila, " : ""}volta em <b>{until(o.ends_at, now)}</b></span></div>
          <p className="mt-1 text-xs text-stone-400">{o.style === "sombra" ? `Em silêncio · ${d.plans[o.plan ?? ""]?.name ?? ""}` : "Lutando"} · {o.n} ninja{o.n > 1 ? "s" : ""}: <span translate="no">{o.names}</span></p>
          <p className="mt-1 text-xs">Chance do plano: <b style={{ color: chance(o.est).c }}>cerca de {o.est}%</b></p></div>); })}
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <section className="space-y-2" aria-label="Vilas">
          <h2 className="font-bold">1. Qual vila?</h2>
          {d.targets.length === 0 && <p className="text-sm text-stone-500">Nenhuma outra vila no mundo ainda.</p>}
          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">{d.targets.map((v) => (
            <button key={v.id} data-alvo={v.name} aria-pressed={v.id === alvo} onClick={() => { setAlvo(v.id); if (innerWidth < 1024) setTimeout(() => topo.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }} className={`w-full rounded-xl border p-2.5 text-left text-sm ${alvo === v.id ? "border-red-500 bg-red-950/40" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"} ${v.why ? "opacity-55" : ""}`}>
              <span className="flex items-center gap-2"><b translate="no">{v.name}</b><span className="ml-auto text-xs text-stone-500">Torre {v.torre}</span></span>
              <span className="block text-xs text-stone-500">{COUNTRY_NAME[v.country] ?? v.country} · Kage <span translate="no">{v.kage}</span>{v.dist > 0 && ` · distância ${v.dist}`}</span>
              <span className="mt-1 flex flex-wrap gap-1 text-[10px]">{v.mine > 0 && <b className="rounded bg-fuchsia-900/60 px-1.5 text-fuchsia-100">{v.mine === 1 ? "tem 1 dos seus preso" : `tem ${v.mine} dos seus presos`}</b>}{v.jin && <b className="rounded bg-orange-900/60 px-1.5 text-orange-100">jinchuuriki</b>}{v.relics > 0 && <span className="rounded bg-stone-800 px-1.5">{v.relics} relíquia{v.relics > 1 ? "s" : ""}</span>}</span>
              {v.why && <span className="mt-1 block text-[11px] text-amber-300">{v.why}</span>}
            </button>))}</div>
        </section>
        <div ref={topo} className="min-w-0 scroll-mt-60 lg:scroll-mt-20 space-y-4">
          {!alvo && <div className="panel text-sm text-stone-400">Escolha uma vila para ver o que há lá dentro: clãs, lendários, relíquias e o jinchuuriki, se ela tiver um.</div>}
          {alvo && <Plano key={alvo} d={d} alvo={alvo} reload={reload} />}
        </div>
      </div>
    </div>
  );
}

function Plano({ d, alvo, reload }: { d: Invasoes; alvo: string; reload: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow();
  const [kind, setKind] = useState<Kind>("cla"), [ref, setRef] = useState<number | null>(null), [style, setStyle] = useState<Style>("sombra"), [plan, setPlan] = useState("noite"), [team, setTeam] = useState<number[]>([]), [busy, setBusy] = useState(false);
  const { data: t } = useRpc<Alvos | null>("kv_inv_targets", { p_target: alvo });
  const x = d.targets.find((q) => q.id === alvo), max = style === "sombra" ? 4 : 12, min = style === "sombra" ? d.plans[plan]?.min ?? 1 : 4;
  const why = d.torre < 4 ? "Invadir vilas exige a Torre do Kage nível 4." : x?.why ?? (d.out.length >= d.max ? "Você já tem uma invasão em andamento. Espere o grupo voltar." : kind !== "reliquia" && d.room <= 0 ? "Sua vila está cheia. Construa casas antes de trazer alguém." : kind === "jinchuuriki" && d.beast ? "Sua vila já guarda uma besta com cauda." : null);
  const vai = team.length >= min && team.length <= max;
  const go = async () => {
    if (d.novice && !confirm("Invadir acaba com a proteção de vila nova da sua vila. Mandar o grupo mesmo assim?")) return;
    setBusy(true); const r = await act("kv_inv_start", { p_target: alvo, p_kind: kind, p_ref: ref, p_style: style, p_plan: style === "sombra" ? plan : null, p_ids: team }, style === "sombra" ? "O grupo saiu sem fazer barulho." : `O grupo marchou para ${x?.name}!`); setBusy(false);
    if (r !== null) { setTeam([]); setRef(null); reload(); }
  };
  const pegar = (k: Kind, r: number | null) => { setKind(k); setRef(r); };
  if (!t) return <p className="text-sm text-stone-500">Espiando a vila…</p>;
  return <>
            <section className="panel space-y-3"><h2 className="font-bold">2. O que buscar em <span translate="no">{x?.name}</span>?</h2>
              {t.mine.length > 0 && <div className="rounded-xl border border-fuchsia-800 bg-fuchsia-950/30 p-2"><b className="text-sm text-fuchsia-100">Resgatar os seus, sem pagar nada</b><div className="mt-1.5 flex flex-wrap gap-1.5">{t.mine.map((r) => <button key={r.id} aria-pressed={kind === "pessoa" && ref === r.id} onClick={() => pegar("pessoa", r.id)} className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-xs ${ref === r.id ? "border-red-500 bg-red-950/40" : "border-stone-700"}`}><Avatar r={{ ...r, is_kage: false }} size={26} /><span><b className="block" translate="no">{r.name}</b><span className="text-stone-400">preso por mais {until(r.until, now)}</span></span></button>)}</div></div>}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">{(Object.keys(KIND) as Kind[]).map((k) => { const n = k === "cla" ? t.clans.length : k === "pessoa" ? t.legends.length : k === "reliquia" ? t.relics.length : t.jin ? 1 : 0; return <button key={k} data-kind={k} disabled={!n} aria-pressed={kind === k} onClick={() => pegar(k, k === "jinchuuriki" ? t.jin!.id : null)} className={`rounded-xl border p-2 text-left text-xs disabled:opacity-35 ${kind === k ? "border-red-500 bg-red-950/40" : "border-stone-700 hover:border-stone-500"}`}><span className="flex items-center gap-1.5 text-sm font-bold"><Icon name={KIND[k].icon} size={15} />{KIND[k].l}</span><span className="text-stone-500">{n ? (k === "jinchuuriki" ? t.jin!.beast : `${n} ${n > 1 ? "opções" : "opção"}`) : "não tem"}</span></button>; })}</div>
              <p className="text-xs text-stone-400">{KIND[kind].d}</p>
              <Escolha t={t} kind={kind} sel={ref} set={setRef} /></section>
            <section className="panel space-y-3"><h2 className="font-bold">3. Como entrar?</h2>
              <div className="grid gap-2 sm:grid-cols-2">{([["sombra", "Em silêncio", "olho", "1 a 4 ninjas. Demora mais, mas é mais seguro e tem mais chance. Contam velocidade, carisma e inteligência. Se ninguém for visto, a outra vila nem descobre quem foi."], ["assalto", "Chegar lutando", "guerra", "4 a 12 ninjas. Rápido e perigoso: conta a força do grupo contra a defesa da vila. O alvo recebe um alerta assim que vocês saem."]] as const).map(([k, l, ic, tx]) => <button key={k} data-style={k} aria-pressed={style === k} onClick={() => { setStyle(k); setTeam([]); }} className={`rounded-xl border p-3 text-left ${style === k ? "border-red-500 bg-red-950/40" : "border-stone-700 hover:border-stone-500"}`}><span className="flex items-center gap-2 font-bold"><Icon name={ic} />{l}</span><span className="mt-1 block text-xs text-stone-400">{tx}</span></button>)}</div>
              {style === "sombra" && <div className="grid gap-1.5 sm:grid-cols-3">{Object.entries(d.plans).map(([k, p]) => <button key={k} data-plano={k} aria-pressed={plan === k} onClick={() => setPlan(k)} className={`rounded-xl border p-2 text-left text-xs ${plan === k ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="block text-sm">{p.name}</b><span className="text-stone-400">{p.d}</span>{p.min > 1 && <span className="mt-0.5 block text-amber-300">pelo menos {p.min} ninjas</span>}</button>)}</div>}</section>
            <section className="panel space-y-3"><h2 className="font-bold">4. Quem vai?</h2>
              <NinjaPicker key={style} s={s} now={now} value={team} onChange={setTeam} max={max} minAge={16} top={style === "sombra" ? "furtivo" : "power"} filter={(r) => (r.rank >= 1) && !r.is_kage && !r.jin && !r.loan_from} />
              <Previsao alvo={alvo} kind={kind} sel={ref} style={style} plan={plan} team={team} />
              {d.novice && <p className="rounded-lg border border-amber-800 bg-amber-950/30 p-2 text-xs text-amber-200">Sua vila ainda tem a proteção de vila nova. <b>Invadir acaba com ela na hora.</b></p>}
              {why ? <p className="text-sm text-amber-300">{why}</p> : kind === "jinchuuriki" && t.jin?.why ? <p className="text-sm text-amber-300">{t.jin.why}</p> : null}
              <button data-ir className="btn w-full" disabled={busy || !!why || !ref || !vai} onClick={go}><Icon name={style === "sombra" ? "olho" : "guerra"} size={16} />{!ref ? "Escolha o que buscar" : !vai ? `Escolha ${min === max ? min : `de ${min} a ${max}`} ninjas` : style === "sombra" ? "Mandar em silêncio" : "Marchar para a luta"}</button>
              <p className="text-[11px] text-stone-500">Nunca é garantido. Quem falha pode se ferir, morrer ou ficar preso na outra vila. Quem você trouxer fica 7 dias à espera de resgate; se ninguém pagar nem vier buscar, passa a ser da sua vila.</p></section>
  </>;
}

function Escolha({ t, kind, sel, set }: { t: Alvos; kind: Kind; sel: number | null; set: (n: number | null) => void }) {
  const s = useGame().state!, cls = (on: boolean) => `flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left text-xs ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:border-stone-600"}`;
  const clans = useSearch(t.clans.map((c) => ({ ...c, clan_id: c.id, name: s.clans.find((x) => x.id === c.id)?.name ?? "?" })), s.clans, undefined, { hint: "Pesquisar clã…" }), leg = useSearch(t.legends, s.clans), rel = useSearch(t.relics.map((r) => ({ ...r, name: relicDef(s, r.code)?.name ?? r.code })), s.clans, undefined, { hint: "Pesquisar relíquia…" });
  const box = "grid max-h-72 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2";
  if (kind === "cla") return <>{clans.box}<div className={box}>{clans.shown.map((c) => { const k = s.clans.find((x) => x.id === c.id); return <button key={c.id} data-ref aria-pressed={sel === c.id} onClick={() => set(c.id)} className={cls(sel === c.id)}>{k && <Crest clan={k} size={26} />}<span className="min-w-0 flex-1"><b className="block truncate text-sm" style={{ color: k?.color }}><NomeCla c={k}>{c.name}</NomeCla></b><span className="text-stone-400">{k?.kekkei ? `✦ ${k.kekkei}` : "sem kekkei genkai"}</span></span><span className="shrink-0 text-stone-500">{c.n} adulto{c.n > 1 ? "s" : ""}</span></button>; })}</div></>;
  if (kind === "pessoa") return <>{leg.box}<div className={box}>{leg.shown.map((r) => <button key={r.id} data-ref aria-pressed={sel === r.id} onClick={() => set(r.id)} className={cls(sel === r.id)}><Avatar r={{ ...r, is_legend: r.legend, is_kage: false }} size={36} /><span className="min-w-0 flex-1"><b className="block truncate text-sm" translate="no">{r.name}</b><span className="text-stone-400">{r.legend ? "Lendário · fuga mais difícil" : TIERS[r.tier]?.label ?? "Do anime"}</span></span><span className="flex items-center gap-1 text-stone-400"><Icon name="sword" size={12} />{fmt(r.power)}</span></button>)}</div></>;
  if (kind === "jinchuuriki") return t.jin ? <div className={cls(true)}><Avatar r={{ ...t.jin, is_kage: false }} size={44} /><span className="min-w-0 flex-1"><b className="block text-sm" translate="no">{t.jin.name}</b><span className="text-orange-300">Guarda {t.jin.beast}, {t.jin.tails} cauda{t.jin.tails > 1 ? "s" : ""}</span></span><span className="flex items-center gap-1 text-stone-400"><Icon name="sword" size={12} />{fmt(t.jin.power)}</span></div> : null;
  return <>{rel.box}<div className={box}>{rel.shown.map((r) => { const d = relicDef(s, r.code); return d && <button key={r.id} data-ref aria-pressed={sel === r.id} onClick={() => set(r.id)} className={cls(sel === r.id)}><RelicIcon code={r.code} d={d} size={44} /><span className="min-w-0 flex-1"><TierBadge d={d} /><b className="block leading-tight">{d.name}{r.plus ? ` +${r.plus}` : ""}</b><span className="block text-emerald-300">{fxText(d).join(" · ")}</span><span className="text-stone-500">{TIPO[d.kind].l}{r.uses ? ` · ${r.uses} uso${r.uses > 1 ? "s" : ""}` : ""}{r.holder ? <> · com <span translate="no">{r.holder}</span></> : ""}</span></span></button>; })}</div></>;
}

/** Palpite do servidor para o grupo escolhido: uma pergunta por vez, só depois que a escolha para de mudar. */
function Previsao({ alvo, kind, sel, style, plan, team }: { alvo: string; kind: Kind; sel: number | null; style: Style; plan: string; team: number[] }) {
  const [p, setP] = useState<Palpite>(null), [err, setErr] = useState(false), key = `${alvo}|${kind}|${sel}|${style}|${plan}|${team.join()}`;
  useEffect(() => {
    if (!sel || !team.length) { setP(null); return; } let vivo = true;
    const t = setTimeout(() => { rpc<Palpite>("kv_inv_preview", { p_target: alvo, p_kind: kind, p_ref: sel, p_style: style, p_plan: style === "sombra" ? plan : null, p_ids: team }).then((r) => { if (vivo) { setP(r); setErr(false); } }).catch(() => { if (vivo) setErr(true); }); }, 350);
    return () => { vivo = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!sel || !team.length) return <p className="text-xs text-stone-500">Escolha o alvo e o grupo para ver a chance.</p>;
  if (err) return <p className="text-xs text-stone-500">Não deu para calcular a chance agora.</p>;
  if (!p) return <p className="text-xs text-stone-500">Calculando a chance…</p>;
  const c = chance(p.win);
  return <div className="rounded-xl border border-stone-700 bg-stone-950/60 p-3" data-previsao>
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="text-sm">Chance de conseguir: <b className="text-lg" style={{ color: c.c }}>{p.win}%</b> <span style={{ color: c.c }}>({c.l})</span></span><span className="ml-auto text-xs text-stone-400">volta em {horas(p.mins)}</span></div>
    {p.steps.length > 0 && <div className="mt-2 grid gap-1.5 sm:grid-cols-4">{p.steps.map((v, i) => <div key={i} className="rounded-lg bg-stone-900 p-2 text-xs"><div className="flex justify-between"><b>{PASSO[PASSOS[i]].l}</b></div><div className="my-1 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full" style={{ width: `${v}%`, background: chance(v).c }} /></div><span className="text-[10px] text-stone-500">{v}% · {i === 0 && plan === "disfarce" ? "carisma" : PASSO[PASSOS[i]].por}</span></div>)}</div>}
    {p.steps.length > 0 && <p className="mt-2 text-[11px] text-stone-500">Cada passo usa o melhor do grupo. Uma falha dá para contornar; na segunda, o alarme toca.</p>}</div>;
}
