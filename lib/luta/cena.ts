// A cena inteira da luta em um instante: quem está onde, em que pose, e o golpe por cima.
import type { Fighter } from "@/components/Fight";
import { BASE, daVez, dentro, lanceEm, pancada, type Agenda, type Lance, type Placar } from "./agenda";
import type { Arte, Lugar, Mov } from "./arte";
import { fotoJa } from "@/lib/fotos";
import { porte } from "./elenco";
import { PROPRIAS } from "../jutsu";
import { efeito, envolve, manto, naMao } from "./efeitos";
import { comoAnimar, type Como } from "./golpes";
import { A, CHAO, L, QPS, acaso, faixa, lim, mix, pincel, sai, vai } from "./pincel";
import { CABECA, SOBE, TAMANHO, foto } from "./rosto";
import { TIERS } from "@/lib/kv";
import { danoNum, destaque, maxDoAlvo } from "./vida";

export type Entrada = { arte: Arte; lugar: Lugar; a: Fighter[]; b: Fighter[]; corpos: string[]; fera: boolean; passeio: boolean; agenda: Agenda; placar: Placar; T: number; relogio: number; calmo: boolean };
type Casa = { x: number; y: number; e: number };
type Ator = Casa & { n: string; mov: Mov; i: number; alt: number; lado: 1 | -1; alfa: number; chao: number; rosto: HTMLCanvasElement | null };
const CICLO: Partial<Record<Mov, number>> = { parado: 8, corrida: 14, selo: 10, jutsu: 12 };

// lugar fixo de cada um: o primeiro fica na frente, os outros atrás
export function casas(n: number, lado: 0 | 1): Casa[] {
  const xs = n === 1 ? [500] : n === 2 ? [560, 320] : Array.from({ length: n }, (_, k) => 600 - (k * 420) / (n - 1));
  return xs.map((x) => ({ x: lado ? L - x : x, y: CHAO, e: n === 1 ? 1.12 : 0.92 }));
}
const golpeDeMao = (l: Lance): "soco" | "chute" => (/chute|pontap|furac|lótus|perna/i.test(l.hit[5]) || (!/soco|punho|palma|gancho/i.test(l.hit[5]) && l.i % 2 === 1) ? "chute" : "soco");

function poseDeQuemBate(z: Ator, l: Lance, u: number, como: Como, alvo: Casa): Ator {
  const { jeito, fx } = como, um = (mov: Mov, de: number): Ator => ({ ...z, mov, i: Math.floor((u - de) * QPS + 1e-6) });
  if (jeito === "corpo") {
    const perto = alvo.x - z.lado * 165 * alvo.e, ida = vai(faixa(u, 0.12, 0.64)), volta = vai(faixa(u, 1.28, 1.76));
    if (u < 0.12) return z;
    if (u < 0.64) return { ...z, mov: "corrida", i: Math.floor(u * 14), x: mix(z.x, perto, ida) };
    if (u < 1.28) return { ...um(fx === "rasengan" ? "preparo" : golpeDeMao(l), 0.64), x: perto };
    if (u < 1.76) return { ...z, mov: "salto", i: Math.floor(volta * 7), x: mix(perto, z.x, volta), alt: 110 * Math.sin(Math.PI * volta) };
    return z;
  }
  if (u > 1.6) return z;
  if (jeito === "feixe") return u < 0.44 ? { ...z, mov: "selo", i: Math.floor(u * 10) } : u < 0.86 ? um("preparo", 0.44) : { ...z, mov: "jutsu", i: Math.floor(u * QPS) };
  if (jeito === "solta") return u < 0.24 ? { ...z, mov: "selo", i: Math.floor(u * 10) } : um("arremesso", 0.24);
  if (jeito === "chao") return u < 0.36 ? { ...z, mov: "selo", i: Math.floor(u * 10) } : um("planta", 0.36);
  return { ...z, mov: "selo", i: Math.floor(u * 10) };
}

