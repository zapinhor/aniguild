"use client";
import { useCallback, useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { TIPOS, inscrever, inscricao, instalado, iphone, temPush } from "@/lib/push";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Chave } from "./Chave";

const TODOS = TIPOS.map(([k]) => k);
export function AvisosCelular() {
  const { toast } = useGame(), [modo, setModo] = useState<"lendo" | "sem" | "iphone" | "ok">("lendo"), [key, setKey] = useState<string | null>(null), [kinds, setKinds] = useState<string[] | null>(null), [busy, setBusy] = useState(false);
  const ler = useCallback(async () => {
    if (!temPush()) { setModo(iphone() && !instalado() ? "iphone" : "sem"); return; }
    try { const s = await inscricao(), r = await rpc<{ key: string | null; kinds: string[] | null }>("kv_push_status", { p_endpoint: s?.endpoint ?? null }); setKey(r.key); setKinds(s ? r.kinds : null); setModo("ok"); } catch { setModo("sem"); }
  }, []);
  useEffect(() => { ler(); }, [ler]);
  async function salvar(l: string[]) {
    if (!key) return; setBusy(true);
    try {
      const j = (await inscrever(key)).toJSON();
      await rpc("kv_push_save", { p_endpoint: j.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth, p_kinds: l });
      if (!kinds) { await rpc("kv_push_test"); toast("Avisos ligados neste aparelho. Um aviso de teste chega em instantes.", "ok"); }
      setKinds(l);
    } catch (e) { toast((e as Error).message, "err"); }
    setBusy(false);
  }
  async function desligar() { setBusy(true); try { const s = await inscricao(); if (s) { await rpc("kv_push_off", { p_endpoint: s.endpoint }); await s.unsubscribe(); } setKinds(null); toast("Avisos desligados neste aparelho.", "ok"); } catch (e) { toast((e as Error).message, "err"); } setBusy(false); }
  return (
    <section className="panel mt-4 scroll-mt-28" id="avisos" data-avisos-celular>
      <h2 className="flex items-center gap-2 font-bold"><Icon name="alert" />Avisos no celular e no computador</h2>
      <p className="mb-3 text-xs text-stone-500">Chegam mesmo com o jogo fechado. Cada aparelho liga o seu.</p>
      {modo === "iphone" && <div className="rounded-lg border border-sky-900 bg-sky-950/30 p-3 text-sm"><b>No iPhone, primeiro coloque o jogo na Tela de Início:</b><ol className="mt-1 list-decimal space-y-0.5 pl-5 text-stone-300"><li>No Safari, toque em Compartilhar.</li><li>Escolha Adicionar à Tela de Início.</li><li>Abra o jogo pelo ícone novo e volte aqui.</li></ol></div>}
      {modo === "sem" && <p className="text-sm text-stone-400">Este navegador não recebe avisos. No Android use o Chrome; no computador, Chrome, Edge ou Firefox.</p>}
      {modo === "ok" && (!key ? <p className="text-sm text-stone-400">Os avisos ainda estão sendo preparados. Tente de novo em alguns minutos.</p> : !kinds ? <button className="btn" disabled={busy} onClick={() => salvar(TODOS)}><Icon name="alert" size={16} />{busy ? "Ligando…" : "Ligar avisos neste aparelho"}</button> : <>
        <div className="grid gap-3 sm:grid-cols-2">{TIPOS.map(([k, n, h]) => <Chave key={k} on={kinds.includes(k)} disabled={busy} label={n} hint={h} onChange={(on) => salvar(on ? [...kinds, k] : kinds.filter((x) => x !== k))} />)}</div>
        <button className="btn-ghost btn-sm mt-3" disabled={busy} onClick={desligar}>Desligar neste aparelho</button></>)}
    </section>
  );
}
