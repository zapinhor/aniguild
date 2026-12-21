"use client";
import { RARITY, charPower, type Character } from "@/lib/game";
import { Stat } from "@/components/Icon";
import { StatRow } from "@/components/StatBars";

type Props = {
  c: Character & { level?: number; shards?: number };
  onClick?: () => void;
  selected?: boolean;
  dim?: boolean;
  badge?: string;
  isNew?: boolean;
};

export function CharCard({ c, onClick, selected, dim, badge, isNew }: Props) {
  const r = RARITY[c.rarity];
  const level = c.level ?? 1;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`group relative flex flex-col overflow-hidden rounded-xl bg-zinc-900 text-left ring-2 transition
        ${r.ring} ${selected ? "scale-[0.97] ring-4 ring-emerald-400" : ""} ${dim ? "opacity-40" : ""}
        ${onClick ? "hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/40" : "cursor-default"}`}
    >
      <div className={`relative aspect-[3/4] w-full bg-gradient-to-t ${r.bg} to-zinc-800`}>
        {c.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image_url} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-4xl">?</div>
        )}
        <span className={`absolute left-1.5 top-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold ${r.text}`}>
          {r.label}
        </span>
        {isNew && <span className="absolute right-1.5 top-1.5 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold">NOVO</span>}
        {badge && <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px]">{badge}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-2">
        <span className="line-clamp-1 text-sm font-semibold">{c.name}</span>
        <span className="line-clamp-1 text-[11px] text-zinc-400">{c.anime_title ?? "—"}</span>
        <StatRow c={c} level={level} />
        <span className="mt-auto text-[11px] text-zinc-300">
          Nv {level} · <Stat icon="poder">{charPower(c.base_power, level)}</Stat>
          {c.shards ? <> · <Stat icon="fragmento" className="text-sky-300">{c.shards}</Stat></> : null}
        </span>
      </div>
    </Tag>
  );
}
