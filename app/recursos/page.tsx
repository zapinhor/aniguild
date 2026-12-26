"use client";
import { Preparos } from "@/components/Preparos";
import Link from "next/link";
import { workLevel } from "@/lib/work";
import { useEffect, useMemo, useState } from "react";
import { Extrato } from "@/components/Extrato";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Avatar, Item, Modal } from "@/components/ui";
import { computeProduction, fmtRate, perDay, working, type Mods } from "@/lib/production";
import { ATTR_LABEL, BUILD_LABEL, COUNTRIES, JOB_LABEL, fmt, itemName, roleLabel, stock, type Country, type GameState, type Resident } from "@/lib/kv";

type Res = { k: string; jobs: string[]; how: string; get: string[] };
function resources(m: Mods, s: GameState): Res[] {
  const reg = m.regional;
  return [
    { k: "food", jobs: ["agricultor", "pescador"], how: "Agricultores (Resistência) e pescadores (Velocidade) colhem comida. Cada adulto come 1 por dia e cada criança 0,5. Sem comida, a felicidade despenca.",
      get: ["Agricultores: +20% por nível de Fazenda", "Pescadores: +10% no País da Água", "Missões rank D de colheita", "Mercado, rotas comerciais e presentes de amigos"] },
    { k: "wood", jobs: ["lenhador"], how: "Lenhadores (Resistência) cortam madeira, usada em quase todas as construções.",
      get: ["Lenhadores (−20% no País da Água)", "Expedições a florestas, campos e ruínas de vilas", "Missão C: proteger a ponte", "Mercado e rotas"] },
    { k: "stone", jobs: ["mineiro"], how: "Mineiros (Resistência) extraem pedra para obras grandes e a muralha.",
      get: ["Mineiros (+10% no País da Terra)", "Expedições a montanhas e campos", "Missão C: proteger a ponte", "Mercado e rotas"] },
    { k: "ryo", jobs: [], how: "O ryō vem dos impostos: cada adulto paga uma parte por dia conforme a taxa. Imposto alto rende mais, mas deixa o povo infeliz. Vilas com mais de 40 moradores pagam salário aos ninjas.",
      get: ["Impostos (aba Vila)", "Missões — quanto maior o rank, mais ryō", "Vender no mercado", "Saquear outras vilas", "Expedições a fronteiras e ruínas"] },
    { k: reg, jobs: ["coletor"], how: `${itemName(s, reg)} é o recurso típico do seu país. Coletores (Velocidade) juntam um pouco por dia — outros países precisam comprar de você!`,
      get: ["Coletores", "Expedições", "Mercado: venda o excedente caro"] },
    { k: "armas", jobs: ["ferreiro"], how: "Ferreiros (Inteligência) forjam kunais e shurikens. Cada arma gasta 1 ferro. Armas aumentam o poder em missões, ataques e defesa (+0,5% cada, até 30%).",
      get: ["Ferreiros (precisa de Ferraria; +25% por nível acima do 1)", "Expedições a fronteiras e covis", "Saques e mercado"] },
  ];
}

