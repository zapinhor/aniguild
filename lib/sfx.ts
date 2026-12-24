"use client";
// Sons curtos sintetizados com Web Audio (sem arquivos). A escolha de mudo fica salva no navegador.
import { fxOf, jpOf } from "./jutsu";
let ctx: AudioContext | null = null;
const KEY = "kv-mute";
const listeners = new Set<() => void>();

export const isMuted = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
export function setMuted(m: boolean) { localStorage.setItem(KEY, m ? "1" : "0"); listeners.forEach((f) => f()); }
export function onMuteChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

// volume só das notificações (0 a 100, salvo neste aparelho): 70 é o volume de sempre
const VOL = "kv-vol-avisos", VOL_PADRAO = 70;
export const volumeAvisos = () => { const v = typeof localStorage === "undefined" ? null : localStorage.getItem(VOL); return v === null ? VOL_PADRAO : Math.max(0, Math.min(100, +v || 0)); };
export function setVolumeAvisos(v: number) { localStorage.setItem(VOL, String(Math.round(v))); listeners.forEach((f) => f()); }
let ganho = 1;   // vale enquanto um aviso está sendo montado
export function comVolume(som: () => void) { ganho = (volumeAvisos() / VOL_PADRAO) ** 1.5; try { if (ganho > 0) som(); } finally { ganho = 1; } }

function tone(freq: number, dur: number, type: OscillatorType = "sine", delay = 0, vol = 0.18) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    if (!ctx) ctx = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * ganho, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* som nunca quebra o jogo */ }
}

// Tom que desliza de uma nota à outra (com vibrato opcional): energia girando, olho ativando, sucção
function sweep(from: number, to: number, dur: number, type: OscillatorType = "sine", delay = 0, vol = 0.12, vib = 0) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    if (!ctx) ctx = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib; lg.gain.value = from * 0.12; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * ganho, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* som nunca quebra o jogo */ }
}

// Rajada de ruído filtrado: fumaça do "poof" da invocação
function noise(dur: number, delay = 0, vol = 0.22, from = 1800, to = 300) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    if (!ctx) ctx = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const t = ctx.currentTime + delay;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol * ganho, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  } catch { /* som nunca quebra o jogo */ }
}

