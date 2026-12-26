"use client";
// Raid ao vivo: todas as vilas batem no mesmo chefe ao mesmo tempo. O time luta sozinho e o jogador clica nos jutsus para bater mais forte.
// Os cliques saem em lotes de 2 segundos e a tela já mostra o golpe na hora; o servidor confere a recarga e faz a conta. Sem cliques, uma leitura leve a cada 15 segundos.
import { useCallback, useEffect, useRef, useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Rank } from "./Jutsus";
import { RankRaid } from "./RaidRank";
import { PremioTag, Vida } from "./Cena";
import { VillageCrest, flagColor } from "./VillageCrest";
import { Avatar, Modal, NinjaPicker } from "./ui";
import { useRpc } from "./useRpc";
import { GOLPES_CHEFE, fotoChefe, type Boss, type Golpe, type Raid, type RaidLive, type RaidNinja } from "@/lib/guerra";
import { ELEMENTS, corDoGolpe } from "@/lib/jutsu";
import { fmt, until, type GameState, type Resident } from "@/lib/kv";
import { sfx, sfxMove } from "@/lib/sfx";
import { rpc } from "@/lib/supabase";

type Leve = Omit<RaidLive, "sides" | "mine"> & { sides: { id: string; dmg: number; n: number; t: number; rc: RaidLive["sides"][0]["rc"] }[]; mine: Pick<RaidNinja, "id" | "hp" | "dmg" | "st" | "fate">[]; no?: [number, string, number][] };
type Dano = { k: number; x: number; y: number; d: number; c: string; txt?: string; sub?: string; forte?: boolean; eu?: boolean };
type Clique = { id: number; n: string; at: number; d: number };
const MAX = 15;

