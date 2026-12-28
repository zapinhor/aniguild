"use client";
// A vila desenhada: a Torre do Kage no centro e em volta tudo o que já foi construído, em obra ou que ainda pode surgir.
import Link from "next/link";
import { memo, useMemo, useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { HospitalPanel } from "./Hospital";
import { NinjaFace } from "./NinjaFace";
import { Avatar, Coracao, Modal, Rosto } from "./ui";
import { favPrimeiro, favoritos } from "@/lib/fotos";
import { workLevel } from "@/lib/work";
import { liveMood, thoughtNow } from "@/lib/mood";
import { CASA, NICHO, PREDIO, VILA } from "@/lib/vila";
import { BUILD_DESC, BUILD_LABEL, JOB_LABEL, KAGE_TITLES, age, facultyIds, fmt, rankName, roomOf, until, type GameState, type Resident } from "@/lib/kv";
import { CenaVila, PEDRA, Raposa, useEsculpido } from "./Cosmeticos";
import type { Rosto5 } from "@/lib/passe";

const W = 1000, H = 610;
export const LAND: Record<string, { g: [string, string]; hill: string; far: string; tree: string; accent: string }> = {
  fogo: { g: ["#4d7c3f", "#35592f"], hill: "#8a6a4a", far: "#5d7f56", tree: "#2f6b3c", accent: "#dc2626" },
  vento: { g: ["#c9a463", "#a37b41"], hill: "#b98a50", far: "#d2b27c", tree: "#7b8b3e", accent: "#0d9488" },
  agua: { g: ["#4b8074", "#325c58"], hill: "#5d7480", far: "#7e98a4", tree: "#2c6a63", accent: "#2563eb" },
  terra: { g: ["#8a7a4c", "#645533"], hill: "#7a5f45", far: "#97805e", tree: "#5a6b35", accent: "#65a30d" },
  raio: { g: ["#5e7d68", "#42594d"], hill: "#6b6f86", far: "#9aa0b8", tree: "#3d6655", accent: "#ca8a04" },
};
const depth = (y: number) => 0.62 + ((y - 270) / 290) * 0.52;
const hash = (n: number) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };

// terrenos das casas: espalhados em volta da torre, longe das construções, da praça e do rio, dos mais centrais para os mais distantes
const RIO: [number, number][] = [[0, 375], [80, 378], [140, 390], [180, 420], [170, 455], [195, 490], [190, 540], [230, 610]];
const noRio = (x: number, y: number) => RIO.slice(1).some(([c, d], i) => { const [a, b] = RIO[i], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)) < 30; });
const LOTS: [number, number][] = (() => {
  const out: [number, number][] = [], taken = Object.entries(PREDIO).map(([k, p]) => [p.x, p.y, k === "torre" ? 88 : k === "fazenda" ? 74 : 56] as const);
  for (let i = 1; i < 9000 && out.length < 60; i++) {
    const x = 40 + hash(i) * 920, y = 282 + hash(i + 7777) * 258;
    if (((x - 500) / 480) ** 2 + ((y - 400) / 150) ** 2 > 1 || (Math.abs(x - 500) < 44 && y > 360) || ((x - 500) / 140) ** 2 + ((y - 368) / 46) ** 2 < 1 || noRio(x, y)) continue;
    if (taken.some(([a, b, r]) => Math.hypot(x - a, (y - b) * 1.7) < r) || out.some(([a, b]) => Math.hypot(x - a, (y - b) * 1.9) < 42)) continue;
    out.push([x, y]);
  }
  return out.sort((a, b) => Math.hypot(a[0] - 500, (a[1] - 400) * 1.8) - Math.hypot(b[0] - 500, (b[1] - 400) * 1.8));
})();
// o prédio cresce com o nível, até o 6
const cresce = (k: string, lv: number) => { const t = (Math.min(Math.max(lv, 1), 6) - 1) / 5; return k === "torre" ? 0.74 + 0.26 * t : 0.86 + 0.18 * t; };

