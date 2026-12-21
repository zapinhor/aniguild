"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Avatar, Item, Modal } from "@/components/ui";
import { ATTR_LABEL, BUILD_LABEL, JOB_LABEL, fmt, itemName, roleLabel, stock, type GameState, type Resident } from "@/lib/kv";

type Mods = { region_mult: number; approval_mult: number; country_food: number; country_fish: number; country_wood: number; country_mine: number;
  farm: number; ferraria: number; regional: string; adult_age: number; food_per_resident: number; income_per_adult: number };

// Mesma conta do banco (kv_process): quanto um morador produz por dia num trabalho.
function perDay(r: Resident, job: string, s: GameState, m: Mods) {
  const j = s.defs.jobs[job];
  if (!j?.res) return 0;
  let x = j.base * (1 + r[j.attr] / 100) * (0.7 + (0.6 * r.happiness) / 100) * m.region_mult * m.approval_mult;
  if (r.traits.includes("preguicoso")) x *= 0.7;
  if (r.traits.includes("prodigio")) x *= 1.1;
  if (job === "agricultor") x *= m.country_food * (1 + 0.2 * m.farm);
  if (job === "pescador") x *= m.country_fish;
  if (job === "lenhador") x *= m.country_wood;
  if (job === "mineiro") x *= m.country_mine;
  if (job === "ferreiro") x *= 1 + 0.25 * (m.ferraria - 1);
  return x;
}
const working = (r: Resident, now: number) => !r.injured_until || new Date(r.injured_until).getTime() < now;

type Res = { k: string; jobs: string[]; how: string; get: string[] };
function resources(m: Mods, s: GameState): Res[] {
  const reg = m.regional;
  const rare = ["cristal_chakra", "metal_meteoro", "pergaminho"];
  const foreign = Object.entries(s.defs.items).filter(([k, d]) => d.kind === "regional" && k !== reg).map(([k]) => k);
  return [
    { k: "food", jobs: ["agricultor", "pescador"], how: "Agricultores (Resistência) e pescadores (Velocidade) colhem comida. Cada adulto come 1 por dia e cada criança 0,5. Sem comida, a felicidade despenca.",
      get: ["Agricultores: +20% por nível de Fazenda", "Pescadores: +10% no País da Água", "Missões rank D de colheita", "Mercado, rotas comerciais e presentes de amigos"] },
    { k: "wood", jobs: ["lenhador"], how: "Lenhadores (Resistência) cortam madeira, usada em quase todas as construções.",
      get: ["Lenhadores (−20% no País da Água)", "Expedições a florestas, campos e ruínas de vilas", "Missão C: proteger a ponte", "Mercado e rotas"] },
    { k: "stone", jobs: ["mineiro"], how: "Mineiros (Resistência) extraem pedra para obras grandes e a muralha.",
      get: ["Mineiros (+10% no País da Terra)", "Expedições a montanhas e campos", "Missão C: proteger a ponte", "Mercado e rotas"] },
    { k: "ryo", jobs: [], how: "O ryō vem dos impostos: cada adulto paga uma parte por dia conforme a taxa. Imposto alto rende mais, mas deixa o povo infeliz.",
      get: ["Impostos (aba Vila)", "Missões — quanto maior o rank, mais ryō", "Vender no mercado", "Saquear outras vilas", "Expedições a fronteiras e ruínas"] },
    { k: reg, jobs: ["coletor"], how: `${itemName(s, reg)} é o recurso típico do seu país. Coletores (Velocidade) juntam um pouco por dia — outros países precisam comprar de você!`,
      get: ["Coletores", "Expedições", "Mercado: venda o excedente caro"] },
    { k: "armas", jobs: ["ferreiro"], how: "Ferreiros (Inteligência) forjam kunais e shurikens. Cada arma gasta 1 ferro. Armas aumentam o poder em missões, ataques e defesa (+0,5% cada, até 30%).",
      get: ["Ferreiros (precisa de Ferraria; +25% por nível acima do 1)", "Expedições a fronteiras e covis", "Saques e mercado"] },
    ...rare.map((k) => ({ k, jobs: [], how: `${itemName(s, k)} é raro: ninguém produz. Serve para treinar moradores, construir e para as missões mais difíceis.`,
      get: ["Expedições perigosas: ruínas, covis, montanhas", "Missões rank A e S", "Mercado (comerciantes não vendem itens raros)"] })),
    ...foreign.map((k) => ({ k, jobs: [], how: `${itemName(s, k)} é produzido em outro país (${s.defs.items[k].country}). Sua vila não produz.`,
      get: ["Comprar no mercado", "Rota comercial com uma vila daquele país", "Presentes de amigos e aliados", "Às vezes em expedições"] })),
  ];
}

