"use client";
// Tabuleiro do mundo: o mapa com fichas de RPG de mesa. Arraste para mover, role ou use os botões para aproximar.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NinjaFace } from "./NinjaFace";
import { BASE, LANDMARKS, LANDS } from "@/lib/geo";
import { FOE, REL, route, whereIs, type Op, type OpNinja, type Pt, type VillageDot } from "@/lib/ops";
import { CrestMark, flagColor, npcFlag } from "./VillageCrest";
import { TIERS, type Clan, type Flag } from "@/lib/kv";
import { favoritos, useFoto } from "@/lib/fotos";
import { useGame } from "./Game";

const W = 1200, H = 706, R = H / W;
type View = { x: number; y: number; w: number };
const fit = (v: View): View => { const w = Math.min(W, Math.max(150, v.w)); return { w, x: Math.min(W - w, Math.max(0, v.x)), y: Math.min(H - w * R, Math.max(0, v.y)) }; };

function Token({ r, clan, country, x, y, rad, cls = "" }: { r: OpNinja; clan?: Clan | null; country: string; x: number; y: number; rad: number; cls?: string }) {
  const ring = TIERS[r.tier]?.color ?? (r.is_legend ? "#fbbf24" : "#fef3c7"), id = `tk${r.id}`, minha = useFoto(r.id), fav = favoritos(useGame().state).has(r.id);
  return (
    <g transform={`translate(${x},${y})`}><g className={cls}>
      <title>{r.name}</title>
      <ellipse cy={rad * 1.02} rx={rad * 0.95} ry={rad * 0.32} fill="#000" opacity=".35" />
      <circle cy={rad * 0.16} r={rad} fill="#44403c" />
      {fav && <circle r={rad * 1.2} fill="none" stroke="#fb7185" strokeWidth={rad * 0.2} />}
      <circle r={rad} fill={clan?.color ?? "#78716c"} stroke={ring} strokeWidth={rad * 0.17} />
      <clipPath id={id}><circle r={rad * 0.86} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {minha ? <image href={minha} x={-rad} y={-rad} width={rad * 2} height={rad * 2} preserveAspectRatio="xMidYMid slice" />
          : r.image ? <image href={r.image} x={-rad} y={-rad} width={rad * 2} height={rad * 2.7} preserveAspectRatio="xMidYMin slice" />
          : <svg x={-rad} y={-rad} width={rad * 2} height={rad * 2}><NinjaFace p={{ id: r.id, sex: r.sex, age: r.age, clan: clan?.name, kekkei: r.kekkei, role: r.role, rank: r.rank, is_kage: r.is_kage, country }} /></svg>}
      </g>
    </g></g>
  );
}
function Pawn({ x, y, rad, kanji, color, cls = "", title }: { x: number; y: number; rad: number; kanji: string; color: string; cls?: string; title?: string }) {
  return (
    <g transform={`translate(${x},${y})`}><g className={cls}>{title && <title>{title}</title>}
      <ellipse cy={rad * 1.02} rx={rad * 0.95} ry={rad * 0.32} fill="#000" opacity=".35" />
      <circle cy={rad * 0.16} r={rad} fill="#1c1917" /><circle r={rad} fill={color} stroke="#fecaca" strokeWidth={rad * 0.12} />
      <text textAnchor="middle" dominantBaseline="central" fontSize={rad * 1.15} fontWeight={900} fill="#fff" style={{ fontFamily: "serif" }}>{kanji}</text>
    </g></g>
  );
}

const FORM: Pt[] = [[0, 0.75], [-1.05, -0.1], [1.05, -0.1], [0, -0.95], [-2.1, 0.6], [2.1, 0.6], [-1.6, -1.2], [1.6, -1.2]];

