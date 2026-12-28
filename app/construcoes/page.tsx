"use client";
import { ritmo } from "@/lib/apoio";
import Link from "next/link";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { PredioArte } from "@/components/PredioArte";
import { Item, Res, RushButton } from "@/components/ui";
import { BUILD_DESC, BUILD_LABEL, KAGE_TITLES, age, buildCost, fmt, until } from "@/lib/kv";

const ORDER = ["torre", "casa", "fazenda", "serraria", "pedreira", "celeiro", "templo", "casa_cha", "academia", "campo_treino", "ferraria", "mercado", "hospital", "delegacia", "fonte_termal", "banco", "biblioteca", "torre_vigia", "dojo", "muralha"];
// para que serve cada construção; a mesma pode aparecer em mais de um filtro
const FILTROS: { k: string; l: string; icon: string; em: string[]; dica: React.ReactNode }[] = [
  { k: "ryo", l: "Ganhar ryō", icon: "ryo", em: ["banco", "mercado", "casa", "biblioteca", "dojo", "torre"], dica: <>Ryō vem dos impostos (mais <b>casas</b> trazem mais gente, e o <b>banco</b> rende mais), das <Link href="/missoes/" className="underline">missões</Link>, em que a <b>biblioteca</b> aumenta a chance de sucesso, e das vendas no <Link href="/mercado/" className="underline">mercado</Link>. A <b>torre</b> aumenta o cofre.</> },
  { k: "comida", l: "Comida", icon: "food", em: ["fazenda", "celeiro"], dica: <>Quem produz são agricultores e pescadores: coloque gente em <Link href="/moradores/" className="underline">Moradores</Link>. Estas construções aumentam o que eles rendem.</> },
  { k: "material", l: "Madeira e pedra", icon: "wood", em: ["serraria", "pedreira"], dica: <>Lenhadores trazem madeira e mineiros trazem pedra. Cada nível aumenta em 20% o que eles rendem.</> },
  { k: "itens", l: "Itens e comércio", icon: "bag", em: ["ferraria", "mercado", "torre_vigia", "torre"], dica: <>A <b>ferraria</b> transforma ferro em armas, o <b>mercado</b> baixa a taxa de compra e venda, e a <b>torre de vigia</b> ajuda as <Link href="/expedicoes/" className="underline">expedições</Link>, que trazem itens raros.</> },
  { k: "povo", l: "Povo e felicidade", icon: "heart", em: ["casa", "templo", "casa_cha", "hospital"], dica: <>Vila cheia deixa todos infelizes: mantenha vagas nas casas. Templo e casa de chá alegram a vila inteira.</> },
  { k: "ninja", l: "Ninjas mais fortes", icon: "sword", em: ["academia", "dojo", "campo_treino", "fonte_termal", "hospital", "biblioteca"], dica: <>A <Link href="/academia/" className="underline">academia</Link> forma genins mais fortes; o dojo dá mais experiência nas missões; campo de treino e fonte termal encurtam o descanso.</> },
  { k: "defesa", l: "Defesa", icon: "shield", em: ["muralha", "delegacia", "ferraria"], dica: <>A muralha aumenta a defesa da vila, a delegacia libera policiais e guardas, e as armas da ferraria dão poder aos ninjas.</> },
];
const ESTADOS = [["", "Todas"], ["agora", "Dá para fazer agora"], ["obra", "Em obra"], ["falta", "Ainda não tenho"]] as const;

