"use client";
import { TextoClas } from "./NomeCla";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Item } from "./ui";
import { useRpc } from "./useRpc";
import { stock, until } from "@/lib/kv";

type Lado = { fx: { who: string; v: number; n: number }[]; approval: number };
type Info = { approval: number; every: number; next: string | null; items: Record<string, { costs: Record<string, number>; yes: Lado; no: Lado }> };
const QUEM: Record<string, [string, string]> = { todos: ["morador", "moradores"], clan: ["pessoa do clã", "pessoas do clã"], rival: ["pessoa do clã rival", "pessoas do clã rival"], pessoa: ["quem pediu", "quem pediu"], campo: ["trabalhador do campo", "trabalhadores do campo"], jovens: ["jovem", "jovens"],
  casais: ["pessoa casada", "pessoas casadas"], feridos: ["ferido", "feridos"], anciaos: ["ancião", "anciões"], criancas: ["criança", "crianças"], trabalhadores: ["trabalhador", "trabalhadores"], ninjas: ["ninja", "ninjas"] };
const sinal = (n: number, casas = 0) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(casas).replace(".", ",")}`;

// O que muda em cada resposta: felicidade de quem sente e a aprovação, na hora
function Efeito({ l, sim }: { l: Lado; sim?: boolean }) {
  const resto = !l.fx.some((f) => f.who === "todos");
  return (
    <div data-efeito={sim ? "sim" : "nao"} className={`rounded-lg border p-2 text-xs ${sim ? "border-emerald-900 bg-emerald-950/30" : "border-red-900/70 bg-red-950/20"}`}>
      <div className="flex items-baseline justify-between gap-2"><b className={sim ? "text-emerald-300" : "text-red-300"}>{sim ? "Se atender" : "Se recusar"}</b>
        <span className="text-stone-400">aprovação <b className={`tabular-nums ${l.approval > 0 ? "text-emerald-300" : l.approval < 0 ? "text-red-300" : ""}`}>{sinal(l.approval, 1)}%</b></span></div>
      <div className="mt-0.5 text-stone-400">Felicidade: {l.fx.filter((f) => f.n > 0).map((f, i) => <span key={i}>{i > 0 && ", "}<b className={f.v > 0 ? "text-emerald-200" : "text-red-200"}>{sinal(f.v)}</b> para {f.who === "pessoa" ? "quem pediu" : `${f.n} ${QUEM[f.who]?.[f.n === 1 ? 0 : 1] ?? ""}`}</span>)}
        {resto && <>{l.fx.some((f) => f.n > 0) && ", "}<b className={sim ? "text-emerald-200" : "text-red-200"}>{sim ? "+2" : "−2"}</b> para o resto da vila</>}</div>
    </div>);
}

export function Pedidos() {
  const { state, act, toast } = useGame();
  const now = useNow(), s = state!;
  const { data } = useRpc<Info>("kv_council_info");
  const responder = (id: number, ok: boolean, scroll = false) => act("kv_council_answer", { p_id: id, p_accept: ok, ...(scroll ? { p_scroll: true } : {}) }).then((r) => r && toast(String(r), ok ? "ok" : "info", { icon: "conselho" }));
  const prox = data?.next ? (new Date(data.next).getTime() > now ? `Próximo pedido em ${until(data.next, now)}.` : "Próximo pedido em alguns minutos.") : s.council.length >= 3 ? "A fila está cheia: responda para receber novos." : "";
  if (!s.council.length) return <p data-pedidos className="flex items-center gap-2 px-1 text-xs text-stone-500"><Icon name="conselho" size={14} />Nenhum pedido do povo agora. {prox}</p>;
  return (
    <div data-pedidos className="panel space-y-2 border-amber-800/70">
      <h2 className="flex flex-wrap items-center gap-x-2 font-bold"><Icon name="conselho" />Pedidos do povo <span className="text-xs font-normal text-stone-500">Um novo a cada 4 horas. Sem resposta em 1 dia, todos perdem 2 de felicidade. {prox}</span></h2>
      {s.council.map((c) => {
        const i = data?.items[c.id], costs = Object.entries(i?.costs ?? {}), falta = costs.some(([k, q]) => stock(s.village, k) < q);
        return (
          <div key={c.id} className="kv-pop rounded-xl border border-stone-700 bg-stone-950 p-3">
            <div className="flex items-start gap-3"><p className="flex-1 text-sm"><TextoClas t={c.text} /></p><span className="shrink-0 text-[11px] text-stone-500">{until(c.expires_at, now)}</span></div>
            {i && <div className="mt-2 grid gap-2 sm:grid-cols-2"><Efeito l={i.yes} sim /><Efeito l={i.no} /></div>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button className="btn btn-sm" disabled={falta} title={falta ? "Faltam recursos" : undefined} onClick={() => responder(c.id, true)}>Atender{costs.map(([k, q]) => <span key={k} className="ml-1.5"><Item k={k} q={q} need={q} s={s} /></span>)}</button>
              <button className="btn-ghost btn-sm" onClick={() => responder(c.id, false)}>Recusar</button>
              {c.code !== "vinganca" && <button className="btn-scroll" disabled={s.village.scrolls < 1} title={s.village.scrolls < 1 ? "Você não tem pergaminhos" : "Atende sem gastar recursos nem contrariar ninguém"} onClick={() => responder(c.id, true, true)}><Icon name="convocar" size={14} />Atender sem gastar · 1</button>}
            </div>
          </div>);
      })}
    </div>);
}
