// Operações ao vivo: transforma missões, expedições e ataques em viagens pelo mapa do mundo.
// O progresso real (início → fim) decide onde a equipe está; encontros e rota são fixos pela semente da operação.
import { LANDS, villageSpot } from "./geo";
import type { GameState, Resident } from "./kv";

export type Foe = "gato" | "bandido" | "ninja" | "fera" | "sombra" | "bijuu" | "lobo";
export const FOE: Record<Foe, { name: string; kanji: string; color: string }> = {
  gato: { name: "Tora, o gato", kanji: "猫", color: "#a16207" }, bandido: { name: "bandido", kanji: "賊", color: "#7f1d1d" }, ninja: { name: "ninja renegado", kanji: "忍", color: "#312e81" },
  fera: { name: "fera gigante", kanji: "獣", color: "#713f12" }, sombra: { name: "criatura das sombras", kanji: "影", color: "#3b0764" }, bijuu: { name: "besta com cauda", kanji: "尾", color: "#9a3412" }, lobo: { name: "lobo das neves", kanji: "狼", color: "#334155" },
};
export type Pt = [number, number];
export type Op = {
  key: string; kind: "missao" | "expedicao" | "ataque" | "invasao"; title: string; place: string; start: number; end: number; seed: number;
  ninjas: Resident[]; count?: number; from: Pt; to: Pt; foe: Foe | null; boss: Foe | null; bossName?: string; encounters: number; perFight: number; harvest?: boolean; oneWay?: boolean; done: boolean; ok?: boolean | null;
};
type M = { foe: Foe | null; boss: Foe | null; bossName?: string; enc: number; per: number; harvest?: boolean; to?: Pt; near?: number; place: string };
const MISSION: Record<string, M> = {
  d_gato: { foe: null, boss: "gato", bossName: "Tora, o gato fujão", enc: 0, per: 0, near: 34, place: "arredores da vila" },
  d_colheita: { foe: null, boss: null, enc: 0, per: 0, harvest: true, near: 58, place: "vila vizinha" },
  d_escolta: { foe: "bandido", boss: null, enc: 2, per: 1, near: 95, place: "estrada dos mercadores" },
  c_bandidos: { foe: "bandido", boss: "bandido", bossName: "Chefe dos bandidos", enc: 3, per: 2, near: 110, place: "estrada da fronteira" },
  c_ponte: { foe: "ninja", boss: "ninja", bossName: "Espadachim da névoa", enc: 2, per: 2, to: [548, 672], place: "Grande Ponte Naruto" },
  c_fronteira: { foe: "ninja", boss: null, enc: 3, per: 2, near: 135, place: "fronteira do país" },
  b_espiao: { foe: "ninja", boss: "ninja", bossName: "Líder do esconderijo", enc: 3, per: 2, to: [552, 322], place: "País do Som" },
  b_refem: { foe: "ninja", boss: "ninja", bossName: "Sequestrador", enc: 3, per: 3, to: [334, 430], place: "País da Chuva" },
  a_renegado: { foe: "lobo", boss: "ninja", bossName: "Ninja renegado do Livro Bingo", enc: 3, per: 2, to: [560, 190], place: "Cemitério das Montanhas" },
  a_daimyo: { foe: "ninja", boss: "ninja", bossName: "Assassino contratado", enc: 4, per: 3, to: [655, 560], place: "capital do Daimyo" },
  s_bijuu: { foe: "sombra", boss: "bijuu", bossName: "Besta com cauda", enc: 2, per: 2, to: [820, 292], place: "Vale das Nuvens e Raios" },
};
const REGION: Record<string, { foe: Foe; boss: Foe | null; bossName?: string; danger: number }> = {
  campo: { foe: "bandido", boss: null, danger: 1 }, floresta: { foe: "fera", boss: "fera", bossName: "Animal gigante", danger: 1 },
  montanha: { foe: "lobo", boss: null, danger: 2 }, ruinas: { foe: "sombra", boss: "sombra", bossName: "Guardião do selo", danger: 3 },
  fronteira: { foe: "ninja", boss: "ninja", bossName: "Capitão da patrulha", danger: 3 }, covil: { foe: "sombra", boss: "fera", bossName: "Dono do covil", danger: 4 },
  ilha: { foe: "bandido", boss: "ninja", bossName: "Pirata ninja", danger: 2 }, ruina_vila: { foe: "bandido", boss: "bandido", bossName: "Líder dos saqueadores", danger: 2 },
};

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// ponto a `d` de distância da vila, puxado para o centro do continente para não cair no mar
function around([x, y]: Pt, d: number, seed: number): Pt {
  const base = Math.atan2(400 - y, 520 - x), a = base + (rng(seed)() - 0.5) * 2;
  return [Math.min(1170, Math.max(30, x + Math.cos(a) * d)), Math.min(676, Math.max(30, y + Math.sin(a) * d))];
}
export function regionSpot(country: string, id: number): Pt {
  const l = LANDS.find((x) => x.key === country) ?? LANDS[2];
  const small = ["chuva", "grama", "cachoeira", "ondas"].includes(l.key), a = id * 2.399, r = (small ? 14 : 42) + (id % 5) * (small ? 5 : 13);
  return [l.label[0] + Math.cos(a) * r * (l.key === "agua" ? 0.6 : 1), l.label[1] + Math.sin(a) * r * 0.75];
}