export const sfx = {
  // avisos: um som para cada tipo
  avChat: () => { sweep(480, 920, 0.09, "sine", 0, 0.2); sweep(700, 1280, 0.1, "sine", 0.12, 0.2); },
  avMercado: () => { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.09, "square", i * 0.07, 0.045)); noise(0.12, 0.2, 0.06, 9000, 5000); tone(3136, 0.3, "triangle", 0.21, 0.06); },
  avNegocio: () => { [392, 494].forEach((f, i) => tone(f, 0.16, "triangle", i * 0.14, 0.16)); [784, 988, 1175].forEach((f) => tone(f, 0.5, "sine", 0.32, 0.06)); noise(0.08, 0.32, 0.05, 6000, 3000); },
  avReserva: () => { [0, 0.13, 0.26, 0.39].forEach((d, i) => { noise(0.05, d, 0.16, 900, 250); tone(i % 2 ? 150 : 175, 0.07, "triangle", d, 0.12); }); [659, 880, 988].forEach((f, i) => tone(f, 0.35, "sine", 0.5 + i * 0.1, 0.07)); },
  avLeilao: () => { [0, 0.24, 0.48].forEach((d, i) => { tone(i === 2 ? 150 : 190, 0.12, "square", d, 0.12); noise(0.06, d, 0.28, 1800, 300); }); tone(1319, 0.4, "triangle", 0.62, 0.07); },
  avMissao: () => [587, 659, 784, 880, 1175].forEach((f, i) => { tone(f, 0.45, "triangle", i * 0.1, 0.13); tone(f * 2, 0.2, "sine", i * 0.1, 0.04); }),
  avExpedicao: () => { sweep(147, 220, 0.35, "sawtooth", 0, 0.08); tone(220, 0.5, "sawtooth", 0.32, 0.06); tone(330, 0.7, "sawtooth", 0.6, 0.06); tone(165, 0.7, "sine", 0.6, 0.14); },
  avExame: () => { [0, 0.22, 0.44, 0.55].forEach((d) => { tone(92, 0.22, "sine", d, 0.32); noise(0.07, d, 0.14, 900, 200); }); tone(196, 1.3, "sine", 0.7, 0.22); tone(293, 1, "sine", 0.71, 0.09); },
  avPovo: () => { [0, 0.16].forEach((d) => { tone(620, 0.05, "square", d, 0.09); tone(930, 0.05, "sine", d, 0.1); }); [440, 523, 440].forEach((f, i) => tone(f, 0.14, "sine", 0.36 + i * 0.12, 0.1)); },
  avGuerra: () => { [0, 0.3, 0.6].forEach((d) => { tone(466, 0.14, "square", d, 0.07); tone(349, 0.14, "square", d + 0.15, 0.07); tone(80, 0.25, "sine", d, 0.3); }); },
  avMorte: () => { tone(196, 1.2, "sine", 0, 0.2); tone(147, 1.4, "sine", 0.5, 0.2); tone(233, 0.9, "triangle", 0.5, 0.04); },
  avChegada: () => { [0, 0.13].forEach((d) => { tone(240, 0.06, "square", d, 0.1); noise(0.05, d, 0.12, 1400, 400); }); tone(587, 0.12, "triangle", 0.34, 0.1); tone(880, 0.2, "triangle", 0.45, 0.1); },
  avCasamento: () => [1047, 1319, 1568, 1319, 1568].forEach((f, i) => tone(f, 0.7, "sine", i * 0.16, 0.08)),
  avObra: () => { [0, 0.2, 0.4].forEach((d) => { noise(0.05, d, 0.2, 4200, 1500); tone(1480, 0.07, "square", d, 0.04); tone(300, 0.08, "sine", d, 0.14); }); tone(784, 0.35, "triangle", 0.62, 0.12); },
  avAcademia: () => [659, 523, 587, 392].forEach((f, i) => tone(f, 0.55, "sine", i * 0.24, 0.12)),
  avHospital: () => { [880, 1109, 1319].forEach((f, i) => tone(f, 0.5, "sine", i * 0.14, 0.07)); sweep(300, 600, 0.6, "sine", 0, 0.05); },
  avKage: () => { sweep(110, 440, 0.5, "sawtooth", 0, 0.06, 12); tone(440, 0.4, "triangle", 0.45, 0.12); tone(660, 0.5, "triangle", 0.55, 0.12); },
  avDiplomacia: () => { [440, 554, 659].forEach((f) => tone(f, 0.8, "sine", 0, 0.07)); [494, 587, 740].forEach((f) => tone(f, 0.8, "sine", 0.4, 0.06)); },
  avBesta: () => { sweep(140, 55, 0.9, "sawtooth", 0, 0.16, 14); noise(0.9, 0, 0.3, 800, 70); },
  avOlho: () => { tone(110, 0.9, "sawtooth", 0, 0.07); [330, 392, 523, 659].forEach((f, i) => tone(f, 0.55, "triangle", 0.12 + i * 0.09, 0.12)); sweep(180, 720, 0.7, "sine", 0.05, 0.06, 5); },
  avLendario: () => { [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => tone(f, 0.45, "triangle", i * 0.07, 0.1)); tone(392, 1, "sine", 0, 0.1); },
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
  // lutas ao vivo
  hit: () => { noise(0.12, 0, 0.28, 3200, 400); tone(160, 0.14, "square", 0, 0.1); },
  heavy: () => { noise(0.35, 0, 0.34, 1600, 90); tone(70, 0.4, "sine", 0, 0.34); },
  kunai: () => { tone(2600, 0.06, "square", 0, 0.05); tone(3400, 0.16, "triangle", 0.03, 0.08); },
  fire: () => { noise(0.6, 0, 0.24, 900, 2600); tone(110, 0.35, "sawtooth", 0.05, 0.05); },
  bolt: () => { [1800, 900, 2400, 700, 2000].forEach((f, i) => tone(f, 0.05, "sawtooth", i * 0.035, 0.06)); noise(0.2, 0.05, 0.12, 6000, 2000); },
  water: () => { noise(0.5, 0, 0.2, 700, 1800); tone(320, 0.3, "sine", 0, 0.08); tone(210, 0.3, "sine", 0.12, 0.08); },
  wind: () => noise(0.55, 0, 0.18, 5200, 1200),
  illusion: () => [523, 494, 466, 440].forEach((f, i) => tone(f, 0.4, "sine", i * 0.09, 0.06)),
  roar: () => { noise(1.1, 0, 0.4, 700, 60); tone(82, 0.9, "sawtooth", 0, 0.14); tone(61, 1.1, "sawtooth", 0.1, 0.14); },
  gong: () => { tone(196, 1.6, "sine", 0, 0.26); tone(293, 1.2, "sine", 0.01, 0.1); tone(523, 0.7, "triangle", 0.01, 0.05); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", i * 0.11, 0.14)),
  leaves: () => noise(0.35, 0, 0.09, 6500, 2500),
  owl: () => { tone(392, 0.25, "sine", 0, 0.06); tone(349, 0.4, "sine", 0.32, 0.06); },
  pencil: () => [0, 0.09, 0.2, 0.27].forEach((d) => noise(0.05, d, 0.06, 7000, 5000)),
  gasp: () => { tone(740, 0.1, "square", 0, 0.05); tone(988, 0.25, "square", 0.1, 0.05); },
  death: () => [330, 294, 247, 196].forEach((f, i) => tone(f, 0.5, "sine", i * 0.22, 0.12)),
  // jutsus: sons próprios, criados aqui (sem áudio do anime)
  seals: () => [0, 0.07, 0.14, 0.21].forEach((d, i) => { noise(0.04, d, 0.2, 5200, 1800); tone(900 + i * 130, 0.03, "square", d, 0.03); }),
  chidori: () => { for (let i = 0; i < 26; i++) tone(3200 + Math.random() * 3600, 0.035, i % 2 ? "square" : "sawtooth", i * 0.032 + Math.random() * 0.01, 0.035); noise(0.85, 0, 0.1, 9000, 5000); sweep(180, 90, 0.8, "sawtooth", 0, 0.05, 38); noise(0.4, 0.82, 0.3, 5000, 200); },
  rasengan: () => { sweep(220, 1250, 0.75, "sine", 0, 0.12, 17); sweep(330, 1900, 0.75, "triangle", 0, 0.05, 23); noise(0.8, 0, 0.12, 1200, 6200); noise(0.5, 0.76, 0.34, 2600, 80); tone(62, 0.5, "sine", 0.76, 0.32); },
  dojutsu: () => { tone(98, 0.9, "sine", 0, 0.2); sweep(1900, 480, 0.35, "triangle", 0, 0.1); [1480, 1760, 2217].forEach((f, i) => tone(f, 0.5, "sine", 0.24 + i * 0.09, 0.07)); sweep(140, 70, 0.8, "sawtooth", 0.3, 0.05, 7); },
  kamui: () => { sweep(1600, 90, 0.7, "sine", 0, 0.14, 26); sweep(800, 45, 0.8, "triangle", 0, 0.12, 19); noise(0.7, 0, 0.14, 5000, 200); },
  blackfire: () => { sweep(90, 48, 1.1, "sawtooth", 0, 0.12, 5); noise(1.1, 0.1, 0.24, 500, 1500); tone(1865, 0.6, "sine", 0, 0.05); },
  sand: () => { for (let i = 0; i < 7; i++) noise(0.16, i * 0.09, 0.14, 7000 - i * 600, 2200); noise(0.3, 0.68, 0.32, 900, 90); },
  shadow: () => { sweep(260, 82, 0.8, "sine", 0, 0.16, 4); sweep(262, 80, 0.8, "triangle", 0.04, 0.08, 4); tone(1240, 0.3, "sine", 0.62, 0.05); },
  wood: () => { [180, 140, 210, 120].forEach((f, i) => { tone(f, 0.09, "square", i * 0.11, 0.07); noise(0.09, i * 0.11, 0.16, 1500, 300); }); noise(0.4, 0.45, 0.24, 700, 90); },
  bugs: () => { sweep(190, 260, 0.8, "sawtooth", 0, 0.05, 48); sweep(233, 210, 0.8, "sawtooth", 0.05, 0.04, 61); noise(0.7, 0, 0.05, 6000, 4000); },
  clone: () => { sfx.seals(); [0.3, 0.38, 0.47].forEach((d) => { noise(0.32, d, 0.22, 2600, 240); tone(150, 0.16, "sine", d, 0.12); }); },
  swap: () => { noise(0.35, 0, 0.26, 2400, 250); tone(420, 0.05, "square", 0.16, 0.1); tone(310, 0.07, "square", 0.24, 0.1); },
  summon: () => { sfx.seals(); noise(0.8, 0.32, 0.36, 2200, 120); tone(65, 0.8, "sine", 0.32, 0.34); sweep(110, 60, 0.7, "sawtooth", 0.5, 0.1, 9); },
  heal: () => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, 0.6, "sine", i * 0.1, 0.06)),
  sage: () => { tone(147, 1.4, "sine", 0, 0.2); tone(220, 1.2, "sine", 0.1, 0.12); [587, 740, 880].forEach((f, i) => tone(f, 0.7, "triangle", 0.3 + i * 0.14, 0.07)); sweep(200, 420, 0.9, "sine", 0.2, 0.06, 6); },
  combo: () => [0, 0.09, 0.17, 0.24, 0.3, 0.42].forEach((d, i) => { noise(0.08, d, 0.24, 3200, 500); tone(130 + i * 18, 0.09, "square", d, 0.09); }),
  puppet: () => [0, 0.06, 0.13, 0.17, 0.26, 0.3].forEach((d, i) => tone(520 + (i % 3) * 170, 0.03, "square", d, 0.08)),
};
// o nome do jutsu gritado em japonês, na voz do próprio aparelho (quando ele tem uma voz japonesa)
let voice: SpeechSynthesisVoice | null | undefined;
export function shout(t: string) {
  if (typeof window === "undefined" || isMuted() || !("speechSynthesis" in window)) return;
  const jp = jpOf(t); if (!jp) return;
  try {
    const sp = window.speechSynthesis; if (sp.speaking) return;
    if (!voice) voice = sp.getVoices().find((v) => v.lang.toLowerCase().startsWith("ja")) ?? null;
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(jp + "！"); u.voice = voice; u.lang = "ja-JP"; u.rate = 1.2; u.pitch = 0.85 + (t.length % 5) * 0.12; u.volume = 0.8; sp.speak(u);
  } catch { /* voz é só enfeite */ }
}
// o som de cada golpe sai do nome dele
export function sfxMove(t: string) {
  const s = t.toLowerCase(); shout(t);
  if (/amaterasu/.test(s)) return sfx.blackfire();
  if (/kamui|troca de dimensão|limbo/.test(s)) return sfx.kamui();
  if (/chidori|raikiri|kirin/.test(s)) return sfx.chidori();
  if (/clone/.test(s)) return sfx.clone();
  if (/substitu/.test(s)) return sfx.swap();
  if (/invoca|edo tensei|rashomon/.test(s)) return sfx.summon();
  if (/palma mística|cura|força de cem/.test(s)) return sfx.heal();
  if (/modo sábio/.test(s)) return sfx.sage();
  if (/marionete/.test(s)) return sfx.puppet();
  if (/rajada de socos|palmas|punhos? suave|lótus|múltiplos/.test(s)) return sfx.combo();
  return ({ fogo: sfx.fire, raio: sfx.bolt, agua: sfx.water, vento: sfx.wind, terra: sfx.heavy, arma: sfx.kunai, ilusao: sfx.illusion, corpo: /soco|esmag|impacto|golpe/.test(s) ? sfx.heavy : sfx.hit, olho: sfx.dojutsu, madeira: sfx.wood, areia: sfx.sand, rasengan: sfx.rasengan, insetos: sfx.bugs, sombra: sfx.shadow })[fxOf(t)]();
}
