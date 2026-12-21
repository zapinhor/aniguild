import { STATS, charStat, type Character } from "@/lib/game";
import { Icon } from "./Icon";

/** Linha compacta para a carta: ícone + valor de cada status. */
export function StatRow({ c, level = 1 }: { c: Character; level?: number }) {
  if (c.forca == null) return null;
  return (
    <span className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
      {STATS.map((s) => (
        <span key={s.key} className={`flex items-center gap-0.5 ${s.text}`} title={s.label}>
          <Icon name={s.key} size={12} strokeWidth={2} /><span className="sr-only">{s.label}</span>{charStat(c, s.key, level)}
        </span>
      ))}
    </span>
  );
}

/** Barras completas, com rótulo, para o detalhe do personagem e o total do time. */
export function StatBars({ values, max }: { values: Record<string, number>; max?: number }) {
  const top = max ?? Math.max(1, ...STATS.map((s) => values[s.key] ?? 0));
  return (
    <div className="space-y-1.5">
      {STATS.map((s) => (
        <div key={s.key} className="flex items-center gap-2 text-sm">
          <Icon name={s.key} size={16} className={s.text} />
          <span className="w-24 shrink-0 text-zinc-300">{s.label}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
            <span className={`block h-full rounded-full ${s.bar}`} style={{ width: `${Math.min(100, ((values[s.key] ?? 0) / top) * 100)}%` }} />
          </span>
          <span className="w-10 text-right font-semibold tabular-nums">{values[s.key] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}
