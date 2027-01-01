"use client";
// Apoie aqui: o que muda para quem apoia, tudo o que pode ser desbloqueado, personalização, cartão de visitas e pedidos de imagem.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Catalogo, EXCL_NOME, Etiqueta, ExclArte } from "@/components/Catalogo";
import { Assinatura, Comprar, MinhasCompras, Pacote, useLoja } from "@/components/Comprar";
import { FotoPerfil, folgaAura } from "@/components/Cosmeticos";
import { EditorCartao } from "@/components/EditorCartao";
import { useSearch } from "@/components/Finder";
import { PedeImagem } from "@/components/FotoMorador";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { NomeVila, Selo } from "@/components/Selo";
import { FaixaViva } from "@/components/Vivos";
import { Bar, Modal, Rosto, Tabs } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { Titulo, VillageCrest } from "@/components/VillageCrest";
import { EXCL, VANTAGENS, type Apoio, type NaFila } from "@/lib/apoio";
import { ago, until, type Resident } from "@/lib/kv";
import type { Passe } from "@/lib/passe";
import { type Cos } from "@/lib/premios";

type Aba = "vantagens" | "tudo" | "personalizar" | "cartao" | "imagens" | "aprovar";
const ABAS: Aba[] = ["vantagens", "tudo", "personalizar", "cartao", "imagens", "aprovar"];
export default function ApoiePage() {
  const { state, refresh } = useGame(), { data, reload } = useRpc<Apoio>("kv_apoio_tela"), loja = useLoja(() => { reload(); refresh(true); }), [aba, setAba] = useState<Aba>("vantagens"), now = useNow();
  useEffect(() => { const a = new URLSearchParams(location.search).get("aba") as Aba; if (ABAS.includes(a)) setAba(a); }, []);
  if (!data) return <div><h1 className="h1">Apoie aqui</h1><p className="text-stone-500">Carregando…</p></div>;
  const v = state!.village;
  return <div className="space-y-4">
    <div><h1 className="h1">Apoie aqui</h1><p className="sub !mb-0">O KageVillage é feito por fã e sem fins lucrativos. Quem apoia ajuda a manter o jogo no ar e ganha as vantagens desta página.</p></div>
    <section id="apoiar" data-apoio-topo={data.on ? "on" : "off"} className="panel scroll-mt-28 flex flex-wrap items-center gap-4 border-amber-700/70 bg-gradient-to-br from-amber-950/60 via-stone-950 to-red-950/50">
      <span className="text-5xl leading-none"><Selo /></span>
      <div className="min-w-0 flex-1 basis-60">{data.on ? <><b className="flex text-lg"><NomeVila name={v.name} cos={v.cos} /></b><p className="text-sm text-stone-300">{data.ate && loja.data?.assina?.status === "ativa" ? "Seu apoio está valendo e renova todo mês." : data.ate ? <>Seu apoio vale por mais <b className="text-amber-200">{until(data.ate, now)}</b>.</> : "Seu apoio está valendo, sem data para acabar."} Obrigado por manter o jogo no ar.</p></> : <><b className="text-lg">Sua vila ainda não apoia o jogo</b><p className="text-sm text-stone-300">Tudo o que o apoio libera está listado aqui, e você pode experimentar antes.</p></>}</div>
      <Comprar item="apoio" loja={loja} on={data.on} />
    </section>
    <Pacote loja={loja} />
    <Assinatura loja={loja} />
    <MinhasCompras loja={loja} />
    <Tabs value={aba} onChange={setAba} items={[["vantagens", "Vantagens"], ["tudo", "Tudo que dá para desbloquear"], ["personalizar", "Personalizar"], ["cartao", "Cartão de visitas"], ["imagens", "Imagens dos personagens"], ...(data.staff ? [["aprovar", `Aprovar (${data.fila ?? 0})`] as [Aba, string]] : [])]} />
    {aba === "vantagens" && <Vantagens d={data} onVer={setAba} />}
    {aba === "tudo" && <Tudo />}
    {aba === "personalizar" && <Personalizar on={data.on} />}
    {aba === "cartao" && <EditorCartao on={data.on} />}
    {aba === "imagens" && <Imagens d={data} reload={reload} />}
    {aba === "aprovar" && data.staff && <Aprovar onMuda={reload} />}
  </div>;
}

