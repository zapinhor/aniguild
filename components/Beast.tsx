"use client";
// Bestas com cauda: desenho, luta ao vivo (1º ato: enfraquecer a besta; 2º ato: duplas disputam o selo) e faixa do evento.
import { NomeVila } from "@/components/Selo";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useNow, useGame } from "./Game";
import { useServerClock } from "@/lib/useServerClock";
import { useRpc } from "./useRpc";
import { Avatar } from "./ui";
import { Icon } from "./Icon";
import { useCues, type Cue } from "@/lib/useCues";
import { sfx, sfxMove } from "@/lib/sfx";
import { corVida, danoNum, hpDe, selo, vidaTxt } from "@/lib/luta/vida";
import type { Hit } from "./Fight";
import { until, type Clan } from "@/lib/kv";

export type BeastNinja = { id: number; name: string; sex: "M" | "F"; image: string | null; clan_id: number | null; tier: number; rank: number; is_kage: boolean; age: number; power: number };
export type BeastTeam = { i: number; v: string; vname: string; country: string; player: string; pow: number; hp?: number; n: BeastNinja[] };
export type BeastDuel = { i: number; r: string; a: number; b: number; s: number; e: number; w?: number; h: Hit[] };
export type BeastEvent = { id: number; tails: number; title: string; theme: string | null; starts_at: string; ends_at: string | null; status: number; winner: string | null; winner_name: string | null; t0: string | null; teams: BeastTeam[]; w: number | null;
  raid: { s: number; i: number; d: number; hp: number; t: string; b?: boolean }[]; duels: BeastDuel[]; mine?: number[]; entries?: { village_id: string; name: string; country: string; player: string; n: BeastNinja[] }[] };
export type BeastInfo = { tails: number; name: string; alias: string; about: string; color: string; village_id: string | null; village: string | null; unleashed_until: string | null; ready_at: string | null; host?: string | null; stage?: number | null };
export type Beasts = { now: string; me: string; beasts: BeastInfo[]; event: BeastEvent | null; last: BeastEvent | null };

export function useBeasts() {
  const now = useNow(), [every, setEvery] = useState(0);
  const { data, reload } = useRpc<Beasts>("kv_beasts", undefined, every);
  const clock = useServerClock(data?.now, now), e = data?.event;
  const want = e && (e.status === 1 || new Date(e.starts_at).getTime() - clock < 20000) ? 5000 : 0;
  if (want !== every) setEvery(want);
  return { data, reload, clock };
}

// arte oficial do anime (AniList, a mesma fonte das fotos dos personagens) e o ponto do rosto em cada imagem
const ART: Record<number, [string, string]> = { 1: ["11813", "80% 45%"], 2: ["57871", "40% 85%"], 3: ["57873", "50% 60%"], 4: ["57877", "30% 25%"], 5: ["57879", "40% 60%"], 6: ["57875", "55% 35%"], 7: ["57881", "50% 45%"], 8: ["55293", "50% 60%"], 9: ["b7407-D8MYzhbuy8zu", "50% 55%"] };
// scene: a imagem se dissolve no cenário, com a aura de chakra em volta
export function BeastArt({ b, hurt, scene, className = "" }: { b: Pick<BeastInfo, "tails" | "color" | "name">; hurt?: boolean; scene?: boolean; className?: string }) {
  const [f, at] = ART[b.tails];
  return (
    <span className={`relative block ${hurt ? "kv-shake" : ""} ${className}`}>
      <span className="kv-pulse absolute -inset-3 rounded-full" style={{ background: `radial-gradient(closest-side, ${b.color}88, transparent)` }} />
      <img src={`https://s4.anilist.co/file/anilistcdn/character/large/${f}.jpg`} alt={`${b.name}, besta de ${b.tails} cauda${b.tails > 1 ? "s" : ""}`} className="relative h-full w-full object-cover"
        style={{ objectPosition: at, ...(scene ? { maskImage: "radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%)", WebkitMaskImage: "radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%)" } : { clipPath: "inset(1.2% round 10px)" }) }} />
      {scene && <svg viewBox="0 0 100 130" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill={b.color} opacity=".85">{[[8, 90], [92, 84], [20, 30], [80, 24], [50, 8], [3, 60], [97, 52]].map(([x, y], k) => <path key={k} className="kv-puff" style={{ animationDelay: `${k * 0.45}s` }} d={`M${x} ${y} q-5 -7 0 -15 q5 8 0 15Z`} />)}</svg>}
    </span>
  );
}

