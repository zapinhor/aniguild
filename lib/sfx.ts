"use client";
// Sons curtos sintetizados com Web Audio (sem arquivos). A escolha de mudo fica salva no navegador.
let ctx: AudioContext | null = null;
const KEY = "kv-mute";
const listeners = new Set<() => void>();

export const isMuted = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
export function setMuted(m: boolean) { localStorage.setItem(KEY, m ? "1" : "0"); listeners.forEach((f) => f()); }
export function onMuteChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

function tone(freq: number, dur: number, type: OscillatorType = "sine", delay = 0, vol = 0.18) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    if (!ctx) ctx = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* som nunca quebra o jogo */ }
}

export const sfx = {
  click: () => tone(660, 0.06, "triangle"),
  ok: () => { tone(523, 0.12, "triangle"); tone(784, 0.18, "triangle", 0.08); },
  error: () => { tone(220, 0.15, "square", 0, 0.08); tone(180, 0.2, "square", 0.1, 0.08); },
  birth: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, "sine", i * 0.09)),
  bell: () => { tone(880, 0.6, "sine"); tone(1320, 0.5, "sine", 0.02, 0.08); },
  drum: () => { tone(110, 0.2, "sine", 0, 0.3); tone(90, 0.25, "sine", 0.15, 0.3); },
};