export function useRaid(d: Raid) {
  const { state } = useGame(), eu = state!.village.id, [l, setL] = useState<RaidLive | null>(d.live), [danos, setDanos] = useState<Dano[]>([]), [mira, setMira] = useState<RaidLive["foe"]>(null);
  const vivo = useRef(l), fila = useRef<Clique[]>([]), indo = useRef(false), lido = useRef(0), dif = useRef(0), visto = useRef(d.live?.now ?? 0), chave = useRef(0), stances = useRef(d.stances); stances.current = d.stances;
  const poe = useCallback((x: RaidLive | null) => { vivo.current = x; setL(x); }, []);
  const solta = useCallback((x: Omit<Dano, "k">, espera = 0) => { const k = ++chave.current; setTimeout(() => { setDanos((o) => [...o.slice(-13), { ...x, k }]); setTimeout(() => setDanos((o) => o.filter((y) => y.k !== k)), 1700); }, espera); }, []);
  const cheio = useCallback(async () => { try { const x = await rpc<RaidLive | null>("kv_raid_now", { p_full: true }); lido.current = Date.now(); if (x) { dif.current = x.now - Date.now(); visto.current = x.now; } poe(x); } catch { /* tenta de novo na próxima leitura */ } }, [poe]);
  useEffect(() => { const x = d.live; if (x) { dif.current = x.now - Date.now(); if (!vivo.current || x.now >= visto.current) { visto.current = x.now; lido.current = Date.now(); poe(x); } } else if (vivo.current && vivo.current.st >= 2) poe(null); }, [d.live, poe]);
  // junta a leitura leve com os nomes que já temos. Golpes clicados que ainda não foram enviados continuam somados
  const junta = useCallback((x: Leve | null) => {
    const o = vivo.current; lido.current = Date.now(); if (!x || !o) return void cheio(); dif.current = x.now - Date.now();
    if (x.id !== o.id || x.st !== o.st || x.sides.some((q) => !o.sides.find((w) => w.id === q.id)) || x.mine.some((q) => !o.mine.find((w) => w.id === q.id))) return void cheio();
    const espera = fila.current.reduce((a, q) => a + q.d, 0), outros = x.sides.flatMap((q) => (q.id === eu ? [] : (q.rc ?? []).filter((g) => g[0] > visto.current).map((g) => ({ g, q: o.sides.find((w) => w.id === q.id)! }))));
    outros.slice(-8).forEach(({ g, q }, i) => solta({ x: 14 + Math.random() * 72, y: 24 + Math.random() * 40, d: g[3], c: flagColor(q), txt: g[1], sub: g[2], forte: g[4] }, i * 700));
    // minuto novo: o time bateu sozinho e o chefe revidou
    if (x.foe && x.foe.at !== o.foe?.at) { x.sides.forEach((q, i) => { const a = o.sides.find((w) => w.id === q.id)!, dd = q.dmg - a.dmg - (q.id === eu ? 0 : outros.filter((z) => z.q.id === q.id).reduce((s, z) => s + z.g[3], 0)); if (dd > 0) solta({ x: 10 + Math.random() * 80, y: 34 + Math.random() * 34, d: dd, c: flagColor(a) }, 200 + i * 260); }); setMira(x.foe); sfx.heavy(); setTimeout(() => setMira(null), 3200); }
    visto.current = x.now; const no = new Map((x.no ?? []).map((z) => [z[0] + "|" + z[1], z[2]]));
    poe({ ...o, foe: x.foe, now: x.now, hp0: x.hp0, hp: x.hp === null ? null : Math.max(0, x.hp - espera), sides: x.sides.map((q) => ({ ...o.sides.find((w) => w.id === q.id)!, ...q, dmg: q.dmg + (q.id === eu ? espera : 0) })),
      mine: o.mine.map((m) => { const q = x.mine.find((w) => w.id === m.id); if (!q) return m; const cds = { ...m.cds }; m.mv.forEach((g) => { const r = no.get(m.id + "|" + g.n); if (r !== undefined) cds[g.n] = r; }); return { ...m, ...q, cds, dmg: q.dmg + fila.current.filter((z) => z.id === m.id).reduce((a, z) => a + z.d, 0) }; }) });
  }, [cheio, eu, poe, solta]);
  const envia = useCallback(async () => {
    if (indo.current || !fila.current.length) return; indo.current = true; const lote = fila.current.splice(0, 60);
    try { junta(await rpc<Leve>("kv_raid_cast", { p_casts: lote.map((q) => [q.id, q.n, Date.now() - q.at]) })); }
    catch (e) { if (/Nenhum chefe|já caiu|ainda não entrou/.test((e as Error).message)) { fila.current = []; await cheio(); } else if (fila.current.length < 40) fila.current.unshift(...lote.filter((q) => Date.now() - q.at < 20000)); }
    finally { indo.current = false; }
  }, [cheio, junta]);
  const st = l?.st, comeca = l ? new Date(l.starts_at).getTime() : 0;
  useEffect(() => {
    if (st === undefined || st >= 2) return;
    const t = setInterval(() => { if (document.visibilityState !== "visible") return; if (fila.current.length) return void envia(); if (indo.current) return;
      const faz = Date.now() - lido.current; if (st === 0) { if (faz > (Date.now() + dif.current >= comeca ? 8000 : 30000)) cheio(); } else if (faz > 15000) { lido.current = Date.now(); rpc<Leve>("kv_raid_now", { p_full: false }).then((x) => { if (!indo.current) junta(x); }).catch(() => {}); } }, 2000);
    return () => { clearInterval(t); envia(); };
  }, [st, comeca, envia, cheio, junta]);
  const agora = useCallback(() => (Date.now() + dif.current) / 1000, []);
  const golpeia = useCallback((m: RaidNinja, g: Golpe, nome: string) => {
    const o = vivo.current; if (!o || o.st !== 1 || !o.hp || m.st !== "luta") return 0; const t = agora(), k = stances.current[o.stance ?? "firme"]?.dmg ?? 1; if ((vivo.current!.mine.find((q) => q.id === m.id)?.cds[g.n] ?? 0) > t) return 0;
    const v = Math.min(o.hp, Math.max(1, Math.round(m.pow * 0.1 * k * g.p))); fila.current.push({ id: m.id, n: g.n, at: Date.now(), d: v }); sfxMove(g.n);
    solta({ x: 20 + Math.random() * 60, y: 26 + Math.random() * 36, d: v, c: corDoGolpe(g.n), txt: nome, sub: g.n, forte: g.w, eu: true });
    poe({ ...o, hp: o.hp - v, sides: o.sides.map((q) => (q.id === eu ? { ...q, dmg: q.dmg + v } : q)), mine: o.mine.map((q) => (q.id === m.id ? { ...q, dmg: q.dmg + v, cds: { ...q.cds, [g.n]: t + g.cd } } : q)) }); return v;
  }, [agora, eu, poe, solta]);
  const muda = useCallback((f: (o: RaidLive) => RaidLive) => { if (vivo.current) poe(f(vivo.current)); }, [poe]);
  return { l, danos, mira, agora, golpeia, cheio, muda };
}

