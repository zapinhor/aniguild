// O desenho de cada golpe. u = tempo dentro do lance (pancada em 1). Tudo é função de u: o mesmo instante dá sempre o mesmo quadro.
import type { Como } from "./golpes";
import { ARMAS, FLECHA, MANTOS } from "@/lib/mantos";
import { QPS, acaso, faixa, lim, mix, sai, vai, type Pincel } from "./pincel";

// mão de quem bate, peito e chão de quem apanha; lado = 1 bate para a direita, -1 para a esquerda
export type Cena = { como: Como; u: number; dano: number; semente: number; lado: 1 | -1; mao: [number, number]; pe: [number, number]; alvo: [number, number]; chao: number; e: number };

export function efeito(p: Pincel, z: Cena) {
  const { como: { fx, luz }, u, semente: s, lado, mao: [mx, my], alvo: [ax, ay], pe: [px], chao, e } = z, n = Math.floor(u * QPS), d = u - 1, dist = Math.hypot(ax - mx, ay - my), giro = Math.atan2(ay - my, (ax - mx) * lado) * lado, f = 0.8 + Math.min(0.5, z.dano / 60);
  const some = 1 - faixa(u, 1.3, 1.5);
  // portões e Selo Byakugou: a energia que envolvia quem bate estoura no alvo com a mesma cor
  const aura = z.como.aura;
  if (aura && d >= 0) { p.brilho(ax, ay, 560, aura, 0.9 * (1 - faixa(u, 1.05, 1.6))); p.lascas(d, ax, ay, 22, [aura, "#ffffff"], 460, s); p.umaVez("poeirao", d * 1.3, ax + 30 * lado, chao - 90, 0.6 * f); }
  if (fx === "fogo" || fx === "agua" || fx === "raio") {
    const nome = { fogo: "fogo", agua: "jato", raio: "raio" }[fx], k = sai(faixa(u, 0.84, 1)), larg = fx === "raio" ? 750 : 740;
    if (u > 0.3 && u < 0.92) { const c = faixa(u, 0.3, 0.8) * (1 - faixa(u, 0.84, 0.92)); p.brilho(px, my, 260 * e, luz, 0.7 * c); if (fx === "raio") p.golpe("descarga", n, px, my + 20, 0.75 * e, undefined, c); }
    if (k > 0 && some > 0) {
      p.brilho(mix(mx, ax, k), mix(my, ay, k), 420, luz, 0.7 * some); p.brilho(mx, my, 200, luz, 0.6 * some);
      const g = giro, ex = (dist * k + 40) / larg;
      p.golpe(nome, n, mx, my, ex * lado, (fx === "raio" ? 1.1 : 0.9) * f, some, g);
      if (fx === "raio") p.golpe(nome, n + 3, mx, my, ex * lado, -0.7 * f, some * 0.8, g);
    }
    if (d >= 0) {
      if (fx === "fogo") p.umaVez("explosao", d * 1.5, ax, ay, 0.62 * f);
      if (fx === "agua") { p.umaVez("respingo", d, ax, ay + 60, 1.15 * f); p.umaVez("respingo", d - 0.12, ax - 40 * lado, ay + 130, 0.8); }
      if (fx === "raio" && u < 1.6) { p.golpe("descarga", n, ax, ay, 0.95 * f, undefined, 1 - faixa(u, 1.35, 1.6)); if (some > 0) p.golpe("choque", n, ax, ay, 0.62 * f, undefined, some); }
    }
  } else if (fx === "vento") {
    for (let i = 0; i < 3; i++) { const k = faixa(u, 0.62 + i * 0.09, 0.9 + i * 0.09); if (k > 0 && k < 1) p.golpe("lamina", n, mix(mx, ax, k), mix(my, ay + (i - 1) * 60, k), (0.55 + 0.25 * k) * lado, undefined, 1, giro); }
    if (d >= 0) { const k = sai(faixa(u, 1, 1.2)), al = 1 - faixa(u, 1.35, 1.55); if (al > 0) p.golpe("vendaval", u * 16, ax - 190 * lado, ay, 0.42 * k * lado, 0.7 * k, al); p.lascas(d, ax, ay, 16, ["#ffffff", "#8fe0c0", "#c4f4e0"], 320, s); }
  } else if (z.como.arma) { armaDoCla(p, z); }
  else if (fx === "arma") {
    for (let i = 0; i < 4; i++) { const k = faixa(u, 0.68 + i * 0.05, 0.88 + i * 0.05); if (k > 0 && k < 1) p.golpe("shuriken", u * 30 + i, mix(mx, ax, k), mix(my, ay + (i - 1.5) * 46, k) - Math.sin(k * 3.14) * 40, 0.78 * e, undefined, 1, u * 9); }
  } else if (fx === "insetos") {
    const k = vai(faixa(u, 0.55, 1)), al = Math.min(1, faixa(u, 0.45, 0.6)) * (1 - faixa(u, 1.5, 1.75));
    if (al > 0) for (const [q, w, r] of [[0, 1, 0], [0.12, 0.8, -50], [0.22, 0.7, 46]]) p.golpe("enxame", n + r, mix(mx, ax, vai(k - q * (1 - k))), mix(my, ay + r, k), w * lado * (0.8 + 0.3 * k), undefined, al);
  } else if (fx === "terra" || fx === "madeira") {
    const nome = fx === "terra" ? "pilar" : "bambu", baixa = 1 - vai(faixa(u, 1.35, 1.75)), passos = 5;
    for (let i = 0; i < passos; i++) { const a = 0.82 + i * 0.035, x = mix(px + 170 * lado, ax - 90 * lado, i / (passos - 1)), k = sai(faixa(u, a, a + 0.12)) * baixa; p.brota(nome, i % 3, x, chao, k, (0.5 + 0.09 * i) * e, lado, 0.12 * lado); p.umaVez("poeira", u - a, x, chao + 6, 0.7); }
    p.brota(nome, 1, ax + 24 * lado, chao, sai(faixa(u, 0.98, 1.1)) * baixa, 1.02 * f * e, lado); p.brota(nome, 2, ax - 50 * lado, chao, sai(faixa(u, 0.96, 1.08)) * baixa, 0.86 * f * e, lado);
    if (fx === "terra") { p.umaVez("poeirao", d * 1.4, ax, chao - 120, 0.72 * f); p.pedras(d, ax, chao - 160, chao, 12, 460, s); } else p.lascas(d, ax, ay, 16, ["#a8dc6a", "#7fc05a", "#eef4bc"], 300, s);
  } else if (fx === "areia") {
    const k = sai(faixa(u, 0.8, 1.02)), al = 1 - faixa(u, 1.4, 1.65);
    if (k > 0 && al > 0) p.golpe("areia", n, mix(px + 160 * lado, ax - 60 * lado, k), chao + 6, 1.05 * k * f * e * lado, undefined, al);
    p.umaVez("poeirao", d * 1.3, ax, ay + 30, 0.6 * f); p.umaVez("poeira", d, ax, chao + 6, 1.2);
  } else if (fx === "sombra") {
    if (u > 0.55 && u < 1.05) p.golpe("sombra", n, mix(px, ax, vai(faixa(u, 0.6, 0.96))), chao + 6, 1.05 * lado * sai(faixa(u, 0.55, 0.7)), 1, 1 - faixa(u, 0.98, 1.05));
    if (u > 0.92) p.brota("garras", n, ax, chao + 8, sai(faixa(u, 0.92, 1.04)) * (1 - vai(faixa(u, 1.45, 1.75))), 0.92 * e, 1);
  } else if (fx === "olho" || fx === "ilusao") {
    const k = sai(faixa(u, 0.6, 1)), al = Math.min(1, k * 1.4) * (1 - faixa(u, 1.45, 1.75));
    if (u > 0.2 && u < 1.2) { const o = vai(faixa(u, 0.2, 0.5)) * (1 - faixa(u, 1, 1.2)); p.brilho(mx, my, 150 * e, luz, o); p.brilho(mx, my, 60 * e, "#ffffff", o); }
    if (al > 0) { p.golpe("ilusao", u * 10, ax, ay, (0.45 + 0.5 * k) * e, undefined, al * 0.85, u * 0.6); p.brilho(ax, ay, 360, luz, 0.55 * al); }
    if (d >= 0) p.lascas(d, ax, ay, 14, ["#f0a8e0", "#c48aff", "#ffffff"], 280, s);
  } else if (fx === "rasengan") {
    if (d >= 0) { p.brilho(ax, ay, 520, luz, 0.9 * (1 - faixa(u, 1.1, 1.6))); if (u < 1.35) p.golpe("choque", n, ax, ay, 0.95 * f * (0.6 + 0.6 * sai(faixa(u, 1, 1.2))), undefined, 1 - faixa(u, 1.15, 1.35)); p.lascas(d, ax, ay, 20, ["#ffffff", "#8fd8ff", "#3f8ae0"], 440, s); p.umaVez("poeirao", d * 1.4 - 0.1, ax + 40 * lado, chao - 90, 0.6); }
  }
  // a pancada em si, comum a todos
  if (d >= 0) {
    if (z.como.jeito === "fera") p.umaVez("arranhao", d, ax, ay, 0.95 * e);
    if (fx !== "olho" && fx !== "ilusao") p.umaVez("impacto", d, ax, ay, (fx === "corpo" || fx === "arma" ? 1 : 0.8) * f * lim(e, 0.8, 1.2));
    p.brilho(ax, ay, 300, luz, 0.6 * (1 - faixa(u, 1, 1.35)));
  }
}
// energia dos portões e do selo subindo do corpo de quem bate, desenhada atrás dele
export function envolve(p: Pincel, u: number, x: number, y: number, e: number, cor: string) {
  const o = vai(faixa(u, 0.02, 0.3)) * (1 - faixa(u, 1.35, 1.7)), pulsa = 0.88 + 0.12 * Math.sin(u * 40); if (o <= 0) return;
  p.brilho(x, y - 170 * e, 400 * e * pulsa, cor, 0.95 * o); p.brilho(x, y - 300 * e, 270 * e * pulsa, cor, 0.85 * o); p.brilho(x, y - 200 * e, 150 * e, "#ffffff", 0.45 * o);
  for (let i = 0; i < 4; i++) p.lascas(((u * 1.7 + i * 0.25) % 1) * 0.45, x, y - 60 * e, 5, [cor, "#ffffff"], 260, i * 11 + 3);
}
// bola de energia na mão durante a corrida
export const naMao = (p: Pincel, u: number, x: number, y: number, e: number) => { const k = sai(faixa(u, 0.05, 0.35)) * (1 - faixa(u, 1, 1.08)); if (k > 0) { p.brilho(x, y, 190 * e, "#6fb8ff", 0.7 * k); p.golpe("esfera", u * 24, x, y, (0.42 + 0.06 * acaso(Math.floor(u * 24))) * k * e); } };

