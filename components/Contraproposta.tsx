"use client";
// Contraproposta: muda o ryō, a pessoa, os dias ou inclui itens do depósito numa oferta, num anúncio ou num pedido por clã.
import { useState } from "react";
import { useSearch } from "./Finder";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Pessoa, Separa, casado, chance, type P } from "./Morador";
import { Modal } from "./ui";
import { useRpc } from "./useRpc";
import { fmt, type GameState } from "@/lib/kv";

export type Itens = Record<string, number>;
export type Termos = { ryo: number; lado: 1 | -1; swap: P | null; itens: Itens };
type People = { id: string; name: string; country: string; list: P[] };
export const TERMOS = (ryo = 0, itens: Itens = {}, swap: P | null = null): Termos => ({ ryo: Math.abs(ryo), lado: ryo < 0 ? -1 : 1, swap, itens });
export const totalRyo = (t: Termos) => (t.swap ? t.ryo * t.lado : t.ryo);
export const limpos = (i: Itens) => Object.fromEntries(Object.entries(i).filter(([, q]) => q > 0));
export const valorItens = (s: GameState, i: Itens) => Object.entries(i).reduce((a, [k, q]) => a + q * (s.defs.items[k]?.price ?? 0), 0);
const tenho = (s: GameState, k: string) => Math.floor(k === "food" || k === "wood" || k === "stone" ? s.village[k] : s.village.items?.[k] ?? 0);

/** "3.500 ryō + 20 Ferro + Kenta" */
export function textoTermos(s: GameState, ryo: number, itens: Itens, swap?: string | null) {
  const l = [swap, ryo > 0 && `${fmt(ryo)} ryō`, ...Object.entries(itens).map(([k, q]) => `${fmt(q)} ${s.defs.items[k]?.name ?? k}`)].filter(Boolean);
  return (l.length ? l.join(" + ") : ryo < 0 ? "" : "nada") + (ryo < 0 ? `${l.length ? " e " : ""}${fmt(-ryo)} ryō de volta` : "");
}

function Escolher({ vila, titulo, sel, onPick, serve }: { vila: string | null; titulo: string; sel: number[]; onPick: (p: P) => void; serve?: (p: P) => boolean }) {
  const s = useGame().state!, { data } = useRpc<People>("kv_people", { p_village: vila });
  const f = useSearch((data?.list ?? []).filter((r) => !r.why && (!serve || serve(r))), s.clans);
  return <div className="space-y-1.5 rounded-xl border border-stone-800 p-2"><div className="text-xs text-stone-400">{titulo}</div>{!data ? <p className="p-2 text-xs text-stone-500">Carregando moradores…</p> : <>{f.box}
    <div className="max-h-52 space-y-1 overflow-y-auto pr-1">{f.shown.slice(0, 60).map((r) => <button key={r.id} type="button" data-escolhe aria-pressed={sel.includes(r.id)} onClick={() => onPick(r)} className={`flex w-full rounded-lg border p-1.5 ${sel.includes(r.id) ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"}`}><Pessoa p={r} country={data.country} sub={r.mate ? casado(r) : undefined} right={<b className="text-xs text-amber-200">{fmt(r.worth)}</b>} /></button>)}
      {f.shown.length > 60 && <p className="py-1 text-center text-xs text-stone-500">Pesquise para ver os outros {f.shown.length - 60}.</p>}{!f.shown.length && <p className="p-2 text-xs text-stone-500">Ninguém disponível.</p>}</div></>}</div>;
}

