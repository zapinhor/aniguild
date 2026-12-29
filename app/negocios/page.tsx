"use client";
// Negócios entre vilas: pedir por clã, contratar, trocar, emprestar ninja, casal de puro sangue e resgate de prisioneiros.
import { NomeCla } from "@/components/NomeCla";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Contraproposta, textoTermos, type Itens } from "@/components/Contraproposta";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Pessoa, Separa, casado, chance, type P } from "@/components/Morador";
import { Montar, NegociosLivres, type Livre } from "@/components/NegocioLivre";
import { NegocioReliquias } from "@/components/NegocioReliquias";
import { PedidosCla, type Ask } from "@/components/PedidosCla";
import { useRpc } from "@/components/useRpc";
import { Tabs } from "@/components/ui";
import { fmt, until } from "@/lib/kv";

type Kind = "contratar" | "trocar" | "emprestar" | "casal";
type Pact = { id: number; kind: Kind | "par"; ask?: number | null; items?: Itens; round?: number; before?: { ryo: number; days?: number | null; items: Itens; res?: string | null; swap?: string | null } | null; ryo: number; days: number | null; status: string; expires_at: string; seller: string; buyer: string | null; by: string; seller_name: string; seller_country: string; buyer_name: string | null; buyer_country: string | null; res: P[]; swap: P[]; kids: number };
type Away = P & { until: string; village: string; price: number };
type Data = { livres?: { open: Livre[]; done: Livre[] }; asks?: Ask[]; my_asks?: Ask[]; me: string; torre: number; ryo: number; room: number; villages: { id: string; name: string; country: string; embargo: { tag: string; mine: boolean } | null }[]; incoming: Pact[]; mine: Pact[]; ads: Pact[]; done: Pact[]; lent: Away[]; borrowed: Away[]; taken: Away[]; held: Away[];
  districts: { clan_id: number; founders: string; from: string; at: string; n: number }[] };
type People = { id: string; name: string; country: string; list: P[] };
type Tab = "ofertas" | "livre" | "reliquias" | "cla" | "propor" | "anunciar" | "fora";

const KIND: Record<Kind, { l: string; d: string }> = {
  contratar: { l: "Contratar", d: "A pessoa se muda de vez. O outro Kage precisa aceitar e a própria pessoa também decide: quem está feliz e tem família perto pede mais." },
  trocar: { l: "Trocar", d: "Um morador por outro, com ryō para completar a diferença de um lado ou do outro." },
  emprestar: { l: "Ninja emprestado", d: "O ninja vem por 1 a 7 dias para missões, exames ou aulas e volta sozinho no fim. Se morrer com você, o valor dele é cobrado como indenização." },
  casal: { l: "Casal de puro sangue", d: "Marido e mulher do mesmo clã, sem mistura. Eles se mudam com os filhos pequenos e começam um bairro do clã na vila nova, já esperando um bebê." },
};
const NOME = (p: Pact) => p.kind === "par" ? "Casal por clã" : p.ask ? "Pedido por clã" : KIND[p.kind].l;
const FEITO: Record<string, string> = { aceita: "fechado", recusada: "recusado", negada: "a pessoa não quis", vencida: "venceu" };
const suggest = (k: Kind, a: P[], b?: P, days = 1) => { const w = a.reduce((x, r) => x + r.worth, 0), r10 = (n: number) => Math.round(n / 10) * 10; return k === "casal" ? r10(w * 2) : k === "emprestar" ? Math.max(100, r10(w * 0.08 * days)) : k === "trocar" ? r10(w - (b?.worth ?? 0)) : r10(w); };

