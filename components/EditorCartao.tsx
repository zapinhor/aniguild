"use client";
// Editor do cartão de visitas, usado no Perfil e em Apoie aqui. Qualquer um monta e vê a prévia; só quem apoia salva.
import Link from "next/link";
import { useMemo, useState } from "react";
import { CartaoVisitas } from "./ApoioArte";
import { useSearch } from "./Finder";
import { Recorte, useImagemAberta } from "./FotoMorador";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Avatar, Modal, Rosto } from "./ui";
import { useRpc } from "./useRpc";
import { Titulo } from "./VillageCrest";
import { CAPAS, INFOS, type Cartao, type DadosCartao, type Pessoa } from "@/lib/apoio";
import { TITULOS_GRATIS } from "@/lib/gratis";
import { fmt } from "@/lib/kv";
import { CATS } from "@/lib/premios";

export function EditorCartao({ on }: { on: boolean }) {
  const { state, act } = useGame(), s = state!, { data: c } = useRpc<Cartao>("kv_cartao", { p_village: s.village.id }), [d, setD] = useState<DadosCartao | null>(null), [foto, setFoto] = useState<string | null>(null), { img, abre, fecha } = useImagemAberta(), [busy, setBusy] = useState(false), [quem, setQuem] = useState<"n" | "ci" | null>(null);
  const gente = useMemo(() => s.residents.filter((r) => r.status === "morador").sort((a, b) => b.power - a.power), [s.residents]), f = useSearch(gente, s.clans), por = useMemo(() => new Map(gente.map((r) => [r.id, r])), [gente]);
  if (!c) return <p className="text-stone-500">Carregando…</p>;
  const x: DadosCartao = d ?? (Object.keys(c.data).length ? c.data : { i: ["tempo", "idade", "prestigio", "forca"], n: gente[0]?.id, cp: "manga", ci: [...gente].sort((a, b) => Number(!!b.image || b.is_kage) - Number(!!a.image || a.is_kage)).slice(0, 3).map((r) => r.id), r: Object.entries(c.ranks ?? {}).sort((a, b) => a[1][0] - b[1][0])[0]?.[0] });
  const muda = (p: Partial<DadosCartao>) => setD({ ...x, ...p }), P = (id?: number) => (id ? (por.get(id) as unknown as Pessoa) ?? null : null), capa = (x.ci ?? []).map(P).filter(Boolean) as Pessoa[];
  const lig = <T,>(l: T[] | undefined, v: T, max: number, igual = (a: T, b: T) => a === b) => { const a = l ?? []; return a.some((y) => igual(y, v)) ? a.filter((y) => !igual(y, v)) : a.length < max ? [...a, v] : a; };
  const mesmo = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), photo = foto === null ? c.photo : foto || null;
  const vivo: Cartao = { ...c, flag: { ...c.flag, cos: { ...c.flag.cos, ap: 1 } }, data: x, photo, ninja: P(x.n), capa };
  const salva = async () => { setBusy(true); const ok = await act("kv_cartao_save", { p_data: x, p_photo: foto }, "Cartão salvo. Quem visitar a sua vila já vê assim."); setBusy(false); if (ok) setFoto(null); };
  const kage = s.residents.find((r) => r.is_kage);
  return <div className="space-y-3" data-editor-cartao><p className="text-sm text-stone-300">É o que os outros jogadores veem ao abrir a sua vila no mapa ou no ranking.</p><div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div className="space-y-2 lg:sticky lg:top-4"><CartaoVisitas c={vivo} clans={s.clans} vazio={kage ? <Rosto r={kage} /> : null} />
      {on ? <button className="btn w-full" data-salvar-cartao disabled={busy} onClick={salva}>{busy ? "Salvando…" : "Salvar cartão"}</button> : <p className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-2 text-xs text-amber-100">Você pode montar e ver como ficaria. Para salvar e mostrar aos outros, é preciso <Link href="/apoie/#apoiar" className="underline">apoiar</Link>.</p>}</div>
    <div className="space-y-4">
      <section className="panel"><h2 className="mb-2 font-bold">Capa</h2><div className="flex flex-wrap gap-1.5"><button className={`chip ${!x.cp ? "chip-on" : ""}`} onClick={() => muda({ cp: undefined })}>Sem capa</button>{Object.entries(CAPAS).map(([k, n]) => <button key={k} data-capa-op={k} className={`chip ${x.cp === k ? "chip-on" : ""}`} onClick={() => muda({ cp: k })}>{n}</button>)}</div>
        {x.cp && <button className="btn-ghost btn-sm mt-2" data-escolher="ci" onClick={() => setQuem("ci")}>Escolher quem aparece ({capa.length} de 6)</button>}{x.cp === "cena" && <p className="mt-2 text-xs text-stone-400">As pessoas aparecem dentro do fundo vivo que você usa. Troque em Personalizar.</p>}</section>
      <section className="panel"><h2 className="mb-2 font-bold">Foto</h2>{img ? <Recorte img={img} redondo={false} titulo="Foto do cartão" botao="Usar esta" busy={busy} onCancel={fecha} onOutra={abre} onPronto={(p, g) => { setFoto(g || p); fecha(); }} /> : <div className="flex flex-wrap items-center gap-2"><label className="btn-ghost btn-sm cursor-pointer"><Icon name="camera" size={15} />{photo ? "Trocar foto" : "Enviar foto"}<input data-cartao-foto type="file" accept="image/*" className="sr-only" onChange={(e) => { abre(e.target.files?.[0]); e.target.value = ""; }} /></label>{photo && <button className="btn-ghost btn-sm" onClick={() => setFoto("")}>Usar a do perfil</button>}<p className="w-full text-xs text-stone-500">Todos os jogadores veem. Use só imagens que possam aparecer para qualquer pessoa.</p></div>}</section>
      <section className="panel"><h2 className="font-bold">Títulos <span className="text-xs font-normal text-stone-500">{x.t?.length ?? 0} de 3</span></h2><div className="mt-2 flex flex-wrap gap-2">{[...(c.titulos ?? []), ...Object.keys(TITULOS_GRATIS)].map((t, i) => { const sel = (x.t ?? []).some((y) => mesmo(y, t)); return <button key={i} aria-pressed={sel} data-titulo-op onClick={() => muda({ t: lig(x.t, t, 3, mesmo) })} className={`rounded-full border-2 ${sel ? "border-orange-400" : "border-transparent opacity-60 hover:opacity-100"}`}><Titulo p={t} /></button>; })}</div><p className="mt-2 text-xs text-stone-500">Você ganha outros títulos ficando entre os 3 primeiros de um ranking no fim da temporada, ou no passe de batalha.</p></section>
      <section className="panel"><h2 className="mb-2 font-bold">Ninja em destaque</h2><div className="flex items-center gap-3">{vivo.ninja && <Avatar r={por.get(x.n!)!} clan={s.clans.find((k) => k.id === vivo.ninja!.clan_id)} size={44} />}<span className="min-w-0 flex-1 truncate text-sm">{vivo.ninja?.name ?? "Ninguém"}</span><button className="btn-ghost btn-sm" data-escolher="n" onClick={() => setQuem("n")}>Escolher</button>{x.n && <button className="btn-ghost btn-sm" onClick={() => muda({ n: undefined })}>Tirar</button>}</div></section>
      <section className="panel"><h2 className="mb-2 font-bold">Ranking em destaque</h2><div className="flex flex-wrap gap-1.5"><button className={`chip ${!x.r ? "chip-on" : ""}`} onClick={() => muda({ r: undefined })}>Nenhum</button>{Object.entries(c.ranks ?? {}).sort((a, b) => a[1][0] - b[1][0]).map(([k, [p]]) => CATS[k] && <button key={k} data-ranking-op={k} className={`chip ${x.r === k ? "chip-on" : ""}`} onClick={() => muda({ r: k })}>{p}º em {CATS[k].nome}</button>)}</div></section>
      <section className="panel"><h2 className="mb-2 font-bold">Informações <span className="text-xs font-normal text-stone-500">{x.i?.length ?? 0} de 8</span></h2><div className="flex flex-wrap gap-1.5">{Object.entries(INFOS).map(([k, [n, ic]]) => <button key={k} data-info-op={k} aria-pressed={!!x.i?.includes(k)} className={`chip inline-flex items-center gap-1 ${x.i?.includes(k) ? "chip-on" : ""}`} onClick={() => muda({ i: lig(x.i, k, 8) })}><Icon name={ic} size={12} />{n}</button>)}</div></section>
    </div>
    <Modal open={!!quem} onClose={() => setQuem(null)} title={quem === "ci" ? "Quem aparece na capa?" : "Quem vai em destaque?"}>{quem && <>{f.box}<div className="max-h-[56vh] space-y-1.5 overflow-y-auto pr-1">{f.shown.map((r) => { const sel = quem === "n" ? x.n === r.id : !!x.ci?.includes(r.id); return <button key={r.id} data-pessoa={r.id} aria-pressed={sel} onClick={() => { if (quem === "n") { muda({ n: r.id }); setQuem(null); } else muda({ ci: lig(x.ci, r.id, 6) }); }} className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left ${sel ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"}`}><Avatar r={r} clan={s.clans.find((k) => k.id === r.clan_id)} size={36} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="text-[11px] text-stone-400">poder {fmt(r.power)}</span></span>{sel && <Icon name="check" size={16} className="text-emerald-300" />}</button>; })}</div>{quem === "ci" && <button className="btn mt-3 w-full" onClick={() => setQuem(null)}>Pronto</button>}</>}</Modal>
  </div></div>;
}
