"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEMOROU, rpc } from "@/lib/supabase";
import { useGame } from "./Game";

// Carrega uma RPC de leitura e recarrega a cada ação do jogador ou prazo vencido. Parada, a tela relê a cada minuto (ou no ritmo de "every").
export function useRpc<T>(fn: string, args?: Record<string, unknown>, every = 0, merge?: (prev: T | null, next: T) => T) {
  const { state, pulse, toast } = useGame(), at = useRef(0);
  const [data, setData] = useState<T | null>(null);
  const key = JSON.stringify(args ?? {});
  const live = useRef(""), busy = useRef(false), again = useRef(false), cheio = useRef(""), falhas = useRef(0), volta = useRef<ReturnType<typeof setTimeout> | null>(null), vivo = useRef(true), mergeRef = useRef(merge);
  live.current = fn + key; mergeRef.current = merge;
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; if (volta.current) clearTimeout(volta.current); }; }, []);
  // uma leitura por vez: se o servidor demora, os pedidos não se acumulam
  const load = useCallback(async (quiet = false) => {
    if (busy.current) { if (!quiet) again.current = true; return; }
    busy.current = true;
    if (volta.current) { clearTimeout(volta.current); volta.current = null; }
    try {
      do {
        again.current = false; at.current = Date.now();
        const id = live.current;
        try { const r = await rpc<T>(id.slice(0, id.indexOf("{")), JSON.parse(id.slice(id.indexOf("{")))); if (id === live.current) { cheio.current = id; falhas.current = 0; setData((p) => (mergeRef.current ? mergeRef.current(p, r) : r)); } else again.current = true; }
        catch (e) {
          if (!quiet) toast((e as Error).message, "err");
          // servidor lento e a tela ainda vazia: tenta de novo sozinha, cada vez mais espaçado, para não ficar presa em "abrindo"
          if (cheio.current !== live.current && vivo.current && !again.current && (e as Error).message === DEMOROU) volta.current = setTimeout(() => { volta.current = null; loadRef.current(true); }, Math.min(30000, 3000 * 2 ** falhas.current++) * (0.75 + Math.random() / 2));
        }
      } while (again.current);
    } finally { busy.current = false; }
  }, [toast]);
  const loadRef = useRef(load); loadRef.current = load;
  useEffect(() => { load(); }, [load, pulse, fn, key]);
  useEffect(() => { if (!every && at.current && Date.now() - at.current > 55000) load(true); }, [load, state, every]);
  useEffect(() => { if (!every) return; const t = setInterval(() => { if (document.visibilityState === "visible") load(true); }, every); const volta = () => { if (document.visibilityState === "visible" && Date.now() - at.current > every) load(true); }; document.addEventListener("visibilitychange", volta);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", volta); }; }, [load, every]);
  const reload = useCallback(() => load(), [load]);
  return { data, reload };
}