function Vantagens({ d, onVer }: { d: Apoio; onVer: (a: Aba) => void }) {
  const alvo = 100, meu: Record<string, React.ReactNode> = d.on ? { garantia: <><Bar value={Math.min(d.conv, alvo)} max={alvo} color="#f59e0b" /><span className="text-xs text-amber-200">{d.conv >= alvo ? "A próxima convocação é garantida." : `Faltam ${alvo - d.conv} convocações.`}</span></>, fotos: <span className="text-xs text-amber-200">Você usa {d.fotos} de {d.fotos_max}.</span> } : { fotos: <span className="text-xs text-stone-400">Você usa {d.fotos} de {d.fotos_max}.</span> };
  const ir: Record<string, Aba> = { lendario: "imagens", cartao: "cartao", selo: "personalizar", olhos: "tudo" };
  return <section className="panel" data-vantagens>
    <div className="hidden gap-3 border-b border-stone-800 pb-2 text-xs font-bold text-stone-400 sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)]"><span>O que muda</span><span>Todos os jogadores</span><span className="flex items-center gap-1 text-amber-200"><Selo />Quem apoia</span></div>
    <ul className="divide-y divide-stone-800">{VANTAGENS.map((x) => <li key={x.k} data-vantagem={x.k} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-3">
      <span className="flex items-start gap-2"><Icon name={x.icon} size={18} className="mt-0.5 shrink-0 text-amber-300" /><span className="min-w-0"><b className="block text-sm">{x.nome}</b>{x.nota && <span className="block text-xs text-stone-500">{x.nota}</span>}</span></span>
      <span className="pl-6 text-sm text-stone-400 sm:pl-0"><span className="text-xs text-stone-500 sm:hidden">Todos: </span>{x.todos}</span>
      <span className="space-y-1 pl-6 text-sm sm:pl-0"><span className="block font-semibold text-amber-100"><span className="text-xs font-normal text-stone-500 sm:hidden">Quem apoia: </span>{x.apoia}</span>{meu[x.k]}{ir[x.k] && <button className="text-xs text-orange-300 underline" onClick={() => onVer(ir[x.k])}>ver</button>}</span></li>)}</ul>
    <p className="mt-3 text-sm text-stone-300">E mais {Object.values(EXCL).reduce((t, m) => t + Object.keys(m).length, 0)} cosméticos só de apoiador: {Object.keys(EXCL.nm).length} estilos de nome, {Object.keys(EXCL.bv).length} bordas vivas, {Object.keys(EXCL.fv).length} fundos vivos, {Object.keys(EXCL.cp).length} capas de cartão e {Object.keys(EXCL.pc).length} roupas do Kage.</p><button className="btn mt-2" onClick={() => onVer("tudo")}>Ver tudo que dá para desbloquear</button>
  </section>;
}
function Tudo() { const { data } = useRpc<Passe>("kv_passe"); return data ? <Catalogo d={data} /> : <p className="text-stone-500">Carregando…</p>; }

