"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/supabase";
import { useGame } from "./Game";

// Carrega uma RPC de leitura e recarrega junto com o estado da vila (a cada ação e a cada 30 s).
export function useRpc<T>(fn: string, args?: Record<string, unknown>, every = 0, merge?: (prev: T | null, next: T) => T) {
  const { state, toast } = useGame();
  const [data, setData] = useState<T | null>(null);
  const key = JSON.stringify(args ?? {});
  const live = useRef(""), busy = useRef(false), again = useRef(false), mergeRef = useRef(merge);
  live.current = fn + key; mergeRef.current = merge;
  // uma leitura por vez: se o servidor demora, os pedidos não se acumulam
  const load = useCallback(async (quiet = false) => {
    if (busy.current) { if (!quiet) again.current = true; return; }
    busy.current = true;
    try {
      do {
        again.current = false;
        const id = live.current;
        try { const r = await rpc<T>(id.slice(0, id.indexOf("{")), JSON.parse(id.slice(id.indexOf("{")))); if (id === live.current) setData((p) => (mergeRef.current ? mergeRef.current(p, r) : r)); else again.current = true; }
        catch (e) { if (!quiet) toast((e as Error).message, "err"); }
      } while (again.current);
    } finally { busy.current = false; }
  }, [toast]);
  useEffect(() => { load(); }, [load, state, fn, key]);
  useEffect(() => { if (!every) return; const t = setInterval(() => { if (document.visibilityState === "visible") load(true); }, every); return () => clearInterval(t); }, [load, every]);
  const reload = useCallback(() => load(), [load]);
  return { data, reload };
}
