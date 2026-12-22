"use client";
// Reserva natural: cada país tem a sua. Alugue um lote de outra vila, monte uma estação e traga a carga pela estrada, com guardas de escolta da vila dona.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { RESERVA, ReservaCena } from "@/components/ReservaCena";
import { useRpc } from "@/components/useRpc";
import { Avatar, Item, SpecTag, Tabs } from "@/components/ui";
import { COUNTRIES, JOB_LABEL, age, fmt, itemName, until, type Country, type Resident } from "@/lib/kv";
import { SPEC, fitness, workBonus, workLevel } from "@/lib/work";

type Cost = Partial<Record<"wood" | "stone" | "ryo", number>>;
type Lease = { id: number; status: "aberta" | "ativa"; owner: string; tenant: string | null; by: string; ryo: number; days: number; renew: boolean; expires_at: string; until: string | null; level: number; up_until: string | null; stock: number; rate: number; full: number; unit: number; slots: number; next_slots: number; crew: { id: number; from: string }[]; next_rate: number;
  auto: boolean; auto_guards: number; item: string; country: string; owner_name: string; tenant_name: string | null; mins: number; risk: number; guards: number; gpower: number[]; price: number; escort_auto: boolean };
type Cargo = { id: number; lease: number; mine: boolean; item: string; qty: number; ask: number; offer: number; status: "pedido" | "estrada" | "entregue" | "atacada"; attacked: boolean; lost: number; departs: string | null; arrives: string | null; created_at: string; from: string; from_country: string; to: string; to_country: string; guards: Resident[] };
type Vila = { id: string; name: string; country: string; free: number; plots: number; mins: number; guards: number; price: number; auto: boolean; embargo: { tag: string; mine: boolean } | null };
type Data = { me: string; country: string; torre: number; ryo: number; wood: number; stone: number; plots: number; free: number; delegacia: number; cfg: { price: number; auto: boolean }; costs: Cost[]; villages: Vila[]; leases: Lease[]; cargo: Cargo[] };
type Tab = "estacoes" | "alugar" | "minha";

const COST: Record<string, string> = { wood: "madeira", stone: "pedra", ryo: "ryō" };
const dur = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}min` : ""}`);
const color = (c?: string | null) => COUNTRIES[c as Country]?.color ?? "#a8a29e";
const chance = (a: number, b: number) => Math.min(0.9, Math.max(0.1, 1 / (1 + Math.pow(b / Math.max(1, a), 1.7))));
// chance de a carga chegar inteira: ou ninguém ataca, ou os guardas vencem (bandidos têm de 120 a 380 de poder)
const safe = (l: Lease, n: number) => { const p = l.gpower.slice(0, n).reduce((a, b) => a + b, 0); const w = p ? [140, 190, 250, 310, 360].reduce((a, b) => a + chance(p, b), 0) / 5 : 0; return Math.round((1 - l.risk + l.risk * w) * 100); };

export default function Reserva() {
  const { state } = useGame(), { data, reload } = useRpc<Data>("kv_reserva", undefined, 20000), [tab, setTab] = useState<Tab>("estacoes"), [alvo, setAlvo] = useState("");
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("vila"); if (q) { setAlvo(q); setTab("alugar"); } }, []);
  if (!data || !state) return <p className="text-stone-500">Carregando…</p>;
  if (state.village.master) return <div><h1 className="h1">Reserva natural</h1><p className="panel text-sm text-amber-300">A vila mestre fica de fora da reserva: com ryō infinito, ninguém conseguiria disputar os lotes com ela.</p></div>;
  const mine = data.leases.filter((l) => l.tenant === data.me && l.status === "ativa"), ask = data.leases.filter((l) => l.owner === data.me && l.status === "aberta" && l.by !== data.me).length + data.cargo.filter((c) => !c.mine && c.status === "pedido").length;
  return (
    <div>
      <h1 className="h1">Reserva natural</h1>
      <p className="sub">Cada país tem uma fonte que só existe nele. Alugue um lote de outra vila, monte a sua estação, mande trabalhadores da sua vila e traga a carga para casa. Bandidos rondam a estrada: contrate guardas de escolta da vila dona.</p>
      <Tabs value={tab} onChange={setTab} items={[["estacoes", `Minhas estações (${mine.length})`], ["alugar", "Alugar um lote"], ["minha", `Minha reserva${ask ? ` (${ask})` : ""}`]]} />
      {data.torre < 2 && <p className="panel mb-3 text-sm text-amber-300">Para usar as reservas, sua vila precisa da Torre do Kage nível 2.</p>}
      {tab === "estacoes" && <Estacoes d={data} mine={mine} reload={reload} go={() => setTab("alugar")} />}
      {tab === "alugar" && <Alugar d={data} alvo={alvo} setAlvo={setAlvo} reload={reload} done={() => setTab("estacoes")} />}
      {tab === "minha" && <Minha d={data} reload={reload} />}
    </div>
  );
}

