"use client";
// Montar a aparência do Kage, em Meu Kage. Cada cor abre o painel do navegador e aceita qualquer RGB.
import Link from "next/link";
import { useState } from "react";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { KageFace } from "./KageFace";
import { Modal } from "./ui";
import { LAND } from "./VillageScene";
import { CORES, PECAS, SUGERE, lookInicial, lookNovo, type KageCor, type KageLook, type KagePeca } from "@/lib/kage";
import { mudouFoto, useTemFoto } from "@/lib/fotos";
import { OLHOS, PECA_APOIO, nomeCos, olhoUrl, type Passe } from "@/lib/passe";
import { useRpc } from "./useRpc";
import type { Resident } from "@/lib/kv";

export type AbaKage = "rosto" | "olhos" | "cabelo" | "roupa" | "cabeca" | "extras";
type Aba = AbaKage;
export const ABAS_KAGE: [Aba, string][] = [["cabelo", "Cabelo"], ["rosto", "Rosto"], ["olhos", "Olhos"], ["roupa", "Roupa"], ["cabeca", "Chapéu"], ["extras", "Acessórios"]];
const um = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)], quase = (n: number) => Math.random() < n;
const DUAS = new Set(["roupa-monge", "roupa-manto", "roupa-armadura", "roupa-colete", "roupa-capa", "roupa-haori", "roupa-general", "roupa-pelo", "roupa-cachecol", "roupa-gola", "acess-raposa", "roupa-jiraiya", "roupa-tsunade", "roupa-orochimaru", "roupa-anbu", "roupa-setimo", "roupa-raikage", "roupa-guerra", "roupa-sabio", "roupa-kurama", "roupa-akatsuki", "acess-anbu", "acess-tobi"]);

