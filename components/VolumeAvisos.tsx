"use client";
// Volume das notificações: um controle só, o mesmo em todas as telas (fica salvo neste aparelho).
import { useEffect, useRef, useState } from "react";
import { AVISOS } from "@/lib/avisos";
import { comVolume, isMuted, onMuteChange, setMuted, setVolumeAvisos, volumeAvisos } from "@/lib/sfx";
import { Icon } from "./Icon";

export function VolumeAvisos({ titulo = "Volume das notificações" }: { titulo?: string }) {
  const [v, setV] = useState(70), [mudo, setMudo] = useState(false);
  useEffect(() => { const le = () => { setV(volumeAvisos()); setMudo(isMuted()); }; le(); return onMuteChange(le); }, []);
  const muda = (n: number) => { if (mudo && n > 0) setMuted(false); setVolumeAvisos(n); };
  return (
    <label className="block" data-volume>
      <span className="mb-1 flex items-center justify-between text-xs text-stone-400"><span className="flex items-center gap-1.5"><Icon name={mudo || v === 0 ? "mute" : "sound"} size={14} />{titulo}</span><b className="tabular-nums text-stone-300">{mudo ? "mudo" : `${v}%`}</b></span>
      <input type="range" min={0} max={100} step={5} value={mudo ? 0 : v} aria-label={titulo} onChange={(e) => muda(+e.target.value)}
        onPointerUp={() => comVolume(AVISOS.missao.som)} onKeyUp={(e) => { if (e.key.startsWith("Arrow")) comVolume(AVISOS.missao.som); }} className="kv-range w-full" />
    </label>);
}

// no celular: botão sempre à vista no topo, que abre o controle
export function VolumeBotao() {
  const [aberto, setAberto] = useState(false), [v, setV] = useState(70), [mudo, setMudo] = useState(false), caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { const le = () => { setV(volumeAvisos()); setMudo(isMuted()); }; le(); return onMuteChange(le); }, []);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("pointerdown", fora); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);
  return (
    <div ref={caixa} className="relative md:hidden">
      <button aria-label="Volume das notificações" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className="flex h-9 items-center gap-1 rounded-lg border border-stone-700 bg-stone-900 px-2 text-xs tabular-nums text-stone-300"><Icon name={mudo || v === 0 ? "mute" : "sound"} size={16} />{mudo ? 0 : v}%</button>
      {aberto && <div className="kv-pop absolute right-0 top-11 z-50 w-64 rounded-xl border border-stone-700 bg-stone-950 p-3 shadow-2xl"><VolumeAvisos /></div>}
    </div>);
}
