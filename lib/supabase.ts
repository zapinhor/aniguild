"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return client;
}

export const DEMOROU = "O servidor demorou para responder. Tente de novo.";
/** Chama uma RPC do jogo e devolve o dado ou lança a mensagem de erro em português vinda do banco. */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  for (let i = 0; ; i++) {
    const { data, error } = await supabase().rpc(fn, args ?? {});
    if (!error) return data as T;
    // disputa entre dois pedidos ao mesmo tempo: o banco desfez este por inteiro, então repetir é seguro
    if (i < 3 && error.code === "40P01") { await new Promise((r) => setTimeout(r, 150 + Math.random() * 400 * (i + 1))); continue; }
    if (error.code === "57014" || /failed to fetch|network|load failed/i.test(error.message)) throw new Error(DEMOROU);
    throw new Error(error.message);
  }
}
