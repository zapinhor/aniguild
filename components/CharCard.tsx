"use client";
import { RARITY, charPower, fuseCost, ratePerHour, type Character } from "@/lib/game";
import { Icon } from "@/components/Icon";
import { StatRow } from "@/components/StatBars";

type Props = {
  c: Character & { level?: number; copies?: number };
  onClick?: () => void;
  selected?: boolean;
  dim?: boolean;
  badge?: string;
  isNew?: boolean;
  /** Mostra o aviso "Fundir" quando há cópias suficientes. */
  showFuse?: boolean;
};

/**
 * Carta com moldura na cor da raridade (canvas "Moldura da carta"): nível e gema no topo,
 * cópias e aviso de fusão sobre a imagem, e na faixa de baixo a renda por hora e o poder.
 */
export function CharCard({ c, onClick, selected, dim, badge, isNew, showFuse }: Props) {
  const r = RARITY[c.rarity];
  const level = c.level ?? 1;
  const copies = c.copies ?? 0;
  const canFuse = showFuse && level < 10 && copies >= fuseCost(level);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`group relative block rounded-2xl p-[3px] text-left transition ${c.rarity === "L" ? "card-shine" : ""}
        ${selected ? "scale-[0.96] outline outline-4 outline-emerald-400" : ""} ${dim ? "opacity-40" : ""}
        ${onClick ? "hover:-translate-y-0.5" : "cursor-default"}`}
      style={{ background: r.frame, boxShadow: `0 0 22px ${r.glow}` }}
    >
      <div className="flex h-full flex-col overflow-hidden rounded-[13px] bg-zinc-900">
        <div className={`relative aspect-[3/4] w-full bg-gradient-to-t ${r.bg} to-zinc-800`}>
          {c.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image_url} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center text-4xl">?</div>
          )}
          <span className="absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 text-[11px] font-extrabold text-zinc-950" style={{ background: r.solid }}>
            Nv {level}
          </span>
          <span className="gem absolute right-1.5 top-1 grid size-6 place-items-center text-[10px] font-extrabold text-zinc-950" style={{ background: r.frame }}
            title={r.label}>
            {c.rarity}<span className="sr-only"> ({r.label})</span>
          </span>
          {isNew && <span className="absolute right-1.5 top-8 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold">NOVO</span>}
          {copies > 0 && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-bold" title="Cópias guardadas">×{copies}</span>}
          {canFuse ? (
            <span className="absolute bottom-1.5 right-1.5 flex items-center gap-0.5 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold">
              <Icon name="subir" size={11} strokeWidth={2.5} />Fundir
            </span>
          ) : badge ? <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px]">{badge}</span> : null}
        </div>
        <div className="flex flex-1 flex-col gap-0.5 px-2 pb-1.5 pt-1.5">
          <span className="line-clamp-1 text-sm font-semibold">{c.name}</span>
          <span className="line-clamp-1 text-[11px] text-zinc-400">{c.anime_title ?? "—"}</span>
          <StatRow c={c} level={level} />
        </div>
        <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold tabular-nums" style={{ background: r.band }}>
          <span className="flex items-center gap-0.5 text-amber-300" title="Renda por hora quando está no time">
            <Icon name="moeda" size={11} strokeWidth={2.2} />+{ratePerHour(c, level)}/h
          </span>
          <span className="flex items-center gap-0.5" style={{ color: r.solid }} title="Poder">
            <Icon name="poder" size={11} strokeWidth={2.2} />{charPower(c.base_power, level)}
          </span>
        </div>
      </div>
    </Tag>
  );
}
