// Imagens enviadas pelos jogadores (logos e fotos): busca em grupo, guarda na memória e no aparelho, para baixar cada versão uma vez só.
import { useEffect, useState } from "react";
import { rpc } from "./supabase";

// guarda no aparelho; se o navegador não deixar, o jogo só baixa de novo na próxima visita
const url = (fn: string, id: string | number) => `/kv-imagens/${fn}/${id}`;
async function doAparelho(fn: string, id: string | number, at: string): Promise<string | null> {
  try { const r = await (await caches.open("kv-imagens")).match(url(fn, id)); return r?.headers.get("x-at") === at ? await r.text() : null; } catch { return null; }
}
async function noAparelho(fn: string, id: string | number, at: string, img: string) {
  try { await (await caches.open("kv-imagens")).put(url(fn, id), new Response(img, { headers: { "x-at": at } })); } catch { /* sem espaço ou sem permissão */ }
}

export function logoStore(fn: string, lote = 60) {
  const cache = new Map<string, string | null>(), subs = new Set<() => void>(), avisa = () => subs.forEach((f) => f());
  let want = new Map<string, { id: string | number; at: string; k: string }>(), timer: ReturnType<typeof setTimeout> | null = null;
  function ask(id: string | number, at: string) {
    const k = id + at; if (cache.has(k) || want.has(k)) return; want.set(k, { id, at, k });
    timer ??= setTimeout(async () => {
      const batch = [...want.values()]; want = new Map(); timer = null;
      const lidas = await Promise.all(batch.map((x) => doAparelho(fn, x.id, x.at))), falta = batch.filter((x, i) => { if (lidas[i] !== null) cache.set(x.k, lidas[i]); return lidas[i] === null; });
      if (falta.length < batch.length) avisa();
      for (let i = 0; i < falta.length; i += lote) { const part = falta.slice(i, i + lote); try { const r = await rpc<Record<string, string>>(fn, { p_ids: part.map((x) => x.id) }); part.forEach((x) => { const img = r?.[x.id] ?? null; cache.set(x.k, img); if (img) noAparelho(fn, x.id, x.at, img); }); } catch { /* tenta de novo na próxima vez que aparecer */ } }
      if (falta.length) avisa();
    }, 60);
  }
  // endereço da imagem enviada, ou nulo enquanto não chega (ou quando não existe)
  function useLogo(id: string | number, at?: string | null) {
    const [, tick] = useState(0);
    useEffect(() => { if (!at) return; const f = () => tick((n) => n + 1); subs.add(f); ask(id, at); return () => { subs.delete(f); }; }, [id, at]);
    return at ? cache.get(id + at) ?? null : null;
  }
  // ja: só olha o que já chegou, sem pedir nada (para desenhos que rodam a cada quadro). poe: guarda o que acabou de ser enviado
  return Object.assign(useLogo, { ja: (id: string | number, at: string) => cache.get(id + at) ?? null, poe: (id: string | number, at: string, img: string) => { cache.set(id + at, img); noAparelho(fn, id, at, img); avisa(); } });
}
