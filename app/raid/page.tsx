"use client";
// Raids: um vilão para o mundo todo. Cada vila manda jounins, e os prêmios dependem do dano que ela causou.
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Cena, Lutaram, PremioTag, Vida } from "@/components/Cena";
import { VillageCrest } from "@/components/VillageCrest";
import { Item, NinjaPicker, Tabs } from "@/components/ui";
import { RARO, fotoChefe, type Raid } from "@/lib/guerra";
import { ELEMENTS } from "@/lib/jutsu";
import { relicDef } from "@/lib/relics";
import { ago, fmt, until } from "@/lib/kv";
import { rpc } from "@/lib/supabase";

const RAROS = Object.keys(RARO);
export default function RaidPage() {
  const { state } = useGame(), s = state!, now = useNow(), { data: d, reload } = useRpc<Raid>("kv_raid", undefined, 60000), [tab, setTab] = useState<"agora" | "premios" | "passados">("agora");
  if (!d) return <div className="p-8 text-center text-stone-500">Procurando o chefe…</div>;
  const r = d.now, b = r ? d.defs[r.boss] : null, next = d.next && d.defs[d.next.boss], mine = r?.rank.find((x) => x.id === s.village.id), el = b ? ELEMENTS[b.weak] : null;
  return (
    <div>
      <h1 className="h1">Raids</h1>
      <p className="sub">Um inimigo grande demais para uma vila só. Todas mandam jounins e quanto mais dano a sua causar, melhores os prêmios. Nenhum chefe vira morador: caem fragmentos, recursos e pergaminhos.</p>
      <Tabs value={tab} onChange={setTab} items={[["agora", r ? "Chefe de agora" : "Próximo chefe"], ["premios", "Prêmios"], ["passados", `Passados (${d.past.length})`]]} />
      {tab === "agora" && !r && <div className="panel text-center">{next && d.next ? <div className="mx-auto max-w-xl space-y-3"><Cena src={fotoChefe(d.next.boss)} alt={next.name} apagada><b className="font-ninja text-xl">{next.name}</b><span className="block text-xs text-stone-300">{next.title}</span></Cena><p className="text-sm">Chega em <b className="text-orange-300">{until(d.next.starts_at, now)}</b></p></div> : <p className="text-sm text-stone-400">Nenhum chefe à vista. Um novo aparece um dia depois do anterior, e o sino avisa.</p>}</div>}
      {tab === "agora" && r && b && <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Cena src={fotoChefe(r.boss)} alt={b.name}><div className="space-y-1.5" data-chefe={r.boss}><div className="flex flex-wrap items-end justify-between gap-2"><div><b className="font-ninja text-2xl">{b.name}</b><span className="block text-xs text-stone-300">{b.title}</span></div><span className="text-xs">some em <b className="text-orange-300">{until(r.ends_at, now)}</b></span></div><Vida v={r.hp} max={r.hp0} h={12} /><div className="flex justify-between text-xs"><span className="tabular-nums">{fmt(r.hp)} de {fmt(r.hp0)}</span><b>{Math.ceil((r.hp / r.hp0) * 100)}%</b></div></div></Cena>
          <div className="panel space-y-1 text-sm"><p className="text-stone-300">{b.d}</p><p className="text-xs text-stone-400">Ponto fraco: <b style={{ color: el?.c }}>{el?.k} {b.weak}</b>. Cada ninja do grupo com esse elemento aumenta o dano em 4%, até 20%.</p>{r.hp < r.hp0 * 0.3 && <p className="text-xs font-bold text-red-300">Em fúria: com menos de 30% da vida, ele fere muito mais.</p>}</div>
          <Enviar d={d} reload={reload} />
        </div>
        <div className="min-w-0 space-y-4">
          <section className="panel"><h2 className="mb-2 font-bold">Dano por vila</h2>{r.rank.length === 0 && <p className="text-sm text-stone-500">Ninguém lutou ainda. Seja a primeira vila.</p>}<ol className="space-y-1.5">{r.rank.map((x, i) => <li key={x.id} className={`flex items-center gap-2 rounded-lg border p-1.5 text-xs ${x.id === s.village.id ? "border-orange-600 bg-orange-950/30" : "border-stone-800"}`}><b className="w-5 text-center text-stone-500">{i + 1}</b><VillageCrest flag={{ id: x.id, crest: x.crest, color: x.color }} name={x.name} size={24} /><b className="min-w-0 flex-1 truncate" translate="no">{x.name}</b><span className="tabular-nums text-stone-400">{fmt(x.dmg)}</span><b className="w-12 text-right tabular-nums text-orange-300">{x.pct.toLocaleString("pt-BR")}%</b></li>)}</ol>{!mine && r.rank.length > 0 && <p className="mt-2 text-xs text-amber-300">Sua vila ainda não causou dano neste chefe.</p>}</section>
          {r.groups.length > 0 && <section className="panel space-y-2"><h2 className="font-bold">Seus grupos</h2>{r.groups.map((g) => <div key={g.id} data-grupo className="rounded-lg border border-stone-800 p-2 text-xs"><div className="flex flex-wrap items-baseline gap-x-2"><b>{d.stances[g.stance]?.name}</b><span className="text-stone-500">força {fmt(g.pow)}{g.bonus > 0 ? ` · +${Math.round(g.bonus * 100)}% de elemento` : ""}</span><span className="ml-auto">{g.dmg === null ? <>luta por mais <b className="text-orange-300">{until(g.ends_at, now)}</b></> : <><b className="text-emerald-300">{fmt(g.dmg)}</b> de dano</>}</span></div>{g.report?.attackers ? <Lutaram t="Grupo" l={g.report.attackers} /> : <span className="text-stone-400" translate="no">{g.names}</span>}{g.report?.off && <span className="text-stone-400">O chefe caiu antes de o grupo chegar.</span>}</div>)}</section>}
        </div></div>}
      {tab === "premios" && <Premios d={d} />}
      {tab === "passados" && <div className="grid gap-3 sm:grid-cols-2">{d.past.length === 0 && <p className="text-sm text-stone-500">Nenhum raid terminou ainda.</p>}{d.past.map((p) => { const x = d.defs[p.boss]; return <article key={p.id} className="overflow-hidden rounded-xl border border-stone-800 bg-stone-950/60"><Cena src={fotoChefe(p.boss, true)} alt={x.name} apagada={!p.won} className="rounded-none border-0"><b>{x.name}</b><span className={`block text-xs ${p.won ? "text-emerald-300" : "text-red-300"}`}>{p.won ? "Derrotado" : `Fugiu com ${p.left}% da vida`} · {ago(p.at, now)}</span></Cena>
        <div className="space-y-2 p-3 text-xs">{p.best && <p>Mais dano: <b translate="no">{p.best}</b></p>}{p.mine ? <p>Sua vila: <b className="text-orange-300">{fmt(p.mine.dmg)}</b> de dano{p.mine.pct !== null && ` (${p.mine.pct.toLocaleString("pt-BR")}%)`}</p> : <p className="text-stone-500">Sua vila não lutou.</p>}{!!p.mine?.prizes?.length && <div className="flex flex-wrap gap-1.5">{p.mine.prizes.map((q, i) => <PremioTag key={i} p={q} s={s} />)}</div>}</div></article>; })}</div>}
    </div>
  );
}

