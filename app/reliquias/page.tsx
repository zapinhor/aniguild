"use client";
// Relíquias: o que a vila tem, quem carrega, o que está exposto, a forja e a coleção completa.
import Link from "next/link";
import { useState } from "react";
import { Vender } from "@/components/Vender";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { RelicIcon, TierBadge } from "@/components/RelicIcon";
import { Avatar, Modal, NinjaPicker, Tabs } from "@/components/ui";
import { KIND, TIER, fxText, holder, relicDef, slots, sortRelics } from "@/lib/relics";
import type { Relic, RelicDef } from "@/lib/kv";
import { sfx } from "@/lib/sfx";

type Aba = "minhas" | "forja" | "colecao";
export default function Reliquias() {
  const { state } = useGame(), s = state!, [tab, setTab] = useState<Aba>("minhas"), [sel, setSel] = useState<number | null>(null), [kind, setKind] = useState("");
  const all = sortRelics(s, s.relics ?? []), torre = s.buildings.torre?.level ?? 1, n = slots(torre), placed = all.filter((r) => r.placed && !r.lot), show = all.filter((r) => !kind || relicDef(s, r.code)?.kind === kind);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null, carry = s.residents.filter((r) => r.status === "morador" && r.gear).sort((a, b) => b.gear!.pw - a.gear!.pw);
  const cur = all.find((r) => r.id === sel), soma: Record<string, number> = {};
  for (const r of placed) for (const [k, v] of Object.entries(relicDef(s, r.code)?.fx ?? {})) soma[k] = Math.round(((soma[k] ?? 0) + v) * 100) / 100;
  return (
    <div className="space-y-4">
      <div><h1 className="h1">Relíquias</h1><p className="sub !mb-0">Itens raros que saem das <Link href="/expedicoes/" className="text-orange-300 underline">expedições</Link> e dos <Link href="/leilao/" className="text-orange-300 underline">leilões</Link>. Armas e acessórios fortalecem um ninja, jutsus proibidos ficam nele para sempre e tesouros melhoram a vila inteira.</p></div>
      <Link href="/negocios/?aba=reliquias" data-ir-negocio className="flex items-center gap-2 rounded-xl border border-fuchsia-800 bg-fuchsia-950/30 p-3 text-sm text-fuchsia-100 hover:bg-fuchsia-950/60"><Icon name="diplomacia" size={18} /><span className="flex-1"><b>Negociar com outras vilas</b><span className="block text-xs text-stone-400">Veja quem tem cada relíquia e faça uma oferta em ryō, itens ou troca.</span></span></Link>
      <Tabs value={tab} onChange={setTab} items={[["minhas", `Da minha vila (${all.length})`], ["forja", "Forja"], ["colecao", "Todas as relíquias"]]} />
      {tab === "minhas" && <>
        <section className="panel" data-salao><div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-bold">Salão da vila</h2><span className="text-xs text-stone-500">{placed.length} de {n} lugar{n > 1 ? "es" : ""}{torre < 6 ? ` · mais ${torre < 4 ? "com a Torre do Kage 4, 5 e 6" : torre === 4 ? "com a Torre do Kage 5 e 6" : "com a Torre do Kage 6"}` : ""}</span></div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: Math.max(n, placed.length) }, (_, i) => { const r = placed[i], d = relicDef(s, r?.code); return r && d ? <button key={r.id} onClick={() => setSel(r.id)} className="flex items-center gap-2 rounded-xl border border-stone-700 bg-stone-950/60 p-2 text-left text-xs hover:border-stone-500"><RelicIcon code={r.code} d={d} size={44} /><span className="min-w-0"><b className="block leading-tight" style={{ color: TIER[d.tier].c }}>{d.name}</b><span className="text-stone-400">{fxText(d).join(" · ")}</span></span></button>
            : <div key={i} className="grid min-h-[62px] place-items-center rounded-xl border border-dashed border-stone-700 text-xs text-stone-600">lugar livre</div>; })}</div>
          <p className="mt-2 text-xs text-stone-400">{placed.length ? <>Somando agora: <b className="text-emerald-300">{fxText({ kind: "vila", fx: soma }).join(" · ")}</b></> : "Exponha tesouros da vila aqui para o efeito deles valer."}</p></section>
        {carry.length > 0 && <section className="panel"><h2 className="mb-2 font-bold">Ninjas equipados</h2><div className="grid max-h-72 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">{carry.map((r) => <div key={r.id} className="flex items-center gap-2 rounded-lg border border-stone-800 p-1.5 text-xs"><Avatar r={r} clan={clan(r.clan_id)} size={32} /><div className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="block truncate text-stone-400">{r.gear!.it.map((c) => relicDef(s, c)?.name.replace("Pergaminho: ", "")).join(" · ")}</span></div><span className="shrink-0 text-right"><b className="flex items-center gap-1 text-stone-200"><Icon name="sword" size={11} />{r.power}</b><span className="text-emerald-300">+{Math.round(r.gear!.pw * 100)}%</span></span></div>)}</div></section>}
        <section><div className="mb-2 flex flex-wrap items-center gap-1.5"><button onClick={() => setKind("")} className={`chip ${!kind ? "chip-on" : ""}`}>Tudo</button>{(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => <button key={k} onClick={() => setKind(k)} className={`chip ${kind === k ? "chip-on" : ""}`}>{KIND[k].pl} ({all.filter((r) => relicDef(s, r.code)?.kind === k).length})</button>)}</div>
          {!show.length ? <div className="panel text-center text-sm text-stone-400">{all.length ? "Nenhuma relíquia desse tipo." : "Sua vila ainda não tem relíquias. Mande uma expedição a um lugar com rastro de tesouro."}<div className="mt-3"><Link href="/expedicoes/" className="btn btn-sm">Ver lugares</Link></div></div>
            : <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{show.map((r) => { const d = relicDef(s, r.code), h = holder(s, r); return d && <button key={r.id} data-reliquia={r.code} onClick={() => setSel(r.id)} className="flex items-start gap-3 rounded-xl border bg-stone-900/50 p-3 text-left hover:brightness-125" style={{ borderColor: TIER[d.tier].c + "55" }}><RelicIcon code={r.code} d={d} size={52} />
              <span className="min-w-0 flex-1 text-xs"><span className="flex flex-wrap items-center gap-1"><TierBadge d={d} /><span className="text-stone-500">{KIND[d.kind].l}</span></span><b className="mt-0.5 block text-sm leading-tight">{d.name}</b><span className="block text-emerald-300">{fxText(d).join(" · ")}</span><span className="mt-0.5 block text-stone-500">{r.lot ? <b className="text-amber-300">em leilão</b> : h ? <>com <b className="text-stone-300">{h.name}</b></> : r.placed ? <b className="text-stone-300">exposta no salão</b> : "guardada"}</span></span></button>; })}</div>}</section></>}
      {tab === "forja" && <Forja all={all.filter((r) => relicDef(s, r.code)?.tier === 1 && !r.lot && !r.placed && !r.resident_id)} />}
      {tab === "colecao" && <Colecao mine={new Set(all.map((r) => r.code))} />}
      {cur && <Detalhe key={cur.id} r={cur} d={relicDef(s, cur.code)!} onClose={() => setSel(null)} />}
    </div>
  );
}

