"use client";
// Fotos de um morador (criança, adolescente e adulto): escolhe a imagem no aparelho, arrasta e aproxima até ficar bom, e só o recorte pequeno é enviado.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { Rosto } from "./ui";
import { useGame, useNow } from "./Game";
import { FASES, faseDe, limiteFotos, mudouFoto, useTemFoto } from "@/lib/fotos";
import { age, daysTo, until, type Resident } from "@/lib/kv";
import { rpc } from "@/lib/supabase";

// os mesmos limites do servidor: a pequena aparece nas listas e a grande só quando alguém toca na foto
const MAX = 40000, MAX_GRANDE = 90000;
type Corte = { x: number; y: number; z: number };   // centro do recorte (em pixels da imagem) e aproximação
const lado = (i: ImageBitmap, z: number) => Math.min(i.width, i.height) / z;
const prende = (i: ImageBitmap, c: Corte): Corte => { const m = lado(i, c.z) / 2; return { z: c.z, x: Math.min(i.width - m, Math.max(m, c.x)), y: Math.min(i.height - m, Math.max(m, c.y)) }; };
function pinta(cv: HTMLCanvasElement, i: ImageBitmap, c: Corte, px: number) {
  cv.width = cv.height = px; const g = cv.getContext("2d")!, l = lado(i, c.z);
  g.fillStyle = "#1c1917"; g.fillRect(0, 0, px, px); g.imageSmoothingQuality = "high"; g.drawImage(i, c.x - l / 2, c.y - l / 2, l, l, 0, 0, px, px);
}
function exporta(i: ImageBitmap, c: Corte, tamanhos: number[], max: number): string {
  const cv = document.createElement("canvas");
  for (const px of tamanhos) { pinta(cv, i, c, px); for (const q of [0.86, 0.74, 0.6]) { let u = cv.toDataURL("image/webp", q); if (!u.startsWith("data:image/webp")) u = cv.toDataURL("image/jpeg", q); if (u.length <= max) return u; } }
  return "";
}
// se o recorte não tem mais detalhe do que a pequena já mostra, a grande não faz falta
const grandeDe = (i: ImageBitmap, c: Corte) => { const l = Math.round(lado(i, c.z)); return l <= 256 ? "" : exporta(i, c, [...new Set([640, 512, 400, 320].map((x) => Math.min(x, l)))], MAX_GRANDE); };

/** Arrasta e aproxima até o rosto ficar no lugar. Devolve a versão pequena e a grande. */
export function Recorte({ img, titulo, botao = "Salvar foto", busy, redondo = true, onCancel, onOutra, onPronto }: { img: ImageBitmap; titulo: React.ReactNode; botao?: string; busy: boolean; redondo?: boolean; onCancel: () => void; onOutra: (f: File | null | undefined) => void; onPronto: (foto: string, grande: string) => void }) {
  const { toast } = useGame(), meio = (i: ImageBitmap) => { const m = Math.min(i.width, i.height); return prende(i, { x: i.width / 2, y: (i.height - m) * 0.18 + m / 2, z: 1 }); };
  const [corte, setCorte] = useState<Corte>(() => meio(img)), tela = useRef<HTMLCanvasElement>(null), dedo = useRef<{ id: number; x: number; y: number } | null>(null), antes = useRef(img);
  useEffect(() => { if (antes.current !== img) { antes.current = img; setCorte(meio(img)); } }, [img]);
  useEffect(() => { if (tela.current) pinta(tela.current, img, corte, 480); }, [img, corte]);
  const salva = () => { const u = exporta(img, corte, [256, 208, 160], MAX); if (!u) { toast("Não consegui diminuir essa imagem. Tente outra.", "err"); return; } onPronto(u, grandeDe(img, corte)); };
  return <>
    <p className="text-center text-xs text-stone-300">{titulo}</p>
    <div className="relative mx-auto aspect-square w-full max-w-[260px] overflow-hidden rounded-2xl border border-stone-700 bg-stone-900">
      <canvas ref={tela} aria-label="Arraste para posicionar a foto" className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => { const d = dedo.current; if (!d || d.id !== e.pointerId) return; const k = lado(img, corte.z) / e.currentTarget.clientWidth, dx = e.clientX - d.x, dy = e.clientY - d.y; dedo.current = { id: d.id, x: e.clientX, y: e.clientY }; setCorte((c) => prende(img, { ...c, x: c.x - dx * k, y: c.y - dy * k })); }}
        onPointerUp={() => { dedo.current = null; }} onPointerCancel={() => { dedo.current = null; }} />
      {redondo && <span className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_200px_rgba(12,10,9,.62)] ring-2 ring-white/70" />}
    </div>
    <label className="mx-auto flex max-w-[260px] items-center gap-2 text-xs text-stone-400">Aproximar<input type="range" min={1} max={5} step={0.02} value={corte.z} onChange={(e) => { const z = +e.target.value; setCorte((c) => prende(img, { ...c, z })); }} className="min-w-0 flex-1 accent-red-600" /></label>
    <p className="text-center text-xs text-stone-500">{redondo ? "Arraste a foto para colocar o rosto dentro do círculo." : "Arraste a foto para escolher a parte que aparece."}</p>
    <div className="flex flex-wrap justify-center gap-2"><button className="btn-ghost btn-sm" disabled={busy} onClick={onCancel}>Cancelar</button><label className="btn-ghost btn-sm cursor-pointer">Escolher outra<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { onOutra(e.target.files?.[0]); e.target.value = ""; }} /></label><button className="btn btn-sm" data-recorte-pronto disabled={busy} onClick={salva}>{busy ? "Enviando…" : botao}</button></div>
  </>;
}
/** Abre um arquivo como imagem. Avisa quando não é uma imagem que o navegador conhece. */
export function useImagemAberta() {
  const { toast } = useGame(), [img, setImg] = useState<ImageBitmap | null>(null);
  useEffect(() => () => img?.close(), [img]);
  const abre = async (f: File | null | undefined) => { if (!f) return false; try { setImg(await createImageBitmap(f)); return true; } catch { toast("Não consegui abrir esse arquivo. Tente uma imagem JPG, PNG ou WebP.", "err"); return false; } };
  return { img, abre, fecha: () => setImg(null) };
}

