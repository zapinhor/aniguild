"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BattleScene, events, foeName, type Foe, type Op, type Theme } from "@/components/BattleScene";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { until, type GameState } from "@/lib/kv";

// Como cada missão aparece na cena
const MISSION: Record<string, { theme: Theme; foe: Foe | null; boss: Foe | null; bossName?: string; enc: number; per: number; wagon?: boolean; harvest?: boolean }> = {
  d_gato: { theme: "vila", foe: null, boss: "gato", bossName: "Tora, o gato fujão", enc: 0, per: 0 },
  d_colheita: { theme: "campo", foe: null, boss: null, enc: 0, per: 0, harvest: true },
  d_escolta: { theme: "campo", foe: "bandido", boss: null, enc: 2, per: 1, wagon: true },
  c_bandidos: { theme: "campo", foe: "bandido", boss: "bandido", bossName: "Chefe dos bandidos", enc: 3, per: 2 },
  c_ponte: { theme: "ilha", foe: "ninja", boss: "ninja", bossName: "Espadachim da névoa", enc: 2, per: 2, wagon: true },
  c_fronteira: { theme: "fronteira", foe: "ninja", boss: null, enc: 3, per: 2 },
  b_espiao: { theme: "noite", foe: "ninja", boss: "ninja", bossName: "Líder do esconderijo", enc: 3, per: 2 },
  b_refem: { theme: "noite", foe: "ninja", boss: "ninja", bossName: "Sequestrador", enc: 3, per: 3 },
  a_renegado: { theme: "montanha", foe: "lobo", boss: "ninja", bossName: "Ninja renegado do Livro Bingo", enc: 3, per: 2 },
  a_daimyo: { theme: "campo", foe: "ninja", boss: "ninja", bossName: "Assassino contratado", enc: 4, per: 3, wagon: true },
  s_bijuu: { theme: "fronteira", foe: "sombra", boss: "bijuu", bossName: "Besta com cauda", enc: 2, per: 2 },
};
const REGION: Record<string, { foe: Foe; boss: Foe | null; bossName?: string; danger: number }> = {
  campo: { foe: "bandido", boss: null, danger: 1 }, floresta: { foe: "fera", boss: "fera", bossName: "Animal gigante", danger: 1 },
  montanha: { foe: "lobo", boss: null, danger: 2 }, ruinas: { foe: "sombra", boss: "sombra", bossName: "Guardião do selo", danger: 3 },
  fronteira: { foe: "ninja", boss: "ninja", bossName: "Capitão da patrulha", danger: 3 }, covil: { foe: "sombra", boss: "fera", bossName: "Dono do covil", danger: 4 },
  ilha: { foe: "bandido", boss: "ninja", bossName: "Pirata ninja", danger: 2 }, ruina_vila: { foe: "bandido", boss: "bandido", bossName: "Líder dos saqueadores", danger: 2 },
};

function buildOps(s: GameState, now: number): Op[] {
  const res = (ids: number[]) => ids.map((id) => s.residents.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r);
  const recent = (end: string, done: boolean) => !done || now - new Date(end).getTime() < 20 * 60 * 1000;
  const ms: Op[] = s.missions.filter((m) => recent(m.ends_at, m.done)).map((m) => {
    const c = MISSION[m.code] ?? { theme: "campo" as Theme, foe: "bandido" as Foe, boss: null, enc: 2, per: 2 };
    return { key: `m${m.id}`, kind: "missao", title: s.defs.missions[m.code]?.name ?? m.code, start: new Date(m.started_at).getTime(), end: new Date(m.ends_at).getTime(),
      seed: m.id * 31 + 7, ninjas: res(m.ninja_ids), clans: s.clans, theme: c.theme, foe: c.foe, boss: c.boss, bossName: c.bossName,
      encounters: c.enc, perFight: c.per, wagon: c.wagon, harvest: c.harvest, done: m.done, ok: m.result?.ok ?? null };
  });
  const es: Op[] = (s.expeditions ?? []).filter((e) => recent(e.ends_at, e.done)).map((e) => {
    const kind = (e as { kind?: string }).kind ?? "campo"; const c = REGION[kind] ?? REGION.campo;
    return { key: `e${e.id}`, kind: "expedicao", title: `Expedição: ${e.region}`, start: new Date(e.started_at).getTime(), end: new Date(e.ends_at).getTime(),
      seed: e.id * 17 + 3, ninjas: res(e.ninja_ids), clans: s.clans, theme: (kind as Theme) in THEMES ? (kind as Theme) : "campo", foe: c.foe, boss: c.boss, bossName: c.bossName,
      encounters: Math.min(4, 1 + c.danger), perFight: Math.min(3, 1 + Math.floor(c.danger / 2)), done: e.done, ok: e.result?.ok ?? null };
  });
  return [...ms, ...es].sort((a, b) => Number(a.done) - Number(b.done) || a.end - b.end);
}
const THEMES: Record<string, 1> = { campo: 1, floresta: 1, montanha: 1, ruinas: 1, fronteira: 1, covil: 1, ilha: 1, noite: 1, vila: 1, ruina_vila: 1 };