const Scaffold = ({ w = 40, h = 34 }: { w?: number; h?: number }) => <g className="kv-work"><path d={`M${-w / 2} 0 V${-h} M0 0 V${-h - 4} M${w / 2} 0 V${-h} M${-w / 2 - 3} ${-h * 0.35} H${w / 2 + 3} M${-w / 2 - 3} ${-h * 0.75} H${w / 2 + 3} M${-w / 2} ${-h * 0.35} L0 ${-h * 0.75} L${w / 2} ${-h * 0.35}`} stroke="#3b2415" strokeWidth="5" fill="none" /><path d={`M${-w / 2} 0 V${-h} M0 0 V${-h - 4} M${w / 2} 0 V${-h} M${-w / 2 - 3} ${-h * 0.35} H${w / 2 + 3} M${-w / 2 - 3} ${-h * 0.75} H${w / 2 + 3} M${-w / 2} ${-h * 0.35} L0 ${-h * 0.75} L${w / 2} ${-h * 0.35}`} stroke="#d6a75c" strokeWidth="2.6" fill="none" /><g className="kv-hammer" style={{ transformOrigin: "0 -6px" }}><path d="M0 -6 L13 -19" stroke="#78350f" strokeWidth="2.6" /><rect x="9" y="-26" width="11" height="7" fill="#a8a29e" stroke="#3b2415" transform="rotate(45 14 -22)" /></g></g>;

const NA_PEDRA = [1, 2, 0, 3];   // quem fundou fica no nicho grande da esquerda
export function Esculpido({ d, x, f, mat, i }: { d: string; x: number; f: Rosto5; mat: string; i: number }) {
  const u = useEsculpido(f.l, mat), [a, m, c] = PEDRA[mat] ?? PEDRA.pedra, id = `vs-rosto-${mat}-${i}`, base = i === 1 || i === 2 ? 238 : 260, z = i === 1 || i === 2 ? 150 : 122;
  return <g data-esculpido={mat} data-clica><title>{f.n}</title><defs><clipPath id={id}><path d={d} /></clipPath><linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={m} /></linearGradient>
    <filter id={`${id}-p`} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values=".33 .5 .17 0 0 .33 .5 .17 0 0 .33 .5 .17 0 0 0 0 0 1 0" /><feComponentTransfer>{([1, 3, 5] as const).map((p, k) => { const v = [a, m, c].map((h) => (parseInt(h.slice(p, p + 2), 16) / 255).toFixed(3)).join(" "); return k === 0 ? <feFuncR key={k} type="table" tableValues={v} /> : k === 1 ? <feFuncG key={k} type="table" tableValues={v} /> : <feFuncB key={k} type="table" tableValues={v} />; })}</feComponentTransfer></filter></defs>
    <path d={d} fill={`url(#${id}-f)`} />
    <g clipPath={`url(#${id})`}>{f.l ? u && <image href={u} x={x - z * 0.49} y={base - z * 0.985} width={z} height={z} /> : f.i ? <image href={f.i} x={x - 44} y={base - 130} width="88" height="132" preserveAspectRatio="xMidYMin slice" filter={`url(#${id}-p)`} /> : <svg x={x - z * 0.4} y={base - z * 0.8} width={z * 0.8} height={z * 0.8} filter={`url(#${id}-p)`}><NinjaFace p={{ id: f.id, sex: f.s, age: 35 }} /></svg>}</g>
    <path d={d} fill="none" stroke="#2a1a18" strokeWidth="2.200" /><path d={d} fill="none" stroke={c} strokeOpacity=".45" strokeWidth=".9" transform="translate(.9 1.200)" /></g>;
}

