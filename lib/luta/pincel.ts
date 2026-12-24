// Ferramentas de desenho da luta no canvas. A cena mede sempre 1600 × 840; o componente ajusta a escala ao tamanho da tela.
import { T } from "../idioma";
import type { Arte, Quadro } from "./arte";
export const L = 1600, A = 840, CHAO = 700, QPS = 12;

export const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const sai = (k: number) => 1 - (1 - lim(k)) ** 3;
export const vai = (k: number) => { k = lim(k); return k * k * (3 - 2 * k); };
export const faixa = (t: number, a: number, b: number) => lim((t - a) / (b - a));
export const acaso = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };   // igual em todas as telas

export type Pincel = ReturnType<typeof pincel>;
export function pincel(c: CanvasRenderingContext2D, arte: Arte) {
  const G = arte.mapa.escalaGolpe, N = arte.mapa.escalaNinja;
  const peca = (im: HTMLImageElement, q: Quadro, x: number, y: number, ex: number, ey: number, alfa = 1, giro = 0) => {
    const [sx, sy, w, h, ax, ay] = q; if (alfa <= 0 || !ex || !ey) return;
    c.save(); c.globalAlpha *= alfa; c.translate(x, y); c.rotate(giro); c.scale(ex, ey); c.drawImage(im, sx, sy, w, h, -ax, -ay, w, h); c.restore();
  };
  const golpe = (n: string, i: number, x: number, y: number, ex = 1, ey = Math.abs(ex), alfa = 1, giro = 0) => { const g = arte.mapa.golpes[n]; peca(arte.golpes, g[((Math.floor(i) % g.length) + g.length) % g.length], x, y, ex / G, ey / G, alfa, giro); };
  const umaVez = (n: string, dt: number, x: number, y: number, e = 1) => { const i = Math.floor(dt * QPS + 1e-6); if (dt >= 0 && i < arte.mapa.golpes[n].length) golpe(n, i, x, y, e); };
  const ninja = (n: string, q: Quadro, x: number, y: number, ex: number, ey: number, alfa = 1) => peca(arte.ninjas[n], q, x, y, ex / N, ey / N, alfa);
  // peça que brota do chão: k de 0 (enterrada) a 1 (inteira)
  const brota = (n: string, i: number, x: number, y: number, k: number, e = 1, lado = 1, giro = 0) => {
    if (k <= 0) return;
    c.save(); c.beginPath(); c.rect(x - 500, y - 800, 1000, 806); c.clip(); golpe(n, i, x, y + (1 - k) * 420 * e, e * lado, e, 1, giro); c.restore();
  };
  const brilho = (x: number, y: number, r: number, cor: string, alfa: number) => {
    if (alfa <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, cor); g.addColorStop(1, "transparent");
    c.save(); c.globalCompositeOperation = "screen"; c.globalAlpha = lim(alfa); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  };
  const sombra = (x: number, y: number, e: number, alt = 0) => { const k = e * (1 - Math.min(0.55, alt / 420)); c.fillStyle = "rgba(28,14,40,.42)"; c.beginPath(); c.ellipse(x, y + 5, 112 * k, 12 * k, 0, 0, 7); c.fill(); };
  // lascas que voam da pancada (folhas, pétalas, faíscas)
  const lascas = (dt: number, x: number, y: number, n: number, cores: string[], forca: number, semente: number) => {
    if (dt < 0 || dt > 0.9) return;
    for (let i = 0; i < n; i++) {
      const g = acaso(i + semente) * 6.283, v = forca * (0.4 + acaso(i + 9)), r = 6 + acaso(i) * 9;
      c.save(); c.globalAlpha *= 1 - faixa(dt, 0.55, 0.9); c.translate(x + Math.cos(g) * v * sai(dt), y + Math.sin(g) * v * 0.7 * sai(dt) + 260 * dt * dt); c.rotate(g + dt * 9); c.fillStyle = cores[i % cores.length];
      c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * 0.7, r, 0); c.quadraticCurveTo(0, r * 0.5, -r, 0); c.fill(); c.restore();
    }
  };
  const pedras = (dt: number, x: number, y: number, chao: number, n: number, forca: number, semente: number) => {
    if (dt < 0 || dt > 0.9) return;
    for (let i = 0; i < n; i++) { const g = -acaso(i + semente) * 3.14, v = forca * (0.4 + acaso(i + 5) * 0.8); golpe("pedaco", i, x + Math.cos(g) * v * dt, Math.min(chao + 6, y + Math.sin(g) * v * 1.3 * dt + 950 * dt * dt), 0.5 + acaso(i) * 0.6, undefined, 1 - faixa(dt, 0.6, 0.9), dt * (acaso(i + 2) - 0.5) * 14); }
  };
  const texto = (t: string, x: number, y: number, tam: number, cor: string, alfa: number, e = 1) => {
    t = T(t); c.save(); c.globalAlpha = lim(alfa); c.translate(x, y); c.scale(e, e); c.rotate(-0.06); c.textAlign = "center"; c.lineJoin = "round"; c.font = `italic 900 ${tam}px "Arial Black",system-ui,sans-serif`; c.lineWidth = tam * 0.2; c.strokeStyle = "#1d1226"; c.strokeText(t, 0, 0); c.fillStyle = cor; c.fillText(t, 0, 0); c.restore();
  };
  return { c, arte, golpe, umaVez, ninja, brota, brilho, sombra, lascas, pedras, texto };
}
