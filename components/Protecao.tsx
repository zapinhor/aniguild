"use client";
// Contagem para o fim da proteção de vila nova: defesa, contas do dia e o que dá para fazer antes.
import Link from "next/link";
import { useState } from "react";
import { fmt, until } from "@/lib/kv";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Chave } from "./Chave";
import { useRpc } from "./useRpc";

export type Guarda = { until: string; new: boolean; early: number; defense: { total: number; base: number; patrol: number; wall: number; allies: number; auto: number[] }; defenders: number; risk: number | null; wages: number; tax: number; patrol: { on: boolean; n: number; day: number; total: number } };

export function Protecao() {
  const { state, act } = useGame(), now = useNow(), { data: g, reload } = useRpc<Guarda>("kv_guard"), [abre, setAbre] = useState(false), s = state!, v = s.village;
  if (!g || v.master) return null;
  const falta = new Date(g.until).getTime() - now;
  if (!g.new) return falta > 0 ? <p className="flex items-center gap-2 text-xs text-sky-300"><Icon name="shield" size={14} />Vila protegida contra ataques por mais {until(g.until, now)}.</p> : null;
  const perto = falta < 3 * 86400000, ver = abre || perto, saldo = g.tax + (g.patrol.on ? g.patrol.day : 0) - g.wages, fraca = g.risk !== null && g.defense.total < g.risk;
  return (
    <section id="protecao" data-protecao className={`panel scroll-mt-28 ${perto ? "border-sky-700" : "border-sky-950"}`}>
      <button className="flex w-full items-center gap-2 text-left" aria-expanded={ver} onClick={() => setAbre(!abre)}>
        <Icon name="shield" className="text-sky-300" /><span className="min-w-0 flex-1"><b>Proteção de vila nova: faltam {until(g.until, now)}</b>
          <span className="block text-xs text-stone-400">{fraca ? "Sua defesa ainda perde para o ataque mais forte possível." : "Sua defesa segura o ataque mais forte possível hoje."} {saldo < 0 ? "E os salários passam do que a vila ganha por dia." : ""}</span></span>
        {!perto && <span className="text-xs text-sky-300">{ver ? "esconder" : "preparar"}</span>}
      </button>
      {ver && <div className="mt-3 grid gap-3 md:grid-cols-3">
        <div className="space-y-1.5 rounded-xl bg-stone-950 p-3 text-sm"><h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Defesa</h3>
          <div className="flex justify-between"><span>Sua defesa</span><b className={fraca ? "text-red-300" : "text-emerald-300"}>{fmt(g.defense.total)}</b></div>
          <div className="flex justify-between"><span>Ataque mais forte possível</span><b>{g.risk === null ? "nenhum" : fmt(g.risk)}</b></div>
          <p className="text-[11px] text-stone-500">Os 8 melhores ninjas de uma vila de Torre parecida, que já ataca. Um saque leva 20% dos recursos.</p>
          <Chave on={!!v.auto_def} label="Defesa automática" hint="os mais fortes em casa completam a guarda" onChange={(on) => act("kv_auto_set", { p_what: "defesa", p_on: on }, on ? "Defesa automática ligada." : "Defesa automática desligada.").then(reload)} /></div>
        <div className="space-y-1.5 rounded-xl bg-stone-950 p-3 text-sm"><h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Contas de cada dia, sem o bônus</h3>
          <div className="flex justify-between"><span>Impostos ({v.tax}%)</span><b className="text-emerald-300">+{fmt(g.tax)}</b></div>
          <div className="flex justify-between"><span>Patrulha ({g.patrol.n} ninjas)</span><b className="text-emerald-300">+{fmt(g.patrol.on ? g.patrol.day : 0)}</b></div>
          <div className="flex justify-between"><span>Salários</span><b className="text-red-300">−{fmt(g.wages)}</b></div>
          <div className="flex justify-between border-t border-stone-800 pt-1"><span>Sobra</span><b className={saldo < 0 ? "text-red-300" : "text-emerald-300"}>{saldo < 0 ? "−" : "+"}{fmt(Math.abs(saldo))}</b></div>
          <p className="text-[11px] text-stone-500">{g.early > 1.01 ? `Hoje o bônus de vila nova ainda multiplica a produção por ${g.early.toFixed(1).replace(".", ",")} e cai um pouco por dia. ` : ""}Missões, expedições e mercado entram por fora.</p></div>
        <div className="space-y-1.5 rounded-xl bg-stone-950 p-3 text-sm"><h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">O que ajuda</h3>
          <ul className="space-y-1.5 text-xs text-stone-300">
            <li><Link className="underline" href="/construcoes/">Muralha nível {s.buildings.muralha?.level ?? 0}</Link>: cada nível soma 15% na defesa.</li>
            <li><Link className="underline" href="/diplomacia/">Aliança e pactos</Link>: aliado não ataca e manda reforço.</li>
            <li><Link className="underline" href="/missoes/">Enviar todas as equipes</Link>: paga os salários.</li>
            <li>Guarde menos ryō parado: gaste em obras antes do prazo.</li>
            <li>Se a sua vila atacar alguém, a proteção acaba na hora.</li></ul></div>
      </div>}
    </section>
  );
}
