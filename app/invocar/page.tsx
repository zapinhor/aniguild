"use client";
import { useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PackArt } from "@/components/PackArt";
import { PackOpening, type Pulled } from "@/components/PackOpening";
import { Icon, Stat } from "@/components/Icon";
import { rpc } from "@/lib/supabase";
import { RARITY, fmt } from "@/lib/game";
import { PACKS, RARITY_COLOR, type Pack } from "@/lib/packs";

type SummonResult = { cost: number; cards: Pulled[] };
const ORDER = ["L", "E", "R", "C"] as const;

export default function Invocar() {
  const { state, act } = useGame();
  const [opening, setOpening] = useState<{ pack: Pack | null; cards: Pulled[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const coins = state?.coins ?? 0;

  async function summonOne() {
    setBusy(true);
    const r = await act(() => rpc<SummonResult>("summon", { p_count: 1 }));
    if (r) setOpening({ pack: null, cards: r.cards });
    setBusy(false);
  }

  async function buy(pack: Pack) {
    setBusy(true);
    const r = await act(() => rpc<SummonResult>("open_pack", { p_pack: pack.id }));
    if (r) setOpening({ pack, cards: r.cards });
    setBusy(false);
  }

  const free = state?.free_summon;
  return (
    <div>
      <h1 className="h1">Invocar</h1>
      <p className="sub">
        Personagens mais favoritados na AniList são mais raros. Repetidos viram <Stat icon="fragmento" className="text-sky-300">fragmentos</Stat> para subir de nível.
      </p>

      <section className="panel mb-6 flex flex-wrap items-center gap-4">
        <span className="grid size-11 place-items-center rounded-xl bg-fuchsia-500/15 text-fuchsia-300"><Icon name="invocar" size={24} /></span>
        <div className="mr-auto">
          <p className="font-bold">Invocação simples</p>
          <p className="text-sm text-zinc-400">1 personagem · 1 grátis por dia, depois 100 moedas</p>
        </div>
        <button className="btn" disabled={busy || (!free && coins < 100)} onClick={summonOne}>
          {free ? "Invocar grátis" : <Stat icon="moeda">Invocar · 100</Stat>}
        </button>
      </section>

      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Icon name="pacote" className="text-fuchsia-300" />Pacotes de 5 personagens</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {PACKS.map((p) => (
          <div key={p.id} className="panel flex flex-col gap-4">
            <button type="button" className="mx-auto transition hover:-translate-y-1 disabled:opacity-60" disabled={busy || coins < p.price}
              onClick={() => buy(p)} aria-label={`Comprar e abrir o Pacote ${p.name}`}>
              <PackArt pack={p} className="w-36" />
            </button>
            <div className="flex items-baseline justify-between">
              <span className="font-bold">Pacote {p.name}</span>
              <Stat icon="moeda" className="font-bold text-amber-300">{fmt(p.price)}</Stat>
            </div>
            <div>
              <div className="flex h-2 overflow-hidden rounded-full bg-zinc-800">
                {ORDER.map((r) => <div key={r} style={{ width: `${p.odds[r]}%`, background: RARITY_COLOR[r] }} />)}
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1 text-[11px] text-zinc-400">
                {ORDER.map((r) => <span key={r}><span className={`block font-semibold ${RARITY[r].text}`}>{RARITY[r].label}</span>{p.odds[r]}%</span>)}
              </div>
            </div>
            <p className="rounded-lg bg-zinc-800/60 px-3 py-2 text-sm text-zinc-300">{p.rule}</p>
            <button className="btn mt-auto" disabled={busy || coins < p.price} onClick={() => buy(p)}>
              {coins < p.price ? `Faltam ${fmt(p.price - coins)} moedas` : "Abrir pacote"}
            </button>
          </div>
        ))}
      </div>

      {opening && <PackOpening pack={opening.pack} cards={opening.cards} onClose={() => setOpening(null)} />}
    </div>
  );
}
