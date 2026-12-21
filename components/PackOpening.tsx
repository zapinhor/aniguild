"use client";
import { useEffect, useRef, useState } from "react";
import type { Character } from "@/lib/game";
import { RARITY } from "@/lib/game";
import { RARITY_COLOR, RARITY_ORDER, type Pack } from "@/lib/packs";
import { CharCard } from "./CharCard";
import { PackArt } from "./PackArt";
import { Stat } from "./Icon";

export type Pulled = Character & { new: boolean; shards: number };
type Stage = "idle" | "shake" | "tear" | "reveal";

const reduceMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Tela cheia de abertura: o pacote flutua; ao tocar, treme e brilha na cor da melhor carta,
 * a tampa rasga, e as cartas caem viradas (da pior para a melhor) para o jogador virar uma a uma.
 * Sem pacote (invocação simples), começa direto nas cartas.
 */
export function PackOpening({ pack, cards, onClose }: { pack: Pack | null; cards: Pulled[]; onClose: () => void }) {
  const sorted = [...cards].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
  const best = sorted[sorted.length - 1]?.rarity ?? "C";
  const [stage, setStage] = useState<Stage>(pack ? "idle" : "reveal");
  const [flipped, setFlipped] = useState<number[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && stage === "reveal") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, onClose]);

  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  function open() {
    if (stage !== "idle") return;
    if (reduceMotion()) return setStage("reveal");
    setStage("shake");
    later(() => setStage("tear"), 900);
    later(() => setStage("reveal"), 1550);
  }

  function flip(i: number) {
    if (flipped.includes(i)) return;
    setFlipped((f) => [...f, i]);
    const r = sorted[i].rarity;
    if ((r === "L" || r === "E") && !reduceMotion()) {
      later(() => setFlash(RARITY_COLOR[r]), 250);
      later(() => setFlash(null), 1050);
    }
  }

  const allUp = flipped.length === sorted.length;
  const glow = stage === "idle" ? (pack?.c2 ?? "#a21caf") : RARITY_COLOR[best];
  const gained = sorted.filter((c) => c.new).length;

  return (
    <div role="dialog" aria-modal="true" aria-label={pack ? `Abrindo o Pacote ${pack.name}` : "Invocação"}
      className="ag-fade fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 overflow-y-auto bg-zinc-950/95 p-4 backdrop-blur-sm"
      style={{ backgroundImage: "radial-gradient(circle at 50% 45%, #1e1b2e 0%, transparent 62%)" }}>
      <div className="ag-glow pointer-events-none absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[background] duration-500"
        style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 65%)`, opacity: stage === "reveal" ? 0.18 : stage === "idle" ? 0.35 : 0.85 }} />
      {flash && <div className="ag-flash pointer-events-none fixed inset-0 z-10" style={{ background: `radial-gradient(circle, ${flash}aa, transparent 70%)` }} />}

      {pack && stage !== "reveal" && (
        <>
          <button type="button" onClick={open} aria-label={`Abrir o Pacote ${pack.name}`} className="relative w-52 cursor-pointer sm:w-56">
            <div className={stage === "idle" ? "ag-bob" : stage === "shake" ? "ag-shake" : ""}>
              {/* corpo */}
              <div className={stage === "tear" ? "ag-sink" : ""} style={{ clipPath: "inset(15% 0 0 0)" }}><PackArt pack={pack} className="w-full" /></div>
              {/* tampa que rasga */}
              <div className={`absolute inset-0 ${stage === "tear" ? "ag-lid" : ""}`} style={{ clipPath: "inset(0 0 85% 0)" }}><PackArt pack={pack} className="w-full" /></div>
              {stage === "idle" && <div className="absolute inset-x-0 top-[15%] border-t-2 border-dashed opacity-70" style={{ borderColor: pack.accent }} />}
            </div>
          </button>
          {stage === "tear" && (
            <div className="ag-burst pointer-events-none absolute left-1/2 top-1/2 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ background: `radial-gradient(circle, #fff 0%, ${RARITY_COLOR[best]} 35%, transparent 70%)` }} />
          )}
          <p className="relative text-sm text-zinc-400">{stage === "idle" ? "Toque no pacote para abrir" : "\u00a0"}</p>
        </>
      )}

      {stage === "reveal" && (
        <>
          <div className="relative flex max-w-4xl flex-wrap justify-center gap-3 sm:gap-4">
            {sorted.map((c, i) => {
              const up = flipped.includes(i);
              return (
                <button key={i} type="button" onClick={() => flip(i)} aria-label={up ? `${RARITY[c.rarity].label}: ${c.name}` : `Virar a carta ${i + 1}`}
                  className="ag-deal relative w-[42vw] max-w-[150px] cursor-pointer [perspective:900px] sm:w-[150px]" style={{ animationDelay: `${i * 120}ms` }}>
                  {up && (c.rarity === "L" || c.rarity === "E") && (
                    <div className="ag-rays pointer-events-none absolute left-1/2 top-1/2 -z-10 aspect-square w-[170%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-45"
                      style={{ background: `repeating-conic-gradient(${RARITY_COLOR[c.rarity]} 0deg 8deg, transparent 8deg 30deg)` }} />
                  )}
                  <div className="ag-flip grid" style={{ transform: up ? "rotateY(180deg)" : "rotateY(0deg)" }}>
                    <div className="ag-face card-back col-start-1 row-start-1 grid place-items-center rounded-xl border-2 border-zinc-700">
                      <span className="grid size-14 place-items-center rounded-full border-2 border-fuchsia-400 text-2xl font-black text-fuchsia-400">A</span>
                    </div>
                    <div className="ag-face col-start-1 row-start-1 rounded-xl [transform:rotateY(180deg)]"
                      style={{ boxShadow: c.rarity === "C" ? undefined : `0 0 28px ${RARITY_COLOR[c.rarity]}66` }}>
                      <CharCard c={c} isNew={c.new} badge={c.new ? undefined : `+${c.shards} fragmentos`} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="relative flex flex-wrap items-center justify-center gap-3">
            {!allUp && <button type="button" className="btn-ghost" onClick={() => sorted.forEach((_, i) => flip(i))}>Revelar tudo</button>}
            {allUp && (
              <>
                <span className="text-sm text-zinc-400">
                  {gained} {gained === 1 ? "personagem novo" : "personagens novos"}
                  {sorted.length - gained > 0 && <> · <Stat icon="fragmento" className="text-sky-300">{sorted.reduce((s, c) => s + c.shards, 0)} fragmentos</Stat></>}
                </span>
                <button type="button" className="btn" onClick={onClose} autoFocus>Continuar</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
