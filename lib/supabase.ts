"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { EN } from "./idioma";

let client: SupabaseClient | null = null;
// em inglês, anota os nomes dados por jogadores antes de a tela aparecer, para a tradução não mexer neles
const comNomes: typeof fetch = async (u, o) => {
  const r = await fetch(u, o); if (!r.ok || r.status === 204 || !String(u instanceof Request ? u.url : u).includes("/rpc/")) return r;
  const t = await r.text(); window.kvNomes?.(t); return new Response(t, { status: r.status, statusText: r.statusText, headers: r.headers });
};

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, EN ? { global: { fetch: comNomes } } : undefined);
  }
  return client;
}

/** Site de /previa/: mostra o passe e os cosméticos antes da hora, só para uma vila (lib/previa). */
export const PREVIA = !!process.env.NEXT_PUBLIC_PREVIA;
export const DEMOROU = "O servidor demorou para responder. Tente de novo.";
/** Aviso na janela de que o servidor está fechado até o reset (components/Fechado). */
export const FECHOU = "kv-fechado";
/** Chama uma RPC do jogo e devolve o dado ou lança a mensagem de erro em português vinda do banco. */
async function servidor<T = unknown>(fn: string, args?: Record<string, unknown>, corte?: AbortSignal): Promise<T> {
  for (let i = 0; ; i++) {
    const q = supabase().rpc(fn, args ?? {});
    // com corte, quem chamou desiste na hora, mesmo que o pedido esteja preso no caminho até o servidor
    const { data, error } = await (corte ? Promise.race([q.abortSignal(corte), new Promise<never>((_, nao) => { const f = () => nao(new Error(DEMOROU)); if (corte.aborted) f(); else corte.addEventListener("abort", f, { once: true }); })]) : q);
    if (!error) return data as T;
    if (error.code === "KVFEC") window.dispatchEvent(new Event(FECHOU));
    // disputa entre dois pedidos ao mesmo tempo: o banco desfez este por inteiro, então repetir é seguro
    if (i < 3 && error.code === "40P01") { await new Promise((r) => setTimeout(r, 150 + Math.random() * 400 * (i + 1))); continue; }
    if (error.code === "57014" || /failed to fetch|network|load failed/i.test(error.message)) throw new Error(DEMOROU);
    throw new Error(error.message);
  }
}
export const rpc: typeof servidor = PREVIA ? async <T,>(fn: string, args?: Record<string, unknown>, corte?: AbortSignal) => (await import("./previa")).chama(fn, args ?? {}, corte && fn === "kv_state" ? (f, a) => servidor(f, a, corte) : servidor) as Promise<T> : servidor;