type Sel = { kind: "b"; k: string } | { kind: "r"; id: number };
const Scene = memo(function Scene({ s, hour, xmas, pick }: { s: GameState; hour: number; xmas: boolean; pick: (x: Sel) => void }) {
  const c = s.village.country, night = hour >= 19 || hour < 5, snow = xmas && c !== "vento";
  const lv = (k: string) => s.buildings[k]?.level ?? 0, making = (k: string) => !!s.buildings[k]?.building_until;
  const houses = Math.min(lv("casa"), LOTS.length), wall = lv("muralha"), lit = Math.min(4, Math.max(0, lv("torre") - 1));
  const rostos: Rosto5[] = []; if (s.village.cos?.mo) (s.village.monte ?? []).slice(0, 4).forEach((f, i) => { rostos[NA_PEDRA[i]] = f; });
  const base = snow ? "base-neve" : ["vento", "agua", "terra", "raio"].includes(c) ? `base-${c}` : "base";
  const art = (n: string) => `${VILA}${snow && n !== "fazenda" && n !== "campo_treino" ? "neve/" : ""}${n}.webp`;
  const press = (k: string) => ({ "data-build": k, className: "kv-bld", onClick: () => pick({ kind: "b", k }) });
  const items: { y: number; el: React.ReactNode }[] = [], glow: [number, number, number][] = [], selos: [number, number, number][] = [];
  for (const [k, p] of Object.entries(PREDIO)) {
    if (!lv(k) && !making(k)) continue;
    const z = cresce(k, lv(k)), [hx, hy, hw, hh] = p.hit;
    if (lv(k)) glow.push([p.x, p.y - 14, k === "torre" ? 80 : 34]);
    items.push({ y: p.y, el: <g key={k} {...press(k)} role="button" aria-label={BUILD_LABEL[k]} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && pick({ kind: "b", k })} transform={`translate(${p.x} ${p.y})`}>
      <g transform={`scale(${z})`}><rect x={hx} y={hy} width={hw} height={hh} fill="transparent" />
        {lv(k) > 0 && <image href={art(k)} x={-p.ax * p.e} y={-p.ay * p.e} width={p.w * p.e} height={p.h * p.e} pointerEvents="none" />}</g>
      {making(k) && <Scaffold w={k === "torre" ? 96 : Math.min(66, hw * 0.7)} h={lv(k) ? 40 : 30} />}</g> });
    if (lv(k)) selos.push([p.x + (k === "torre" ? 44 : hw * 0.36 * z), p.y + (k === "torre" ? 6 : 8), lv(k)]);
  }
  for (let i = 0; i < houses + (making("casa") && houses < LOTS.length ? 1 : 0); i++) {
    const [x, y] = LOTS[i], n = (i * 5) % 6, [w, h, ax, ay] = CASA[n], z = depth(y) * 0.24;
    if (i < houses && i % 2 === 0) glow.push([x, y - 8, 20]);
    items.push({ y, el: <g key={`h${i}`} {...press("casa")} transform={`translate(${x} ${y})`}>{i < houses ? <><rect x={-24} y={-40} width={48} height={44} fill="transparent" /><image href={art(`casa_${n + 1}`)} x={-ax * z} y={-ay * z} width={w * z} height={h * z} pointerEvents="none" /></> : <Scaffold w={34} h={26} />}</g> });
  }
  if (xmas) items.push({ y: 420, el: <g key="natal" transform="translate(424 424)"><rect x="-3" y="-8" width="6" height="8" fill="#5b3a1e" stroke="#2a1a18" /><path d="M0 -32 L23 -7 H-23Z M0 -46 L18 -22 H-18Z M0 -58 L13 -38 H-13Z" fill="#1f6b3a" stroke="#1d1a2b" strokeWidth="1.6" strokeLinejoin="round" />{[[-7, -40], [6, -41], [-10, -25], [2, -28], [11, -24], [-15, -10], [-3, -13], [8, -10], [17, -9]].map(([a, b], i) => <circle key={i} className="kv-pulse" style={{ animationDelay: `${i * 0.23}s` }} cx={a} cy={b} r="2.3" fill={["#fde047", "#ef4444", "#38bdf8"][i % 3]} />)}<path d="M0 -67 l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z" fill="#fde047" stroke="#1d1a2b" strokeWidth=".8" /></g> });
  items.sort((a, b) => a.y - b.y);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full min-w-[680px] select-none" style={{ background: "linear-gradient(#5b5a9a, #e79a6a 42%, #7f9440 43%)" }} role="group" aria-label={`Desenho da vila ${s.village.name}`}>
      <defs>
        <radialGradient id="vs-luz"><stop offset="0" stopColor="#ffc861" stopOpacity=".75" /><stop offset="1" stopColor="#ff9d3c" stopOpacity="0" /></radialGradient>
        <clipPath id="vs-portao"><rect x="372" y="440" width="256" height="170" /></clipPath><clipPath id="vs-muro"><path d="M0 440 H396 V610 H0Z M604 440 H1000 V610 H604Z" /></clipPath>
      </defs>
      <image href={`${VILA}${base}.webp`} width={W} height={H} preserveAspectRatio="none" />
      {/* monte das lanternas: uma acende a cada patente da vila */}
      {NICHO.map(([d, x, y], i) => rostos[i] ? null : i < lit ? i === 3 && <g key={i}><path d={d} fill="#f2a65a" opacity=".38" /><circle cx={x} cy={y} r="8.5" fill="#ffe9a8" /><path d={`M${x} ${y - 7} q6 7 0 14 q-6 -7 0 -14Z`} fill="#f0642d" /><circle cx={x} cy={y} r="34" fill="url(#vs-luz)" /></g> : i < 3 && <g key={i}><path d={d} fill="#3a2f4c" opacity=".62" /><circle cx={x} cy={y} r="9" fill="#4a4052" /></g>)}
      {s.village.cos?.ce === "raposa" && <g transform="translate(500 122)" pointerEvents="none"><Raposa /></g>}
      {/* monumento: os Kages da vila esculpidos nos nichos, quem fundou primeiro */}
      {NICHO.map(([d, x], i) => rostos[i] && <Esculpido key={`k${i}`} d={d} x={x} f={rostos[i]} mat={s.village.cos!.mo!} i={i} />)}
      {items.map((x) => x.el)}
      {/* nível de cada prédio, sempre à vista */}
      <g pointerEvents="none">{selos.map(([x, y, n], i) => <g key={i} transform={`translate(${x} ${y})`}><circle r="7.5" fill="#1c1210" stroke="#e8b04a" strokeWidth="1.6" /><text y="3.4" fontSize="9.5" fontWeight="800" textAnchor="middle" fill="#fde9c0">{n}</text></g>)}</g>
      {/* muralha (sobe com o nível) e portão */}
      {wall > 0 && <g {...press("muralha")} clipPath="url(#vs-muro)"><image href={art("muralha")} y={Math.max(0, 6 - wall) * 7} width={W} height={H} preserveAspectRatio="none" pointerEvents="none" /><path d={`M0 ${505 + (6 - Math.min(6, wall)) * 7} Q200 548 396 548 V610 H0Z M1000 ${505 + (6 - Math.min(6, wall)) * 7} Q800 548 604 548 V610 H1000Z`} fill="transparent" /></g>}
      {making("muralha") && [150, 850].map((x) => <g key={x} transform={`translate(${x} 604)`}><Scaffold w={70} h={40} /></g>)}
      <g clipPath="url(#vs-portao)" pointerEvents="none"><image href={art("muralha")} width={W} height={H} preserveAspectRatio="none" clipPath={wall ? undefined : "url(#vs-portao)"} /></g>
      {night && <g pointerEvents="none"><rect width={W} height={H} fill="#4a58a8" opacity=".82" style={{ mixBlendMode: "multiply" }} />{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={hash(i) * W} cy={hash(i + 40) * 120} r={0.6 + hash(i + 9)} fill="#fff" opacity=".8" />)}<circle cx="905" cy="62" r="24" fill="#fef6d0" /><circle cx="905" cy="62" r="60" fill="#fef6d0" opacity=".12" />
        <g style={{ mixBlendMode: "screen" }}>{[...glow, [384, 552, 26], [616, 552, 26]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="url(#vs-luz)" />)}</g></g>}
      {snow && <g pointerEvents="none">{Array.from({ length: 40 }, (_, i) => <circle key={i} className="kv-snow" cx={hash(i + 200) * W} cy={-10} r={1.4 + hash(i + 5) * 1.8} fill="#fff" opacity=".85" style={{ animationDelay: `${-hash(i + 77) * 14}s`, animationDuration: `${9 + hash(i + 31) * 8}s` }} />)}</g>}
    </svg>
  );
});