/** Personagem do anime: quem apoia pede a troca da imagem, e ela só aparece depois de aprovada. */
export function PedeImagem({ r, onDone }: { r: Resident; onDone: () => void }) {
  const { state, act } = useGame(), { img, abre, fecha } = useImagemAberta(), [busy, setBusy] = useState(false), apoia = !!state!.apoio?.on, tem = useTemFoto(r.id), clan = state!.clans.find((c) => c.id === r.clan_id);
  const manda = async (foto: string, grande: string) => { setBusy(true); const ok = await act("kv_img_ask", { p_resident: r.id, p_photo: foto, p_big: grande }, "Pedido enviado. Você recebe um aviso quando a imagem for vista."); setBusy(false); if (ok) { fecha(); onDone(); } };
  const tira = async () => { setBusy(true); const ok = await act<{ ver: string | null }>("kv_resident_photo_send", { p_id: r.id, p_fase: faseDe(r.age), p_photo: "", p_big: "" }, "A imagem original voltou."); setBusy(false); if (ok) { mudouFoto(r.id, ok.ver, faseDe(r.age), ""); onDone(); } };
  return <div data-pede-imagem className="space-y-3 text-sm">{img ? <Recorte img={img} titulo={<>Nova imagem de <b>{r.name}</b></>} botao="Enviar para aprovação" busy={busy} onCancel={fecha} onOutra={abre} onPronto={manda} /> : <>
    <div className="flex items-center gap-4"><span className="block h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-stone-700"><Rosto r={r} clan={clan} /></span><p className="text-stone-300">{apoia ? "Escolha outra imagem para este personagem. Ela passa por aprovação antes de aparecer para todos, e a força continua a mesma." : "Trocar a imagem de um personagem do anime é para quem apoia o jogo. As skins do passe de batalha também mudam a imagem."}</p></div>
    <div className="flex flex-wrap gap-2">{apoia ? <label className="btn cursor-pointer"><Icon name="camera" size={16} />Escolher imagem<input data-pede-arquivo type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { abre(e.target.files?.[0]); e.target.value = ""; }} /></label> : <Link href="/apoie/" className="btn">Ver o que o apoio libera</Link>}{tem && <button className="btn-ghost" disabled={busy} onClick={tira}>Voltar à original</button>}<button className="btn-ghost" onClick={onDone}>Voltar</button></div></>}</div>;
}