export function Arena({ d, r }: { d: Raid; r: ReturnType<typeof useRaid> }) {
  const { state } = useGame(), s = state!, l = r.l!, b = d.defs[l.boss], me = l.sides.find((x) => x.id === s.village.id), lutam = l.mine.filter((x) => x.st === "luta"), espera = l.st === 0, fim = l.st >= 2, caiu = l.hp === 0 && l.st !== 0, [mais, setMais] = useState(false), [troca, setTroca] = useState<number | null>(null);
  const rapido = l.closed_at ? Math.round((new Date(l.closed_at).getTime() - new Date(l.starts_at).getTime()) / 60000) : 0;
  const topo = useTopo(), ativo = l.st === 1 && l.mine.length > 0;
  return <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.15fr]" style={{ "--topo": `${topo}px` } as React.CSSProperties}>
    <div className={`min-w-0 space-y-4 ${ativo ? "lg:sticky lg:top-[calc(var(--topo)+8px)] lg:max-h-[calc(100vh-var(--topo)-16px)] lg:overflow-y-auto" : ""}`}>
      <Palco d={d} r={r} caiu={caiu} />
      {!espera && <section className={`panel ${ativo ? "hidden lg:block" : ""}`}><h2 className="mb-2 font-bold">Dano por vila</h2><RankRaid raid={l.id} sides={l.sides} hp0={l.hp0 ?? 1} luta={l.st === 1} /></section>}
      {espera && <Sala l={l} />}
    </div>
    <div className="min-w-0 space-y-4">
      {ativo && !caiu && <Faixa d={d} r={r} />}
      {fim && <section className="panel space-y-2" data-fim-raid><h2 className="font-bold">{l.st === 2 ? `${b.name} caiu em ${rapido} min!` : `${b.name} escapou.`}</h2>
        {l.prizes?.length ? <><p className="text-sm text-stone-400">Prêmios da sua vila:</p><div className="flex flex-wrap gap-1.5">{l.prizes.map((p, i) => <PremioTag key={i} p={p} s={s} />)}</div></> : <p className="text-sm text-stone-400">{me ? "Sua vila não causou dano desta vez." : "Sua vila não lutou neste raid."}</p>}</section>}
      {!fim && l.mine.length > 0 && <Time d={d} r={r} onTroca={setTroca} onMais={() => setMais(true)} />}
      {!fim && !caiu && l.mine.length === 0 && <Entrar d={d} r={r} />}
      {ativo && <section className="panel lg:hidden"><h2 className="mb-2 font-bold">Dano por vila</h2><RankRaid raid={l.id} sides={l.sides} hp0={l.hp0 ?? 1} luta /></section>}
      {!fim && <Sozinho d={d} />}
      {!fim && <Regras b={b} />}
    </div>
    {mais && <Modal open onClose={() => setMais(false)} title="Mandar mais ninjas"><Entrar d={d} r={r} dentro={lutam.length} onDone={() => setMais(false)} /></Modal>}
    {troca !== null && <Jutsus id={troca} boss={b} onClose={() => setTroca(null)} onSave={(mv, cds) => r.muda((o) => ({ ...o, mine: o.mine.map((m) => (m.id === troca ? { ...m, mv, cds } : m)) }))} />}
  </div>;
}