// quem está em cada construção agora e o que ela está fazendo
const WORKERS: Record<string, string> = { fazenda: "agricultor", serraria: "lenhador", pedreira: "mineiro", ferraria: "ferreiro", mercado: "comerciante", delegacia: "policial" };
type Who = { r: Resident; note: string };
function inside(b: string, s: GameState, now: number): { title?: string; who: Who[]; empty?: string; facts: string[] } {
  const home = s.residents.filter((r) => r.status === "morador"), t = (x?: string | null) => (x ? new Date(x).getTime() : 0), j = WORKERS[b];
  if (j) return { title: `Trabalhando aqui`, who: home.filter((r) => r.job === j || (b === "delegacia" && r.job === "escolta")).map((r) => ({ r, note: t(r.injured_until) > now ? "ferido" : r.job === "escolta" && t(r.busy_until) > now ? `na estrada, volta em ${until(r.busy_until!, now)}` : `${JOB_LABEL[r.job!]} nível ${workLevel(r, r.job!)}` })), empty: `Nenhum ${JOB_LABEL[j].toLowerCase()} na vila.`, facts: b === "delegacia" ? ["Defesa: cada policial soma força à vila", "Guardas de escolta ficam de prontidão para proteger cargas (aba Reserva natural)"] : [] };
  const happy = Math.round(home.reduce((a, r) => a + r.happiness, 0) / Math.max(1, home.length)), out = (x: { done: boolean }[]) => x.filter((m) => !m.done).length;
  switch (b) {
    case "academia": { const f = facultyIds(s.village), st = home.filter((r) => r.role === "ninja" && r.rank < 0); return { title: "Na academia", who: [...home.filter((r) => f.includes(r.id)).map((r) => ({ r, note: r.id === s.village.director_id ? "Direção" : "Professor(a)" })), ...st.map((r) => ({ r, note: `Estudante · ${r.prep ?? 0}%` }))], empty: "Sem professores nem estudantes.", facts: [] }; }
    case "campo_treino": case "fonte_termal": return { title: "Descansando", who: home.filter((r) => t(r.rest_until) > now && t(r.busy_until) < now).map((r) => ({ r, note: `pronto em ${until(r.rest_until!, now)}` })), empty: "Ninguém cansado agora.", facts: [] };
    case "muralha": return { title: "Escalados na defesa", who: home.filter((r) => r.defender).map((r) => ({ r, note: `poder ${r.power}` })), empty: "Ninguém escalado na defesa.", facts: [] };
    case "torre": return { title: "No comando", who: home.filter((r) => r.is_kage).map((r) => ({ r, note: t(r.busy_until) > now ? "em treino ou batalha" : "Kage no gabinete" })), empty: "A vila está sem Kage.", facts: [`${out(s.missions)} missões e ${out(s.expeditions)} expedições em andamento`] };
    case "torre_vigia": { const ids = new Set(s.expeditions.filter((e) => !e.done).flatMap((e) => e.ninja_ids)); return { title: "Em expedição", who: home.filter((r) => ids.has(r.id)).map((r) => ({ r, note: `volta em ${until(r.busy_until, now)}` })), empty: "Nenhuma expedição em andamento.", facts: [] }; }
    case "biblioteca": case "dojo": { const ids = new Set(s.missions.filter((e) => !e.done).flatMap((e) => e.ninja_ids)); return { title: "Em missão", who: home.filter((r) => ids.has(r.id)).map((r) => ({ r, note: `${rankName(r.rank)} · volta em ${until(r.busy_until, now)}` })), empty: "Nenhuma missão em andamento.", facts: [] }; }
    case "casa": { const room = roomOf(s); return { who: [], facts: [`${home.length} moradores`, room > 0 ? `${room} vagas livres` : "vila cheia: construa mais casas"] }; }
    case "templo": case "casa_cha": return { who: [], facts: [`Felicidade média: ${happy}%`] };
    case "banco": return { who: [], facts: [`Tesouro: ${fmt(s.village.ryo)} ryō`, `Imposto: ${s.village.tax}%`] };
    case "celeiro": return { who: [], facts: [`Estoque: ${fmt(s.village.food)} de comida`] };
    default: return { who: [], facts: [] };
  }
}

