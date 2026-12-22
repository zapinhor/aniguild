"use client";
import { useCallback, useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { useGame } from "./Game";

// Carrega uma RPC de leitura e recarrega junto com o estado da vila (a cada ação e a cada 30 s).
export function useRpc<T>(fn: string, args?: Record<string, unknown>, every = 0) {
  const { state, toast } = useGame();
  const [data, setData] = useState<T | null>(null);
  const key = JSON.stringify(args ?? {});
  const load = useCallback(async (quiet = false) => {
    try { setData(await rpc<T>(fn, JSON.parse(key))); } catch (e) { if (!quiet) toast((e as Error).message, "err"); }
  }, [fn, key, toast]);
  useEffect(() => { load(); }, [load, state]);
  useEffect(() => { if (!every) return; const t = setInterval(() => { if (document.visibilityState === "visible") load(true); }, every); return () => clearInterval(t); }, [load, every]);
  const reload = useCallback(() => load(), [load]);
  return { data, reload };
}
