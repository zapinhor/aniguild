import type { Rift } from "@/lib/universes";
import { Icon } from "./Icon";

/** Cristal de fenda selada (canvas "Fendas do Multiverso"). */
export function RiftArt({ rift, size = 92, className = "", float = false }: { rift: Rift; size?: number; className?: string; float?: boolean }) {
  return (
    <div className={`relative shrink-0 ${float ? "ag-float" : ""} ${className}`}
      style={{ width: size, height: size * 1.35, filter: `drop-shadow(0 0 ${size / 5}px ${rift.c2}aa)` }} aria-hidden>
      <div className="shard absolute inset-0" style={{ background: `linear-gradient(170deg, ${rift.accent}, ${rift.c2} 45%, ${rift.c1})` }} />
      <div className="facet absolute inset-0 bg-white/20" />
      {size >= 40 && (
        <span className="absolute inset-x-0 grid place-items-center text-white" style={{ top: size * 0.6 }}>
          <Icon name={rift.icon} size={size * 0.32} strokeWidth={1.8} />
        </span>
      )}
    </div>
  );
}
