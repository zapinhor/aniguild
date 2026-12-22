"use client";
// Cena 2D ao vivo de missões e expedições: o progresso real (início → fim) decide em que parte da jornada a equipe está;
// a animação (andar, golpes, shurikens) roda continuamente por cima. Tudo determinístico pela semente da operação.
import { useEffect, useRef } from "react";
import type { Clan, Resident } from "@/lib/kv";

export type Theme = "campo" | "floresta" | "montanha" | "ruinas" | "fronteira" | "covil" | "ilha" | "noite" | "vila" | "ruina_vila";
export type Foe = "gato" | "bandido" | "ninja" | "fera" | "sombra" | "bijuu" | "lobo";
export type Op = {
  key: string; kind: "missao" | "expedicao"; title: string; start: number; end: number; seed: number;
  ninjas: Resident[]; clans: Clan[]; theme: Theme; foe: Foe | null; boss: Foe | null; bossName?: string;
  encounters: number; perFight: number; wagon?: boolean; harvest?: boolean; done: boolean; ok?: boolean | null;
};

const W = 960, H = 400, GROUND = 312;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Seg = { type: "travel" | "fight" | "final"; a: number; b: number; foes: number; idx: number };
export function timeline(op: Op): Seg[] {
  const parts: { type: Seg["type"]; w: number; foes: number }[] = [];
  for (let i = 0; i < op.encounters; i++) { parts.push({ type: "travel", w: 1, foes: 0 }); parts.push({ type: "fight", w: 1.3, foes: op.perFight }); }
  parts.push({ type: "travel", w: 1, foes: 0 });
  parts.push({ type: "final", w: op.boss || op.harvest ? 1.6 : 0.6, foes: op.boss ? 1 : 0 });
  const tot = parts.reduce((s, p) => s + p.w, 0);
  let acc = 0; let f = 0;
  return parts.map((p) => { const a = acc / tot; acc += p.w; return { type: p.type, a, b: acc / tot, foes: p.foes, idx: p.type === "fight" ? ++f : 0 }; });
}

const SKY: Record<Theme, [string, string]> = {
  campo: ["#7cc4f0", "#d8efff"], floresta: ["#5aa1c9", "#c4e3d0"], montanha: ["#8fb3d1", "#e8f0f7"], ruinas: ["#c99a5b", "#f1d9a8"],
  fronteira: ["#7a2a1a", "#f08a4b"], covil: ["#120b1f", "#3b2152"], ilha: ["#4fb3e8", "#d6f2ff"], noite: ["#0b1028", "#2b3566"],
  vila: ["#8cc8ef", "#ffe9c7"], ruina_vila: ["#4b4744", "#a8a29e"],
};
const GROUND_C: Record<Theme, [string, string]> = {
  campo: ["#5a9e3a", "#3f7a28"], floresta: ["#2f6b2a", "#1f4d1c"], montanha: ["#8a8580", "#615c57"], ruinas: ["#b08850", "#87653a"],
  fronteira: ["#6b4a2e", "#4a321e"], covil: ["#2a1d38", "#1a1124"], ilha: ["#e6cf8f", "#c9ae6a"], noite: ["#1f3a2a", "#12261b"],
  vila: ["#c9a26a", "#a58050"], ruina_vila: ["#5c5652", "#3f3b38"],
};

const FOE_NAME: Record<Foe, string> = { gato: "Tora, o gato", bandido: "bandido", ninja: "ninja renegado", fera: "fera gigante", sombra: "criatura das sombras", bijuu: "besta com cauda", lobo: "lobo das neves" };
export const foeName = (f: Foe) => FOE_NAME[f];

