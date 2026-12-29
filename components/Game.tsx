"use client";
import { TextoClas } from "./NomeCla";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { PREVIA, rpc, supabase } from "@/lib/supabase";
import type { Fallen, GameState } from "@/lib/kv";
import { remonta, type Leve, type Memoria } from "@/lib/estado";
import { guardaTecnicas } from "@/lib/dote";
import { lerFotos } from "@/lib/fotos";
import { lerSelos } from "@/lib/selos";
import { FORA_MIN, foto, gravarFoto, lerFoto, marcarSaida, type Volta } from "@/lib/fora";
import { sfx } from "@/lib/sfx";
import { AVISOS, avisoDe, tocarAvisos } from "@/lib/avisos";
import { Icon } from "./Icon";

type Toast = { id: number; text: string; tone: "ok" | "err" | "info"; icon?: string; go?: () => void };
type Ctx = {
  session: Session | null; ready: boolean;
  state: GameState | null; fallen: Fallen | null; loaded: boolean;
  offline: boolean;
  volta: Volta | null; fecharVolta: () => void;   // resumo de quem ficou fora
  pulse: number;   // muda quando uma ação ou prazo pede que as telas releiam tudo
  refresh: (quieto?: boolean) => Promise<void>;
  tentar: () => void;   // larga o pedido preso e pergunta de novo na hora
  act: <T = unknown>(fn: string, args?: Record<string, unknown>, okText?: string) => Promise<T | null>;
  toast: (text: string, tone?: Toast["tone"], opt?: { icon?: string; go?: () => void }) => void;
};
const LIMITE = 20000;
const C = createContext<Ctx>(null as unknown as Ctx);
const Clock = createContext(0);
export const useGame = () => useContext(C);
/** Relógio de 1 em 1 segundo, separado do resto: só quem mostra tempo redesenha a cada segundo. */
export const useNow = () => useContext(Clock);