export default function AoVivo() {
  const { state, now } = useGame();
  const s = state!;
  const ops = useMemo(() => buildOps(s, now), [s, now]);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { setSel(new URLSearchParams(window.location.search).get("op")); }, []);
  const op = ops.find((o) => o.key === sel) ?? ops[0];
  const [p, setP] = useState(0);
  const onFrame = useCallback((x: number) => setP(Math.round(x * 2000) / 2000), []);
  const log = op ? events(op, p) : [];

  return (
    <div>
      <h1 className="h1">Ao vivo</h1>
      <p className="sub">Acompanhe em tempo real suas equipes em missões e expedições: a viagem, as emboscadas e a batalha final. O resultado chega quando o tempo acaba.</p>
      {!op ? (
        <div className="panel text-center">
          <p className="text-stone-400">Nenhuma equipe fora da vila agora.</p>
          <div className="mt-3 flex justify-center gap-2"><Link href="/missoes/" className="btn btn-sm">Enviar missão</Link><Link href="/expedicoes/" className="btn-ghost btn-sm">Explorar</Link></div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border-2 border-stone-700 bg-stone-950 shadow-xl">
              <div className="flex items-center justify-between gap-2 bg-stone-900 px-3 py-2 text-sm">
                <b className="truncate">{op.title}</b>
                <span className="flex shrink-0 items-center gap-1 text-amber-300"><Icon name="clock" size={14} />{op.done ? (op.ok ? "concluída" : "falhou") : now >= op.end ? "voltando…" : until(new Date(op.end).toISOString(), now)}</span>
              </div>
              <BattleScene key={op.key} op={op} onFrame={onFrame} />
            </div>
            <div className="panel">
              <h2 className="mb-1.5 text-sm font-bold">Diário da equipe</h2>
              <ul className="space-y-0.5 text-xs">{log.slice(-7).reverse().map((l, i) => <li key={log.length - i} className={i === 0 ? "kv-pop text-stone-100" : "text-stone-500"}>{l}</li>)}</ul>
              {op.foe && <p className="mt-2 text-[10px] text-stone-600">Inimigos do caminho: {foeName(op.foe)}{op.boss ? ` · chefe: ${op.bossName ?? foeName(op.boss)}` : ""}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Equipes</div>
            {ops.map((o) => {
              const pct = Math.min(100, Math.max(0, ((now - o.start) / (o.end - o.start)) * 100));
              return (
                <button key={o.key} onClick={() => setSel(o.key)} className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${o.key === op.key ? "border-orange-500 bg-orange-950/30" : "border-stone-800 bg-stone-900/60 hover:border-stone-600"}`}>
                  <div className="flex items-center gap-1.5"><Icon name={o.kind === "missao" ? "missoes" : "expedicao"} size={13} /><b className="truncate">{o.title}</b>
                    {o.done && <span className={`ml-auto rounded px-1 text-[9px] font-bold ${o.ok ? "bg-emerald-900 text-emerald-200" : "bg-red-900 text-red-200"}`}>{o.ok ? "OK" : "FALHOU"}</span>}</div>
                  <div className="mt-0.5 truncate text-stone-500">{o.ninjas.map((n) => n.name).join(", ")}</div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-stone-800"><div className={`h-full ${o.done ? (o.ok ? "bg-emerald-500" : "bg-red-500") : "bg-orange-500"}`} style={{ width: `${pct}%` }} /></div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
