"use client";
// Pôr um lote em leilão: item do estoque, relíquia ou personagem do anime.
import { useState } from "react";
import { useFinder } from "./Finder";
import { useGame, useNow } from "./Game";
import { RelicIcon } from "./RelicIcon";
import { Avatar, ClanTag, Modal } from "./ui";
import { fmt, itemName, roleLabel } from "@/lib/kv";
import { TIER, fxText, holder, relicDef, sortRelics } from "@/lib/relics";

type T = "item" | "reliquia" | "personagem";
const BASE = [0, 800, 3000, 10000];
export function Vender({ onClose, done, relic }: { onClose: () => void; done: () => void; relic?: number }) {
  const { state, act } = useGame(), s = state!, now = useNow(), have = Object.entries(s.village.items ?? {}).filter(([k, n]) => s.defs.items[k] && Math.floor(n) > 0).sort((a, b) => itemName(s, a[0]).localeCompare(itemName(s, b[0]), "pt-BR"));
  const [t, setT] = useState<T>(relic ? "reliquia" : "item"), [item, setItem] = useState(have[0]?.[0] ?? ""), [qty, setQty] = useState(1), [rid, setRid] = useState<number | null>(relic ?? null), [pid, setPid] = useState<number | null>(null);
  const [min, setMin] = useState<number | null>(null), [h, setH] = useState(6), [busy, setBusy] = useState(false);
  const rel = sortRelics(s, (s.relics ?? []).filter((r) => !r.lot)), longe = (id?: number) => { const r = s.residents.find((x) => x.id === id); return !!r?.busy_until && new Date(r.busy_until).getTime() > now; };
  const gente = s.residents.filter((r) => r.status === "morador" && r.char_id && !r.is_kage && !r.is_legend && r.age >= 16 && !longe(r.id)).sort((a, b) => b.power - a.power), f = useFinder(gente, s.clans, "Mais fortes primeiro", true);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null, max = Math.floor(s.village.items?.[item] ?? 0), rd = relicDef(s, rel.find((r) => r.id === rid)?.code), p = gente.find((r) => r.id === pid);
  const sug = t === "item" ? Math.max(10, Math.round((s.defs.items[item]?.price ?? 10) * qty * 0.7)) : t === "reliquia" ? BASE[rd?.tier ?? 1] : p ? Math.round((250 + p.power * 3 + p.tier * p.tier * 250 + (p.kekkei ? 400 : 0)) / 100) * 100 : 1000;
  const m = min ?? sug, piso = t === "item" ? 10 : 100, ok = t === "item" ? qty >= 1 && qty <= max : t === "reliquia" ? !!rd : !!p;
  const go = async () => {
    setBusy(true);
    const r = t === "item" ? await act("kv_auction_create", { p_item: item, p_qty: qty, p_min: m, p_hours: h }, "Lote aberto!") : await act("kv_auction_put", { p_kind: t, p_id: t === "reliquia" ? rid : pid, p_min: m, p_hours: h }, `${t === "reliquia" ? rd?.name : p?.name} está em leilão!`);
    setBusy(false); if (r !== null) done();
  };
  const linha = (on: boolean) => `flex w-full items-center gap-2 rounded-lg border p-1.5 text-left text-xs ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:border-stone-600"}`;
  return <Modal open onClose={onClose} title="Pôr um lote em leilão"><div className="space-y-3 text-sm">
    <div className="flex flex-wrap gap-1.5">{([["item", "Item do estoque"], ["reliquia", `Relíquia (${rel.length})`], ["personagem", `Personagem do anime (${gente.length})`]] as [T, string][]).map(([k, l]) => <button key={k} className={`chip ${t === k ? "chip-on" : ""}`} onClick={() => { setT(k); setMin(null); }}>{l}</button>)}</div>
    {t === "item" && (!have.length ? <p className="text-stone-500">Sua vila não tem itens no estoque para leiloar.</p> : <>
      <label className="block text-xs text-stone-400">Item<select value={item} onChange={(e) => { setItem(e.target.value); setMin(null); setQty(1); }} className="input mt-1 text-sm">{have.map(([k, n]) => <option key={k} value={k}>{itemName(s, k)} ({fmt(Math.floor(n))})</option>)}</select></label>
      <label className="block text-xs text-stone-400">Quantidade (até {fmt(max)})<input type="number" min={1} max={max} value={qty || ""} onChange={(e) => { setQty(Math.floor(+e.target.value) || 0); setMin(null); }} className="input mt-1 text-sm" /></label></>)}
    {t === "reliquia" && (!rel.length ? <p className="text-stone-500">Sua vila não tem relíquias. Elas saem das expedições.</p> : <div className="max-h-64 space-y-1 overflow-y-auto pr-1">{rel.map((r) => { const d = relicDef(s, r.code)!, w = holder(s, r); return <button key={r.id} disabled={longe(r.resident_id)} onClick={() => { setRid(r.id); setMin(null); }} className={`${linha(rid === r.id)} disabled:opacity-40`}><RelicIcon code={r.code} d={d} size={34} /><span className="min-w-0 flex-1"><b className="block truncate" style={{ color: TIER[d.tier].c }}>{d.name}</b><span className="block truncate text-stone-400">{fxText(d).join(" · ")}</span></span><span className="shrink-0 text-stone-500">{w ? `com ${w.name}${longe(w.id) ? ", fora da vila" : ""}` : r.placed ? "no salão" : ""}</span></button>; })}</div>)}
    {t === "personagem" && (!gente.length ? <p className="text-stone-500">Nenhum personagem do anime livre com 16 anos ou mais. O Kage e os lendários não podem ser leiloados.</p> : <div className="space-y-1.5">{gente.length > 5 && f.bar}<div className="max-h-64 space-y-1 overflow-y-auto pr-1">{f.shown.map((r) => <button key={r.id} onClick={() => { setPid(r.id); setMin(null); }} className={linha(pid === r.id)}><Avatar r={r} clan={clan(r.clan_id)} size={32} /><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="flex flex-wrap items-center gap-1 text-stone-500">{roleLabel(r)}<ClanTag clan={clan(r.clan_id)} kekkei={r.kekkei} olho={r.olho} id={r.id} /></span></span><b className="shrink-0">{r.power}</b></button>)}{f.more}</div></div>)}
    <label className="block text-xs text-stone-400">Lance inicial em ryō<input type="number" min={piso} value={m || ""} onChange={(e) => setMin(Math.floor(+e.target.value) || 0)} className="input mt-1 text-sm" /></label>
    <div className="flex flex-wrap gap-1.5">{[3, 6, 12, 24].map((x) => <button key={x} className={`chip ${h === x ? "chip-on" : ""}`} onClick={() => setH(x)}>{x} horas</button>)}</div>
    <p className="text-xs text-stone-500">{t === "personagem" ? "A pessoa fica na vila, sem trabalhar em missões, até o leilão fechar. Se alguém arrematar, ela se muda na hora e deixa as relíquias com você. Se estiver casada, o casamento acaba." : t === "reliquia" ? "A relíquia sai do ninja ou do salão agora. Se ninguém der lance, ela volta." : "Os itens saem do estoque agora. Se ninguém der lance, voltam."} A casa fica com 5% da venda. Cabem 3 lotes por vez.</p>
    <button className="btn w-full" disabled={busy || !ok || m < piso} onClick={go}>Abrir leilão</button></div></Modal>;
}
