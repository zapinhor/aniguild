"use client";
// Prêmios de temporada: o que cada ranking dá. Para usar o que já é seu, o lugar é Personalizar, no Perfil.
import { useGame } from "./Game";
import { temporada } from "./Temporada";
import { Titulo, VillageCrest } from "./VillageCrest";
import { CATS, fundoCss, type Premio } from "@/lib/premios";

const ORD = ["", "1º", "2º", "3º"];
/** No Ranking: os três prêmios do assunto aberto, já com a logo da própria vila. */
export function PremiosDoRanking({ cat }: { cat: string }) {
  const { state } = useGame(), t = temporada(state!); if (!t.fim) return null;
  if (!CATS[cat]) return <p className="rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 text-xs text-stone-400">Este ranking não dá prêmio de temporada.</p>;
  return (
    <div data-premios-ranking className="rounded-xl border border-amber-800/60 bg-amber-950/20 p-2.5">
      <div className="mb-2 text-xs font-bold text-amber-200">Prêmios da Temporada 0, para sempre</div>
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">{([1, 2, 3] as const).map((n) => { const p: Premio = [0, cat, n]; return (
        <div key={n} className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 p-2 text-center" style={n === 1 ? fundoCss(p) : {}}>
          <VillageCrest flag={{ ...state!.village, cos: { m: p } }} size={52} /><Titulo p={p} inteiro className="!rounded-lg !px-1.5 text-center max-sm:!text-[10px]" />
          <span className="text-[11px] leading-tight text-stone-300">{ORD[n]} lugar<span className="block text-stone-500">{n === 1 ? "título, moldura e fundo" : "título e moldura"}</span></span></div>); })}</div>
    </div>);
}
