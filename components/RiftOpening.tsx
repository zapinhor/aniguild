"use client";
import { useEffect, useRef, useState } from "react";
import { RARITY, type Character, type Rarity } from "@/lib/game";
import { RARITY_COLOR, RARITY_ORDER, RIFT, type RiftKind } from "@/lib/universes";
import { sfx } from "@/lib/sfx";
import { CharCard } from "./CharCard";
import { RiftArt } from "./RiftArt";

export type Pulled = Character & { new: boolean; copies: number; level: number; rift: RiftKind };
type Stage = "charge" | "converge" | "portal" | "cards";

const reduceMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Abertura das fendas (canvas "Abrindo fendas"): os cristais tremem enquanto o servidor sorteia,
 * se juntam, um portal rasga a tela e todos os personagens saem de uma vez, virados.
 * Depois viram sozinhos, do Comum ao Lendário, com som e brilho na cor da raridade.
 */
export function RiftOpening({ items, cards, onClose }: { items: { kind: RiftKind; qty: number }[]; cards: Pulled[] | null; onClose: () => void }) {
  const [stage, setStage] = useState<Stage>(reduceMotion() ? "cards" : "charge");
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [flash, setFlash] = useState<string | null>(null);
  const started = useRef(Date.now());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

  const sorted = cards ? [...cards].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity)) : [];
  const best: Rarity = sorted[sorted.length - 1]?.rarity ?? "C";

  useEffect(() => { if (!reduceMotion()) sfx.charge(1.8); return () => timers.current.forEach(clearTimeout); }, []);

  // Quando o resultado chega (e o cristal já tremeu um pouco), segue a animação
  useEffect(() => {
    if (!cards) return;
    if (reduceMotion()) { setStage("cards"); return; }
    const wait = Math.max(0, 1300 - (Date.now() - started.current));
    later(() => setStage("converge"), wait);
    later(() => { setStage("portal"); sfx.burst(); }, wait + 650);
    later(() => setStage("cards"), wait + 1650);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  // Vira as cartas em sequência, mais rápido quando são muitas
  useEffect(() => {
    if (stage !== "cards" || !sorted.length) return;
    const step = sorted.length > 20 ? 70 : sorted.length > 10 ? 110 : 180;
    sorted.forEach((_, i) => later(() => flip(i), 500 + i * step));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && stage === "cards") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, onClose]);

  const upRef = useRef<Set<number>>(new Set());
  function flip(i: number) {
    if (upRef.current.has(i) || !sorted[i]) return;
    upRef.current.add(i);
    setFlipped(new Set(upRef.current));
    const r = sorted[i].rarity;
    sfx.flip(r);
    if ((r === "L" || r === "E") && !reduceMotion()) {
      later(() => setFlash(RARITY_COLOR[r]), 200);
      later(() => setFlash(null), 1000);
    }
  }
  function revealAll() {
    timers.current.forEach(clearTimeout); timers.current = [];
    upRef.current = new Set(sorted.map((_, i) => i));
    setFlipped(new Set(upRef.current));
    sfx.flip(best);
  }

  const allUp = sorted.length > 0 && flipped.size >= sorted.length;
  const news = sorted.filter((c) => c.new).length;
  const crystals = items.filter((x) => x.qty > 0);
  const small = sorted.length > 15;

  return (
    <div role="dialog" aria-modal="true" aria-label="Abrindo fendas"
      className="ag-fade fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-zinc-950/95 p-4 backdrop-blur-sm"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% 40%, #1a1033 0%, transparent 65%)" }}>
      {flash && <div className="ag-flash pointer-events-none fixed inset-0 z-10" style={{ background: `radial-gradient(circle, ${flash}99, transparent 70%)` }} />}

      {stage !== "cards" && (
        <div className="relative flex min-h-full w-full flex-1 flex-col items-center justify-center gap-10">
          {(stage === "charge" || stage === "converge") && (
            <div className="flex flex-wrap items-end justify-center gap-6 sm:gap-12">
              {crystals.map((x, i) => (
                <div key={x.kind} className={stage === "charge" ? "ag-quake" : "ag-converge"}
                  style={{ ["--tx" as string]: `${((crystals.length - 1) / 2 - i) * 130}px`, animationDelay: stage === "charge" ? `${i * 40}ms` : undefined }}>
                  <div className="relative">
                    <RiftArt rift={RIFT[x.kind]} size={80} />
                    {x.qty > 1 && <span className="absolute -right-2 -top-2 rounded-full bg-white px-2 py-0.5 text-xs font-black text-zinc-900">×{x.qty}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {stage === "portal" && (
            <>
              <div className="ag-portal relative size-[min(80vw,460px)] overflow-hidden rounded-full" style={{ boxShadow: `0 0 120px ${RARITY_COLOR[best]}99` }}>
                <div className="ag-spin absolute -inset-[20%]" style={{ background: "conic-gradient(#f97316,#10b981,#7c3aed,#06b6d4,#ec4899,#fbbf24,#f97316)", filter: "blur(18px)" }} />
                <div className="absolute inset-[16%] rounded-full" style={{ background: `radial-gradient(circle, #fff 0, ${RARITY_COLOR[best]} 20%, #1a1033 62%, #050507)` }} />
              </div>
              <div className="ag-flash pointer-events-none fixed inset-0 bg-white" />
            </>
          )}
          <p className="text-sm text-zinc-400">{stage === "charge" ? (cards ? "As fendas estão rachando…" : "Abrindo as fendas…") : "\u00a0"}</p>
        </div>
      )}

      {stage === "cards" && (
        <div className="relative my-auto flex w-full max-w-6xl flex-col items-center gap-5 py-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-fuchsia-300">{sorted.length} personagens atravessaram o portal</p>
          <div className={`grid w-full justify-center gap-2 sm:gap-3 ${small ? "grid-cols-[repeat(auto-fill,minmax(96px,1fr))] sm:grid-cols-[repeat(auto-fill,112px)]" : "grid-cols-[repeat(auto-fill,minmax(120px,1fr))] sm:grid-cols-[repeat(auto-fill,150px)]"}`}>
            {sorted.map((c, i) => {
              const up = flipped.has(i);
              const rift = RIFT[c.rift];
              return (
                <button key={i} type="button" onClick={() => flip(i)} aria-label={up ? `${RARITY[c.rarity].label}: ${c.name}` : `Virar a carta ${i + 1}`}
                  className="ag-out relative cursor-pointer [perspective:900px]"
                  style={{ ["--fx" as string]: `${((i * 37) % 11 - 5) * 30}px`, ["--fy" as string]: `${120 + ((i * 53) % 7) * 20}px`, animationDelay: `${Math.min(i, 30) * 18}ms` }}>
                  {up && c.rarity === "L" && (
                    <div className="ag-rays pointer-events-none absolute left-1/2 top-1/2 -z-10 aspect-square w-[170%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40"
                      style={{ background: `repeating-conic-gradient(${RARITY_COLOR.L} 0deg 8deg, transparent 8deg 30deg)` }} />
                  )}
                  <div className="ag-flip grid" style={{ transform: up ? "rotateY(180deg)" : "rotateY(0deg)" }}>
                    <div className="ag-face col-start-1 row-start-1 grid place-items-center rounded-2xl border-2"
                      style={{ borderColor: rift.c2, background: `linear-gradient(150deg, ${rift.c1}, #0b0b12)` }}>
                      <RiftArt rift={rift} size={small ? 30 : 40} />
                    </div>
                    <div className="ag-face col-start-1 row-start-1 [transform:rotateY(180deg)]">
                      <CharCard c={c} isNew={c.new} badge={c.new ? undefined : "+1 cópia"} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="sticky bottom-2 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-zinc-950/80 px-4 py-2 backdrop-blur">
            {!allUp ? <button type="button" className="btn-ghost" onClick={revealAll}>Revelar tudo</button> : (
              <>
                <span className="text-sm text-zinc-300">
                  {news} {news === 1 ? "novo" : "novos"} · {sorted.length - news} {sorted.length - news === 1 ? "cópia" : "cópias"} · melhor: <b style={{ color: RARITY_COLOR[best] }}>{RARITY[best].label}</b>
                </span>
                <button type="button" className="btn" onClick={onClose} autoFocus>Continuar</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