const pair = (t?: BeastTeam) => t?.n.map((x) => x.name).join(" e ") ?? "";
export function Pair({ t, clan, size = 34, className = "" }: { t: { n: BeastNinja[] }; clan: (id: number | null) => Clan | null; size?: number; className?: string }) {
  return <span className={`flex -space-x-2 ${className}`}>{t.n.map((x) => <span key={x.id} title={x.name} className="relative block"><Avatar r={{ ...x, role: "ninja" }} clan={clan(x.clan_id)} size={size} /></span>)}</span>;
}

export function BeastBattle({ e, b, clock, me, replay }: { e: BeastEvent; b: BeastInfo; clock: number; me: string; replay?: boolean }) {
  const { state } = useGame(), clan = (id: number | null) => state!.clans.find((c) => c.id === id) ?? null;
  const t = (clock - new Date(e.t0!).getTime()) / 1000, team = (i: number) => e.teams.find((x) => x.i === i);
  const seen = e.raid.filter((x) => x.s <= t), hp = [...seen].reverse().find((x) => !x.b)?.hp ?? 100, act2 = t >= 298, last = seen[seen.length - 1];
  const dmg = new Map<number, number>(), life = new Map<number, number>();
  seen.forEach((x) => (x.b ? life.set(x.i, x.hp) : dmg.set(x.i, (dmg.get(x.i) ?? 0) + x.d)));
  const rank = [...e.teams].sort((a, c) => (dmg.get(c.i) ?? 0) - (dmg.get(a.i) ?? 0));
  const duel = e.duels.find((d) => t < d.e + 9 && t >= d.s - 14), over = e.w !== null && t >= (e.duels[e.duels.length - 1]?.e ?? 300) + 4, win = over ? team(e.w!) : null;
  const cues = useMemo<Cue[]>(() => { const z = new Date(e.t0!).getTime(); return [{ at: z + 1000, play: sfx.roar }, { at: z + 299000, play: sfx.gong },
    ...e.raid.map((x) => ({ at: z + x.s * 1000, play: x.b ? sfx.roar : () => sfxMove(x.t) })), ...e.duels.flatMap((d) => [{ at: z + d.s * 1000, play: sfx.gong }, ...d.h.map((h) => ({ at: z + (d.s + h[0]) * 1000, play: () => sfxMove(h[5]) })), { at: z + d.e * 1000, play: sfx.win }])]; }, [e]);
  useCues(cues, clock);
  const hot = last && t - last.s < 2.2 ? last : null;
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-sky-900" style={{ background: `radial-gradient(circle at 50% 30%, ${b.color}33, transparent 60%), linear-gradient(#070b1a, #101a33 60%, ${e.theme === "natal" ? "#cbd5e1" : "#1c2b1f"} 62%, ${e.theme === "natal" ? "#94a3b8" : "#111c14"})` }}>
        {e.theme === "natal" && <div className="pointer-events-none absolute inset-0 overflow-hidden">{Array.from({ length: 26 }, (_, i) => <i key={i} className="kv-snow absolute top-[-8px] h-1 w-1 rounded-full bg-white" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.7) % 12}s` }} />)}</div>}
        <div className="relative mx-auto w-full max-w-xl px-3 pt-3">
          <div className="flex items-center gap-2 text-xs"><b className="text-sky-100">{b.name}</b><div className="h-3 flex-1 overflow-hidden rounded-full border border-black/50 bg-stone-900"><div className="h-full transition-all duration-700" style={{ width: `${hp}%`, background: `linear-gradient(90deg, #7f1d1d, ${b.color})` }} /></div><span className="w-10 text-right tabular-nums text-sky-100">{Math.round(hp)}%</span></div>
          {!duel || !act2 ? <>
            <div className="relative mx-auto my-3 w-1/2 max-w-[230px]"><BeastArt scene b={b} hurt={!!hot && !hot.b} className={`aspect-[225/300] ${act2 ? "opacity-60" : ""}`} />{hot && !hot.b && <b key={hot.s} className="kv-float absolute left-1/2 top-1/3 text-2xl text-amber-200">−{String(hot.d).replace(".", ",")}%</b>}</div>
            <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-2 pb-3">{e.teams.map((x) => { const h = life.get(x.i) ?? 100, on = hot?.i === x.i; return (
              <div key={x.i} className={`relative w-[88px] rounded-lg bg-black/60 p-1 text-center ${h <= 0 ? "opacity-45 grayscale" : ""}`}>
                <div className={`flex justify-center ${on ? (hot!.b ? "kv-shake" : "kv-leap") : h > 0 && !act2 ? "kv-hop" : ""}`}><Pair t={x} clan={clan} size={34} /></div>
                {on && <b key={hot!.s} className={`kv-float absolute -top-3 left-1/2 text-xs ${hot!.b ? "text-red-400" : "text-amber-200"}`}>{hot!.b ? `−${hot!.d}` : hot!.t}</b>}
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-900"><div className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${h}%` }} /></div>
                <div className={`truncate text-[10px] font-semibold ${x.v === me ? "text-orange-300" : "text-stone-100"}`}><NomeVila name={x.vname} id={x.v} /></div>
              </div>); })}</div>
          </> : <SealDuel d={duel} a={team(duel.a)!} b={team(duel.b)!} beast={b} t={t} clan={clan} />}
        </div>
        {win && <div className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center"><div className="kv-reveal"><div className="flex justify-center"><Pair t={win} clan={clan} size={64} /></div><div className="font-ninja mt-2 text-xl text-amber-200">{win.vname} selou {b.name}!</div><p className="text-sm text-stone-300">{pair(win)} venceram a disputa.</p></div></div>}
      </div>
      <p className="text-center text-xs text-stone-400">{t < 0 ? `Começa em ${Math.ceil(-t)} s` : !act2 ? `1º ato: enfraquecer a besta · ${Math.max(0, Math.ceil(295 - t))} s. As 4 duplas de pé que mais ferirem ${b.name} disputam o selo.` : over ? "Luta encerrada." : `2º ato: ${duel ? duel.r : "as melhores duplas se preparam para disputar o selo"}.`}{replay ? " (replay)" : ""}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Dano na besta</h3>{rank.map((x, i) => <div key={x.i} className="flex items-center gap-2 border-b border-stone-800 py-1 text-xs"><span className="w-4 text-stone-500">{i + 1}</span><span className={`min-w-0 flex-1 truncate ${x.v === me ? "font-bold text-orange-300" : ""}`}>{x.vname} <span className="text-stone-500">· {pair(x)}</span></span><b className="tabular-nums">{(dmg.get(x.i) ?? 0).toFixed(1).replace(".", ",")}%</b></div>)}</div>
        <div><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">Narração</h3><ul className="max-h-44 space-y-1 overflow-y-auto text-xs">
          {[...e.duels.filter((d) => d.w !== undefined && t >= d.e).map((d) => ({ s: d.e, x: `${team(d.w!)?.vname} venceu a ${d.r.toLowerCase()} contra ${team(d.w === d.a ? d.b : d.a)?.vname}.`, b: false })), ...seen.map((x) => ({ s: x.s, b: !!x.b, x: x.b ? `${b.name} ${x.t} e acertou ${pair(team(x.i))}${x.hp <= 0 ? ", que caíram!" : "."}` : `${pair(team(x.i))} (${team(x.i)?.vname}): ${x.t}, −${String(x.d).replace(".", ",")}%` }))].sort((x, y) => y.s - x.s).slice(0, 30).map((l, i) => <li key={i} className={l.b ? "text-sky-300" : i === 0 ? "text-stone-100" : "text-stone-400"}>{l.x}</li>)}</ul></div>
      </div>
    </div>
  );
}

