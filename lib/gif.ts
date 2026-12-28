// Gif enviado pelo jogador: lê os quadros no próprio aparelho e junta tudo numa tira só (quadros lado a lado), leve e sem depender do navegador.
type Quadro = { px: Uint8ClampedArray; ms: number };
const erro = () => new Error("Não consegui ler esse gif. Tente outro arquivo.");

function lzw(d: Uint8Array, min: number, total: number): Uint8Array {
  const out = new Uint8Array(total), pref = new Int16Array(4096), suf = new Uint8Array(4096), pilha = new Uint8Array(4097), limpa = 1 << min, fim = limpa + 1;
  let bits = min + 1, prox = limpa + 2, ant = -1, prim = 0, buf = 0, nb = 0, i = 0, o = 0, topo = 0;
  for (let k = 0; k < limpa; k++) suf[k] = k;
  while (o < total) {
    while (nb < bits) { if (i >= d.length) return out; buf |= d[i++] << nb; nb += 8; }
    let c = buf & ((1 << bits) - 1); buf >>= bits; nb -= bits;
    if (c === limpa) { bits = min + 1; prox = limpa + 2; ant = -1; continue; }
    if (c === fim) break;
    if (ant < 0) { out[o++] = suf[c]; ant = prim = c; continue; }
    const este = c; if (c >= prox) { pilha[topo++] = prim; c = ant; }
    while (c >= limpa) { pilha[topo++] = suf[c]; c = pref[c]; }
    prim = suf[c]; pilha[topo++] = prim;
    if (prox < 4096) { pref[prox] = ant; suf[prox] = prim; prox++; if (prox === 1 << bits && bits < 12) bits++; }
    ant = este; while (topo && o < total) out[o++] = pilha[--topo]; topo = 0;
  }
  return out;
}
export function lerGif(b: Uint8Array, maxQuadros = 400): { w: number; h: number; q: Quadro[] } {
  if (String.fromCharCode(...b.slice(0, 4)) !== "GIF8") throw new Error("Escolha um arquivo .gif animado.");
  const u16 = (i: number) => b[i] | (b[i + 1] << 8), w = u16(6), h = u16(8); if (!w || !h || w * h > 4e6) throw new Error("Esse gif é grande demais. Use um menor.");
  let p = 13; const tab = (f: number) => { const n = 3 << ((f & 7) + 1), t = b.subarray(p, p + n); p += n; return t; }, geral = b[10] & 128 ? tab(b[10]) : null, tela = new Uint8ClampedArray(w * h * 4), q: Quadro[] = [];
  let transp = -1, ms = 100, desc = 0;
  const pula = () => { while (b[p]) p += b[p] + 1; p++; };
  while (p < b.length && q.length < maxQuadros) {
    const t = b[p++];
    if (t === 0x3b) break;
    if (t === 0x21) { if (b[p++] === 0xf9) { const f = b[p + 1]; desc = (f >> 2) & 7; transp = f & 1 ? b[p + 4] : -1; ms = u16(p + 2) * 10; if (ms < 20) ms = 100; } pula(); continue; }
    if (t !== 0x2c) throw erro();
    const x = u16(p), y = u16(p + 2), lw = u16(p + 4), lh = u16(p + 6), f = b[p + 8]; p += 9; const cor = f & 128 ? tab(f) : geral, min = b[p++]; if (!cor || !lw || !lh || min > 11) throw erro();
    const partes: number[] = []; let n = 0; for (let j = p; b[j]; j += b[j] + 1) { partes.push(j); n += b[j]; }
    const d = new Uint8Array(n); let o = 0; for (const j of partes) { d.set(b.subarray(j + 1, j + 1 + b[j]), o); o += b[j]; } pula();
    const ix = lzw(d, min, lw * lh), antes = desc === 3 ? tela.slice() : null;
    const linhas = f & 64 ? [[0, 8], [4, 8], [2, 4], [1, 2]].flatMap(([a, s]) => { const l = []; for (let k = a; k < lh; k += s) l.push(k); return l; }) : null;
    for (let r = 0; r < lh; r++) { const ly = y + (linhas ? linhas[r] : r); if (ly >= h) continue; for (let c = 0; c < lw; c++) { const v = ix[r * lw + c], lx = x + c; if (v === transp || lx >= w) continue; const k = (ly * w + lx) * 4; tela[k] = cor[v * 3]; tela[k + 1] = cor[v * 3 + 1]; tela[k + 2] = cor[v * 3 + 2]; tela[k + 3] = 255; } }
    q.push({ px: tela.slice(), ms });
    if (desc === 2) for (let r = y; r < Math.min(h, y + lh); r++) tela.fill(0, (r * w + x) * 4, (r * w + Math.min(w, x + lw)) * 4); else if (antes) tela.set(antes);
    transp = -1; ms = 100; desc = 0;
  }
  return { w, h, q };
}
const MAX = 195000;
/** Vira "quadros|milissegundos|imagem". cheio: corta para encher o quadrado (foto); senão, a logo cabe inteira. */
export async function tiraDoGif(file: File, cheio: boolean): Promise<string> {
  if (file.size > 12e6) throw new Error("Esse gif passa de 12 MB. Use um menor.");
  const { w, h, q } = lerGif(new Uint8Array(await file.arrayBuffer())); if (q.length < 2) throw new Error("Esse gif não tem movimento. Escolha um animado.");
  const dur = q.reduce((a, x) => a + x.ms, 0), fim: number[] = []; q.reduce((a, x) => { fim.push(a + x.ms); return a + x.ms; }, 0);
  const orig = document.createElement("canvas"), cv = document.createElement("canvas"); orig.width = w; orig.height = h; const og = orig.getContext("2d")!;
  for (const [T, N] of [[144, 24], [128, 20], [112, 16], [96, 14], [80, 12], [64, 10]]) {
    const n = Math.min(N, q.length), ms = Math.round(Math.min(1000, Math.max(40, dur / n))), k = cheio ? Math.max(T / w, T / h) : Math.min(T / w, T / h); cv.width = T * n; cv.height = T; const g = cv.getContext("2d")!; g.imageSmoothingQuality = "high";
    for (let i = 0; i < n; i++) { const t = ((i + 0.5) * dur) / n, f = q[Math.max(0, fim.findIndex((e) => e > t))]; og.putImageData(new ImageData(new Uint8ClampedArray(f.px), w, h), 0, 0); g.save(); g.beginPath(); g.rect(i * T, 0, T, T); g.clip(); g.drawImage(orig, i * T + (T - w * k) / 2, (T - h * k) / 2, w * k, h * k); g.restore(); }
    for (const ql of [0.82, 0.62, 0.42]) { const u = cv.toDataURL("image/webp", ql); if (u.length <= MAX) return `${n}|${ms}|${u}`; if (!u.startsWith("data:image/webp")) { if (cheio) { const j = cv.toDataURL("image/jpeg", ql); if (j.length <= MAX) return `${n}|${ms}|${j}`; } else break; } }
  }
  throw new Error("Não consegui diminuir esse gif. Tente um mais curto.");
}