/* ---------- clãs criados: arma de chakra e manto gigante ---------- */
const feito = new Map<string, Path2D>(), forma = (d: string) => { let x = feito.get(d); if (!x) feito.set(d, x = new Path2D(d)); return x; };
function lamina(c: CanvasRenderingContext2D, d: string, x: number, y: number, ex: number, ey: number, giro: number, cor: string, alfa: number) {
  if (alfa <= 0) return;
  c.save(); c.globalAlpha *= alfa; c.translate(x, y); c.scale(ex, ey); c.rotate(giro); c.lineJoin = "round"; const q = forma(d);
  c.strokeStyle = cor; c.globalAlpha *= 0.35; c.lineWidth = 16; c.stroke(q); c.globalAlpha /= 0.35; c.fillStyle = cor; c.fill(q, "evenodd"); c.strokeStyle = "#fff"; c.lineWidth = 2.4; c.stroke(q); c.restore();
}
function armaDoCla(p: Pincel, z: Cena) {
  const { como: { arma, luz }, u, lado, mao: [mx, my], alvo: [ax, ay], e } = z, d = ARMAS[arma!] ?? ARMAS.espada, nasce = sai(faixa(u, 0.2, 0.55)), some = 1 - faixa(u, 1.28, 1.6);
  if (arma === "arco") {
    const k = faixa(u, 0.78, 1); lamina(p.c, ARMAS.arco.split(" M-16")[0], mx, my, 1.9 * e * lado, 1.9 * e * nasce, 0, luz, nasce * some);
    p.brilho(mx, my, 240 * e, luz, 0.7 * nasce * some); if (u > 0.4 && u < 1.12) lamina(p.c, FLECHA, mix(mx, ax, k), mix(my, ay, k), 1.8 * e * lado, 1.8 * e, 0, luz, faixa(u, 0.4, 0.55) * (1 - faixa(u, 1.04, 1.12)));
    return;
  }
  // golpe em arco: a arma sobe, desce no alvo e deixa um rastro; lança e corrente vão em linha reta
  const reta = arma === "lanca" || arma === "corrente", x = ax - lado * (reta ? mix(420, 170, vai(faixa(u, 0.76, 1))) : 205) * e, y = ay + (reta ? -6 : 34) * e, t = reta ? 2.15 : arma === "martelo" ? 2.2 : 1.95;
  const ang = (v: number) => (reta ? -0.06 : mix(-2.1, 0.42, vai(faixa(v, 0.74, 1.04))));
  if (!reta && u > 0.76) for (let i = 4; i > 0; i--) lamina(p.c, d, x, y, t * e * lado, t * e, ang(u - i * 0.035), luz, 0.16 * nasce * some * (1 - faixa(u, 1.05, 1.2)));
  p.brilho(x, y - 40 * e, 330 * e, luz, 0.6 * nasce * some); lamina(p.c, d, x, y, t * e * lado * mix(0.4, 1, nasce), t * e * mix(0.4, 1, nasce), ang(u), luz, nasce * some);
}
/** O manto de chakra (ou a transformação) atrás da pessoa. al = quanto aparece; R = relógio, para a energia respirar. */
export function manto(p: Pincel, m: string, cor: string, x: number, y: number, e: number, lado: 1 | -1, al: number, R: number) {
  const t = MANTOS[m]; if (!t || al <= 0) return;
  const c = p.c, k = 1.86 * e * (0.9 + 0.1 * al) * (1 + 0.012 * Math.sin(R * 3));
  p.brilho(x, y - 230 * e, 430 * e, cor, 0.5 * al); c.save(); c.globalAlpha *= al; c.translate(x, y + 6); c.scale(k * lado, k); c.lineJoin = "round"; c.lineWidth = 1.8;
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1); const a = c.globalAlpha;
    for (const q of t) { if (q.so && s < 0) continue; const d = forma(q.d); c.globalAlpha = a * (q.n === 0 ? 0.34 : q.n === 1 ? 0.55 : 0.8); c.fillStyle = q.n === 2 ? "#fff" : cor; c.fill(d); c.globalAlpha = a * (q.n === 2 ? 0.9 : 0.55); c.strokeStyle = q.n === 2 ? cor : "#fff"; c.stroke(d); } c.restore(); }
  c.restore();
}
