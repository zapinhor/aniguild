"use client";
import { ritmo } from "@/lib/apoio";
import { vidaTxt } from "@/lib/luta/vida";
import { Genes } from "@/components/Genes";
import { TreinoSannin } from "@/components/Evolucao";
import { OlhoPainel } from "@/components/Olho";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { KageClanPanel } from "@/components/KageClan";
import { FotoMorador } from "@/components/FotoMorador";
import { KageEditor } from "@/components/KageEditor";
import { KageFerido } from "@/components/KageFerido";
import { Avatar, Attrs, Bar, ClanTag, Item, Modal, RetratoGrande, RushButton, Tabs, TierTag } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { ATTRS, ATTR_COLOR, ago, fmt, roleLabel, sageOf, until, type Attr, type GameState, type Resident } from "@/lib/kv";

type Place = { key: string; name: string; land: string; minutes: number; power: number; waves: string[]; ryo: number; xp: number; attr: Attr; items?: Record<string, number> };
type Defs = { treinos: Record<string, { name: string; desc: string }>; intensidades: { name: string; minutes: number; ryo: number; xp: number; risk: number }[]; tecnicas: Record<string, { name: string; desc: string }>; lugares: Place[] };
type Report = { kind: "treino" | "batalha"; code: string; level?: number; gain: number; xp: number; hurt: boolean; at: string; up: number | null; hp_max?: number; afk?: boolean; win?: boolean; first?: boolean; rounds?: { foe: string; dmg: number; hp: number; won: boolean; mv?: string }[]; power?: number; need?: number; ryo?: number; items?: Record<string, number>; attr?: Attr };
type AfkPlan = { from: number; to: number; h: number; ryo: number; xp: number };
export type MyKage = { id: number | null; level: number; xp: number; xp0: number; xp1: number; cap: number; campo: number; points: number; skills: Record<string, number>; cleared: string[]; wins: number; losses: number; power: number;
  act: { kind: "treino" | "batalha"; code: string; level: number | null; start: string; end: string; afk?: AfkPlan | null } | null; afk?: Record<string, AfkPlan>; gains: Record<string, number[]>; chances: Record<string, number>; reports: Report[]; defs: Defs };
const NAME: Record<string, string> = { atk: "Ataque", def: "Resistência", chakra: "Chakra", intel: "Inteligência", speed: "Velocidade", charisma: "Carisma" };
const AFK = 4;   // quarto modo de treino, depois de Leve, Puxado e Extremo
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);
const tone = (c: number) => (c >= 70 ? "text-emerald-400" : c >= 35 ? "text-amber-300" : "text-red-400");

