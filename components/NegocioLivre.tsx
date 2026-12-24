"use client";
// Negócio livre: cada vila monta o seu lado com ryō, itens, relíquias, moradores e casais.
import { useMemo, useState } from "react";
import { limpos, valorItens, type Itens } from "./Contraproposta";
import { useSearch } from "./Finder";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Pessoa, Separa, casado, chance, type P } from "./Morador";
import { RelicIcon, TierBadge } from "./RelicIcon";
import { VillageName } from "./VillageCrest";
import { useRpc } from "./useRpc";
import { fmt, until, type Flag, type GameState } from "@/lib/kv";
import { TIER, VALOR, fxText, relicDef, sortRelics } from "@/lib/relics";

type Rel = { id: number; code: string };
export type Lado = { ryo: number; items: Itens; relics: Rel[]; people: P[]; kids?: number };
export type Livre = { id: number; other: string; other_name: string; other_country: string; flag: Flag; mine: boolean; round: number; status: string; why?: string; expires_at: string; give_text: string; want_text: string; give?: Lado; want?: Lado; before?: { give: string; want: string } };
export type Outra = { id: string; name: string; country: string };
type People = { id: string; name: string; country: string; list: P[] };
export const VAZIO: Lado = { ryo: 0, items: {}, relics: [], people: [] };
const FEITO: Record<string, string> = { aceita: "fechado", recusada: "recusado", vencida: "venceu", sumiu: "não deu mais", negada: "a pessoa não quis" };
const juntos = (l: P[]) => l.filter((p) => p.mate && !l.some((x) => x.id === p.spouse_id));   // quem deixaria o par para trás
const vale = (s: GameState, l: Lado) => l.ryo + valorItens(s, limpos(l.items)) + l.people.reduce((a, p) => a + p.worth, 0) + l.relics.reduce((a, r) => a + VALOR[relicDef(s, r.code)?.tier ?? 1], 0);
const tenho = (s: GameState, k: string) => Math.floor(k === "food" || k === "wood" || k === "stone" ? s.village[k] : s.village.items?.[k] ?? 0);

export function Selo({ code, size = 44, sub }: { code: string; size?: number; sub?: React.ReactNode }) {
  const d = relicDef(useGame().state!, code); if (!d) return null;
  return <span className="flex min-w-0 items-start gap-2.5 text-left"><RelicIcon code={code} d={d} size={size} /><span className="min-w-0 text-xs"><TierBadge d={d} /><b className="block text-sm leading-tight" style={{ color: TIER[d.tier].c }}>{d.name}</b><span className="block text-emerald-300">{fxText(d).join(" · ")}</span>{sub}</span></span>;
}

function Mostra({ l, country, titulo }: { l: Lado; country?: string; titulo: string }) {
  const s = useGame().state!, dinheiro = [l.ryo > 0 && `${fmt(l.ryo)} ryō`, ...Object.entries(l.items).map(([k, q]) => `${fmt(q)} ${s.defs.items[k]?.name ?? k}`)].filter(Boolean).join(" + ");
  return <div className="min-w-0 space-y-2 rounded-lg bg-stone-950/50 p-2"><div className="text-xs font-bold text-stone-400">{titulo}</div>
    {l.relics.map((r) => <Selo key={r.id} code={r.code} size={36} />)}{l.people.map((p, i) => <div key={p.id} className="flex items-center gap-1">{i > 0 && l.people[i - 1].id === p.spouse_id && <span className="text-pink-400">♥</span>}<Pessoa p={p} country={country} /></div>)}
    {!!l.kids && <p className="text-xs text-stone-400">{l.kids === 1 ? "1 filho pequeno vai" : `${l.kids} filhos pequenos vão`} junto.</p>}{dinheiro && <b className="block text-sm text-amber-200">{dinheiro}</b>}</div>;
}