// os avisos e as notícias abrem direto na aba certa, mesmo com a página já aberta
function PeloLink({ abrir }: { abrir: (aba: string | null, vila: string | null, r: string | null) => void }) {
  const q = useSearchParams(), aba = q.get("aba"), vila = q.get("vila"), r = q.get("r"), n = q.get("n");
  useEffect(() => { abrir(aba, vila, r); }, [aba, vila, r, n]);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function Negocios() {
  const [abre, setAbre] = useState<{ aba: string | null; vila: string | null; r: string | null; k: number }>({ aba: null, vila: null, r: null, k: 0 });
  return <><Suspense><PeloLink abrir={(aba, vila, r) => setAbre((x) => ({ aba, vila, r, k: x.k + 1 }))} /></Suspense><Tela abre={abre} /></>;
}

function Tela({ abre }: { abre: { aba: string | null; vila: string | null; r: string | null; k: number } }) {
  const { state } = useGame(), s = state!;
  const { data, reload } = useRpc<Data>("kv_negocios", undefined, 15000);
  const [tab, setTab] = useState<Tab>("ofertas"), [alvo, setAlvo] = useState("");
  useEffect(() => { if (abre.vila) { setAlvo(abre.vila); setTab("propor"); } else if (abre.aba === "reliquias") setTab("reliquias"); }, [abre]);
  if (!data) return <p className="text-stone-500">Carregando…</p>;
  if (s.village.master) return <div className="space-y-3"><h1 className="h1">Negócios</h1><p className="panel text-sm text-amber-300">A vila mestre fica de fora dos negócios: com ryō infinito, ninguém conseguiria disputar os moradores com ela. Só o resgate de prisioneiros de guerra continua.</p><Fora d={data} reload={reload} /></div>;
  const ajuda = (data.asks ?? []).filter((a) => a.fit).length;
  const livres = data.livres ?? { open: [], done: [] }, n = data.incoming.length + livres.open.filter((x) => !x.mine).length, f = data.lent.length + data.borrowed.length + data.taken.length + data.held.length;
  return (
    <div>
      <h1 className="h1">Negócios</h1>
      <p className="sub">Contrate, troque ou empreste moradores com outras vilas e negocie relíquias. Quem vende recebe o ryō na hora, com 5% de taxa. Quem propõe deixa o dinheiro guardado e recebe tudo de volta se não der certo.</p>
      <Tabs value={tab} onChange={setTab} items={[["ofertas", `Ofertas${n ? ` (${n})` : ""}`], ["livre", "Montar negócio"], ["reliquias", "Relíquias"], ["cla", `Pedidos por clã${ajuda ? ` (${ajuda})` : ""}`], ["propor", "Fazer oferta"], ["anunciar", "Anunciar"], ["fora", `Empréstimos e resgates${f ? ` (${f})` : ""}`]]} />
      {data.torre < 2 && <p className="panel mb-3 text-sm text-amber-300">Para negociar, sua vila precisa da Torre do Kage nível 2.</p>}
      {tab === "ofertas" && <><NegociosLivres open={livres.open} done={livres.done} torre={data.torre} reload={reload} /><Ofertas d={data} reload={reload} /></>}
      {tab === "livre" && <Livremente d={data} alvo={alvo} setAlvo={setAlvo} done={() => { reload(); setTab("ofertas"); }} />}
      {tab === "reliquias" && <NegocioReliquias key={abre.k} foco={abre.r} abertos={livres.open} feito={() => { reload(); setTab("ofertas"); }} />}
      {tab === "cla" && <PedidosCla asks={data.asks ?? []} mine={data.my_asks ?? []} ryo={data.ryo} room={data.room} torre={data.torre} presos={data.mine.filter((p) => p.seller === data.me).flatMap((p) => p.res.map((r) => r.id))} reload={reload} ofertas={() => setTab("ofertas")} />}
      {tab === "propor" && <Propor key="p" d={data} alvo={alvo} setAlvo={setAlvo} done={() => { reload(); setTab("ofertas"); }} />}
      {tab === "anunciar" && <Propor key="a" d={data} own alvo={s.village.id} setAlvo={() => {}} done={() => { reload(); setTab("ofertas"); }} />}
      {tab === "fora" && <Fora d={data} reload={reload} />}
    </div>
  );
}

// qualquer coisa por qualquer coisa: uma relíquia por um casal, um ninja por itens e ryō…
function Livremente({ d, alvo, setAlvo, done }: { d: Data; alvo: string; setAlvo: (x: string) => void; done: () => void }) {
  const v = d.villages.find((x) => x.id === alvo && !x.embargo);
  return <div className="space-y-3"><p className="text-sm text-stone-400">Escolha a vila e monte os dois lados como quiser: relíquias, moradores, casais, itens e ryō. Por exemplo, uma relíquia deles por um casal de puro sangue seu.</p>
    <select data-livre-vila aria-label="Vila" value={v ? alvo : ""} onChange={(e) => setAlvo(e.target.value)} className="input text-sm"><option value="">Escolha a vila…</option>{d.villages.map((x) => <option key={x.id} value={x.id} disabled={!!x.embargo}>{x.name}{x.embargo ? ` (embargo da aliança [${x.embargo.tag}])` : ""}</option>)}</select>
    {v && (d.torre < 2 ? null : <Montar key={v.id} outra={v} done={done} />)}</div>;
}

function Ofertas({ d, reload }: { d: Data; reload: () => void }) {
  const { act, state } = useGame(), now = useNow(), [k, setK] = useState<Kind | "">(""), [busy, setBusy] = useState(false), [contra, setContra] = useState<Pact | null>(null);
  const f = useSearch(d.ads.filter((a) => !k || a.kind === k), state!.clans, (a) => a.res, { min: 6 });
  const go = async (fn: string, args: Record<string, unknown>, ok: string) => { setBusy(true); const r = await act<string>(fn, args); setBusy(false); if (r !== null) toastFor(r, ok); reload(); };
  const { toast } = useGame(), toastFor = (r: string | undefined, ok: string) => r === "negada" ? toast("A pessoa ouviu a oferta e preferiu ficar onde está. O ryō voltou.", "err") : toast(ok, "ok");
  const line = (p: Pact, foot: React.ReactNode) => { const sell = p.seller === d.me; return (
    <div key={p.id} className="space-y-2 rounded-xl border border-stone-800 bg-stone-900/50 p-3">
      <div className="flex flex-wrap items-center gap-x-2 text-xs"><span className="chip chip-on !py-0.5">{NOME(p)}</span>{!!p.round && <span data-contra-selo className="rounded-full bg-amber-900/70 px-2 py-0.5 font-bold text-amber-200">Contraproposta{p.round > 1 ? ` nº ${p.round}` : ""}</span>}<b>{p.seller_name}</b>{p.buyer_name && <><span className="text-stone-500">→</span><b>{p.buyer_name}</b></>}<span className="ml-auto text-stone-500">acaba em {until(p.expires_at, now)}</span></div>
      <div className="grid gap-2 sm:grid-cols-2">{p.res.map((r) => <Pessoa key={r.id} p={r} country={p.seller_country} />)}{p.kind === "trocar" && p.swap.map((r) => <div key={r.id} className="flex items-center gap-2"><span className="text-stone-500">por</span><Pessoa p={r} country={p.buyer_country ?? undefined} /></div>)}</div>
      {p.kids > 0 && <p className="text-xs text-stone-400">{p.kids} {p.kids === 1 ? "filho pequeno vai" : "filhos pequenos vão"} junto.</p>}
      {(p.kind === "contratar" || p.kind === "trocar") && p.status === "aberta" && <Separa l={[...p.res, ...p.swap]} />}
      <div className="flex flex-wrap items-center gap-2"><b className="text-amber-200">{Object.keys(p.items ?? {}).length ? textoTermos(state!, Math.abs(p.ryo), p.items!) : p.ryo === 0 ? "sem ryō" : `${fmt(Math.abs(p.ryo))} ryō`}</b><span className="text-xs text-stone-400">{p.days ? `por ${p.days} dia(s)` : ""}{p.kind === "trocar" && p.ryo !== 0 ? (p.ryo > 0) === sell ? "para você" : "pagos por você" : ""}</span><span className="ml-auto flex flex-wrap justify-end gap-2">{foot}</span></div>
      {p.before && <p data-antes className="text-xs text-stone-500">Antes: {p.before.res && p.before.res !== p.res.map((r) => r.name).join(" e ") ? `${p.before.res} por ` : ""}{textoTermos(state!, p.before.ryo, p.before.items ?? {}, p.before.swap)}{p.before.days ? `, ${p.before.days} dia(s)` : ""}</p>}
    </div>); };
  return (
    <div className="space-y-5">
      {d.incoming.length > 0 && <section className="space-y-2"><h2 className="font-bold text-amber-200">Esperando a sua resposta</h2>{d.incoming.map((p) => line(p, <><button className="btn btn-sm" disabled={busy} onClick={() => go("kv_pact_answer", { p_id: p.id, p_ok: true }, "Negócio fechado!")}>Aceitar</button><button data-contrapor className="btn-ghost btn-sm !border-amber-700 !text-amber-200" disabled={busy || d.torre < 2 || (p.round ?? 0) >= 10} title={(p.round ?? 0) >= 10 ? "Vocês já trocaram 10 contrapropostas" : ""} onClick={() => setContra(p)}>Contraproposta</button><button className="btn-ghost btn-sm" disabled={busy} onClick={() => go("kv_pact_answer", { p_id: p.id, p_ok: false }, "Oferta recusada.")}>Recusar</button></>))}</section>}
      <section><h2 className="mb-2 font-bold">Anúncios de outras vilas</h2>
        <div className="mb-2 flex flex-wrap gap-1.5"><button className={`chip ${!k ? "chip-on" : ""}`} onClick={() => setK("")}>Todos</button>{(["contratar", "emprestar", "casal"] as Kind[]).map((x) => <button key={x} className={`chip ${k === x ? "chip-on" : ""}`} onClick={() => setK(x)}>{KIND[x].l}</button>)}</div>
        {f.box}<div className="grid max-h-[65vh] gap-2 overflow-y-auto pr-1 lg:grid-cols-2">{f.shown.map((p) => line(p, <><button data-contrapor className="btn-ghost btn-sm" disabled={busy || d.torre < 2} onClick={() => setContra(p)}>Contraproposta</button><button className="btn btn-sm" disabled={busy || d.ryo < p.ryo} title={d.ryo < p.ryo ? "Falta ryō" : ""} onClick={() => { if (confirm(`Fechar por ${fmt(p.ryo)} ryō?`)) go("kv_pact_buy", { p_id: p.id }, "Negócio fechado!"); }}>{p.kind === "emprestar" ? "Pegar emprestado" : "Fechar"}</button></>))}</div>
        {!f.shown.length && !f.q && <p className="text-sm text-stone-500">Nenhum anúncio agora. Use “Pedidos por clã” para dizer quem você procura, ou “Fazer oferta” para chamar alguém de outra vila.</p>}</section>
      {d.mine.length > 0 && <section className="space-y-2"><h2 className="font-bold">Abertos por você</h2><div className="grid gap-2 lg:grid-cols-2">{d.mine.map((p) => line(p, <><span className="self-center text-xs text-stone-500">{p.buyer ? `esperando ${p.seller === d.me ? p.buyer_name : p.seller_name}` : "anunciado"}</span><button className="btn-ghost btn-sm" disabled={busy} onClick={() => go("kv_pact_cancel", { p_id: p.id }, p.buyer && p.seller === d.me ? "Oferta retirada." : "Cancelado. O que estava guardado voltou.")}>Cancelar</button></>))}</div></section>}
      {d.done.length > 0 && <section className="panel space-y-1 text-xs"><h2 className="mb-1 text-sm font-bold">Últimos negócios</h2>{d.done.map((p) => <div key={p.id} className="flex flex-wrap gap-x-2"><b className={p.status === "aceita" ? "text-emerald-300" : "text-stone-500"}>{FEITO[p.status] ?? p.status}</b><span>{NOME(p)}: {[...p.res, ...p.swap].map((r) => r.name).join(p.kind === "trocar" ? " por " : " e ")} · {p.seller_name}{p.buyer_name ? ` → ${p.buyer_name}` : ""}{p.ryo || Object.keys(p.items ?? {}).length ? ` · ${textoTermos(state!, Math.abs(p.ryo), p.items ?? {})}` : ""}</span></div>)}</section>}
      {contra && <Contraproposta key={contra.id} p={contra} me={d.me} meuRyo={d.ryo} onClose={() => setContra(null)} done={() => { setContra(null); reload(); }} />}
    </div>
  );
}

// a mesma tela serve para a oferta (gente de outra vila) e para o anúncio (gente da sua)
function Propor({ d, own, alvo, setAlvo, done }: { d: Data; own?: boolean; alvo: string; setAlvo: (x: string) => void; done: () => void }) {
  const { act, toast, state } = useGame(), s = state!;
  const [kind, setKind] = useState<Kind>("contratar"), [sel, setSel] = useState<number | null>(null), [mine, setMine] = useState<number | null>(null), [ryo, setRyo] = useState<number | null>(null), [side, setSide] = useState(1), [days, setDays] = useState(3), [busy, setBusy] = useState(false), [ver, setVer] = useState<"todos" | "anime" | "livres">("todos");
  const { data: theirs } = useRpc<People>("kv_people", { p_village: alvo || null }), { data: ours } = useRpc<People>("kv_people", { p_village: null });
  const src = own ? ours : alvo && theirs?.id === alvo ? theirs : null;
  const rows = useMemo(() => { const l = src?.list ?? [];
    if (kind === "casal") return l.filter((r) => r.sex === "M" && r.pure && r.spouse_id).flatMap((r) => { const w = l.find((x) => x.id === r.spouse_id); return w && w.pure && w.clan_id === r.clan_id ? [[r, w]] : []; });
    if (kind === "emprestar") return l.filter((r) => r.role === "ninja" && r.rank >= 0).map((r) => [r]);
    return l.map((r) => [r]); }, [src, kind]);
  const vis = useMemo(() => rows.filter((x) => ver === "anime" ? x.some((r) => r.char_id) : ver === "livres" ? !x.some((r) => r.why) : true), [rows, ver]);
  const conta = { todos: rows.length, anime: rows.filter((x) => x.some((r) => r.char_id)).length, livres: rows.filter((x) => !x.some((r) => r.why)).length };
  const f = useSearch(vis, s.clans, (x) => x), fm = useSearch((ours?.list ?? []).filter((r) => !r.why), s.clans);
  const pick = rows.find((x) => x[0].id === sel) ?? null, sw = ours?.list.find((r) => r.id === mine), hint = pick ? suggest(kind, pick, sw, days) : 0;
  const val = ryo ?? Math.abs(hint), sd = ryo === null && kind === "trocar" ? (hint < 0 ? -1 : 1) : side, total = kind === "trocar" ? val * sd : val;
  const box = useRef<HTMLDivElement>(null);
  const reset = () => { setSel(null); setRyo(null); };
  async function send() {
    setBusy(true);
    const r = await act<string>("kv_pact_propose", { p_kind: kind, p_target: own ? null : alvo, p_res: pick!.map((x) => x.id), p_swap: kind === "trocar" ? mine : null, p_ryo: total, p_days: kind === "emprestar" ? days : null });
    setBusy(false); if (r === null) return;
    if (r === "negada") toast(`${pick![0].name} não quis ir embora por esse valor. Tente amanhã com outro preço.`, "err"); else toast(own ? "Anúncio no ar!" : "Oferta enviada. O ryō fica guardado até a resposta.", "ok");
    done();
  }
  const kinds = (Object.keys(KIND) as Kind[]).filter((k) => !own || k !== "trocar");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">{kinds.map((k) => <button key={k} className={`chip ${kind === k ? "chip-on" : ""}`} onClick={() => { setKind(k); reset(); }}>{KIND[k].l}</button>)}</div>
      <p className="text-sm text-stone-400">{KIND[kind].d}</p>
      {!own && <select aria-label="Vila" value={alvo} onChange={(e) => { setAlvo(e.target.value); reset(); }} className="input text-sm"><option value="">Escolha a vila…</option>{d.villages.map((v) => <option key={v.id} value={v.id} disabled={!!v.embargo}>{v.name}{v.embargo ? ` (embargo da aliança [${v.embargo.tag}])` : ""}</option>)}</select>}
      {(own || alvo) && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="panel">{!src ? <p className="text-sm text-stone-500">Carregando moradores…</p> : <>
          {rows.length > 0 && <div className="mb-2 flex flex-wrap gap-1.5">{([["todos", "Todos"], ["anime", "Do anime"], ["livres", "Disponíveis"]] as const).map(([k, l]) => <button key={k} data-ver={k} aria-pressed={ver === k} className={`chip ${ver === k ? "chip-on" : ""}`} onClick={() => setVer(k)}>{l} ({conta[k]})</button>)}</div>}{f.box}
          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">{f.shown.slice(0, 80).map((x) => { const no = x.find((r) => r.why); return (
            <button key={x[0].id} data-pessoa disabled={!!no} onClick={() => { setSel(x[0].id); setRyo(null); if (window.innerWidth < 1024) setTimeout(() => box.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }} className={`flex w-full flex-wrap items-center gap-2 rounded-lg border p-2 ${sel === x[0].id ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-60`}>
              {x.map((r, i) => <span key={r.id} className="contents">{i > 0 && <span className="text-pink-400">♥</span>}<Pessoa p={r} country={src.country} sub={r.why ?? (kind !== "casal" && r.mate ? casado(r) : undefined)} /></span>)}<span className="ml-auto text-right text-[11px] text-stone-500">vale<b className="block text-sm text-amber-200">{fmt(x.reduce((a, r) => a + r.worth, 0))}</b></span></button>); })}
            {f.shown.length > 80 && <p className="py-2 text-center text-xs text-stone-500">Pesquise para ver os outros {f.shown.length - 80}.</p>}
            {!rows.length && <p className="py-3 text-center text-sm text-stone-500">{kind === "casal" ? "Nenhum casal de puro sangue aqui. Os dois precisam ser do mesmo clã e sem mistura." : "Ninguém disponível para esse negócio."}</p>}
            {rows.length > 0 && !vis.length && <p className="py-3 text-center text-sm text-stone-500">{ver === "anime" ? "Nenhum personagem do anime aqui." : "Ninguém disponível agora."}</p>}</div></>}</div>
        <div ref={box} className="panel scroll-mt-32 space-y-3 lg:sticky lg:top-24">
          {!pick ? <p className="text-sm text-stone-500">Escolha {kind === "casal" ? "um casal" : "alguém"} na lista.</p> : <>
            <div className="space-y-2">{pick.map((r) => <Pessoa key={r.id} p={r} country={src?.country} />)}</div>
            {kind === "trocar" && <div><div className="mb-1 text-xs text-stone-400">Quem você manda no lugar</div>{fm.box}<div className="max-h-56 space-y-1 overflow-y-auto pr-1">{fm.shown.map((r) => <button key={r.id} data-troca onClick={() => { setMine(r.id); setRyo(null); }} className={`flex w-full rounded-lg border p-1.5 ${mine === r.id ? "border-orange-500 bg-orange-950/40" : "border-stone-800"}`}><Pessoa p={r} sub={r.mate ? casado(r) : undefined} right={<b className="text-xs text-amber-200">{fmt(r.worth)}</b>} /></button>)}</div></div>}
            {kind === "emprestar" && <label className="block text-xs text-stone-400">Por quantos dias<select value={days} onChange={(e) => { setDays(+e.target.value); setRyo(null); }} className="input mt-1 text-sm">{[1, 2, 3, 4, 5, 6, 7].map((x) => <option key={x} value={x}>{x} dia{x > 1 ? "s" : ""}</option>)}</select></label>}
            {kind === "trocar" && <div className="flex gap-1.5">{([[1, "Eu pago"], [-1, "Eles pagam"]] as const).map(([v, l]) => <button key={v} className={`chip ${sd === v ? "chip-on" : ""}`} onClick={() => { setRyo(val); setSide(v); }}>{l}</button>)}</div>}
            <label className="block text-xs text-stone-400">{own ? "Quanto você quer receber" : kind === "trocar" ? "Diferença em ryō" : "Quanto você paga"}<input data-valor type="number" min={0} step={50} value={val || ""} onChange={(e) => { setSide(sd); setRyo(Math.max(0, Math.floor(+e.target.value) || 0)); }} className="input mt-1 text-sm" /></label>
            <button className="text-xs text-orange-300 hover:underline" onClick={() => setRyo(null)}>Usar o preço sugerido: {fmt(Math.abs(hint))} ryō{kind === "trocar" && hint < 0 ? ", pagos por eles" : ""}</button>
            {(kind === "contratar" || kind === "trocar") && <Separa l={[pick[0], ...(kind === "trocar" && sw ? [sw] : [])]} />}
            {kind === "contratar" && <p className="text-xs">Chance de {pick[0].name} topar: <b className={chance(pick[0], val) >= 0.6 ? "text-emerald-300" : chance(pick[0], val) >= 0.35 ? "text-amber-300" : "text-red-300"}>{Math.round(chance(pick[0], val) * 100)}%</b><span className="block text-stone-500">{own ? "A pessoa responde na hora em que você anuncia." : "Vale depois que o outro Kage aceitar."} Mais ryō aumenta a chance.</span></p>}
            <button className="btn w-full" disabled={busy || d.torre < 2 || (kind === "trocar" ? !mine : val < 100) || (!own && total > d.ryo)} onClick={send}>{own ? "Anunciar" : total > d.ryo ? "Falta ryō" : "Enviar oferta"}</button></>}
        </div></div>}
    </div>
  );
}

