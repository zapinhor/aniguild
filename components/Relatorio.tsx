"use client";
// Relatório completo de uma missão ou expedição: horários, o que aconteceu, quem foi e como voltou, e o que trouxe.
import { LOC } from "@/lib/idioma";
import { useEffect, useState } from "react";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { RelicIcon } from "./RelicIcon";
import { Avatar, Item, Modal } from "./ui";
import { rankName, until } from "@/lib/kv";
import { TIER, relicDef } from "@/lib/relics";
import { passos, type Passo, type Report } from "@/lib/relatorio";
import { rpc } from "@/lib/supabase";

const COR: Record<Passo["tom"], [string, string]> = { saida: ["#38bdf8", "expedicao"], caminho: ["#a8a29e", "mapa"], luta: ["#fb923c", "sword"], emboscada: ["#ef4444", "alert"], bom: ["#34d399", "missoes"], ruim: ["#f87171", "alert"], volta: ["#fbbf24", "vila"] };
const quando = (t: number) => new Date(t).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
const hhmm = (t: number) => new Date(t).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
const dura = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${Math.round(m % 60) ? ` ${Math.round(m % 60)}min` : ""}` : `${Math.max(1, Math.round(m))} min`);
const SORTE = { bem: ["voltou bem", "text-emerald-300"], ferido: ["ferido", "text-amber-300"], morto: ["morreu", "text-red-400"], capturado: ["capturado", "text-red-400"] } as const;

export function BotaoRelatorio({ kind, id }: { kind: "m" | "e"; id: number }) {
  const [on, setOn] = useState(false);
  return <><button type="button" className="btn-ghost btn-sm" data-relatorio={kind + id} onClick={() => setOn(true)}><Icon name="feed" size={14} />Relatório</button>{on && <Relatorio kind={kind} id={id} onClose={() => setOn(false)} />}</>;
}

function Relatorio({ kind, id, onClose }: { kind: "m" | "e"; id: number; onClose: () => void }) {
  const { state, toast } = useGame(), now = useNow(), s = state!, [r, setR] = useState<Report | null>(null);
  useEffect(() => { let vivo = true; rpc<Report>("kv_report", { p_kind: kind, p_id: id }).then((x) => { if (vivo) setR(x); }).catch((e) => { toast((e as Error).message, "err"); onClose(); }); return () => { vivo = false; }; }, [kind, id]); // eslint-disable-line
  const nome = r ? (r.kind === "m" ? s.defs.missions[r.code ?? ""]?.name ?? "Missão" : r.region ?? "Expedição") : kind === "m" ? "Missão" : "Expedição";
  if (!r) return <Modal open onClose={onClose} title="Relatório"><p className="py-8 text-center text-sm text-stone-500">Abrindo o pergaminho…</p></Modal>;
  const a = new Date(r.started_at).getTime(), b = new Date(r.ends_at).getTime(), ok = !!r.result?.ok, rd = relicDef(s, r.result?.relic?.code), mesmoDia = new Date(a).toDateString() === new Date(b).toDateString();
  const ganhos = Object.entries(r.loot ?? r.result ?.["loot" as never] ?? {}) as [string, number][];
  return (
    <Modal open onClose={onClose} title="Relatório">
      <div className="space-y-4 text-sm" data-relatorio-aberto>
        <div className={`rounded-xl border p-3 ${ok ? "border-emerald-800 bg-emerald-950/25" : "border-red-900 bg-red-950/25"}`}>
          <div className="flex flex-wrap items-center gap-2"><b className="text-base">{nome}</b><span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${ok ? "bg-emerald-900 text-emerald-200" : "bg-red-900 text-red-200"}`}>{ok ? "Sucesso" : r.result?.ambush ? "Emboscada" : "Fracasso"}</span>{r.auto && <span className="rounded bg-sky-950 px-1.5 py-0.5 text-[11px] font-bold text-sky-300">automática</span>}</div>
          <div className="text-xs text-stone-400">{r.team ?? "Grupo avulso"}{r.kind === "m" && s.defs.missions[r.code ?? ""] ? ` · rank ${s.defs.missions[r.code!].rank}` : ""}{r.hours ? ` · ${r.hours}h` : ""}</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-stone-400">
            <div><Icon name="expedicao" size={14} className="mx-auto mb-0.5 text-sky-300" />saída<b className="block text-sm tabular-nums text-stone-100">{quando(a)}</b></div>
            <div><Icon name="clock" size={14} className="mx-auto mb-0.5 text-stone-300" />duração<b className="block text-sm tabular-nums text-stone-100">{dura((b - a) / 60000)}</b></div>
            <div><Icon name="vila" size={14} className="mx-auto mb-0.5 text-amber-300" />volta<b className="block text-sm tabular-nums text-stone-100">{quando(b)}</b></div></div>
        </div>

        <section><h3 className="mb-2 font-bold">O que aconteceu</h3>
          <ol className="space-y-3 border-l border-stone-800 pl-4">{passos(r, nome).map((p, i) => { const [cor, ic] = COR[p.tom]; return (
            <li key={i} className="relative"><span className="absolute -left-[27px] grid h-[22px] w-[22px] place-items-center rounded-full border bg-stone-950" style={{ borderColor: cor, color: cor }}><Icon name={ic} size={12} /></span>
              <div className="flex items-baseline justify-between gap-2"><b className="min-w-0">{p.titulo}</b><span className="shrink-0 text-xs tabular-nums text-stone-400">{mesmoDia ? hhmm(p.at) : quando(p.at)}</span></div><p className="text-xs leading-relaxed text-stone-300">{p.texto}</p></li>); })}</ol></section>

        <section><h3 className="mb-2 font-bold">O que trouxeram</h3>
          {ganhos.length ? <div className="flex flex-wrap gap-x-4 gap-y-2">{ganhos.map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</div> : <p className="text-xs text-stone-400">{r.full || !ok ? "Nada desta vez." : "Os ganhos desta viagem não foram anotados: ela é de antes dos relatórios completos."}</p>}
          {!!r.prestige && <p className="mt-1.5 text-xs text-amber-200">+{r.prestige} de prestígio para a vila</p>}
          {!!r.lost && <p className="mt-1.5 text-xs text-red-300">O cofre estava cheio: {r.lost} ryō não couberam.</p>}
          {rd && <div className="mt-2 flex items-center gap-2 rounded-lg border p-1.5 text-xs" style={{ borderColor: TIER[rd.tier].c + "66" }}><RelicIcon code={r.result!.relic!.code} d={rd} size={34} /><span><b style={{ color: TIER[rd.tier].c }}>{rd.name}</b><span className="block text-stone-400">{r.result!.relic!.who} achou essa relíquia {TIER[rd.tier].l.toLowerCase()}.</span></span></div>}</section>

        <section><h3 className="mb-2 font-bold">A equipe</h3>
          {r.power !== undefined && <p className="mb-2 text-xs text-stone-400">Poder {r.power} contra dificuldade {r.diff}{(r.diff ?? 0) > 0 ? ` (${(r.power / r.diff!).toLocaleString(LOC, { maximumFractionDigits: 1 })} vezes)` : ""}{r.team_bonus ? ", com o bônus de 15% da equipe completa" : ""}. Chance de {r.result?.chance}%.</p>}
          <div className="space-y-1.5">{r.crew.map((c) => { const [t, cls] = SORTE[c.fate]; return (
            <div key={c.id} className="flex items-center gap-3 rounded-lg border border-stone-800 p-2 text-xs"><Avatar r={{ ...c, is_kage: false, role: "ninja" }} clan={s.clans.find((x) => x.id === c.clan_id) ?? null} size={34} />
              <span className="min-w-0 flex-1"><b className="block truncate text-sm">{c.name}</b><span className="text-stone-500">{rankName(c.rank)} · poder {c.power}{c.xp ? ` · +${Math.round(c.xp)} XP` : ""}</span></span>
              <span className="shrink-0 text-right">{r.full && <b className={cls}>{t}</b>}{c.injured_until && new Date(c.injured_until).getTime() > now ? <span className="block text-stone-500">cura em {until(c.injured_until, now)}</span> : c.rest_until && new Date(c.rest_until).getTime() > now ? <span className="block text-stone-500">descansa {until(c.rest_until, now)}</span> : null}</span></div>); })}</div></section>
      </div>
    </Modal>
  );
}