function Cofre({ s, tax, wage }: { s: GameState; tax: number; wage: number }) {
  const v = s.village, cap = s.vault, c = s.config, n = (f: (r: Resident) => boolean) => s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && !r.is_kage && f(r)).length;
  const rows = [["Genin", c.wage_genin, n((r) => r.rank === 0)], ["Chunin", c.wage_chunin, n((r) => r.rank === 1)], ["Jounin", c.wage_jounin, n((r) => r.rank === 2)], ["Elite", c.wage_elite, n((r) => r.rank >= 3)]] as [string, number, number][];
  return (
    <div data-cofre className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-sm">
      {cap != null ? <div>
        <div className="flex justify-between"><b>Cofre</b><span className="tabular-nums">{fmt(v.ryo)} / {fmt(cap)}</span></div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-800"><div className={`h-full ${v.ryo >= cap ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, (v.ryo / cap) * 100)}%` }} /></div>
        <p className="mt-1 text-xs text-stone-400">{v.ryo >= cap ? <b className="text-amber-300">Cofre cheio: a sobra de impostos e missões compra madeira e pedra sozinha, até {fmt((c.spill_max ?? 250) * (s.buildings.torre?.level ?? 1))} por dia, a {c.spill_price ?? 12} ryō cada. Você também pode doar para a <Link href="/obra/" className="underline">obra do país</Link>. </b> : null}Cada nível da Torre guarda mais {fmt(c.vault_torre ?? 0)} e cada nível do Banco, mais {fmt(c.vault_banco ?? 0)}. O que você já tem nunca é tirado, e vendas entre vilas passam do limite.{Number(v.spill_mat) >= 1 ? ` Até hoje a sobra já virou ${fmt(Number(v.spill_mat))} de madeira e pedra.` : ""}</p>
      </div> : <p className="text-xs text-stone-400">{v.master ? "Esta vila não tem limite no cofre." : "No primeiro dia da vila o cofre não tem limite."}</p>}
      {wage > 0 ? <div><div className="flex justify-between"><b>Salário dos ninjas</b><span className="tabular-nums text-red-300">−{fmt(wage)} por dia</span></div>
        <div className="text-xs text-stone-400">{rows.filter((x) => x[2]).map(([l, q, k]) => `${k} ${l} × ${q}`).join(" · ")}</div>
        <p className="mt-1 text-xs text-stone-400">Os impostos rendem {fmt(tax)} por dia. O salário nunca deixa o cofre abaixo de {fmt(c.wage_floor ?? 3000)}{tax < wage ? ", e a diferença precisa vir de missões e vendas" : ""}.</p></div>
        : !v.master && <p className="text-xs text-stone-400">Vilas com até {c.wage_pop ?? 40} moradores não pagam salário.</p>}
    </div>);
}

