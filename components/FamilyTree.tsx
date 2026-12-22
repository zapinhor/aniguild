"use client";
// Árvore genealógica: ancestrais em cima, irmãos ao lado, cônjuge junto e descendentes embaixo.
import { useEffect, useMemo, useRef, useState } from "react";
import { rpc } from "@/lib/supabase";
import type { Clan } from "@/lib/kv";
import { useRpc } from "./useRpc";
import { Avatar } from "./ui";

type P = { id: number; name: string; sex: "M" | "F"; status: string; clan_id: number | null; image: string | null; tier: number; age: number; rank: number; role: "civil" | "ninja"; is_kage: boolean; kekkei: string | null; purity?: number | null; sage: number; father_id: number | null; mother_id: number | null; spouse_id: number | null; generation: number; here: boolean };
type Spot = { p: P; x: number; y: number };
const W = 96, H = 132, TOP = 26;   // largura e altura de cada lugar; TOP = meio do retrato

function layout(all: P[], focus: number) {
  const by = new Map(all.map((p) => [p.id, p])), spots = new Map<number, Spot>(), lines: string[] = [], put = (p: P, x: number, y: number) => { if (!spots.has(p.id)) spots.set(p.id, { p, x, y }); };
  const kids = (id: number) => all.filter((k) => k.father_id === id || k.mother_id === id);
  const mateOf = (id: number) => { const p = by.get(id)!, k = kids(id)[0], other = k ? (k.father_id === id ? k.mother_id : k.father_id) : null; return by.get(p.spouse_id ?? other ?? -1) ?? null; };
  const wDown = (id: number, d: number): number => Math.max(mateOf(id) ? 2 : 1, d < 3 ? kids(id).reduce((a, k) => a + wDown(k.id, d + 1), 0) : 0);
  const down = (id: number, left: number, d: number) => {
    const p = by.get(id)!, mate = mateOf(id), w = wDown(id, d), mid = left + w / 2, x = mate ? mid - 0.5 : mid; put(p, x, d);
    if (mate) { put(mate, mid + 0.5, d); lines.push(`M${x * W} ${d * H + TOP} H${(mid + 0.5) * W}`); }
    if (d >= 3) return; const ks = kids(id); let l = left + (w - ks.reduce((a, k) => a + wDown(k.id, d + 1), 0)) / 2;
    ks.forEach((k) => { const kw = wDown(k.id, d + 1), kx = l + kw / 2 - (mateOf(k.id) ? 0.5 : 0); lines.push(`M${mid * W} ${d * H + (mate ? TOP : 88)} V${d * H + 112} H${kx * W} V${(d + 1) * H - 4}`); down(k.id, l, d + 1); l += kw; });
  };
  const wUp = (id: number, d: number): number => { const p = by.get(id)!, ps = [p.father_id, p.mother_id].filter((z) => z && by.has(z)) as number[]; return d >= 3 ? 1 : Math.max(1, ps.reduce((a, z) => a + wUp(z, d + 1), 0)); };
  const up = (id: number, cx: number, d: number) => {
    const p = by.get(id)!, ps = [p.father_id, p.mother_id].filter((z) => z && by.has(z)) as number[]; if (!ps.length || d >= 3) return;
    const ws = ps.map((z) => wUp(z, d + 1)); let l = cx - ws.reduce((a, b) => a + b, 0) / 2; const xs = ps.map((_, i) => { const x = l + ws[i] / 2; l += ws[i]; return x; }), y = -(d + 1);
    ps.forEach((z, i) => put(by.get(z)!, xs[i], y)); if (xs.length > 1) lines.push(`M${xs[0] * W} ${y * H + TOP} H${xs[1] * W}`);
    const mid = xs.reduce((a, b) => a + b, 0) / xs.length; lines.push(`M${mid * W} ${y * H + (xs.length > 1 ? TOP : 88)} V${y * H + 112} H${cx * W} V${-d * H - 4}`);
    if (d === 0) all.filter((s) => s.id !== id && ((p.father_id && s.father_id === p.father_id) || (p.mother_id && s.mother_id === p.mother_id))).forEach((s, i) => { const sx = cx - 1 - i; put(s, sx, 0); lines.push(`M${mid * W} ${y * H + 112} H${sx * W} V-4`); });
    ps.forEach((z, i) => up(z, xs[i], d + 1));
  };
  if (!by.has(focus)) return null;
  down(focus, 0, 0); up(focus, spots.get(focus)!.x, 0);
  const list = [...spots.values()], x0 = Math.min(...list.map((s) => s.x)) - 0.5, y0 = Math.min(...list.map((s) => s.y)), x1 = Math.max(...list.map((s) => s.x)) + 0.5, y1 = Math.max(...list.map((s) => s.y));
  return { list, lines, x0, y0, w: (x1 - x0) * W, h: (y1 - y0 + 1) * H, rows: Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i) };
}
const ROW: Record<string, string> = { "-3": "Bisavós", "-2": "Avós", "-1": "Pais", "0": "Irmãos e cônjuge", "1": "Filhos", "2": "Netos", "3": "Bisnetos" };