/* ===== personalizar ===== */
function Personalizar({ on }: { on: boolean }) {
  const { state, act } = useGame(), v = state!.village, kage = state!.residents.find((r) => r.is_kage), [prova, setProva] = useState<Partial<Cos>>({}), [busy, setBusy] = useState(false), cos: Cos = { ...v.cos, ...prova };
  const usa = async (t: "nm" | "bv" | "fv", c: string | null) => { if (!on) { setProva((p) => ({ ...p, [t]: c ?? undefined })); return; } setBusy(true); await act("kv_apoio_usa", { p_slot: t, p_code: c }, c ? `${EXCL[t][c]} em uso.` : "Removido."); setBusy(false); };
  return <div className="space-y-4" data-personalizar>
    <FaixaViva k={cos.fv} data-previa-apoio><div className="flex flex-wrap items-center gap-5 px-2 py-4"><FotoPerfil src={v.avatar} cos={cos} size={104} className={folgaAura(cos.au)} vazio={kage ? <Rosto r={kage} /> : null} /><div className="min-w-0 space-y-1"><div className="flex items-center gap-2"><VillageCrest flag={v} size={36} /><b className="flex min-w-0 text-2xl"><NomeVila name={v.name} cos={{ ...cos, ap: 1 }} quebra className="leading-snug" /></b></div><Titulo p={v.cos?.t ?? v.cos?.ti} />{!on && <p className="text-xs text-amber-200">Só você está vendo. Para usar no jogo, é preciso apoiar.</p>}</div></div></FaixaViva>
    {(["nm", "bv", "fv"] as const).map((t) => <section key={t} className="panel" data-lugar={t}><h2 className="flex flex-wrap items-center gap-2 font-bold">{EXCL_NOME[t][0]}<Etiqueta o="apoio" /></h2><p className="mb-2 text-xs text-stone-400">{EXCL_NOME[t][1]}{t === "bv" && " Fica no lugar da borda do passe."}</p>
      <div className={`grid gap-2 ${t === "bv" ? "grid-cols-[repeat(auto-fill,minmax(108px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(150px,1fr))]"}`}>{[null, ...Object.keys(EXCL[t])].map((c) => { const sel = (cos[t] ?? null) === c; return <button key={c ?? "nada"} type="button" data-veste={`${t}:${c ?? "nada"}`} aria-pressed={sel} disabled={busy} onClick={() => !sel && usa(t, c)} className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 p-2 text-center text-[11px] leading-tight ${sel ? "border-orange-400 bg-orange-950/50" : "border-stone-800 bg-stone-950 hover:border-stone-500"}`}>{c ? <><ExclArte t={t} c={c} /><span>{EXCL[t][c]}</span></> : "Nenhum"}</button>; })}</div></section>)}
    <section className="panel" data-lugar="pc"><h2 className="flex flex-wrap items-center gap-2 font-bold">{EXCL_NOME.pc[0]}<Etiqueta o="apoio" /></h2><p className="mb-2 text-xs text-stone-400">{EXCL_NOME.pc[1]}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-2">{Object.entries(EXCL.pc).map(([c, n]) => <Link key={c} href={`/kage/?editar=${c.startsWith("chapeu") ? "cabeca" : "roupa"}`} data-peca-apoio={c} className="flex min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 border-stone-800 bg-stone-950 p-2 text-center text-[11px] leading-tight hover:border-stone-500"><ExclArte t="pc" c={c} size={92} /><span>{n}</span></Link>)}</div></section>
    <section className="panel flex flex-wrap items-center justify-between gap-3 text-sm"><div className="min-w-0 flex-1 basis-60"><h2 className="flex flex-wrap items-center gap-2 font-bold">Olhos do Kage<Etiqueta o="apoio" /></h2><p className="text-xs text-stone-400">Os 28 olhos ficam liberados, e cada lado pode ter um diferente. Mesmo sem apoio depois, o olhar que ele já usa continua.</p></div><Link href="/kage/?editar=olhos" className="btn">Escolher em Meu Kage</Link></section>
  </div>;
}

/* ===== imagens dos personagens do anime ===== */
function Imagens({ d, reload }: { d: Apoio; reload: () => void }) {
  const { state } = useGame(), s = state!, now = useNow(), l = useMemo(() => s.residents.filter((r) => r.status === "morador" && r.char_id != null).sort((a, b) => Number(b.is_legend) - Number(a.is_legend) || b.power - a.power), [s.residents]), f = useSearch(l, s.clans), [sel, setSel] = useState<Resident | null>(null);
  const S = { espera: ["Esperando aprovação", "text-amber-300"], ok: ["Aprovada", "text-emerald-300"], nao: ["Não aprovada", "text-red-300"] } as const, { act } = useGame();
  return <div className="space-y-4" data-imagens>
    <section className="panel text-sm"><h2 className="flex flex-wrap items-center gap-2 font-bold">Sua imagem nos personagens do anime<Etiqueta o="apoio" /></h2><p className="mt-1 text-stone-300">Escolha um personagem que mora na sua vila e envie a imagem que quer usar nele. A administração vê cada pedido antes de a imagem aparecer para todos. Você pode ter até 5 pedidos esperando.</p></section>
    {d.pedidos.length > 0 && <section className="panel"><h2 className="mb-2 font-bold">Seus pedidos</h2><ul className="space-y-1.5">{d.pedidos.map((p) => <li key={p.id} data-pedido={p.status} className="flex items-center gap-3 rounded-lg border border-stone-800 p-2 text-sm">{p.photo ? <img src={p.photo} alt="" className="h-11 w-11 rounded-lg object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-lg bg-stone-800 text-stone-400"><Icon name={p.status === "ok" ? "check" : "camera"} size={18} /></span>}<span className="min-w-0 flex-1"><b className="block truncate">{p.nome ?? "Personagem"}</b><span className={`text-xs ${S[p.status][1]}`}>{S[p.status][0]}{p.why ? `: ${p.why}` : ""}</span></span><span className="text-[11px] text-stone-500">{ago(p.at, now)}</span>{p.status === "espera" && <button className="btn-ghost btn-sm" onClick={async () => { if (await act("kv_img_cancel", { p_ask: p.id }, "Pedido cancelado.")) reload(); }}>Cancelar</button>}</li>)}</ul></section>}
    <section className="panel"><h2 className="mb-2 font-bold">Personagens da sua vila</h2>{!l.length ? <p className="text-sm text-stone-500">Nenhum personagem do anime mora aqui ainda. Eles chegam por convocação, convites e eventos de lendários.</p> : <>{f.box}<div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2 overflow-y-auto pr-1">{f.shown.map((r) => <button key={r.id} data-pedir={r.id} onClick={() => setSel(r)} className={`overflow-hidden rounded-xl border-2 text-left text-[11px] leading-tight hover:brightness-125 ${r.is_legend ? "border-amber-600" : "border-stone-700"}`}><span className="block aspect-square w-full overflow-hidden"><Rosto r={r} clan={s.clans.find((c) => c.id === r.clan_id)} /></span><span className="block truncate p-1.5">{r.name}</span></button>)}</div></>}</section>
    <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.name ?? ""}>{sel && <PedeImagem r={sel} onDone={() => { setSel(null); reload(); }} />}</Modal>
  </div>;
}

/* ===== aprovação (administração do jogo) ===== */
function Aprovar({ onMuda }: { onMuda: () => void }) {
  const { act } = useGame(), now = useNow(), { data, reload } = useRpc<NaFila[]>("kv_img_queue"), [why, setWhy] = useState<Record<number, string>>({}), [busy, setBusy] = useState(false);
  const decide = async (a: NaFila, ok: boolean) => { setBusy(true); const r = await act("kv_img_decide", { p_ask: a.id, p_ok: ok, p_why: why[a.id] ?? null }, ok ? "Imagem aprovada." : "Imagem recusada."); setBusy(false); if (r) { reload(); onMuda(); } };
  if (!data) return <p className="text-stone-500">Carregando…</p>;
  if (!data.length) return <section className="panel text-sm text-stone-300" data-fila="0">Nenhuma imagem esperando.</section>;
  return <div className="grid gap-3 md:grid-cols-2" data-fila={data.length}>{data.map((a) => <section key={a.id} className="panel space-y-3" data-fila-item={a.id}><div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><span><b>{a.nome}</b> <span className="text-stone-400">de <NomeVila name={a.vila} id={a.vid} />{a.kage ? `, Kage ${a.kage}` : ""}</span></span><span className="text-xs text-stone-500">{ago(a.at, now)}</span></div>
    <div className="grid grid-cols-2 gap-2 text-center text-xs text-stone-400"><span><img src={a.antes ?? ""} alt="Imagem original" className="mb-1 aspect-square w-full rounded-xl border border-stone-700 object-cover object-top" />Original</span><span><img src={a.big || a.photo} alt="Imagem pedida" className="mb-1 aspect-square w-full rounded-xl border-2 border-amber-600 object-cover" />Pedida</span></div>
    <input className="input text-sm" maxLength={120} placeholder="Motivo, se recusar (o jogador vê)" value={why[a.id] ?? ""} onChange={(e) => setWhy({ ...why, [a.id]: e.target.value })} /><div className="flex gap-2"><button className="btn flex-1" data-aprova disabled={busy} onClick={() => decide(a, true)}>Aprovar</button><button className="btn-ghost flex-1" data-recusa disabled={busy} onClick={() => decide(a, false)}>Recusar</button></div></section>)}</div>;
}
