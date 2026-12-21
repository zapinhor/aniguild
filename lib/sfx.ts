"use client";
// Sons do jogo, sintetizados na hora com Web Audio (nenhum arquivo para baixar).
// O botão de som no topo liga e desliga; a escolha fica salva no navegador.
import type { Rarity } from "./game";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const KEY = "ag-mute";
const listeners = new Set<() => void>();

export const isMuted = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
export function setMuted(m: boolean) {
  localStorage.setItem(KEY, m ? "1" : "0");
  listeners.forEach((f) => f());
}
export function onMuteChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

function audio() {
  if (typeof window === "undefined" || isMuted()) return null;
  try { return audioRaw(); } catch { return null; }
}
function audioRaw() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

/** Uma nota com envelope curto. */
function tone(freq: number, at = 0, dur = 0.18, type: OscillatorType = "sine", vol = 0.5, slideTo?: number) {
  try { toneRaw(freq, at, dur, type, vol, slideTo); } catch { /* som nunca quebra o jogo */ }
}
function toneRaw(freq: number, at: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  const a = audio(); if (!a || !master) return;
  const t = a.currentTime + at;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

/** Ruído filtrado (vento, rasgo, explosão). */
function noise(at = 0, dur = 0.5, from = 400, to = 4000, vol = 0.4, q = 1.2) {
  try { noiseRaw(at, dur, from, to, vol, q); } catch { /* som nunca quebra o jogo */ }
}
function noiseRaw(at: number, dur: number, from: number, to: number, vol: number, q: number) {
  const a = audio(); if (!a || !master) return;
  const t = a.currentTime + at;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

export const sfx = {
  click: () => tone(660, 0, 0.06, "triangle", 0.25),
  coin: () => { tone(988, 0, 0.09, "square", 0.18); tone(1319, 0.07, 0.22, "square", 0.18); },
  buy: () => { tone(523, 0, 0.08, "triangle", 0.3); tone(784, 0.06, 0.08, "triangle", 0.3); tone(1047, 0.12, 0.2, "triangle", 0.3); },
  error: () => { tone(220, 0, 0.12, "sawtooth", 0.18); tone(165, 0.1, 0.2, "sawtooth", 0.18); },
  notify: () => { tone(880, 0, 0.12, "sine", 0.35); tone(1175, 0.1, 0.25, "sine", 0.35); },
  /** Fendas vibrando antes de abrir. */
  charge: (secs = 1.6) => { noise(0, secs, 150, 2400, 0.3, 3); tone(110, 0, secs, "sawtooth", 0.08, 440); },
  /** O portal rasga. */
  burst: () => { noise(0, 0.9, 3000, 200, 0.6, 0.7); tone(196, 0, 0.9, "sine", 0.5, 49); tone(784, 0.05, 0.6, "triangle", 0.2, 1568); },
  /** Carta virando; o som sobe com a raridade. */
  flip: (r: Rarity) => {
    noise(0, 0.08, 2000, 6000, 0.15, 0.8);
    const base = { C: 523, R: 659, E: 784, L: 988 }[r];
    tone(base, 0.02, 0.16, "triangle", 0.25);
    if (r === "E") { tone(base * 1.25, 0.1, 0.3, "sine", 0.3); tone(base * 1.5, 0.18, 0.4, "sine", 0.3); }
    if (r === "L") [1, 1.26, 1.5, 2].forEach((m, i) => tone(base * m, 0.08 + i * 0.09, 0.6, "sine", 0.32));
  },
  fuse: () => { tone(330, 0, 0.5, "sawtooth", 0.12, 990); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35 + i * 0.07, 0.4, "triangle", 0.28)); },
  trade: () => { tone(587, 0, 0.12, "triangle", 0.3); tone(880, 0.1, 0.12, "triangle", 0.3); tone(740, 0.2, 0.25, "triangle", 0.3); },
};
