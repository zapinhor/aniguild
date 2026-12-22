"use client";
// Pesquisa e filtros para listas de pessoas (escolher jounin, montar equipes, academia).
import { useState } from "react";
import { ATTRS, ATTR_LABEL, TIERS, rankName, type Clan, type Resident } from "@/lib/kv";

export const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const PAGE = 40;

export function useFinder(list: Resident[], clans: Clan[], best: string) {
  const [q, setQ] = useState(""), [rank, setRank] = useState(""), [clan, setClan] = useState(""), [tier, setTier] = useState(""), [sort, setSort] = useState(""), [n, setN] = useState(PAGE);
  const clanName = (id: number | null) => clans.find((c) => c.id === id)?.name ?? "", rankOf = (r: Resident) => (r.is_kage ? "Kage" : r.role === "ninja" ? rankName(r.rank) : "Civil");
  const words = plain(q).split(/\s+/).filter(Boolean);
  const found = list.filter((r) => {
    if (rank && rankOf(r) !== rank) return false;
    if (clan && String(r.clan_id ?? "") !== clan) return false;
    if (tier === "anime" ? !r.char_id : tier === "vila" ? !!r.char_id : tier ? String(r.tier) !== tier : false) return false;
    const t = plain(`${r.name} ${clanName(r.clan_id)} ${r.kekkei ?? ""}`);
    return words.every((w) => t.includes(w));
  });
  if (sort) found.sort((a, b) => sort === "nome" ? a.name.localeCompare(b.name, "pt-BR") : (b[sort as "power"] as number) - (a[sort as "power"] as number));
  const ranks = [...new Set(list.map(rankOf))], cl = [...new Set(list.map((r) => r.clan_id).filter((x): x is number => !!x))].map((id) => ({ id, name: clanName(id) })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const tiers = [...new Set(list.map((r) => r.tier ?? 0))].filter((t) => TIERS[t]).sort((a, b) => b - a), on = !!(q || rank || clan || tier);
  const set = (f: (v: string) => void) => (e: { target: { value: string } }) => { f(e.target.value); setN(PAGE); };
  const sel = "min-w-0 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1.5 text-xs text-stone-300";
  const bar = (
    <div className="mb-2 space-y-1.5">
      <input type="search" value={q} onChange={set(setQ)} placeholder="Pesquisar nome, clã ou linhagem…" aria-label="Pesquisar" className="input text-sm" />
      <div className="grid grid-cols-2 gap-1.5">
        <select aria-label="Patente" value={rank} onChange={set(setRank)} className={sel}><option value="">Toda patente</option>{ranks.map((r) => <option key={r}>{r}</option>)}</select>
        <select aria-label="Clã" value={clan} onChange={set(setClan)} className={sel}><option value="">Todo clã</option>{cl.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Origem" value={tier} onChange={set(setTier)} className={sel}><option value="">Toda origem</option><option value="anime">Do anime</option><option value="vila">Da vila</option>{tiers.map((t) => <option key={t} value={t}>{TIERS[t]!.label}</option>)}</select>
        <select aria-label="Ordenar" value={sort} onChange={set(setSort)} className={sel}><option value="">{best}</option><option value="power">Mais poder</option><option value="nome">Nome (A a Z)</option>{ATTRS.map((a) => <option key={a} value={a}>Mais {ATTR_LABEL[a].toLowerCase()}</option>)}</select>
      </div>
      {on && <div className="flex justify-between text-[11px] text-stone-500"><span>{found.length} de {list.length}</span><button className="text-orange-300 hover:underline" onClick={() => { setQ(""); setRank(""); setClan(""); setTier(""); setN(PAGE); }}>limpar filtros</button></div>}
    </div>);
  const more = found.length === 0 ? <p className="py-3 text-center text-xs text-stone-500">{on ? "Ninguém com esses filtros." : "Ninguém disponível."}</p>
    : found.length > n ? <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setN(n + PAGE)}>Mostrar mais ({found.length - n})</button> : null;
  return { bar, shown: found.slice(0, n), more };
}