export type VillageDot = { id: string; name: string; pos: Pt; country: string; kage: string; mine: boolean; ally: boolean; friend: boolean };
export function villageDots(regions: { id: number; country: string; village: { id: string; name: string; kage: string; status: string; ally: boolean; friend: boolean } | null }[], me: string): VillageDot[] {
  return LANDS.filter((l) => l.playable).flatMap((l) => regions.filter((g) => g.country === l.key && g.village?.status === "ativa").map((g, n) => ({
    id: g.village!.id, name: g.village!.name, kage: g.village!.kage, pos: villageSpot(l, n) as Pt, country: l.key, mine: g.village!.id === me, ally: g.village!.ally, friend: g.village!.friend })));
}

export function buildOps(s: GameState, dots: VillageDot[], regionCountry: Map<number, string>, now: number): Op[] {
  const home = dots.find((d) => d.mine)?.pos ?? regionSpot(s.village.country, 1);
  const res = (ids: number[]) => ids.map((id) => s.residents.find((r) => r.id === id)).filter((r): r is Resident => !!r);
  const recent = (end: string, done: boolean) => !done || now - new Date(end).getTime() < 20 * 60000;
  const T = (x: string) => new Date(x).getTime();
  const pos = (id: string | null) => dots.find((d) => d.id === id)?.pos;
  const ms: Op[] = s.missions.filter((m) => recent(m.ends_at, m.done)).map((m) => {
    const c = MISSION[m.code] ?? { foe: "bandido" as Foe, boss: null, enc: 2, per: 2, near: 90, place: "estrada" };
    return { key: `m${m.id}`, kind: "missao", title: `${m.team_name ? m.team_name + ": " : ""}${s.defs.missions[m.code]?.name ?? m.code}`, place: c.place, start: T(m.started_at), end: T(m.ends_at), seed: m.id * 31 + 7, ninjas: res(m.ninja_ids),
      from: home, to: c.to ?? around(home, c.near ?? 80, m.id * 31 + 7), foe: c.foe, boss: c.boss, bossName: c.bossName, encounters: c.enc, perFight: c.per, harvest: c.harvest, done: m.done, ok: m.result?.ok ?? null };
  });
  const es: Op[] = s.expeditions.filter((e) => recent(e.ends_at, e.done)).map((e) => {
    const c = REGION[e.kind ?? "campo"] ?? REGION.campo;
    return { key: `e${e.id}`, kind: "expedicao", title: `Expedição: ${e.region}`, place: e.region, start: T(e.started_at), end: T(e.ends_at), seed: e.id * 17 + 3, ninjas: res(e.ninja_ids),
      from: home, to: regionSpot(regionCountry.get(e.region_id) ?? s.village.country, e.region_id), foe: c.foe, boss: c.boss, bossName: c.bossName, encounters: Math.min(4, 1 + c.danger), perFight: Math.min(3, 1 + Math.floor(c.danger / 2)), done: e.done, ok: e.result?.ok ?? null };
  });
  const as: Op[] = (s.outgoing ?? []).map((a) => ({ key: `a${a.id}`, kind: "ataque", title: `Ataque a ${a.to ?? "território"}`, place: a.to ?? "território", start: T(a.started_at), end: T(a.arrives_at), seed: a.id * 13 + 5, ninjas: res(a.ninja_ids),
    from: home, to: pos(a.to_id) ?? regionSpot(regionCountry.get(a.region_id ?? 0) ?? s.village.country, a.region_id ?? 1), foe: null, boss: null, encounters: 0, perFight: 0, oneWay: true, done: false }));
  const inc: Op[] = s.incoming.map((a) => ({ key: `i${a.id}`, kind: "invasao", title: `Inimigos de ${a.from}`, place: s.village.name, start: T(a.started_at), end: T(a.arrives_at), seed: a.id * 19 + 2, ninjas: [], count: a.n,
    from: pos(a.from_id) ?? around(home, 220, a.id), to: home, foe: null, boss: null, encounters: 0, perFight: 0, oneWay: true, done: false }));
  return [...inc, ...as, ...[...ms, ...es].sort((a, b) => Number(a.done) - Number(b.done) || a.end - b.end)];
}

