"use client";
// Raids: um vilão para o mundo todo, ao vivo. Cada vila entra com seus jounins, e os prêmios dependem do dano que ela causou.
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { useRpc } from "@/components/useRpc";
import { Arena, Preparar, Regras, Sozinho, useRaid } from "@/components/RaidArena";
import { RankRaid } from "@/components/RaidRank";
import { Cena, PremioTag } from "@/components/Cena";
import { Item, Tabs } from "@/components/ui";
import { RARO, fotoChefe, type Raid } from "@/lib/guerra";
import { relicDef } from "@/lib/relics";
import { ago, hm, until } from "@/lib/kv";

const RAROS = Object.keys(RARO);
export default function RaidPage() {
  const { data: d, reload } = useRpc<Raid>("kv_raid", undefined, 300000);
  return d ? <Tela d={d} reload={reload} /> : <div className="p-8 text-center text-stone-500">Procurando o chefe…</div>;
}

function Tela({ d, reload }: { d: Raid; reload: () => void }) {
  const s = useGame().state!, now = useNow(), r = useRaid(d), l = r.l, [tab, setTab] = useState<"agora" | "premios" | "passados">("agora"), next = d.next && d.defs[d.next.boss], abre = !l && d.next ? new Date(d.next.starts_at).getTime() - 3600000 : Infinity, hora = now >= abre;
  useEffect(() => { if (!hora) return; reload(); const t = setInterval(() => { if (document.visibilityState === "visible") reload(); }, 20000); return () => clearInterval(t); }, [hora, reload]);   // a sala de espera abriu com a tela já aberta
  return (
    <div>
      <h1 className="h1">Raids</h1>
      <p className="sub">Um inimigo grande demais para uma vila só. Todas lutam ao mesmo tempo, ao vivo, e quanto mais dano a sua causar, melhores os prêmios. Nenhum chefe vira morador: caem fragmentos, recursos e pergaminhos.</p>
      <Tabs value={tab} onChange={setTab} items={[["agora", !l ? "Próximo chefe" : l.st === 0 ? "Sala de espera" : l.st === 1 ? "Ao vivo" : "Resultado"], ["premios", "Prêmios"], ["passados", `Passados (${d.past.length})`]]} />
      {tab === "agora" && l && <Arena d={d} r={r} />}
      {tab === "agora" && !l && (next && d.next ? <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]"><div className="min-w-0 space-y-4"><Cena src={fotoChefe(d.next.boss)} alt={next.name} apagada><div className="flex items-end justify-between gap-2"><div><b className="font-ninja text-xl">{next.name}</b><span className="block text-xs text-stone-300">{next.title}</span></div><span className="text-right text-xs">chega em <b className="block text-base text-orange-300">{until(d.next.starts_at, now)}</b><span className="text-stone-400">{hm(d.next.starts_at)}</span></span></div></Cena>
        <p className="text-sm text-stone-300">A sala de espera abre 1 hora antes, e a luta dura até 2 horas. Os raids acontecem às 22h de São Paulo, nas noites sem Exame Chunin.</p><Preparar boss={next} /></div><div className="min-w-0 space-y-4"><Sozinho d={d} /><Regras b={next} /></div></div>
        : <div className="panel text-center text-sm text-stone-400">Nenhum chefe à vista. O sino avisa quando o próximo for marcado.</div>)}
      {tab === "premios" && <Premios d={d} boss={l?.boss ?? d.next?.boss ?? null} />}
      {tab === "passados" && <div className="grid gap-3 sm:grid-cols-2">{d.past.length === 0 && <p className="text-sm text-stone-500">Nenhum raid terminou ainda.</p>}{d.past.map((p) => { const x = d.defs[p.boss]; return <article key={p.id} className="overflow-hidden rounded-xl border border-stone-800 bg-stone-950/60"><Cena src={fotoChefe(p.boss, true)} alt={x.name} apagada={!p.won} className="rounded-none border-0"><b>{x.name}</b><span className={`block text-xs ${p.won ? "text-emerald-300" : "text-red-300"}`}>{p.won ? `Derrotado em ${p.mins} min` : `Fugiu com ${p.left}% da vida`} · {ago(p.at, now)}</span></Cena>
        <div className="space-y-3 p-3"><RankRaid raid={p.id} sides={p.sides} hp0={p.hp0} />{!!p.prizes?.length && <div><p className="mb-1 text-xs text-stone-400">Prêmios da sua vila:</p><div className="flex flex-wrap gap-1.5">{p.prizes.map((q, i) => <PremioTag key={i} p={q} s={s} />)}</div></div>}</div></article>; })}</div>}
    </div>
  );
}

function Premios({ d, boss }: { d: Raid; boss: string | null }) {
  const s = useGame().state!, b = boss ? d.defs[boss] : null;
  return <div className="space-y-4"><section className="panel overflow-x-auto"><h2 className="font-bold">Chance de cada raridade</h2><p className="mb-2 text-xs text-stone-400">O dano da sua vila, somando todos os ninjas, define quantos prêmios caem e a sorte de cada um. O chefe precisa cair para os prêmios completos.</p>
    <table className="w-full min-w-[480px] text-left text-xs"><thead><tr className="text-stone-500"><th className="py-1 pr-2">Dano da vila</th><th className="pr-2">Prêmios</th>{RAROS.map((r) => <th key={r} className="pr-2" style={{ color: RARO[r].c }}>{RARO[r].l}</th>)}</tr></thead><tbody>{d.odds.map((o, i) => { const t = o.w.reduce((a, b) => a + b, 0), ate = d.odds[i + 1]?.de; return <tr key={o.de} className="border-t border-stone-800 tabular-nums"><td className="py-1.5 pr-2 font-semibold">{o.de === 0 ? `Até ${ate}%` : ate ? `De ${o.de}% a ${ate}%` : `${o.de}% ou mais`}</td><td className="pr-2">{o.n}</td>{o.w.map((w, j) => <td key={j} className="pr-2">{w ? `${((w / t) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "–"}</td>)}</tr>; })}</tbody></table></section>
    {b && <section className="panel space-y-2 text-sm"><h2 className="font-bold">O que {b.name} pode deixar</h2><div className="flex flex-wrap gap-x-3 gap-y-1">{[1, 2, 3, 4, 5].map((t) => <Item key={t} k={`frag${t}`} s={s} bare />)}{b.items.map((k) => <Item key={k} k={k} s={s} bare />)}</div>{b.scrolls.length > 0 && <div className="flex flex-wrap gap-1.5">{b.scrolls.map((c) => relicDef(s, c) && <PremioTag key={c} s={s} p={{ k: "relic", q: 1, code: c, r: "lendário" }} />)}</div>}<p className="text-xs text-stone-500">Um pergaminho proibido ensina o jutsu a um número limitado de ninjas. Dá para negociar com outra vila, e ela pode tentar roubar.</p></section>}</div>;
}