/** O que quem recebe a pessoa dá em troca: ryō, alguém da vila dele e itens. */
export function CamposTermos({ t, set, pago, vilaDoSwap, nomeOutra, pessoa, volta }: { volta?: boolean; t: Termos; set: (t: Termos) => void; pago: boolean; vilaDoSwap: string | null; nomeOutra: string; pessoa: boolean }) {
  const s = useGame().state!, [abre, setAbre] = useState(false), usados = Object.keys(t.itens), livres = Object.keys(s.defs.items).filter((k) => !usados.includes(k) && (!pago || tenho(s, k) > 0));
  const muda = (k: string, q: number) => set({ ...t, itens: { ...t.itens, [k]: q } });
  return <div className="space-y-3">
    <label className="block text-xs text-stone-400">{pago !== !!volta ? "Ryō que você paga" : "Ryō que você recebe"}{t.swap && t.lado < 0 ? " (invertido)" : ""}<input data-c-ryo type="number" min={0} step={50} value={t.ryo || ""} placeholder="0" onChange={(e) => set({ ...t, ryo: Math.max(0, Math.min(1000000, Math.floor(+e.target.value) || 0)) })} className="input mt-1 text-sm text-stone-100" /></label>
    {t.swap && t.ryo > 0 && <div className="flex flex-wrap gap-1.5">{([[pago ? 1 : -1, "Você paga"], [pago ? -1 : 1, `${nomeOutra} paga`]] as [1 | -1, string][]).map(([v, l]) => <button key={l} type="button" aria-pressed={t.lado === v} className={`chip ${t.lado === v ? "chip-on" : ""}`} onClick={() => set({ ...t, lado: v })}>{l}</button>)}</div>}
    {pessoa && <div className="space-y-1.5"><div className="text-xs text-stone-400">{pago ? "Pessoa que você manda em troca" : `Pessoa de ${nomeOutra} que você quer em troca`}</div>
      {t.swap && <div className="flex items-center gap-2 rounded-xl border border-orange-700 bg-orange-950/30 p-2"><Pessoa p={t.swap} sub={t.swap.mate ? casado(t.swap) : undefined} /><button type="button" aria-label={`Tirar ${t.swap.name}`} className="btn-ghost btn-sm shrink-0" onClick={() => set({ ...t, swap: null, lado: 1 })}>Tirar</button></div>}
      <button type="button" data-c-pessoa className="btn-ghost btn-sm" onClick={() => setAbre(!abre)}>{abre ? "Fechar lista" : t.swap ? "Trocar a pessoa" : "+ Incluir uma pessoa"}</button>
      {abre && <Escolher vila={vilaDoSwap} titulo={pago ? "Da sua vila" : `De ${nomeOutra}`} sel={t.swap ? [t.swap.id] : []} onPick={(p) => { set({ ...t, swap: p }); setAbre(false); }} />}</div>}
    <div className="space-y-1.5"><div className="text-xs text-stone-400">{pago ? "Itens que você entrega" : "Itens que você quer receber"}</div>
      {usados.map((k) => <div key={k} data-c-item={k} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{s.defs.items[k]?.name}{pago && <span className={`ml-1 text-xs ${t.itens[k] > tenho(s, k) ? "text-red-400" : "text-stone-500"}`}>tem {fmt(tenho(s, k))}</span>}</span><input aria-label={`Quantidade de ${s.defs.items[k]?.name}`} type="number" min={1} value={t.itens[k] || ""} onChange={(e) => muda(k, Math.max(0, Math.min(999999, Math.floor(+e.target.value) || 0)))} className="input w-24 text-sm" /><button type="button" aria-label={`Tirar ${s.defs.items[k]?.name}`} className="btn-ghost btn-sm" onClick={() => { const { [k]: _, ...r } = t.itens; set({ ...t, itens: r }); }}>×</button></div>)}
      {usados.length < 5 && livres.length > 0 && <select data-c-novo aria-label="Incluir item" value="" onChange={(e) => e.target.value && muda(e.target.value, pago ? Math.min(10, tenho(s, e.target.value)) : 10)} className="input text-sm"><option value="">+ Incluir um item…</option>{livres.map((k) => <option key={k} value={k}>{s.defs.items[k].name} (cerca de {fmt(s.defs.items[k].price)} ryō cada{pago ? `, tem ${fmt(tenho(s, k))}` : ""})</option>)}</select>}
    </div>
  </div>;
}