/** Altura do cabeçalho fixo, para o chefe ficar logo abaixo dele. */
function useTopo() {
  const [h, setH] = useState(120);
  useEffect(() => { const e = document.querySelector("header"); if (!e) return; const v = () => setH(Math.round(e.getBoundingClientRect().height)), o = new ResizeObserver(v); v(); o.observe(e); return () => o.disconnect(); }, []);
  return h;
}
const Sala = ({ l }: { l: RaidLive }) => <section className="panel"><h2 className="mb-2 font-bold">Na sala de espera</h2>{l.sides.length ? <ul className="space-y-1" data-sala>{l.sides.map((x) => <li key={x.id} className="flex items-center gap-2 rounded-lg border border-stone-800 p-1.5 text-xs"><VillageCrest flag={x} name={x.name} size={22} /><b className="min-w-0 flex-1 truncate" translate="no">{x.name}</b><span className="text-stone-400">{x.n === 1 ? "1 ninja" : `${x.n} ninjas`}</span></li>)}</ul> : <p className="text-sm text-stone-500">Ninguém entrou ainda. Seja a primeira vila.</p>}</section>;
/** No celular, a vida do chefe acompanha a rolagem enquanto o jogador toca nos jutsus. */
function Faixa({ d, r }: { d: Raid; r: ReturnType<typeof useRaid> }) {
  const now = useNow(), l = r.l!, p = ((l.hp ?? 0) / (l.hp0 ?? 1)) * 100, eu = useGame().state!.village.id, total = Math.max(l.hp0 ?? 1, 1), meu = l.sides.find((x) => x.id === eu)?.dmg ?? 0;
  return <div data-faixa className={`sticky top-[calc(var(--topo)+4px)] z-10 flex items-center gap-2 rounded-xl border bg-stone-950/95 p-1.5 pr-2.5 text-xs shadow-lg lg:hidden ${p < 30 ? "border-red-600" : "border-stone-700"}`}>
    <img src={fotoChefe(l.boss, true)} alt="" className={`h-10 w-10 rounded-lg object-cover ${r.mira ? "kv-shake" : ""}`} /><div className="min-w-0 flex-1 space-y-1"><div className="flex justify-between gap-2"><b className="truncate">{d.defs[l.boss].name}</b><span className="shrink-0 tabular-nums"><b>{(Math.ceil(p * 10) / 10).toLocaleString("pt-BR")}%</b> · {until(l.ends_at, now)}</span></div>
      <Vida v={l.hp ?? 0} max={l.hp0 ?? 1} h={8} /><div className="text-[10px] text-stone-400">Sua vila: <b className="tabular-nums text-orange-300">{((100 * meu) / total).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</b></div></div></div>;
}

/** O chefe, a vida dele e os golpes de todas as vilas subindo na tela. */
function Palco({ d, r, caiu }: { d: Raid; r: ReturnType<typeof useRaid>; caiu: boolean }) {
  const now = useNow(), l = r.l!, b = d.defs[l.boss], el = ELEMENTS[b.weak], espera = l.st === 0, hp = l.hp ?? 0, hp0 = l.hp0 ?? 1, p = (hp / hp0) * 100, furia = l.st === 1 && !caiu && p < 30, alvo = r.mira ? l.sides.find((x) => x.id === r.mira!.v) : null, g = GOLPES_CHEFE[l.boss] ?? [], falta = new Date(l.starts_at).getTime() - now, meu = [...r.danos].reverse().find((x) => x.eu);
  return <div data-palco className={`relative overflow-hidden rounded-xl border bg-stone-950 ${furia ? "border-red-600" : "border-stone-800"}`}>
    <img src={fotoChefe(l.boss)} alt={b.name} className={`aspect-[4/3] w-full object-cover sm:aspect-[16/9] ${r.mira ? "kv-shake" : ""} ${caiu || l.st >= 2 ? "opacity-45 grayscale" : espera ? "opacity-60" : ""}`} style={{ objectPosition: "50% 30%" }} />
    {furia && <div className="kv-pulse pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 70px 12px rgba(220,38,38,.55)" }} />}
    <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/85 to-transparent p-3 pb-8"><div className="min-w-0"><b className="block truncate font-ninja text-xl sm:text-2xl">{b.name}</b><span className="block text-xs text-stone-300">{b.title}</span></div>
      <span className="shrink-0 rounded-lg bg-black/60 px-2 py-1 text-right text-xs">{espera ? <>começa em <b className="block text-lg tabular-nums text-orange-300">{falta > 0 ? until(l.starts_at, now) : "agora"}</b></> : l.st === 1 && !caiu ? <>tempo <b className="block text-lg tabular-nums text-orange-300" data-tempo>{until(l.ends_at, now)}</b></> : <b>{l.st === 3 ? "Escapou" : "Derrotado"}</b>}</span></div>
    <div className="pointer-events-none absolute inset-0" aria-hidden>{r.danos.map((x) => <span key={x.k} className="kv-dano text-center" style={{ left: `${x.x}%`, top: `${x.y}%` }}>{x.txt && !x.eu && <span className="block text-[10px] leading-tight text-white" style={{ textShadow: "0 1px 3px #000" }}><b translate="no">{x.txt}</b><br />{x.sub}</span>}<b className={`tabular-nums ${x.forte ? "text-2xl" : "text-lg"}`} style={{ color: x.c, textShadow: "0 0 3px #000, 0 2px 4px #000" }}>−{fmt(x.d)}{x.forte ? "!" : ""}</b></span>)}</div>
    {meu && !caiu && <div key={meu.k} className="kv-pop pointer-events-none absolute inset-x-0 bottom-[4.6rem] text-center text-xs" style={{ textShadow: "0 1px 3px #000, 0 0 6px #000" }} data-golpe><b translate="no">{meu.txt}</b> · <b style={{ color: meu.c }}>{meu.sub}</b></div>}
    {alvo && !caiu && <div className="kv-pop absolute inset-x-0 top-1/2 -translate-y-1/2 bg-black/70 py-1.5 text-center text-sm" data-mira><b className="font-ninja text-red-300">{g[r.mira!.m % Math.max(1, g.length)]}</b><span className="block text-xs">{b.name} mira em <b translate="no" style={{ color: flagColor(alvo) }}>{alvo.name}</b></span></div>}
    {caiu && l.st === 1 && <div className="absolute inset-0 grid place-items-center"><div className="kv-pop rounded-xl bg-black/75 px-5 py-3 text-center" data-caiu><b className="font-ninja text-3xl text-amber-300">Derrotado!</b><span className="block text-xs text-stone-300">Contando o dano e separando os prêmios…</span></div></div>}
    {espera ? <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black to-transparent p-3 pt-10 text-xs text-stone-200">{b.d}</p> : <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-black via-black/80 to-transparent p-3 pt-10"><div className="flex items-end justify-between text-xs"><span className="flex items-center gap-2"><span>Teme <b style={{ color: el?.c }}>{el?.k} {b.weak}</b></span>{furia && <b className="text-red-300">Em fúria!</b>}</span><b className="text-xl tabular-nums" data-vida>{Math.ceil(p * 10) / 10 > 0 ? (Math.ceil(p * 10) / 10).toLocaleString("pt-BR") : 0}%</b></div>
      <Vida v={hp} max={hp0} h={14} c={furia ? "#dc2626" : "#ef4444"} /><div className="text-right text-[11px] tabular-nums text-stone-400">{fmt(hp)} de {fmt(hp0)}</div></div>}
  </div>;
}