function Estrada({ list, d, reload }: { list: Cargo[]; d: Data; reload: () => void }) {
  const { act, state } = useGame(), now = useNow(), s = state!;
  if (!list.length) return null;
  return <section className="panel"><h2 className="mb-2 font-bold">Cargas</h2><div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">{list.map((c) => { const a = c.departs ? new Date(c.departs).getTime() : 0, b = c.arrives ? new Date(c.arrives).getTime() : 1, p = c.status === "estrada" ? Math.min(100, Math.max(0, ((now - a) / (b - a)) * 100)) : 100; return (
    <div key={c.id} data-carga={c.status} className="rounded-xl border border-stone-800 bg-stone-900/50 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><Item k={c.item} q={c.qty} s={s} /><span className="text-xs text-stone-400">{c.from} → {c.to}</span>
        <span className={`ml-auto text-xs font-bold ${c.status === "atacada" ? "text-red-300" : c.status === "entregue" ? "text-emerald-300" : "text-amber-200"}`}>{c.status === "pedido" ? "esperando resposta da escolta" : c.status === "estrada" ? `chega em ${until(c.arrives!, now)}` : c.status === "atacada" ? `bandidos levaram ${fmt(c.lost)}` : c.attacked ? "atacada, mas chegou inteira" : "chegou inteira"}</span></div>
      {c.status === "estrada" && <div className="relative mt-3 h-2 rounded-full bg-stone-800"><div className="h-2 rounded-full" style={{ width: `${p}%`, background: color(c.from_country) }} /><span className="absolute -top-2.5 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full border border-stone-600 bg-stone-900 text-amber-200" style={{ left: `clamp(14px, ${p}%, calc(100% - 14px))` }}><Icon name="bag" size={14} /></span></div>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-400">{c.guards.length ? <><span className="flex -space-x-2">{c.guards.map((g) => <Avatar key={g.id} r={g} size={26} />)}</span>{c.guards.map((g) => g.name.split(" ")[0]).join(", ")} na escolta</> : c.status === "pedido" ? `${c.ask} guarda(s) por ${fmt(c.offer)} ryō` : "sem escolta"}
        {c.status === "pedido" && (c.mine ? <button className="btn-ghost btn-sm ml-auto" onClick={async () => { if (await act("kv_cargo_cancel", { p_id: c.id }, "Pedido cancelado. A carga e o ryō voltaram.") !== null) reload(); }}>Cancelar</button> : <span className="ml-auto flex gap-2"><button className="btn btn-sm" onClick={async () => { if (await act("kv_cargo_answer", { p_id: c.id, p_ok: true }, "Os guardas saíram com a carga!") !== null) reload(); }}>Aceitar</button><button className="btn-ghost btn-sm" onClick={async () => { if (await act("kv_cargo_answer", { p_id: c.id, p_ok: false }, "Pedido recusado.") !== null) reload(); }}>Recusar</button></span>)}</div>
    </div>); })}</div></section>;
}

function Estacoes({ d, mine, reload, go }: { d: Data; mine: Lease[]; reload: () => void; go: () => void }) {
  const open = d.leases.filter((l) => l.status === "aberta" && l.by === d.me && l.owner !== d.me), { act } = useGame(), now = useNow();
  return (
    <div className="space-y-4">
      {!mine.length && <div className="panel text-center"><p className="text-sm text-stone-400">Você ainda não tem estações em outros países.</p><button className="btn mt-3" onClick={go}>Alugar um lote</button></div>}
      <div className="grid items-start gap-4 lg:grid-cols-2">{mine.map((l) => <Estacao key={l.id} l={l} d={d} reload={reload} />)}</div>
      {open.length > 0 && <section className="panel space-y-2"><h2 className="font-bold">Propostas esperando resposta</h2>{open.map((l) => <div key={l.id} className="flex flex-wrap items-center gap-2 text-sm"><b>{l.owner_name}</b><span className="text-stone-400">{RESERVA[l.country]?.n} · {fmt(l.ryo)} ryō por {l.days} dias · vence em {until(l.expires_at, now)}</span><button className="btn-ghost btn-sm ml-auto" onClick={async () => { if (await act("kv_lease_cancel", { p_id: l.id }, "Proposta cancelada. O ryō voltou.") !== null) reload(); }}>Cancelar</button></div>)}</section>}
      <Estrada list={d.cargo.filter((c) => c.mine)} d={d} reload={reload} />
    </div>
  );
}

