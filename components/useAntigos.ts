"use client";
import { useState } from "react";
import { rpc } from "@/lib/supabase";
import { useGame } from "./Game";

/** Relatórios já terminados: os recentes vêm com a vila, os antigos são buscados de 20 em 20. */
export function useAntigos<T extends { id: number }>(kind: "m" | "e", recentes: T[], inicio: number) {
  const { toast } = useGame(), [velhos, setVelhos] = useState<T[]>([]), [lim, setLim] = useState(inicio), [fim, setFim] = useState(false), [busy, setBusy] = useState(false);
  const vistos = new Set(recentes.map((x) => x.id)), todos = [...recentes, ...velhos.filter((x) => !vistos.has(x.id))].sort((a, b) => b.id - a.id);
  async function mais() {
    if (todos.length > lim) return setLim(lim + 20);
    setBusy(true);
    try { const r = await rpc<T[]>("kv_reports", { p_kind: kind, p_before: todos[todos.length - 1]?.id ?? 0 }); if (r.length < 20) setFim(true); setVelhos([...velhos, ...r]); setLim(lim + 20); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }
  return { lista: todos.slice(0, lim), mais, busy, tem: todos.length > lim || (!fim && todos.length > 0) };
}