function Fora({ d, reload }: { d: Data; reload: () => void }) {
  const { act, state } = useGame(), now = useNow(), [price, setPrice] = useState<Record<number, number>>({});
  const box = (t: string, sub: string, l: Away[], end: string, right: (r: Away) => React.ReactNode) => <section className="panel"><h2 className="font-bold">{t}</h2><p className="mb-2 text-xs text-stone-500">{sub}</p>{!l.length ? <p className="text-sm text-stone-500">Ninguém.</p> : <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">{l.map((r) => <div key={r.id} className="space-y-2 rounded-xl border border-stone-800 p-2.5"><Pessoa p={r} /><div className="flex flex-wrap items-center gap-2 text-xs text-stone-400"><span>{r.village} · {end} {until(r.until, now)}</span><span className="ml-auto flex items-center gap-2">{right(r)}</span></div></div>)}</div>}</section>;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {box("Seus moradores presos", "Levados em sequestro. Pague o resgate em até 7 dias e a pessoa volta na hora. Depois disso, ela fica de vez na outra vila.", d.taken, "prazo de", (r) => <button className="btn btn-sm" disabled={d.ryo < r.price} title={d.ryo < r.price ? "Falta ryō" : ""} onClick={async () => { if (confirm(`Pagar ${fmt(r.price)} ryō pelo resgate de ${r.name}?`) && await act("kv_ransom_pay", { p_id: r.id }, `${r.name} voltou para casa!`) !== null) reload(); }}>Pagar {fmt(r.price)} ryō</button>)}
      {box("Prisioneiros na sua vila", "O dono pode pagar o resgate a qualquer momento. Você escolhe o preço, da metade ao dobro do valor, ou solta sem cobrar.", d.held, "fica de vez em", (r) => <><input type="number" aria-label={`Resgate de ${r.name}`} value={price[r.id] ?? r.price} onChange={(e) => setPrice({ ...price, [r.id]: +e.target.value })} className="w-24 rounded-lg border border-stone-700 bg-stone-900 p-1 text-sm" /><button className="btn btn-sm" onClick={async () => { if (await act("kv_ransom_set", { p_id: r.id, p_price: price[r.id] ?? r.price }, "Preço do resgate atualizado.") !== null) reload(); }}>Pedir</button><button className="btn-ghost btn-sm" onClick={async () => { if (confirm(`Soltar ${r.name} sem cobrar?`) && await act("kv_ransom_set", { p_id: r.id, p_price: 0 }, `${r.name} foi solto.`) !== null) reload(); }}>Soltar</button></>)}
      {box("Emprestados a outras vilas", "Voltam sozinhos quando o prazo acaba.", d.lent, "volta em", () => <Icon name="clock" size={14} />)}
      {box("Emprestados para você", "Podem ir em missões, exames e aulas, mas não casam nem viram Kage.", d.borrowed, "vai embora em", () => <Icon name="clock" size={14} />)}
      {d.districts.length > 0 && <section className="panel lg:col-span-2"><h2 className="mb-2 font-bold">Bairros fundados por casais de fora</h2><div className="grid gap-2 sm:grid-cols-2">{d.districts.map((x) => { const c = state!.clans.find((k) => k.id === x.clan_id); return <div key={x.clan_id} className="rounded-xl border border-stone-800 p-2.5 text-sm"><b style={{ color: c?.color }}><NomeCla c={c}>{`Bairro ${c?.name}`}</NomeCla></b><p className="text-xs text-stone-400">{x.founders}, vindos de {x.from}. Hoje moram {x.n} do clã.</p></div>; })}</div></section>}
    </div>
  );
}
