"use client";
// Personalizar, no Perfil: tudo o que a vila e o Kage podem usar, vindo de ranking, do passe e do apoio, num lugar só.
// O que já é da vila entra em uso no toque. O que ainda não é aparece só como prévia no cartão do perfil.
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Etiqueta, EXCL_NOME, ExclArte } from "./Catalogo";
import { fundoPasse } from "./Cosmeticos";
import { EditorCartao } from "./EditorCartao";
import { useGame } from "./Game";
import { Gifs } from "./Gifs";
import { Icon } from "./Icon";
import { ABAS_KAGE, KageEditor, type AbaKage } from "./KageEditor";
import { CosArte } from "./PasseArte";
import { Titulo, VillageCrest } from "./VillageCrest";
import { Rosto, Tabs } from "./ui";
import { useRpc } from "./useRpc";
import { EXCL } from "@/lib/apoio";
import { GRATIS, ehGratis } from "@/lib/gratis";
import { OLHOS, nomeCos, type Passe } from "@/lib/passe";
import { CATS, fundoCss, tituloDe, type Cos, type InfoTemporada, type Premio } from "@/lib/premios";

export type Prova = Partial<Cos> | null;
type Props = { setProva: (p: Prova) => void; onFoto: () => void };
type Slot = Exclude<keyof Cos, "ap">;
type Op = { c: string; nome: string; arte: ReactNode; tem: boolean; o: "rank" | "gratis" | "passe" | "pago" | "apoio"; n?: number; ve: Partial<Cos>; faz: () => Promise<unknown>; semNome?: boolean };
type Grupo = { k: string; nome: string; dica?: string; slots: Slot[]; ops: Op[]; largo?: boolean };
type Aba = "nome" | "cartao" | "foto" | "fundo" | "titulo" | "logo" | "kage" | "vila";
const ABAS: [Aba, string][] = [["nome", "Nome da vila"], ["cartao", "Cartão de visitas"], ["foto", "Foto"], ["fundo", "Fundo"], ["titulo", "Título"], ["logo", "Logo"], ["kage", "Kage"], ["vila", "Vila"]];
const APOIO = new Set<Slot>(["nm", "bv", "fv"]), RANK = new Set<Slot>(["t", "m", "f"]), ORD = ["", "1º", "2º", "3º"];

export function Personalizar(p: Props) { return useGame().state!.passe ? <ComPasse {...p} /> : <Painel {...p} d={null} reload={() => {}} />; }
function ComPasse(p: Props) { const { data, reload } = useRpc<Passe>("kv_passe"); return <Painel {...p} d={data} reload={reload} />; }

