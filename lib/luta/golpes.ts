// Liga cada família de golpe do jogo (lib/jutsu.ts, fxOf) ao jeito de animar. O motor não decide nada da luta: só escolhe o desenho.
import { PROPRIAS, fxOf, type Fx } from "@/lib/jutsu";
import { PORTOES } from "@/lib/poderes";

// corpo: corre até o alvo e bate | feixe: jato que sai da mão | solta: arremessa | chao: planta a mão e o golpe brota | mente: o alvo é preso em ilusão | fera: a fera da mata dá o bote
export type Jeito = "corpo" | "feixe" | "solta" | "chao" | "mente" | "fera";
export type Como = { fx: Fx; jeito: Jeito; escuro: number; luz: string; treme: number; aura?: string; arma?: string; manto?: string; mantoCor?: string };
const T: Record<Fx, [Jeito, number, string, number]> = {   // jeito, quanto escurece a cena, cor da luz, tremor da câmera
  corpo: ["corpo", 0, "#ffd98a", 7], rasengan: ["corpo", 0.3, "#6fb8ff", 14],
  fogo: ["feixe", 0.18, "#ff9a3c", 12], agua: ["feixe", 0.08, "#8fe0ff", 10], raio: ["feixe", 0.42, "#8fd8ff", 13],
  vento: ["solta", 0, "#d4f8e4", 7], arma: ["solta", 0, "#ffe9b0", 5], insetos: ["solta", 0.12, "#c4e86a", 4],
  terra: ["chao", 0, "#ffd89a", 15], madeira: ["chao", 0, "#c8ec90", 9], areia: ["chao", 0.06, "#ffe0a0", 11], sombra: ["chao", 0.38, "#a06af0", 6],
  olho: ["mente", 0.5, "#ff5a5a", 4], ilusao: ["mente", 0.34, "#c48aff", 4],
};
export function comoAnimar(golpe: string, fera = false): Como {
  const g = /^portão d/i.test(golpe) ? PORTOES.findIndex((p) => p.nome === golpe) : -1;
  if (g >= 0 && !fera) return { fx: "corpo", jeito: "corpo", escuro: 0.25 + 0.04 * g, luz: PORTOES[g].cor, treme: 12 + g, aura: PORTOES[g].cor };   // a cena escurece e a energia do portão ilumina o golpe
  if (/^selo byakugou/i.test(golpe) && !fera) return { fx: "corpo", jeito: "corpo", escuro: 0.32, luz: "#c084fc", treme: 14, aura: "#c084fc" };
  const fx = fxOf(golpe), [jeito, escuro, luz, treme] = T[fx], minha = fera ? undefined : PROPRIAS.get(golpe);
  // técnica de clã criado: a cor, a arma e o manto que o jogador escolheu
  if (minha) return { fx, jeito: minha.arma && minha.arma !== "arco" ? "corpo" : jeito, escuro: Math.max(escuro, 0.3), luz: minha.cor, treme: Math.max(treme, 11), aura: minha.cor, arma: minha.arma, manto: minha.manto, mantoCor: minha.mantoCor };
  return fera ? { fx: "corpo", jeito: "fera", escuro: 0, luz: "#ffb08a", treme: 14 } : { fx, jeito, escuro, luz, treme };
}
