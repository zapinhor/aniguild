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

// Rajada de ruído filtrado: fumaça do "poof" da invocação
function noise(dur: number, delay = 0, vol = 0.22, from = 1800, to = 300) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    if (!ctx) ctx = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  } catch { /* som nunca quebra o jogo */ }
}

export const sfx = {
  tick: () => tone(1200, 0.025, "sine", 0, 0.035),
  coin: () => { tone(1568, 0.08, "square", 0, 0.05); tone(2093, 0.14, "square", 0.06, 0.05); },
  scroll: () => { noise(0.25, 0, 0.08, 4000, 800); tone(784, 0.2, "triangle", 0.12); tone(1175, 0.3, "triangle", 0.2); },
  poof: () => { noise(0.55, 0, 0.3, 2400, 200); tone(140, 0.3, "sine", 0, 0.2); },
  charge: () => [220, 277, 330, 415, 494, 587].forEach((f, i) => tone(f, 0.16, "sawtooth", i * 0.13, 0.04)),
  reveal: (rare = false) => (rare ? [784, 988, 1175, 1568, 1976] : [659, 880, 1047]).forEach((f, i) => tone(f, 0.35, "triangle", i * 0.08, 0.14)),
  arrive: () => { tone(587, 0.1, "triangle", 0, 0.1); tone(880, 0.16, "triangle", 0.09, 0.1); },
  click: () => tone(660, 0.06, "triangle"),
  ok: () => { tone(523, 0.12, "triangle"); tone(784, 0.18, "triangle", 0.08); },
  error: () => { tone(220, 0.15, "square", 0, 0.08); tone(180, 0.2, "square", 0.1, 0.08); },
  birth: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, "sine", i * 0.09)),
  bell: () => { tone(880, 0.6, "sine"); tone(1320, 0.5, "sine", 0.02, 0.08); },
  drum: () => { tone(110, 0.2, "sine", 0, 0.3); tone(90, 0.25, "sine", 0.15, 0.3); },
};