function Painel({ d, reload, setProva, onFoto }: Props & { d: Passe | null; reload: () => void }) {
  const { state, act } = useGame(), s = state!, v = s.village, cos: Cos = v.cos ?? {}, apoia = !!s.apoio?.on, { data: t } = useRpc<InfoTemporada>("kv_temporada");
  const [aba, setAba] = useState<Aba>("nome"), [busy, setBusy] = useState(false), [vendo, setVendo] = useState<Op | null>(null), [editor, setEditor] = useState<AbaKage | null>(null), kage = s.residents.find((r) => r.is_kage);
  const meus = useMemo(() => new Set(d?.tem ?? []), [d]), nivel = useMemo(() => new Map((d?.niveis ?? []).flatMap(([n, tr, rs]) => rs.filter((x) => x.k === "cos").map((x) => [x.c!, [n, tr] as const] as const))), [d]);
  const premios = (t?.premios ?? []).map((x) => [x.s, x.cat, x.place] as Premio).filter((p) => CATS[p[1]]);

  // ---------- de onde vem cada opção ----------
  const doApoio = (k: "nm" | "bv" | "fv"): Op[] => (s.apoio ? Object.keys(EXCL[k]).map((c) => ({ c: `${k}:${c}`, nome: EXCL[k][c], arte: <ExclArte t={k} c={c} />, tem: apoia, o: "apoio", ve: { [k]: c }, faz: () => act("kv_apoio_usa", { p_slot: k, p_code: c }, `${EXCL[k][c]} em uso.`) })) : []);
  const doPasse = (tipo: string, k: Slot): Op[] => [...new Set([...GRATIS, ...meus, ...nivel.keys()])].filter((c) => c.startsWith(`${tipo}:`)).map((c): Op => { const n = nivel.get(c), livre = ehGratis(c); return { c, nome: nomeCos(c), arte: <CosArte c={c} size={76} rosto={d?.monte[0]} />, tem: livre || meus.has(c), o: livre ? "gratis" : n?.[1] === "p" ? "pago" : "passe", n: n?.[0], ve: { [k]: c.slice(tipo.length + 1) }, faz: () => act("kv_wear", { p_slot: k, p_code: c }, `${nomeCos(c)} em uso.`), semNome: tipo === "titulo" }; }).sort((a, b) => +b.tem - +a.tem || (a.n ?? 0) - (b.n ?? 0));
  const doRanking = (k: "t" | "m" | "f"): Op[] => premios.filter((p) => k !== "f" || p[2] === 1).map((p) => ({ c: `${k}:${p[1]}`, nome: CATS[p[1]].nome, tem: true, o: "rank", n: p[2], ve: { [k]: p }, semNome: k === "t",
    arte: k === "t" ? <Titulo p={p} className="!whitespace-normal !rounded-lg" /> : k === "m" ? <VillageCrest flag={{ ...v, cos: { m: p } }} size={66} /> : <span className="block h-14 w-full rounded-lg border border-stone-700 bg-stone-900" style={fundoCss(p)} />,
    faz: () => act("kv_set_cos", { p_kind: k, p_season: p[0], p_cat: p[1] }, `${k === "t" ? tituloDe(p) : CATS[p[1]].nome} em uso.`) }));
  const grupos: Record<Aba, Grupo[]> = {
    nome: [{ k: "cor", nome: "Cor do nome", dica: "Aparece no ranking, no mapa, na visita à vila e no seu perfil.", slots: ["nm", "nc"], ops: doPasse("cor", "nc"), largo: true }, { k: "nm", nome: "Estilo do nome", dica: EXCL_NOME.nm[1], slots: ["nm", "nc"], ops: doApoio("nm"), largo: true }],
    foto: [{ k: "borda", nome: "Borda da foto", slots: ["bv", "bo"], ops: [...doApoio("bv"), ...doPasse("borda", "bo")].sort((a, b) => +b.tem - +a.tem) }, { k: "aura", nome: "Aura", slots: ["au"], ops: doPasse("aura", "au") }, { k: "foto", nome: "Efeito da foto", slots: ["fo"], ops: doPasse("foto", "fo") }],
    fundo: ((vivo: Grupo, comum: Grupo) => (apoia ? [vivo, comum] : [comum, vivo]))({ k: "fv", nome: "Fundo vivo", dica: "Aparece no seu perfil e no cartão de visitas, no lugar do fundo comum.", slots: ["fv"], ops: doApoio("fv"), largo: true }, { k: "fundo", nome: "Fundo comum", dica: "Aparece no ranking e na visita à sua vila.", slots: ["f", "fu"], ops: [...doRanking("f"), ...doPasse("fundo", "fu").map((o) => ({ ...o, arte: <span className="block h-14 w-full rounded-lg border border-stone-700" style={fundoPasse(o.c.slice(6), true)} /> }))], largo: true }),
    titulo: [{ k: "titulo", nome: "Título", dica: "Aparece junto do nome da vila no ranking, no mapa e nos exames.", slots: ["t", "ti"], ops: [...doRanking("t"), ...doPasse("titulo", "ti")], largo: true }],
    logo: [{ k: "moldura", nome: "Moldura da logo", slots: ["m", "ml"], ops: [...doRanking("m"), ...doPasse("moldura", "ml")] }, { k: "fx", nome: "Efeito da logo", slots: ["fx"], ops: doPasse("fx", "fx") }],
    vila: [{ k: "cena", nome: "Cena da vila", dica: "Aparece na tela da Vila, para você e para quem visita.", slots: ["ce"], ops: doPasse("cena", "ce"), largo: true }, { k: "monte", nome: "Monumento dos Kages", dica: "Cada pessoa que assume o cargo de Kage ganha o rosto esculpido no morro da vila: quem fundou e as 3 mais recentes.", slots: ["mo"], ops: doPasse("monte", "mo") }],
    kage: [], cartao: [],
  };

  // ---------- usar, tirar e experimentar ----------
  const tira = (k: Slot, txt?: string) => (APOIO.has(k) ? act("kv_apoio_usa", { p_slot: k, p_code: null }, txt) : RANK.has(k) ? act("kv_set_cos", { p_kind: k, p_season: null, p_cat: null }, txt) : act("kv_wear", { p_slot: k, p_code: null }, txt));
  const limpo = (g: Grupo) => Object.fromEntries(g.slots.map((k) => [k, undefined])) as Partial<Cos>;
  const usa = async (g: Grupo, o: Op | null) => {
    const noCartao = !g.slots.includes("ce") && !g.slots.includes("mo");   // a cena e o monumento ficam na tela da Vila, então a prévia é a própria miniatura
    setProva(noCartao ? { ...limpo(g), ...o?.ve } : null);
    if (o && !o.tem) { setVendo(o); if (noCartao) document.getElementById("cartao-perfil")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    setVendo(null); setBusy(true);
    if (o) { const ok = await o.faz(), k = Object.keys(o.ve)[0]; if (ok !== null && k === "bo" && cos.bv) await tira("bv"); if (ok !== null && k === "nc" && cos.nm) await tira("nm"); }   // a borda viva e o estilo do nome ficam por cima: saem para o novo aparecer
    else { const em = g.slots.filter((k) => cos[k]); for (const [i, k] of em.entries()) await tira(k, i === em.length - 1 ? "Removido." : undefined); }
    setProva(null); setBusy(false);
  };
  const volta = () => { setVendo(null); setProva(null); };
  const ligado = (g: Grupo, o: Op) => { if (vendo) { if (vendo === o || vendo.c === o.c) return true; if (Object.keys(vendo.ve).some((k) => g.slots.includes(k as Slot))) return false; } const k = Object.keys(o.ve)[0] as Slot; return g.slots.find((x) => cos[x]) === k && JSON.stringify(cos[k]) === JSON.stringify(o.ve[k]); };

  const Grade = (g: Grupo) => g.ops.length > 0 && <section key={g.k} data-grupo={g.k}><h3 className="text-sm font-bold">{g.nome}</h3>{g.dica && <p className="text-xs text-stone-400">{g.dica}</p>}
    <div className={`mt-2 grid gap-2 ${g.largo ? "grid-cols-[repeat(auto-fill,minmax(150px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(108px,1fr))]"}`}>
      {[null, ...g.ops].map((o) => { const on = o ? ligado(g, o) : !g.ops.some((x) => ligado(g, x)); return <button key={o?.c ?? "nada"} type="button" data-usa={o?.c ?? `${g.k}:nada`} data-tem={o?.tem ?? true} aria-pressed={on} disabled={busy} onClick={() => (on ? undefined : usa(g, o))} className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 p-2 text-center text-[11px] leading-tight [contain-intrinsic-size:auto_130px] [content-visibility:auto] ${on ? "border-orange-400 bg-orange-950/50" : "border-stone-800 bg-stone-950 hover:border-stone-500"}`}>
        {o ? <><span className={`grid w-full flex-1 place-items-center ${o.tem ? "" : "opacity-60"}`}>{o.arte}</span>{!o.semNome && <span>{o.nome}</span>}{o.o === "rank" ? <span className="rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-200">{ORD[o.n!]} no ranking</span> : <><Etiqueta o={o.o} />{!o.tem && o.n && <span className="text-[10px] text-amber-200/90">nível {o.n}</span>}</>}{!o.tem && <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-stone-900/90 text-stone-300" title="Ainda não liberado"><Icon name="lock" size={11} /></span>}</> : "Nenhum"}</button>; })}</div></section>;
  const abas = ABAS.filter(([k]) => (k === "cartao" && !!s.apoio) || k === "kage" || k === "foto" || k === "logo" || grupos[k].some((g) => g.ops.length)), olhos = apoia ? Object.keys(OLHOS).length : [...meus].filter((c) => c.startsWith("olho:")).length, atual = abas.some(([k]) => k === aba) ? aba : abas[0][0];
  return <section id="personalizar" data-personalizar className="panel mb-4 scroll-mt-28">
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><h2 className="flex items-center gap-2 font-bold"><Icon name="lendario" size={16} className="text-amber-300" />Personalizar</h2><Link href={s.passe ? "/passe/?aba=tudo" : "/apoie/?aba=tudo"} className="text-xs text-orange-300 underline">Ver tudo que dá para desbloquear</Link></div>
    {vendo && <div data-vendo className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-700/70 bg-amber-950/40 p-2.5 text-xs text-amber-100"><span className="min-w-0 flex-1 basis-52">Prévia de <b>{vendo.nome}</b>. Só você está vendo, porque ainda não é da sua vila.</span><Etiqueta o={vendo.o === "rank" ? "passe" : vendo.o} n={vendo.n} /><Link href={vendo.o === "apoio" ? "/apoie/" : "/passe/"} className="btn btn-sm">{vendo.o === "apoio" ? "Ver o apoio" : "Ver o passe"}</Link><button type="button" className="btn-ghost btn-sm" onClick={volta}>Tirar a prévia</button></div>}
    <p className="mb-3 text-xs text-stone-300" data-gratis><Etiqueta o="gratis" className="mr-1" /> é de todos os jogadores, sem passe nem apoio: {GRATIS.length} itens, entre cores, bordas, auras, fundos, títulos e molduras.</p>
    <Tabs value={atual} onChange={(k) => { volta(); setAba(k); }} items={abas} />
    <div className="space-y-5" data-aba={atual}>
      {atual === "foto" && <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn btn-sm" onClick={onFoto}><Icon name="camera" size={15} />Trocar a foto de perfil</button></div>}
      {atual === "logo" && <button type="button" className="btn btn-sm" onClick={() => document.getElementById("logo")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Desenhar ou enviar a logo</button>}
      {grupos[atual].map(Grade)}
      {atual === "cartao" && <EditorCartao on={apoia} />}
      {atual === "foto" && <Gifs tem={[...meus]} clas={[]} reload={reload} so="perfil" />}{atual === "logo" && <Gifs tem={[...meus]} clas={[]} reload={reload} so="vila" />}
      {atual === "kage" && (!kage ? <p className="text-sm text-stone-400">A vila está sem Kage. <Link href="/moradores/" className="underline">Escolher um sucessor</Link></p> : <div className="flex flex-wrap items-center gap-4" data-kage>
        <span className="block h-36 w-36 shrink-0 overflow-hidden rounded-2xl border-2 border-stone-700"><Rosto r={kage} /></span>
        <div className="min-w-0 flex-1 basis-60 space-y-2"><div><b className="text-lg leading-tight">{kage.name}</b><p className="text-xs text-stone-400">{olhos ? `Olhos especiais liberados: ${olhos} de ${Object.keys(OLHOS).length}. A aparência vale em todo o jogo.` : "Os olhos do passe e do apoio também ficam aqui. A aparência vale em todo o jogo."}</p></div>
          <div className="flex flex-wrap gap-2">{[...ABAS_KAGE].sort((a, b) => +(b[0] === "olhos") - +(a[0] === "olhos")).map(([k, n]) => <button key={k} type="button" data-abre={k} className={k === "olhos" ? "btn btn-sm" : "btn-ghost btn-sm"} onClick={() => setEditor(k)}>{n}</button>)}</div>
          <Link href="/kage/" className="inline-block text-xs text-orange-300 underline">Usar uma foto no Kage, em Meu Kage</Link></div></div>)}
    </div>
    {s.passe && <p className="mt-4 border-t border-stone-800 pt-3 text-xs text-stone-400">Efeitos nos clãs, imagens animadas e skins de personagem ficam no <Link href="/passe/?aba=guarda" className="underline">guarda-roupa do passe</Link>.</p>}
    {editor && kage && <KageEditor r={kage} country={v.country} aba={editor} onClose={() => setEditor(null)} />}
  </section>;
}
