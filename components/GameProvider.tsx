"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { rpc, supabase } from "@/lib/supabase";
import type { GameState } from "@/lib/game";
import { sfx } from "@/lib/sfx";

type Toast = { id: number; text: string; kind: "ok" | "err" | "info"; body?: string; link?: string };
export type Note = { id: number; kind: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string };

type Ctx = {
  session: Session | null;
  state: GameState | null;
  refresh: () => Promise<void>;
  notify: (text: string, kind?: Toast["kind"], extra?: { body?: string; link?: string }) => void;
  /** Executa uma ação do jogo, mostra erro em toast e atualiza o estado. */
  act: <T>(fn: () => Promise<T>, okText?: (r: T) => string) => Promise<T | undefined>;
  notes: Note[];
  markRead: () => Promise<void>;
  /** Muda a cada aviso em tempo real (as páginas recarregam o que importa). */
  noteTick: number;
};

const GameCtx = createContext<Ctx | null>(null);
export const useGame = () => {
  const c = useContext(GameCtx);
  if (!c) throw new Error("useGame fora do GameProvider");
  return c;
};

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Aviso do sistema quando a aba está em segundo plano (se o jogador permitiu). */
function browserNote(title: string, body?: string) {
  if (typeof document === "undefined" || !document.hidden) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try { new Notification(title, { body, icon: `${base}/icon.svg`, tag: title }); } catch { /* alguns celulares não deixam */ }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<GameState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteTick, setNoteTick] = useState(0);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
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

  const notify = useCallback((text: string, kind: Toast["kind"] = "ok", extra?: { body?: string; link?: string }) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, kind, ...extra }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "info" ? 6000 : 3500);
    if (kind === "err") sfx.error();
  }, []);

  /** Alerta local (arco pronto, cofre cheio): toast, som e aviso do navegador. */
  const alert = useCallback((title: string, body: string, link: string) => {
    sfx.notify();
    notify(title, "info", { body, link });
    browserNote(title, body);
  }, [notify]);

  const schedule = useCallback((key: string, at: number, fn: () => void) => {
    const old = timers.current.get(key);
    if (old) clearTimeout(old);
    const ms = at - Date.now();
    if (ms <= 0 || ms > 2 ** 31 - 1) { timers.current.delete(key); return; }
    timers.current.set(key, setTimeout(() => { timers.current.delete(key); fn(); }, ms));
  }, []);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      const s = await rpc<GameState>("get_state");
      setState(s);
      if (s.idle_seconds < 43200 && s.idle_rate > 0) {
        schedule("idle", Date.now() + (43200 - s.idle_seconds) * 1000,
          () => alert("Seu cofre encheu!", "Colete a renda do time para continuar acumulando.", "/"));
      }
    } catch { /* perfil ainda sendo criado */ }
    // Arcos em andamento: avisa quando cada um terminar
    const { data } = await supabase().from("expeditions").select("id,arc_id,ends_at").is("claimed_at", null);
    for (const e of (data as { id: string; arc_id: string; ends_at: string }[]) ?? []) {
      schedule(`exp-${e.id}`, new Date(e.ends_at).getTime(),
        () => alert("Um arco terminou!", "Sua equipe voltou com moedas e fendas. Colete em Arcos.", "/arcos"));
    }
  }, [session, schedule, alert]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  // o contador idle anda sozinho na tela
  useEffect(() => {
    const t = setInterval(() => setState((s) => s && s.idle_seconds < 43200
      ? { ...s, idle_seconds: s.idle_seconds + 1, idle_pending: Math.floor(Math.min(s.idle_seconds + 1, 43200) / 3600 * s.idle_rate) }
      : s), 1000);
    return () => clearInterval(t);
  }, []);

  // Notificações em tempo real (trocas, amizades, guilda, raid, empréstimos)
  const loadNotes = useCallback(async () => {
    const { data } = await supabase().from("notifications").select("*").order("id", { ascending: false }).limit(30);
    setNotes((data as Note[]) ?? []);
  }, []);
  useEffect(() => {
    const uid = session?.user.id;
    if (!uid) return;
    loadNotes();
    const ch = supabase().channel(`notes-${uid}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, (p) => {
        const n = p.new as Note;
        setNotes((list) => [n, ...list.filter((x) => x.id !== n.id)].slice(0, 30));
        setState((s) => s && { ...s, unread: (s.unread ?? 0) + 1 });
        setNoteTick((x) => x + 1);
        if (n.kind === "trade") sfx.trade(); else sfx.notify();
        notify(n.title, "info", { body: n.body || undefined, link: n.link ?? undefined });
        browserNote(n.title, n.body);
        refresh();
      })
      .subscribe();
    return () => { supabase().removeChannel(ch); };
  }, [session?.user.id, loadNotes, notify, refresh]);

  const markRead = useCallback(async () => {
    if (!state?.unread) return;
    setState((s) => s && { ...s, unread: 0 });
    setNotes((list) => list.map((n) => n.read_at ? n : { ...n, read_at: new Date().toISOString() }));
    await rpc("mark_notifications_read").catch(() => {});
  }, [state?.unread]);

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
    <GameCtx.Provider value={{ session, state, refresh, notify, act, notes, markRead, noteTick }}>
      {children}
      <div className="fixed bottom-20 left-1/2 z-[60] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2 md:bottom-6" role="status" aria-live="polite">
        {toasts.map((t) => {
          const cls = `ag-pop block rounded-xl px-4 py-3 text-sm shadow-lg ${t.kind === "ok" ? "bg-emerald-600" : t.kind === "err" ? "bg-rose-600" : "border border-fuchsia-500/60 bg-zinc-900"}`;
          const inner = (<><span className="font-semibold">{t.text}</span>{t.body && <span className="mt-0.5 block text-zinc-300">{t.body}</span>}</>);
          return t.link
            ? <button key={t.id} type="button" className={`${cls} text-left`} onClick={() => { router.push(t.link!); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>{inner}</button>
            : <div key={t.id} className={cls}>{inner}</div>;
        })}
      </div>
    </GameCtx.Provider>
  );
}
