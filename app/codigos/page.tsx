"use client";
import { LOC } from "@/lib/idioma";
import { useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Item } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { sfx } from "@/lib/sfx";

type Use = { code: string; at: string; reward: Record<string, number> };

export default function Codigos() {
  const { state, act } = useGame();
  const s = state!;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState<{ code: string; reward: Record<string, number> } | null>(null);
  const { data: used, reload } = useRpc<Use[]>("kv_my_codes");

  async function redeem(e: React.FormEvent) {
    e.preventDefault(); if (!code.trim()) return;
    setBusy(true);
    const r = await act<Record<string, number>>("kv_redeem", { p_code: code.trim() });
    setBusy(false);
    if (r) { sfx.reveal(true); setWon({ code: code.trim().toUpperCase(), reward: r }); setCode(""); reload(); }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="h1">Códigos</h1>
      <p className="sub">Códigos de presente são divulgados em eventos e atualizações do jogo. Cada conta resgata cada código uma vez só.</p>

      <form onSubmit={redeem} className="panel flex flex-col gap-3 sm:flex-row">
        <input className="input flex-1 text-lg uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="DIGITE O CÓDIGO" maxLength={24} />
        <button className="btn px-6" disabled={busy || !code.trim()}><Icon name="codigo" />{busy ? "Resgatando…" : "Resgatar"}</button>
      </form>

      {won && (
        <div className="kv-reveal panel mt-4 border-orange-600/60 text-center shadow-[0_0_40px_rgba(249,115,22,.25)]">
          <div className="text-xs font-bold uppercase tracking-widest text-orange-300">Código {won.code} resgatado!</div>
          <div className="mt-3 flex flex-wrap justify-center gap-3 text-lg">
            {Object.entries(won.reward).map(([k, q]) => <span key={k} className="rounded-xl bg-stone-950 px-3 py-2"><Item k={k} q={q} s={s} /></span>)}
          </div>
        </div>
      )}

      <div className="panel mt-4">
        <h2 className="mb-2 font-bold">Já resgatados</h2>
        {!used?.length ? <p className="text-sm text-stone-500">Nenhum ainda. Dica: tente <b className="text-stone-300">BEMVINDO</b>.</p> : (
          <ul className="divide-y divide-stone-800 text-sm">
            {used.map((u) => (
              <li key={u.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <b className="tracking-widest">{u.code}</b>
                <span className="flex flex-wrap gap-2 text-stone-400">{Object.entries(u.reward).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</span>
                <span className="ml-auto text-xs text-stone-500">{new Date(u.at).toLocaleDateString(LOC)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