export default function Recursos() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const m = useGame().state?.mods ?? null;
  const [sel, setSel] = useState<string>("food");
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("item"); if (q) setSel(q); }, []);
  const [assign, setAssign] = useState(false);
  const [onlyIdle, setOnlyIdle] = useState(true);
  const fa = useSearch(s.residents, s.clans, undefined, { hint: "Pesquisar morador por nome ou clã…" });
  const v = s.village;
  const list = useMemo(() => (m ? resources(m, s) : []), [m, s]);
  const P = useMemo(() => (m ? computeProduction(s, m, now) : null), [m, s, now]);
  if (!m || !P) return <p className="text-stone-500">Carregando…</p>;
  const { rate, eat, net, adults } = P;
  const produced = list.filter((x) => P.keys.includes(x.k));
  const cur = produced.find((x) => x.k === sel) ?? produced[0];

  return (
    <div>
      <h1 className="h1">Recursos</h1>
      <p className="sub">Em cima, o que a sua vila produz: quanto rende por hora, quem produz e como conseguir mais. Embaixo, todos os recursos do mundo ninja — toque em qualquer um para comprar no mercado.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {produced.map((x) => {
          const n = net(x.k); const who = rate[x.k]?.who.length ?? 0;
          return (
            <button key={x.k} onClick={() => setSel(x.k)} className={`rounded-2xl border p-3 text-left transition ${sel === x.k ? "border-red-500 bg-red-950/30" : "border-stone-800 bg-stone-900/60 hover:border-stone-600"}`}>
              <div className="flex items-center justify-between gap-2"><Item k={x.k} bare s={s} /><span className="text-xs tabular-nums text-stone-400">{fmt(stock(v, x.k))}</span></div>
              <div className={`mt-1 text-xl font-black tabular-nums ${n < 0 ? "text-red-400" : n > 0 ? "text-emerald-400" : "text-stone-500"}`}>{fmtRate(n)}<span className="text-xs font-normal text-stone-500">/h</span></div>
              <div className="text-[11px] text-stone-500">{x.k === "ryo" ? `impostos ${fmt(P.tax * 24)}/dia${P.patrol ? ` · patrulha +${fmt(P.patrol * 24)}/dia` : ""}${P.wage ? ` · salários −${fmt(P.wage * 24)}/dia` : ""}` : `${who} produzindo${x.k === "food" ? ` · consumo ${eat.toFixed(2)}/h` : ""}`}</div>
            </button>
          );
        })}
      </div>

      {cur && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="panel space-y-3">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold"><Item k={cur.k} bare s={s} /></h2><span className="text-sm text-stone-400">estoque <b className="text-stone-100">{fmt(stock(v, cur.k))}</b></span></div>
            <p className="text-sm text-stone-300">{cur.how}</p>
            <div><div className="mb-1 text-xs font-semibold uppercase tracking-wider text-stone-500">Como conseguir</div>
              <ul className="list-inside list-disc space-y-0.5 text-sm text-stone-300">{cur.get.map((g) => <li key={g}>{g}</li>)}</ul></div>
            {cur.k === "food" && eat > (rate.food?.h ?? 0) && <p className="text-sm text-red-400">A vila come mais do que produz! Estoque dura {(() => { const h = v.food / (eat - rate.food.h); return h > 48 ? `${Math.floor(h / 24)} dia(s)` : `${Math.floor(h)} hora(s)`; })()}.</p>}
            {cur.k === "armas" && <p className="text-xs text-amber-300">Ferro em estoque: {fmt(stock(v, "ferro"))} — sem ferro os ferreiros param.</p>}
            {cur.k === "ryo" && <Cofre s={s} tax={P.tax * 24} wage={P.wage * 24} />}
            {cur.k === "ryo" && <Link href="/" className="btn-ghost btn-sm">Ajustar imposto na Vila</Link>}
          </div>
          {cur.k === "ryo" && <div className="panel"><h2 className="mb-3 font-bold">Entradas e saídas</h2><Extrato /></div>}
          {cur.jobs.length > 0 && (
            <div className="panel space-y-2">
              <div className="flex items-center justify-between"><h2 className="font-bold">Quem produz ({rate[cur.k]?.who.length ?? 0})</h2>
                <button className="btn btn-sm" onClick={() => setAssign(true)}><Icon name="moradores" size={15} />Atribuir morador</button></div>
              {cur.jobs.map((j) => { const need = s.defs.jobs[j].need; return need && !s.buildings[need]?.level ? <p key={j} className="text-xs text-amber-300">{JOB_LABEL[j]} precisa de {BUILD_LABEL[need]}. <Link href="/construcoes/" className="underline">Construir</Link></p> : null; })}
              {(rate[cur.k]?.who ?? []).length === 0 && <p className="text-sm text-stone-500">Ninguém trabalha com isso ainda.</p>}
              {(rate[cur.k]?.who ?? []).sort((a, b) => b.h - a.h).map(({ r, job, h }) => (
                <div key={r.id} className="flex items-center gap-2 rounded-lg border border-stone-800 p-2 text-sm">
                  <Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={32} />
                  <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.name}</div>
                    <div className="text-[11px] text-stone-500">{JOB_LABEL[job]} · <b className="text-amber-200">nível {workLevel(r, job)}</b> · {ATTR_LABEL[s.defs.jobs[job].attr]} {r[s.defs.jobs[job].attr]} · felicidade {Math.round(r.happiness)}%{r.traits.includes("preguicoso") ? " · preguiçoso" : ""}{!working(r, now) ? " · ferido (parado)" : ""}</div></div>
                  <span className="text-right text-sm font-bold tabular-nums text-emerald-400">+{h.toFixed(2)}<span className="text-[10px] font-normal text-stone-500">/h</span></span>
                  <button title="Tirar do trabalho" className="text-stone-500 hover:text-red-300" onClick={() => act("kv_assign", { p_id: r.id, p_role: "civil", p_job: null }, `${r.name} saiu do trabalho.`)}>×</button>
                </div>
              ))}
              <p className="text-[11px] text-stone-500">Rende mais quem tem o atributo alto, está feliz e tem mais horas no trabalho (+8% por nível, até o 10). Multiplicador da vila: ×{m.region_mult.toFixed(1)} (produção 3×, início acelerado, alianças e lendários){m.approval_mult < 1 ? " · −10% por protestos" : ""}.</p>
            </div>
          )}
        </div>
      )}

      <Preparos />
      <AllResources s={s} produced={P.keys} />

      <Modal open={assign && !!cur} onClose={() => setAssign(false)} title={cur ? `Atribuir: ${itemName(s, cur.k)}` : ""}>
        {cur && <>
          <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyIdle} onChange={(e) => setOnlyIdle(e.target.checked)} className="accent-red-600" />Só desocupados</label>
          {fa.box}
          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto">
            {adults.filter((r) => (!fa.q || fa.shown.some((x) => x.id === r.id)) && !r.is_kage && (onlyIdle ? r.role === "civil" && !r.job : !cur.jobs.includes(r.job ?? "")))
              .sort((a, b) => perDay(b, cur.jobs[0], s, m) - perDay(a, cur.jobs[0], s, m)).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-800 p-2 text-sm">
                <Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={32} />
                <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.name}</div>
                  <div className="text-[11px] text-stone-500">{Math.floor(r.age)}a · {roleLabel(r)}{r.role === "ninja" && r.age >= 30 ? " · 30+ não troca de papel" : ""}</div></div>
                {cur.jobs.map((j) => {
                  const need = s.defs.jobs[j].need; const locked = !!need && !s.buildings[need]?.level;
                  return (
                    <button key={j} disabled={locked} className="btn-ghost btn-sm" title={locked ? `Precisa de ${BUILD_LABEL[need!]}` : ""}
                      onClick={() => act("kv_assign", { p_id: r.id, p_role: "civil", p_job: j }, `${r.name} agora é ${JOB_LABEL[j]}.`)}>
                      {JOB_LABEL[j]} <span className="text-emerald-400">+{(perDay(r, j, s, m) / 24).toFixed(2)}/h</span>
                    </button>
                  );
                })}
              </div>
            ))}
            {onlyIdle && !adults.some((r) => r.role === "civil" && !r.job && !r.is_kage) && <p className="text-sm text-stone-500">Nenhum desocupado. Desmarque a opção para tirar alguém de outro trabalho.</p>}
          </div>
        </>}
      </Modal>
    </div>
  );
}