export default function Construcoes() {
  const { state, act } = useGame(), now = useNow(), s = state!, v = s.village;
  const [uso, setUso] = useState(""), [est, setEst] = useState<(typeof ESTADOS)[number][0]>(""), [qtd, setQtd] = useState(1);
  const torre = s.buildings.torre?.level ?? 1;
  const builders = s.residents.filter((r) => r.status === "morador" && r.role === "civil" && r.job === "construtor" && age(r) >= 16).length;
  const busy = Object.values(s.buildings).filter((b) => b.building_until).length, livre = builders > busy;
  const fila = s.buildings.casa?.building_until ? (s.buildings.casa.queue ?? 0) + 1 : 0, cabem = Math.max(0, (s.config.house_queue ?? 20) - fila), horas = s.defs.buildings.casa.hours * ritmo(s);
  const n = Math.max(1, Math.min(qtd, Math.max(1, cabem)));

  const cards = ORDER.map((k) => {
    const d = s.defs.buildings[k], b = s.buildings[k], lvl = b?.level ?? 0, prox = k === "casa" ? 1 : lvl + 1, cost = buildCost(d, prox), im = k === "torre" ? Math.max(0, prox - 2) : prox;
    const itens = Object.entries(d.items ?? {}).map(([it, q]) => [it, q * (k === "torre" && it === "metal_condutor" ? Math.max(0, prox - 3) : im)] as const).filter(([, q]) => q > 0);
    const locked = d.torre > torre, max = lvl >= d.max, gate = !["torre", "casa"].includes(k) && torre < 6 && lvl + 1 > torre + 2 ? torre + 1 : 0, end = b?.building_until ?? null;
    const paga = v.wood >= cost.wood && v.stone >= cost.stone && v.ryo >= cost.ryo && itens.every(([it, q]) => (v.items?.[it] ?? 0) >= q);
    return { k, d, lvl, prox, cost, itens, locked, max, gate, end, paga, pode: !locked && !max && !gate && paga && (k === "casa" ? cabem > 0 && (livre || fila > 0) : !end && livre) };
  });
  const passa = (c: (typeof cards)[number], u: string, e: string) => (!u || FILTROS.find((f) => f.k === u)!.em.includes(c.k)) && (!e || (e === "agora" ? c.pode : e === "obra" ? !!c.end : c.lvl === 0));
  const lista = cards.filter((c) => passa(c, uso, est)), filtro = FILTROS.find((f) => f.k === uso);

  return (
    <div>
      <h1 className="h1">Construções</h1>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1">Torre do Kage nível <b>{torre}</b> ({KAGE_TITLES[torre]})</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className={livre ? "text-emerald-300" : "text-amber-300"}>{Math.max(0, builders - busy)}</b> de {builders} construtor{builders === 1 ? "" : "es"} livre{builders === 1 ? "" : "s"}</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-amber-200">{v.scrolls}</b> pergaminhos: 1 a cada 6 h que faltam termina a obra na hora</span>
      </div>
      {builders === 0 && <p className="panel mb-3 border-amber-800 bg-amber-950/30 text-sm">Coloque pelo menos um morador como <b>construtor</b> em <Link href="/moradores/" className="underline">Moradores</Link>. Cada construtor toca uma obra; os livres aceleram.</p>}
      <div className="panel mb-4 space-y-2.5" data-filtros-obra>
        <div className="text-sm font-bold">O que você precisa?</div>
        <div className="flex flex-wrap gap-1.5"><button aria-pressed={!uso} onClick={() => setUso("")} className={`chip ${uso ? "" : "chip-on"}`}>Tudo</button>{FILTROS.map((f) => <button key={f.k} aria-pressed={uso === f.k} onClick={() => setUso(uso === f.k ? "" : f.k)} className={`chip inline-flex items-center gap-1.5 ${uso === f.k ? "chip-on" : ""}`}><Icon name={f.icon} size={13} />{f.l}</button>)}</div>
        <div className="flex flex-wrap gap-1.5 border-t border-stone-800 pt-2.5">{ESTADOS.map(([k, l]) => <button key={k} aria-pressed={est === k} onClick={() => setEst(k)} className={`chip ${est === k ? "chip-on" : ""}`}>{l} <b className="tabular-nums">{cards.filter((c) => passa(c, uso, k)).length}</b></button>)}</div>
        {filtro && <p className="rounded-lg bg-stone-950 px-3 py-2 text-xs leading-relaxed text-stone-300">{filtro.dica}</p>}
      </div>
      {lista.length === 0 && <p className="panel text-sm text-stone-500">{est === "agora" ? "Nada dá para começar agora com esses filtros: faltam recursos, construtores ou nível da torre." : "Nenhuma construção com esses filtros."}</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lista.map(({ k, d, lvl, prox, cost, itens, locked, max, gate, end }) => (
          <div key={k} data-tut={`build-${k}`} data-predio={k} className="flex flex-col overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/70">
            <div className="relative h-40"><PredioArte k={k} level={lvl} max={d.max} building={!!end} country={v.country} />
              <span className={`absolute left-2 top-2 rounded-lg px-2 py-0.5 text-xs font-bold ${lvl ? "bg-stone-950/85 text-amber-200" : "bg-stone-950/85 text-stone-300"}`}>{k === "casa" ? `${lvl} casa${lvl === 1 ? "" : "s"}` : lvl ? `Nível ${lvl}` : "Não construído"}</span>
              {end && <span className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-amber-950/95 px-2 py-0.5 text-xs font-bold text-amber-200"><Icon name="clock" size={13} />{until(end, now)}</span>}
              {locked && <span className="absolute inset-0 grid place-items-center bg-stone-950/55 text-xs font-bold text-stone-200">Precisa da Torre nível {d.torre}</span>}</div>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div className="flex items-baseline justify-between gap-2"><b>{BUILD_LABEL[k]}</b><span className="text-[11px] text-stone-500">{k === "casa" ? `${lvl * (s.config.house_capacity ?? 12)} vagas` : `até o nível ${d.max}`}</span></div>
              {k !== "casa" && <div className="flex gap-0.5" aria-hidden>{Array.from({ length: d.max }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < lvl ? "bg-amber-400" : i === lvl && end ? "kv-pulse bg-amber-700" : "bg-stone-800"}`} />)}</div>}
              <p className="text-xs leading-snug text-stone-400">{BUILD_DESC[k]}</p>
              <div className="flex flex-wrap gap-1">{FILTROS.filter((f) => f.em.includes(k)).map((f) => <button key={f.k} onClick={() => setUso(f.k)} title={`Ver tudo de ${f.l.toLowerCase()}`} className="inline-flex items-center gap-1 rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300 hover:bg-stone-700"><Icon name={f.icon} size={10} />{f.l}</button>)}</div>
              <div className="mt-auto space-y-2 border-t border-stone-800 pt-2 text-sm">
                {k === "casa" ? <>
                  {fila > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-950/40 px-2 py-1.5 text-xs text-amber-100"><span>1 em obra{fila > 1 ? ` e ${fila - 1} na fila` : ""}{fila > 1 && s.buildings.casa!.each ? `: todas prontas em ${until(new Date(new Date(end!).getTime() + (fila - 1) * s.buildings.casa!.each! * 1000).toISOString(), now)}` : ""}</span><RushButton end={end!} now={now} scrolls={v.scrolls} label="Terminar esta" onClick={() => act("kv_build_now", { p_kind: k }, "Casa pronta!")} /></div>}
                  <div className="flex flex-wrap items-center gap-1.5" data-casas><span className="text-xs text-stone-400">Quantas?</span>
                    <button aria-label="Menos uma casa" className="btn-ghost btn-sm !px-2.5" disabled={n <= 1} onClick={() => setQtd(n - 1)}>−</button><input aria-label="Quantidade de casas" inputMode="numeric" value={n} onChange={(e) => setQtd(Math.max(1, Math.floor(+e.target.value.replace(/\D/g, "")) || 1))} className="w-12 rounded-lg border border-stone-700 bg-stone-950 py-1 text-center text-sm tabular-nums" /><button aria-label="Mais uma casa" className="btn-ghost btn-sm !px-2.5" disabled={n >= cabem} onClick={() => setQtd(n + 1)}>+</button>
                    {[5, 10].map((x) => <button key={x} className={`chip ${n === x ? "chip-on" : ""}`} disabled={cabem < x} onClick={() => setQtd(x)}>{x}</button>)}</div>
                  <div className="flex flex-wrap items-center gap-3"><Res k="wood" v={v.wood} need={cost.wood * n} />{cost.stone > 0 && <Res k="stone" v={v.stone} need={cost.stone * n} />}{cost.ryo > 0 && <Res k="ryo" v={v.ryo} need={cost.ryo * n} />}<span className="text-xs text-stone-500">até {Math.round(horas * 60)} min cada, uma depois da outra</span>
                    <button className="btn btn-sm ml-auto" disabled={builders === 0 || cabem === 0 || v.wood < cost.wood * n} onClick={async () => { const r = await act("kv_build_houses", { p_n: n }, n === 1 ? "Casa em construção." : `${n} casas em construção.`); if (r !== null) setQtd(1); }}>{fila ? "Pôr na fila" : "Construir"}{n > 1 ? ` ${n}` : ""}</button></div>
                  {cabem === 0 && <p className="text-xs text-stone-500">A fila está cheia ({fmt(fila)} casas).</p>}
                </> : locked ? <p className="text-xs text-stone-500">Libera com a Torre do Kage nível {d.torre}.</p> : max ? <p className="text-xs font-bold text-emerald-400">Nível máximo.</p> : end ? <div className="flex items-center justify-between gap-2 text-xs text-stone-400"><span>Subindo para o nível {prox}</span><RushButton end={end} now={now} scrolls={v.scrolls} onClick={() => act("kv_build_now", { p_kind: k }, `${BUILD_LABEL[k]}: obra concluída!`)} /></div>
                  : gate ? <p className="text-xs text-stone-500">O próximo nível precisa da Torre do Kage nível {gate}.</p> : (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    {cost.wood > 0 && <Res k="wood" v={v.wood} need={cost.wood} />}{cost.stone > 0 && <Res k="stone" v={v.stone} need={cost.stone} />}{cost.ryo > 0 && <Res k="ryo" v={v.ryo} need={cost.ryo} />}{itens.map(([it, q]) => <Item key={it} k={it} need={q} s={s} />)}
                    <span className="text-xs text-stone-500">~{(d.hours * prox * ritmo(s)).toFixed(0)} h</span>
                    <button className="btn btn-sm ml-auto" disabled={!livre} title={livre ? "" : "Todos os construtores estão ocupados"} onClick={() => act("kv_build", { p_kind: k }, `Obra iniciada: ${BUILD_LABEL[k]}.`)}>{lvl === 0 ? "Construir" : `Subir para ${prox}`}</button>
                  </div>)}
              </div>
            </div>
          </div>))}
      </div>
    </div>
  );
}
