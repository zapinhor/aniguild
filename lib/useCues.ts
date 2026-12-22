"use client";
import { useEffect, useRef } from "react";
// Toca cada som quando o relógio da transmissão passa pela hora dele (até 3 por vez, e nada do que ficou para trás ao abrir a tela).
export type Cue = { at: number; play: () => void };
export function useCues(cues: Cue[], clock: number, on = true) {
  const last = useRef(clock);
  useEffect(() => {
    const from = last.current; last.current = clock;
    if (!on || clock <= from || clock - from > 4000 || document.visibilityState !== "visible") return;
    cues.filter((c) => c.at > from && c.at <= clock).slice(-3).forEach((c, i) => setTimeout(c.play, i * 160));
  }, [clock, on, cues]);
}
