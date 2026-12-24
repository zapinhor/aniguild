"use client";
// Pesquisa e filtros para todas as listas de pessoas do jogo.
import { useState } from "react";
import { genePct } from "@/lib/genes";
import { favPrimeiro, favoritos } from "@/lib/fotos";
import { useGame } from "./Game";
import { ATTRS, ATTR_LABEL, TIERS, rankName, type Clan, type Resident } from "@/lib/kv";

export const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const PAGE = 40;

// Só a pesquisa por nome, clã ou linhagem. Some em listas curtas.
type Named = { name: string; clan_id?: number | null; kekkei?: string | null };
export function useSearch<T>(list: T[], clans: Clan[], get: (x: T) => Named | readonly Named[] = (x) => x as unknown as Named, { min = 9, hint = "Pesquisar nome ou clã…" } = {}) {
  const [q, setQ] = useState(""), words = plain(q).split(/\s+/).filter(Boolean), favs = favoritos(useGame().state);
  const text = (n: Named) => plain(`${n.name} ${clans.find((c) => c.id === n.clan_id)?.name ?? ""} ${n.kekkei ?? ""}`);
  const shown = favPrimeiro(words.length ? list.filter((x) => { const g = get(x); return ([g].flat() as Named[]).some((n) => { const t = text(n); return words.every((w) => t.includes(w)); }); }) : list, favs, get);
  const box = list.length < min && !q ? null : <div className="mb-2"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} aria-label="Pesquisar" className="input text-sm" />
    {q && <p className="mt-1 text-[11px] text-stone-500">{shown.length ? `${shown.length} de ${list.length}` : "Ninguém com esse nome."}</p>}</div>;
  return { box, shown, q };
}

export function useFinder(list: Resident[], clans: Clan[], best: string, compact = false) {
  const [q, setQ] = useState(""), [rank, setRank] = useState(""), [clan, setClan] = useState(""), [tier, setTier] = useState(""), [sort, setSort] = useState(""), [n, setN] = useState(PAGE), [open, setOpen] = useState(!compact);
  const favs = favoritos(useGame().state), clanName = (id: number | null) => clans.find((c) => c.id === id)?.name ?? "", rankOf = (r: Resident) => (r.is_kage ? "Kage" : r.role === "ninja" ? rankName(r.rank) : "Civil");
  const words = plain(q).split(/\s+/).filter(Boolean);
  let found = list.filter((r) => {
    if (rank && rankOf(r) !== rank) return false;
    if (clan && String(r.clan_id ?? "") !== clan) return false;
    if (tier === "anime" ? !r.char_id : tier === "vila" ? !!r.char_id : tier ? String(r.tier) !== tier : false) return false;
    const t = plain(`${r.name} ${clanName(r.clan_id)} ${r.kekkei ?? ""}`);
    return words.every((w) => t.includes(w));
  });
  if (sort) found.sort((a, b) => sort === "genes" ? (genePct(b) ?? 0) - (genePct(a) ?? 0) : sort === "nome" ? a.name.localeCompare(b.name, "pt-BR") : (b[sort as "power"] as number) - (a[sort as "power"] as number));
  found = favPrimeiro(found, favs);   // quem o jogador favoritou abre qualquer lista
  const ranks = [...new Set(list.map(rankOf))], cl = [...new Set(list.map((r) => r.clan_id).filter((x): x is number => !!x))].map((id) => ({ id, name: clanName(id) })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const tiers = [...new Set(list.map((r) => r.tier ?? 0))].filter((t) => TIERS[t]).sort((a, b) => b - a), on = !!(q || rank || clan || tier);
  const set = (f: (v: string) => void) => (e: { target: { value: string } }) => { f(e.target.value); setN(PAGE); };
  const sel = "min-w-0 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1.5 text-xs text-stone-300";
  const bar = (
    <div className="mb-2 space-y-1.5">
      <div className="flex gap-1.5"><input type="search" value={q} onChange={set(setQ)} placeholder={compact ? "Pesquisar nome ou clã…" : "Pesquisar nome, clã ou linhagem…"} aria-label="Pesquisar" className="input min-w-0 flex-1 text-sm" />
        {compact && <button aria-expanded={open} className={`chip shrink-0 ${open || rank || clan || tier || sort ? "chip-on" : ""}`} onClick={() => setOpen(!open)}>Filtros</button>}</div>
      {open && <div className="grid grid-cols-2 gap-1.5">
        <select aria-label="Patente" value={rank} onChange={set(setRank)} className={sel}><option value="">Toda patente</option>{ranks.map((r) => <option key={r} value={r}>{r}</option>)}</select>
        <select aria-label="Clã" value={clan} onChange={set(setClan)} className={sel}><option value="">Todo clã</option>{cl.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Origem" value={tier} onChange={set(setTier)} className={sel}><option value="">Toda origem</option><option value="anime">Do anime</option><option value="vila">Da vila</option>{tiers.map((t) => <option key={t} value={t}>{TIERS[t]!.label}</option>)}</select>
        <select aria-label="Ordenar" value={sort} onChange={set(setSort)} className={sel}><option value="">{best}</option><option value="power">Mais poder</option><option value="genes">Melhores genes</option><option value="hp">Mais HP</option><option value="nome">Nome (A a Z)</option>{ATTRS.map((a) => <option key={a} value={a}>Mais {ATTR_LABEL[a].toLowerCase()}</option>)}</select>
      </div>}
      {on && <div className="flex justify-between text-[11px] text-stone-500"><span>{found.length} de {list.length}</span><button className="text-orange-300 hover:underline" onClick={() => { setQ(""); setRank(""); setClan(""); setTier(""); setN(PAGE); }}>limpar filtros</button></div>}
    </div>);
  const more = found.length === 0 ? <p className="py-3 text-center text-xs text-stone-500">{on ? "Ninguém com esses filtros." : "Ninguém disponível."}</p>
    : found.length > n ? <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setN(n + PAGE)}>Mostrar mais ({found.length - n})</button> : null;
  return { bar, shown: found.slice(0, n), more };
}
