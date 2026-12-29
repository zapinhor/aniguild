"use client";
// Pedidos por clã: a vila diz qual clã procura, quantos, avulsos ou casal, o gênero e quanto paga. Quem tem alguém assim oferece e quem pediu confirma.
import { TextoClas } from "./NomeCla";
import { useMemo, useState } from "react";
import { CamposTermos, TERMOS, limpos, textoTermos, totalRyo, valorItens, type Termos } from "./Contraproposta";
import { useSearch } from "./Finder";
import { useGame, useNow } from "./Game";
import { Pessoa, Separa, casado, chance, type P } from "./Morador";
import { ClanTag, Modal } from "./ui";
import { useRpc } from "./useRpc";
import { fmt, until } from "@/lib/kv";

type Sexo = "M" | "F" | null;
export type Ask = { id: number; village: string; name: string; country: string; clan_id: number; couple: boolean; sex: Sexo; n: number; total: number; ryo: number; expires_at: string; offers: number; fit: number | null };
type People = { id: string; country: string; list: P[] };
const MAX = 10;
const quem = (n: number, couple: boolean, sex: Sexo) => `${n} ${couple ? (n === 1 ? "casal" : "casais") : sex === "M" ? (n === 1 ? "homem" : "homens") : sex === "F" ? (n === 1 ? "mulher" : "mulheres") : n === 1 ? "pessoa" : "pessoas"}`;

export function PedidosCla({ asks, mine, ryo, room, torre, presos, reload, ofertas }: { asks: Ask[]; mine: Ask[]; presos: number[]; ryo: number; room: number; torre: number; reload: () => void; ofertas: () => void }) {
  const s = useGame().state!, now = useNow(), [dar, setDar] = useState<Ask | null>(null), [todos, setTodos] = useState(false);
  const lista = [...asks].sort((a, b) => Number(!!b.fit) - Number(!!a.fit) || b.id - a.id), vis = todos ? lista : lista.filter((a) => a.fit), outros = lista.length - lista.filter((a) => a.fit).length;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <Novo ryo={ryo} room={room} torre={torre} abertos={mine.length} reload={reload} />
      <div className="space-y-5">
        {mine.length > 0 && <section><h2 className="mb-2 font-bold">Seus pedidos</h2><div className="space-y-2">{mine.map((a) => <Meu key={a.id} a={a} reload={reload} ofertas={ofertas} />)}</div></section>}
        <section><h2 className="mb-2 font-bold">Pedidos de outras vilas</h2>
          <div className="grid gap-2 xl:grid-cols-2">{vis.map((a) => (
            <div key={a.id} data-pedido={a.id} className="space-y-2 rounded-xl border border-stone-800 bg-stone-900/50 p-3 text-sm">
              <div className="flex items-start justify-between gap-2"><b className="min-w-0 truncate">{a.name}</b><span className="shrink-0 text-xs text-stone-500">acaba em {until(a.expires_at, now)}</span></div>
              <div className="flex flex-wrap items-center gap-1.5"><span>quer {quem(a.n, a.couple, a.sex)} do clã</span><ClanTag clan={s.clans.find((c) => c.id === a.clan_id)} /></div>
              <div className="flex items-center justify-between gap-2"><span><b className="text-amber-200">{fmt(a.ryo)} ryō</b><span className="text-xs text-stone-400"> por {a.couple ? "casal" : "pessoa"}{a.offers ? ` · ${a.offers} ${a.offers > 1 ? "ofertas suas" : "oferta sua"} esperando` : ""}</span></span>
                {a.fit ? <button className="btn btn-sm shrink-0" disabled={torre < 2} onClick={() => setDar(a)}>Oferecer ({a.fit})</button> : <span className="shrink-0 text-xs text-stone-500">você não tem ninguém assim</span>}</div>
            </div>))}</div>
          {!vis.length && <p className="text-sm text-stone-500">{lista.length ? "Nenhum pedido que a sua vila possa atender agora." : "Nenhuma vila está procurando moradores agora."}</p>}
          {outros > 0 && <button className="mt-2 text-xs text-orange-300 hover:underline" onClick={() => setTodos(!todos)}>{todos ? "Mostrar só os que você pode atender" : `Ver os outros ${outros > 1 ? `${outros} pedidos` : "pedido"}`}</button>}
        </section>
      </div>
      {dar && <Oferecer a={dar} presos={presos} onClose={() => setDar(null)} done={() => { setDar(null); reload(); }} />}
    </div>
  );
}