function Enviar({ d, reload }: { d: Raid; reload: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), r = d.now!, b = d.defs[r.boss], [team, setTeam] = useState<number[]>([]), [st, setSt] = useState("firme"), [busy, setBusy] = useState(false), l = s.residents.filter((x) => team.includes(x.id)), [fit, setFit] = useState<number[]>([]);
  useEffect(() => { let v = true; rpc<number[]>("kv_raid_fit").then((x) => { if (v) setFit(x ?? []); }).catch(() => {}); return () => { v = false; }; }, [r.id]);   // quem tem o elemento certo: uma pergunta ao abrir
  const pow = l.reduce((a, x) => a + x.power, 0), fraco = Math.min(0.2, l.filter((x) => fit.includes(x.id)).length * 0.04), lutando = r.groups.filter((g) => g.dmg === null).length;
  return <section className="panel space-y-3"><div><h2 className="font-bold">Mandar um grupo</h2><p className="text-xs text-stone-400">De 1 a 5 ninjas, só jounin ou acima. A luta dura 3 horas e você pode ter até 3 grupos ao mesmo tempo.</p></div>
    <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={5} minAge={14} noTeams filter={(x) => x.rank >= 2 && !x.is_kage} note={(x) => fit.includes(x.id) ? `elemento ${b.weak}: +4%` : null} />
    <div className="grid gap-1.5 sm:grid-cols-3">{Object.entries(d.stances).sort((a, c) => a[1].risk - c[1].risk).map(([k, x]) => <button key={k} data-postura={k} aria-pressed={st === k} onClick={() => setSt(k)} className={`rounded-xl border p-2 text-left text-xs ${st === k ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="block text-sm">{x.name}</b><span className="text-stone-400">{x.d}</span></button>)}</div>
    {team.length > 0 && <p className="text-xs">Força do grupo: <b className="text-orange-300">{fmt(pow)}</b>{fraco > 0 && <span className="text-emerald-300"> +{Math.round(fraco * 100)}% de elemento</span>}</p>}
    <button data-enviar-raid className="btn w-full" disabled={busy || !team.length || lutando >= 3} onClick={async () => { setBusy(true); const x = await act("kv_raid_send", { p_ids: team, p_stance: st }, `O grupo partiu contra ${b.name}!`); setBusy(false); if (x !== null) { setTeam([]); reload(); } }}><Icon name="guerra" size={16} />{lutando >= 3 ? "Seus 3 grupos estão lutando" : team.length ? `Mandar ${team.length} contra ${b.name}` : "Escolha os ninjas"}</button></section>;
}

function Premios({ d }: { d: Raid }) {
  const s = useGame().state!, b = d.now ? d.defs[d.now.boss] : d.next ? d.defs[d.next.boss] : null;
  return <div className="space-y-4"><section className="panel overflow-x-auto"><h2 className="font-bold">Chance de cada raridade</h2><p className="mb-2 text-xs text-stone-400">O dano da sua vila, somando todos os grupos, define quantos prêmios caem e a sorte de cada um. O chefe precisa cair para os prêmios completos.</p>
    <table className="w-full min-w-[480px] text-left text-xs"><thead><tr className="text-stone-500"><th className="py-1 pr-2">Dano da vila</th><th className="pr-2">Prêmios</th>{RAROS.map((r) => <th key={r} className="pr-2" style={{ color: RARO[r].c }}>{RARO[r].l}</th>)}</tr></thead><tbody>{d.odds.map((o, i) => { const t = o.w.reduce((a, b) => a + b, 0), ate = d.odds[i + 1]?.de; return <tr key={o.de} className="border-t border-stone-800 tabular-nums"><td className="py-1.5 pr-2 font-semibold">{o.de === 0 ? `Até ${ate}%` : ate ? `De ${o.de}% a ${ate}%` : `${o.de}% ou mais`}</td><td className="pr-2">{o.n}</td>{o.w.map((w, j) => <td key={j} className="pr-2">{w ? `${((w / t) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "–"}</td>)}</tr>; })}</tbody></table></section>
    {b && <section className="panel space-y-2 text-sm"><h2 className="font-bold">O que {b.name} pode deixar</h2><div className="flex flex-wrap gap-x-3 gap-y-1">{[1, 2, 3, 4, 5].map((t) => <Item key={t} k={`frag${t}`} s={s} bare />)}{b.items.map((k) => <Item key={k} k={k} s={s} bare />)}</div>{b.scrolls.length > 0 && <div className="flex flex-wrap gap-1.5">{b.scrolls.map((c) => relicDef(s, c) && <PremioTag key={c} s={s} p={{ k: "relic", q: 1, code: c, r: "lendário" }} />)}</div>}<p className="text-xs text-stone-500">Um pergaminho proibido ensina o jutsu a um número limitado de ninjas. Dá para negociar com outra vila, e ela pode tentar roubar.</p></section>}</div>;
}
