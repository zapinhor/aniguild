// Logos enviados pelos jogadores: busca em grupo e guarda na memória do aparelho.
import { useEffect, useState } from "react";
import { rpc } from "./supabase";

export function logoStore(fn: string) {
  const cache = new Map<string, string | null>(), subs = new Set<() => void>();
  let want = new Map<string, { id: string | number; k: string }>(), timer: ReturnType<typeof setTimeout> | null = null;
  function ask(id: string | number, at: string) {
    const k = id + at; if (cache.has(k) || want.has(k)) return; want.set(k, { id, k });
    timer ??= setTimeout(async () => {
      const batch = [...want.values()]; want = new Map(); timer = null;
      for (let i = 0; i < batch.length; i += 60) { const part = batch.slice(i, i + 60); try { const r = await rpc<Record<string, string>>(fn, { p_ids: part.map((x) => x.id) }); part.forEach((x) => cache.set(x.k, r?.[x.id] ?? null)); } catch { /* tenta de novo na próxima vez que aparecer */ } }
      subs.forEach((f) => f());
    }, 60);
  }
  // endereço da imagem enviada, ou nulo enquanto não chega (ou quando não existe)
  return function useLogo(id: string | number, at?: string | null) {
    const [, tick] = useState(0);
    useEffect(() => { if (!at) return; const f = () => tick((n) => n + 1); subs.add(f); ask(id, at); return () => { subs.delete(f); }; }, [id, at]);
    return at ? cache.get(id + at) ?? null : null;
  };
}