function Meu({ a, reload, ofertas }: { a: Ask; reload: () => void; ofertas: () => void }) {
  const { state, act } = useGame(), now = useNow(), [busy, setBusy] = useState(false), volta = a.ryo * a.n;
  const fim = async () => { if (!confirm(`Encerrar o pedido? ${fmt(volta)} ryō voltam para você.`)) return; setBusy(true); const r = await act("kv_pact_ask_end", { p_id: a.id }, "Pedido encerrado. O ryō voltou."); setBusy(false); if (r !== null) reload(); };
  return (
    <div data-meu={a.id} className="space-y-2 rounded-xl border border-orange-900/60 bg-stone-900/50 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-1.5"><span>Você procura {quem(a.total, a.couple, a.sex)}</span><ClanTag clan={state!.clans.find((c) => c.id === a.clan_id)} /><span className="ml-auto text-xs text-stone-500">acaba em {until(a.expires_at, now)}</span></div>
      <p className="text-xs text-stone-400">{a.total > a.n ? `${a.total - a.n} de ${a.total} já ${a.total - a.n > 1 ? "chegaram" : "chegou"}. ` : ""}{fmt(a.ryo)} ryō por {a.couple ? "casal" : "pessoa"}, {fmt(volta)} guardados.</p>
      <div className="flex items-center justify-between gap-2">{a.offers > 0 ? <button className="btn btn-sm" onClick={ofertas}>Ver {a.offers > 1 ? `${a.offers} ofertas` : "a oferta"}</button> : <span className="text-xs text-stone-500">Nenhuma oferta ainda.</span>}<button className="btn-ghost btn-sm" disabled={busy} onClick={fim}>Encerrar</button></div>
    </div>
  );
}