function Detalhe({ r, d, onClose }: { r: Relic; d: RelicDef; onClose: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), [who, setWho] = useState<number[]>([]), [sure, setSure] = useState(false), [sell, setSell] = useState(false), [busy, setBusy] = useState(false);
  const h = holder(s, r), run = async (fn: string, args: Record<string, unknown>, msg: string) => { setBusy(true); const x = await act(fn, args, msg); setBusy(false); if (x !== null) onClose(); };
  const alvo = s.residents.find((x) => x.id === who[0]), troca = alvo && d.kind !== "jutsu" ? (s.relics ?? []).find((x) => x.resident_id === alvo.id && x.id !== r.id && relicDef(s, x.code)?.kind === d.kind) : null;
  if (sell) return <Vender relic={r.id} onClose={() => setSell(false)} done={onClose} />;
  return (
    <Modal open onClose={onClose} title={d.name}>
      <div className="space-y-3 text-sm">
        <div className="flex items-start gap-3"><RelicIcon code={r.code} d={d} size={72} /><div className="min-w-0"><div className="flex flex-wrap items-center gap-1.5"><TierBadge d={d} /><span className="text-xs text-stone-500">{KIND[d.kind].l}</span></div><p className="mt-1 text-stone-300">{d.desc}</p>{r.finder && <p className="text-xs text-stone-500">{r.place === "forja" || r.place === "casa de leilões" ? `Veio da ${r.place}.` : `Achada por ${r.finder} em ${r.place}.`}</p>}</div></div>
        <ul className="rounded-lg bg-stone-900 p-2 text-emerald-300">{fxText(d).map((t) => <li key={t}>{t}</li>)}{d.mv?.map((m) => <li key={m} className="text-stone-300">Golpe novo nas lutas: <b>{m.replace(/: .*/, "")}</b></li>)}</ul>
        {r.lot ? <p className="text-amber-300">Está em leilão. Para tirar, vá à <Link href="/leilao/" className="underline">casa de leilões</Link>.</p> : <>
          {d.kind === "vila" && <button className="btn w-full" disabled={busy} onClick={() => run("kv_relic_place", { p_id: r.id, p_on: !r.placed }, r.placed ? `${d.name} foi guardada.` : `${d.name} está no salão da vila!`)}>{r.placed ? "Guardar" : "Expor no salão da vila"}</button>}
          {h && <button className="btn-ghost w-full" disabled={busy} onClick={() => run("kv_relic_equip", { p_id: r.id, p_resident: null }, `${h.name} devolveu a relíquia.`)}>Tirar de {h.name}</button>}
          {d.kind !== "vila" && <div className="space-y-2 border-t border-stone-800 pt-3"><b>{d.kind === "jutsu" ? "Quem vai aprender?" : h ? "Passar para outro ninja" : "Quem vai usar?"}</b>
            {d.kind === "jutsu" && <p className="text-xs text-amber-200">O pergaminho some e o jutsu fica nesse ninja para sempre. Só chunins ou acima, e um jutsu proibido por ninja.</p>}
            <NinjaPicker s={s} now={now} value={who} onChange={(x) => { setWho(x); setSure(false); }} max={1} filter={(x) => x.id !== r.resident_id && (d.kind !== "jutsu" || (x.rank >= 1 && !x.forbidden))} note={(x) => x.gear ? x.gear.it.map((c) => relicDef(s, c)?.name.replace("Pergaminho: ", "")).join(", ") : null} />
            {troca && <p className="text-xs text-stone-400">{alvo!.name} vai guardar {relicDef(s, troca.code)?.name}: cada ninja leva uma arma e um acessório.</p>}
            {d.kind === "jutsu" ? <button className="btn w-full" disabled={!who.length || busy} onClick={() => (sure ? run("kv_relic_learn", { p_id: r.id, p_resident: who[0] }, `${alvo?.name} dominou o jutsu proibido!`).then(() => sfx.reveal(true)) : setSure(true))}>{sure ? `Sim, ${alvo?.name} aprende para sempre` : "Ensinar o jutsu"}</button>
              : <button className="btn w-full" disabled={!who.length || busy} onClick={() => run("kv_relic_equip", { p_id: r.id, p_resident: who[0] }, `${alvo?.name} agora usa ${d.name}.`)}>Entregar</button>}</div>}
          <button className="btn-ghost w-full" onClick={() => setSell(true)}><Icon name="martelo" size={15} />Pôr em leilão</button></>}
      </div>
    </Modal>
  );
}

