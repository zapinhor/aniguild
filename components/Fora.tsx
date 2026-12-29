"use client";
// "Enquanto você esteve fora": o que a vila ganhou, o que aconteceu e o que espera uma decisão.
import { TextoClas } from "./NomeCla";
import Link from "next/link";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { AVISOS, avisoDe } from "@/lib/avisos";
import { ago, fmt, roomOf } from "@/lib/kv";
import { equipesEmRisco } from "@/lib/exame";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Modal } from "./ui";

type Resumo = { since: string; missions: { ok: number; fail: number }; births: number; kinds: Record<string, number>; top: { at: string; kind: string; text: string }[] };
const duracao = (ms: number) => { const m = Math.round(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d} dia${d > 1 ? "s" : ""}${h % 24 ? ` e ${h % 24} h` : ""}` : h ? `${h} h${m % 60 ? ` e ${m % 60} min` : ""}` : `${m} min`; };
const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function Fora() {
  const { state, volta, fecharVolta } = useGame(), [r, setR] = useState<Resumo | null>(null), at = volta?.at, desde = volta?.antes.at;
  useEffect(() => {
    if (!desde) { setR(null); return; }
    let vivo = true;
    rpc<Resumo>("kv_away", { p_since: new Date(desde).toISOString() }).then((x) => { if (vivo) setR(x); }).catch(() => { if (vivo) fecharVolta(); });
    return () => { vivo = false; };
  }, [desde, at, fecharVolta]);
  if (!volta || !r || !state) return null;
  const s = state, v = s.village, a = volta.antes, now = Date.now(), k = (x: string) => r.kinds[x] ?? 0, t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  const ganhos = ([["ryo", "ryō"], ["food", "comida"], ["wood", "madeira"], ["stone", "pedra"]] as ["ryo" | "food" | "wood" | "stone", string][]).map(([c, n]) => ({ c: c as string, n, d: Math.round(v[c] - a[c]) })).concat({ c: "convocar", n: "pergaminhos", d: (v.scrolls ?? 0) - a.scrolls }).filter((x) => x.d !== 0 && !v.master);
  const novos = s.residents.filter((x) => x.status === "morador").length - a.pop;
  const fatos: [string, string, string][] = ([
    [r.missions.ok, "missoes", pl(r.missions.ok, "missão cumprida", "missões cumpridas"), "text-emerald-300"], [r.missions.fail, "missoes", pl(r.missions.fail, "missão falhou", "missões falharam"), "text-red-300"],
    [k("expedicao"), "expedicao", pl(k("expedicao"), "expedição voltou", "expedições voltaram"), ""], [r.births, "baby", pl(r.births, "nascimento", "nascimentos"), "text-pink-300"], [k("morte"), "alert", pl(k("morte"), "morte", "mortes"), "text-red-300"],
    [k("casamento"), "casamentos", pl(k("casamento"), "casamento", "casamentos"), ""], [k("construcao"), "construcoes", pl(k("construcao"), "construção pronta", "construções prontas"), ""], [k("mercado"), "mercado", pl(k("mercado"), "negócio no mercado", "negócios no mercado"), ""],
    [k("terra"), "globo", pl(k("terra"), "notícia das terras raras", "notícias das terras raras"), "text-teal-300"], [k("forja"), "martelo", pl(k("forja"), "peça saiu da forja", "peças saíram da forja"), ""],
    [novos > 0 ? novos : 0, "pop", pl(novos, "morador a mais", "moradores a mais"), ""]] as [number, string, string, string][]).filter((x) => x[0] > 0).map(([, i, l, c]) => [i, l, c]);
  // o que espera decisão agora
  const livre = (id: number) => { const x = s.residents.find((q) => q.id === id && q.status === "morador"); return !!x && t(x.busy_until) < now && t(x.injured_until) < now && t(x.rest_until) < now; };
  const paradas = s.teams.filter((q) => livre(q.leader_id) && q.member_ids.some(livre)).length, prontos = v.auto_grad ? 0 : s.residents.filter((x) => x.status === "morador" && (x.prep ?? 0) >= 100 && x.age >= 12).length;
  const viajantes = s.residents.filter((x) => x.status === "viajante").length, risco = equipesEmRisco(s).length;
  const espera = ([
    [s.incoming.length, "/guerra/", "guerra", pl(s.incoming.length, "ataque chegando", "ataques chegando")], [s.gw?.status === 1 && s.gw.order ? 1 : 0, "/grande-guerra/", "guerra", "ordem da Grande Guerra"], [s.terra ?? 0, "/terras/", "globo", pl(s.terra ?? 0, "terra rara em perigo", "terras raras em perigo")], [s.raid ? 1 : 0, "/raid/", "sword", "chefe de raid no mundo"], [risco, "/exame/", "scroll", pl(risco, "equipe pode ser desclassificada", "equipes podem ser desclassificadas")],
    [s.council.length, "/", "conselho", pl(s.council.length, "pedido do povo", "pedidos do povo")], [paradas, "/missoes/", "missoes", pl(paradas, "equipe parada", "equipes paradas")],
    [viajantes && roomOf(s) > 0 ? viajantes : 0, "/", "traveler", pl(viajantes, "viajante na entrada", "viajantes na entrada")], [prontos, "/academia/", "academia", pl(prontos, "estudante pronto", "estudantes prontos")],
    [v.jonin_picks ?? 0, "/academia/", "sword", pl(v.jonin_picks ?? 0, "jounin para nomear", "jounins para nomear")], [s.offers ?? 0, "/negocios/", "diplomacia", pl(s.offers ?? 0, "oferta", "ofertas")], [s.reserva ?? 0, "/reserva/", "reserva", pl(s.reserva ?? 0, "proposta na reserva", "propostas na reserva")]] as [number, string, string, string][]).filter((x) => x[0] > 0);
  if (!ganhos.length && !fatos.length && !r.top.length && !espera.length) return null;
  return (
    <Modal open onClose={fecharVolta} title="Enquanto você esteve fora">
      <div data-fora className="space-y-4">
        <p className="-mt-1 text-sm text-stone-400">A vila seguiu sozinha por <b className="text-stone-100">{duracao(volta.at - a.at)}</b>.</p>
        {ganhos.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{ganhos.map((g) => (
          <div key={g.c} className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950 p-2.5"><Icon name={g.c} size={20} className="text-amber-200" /><span className="leading-tight"><b className={`tabular-nums ${g.d > 0 ? "text-emerald-300" : "text-red-300"}`}>{g.d > 0 ? "+" : "−"}{fmt(Math.abs(g.d))}</b><span className="block text-[11px] text-stone-500">{g.n}</span></span></div>))}</div>}
        {fatos.length > 0 && <div className="flex flex-wrap gap-1.5 text-xs">{fatos.map(([i, l, c]) => <span key={l} className={`flex items-center gap-1.5 rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1 ${c}`}><Icon name={i} size={13} />{l}</span>)}</div>}
        {espera.length > 0 && <div><h3 className="mb-1.5 text-sm font-bold text-amber-200">Espera a sua decisão</h3>
          <div className="grid gap-1.5 sm:grid-cols-2">{espera.map(([, h, i, l]) => <Link key={l} href={h} onClick={fecharVolta} className="flex items-center gap-2 rounded-lg border border-amber-900/70 bg-amber-950/30 px-3 py-2 text-sm hover:border-amber-600"><Icon name={i} size={16} className="text-amber-300" />{l}<span className="ml-auto text-stone-500">→</span></Link>)}</div></div>}
        {r.top.length > 0 && <div><h3 className="mb-1.5 text-sm font-bold">O que aconteceu</h3>
          <div className="max-h-56 space-y-1 overflow-y-auto overscroll-contain pr-1 text-xs">{r.top.map((l, i) => <div key={i} className="flex gap-2 rounded-lg bg-stone-950 p-2"><Icon name={AVISOS[avisoDe(l.kind)].icon} size={14} className="mt-0.5 shrink-0 text-orange-300" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><TextoClas t={l.text} /></span><span className="shrink-0 text-stone-600">{ago(l.at, now)}</span></div>)}</div></div>}
        <button className="btn w-full" onClick={fecharVolta}>Continuar</button>
      </div>
    </Modal>
  );
}