export function FotoMorador(p: { r: Resident; onDone: () => void }) { const { state } = useGame(); return state?.apoio && p.r.char_id != null ? <PedeImagem {...p} /> : <Album {...p} />; }
function Album({ r, onDone }: { r: Resident; onDone: () => void }) {
  const { state, act, toast } = useGame(), limite = state!.apoio && !r.is_kage && !state!.village.master ? limiteFotos(state!) : null, now = useNow(), anos = age(r, now), atual = faseDe(anos);
  const [album, setAlbum] = useState<Record<string, string> | null>(null), [fase, setFase] = useState(atual);
  const { img, abre: abreImg, fecha } = useImagemAberta(), [busy, setBusy] = useState(false);
  useEffect(() => { let vivo = true; rpc<Record<string, string>>("kv_resident_album", { p_id: r.id }).then((a) => { if (vivo) setAlbum(a); }).catch((e) => { if (vivo) { setAlbum({}); toast((e as Error).message, "err"); } }); return () => { vivo = false; }; }, [r.id, toast]);
  const abre = async (f: File | null | undefined, k: number) => { if (await abreImg(f)) setFase(k); };
  const nome = (k: number) => (k === 2 && r.sex === "F" ? "Adulta" : FASES[k][0]);
  async function envia(k: number, foto: string, grande = "") {
    setBusy(true);
    const ok = await act<{ ver: string | null }>("kv_resident_photo_send", { p_id: r.id, p_fase: k, p_photo: foto, p_big: grande }, foto ? `Foto de ${r.name} salva: ${nome(k).toLowerCase()}.` : `Foto tirada: ${nome(k).toLowerCase()}.`);
    setBusy(false); if (!ok) return;
    mudouFoto(r.id, ok.ver, k, foto, grande); setAlbum((a) => { const n = { ...a }; if (foto) n[k] = foto; else delete n[k]; return n; }); fecha();
  }
  const arquivo = (k: number) => <input data-foto-arquivo={k} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { abre(e.target.files?.[0], k); e.target.value = ""; }} />;
  // qual das três aparece no jogo neste momento
  const vale = album ? [2, 1, 0].find((k) => k <= atual && album[k]) ?? -1 : -1;
  return (
    <div data-foto-editor className="space-y-3 text-sm">
      {img ? <Recorte img={img} titulo={<>Foto de <b>{nome(fase).toLowerCase()}</b>, {FASES[fase][1]}</>} busy={busy} onCancel={fecha} onOutra={(f) => abre(f, fase)} onPronto={(foto, grande) => envia(fase, foto, grande)} /> : <>
        {limite && <p data-limite-fotos className={`rounded-lg border p-2 text-xs ${limite.n >= limite.max && vale < 0 ? "border-amber-700 bg-amber-950/30 text-amber-100" : "border-stone-800 text-stone-300"}`}><b className="tabular-nums">{limite.n} de {limite.max}</b> moradores com foto escolhida.{limite.n >= limite.max && vale < 0 && " Tire a foto de alguém para colocar esta."}{!state!.apoio!.on && <> Quem <Link href="/apoie/" className="underline">apoia o jogo</Link> pode ter até {state!.config.fotos_apoio ?? 10}.</>}</p>}
        <p className="text-xs text-stone-400">A foto troca sozinha quando a pessoa chega na idade. Se faltar a da idade atual, continua a da fase anterior.</p>
        <div className="grid grid-cols-3 gap-2">{FASES.map(([, idade, min], k) => { const foto = album?.[k], passou = k < atual, on = vale === k; return (
          <div key={k} data-fase={k} className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center leading-tight ${k === atual ? "border-orange-500/70 bg-orange-950/20" : "border-stone-800"}`}>
            <b className="text-sm">{nome(k)}</b><span className="text-[11px] text-stone-500">{idade}</span>
            <label className={`relative my-1 grid h-20 w-20 place-items-center overflow-hidden rounded-full border-2 ${foto ? "border-stone-600" : "border-dashed border-stone-700 text-stone-500"} ${passou ? "opacity-50" : "cursor-pointer hover:border-orange-500"}`} title={passou ? undefined : `Escolher a foto de ${nome(k).toLowerCase()}`}>
              {foto ? <img src={foto} alt={`Foto de ${nome(k).toLowerCase()}`} className="h-full w-full object-cover" /> : <Icon name="camera" size={24} />}{!passou && album && arquivo(k)}</label>
            <span className={`text-[11px] ${on ? "font-bold text-emerald-300" : "text-stone-500"}`}>{on ? "aparece agora" : passou ? "já passou" : k === atual ? "idade atual" : `em ${until(new Date(now + (daysTo(min) - daysTo(anos)) * 86400000).toISOString(), now)}`}</span>
            {foto ? <button className="text-xs text-stone-300 underline disabled:opacity-40" disabled={busy} onClick={() => envia(k, "")}>Tirar</button> : !passou && <label className="cursor-pointer text-xs text-orange-300 underline">Escolher{album && arquivo(k)}</label>}
          </div>); })}</div>
        {album && vale < 0 && <p className="text-center text-xs text-stone-500">Agora aparece a foto original.</p>}
      </>}
      <div className="flex items-center justify-between gap-3 border-t border-stone-800 pt-3"><p className="text-[11px] text-stone-500">Todos os jogadores veem a foto que você escolher. Use só imagens que possam aparecer para qualquer pessoa.</p>{!img && <button className="btn-ghost btn-sm shrink-0" onClick={onDone}>Voltar</button>}</div>
    </div>
  );
}