function Time({ d, r, onTroca, onMais }: { d: Raid; r: ReturnType<typeof useRaid>; onTroca: (id: number) => void; onMais: () => void }) {
  const { state, act } = useGame(), s = state!, l = r.l!, luta = l.mine.filter((x) => x.st === "luta"), fora = l.mine.filter((x) => x.st !== "luta"), t = r.agora(), prontos = l.st === 1 ? luta.reduce((a, m) => a + m.mv.filter((g) => (m.cds[g.n] ?? 0) <= t).length, 0) : 0, apanhou = r.mira?.v === s.village.id; useNow();
  const sai = async (m: RaidNinja, nome: string) => { if (l.st === 1 && !confirm(`Tirar ${nome} da luta? O dano já causado continua valendo.`)) return; await act("kv_raid_leave", { p_id: m.id }, l.st === 0 ? `${nome} saiu da sala.` : `${nome} recuou.`); r.cheio(); };
  return <section className="panel space-y-3" data-time-raid>
    <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">Seu time</h2><span className="text-xs text-stone-400">{luta.length === 1 ? "1 ninja" : `${luta.length} ninjas`}{l.st === 1 && luta.length > 0 && <> · <b className="text-emerald-300">{prontos === 1 ? "1 jutsu pronto" : `${prontos} jutsus prontos`}</b></>}</span>{luta.length < MAX && !(l.hp === 0 && l.st === 1) && <button className="btn-ghost btn-sm ml-auto" data-mais onClick={onMais}>Mandar mais</button>}</div>
    <Postura d={d} v={l.stance ?? "firme"} onChange={async (k) => { r.muda((o) => ({ ...o, stance: k })); await act("kv_raid_order", { p_stance: k }); }} />
    {l.st === 1 && <p className="text-xs text-stone-400">Seu time já bate sozinho. Toque em um jutsu para soltar um golpe a mais, e cada um recarrega no seu tempo.</p>}
    <div className="grid gap-2 sm:grid-cols-2">{[...luta, ...fora].map((m) => <Lutador key={m.id} m={m} s={s} r={r} t={t} apanhou={apanhou && m.st === "luta"} onTroca={() => onTroca(m.id)} onSai={sai} />)}</div></section>;
}