// texto dos acontecimentos já passados (para o placar embaixo da cena)
export function events(op: Op, p: number) {
  const segs = timeline(op); const r = rng(op.seed * 7 + 3); const out: string[] = [];
  const pick = () => op.ninjas[Math.floor(r() * op.ninjas.length)]?.name ?? "A equipe";
  out.push(`${op.ninjas.map((n) => n.name).join(", ")} partiram da vila.`);
  for (const s of segs) {
    if (p < s.a) break;
    if (s.type === "fight" && op.foe) {
      out.push(`Emboscada! ${s.foes} ${FOE_NAME[op.foe]}${s.foes > 1 ? "s" : ""} no caminho.`);
      for (let j = 0; j < s.foes; j++) { const t = s.a + ((j + 1) / (s.foes + 0.4)) * (s.b - s.a); if (p >= t) out.push(`${pick()} derrotou um ${FOE_NAME[op.foe]}.`); }
    }
    if (s.type === "final") {
      if (op.boss) out.push(op.boss === "gato" ? "Tora foi avistado! A caçada começou." : `${op.bossName ?? "O chefe"} apareceu!`);
      if (op.harvest) out.push("A equipe começou a colheita.");
      if (p >= 1) out.push(op.done ? (op.ok ? "Objetivo cumprido!" : "A missão não saiu como planejado…") : "Objetivo alcançado. Voltando para a vila…");
    }
  }
  return out;
}

type Img = { el: HTMLImageElement; ok: boolean };