export type Base = { id: number; kind: "contratar" | "trocar" | "emprestar" | "casal" | "par"; ryo: number; days: number | null; items?: Itens; seller: string; buyer: string | null; seller_name: string; seller_country: string; buyer_name: string | null; res: P[]; swap: P[]; ask?: number | null };
export function Contraproposta({ p, me, meuRyo, onClose, done }: { p: Base; me: string; meuRyo: number; onClose: () => void; done: () => void }) {
  const { state, act } = useGame(), s = state!, vendo = p.seller === me, outra = vendo ? p.buyer_name ?? "a outra vila" : p.seller_name, casal = p.kind === "casal" || p.kind === "par", so = !casal && p.kind !== "emprestar";
  const [res, setRes] = useState<P[]>(p.res), [t, setT] = useState<Termos>(() => TERMOS(p.ryo, p.items ?? {}, p.swap[0] ?? null)), [dias, setDias] = useState(p.days ?? 3), [abre, setAbre] = useState(false), [busy, setBusy] = useState(false);
  const itens = limpos(t.itens), ryo = totalRyo(t), vale = ryo + valorItens(s, itens), igual = res.every((r) => p.res.some((x) => x.id === r.id)) && ryo === p.ryo && (t.swap?.id ?? 0) === (p.swap[0]?.id ?? 0) && JSON.stringify(Object.entries(itens).sort()) === JSON.stringify(Object.entries(p.items ?? {}).sort()) && (p.kind !== "emprestar" || dias === p.days);
  const falta = !vendo && (ryo > meuRyo || Object.entries(itens).some(([k, q]) => q > tenho(s, k))), pouco = !t.swap && vale < 100, cl = p.ask ? p.res[0]?.clan_id : null;
  const enviar = async () => { setBusy(true); const r = await act("kv_pact_counter", { p_id: p.id, p_res: res.map((x) => x.id), p_swap: t.swap?.id ?? null, p_ryo: ryo, p_days: p.kind === "emprestar" ? dias : null, p_items: itens }, `Contraproposta enviada para ${outra}.`); setBusy(false); if (r !== null) done(); };
  return <Modal open wide onClose={onClose} title={`Contraproposta para ${outra}`}><div data-contra className="space-y-4 text-sm">
    <p className="rounded-lg bg-stone-900 p-2 text-xs text-stone-400">{p.buyer ? "Oferta atual" : "Anúncio"}: <b className="text-stone-200">{p.res.map((r) => r.name).join(" e ")}</b> por <b className="text-amber-200">{textoTermos(s, p.ryo, p.items ?? {}, p.swap[0]?.name)}</b>{p.days ? `, ${p.days} dia(s)` : ""}.</p>
    <div className="grid gap-4 md:grid-cols-2">
      <section className="space-y-2"><h3 className="font-bold">{vendo ? "Você entrega" : "Você recebe"}</h3>
        {res.map((r) => <div key={r.id} className="rounded-xl border border-stone-800 p-2"><Pessoa p={r} country={p.seller_country} sub={!casal && r.mate ? casado(r) : undefined} right={<b className="text-xs text-amber-200">{fmt(r.worth)}</b>} /></div>)}
        {!casal && <><button type="button" data-c-res className="btn-ghost btn-sm" onClick={() => setAbre(!abre)}>{abre ? "Fechar lista" : vendo ? "Oferecer outra pessoa" : "Pedir outra pessoa"}</button>
          {abre && <Escolher vila={vendo ? null : p.seller} titulo={vendo ? "Da sua vila" : `De ${p.seller_name}`} sel={res.map((r) => r.id)} serve={(r) => r.id !== t.swap?.id && (!cl || r.clan_id === cl && r.sex === p.res[0].sex) && (p.kind !== "emprestar" || r.role === "ninja" && r.rank >= 0)} onPick={(r) => { setRes([r]); setAbre(false); }} />}</>}
        {p.kind === "emprestar" && <label className="block text-xs text-stone-400">Por quantos dias<select value={dias} onChange={(e) => setDias(+e.target.value)} className="input mt-1 text-sm text-stone-100">{[1, 2, 3, 4, 5, 6, 7].map((x) => <option key={x} value={x}>{x} dia{x > 1 ? "s" : ""}</option>)}</select></label>}
      </section>
      <section className="space-y-2"><h3 className="font-bold">{vendo ? "Você recebe" : "Você entrega"}</h3><CamposTermos t={t} set={setT} pago={!vendo} vilaDoSwap={vendo ? p.buyer : null} nomeOutra={outra} pessoa={so} /></section>
    </div>
    {!casal && p.kind !== "emprestar" && <Separa l={[...res, ...(t.swap ? [t.swap] : [])]} />}
    <div className="rounded-xl border border-stone-700 bg-stone-900 p-3"><p><b>{res.map((r) => r.name).join(" e ")}</b> por <b className="text-amber-200">{textoTermos(s, ryo, itens, t.swap?.name)}</b>{p.kind === "emprestar" ? `, ${dias} dia(s)` : ""}.</p>
      <p className="mt-1 text-xs text-stone-500">{so && !t.swap ? `Chance de ${res[0].name} topar a mudança: ${Math.round(chance(res[0], vale) * 100)}%. A pessoa decide quando os dois Kages fecharem. ` : ""}{vendo ? "O ryō chega com 5% de taxa; os itens chegam inteiros." : "O que você oferece fica guardado até a resposta e volta se não der certo."}</p></div>
    <button data-c-enviar className="btn w-full" disabled={busy || igual || falta || pouco} onClick={enviar}><Icon name="diplomacia" size={15} className="mr-1.5" />{falta ? "Falta ryō ou item" : pouco ? "Precisa valer pelo menos 100 ryō" : igual ? "Mude alguma coisa para enviar" : "Enviar contraproposta"}</button>
  </div></Modal>;
}