function Forja({ all }: { all: Relic[] }) {
  const { state, act } = useGame(), s = state!, [pick, setPick] = useState<number[]>([]), [won, setWon] = useState<string | null>(null), [busy, setBusy] = useState(false), sel = pick.filter((x) => all.some((r) => r.id === x)), wd = relicDef(s, won);
  return <section className="panel space-y-3"><div><h2 className="font-bold">Forja de relíquias</h2><p className="text-xs text-stone-400">Junte 3 relíquias raras guardadas, repetidas ou não, e os ferreiros fazem 1 épica sorteada.</p></div>
    {!all.length ? <p className="text-sm text-stone-500">Nenhuma relíquia rara guardada agora.</p> : <div className="grid gap-1.5 sm:grid-cols-2">{all.map((r) => { const d = relicDef(s, r.code)!, on = sel.includes(r.id); return <button key={r.id} aria-pressed={on} onClick={() => setPick(on ? sel.filter((x) => x !== r.id) : sel.length < 3 ? [...sel, r.id] : sel)} className={`flex items-center gap-2 rounded-lg border p-1.5 text-left text-xs ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><RelicIcon code={r.code} d={d} size={34} /><span className="min-w-0"><b className="block truncate">{d.name}</b><span className="text-stone-500">{fxText(d).join(" · ")}</span></span></button>; })}</div>}
    <button className="btn w-full" disabled={sel.length !== 3 || busy} onClick={async () => { setBusy(true); const x = await act<{ code: string }>("kv_relic_merge", { p_ids: sel }); setBusy(false); if (x) { setPick([]); setWon(x.code); sfx.reveal(true); } }}>Forjar ({sel.length} de 3)</button>
    {won && wd && <Modal open onClose={() => setWon(null)} title="A forja terminou!"><div className="space-y-2 text-center"><div className="grid place-items-center"><RelicIcon code={won} d={wd} size={104} /></div><b className="text-lg" style={{ color: TIER[wd.tier].c }}>{wd.name}</b><p className="text-sm text-stone-400">{wd.desc}</p><p className="text-sm text-emerald-300">{fxText(wd).join(" · ")}</p><button className="btn w-full" onClick={() => setWon(null)}>Guardar</button></div></Modal>}</section>;
}

function Colecao({ mine }: { mine: Set<string> }) {
  const { state } = useGame(), s = state!, all = Object.entries(s.defs.relics ?? {});
  return <div className="space-y-4"><p className="text-xs text-stone-400">As lendárias são únicas: enquanto alguém tiver, ninguém mais acha. Se a vila dona cair, elas voltam para o mundo. O resto pode se repetir.</p>
    {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => <section key={k}><h2 className="mb-2 font-bold">{KIND[k].pl}</h2><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{all.filter(([, d]) => d.kind === k).sort((a, b) => b[1].tier - a[1].tier).map(([c, d]) => <div key={c} className="flex items-start gap-2.5 rounded-xl border border-stone-800 bg-stone-900/40 p-2.5 text-xs"><RelicIcon code={c} d={d} size={44} dim={!mine.has(c)} /><div className="min-w-0"><TierBadge d={d} />{mine.has(c) && <span className="ml-1.5 text-[10px] font-bold text-emerald-300">você tem</span>}<b className="block text-sm leading-tight">{d.name}</b><span className="text-emerald-300">{fxText(d).join(" · ")}</span><span className="block text-stone-500">Em: {d.em.map((x) => s.defs.regions[x]?.name.toLowerCase()).join(", ")}</span></div></div>)}</div></section>)}</div>;
}