const KIND: Record<string, [string, string]> = { basico: ["Básicos", "#a8a29e"], regional: ["Regionais", "#38bdf8"], produzido: ["Produzidos", "#f97316"], raro: ["Raros", "#e879f9"], terra: ["Terras raras", "#2dd4bf"], fragmento: ["Fragmentos", "#fbbf24"] };
function where(s: GameState, k: string, d: { kind: string; country?: string | null }, produced: string[]) {
  if (produced.includes(k)) return "sua vila produz";
  if (d.kind === "terra") return "terras raras e raids";
  if (d.kind === "fragmento") return "raids e Grande Guerra";
  if (d.kind === "raro") return "expedições perigosas e jogadores";
  if (d.country) return `típico do ${COUNTRIES[d.country as Country]?.name ?? ({ chuva: "País da Chuva", grama: "País da Grama", ondas: "País das Ondas", cachoeira: "País da Cachoeira" } as Record<string, string>)[d.country] ?? d.country}`;
  if (k === "armas") return "ferreiros (precisa de Ferraria)";
  return "mercado e expedições";
}
function AllResources({ s, produced }: { s: GameState; produced: string[] }) {
  const items = Object.entries(s.defs.items);
  return (
    <section className="mt-8">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Icon name="bag" size={18} />Todos os recursos</h2>
      <p className="mb-3 text-xs text-stone-500">Tudo que existe no jogo, mesmo o que você ainda não tem ou não consegue produzir. Toque para abrir no mercado.</p>
      {Object.entries(KIND).map(([kind, [label, color]]) => {
        const list = items.filter(([, d]) => d.kind === kind);
        if (!list.length) return null;
        return (
          <div key={kind} className="mb-3">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color }}>{label}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {list.map(([k, d]) => {
                const have = stock(s.village, k); const mine = produced.includes(k);
                return (
                  <Link key={k} href={`/mercado/?item=${k}`} className={`group rounded-xl border p-2.5 transition hover:-translate-y-0.5 hover:border-orange-600 ${have > 0 ? "border-stone-700 bg-stone-900/70" : "border-stone-800 bg-stone-950/60"}`}>
                    <div className="flex items-center justify-between gap-2"><Item k={k} bare s={s} />{mine && <span className="rounded bg-emerald-950 px-1 text-[9px] font-bold text-emerald-300">produz</span>}</div>
                    <div className={`mt-1 text-lg font-black tabular-nums ${have > 0 ? "" : "text-stone-600"}`}>{fmt(have)}</div>
                    <div className="truncate text-[10px] text-stone-500">{where(s, k, d, produced)}</div>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-orange-300 opacity-70 group-hover:opacity-100"><Icon name="mercado" size={11} />comprar no mercado</div>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
