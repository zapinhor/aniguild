import type { Pack } from "@/lib/packs";
import { Icon } from "./Icon";

/** O pacote em si: papel metálico com bordas serrilhadas, emblema e nome. */
export function PackArt({ pack, className = "w-44" }: { pack: Pack; className?: string }) {
  return (
    <div className={`pack-edge relative flex aspect-[11/16] flex-col items-center justify-center gap-3 shadow-2xl shadow-black/60 ${className}`}
      style={{ background: `linear-gradient(160deg, ${pack.c1}, ${pack.c2} 55%, ${pack.c1})` }}>
      <div className="pack-sheen absolute inset-0" />
      <div className="absolute inset-x-0 top-[8%] h-0.5 opacity-60" style={{ background: pack.accent }} />
      <div className="absolute inset-x-0 bottom-[8%] h-0.5 opacity-60" style={{ background: pack.accent }} />
      <span className="relative grid aspect-square w-[42%] place-items-center rounded-full border-2 bg-black/25"
        style={{ borderColor: pack.accent, color: pack.accent }}>
        <Icon name={pack.icon} size={40} strokeWidth={1.6} className="h-1/2 w-1/2" />
      </span>
      <span className="relative text-lg font-black tracking-wide text-white">{pack.name}</span>
      <span className="relative text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: pack.accent }}>5 personagens</span>
    </div>
  );
}