export function WorldBoard({ ops, dots, sel, onOp, onVillage, clans, country, now }: {
  ops: Op[]; dots: VillageDot[]; sel: string | null; onOp: (k: string) => void; onVillage: (id: string) => void; clans: Clan[]; country: string; now: number;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, w: W });
  const ptr = useRef(new Map<number, { x: number; y: number }>());
  const [big, setBig] = useState(1); // fichas e rótulos crescem quando o mapa é desenhado pequeno (celular)
  useEffect(() => { const o = new ResizeObserver(([e]) => setBig(Math.min(1.7, Math.max(1, 640 / Math.max(1, e.contentRect.width))))); o.observe(ref.current!); return () => o.disconnect(); }, []);
  const moved = useRef(0), anim = useRef(0);
  const op = ops.find((o) => o.key === sel) ?? null;

  const zoomAt = useCallback((f: number, px = 0.5, py = 0.5) => setView((v) => { const w = Math.min(W, Math.max(150, v.w * f)); return fit({ w, x: v.x + (v.w - w) * px, y: v.y + (v.w - w) * R * py }); }), []);
  const glide = useCallback((to: View) => {
    cancelAnimationFrame(anim.current); const end = fit(to); let from: View | null = null; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 3); setView((v) => { from ??= v; return { x: from.x + (end.x - from.x) * e, y: from.y + (end.y - from.y) * e, w: from.w + (end.w - from.w) * e }; }); if (k < 1) anim.current = requestAnimationFrame(step); };
    anim.current = requestAnimationFrame(step);
  }, []);
  const focus = useCallback((o: Op) => {
    const xs = [o.from, ...(o.via ?? []), o.to], a = [Math.min(...xs.map((p) => p[0])), Math.min(...xs.map((p) => p[1]))], b = [Math.max(...xs.map((p) => p[0])), Math.max(...xs.map((p) => p[1]))], w = Math.max(230, Math.abs(a[0] - b[0]) * 1.7, (Math.abs(a[1] - b[1]) * 1.9) / R);
    glide({ w, x: (a[0] + b[0]) / 2 - w / 2, y: (a[1] + b[1]) / 2 - (w * R) / 2 });
  }, [glide]);
  const okey = op?.key;
  useEffect(() => { if (op) focus(op); return () => cancelAnimationFrame(anim.current); }, [okey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = ref.current!; const f = (e: WheelEvent) => { e.preventDefault(); const b = el.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : 0.87, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); };
    el.addEventListener("wheel", f, { passive: false }); return () => el.removeEventListener("wheel", f);
  }, [zoomAt]);

  const down = (e: React.PointerEvent) => { cancelAnimationFrame(anim.current); ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.current.size === 1) moved.current = 0; };
  const move = (e: React.PointerEvent) => {
    const p = ptr.current.get(e.pointerId); if (!p) return;
    const b = ref.current!.getBoundingClientRect(), dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (ptr.current.size === 2) {
      const o = [...ptr.current.entries()].find(([k]) => k !== e.pointerId)![1], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (d1 > 0) zoomAt(d0 / d1, ((e.clientX + o.x) / 2 - b.left) / b.width, ((e.clientY + o.y) / 2 - b.top) / b.height);
      moved.current = 99;
    } else {
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > 6) { try { ref.current!.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ } setView((v) => fit({ ...v, x: v.x - (dx / b.width) * v.w, y: v.y - (dy / b.width) * v.w })); }
    }
    ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => ptr.current.delete(e.pointerId);
  const tap = (f: () => void) => () => { if (moved.current <= 6) f(); };

  const u = Math.pow(view.w / W, 0.8) * big, rad = 15 * u;
  const clan = (id: number | null) => clans.find((c) => c.id === id) ?? null;
  // cada equipe leva o logo e a cor da vila dela; as vilas NPC usam a marca do nome
  const marcas = useMemo(() => new Map(dots.map((d) => [d.id, d.flag])), [dots]), minha = dots.find((d) => d.mine)?.flag;
  const marca = (o: Op): [Flag | undefined, string] => { const f = o.other ? (o.other.village_id ? marcas.get(o.other.village_id) ?? { id: o.other.village_id } : npcFlag(o.other.village)) : minha; return [f, f ? flagColor(f) : "#57534e"]; };
  const land = useMemo(() => (
    <g>
      <rect width={W} height={H} fill="#7da2c0" /><rect width={W} height={H} fill="url(#wb-waves)" />
      <g filter="url(#wb-shadow)">{BASE.map((d, i) => <path key={i} d={d} fill="#d9cda8" stroke="#6b5f45" strokeWidth="2" strokeLinejoin="round" />)}</g>
      {LANDS.map((l) => <g key={l.key}>{l.shapes.map((d, i) => <path key={i} d={d} fill={l.color} fillOpacity=".78" stroke="#5b4f3a" strokeWidth="1.6" strokeDasharray="6 3" strokeLinejoin="round" />)}
        <text x={l.label[0]} y={l.label[1]} textAnchor="middle" dominantBaseline="middle" fontSize={l.playable && !["chuva", "grama", "cachoeira", "ondas"].includes(l.key) ? 64 : 22} fontWeight={900} fill="#3f3322" opacity=".22" style={{ fontFamily: "serif" }}>{l.kanji}</text>
        <text x={l.label[0]} y={l.label[1] + (l.playable && !["chuva", "grama", "cachoeira", "ondas"].includes(l.key) ? 44 : 18)} textAnchor="middle" fontSize="11" fontWeight={700} fill="#3f3322" opacity=".6">{l.name}</text></g>)}
      <rect width={W} height={H} fill="url(#wb-hex)" />
      {LANDMARKS.map((m) => <text key={m.name} x={m.x} y={m.y} fontSize="9.5" textAnchor="middle" fill="#3f3322" opacity=".75">∴ {m.name}</text>)}
      <rect width={W} height={H} fill="url(#wb-vig)" />
    </g>), []);

  return (
    <div className="relative overflow-hidden rounded-xl border-[6px] border-[#5b3a1e] bg-[#7da2c0] shadow-[inset_0_0_0_2px_#c08a4a,0_10px_30px_rgba(0,0,0,.5)]">
      <svg ref={ref} viewBox={`${view.x} ${view.y} ${view.w} ${view.w * R}`} className="block h-auto w-full cursor-grab select-none active:cursor-grabbing" style={{ touchAction: "none", aspectRatio: `${W}/${H}` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <defs>
          <pattern id="wb-waves" width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0,10 q10,-6 20,0 t20,0" fill="none" stroke="#a6c3da" strokeWidth="1.1" /></pattern>
          <pattern id="wb-hex" width="42" height="24.25" patternUnits="userSpaceOnUse"><path d="M0,12.12 L7,0 L21,0 L28,12.12 L21,24.25 L7,24.25 Z M28,12.12 H42" fill="none" stroke="#2b2115" strokeWidth=".7" opacity=".2" /></pattern>
          <filter id="wb-shadow" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity=".4" /></filter>
          <radialGradient id="wb-vig" cx="50%" cy="50%" r="72%"><stop offset="60%" stopColor="#3b2a12" stopOpacity="0" /><stop offset="100%" stopColor="#3b2a12" stopOpacity=".38" /></radialGradient>
        </defs>
        {land}
        {ops.map((o) => { const on = o.key === sel, rt = route(o); return <g key={"r" + o.key} style={{ pointerEvents: "none" }}>
          <path d={rt.d} fill="none" stroke={o.kind === "invasao" || o.kind === "ataque" || o.kind === "emboscada" ? "#b91c1c" : o.other ? marca(o)[1] : on ? "#7c2d12" : marca(o)[1]} strokeWidth={(on ? 3.2 : 2) * u} strokeDasharray={o.other ? "3 5" : "8 4"} opacity={on ? 0.95 : o.other ? 0.35 : 0.45} className={on ? "kv-dash" : ""} />
          {!o.oneWay && <g transform={`translate(${o.to[0]},${o.to[1]}) scale(${u})`} opacity={on ? 1 : 0.6}><path d="M-6,-6 L6,6 M6,-6 L-6,6" stroke="#b91c1c" strokeWidth="3.5" strokeLinecap="round" />
            {on && <text y="18" textAnchor="middle" fontSize="11" fontWeight={700} fill="#450a0a" stroke="#f5e6c8" strokeWidth="3" paintOrder="stroke">{o.place}</text>}</g>}
        </g>; })}
        {dots.map((d) => (
          <g key={d.id} transform={`translate(${d.pos[0]},${d.pos[1]}) scale(${u})`} className={d.npc ? "" : "cursor-pointer"} onClick={d.npc ? undefined : tap(() => onVillage(d.id))} opacity={d.npc ? 0.9 : 1}>
            <title>{d.npc ? `${d.name} (vila NPC)` : `${d.name} · Kage ${d.kage}`}</title>
            <circle r="17" fill="transparent" />
            {d.mine && <circle r="17" fill="none" stroke="#facc15" strokeWidth="2.5" className="kv-pulse" />}
            <ellipse cy="10" rx="12" ry="3.5" fill="#000" opacity=".3" />
            <path d="M-10,9 V0 L0,-9 L10,0 V9 Z" fill={d.npc ? "#a16207" : d.mine ? "#dc2626" : d.ally ? "#2563eb" : d.enemy ? "#450a0a" : d.friend ? "#059669" : "#57534e"} stroke="#fff7e0" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M-13,1 L0,-11 L13,1" fill="none" stroke="#3f2a14" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><rect x="-3" y="2" width="6" height="7" fill="#fff7e0" />
            {d.flag && <><path d="M12,-8 V9" stroke="#3f2a14" strokeWidth="2" strokeLinecap="round" /><CrestMark flag={d.flag} x={17} y={-14} r={12.5} /></>}
            <text y="23" textAnchor="middle" fontSize="11" fontWeight={800} fill="#1c1917" stroke="#f5e6c8" strokeWidth="3.2" paintOrder="stroke">{d.name}</text>
          </g>))}
        {[...ops].sort((a, b) => Number(a.key === sel) - Number(b.key === sel)).map((o) => {
          const w = whereIs(o, now), on = o.key === sel, home = o.done || (w.seg.type === "return" && now >= o.end); if (home && !on) return null;
          const fight = w.foes > 0, hop = !fight && !home && w.seg.type !== "final" ? "kv-hop" : "";
          const roll = 1 + ((Math.floor(now / 2000) * 7 + o.seed * 3) % 20);
          return (
            <g key={o.key} className="cursor-pointer" opacity={sel && !on ? 0.8 : 1} onClick={tap(() => onOp(o.key))}
              style={{ transform: `translate(${w.pos[0]}px,${w.pos[1] - rad * 0.4}px)`, transition: "transform 1s linear" }}>
              <title>{`${o.title} — ${w.phase}`}</title>
              {o.kind !== "invasao" && <circle r={rad * 2.1} fill={marca(o)[1]} opacity={o.other ? 0.24 : 0.16} stroke={marca(o)[1]} strokeWidth={1.8 * u} />}
              {on && <circle r={rad * 2.5} fill="#fb923c" opacity=".16" stroke="#ea580c" strokeWidth={1.5 * u} strokeDasharray="4 3" />}
              {o.kind === "invasao" ? Array.from({ length: Math.min(4, o.count ?? 1) }, (_, i) => <Pawn key={i} x={FORM[i][0] * rad} y={FORM[i][1] * rad} rad={rad * 0.9} kanji="敵" color="#991b1b" cls="kv-hop" />)
                : <g transform={fight ? `translate(${-rad * 1.5},0)` : undefined}>
                  {(o.ninjas.length ? o.ninjas : []).slice(0, 8).map((n, i) => ({ n, i })).sort((a, b) => FORM[a.i][1] - FORM[b.i][1]).map(({ n, i }) => <Token key={n.id} r={n} clan={clan(n.clan_id)} country={o.country ?? country} x={FORM[i][0] * rad} y={FORM[i][1] * rad} rad={rad * 0.92} cls={fight ? "kv-clash" : hop} />)}
                  {!o.ninjas.length && (o.other?.npc ? [0, 1, 2].map((i) => <Pawn key={i} x={FORM[i][0] * rad} y={FORM[i][1] * rad} rad={rad * 0.85} kanji="商" color="#a16207" cls={fight ? "kv-clash" : hop} title={o.other!.village} />) : <Pawn x={0} y={0} rad={rad} kanji="忍" color="#c2410c" />)}
                </g>}
              {fight && w.foe && <g transform={`translate(${rad * 1.9},0)`}>
                {Array.from({ length: w.foes }, (_, i) => <Pawn key={i} x={FORM[i][0] * rad} y={FORM[i][1] * rad} rad={rad * (w.seg.type === "final" ? 1.45 : 0.92)} kanji={FOE[w.foe!].kanji} color={FOE[w.foe!].color} cls="kv-clash-r" title={w.bossName ?? FOE[w.foe!].name} />)}
              </g>}
              {o.kind !== "invasao" && marca(o)[0] && <CrestMark flag={marca(o)[0]!} x={-rad * 1.55} y={-rad * 1.55} r={rad * 0.62} />}
              {fight && <g className="kv-hit"><path d="M0,-9 L2.5,-2.5 L9,0 L2.5,2.5 L0,9 L-2.5,2.5 L-9,0 L-2.5,-2.5 Z" transform={`translate(${rad * 0.3},0) scale(${u * 1.5})`} fill="#fde047" stroke="#b45309" strokeWidth="1" /></g>}
              {fight && on && <g transform={`translate(${rad * 0.3},${-rad * 2.6}) scale(${u})`}><path d="M0,-13 L11,-6.5 V6.5 L0,13 L-11,6.5 V-6.5 Z" fill="#7f1d1d" stroke="#fde68a" strokeWidth="1.8" /><text textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight={900} fill="#fde68a">{roll}</text></g>}
            </g>);
        })}
      </svg>
      <div className="absolute right-2 top-2 flex flex-col gap-1">
        {[["+", () => zoomAt(0.7), "Aproximar"], ["−", () => zoomAt(1.4), "Afastar"], ["⤢", () => glide({ x: 0, y: 0, w: W }), "Ver o mundo todo"]].map(([l, f, t]) => (
          <button key={l as string} title={t as string} aria-label={t as string} onClick={f as () => void} className="grid h-9 w-9 place-items-center rounded-lg border border-[#c08a4a] bg-[#3b2612]/90 text-lg font-bold text-amber-100 hover:bg-[#5b3a1e]">{l as string}</button>))}
        {op && <button title="Focar na equipe" aria-label="Focar na equipe" onClick={() => focus(op)} className="grid h-9 w-9 place-items-center rounded-lg border border-[#c08a4a] bg-[#3b2612]/90 text-amber-100 hover:bg-[#5b3a1e]">◎</button>}
      </div>
    </div>
  );
}