function SealDuel({ d, a, b, beast, t, clan }: { d: BeastDuel; a: BeastTeam; b: BeastTeam; beast: BeastInfo; t: number; clan: (id: number | null) => Clan | null }) {
  const hits = d.h.filter((h) => d.s + h[0] <= t), l = hits[hits.length - 1], hot = l && t - d.s - l[0] < 2.2, done = t >= d.e && d.w !== undefined, hp = l ? [l[3], l[4]] : [100, 100];
  const side = (x: BeastTeam, i: 0 | 1) => { const hit = hot && l[1] === (i ? 1 : 2), atk = hot && !hit, won = done && d.w === x.i; return (
    <div className={`min-w-0 flex-1 text-center ${done && !won ? "opacity-50 grayscale" : ""}`}>
      <div className={`relative flex justify-center ${hit ? "kv-shake" : atk ? (i ? "kv-dash-l" : "kv-dash-r") : "kv-hop"}`}><Pair t={x} clan={clan} size={58} />{hit && <b key={l[0]} className="kv-float absolute -top-4 text-xl text-red-400">{l[6] === "esquiva" ? "esquivou" : `−${danoNum(l, hpDe([x]))}`}</b>}</div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-900"><div className="h-full transition-all duration-500" style={{ width: `${hp[i]}%`, background: corVida(hp[i]) }} /></div><div className="mt-0.5 text-[11px] tabular-nums text-stone-200">{vidaTxt(hp[i], hpDe([x]))}</div>
      <div className={`mt-1 truncate text-sm font-bold ${won ? "text-amber-300" : "text-stone-100"}`}><NomeVila name={x.vname} id={x.v} /></div><div className="truncate text-[11px] text-stone-300">{pair(x)}</div>
    </div>); };
  return <div className="pb-4"><div className="mx-auto my-2 w-1/3 max-w-[130px] opacity-80"><BeastArt scene b={beast} className="aspect-[225/280]" /></div><div className="mb-2 text-center text-sm font-bold text-amber-200">{d.r}</div>
    <div className="flex items-start gap-3 rounded-xl bg-black/60 p-3">{side(a, 0)}<span className="pt-4 text-xl font-black text-stone-400">×</span>{side(b, 1)}</div>
    {(done || hot || t < d.s) && <p className="mx-auto mt-2 w-fit rounded bg-black/70 px-2 text-center text-sm font-bold text-orange-200">{done ? `${d.w === a.i ? a.vname : b.vname} venceu!` : hot ? `${l[1] === 1 ? a.vname : b.vname}: ${l[5]}!${selo(l) ? ` ${selo(l)}` : ""}` : t < d.s ? "As duplas se encaram…" : ""}</p>}</div>;
}

