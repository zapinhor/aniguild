"use client";
import { useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { useOwned } from "@/lib/useOwned";
import { rpc } from "@/lib/supabase";
import { RARITY, charPower, type Owned, type Rarity } from "@/lib/game";
import { Icon, Stat } from "@/components/Icon";
import { StatBars } from "@/components/StatBars";
import { ARCHETYPE, STATS, charStat } from "@/lib/game";

export default function Colecao() {
  const { state, act } = useGame();
  const { owned, team, busyIds, loading, reload } = useOwned();
  const [q, setQ] = useState("");
  const [rar, setRar] = useState<Rarity | "">("");
  const [open, setOpen] = useState<Owned | null>(null);

  const list = useMemo(() => owned.filter((c) =>
    (!rar || c.rarity === rar) &&
    (!q || `${c.name} ${c.anime_title}`.toLowerCase().includes(q.toLowerCase()))), [owned, q, rar]);

  const byAnime = useMemo(() => {
    const m = new Map<string, number>();
    owned.forEach((c) => m.set(c.anime_title ?? "?", (m.get(c.anime_title ?? "?") ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [owned]);

  async function levelUp(c: Owned) {
    const r = await act(() => rpc<number>("level_up", { p_character: c.id }), (lv) => `${c.name} subiu para o nível ${lv}!`);
    if (r) { await reload(); setOpen((o) => o && { ...o, level: r, shards: o.shards - c.level * 3 }); }
  }
  async function showcase(c: Owned) {
    await act(() => rpc("set_showcase", { p_character: c.id }), () => `${c.name} agora é seu personagem de vitrine.`);
  }

  return (
    <div>
      <h1 className="h1">Coleção</h1>
      <p className="sub">{owned.length} personagens. Toque em um para subir de nível ou colocar na vitrine (amigos podem pegá-lo emprestado).</p>

      {byAnime.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          {byAnime.map(([a, n]) => (
            <button key={a} onClick={() => setQ(a)} className="rounded-full bg-zinc-800 px-3 py-1 hover:bg-zinc-700">{a} · {n}</button>
          ))}
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Buscar personagem ou anime" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={rar} onChange={(e) => setRar(e.target.value as Rarity | "")}>
          <option value="">Todas as raridades</option>
          {(["L", "E", "R", "C"] as Rarity[]).map((r) => <option key={r} value={r}>{RARITY[r].label}</option>)}
        </select>
      </div>

      {loading ? <p className="text-zinc-400">Carregando…</p> : list.length === 0 ? (
        <p className="text-zinc-400">Nenhum personagem aqui. Vá em Invocar!</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {list.map((c) => (
            <CharCard key={c.id} c={c} onClick={() => setOpen(c)}
              badge={team.includes(c.id) ? "No time" : busyIds.includes(c.id) ? "Em arco" : state?.showcase_character_id === c.id ? "Vitrine" : undefined} />
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4" onClick={() => setOpen(null)}>
          <div className="panel w-full max-w-sm space-y-3 bg-zinc-950" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto w-40"><CharCard c={open} /></div>
            <p className="text-center text-sm text-zinc-400">
              {RARITY[open.rarity].label} · Nível {open.level} · <Stat icon="poder">{charPower(open.base_power, open.level)}</Stat> · <Stat icon="fragmento">{open.shards}</Stat>
            </p>
            {open.archetype && <p className="text-center text-sm font-semibold text-fuchsia-300">{ARCHETYPE[open.archetype]}</p>}
            <StatBars values={Object.fromEntries(STATS.map((s) => [s.key, charStat(open, s.key, open.level)]))} />
            {open.level < 10 ? (
              <button className="btn w-full" disabled={open.shards < open.level * 3} onClick={() => levelUp(open)}>
                <Icon name="subir" size={16} className="mr-1 align-[-3px]" />Subir para nível {open.level + 1} · <Stat icon="fragmento">{open.level * 3}</Stat>
                <span className="block text-xs font-normal opacity-80"><Stat icon="poder">{charPower(open.base_power, open.level)} → {charPower(open.base_power, open.level + 1)}</Stat></span>
              </button>
            ) : <p className="text-center text-amber-300">Nível máximo!</p>}
            <button className="btn-ghost w-full" onClick={() => showcase(open)}>Colocar na vitrine</button>
          </div>
        </div>
      )}
    </div>
  );
}
