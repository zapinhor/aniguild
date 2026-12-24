"use client";
// A foto de um morador em tamanho grande. Uma só para o jogo todo: quem abre é lib/fotos (verFoto).
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useGame } from "./Game";
import { PoderTag } from "./Poderes";
import { ClanTag, Rosto, TierTag } from "./ui";
import { favoritos, useFoto, useFotoGrande, useVista, verFoto, type Vista } from "@/lib/fotos";
import { age, roleLabel } from "@/lib/kv";

export function FotoGrande() {
  const v = useVista(), path = usePathname();
  useEffect(() => verFoto(null), [path]);   // mudou de tela: fecha
  return v ? <Aberta key={`${v.r.id}-${v.r.name}`} v={v} /> : null;
}

function Aberta({ v }: { v: Vista }) {
  const { r, clan, country, ficha } = v, { state } = useGame(), pequena = useFoto(r.id), grande = useFotoGrande(r.id), fechar = useRef<HTMLButtonElement>(null), fecha = () => verFoto(null);
  const meu = r.id !== undefined ? state?.residents.find((x) => x.id === r.id) : undefined, fav = r.id !== undefined && favoritos(state).has(r.id), foto = grande ?? pequena;
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); fecha(); } };
    fechar.current?.focus({ preventScroll: true }); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("keydown", esc, true); antes?.focus?.({ preventScroll: true }); };
  }, []);
  const anos = meu ? age(meu) : r.age, sub = [meu ? roleLabel(meu) : null, anos !== undefined ? `${Math.floor(anos)} anos` : null].filter(Boolean).join(" · ");
  // foto do anime vem em pé e inteira; as outras são quadradas
  const quadro = "overflow-hidden rounded-2xl border-2 bg-stone-900 shadow-2xl", cor = { borderColor: fav ? "#fb7185" : clan?.color ?? "#57534e" };
  return (
    <div data-foto-grande role="dialog" aria-modal="true" aria-label={`Foto de ${r.name}`} onClick={fecha} className="fixed inset-0 z-[65] flex cursor-zoom-out flex-col items-center justify-center gap-3 overflow-y-auto bg-black/90 p-4 backdrop-blur-sm">
      <div className="kv-pop">
        {foto ? <div className={quadro} style={{ ...cor, width: "min(92vw, 68vh, 600px)", aspectRatio: "1" }}><img data-grande={grande ? "" : undefined} src={foto} alt={`Foto de ${r.name}`} className="h-full w-full object-cover" /></div>
          : !r.look && r.image ? <div className={quadro} style={cor}><img data-grande src={r.image} alt={`Foto de ${r.name}`} className="block h-auto max-h-[68vh] w-[min(80vw,360px,44vh)] object-contain" /></div>
          : <div data-grande className={`${quadro} ${!r.look && r.id === undefined ? "grid place-items-center text-8xl font-black text-stone-500" : ""}`} style={{ ...cor, width: "min(88vw, 62vh, 480px)", aspectRatio: "1" }}>{r.look || r.id !== undefined ? <Rosto r={r} clan={clan} country={country} /> : r.name[0]}</div>}
      </div>
      <div className="max-w-full cursor-default text-center" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-center gap-2"><b className={`text-xl leading-tight ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</b>{meu && <TierTag r={meu} />}</div>
        {sub && <div className="text-sm text-stone-300">{sub}</div>}
        {clan && <div className="mt-1 flex justify-center"><ClanTag clan={clan} kekkei={r.kekkei ?? null} olho={r.olho} id={r.id} /></div>}
        <div className="mt-1 flex flex-wrap justify-center gap-1"><PoderTag r={r} /></div>
        <div className="mt-3 flex justify-center gap-2">{ficha && <button className="btn btn-sm" onClick={() => { fecha(); ficha(); }}>Abrir a ficha</button>}<button ref={fechar} className="btn-ghost btn-sm" onClick={fecha}>Fechar</button></div>
      </div>
    </div>
  );
}
