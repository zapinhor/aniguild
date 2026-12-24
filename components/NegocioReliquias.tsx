"use client";
// Negociar relíquias entre vilas: ver quem tem o quê, propor ryō, itens ou outra relíquia, responder e contrapropor.
import Link from "next/link";
import { useMemo, useState } from "react";
import { CamposTermos, TERMOS, limpos, textoTermos, valorItens, type Itens, type Termos } from "./Contraproposta";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { RelicIcon, TierBadge } from "./RelicIcon";
import { VillageName } from "./VillageCrest";
import { Modal } from "./ui";
import { useRpc } from "./useRpc";
import { fmt, until, type Flag, type GameState } from "@/lib/kv";
import { KIND, TIER, VALOR, fxText, relicDef, sortRelics } from "@/lib/relics";

type Rel = { id: number; code: string; v: string; lot?: number; finder?: string; place?: string; at: string };
type Deal = { id: number; relic: number; code: string; owner: string; buyer: string; by: string; swap?: number; swap_code?: string; ryo: number; items: Itens; status: string; round: number; expires_at: string; before?: { ryo: number; items: Itens; swap_code?: string } };
type Data = { me: string; torre: number; world: Rel[]; vilas: Record<string, { name: string; country: string; flag: Flag; embargo: boolean }>; incoming: Deal[]; mine: Deal[]; done: Deal[] };
const FEITO: Record<string, string> = { aceita: "fechado", recusada: "recusado", vencida: "venceu", sumiu: "a relíquia saiu" };
const nome = (s: GameState, c?: string | null) => relicDef(s, c)?.name ?? null;
const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Selo({ code, size = 44, sub }: { code: string; size?: number; sub?: React.ReactNode }) {
  const d = relicDef(useGame().state!, code); if (!d) return null;
  return <span className="flex min-w-0 items-start gap-2.5"><RelicIcon code={code} d={d} size={size} /><span className="min-w-0 text-xs"><TierBadge d={d} /><b className="block text-sm leading-tight" style={{ color: TIER[d.tier].c }}>{d.name}</b><span className="block text-emerald-300">{fxText(d).join(" · ")}</span>{sub}</span></span>;
}

