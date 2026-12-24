"use client";
// Obra do país: as vilas do mesmo país juntam ryō; pronta a obra, quem ajudou ganha uns dias de bônus nas missões.
import { LOC } from "@/lib/idioma";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Ameaca } from "@/components/Ameaca";
import { ObraCena } from "@/components/ObraCena";
import { useRpc } from "@/components/useRpc";
import { Icon } from "@/components/Icon";
import { COUNTRIES, COUNTRY_NAME, fmt, itemName, until, type Country } from "@/lib/kv";

const REGIONAL: Record<string, string> = { fogo: "ervas", vento: "polvora", agua: "sal", terra: "ferro", raio: "metal_condutor", chuva: "seda", grama: "papel_selo", cachoeira: "ervas" };
type Share = { id: string; name: string; share: number; need: number; gave: number; active: boolean };
type Data = { me: string; country: string; ryo: number; vault: number | null; bonus_until: string | null; next_at: string | null; work: { id: number; name: string; goal: number; got: number; opened_at: string } | null; shares: Share[];
  others: { country: string; name: string; pct: number }[]; past: { id: number; name: string; got: number; done_at: string; gave: number; bonus: boolean; top: string | null }[] };

export default function Obra() {
  const { state } = useGame(), now = useNow(), { data: d, reload } = useRpc<Data>("kv_obra", undefined, 20000);
  if (!d || !state) return <p className="text-stone-500">Carregando…</p>;
  const c = state.config, cap = Math.round((c.mission_cap ?? 0.85) * 100), top = Math.round(((c.mission_cap ?? 0.85) + (c.work_bonus ?? 0.05)) * 100), dias = c.work_days ?? 3;
  if (state.village.master) return <div><h1 className="h1">Meu país</h1><p className="panel text-sm text-amber-300">A vila mestre fica de fora da ameaça e da obra: com ryō infinito, ela terminaria todas sozinha.</p></div>;
  const w = d.work, pct = w ? Math.min(100, (100 * w.got) / Math.max(1, w.goal)) : 100, mine = d.shares.find((x) => x.id === d.me), cor = COUNTRIES[d.country as Country]?.color, on = !!d.bonus_until && new Date(d.bonus_until).getTime() > now;
  const p0 = (n?: number, f = 0) => `+${Math.round((n ?? f) * 100)}%`, ganhos = [["ryo", p0(c.work_ryo, 0.25), "de ryō por hora"], ["wood", p0(c.work_prod, 0.25), "de comida, madeira, pedra e do resto que a vila produz"], ["bag", p0(c.work_reg, 0.5), `de ${itemName(state, REGIONAL[d.country] ?? "sal")}, o recurso típico do país`], ["missoes", `${top}%`, `de chance máxima nas missões, em vez de ${cap}%`]];
  return (
    <div>
      <h1 className="h1">Meu país</h1>
      <p className="sub">O que as vilas do {COUNTRY_NAME[d.country]} fazem juntas: vencer a ameaça da vez e erguer a obra do país.</p>
      <Ameaca />
      <h2 className="mb-1 mt-6 text-lg font-bold">Obra do país</h2>
      <p className="mb-3 text-sm text-stone-400">As vilas do {COUNTRY_NAME[d.country]} juntam ryō para erguer uma obra. Quando ela fica pronta, quem ajudou ganha {dias} dias com tudo isto junto:</p>
      <div data-beneficios className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">{ganhos.map(([ic, a, b]) => <div key={b} className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${on ? "border-emerald-800 bg-emerald-950/20" : "border-stone-800 bg-stone-900/50"}`}><span style={{ color: cor }}><Icon name={ic} size={20} /></span><span className="min-w-0"><b className="block text-lg leading-none text-emerald-300">{a}</b><span className="mt-1 block text-[11px] leading-tight text-stone-400">{b}</span></span></div>)}</div>
      {on && <p data-bonus className="panel mb-4 border-emerald-800 text-sm text-emerald-200"><b>Bônus ativo</b> por mais {until(d.bonus_until!, now)}: produção, ryō e recurso típico já estão maiores, e as equipes que saírem nesse tempo vão até {top}% de chance.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-4">
          <section className="panel overflow-hidden !p-0" data-obra>
            <ObraCena country={d.country} pct={pct} className="aspect-[3/1]" />
            <div className="p-4">
              {w ? <>
                <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-bold">{w.name}</h2><b style={{ color: cor }}>{Math.floor(pct)}%</b></div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-stone-800" role="progressbar" aria-label="Quanto da obra já foi pago" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, background: cor }} /></div>
                <p className="mt-2 text-sm text-stone-400"><b className="text-stone-100">{fmt(w.got)}</b> de {fmt(w.goal)} ryō. A obra não tem prazo: o que foi doado nunca se perde.</p>
              </> : <><h2 className="text-lg font-bold">Nenhuma obra aberta agora</h2><p className="mt-1 text-sm text-stone-400">{d.next_at && new Date(d.next_at).getTime() > now ? <>A próxima começa em <b>{until(d.next_at, now)}</b>.</> : "A próxima começa em instantes."}</p></>}
            </div>
          </section>
          {w && <Doar key={w.id} d={d} mine={mine} reload={reload} />}
        </div>
        <div className="space-y-4">
          {w && <section className="panel"><h2 className="mb-2 font-bold">Vilas nesta obra</h2>
            <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">{d.shares.map((x) => { const p = Math.min(100, (100 * x.gave) / Math.max(1, x.share)), ok = x.gave >= x.need; return (
              <div key={x.id} data-vila className={`rounded-xl border p-2.5 text-sm ${x.id === d.me ? "border-red-600 bg-red-950/30" : "border-stone-800 bg-stone-900/50"}`}>
                <div className="flex items-baseline justify-between gap-2"><b className="min-w-0 truncate">{x.name}</b><span className="shrink-0 tabular-nums text-stone-300">{fmt(x.gave)} ryō</span></div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${p}%`, background: cor }} /></div>
                <div className="mt-1 text-[11px] text-stone-500">{x.active || x.gave > 0 ? `parte: ${fmt(x.share)} · ` : ""}{ok ? <span className="text-emerald-300">vai receber o bônus</span> : x.active ? `faltam ${fmt(x.need - x.gave)} para o bônus` : "parada: não pesa na meta"}</div>
              </div>); })}</div>
          </section>}
          {d.others.length > 0 && <section className="panel"><h2 className="mb-2 font-bold">Nos outros países</h2><div className="space-y-2">{d.others.map((o) => <div key={o.country} className="text-sm">
            <div className="flex justify-between gap-2"><span className="min-w-0 truncate"><b style={{ color: COUNTRIES[o.country as Country]?.color }}>{COUNTRY_NAME[o.country]}</b> <span className="text-stone-400">{o.name}</span></span><span className="tabular-nums">{Math.min(100, o.pct)}%</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${Math.min(100, o.pct)}%`, background: COUNTRIES[o.country as Country]?.color }} /></div></div>)}</div></section>}
          {d.past.length > 0 && <section className="panel"><h2 className="mb-2 font-bold">Obras prontas</h2><div className="max-h-60 space-y-1.5 overflow-y-auto pr-1 text-sm">{d.past.map((p) => <div key={p.id} className="rounded-lg bg-stone-900/60 p-2">
            <b>{p.name}</b> <span className="text-xs text-stone-500">{new Date(p.done_at).toLocaleDateString(LOC)} · {fmt(p.got)} ryō</span>
            <div className="text-xs text-stone-400">Você doou {fmt(p.gave)}{p.bonus ? " e ganhou o bônus" : ""}.{p.top ? ` Quem mais doou: ${p.top}.` : ""}</div></div>)}</div></section>}
        </div>
      </div>
    </div>
  );
}

