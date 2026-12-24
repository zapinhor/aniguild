"use client";
// Fotos de um morador (criança, adolescente e adulto): escolhe a imagem no aparelho, arrasta e aproxima até ficar bom, e só o recorte pequeno é enviado.
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useGame, useNow } from "./Game";
import { FASES, faseDe, mudouFoto } from "@/lib/fotos";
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

export function FotoMorador({ r, onDone }: { r: Resident; onDone: () => void }) {
  const { act, toast } = useGame(), now = useNow(), anos = age(r, now), atual = faseDe(anos);
  const [album, setAlbum] = useState<Record<string, string> | null>(null), [fase, setFase] = useState(atual);
  const [img, setImg] = useState<ImageBitmap | null>(null), [corte, setCorte] = useState<Corte>({ x: 0, y: 0, z: 1 }), [busy, setBusy] = useState(false);
  const tela = useRef<HTMLCanvasElement>(null), dedo = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => { let vivo = true; rpc<Record<string, string>>("kv_resident_album", { p_id: r.id }).then((a) => { if (vivo) setAlbum(a); }).catch((e) => { if (vivo) { setAlbum({}); toast((e as Error).message, "err"); } }); return () => { vivo = false; }; }, [r.id, toast]);
  useEffect(() => { if (img && tela.current) pinta(tela.current, img, corte, 480); }, [img, corte]);
  useEffect(() => () => img?.close(), [img]);
  async function abre(f: File | null | undefined, k: number) {
    if (!f) return;
    try { const i = await createImageBitmap(f), m = Math.min(i.width, i.height); setFase(k); setImg(i); setCorte(prende(i, { x: i.width / 2, y: (i.height - m) * 0.18 + m / 2, z: 1 })); }
    catch { toast("Não consegui abrir esse arquivo. Tente uma imagem JPG, PNG ou WebP.", "err"); }
  }
  const nome = (k: number) => (k === 2 && r.sex === "F" ? "Adulta" : FASES[k][0]);
  async function envia(k: number, foto: string, grande = "") {
    setBusy(true);
    const ok = await act<{ ver: string | null }>("kv_resident_photo_send", { p_id: r.id, p_fase: k, p_photo: foto, p_big: grande }, foto ? `Foto de ${r.name} salva: ${nome(k).toLowerCase()}.` : `Foto tirada: ${nome(k).toLowerCase()}.`);
    setBusy(false); if (!ok) return;
    mudouFoto(r.id, ok.ver, k, foto, grande); setAlbum((a) => { const n = { ...a }; if (foto) n[k] = foto; else delete n[k]; return n; }); setImg(null);
  }
  const salva = () => { if (!img) return; const u = exporta(img, corte, [256, 208, 160], MAX); if (!u) { toast("Não consegui diminuir essa imagem. Tente outra.", "err"); return; } envia(fase, u, grandeDe(img, corte)); };
  const arquivo = (k: number) => <input data-foto-arquivo={k} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { abre(e.target.files?.[0], k); e.target.value = ""; }} />;
  // qual das três aparece no jogo neste momento
  const vale = album ? [2, 1, 0].find((k) => k <= atual && album[k]) ?? -1 : -1;
  return (
    <div data-foto-editor className="space-y-3 text-sm">
      {img ? <>
        <p className="text-center text-xs text-stone-300">Foto de <b>{nome(fase).toLowerCase()}</b>, {FASES[fase][1]}</p>
        <div className="relative mx-auto aspect-square w-full max-w-[260px] overflow-hidden rounded-2xl border border-stone-700 bg-stone-900">
          <canvas ref={tela} aria-label="Arraste para posicionar a foto" className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
            onPointerMove={(e) => { const d = dedo.current; if (!d || d.id !== e.pointerId) return; const k = lado(img, corte.z) / e.currentTarget.clientWidth, dx = e.clientX - d.x, dy = e.clientY - d.y; dedo.current = { id: d.id, x: e.clientX, y: e.clientY }; setCorte((c) => prende(img, { ...c, x: c.x - dx * k, y: c.y - dy * k })); }}
            onPointerUp={() => { dedo.current = null; }} onPointerCancel={() => { dedo.current = null; }} />
          <span className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_200px_rgba(12,10,9,.62)] ring-2 ring-white/70" />
        </div>
        <label className="mx-auto flex max-w-[260px] items-center gap-2 text-xs text-stone-400">Aproximar<input type="range" min={1} max={5} step={0.02} value={corte.z} onChange={(e) => { const z = +e.target.value; setCorte((c) => prende(img, { ...c, z })); }} className="min-w-0 flex-1 accent-red-600" /></label>
        <p className="text-center text-xs text-stone-500">Arraste a foto para colocar o rosto dentro do círculo.</p>
        <div className="flex flex-wrap justify-center gap-2"><button className="btn-ghost btn-sm" disabled={busy} onClick={() => setImg(null)}>Cancelar</button><label className="btn-ghost btn-sm cursor-pointer">Escolher outra{arquivo(fase)}</label><button className="btn btn-sm" disabled={busy} onClick={salva}>{busy ? "Salvando…" : "Salvar foto"}</button></div>
      </> : <>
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
