"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Avatar, Bar, Modal } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { VillageCard, type MapRegion, type Visit } from "@/components/World";
import { WorldBoard } from "@/components/WorldBoard";
import { rpc } from "@/lib/supabase";
import { AmbushPanel, AmbushResult } from "@/components/AmbushPanel";
import type { MyKage } from "@/app/kage/page";
import { VillageCrest, VillageName, flagColor, npcFlag } from "@/components/VillageCrest";
import { REL, ambushOps, buildOps, events, kageOp, npcSpot, villageDots, whereIs, worldOps, type Op, type World } from "@/lib/ops";
import { until } from "@/lib/kv";

const ICON = { missao: "missoes", expedicao: "expedicao", ataque: "guerra", invasao: "alert", emboscada: "sword", kage: "crown" } as const;
// filtros do mapa (ficam guardados no aparelho)
const WHO = [["minhas", "Minhas", "#ea580c"], ["aliado", "Aliadas", REL.aliado.c], ["amigo", "Amigas e pactos", REL.amigo.c], ["inimigo", "Inimigas", REL.inimigo.c], ["neutro", "Neutras", REL.neutro.c], ["npc", "Vilas NPC", REL.npc.c]] as const;
type F = { who: string[]; danger: boolean; land: boolean };
const ALL: F = { who: WHO.map((w) => w[0]), danger: false, land: false };
const group = (r: string) => (r === "pacto" ? "amigo" : r);

