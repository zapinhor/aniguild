"use client";
// Barra da prévia: escolhe o nível, a trilha paga e o apoio de exemplo. Só existe no site de /previa/ (lib/previa).
import { useEffect, useState } from "react";
import { useGame } from "./Game";

type Agora = { lv: number; pago: boolean; ap: boolean };
export function Previa() {
  const { state, refresh } = useGame(), [a, setA] = useState<Agora | null>(null), [aberta, setAberta] = useState(true);
  useEffect(() => { import("@/lib/previa").then((m) => setA(m.agora())); }, [state]);
  if (!a) return null;
  const faz = async (m: Partial<Agora> & { zera?: boolean }) => { const p = await import("@/lib/previa"); p.muda(m); setA(p.agora()); if (m.zera) location.reload(); else await refresh(); };
  const chip = (on: boolean) => `chip ${on ? "chip-on" : ""}`;
  return <section data-previa-barra className="mb-4 rounded-xl border-2 border-dashed border-sky-600 bg-sky-950/40 p-3 text-sm">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><b className="text-sky-200">Prévia da Temporada 1</b><span className="min-w-0 flex-1 basis-56 text-xs text-sky-100">Só você vê. Nada aqui muda a sua vila, e o que você vestir fica só neste aparelho.</span>
      <button className="btn-ghost btn-sm" onClick={() => setAberta(!aberta)}>{aberta ? "Recolher" : "Mudar o exemplo"}</button><a href="/" className="btn btn-sm">Sair da prévia</a></div>
    {aberta && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-stone-300">Nível do passe</span>{[1, 25, 50, 75, 100, 125].map((n) => <button key={n} data-previa-nivel={n} className={chip(a.lv === n)} onClick={() => faz({ lv: n })}>{n}</button>)}
      <button data-previa-pago className={`ml-2 ${chip(a.pago)}`} aria-pressed={a.pago} onClick={() => faz({ pago: !a.pago })}>{a.pago ? "Com a trilha paga" : "Sem a trilha paga"}</button>
      <button data-previa-apoio className={chip(a.ap)} aria-pressed={a.ap} onClick={() => faz({ ap: !a.ap })}>{a.ap ? "Apoiador" : "Sem apoio"}</button>
      <button data-previa-zera className="chip" onClick={() => faz({ zera: true })}>Recomeçar</button></div>}
  </section>;
}