export function FamilyTree({ id, clan, onOpen }: { id: number; clan: (id: number | null) => Clan | null; onOpen: (id: number) => void }) {
  const [all, setAll] = useState<P[] | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { let on = true; setAll(null); rpc<P[]>("kv_family", { p_id: id }).then((r) => on && setAll(r ?? [])).catch(() => on && setAll([])); return () => { on = false; }; }, [id]);
  const t = useMemo(() => (all ? layout(all, id) : null), [all, id]);
  useEffect(() => { const b = box.current, me = t?.list.find((s) => s.p.id === id); if (b && t && me) b.scrollLeft = (me.x - t.x0) * W - b.clientWidth / 2; }, [t, id]);
  const canon = <CanonFamily id={id} onOpen={onOpen} />;
  if (!all) return <p className="py-6 text-center text-sm text-stone-500">Desenhando a árvore…</p>;
  if (!t) return <p className="text-sm text-stone-500">Não deu para carregar a família.</p>;
  return (
    <div>
      <p className="mb-2 text-xs text-stone-500">Toque em alguém para ver a ficha e a árvore a partir dessa pessoa. {t.list.length > 1 ? `${t.list.length - 1} ${t.list.length === 2 ? "parente conhecido" : "parentes conhecidos"}.` : ""}</p>
      <div ref={box} className="overflow-x-auto rounded-xl border border-[#4a3520] p-4" style={{ background: "radial-gradient(circle at 50% 0%, #2a2016, #0f0b08 75%)" }}>
        <div className="relative mx-auto" style={{ width: t.w, height: t.h }}>
          <svg className="absolute inset-0 overflow-visible" width={t.w} height={t.h}><g transform={`translate(${-t.x0 * W} ${-t.y0 * H})`} fill="none" stroke="#b08d57" strokeWidth="2.5" strokeLinejoin="round">{t.lines.map((d, i) => <path key={i} d={d} />)}</g></svg>
          {t.list.map(({ p, x, y }) => { const me = p.id === id, dead = p.status === "morto", away = !p.here && !dead, c = clan(p.clan_id); return (
            <button key={p.id} onClick={() => !me && onOpen(p.id)} disabled={me} className="absolute flex flex-col items-center text-center" style={{ left: (x - t.x0) * W - W / 2 + 4, top: (y - t.y0) * H, width: W - 8 }}>
              <span className={`rounded-full ${me ? "ring-4 ring-orange-500" : ""} ${dead ? "grayscale" : ""} ${away ? "opacity-50" : ""}`}><Avatar r={{ ...p, is_kage: p.is_kage && !dead }} clan={c} size={52} /></span>
              <b className={`mt-1 w-full truncate rounded px-1 text-[11px] ${me ? "bg-orange-600 text-white" : "bg-stone-950/90"}`} style={c && !me ? { color: c.color } : undefined}>{p.name}</b>
              <span className="w-full truncate bg-[#1b140d] text-[10px] text-stone-400">{dead ? `† ${p.age} anos` : p.status === "desertor" ? "desertou" : away ? "fora da vila" : `${p.age} anos${p.sage === 2 ? " · sábio" : ""}${p.clan_id && (p.purity ?? 0) >= 60 ? ` · ${p.purity}%` : ""}`}</span>
            </button>); })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 text-[10px] text-stone-500"><span>De cima para baixo:</span>{t.rows.map((r) => <span key={r}>{ROW[String(r)]}</span>)}</div>
      {t.list.length === 1 && <p className="mt-2 text-sm text-stone-400">Chegou sozinho à vila. A família começa com um casamento e filhos.</p>}
      {canon}
    </div>);
}

// parentes que o personagem tem no anime, e onde cada um está agora
type Kin = { r: string; n: string; image: string | null; tier: number | null; here: number | null; at: "aqui" | "fora" | "livre" | null };
const AT = { aqui: ["na sua vila", "text-emerald-300"], fora: ["em outra vila", "text-stone-400"], livre: ["livre no mundo", "text-amber-300"] } as const;
function CanonFamily({ id, onOpen }: { id: number; onOpen: (id: number) => void }) {
  const { data } = useRpc<Kin[]>("kv_canon_family", { p_id: id });
  if (!data?.length) return null;
  return <div className="mt-4 border-t border-stone-800 pt-3"><b className="text-sm">Família no anime</b>
    <div className="mt-2 grid gap-1.5 sm:grid-cols-2">{data.map((k, i) => <button key={i} disabled={!k.here} onClick={() => k.here && onOpen(k.here)} className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 p-1.5 text-left enabled:hover:border-stone-600">
      {k.image ? <img src={k.image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-800 text-sm text-stone-500">{k.n[0]}</span>}
      <span className="min-w-0"><b className="block truncate text-xs">{k.n}</b><span className="block truncate text-[11px] text-stone-500">{k.r}{k.at && <> · <span className={AT[k.at][1]}>{AT[k.at][0]}</span></>}</span></span></button>)}</div></div>;
}