export default function AoVivo() {
  const { state, toast } = useGame();
  const now = useNow();
  const s = state!;
  const { data } = useRpc<{ me: string; regions: MapRegion[] }>("kv_map");
  const { data: world, reload } = useRpc<World>("kv_world_ops");
  const { data: kage } = useRpc<MyKage>("kv_my_kage");
  const [f, setF] = useState<F>(ALL);
  useEffect(() => { try { const x = JSON.parse(localStorage.getItem("kv-live") ?? "null"); if (x?.who) setF({ ...ALL, ...x }); } catch { /* filtro antigo inválido */ } }, []);
  const save = (n: F) => { setF(n); localStorage.setItem("kv-live", JSON.stringify(n)); };
  const enemies = useMemo(() => new Set(world?.enemies ?? []), [world]);
  const dots = useMemo(() => [...villageDots(data?.regions ?? [], s.village.id).map((d) => ({ ...d, enemy: enemies.has(d.id) })),
    ...(f.who.includes("npc") ? (world?.npcs ?? []).map((n) => ({ id: `npc${n.id}`, name: n.name, kage: "", pos: npcSpot(n.land), country: n.land, mine: false, ally: false, friend: false, npc: true, flag: npcFlag(n.name) })) : [])], [data, s.village.id, world, enemies, f.who]);
  const country = useMemo(() => new Map((data?.regions ?? []).map((g) => [g.id, g.country])), [data]);
  const minute = Math.floor(now / 60000);
  const { mineOps, others } = useMemo(() => {
    if (!data) return { mineOps: [], others: [] };
    const home = dots.find((d) => d.mine)?.pos ?? [600, 400], others = world ? worldOps(world, dots, (c) => s.defs.missions[c]?.name ?? c) : [];
    return { others, mineOps: [...kageOp(kage, s.residents.find((r) => r.is_kage), home), ...(world ? ambushOps(world, others, s, home) : []), ...buildOps(s, dots, country, Date.now())] };
  }, [s, dots, country, data, world, kage, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  // logo e cor de quem mandou a equipe
  const marca = (o: Op) => (o.kind === "invasao" ? undefined : !o.other ? s.village : o.other.village_id ? dots.find((d) => d.id === o.other!.village_id)?.flag ?? { id: o.other.village_id } : npcFlag(o.other.village));
  const count = (k: string) => (k === "minhas" ? mineOps.length : others.filter((o) => group(o.other!.relation) === k).length);
  // invasões e emboscadas em andamento aparecem sempre, mesmo com "Minhas" desligado
  const ops = useMemo(() => {
    const hunted = new Set((world?.ambushes ?? []).filter((a) => a.mine && !a.resolved).map((a) => a.mission_id));
    return [...mineOps.filter((o) => f.who.includes("minhas") || o.kind === "invasao" || o.kind === "emboscada"),
      ...others.filter((o) => hunted.has(o.other!.id) || (f.who.includes(group(o.other!.relation)) && (!f.danger || o.other!.dangerous) && (!f.land || o.other!.in_land)))];
  }, [mineOps, others, f, world]);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { setSel(new URLSearchParams(window.location.search).get("op")); }, []);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [open, setOpen] = useState(false);
  const op = ops.find((o) => o.key === sel) ?? null;
  const w = op ? whereIs(op, now) : null, log = op ? events(op, now) : [];
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;

  async function openVillage(id: string) {
    setOpen(true); setVisit(null);
    try { setVisit(await rpc<Visit>("kv_visit", { p_village: id })); } catch (e) { toast((e as Error).message, "err"); setOpen(false); }
  }

  return (
    <div>
      <h1 className="h1">Ao vivo</h1>
      <p className="sub">O mundo ninja na mesa. Cada ficha é um ninja andando pelo mapa em tempo real: os seus e os das outras vilas. Toque numa equipe para acompanhar, numa vila para visitar; arraste para mover e aproxime para ver as lutas. Missões perigosas de vilas inimigas que cruzam o seu país podem ser <b>emboscadas</b> — e as suas também, no país dos outros.</p>
      <div className="mb-3 flex flex-wrap items-center gap-1.5" data-tut="filtros">
        {WHO.map(([k, l, c]) => <button key={k} aria-pressed={f.who.includes(k)} onClick={() => save({ ...f, who: f.who.includes(k) ? f.who.filter((x) => x !== k) : [...f.who, k] })} className={`chip ${f.who.includes(k) ? "!border-stone-400 !text-stone-100" : "opacity-60"}`}><span style={{ color: c }}>●</span> {l} <b>{count(k)}</b></button>)}
        <span className="mx-1 h-4 w-px bg-stone-700" />
        <button aria-pressed={f.danger} onClick={() => save({ ...f, danger: !f.danger })} className={`chip ${f.danger ? "chip-on" : ""}`}>Só perigosas</button>
        <button aria-pressed={f.land} onClick={() => save({ ...f, land: !f.land })} className={`chip ${f.land ? "chip-on" : ""}`}>Só no meu país</button>
        <button onClick={() => save({ who: ["inimigo", "npc"], danger: true, land: true })} className="chip">Alvos de emboscada</button>
        {(f.who.length < WHO.length || f.danger || f.land) && <button onClick={() => save(ALL)} className="px-1 text-xs text-stone-400 underline">Mostrar tudo</button>}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="space-y-3">
          <WorldBoard ops={ops} dots={dots} sel={sel} onOp={setSel} onVillage={openVillage} clans={s.clans} country={s.village.country} now={now} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-400">
            {[["#dc2626", "sua vila"], ["#2563eb", "aliada"], ["#059669", "amiga"], ["#450a0a", "inimiga"], ["#57534e", "neutra"], ["#a16207", "vila NPC"]].map(([c, l]) => <span key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}
            <span className="ml-auto">✕ destino da equipe</span>
          </div>
        </div>
        <div className="space-y-3">
          {op && w && (
            <div className="panel space-y-2 border-orange-800">
              <div className="flex items-start justify-between gap-2"><b className="text-sm">{op.title}</b><button onClick={() => setSel(null)} aria-label="Fechar" className="px-1 text-lg leading-none text-stone-500 hover:text-stone-200">×</button></div>
              <div className="flex items-center justify-between text-xs"><span className={w.foes ? "font-semibold text-red-300" : "text-stone-300"}>{op.done ? (op.ok ? "concluída" : "falhou") : now >= op.end ? (op.kind === "emboscada" ? "atacando…" : "chegando à vila…") : w.phase}</span>
                {!op.done && <span className="flex items-center gap-1 text-amber-300"><Icon name="clock" size={13} />{until(new Date(op.end).toISOString(), now)}</span>}</div>
              {marca(op) && <div className="flex items-center gap-1.5 text-xs"><VillageName flag={marca(op)!} name={op.other?.village ?? s.village.name} size={24} className="font-bold" />{op.other && <span className="shrink-0" style={{ color: REL[op.other.relation].c }}>· {REL[op.other.relation].l}</span>}</div>}
              <Bar value={Math.min(100, ((now - op.start) / (op.end - op.start)) * 100)} color={op.done ? (op.ok ? "#10b981" : "#ef4444") : "#f97316"} />
              {op.ninjas.map((n) => <div key={n.id} className="flex items-center gap-2 text-xs"><Avatar r={n} clan={clan(n.clan_id)} size={28} country={op.country} /><span className="flex-1 truncate font-semibold">{n.name}</span><span className="flex items-center gap-1 text-stone-400"><Icon name="sword" size={11} />{n.power}</span></div>)}
              {op.other && <AmbushPanel key={op.key} s={s} o={op.other} mine={world?.ambushes.find((a) => a.mine && a.mission_id === op.other!.id)} onDone={reload} />}
              <div className="border-t border-stone-800 pt-2"><div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">Diário</div>
                <ul className="space-y-0.5 text-xs">{log.slice(-7).reverse().map((l, i) => <li key={log.length - i} className={i === 0 ? "text-stone-100" : "text-stone-500"}>{l}</li>)}</ul></div>
            </div>)}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Equipes no mapa</div>
            {ops.length === 0 && <div className="panel text-center text-sm text-stone-400">{mineOps.length + others.length ? "Nenhuma equipe com esses filtros." : "Nenhuma equipe fora da vila agora."}<div className="mt-3 flex justify-center gap-2"><Link href="/missoes/" className="btn btn-sm">Enviar missão</Link><Link href="/expedicoes/" className="btn-ghost btn-sm">Explorar</Link></div></div>}
            {ops.map((o) => {
              const pct = Math.min(100, Math.max(0, ((now - o.start) / (o.end - o.start)) * 100));
              return (
                <button key={o.key} onClick={() => setSel(o.key)} className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${o.key === sel ? "border-orange-500 bg-orange-950/30" : o.kind === "invasao" ? "border-red-700 bg-red-950/30" : "border-stone-800 bg-stone-900/60 hover:border-stone-600"}`}>
                  <div className="flex items-center gap-1.5">{marca(o) && <span className="grid shrink-0 place-items-center rounded-md border bg-stone-950 p-0.5" style={{ borderColor: flagColor(marca(o)!) }}><VillageCrest flag={marca(o)!} size={20} /></span>}<span style={{ color: o.other ? REL[o.other.relation].c : undefined }} className="shrink-0"><Icon name={ICON[o.kind]} size={13} /></span><b className="truncate">{o.title}</b>
                    {o.other?.dangerous && o.other.in_land && (o.other.relation === "inimigo" || o.other.relation === "npc") && o.other.ambush_at && !o.other.ambushed && <span className="ml-auto shrink-0 rounded bg-red-900 px-1 text-[9px] font-bold text-red-100">ALVO</span>}
                    {o.done && <span className={`ml-auto rounded px-1 text-[9px] font-bold ${o.ok ? "bg-emerald-900 text-emerald-200" : "bg-red-900 text-red-200"}`}>{o.ok ? "OK" : "FALHOU"}</span>}</div>
                  <div className="mt-0.5 truncate text-stone-500">{o.ninjas.map((n) => n.name).join(", ") || (o.count ? `${o.count} inimigos` : o.other ? "comboio com guardas" : "—")}</div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-stone-800"><div className={`h-full ${o.done ? (o.ok ? "bg-emerald-500" : "bg-red-500") : o.kind === "invasao" ? "bg-red-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} /></div>
                </button>);
            })}
          </div>
          {world && world.ambushes.some((a) => a.resolved) && <div className="space-y-1.5"><div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Emboscadas dos últimos dias</div>{world.ambushes.filter((a) => a.resolved && a.report).map((a) => <AmbushResult key={a.id} a={a} s={s} />)}</div>}
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={visit?.name ?? "Visitando…"}>{visit ? <VillageCard v={visit} s={s} /> : <p className="text-sm text-stone-500">Carregando…</p>}</Modal>
    </div>
  );
}