type P = { r: Resident; country: string; aba?: string | null; onClose: () => void };
export function KageEditor(p: P) {
  const { state } = useGame();
  return state?.passe || state?.apoio ? <ComPasse {...p} /> : <Editor {...p} d={null} />;
}
function ComPasse(p: P) { const { data } = useRpc<Passe>("kv_passe"); return <Editor {...p} d={data} />; }
function Editor({ r, country, aba: abre, onClose, d }: P & { d: Passe | null }) {
  const { act, state } = useGame(), temFoto = useTemFoto(r.id), meus = d?.tem ?? [];
  const [l, setL] = useState<KageLook>(() => (r.look ? lookNovo(r.look) : lookInicial(r.sex, country)));
  const [aba, setAba] = useState<Aba>(ABAS_KAGE.find(([k]) => k === abre)?.[0] ?? "cabelo"), [busy, setBusy] = useState(false), [solto, setSolto] = useState({ cabelo2: l.cabelo2 !== l.cabelo, iris2: l.iris2 !== l.iris });
  const save = async (v: KageLook | null) => { setBusy(true); const ok = await act("kv_kage_look", { p_look: v }, v ? "Aparência do Kage salva." : "O Kage voltou à aparência original."); setBusy(false); if (ok !== null || !v) onClose(); };
  const abrir = (o: KageLook) => (o.olhos === "fechado" ? { olhos: "firme" } : {});   // olho especial em quem está de olhos fechados: abre
  const pinta = (k: KageCor, c: string) => setL((o) => ({ ...o, [k]: c, ...(k === "cabelo" && !solto.cabelo2 ? { cabelo2: c } : {}), ...(k === "iris" && !solto.iris2 ? { iris2: c } : {}) }));
  const troca = (k: KagePeca, v: string) => setL((o) => ({ ...o, [k]: v, ...(o[k] === v ? {} : SUGERE[`${k}-${v}`]), ...(k === "padrao" && v !== "normal" ? abrir(o) : {}) }));
  const sortear = () => {
    const cor = (k: KageCor) => (quase(0.35) ? "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0") : um(CORES[k])), n = { ...lookInicial(r.sex, country) };
    for (const k of ["frente", "tras", "sobr", "olhos", "boca", "roupa", "chapeu"] as const) n[k] = um(Object.keys(PECAS[k]));
    for (const [k, p] of [["padrao", 0.25], ["rosto", 0.4], ["barba", r.sex === "M" ? 0.3 : 0], ["acess", 0.35], ["brinco", 0.3]] as const) if (quase(p)) n[k] = um(Object.keys(PECAS[k]));
    for (const k of ["fundo", "cabelo", "iris", "roupa1", "roupa2", "chapeu1", "chapeu2"] as const) n[k] = cor(k);
    n.pele = um(CORES.pele); n.cabelo2 = n.barba1 = n.cabelo; n.iris2 = n.iris;
    for (const k of ["padrao", "roupa", "chapeu", "rosto", "acess"] as const) if (k !== "roupa" && k !== "chapeu" || quase(0.5)) Object.assign(n, SUGERE[`${k}-${n[k]}`]);
    setSolto({ cabelo2: false, iris2: false }); setL(n);
  };
  const Cor = ({ k, t }: { k: KageCor; t: string }) => <div><div className="mb-1.5 text-xs font-bold text-stone-400">{t}</div><div className="flex flex-wrap items-center gap-2">
    <label className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border-2 border-stone-600 bg-stone-900 pl-1 pr-3 text-xs font-bold hover:border-orange-400" title="Escolher qualquer cor"><span className="h-6 w-6 rounded-full border border-black/40" style={{ background: l[k] }} />Escolher cor
      <input type="color" data-cor={k} aria-label={`${t}: escolher qualquer cor`} value={l[k]} onChange={(e) => pinta(k, e.target.value.toLowerCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></label>
    {CORES[k].map((c) => <button key={c} type="button" aria-label={`${t} ${c}`} aria-pressed={l[k] === c} onClick={() => pinta(k, c)} className={`h-7 w-7 rounded-full border-2 ${l[k] === c ? "border-orange-400 ring-2 ring-orange-500/50" : "border-stone-700 hover:border-stone-500"}`} style={{ background: c }} />)}</div></div>;
  const Pecas = ({ k, t }: { k: KagePeca; t: string }) => <div><div className="mb-1.5 text-xs font-bold text-stone-400">{t}</div><div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2">{[...Object.entries(PECA_APOIO).filter(([c]) => c.startsWith(`${k}-`) && (state?.apoio?.on || r.look?.[k] === c.slice(k.length + 1))).map(([c, t]) => [c.slice(k.length + 1), t]), ...meus.filter((c) => c.startsWith(`peca:${k}-`)).map((c) => [c.slice(6 + k.length), nomeCos(c)]), ...Object.entries(PECAS[k])].map(([v, n]) =>
    <button key={v} type="button" data-peca={`${k}-${v}`} aria-pressed={l[k] === v} onClick={() => troca(k, v)} className={`min-w-0 overflow-hidden rounded-lg border-2 text-[10px] leading-tight ${l[k] === v ? "border-orange-400 bg-orange-950/40 text-orange-100" : "border-stone-800 text-stone-400 hover:border-stone-600"}`}>
      <span className="block aspect-square w-full overflow-hidden"><span className="block h-full w-full" style={ZOOM[k]}><KageFace look={{ ...l, ...(k === "frente" || k === "tras" ? { chapeu: "sem", ...(k === "tras" ? { frente: l.frente } : {}) } : {}), ...(l[k] === v ? {} : SUGERE[`${k}-${v}`]), [k]: v, ...(k === "padrao" ? abrir(l) : {}) }} /></span></span><span className="block truncate px-1 py-1">{n}</span></button>)}</div></div>;
  // olhos do passe e do apoio: os liberados primeiro. Os outros dá para experimentar, mas não salvar
  const apoia = !!state?.apoio?.on, usados = [r.look?.padrao, r.look?.padrao2], pode = (x: string) => apoia || meus.includes(`olho:${x}`) || usados.includes(`p-${x}`), dois = l.padrao2 !== undefined;
  const nivel = new Map((d?.niveis ?? []).flatMap(([n, t, rs]) => rs.filter((x) => x.k === "cos" && x.c?.startsWith("olho:")).map((x) => [x.c!.slice(5), [n, t] as const] as const)));
  const todos = state?.passe || state?.apoio ? Object.keys(OLHOS).filter((x) => pode(x) || state?.apoio || nivel.has(x)) : Object.keys(OLHOS).filter(pode), olhos = [...todos.filter(pode), ...todos.filter((x) => !pode(x)).sort((a, b) => (nivel.get(a)?.[0] ?? 999) - (nivel.get(b)?.[0] ?? 999))], livres = todos.filter(pode).length;
  const presos = [...new Set([l.padrao, l.padrao2].filter((x) => x?.startsWith("p-")).map((x) => x!.slice(2)))].filter((x) => !pode(x));
  const Olhos = (k: "padrao" | "padrao2") => <div data-olhos={k}><div className="mb-1.5 text-xs font-bold text-stone-400">{k === "padrao2" ? "Olho direito" : dois ? "Olho esquerdo" : <>Olhos do passe e do apoio <span className="font-normal text-stone-500">({livres} de {todos.length} liberados)</span></>}</div><div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-2">{olhos.map((x) => { const on = l[k] === `p-${x}`, tem = pode(x), n = nivel.get(x); return (
    <button key={x} type="button" data-olho={x} data-tem={tem} aria-pressed={on} title={nomeCos(`olho:${x}`)} onClick={() => setL((o) => ({ ...o, [k]: on && k === "padrao" ? "normal" : `p-${x}`, ...abrir(o) }))} className={`relative min-w-0 rounded-lg border-2 p-1 text-[10px] leading-tight ${on ? "border-orange-400 bg-orange-950/40 text-orange-100" : "border-stone-800 text-stone-400 hover:border-stone-600"}`}><img src={olhoUrl(x)} alt="" className={`mx-auto h-10 w-10 ${tem ? "" : "opacity-45"}`} /><span className="mt-1 line-clamp-2">{nomeCos(`olho:${x}`)}</span>{!tem && <><span className="block truncate text-amber-200/90">{n ? `nível ${n[0]}` : "apoio"}</span><span className="absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-full bg-stone-900 text-stone-300"><Icon name="lock" size={9} /></span></>}</button>); })}</div>
    {k === "padrao" && todos.length > 1 && <label className="mt-2 flex items-center gap-2 text-xs text-stone-300"><input type="checkbox" data-dois-olhos disabled={!apoia} checked={dois} onChange={(e) => setL((o) => { const { padrao2: _, ...n } = o; return e.target.checked ? { ...n, ...abrir(o), padrao2: `p-${olhos.find((x) => `p-${x}` !== o.padrao) ?? olhos[0]}` } : n; })} />Um olho especial de cada lado{!apoia && <span className="text-stone-500">(para apoiadores)</span>}</label>}
    {k === "padrao" && dois && <div className="mt-3">{Olhos("padrao2")}</div>}</div>;
  const solta = (k: "cabelo2" | "iris2", base: "cabelo" | "iris", t: string) => <label className="flex items-center gap-2 text-xs text-stone-300"><input type="checkbox" checked={solto[k]} onChange={(e) => { setSolto({ ...solto, [k]: e.target.checked }); if (!e.target.checked) setL({ ...l, [k]: l[base] }); }} />{t}</label>;
  const B = (k: KagePeca) => l[k] !== "sem" && l[k] !== "nenhum" && l[k] !== "nenhuma";
  return (
    <Modal open wide onClose={onClose} title="Aparência do Kage">
      {temFoto && <p className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-700/50 bg-amber-950/30 p-2 text-xs text-amber-200">Seu Kage está com uma foto escolhida, e ela aparece no lugar deste desenho.<button className="btn-ghost btn-sm" disabled={busy} onClick={async () => { const ok = await act("kv_resident_photo_set", { p_id: r.id, p_fase: 2, p_photo: "" }, "Foto tirada. O desenho voltou a aparecer."); if (ok) mudouFoto(r.id, (ok as { ver: string | null }).ver, 2, ""); }}>Tirar a foto</button></p>}
      <div className="grid gap-4 sm:grid-cols-[240px_minmax(0,1fr)]">
        <div className="sticky -top-4 z-10 -mx-4 flex items-end gap-3 border-b border-stone-800 bg-stone-950 px-4 pb-3 pt-1 sm:static sm:mx-0 sm:block sm:space-y-2 sm:self-start sm:border-0 sm:p-0">
          <div data-kage-previa className="aspect-square w-32 shrink-0 overflow-hidden rounded-2xl border-2 sm:w-full" style={{ borderColor: (LAND[country] ?? LAND.fogo).accent }}><KageFace look={l} /></div>
          <button type="button" className="btn-ghost btn-sm w-full" onClick={sortear}>Sortear</button>
        </div>
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-1.5">{ABAS_KAGE.map(([k, t]) => <button key={k} type="button" className={`chip ${aba === k ? "chip-on" : ""}`} onClick={() => setAba(k)}>{t}</button>)}</div>
          {aba === "cabelo" && <>{Cor({ k: "cabelo", t: "Cor do cabelo" })}{l.tras !== "nenhum" && solta("cabelo2", "cabelo", "Outra cor na parte de trás")}{solto.cabelo2 && l.tras !== "nenhum" && Cor({ k: "cabelo2", t: "Cor de trás" })}{Pecas({ k: "frente", t: "Frente" })}{Pecas({ k: "tras", t: "Trás" })}</>}
          {aba === "rosto" && <>{Cor({ k: "pele", t: "Cor da pele" })}{Pecas({ k: "boca", t: "Boca" })}{Pecas({ k: "rosto", t: "Marcas" })}{B("rosto") && Cor({ k: "rosto1", t: "Cor da marca" })}{Pecas({ k: "barba", t: "Barba" })}{B("barba") && Cor({ k: "barba1", t: "Cor da barba" })}</>}
          {aba === "olhos" && <>{todos.length > 0 && Olhos("padrao")}{Cor({ k: "iris", t: solto.iris2 ? "Cor do olho esquerdo" : "Cor dos olhos" })}{solta("iris2", "iris", "Um olho de cada cor")}{solto.iris2 && Cor({ k: "iris2", t: "Cor do olho direito" })}{Pecas({ k: "olhos", t: "Formato" })}{Pecas({ k: "padrao", t: "Olhos de todo mundo" })}{Pecas({ k: "sobr", t: "Sobrancelhas" })}{B("sobr") && Cor({ k: "sobr1", t: "Cor das sobrancelhas" })}</>}
          {aba === "roupa" && <>{Cor({ k: "roupa1", t: "Cor principal" })}{DUAS.has(`roupa-${l.roupa}`) && Cor({ k: "roupa2", t: "Cor dos detalhes" })}{Pecas({ k: "roupa", t: "Roupa" })}{Cor({ k: "fundo", t: "Cor do fundo" })}</>}
          {aba === "cabeca" && <>{B("chapeu") && <>{Cor({ k: "chapeu1", t: "Cor principal" })}{Cor({ k: "chapeu2", t: "Cor dos detalhes" })}</>}{Pecas({ k: "chapeu", t: "Na cabeça" })}</>}
          {aba === "extras" && <>{Pecas({ k: "acess", t: "Acessório" })}{B("acess") && Cor({ k: "acess1", t: "Cor do acessório" })}{DUAS.has(`acess-${l.acess}`) && Cor({ k: "acess2", t: "Cor dos detalhes" })}{l.acess === "raposa" && ["kage", "palha", "akatsuki", "capuz"].includes(l.chapeu) && <p className="text-xs text-amber-200">A máscara de raposa não aparece com este chapéu.</p>}{Pecas({ k: "brinco", t: "Brinco" })}{B("brinco") && Cor({ k: "brinco1", t: "Cor do brinco" })}</>}
        </div>
      </div>
      <div className="sticky -bottom-4 -mx-4 mt-4 flex flex-wrap justify-end gap-2 border-t border-stone-800 bg-stone-950 px-4 py-3">
        {r.look && <button className="btn-ghost btn-sm mr-auto" disabled={busy} onClick={() => save(null)}>{r.image ? "Voltar para a foto do anime" : "Voltar ao desenho original"}</button>}
        {presos.length > 0 && <div data-presos className="w-full space-y-0.5 text-xs text-amber-200"><b>Só uma prévia. Para salvar, troque o que ainda não é seu:</b>{presos.map((x) => { const n = nivel.get(x); return <div key={x}><span>{nomeCos(`olho:${x}`)}</span>: <span>{!n ? "libera com o apoio" : n[1] === "g" ? `libera no nível ${n[0]} do passe gratuito ou com o apoio` : `libera no nível ${n[0]} do passe pago ou com o apoio`}</span></div>; })}<div className="flex gap-3">{state?.passe && presos.some((x) => nivel.has(x)) && <Link href="/passe/" className="underline">Ver o passe</Link>}<Link href="/apoie/" className="underline">Ver o apoio</Link></div></div>}
        <button className="btn-ghost btn-sm" onClick={onClose}>Cancelar</button><button className="btn btn-sm" disabled={busy || presos.length > 0} onClick={() => save(l)}>Salvar aparência</button>
      </div>
    </Modal>
  );
}
// nas miniaturas, aproxima do que muda
const perto = (z: number, y: number) => ({ transform: `scale(${z})`, transformOrigin: `50% ${y}%` });
const ZOOM: Partial<Record<KagePeca, React.CSSProperties>> = { olhos: perto(3, 56), padrao: perto(3.4, 56), sobr: perto(3, 50), boca: perto(3, 68), rosto: perto(2.2, 58), barba: perto(1.8, 72), acess: perto(1.5, 52), brinco: { transform: "scale(3)", transformOrigin: "26% 66%" }, roupa: perto(1.3, 100) };