export default function Recursos() {
  const { state, act, now } = useGame();
  const s = state!;
  const { data: m } = useRpc<Mods>("kv_production");
  const [sel, setSel] = useState<string>("food");
  const [assign, setAssign] = useState(false);
  const [onlyIdle, setOnlyIdle] = useState(true);
  const v = s.village;
  const living = s.residents.filter((r) => r.status === "morador");
  const adults = living.filter((r) => r.age >= (m?.adult_age ?? 16));

  const list = useMemo(() => (m ? resources(m, s) : []), [m, s]);
  const rate = useMemo(() => {
    const out: Record<string, { h: number; who: { r: Resident; job: string; h: number }[] }> = {};
    if (!m) return out;
    for (const x of list) out[x.k] = { h: 0, who: [] };
    for (const r of adults) {
      if (r.role !== "civil" || !r.job) continue;
      const res = r.job === "coletor" ? m.regional : r.job === "ferreiro" ? "armas" : s.defs.jobs[r.job]?.res;
      if (!res || !out[res]) continue;
      const h = working(r, now) ? perDay(r, r.job, s, m) / 24 : 0;
      out[res].h += h; out[res].who.push({ r, job: r.job, h });
    }
    out.ryo.h = (adults.length * m.income_per_adult * v.tax) / 100 / 24;
    return out;
  }, [m, list, adults, s, v.tax, now]);
  if (!m) return <p className="text-stone-500">Carregando…</p>;

  const eat = (adults.length + (living.length - adults.length) * 0.5) * m.food_per_resident / 24;
  const net = (k: string) => (rate[k]?.h ?? 0) - (k === "food" ? eat : 0) - (k === "ferro" ? rate.armas.h : 0);
  const cur = list.find((x) => x.k === sel) ?? list[0];
  const produced = list.filter((x) => x.jobs.length || x.k === "ryo");
  const others = list.filter((x) => !x.jobs.length && x.k !== "ryo");

  return (
    <div>
      <h1 className="h1">Recursos</h1>
      <p className="sub">Quanto a vila produz por hora, quem produz e como conseguir cada recurso. Toque num recurso para ver os detalhes e colocar moradores para trabalhar nele.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {produced.map((x) => {
          const n = net(x.k); const who = rate[x.k]?.who.length ?? 0;
          return (
            <button key={x.k} onClick={() => setSel(x.k)} className={`rounded-2xl border p-3 text-left transition ${sel === x.k ? "border-red-500 bg-red-950/30" : "border-stone-800 bg-stone-900/60 hover:border-stone-600"}`}>
              <div className="flex items-center justify-between gap-2"><Item k={x.k} bare s={s} /><span className="text-xs tabular-nums text-stone-400">{fmt(stock(v, x.k))}</span></div>
              <div className={`mt-1 text-xl font-black tabular-nums ${n < 0 ? "text-red-400" : n > 0 ? "text-emerald-400" : "text-stone-500"}`}>{n >= 0 ? "+" : ""}{n.toFixed(n !== 0 && Math.abs(n) < 10 ? 2 : 0)}<span className="text-xs font-normal text-stone-500">/h</span></div>
              <div className="text-[11px] text-stone-500">{x.k === "ryo" ? `${adults.length} adultos pagando ${v.tax}%` : `${who} produzindo${x.k === "food" ? ` · consumo ${eat.toFixed(2)}/h` : ""}`}</div>
            </button>
          );
        })}
      </div>
      <details className="mt-2 text-sm"><summary className="cursor-pointer text-stone-400">Outros itens (raros e de outros países)</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">{others.map((x) => (
          <button key={x.k} onClick={() => setSel(x.k)} className={`rounded-lg border px-2 py-1 text-xs ${sel === x.k ? "border-red-500 bg-red-950/30" : "border-stone-800"}`}><Item k={x.k} bare s={s} /> <span className="text-stone-500">{fmt(stock(v, x.k))}</span></button>
        ))}</div>
      </details>

      {cur && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="panel space-y-3">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold"><Item k={cur.k} bare s={s} /></h2><span className="text-sm text-stone-400">estoque <b className="text-stone-100">{fmt(stock(v, cur.k))}</b></span></div>
            <p className="text-sm text-stone-300">{cur.how}</p>
            <div><div className="mb-1 text-xs font-semibold uppercase tracking-wider text-stone-500">Como conseguir</div>
              <ul className="list-inside list-disc space-y-0.5 text-sm text-stone-300">{cur.get.map((g) => <li key={g}>{g}</li>)}</ul></div>
            {cur.k === "food" && eat > (rate.food?.h ?? 0) && <p className="text-sm text-red-400">A vila come mais do que produz! Estoque dura {(() => { const h = v.food / (eat - rate.food.h); return h > 48 ? `${Math.floor(h / 24)} dia(s)` : `${Math.floor(h)} hora(s)`; })()}.</p>}
            {cur.k === "armas" && <p className="text-xs text-amber-300">Ferro em estoque: {fmt(stock(v, "ferro"))} — sem ferro os ferreiros param.</p>}
            {cur.k === "ryo" && <Link href="/" className="btn-ghost btn-sm">Ajustar imposto na Vila</Link>}
            {cur.k !== "ryo" && !cur.jobs.length && <div className="flex gap-2"><Link href="/mercado/" className="btn-ghost btn-sm">Mercado</Link><Link href="/expedicoes/" className="btn-ghost btn-sm">Expedições</Link></div>}
          </div>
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
                    <div className="text-[11px] text-stone-500">{JOB_LABEL[job]} · {ATTR_LABEL[s.defs.jobs[job].attr]} {r[s.defs.jobs[job].attr]} · felicidade {Math.round(r.happiness)}%{r.traits.includes("preguicoso") ? " · preguiçoso" : ""}{!working(r, now) ? " · ferido (parado)" : ""}</div></div>
                  <span className="text-right text-sm font-bold tabular-nums text-emerald-400">+{h.toFixed(2)}<span className="text-[10px] font-normal text-stone-500">/h</span></span>
                  <button title="Tirar do trabalho" className="text-stone-500 hover:text-red-300" onClick={() => act("kv_assign", { p_id: r.id, p_role: "civil", p_job: null }, `${r.name} saiu do trabalho.`)}>×</button>
                </div>
              ))}
              <p className="text-[11px] text-stone-500">Rende mais quem tem o atributo alto e está feliz. Bônus da vila: {m.region_mult > 1 ? `+${Math.round((m.region_mult - 1) * 100)}% (aliança/lendário)` : "nenhum"}{m.approval_mult < 1 ? " · −10% por protestos" : ""}.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={assign && !!cur} onClose={() => setAssign(false)} title={cur ? `Atribuir: ${itemName(s, cur.k)}` : ""}>
        {cur && <>
          <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyIdle} onChange={(e) => setOnlyIdle(e.target.checked)} className="accent-red-600" />Só desocupados</label>
          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto">
            {adults.filter((r) => !r.is_kage && (onlyIdle ? r.role === "civil" && !r.job : !cur.jobs.includes(r.job ?? "")))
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