export type Seg = { type: "travel" | "fight" | "final" | "return"; a: number; b: number; foes: number };
export function timeline(op: Op): Seg[] {
  if (op.oneWay) return [{ type: "travel", a: 0, b: 1, foes: 0 }];
  const parts: { type: Seg["type"]; w: number; foes: number }[] = [];
  for (let i = 0; i < op.encounters; i++) { parts.push({ type: "travel", w: 1, foes: 0 }); parts.push({ type: "fight", w: 1.2, foes: op.perFight }); }
  parts.push({ type: "travel", w: 1, foes: 0 }, { type: "final", w: op.boss || op.harvest ? 1.6 : 0.6, foes: op.boss ? 1 : 0 }, { type: "return", w: 1.4, foes: 0 });
  const tot = parts.reduce((s, p) => s + p.w, 0); let acc = 0;
  return parts.map((p) => { const a = acc / tot; acc += p.w; return { type: p.type, foes: p.foes, a, b: acc / tot }; });
}
// ponto da rota: curva suave entre a vila e o destino
export function route(op: Op): { d: string; at: (t: number) => Pt } {
  const [x1, y1] = op.from, [x2, y2] = op.to, k = (rng(op.seed + 1)() - 0.5) * 0.7;
  const cx = (x1 + x2) / 2 - (y2 - y1) * k, cy = (y1 + y2) / 2 + (x2 - x1) * k;
  return { d: `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
    at: (t) => { const u = 1 - t; return [u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]; } };
}
export type Where = { pos: Pt; seg: Seg; phase: string; foes: number; total: number; foe: Foe | null; bossName?: string };
export function whereIs(op: Op, now: number): Where {
  const p = Math.min(1, Math.max(0, (now - op.start) / Math.max(1, op.end - op.start))), segs = timeline(op), r = route(op);
  const i = Math.max(0, segs.findIndex((s) => p < s.b)), seg = p >= 1 ? segs[segs.length - 1] : segs[i], f = (p - seg.a) / (seg.b - seg.a);
  const nT = segs.filter((s) => s.type === "travel").length, before = segs.slice(0, segs.indexOf(seg)).filter((s) => s.type === "travel").length;
  if (seg.type === "travel") return { pos: r.at((before + f) / nT), seg, phase: op.kind === "invasao" ? "marchando para a sua vila" : `a caminho de ${op.place}`, foes: 0, total: 0, foe: null };
  if (seg.type === "return") return { pos: r.at(1 - f), seg, phase: p >= 1 ? "de volta à vila" : "voltando para casa", foes: 0, total: 0, foe: null };
  if (seg.type === "final") return { pos: r.at(1), seg, phase: op.harvest ? "na colheita" : op.boss ? `enfrentando ${op.bossName ?? FOE[op.boss].name}` : `em ${op.place}`, foes: seg.foes, total: seg.foes, foe: op.boss, bossName: op.bossName };
  return { pos: r.at(before / nT), seg, phase: "em combate", foes: Math.max(1, seg.foes - Math.floor(f * (seg.foes + 0.4))), total: seg.foes, foe: op.foe };
}
// o que já aconteceu, em texto
export function events(op: Op, now: number): string[] {
  const p = (now - op.start) / Math.max(1, op.end - op.start), r = rng(op.seed * 7 + 3), out: string[] = [];
  if (op.kind === "invasao") return [`${op.count} ninja(s) saíram de ${op.title.replace("Inimigos de ", "")} em direção à sua vila.`];
  const pick = () => op.ninjas[Math.floor(r() * op.ninjas.length)]?.name ?? "A equipe";
  out.push(`${op.ninjas.map((n) => n.name).join(", ") || "A equipe"} ${op.ninjas.length === 1 ? "partiu" : "partiram"} para ${op.place}.`);
  for (const s of timeline(op)) {
    if (p < s.a) break;
    if (s.type === "fight" && op.foe) {
      out.push(`Emboscada! ${s.foes} ${s.foes > 1 ? "inimigos" : "inimigo"} no caminho (${FOE[op.foe].name}).`);
      for (let j = 0; j < s.foes; j++) { const n = pick(); if (p >= s.a + ((j + 1) / (s.foes + 0.4)) * (s.b - s.a)) out.push(`${n} derrotou um inimigo.`); }
    }
    if (s.type === "final") {
      if (op.boss) out.push(op.boss === "gato" ? "Tora foi avistado! A caçada começou." : `${op.bossName ?? "O chefe"} apareceu!`);
      else out.push(op.harvest ? "A equipe começou a colheita." : `Chegaram a ${op.place}.`);
    }
    if (s.type === "return") out.push("Hora de voltar para a vila.");
  }
  if (p >= 1 && op.done) out.push(op.ok ? "Objetivo cumprido!" : "Não saiu como planejado…");
  return out;
}
