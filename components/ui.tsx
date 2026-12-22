"use client";
import { Icon } from "./Icon";
import { NinjaFace } from "./NinjaFace";
import { useGame } from "./Game";
import { ATTRS, ATTR_COLOR, ATTR_SHORT, TRAIT, fmt, happyColor, roleLabel, statusOf, until, type Clan, type GameState, type Resident } from "@/lib/kv";

const RES = { ryo: { color: "#fbbf24", label: "Ryō" }, food: { color: "#a3e635", label: "Comida" }, wood: { color: "#d97706", label: "Madeira" }, stone: { color: "#a8a29e", label: "Pedra" } };
export function Res({ k, v, need }: { k: keyof typeof RES; v: number; need?: number }) {
  const short = need !== undefined && v < need;
  return <span title={RES[k].label} className={`inline-flex items-center gap-1 whitespace-nowrap tabular-nums ${short ? "text-red-400" : ""}`}><span style={{ color: RES[k].color }}><Icon name={k} size={15} /></span>{fmt(need ?? v)}</span>;
}

export function Bar({ value, max = 100, color }: { value: number; max?: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} />
    </div>
  );
}

export function ClanTag({ clan, kekkei }: { clan?: Clan | null; kekkei?: string | null }) {
  if (!clan && !kekkei) return <span className="text-[11px] text-stone-600">sem clã</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[11px]">
      {clan && <span className="rounded px-1.5 py-0.5 font-semibold" style={{ background: clan.color + "22", color: clan.color }}>{clan.name}</span>}
      {kekkei && <span className={`rounded px-1.5 py-0.5 ${kekkei.startsWith("Mutação") ? "bg-fuchsia-900/50 text-fuchsia-200" : "bg-amber-900/40 text-amber-200"}`}>✦ {kekkei}</span>}
    </span>
  );
}

export function Traits({ traits }: { traits: string[] }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {traits.map((t) => (
        <span key={t} title={TRAIT[t]?.desc} className={`rounded px-1.5 py-0.5 text-[10px] ${TRAIT[t]?.good ? "bg-emerald-950 text-emerald-300" : "bg-red-950 text-red-300"}`}>{TRAIT[t]?.label ?? t}</span>
      ))}
    </span>
  );
}

export function Attrs({ r, compact }: { r: Resident; compact?: boolean }) {
  return (
    <div className={`grid ${compact ? "grid-cols-6 gap-1" : "grid-cols-3 gap-x-3 gap-y-1.5"}`}>
      {ATTRS.map((a) => (
        compact ? (
          <div key={a} className="rounded-md bg-stone-900 py-0.5 text-center">
            <div className="text-[9px] text-stone-500">{ATTR_SHORT[a]}</div>
            <div className="text-xs font-semibold tabular-nums" style={{ color: ATTR_COLOR[a] }}>{r[a]}</div>
          </div>
        ) : (
          <div key={a}>
            <div className="flex justify-between text-[10px] text-stone-500"><span>{ATTR_SHORT[a]}</span><span className="tabular-nums text-stone-300">{r[a]}</span></div>
            <Bar value={r[a]} color={ATTR_COLOR[a]} />
          </div>
        )
      ))}
    </div>
  );
}

