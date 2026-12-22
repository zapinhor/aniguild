"use client";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { BeastArt, BeastBattle, Pair, useBeasts, type BeastEvent } from "@/components/Beast";
import { Icon } from "@/components/Icon";
import { Modal, NinjaPicker } from "@/components/ui";
import { until, type Clan } from "@/lib/kv";

export default function Bestas() {
  const { state, act } = useGame(), now = useNow(), s = state!;
  const { data, reload, clock } = useBeasts();
  const [sel, setSel] = useState<number[] | null>(null), [open, setOpen] = useState(false), [play, setPlay] = useState<number | null>(null);
  if (!data) return <div><h1 className="h1">Bestas com cauda</h1><p className="text-stone-500">Carregando…</p></div>;
  const e = data.event, b = e && data.beasts.find((x) => x.tails === e.tails), own = data.beasts.find((x) => x.village_id === data.me) ?? null;
  const clan = (id: number | null): Clan | null => s.clans.find((c) => c.id === id) ?? null;
  const picked = sel ?? e?.mine ?? [], t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  const raging = own && t(own.unleashed_until) > clock, resting = own && t(own.ready_at) > clock;
  const send = async (ids: number[]) => { const r = await act("kv_beast_enter", { p_event: e!.id, p_ninjas: ids }, ids.length ? "Dupla inscrita! Boa sorte." : "Inscrição retirada."); if (r !== null) { setSel(null); setOpen(false); reload(); } };
  const last = data.last;
  return (
    <div className="space-y-4">
      <div><h1 className="h1">Bestas com cauda</h1>
        <p className="sub !mb-0">Elas nunca chegam pela entrada da vila nem pela convocação. Quando uma aparece, cada vila manda 2 ninjas; quem selar a besta ganha uma arma militar. O limite é <b>uma por vila</b>.</p></div>

      {own && <section className="panel flex flex-wrap items-center gap-4" style={{ borderColor: own.color }}>
        <BeastArt b={own} className="h-40 w-28 shrink-0" hurt={!!raging} />
        <div className="min-w-0 flex-1 basis-56"><div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Arma militar da vila</div><b className="text-lg">{own.name} <span className="text-sm font-normal text-stone-400">· {own.alias}</span></b>
          <p className="text-sm text-stone-300">Ataque e defesa <b className="text-emerald-300">+{raging ? 50 + 5 * own.tails : 15 + 2 * own.tails}%</b>{raging ? ` por mais ${until(own.unleashed_until, clock)}` : " o tempo todo"}.</p>
          <p className="text-xs text-stone-500">Soltar a besta sobe o bônus para +{50 + 5 * own.tails}% por 2 horas, contando ataques que chegarem nesse tempo. Depois ela descansa 3 dias.</p></div>
        <button className="btn" disabled={!!resting} onClick={async () => { if (confirm(`Soltar ${own.name} por 2 horas?`)) { await act("kv_beast_unleash", {}, `${own.name} foi solta!`); reload(); } }}>{raging ? "Solta agora" : resting ? `Descansa ${until(own.ready_at, clock)}` : `Soltar ${own.name}`}</button>
      </section>}

      {e && b && (e.status === 1 && e.t0 ? <section className="panel border-red-900"><h2 className="mb-3 flex items-center gap-2 font-bold"><span className="kv-pulse rounded bg-red-600 px-1.5 py-0.5 text-[10px] uppercase text-white">ao vivo</span>{e.title}</h2><BeastBattle e={e} b={b} clock={clock} me={data.me} /></section> : (
        <section className="panel overflow-hidden" style={{ borderColor: b.color + "88", background: `radial-gradient(circle at 20% 10%, ${b.color}22, transparent 55%), #0c0a09` }}>
          <div className="grid items-center gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
            <BeastArt b={b} className="mx-auto aspect-[225/350] w-full max-w-[220px]" />
            <div className="space-y-2">
              {e.theme === "natal" && <span className="rounded bg-red-700 px-2 py-0.5 text-[10px] font-bold uppercase">Evento de Natal</span>}
              <h2 className="font-ninja text-xl">{e.title}</h2>
              <p className="text-sm text-stone-300">{b.name}, a besta de {b.alias}. {b.about}</p>
              <p className="text-sm text-amber-200"><Icon name="clock" size={14} className="mr-1 inline" />{new Date(e.starts_at).toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · em {until(e.starts_at, clock)}</p>
              <ul className="space-y-0.5 text-xs text-stone-400"><li><b className="text-stone-200">1º ato:</b> todas as duplas atacam juntas por 5 minutos. A besta revida.</li><li><b className="text-stone-200">2º ato:</b> as 4 duplas de pé que mais feriram a besta lutam entre si pelo selo.</li><li>Contam o poder, a resistência e o chakra, mas a dupla mais forte não vence sempre. Quem cai fica ferido por 2 horas; ninguém morre.</li></ul>
              {own ? <p className="rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm">Sua vila já guarda {own.name}. Desta vez, só dá para assistir.</p> : <div className="flex flex-wrap gap-2 pt-1"><button className="btn" onClick={() => { setSel(e.mine?.filter((id) => s.residents.some((r) => r.id === id && r.status === "morador")) ?? []); setOpen(true); }}>{e.mine?.length ? "Trocar a dupla" : "Escolher 2 ninjas"}</button>{!!e.mine?.length && <button className="btn-ghost" onClick={() => send([])}>Retirar</button>}</div>}
            </div>
          </div>
          <div className="mt-4 border-t border-stone-800 pt-3"><h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-stone-500">Duplas inscritas ({e.entries?.length ?? 0})</h3>
            {!e.entries?.length && <p className="text-sm text-stone-500">Nenhuma ainda. Seja a primeira vila.</p>}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{e.entries?.map((x) => <div key={x.village_id} className={`flex items-center gap-3 rounded-lg border p-2 ${x.village_id === data.me ? "border-orange-700 bg-orange-950/30" : "border-stone-800 bg-stone-950/60"}`}><Pair t={{ n: x.n ?? [] }} clan={clan} /><div className="min-w-0 text-xs"><b className="block truncate text-sm">{x.name}</b><span className="block truncate text-stone-400">{x.n?.map((q) => q.name).join(" e ")}</span><span className="text-stone-500">poder {x.n?.reduce((a, q) => a + q.power, 0)} · {x.player}</span></div></div>)}</div></div>
        </section>))}

      <section className="panel"><h2 className="mb-3 font-bold">As nove bestas</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{data.beasts.map((x) => <div key={x.tails} className="rounded-xl border border-stone-800 bg-stone-950/60 p-2 text-center" style={x.village_id ? { borderColor: x.color } : {}}>
          <BeastArt b={x} className="mx-auto mb-1.5 h-36 w-full" /><b className="text-sm">{x.name}</b><div className="text-[11px] text-stone-500">{x.alias} · +{15 + 2 * x.tails}%</div><div className={`truncate text-[11px] ${x.village ? "font-bold text-amber-200" : "text-stone-500"}`}>{x.village ?? (e?.tails === x.tails ? "aparece no próximo evento" : "à solta")}</div></div>)}</div></section>

      {last && last.t0 && <section className="panel"><div className="flex flex-wrap items-center gap-3"><h2 className="font-bold">Última caçada</h2><span className="text-sm text-stone-400">{last.title} · vencida por <b className="text-amber-200">{last.winner_name}</b></span><button className="btn-ghost btn-sm ml-auto" onClick={() => setPlay(now)}><Icon name="aovivo" size={15} />Ver o replay</button></div></section>}
      {play !== null && last && <Replay e={last} now={now} from={play} me={data.me} b={data.beasts.find((x) => x.tails === last.tails)!} onClose={() => setPlay(null)} />}

      {e && <Modal open={open} onClose={() => setOpen(false)} title={`Quem enfrenta ${b?.name}?`}>
        <p className="mb-2 text-xs text-stone-400">Escolha 2. Eles seguem trabalhando normalmente até a hora da luta, e dá para trocar a dupla até lá.</p>
        <NinjaPicker s={s} now={now} value={picked} onChange={setSel} max={2} anytime />
        <button className="btn sticky bottom-0 mt-3 w-full" disabled={picked.length !== 2} onClick={() => send(picked)}>{picked.length === 2 ? "Inscrever a dupla" : `Falta${picked.length ? "" : "m"} ${2 - picked.length}`}</button>
      </Modal>}
    </div>
  );
}
// replay 5× mais rápido
function Replay({ e, now, from, me, b, onClose }: { e: BeastEvent; now: number; from: number; me: string; b: Parameters<typeof BeastBattle>[0]["b"]; onClose: () => void }) {
  return <Modal open onClose={onClose} title={e.title}><BeastBattle e={e} b={b} clock={new Date(e.t0!).getTime() + (now - from) * 5} me={me} replay /></Modal>;
}
