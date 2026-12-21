"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { rpc, supabase } from "@/lib/supabase";
import type { GameState } from "@/lib/game";

type Toast = { id: number; text: string; kind: "ok" | "err" };
type Ctx = {
  session: Session | null;
  state: GameState | null;
  refresh: () => Promise<void>;
  notify: (text: string, kind?: "ok" | "err") => void;
  /** Executa uma ação do jogo, mostra erro em toast e atualiza o estado. */
  act: <T>(fn: () => Promise<T>, okText?: (r: T) => string) => Promise<T | undefined>;
};

const GameCtx = createContext<Ctx | null>(null);
export const useGame = () => {
  const c = useContext(GameCtx);
  if (!c) throw new Error("useGame fora do GameProvider");
  return c;
};

export function GameProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<GameState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (ready && !session && path !== "/login") router.replace("/login");
  }, [ready, session, path, router]);

  const refresh = useCallback(async () => {
    if (!session) return;
    try { setState(await rpc<GameState>("get_state")); } catch { /* perfil ainda sendo criado */ }
  }, [session]);

  useEffect(() => { refresh(); }, [refresh]);
  // o contador idle anda sozinho na tela
  useEffect(() => {
    const t = setInterval(() => setState((s) => s && s.idle_seconds < 43200
      ? { ...s, idle_seconds: s.idle_seconds + 1, idle_pending: Math.floor(Math.min(s.idle_seconds + 1, 43200) / 3600 * s.idle_rate) }
      : s), 1000);
    return () => clearInterval(t);
  }, []);

  const notify = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const act = useCallback(async <T,>(fn: () => Promise<T>, okText?: (r: T) => string) => {
    try {
      const r = await fn();
      if (okText) notify(okText(r));
      await refresh();
      return r;
    } catch (e) {
      notify(e instanceof Error ? e.message : "Algo deu errado.", "err");
      return undefined;
    }
  }, [notify, refresh]);

  if (!ready) return <div className="grid min-h-screen place-items-center text-zinc-400">Carregando…</div>;

  return (
    <GameCtx.Provider value={{ session, state, refresh, notify, act }}>
      {children}
      <div className="fixed bottom-20 left-1/2 z-50 flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2 md:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} className={`rounded-xl px-4 py-3 text-sm shadow-lg ${t.kind === "ok" ? "bg-emerald-600" : "bg-rose-600"}`}>
            {t.text}
          </div>
        ))}
      </div>
    </GameCtx.Provider>
  );
}
