"use client";
import { useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { useOwned } from "@/lib/useOwned";
import { rpc } from "@/lib/supabase";
import { ARCHETYPE, COPY_VALUE, RARITY, STATS, charPower, charStat, fmt, fuseCost, ratePerHour, type Owned, type Rarity, type UniverseId } from "@/lib/game";
import { RIFT, RIFTS } from "@/lib/universes";
import { Icon, Stat } from "@/components/Icon";
import { StatBars } from "@/components/StatBars";
import { sfx } from "@/lib/sfx";

type Sort = "poder" | "copias" | "nome";

export default function Colecao() {
  const { state, act } = useGame();
  const { owned, team, busyIds, loading, reload, patch } = useOwned();
  const [q, setQ] = useState("");
  const [rar, setRar] = useState<Rarity | "">("");
  const [uni, setUni] = useState<UniverseId | "">("");
  const [sort, setSort] = useState<Sort>("poder");
  const [openId, setOpenId] = useState<number | null>(null);
  const [fused, setFused] = useState(0);
  const open = owned.find((c) => c.id === openId) ?? null;

  const list = useMemo(() => owned.filter((c) =>
    (!rar || c.rarity === rar) && (!uni || c.universe === uni) &&
    (!q || `${c.name} ${c.anime_title}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => sort === "nome" ? a.name.localeCompare(b.name)
      : sort === "copias" ? b.copies - a.copies || a.name.localeCompare(b.name)
      : charPower(b.base_power, b.level) - charPower(a.base_power, a.level) || a.name.localeCompare(b.name)), [owned, q, rar, uni, sort]);

  const fusable = owned.filter((c) => c.level < 10 && c.copies >= fuseCost(c.level)).length;
  const totalCopies = owned.reduce((s, c) => s + c.copies, 0);

  async function fuse(c: Owned) {
    const r = await act(() => rpc<{ level: number; copies: number }>("fuse", { p_character: c.id }), (x) => `${c.name} chegou ao nível ${x.level}!`);
    if (r) { patch(c.id, r); setFused((f) => f + 1); sfx.fuse(); reload(); }
  }
  async function sell(c: Owned) {
    const r = await act(() => rpc<number>("sell_copies", { p_character: c.id, p_qty: 1 }), (g) => `Cópia vendida: +${fmt(g)} moedas.`);
    if (r) { patch(c.id, { copies: c.copies - 1 }); sfx.coin(); reload(); }
  }
  async function showcase(c: Owned) {
    await act(() => rpc("set_showcase", { p_character: c.id }), () => `${c.name} agora é seu personagem de vitrine.`);
  }

  return (
    <div>
      <h1 className="h1">Coleção</h1>
      <p className="sub">
        {owned.length} personagens · {totalCopies} {totalCopies === 1 ? "cópia" : "cópias"} guardadas.
        Toque em um para fundir cópias (sobe o nível), vender cópias ou colocar na vitrine.
        {fusable > 0 && <span className="ml-1 font-semibold text-emerald-300">{fusable} {fusable === 1 ? "pronto" : "prontos"} para fundir!</span>}
      </p>

      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <button onClick={() => setUni("")} className={`rounded-full px-3 py-1 ${!uni ? "bg-fuchsia-600" : "bg-zinc-800 hover:bg-zinc-700"}`}>Todos os universos</button>
        {RIFTS.filter((r) => r.id !== "nexo").map((r) => (
          <button key={r.id} onClick={() => setUni(r.id as UniverseId)} className="rounded-full px-3 py-1 hover:brightness-125"
            style={{ background: uni === r.id ? r.c2 : "#27272a" }}>
            {r.name} · {owned.filter((c) => c.universe === r.id).length}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Buscar personagem ou anime" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <select className="input w-auto" value={rar} onChange={(e) => setRar(e.target.value as Rarity | "")} aria-label="Raridade">
          <option value="">Todas as raridades</option>
          {(["L", "E", "R", "C"] as Rarity[]).map((r) => <option key={r} value={r}>{RARITY[r].label}</option>)}
        </select>
        <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar">
          <option value="poder">Mais fortes</option>
          <option value="copias">Mais cópias</option>
          <option value="nome">Nome</option>
        </select>
      </div>

      {loading ? <p className="text-zinc-400">Carregando…</p> : list.length === 0 ? (
        <p className="text-zinc-400">Nenhum personagem aqui. Vá ao Multiverso!</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {list.map((c) => (
            <CharCard key={c.id} c={c} showFuse onClick={() => { sfx.click(); setOpenId(c.id); }}
              badge={team.includes(c.id) ? "No time" : busyIds.includes(c.id) ? "Em arco" : state?.showcase_character_id === c.id ? "Vitrine" : undefined} />
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-black/70 p-4" onClick={() => setOpenId(null)}>
          <div className="panel w-full max-w-sm space-y-3 bg-zinc-950" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={open.name}>
            <div key={fused} className={`mx-auto w-44 ${fused ? "ag-pop" : ""}`}><CharCard c={open} /></div>
            <p className="text-center text-sm text-zinc-400">
              {RARITY[open.rarity].label} · {open.universe ? RIFT[open.universe].name : "—"}
              {open.archetype && <> · <span className="font-semibold text-fuchsia-300">{ARCHETYPE[open.archetype]}</span></>}
            </p>
            <StatBars values={Object.fromEntries(STATS.map((s) => [s.key, charStat(open, s.key, open.level)]))} />

            {open.level < 10 ? (
              <div className="rounded-xl border border-zinc-800 p-3">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-semibold">Nv {open.level} → Nv {open.level + 1}</span>
                  <span className={open.copies >= fuseCost(open.level) ? "text-emerald-300" : "text-zinc-400"}>
                    usa {fuseCost(open.level)} {fuseCost(open.level) === 1 ? "cópia" : "cópias"} · você tem {open.copies}
                  </span>
                </div>
                <p className="mb-2 text-xs text-zinc-400">
                  <Stat icon="poder">{charPower(open.base_power, open.level)} → {charPower(open.base_power, open.level + 1)}</Stat> ·{" "}
                  <Stat icon="moeda">+{ratePerHour(open, open.level)}/h → +{ratePerHour(open, open.level + 1)}/h</Stat>
                </p>
                <button className="btn w-full bg-emerald-600 hover:bg-emerald-500" disabled={open.copies < fuseCost(open.level)} onClick={() => fuse(open)}>
                  <Icon name="fundir" size={16} className="mr-1 align-[-3px]" />Fundir cópias
                </button>
                {open.copies < fuseCost(open.level) && <p className="mt-2 text-center text-xs text-zinc-500">Consiga repetidos abrindo fendas de {open.universe ? RIFT[open.universe].name : "qualquer universo"}.</p>}
              </div>
            ) : <p className="text-center text-amber-300">Nível máximo!</p>}

            {open.copies > 0 && (
              <button className="btn-ghost w-full" onClick={() => sell(open)}>
                <Icon name="vender" size={16} className="mr-1 align-[-3px]" />Vender 1 cópia · <Stat icon="moeda">{fmt(COPY_VALUE[open.rarity])}</Stat>
              </button>
            )}
            <button className="btn-ghost w-full" onClick={() => showcase(open)}>
              <Icon name="vitrine" size={16} className="mr-1 align-[-3px]" />Colocar na vitrine
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