/** Negócios livres abertos e os últimos fechados. */
export function NegociosLivres({ open, done, torre, reload }: { open: Livre[]; done: Livre[]; torre: number; reload: () => void }) {
  const { state, act, toast } = useGame(), s = state!, now = useNow(), [busy, setBusy] = useState(false), [contra, setContra] = useState<number | null>(null);
  const go = async (fn: string, args: Record<string, unknown>, ok: string) => { setBusy(true); const r = await act<string>(fn, args); setBusy(false); if (r !== null) { if (r === "negada") toast("A pessoa ouviu a proposta e preferiu ficar onde está. O que estava guardado voltou.", "err"); else toast(ok, "ok"); } reload(); };
  const chegou = open.filter((d) => !d.mine), meus = open.filter((d) => d.mine);
  const card = (d: Livre) => <div key={d.id} data-livre={d.id} className="space-y-2 rounded-xl border border-stone-800 bg-stone-900/50 p-3">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><span className="chip chip-on !py-0.5">Negócio livre</span>{d.round > 0 && <span className="rounded-full bg-amber-900/70 px-2 py-0.5 font-bold text-amber-200">Contraproposta{d.round > 1 ? ` nº ${d.round}` : ""}</span>}<VillageName flag={d.flag} name={d.other_name} size={16} className="font-bold" /><span className="ml-auto text-stone-500">acaba em {until(d.expires_at, now)}</span></div>
    {contra === d.id ? <><Montar outra={{ id: d.other, name: d.other_name, country: d.other_country }} deal={d} done={() => { setContra(null); reload(); }} /><button className="btn-ghost btn-sm w-full" onClick={() => setContra(null)}>Voltar sem mudar</button></> : <>
      <div className="grid gap-2 sm:grid-cols-2"><Mostra titulo="Você dá" l={d.give!} country={s.village.country} /><Mostra titulo="Você recebe" l={d.want!} country={d.other_country} /></div>
      {d.before && <p className="text-xs text-stone-500">Antes: você dava {d.before.give} e recebia {d.before.want}.</p>}
      <Separa l={juntos(d.give!.people)} />
      <div className="flex flex-wrap justify-end gap-2">{d.mine ? <button className="btn-ghost btn-sm" disabled={busy} onClick={() => go("kv_barter_cancel", { p_id: d.id }, "Proposta retirada.")}>Cancelar</button> : <>
        <button className="btn btn-sm" disabled={busy || torre < 2} onClick={() => { if (confirm(`Fechar com ${d.other_name}?\n\nVocê dá: ${d.give_text}\nVocê recebe: ${d.want_text}`)) go("kv_barter_answer", { p_id: d.id, p_ok: true }, "Negócio fechado!"); }}>Aceitar</button>
        <button data-livre-contra className="btn-ghost btn-sm !border-amber-700 !text-amber-200" disabled={busy || torre < 2 || d.round >= 10} onClick={() => setContra(d.id)}>Contraproposta</button>
        <button className="btn-ghost btn-sm" disabled={busy} onClick={() => go("kv_barter_answer", { p_id: d.id, p_ok: false }, "Proposta recusada.")}>Recusar</button></>}</div></>}
  </div>;
  if (!open.length && !done.length) return null;
  return <div className="mb-5 space-y-5" data-livres>
    {chegou.length > 0 && <section className="space-y-2"><h2 className="font-bold text-amber-200">Negócios livres esperando a sua resposta</h2><div className="grid items-start gap-2 xl:grid-cols-2">{chegou.map(card)}</div></section>}
    {meus.length > 0 && <section className="space-y-2"><h2 className="font-bold">Negócios livres que você propôs</h2><div className="grid items-start gap-2 xl:grid-cols-2">{meus.map(card)}</div></section>}
    {done.length > 0 && <details className="panel text-xs"><summary className="cursor-pointer text-sm font-bold">Últimos negócios livres ({done.length})</summary><div className="mt-2 space-y-1">{done.map((d) => <div key={d.id}><b className={d.status === "aceita" ? "text-emerald-300" : "text-stone-500"}>{FEITO[d.status] ?? d.status}</b> {d.other_name}: você {d.status === "aceita" ? "deu" : "daria"} {d.give_text} por {d.want_text}</div>)}</div></details>}
  </div>;
}