function Lutador({ m, s, r, t, apanhou, onTroca, onSai }: { m: RaidNinja; s: GameState; r: ReturnType<typeof useRaid>; t: number; apanhou: boolean; onTroca: () => void; onSai: (m: RaidNinja, nome: string) => void }) {
  const x = s.residents.find((q) => q.id === m.id), clan = s.clans.find((c) => c.id === x?.clan_id) ?? null, nome = x?.name ?? "Ninja", l = r.l!, on = m.st === "luta", viva = l.st === 1, cor = m.hp > 50 ? "#22c55e" : m.hp > 20 ? "#f59e0b" : "#ef4444", [pop, setPop] = useState<{ k: number; d: number; n: string } | null>(null);
  return <article data-lutador={m.id} className={`rounded-xl border p-2 ${on ? "border-stone-700" : "border-stone-800 opacity-60"} ${apanhou ? "kv-shake" : ""}`}>
    <div className="flex items-center gap-2">{x && <span className={on ? "" : "grayscale"}><Avatar r={x} clan={clan} size={38} /></span>}
      <div className="min-w-0 flex-1"><div className="flex items-baseline gap-1.5 text-xs"><b className="truncate text-sm" translate="no">{nome}</b><span className="ml-auto shrink-0 tabular-nums text-orange-300">{fmt(m.dmg)}</span></div>
        <div className="mt-1 flex items-center gap-1.5"><Vida v={m.hp} max={100} c={cor} h={6} /><span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-stone-400">{Math.ceil(m.hp)}%</span></div></div></div>
    {on ? <><div className="mt-2 grid grid-cols-2 gap-1.5">{m.mv.map((g) => { const falta = Math.max(0, Math.ceil((m.cds[g.n] ?? 0) - t)), pronto = viva && falta === 0 && !!l.hp; return <button key={g.n} data-jutsu={g.n} data-pronto={pronto || undefined} disabled={!pronto} onClick={() => { const v = r.golpeia(m, g, nome); if (v) setPop({ k: Date.now(), d: v, n: g.n }); }}
        className={`relative min-h-11 overflow-hidden rounded-lg border px-1.5 py-1 text-left text-[11px] leading-tight transition active:scale-95 ${pronto ? "border-stone-600 bg-stone-900 hover:brightness-150" : "border-stone-800 bg-stone-950 text-stone-500"}`} style={{ borderLeft: `3px solid ${corDoGolpe(g.n)}` }}>
        {falta > 0 && <span className="absolute inset-y-0 left-0 bg-white/10 transition-all duration-1000 ease-linear" style={{ width: `${Math.min(100, (falta / g.cd) * 100)}%` }} />}
        <span className="relative flex items-center"><Rank rk={g.rk} /><span className="line-clamp-2">{g.n}</span></span><span className="relative flex justify-between text-[10px] tabular-nums text-stone-400"><span>{falta > 0 ? `${falta}s` : g.w ? <b className="text-emerald-300">efetivo</b> : `${g.cd}s`}</span></span>
        {pop?.n === g.n && <b key={pop.k} className="kv-dano left-3/4 top-1 text-sm text-amber-200">−{fmt(pop.d)}</b>}</button>; })}</div>
      <div className="mt-1.5 flex gap-3 text-[11px]"><button className="text-stone-400 underline hover:text-stone-200" data-trocar onClick={onTroca}>Trocar jutsus</button><button className="ml-auto text-stone-500 underline hover:text-stone-200" data-recuar onClick={() => onSai(m, nome)}>{viva ? "Recuar" : "Tirar da sala"}</button></div></>
      : <p className="mt-1.5 text-xs">{m.fate === "morto" ? <span className="text-red-400">Morreu na luta.</span> : m.st === "caiu" ? <span className="text-amber-300">Caiu ferido.{m.e < 2 && " Se for curado no hospital, pode voltar uma vez."}</span> : <span className="text-stone-400">Recuou da luta.</span>}</p>}
  </article>;
}

