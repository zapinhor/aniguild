"use client";
import { useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { rpc } from "@/lib/supabase";
import { RARITY, fmt, type Character } from "@/lib/game";

type Pulled = Character & { new: boolean; shards: number };
type SummonResult = { cost: number; cards: Pulled[] };

const RATES: [keyof typeof RARITY, string][] = [["L", "2%"], ["E", "8%"], ["R", "30%"], ["C", "60%"]];

export default function Invocar() {
  const { state, act } = useGame();
  const [cards, setCards] = useState<Pulled[]>([]);
  const [busy, setBusy] = useState(false);

  async function summon(n: 1 | 10) {
    setBusy(true);
    const r = await act(() => rpc<SummonResult>("summon", { p_count: n }));
    if (r) setCards(r.cards.map((c) => ({ ...c, base_power: { C: 10, R: 25, E: 60, L: 150 }[c.rarity], anime_id: null })));
    setBusy(false);
  }

  const free = state?.free_summon;
  return (
    <div>
      <h1 className="h1">Invocar</h1>
      <p className="sub">Personagens mais favoritados no MyAnimeList são mais raros. Repetidos viram 💠 fragmentos para subir de nível.</p>

      <div className="panel mb-5 flex flex-wrap items-center gap-3">
        <button className="btn" disabled={busy} onClick={() => summon(1)}>
          {free ? "Invocar 1 (grátis hoje)" : "Invocar 1 · 🪙 100"}
        </button>
        <button className="btn bg-amber-500 text-zinc-950 hover:bg-amber-400" disabled={busy || (state?.coins ?? 0) < 900} onClick={() => summon(10)}>
          Invocar 10 · 🪙 900
        </button>
        <span className="text-sm text-zinc-400">Você tem 🪙 {fmt(state?.coins ?? 0)}</span>
        <div className="ml-auto flex gap-3 text-xs">
          {RATES.map(([r, p]) => <span key={r} className={RARITY[r].text}>{RARITY[r].label} {p}</span>)}
        </div>
      </div>
      <p className="mb-4 text-xs text-zinc-500">No pacote de 10, a última carta é no mínimo Rara.</p>

      {cards.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {cards.map((c, i) => (
            <div key={i} className="animate-[fadeIn_.4s_ease_both]" style={{ animationDelay: `${i * 90}ms` }}>
              <CharCard c={c} isNew={c.new} badge={c.new ? undefined : `+${c.shards} 💠`} />
            </div>
          ))}
        </div>
      )}
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}