function Gente({ src, sel, set }: { src: People | null; sel: P[]; set: (l: P[]) => void }) {
  const s = useGame().state!, [ver, setVer] = useState<"todos" | "casais" | "puros" | "anime">("todos");
  const livres = useMemo(() => (src?.list ?? []).filter((p) => !p.why), [src]), par = (p: P) => livres.find((x) => x.id === p.spouse_id);
  const linhas = useMemo(() => { const casais = livres.filter((p) => p.sex === "M" && par(p)).map((p) => [p, par(p)!]);
    return ver === "casais" ? casais : ver === "puros" ? casais.filter(([a, b]) => a.pure && b.pure && a.clan_id === b.clan_id) : livres.filter((p) => ver !== "anime" || p.char_id).map((p) => [p]); }, [livres, ver]);   // eslint-disable-line react-hooks/exhaustive-deps
  const f = useSearch(linhas, s.clans, (x) => x), tem = (p: P) => sel.some((x) => x.id === p.id);
  const troca = (l: P[]) => set(l.every(tem) ? sel.filter((p) => !l.some((x) => x.id === p.id)) : [...sel.filter((p) => !l.some((x) => x.id === p.id)), ...l].slice(0, 6));
  if (!src) return <p className="p-2 text-xs text-stone-500">Carregando moradores…</p>;
  return <div className="space-y-1.5 rounded-xl border border-stone-800 p-2"><div className="flex flex-wrap gap-1.5">{([["todos", "Todos"], ["casais", "Casais"], ["puros", "Casais de puro sangue"], ["anime", "Do anime"]] as const).map(([k, l]) => <button key={k} type="button" data-gente={k} aria-pressed={ver === k} className={`chip !text-[11px] ${ver === k ? "chip-on" : ""}`} onClick={() => setVer(k)}>{l}</button>)}</div>{f.box}
    <div className="max-h-64 space-y-1 overflow-y-auto pr-1">{f.shown.slice(0, 60).map((x) => { const on = x.every(tem), mate = x.length === 1 ? par(x[0]) : undefined; return <div key={x[0].id} className={`rounded-lg border ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800"}`}>
      <button type="button" data-pega aria-pressed={on} onClick={() => troca(x)} className="flex w-full flex-col gap-1 p-1.5">{x.map((p) => <span key={p.id} className="flex w-full"><Pessoa p={p} country={src.country} sub={x.length === 1 && p.mate ? casado(p) : undefined} right={<b className="text-xs text-amber-200">{fmt(p.worth)}</b>} /></span>)}</button>
      {mate && !tem(mate) && <button type="button" onClick={() => set([...sel.filter((p) => p.id !== x[0].id && p.id !== mate.id), x[0], mate].slice(0, 6))} className="w-full border-t border-stone-800 py-1 text-[11px] text-pink-300 hover:bg-stone-800">♥ Levar o casal ({mate.name} junto)</button>}</div>; })}
      {f.shown.length > 60 && <p className="py-1 text-center text-xs text-stone-500">Pesquise para ver os outros {f.shown.length - 60}.</p>}{!f.shown.length && <p className="p-2 text-xs text-stone-500">{ver === "puros" ? "Nenhum casal de puro sangue disponível." : "Ninguém disponível."}</p>}</div></div>;
}