export function Avatar({ r, clan, size = 40, country }: { r: Pick<Resident, "name" | "sex" | "is_kage"> & { id?: number; image?: string | null; is_legend?: boolean; age?: number; kekkei?: string | null; role?: string; rank?: number }; clan?: Clan | null; size?: number; country?: string }) {
  const { state } = useGame();
  const c = clan?.color ?? "#78716c";
  return (
    <div className={`relative grid shrink-0 place-items-center rounded-full font-black text-stone-950 ${r.is_legend ? "ring-2 ring-amber-400" : ""}`}
      style={{ width: size, height: size, background: `radial-gradient(circle at 30% 30%, ${c}, ${c}88)`, fontSize: size * 0.42 }}>
      {r.image ? <span className="absolute inset-0 overflow-hidden rounded-full"><img src={r.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 18%" }} /></span>
        : r.id !== undefined ? <div className="h-full w-full overflow-hidden rounded-full"><NinjaFace p={{ id: r.id, sex: r.sex, age: r.age, clan: clan?.name, kekkei: r.kekkei, role: r.role, rank: r.rank, is_kage: r.is_kage, country: country ?? state?.village.country }} /></div>
        : r.name[0]}
      {r.is_kage && !(!r.image && r.id !== undefined) && <span className="absolute -top-1.5 -right-1.5 text-amber-400"><Icon name="crown" size={14} /></span>}
      {r.is_legend && !r.is_kage && <span className="absolute -top-1.5 -right-1.5 text-amber-300"><Icon name="lendario" size={13} /></span>}
      <span className={`absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full text-[9px] ${r.sex === "M" ? "bg-sky-900 text-sky-200" : "bg-pink-900 text-pink-200"}`}>{r.sex === "M" ? "♂" : "♀"}</span>
    </div>
  );
}

// Itens: ícone de bolsa com cor por tipo
const ITEM_COLOR: Record<string, string> = { regional: "#38bdf8", produzido: "#f97316", raro: "#e879f9", basico: "#a8a29e" };
export function Item({ k, q, need, s, bare }: { k: string; q?: number; need?: number; s: GameState; bare?: boolean }) {
  if (bare) { const d = s.defs.items[k]; const c = k in RES ? RES[k as keyof typeof RES].color : ITEM_COLOR[d?.kind ?? "basico"];
    return <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap"><span className="shrink-0" style={{ color: c }}><Icon name={k in RES ? k : "bag"} size={14} /></span><span className="truncate text-xs">{k === "ryo" ? "Ryō" : d?.name ?? k}</span></span>; }
  if (k in RES) return <Res k={k as keyof typeof RES} v={q ?? 0} need={need} />;
  if (k === "scrolls") return <span title="Pergaminho de convocação" className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums text-orange-300"><Icon name="convocar" size={14} />{fmt(q ?? 0)} pergaminho{(q ?? 0) === 1 ? "" : "s"}</span>;
  const d = s.defs.items[k];
  const have = s.village.items?.[k] ?? 0;
  const short = need !== undefined && have < need;
  return (
    <span title={d?.name ?? k} className={`inline-flex items-center gap-1 whitespace-nowrap tabular-nums ${short ? "text-red-400" : ""}`}>
      <span style={{ color: ITEM_COLOR[d?.kind ?? "basico"] }}><Icon name="bag" size={14} /></span>
      <span className="text-xs text-stone-400">{d?.name ?? k}</span> {fmt(need ?? q ?? have)}
    </span>
  );
}

// Seletor de ninjas usado em missões, expedições, ataques, eventos e no Exame
export function NinjaPicker({ s, now, value, onChange, max, minAge = 12, filter, note }: {
  s: GameState; now: number; value: number[]; onChange: (ids: number[]) => void; max: number; minAge?: number;
  filter?: (r: Resident) => boolean; note?: (r: Resident) => string | null;
}) {
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const ninjas = s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.age >= minAge && (!filter || filter(r)));
  const t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  const free = (r: Resident) => t(r.busy_until) < now && t(r.injured_until) < now && t(r.rest_until) < now;
  const why = (r: Resident) => t(r.busy_until) > now ? "fora da vila" : t(r.injured_until) > now ? "ferido" : `descansando ${until(r.rest_until!, now)}`;
  if (!ninjas.length) return <p className="text-sm text-stone-500">Nenhum ninja disponível{minAge > 12 ? ` com ${minAge} anos ou mais` : ""}. Transforme jovens em ninjas na aba Moradores.</p>;
  return (
    <div className="space-y-1.5">
      {ninjas.sort((a, b) => b.power - a.power).map((r) => {
        const on = value.includes(r.id) && free(r); const ok = free(r);
        const extra = note?.(r);
        return (
          <button key={r.id} disabled={!ok} onClick={() => onChange(on ? value.filter((x) => x !== r.id) : max === 1 ? [r.id] : value.length < max ? [...value, r.id] : value)}
            className={`flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-40`}>
            <Avatar r={r} clan={clan(r.clan_id)} size={30} />
            <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.name}</div>
              <div className="text-[11px] text-stone-500">{roleLabel(r)} · {Math.floor(r.age)}a{!ok ? " · " + why(r) : ""}{extra ? " · " + extra : ""}</div></div>
            <span className="flex items-center gap-1 text-xs text-stone-400"><Icon name="sword" size={12} />{r.power}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/50 p-1">
      {items.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${value === k ? "bg-red-900/70 text-red-50" : "text-stone-400 hover:bg-stone-800"}`}>{l}</button>
      ))}
    </div>
  );
}

export function ResidentRow({ r, clan, onClick, right, now }: { r: Resident; clan?: Clan | null; onClick?: () => void; right?: React.ReactNode; now: number }) {
  const st = statusOf(r, now);
  return (
    <div onClick={onClick} className={`flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 ${onClick ? "cursor-pointer hover:border-stone-600" : ""}`}>
      <Avatar r={r} clan={clan} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className={`font-semibold ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</span>{r.char_id && !r.is_legend && <span className="rounded bg-sky-950 px-1 text-[9px] text-sky-300">anime</span>}{r.defender && <span title="Escalado na defesa" className="text-sky-400"><Icon name="shield" size={12} /></span>}
          <span className="text-xs text-stone-500">{Math.floor(r.age)} anos · {roleLabel(r)}</span>
          {st && <span className="rounded bg-stone-800 px-1.5 text-[10px] text-amber-300">{st}</span>}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1"><ClanTag clan={clan} kekkei={r.kekkei} /><Traits traits={r.traits} /></div>
      </div>
      {right ?? (
        <div className="w-16 text-right">
          <div className="flex items-center justify-end gap-1 text-xs tabular-nums" style={{ color: happyColor(r.happiness) }}><Icon name="heart" size={12} />{Math.round(r.happiness)}%</div>
          <div className="flex items-center justify-end gap-1 text-[10px] text-stone-500"><Icon name="sword" size={11} />{r.power}</div>
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-0 backdrop-blur-sm md:place-items-center md:p-4" onClick={onClose}>
      <div className="kv-pop max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-stone-700 bg-stone-950 p-4 md:max-w-xl md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg px-2 text-2xl leading-none text-stone-500 hover:text-stone-200">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