// faixa na tela da vila quando falta escolher o jinchuuriki ou a besta está tentando sair
export function JinBanner() {
  const { state } = useGame(), now = useNow(), b = state?.besta; if (!b) return null;
  const r = b.host ? state!.residents.find((x) => x.id === b.host) : null, w = r?.jin?.w; if (b.host && !w) return null;
  return <Link href="/jinchuuriki/" data-jin-faixa className="panel kv-pop flex items-center gap-3 border-red-700 bg-red-950/40 py-2"><BeastArt b={b} hurt={!!w} className="h-16 w-16 shrink-0" />
    <div className="min-w-0 flex-1"><b className="text-sm">{w ? `${b.name} quer tomar o corpo de ${r!.name}` : `Escolha quem vai guardar ${b.name}`}</b><p className="text-xs text-stone-300">{w ? new Date(w).getTime() > now ? `Faltam ${until(w, now)}. Reforce o selo ou chame uma vigília.` : "Pode acontecer a qualquer momento." : `Você tem ${until(b.host_until, now)}. Depois disso, o conselho escolhe.`}</p></div><Icon name="besta" className="kv-pulse shrink-0 text-red-300" /></Link>;
}

// faixa na tela da vila enquanto há inscrição aberta ou luta rolando
export function BeastBanner() {
  const { data, clock } = useBeasts();
  const e = data?.event, b = e && data!.beasts.find((x) => x.tails === e.tails);
  if (!e || !b) return null;
  const owns = data!.beasts.some((x) => x.village_id === data!.me);
  return (
    <Link href="/bestas/" className="panel kv-pop flex items-center gap-3 overflow-hidden border-sky-800 py-2" style={{ background: `linear-gradient(90deg, ${b.color}26, transparent), #0c0a09` }}>
      <BeastArt b={b} className="h-16 w-16 shrink-0" />
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 text-sm font-bold">{e.theme === "natal" && <span className="rounded bg-red-700 px-1.5 text-[10px] uppercase">Evento de Natal</span>}{b.name}, a besta de {b.alias}</div>
        <p className="text-xs text-stone-400">{e.status === 1 ? <b className="kv-pulse text-red-300">● A luta está ao vivo agora</b> : <>Aparece em {until(e.starts_at, clock)}. {owns ? "Sua vila já tem uma besta: desta vez só dá para assistir." : e.mine?.length ? "Sua dupla está inscrita." : "Escolha 2 ninjas para disputar."}</>}</p></div>
      <Icon name="besta" className="shrink-0 text-sky-300" />
    </Link>
  );
}