// moradores passeando: cada um vai e volta por um trecho da rua
const WALK: [number, number, number, number][] = [[44, 74, 56, 74], [30, 67, 45, 70], [56, 70, 72, 66], [50, 88, 50, 64], [22, 72, 36, 78], [64, 78, 78, 74], [38, 58, 30, 63], [60, 59, 70, 62], [46, 80, 34, 84], [55, 84, 66, 87]];
export function VillageScene() {
  const { state } = useGame();
  const now = useNow(), s = state!;
  const [sel, setSel] = useState<Sel | null>(null);
  const d = new Date(now), hour = d.getHours(), xmas = d.getMonth() === 11 && d.getDate() >= 10 || d.getMonth() === 0 && d.getDate() <= 6;
  const slot = Math.floor(now / 600000), favs = favoritos(s);
  const people = useMemo(() => { const home = s.residents.filter((r) => r.status === "morador" && !(r.busy_until && new Date(r.busy_until).getTime() > Date.now()) && age(r) >= 3); return favPrimeiro([...home].sort((a, b) => hash(a.id + slot * 7) - hash(b.id + slot * 7)), favs).slice(0, Math.min(WALK.length, 3 + Math.floor(home.length / 8))); }, [s.residents, slot, favs]);
  const b = sel?.kind === "b" ? sel.k : null, r: Resident | null = sel?.kind === "r" ? s.residents.find((x) => x.id === sel.id) ?? null : null;
  const lvl = b ? s.buildings[b]?.level ?? 0 : 0, end = b ? s.buildings[b]?.building_until ?? null : null;
  const inn = b && lvl ? inside(b, s, now) : null;
  const works = Object.entries(s.buildings).filter(([, x]) => x.building_until);
  return (
    <section className="panel overflow-hidden p-0" data-tut="vila-visual">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm"><h2 className="font-bold">{s.village.name}</h2><span className="text-xs text-stone-400">{KAGE_TITLES[s.buildings.torre?.level ?? 1]} · {s.buildings.casa?.level ?? 0} casas · {Object.values(s.buildings).filter((x) => x.level > 0).length} tipos de construção</span>
        {works.length > 0 ? <span className="ml-auto text-xs text-amber-300">{works.length} em obra</span> : <Link href="/construcoes/" className="ml-auto text-xs text-red-400 hover:underline">construir algo novo →</Link>}</div>
      <div className="relative">
        <div className="overflow-x-auto [scrollbar-width:thin]" ref={(el) => { if (el && !el.dataset.ok) { el.dataset.ok = "1"; el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; } }}>
          <div className="relative min-w-[680px]">
            <Scene s={s} hour={hour} xmas={xmas} pick={setSel} /><CenaVila k={s.village.cos?.ce === "raposa" ? null : s.village.cos?.ce} />
            {people.map((p, i) => { const [x1, y1, x2, y2] = WALK[i]; return (
              <button key={p.id} aria-label={p.name} onClick={() => setSel({ kind: "r", id: p.id })} className="kv-walk absolute h-6 w-6 md:h-8 md:w-8" style={{ "--x1": `${x1}%`, "--y1": `${y1}%`, "--x2": `${x2}%`, "--y2": `${y2}%`, animationDuration: `${15 + (p.id % 9)}s`, animationDelay: `${-(p.id % 13)}s` } as React.CSSProperties}>
                <span className={`kv-hop block h-full w-full overflow-hidden rounded-full border-2 bg-stone-200 shadow-md ${favs.has(p.id) ? "border-rose-400" : p.is_kage ? "border-amber-400" : p.role === "ninja" ? "border-orange-700" : "border-stone-600"}`}><Rosto r={{ ...p, age: age(p) }} clan={s.clans.find((c) => c.id === p.clan_id)} /></span>{favs.has(p.id) && <Coracao size={15} className="absolute -left-1.5 -top-1.5" />}
              </button>); })}
          </div>
        </div>
        {sel && (b && !(b === "hospital" && lvl) || r) && (
          <div className="kv-pop absolute inset-x-2 bottom-2 rounded-xl border border-stone-700 bg-stone-950/95 p-3 text-sm shadow-xl sm:left-3 sm:right-auto sm:w-80">
            <button aria-label="Fechar" onClick={() => setSel(null)} className="absolute right-2 top-1.5 px-1 text-stone-500 hover:text-stone-200">✕</button>
            {b && <><b>{BUILD_LABEL[b]}</b> <span className="text-xs text-stone-400">{b === "casa" ? `${lvl} casa${lvl === 1 ? "" : "s"}` : lvl ? `nível ${lvl}` : "em construção"}</span><p className="mt-1 text-xs text-stone-300">{BUILD_DESC[b]}</p>
              {end && <p className="mt-1 flex items-center gap-1 text-xs text-amber-300"><Icon name="clock" size={13} />Obra termina em {until(end, now)}</p>}
              {inn && inn.facts.length > 0 && <p className="mt-1.5 text-xs text-stone-200">{inn.facts.join(" · ")}</p>}
              {inn?.title && <div className="mt-2 border-t border-stone-800 pt-2"><div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">{inn.title} ({inn.who.length})</div>
                {inn.who.length === 0 ? <p className="text-xs text-stone-500">{inn.empty}</p> : <div className="max-h-36 space-y-1 overflow-y-auto">{inn.who.map(({ r: p, note }) => <button key={p.id} onClick={() => setSel({ kind: "r", id: p.id })} className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left text-xs hover:bg-stone-800"><Avatar r={p} clan={s.clans.find((c) => c.id === p.clan_id)} size={24} /><b className="min-w-0 flex-1 truncate">{p.name}</b><span className="shrink-0 text-stone-400">{note}</span></button>)}</div>}</div>}
              <Link href={b === "academia" ? "/academia/" : b === "mercado" ? "/mercado/" : "/construcoes/"} className="mt-2 inline-block text-xs text-red-400 hover:underline">{b === "academia" ? "Ir para a Academia →" : b === "mercado" ? "Ir para o Mercado →" : "Ver em Construções →"}</Link></>}
            {r && <><b>{r.name}</b> <span className="text-xs text-stone-400">{Math.floor(age(r))} anos</span><p className="mt-1 text-xs italic text-stone-200">“{thoughtNow(r, s, liveMood(s, now).happy.get(r.id) ?? 50, now)}”</p></>}
          </div>)}
      </div>
      <Modal open={b === "hospital" && lvl > 0} wide onClose={() => setSel(null)} title={`Hospital · nível ${lvl}`}><HospitalPanel /></Modal>
    </section>
  );
}