function Novo({ ryo, room, torre, abertos, reload }: { ryo: number; room: number; torre: number; abertos: number; reload: () => void }) {
  const { state, act } = useGame(), s = state!;
  const [clan, setClan] = useState<number | null>(null), [couple, setCouple] = useState(false), [sex, setSex] = useState<Sexo>(null), [n, setN] = useState(1), [val, setVal] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const clans = useMemo(() => s.clans.filter((c) => !c.custom || c.named).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")), [s.clans]), c = clans.find((x) => x.id === clan) ?? null;
  const v = val, vagas = n * (couple ? 2 : 1);
  const enviar = async (preco: number) => { setBusy(true); const r = await act("kv_pact_ask", { p_clan: clan, p_couple: couple, p_sex: couple ? null : sex, p_n: n, p_ryo: preco }, "Pedido no ar! As vilas que têm alguém assim foram avisadas."); setBusy(false); if (r !== null) { setClan(null); setVal(null); setN(1); reload(); } };
  const muda = (f: () => void) => { f(); setVal(null); };
  return (
    <section className="panel space-y-3" data-novo>
      <div><h2 className="font-bold">Pedir alguém por clã</h2><p className="text-xs text-stone-400">Diga quem você procura. As outras vilas veem o pedido e oferecem moradores; você conhece cada um antes de aceitar.</p></div>
      <label className="block text-xs text-stone-400">Clã<select data-cla value={clan ?? ""} onChange={(e) => muda(() => setClan(+e.target.value || null))} className="input mt-1 text-sm"><option value="">Escolha o clã…</option>{clans.map((x) => <option key={x.id} value={x.id}>{x.name}{x.kekkei ? ` (${x.kekkei})` : ""}</option>)}</select></label>
      <div><div className="mb-1 text-xs text-stone-400">Quem</div><div className="flex flex-wrap gap-1.5">{([[false, null, "Tanto faz"], [false, "M", "Homem"], [false, "F", "Mulher"], [true, null, "Casal"]] as [boolean, Sexo, string][]).map(([k, x, l]) => { const on = couple === k && (k || sex === x); return <button key={l} aria-pressed={on} className={`chip ${on ? "chip-on" : ""}`} onClick={() => muda(() => { setCouple(k); setSex(x); })}>{l}</button>; })}</div>
        {couple && <p className="mt-1 text-[11px] text-stone-500">Um homem e uma mulher do clã, já casados ou solteiros que você poderá casar.</p>}</div>
      <div><div className="mb-1 text-xs text-stone-400">{couple ? "Quantos casais" : "Quantas pessoas"}</div><div className="flex items-center gap-2"><button aria-label="Menos" className="btn-ghost btn-sm" disabled={n <= 1} onClick={() => setN(n - 1)}>−</button><b data-n className="w-8 text-center">{n}</b><button aria-label="Mais" className="btn-ghost btn-sm" disabled={n >= MAX} onClick={() => setN(n + 1)}>+</button><span className="text-xs text-stone-500">{room > 0 ? `você tem ${room} ${room === 1 ? "vaga" : "vagas"} nas casas` : "suas casas estão cheias"}</span></div></div>
      {clan ? <Preco key={`${clan}${couple}${sex}`} clan={clan} couple={couple} sex={sex} v={v} setV={setVal}>{(preco) => { const total = preco * n; return <>
        <p className="text-xs text-stone-400">Total guardado: <b className="text-amber-200">{fmt(total)} ryō</b>. O que não for usado volta quando o pedido acabar, em 7 dias, ou quando você encerrar.</p>
        {room < vagas && <p className="text-xs text-amber-300">Faltam casas para receber todos. Construa antes de aceitar as ofertas.</p>}
        {n > 3 && <p className="text-xs text-stone-500">Sua vila recebe até 3 mudanças a cada 24 horas, então o pedido leva mais de um dia.</p>}
        <button data-pedir className="btn w-full" disabled={busy || torre < 2 || abertos >= 3 || preco < 100 || total > ryo} onClick={() => enviar(preco)}>{abertos >= 3 ? "Você já tem 3 pedidos abertos" : total > ryo ? "Falta ryō" : `Pedir ${quem(n, couple, sex)}${c ? ` ${c.name}` : ""}`}</button></>; }}</Preco>
        : <p className="text-xs text-stone-500">Escolha o clã para ver quantos existem e o preço sugerido.</p>}
    </section>
  );
}

function Preco({ clan, couple, sex, v, setV, children }: { clan: number; couple: boolean; sex: Sexo; v: number | null; setV: (n: number | null) => void; children: (preco: number) => React.ReactNode }) {
  const { data } = useRpc<{ n: number; villages: number; price: number }>("kv_pact_ask_hint", { p_clan: clan, p_couple: couple, p_sex: couple ? null : sex }), sug = data?.price ?? 0, preco = v ?? sug;
  return <>
    <p data-dica className="text-xs">{!data ? <span className="text-stone-500">Procurando nas outras vilas…</span> : data.n ? <span className="text-emerald-300">Hoje existem {data.n} {couple ? (data.n > 1 ? "casais possíveis" : "casal possível") : data.n > 1 ? "pessoas assim" : "pessoa assim"} em {data.villages} {data.villages > 1 ? "vilas" : "vila"}.</span> : <span className="text-amber-300">Hoje ninguém tem isso para ceder. O pedido fica no ar por 7 dias.</span>}</p>
    <label className="block text-xs text-stone-400">Quanto você paga por {couple ? "casal" : "pessoa"}<input data-valor type="number" min={100} step={50} value={preco || ""} onChange={(e) => setV(Math.max(0, Math.floor(+e.target.value) || 0))} className="input mt-1 text-sm" /></label>
    {data && v !== null && v !== sug && <button className="text-xs text-orange-300 hover:underline" onClick={() => setV(null)}>Usar o preço sugerido: {fmt(sug)} ryō</button>}
    {children(preco)}</>;
}

/** Quem da minha vila serve para o pedido. No casal: casados entre si, ou um homem e uma mulher solteiros. */
function Oferecer({ a, presos, onClose, done }: { a: Ask; presos: number[]; onClose: () => void; done: () => void }) {
  const { state, act, toast } = useGame(), s = state!, { data } = useRpc<People>("kv_people", { p_village: null }), [sel, setSel] = useState<P[]>([]), [busy, setBusy] = useState(false), [t, setT] = useState<Termos | null>(null);
  const itens = limpos(t?.itens ?? {}), ryo = t ? totalRyo(t) : a.ryo, vale = t ? (t.swap ? Infinity : ryo + valorItens(s, itens)) : a.ryo;
  const todos = (data?.list ?? []).filter((r) => r.clan_id === a.clan_id && !r.why && !presos.includes(r.id) && (!a.sex || r.sex === a.sex));
  const linhas: P[][] = a.couple ? [...todos.filter((r) => r.sex === "M" && r.pure).flatMap((r) => { const w = todos.find((x) => x.id === r.spouse_id); return w?.pure ? [[r, w]] : []; }), ...todos.filter((r) => !r.mate).map((r) => [r])] : todos.map((r) => [r]);
  const f = useSearch(linhas, s.clans, (x) => x), clan = s.clans.find((c) => c.id === a.clan_id), ok = sel.length === (a.couple ? 2 : 1), casados = sel.length === 2 && sel[0].spouse_id === sel[1].id;
  const pick = (l: P[]) => { if (!a.couple || l.length === 2) return setSel(sel[0]?.id === l[0].id && sel.length === l.length ? [] : l); if (sel.some((r) => r.id === l[0].id)) return setSel(casados ? l : sel.filter((r) => r.id !== l[0].id)); setSel([...(casados ? [] : sel.filter((r) => r.sex !== l[0].sex)), l[0]]); };
  const contra = async () => { setBusy(true); const r = await act("kv_pact_ask_counter", { p_id: a.id, p_res: sel.map((x) => x.id), p_swap: t!.swap?.id ?? null, p_ryo: ryo, p_items: itens }, `Contraproposta enviada para ${a.name}.`); setBusy(false); if (r !== null) done(); };
  const enviar = async () => { setBusy(true); const r = await act<string>("kv_pact_ask_give", { p_id: a.id, p_res: sel.map((x) => x.id) }); setBusy(false); if (r === null) return;
    if (r === "negada") toast(`${sel[0].name} não quis ir embora por esse valor. Tente outra pessoa, ou de novo amanhã.`, "err"); else toast(`Oferta enviada para ${a.name}.`, "ok"); done(); };
  return <Modal open wide onClose={onClose} title={`Oferecer para ${a.name}`}><div className="space-y-3 text-sm">
    <p className="text-stone-400"><TextoClas t={`Procura ${quem(a.n, a.couple, a.sex)} do clã ${clan?.name} e paga ${fmt(a.ryo)} ryō por ${a.couple ? "casal" : "pessoa"}. Você recebe ${fmt(Math.floor(a.ryo * 0.95))} depois da taxa de 5%.${a.couple ? " Escolha dois casados entre si, ou um homem e uma mulher solteiros." : ""}`} /></p>
    {!data ? <p className="text-stone-500">Carregando moradores…</p> : <>{f.box}<div className="max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">{f.shown.map((l) => { const on = l.every((r) => sel.some((x) => x.id === r.id)) && (l.length === 2 || !casados), ch = Math.round(chance(l[0], vale === Infinity ? l[0].worth : vale) * 100); return (
      <button key={l.map((r) => r.id).join("-")} data-dar aria-pressed={on} onClick={() => pick(l)} className={`flex w-full flex-wrap items-center gap-2 rounded-lg border p-2 ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"}`}>
        {l.map((r, i) => <span key={r.id} className="contents">{i > 0 && <span className="text-pink-400">♥</span>}<Pessoa p={r} country={data.country} sub={!a.couple && r.mate ? casado(r) : undefined} /></span>)}
        <span className="ml-auto shrink-0 text-right text-[11px] text-stone-500">vale<b className="block text-sm text-amber-200">{fmt(l.reduce((t, r) => t + r.worth, 0))}</b>{!a.couple && <span className={ch >= 60 ? "text-emerald-300" : ch >= 35 ? "text-amber-300" : "text-red-300"}>{ch}% de topar</span>}</span></button>); })}
      {!linhas.length && <p className="py-3 text-center text-stone-500">Ninguém livre agora para esse pedido.</p>}</div></>}
    {!a.couple && <Separa l={[...sel, ...(t?.swap ? [t.swap] : [])]} />}
    {!t ? <button type="button" data-contra-abre className="btn-ghost btn-sm" onClick={() => setT(TERMOS(a.ryo))}>Pedir outro valor, pessoa ou item</button>
      : <div data-contra className="space-y-3 rounded-xl border border-amber-800 bg-amber-950/20 p-3"><div className="flex items-center justify-between gap-2"><b className="text-amber-200">Sua contraproposta</b><button type="button" className="text-xs text-stone-400 hover:underline" onClick={() => setT(null)}>Voltar ao preço do pedido</button></div>
        <CamposTermos t={t} set={setT} pago={false} vilaDoSwap={a.village} nomeOutra={a.name} pessoa={!a.couple} /><p className="text-xs">{sel.length ? sel.map((r) => r.name).join(" e ") : "Quem você escolher"} por <b className="text-amber-200">{textoTermos(s, ryo, itens, t.swap?.name)}</b>.</p></div>}
    <p className="text-xs text-stone-500">{a.couple ? "Casados levam os filhos pequenos junto. " : t ? (t.swap ? "" : "A pessoa decide quando os dois Kages fecharem. ") : "A pessoa responde na hora se topa se mudar. "}A mudança só acontece quando {a.name} aceitar.</p>
    <button data-enviar className="btn w-full" disabled={busy || !ok || vale < 100} onClick={t ? contra : enviar}>{ok ? `${t ? "Enviar contraproposta com" : "Oferecer"} ${sel.map((r) => r.name).join(" e ")}` : a.couple ? "Escolha o casal" : "Escolha alguém"}</button></div></Modal>;
}