export function desenha(c: CanvasRenderingContext2D, z: Entrada) {
  const { arte, T, relogio: R, placar: P, agenda: g } = z, p = pincel(c, arte), l = z.passeio ? null : lanceEm(g, T);
  const u = l ? (z.calmo ? Math.max(1.1, dentro(l, T)) : dentro(l, T)) : 0, bate = l ? ((l.hit[1] - 1) as 0 | 1) : 0, sofre = (1 - bate) as 0 | 1, times = [z.a, z.b] as const;
  const ca = [casas(z.a.length, 0), casas(z.b.length, 1)] as const, feraCasa: Casa = { x: 1180, y: CHAO, e: 1 };
  const kb = l ? daVez(l.hit, times[bate].length) : 0, ks = l ? daVez(l.hit, times[sofre].length) : 0;
  const deBate = l ? ca[bate][kb] ?? feraCasa : feraCasa, deSofre = l ? ca[sofre][ks] ?? feraCasa : feraCasa, sp = !!destaque(l?.hit), fugiu = l?.hit[6] === "esquiva", base = l ? comoAnimar(l.hit[5], bate === 1 && z.fera) : null, como = base && sp ? { ...base, escuro: Math.max(base.escuro, 0.5), treme: base.treme + 6 } : base;
  const lado = (bate ? -1 : 1) as 1 | -1, feraSofre = z.fera && sofre === 1, peito: [number, number] = [deSofre.x - (feraSofre ? 60 : 0), deSofre.y - (feraSofre ? 240 : 215 * deSofre.e)];

  // câmera: chega perto do lance e treme na pancada
  let cx = L / 2, cy = A / 2, zoom = 1;
  if (l && como && !z.calmo) {
    const k = vai(faixa(u, 0, 0.45)) * (1 - vai(faixa(u, 1.4, BASE))); zoom = 1 + 0.12 * k; cx = mix(cx, mix(deBate.x, deSofre.x, vai(faixa(u, 0.5, 1))), 0.35 * k); cy = mix(cy, 470, k);
    const f = u >= 1 ? (como.treme + l.hit[2] * 0.25) * (1 - faixa(u, 1, 1.45)) : 0, n = Math.floor(u * 30); cx += (acaso(n) - 0.5) * 2 * f; cy += (acaso(n + 99) - 0.5) * 2 * f;
  }
  cx = lim(cx, L / 2 / zoom, L - L / 2 / zoom); cy = lim(cy, A / 2 / zoom, A - A / 2 / zoom);
  c.save(); c.translate(L / 2, A / 2); c.scale(zoom, zoom); c.translate(-cx, -cy);
  c.drawImage(arte.fundo, 0, 0, L, A);
  if (como?.escuro) { c.fillStyle = `rgba(12,8,40,${como.escuro * vai(faixa(u, 0.1, 0.5)) * (1 - vai(faixa(u, 1.3, 1.7)))})`; c.fillRect(0, 0, L, A); }

  // atores
  const atores: Ator[] = [];
  let maoX = deBate.x + 175 * lado * deBate.e, maoY = deBate.y - 268 * deBate.e;
  times.forEach((lista, q) => lista.forEach((f, k) => {
    const minha = fotoJa(f.id), cor = TIERS[f.tier ?? 0]?.color ?? "#f5f5f4", casa = ca[q][k], dir = (q ? -1 : 1) as 1 | -1, n = z.corpos[q ? z.a.length + k : k];
    let a: Ator = { ...casa, n, mov: "parado", i: Math.floor(R * 8 + k * 3 + q * 5), alt: 0, lado: dir, alfa: 1, chao: casa.y, rosto: minha ? foto(minha.url, cor, minha.chave) : f.image ? foto(f.image, cor) : null };
    if (z.passeio) {                                    // antes do combate: a equipe corre pela mata, de um lado ao outro
      const f1 = (R % 14) / 14, vem = f1 >= 0.5; a = { ...a, mov: "corrida", i: Math.floor(R * 14 + k * 2), x: 800 + (vem ? -1 : 1) * (mix(-330, 330, vem ? f1 * 2 - 1 : f1 * 2) - k * 190 + 190), y: CHAO, chao: CHAO, e: 0.9, lado: vem ? -1 : 1 };
      if (z.calmo) a = { ...a, mov: "parado", x: 800 + (k - 1) * 220 };
    } else if (P.caiu[q] !== null) {
      const dt = T - P.caiu[q]! - (times[q].length > 1 ? k * 0.1 : 0);
      if (dt >= 0) a = { ...a, mov: "queda", i: z.calmo ? 99 : Math.floor(dt * QPS), x: casa.x - dir * 70 * sai(dt / 0.6), alt: z.calmo ? 0 : 80 * Math.sin(Math.PI * faixa(dt, 0, 0.6)) };
    } else if (P.festa[q] !== null && T >= P.festa[q]!) {
      const i = Math.floor((T - P.festa[q]! - k * 0.12) * QPS), total = arte.mapa.ninjas[n].mov.vitoria.length; if (i >= 0) a = { ...a, mov: "vitoria", i: i < total ? i : total - 8 + (Math.floor(R * QPS) % 8) };
    } else if (l && como && q === bate && k === kb) {
      a = poseDeQuemBate(a, l, u, como, z.fera && sofre === 1 ? { ...feraCasa, x: feraCasa.x - 90 } : deSofre);
    } else if (l && q === sofre && k === ks && fugiu && u >= 0.8 && u < 1.8) {
      const r = sai(faixa(u, 0.8, 1)) * (1 - vai(faixa(u, 1.4, 1.8))); a = { ...a, mov: "salto", i: Math.floor((u - 0.8) * 7), x: casa.x + lado * 90 * r, alt: 90 * r };
    } else if (l && q === sofre && k === ks && !fugiu && u >= 1 && u < 1.8) {
      const r = sai(faixa(u, 1, 1.18)) * (1 - vai(faixa(u, 1.5, 1.8))); a = { ...a, x: casa.x + lado * (16 + l.hit[2] * 0.5) * r, ...(u < 1.6 ? { mov: "atingido" as Mov, i: Math.floor((u - 1) * QPS) } : {}) };
    }
    a.e *= porte(f.age); atores.push(a);
  }));

  const poe = (a: Ator, alfa = a.alfa) => { const qs = arte.mapa.ninjas[a.n].mov[a.mov], i = CICLO[a.mov] ? ((a.i % qs.length) + qs.length) % qs.length : lim(a.i, 0, qs.length - 1); p.ninja(a.n, qs[i], a.x, a.y - a.alt, a.lado * a.e, a.e, alfa);
    if (a.rosto) { const [x, y, giro] = CABECA[a.mov][i], N = arte.mapa.escalaNinja, d = (TAMANHO / N) * a.e; c.save(); c.globalAlpha *= alfa; c.translate(a.x + (x / N) * a.e * a.lado, a.y - a.alt + (y / N) * a.e); c.rotate((giro * a.lado * Math.PI) / 180); c.drawImage(a.rosto, -d / 2, -d / 2 - (SOBE / N) * a.e, d, d); c.restore(); }
  };
  const age = l && !z.passeio ? atores[bate ? z.a.length + kb : kb] : undefined;
  if (z.fera) p.sombra(feraCasa.x, CHAO, 2.6);
  for (const a of atores) p.sombra(a.x, a.chao, a.e, a.alt);
  if (z.fera) desenhaFera();
  // manto que já foi chamado: fica atrás da pessoa até segurar 4 golpes
  if (!z.passeio) times.forEach((lista, q) => {
    const i = g.lances.findLastIndex((x) => x.hit[1] === q + 1 && x.hit[6] === "manto" && pancada(x) <= T); if (i < 0 || !lista.length || P.caiu[q] !== null) return;
    const m = PROPRIAS.get(g.lances[i].hit[5]); if (!m?.manto || g.lances.slice(i + 1).filter((x) => x.hit[1] !== q + 1 && x.hit[6] !== "esquiva" && pancada(x) <= T).length >= 4) return;
    const a = atores[q ? z.a.length + daVez(g.lances[i].hit, lista.length) : daVez(g.lances[i].hit, lista.length)]; if (a === age && como?.manto) return;
    manto(p, m.manto, m.mantoCor ?? m.cor, a.x, a.y - a.alt, a.e, a.lado, 0.62, z.calmo ? 0 : R);
  });
  for (const a of [...atores].sort((s, t) => s.y - t.y)) if (a !== age) poe(a);
  if (age) {
    if (!z.calmo && como?.jeito === "corpo" && (age.mov === "corrida" || age.mov === "salto")) for (const [d, al] of [[80, 0.14], [42, 0.26]]) poe({ ...age, x: age.x - age.lado * d * (u > 1.2 ? -1 : 1) }, al);
    if (como?.manto) manto(p, como.manto, como.mantoCor ?? como.luz, age.x, age.y - age.alt, age.e, age.lado, z.calmo ? 1 : vai(faixa(u, 0.04, 0.42)) * (l!.hit[6] === "manto" ? 1 - 0.38 * faixa(u, 1.4, 1.8) : 1 - faixa(u, 1.4, 1.75)), z.calmo ? 0 : R);
    if (como?.aura && !z.calmo) envolve(p, u, age.x, age.y - age.alt, age.e, como.aura);
    poe(age);
    if (como?.fx === "rasengan") naMao(p, u, age.x + age.lado * (age.mov === "corrida" ? -40 : 150) * age.e, age.y - age.alt - (age.mov === "corrida" ? 210 : 250) * age.e, age.e);
    if (como?.jeito === "mente") { maoX = age.x + 40 * age.lado * age.e; maoY = age.y - 322 * age.e; }
  }
  if (l && como) efeito(p, { como, u, dano: l.hit[2], semente: l.i * 13 + l.hit[2], lado, mao: [maoX, maoY], pe: [deBate.x, deBate.y], alvo: peito, chao: deSofre.y, e: (feraSofre ? 1.2 : deSofre.e) * (sp ? 1.3 : 1) });
  if (arte.frente) c.drawImage(arte.frente, 0, 0, L, A);
  if (l && u >= 1) { const k = u - 1, forte = l.hit[2] > 28; p.texto(fugiu ? "esquivou" : `-${danoNum(l.hit, maxDoAlvo(l.hit, z.a, z.b))}`, peito[0], peito[1] - 170 * deSofre.e - 60 * sai(k / 0.7), fugiu ? 60 : forte || sp ? 104 : 80, bate ? "#bfe4ff" : "#ffd24f", 1 - faixa(k, 0.65, 0.88), z.calmo ? 1 : 1 + 0.7 * (1 - sai(k / 0.16))); }
  c.restore();
  if (l && como && !z.calmo && u >= 1 && u < 1.2 && (l.hit[2] > 28 || sp)) { c.fillStyle = `rgba(255,246,224,${0.32 * (1 - faixa(u, 1, 1.2))})`; c.fillRect(0, 0, L, A); }

  function desenhaFera() {
    const caiu = P.caiu[1], ganhou = P.festa[1] !== null && T >= P.festa[1]!, ataca = !!l && bate === 1, k = ataca ? vai(faixa(u, 0.55, 0.98)) * (1 - vai(faixa(u, 1.2, 1.75))) : 0;
    const dano = !!l && feraSofre && u >= 1 && u < 1.5 ? 1 - faixa(u, 1, 1.5) : 0, tombo = caiu !== null ? sai((T - caiu) / 0.8) : 0, folego = z.calmo ? 0 : Math.sin(R * 2.4) * 0.014;
    const alvo = ataca ? deSofre.x + 330 : feraCasa.x, y = CHAO + 6 - 90 * Math.sin(Math.PI * k) * (k < 1 ? 1 : 0) + tombo * 26;
    c.save(); c.globalAlpha = 1 - 0.25 * tombo; p.golpe("fera", (ataca && u > 0.3) || ganhou || dano > 0.3 ? 1 : 0, mix(feraCasa.x, alvo, k) + dano * 40, y, -1.02, (1.02 + folego) * (1 - 0.42 * tombo), 1, tombo * 0.16 - (ataca ? 0.1 * vai(faixa(u, 0.2, 0.5)) * (1 - k) : 0)); c.restore();
  }
}
