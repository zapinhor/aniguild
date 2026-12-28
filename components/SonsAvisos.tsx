"use client";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { AVISOS, desligados, ligarAviso } from "@/lib/avisos";
import { comVolume, isMuted, onMuteChange, setMuted } from "@/lib/sfx";
import { VolumeAvisos } from "./VolumeAvisos";
import { useGame } from "./Game";

// Lista de sons: ouvir e ligar ou desligar cada tipo de aviso (fica salvo neste aparelho)
export function SonsAvisos() {
  const { state } = useGame(), [off, setOff] = useState<string[]>([]), [mudo, setMudo] = useState(false);
  useEffect(() => { setOff(desligados()); setMudo(isMuted()); return onMuteChange(() => setMudo(isMuted())); }, []);
  return (
    <section className="panel mt-4" id="sons" data-sons>
      <h2 className="flex items-center gap-2 font-bold"><Icon name="sound" />Sons dos avisos</h2>
      <p className="mb-3 text-xs text-stone-500">Cada tipo de aviso tem o seu som. Toque para ouvir e desligue os que não quiser.</p>
      <div className="mb-3 rounded-lg border border-stone-800 bg-stone-950 px-3 py-2"><VolumeAvisos /></div>
      {mudo && <button className="btn mb-3" onClick={() => setMuted(false)}><Icon name="mute" size={16} />O som do jogo está desligado. Ligar</button>}
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(AVISOS).filter(([id]) => id !== "apoio" || state?.apoio).map(([id, a]) => {
          const on = !off.includes(id);
          return (
            <div key={id} className={`flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950 p-2 ${on ? "" : "opacity-60"}`}>
              <button aria-label={`Ouvir ${a.nome}`} disabled={mudo} onClick={() => comVolume(a.som)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-orange-800/60 bg-orange-950/40 text-orange-200 hover:bg-orange-900/60 disabled:opacity-40"><Icon name={a.icon} size={17} /></button>
              <div className="min-w-0 flex-1 leading-tight"><div className="text-sm font-semibold">{a.nome}</div><div className="text-[11px] text-stone-500">{a.quando}</div></div>
              <button role="switch" aria-checked={on} aria-label={`Som de ${a.nome}`} onClick={() => { ligarAviso(id, !on); setOff(desligados()); }} className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? "bg-emerald-600" : "bg-stone-700"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-[18px]" : "left-0.5"}`} /></button>
            </div>);
        })}
      </div>
    </section>
  );
}