function Coluna({ meu, l, set, src, rels, trava, nome }: { meu: boolean; l: Lado; set: (l: Lado) => void; src: People | null; rels: Rel[] | null; trava: boolean; nome: string }) {
  const s = useGame().state!, [abre, setAbre] = useState<"" | "gente" | "rel">(""), usados = Object.keys(l.items), itens = Object.keys(s.defs.items).filter((k) => !usados.includes(k) && (!meu || tenho(s, k) > 0)), muda = (k: string, q: number) => set({ ...l, items: { ...l.items, [k]: q } });
  const x = (t: string, f: () => void) => <button type="button" aria-label={`Tirar ${t}`} className="btn-ghost btn-sm shrink-0" onClick={f}>×</button>;
  return <section data-lado={meu ? "dou" : "recebo"} className="min-w-0 space-y-2.5 rounded-xl border border-stone-800 bg-stone-950/40 p-3"><div className="flex items-baseline justify-between gap-2"><h3 className="font-bold">{meu ? "Você dá" : "Você recebe"}</h3><span className="text-xs text-stone-500">vale cerca de {fmt(vale(s, l))} ryō</span></div>
    {l.relics.map((r) => <div key={r.id} className="flex items-center gap-2 rounded-xl border border-orange-800 bg-orange-950/20 p-2"><span className="min-w-0 flex-1"><Selo code={r.code} size={36} /></span>{x(relicDef(s, r.code)?.name ?? "", () => set({ ...l, relics: l.relics.filter((y) => y.id !== r.id) }))}</div>)}
    {l.people.map((p) => <div key={p.id} className="flex items-center gap-2 rounded-xl border border-orange-800 bg-orange-950/20 p-2"><Pessoa p={p} country={src?.country} />{x(p.name, () => set({ ...l, people: l.people.filter((y) => y.id !== p.id) }))}</div>)}
    <div className="flex flex-wrap gap-1.5"><button type="button" data-mais="rel" aria-expanded={abre === "rel"} className={`chip ${abre === "rel" ? "chip-on" : ""}`} onClick={() => setAbre(abre === "rel" ? "" : "rel")}><Icon name="reliquia" size={13} className="mr-1 inline" />Relíquia</button><button type="button" data-mais="gente" aria-expanded={abre === "gente"} className={`chip ${abre === "gente" ? "chip-on" : ""}`} onClick={() => setAbre(abre === "gente" ? "" : "gente")}><Icon name="moradores" size={13} className="mr-1 inline" />Moradores e casais</button></div>
    {abre === "gente" && <Gente src={src} sel={l.people} set={(people) => set({ ...l, people })} />}
    {abre === "rel" && (!rels ? <p className="p-2 text-xs text-stone-500">Carregando…</p> : !rels.length ? <p className="p-2 text-xs text-stone-500">{meu ? "Sua vila não tem relíquias livres." : `${nome} não tem relíquias livres.`}</p> : <div className="max-h-56 space-y-1 overflow-y-auto pr-1">{rels.map((r) => { const on = l.relics.some((y) => y.id === r.id); return <button key={r.id} type="button" data-rel-pega={r.code} aria-pressed={on} disabled={!on && l.relics.length >= 5} onClick={() => set({ ...l, relics: on ? l.relics.filter((y) => y.id !== r.id) : [...l.relics, r] })} className={`flex w-full rounded-lg border p-1.5 ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"}`}><Selo code={r.code} size={34} /></button>; })}</div>)}
    <label className="block text-xs text-stone-400">Ryō{trava ? " (o outro lado já paga ryō)" : meu ? ` (você tem ${fmt(Math.floor(s.village.ryo))})` : ""}<input data-l-ryo type="number" min={0} step={50} disabled={trava} value={l.ryo || ""} placeholder="0" onChange={(e) => set({ ...l, ryo: Math.max(0, Math.min(1000000, Math.floor(+e.target.value) || 0)) })} className="input mt-1 text-sm text-stone-100 disabled:opacity-50" /></label>
    {usados.map((k) => <div key={k} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{s.defs.items[k]?.name}{meu && <span className={`ml-1 text-xs ${l.items[k] > tenho(s, k) ? "text-red-400" : "text-stone-500"}`}>tem {fmt(tenho(s, k))}</span>}</span><input aria-label={`Quantidade de ${s.defs.items[k]?.name}`} type="number" min={1} value={l.items[k] || ""} onChange={(e) => muda(k, Math.max(0, Math.min(999999, Math.floor(+e.target.value) || 0)))} className="input w-24 text-sm" />{x(s.defs.items[k]?.name ?? k, () => { const { [k]: _, ...r } = l.items; set({ ...l, items: r }); })}</div>)}
    {usados.length < 5 && itens.length > 0 && <select data-l-item aria-label="Incluir item" value="" onChange={(e) => e.target.value && muda(e.target.value, meu ? Math.min(10, tenho(s, e.target.value)) : 10)} className="input text-sm"><option value="">+ Incluir um item…</option>{itens.map((k) => <option key={k} value={k}>{s.defs.items[k].name} (cerca de {fmt(s.defs.items[k].price)} ryō cada{meu ? `, tem ${fmt(tenho(s, k))}` : ""})</option>)}</select>}
    <Separa l={juntos(l.people)} />
  </section>;
}

