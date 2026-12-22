// Agenda da luta: transforma os golpes que o servidor revelou em lances com hora para começar. Funções puras, sem desenho e sem sorteio.
// O golpe chega do servidor já decidido: [segundo, lado que bate, dano, vida de 1, vida de 2, nome]. Aqui nada disso muda, só a hora de MOSTRAR.
import type { Hit } from "@/components/Fight";

export const BASE = 1.9, IMPACTO = 1;          // duração normal de um lance e o instante da pancada, em segundos do lance
const PRESSA = 1.4, MIN = 0.9, VELHO = 2.5, SALTO = 4;
export type Lance = { i: number; hit: Hit; t0: number; dur: number };
export type Agenda = { lances: Lance[]; chaves: string[]; ultimo: number | null; fim: number | null };
export const nova = (): Agenda => ({ lances: [], chaves: [], ultimo: null, fim: null });
const chave = (h: Hit) => `${h[0]}|${h[1]}|${h[2]}|${h[5]}`;

// Chamar a cada quadro. T = segundo atual da luta; win/end = os mesmos da tela.
export function atualiza(g: Agenda, h: Hit[], T: number, win: 0 | 1 | 2 | null, end: number): Agenda {
  // outra luta, replay do começo ou lista trocada: recomeça
  if ((g.ultimo !== null && T < g.ultimo - 1) || h.length < g.chaves.length || (g.chaves.length > 0 && chave(h[0]) !== g.chaves[0])) g = nova();
  const entrou = g.ultimo === null || T - g.ultimo > SALTO;   // acabou de abrir a tela ou voltou de outra aba: o que passou, passou
  for (let i = g.lances.length; i < h.length; i++) {
    const s = h[i][0], antes = g.lances[i - 1], livre = antes ? antes.t0 + antes.dur : -Infinity, prox = h[i + 1]?.[0];
    if (entrou && s < T - VELHO) { g.lances.push({ i, hit: h[i], t0: s, dur: Math.min(BASE, Math.max(MIN, (prox ?? s + BASE) - s)) }); g.chaves.push(chave(h[i])); continue; }
    const t0 = Math.max(s, livre, s < T ? T : s), fila = prox !== undefined && prox < t0 + BASE;
    g.lances.push({ i, hit: h[i], t0, dur: fila ? Math.max(s < T ? PRESSA : MIN, Math.min(BASE, prox - t0)) : BASE }); g.chaves.push(chave(h[i]));
  }
  const u = g.lances[g.lances.length - 1], acabou = win !== null && T >= end;
  if (!acabou) g.fim = null;
  else if (g.fim === null) g.fim = entrou ? end : Math.max(T, u ? u.t0 + u.dur * 0.85 : T);
  g.ultimo = T;
  return g;
}
// Tempo dentro do lance (0 a BASE), com um congelamento curto na pancada
export function dentro(l: Lance, T: number) {
  const v = ((T - l.t0) / l.dur) * (BASE + 0.08);
  return v <= IMPACTO ? v : v < IMPACTO + 0.08 ? IMPACTO : v - 0.08;
}
export const pancada = (l: Lance) => l.t0 + (IMPACTO / (BASE + 0.08)) * l.dur;
export const lanceEm = (g: Agenda, T: number) => g.lances.find((l) => T >= l.t0 && T < l.t0 + l.dur) ?? null;

export type Placar = { vida: [number, number]; caiu: [number | null, number | null]; festa: [number | null, number | null] };
export function placar(g: Agenda, T: number, win: 0 | 1 | 2 | null): Placar {
  const vida: [number, number] = [100, 100], caiu: Placar["caiu"] = [null, null], festa: Placar["festa"] = [null, null];
  for (const l of g.lances) {
    const p = pancada(l); if (p > T) break;
    vida[0] = l.hit[3]; vida[1] = l.hit[4];
    ([0, 1] as const).forEach((q) => { if (vida[q] <= 0 && caiu[q] === null) caiu[q] = p; });
  }
  if (g.fim !== null && win && T >= g.fim) {
    const p = win === 1 ? 1 : 0;
    vida[p] = 0; caiu[p] ??= g.fim; festa[1 - p] = Math.max(caiu[p]! + 0.9, g.fim);
  }
  return { vida, caiu, festa };
}
// Quem age e quem apanha em cada equipe: a mesma conta do texto da tela (ExamLive.tsx)
export const daVez = (h: Hit, n: number) => (n > 0 ? Math.round(h[0]) % n : 0);
