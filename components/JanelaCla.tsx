"use client";
// A ficha do clã, uma só para o jogo todo. O painel só é baixado quando alguém abre o primeiro clã.
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useClaAberto, verCla, voltaCla } from "@/lib/cla";

const Painel = dynamic(() => import("./Clans").then((m) => m.ClanPanel), { ssr: false }), fecha = () => verCla(null);
export function JanelaCla() {
  const l = useClaAberto(), path = usePathname();
  useEffect(() => fecha(), [path]);   // mudou de tela: fecha
  return l.length ? <Aberta l={l} /> : null;
}
function Aberta({ l }: { l: number[] }) {
  const id = l[l.length - 1], caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, esc = (e: KeyboardEvent) => { if (e.key !== "Escape" || document.querySelector("[data-foto-grande]")) return; e.stopPropagation(); fecha(); };
    caixa.current?.focus({ preventScroll: true }); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("keydown", esc, true); antes?.focus?.({ preventScroll: true }); };
  }, []);
  return <div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Ficha do clã" data-janela-cla={id} className="relative z-[64] outline-none"><Painel key={id} id={id} onClose={fecha} volta={l.length > 1 ? voltaCla : undefined} /></div>;
}