/** O montador: serve para proposta nova e para contraproposta. */
export function Montar({ outra, inicio, deal, done }: { outra: Outra; inicio?: { give?: Partial<Lado>; want?: Partial<Lado> }; deal?: Livre; done: () => void }) {
  const { state, act } = useGame(), s = state!, [dou, setDou] = useState<Lado>({ ...VAZIO, ...(deal?.give ?? inicio?.give) }), [recebo, setRecebo] = useState<Lado>({ ...VAZIO, ...(deal?.want ?? inicio?.want) }), [busy, setBusy] = useState(false);
  const { data: minha } = useRpc<People>("kv_people", { p_village: null }), { data: deles } = useRpc<People>("kv_people", { p_village: outra.id }), { data: mundo } = useRpc<{ world: (Rel & { v: string; lot?: number })[] }>("kv_relic_deals");
  const lado = (l: Lado) => ({ ryo: l.ryo, items: limpos(l.items), relics: l.relics.map((r) => r.id).sort((a, b) => a - b), people: l.people.map((p) => p.id).sort((a, b) => a - b) }), a = lado(dou), b = lado(recebo), chaveDe = (l: ReturnType<typeof lado>) => JSON.stringify([l.ryo, Object.entries(l.items).sort(), l.relics, l.people]);
  const igual = !!deal && chaveDe(a) === chaveDe(lado({ ...VAZIO, ...deal.give })) && chaveDe(b) === chaveDe(lado({ ...VAZIO, ...deal.want }));
  const so = (l: Lado) => !l.relics.length && !l.people.length, pouco = (l: Lado) => so(l) && l.ryo + valorItens(s, limpos(l.items)) < 100, falta = dou.ryo > s.village.ryo || Object.entries(a.items).some(([k, q]) => q > tenho(s, k));
  const nada = so(dou) && so(recebo), motivo = nada ? "Inclua uma relíquia ou um morador" : pouco(dou) ? "Escolha o que você dá" : pouco(recebo) ? "Escolha o que você recebe" : falta ? "Falta ryō ou item" : igual ? "Mude alguma coisa para enviar" : null;
  // quem iria sozinho só por dinheiro também decide
  const decide = ([[dou, recebo], [recebo, dou]] as const).flatMap(([g, p]) => g.people.length && so(p) ? g.people.filter((x) => !g.people.some((y) => y.id === x.spouse_id)).map((x) => ({ x, c: chance(x, vale(s, p) * x.worth / Math.max(1, g.people.reduce((t, y) => t + y.worth, 0))) })) : []);
  const enviar = async () => { setBusy(true); const r = await (deal ? act("kv_barter_counter", { p_id: deal.id, p_give: a, p_want: b }, `Contraproposta enviada para ${outra.name}.`) : act("kv_barter_offer", { p_village: outra.id, p_give: a, p_want: b }, `Proposta enviada para ${outra.name}.`)); setBusy(false); if (r !== null) done(); };
  return <div data-montar className="space-y-3 text-sm">
    <div className="grid items-start gap-3 md:grid-cols-2">
      <Coluna meu l={dou} set={setDou} src={minha} rels={sortRelics(s, s.relics ?? []).filter((r) => !r.lot)} trava={recebo.ryo > 0} nome={s.village.name} />
      <Coluna meu={false} l={recebo} set={setRecebo} src={deles} rels={mundo ? mundo.world.filter((r) => r.v === outra.id && !r.lot) : null} trava={dou.ryo > 0} nome={outra.name} /></div>
    {!motivo && <p className="text-xs text-stone-400">{vale(s, dou) >= vale(s, recebo) * 1.5 ? "Você está dando bem mais do que recebe." : vale(s, recebo) >= vale(s, dou) * 1.5 ? `Está pedindo bem mais do que dá: ${outra.name} pode recusar.` : "Os dois lados valem parecido."} Os valores são só uma referência.</p>}
    {decide.length > 0 && <p className="text-xs text-stone-300">Sem relíquia nem morador em troca, a pessoa também decide: {decide.map((d) => `${d.x.name} topa com ${Math.round(d.c * 100)}% de chance`).join(", ")}.</p>}
    <p className="text-xs text-stone-500">Seu ryō e seus itens ficam guardados até a resposta e voltam se não der certo. O ryō paga 5% de taxa. Casais vão com os filhos pequenos, e um casal de puro sangue começa o bairro do clã na vila nova.</p>
    <button data-montar-enviar className="btn w-full" disabled={busy || !!motivo || dou.people.length > 6 || recebo.people.length > 6} onClick={enviar}><Icon name="diplomacia" size={15} className="mr-1.5" />{motivo ?? (deal ? "Enviar contraproposta" : `Propor a ${outra.name}`)}</button>
  </div>;
}
