"use client";
import { useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { RiftArt } from "@/components/RiftArt";
import { RiftOpening, type Pulled } from "@/components/RiftOpening";
import { Icon, Stat } from "@/components/Icon";
import { rpc } from "@/lib/supabase";
import { RARITY, fmt, type Rarity } from "@/lib/game";
import { MAX_OPEN, RARITY_COLOR, RIFT, RIFTS, type RiftKind } from "@/lib/universes";
import { sfx } from "@/lib/sfx";

const ORDER: Rarity[] = ["L", "E", "R", "C"];

export default function Multiverso() {
  const { state, act, refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<Partial<Record<RiftKind, number>>>({});
  const [opening, setOpening] = useState<{ items: { kind: RiftKind; qty: number }[]; cards: Pulled[] | null } | null>(null);

  const coins = state?.coins ?? 0;
  const inv = useMemo(() => RIFTS.filter((r) => (state?.rifts?.[r.id] ?? 0) > 0), [state?.rifts]);
  const stored = inv.reduce((s, r) => s + (state?.rifts?.[r.id] ?? 0), 0);
  const total = Object.values(pick).reduce((s, n) => s + (n ?? 0), 0);
  const have = (k: RiftKind) => state?.rifts?.[k] ?? 0;

  function step(k: RiftKind, d: number) {
    sfx.click();
    setPick((p) => {
      const cur = p[k] ?? 0;
      const next = Math.max(0, Math.min(have(k), cur + d, cur + (MAX_OPEN - total)));
      return { ...p, [k]: next };
    });
  }
  function pickAll() {
    sfx.click();
    let left = MAX_OPEN; const p: Partial<Record<RiftKind, number>> = {};
    for (const r of inv) { const n = Math.min(have(r.id), left); p[r.id] = n; left -= n; }
    setPick(p);
  }

  async function buy(k: RiftKind, qty: number) {
    setBusy(true);
    const r = await act(() => rpc<number>("buy_rifts", { p_kind: k, p_qty: qty }),
      (n) => `${qty} ${qty === 1 ? "fenda guardada" : "fendas guardadas"} (${RIFT[k].name}: ${n} no inventário).`);
    if (r !== undefined) sfx.buy();
    setBusy(false);
  }
  async function daily() {
    setBusy(true);
    const k = await act(() => rpc<RiftKind>("claim_daily_rift"), (x) => `Fenda grátis: ${RIFT[x].name}! Ela foi para o inventário.`);
    if (k) { sfx.buy(); setPick((p) => ({ ...p, [k]: (p[k] ?? 0) })); }
    setBusy(false);
  }
  async function open() {
    const items = (Object.entries(pick) as [RiftKind, number][]).filter(([, n]) => n > 0).map(([kind, qty]) => ({ kind, qty }));
    if (!items.length) return;
    setBusy(true);
    setOpening({ items, cards: null });
    try {
      const r = await rpc<{ cards: Pulled[] }>("open_rifts", { p_items: items });
      setOpening({ items, cards: r.cards });
      setPick({});
    } catch (e) {
      setOpening(null);
      await act(async () => { throw e; });
    } finally {
      setBusy(false);
      refresh();
    }
  }

  return (
    <div>
      <h1 className="h1">Multiverso</h1>
      <p className="sub">Compre fendas seladas de cada universo, guarde no inventário e abra quando quiser: até {MAX_OPEN} de uma vez, 5 personagens por fenda. Repetidos viram cópias para fundir.</p>

      {state?.free_summon && (
        <section className="panel mb-5 flex flex-wrap items-center gap-4 border-fuchsia-700/60 bg-gradient-to-r from-fuchsia-900/40 to-zinc-900/60">
          <span className="grid size-11 place-items-center rounded-xl bg-fuchsia-500/20 text-fuchsia-300"><Icon name="fenda" size={24} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">Fenda grátis do dia</p>
            <p className="text-sm text-zinc-400">Um universo sorteado. Renova à meia-noite (horário de Brasília).</p>
          </div>
          <button className="btn" disabled={busy} onClick={daily}>Pegar fenda</button>
        </section>
      )}

      <section className="panel mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-bold">Suas fendas seladas</h2>
          <span className="text-sm text-zinc-500">{stored} {stored === 1 ? "guardada" : "guardadas"}</span>
          {inv.length > 0 && <button className="ml-auto text-sm text-fuchsia-300 hover:underline" onClick={pickAll}>Escolher até {MAX_OPEN}</button>}
        </div>
        {inv.length === 0 ? (
          <p className="text-sm text-zinc-400">Nenhuma fenda guardada. Compre abaixo ou mande personagens em arcos: eles voltam com fendas.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {inv.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-2xl border bg-zinc-900 px-3 py-2" style={{ borderColor: `${r.c2}88` }}>
                <RiftArt rift={r} size={24} />
                <div className="flex flex-col leading-tight">
                  <span className="text-sm font-semibold">{r.name}</span>
                  <span className="text-xs text-zinc-500">{have(r.id)} {have(r.id) === 1 ? "guardada" : "guardadas"}</span>
                </div>
                <div className="ml-1 flex items-center gap-1.5">
                  <button className="grid size-8 place-items-center rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30" aria-label={`Menos ${r.name}`}
                    disabled={!pick[r.id]} onClick={() => step(r.id, -1)}>−</button>
                  <span className="w-6 text-center font-bold tabular-nums" aria-live="polite">{pick[r.id] ?? 0}</span>
                  <button className="grid size-8 place-items-center rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30" aria-label={`Mais ${r.name}`}
                    disabled={(pick[r.id] ?? 0) >= have(r.id) || total >= MAX_OPEN} onClick={() => step(r.id, 1)}>+</button>
                </div>
              </div>
            ))}
          </div>
        )}
        {inv.length > 0 && (
          <button className="w-full rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-4 py-3 font-bold shadow-lg shadow-fuchsia-900/40 transition hover:brightness-110 disabled:opacity-40 sm:w-auto"
            disabled={busy || total === 0} onClick={open}>
            {total === 0 ? "Escolha as fendas para abrir" : `Abrir ${total} ${total === 1 ? "fenda" : "fendas"} · ${total * 5} personagens`}
          </button>
        )}
      </section>

      <h2 className="mb-3 font-bold">Universos</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {RIFTS.map((r) => (
          <div key={r.id} className="relative flex gap-4 overflow-hidden rounded-2xl border p-4"
            style={{ borderColor: `${r.c2}55`, background: `linear-gradient(150deg, ${r.c1}, #111114 70%)` }}>
            <RiftArt rift={r} size={70} float />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: r.accent }}>{r.kind}</span>
              <span className="text-lg font-bold leading-tight">{r.name}</span>
              <span className="text-xs text-zinc-400">{r.desc}</span>
              <div className="mt-1 flex h-1.5 overflow-hidden rounded-full" role="img"
                aria-label={ORDER.map((k) => `${RARITY[k].label} ${r.odds[k]}%`).join(", ")}>
                {ORDER.map((k) => <div key={k} style={{ width: `${r.odds[k]}%`, background: RARITY_COLOR[k] }} />)}
              </div>
              <span className="text-[11px] text-zinc-400">{ORDER.filter((k) => r.odds[k]).map((k) => `${RARITY[k].label} ${r.odds[k]}%`).join(" · ")}</span>
              <span className="text-[11px] text-zinc-500">{r.rule}</span>
              <div className="mt-1 flex flex-wrap gap-2">
                {[1, 5, 10].map((n) => (
                  <button key={n} className="rounded-lg px-3 py-1.5 text-sm font-bold transition hover:brightness-110 disabled:opacity-40"
                    style={{ background: n === 1 ? r.c2 : "#27272a" }} disabled={busy || coins < r.price * n} onClick={() => buy(r.id, n)}>
                    {n === 1 ? <Stat icon="moeda">{fmt(r.price)}</Stat> : <>×{n} · <Stat icon="moeda">{fmt(r.price * n)}</Stat></>}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-6 text-sm text-zinc-500">
        Repetidos viram cópias: na Coleção, cópias sobem o nível do personagem (fusão) ou podem ser vendidas.
        Arcos devolvem fendas do universo dos personagens que você mandou.
      </p>

      {opening && <RiftOpening items={opening.items} cards={opening.cards} onClose={() => setOpening(null)} />}
    </div>
  );
}
