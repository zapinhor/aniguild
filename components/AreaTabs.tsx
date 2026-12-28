"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useGame } from "./Game";
import { semCla } from "./KageClan";
import { areaDe, naTela, selos, type Selo } from "@/lib/nav";

const COR = { red: "bg-red-600 text-white", amber: "bg-amber-600 text-white", green: "bg-emerald-700 text-white" };
export const Etiqueta = ({ s, className = "" }: { s: Selo; className?: string }) => <span title={s.title} className={`${s.pulse ? "kv-pulse" : ""} shrink-0 whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold ${COR[s.tone]} ${className}`}>{s.text ?? s.n}</span>;

/** Abas da área aberta, no topo da página. */
export function AreaTabs() {
  const { state } = useGame(), path = usePathname(), box = useRef<HTMLElement>(null), s = state!;
  const area = areaDe(path), torre = s.buildings.torre?.level ?? 1, m = selos(s, semCla(s));
  useEffect(() => { const b = box.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a) b.scrollLeft = a.offsetLeft - b.clientWidth / 2 + a.clientWidth / 2; }, [path]);
  const telas = area?.telas.filter((t) => (!t.master || s.village.master) && (!t.passe || s.passe)) ?? [];
  if (telas.length < 2) return null;
  return (
    <nav ref={box} aria-label={`Telas de ${area!.label}`} data-abas className="relative mb-4 flex gap-1 overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/50 p-1">
      {telas.map((t) => {
        const on = naTela(t.href, path), fechada = (t.torre ?? 0) > torre;
        return <Link key={t.href} href={t.href} data-tut={`nav-${t.href}`} aria-current={on ? "page" : undefined} className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${on ? "bg-red-900/70 text-red-50" : fechada ? "text-stone-600 hover:bg-stone-800" : "text-stone-400 hover:bg-stone-800"}`}>
          {t.label}{fechada ? <span className="rounded bg-stone-800 px-1.5 text-[10px] text-stone-400">Torre {t.torre}</span> : m[t.href] && <Etiqueta s={m[t.href]} />}</Link>;
      })}
    </nav>
  );
}
