"use client";
// Gifs que o jogador envia (foto de perfil, logo da vila, clã e kekkei genkai), liberados no passe.
import { useState } from "react";
import { FotoPerfil } from "./Cosmeticos";
import { Crest } from "./Crest";
import { PoderArte } from "./Dote";
import { useGame } from "./Game";
import { VillageCrest } from "./VillageCrest";
import { tiraDoGif } from "@/lib/gif";
import type { Clan } from "@/lib/kv";

export function Gifs({ tem: meus, clas, reload, so }: { tem: string[]; clas: Clan[]; reload: () => void; so?: string }) {
  const { state, act, toast } = useGame(), v = state!.village, [busy, setBusy] = useState(false), tem = (k: string) => (!so || so === k) && meus.includes(`gif:${k}`);
  if (!["perfil", "cla", "kekkei", "vila"].some(tem)) return null;
  const manda = async (kind: string, f: File | null, clan?: number) => { setBusy(true); try { const img = f ? await tiraDoGif(f, kind === "perfil" || kind === "kekkei") : null; if (await act("kv_anim_set", { p_kind: kind, p_img: img, ...(clan ? { p_clan: clan } : {}) }, f ? "Gif salvo." : "Gif tirado.") !== null) reload(); } catch (e) { toast((e as Error).message, "err"); } setBusy(false); };
  const Linha = ({ kind, t, on, clan, children }: { kind: string; t: string; on: boolean; clan?: number; children: React.ReactNode }) => <div data-gif-lugar={kind} className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-800 bg-stone-950 p-3"><span className="grid h-16 w-16 place-items-center">{children}</span><b className="min-w-0 flex-1 text-sm">{t}</b><label className={`btn btn-sm cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>{busy ? "Enviando…" : on ? "Trocar gif" : "Enviar gif"}<input type="file" accept="image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) manda(kind, f, clan); }} /></label>{on && <button className="btn-ghost btn-sm" disabled={busy} onClick={() => manda(kind, null, clan)}>Tirar</button>}</div>;
  return <section className="panel space-y-2" data-lugar="gif"><h2 className="font-bold">Seus gifs</h2><p className="text-xs text-stone-400">O jogo diminui o gif no seu aparelho antes de enviar. Todos os jogadores veem, então use só imagens que possam aparecer para qualquer pessoa.</p>
    {tem("perfil") && <Linha kind="perfil" t="Foto de perfil" on={!!v.cos?.gp}><FotoPerfil src={v.avatar} cos={{ gp: v.cos?.gp }} size={60} /></Linha>}{tem("vila") && <Linha kind="vila" t="Logo da vila" on={!!v.cos?.gv}><VillageCrest flag={{ ...v, cos: { gv: v.cos?.gv } }} size={56} /></Linha>}
    {clas.map((c) => <div key={c.id} className="space-y-2">{tem("cla") && <Linha kind="cla" clan={c.id} t={`Logo do clã ${c.name}`} on={!!c.fx?.cg}><Crest clan={c} size={52} /></Linha>}{tem("kekkei") && c.poder && <Linha kind="kekkei" clan={c.id} t={`Kekkei genkai de ${c.name}`} on={!!c.fx?.kg}><PoderArte clan={c} size={52} /></Linha>}</div>)}
    {(tem("cla") || tem("kekkei")) && !clas.length && <p className="text-xs text-stone-500">O gif de clã aparece aqui quando você tiver um clã criado por mutação.</p>}</section>;
}