export function NegocioReliquias({ foco, onMuda }: { foco?: string | null; onMuda?: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), { data, reload } = useRpc<Data>("kv_relic_deals", undefined, 20000);
  const [q, setQ] = useState(foco ? nome(s, foco) ?? "" : ""), [nivel, setNivel] = useState<"especiais" | "todas">("especiais"), [tipo, setTipo] = useState(""), [alvo, setAlvo] = useState<{ rel: { id: number; code: string }; deal?: Deal } | null>(null), [busy, setBusy] = useState(false);
  const lista = useMemo(() => { const x = sem(q.trim()); return (data?.world ?? []).filter((r) => { const d = relicDef(s, r.code); return d && (x || nivel === "todas" || d.tier >= 2) && (!tipo || d.kind === tipo) && (!x || sem(`${d.name} ${data!.vilas[r.v]?.name}`).includes(x)); })
    .sort((a, b) => relicDef(s, b.code)!.tier - relicDef(s, a.code)!.tier || b.id - a.id); }, [data, q, nivel, tipo, s]);
  if (!data) return <p className="text-stone-500">Carregando…</p>;
  if (s.village.master) return <p className="panel text-sm text-amber-300">A vila mestre fica de fora dos negócios.</p>;
  const muda = () => { reload(); onMuda?.(); }, vila = (id: string) => data.vilas[id];
  const go = async (fn: string, args: Record<string, unknown>, ok: string) => { setBusy(true); await act(fn, args, ok); setBusy(false); muda(); };
  const linha = (d: Deal, foot: React.ReactNode) => { const meu = d.owner === data.me, o = vila(meu ? d.buyer : d.owner); return (
    <div key={d.id} data-neg={d.code} className="space-y-2 rounded-xl border border-stone-800 bg-stone-900/50 p-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><span className="chip chip-on !py-0.5">{meu ? "Querem a sua" : "Você quer"}</span>{d.round > 0 && <span className="rounded-full bg-amber-900/70 px-2 py-0.5 font-bold text-amber-200">Contraproposta{d.round > 1 ? ` nº ${d.round}` : ""}</span>}{o && <VillageName flag={o.flag} name={o.name} size={16} className="font-bold" />}<span className="ml-auto text-stone-500">acaba em {until(d.expires_at, now)}</span></div>
      <Selo code={d.code} />
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-stone-400">por</span>{d.swap_code && <Selo code={d.swap_code} size={34} />}<b className="text-amber-200">{d.ryo !== 0 || Object.keys(d.items).length ? `${d.swap_code ? "+ " : ""}${textoTermos(s, d.ryo, d.items)}` : ""}</b>{d.ryo < 0 && <span className="text-xs text-stone-400">{meu ? "(você paga)" : "(para você)"}</span>}<span className="ml-auto flex flex-wrap justify-end gap-2">{foot}</span></div>
      {d.before && <p className="text-xs text-stone-500">Antes: {textoTermos(s, d.before.ryo, d.before.items, nome(s, d.before.swap_code))}</p>}
    </div>); };
  return (
    <div className="space-y-5" data-negocio-reliquias>
      <p className="text-sm text-stone-400">Toque em uma relíquia de outra vila e proponha ryō, itens ou uma relíquia sua em troca. O Kage dono aceita, recusa ou faz uma contraproposta.</p>
      {data.torre < 2 && <p className="panel text-sm text-amber-300">Para negociar, sua vila precisa da Torre do Kage nível 2.</p>}
      {data.incoming.length > 0 && <section className="space-y-2"><h2 className="font-bold text-amber-200">Esperando a sua resposta</h2><div className="grid gap-2 lg:grid-cols-2">{data.incoming.map((d) => linha(d, <>
        <button className="btn btn-sm" disabled={busy || data.torre < 2} onClick={() => { if (confirm(d.owner === data.me ? `Entregar ${nome(s, d.code)} por ${textoTermos(s, d.ryo, d.items, nome(s, d.swap_code))}?` : `Ficar com ${nome(s, d.code)} por ${textoTermos(s, d.ryo, d.items, nome(s, d.swap_code))}?`)) go("kv_relic_answer", { p_id: d.id, p_ok: true }, "Negócio fechado!"); }}>Aceitar</button>
        <button className="btn-ghost btn-sm !border-amber-700 !text-amber-200" disabled={busy || data.torre < 2 || d.round >= 10} onClick={() => setAlvo({ rel: { id: d.relic, code: d.code }, deal: d })}>Contraproposta</button>
        <button className="btn-ghost btn-sm" disabled={busy} onClick={() => go("kv_relic_answer", { p_id: d.id, p_ok: false }, "Proposta recusada.")}>Recusar</button></>))}</div></section>}
      {data.mine.length > 0 && <section className="space-y-2"><h2 className="font-bold">Propostas que você fez</h2><div className="grid gap-2 lg:grid-cols-2">{data.mine.map((d) => linha(d, <button className="btn-ghost btn-sm" disabled={busy} onClick={() => go("kv_relic_cancel", { p_id: d.id }, "Proposta retirada.")}>Cancelar</button>))}</div></section>}
      <section><h2 className="mb-2 font-bold">Relíquias de outras vilas</h2>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">{([["especiais", "Épicas e lendárias"], ["todas", "Todas"]] as const).map(([k, l]) => <button key={k} aria-pressed={nivel === k} className={`chip ${nivel === k ? "chip-on" : ""}`} onClick={() => setNivel(k)}>{l}</button>)}<span className="mx-1 h-4 w-px bg-stone-700" />{(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => <button key={k} aria-pressed={tipo === k} className={`chip ${tipo === k ? "chip-on" : ""}`} onClick={() => setTipo(tipo === k ? "" : k)}>{KIND[k].pl}</button>)}</div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar relíquia ou vila" aria-label="Pesquisar relíquia ou vila" className="input mb-2 text-sm" />
        {!lista.length ? <p className="panel text-center text-sm text-stone-400">{q ? "Nenhuma relíquia com esse nome em outra vila agora." : data.world.length ? "Nenhuma relíquia assim em outras vilas agora." : "Nenhuma vila tem relíquias ainda. Quando alguém achar uma especial, o sino avisa."}</p>
          : <div className="grid max-h-[65vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">{lista.map((r) => { const v = vila(r.v), ja = [...data.mine, ...data.incoming].some((d) => d.relic === r.id && d.buyer === data.me); return (
            <div key={r.id} data-rel={r.code} className="flex flex-col gap-2 rounded-xl border bg-stone-900/50 p-3" style={{ borderColor: TIER[relicDef(s, r.code)!.tier].c + "55" }}><Selo code={r.code} sub={<span className="mt-1 flex items-center gap-1 text-stone-400">com {v && <VillageName flag={v.flag} name={v.name} size={16} className="font-bold" />}</span>} />
              <div className="mt-auto">{r.lot ? <Link href="/leilao/" className="btn-ghost btn-sm w-full">Em leilão: dar lance</Link> : <button data-ofertar className="btn btn-sm w-full" disabled={ja || v?.embargo || data.torre < 2} onClick={() => setAlvo({ rel: r })}>{ja ? "Negociação aberta" : v?.embargo ? "Embargo entre as vilas" : "Fazer oferta"}</button>}</div></div>); })}</div>}</section>
      {data.done.length > 0 && <section className="panel space-y-1 text-xs"><h2 className="mb-1 text-sm font-bold">Últimas negociações</h2>{data.done.map((d) => <div key={d.id} className="flex flex-wrap gap-x-2"><b className={d.status === "aceita" ? "text-emerald-300" : "text-stone-500"}>{FEITO[d.status] ?? d.status}</b><span>{nome(s, d.code)}: {d.owner === data.me ? `sua para ${vila(d.buyer)?.name}` : `de ${vila(d.owner)?.name} para você`} · {textoTermos(s, d.ryo, d.items, nome(s, d.swap_code))}</span></div>)}</section>}
      {alvo && <Proposta key={`${alvo.rel.id}-${alvo.deal?.id ?? 0}`} {...alvo} data={data} onClose={() => setAlvo(null)} done={() => { setAlvo(null); muda(); }} />}
    </div>
  );
}

