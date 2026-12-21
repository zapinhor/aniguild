"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { rpc, supabase } from "@/lib/supabase";
import type { Fallen, GameState } from "@/lib/kv";
import { sfx } from "@/lib/sfx";

type Toast = { id: number; text: string; tone: "ok" | "err" | "info" };
type Ctx = {
  session: Session | null; ready: boolean;
  state: GameState | null; fallen: Fallen | null; loaded: boolean;
  refresh: () => Promise<void>;
  act: <T = unknown>(fn: string, args?: Record<string, unknown>, okText?: string) => Promise<T | null>;
  toast: (text: string, tone?: Toast["tone"]) => void;
  now: number;
};
const C = createContext<Ctx>(null as unknown as Ctx);
export const useGame = () => useContext(C);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<GameState | null>(null);
  const [fallen, setFallen] = useState<Fallen | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const lastLog = useRef<number | null>(null);

  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const s = await rpc<{ village: unknown; fallen?: Fallen } & GameState>("kv_state");
      if (!s.village) { setState(null); setFallen(s.fallen ?? null); }
      else {
        // avisa eventos novos do registro desde a última leitura
        const top = s.log[0]?.id ?? 0;
        if (lastLog.current !== null && top > lastLog.current) {
          const fresh = s.log.filter((l) => l.id > lastLog.current!).reverse();
          fresh.filter((l) => l.kind !== "convocacao" && l.kind !== "codigo").slice(-3).forEach((l) => {
            if (l.kind === "nascimento") sfx.birth(); else if (l.kind === "morte" || l.kind === "guerra") sfx.drum();
            else if (l.kind === "pergaminho" || l.kind === "convite" || l.kind === "codigo") sfx.scroll();
            else if (l.kind === "viajantes" || l.kind === "chegada") sfx.arrive(); else if (l.kind !== "convocacao") sfx.bell();
            toast(l.text, l.kind === "morte" || l.kind === "desercao" || (l.kind === "guerra" && l.text.startsWith("ALERTA")) ? "err" : "info");
          });
        }
        lastLog.current = top;
        setState(s as GameState); setFallen(null);
      }
    } catch (e) { toast((e as Error).message, "err"); }
    setLoaded(true);
  }, [toast]);

  const act = useCallback(async <T,>(fn: string, args?: Record<string, unknown>, okText?: string) => {
    try {
      const r = await rpc<T>(fn, args);
      if (okText) { sfx.ok(); toast(okText, "ok"); }
      await refresh();
      return r;
    } catch (e) { sfx.error(); toast((e as Error).message, "err"); return null; }
  }, [refresh, toast]);

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setState(null); setFallen(null); setLoaded(false); lastLog.current = null; return; }
    refresh();
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [session, refresh]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  // ?convite=CODIGO em qualquer link guarda o código para a fundação da vila
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("convite");
    if (c) localStorage.setItem("kv-invite", c.toUpperCase().slice(0, 8));
  }, []);
  // clique suave em botões e links (bem baixinho)
  useEffect(() => {
    const f = (e: PointerEvent) => { if ((e.target as HTMLElement)?.closest?.("button:not(:disabled), a[href]")) sfx.tick(); };
    document.addEventListener("pointerdown", f);
    return () => document.removeEventListener("pointerdown", f);
  }, []);

  // quando um timer (missão, obra, gravidez, viajante) vence, recarrega
  useEffect(() => {
    if (!state) return;
    const times = [
      ...state.missions.filter((m) => !m.done).map((m) => m.ends_at),
      ...Object.values(state.buildings).map((b) => b.building_until),
      ...state.residents.map((r) => r.pregnant_until),
      ...(state.expeditions ?? []).filter((e) => !e.done).map((e) => e.ends_at),
      ...(state.incoming ?? []).map((a) => a.arrives_at),
      state.village.next_traveler_at,
    ].filter(Boolean).map((t) => new Date(t!).getTime());
    const next = Math.min(...times.filter((t) => t > Date.now() - 1000));
    if (!isFinite(next)) return;
    const t = setTimeout(refresh, Math.max(1500, next - Date.now() + 1500));
    return () => clearTimeout(t);
  }, [state, refresh]);

  return (
    <C.Provider value={{ session, ready, state, fallen, loaded, refresh, act, toast, now }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-3 md:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} className={`kv-pop pointer-events-auto max-w-md rounded-xl border px-4 py-2 text-sm shadow-xl backdrop-blur ${
            t.tone === "err" ? "border-red-800 bg-red-950/90 text-red-100" : t.tone === "ok" ? "border-emerald-800 bg-emerald-950/90 text-emerald-100" : "border-stone-700 bg-stone-900/95 text-stone-100"}`}>
            <span className="mr-2 inline-block align-[-2px]" aria-hidden>{t.tone === "err" ? "✕" : t.tone === "ok" ? "✓" : "✦"}</span>{t.text}
          </div>
        ))}
      </div>
    </C.Provider>
  );
}