function ClockProvider({ children }: { children: React.ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return <Clock.Provider value={now}>{children}</Clock.Provider>;
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<GameState | null>(null);
  const [fallen, setFallen] = useState<Fallen | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [offline, setOffline] = useState(false);
  const flight = useRef<Promise<void> | null>(null), again = useRef(false), fails = useRef(0), retry = useRef<ReturnType<typeof setTimeout> | null>(null), who = useRef<string | null>(null), corte = useRef<AbortController | null>(null);
  const memoria = useRef<Memoria | null>(null), ruido = useRef(false), [pulse, setPulse] = useState(0);
  const [volta, setVolta] = useState<Volta | null>(null), fecharVolta = useCallback(() => setVolta(null), []), vila = useRef<string | null>(null);
  const lastLog = useRef<number | null>(null), examLive = useRef<boolean | null>(null);

  const toast = useCallback((text: string, tone: Toast["tone"] = "info", opt: { icon?: string; go?: () => void } = {}) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, tone, ...opt }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opt.go ? 8000 : 4500);
  }, []);

  const load = useCallback(async () => {
    const me = who.current;
    if (retry.current) { clearTimeout(retry.current); retry.current = null; }
    // o banco desiste sozinho em poucos segundos; passou de LIMITE, o pedido se perdeu no caminho
    const le = async (p_have: object) => {
      const c = corte.current = new AbortController(), t = setTimeout(() => c.abort(), LIMITE);
      try { return await rpc<{ village: unknown; fallen?: Fallen } & Leve>("kv_state", { p_have }, c.signal); } finally { clearTimeout(t); }
    };
    try {
      let r = await le({ ...(memoria.current?.have as object | undefined), p: 1 });
      if (who.current !== me) return;
      if (PREVIA && !r.village) return location.replace("/");
      if (!r.village) { memoria.current = null; setState(null); setFallen(r.fallen ?? null); }
      else {
        let tudo = remonta(memoria.current, r);
        if (!tudo) { r = await le({}); if (who.current !== me) return; tudo = remonta(null, r); }
        if (!tudo) throw new Error("Leitura incompleta da vila.");
        memoria.current = tudo.memoria; const s = PREVIA ? await (await import("@/lib/previa")).veste(tudo.state) : tudo.state;
        if (!s) return location.replace("/");   // a prévia é só da vila convidada
        if (who.current !== me) return;
        // voltou depois de um tempo fora (fechou o jogo ou só deixou a aba em segundo plano): mostra o resumo no lugar dos avisos soltos
        let voltou = false;
        if (!PREVIA && document.visibilityState === "visible") {
          const antes = lerFoto(s.village.id);
          voltou = !!antes && Date.now() - antes.at >= FORA_MIN;
          if (voltou) setVolta((v) => ({ antes: v?.antes ?? antes!, at: Date.now() }));
          vila.current = s.village.id; gravarFoto(s.village.id, foto(s));
        }
        // avisa eventos novos do registro desde a última leitura
        const top = s.log[0]?.id ?? 0;
        if (lastLog.current !== null && top > lastLog.current) {
          const fresh = s.log.filter((l) => l.id > lastLog.current!).reverse();
          const show = fresh.filter((l) => l.kind !== "convocacao" && l.kind !== "codigo");
          tocarAvisos(show.slice(-8).reverse().map((l) => avisoDe(l.kind)));
          if (!voltou) show.slice(-3).forEach((l) => {
            toast(l.text, l.kind === "morte" || l.kind === "desercao" || (l.kind === "guerra" && l.text.startsWith("ALERTA")) ? "err" : "info", { icon: AVISOS[avisoDe(l.kind)].icon });
          });
        }
        lastLog.current = top;
        // o exame começou enquanto o jogo estava aberto
        const live = !!s.exam?.live;
        if (live && examLive.current === false) { tocarAvisos(["exame"]); toast("O Exame Chunin começou! Assista ao vivo na aba Exame Chunin.", "info", { icon: "scroll" }); }
        examLive.current = live;
        guardaTecnicas(s.clans); void lerSelos(s.apoio?.v); setState(s); setFallen(null);
      }
      // só aqui o servidor respondeu de verdade: sem isso nunca mostramos a tela de fundar vila
      fails.current = 0; setOffline(false); setLoaded(true);
      if (ruido.current) { ruido.current = false; setPulse((p) => p + 1); }
    } catch {
      // falha passageira: mantém o que já estava na tela e tenta de novo sozinho
      if (who.current !== me) return;
      fails.current += 1;
      if (fails.current > 1) setOffline(true);
      if (retry.current) clearTimeout(retry.current);
      // cada um espera um tempo um pouco diferente e cada vez maior, para não voltarem todos juntos num servidor cheio
      retry.current = setTimeout(() => { refreshRef.current(true); }, Math.min(30000, 2000 * 2 ** (fails.current - 1)) * (0.75 + Math.random() / 2));
    }
  }, [toast]);

  // uma leitura por vez: pedidos que chegam no meio viram uma única leitura depois
  // quieto = leitura de rotina: não manda as outras telas recarregarem tudo junto
  const refresh = useCallback(async (quieto?: boolean) => {
    if (quieto !== true) ruido.current = true;
    if (flight.current) { again.current = true; return flight.current; }
    const run = async () => { do { again.current = false; await load(); } while (again.current); };
    flight.current = run().finally(() => { flight.current = null; });
    return flight.current;
  }, [load]);
  const refreshRef = useRef(refresh); refreshRef.current = refresh;
  const tentar = useCallback(() => {
    if (!who.current) return location.reload();
    if (flight.current) { again.current = true; corte.current?.abort(); } else refresh(true);
  }, [refresh]);

  const act = useCallback(async <T,>(fn: string, args?: Record<string, unknown>, okText?: string) => {
    try {
      const r = await rpc<T>(fn, args);
      if (okText) { sfx.ok(); toast(okText, "ok"); }
      await refresh();
      return r;
    } catch (e) { sfx.error(); toast((e as Error).message, "err"); return null; }
  }, [refresh, toast]);

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (PREVIA && !data.session) return location.replace("/"); setSession(data.session); setReady(true); });
    const { data } = supabase().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  // a sessão é renovada de tempos em tempos (objeto novo, mesma conta): só recarrega do zero se trocar de conta
  const uid = session?.user.id ?? null;
  useEffect(() => {
    who.current = uid; fails.current = 0; memoria.current = null;
    setState(null); setFallen(null); setLoaded(false); setOffline(false); lastLog.current = null; examLive.current = null; setVolta(null); vila.current = null;
    if (!uid) return;
    refresh();
    const t = setInterval(() => { if (document.visibilityState === "visible") refresh(true); }, 30000);
    const back = () => { if (document.visibilityState === "visible") refresh(true); else sair(); };
    const sair = () => { if (vila.current) marcarSaida(vila.current); };
    const rede = () => { if (fails.current && document.visibilityState === "visible") tentar(); };   // a internet voltou
    document.addEventListener("visibilitychange", back); window.addEventListener("pagehide", sair); window.addEventListener("online", rede);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", back); window.removeEventListener("pagehide", sair); window.removeEventListener("online", rede); if (retry.current) clearTimeout(retry.current); };
  }, [uid, refresh, tentar]);
  // fotos escolhidas pelos jogadores: um índice pequeno ao entrar e a cada 5 minutos com o jogo na tela
  useEffect(() => {
    if (!uid) return;
    lerFotos(); const t = setInterval(() => { if (document.visibilityState === "visible") lerFotos(); }, 300000);
    return () => clearInterval(t);
  }, [uid]);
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
      state.gw?.at,
      state.village.next_traveler_at,
      state.exam && !state.exam.live && state.exam.phase === 0 ? state.exam.starts_at : null,
    ].filter(Boolean).map((t) => new Date(t!).getTime());
    const next = Math.min(...times.filter((t) => t > Date.now() - 1000));
    if (!isFinite(next)) return;
    const t = setTimeout(refresh, Math.max(1500, next - Date.now() + 1500));
    return () => clearTimeout(t);
  }, [state, refresh]);

  const ctx = useMemo(() => ({ session, ready, state, fallen, loaded, offline, pulse, volta, fecharVolta, refresh, tentar, act, toast }), [session, ready, state, fallen, loaded, offline, pulse, volta, fecharVolta, refresh, tentar, act, toast]);
  return (
    <C.Provider value={ctx}>
      <ClockProvider>{children}</ClockProvider>
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-3 md:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} role={t.go ? "button" : "status"} onClick={t.go ? () => { t.go!(); setToasts((x) => x.filter((y) => y.id !== t.id)); } : undefined} className={`kv-pop pointer-events-auto max-w-md [overflow-wrap:anywhere] ${t.go ? "cursor-pointer hover:border-orange-600" : ""} rounded-xl border px-4 py-2 text-sm shadow-xl backdrop-blur ${
            t.tone === "err" ? "border-red-800 bg-red-950/90 text-red-100" : t.tone === "ok" ? "border-emerald-800 bg-emerald-950/90 text-emerald-100" : "border-stone-700 bg-stone-900/95 text-stone-100"}`}>
            <span className="mr-2 inline-block align-[-2px]" aria-hidden>{t.icon ? <Icon name={t.icon} size={15} /> : t.tone === "err" ? "✕" : t.tone === "ok" ? "✓" : "✦"}</span><TextoClas t={t.text} />
          </div>
        ))}
      </div>
    </C.Provider>
  );
}