function Proposta({ rel, deal, data, onClose, done }: { rel: { id: number; code: string }; deal?: Deal; data: Data; onClose: () => void; done: () => void }) {
  const { state, act } = useGame(), s = state!, def = relicDef(s, rel.code)!, vendo = deal?.owner === data.me, outraId = deal ? (vendo ? deal.buyer : deal.owner) : data.world.find((r) => r.id === rel.id)?.v ?? "", outra = data.vilas[outraId];
  const [t, setT] = useState<Termos>(() => TERMOS(deal ? deal.ryo : VALOR[def.tier], deal?.items ?? {})), [volta, setVolta] = useState((deal?.ryo ?? 0) < 0), [troca, setTroca] = useState<number | null>(deal?.swap ?? null), [abre, setAbre] = useState(false), [busy, setBusy] = useState(false);
  // o que pode entrar na troca: relíquias de quem quer comprar
  const minhas = (vendo ? data.world.filter((r) => r.v === outraId) : sortRelics(s, s.relics ?? [])).filter((r) => !r.lot && r.id !== rel.id), sw = minhas.find((r) => r.id === troca) ?? null, inv = volta && !!sw;
  const itens = limpos(t.itens), ryo = inv ? -t.ryo : t.ryo, vale = ryo + valorItens(s, itens), have = (k: string) => Math.floor(k === "food" || k === "wood" || k === "stone" ? s.village[k] : s.village.items?.[k] ?? 0);
  const igual = !!deal && ryo === deal.ryo && (sw?.id ?? 0) === (deal.swap ?? 0) && JSON.stringify(Object.entries(itens).sort()) === JSON.stringify(Object.entries(deal.items).sort());
  const falta = !vendo && (ryo > s.village.ryo || Object.entries(itens).some(([k, q]) => q > have(k))) || vendo && -ryo > s.village.ryo, pouco = !sw && vale < 100;
  const enviar = async () => { const x = { p_swap: sw?.id ?? null, p_ryo: ryo, p_items: itens }; setBusy(true); const r = await (deal ? act("kv_relic_counter", { p_id: deal.id, ...x }, "Contraproposta enviada.") : act("kv_relic_offer", { p_relic: rel.id, ...x }, "Oferta enviada. O que você ofereceu fica guardado até a resposta.")); setBusy(false); if (r !== null) done(); };
  return <Modal open onClose={onClose} title={deal ? "Contraproposta" : "Oferta por relíquia"}><div data-proposta className="space-y-4 text-sm">
    <div className="rounded-xl border border-stone-800 p-3"><Selo code={rel.code} size={60} sub={<span className="mt-1 block text-stone-400">{vendo ? <>É sua. Quem quer: <b className="text-stone-200">{outra?.name}</b></> : <>Está com <b className="text-stone-200">{outra?.name}</b></>}</span>} /></div>
    {deal && <p className="rounded-lg bg-stone-900 p-2 text-xs text-stone-400">Proposta atual: <b className="text-amber-200">{textoTermos(s, deal.ryo, deal.items, nome(s, deal.swap_code))}</b></p>}
    <div className="space-y-1.5"><div className="text-xs text-stone-400">{vendo ? `Relíquia de ${outra?.name} que você quer em troca` : "Relíquia sua que você dá em troca"}</div>
      {sw && <div className="flex items-center gap-2 rounded-xl border border-orange-700 bg-orange-950/30 p-2"><Selo code={sw.code} size={36} /><button className="btn-ghost btn-sm ml-auto shrink-0" onClick={() => setTroca(null)}>Tirar</button></div>}
      {minhas.length ? <button data-troca-abre className="btn-ghost btn-sm" onClick={() => setAbre(!abre)}>{abre ? "Fechar lista" : sw ? "Mudar a relíquia" : "+ Incluir uma relíquia"}</button> : <p className="text-xs text-stone-500">{vendo ? "Essa vila não tem relíquias livres." : "Sua vila não tem relíquias livres para trocar."}</p>}
      {abre && <div className="max-h-56 space-y-1 overflow-y-auto pr-1">{minhas.map((r) => <button key={r.id} data-troca-rel={r.code} aria-pressed={troca === r.id} onClick={() => { setTroca(r.id); setAbre(false); }} className={`flex w-full rounded-lg border p-1.5 text-left ${troca === r.id ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"}`}><Selo code={r.code} size={34} /></button>)}</div>}</div>
    {sw && <div className="flex flex-wrap gap-1.5">{([[false, vendo ? `${outra?.name} paga` : "Você paga"], [true, vendo ? "Você paga" : `${outra?.name} paga`]] as const).map(([v, l]) => <button key={String(v)} aria-pressed={volta === v} className={`chip ${volta === v ? "chip-on" : ""}`} onClick={() => setVolta(v)}>{l} a diferença em ryō</button>)}</div>}
    <CamposTermos t={t} set={setT} pago={!vendo} volta={inv} vilaDoSwap={null} nomeOutra={outra?.name ?? ""} pessoa={false} />
    <p className="text-xs text-stone-500">Uma relíquia {TIER[def.tier].l.toLowerCase()} costuma valer cerca de {fmt(VALOR[def.tier])} ryō.</p>
    <div className="rounded-xl border border-stone-700 bg-stone-900 p-3"><p><b>{def.name}</b> por <b className="text-amber-200">{textoTermos(s, ryo, itens, nome(s, sw?.code))}</b></p>
      <p className="mt-1 text-xs text-stone-500">{vendo ? "O ryō chega com 5% de taxa; itens e relíquia chegam inteiros." : "O ryō e os itens ficam guardados até a resposta e voltam se não der certo."} A relíquia vai para o depósito da vila nova.</p></div>
    <button data-enviar className="btn w-full" disabled={busy || igual || falta || pouco} onClick={enviar}><Icon name="diplomacia" size={15} className="mr-1.5" />{falta ? "Falta ryō ou item" : pouco ? "Precisa valer pelo menos 100 ryō" : igual ? "Mude alguma coisa para enviar" : deal ? "Enviar contraproposta" : "Enviar oferta"}</button>
  </div></Modal>;
}