export default function MeuKage() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const { data: k, reload } = useRpc<MyKage>("kv_my_kage");
  const [tab, setTab] = useState<"treino" | "batalha" | "tecnicas">("treino");
  const [lv, setLv] = useState(1);
  const [rep, setRep] = useState<Report | null>(null);
  const [visual, setVisual] = useState<string | null>(null), [foto, setFoto] = useState(false);
  useEffect(() => { setVisual(new URLSearchParams(location.search).get("editar")); }, []);
  const r = s.residents.find((x) => x.id === k?.id);
  const end = k?.act?.end;
  useEffect(() => { if (!end) return; const t = setTimeout(reload, Math.max(1000, new Date(end).getTime() - Date.now() + 1500)); return () => clearTimeout(t); }, [end, reload]);
  if (!k) return <p className="text-stone-500">Carregando…</p>;
  if (!k.id || !r) return <div><h1 className="h1">Meu Kage</h1><div className="panel text-sm">A vila está sem Kage. <Link href="/moradores/" className="btn btn-sm mt-3">Escolher um sucessor</Link></div></div>;

  const t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  const why = k.act ? null : t(r.busy_until) > now ? `fora da vila por mais ${until(r.busy_until!, now)}` : t(r.injured_until) > now ? `ferido, volta em ${until(r.injured_until!, now)}` : t(r.rest_until) > now ? `descansando por mais ${until(r.rest_until!, now)}` : null;
  const locked = !!k.act || !!why, ferido = !k.act && t(r.injured_until) > now;
  const place = (c: string) => k.defs.lugares.find((p) => p.key === c);
  const actName = k.act ? (k.act.kind === "treino" ? k.defs.treinos[k.act.code].name : place(k.act.code)!.name) : "";
  const it = k.defs.intensidades[lv - 1], afk = k.act?.afk ?? null;
  const afkNow = afk && k.act ? afk.from + Math.floor((afk.to - afk.from) * Math.min(1, Math.max(0, (now - t(k.act.start)) / (t(k.act.end) - t(k.act.start))))) : 0;
  const go = async (fn: string, args: Record<string, unknown>, ok: string) => { await act(fn, args, ok); reload(); };

  return (
    <div>
      <h1 className="h1">Meu Kage</h1>
      <p className="sub">Treine e lute sozinho para ficar mais forte. O Kage não morre nas batalhas solo, mas derrotas deixam ferido. Só uma coisa por vez; enquanto treina ou viaja, ele não defende a vila.</p>
      {ferido && <KageFerido r={r} onHeal={reload} />}
      <KageClanPanel />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="panel space-y-3">
            <div className="flex items-center gap-3"><RetratoGrande r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={72} />
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-1.5"><b className="text-lg leading-tight">{r.name}</b><TierTag r={r} /></div><div className="text-xs text-stone-400">{roleLabel(r)} · {Math.floor(r.age)} anos</div><ClanTag clan={s.clans.find((c) => c.id === r.clan_id)} kekkei={r.kekkei} olho={r.olho} id={r.id} /></div></div>
            <div className="grid grid-cols-2 gap-2"><button className="btn-ghost btn-sm" onClick={() => setVisual("cabelo")}>Mudar aparência</button><button className="btn-ghost btn-sm" onClick={() => setFoto(true)}><Icon name="camera" size={15} />Usar uma foto</button></div>
            {visual && <KageEditor r={r} country={s.village.country} aba={visual} onClose={() => setVisual(null)} />}
            <Modal open={foto} onClose={() => setFoto(false)} title={`Fotos de ${r.name}`}><FotoMorador r={r} onDone={() => setFoto(false)} /></Modal>
            <div><div className="mb-1 flex justify-between text-xs"><b className="text-orange-300">Nível {k.level}</b><span className="tabular-nums text-stone-400">{k.level >= 30 ? "nível máximo" : `${fmt(k.xp - k.xp0)}/${fmt(k.xp1 - k.xp0)} XP`}</span></div><Bar value={k.xp - k.xp0} max={k.xp1 - k.xp0} color="#f97316" /></div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs text-stone-500"><div className="rounded-lg bg-stone-950 p-1.5"><b className="block text-base text-stone-100">{fmt(k.power)}</b>poder</div><div className="rounded-lg bg-stone-950 p-1.5"><b className="block text-base text-emerald-300">{k.wins}</b>vitórias</div><div className="rounded-lg bg-stone-950 p-1.5"><b className="block text-base text-red-300">{k.losses}</b>derrotas</div></div>
            <Attrs r={r} />
            <Genes r={{ ...r, ev: 3 * (k.level - 1) }} />
            {sageOf(s, r) && <div className="rounded-lg border border-amber-900/60 bg-amber-950/10 p-3"><TreinoSannin t={sageOf(s, r)!} texto /></div>}
            <OlhoPainel r={r} meu />
            <Link href={`/moradores/?id=${r.id}`} className="btn-ghost btn-sm mt-2">Ver golpes e jutsus</Link>
            <p className="text-[11px] text-stone-500">Limite de cada atributo: {k.cap} (sobe 4 por nível). Vira jounin no nível 5, jounin de elite no 12 e sannin no 20.</p>
          </div>
          {k.reports.length > 0 && <div className="panel space-y-1.5"><h2 className="text-sm font-bold">Últimos resultados</h2>{k.reports.map((x, i) => (
            <button key={i} disabled={x.kind === "treino"} onClick={() => setRep(x)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${x.kind === "treino" ? "bg-stone-950/60" : x.win ? "bg-emerald-950/40 hover:bg-emerald-950/70" : "bg-red-950/40 hover:bg-red-950/70"}`}>
              <span className="min-w-0 flex-1 truncate">{x.kind === "treino" ? `${x.afk ? "Treino AFK" : k.defs.treinos[x.code].name}: +${x.gain} ${NAME[x.code].toLowerCase()}` : `${x.win ? "Venceu" : "Perdeu"} em ${place(x.code)?.name}`}{x.up ? <b className="text-orange-300"> · nível {x.up}!</b> : null}</span><span className="shrink-0 text-stone-500">{ago(x.at)}</span></button>))}</div>}
        </div>

        <div className="space-y-3">
          {k.act && <div className="panel space-y-2 border-orange-700">
            <div className="flex items-center justify-between gap-2"><b>{afk ? "Treino AFK: " : k.act.kind === "treino" ? "Treinando: " : "Lutando em: "}{actName}</b><span className="flex shrink-0 items-center gap-1 text-sm text-amber-300"><Icon name="clock" size={14} />{until(k.act.end, now)}</span></div>
            <Bar value={now - t(k.act.start)} max={t(k.act.end) - t(k.act.start)} color="#f97316" />
            {afk && <div data-afk className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span><span style={{ color: ATTR_COLOR[k.act.code as Attr] }}>{NAME[k.act.code]}</span> <b className="tabular-nums">{afkNow}</b> de {afk.to} <span className="text-xs text-emerald-300">(+{afkNow - afk.from} até agora)</span></span>
              <button className="btn-ghost btn-sm" onClick={() => go("kv_kage_afk_stop", {}, "Treino AFK encerrado. O ryō que sobrou voltou.")}>Parar treino</button>
              <p className="basis-full text-xs text-stone-400">Continua sozinho com o jogo fechado. Se parar antes, você fica com o que já ganhou e o ryō não usado volta. Enquanto treina, o Kage não defende a vila.</p></div>}
            {!afk && <div className="flex flex-wrap items-center gap-2"><RushButton end={k.act.end} now={now} scrolls={s.village.scrolls} onClick={async () => { const x = await act<Report>("kv_kage_now"); reload(); if (x?.kind === "batalha") setRep(x); }} />{k.act.kind === "batalha" && <Link href="/ao-vivo/?op=kage" className="btn-ghost btn-sm"><Icon name="aovivo" size={14} />Assistir no mapa</Link>}</div>}
          </div>}
          {why && !why.startsWith("ferido") && <div className="panel border-amber-800 text-sm text-amber-200">O Kage está {why}.</div>}
          <Tabs value={tab} onChange={setTab} items={[["treino", "Treinar"], ["batalha", "Lutar sozinho"], ["tecnicas", `Técnicas${k.points > 0 ? ` (${k.points})` : ""}`]]} />

          {tab === "treino" && <div className="space-y-3">
            <div className={`grid gap-2 ${k.afk ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>{k.defs.intensidades.map((x, i) => (
              <button key={x.name} onClick={() => setLv(i + 1)} className={`rounded-xl border p-2.5 text-left text-xs ${lv === i + 1 ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="block text-sm">{x.name}</b><span className="text-stone-400">{dur(Math.round(x.minutes * ritmo(s)))} · {x.ryo} ryō{x.risk > 0 && <><br /><span className="text-red-300">{Math.round(x.risk * 100 * (1 - 0.15 * (k.skills.vigor ?? 0)))}% de se machucar</span></>}</span></button>))}
              {k.afk && <button onClick={() => setLv(AFK)} className={`rounded-xl border p-2.5 text-left text-xs ${lv === AFK ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="block text-sm">Treino AFK</b><span className="text-stone-400">até o limite · 40 ryō/h<br /><span className="text-emerald-300">sem risco</span></span></button>}</div>
            {lv === AFK && <p className="text-xs text-stone-400">Escolha um atributo e o Kage treina sozinho até o limite do nível dele, mesmo com o jogo fechado. Cada atributo leva no máximo 28 h, então os seis cabem em uma semana. Dá 10 XP por hora e pode ser parado quando quiser. Leve, Puxado e Extremo rendem mais XP e podem ser terminados na hora com pergaminhos.</p>}
            {k.campo > 0 && <p className="text-xs text-emerald-300">Campo de Treino nível {k.campo}: +{k.campo * 10}% de {lv === AFK ? "velocidade" : "ganho"}.</p>}
            <div className="grid gap-2 sm:grid-cols-2">{ATTRS.map((a) => { const p = lv === AFK ? k.afk?.[a] : undefined, g = p ? p.to - p.from : k.gains[a][lv - 1], d = k.defs.treinos[a], custo = p ? p.ryo : it?.ryo ?? 0; return (
              <div key={a} className="panel flex items-center gap-3 !p-3"><div className="min-w-0 flex-1"><b className="text-sm">{d.name}</b><div className="text-[11px] text-stone-500">{d.desc}</div><div className="mt-1 text-xs"><span style={{ color: ATTR_COLOR[a] }}>{NAME[a]}</span> {r[a]} → <b className="text-emerald-300">{r[a] + g}</b>{p && g > 0 && <span className="text-stone-400"> · {dur(Math.max(1, Math.round(p.h * 60 * ritmo(s))))} · {fmt(p.ryo)} ryō</span>}</div></div>
                <button className="btn btn-sm" disabled={locked || g === 0 || s.village.ryo < custo} title={g > 0 && s.village.ryo < custo ? `Precisa de ${fmt(custo)} ryō` : ""} onClick={() => (p ? go("kv_kage_afk_start", { p_attr: a }, `${r.name} começou o treino AFK: ${d.name}.`) : go("kv_kage_train", { p_attr: a, p_level: lv }, `${r.name} começou: ${d.name}.`))}>{g === 0 ? "No limite" : p ? "Até o limite" : "Treinar"}</button></div>); })}</div>
          </div>}

          {tab === "batalha" && <div className="space-y-2">{k.defs.lugares.map((p, i) => { const won = k.cleared.includes(p.key), open = i === 0 || k.cleared.includes(k.defs.lugares[i - 1].key), c = k.chances[p.key]; return (
            <div key={p.key} className={`panel !p-3 ${won ? "!border-emerald-900" : ""} ${open ? "" : "opacity-50"}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-black ${won ? "bg-emerald-900 text-emerald-100" : "bg-stone-800 text-stone-300"}`}>{won ? "✓" : i + 1}</span>
                <div className="min-w-0 flex-1"><b>{p.name}</b> <span className="text-xs text-stone-500">{p.land}</span><div className="text-[11px] text-stone-400">{p.waves.join(" → ")}</div></div>
                <div className="text-right"><div className={`text-lg font-black tabular-nums ${tone(c)}`}>{Math.min(99, Math.max(1, c))}%</div><div className="text-[10px] text-stone-500">chance · pede {p.power}</div></div>
                <button className="btn btn-sm" disabled={locked || !open} onClick={() => go("kv_kage_battle", { p_place: p.key }, `${r.name} partiu sozinho para ${p.name}.`)}>{open ? `Lutar (${dur(Math.round(p.minutes * ritmo(s)))})` : "Bloqueado"}</button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-400"><Item k="ryo" q={Math.round(p.ryo * (1 + 0.15 * (k.skills.fortuna ?? 0)) * (won ? 1 : 2))} s={s} />{Object.entries(p.items ?? {}).map(([x, q]) => <Item key={x} k={x} q={q} s={s} />)}<span>+{p.xp} XP</span><span style={{ color: ATTR_COLOR[p.attr] }}>+{won ? 1 : 3} {NAME[p.attr].toLowerCase()}</span>{!won && <span className="text-orange-300">primeira vitória: ryō em dobro e 1 pergaminho</span>}</div>
            </div>); })}</div>}

          {tab === "tecnicas" && <div className="space-y-2"><p className="text-sm text-stone-400">Cada nível dá 1 ponto. Você tem <b className="text-orange-300">{k.points}</b> para usar. Pontos usados não voltam.</p>
            {Object.entries(k.defs.tecnicas).map(([c, d]) => { const n = k.skills[c] ?? 0; return (
              <div key={c} className="panel flex items-center gap-3 !p-3"><div className="min-w-0 flex-1"><b className="text-sm">{d.name}</b><div className="text-xs text-stone-400">{d.desc}, por ponto</div><div className="mt-1.5 flex gap-1">{[1, 2, 3, 4, 5].map((x) => <span key={x} className={`h-1.5 w-7 rounded-full ${x <= n ? "bg-orange-500" : "bg-stone-800"}`} />)}</div></div>
                <button className="btn btn-sm" disabled={k.points < 1 || n >= 5} onClick={() => go("kv_kage_skill", { p_skill: c }, `${d.name} subiu para ${n + 1}.`)}>{n >= 5 ? "Máximo" : "Aprender"}</button></div>); })}</div>}
        </div>
      </div>
      <Modal open={!!rep} onClose={() => setRep(null)} title={rep ? place(rep.code)?.name : ""}>{rep && <Battle key={rep.at + rep.code} x={rep} r={r} s={s} />}</Modal>
    </div>);
}

// repetição da luta, onda por onda
function Battle({ x, r, s }: { x: Report; r: Resident; s: GameState }) {
  const rounds = x.rounds ?? [];
  const [n, setN] = useState(0);
  useEffect(() => { if (n >= rounds.length) return; const t = setTimeout(() => setN(n + 1), 900); return () => clearTimeout(t); }, [n, rounds.length]);
  const hp = n ? rounds[n - 1].hp : 100, over = n >= rounds.length;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3"><Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={52} /><div className="flex-1"><div className="mb-1 flex justify-between text-xs"><b>{r.name}</b><span className="tabular-nums">{vidaTxt(hp, x.hp_max ?? null)}</span></div><Bar value={hp} color={hp > 50 ? "#10b981" : hp > 20 ? "#f59e0b" : "#ef4444"} /></div></div>
      <div className="space-y-1.5">{rounds.slice(0, n).map((w, i) => <div key={i} className={`kv-pop flex items-center justify-between rounded-lg px-3 py-2 text-xs ${w.won ? "bg-stone-900" : "bg-red-950/60"}`}><span>{w.won ? <>Derrotou <b>{w.foe}</b>{w.mv && <span className="text-amber-200"> com {w.mv}</span>}</> : <>Caiu diante de <b>{w.foe}</b></>}</span><span className="tabular-nums text-red-300">−{x.hp_max ? `${Math.round((Math.min(w.dmg, (i ? rounds[i - 1].hp : 100)) * x.hp_max) / 100)} HP` : `${w.dmg}%`}</span></div>)}</div>
      {over ? <div className={`kv-pop rounded-xl border p-3 ${x.win ? "border-emerald-800 bg-emerald-950/30" : "border-red-900 bg-red-950/30"}`}><b>{x.win ? (x.first ? "Primeira vitória aqui!" : "Vitória!") : "Derrota"}</b>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">{!!x.ryo && <Item k="ryo" q={x.ryo} s={s} />}{Object.entries(x.items ?? {}).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}<span>+{x.xp} XP</span>{x.gain > 0 && x.attr && <span style={{ color: ATTR_COLOR[x.attr] }}>+{x.gain} {NAME[x.attr].toLowerCase()}</span>}{x.first && <span className="text-orange-300">+1 pergaminho</span>}{x.hurt && <span className="text-amber-300">voltou ferido</span>}{x.up ? <b className="text-orange-300">subiu para o nível {x.up}!</b> : null}</div></div>
        : <button className="btn-ghost btn-sm" onClick={() => setN(rounds.length)}>Pular</button>}
    </div>);
}
