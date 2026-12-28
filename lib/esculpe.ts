// Rosto do Kage esculpido no morro: junta as peças do desenho em tons de cinza e pinta com o material (escuro, meio e claro).
import pecas from "./kage-pecas.json";
import { lookNovo, type KageLook } from "./kage";

const RAIZ = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/kage/`, TEM = pecas as Record<string, string>, T = 260;
const abre = (n: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `${RAIZ}${n}.webp`; });
const cor = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export async function esculpe(look: KageLook, [esc, meio, claro]: [string, string, string]): Promise<string | null> {
  const l = lookNovo(look), cv = document.createElement("canvas"), aux = document.createElement("canvas"); cv.width = cv.height = aux.width = aux.height = T;
  const g = cv.getContext("2d", { willReadFrequently: true })!, a = aux.getContext("2d")!;
  // sem chapéu, sem máscara e sem fundo: só a pessoa, como no monte dos Hokages. Cada parte tem a sua altura na pedra
  const partes: [string, number, number][] = [[`tras-${l.tras}`, 105, 105], ["pele", 205, 205], [`rosto-${l.rosto}`, 130, 130], [`roupa-${l.roupa}`, 160, 125], [`barba-${l.barba}`, 125, 125], [`boca-${l.boca}`, 0, 0], [`sobr-${l.sobr}`, 95, 95], [`olhos-${l.olhos}`, 175, 175], [`frente-${l.frente}`, 135, 135]];
  const imgs = await Promise.all(partes.flatMap(([n]) => ["a", "b", "o"].map((k) => ((TEM[n] ?? "").includes(k) ? abre(k === "o" ? n : `${n}.${k}`) : null))));
  if (!imgs[5]) return null;
  partes.forEach(([, ca, cb], i) => { for (const [j, c] of [[0, ca], [1, cb]] as const) { const m = imgs[i * 3 + j]; if (!m) continue; a.globalCompositeOperation = "source-over"; a.clearRect(0, 0, T, T); a.drawImage(m, 0, 0, T, T); a.globalCompositeOperation = "source-in"; a.fillStyle = `rgb(${c},${c},${c})`; a.fillRect(0, 0, T, T); g.drawImage(aux, 0, 0); } const o = imgs[i * 3 + 2]; if (o) g.drawImage(o, 0, 0, T, T); });
  const d = g.getImageData(0, 0, T, T), p = d.data, lum = new Float32Array(T * T), E = cor(esc), M = cor(meio), C = cor(claro);
  for (let i = 0; i < T * T; i++) lum[i] = p[i * 4 + 3] < 8 ? 0 : (p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11) / 255;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const i = y * T + x, j = i * 4; if (p[j + 3] < 8) continue;
    // luz vinda de cima à esquerda: a borda de cada parte ganha brilho de um lado e sombra do outro
    const rel = (lum[i] - (x > 2 && y > 2 ? lum[i - 2 - 2 * T] : lum[i])) * 0.55, v = Math.max(0, Math.min(1, lum[i] * 0.92 + rel + (y < T * 0.6 ? 0.04 : 0))), t = v < 0.5 ? v * 2 : (v - 0.5) * 2, A = v < 0.5 ? E : M, B = v < 0.5 ? M : C;
    for (let k = 0; k < 3; k++) p[j + k] = A[k] + (B[k] - A[k]) * t;
  }
  g.putImageData(d, 0, 0); return cv.toDataURL("image/png");
}
