"use client";
// Passe de batalha da temporada: recompensas, desafios, guarda-roupa e as metades de Kurama.
import { NomeCla } from "@/components/NomeCla";
import { NomeVila } from "@/components/Selo";
import { Catalogo } from "@/components/Catalogo";
import { Comprar, Pacote, useLoja } from "@/components/Comprar";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FotoPerfil, folgaAura, fundoDe } from "@/components/Cosmeticos";
import { Crest } from "@/components/Crest";
import { PoderArte } from "@/components/Dote";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { CosArte, MetadeArte, RecArte, RecNome, recTipo } from "@/components/PasseArte";
import { Avatar, Bar, Modal, Rosto, Tabs } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { Titulo, VillageCrest } from "@/components/VillageCrest";
import { mudouSkin } from "@/lib/fotos";
import { tiraDoGif } from "@/lib/gif";
import { SKINS, nomeCos, partes, progresso, skinUrl, type Passe, type Rec } from "@/lib/passe";
import type { Cos } from "@/lib/premios";
import { fmt, roleLabel, until, type Clan, type Resident } from "@/lib/kv";
import { sfx } from "@/lib/sfx";

type Aba = "tudo" | "recompensas" | "desafios" | "guarda" | "kurama";
type Nivel = { n: number; g?: Rec[]; p?: Rec[] };
export default function PassePage() {
  const { state } = useGame(), { data, reload } = useRpc<Passe>("kv_passe"), [aba, setAba] = useState<Aba | null>(null), [ganhou, setGanhou] = useState<Rec[] | null>(null);
  useEffect(() => { const a = new URLSearchParams(location.search).get("aba"); if (a && ["recompensas", "desafios", "guarda", "kurama", "tudo"].includes(a)) setAba(a as Aba); }, []);
  if (!data) return <div><h1 className="h1">Passe de batalha</h1><p className="text-stone-500">Carregando…</p></div>;
  const aberto = data.s !== null, tab = aba ?? (aberto ? "recompensas" : "guarda");
  return (
    <div className="space-y-4">
      <div><h1 className="h1">Passe de batalha</h1><p className="sub !mb-0">{aberto ? "Complete metas e desafios para subir de nível e pegar recompensas até o fim da temporada. Os cosméticos são seus para sempre." : "O passe não está aberto agora. O que você já ganhou continua aqui para usar."}</p></div>
      {aberto && <Topo d={data} reload={reload} onGanhou={setGanhou} />}
      <Tabs value={tab} onChange={setAba} items={[...(aberto ? [["recompensas", "Recompensas"], ["desafios", "Desafios"]] as [Aba, string][] : []), ["guarda", `Guarda-roupa (${data.tem.length})`], ["kurama", "Kurama"], ["tudo", "Tudo que dá para desbloquear"]]} />
      {tab === "recompensas" && aberto && <Recompensas d={data} reload={reload} onGanhou={setGanhou} />}
      {tab === "desafios" && aberto && <Desafios d={data} />}
      {tab === "guarda" && <GuardaRoupa d={data} reload={reload} />}
      {tab === "kurama" && <Kurama d={data} reload={reload} />}
      {tab === "tudo" && <Catalogo d={data} />}
      <Modal open={!!ganhou} onClose={() => setGanhou(null)} title="Recompensas do passe" wide>{ganhou && <><div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3" data-ganhou>{ganhou.map((r, i) => <div key={i} className="kv-pop flex flex-col items-center gap-1.5 rounded-xl border border-amber-800/60 bg-amber-950/20 p-2 text-center text-xs"><RecArte r={r} /><b><RecNome r={r} /></b></div>)}</div>
        <button className="btn mt-4 w-full" onClick={() => { setGanhou(null); if (ganhou.some((r) => r.k === "cos" || r.k === "skin")) setAba("guarda"); }}>{ganhou.some((r) => r.k === "cos" || r.k === "skin") ? "Abrir o guarda-roupa" : "Continuar"}</button></>}</Modal>
      {state!.village.master && <p className="text-xs text-stone-500">A conta mestre não participa do passe.</p>}
    </div>
  );
}
const paraPegar = (d: Passe) => (d.niveis ?? []).filter(([n, t]) => n <= d.lv && (t === "g" ? !d.g.includes(n) : d.pago && !d.p.includes(n))).length;
function usePegar(reload: () => void, onGanhou: (l: Rec[]) => void) {
  const { act } = useGame(), [busy, setBusy] = useState(false);
  return { busy, pega: async (t?: "g" | "p", n?: number) => { setBusy(true); const r = (await act("kv_pass_claim", { p_track: t ?? null, p_level: n ?? null })) as { l: Rec[] } | null; setBusy(false); if (r) { sfx.reveal(true); onGanhou(r.l); reload(); } } };
}
function Topo({ d, reload, onGanhou }: { d: Passe; reload: () => void; onGanhou: (l: Rec[]) => void }) {
  const loja = useLoja(reload), now = useNow(), g = progresso(d.pontos, d.lv), n = paraPegar(d), { busy, pega } = usePegar(reload, onGanhou);
  return <><section data-passe-topo className="panel relative overflow-hidden border-orange-800 bg-gradient-to-br from-orange-950/70 via-stone-950 to-red-950/50">
    <div className="flex flex-wrap items-center gap-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full border-4 border-amber-500 bg-stone-950 text-center shadow-[0_0_24px_rgba(245,158,11,.35)]"><span><b data-nivel className="block font-ninja text-3xl leading-none text-amber-200">{d.lv}</b><span className="text-[10px] text-stone-400">nível</span></span></div>
      <div className="min-w-0 flex-1 basis-56"><div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3"><b className="font-ninja text-xl">Temporada {d.s}</b>{d.fim && <span className="text-xs text-stone-400">termina em {until(d.fim, now)}</span>}</div>
        <Bar value={g.pct} color="#f59e0b" /><div className="mt-1 text-xs text-stone-300">{d.lv >= 125 ? "Você chegou ao nível máximo." : <>Faltam <b className="tabular-nums">{fmt(g.falta)}</b> pontos para o nível {d.lv + 1}</>}</div></div>
      <button data-pegar-tudo className="btn max-sm:w-full" disabled={!n || busy} onClick={() => pega()}>{n ? `Pegar tudo (${n})` : "Nada para pegar"}</button>
    </div>
    {!d.pago && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-100"><p className="min-w-0 flex-1 basis-64">Você está na trilha gratuita, que dá recompensa a cada 3 níveis. A trilha paga dá em todos os níveis, e quem abre no meio da temporada leva também tudo o que já passou.</p><Comprar item="passe" loja={loja} /></div>}
  </section>
  {!d.pago && <Pacote loja={loja} />}</>;
}

/* ===== recompensas ===== */
function Recompensas({ d, reload, onGanhou }: { d: Passe; reload: () => void; onGanhou: (l: Rec[]) => void }) {
  const [ver, setVer] = useState<[number, "g" | "p"] | null>(null), trilho = useRef<HTMLDivElement>(null), { busy, pega } = usePegar((() => { reload(); }), (l) => { setVer(null); onGanhou(l); });
  const L = useMemo(() => { const m: Nivel[] = Array.from({ length: 125 }, (_, i) => ({ n: i + 1 })); for (const [n, t, r] of d.niveis ?? []) m[n - 1][t] = r; return m; }, [d.niveis]);
  const ir = (n: number, suave = true) => { const el = trilho.current?.querySelector<HTMLElement>(`[data-coluna="${n}"]`); if (el && trilho.current) trilho.current.scrollTo({ left: el.offsetLeft - trilho.current.clientWidth / 2 + el.clientWidth / 2, behavior: suave ? "smooth" : "auto" }); };
  useEffect(() => { ir(Math.max(1, Math.min(125, d.lv + 1)), false); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const estado = (n: number, t: "g" | "p") => ((t === "g" ? d.g : d.p).includes(n) ? "ok" : n > d.lv ? "longe" : t === "p" && !d.pago ? "paga" : "pega");
  const Cel = ({ x, t }: { x: Nivel; t: "g" | "p" }) => { const r = x[t]; if (!r) return <div className="h-[158px] rounded-xl border border-dashed border-stone-800/70" />; const e = estado(x.n, t); return (
    <button type="button" data-rec={`${t}${x.n}`} data-estado={e} onClick={() => setVer([x.n, t])} className={`relative flex h-[158px] w-full flex-col items-center justify-between overflow-hidden rounded-xl border-2 p-1.5 text-center text-[11px] leading-tight transition hover:brightness-125 ${e === "pega" ? "border-emerald-400 bg-emerald-950/40 shadow-[0_0_14px_rgba(52,211,153,.35)]" : t === "p" ? "border-amber-700/80 bg-gradient-to-b from-amber-950/60 to-stone-950" : "border-stone-700 bg-stone-950"} ${e === "ok" ? "opacity-55" : ""}`}>
      <span className="grid w-full flex-1 place-items-center overflow-hidden"><RecArte r={r[0]} size={r[0].k === "cos" && r[0].c!.startsWith("titulo") ? 80 : 74} /></span>
      <b className="line-clamp-2 w-full">{r[0].k === "cos" && r[0].c!.startsWith("titulo") ? "Título" : <RecNome r={r[0]} />}</b>{r.length > 1 && <span className="text-[10px] text-amber-200">+{r.length - 1} {r.length > 2 ? "itens" : "item"}</span>}
      {e === "ok" ? <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-600 text-white"><Icon name="check" size={12} /></span> : e === "pega" ? <span className="absolute right-1 top-1 rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-stone-950">pegar</span> : e === "paga" ? <span className="absolute right-1 top-1 text-amber-300"><Icon name="lock" size={14} /></span> : null}
    </button>); };
  const v = ver && L[ver[0] - 1], rv = v && v[ver![1]], ev = ver && estado(...ver);
  return <section className="panel p-3" data-trilhas>
    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs"><span className="text-stone-400">Ir para o nível</span>{[1, 25, 50, 75, 100, 125].map((n) => <button key={n} className="chip" onClick={() => ir(n)}>{n}</button>)}<button className="chip border-amber-700 text-amber-200" onClick={() => ir(Math.max(1, d.lv))}>o meu ({d.lv})</button></div>
    <div className="flex gap-2">
      <div className="hidden w-20 shrink-0 flex-col justify-between py-1 text-xs font-bold sm:flex"><span className="grid h-[158px] place-items-center text-center text-stone-300">Gratuita</span><span className="grid h-[158px] place-items-center text-center text-amber-300">Paga</span></div>
      <div ref={trilho} className="relative flex min-w-0 flex-1 gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">{L.map((x) => <div key={x.n} data-coluna={x.n} className="w-[112px] shrink-0 [contain-intrinsic-size:112px_370px] [content-visibility:auto]">
        <Cel x={x} t="g" /><div className="relative my-1.5 grid place-items-center"><span className={`absolute inset-x-[-6px] h-1 ${x.n <= d.lv ? "bg-amber-500" : "bg-stone-800"}`} /><span className={`relative grid h-7 min-w-7 place-items-center rounded-full border-2 px-1 text-xs font-black tabular-nums ${x.n <= d.lv ? "border-amber-300 bg-amber-500 text-stone-950" : x.n > 100 ? "border-red-700 bg-red-950 text-red-200" : "border-stone-700 bg-stone-900 text-stone-400"}`}>{x.n}</span></div><Cel x={x} t="p" /></div>)}</div>
    </div>
    <p className="mt-1 text-xs text-stone-500">Em cima, a trilha gratuita. Embaixo, a paga. Toque em uma recompensa para ver de perto.</p>
    <Modal open={!!rv} onClose={() => setVer(null)} title={ver ? `Nível ${ver[0]} · trilha ${ver[1] === "g" ? "gratuita" : "paga"}` : ""}>{rv && ver && <div className="space-y-4" data-detalhe>
      {rv.map((r, i) => <div key={i} className="flex flex-col items-center gap-3 overflow-hidden rounded-xl border border-stone-800 bg-stone-950 p-5 text-center"><RecArte r={r} size={r.k === "cos" || r.k === "kurama" ? 150 : 90} /><div><b className="block text-lg"><RecNome r={r} /></b><span className="text-xs text-stone-400">{recTipo(r)}</span>{r.k === "skin" && <span className="mt-1 block text-xs text-stone-400">Você escolhe a skin na lista do guarda-roupa. Ela troca a foto do personagem e não muda a força.</span>}{r.k === "kurama" && <span className="mt-1 block text-xs text-stone-400">Dá +{d.metade}% de força, divididos entre todos que chegarem ao nível 125 e pegarem a mesma metade.</span>}</div></div>)}
      <button className="btn w-full" data-pegar disabled={ev !== "pega" || busy} onClick={() => pega(ver[1], ver[0])}>{ev === "ok" ? "Já é sua" : ev === "pega" ? "Pegar" : ev === "paga" ? "Só na trilha paga" : `Chegue ao nível ${ver[0]}`}</button></div>}</Modal>
  </section>;
}

/* ===== desafios ===== */
function Desafios({ d }: { d: Passe }) {
  const now = useNow();
  return <div className="grid gap-4 lg:grid-cols-2">
    <section className="panel" data-diarios><h2 className="font-bold">Metas do dia</h2><p className="mt-1 text-sm text-stone-300">Cada meta do dia que você receber vale <b className="text-amber-200">{d.valor.meta} pontos</b>. Receber as três dá mais {d.valor.meta}, então um dia completo vale {d.valor.meta * 4}.</p>
      <Link href="/" className="btn mt-3">Ver as metas de hoje</Link></section>
    <section className="panel" data-semana><div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-bold">Desafios da semana</h2>{d.semana_fim && <span className="text-xs text-stone-400">novos em {until(d.semana_fim, now)}</span>}</div>
      <p className="mb-3 text-xs text-stone-400">Cada um vale <b className="text-amber-200">{d.valor.desafio} pontos</b> e conta sozinho, sem precisar buscar.</p>
      <div className="space-y-2">{(d.semana ?? []).map((q) => <Link key={q.code} href={q.href} className={`flex items-center gap-3 rounded-lg border p-2 ${q.ok ? "border-emerald-800 bg-emerald-950/30" : "border-stone-800 hover:bg-stone-800"}`}><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${q.ok ? "bg-emerald-600 text-white" : "bg-stone-800 text-amber-300"}`}><Icon name={q.ok ? "check" : q.icon} size={18} /></span><span className="min-w-0 flex-1"><span className="flex justify-between gap-2 text-sm"><span>{q.name}</span><span className="shrink-0 tabular-nums text-stone-400">{Math.min(q.done, q.need)}/{q.need}</span></span><Bar value={(100 * Math.min(q.done, q.need)) / q.need} color={q.ok ? "#34d399" : "#f59e0b"} /></span></Link>)}</div></section>
  </div>;
}

/* ===== guarda-roupa ===== */
const LUGAR: Record<string, [keyof Cos, string]> = { titulo: ["ti", "Título"], aura: ["au", "Aura do Kage"], borda: ["bo", "Borda da foto"], foto: ["fo", "Foto animada"], fundo: ["fu", "Fundo do cartão"], moldura: ["ml", "Moldura da logo"], fx: ["fx", "Efeito da logo da vila"], cena: ["ce", "Cena da vila"], monte: ["mo", "Monumento dos Kages"] };
function GuardaRoupa({ d, reload }: { d: Passe; reload: () => void }) {
  const { state, act } = useGame(), s = state!, v = s.village, cos: Cos = v.cos ?? {}, [busy, setBusy] = useState(false), tem = (t: string) => d.tem.filter((c) => c.startsWith(`${t}:`));
  const usa = async (slot: string, c: string | null, clan?: number) => { setBusy(true); await act("kv_wear", { p_slot: slot, p_code: c, ...(clan ? { p_clan: clan } : {}) }, c ? `${nomeCos(c)} em uso.` : "Removido."); setBusy(false); reload(); };
  const Op = ({ on, c, faz, children }: { on: boolean; c: string; faz: () => void; children: React.ReactNode }) => <button type="button" data-veste={c} aria-pressed={on} disabled={busy} onClick={() => !on && faz()} className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 p-2 text-center text-[11px] leading-tight ${on ? "border-orange-400 bg-orange-950/50" : "border-stone-800 bg-stone-950 hover:border-stone-500"}`}>{children}</button>;
  const grade = "grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-2";
  const kage = [...tem("olho"), ...tem("peca")], clas = s.clans.filter((c) => c.mine && c.custom);
  if (!d.tem.length && !d.escolhas) return <section className="panel text-sm text-stone-300">Seu guarda-roupa está vazio. Pegue recompensas do passe para começar.</section>;
  return <div className="space-y-4">
    <section className="panel" data-previa style={fundoDe(cos)}><div className="flex flex-wrap items-center gap-6 px-2 py-3"><FotoPerfil src={v.avatar} cos={cos} size={96} className={cos.au === "susanoo" ? folgaAura(cos.au) : ""} vazio={(() => { const k = s.residents.find((r) => r.is_kage); return k ? <Rosto r={k} /> : null; })()} /><VillageCrest flag={v} size={88} /><div className="min-w-0"><b className="flex min-w-0 text-xl"><NomeVila name={v.name} cos={v.cos} /></b><Titulo p={cos.t ?? cos.ti} /></div></div></section>
    {Object.entries(LUGAR).map(([t, [slot, nome]]) => tem(t).length > 0 && <section key={t} className="panel" data-lugar={t}><h2 className="mb-2 font-bold">{nome}</h2>{t === "monte" && <p className="mb-2 text-xs text-stone-400">Cada pessoa que assume o cargo de Kage ganha o rosto esculpido no morro da vila: quem fundou e as 3 mais recentes.</p>}
      <div className={grade}><Op on={!cos[slot]} c={`${t}:nada`} faz={() => usa(slot, null)}>Nenhum</Op>{tem(t).map((c) => <Op key={c} on={cos[slot] === partes(c)[1]} c={c} faz={() => usa(slot, c)}><CosArte c={c} size={76} rosto={d.monte[0]} />{t !== "titulo" && <span>{nomeCos(c)}</span>}</Op>)}</div></section>)}
    {kage.length > 0 && <section className="panel" data-lugar="kage"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Olhos e roupas do Kage</h2><Link href="/kage/?editar=1" className="btn btn-sm">Vestir em Meu Kage</Link></div><div className={grade}>{kage.map((c) => <div key={c} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 bg-stone-950 p-2 text-center text-[11px] leading-tight"><CosArte c={c} size={68} /><span>{nomeCos(c)}</span></div>)}</div></section>}
    <Gifs d={d} clas={clas} reload={reload} />
    {tem("fx").length > 0 && <section className="panel" data-lugar="clas"><h2 className="font-bold">Efeitos nos seus clãs</h2>{!clas.length ? <p className="mt-1 text-xs text-stone-400">Quando você criar um clã por mutação, pode usar aqui os efeitos da logo no clã e na kekkei genkai dele.</p> : <div className="mt-2 space-y-3">{clas.map((c) => <div key={c.id} className="rounded-xl border border-stone-800 bg-stone-950 p-3"><b style={{ color: c.color }}><NomeCla c={c} /></b>{([["c", "Logo do clã"], ["k", "Kekkei genkai"]] as const).map(([k, l]) => (k === "c" || c.poder) && <div key={k} className="mt-2 flex flex-wrap items-center gap-2"><span className="flex w-36 items-center gap-2 text-xs text-stone-300">{k === "c" ? <Crest clan={c} size={44} /> : <PoderArte clan={c} size={40} />}{l}</span>
      <button className={`chip ${!c.fx?.[k] ? "chip-on" : ""}`} disabled={busy} onClick={() => usa(k, null, c.id)}>Nenhum</button>{tem("fx").map((f) => <button key={f} data-cla-fx={`${k}:${f}`} className={`chip ${c.fx?.[k] === partes(f)[1] ? "chip-on" : ""}`} disabled={busy} onClick={() => usa(k, f, c.id)}>{nomeCos(f)}</button>)}</div>)}</div>)}</div>}</section>}
    <Skins d={d} reload={reload} />
  </div>;
}
function Gifs({ d, clas, reload }: { d: Passe; clas: Clan[]; reload: () => void }) {
  const { state, act, toast } = useGame(), v = state!.village, [busy, setBusy] = useState(false), tem = (k: string) => d.tem.includes(`gif:${k}`);
  if (!["perfil", "cla", "kekkei", "vila"].some(tem)) return null;
  const manda = async (kind: string, f: File | null, clan?: number) => { setBusy(true); try { const img = f ? await tiraDoGif(f, kind === "perfil" || kind === "kekkei") : null; if (await act("kv_anim_set", { p_kind: kind, p_img: img, ...(clan ? { p_clan: clan } : {}) }, f ? "Gif salvo." : "Gif tirado.") !== null) reload(); } catch (e) { toast((e as Error).message, "err"); } setBusy(false); };
  const Linha = ({ kind, t, on, clan, children }: { kind: string; t: string; on: boolean; clan?: number; children: React.ReactNode }) => <div data-gif-lugar={kind} className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-800 bg-stone-950 p-3"><span className="grid h-16 w-16 place-items-center">{children}</span><b className="min-w-0 flex-1 text-sm">{t}</b><label className={`btn btn-sm cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>{busy ? "Enviando…" : on ? "Trocar gif" : "Enviar gif"}<input type="file" accept="image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) manda(kind, f, clan); }} /></label>{on && <button className="btn-ghost btn-sm" disabled={busy} onClick={() => manda(kind, null, clan)}>Tirar</button>}</div>;
  return <section className="panel space-y-2" data-lugar="gif"><h2 className="font-bold">Seus gifs</h2><p className="text-xs text-stone-400">O jogo diminui o gif no seu aparelho antes de enviar. Todos os jogadores veem, então use só imagens que possam aparecer para qualquer pessoa.</p>
    {tem("perfil") && <Linha kind="perfil" t="Foto de perfil" on={!!v.cos?.gp}><FotoPerfil src={v.avatar} cos={{ gp: v.cos?.gp }} size={60} /></Linha>}{tem("vila") && <Linha kind="vila" t="Logo da vila" on={!!v.cos?.gv}><VillageCrest flag={{ ...v, cos: { gv: v.cos?.gv } }} size={56} /></Linha>}
    {clas.map((c) => <div key={c.id} className="space-y-2">{tem("cla") && <Linha kind="cla" clan={c.id} t={`Logo do clã ${c.name}`} on={!!c.fx?.cg}><Crest clan={c} size={52} /></Linha>}{tem("kekkei") && c.poder && <Linha kind="kekkei" clan={c.id} t={`Kekkei genkai de ${c.name}`} on={!!c.fx?.kg}><PoderArte clan={c} size={52} /></Linha>}</div>)}
    {(tem("cla") || tem("kekkei")) && !clas.length && <p className="text-xs text-stone-500">O gif de clã aparece aqui quando você tiver um clã criado por mutação.</p>}</section>;
}
function Skins({ d, reload }: { d: Passe; reload: () => void }) {
  const { state, act } = useGame(), s = state!, [q, setQ] = useState(""), [so, setSo] = useState<"vila" | "minhas" | "todas">("vila"), [sel, setSel] = useState<string | null>(null), [busy, setBusy] = useState(false), [c1, c2] = d.escolhas ?? [0, 0];
  const donos = useMemo(() => new Map(s.residents.filter((r) => r.status === "morador" && r.char_id).map((r) => [r.char_id!, r])), [s.residents]), minhas = new Set(d.tem.filter((c) => c.startsWith("skin:")).map((c) => c.slice(5)));
  if (!d.escolhas && !minhas.size) return null;
  const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), l = Object.entries(SKINS).filter(([c, [ch, n]]) => (so === "todas" || (so === "minhas" ? minhas.has(c) : donos.has(ch))) && norm(n).includes(norm(q)));
  const x = sel ? SKINS[sel] : null, r = x ? donos.get(x[0]) : undefined, faz = async (fn: string, a: Record<string, unknown>, m: string) => { setBusy(true); const ok = await act(fn, a, m); setBusy(false); if (ok !== null) { reload(); mudouSkin(); } };
  return <section className="panel" data-lugar="skin"><h2 className="font-bold">Skins dos personagens</h2><p className="mt-1 text-xs text-stone-400">Outra foto para os personagens do anime da sua vila. É só visual: a força continua a mesma. Escolhas livres: comuns <b className="text-sky-300">{c1}</b>, especiais <b className="text-amber-300">{c2}</b>.</p>
    <div className="my-2 flex flex-wrap gap-2">{([["vila", "De quem mora aqui"], ["minhas", `Minhas (${minhas.size})`], ["todas", "Todas"]] as const).map(([k, t]) => <button key={k} className={`chip ${so === k ? "chip-on" : ""}`} onClick={() => setSo(k)}>{t}</button>)}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar personagem" className="input !w-48 !py-1 text-sm" /></div>
    <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2 overflow-y-auto pr-1">{l.map(([c, [ch, n, t]]) => <button key={c} data-skin={c} onClick={() => setSel(c)} className={`relative overflow-hidden rounded-xl border-2 text-left text-[11px] leading-tight hover:brightness-125 ${minhas.has(c) ? "border-emerald-500" : t === 2 ? "border-amber-700" : "border-stone-700"}`}><img src={skinUrl(c)} alt="" loading="lazy" className={`aspect-square w-full object-cover ${minhas.has(c) ? "" : "brightness-75"}`} /><span className="block p-1.5">{n}</span>{donos.has(ch) && <span className="absolute left-1 top-1 rounded bg-stone-950/85 px-1 text-[10px] text-emerald-300">na vila</span>}</button>)}</div>
    {!l.length && <p className="text-sm text-stone-500">{so === "vila" ? "Nenhum personagem da sua vila tem skin por enquanto. Veja todas para escolher uma para a sua foto de perfil." : "Nada encontrado."}</p>}
    <Modal open={!!x} onClose={() => setSel(null)} title={x?.[1] ?? ""}>{x && sel && <div className="space-y-3 text-sm"><img src={skinUrl(sel)} alt={x[1]} className="mx-auto w-64 max-w-full rounded-2xl border-2 border-stone-700" />
      {minhas.has(sel) ? <>{r ? <button className="btn w-full" disabled={busy} data-vestir-skin onClick={() => faz("kv_skin_set", { p_resident: r.id, p_code: d.skins[r.id] === sel ? null : sel }, d.skins[r.id] === sel ? "Skin tirada." : `${r.name} está de skin nova.`)}>{d.skins[r.id] === sel ? `Tirar de ${r.name}` : `Usar em ${r.name}`}</button> : <p className="text-stone-400">Esse personagem não mora na sua vila agora. Você ainda pode usar a skin como foto de perfil.</p>}
        <button className="btn-ghost w-full" disabled={busy || d.avatar?.skin === sel} data-skin-perfil onClick={() => faz("kv_avatar_skin", { p_code: sel }, "Foto de perfil trocada.")}>{d.avatar?.skin === sel ? "É a sua foto de perfil" : "Usar como foto de perfil"}</button></>
        : <button className="btn w-full" data-liberar-skin disabled={busy || (x[2] === 1 ? c1 : c2) < 1} onClick={() => faz("kv_skin_unlock", { p_code: sel }, "A skin é sua.")}>{(x[2] === 1 ? c1 : c2) < 1 ? (x[2] === 1 ? "Falta uma escolha comum" : "Falta uma escolha especial") : x[2] === 1 ? "Liberar com 1 escolha comum" : "Liberar com 1 escolha especial"}</button>}</div>}</Modal>
  </section>;
}

/* ===== Kurama ===== */
function Kurama({ d, reload }: { d: Passe; reload: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), [abre, setAbre] = useState<"yin" | "yang" | null>(null), [sel, setSel] = useState<Resident | null>(null), [busy, setBusy] = useState(false);
  const { data: fits } = useRpc<{ id: number; why?: string | null }[]>("kv_kurama_fits"), por = useMemo(() => new Map((fits ?? []).map((f) => [f.id, f.why])), [fits]), l = useMemo(() => s.residents.filter((r) => r.status === "morador" && por.has(r.id)).sort((a, b) => Number(!!por.get(a.id)) - Number(!!por.get(b.id)) || b.power - a.power), [s.residents, por]), f = useSearch(l, s.clans);
  const sela = async () => { if (!sel || !abre) return; setBusy(true); const ok = await act("kv_kurama_seal", { p_half: abre, p_resident: sel.id }, `A metade de Kurama foi selada em ${sel.name}.`); setBusy(false); if (ok !== null) { sfx.sage(); setAbre(null); setSel(null); reload(); } };
  return <div className="space-y-4" data-kurama>
    <section className="panel"><h2 className="font-bold">A raposa dividida em duas</h2><p className="mt-1 text-sm text-stone-300">No anime, Minato separou Kurama em duas metades: uma ficou com ele e a outra com Naruto. Aqui, a metade Yin é a última recompensa da trilha gratuita e a Yang é a da paga. Cada metade tem força de +{d.metade}%, dividida por igual entre todos que a conquistarem. Quanto mais gente chegar lá, menor a parte de cada um.</p></section>
    <div className="grid gap-4 sm:grid-cols-2">{(["yin", "yang"] as const).map((m) => { const k = d.kurama[m], r = k.id ? s.residents.find((x) => x.id === k.id) : null, cada = d.metade / Math.max(1, k.n + (k.meu ? 0 : 1)), espera = k.at ? new Date(new Date(k.at).getTime() + 3 * 864e5).toISOString() : null, preso = !!r && !!espera && new Date(espera).getTime() > now; return (
      <section key={m} className="panel" data-kurama-metade={m} style={{ borderColor: m === "yin" ? "#7f1d1d" : "#b45309" }}><div className="flex gap-4"><MetadeArte m={m} className="h-36 w-28 shrink-0" /><div className="min-w-0 text-sm"><h3 className="font-ninja text-lg">{m === "yin" ? "Metade Yin" : "Metade Yang"}</h3><p className="text-stone-300">{k.n === 0 ? "Ninguém conquistou ainda." : k.n === 1 ? "1 vila tem esta metade." : `${k.n} vilas têm esta metade.`}</p>
        <p className="mt-1">{k.meu ? "Sua parte agora" : "Sua parte, se pegasse hoje"}: <b className="text-amber-300" data-parte>+{cada.toFixed(1).replace(".", ",").replace(",0", "")}% de força</b></p>
        {!k.meu ? <p className="mt-2 text-xs text-stone-400">{m === "yin" ? "Chegue ao nível 125." : "Chegue ao nível 125 na trilha paga."}</p> : r ? <div className="mt-2 flex items-center gap-2"><Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={36} /><span className="min-w-0 text-xs"><b className="block truncate">{r.name}</b>poder {fmt(r.power)}</span></div> : <p className="mt-2 text-xs text-orange-200">Escolha um ninja para guardar a sua parte.</p>}</div></div>
        {k.meu && <button className="btn mt-3 w-full" data-selar={m} disabled={preso} onClick={() => { setAbre(m); setSel(null); }}>{preso ? `O selo firma em ${until(espera!, now)}` : r ? "Passar para outra pessoa" : "Selar em um ninja"}</button>}</section>); })}</div>
    <p className="text-xs text-stone-500">As duas metades podem ficar no mesmo ninja, e a força soma. Quem morre ou sai da vila perde o selo, e a sua parte volta para você selar de novo. Vale também na próxima temporada.</p>
    <Modal open={!!abre} onClose={() => setAbre(null)} title="Quem vai guardar a sua parte?">{abre && <>{f.box}<div className="max-h-[52vh] space-y-1.5 overflow-y-auto pr-1">{f.shown.map((r) => { const w = por.get(r.id) ?? (d.kurama[abre].id === r.id ? "já guarda esta metade" : null); return <button key={r.id} disabled={!!w} aria-pressed={sel?.id === r.id} data-candidato={r.id} onClick={() => setSel(r)} className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left disabled:opacity-45 ${sel?.id === r.id ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"}`}><Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={38} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-[11px] text-stone-400">{w ? <span className="text-orange-300">{w}</span> : <>{roleLabel(r)} · poder {fmt(r.power)}</>}</span></span></button>; })}</div>
      <button className="btn mt-3 w-full" data-confirma-selo disabled={!sel || busy} onClick={sela}>{sel ? `Selar em ${sel.name}` : "Escolha alguém"}</button></>}</Modal>
  </div>;
}