function Estacao({ l, d, reload }: { l: Lease; d: Data; reload: () => void }) {
  const { act, state, toast } = useGame(), now = useNow(), s = state!;
  const [want, setN] = useState(Math.min(l.guards, 2)), [deal, setDeal] = useState(!l.escort_auto), [offer, setOffer] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const n = deal ? want : Math.min(want, l.guards), cap = l.full * 24, cost = d.costs[l.level], up = !!l.up_until, need = Object.entries(cost ?? {}) as [keyof Cost, number][], short = need.some(([k, v]) => d[k] < v), out = d.cargo.filter((c) => c.lease === l.id && (c.status === "estrada" || c.status === "pedido")).length;
  const run = async (fn: string, args: Record<string, unknown>, ok: string) => { setBusy(true); const r = await act<string>(fn, args, ok); setBusy(false); if (r !== null) reload(); return r; };
  const total = deal ? offer ?? l.price * n : l.price * n;
  async function send() {
    setBusy(true); const r = await act<string>("kv_cargo_send", { p_lease: l.id, p_guards: n, p_offer: n && deal ? total : null }); setBusy(false);
    if (r === null) return; toast(r === "pedido" ? `Proposta enviada a ${l.owner_name}. A carga espera a resposta.` : "A carga pegou a estrada!", "ok"); reload();
  }
  return (
    <div data-estacao={l.id} className="panel overflow-hidden !p-0">
      <ReservaCena country={l.country} posts={[{ level: l.level, color: color(d.country), mine: true }]} className="h-28" />
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-baseline gap-x-2"><b className="text-lg">{RESERVA[l.country]?.n}</b><span className="text-xs text-stone-400">de {l.owner_name}</span><span className="ml-auto text-xs text-stone-400">aluguel acaba em {until(l.until!, now)}</span></div>
        {l.level > 0 && <div><div className="flex flex-wrap items-center justify-between gap-2 text-sm"><Item k={l.item} q={Math.floor(l.stock)} s={s} /><span className="text-xs text-stone-400">estação nível {l.level} · <b className={l.rate ? "text-emerald-300" : "text-amber-300"}>+{l.rate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}/h</b> · cabem {fmt(Math.round(cap))}</span></div><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-800"><div className="h-2" style={{ width: `${Math.min(100, (l.stock / cap) * 100)}%`, background: color(l.country) }} /></div>{l.stock >= cap && <p className="mt-1 text-xs text-amber-300">Depósito cheio: a extração parou até você enviar a carga.</p>}</div>}
        {l.level > 0 && <Equipe l={l} reload={reload} />}
        {up ? <p className="rounded-lg bg-stone-900 p-2.5 text-sm text-amber-200"><Icon name="construcoes" size={14} className="mr-1 inline" />Obra do nível {l.level + 1}: pronta em {until(l.up_until!, now)}</p>
          : cost && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-800 p-2.5 text-xs"><span className="text-stone-400">{l.level ? `Nível ${l.level + 1}` : "Construir a estação"}: {l.next_slots} vagas, até +{l.next_rate.toLocaleString("pt-BR")}/h · {need.map(([k, v], i) => <span key={k} className={d[k] < v ? "text-red-400" : "text-stone-200"}>{i ? ", " : ""}{fmt(v)} {COST[k]}</span>)} · {2 * (l.level + 1)}h de obra</span><button className={`${l.level ? "btn-ghost" : "btn"} btn-sm ml-auto`} disabled={busy || short} onClick={() => run("kv_station_build", { p_id: l.id }, "Obra começou!")}>{l.level ? "Melhorar estação" : "Construir"}</button></div>}
        {l.level > 0 && <div className="space-y-2.5 rounded-xl border border-stone-800 p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 text-sm"><b>Enviar a carga</b><span className="text-xs text-stone-400">viagem de {dur(l.mins)} · {Math.round(l.risk * 100)}% de risco de ataque</span></div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs"><span className="text-stone-400">Guardas:</span>{[0, 1, 2, 3, 4].map((x) => <button key={x} data-guardas={x} disabled={x > l.guards && !deal} title={x > l.guards ? "Não há tantos guardas de prontidão" : ""} className={`chip ${n === x ? "chip-on" : ""} disabled:opacity-35`} onClick={() => { setN(x); setOffer(null); }}>{x || "nenhum"}</button>)}<span className="text-stone-500">{l.guards} de prontidão</span></div>
          {n > 0 && <div className="flex flex-wrap items-center gap-1.5 text-xs"><button className={`chip ${!deal ? "chip-on" : ""} disabled:opacity-35`} disabled={!l.escort_auto} title={l.escort_auto ? "" : "Essa vila só trabalha com negociação"} onClick={() => { setDeal(false); setN(Math.min(n, l.guards)); }}>Preço da vila: {fmt(l.price)} por guarda</button><button data-negociar className={`chip ${deal ? "chip-on" : ""}`} onClick={() => setDeal(true)}>Negociar</button>
            {deal && <label className="flex items-center gap-1.5 text-stone-400">Total<input data-oferta type="number" min={20} value={total || ""} onChange={(e) => setOffer(Math.max(0, Math.floor(+e.target.value) || 0))} className="w-24 rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm text-stone-100" />ryō</label>}</div>}
          <p className="text-xs text-stone-400">Chance de chegar inteira: <b className={safe(l, n) >= 75 ? "text-emerald-300" : safe(l, n) >= 60 ? "text-amber-300" : "text-red-300"}>{safe(l, n)}%</b>{n === 0 ? ". Sem escolta, um ataque leva de 40% a 80% da carga." : deal ? ". A vila dona tem 12 horas para responder." : ". Os guardas saem na hora."}</p>
          <button className="btn w-full" disabled={busy || l.stock < 10 || out >= 3 || (n > 0 && total > d.ryo) || (n > 0 && deal && total < 20)} onClick={send}>{l.stock < 10 ? "Junte pelo menos 10 unidades" : out >= 3 ? "3 cargas já a caminho" : n > 0 && total > d.ryo ? "Falta ryō" : n === 0 ? `Enviar ${fmt(Math.floor(l.stock))} sem escolta` : deal ? `Propor ${fmt(total)} ryō` : `Contratar e enviar: ${fmt(total)} ryō`}</button>
          <label className="flex items-start gap-2 text-xs text-stone-400"><input type="checkbox" className="mt-0.5" checked={l.auto} disabled={busy} onChange={(e) => run("kv_station_auto", { p_id: l.id, p_on: e.target.checked, p_guards: n }, e.target.checked ? "Envio automático ligado." : "Envio automático desligado.")} /><span>Enviar sozinho sempre que juntar {fmt(Math.max(10, Math.ceil(l.full * 6)))}{l.auto ? l.auto_guards ? `, com ${l.auto_guards} guarda(s) ao preço da vila. Se faltar guarda ou ryō, a carga espera.` : ", sem escolta." : n ? `, com ${n} guarda(s) ao preço da vila.` : ", sem escolta."}</span></label>
        </div>}
        <div className="flex flex-wrap gap-2">{l.renew ? <button className="btn-ghost btn-sm" disabled={busy || d.ryo < l.ryo || new Date(l.until!).getTime() - now > l.days * 864e5} title={new Date(l.until!).getTime() - now > l.days * 864e5 ? "Já renovado" : ""} onClick={() => { if (confirm(`Renovar por mais ${l.days} dias por ${fmt(l.ryo)} ryō?`)) run("kv_lease_renew", { p_id: l.id }, "Aluguel renovado!"); }}>Renovar {l.days} dias: {fmt(l.ryo)} ryō</button> : <span className="self-center text-xs text-amber-300">A vila dona não vai renovar.</span>}
          <button className="btn-ghost btn-sm ml-auto text-red-300" disabled={busy} onClick={() => { if (confirm("Devolver o lote? A estação é desmontada e o aluguel não volta.")) run("kv_lease_leave", { p_id: l.id }, "Lote devolvido."); }}>Devolver</button></div>
      </div>
    </div>
  );
}

// quem trabalha na estação: civis da própria vila, que viajam até lá e deixam a função de casa enquanto durar
const mult = (r: Resident) => (1 + 0.08 * (workLevel(r, "extracao") - 1)) * (r.spec && ["mineiro", "coletor", "lenhador"].includes(r.spec) ? SPEC : 1) * (1 + r.def / 100) * (0.7 + (0.6 * r.happiness) / 100) * (r.traits.includes("preguicoso") ? 0.7 : 1) * (r.traits.includes("prodigio") ? 1.1 : 1);
function Equipe({ l, reload }: { l: Lease; reload: () => void }) {
  const { act, state } = useGame(), now = useNow(), s = state!, [open, setOpen] = useState(false), [sel, setSel] = useState<number[] | null>(null), [busy, setBusy] = useState(false);
  const t = (x?: string | null) => (x ? new Date(x).getTime() : 0), crew = l.crew.map((c) => ({ ...c, r: s.residents.find((r) => r.id === c.id) })).filter((c) => c.r) as { id: number; from: string; r: Resident }[], staff = [s.village.director_id, ...(s.village.prof_ids ?? [])];
  const can = s.residents.filter((r) => r.status === "morador" && r.role === "civil" && !r.is_kage && age(r) >= 16 && !staff.includes(r.id) && (r.station_id === l.id || (!r.station_id && t(r.busy_until) <= now && t(r.injured_until) <= now))).sort((a, b) => mult(b) - mult(a) || a.id - b.id);
  const cur = sel ?? crew.map((c) => c.id), f = useSearch(can, s.clans), gain = (r: Resident) => l.unit * mult(r), num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }), total = can.filter((r) => cur.includes(r.id)).reduce((a, r) => a + gain(r), 0), back = crew.filter((c) => !cur.includes(c.id)).length, news = cur.filter((id) => !crew.some((c) => c.id === id)).length;
  const toggle = (id: number) => setSel(cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < l.slots ? [...cur, id] : cur);
  return (
    <div data-equipe className="space-y-2.5 rounded-xl border border-stone-800 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm"><b>Trabalhadores</b><span className={`text-xs ${crew.length ? "text-stone-400" : "text-amber-300"}`}>{crew.length} de {l.slots} vagas</span><button data-gerir className={`${crew.length || open ? "btn-ghost" : "btn"} btn-sm ml-auto`} onClick={() => { setOpen(!open); setSel(null); }}>{open ? "Fechar" : crew.length ? "Trocar equipe" : "Mandar trabalhadores"}</button></div>
      {!crew.length && !open && <p className="text-xs text-amber-300">Ninguém trabalhando: a estação está parada.</p>}
      {crew.length > 0 && !open && <div className="space-y-1.5">{crew.map(({ r, from }) => <div key={r.id} className="flex items-center gap-2 text-sm"><Avatar r={r} size={30} /><span className="min-w-0 flex-1 truncate">{r.name}</span><span className="text-xs text-stone-400">{t(from) > now ? `chega em ${until(from, now)}` : t(r.injured_until) > now ? "ferido, sem render" : <>nível {workLevel(r, "extracao")} · <b className="text-emerald-300">+{num(gain(r))}/h</b></>}</span></div>)}</div>}
      {open && <>
        <p className="text-xs text-stone-400">Só civis da sua vila. A viagem leva {dur(l.mins)} e, enquanto estiverem lá, eles não produzem em casa. Resistência, felicidade e experiência aumentam o rendimento; mineiros, coletores e lenhadores por especialidade rendem 50% a mais.</p>
        <div>{f.box}<div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">{f.shown.slice(0, 80).map((r) => { const on = cur.includes(r.id); return <button key={r.id} data-extrator disabled={!on && cur.length >= l.slots} onClick={() => toggle(r.id)} className={`flex w-full items-center gap-2 rounded-lg border p-1.5 text-left text-sm ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800"} disabled:opacity-40`}><Avatar r={r} size={32} /><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="flex flex-wrap items-center gap-1 text-[11px] text-stone-400">{r.station_id ? "já está na estação" : r.job ? JOB_LABEL[r.job] : "sem trabalho"}<SpecTag r={r} /></span></span><b className="text-xs text-emerald-300">+{num(gain(r))}/h</b></button>; })}{!can.length && <p className="text-sm text-stone-500">Nenhum civil livre agora.</p>}</div></div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400"><span>{cur.length} de {l.slots} · <b className="text-emerald-300">+{num(total)}/h</b>{news ? ` · ${news} ${news === 1 ? "vai" : "vão"}` : ""}{back ? ` · ${back} ${back === 1 ? "volta" : "voltam"}` : ""}</span><button className="btn-ghost btn-sm ml-auto" onClick={() => setSel(can.slice(0, l.slots).map((r) => r.id))}>Escolher os melhores</button>
          <button data-mandar className="btn btn-sm" disabled={busy || (!news && !back)} onClick={async () => { setBusy(true); const r = await act("kv_station_staff", { p_id: l.id, p_ids: cur }, news ? "Os trabalhadores pegaram a estrada!" : "Os trabalhadores estão voltando para casa."); setBusy(false); if (r !== null) { setOpen(false); setSel(null); reload(); } }}>Confirmar</button></div></>}
    </div>
  );
}

function Alugar({ d, alvo, setAlvo, reload, done }: { d: Data; alvo: string; setAlvo: (x: string) => void; reload: () => void; done: () => void }) {
  const { act, state } = useGame(), s = state!, [pais, setPais] = useState(""), [days, setDays] = useState(7), [ryo, setRyo] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const ads = d.leases.filter((l) => l.status === "aberta" && !l.tenant && l.owner !== d.me), list = d.villages.filter((v) => !pais || v.country === pais).sort((a, b) => a.mins - b.mins), val = ryo ?? days * 200;
  const item = (c: string) => s.defs.items && Object.entries(s.defs.items).find(([, x]) => (x as { country?: string }).country === c)?.[0];
  const take = async (l: Lease) => { if (!confirm(`Alugar por ${fmt(l.ryo)} ryō durante ${l.days} dias?`)) return; setBusy(true); const r = await act("kv_lease_take", { p_id: l.id }, "O lote é seu! Construa a estação."); setBusy(false); if (r !== null) { reload(); done(); } };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5"><button className={`chip ${!pais ? "chip-on" : ""}`} onClick={() => setPais("")}>Todos os países</button>{Object.keys(RESERVA).map((c) => <button key={c} className={`chip ${pais === c ? "chip-on" : ""}`} onClick={() => setPais(c)}>{COUNTRIES[c as Country].name.replace("País d", "D").replace(/^D[aeo] /, "")}: {itemName(s, item(c) ?? "")}</button>)}</div>
      {ads.filter((l) => !pais || l.country === pais).length > 0 && <section><h2 className="mb-2 font-bold">Lotes anunciados</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{ads.filter((l) => !pais || l.country === pais).map((l) => <div key={l.id} data-anuncio className="panel overflow-hidden !p-0"><ReservaCena country={l.country} posts={[{ level: 0, color: color(l.country) }]} className="h-20" /><div className="space-y-2 p-3 text-sm"><b>{RESERVA[l.country]?.n}</b><p className="text-xs text-stone-400">{l.owner_name} · {itemName(s, l.item)} · viagem de {dur(l.mins)}</p><div className="flex items-center justify-between gap-2"><span><b className="text-amber-200">{fmt(l.ryo)} ryō</b> <span className="text-xs text-stone-400">por {l.days} dias</span></span><button className="btn btn-sm" disabled={busy || d.torre < 2 || d.ryo < l.ryo} onClick={() => take(l)}>{d.ryo < l.ryo ? "Falta ryō" : "Alugar"}</button></div></div></div>)}</div></section>}
      <section><h2 className="mb-2 font-bold">Propor a uma vila</h2>
        <div className="max-h-[65vh] space-y-2 overflow-y-auto pr-1">{list.map((v) => { const on = alvo === v.id; return (
          <div key={v.id} className={`rounded-xl border p-3 ${on ? "border-orange-500 bg-orange-950/20" : "border-stone-800 bg-stone-900/50"}`}>
            <button data-vila={v.id} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left text-sm disabled:opacity-50" disabled={!v.free || !!v.embargo} onClick={() => { setAlvo(on ? "" : v.id); setRyo(null); }}><span className="h-3 w-3 rounded-full" style={{ background: color(v.country) }} /><b>{v.name}</b><span className="text-xs text-stone-400">{RESERVA[v.country]?.n} · {itemName(s, item(v.country) ?? "")}{v.country === d.country ? " (o mesmo do seu país)" : ""}</span>
              <span className="ml-auto text-xs text-stone-400">{v.embargo ? <b className="text-amber-300">embargo da aliança [{v.embargo.tag}]</b> : v.free ? `${v.free} de ${v.plots} lotes livres` : "sem lote livre"} · {dur(v.mins)} · {v.guards} guarda(s)</span></button>
            {v.embargo && <p className="mt-1.5 text-xs text-stone-400">{v.embargo.mine ? <>Sua aliança embargou essa vila, então vocês não podem negociar. <Link href="/diplomacia/" className="text-orange-300 underline">Suspender em Diplomacia</Link></> : "Enquanto o embargo durar, vocês não podem negociar. Só quem lidera a aliança pode suspender."}</p>}
            {on && v.free > 0 && !v.embargo && <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-stone-800 pt-3"><label className="text-xs text-stone-400">Por quantos dias<select value={days} onChange={(e) => { setDays(+e.target.value); setRyo(null); }} className="input mt-1 !block text-sm">{[3, 5, 7, 14, 21, 30].map((x) => <option key={x} value={x}>{x} dias</option>)}</select></label><label className="text-xs text-stone-400">Quanto você paga<input data-aluguel type="number" min={100} step={50} value={val || ""} onChange={(e) => setRyo(Math.max(0, Math.floor(+e.target.value) || 0))} className="input mt-1 !block !w-32 text-sm" /></label>
              <button className="btn" disabled={busy || d.torre < 2 || val < 100 || val > d.ryo} onClick={async () => { setBusy(true); const r = await act("kv_lease_offer", { p_target: v.id, p_ryo: val, p_days: days }, `Proposta enviada a ${v.name}. O ryō fica guardado até a resposta.`); setBusy(false); if (r !== null) { reload(); done(); } }}>{val > d.ryo ? "Falta ryō" : "Enviar proposta"}</button></div>}
          </div>); })}{!list.length && <p className="text-sm text-stone-500">Nenhuma vila de jogador nesse país agora.</p>}</div></section>
    </div>
  );
}

function Minha({ d, reload }: { d: Data; reload: () => void }) {
  const { act, state } = useGame(), now = useNow(), s = state!, [days, setDays] = useState(7), [ryo, setRyo] = useState<number | null>(null), [price, setPrice] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const own = d.leases.filter((l) => l.owner === d.me), act1 = own.filter((l) => l.status === "ativa"), offers = own.filter((l) => l.status === "aberta" && l.by !== d.me), ads = own.filter((l) => l.status === "aberta" && l.by === d.me);
  const run = async (fn: string, args: Record<string, unknown>, ok: string) => { setBusy(true); const r = await act(fn, args, ok); setBusy(false); if (r !== null) reload(); };
  const civ = s.residents.filter((r) => r.status === "morador" && r.role === "civil" && !r.is_kage && age(r) >= 16), duty = civ.filter((r) => r.job === "escolta"), cand = civ.filter((r) => r.job !== "escolta" && (!r.busy_until || new Date(r.busy_until).getTime() <= now)).sort((a, b) => fitness(b, "escolta", s) - fitness(a, "escolta", s));
  const f = useSearch(cand, s.clans), val = ryo ?? days * 200, away = (r: Resident) => r.busy_until && new Date(r.busy_until).getTime() > now, hurt = (r: Resident) => r.injured_until && new Date(r.injured_until).getTime() > now;
  const enter = (r: Resident) => run("kv_assign", { p_id: r.id, p_role: "civil", p_job: "escolta" }, `${r.name} agora é guarda de escolta.`);
  // a profissão de antes, se a vila ainda tem o prédio dela
  const old = (r: Resident) => { const j = r.guard_from ? s.defs.jobs[r.guard_from] : null; return j && (!j.need || s.buildings[j.need]?.level) ? JOB_LABEL[r.guard_from!] : null; };
  const leave = (r: Resident) => run("kv_guard_off", { p_id: r.id }, old(r) ? `${r.name} saiu da prontidão e voltou a trabalhar como ${old(r)!.toLowerCase()}.` : `${r.name} saiu da prontidão e está sem trabalho.`);
  return (
    <div className="space-y-4">
      <div className="panel overflow-hidden !p-0"><ReservaCena country={d.country} posts={act1.map((l) => ({ level: l.level, color: color(d.villages.find((v) => v.id === l.tenant)?.country) }))} className="h-36" /><div className="p-4"><b className="text-lg">{RESERVA[d.country]?.n}</b><p className="text-sm text-stone-400">{RESERVA[d.country]?.d} Você tem {d.plots} lotes, {d.free} livre{d.free === 1 ? "" : "s"}. A cada 2 níveis da Torre do Kage, ganha mais um.</p></div></div>
      {offers.length > 0 && <section className="space-y-2"><h2 className="font-bold text-amber-200">Querem alugar um lote</h2>{offers.map((l) => <div key={l.id} data-pedido className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-800 bg-amber-950/20 p-3 text-sm"><b>{l.tenant_name}</b><span className="text-stone-300">paga {fmt(l.ryo)} ryō por {l.days} dias</span><span className="text-xs text-stone-500">vence em {until(l.expires_at, now)}</span><span className="ml-auto flex gap-2"><button className="btn btn-sm" disabled={busy} onClick={() => run("kv_lease_answer", { p_id: l.id, p_ok: true }, "Lote alugado!")}>Aceitar</button><button className="btn-ghost btn-sm" disabled={busy} onClick={() => run("kv_lease_answer", { p_id: l.id, p_ok: false }, "Proposta recusada.")}>Recusar</button></span></div>)}</section>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="panel space-y-3"><h2 className="font-bold">Lotes</h2>
          {act1.map((l) => <div key={l.id} className="rounded-xl border border-stone-800 p-2.5 text-sm"><b>{l.tenant_name}</b><span className="text-xs text-stone-400"> · {l.level ? `estação nível ${l.level}` : l.up_until ? "em obra" : "sem estação"} · acaba em {until(l.until!, now)}</span><label className="mt-1.5 flex items-center gap-2 text-xs text-stone-400"><input type="checkbox" checked={l.renew} disabled={busy} onChange={(e) => run("kv_lease_keep", { p_id: l.id, p_on: e.target.checked }, e.target.checked ? "A renovação está liberada." : "A vila foi avisada de que não haverá renovação.")} />Pode renovar pelo mesmo preço ({fmt(l.ryo)} ryō)</label></div>)}
          {ads.map((l) => <div key={l.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-stone-700 p-2.5 text-sm"><span>Anunciado: <b className="text-amber-200">{fmt(l.ryo)} ryō</b> por {l.days} dias</span><button className="btn-ghost btn-sm ml-auto" disabled={busy} onClick={() => run("kv_lease_cancel", { p_id: l.id }, "Anúncio retirado.")}>Tirar</button></div>)}
          {ads.length < d.free ? <div className="flex flex-wrap items-end gap-3"><label className="text-xs text-stone-400">Prazo<select value={days} onChange={(e) => { setDays(+e.target.value); setRyo(null); }} className="input mt-1 !block text-sm">{[3, 5, 7, 14, 21, 30].map((x) => <option key={x} value={x}>{x} dias</option>)}</select></label><label className="text-xs text-stone-400">Preço em ryō<input data-preco type="number" min={100} step={50} value={val || ""} onChange={(e) => setRyo(Math.max(0, Math.floor(+e.target.value) || 0))} className="input mt-1 !block !w-32 text-sm" /></label><button className="btn" disabled={busy || d.torre < 2 || val < 100} onClick={() => run("kv_lease_offer", { p_target: null, p_ryo: val, p_days: days }, "Lote anunciado para todas as vilas!")}>Anunciar lote</button></div> : <p className="text-xs text-stone-500">Todos os lotes livres já estão anunciados ou alugados.</p>}
        </section>
        <section className="panel space-y-3"><div className="flex items-center gap-2"><h2 className="font-bold">Guardas de escolta</h2><span className="ml-auto text-xs text-stone-400">{duty.filter((r) => !away(r) && !hurt(r)).length} de prontidão</span></div>
          {!d.delegacia ? <p className="text-sm text-amber-300">Os guardas ficam na delegacia. <Link href="/construcoes/" className="underline">Construa a delegacia</Link> primeiro.</p> : <>
            <p className="text-xs text-stone-400">Ficam de prontidão na delegacia. Outras vilas pagam para eles protegerem a carga na estrada, e você recebe o ryō com 5% de taxa. Quem fica de guarda para de produzir na profissão que tinha.</p>
            <div className="space-y-2 rounded-xl border border-stone-800 p-2.5 text-xs text-stone-400"><label className="flex items-center gap-2"><input type="checkbox" checked={d.cfg.auto} disabled={busy} onChange={(e) => run("kv_escort_set", { p_price: price ?? d.cfg.price, p_auto: e.target.checked }, e.target.checked ? "Quem pagar o preço contrata na hora." : "Agora toda escolta depende da sua resposta.")} />Preço automático: quem pagar contrata na hora</label>
              <div className="flex flex-wrap items-center gap-2">Preço por guarda<input data-escolta type="number" min={20} max={5000} value={(price ?? d.cfg.price) || ""} onChange={(e) => setPrice(Math.floor(+e.target.value) || 0)} className="w-24 rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-sm text-stone-100" />ryō<button className="btn-ghost btn-sm" disabled={busy || price === null || price === d.cfg.price} onClick={() => run("kv_escort_set", { p_price: price, p_auto: d.cfg.auto }, "Preço da escolta salvo.")}>Salvar</button></div></div>
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">{duty.map((r) => <div key={r.id} data-guarda className="flex items-center gap-2 text-sm"><Avatar r={r} size={34} /><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="block text-[11px] text-stone-400">Profissão atual: <b className="text-stone-200">{JOB_LABEL.escolta}</b> · nível {workLevel(r, "escolta")}{workBonus(r, "escolta") > 0 ? ` · +${Math.round(workBonus(r, "escolta") * 100)}%` : ""} · {away(r) ? `na estrada, volta em ${until(r.busy_until!, now)}` : hurt(r) ? "ferido" : "de prontidão"}</span><span className="block text-[11px] text-stone-500">{old(r) ? `Se sair, volta a ser ${old(r)!.toLowerCase()}` : "Se sair, fica sem trabalho"}</span></span><button data-tirar className="btn-ghost btn-sm shrink-0" disabled={busy || !!away(r)} title={away(r) ? "Está na estrada. Tire quando voltar." : ""} onClick={() => leave(r)}>Tirar</button></div>)}{!duty.length && <p className="text-sm text-stone-500">Nenhum guarda ainda. Escolha alguém abaixo.</p>}</div>
            <details className="rounded-xl border border-stone-800 p-2.5"><summary className="cursor-pointer text-sm font-semibold">Colocar mais gente de prontidão</summary><div className="mt-2">{f.box}<div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">{f.shown.slice(0, 60).map((r) => <div key={r.id} data-candidato className="flex items-center gap-2 text-sm"><Avatar r={r} size={32} /><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="flex flex-wrap items-center gap-x-1 text-[11px] text-stone-400">Profissão atual: <b className="text-stone-200">{r.job ? JOB_LABEL[r.job] : "nenhuma"}</b> · nota {fitness(r, "escolta", s)}<SpecTag r={r} /></span>{r.job && <span className="block text-[11px] text-amber-300">Se deixar de prontidão, vai trocar de profissão</span>}</span><button className="btn-ghost btn-sm shrink-0" disabled={busy} onClick={() => enter(r)}>Colocar</button></div>)}</div></div></details></>}
        </section>
      </div>
      <Estrada list={d.cargo.filter((c) => !c.mine)} d={d} reload={reload} />
    </div>
  );
}