export function BattleScene({ op, onFrame }: { op: Op; onFrame?: (p: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const opRef = useRef(op); opRef.current = op;
  const imgs = useRef<Record<string, Img>>({});

  useEffect(() => {
    for (const n of op.ninjas) if (n.image && !imgs.current[n.image]) {
      const el = new Image(); const rec: Img = { el, ok: false }; el.onload = () => { rec.ok = true; }; el.src = n.image; imgs.current[n.image] = rec;
    }
  }, [op.ninjas]);

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    let raf = 0; let lastP = -1;
    const draw = () => {
      const o = opRef.current; const now = Date.now();
      const p = Math.max(0, Math.min(1, (now - o.start) / Math.max(1, o.end - o.start)));
      if (onFrame && Math.abs(p - lastP) > 0.0005) { lastP = p; onFrame(p); }
      render(ctx, o, p, now, imgs.current);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [onFrame]);

  return <canvas ref={ref} className="block h-auto w-full rounded-xl" style={{ aspectRatio: `${W}/${H}`, imageRendering: "auto" }} />;
}

function render(ctx: CanvasRenderingContext2D, op: Op, p: number, now: number, imgs: Record<string, Img>) {
  const segs = timeline(op);
  const seg = segs.find((s) => p >= s.a && p < s.b) ?? segs[segs.length - 1];
  const dur = op.end - op.start;
  const segStart = op.start + seg.a * dur, segEnd = op.start + seg.b * dur;
  const lt = p >= 1 ? 1 : (p - seg.a) / Math.max(1e-9, seg.b - seg.a);
  const moving = p < 1 && seg.type === "travel" || (p >= 1 && !op.done);
  // rolagem: só anda nas viagens (e na volta); para nas lutas
  const scroll = (moving ? now * 0.09 : segStart * 0.09) * (p >= 1 ? -1 : 1);
  const t = now / 1000;
  const r = rng(op.seed);
  ctx.lineJoin = "round"; ctx.miterLimit = 2;

  drawBackground(ctx, op.theme, scroll, t, r);

  // carroça da escolta
  const ninjas = op.ninjas.slice(0, 6);
  const baseX = p >= 1 && !op.done ? 520 : 250;
  if (op.wagon) drawWagon(ctx, baseX - 150, GROUND + 4, moving, t);

  // colheita
  if (op.harvest && seg.type === "final") {
    const n = 12;
    for (let i = 0; i < n; i++) { if (i / n < lt) continue; const x = 470 + i * 38; drawWheat(ctx, x, GROUND + 8 + (i % 2) * 10, t + i); }
  }

  // inimigos
  const fighting = p < 1 && (seg.type === "fight" || seg.type === "final" && !!op.boss);
  let target: { x: number; y: number } | null = null;
  if (fighting) {
    const isBoss = seg.type === "final";
    const kind = isBoss ? op.boss! : op.foe!;
    const n = isBoss ? 1 : seg.foes;
    const enter = Math.min(1, (now - segStart) / 1400);
    for (let j = 0; j < n; j++) {
      const deathT = (j + 1) / (n + 0.4);
      const deathAt = segStart + deathT * (segEnd - segStart);
      const dead = lt >= deathT && !isBoss;
      const ex = (isBoss ? 700 : 620 + j * 110) + (1 - enter) * 400 + Math.sin(t * 2 + j) * 6;
      const ey = GROUND + 8 - (j % 2) * 22;
      if (dead) { const since = now - deathAt; if (since < 900) drawSmoke(ctx, ex, ey - 30, since / 900); continue; }
      const hp = isBoss ? 1 - lt * 0.96 : Math.max(0, 1 - lt / deathT);
      const hit = (t * 1.7 + j * 0.37) % 1 < 0.12;
      const sc = isBoss ? (kind === "bijuu" ? 2.8 : 2.2) : 1.4;
      drawFoe(ctx, kind, ex, ey, t + j, hit, sc);
      if (!isBoss) drawHp(ctx, ex - 24, ey - (kind === "fera" || kind === "lobo" ? 104 : 108), 48, hp, "#ef4444");
      if (!target) target = { x: ex, y: ey - 30 * sc };
      if (hit) floatText(ctx, `-${(isBoss ? 40 : 5) + Math.floor(((t * 13 + j) % 1) * 30)}`, ex + 10, ey - 30 * sc - 50 - ((t * 1.7 + j * 0.37) % 1) * 50, "#fde68a");
    }
    if (isBoss) {
      const hp = 1 - lt * 0.96;
      ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(300, 14, 360, 30);
      ctx.fillStyle = "#fff"; ctx.font = "bold 12px system-ui"; ctx.textAlign = "center"; ctx.fillText(op.bossName ?? "Chefe", 480, 27);
      drawHp(ctx, 312, 32, 336, hp, op.boss === "gato" ? "#f59e0b" : "#dc2626", 7);
    }
  }

  // equipe
  ninjas.forEach((nj, i) => {
    const lane = i % 3, row = Math.floor(i / 3);
    let x = baseX - row * 120 - lane * 44, y = GROUND - lane * 22 + row * 6 + 8;
    const phase = (t * 1.3 + i * 0.29) % 1;
    let attacking = false;
    if (fighting && target) {
      // investida: corre até o inimigo, golpeia e volta
      if (phase < 0.25) { attacking = true; const k = Math.sin((phase / 0.25) * Math.PI); x += (target.x - 90 - x) * k * 0.85; y -= k * 34; }
    }
    const clan = op.clans.find((c) => c.id === nj.clan_id);
    const hpN = fighting ? 0.55 + 0.45 * (0.5 + 0.5 * Math.cos(t * 0.7 + i)) : 1;
    drawNinja(ctx, nj, x, y, t + i * 0.4, moving, attacking, clan?.color ?? "#1e3a8a", imgs, p >= 1 && !op.done);
    drawHp(ctx, x - 20, y - 104, 40, hpN, "#22c55e");
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px system-ui"; ctx.textAlign = "center";
    const nm = nj.name.split(" ")[0];
    ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineWidth = 3; ctx.strokeText(nm, x, y - 109); ctx.fillText(nm, x, y - 109);
    // shuriken
    if (fighting && target && phase > 0.4) {
      const k = (phase - 0.4) / 0.6; const sx = x + 20 + (target.x - x - 20) * k, sy = y - 55 + (target.y - y + 55) * k - Math.sin(k * Math.PI) * 30;
      if (k < 0.98) drawShuriken(ctx, sx, sy, t * 20 + i);
    }
    if (attacking && target && phase > 0.1 && phase < 0.2) drawSlash(ctx, target.x - 30, target.y, (phase - 0.1) / 0.1);
  });

  // HUD de fase
  ctx.textAlign = "left"; ctx.font = "bold 13px system-ui";
  const label = p >= 1 ? (op.done ? (op.ok ? "SUCESSO" : "FALHOU") : "Voltando para a vila…")
    : seg.type === "travel" ? (segs.filter((s) => s.type === "fight" && s.a < seg.a).length < op.encounters ? "Viajando… algo se aproxima" : "Viajando até o objetivo…")
    : seg.type === "fight" ? `Combate! ${seg.idx}/${op.encounters}` : op.harvest ? "Colhendo" : op.boss === "gato" ? "Caçando o gato!" : op.boss ? "Batalha final!" : "Cumprindo o objetivo";
  const bw = ctx.measureText(label).width + 20;
  ctx.fillStyle = p >= 1 && op.done ? (op.ok ? "rgba(22,101,52,.9)" : "rgba(127,29,29,.9)") : "rgba(0,0,0,.55)";
  roundRect(ctx, 12, H - 36, bw, 24, 12); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillText(label, 22, H - 19);
  // barra da jornada
  ctx.fillStyle = "rgba(0,0,0,.45)"; roundRect(ctx, W - 232, H - 30, 220, 12, 6); ctx.fill();
  for (const s of segs) if (s.type !== "travel") { ctx.fillStyle = s.type === "final" ? "#f59e0b" : "#ef4444"; ctx.fillRect(W - 232 + s.a * 220, H - 30, Math.max(2, (s.b - s.a) * 220), 12); }
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(W - 232 + p * 220, H - 24, 6, 0, Math.PI * 2); ctx.fill();
  if (p >= 1 && op.done) {
    ctx.textAlign = "center"; ctx.font = "900 54px system-ui"; ctx.lineWidth = 8; ctx.strokeStyle = "rgba(0,0,0,.6)";
    const txt = op.ok ? (op.kind === "missao" ? "MISSÃO CUMPRIDA" : "EXPEDIÇÃO CONCLUÍDA") : "FRACASSO"; const sc = 1 + Math.sin(t * 3) * 0.02;
    ctx.save(); ctx.translate(W / 2, 150); ctx.scale(sc, sc);
    ctx.strokeText(txt, 0, 0); ctx.fillStyle = op.ok ? "#fde047" : "#fca5a5"; ctx.fillText(txt, 0, 0); ctx.restore();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawHp(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, v: number, c: string, h = 5) {
  ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = c; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h);
}
function floatText(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, c: string) {
  ctx.font = "900 15px system-ui"; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(s, x, y); ctx.fillStyle = c; ctx.fillText(s, x, y);
}

function drawBackground(ctx: CanvasRenderingContext2D, th: Theme, scroll: number, t: number, r: () => number) {
  const [s1, s2] = SKY[th];
  const g = ctx.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, s1); g.addColorStop(1, s2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sol ou lua
  if (th === "noite" || th === "covil") {
    ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(800, 70, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 40; i++) { const x = (i * 137) % W, y = (i * 61) % 180; ctx.fillRect(x, y, 1.5, 1.5); }
  } else if (th === "fronteira") { ctx.fillStyle = "#fcd34d"; ctx.beginPath(); ctx.arc(760, 190, 50, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.fillStyle = "rgba(255,250,220,.9)"; ctx.beginPath(); ctx.arc(820, 64, 30, 0, Math.PI * 2); ctx.fill(); }
  // nuvens
  if (th !== "covil") {
    ctx.fillStyle = th === "noite" ? "rgba(255,255,255,.08)" : "rgba(255,255,255,.75)";
    for (let i = 0; i < 5; i++) { const x = ((i * 260 - scroll * 0.05 - t * 6) % (W + 200) + W + 200) % (W + 200) - 100; const y = 40 + (i * 37) % 80;
      ctx.beginPath(); ctx.ellipse(x, y, 46, 14, 0, 0, Math.PI * 2); ctx.ellipse(x + 30, y - 8, 30, 14, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // camada distante
  const far = { campo: "#8ab8a0", floresta: "#3f7d5a", montanha: "#9aa5b1", ruinas: "#c4a070", fronteira: "#5a2418", covil: "#22162f", ilha: "#2a8ac0", noite: "#1a2448", vila: "#9cc0a8", ruina_vila: "#5a5552" }[th];
  ctx.fillStyle = far;
  const off1 = ((scroll * 0.15) % 320 + 320) % 320;
  ctx.beginPath(); ctx.moveTo(0, GROUND);
  for (let x = -off1; x < W + 320; x += 160) { ctx.lineTo(x + 80, th === "ilha" ? GROUND - 30 : GROUND - 120 - ((Math.floor((x + scroll * 0.15) / 160) * 53) % 60)); ctx.lineTo(x + 160, GROUND - 20); }
  ctx.lineTo(W, GROUND); ctx.closePath(); ctx.fill();
  if (th === "montanha") { ctx.fillStyle = "#fff"; for (let x = -off1; x < W + 320; x += 160) { const top = GROUND - 120 - ((Math.floor((x + scroll * 0.15) / 160) * 53) % 60); ctx.beginPath(); ctx.moveTo(x + 80, top); ctx.lineTo(x + 62, top + 22); ctx.lineTo(x + 98, top + 22); ctx.closePath(); ctx.fill(); } }
  if (th === "ilha") { ctx.fillStyle = "#3b9fd6"; ctx.fillRect(0, GROUND - 40, W, 40); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const x = ((i * 90 - t * 20) % W + W) % W; ctx.beginPath(); ctx.arc(x, GROUND - 20 + (i % 3) * 8, 10, Math.PI, 0); ctx.stroke(); } }
  // camada do meio: árvores, pilares, casas
  const off2 = ((scroll * 0.45) % 220 + 220) % 220;
  for (let x = -off2 - 220; x < W + 220; x += 110) {
    const idx = Math.floor((x + scroll * 0.45) / 110); const h = 60 + ((idx * 37) % 50);
    if (th === "floresta" || th === "campo" || th === "noite") {
      if (th === "campo" && idx % 3) continue;
      ctx.fillStyle = "#5b3a1e"; ctx.fillRect(x + 50, GROUND - h * 0.45, 8, h * 0.45);
      ctx.fillStyle = th === "noite" ? "#173322" : th === "floresta" ? "#1f5a2a" : "#3f8a3a";
      ctx.beginPath(); ctx.arc(x + 54, GROUND - h * 0.55, h * 0.38, 0, Math.PI * 2); ctx.fill();
    } else if (th === "ruinas" || th === "ruina_vila") {
      if (idx % 2) continue; ctx.fillStyle = th === "ruinas" ? "#9c7a48" : "#6b6460"; ctx.fillRect(x + 40, GROUND - h, 22, h); ctx.fillRect(x + 34, GROUND - h - 8, 34, 8);
    } else if (th === "vila") {
      if (idx % 2) continue; ctx.fillStyle = "#e8d5b0"; ctx.fillRect(x + 20, GROUND - 60, 70, 60); ctx.fillStyle = "#b45309";
      ctx.beginPath(); ctx.moveTo(x + 10, GROUND - 60); ctx.lineTo(x + 55, GROUND - 90); ctx.lineTo(x + 100, GROUND - 60); ctx.closePath(); ctx.fill();
    } else if (th === "covil" || th === "fronteira") {
      ctx.fillStyle = th === "covil" ? "#2e1f40" : "#3a2414"; ctx.beginPath(); ctx.moveTo(x + 30, GROUND); ctx.lineTo(x + 52, GROUND - h); ctx.lineTo(x + 74, GROUND); ctx.closePath(); ctx.fill();
    } else if (th === "montanha") {
      ctx.fillStyle = "#6f7a72"; ctx.beginPath(); ctx.moveTo(x + 30, GROUND); ctx.lineTo(x + 54, GROUND - h * 0.8); ctx.lineTo(x + 78, GROUND); ctx.closePath(); ctx.fill();
    }
  }
  // chão
  const [g1, g2] = GROUND_C[th];
  ctx.fillStyle = g1; ctx.fillRect(0, GROUND - 10, W, H - GROUND + 10);
  ctx.fillStyle = g2; ctx.fillRect(0, GROUND + 26, W, H);
  const off3 = ((scroll) % 60 + 60) % 60;
  ctx.fillStyle = "rgba(0,0,0,.12)";
  for (let x = -off3; x < W; x += 60) ctx.fillRect(x, GROUND + 14, 26, 3);
  if (th === "covil") { const gr = ctx.createRadialGradient(480, 200, 60, 480, 200, 520); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.6)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
  if (th === "noite") { ctx.fillStyle = "rgba(10,20,60,.25)"; ctx.fillRect(0, 0, W, H); }
  void r;
}

function drawNinja(ctx: CanvasRenderingContext2D, n: Resident, x: number, y: number, t: number, moving: boolean, attacking: boolean, color: string, imgs: Record<string, Img>, back: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.scale(back ? -1.4 : 1.4, 1.4);
  const bob = moving ? Math.abs(Math.sin(t * 9)) * 4 : Math.sin(t * 3) * 1.5;
  // sombra
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(0, 2, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -bob);
  const leg = moving ? Math.sin(t * 9) * 9 : attacking ? 8 : 2;
  ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(-4 - leg, 0); ctx.moveTo(4, -18); ctx.lineTo(4 + leg, 0); ctx.stroke();
  // tronco
  ctx.fillStyle = color; roundRect(ctx, -10, -44, 20, 28, 6); ctx.fill();
  ctx.fillStyle = "#f97316"; ctx.fillRect(-10, -24, 20, 4);
  // braço com kunai
  const arm = attacking ? -1.2 : moving ? Math.sin(t * 9 + Math.PI) * 0.8 : 0.3;
  ctx.save(); ctx.translate(6, -38); ctx.rotate(arm); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, 4); ctx.stroke();
  if (attacking) { ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.moveTo(14, 1); ctx.lineTo(28, 4); ctx.lineTo(14, 7); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // cabeça
  const img = n.image ? imgs[n.image] : undefined;
  ctx.save(); ctx.beginPath(); ctx.arc(0, -56, 15, 0, Math.PI * 2); ctx.closePath();
  if (img?.ok) {
    ctx.save(); ctx.clip(); if (back) ctx.scale(-1, 1);
    const iw = img.el.naturalWidth, ih = img.el.naturalHeight; const s = 30 / Math.min(iw, ih * 0.8);
    ctx.drawImage(img.el, -iw * s / 2, -56 - 15 - ih * s * 0.06, iw * s, ih * s); ctx.restore();
  } else {
    ctx.fillStyle = "#f5d0a9"; ctx.fill();
    ctx.fillStyle = "#292524"; ctx.beginPath(); ctx.arc(0, -60, 15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#1c1917"; ctx.fillRect(3, -57, 3, 3); ctx.fillRect(9, -57, 3, 3);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -56, 15, 0, Math.PI * 2); ctx.stroke();
  // bandana
  ctx.fillStyle = "#334155"; ctx.fillRect(-15, -66, 30, 5); ctx.fillStyle = "#cbd5e1"; ctx.fillRect(-5, -66, 10, 5);
  ctx.strokeStyle = "#334155"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-15, -64); ctx.lineTo(-24, -60 + Math.sin(t * 8) * 3); ctx.stroke();
  ctx.restore();
}

function drawFoe(ctx: CanvasRenderingContext2D, kind: Foe, x: number, y: number, t: number, hit: boolean, scale: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(-scale, scale);
  if (hit) ctx.translate(-4, 0);
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bob = Math.sin(t * 4) * 2;
  ctx.translate(0, -bob);
  if (kind === "gato") {
    const run = Math.sin(t * 14) * 4;
    ctx.fillStyle = "#a16207"; ctx.beginPath(); ctx.ellipse(0, -14, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(16, -22, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -30); ctx.lineTo(13, -38); ctx.lineTo(17, -30); ctx.moveTo(17, -30); ctx.lineTo(21, -38); ctx.lineTo(24, -29); ctx.fill();
    ctx.fillStyle = "#dc2626"; ctx.fillRect(12, -16, 10, 3);
    ctx.strokeStyle = "#a16207"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-16, -16); ctx.quadraticCurveTo(-30, -30 + run, -24, -40); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-8 + run, 0); ctx.moveTo(8, -6); ctx.lineTo(8 - run, 0); ctx.stroke();
  } else if (kind === "fera" || kind === "lobo" || kind === "bijuu") {
    const c = kind === "bijuu" ? "#b91c1c" : kind === "lobo" ? "#cbd5e1" : "#57534e";
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -30, 32, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(28, -44, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(20, -56); ctx.lineTo(24, -70); ctx.lineTo(30, -58); ctx.moveTo(32, -58); ctx.lineTo(38, -70); ctx.lineTo(40, -54); ctx.fill();
    ctx.fillStyle = kind === "bijuu" ? "#fde047" : "#ef4444"; ctx.fillRect(30, -48, 5, 4);
    ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(-18, 0); ctx.moveTo(16, -16); ctx.lineTo(18, 0); ctx.stroke();
    const tails = kind === "bijuu" ? 9 : 1;
    for (let i = 0; i < tails; i++) { const a = -0.6 - i * 0.17 + Math.sin(t * 3 + i) * 0.15; ctx.lineWidth = kind === "bijuu" ? 6 : 5;
      ctx.beginPath(); ctx.moveTo(-28, -34); ctx.quadraticCurveTo(-46, -34 + Math.sin(a) * 30, -40 + Math.cos(a) * 30, -60 + Math.sin(a) * 26); ctx.stroke(); }
  } else if (kind === "sombra") {
    const g = ctx.createRadialGradient(0, -36, 4, 0, -36, 34); g.addColorStop(0, "#7c3aed"); g.addColorStop(1, "rgba(30,0,50,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -36, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1e1b4b"; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-18, -50, 0, -62); ctx.quadraticCurveTo(18, -50, 14, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f0abfc"; ctx.fillRect(2, -50, 4, 4); ctx.fillRect(9, -50, 4, 4);
  } else {
    const body = kind === "ninja" ? "#4c1d95" : "#57534e";
    ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 5; ctx.lineCap = "round";
    const leg = Math.sin(t * 5) * 3;
    ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(-6 - leg, 0); ctx.moveTo(4, -18); ctx.lineTo(6 + leg, 0); ctx.stroke();
    ctx.fillStyle = body; roundRect(ctx, -11, -44, 22, 28, 6); ctx.fill();
    ctx.fillStyle = "#e7c9a0"; ctx.beginPath(); ctx.arc(0, -56, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kind === "ninja" ? "#111827" : "#78350f"; ctx.fillRect(-13, -56, 26, 9);
    ctx.fillStyle = kind === "ninja" ? "#ef4444" : "#1c1917"; ctx.fillRect(3, -60, 3, 3); ctx.fillRect(9, -60, 3, 3);
    if (kind === "ninja") { ctx.fillStyle = "#94a3b8"; ctx.fillRect(-13, -69, 26, 4); ctx.strokeStyle = "#b91c1c"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -67); ctx.lineTo(6, -67); ctx.stroke(); }
    ctx.save(); ctx.translate(8, -36); ctx.rotate(-0.6 + Math.sin(t * 4) * 0.5); ctx.strokeStyle = kind === "ninja" ? "#cbd5e1" : "#78350f"; ctx.lineWidth = kind === "ninja" ? 3 : 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.stroke(); ctx.restore();
  }
  if (hit) { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(0, -36, 30, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function drawShuriken(ctx: CanvasRenderingContext2D, x: number, y: number, a: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#e2e8f0";
  ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.moveTo(0, -2); ctx.lineTo(8, 0); ctx.lineTo(0, 2); } ctx.fill();
  ctx.fillStyle = "#334155"; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function drawSlash(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 30, -1.2 + k, 0.6 + k); ctx.stroke(); ctx.restore();
}
function drawSmoke(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  ctx.save(); ctx.globalAlpha = 1 - k;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.fillStyle = "#e7e5e4"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * k * 30, y + Math.sin(a) * k * 20, 14 + k * 10, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function drawWagon(ctx: CanvasRenderingContext2D, x: number, y: number, moving: boolean, t: number) {
  ctx.fillStyle = "#92400e"; ctx.fillRect(x - 40, y - 46, 80, 32);
  ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.moveTo(x - 40, y - 46); ctx.quadraticCurveTo(x, y - 80, x + 40, y - 46); ctx.closePath(); ctx.fill();
  for (const dx of [-26, 26]) { ctx.save(); ctx.translate(x + dx, y - 10); ctx.rotate(moving ? t * 6 : 0); ctx.strokeStyle = "#451a03"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.moveTo(0, -11); ctx.lineTo(0, 11); ctx.stroke(); ctx.restore(); }
}
function drawWheat(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  ctx.strokeStyle = "#a16207"; ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) { const sw = Math.sin(t * 2 + i) * 3; ctx.beginPath(); ctx.moveTo(x + i * 5, y); ctx.lineTo(x + i * 5 + sw, y - 26); ctx.stroke();
    ctx.fillStyle = "#eab308"; ctx.beginPath(); ctx.ellipse(x + i * 5 + sw, y - 30, 3, 7, 0, 0, Math.PI * 2); ctx.fill(); }
}