const Postura = ({ d, v, onChange }: { d: Raid; v: string; onChange: (k: string) => void }) => <div className="grid gap-1.5 sm:grid-cols-3">{Object.entries(d.stances).sort((a, c) => a[1].risk - c[1].risk).map(([k, x]) => <button key={k} data-postura={k} aria-pressed={v === k} onClick={() => v !== k && onChange(k)} className={`rounded-xl border p-2 text-left text-xs ${v === k ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="block text-sm">{x.name}</b><span className="text-stone-400">{x.d}</span></button>)}</div>;

const livre = (s: GameState, now: number) => (x: Resident) => { const t = (q?: string | null) => (q ? new Date(q).getTime() : 0); return x.status === "morador" && x.role === "ninja" && x.rank >= 2 && !x.is_kage && x.age >= 14 && !x.medic && !x.land && x.id !== s.village.director_id && !(s.village.prof_ids ?? []).includes(x.id) && t(x.busy_until) < now && t(x.injured_until) < now && t(x.rest_until) < now; };

/** Montar o time: na sala de espera ou com a luta já andando. */
export function Entrar({ d, r, dentro = 0, onDone }: { d: Raid; r: ReturnType<typeof useRaid>; dentro?: number; onDone?: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), l = r.l!, [team, setTeam] = useState<number[]>([]), [st, setSt] = useState(l.stance ?? "firme"), [busy, setBusy] = useState(false), max = MAX - dentro, ja = new Set(l.mine.filter((m) => m.st === "luta" || m.e >= 2).map((m) => m.id));
  const serve = (x: Resident) => x.rank >= 2 && !x.is_kage && !ja.has(x.id) && x.id !== s.village.director_id && !(s.village.prof_ids ?? []).includes(x.id), fortes = s.residents.filter((x) => livre(s, now)(x) && !ja.has(x.id)).sort((a, b) => b.power - a.power).slice(0, max).map((x) => x.id), pow = s.residents.filter((x) => team.includes(x.id)).reduce((a, x) => a + x.power, 0);
  return <section className={onDone ? "space-y-3" : "panel space-y-3"} data-entrar>{!onDone && <div><h2 className="font-bold">{l.st === 0 ? "Entrar na sala de espera" : "Entrar na luta"}</h2><p className="text-xs text-stone-400">Até {MAX} ninjas, só jounin ou acima. Eles ficam na luta até o fim do raid, e você pode mandar mais ou recuar alguém a qualquer hora.</p></div>}
    {fortes.length > 0 && <button className="btn-ghost btn-sm" data-fortes onClick={() => setTeam(fortes)}>Escolher os {fortes.length} mais fortes livres</button>}
    <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={max} minAge={14} noTeams filter={serve} />
    {!onDone && <Postura d={d} v={st} onChange={setSt} />}
    {team.length > 0 && <p className="text-xs">Força do time: <b className="text-orange-300">{fmt(pow)}</b></p>}
    <button data-enviar-raid className="btn w-full" disabled={busy || !team.length} onClick={async () => { setBusy(true); const x = await act<RaidLive>("kv_raid_join", { p_ids: team, p_stance: st }, l.st === 0 ? "Seu time está na sala de espera!" : "Seu time entrou na luta!"); setBusy(false); if (x) { r.muda(() => x); setTeam([]); onDone?.(); } else r.cheio(); }}><Icon name="guerra" size={16} />{team.length ? l.st === 0 ? `Entrar na sala com ${team.length}` : `Entrar na luta com ${team.length}` : "Escolha os ninjas"}</button></section>;
}

/** Entrada automática, para quem não vai estar no jogo na hora. */
export function Sozinho({ d }: { d: Raid }) {
  const { act } = useGame(), [v, setV] = useState(d.auto), [st, setSt] = useState(d.auto ?? "firme"); useEffect(() => { setV(d.auto); if (d.auto) setSt(d.auto); }, [d.auto]);
  const salva = async (k: string | null) => { setV(k); await act("kv_raid_auto", { p_stance: k }, k ? "Seu time vai entrar sozinho nos raids." : "Entrada automática desligada."); };
  return <section className="panel space-y-2 text-sm" data-sozinho><label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-red-600" checked={!!v} onChange={(e) => salva(e.target.checked ? st : null)} /><span><b>Entrar sozinho em todo raid</b><span className="block text-xs text-stone-400">Quando o chefe chegar, seus {MAX} jounins mais fortes que estiverem livres entram na luta, mesmo com você fora do jogo. Guardas, médicos e professores ficam na vila.</span></span></label>
    {v && <div className="flex flex-wrap gap-1.5 text-xs">{Object.entries(d.stances).sort((a, c) => a[1].risk - c[1].risk).map(([k, x]) => <button key={k} className={`chip ${v === k ? "chip-on" : ""}`} onClick={() => { setSt(k); salva(k); }}>{x.name}</button>)}</div>}</section>;
}

export const Regras = ({ b }: { b: Boss }) => <details className="panel text-sm"><summary className="cursor-pointer font-bold">Como funciona</summary><ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-stone-300">
  <li>O raid dura até 2 horas e todas as vilas lutam juntas contra o mesmo chefe. A sala de espera abre 1 hora antes.</li>
  <li>Seu time bate sozinho a cada minuto. Cada jutsu que você clica é um golpe a mais, e quanto maior o rank, mais forte e mais tempo para recarregar.</li>
  <li>Cada ninja leva até 4 jutsus, e você escolhe quais.</li>
  <li>{b.name} teme <b>{b.weak}</b>: jutsus desse elemento batem 50% mais forte.</li>
  <li>O chefe revida e mira mais em quem bate mais. Quem fica sem vida cai, vai para o hospital por 4 horas e pode voltar uma vez se for curado antes.</li>
  <li>Com menos de 30% da vida, ele entra em fúria e fere muito mais.</li>
  <li>A % de dano da sua vila define os prêmios. O chefe precisa cair para os prêmios completos.</li></ul></details>;

/** Escolher até 4 jutsus de um ninja. Vale para todos os raids. */
export function Jutsus({ id, boss, onClose, onSave }: { id: number; boss: Boss | null; onClose: () => void; onSave?: (mv: Golpe[], cds: Record<string, number>) => void }) {
  const { state, toast } = useGame(), s = state!, x = s.residents.find((q) => q.id === id), { data } = useRpc<{ all: Golpe[]; on: string[]; pow: number }>("kv_raid_kit", { p_id: id }, 600000), [on, setOn] = useState<string[] | null>(null), [busy, setBusy] = useState(false), l = on ?? data?.on ?? [];
  const troca = (n: string) => setOn(l.includes(n) ? l.filter((q) => q !== n) : l.length < 4 ? [...l, n] : l);
  return <Modal open onClose={onClose} title={`Jutsus de ${x?.name ?? "ninja"}`}>{!data ? <p className="text-sm text-stone-500">Abrindo os jutsus…</p> : <div className="space-y-3" data-escolhe-jutsus>
    <p className="text-xs text-stone-400">Escolha até 4 para levar aos raids. Rank alto bate mais forte e demora mais para recarregar.{boss && <> {boss.name} teme <b>{boss.weak}</b>.</>} <b className="text-orange-300">{l.length} de 4</b></p>
    <div className="grid max-h-[56vh] gap-1.5 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2">{data.all.map((g) => { const m = l.includes(g.n); return <button key={g.n} data-opcao={g.n} aria-pressed={m} disabled={!m && l.length >= 4} onClick={() => troca(g.n)} className={`rounded-lg border p-2 text-left text-xs disabled:opacity-40 ${m ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`} style={{ borderLeft: `3px solid ${corDoGolpe(g.n)}` }}>
      <span className="flex items-center font-semibold"><Rank rk={g.rk} />{g.own && <span className="mr-1 text-amber-300">★</span>}{g.n}</span><span className="mt-0.5 block tabular-nums text-stone-400">{fmt(Math.max(1, Math.round(data.pow * 0.1 * g.p)))} de dano · recarrega em {g.cd}s{g.w && <b className="text-emerald-300"> · efetivo</b>}</span></button>; })}</div>
    <button className="btn w-full" data-salvar-jutsus disabled={busy || !on || !l.length} onClick={async () => { setBusy(true); try { const v = await rpc<{ mv: Golpe[]; cds: Record<string, number> }>("kv_raid_set", { p_id: id, p_moves: l }); onSave?.(v.mv, v.cds); toast("Jutsus escolhidos.", "ok"); onClose(); } catch (e) { toast((e as Error).message, "err"); } setBusy(false); }}>Salvar jutsus</button></div>}</Modal>;
}

/** Antes do raid: tocar em um jounin para escolher os jutsus dele. */
export function Preparar({ boss }: { boss: Boss | null }) {
  const s = useGame().state!, [ver, setVer] = useState<number | null>(null), l = s.residents.filter((x) => x.status === "morador" && x.role === "ninja" && x.rank >= 2 && !x.is_kage && x.age >= 14).sort((a, b) => b.power - a.power);
  if (!l.length) return null;
  return <section className="panel space-y-2" data-preparar><div><h2 className="font-bold">Jutsus do seu time</h2><p className="text-xs text-stone-400">Toque em um jounin para escolher os 4 jutsus que ele leva. Quem você não mexer leva os 4 mais fortes.</p></div>
    <div className="flex flex-wrap gap-1.5">{l.map((x) => <button key={x.id} data-preparo={x.id} onClick={() => setVer(x.id)} className="flex items-center gap-1.5 rounded-full border border-stone-700 py-0.5 pl-0.5 pr-2.5 text-xs hover:border-orange-500"><Avatar r={x} clan={s.clans.find((c) => c.id === x.clan_id) ?? null} size={28} /><span translate="no">{x.name}</span></button>)}</div>
    {ver !== null && <Jutsus id={ver} boss={boss} onClose={() => setVer(null)} />}</section>;
}