function Doar({ d, mine, reload }: { d: Data; mine?: Share; reload: () => void }) {
  const { act, state } = useGame(), now = useNow(), [txt, setTxt] = useState(""), [busy, setBusy] = useState(false), w = d.work!;
  // a vila só conta depois de 24 horas cheias da fundação, não na virada do dia
  const entra = new Date(state!.village.created_at).getTime() + 86400000;
  if (!mine) return <section className="panel text-sm text-stone-400" data-espera>{d.vault === null && entra > now
    ? <><h2 className="font-bold text-stone-100">Sua vila ainda não pode doar</h2><p className="mt-1">Ela entra na obra ao completar 24 horas. Faltam <b className="tabular-nums text-amber-200">{until(new Date(entra).toISOString(), now)}</b> ({new Date(entra).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}).</p><p className="mt-1">Se a obra terminar antes disso, a sua vila participa da próxima.</p></>
    : "Sua vila entra nesta obra em instantes."}</section>;
  const falta = Math.ceil(w.goal - w.got), max = Math.max(0, Math.min(Math.floor(d.ryo), falta)), min = Math.min(500, falta), q = Math.min(max, Math.floor(Number(txt.replace(/\D/g, "")) || 0)), need = Math.max(0, Math.ceil(mine.need - mine.gave)), sobra = Math.floor(d.ryo - (d.vault ?? 0) / 2);
  const atalhos: [string, number][] = [["Mínimo do bônus", Math.max(min, need)], ["O que passa de meio cofre", sobra], ["Tudo que falta", falta]];
  return (
    <section className="panel" data-doar>
      <h2 className="font-bold">Doar ryō</h2>
      <p className="mt-1 text-sm text-stone-400">{need > 0 ? <>Faltam <b className="text-amber-200">{fmt(need)} ryō</b> para a sua vila ter direito ao bônus.</> : <span className="text-emerald-300">Sua vila já garantiu o bônus desta obra. Doar mais ajuda a terminar antes.</span>}</p>
      <div className="mt-3 flex flex-wrap gap-2">{atalhos.filter(([n, x]) => x >= min && x <= max && (n !== "Mínimo do bônus" || need > 0)).map(([n, x]) => <button key={n} className="btn-ghost btn-sm" onClick={() => setTxt(String(x))}>{n}: {fmt(x)}</button>)}</div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input className="input w-40" inputMode="numeric" aria-label="Quantos ryō doar" placeholder={`de ${fmt(min)} a ${fmt(max)}`} value={txt} onChange={(e) => setTxt(e.target.value.replace(/\D/g, "").slice(0, 9))} />
        <button className="btn" disabled={busy || q < min || max < min} onClick={async () => { setBusy(true); const r = await act<{ gave: number; done: boolean }>("kv_work_give", { p_qty: q }, "Doação entregue. Obrigado pela ajuda!"); setBusy(false); if (r !== null) { setTxt(""); reload(); } }}>{q >= min ? `Doar ${fmt(q)} ryō` : "Doar"}</button>
      </div>
      <p className="mt-2 text-xs text-stone-500">{max < min ? `Você precisa de pelo menos ${fmt(min)} ryō.` : q >= min ? `Sua vila fica com ${fmt(d.ryo - q)} ryō. A doação não volta.` : `Você tem ${fmt(d.ryo)} ryō.`}</p>
      <details className="mt-3 text-xs text-stone-400"><summary className="cursor-pointer">Como a meta é calculada</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4"><li>Cada vila tem uma parte: um cofre cheio para quem já guarda 200 mil ryō, ou só 10% do cofre para quem ainda está crescendo.</li><li>Vila grande ganha o bônus doando pelo menos 25% da sua parte. Vila em crescimento precisa pagar a parte inteira, que é pequena.</li><li>Vila sem entrar no jogo há 2 dias deixa de pesar na meta.</li></ul></details>
    </section>
  );
}
