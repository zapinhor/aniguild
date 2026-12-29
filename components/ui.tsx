"use client";
import { Icon } from "./Icon";
import { KageFace } from "./KageFace";
import { NinjaFace } from "./NinjaFace";
import { Crest } from "./Crest";
import { MoodFace } from "./Mood";
import type { Emotion } from "@/lib/mood";
import { useEffect, useRef, useState } from "react";
import { useFinder } from "./Finder";
import { useGame } from "./Game";
import { NomeCla } from "./NomeCla";
import type { Olho } from "@/lib/olho";
import { OlhoTag } from "./Olho";
import { FRAG_COR } from "@/lib/guerra";
import { workLevel } from "@/lib/work";
import { favoritos, useFoto, useTemFoto, verFoto, type Rostinho } from "@/lib/fotos";
import { ATTRS, ATTR_COLOR, ATTR_SHORT, JOB_LABEL, TIERS, TRAIT, fmt, happyColor, roleLabel, statusOf, until, type Clan, type GameState, type KageLook, type Resident, rushCost } from "@/lib/kv";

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

export function ClanTag({ clan, kekkei: k1, kekkei2: k2, olho, id }: { clan?: Clan | null; kekkei?: string | null; kekkei2?: string | null; olho?: Olho | null; id?: number }) {
  // o Sharingan e o Rinnegan de quem tem nível aparecem na etiqueta do olho
  const doOlho = (k?: string | null) => !!olho && (k === "Sharingan" || k === "Rinnegan"), kekkei = doOlho(k1) ? null : k1, kekkei2 = doOlho(k2) ? null : k2;
  if (!clan && !kekkei && !olho) return <span className="text-[11px] text-stone-600">sem clã</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[11px]">
      {clan && <NomeCla c={clan} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold hover:underline" style={{ background: clan.color + "22", color: clan.color }}><Crest clan={clan} size={13} />{clan.name}</NomeCla>}
      {kekkei && <span className={`rounded px-1.5 py-0.5 ${clan?.custom ? "bg-fuchsia-900/50 text-fuchsia-200" : "bg-amber-900/40 text-amber-200"}`}>✦ {kekkei}</span>}
      {kekkei2 && <span title="Segunda habilidade herdada" className="rounded bg-sky-900/40 px-1.5 py-0.5 text-sky-200">✦ {kekkei2}</span>}
      <OlhoTag o={olho} id={id} />
    </span>
  );
}

// etiqueta do personagem do anime: "anime", ou o nível dele quando é elite, Kage ou deus
export function TierTag({ r }: { r: { char_id?: number | null; is_legend?: boolean; tier?: number } }) {
  const t = TIERS[r.tier ?? 0];
  if (t) return <span className="rounded px-1 text-[9px] font-bold uppercase tracking-wide" style={{ background: t.color + "26", color: t.color }}>{t.label}</span>;
  return r.char_id && !r.is_legend ? <span className="rounded bg-sky-950 px-1 text-[9px] text-sky-300">anime</span> : null;
}

// a vocação do personagem do anime: rende 50% a mais nela (ninja de vocação luta 10% melhor)
export function SpecTag({ r }: { r: { spec?: string | null } }) {
  if (!r.spec) return null;
  return <span title={r.spec === "ninja" ? "Especialista: luta 10% melhor" : r.spec === "professor" ? "Especialista: +20 de ensino" : "Especialista: rende 50% a mais neste trabalho"} className="inline-flex items-center gap-0.5 rounded bg-amber-900/40 px-1 text-[9px] font-semibold text-amber-200">★ {r.spec === "ninja" ? "Ninja nato" : r.spec === "medico_ninja" ? "Ninja médico" : JOB_LABEL[r.spec] ?? r.spec}</span>;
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
            <Bar value={r[a]} max={Math.max(100, r[a])} color={ATTR_COLOR[a]} />
          </div>
        )
      ))}
    </div>
  );
}

/** Só o rosto, do tamanho de quem chama: foto escolhida pelo jogador, aparência do Kage, foto do anime ou desenho. */
export function Rosto({ r, clan, country }: { r: Rostinho; clan?: Clan | null; country?: string }) {
  const { state } = useGame(), foto = useFoto(r.id);
  return foto ? <img data-foto src={foto} alt="" className="h-full w-full object-cover" />
    : r.look ? <KageFace look={r.look} />
    : r.image ? <img src={r.image} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: "50% 18%" }} />
    : r.id !== undefined ? <NinjaFace p={{ id: r.id, sex: r.sex, age: r.age, clan: clan?.name, kekkei: r.kekkei, olho: r.olho?.s, iris: r.dote?.s && clan?.id === r.dote.c && clan.poder?.t === "olho" ? clan.poder.e.i : undefined, role: r.role, rank: r.rank, is_kage: r.is_kage, country: country ?? state?.village.country }} /> : null;
}
/** Coração dos favoritos, no canto do retrato. */
export const Coracao = ({ size = 14, className = "" }: { size?: number; className?: string }) => <svg data-fav viewBox="0 0 24 24" width={size} height={size} className={className} role="img" aria-label="Favorito"><path d="M12 21s-9-5.6-9-12.2A5.1 5.1 0 0112 5.6a5.1 5.1 0 019 3.2C21 15.4 12 21 12 21z" fill="#fb7185" stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" /></svg>;

export function Avatar({ r, clan, size = 40, country }: { r: Rostinho; clan?: Clan | null; size?: number; country?: string }) {
  const { state } = useGame(), foto = useTemFoto(r.id), fav = r.id !== undefined && favoritos(state).has(r.id);
  const c = clan?.color ?? "#78716c";
  const tier = r.tier ?? 0;
  // tocar no retrato abre a foto grande, menos quando ele já faz parte de um botão (escolher alguém, abrir a ficha)
  const abre = (e: React.MouseEvent<HTMLElement>) => { if (e.currentTarget.closest("button,a,label,summary,[data-clica]")) return; e.stopPropagation(); verFoto({ r, clan, country }); };
  return (
    <div title={TIERS[tier]?.label} onClick={abre} className={`kv-retrato relative grid shrink-0 place-items-center rounded-full font-black text-stone-950 ${tier >= 3 ? `kv-tier kv-tier-${tier}` : r.is_legend ? "ring-2 ring-amber-400" : ""} ${fav ? "kv-fav" : ""}`}
      style={{ width: size, height: size, background: `radial-gradient(circle at 30% 30%, ${c}, ${c}88)`, fontSize: size * 0.42 }}>
      {foto || r.look || r.image || r.id !== undefined ? <span className="absolute inset-0 overflow-hidden rounded-full"><Rosto r={r} clan={clan} country={country} /></span> : r.name[0]}
      {r.is_kage && (foto || (r.look ? r.look.chapeu === "sem" : r.image || r.id === undefined)) && <span className="absolute -top-1.5 -right-1.5 text-amber-400"><Icon name="crown" size={14} /></span>}
      {r.is_legend && !r.is_kage && tier < 5 && <span className="absolute -top-1.5 -right-1.5 text-amber-300"><Icon name="lendario" size={13} /></span>}
      {tier === 5 && <span className="kv-god-mark absolute -top-2 left-1/2 -translate-x-1/2" style={{ fontSize: Math.max(9, size * 0.24) }}>神</span>}
      {fav && <Coracao size={Math.min(24, Math.max(13, Math.round(size * 0.36)))} className="absolute -left-1 -top-1" />}
      <span className={`absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full text-[9px] ${r.sex === "M" ? "bg-sky-900 text-sky-200" : "bg-pink-900 text-pink-200"}`}>{r.sex === "M" ? "♂" : "♀"}</span>
    </div>
  );
}

/** Retrato que é um botão só dele: abre a foto grande. Para a ficha, os cartões e o Kage. */
export function RetratoGrande({ ficha, ...p }: { r: Rostinho; clan?: Clan | null; size?: number; country?: string; ficha?: () => void }) {
  return <button type="button" data-ver-foto aria-label={`Ver a foto de ${p.r.name} maior`} title="Ver a foto maior" onClick={() => verFoto({ r: p.r, clan: p.clan, country: p.country, ficha })} className="shrink-0 cursor-zoom-in rounded-full transition hover:brightness-110"><Avatar {...p} /></button>;
}

// Itens: ícone de bolsa com cor por tipo
const ITEM_COLOR: Record<string, string> = { regional: "#38bdf8", produzido: "#f97316", raro: "#e879f9", basico: "#a8a29e", terra: "#2dd4bf" };
const itemCor = (d?: { kind: string; t?: number }) => (d?.kind === "fragmento" ? FRAG_COR[d.t ?? 1] : ITEM_COLOR[d?.kind ?? "basico"] ?? ITEM_COLOR.basico);
const itemIcon = (d?: { kind: string }) => (d?.kind === "fragmento" ? "shuriken" : "bag");
export function Item({ k, q, need, s, bare }: { k: string; q?: number; need?: number; s: GameState; bare?: boolean }) {
  if (bare) { const d = s.defs.items[k]; const c = k in RES ? RES[k as keyof typeof RES].color : itemCor(d);
    return <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap"><span className="shrink-0" style={{ color: c }}><Icon name={k in RES ? k : itemIcon(d)} size={14} /></span><span className="truncate text-xs">{k === "ryo" ? "Ryō" : d?.name ?? k}</span></span>; }
  if (k in RES) return <Res k={k as keyof typeof RES} v={q ?? 0} need={need} />;
  if (k === "scrolls") return <span title="Pergaminho de convocação" className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums text-orange-300"><Icon name="convocar" size={14} />{fmt(q ?? 0)} pergaminho{(q ?? 0) === 1 ? "" : "s"}</span>;
  const d = s.defs.items[k];
  const have = s.village.items?.[k] ?? 0;
  const short = need !== undefined && have < need;
  return (
    <span title={d?.name ?? k} className={`inline-flex items-center gap-1 whitespace-nowrap tabular-nums ${short ? "text-red-400" : ""}`}>
      <span style={{ color: itemCor(d) }}><Icon name={itemIcon(d)} size={14} /></span>
      <span className="text-xs text-stone-400">{d?.name ?? k}</span> {fmt(need ?? q ?? have)}
    </span>
  );
}

// Seletor de ninjas usado em missões, expedições, ataques, eventos e no Exame
export function NinjaPicker({ s, now, value, onChange, max, minAge = 12, filter, note, anytime, top = "power", noTeams, civis, dentro }: {
  noTeams?: boolean; civis?: boolean; dentro?: number[];   // civis: escolhe trabalhadores; dentro: quem já está no posto continua podendo ser marcado
  s: GameState; now: number; value: number[]; onChange: (ids: number[]) => void; max: number; minAge?: number;
  filter?: (r: Resident) => boolean; note?: (r: Resident) => string | null; anytime?: boolean; top?: "power" | "charisma" | "furtivo";
}) {
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null, [all, setAll] = useState(false);
  const nota = (r: Resident) => (civis ? workLevel(r, "extracao") * 1000 + r.def : top === "furtivo" ? r.speed + r.intel + r.charisma : r[top]);
  const ninjas = s.residents.filter((r) => r.status === "morador" && (civis ? r.role === "civil" && !r.is_kage : r.role === "ninja" && r.rank >= 0) && r.age >= minAge && (!filter || filter(r))).sort((a, b) => nota(b) - nota(a) || b.power - a.power);
  const t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  const free = (r: Resident) => anytime || !!dentro?.includes(r.id) || !r.medic && !r.land && t(r.busy_until) < now && t(r.injured_until) < now && t(r.rest_until) < now;
  const why = (r: Resident) => r.medic ? "de plantão no hospital" : r.land ? "em terra rara" : t(r.busy_until) > now ? "fora da vila" : t(r.injured_until) > now ? "ferido" : `descansando ${until(r.rest_until!, now)}`;
  const ready = ninjas.filter(free), off = ninjas.length - ready.length, f = useFinder(all ? ninjas : ready, s.clans, civis ? "Mais experientes primeiro" : top === "charisma" ? "Mais carisma primeiro" : top === "furtivo" ? "Melhores espiões primeiro" : "Mais fortes primeiro", true), chosen = ninjas.filter((r) => value.includes(r.id));
  if (!ninjas.length && civis) return <p className="text-sm text-stone-500">Nenhum civil adulto na vila.</p>;
  if (!ninjas.length) return <p className="text-sm text-stone-500">Nenhum ninja disponível{minAge > 12 ? ` com ${minAge} anos ou mais` : ""}. Forme estudantes na aba Academia.</p>;
  const teams = max >= 4 && !noTeams && !civis ? (s.teams ?? []).map((tm) => ({ tm, ids: [tm.leader_id, ...tm.member_ids] })).filter(({ ids }) => ids.every((id) => { const r = ninjas.find((x) => x.id === id); return r && free(r); })) : [];
  return (
    <div className="space-y-1.5">
      {teams.length > 0 && <div className="flex flex-wrap items-center gap-1.5 text-xs"><span className="text-stone-500">Equipe completa (+15%):</span>
        {teams.map(({ tm, ids }) => { const on = ids.length === value.length && ids.every((i) => value.includes(i)); return <button key={tm.id} onClick={() => onChange(on ? [] : ids)} className={`chip ${on ? "chip-on" : ""}`}>{tm.name}</button>; })}</div>}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-stone-500">{chosen.length ? `Escolhidos (${chosen.length}${max < 50 ? ` de ${max}` : ""}):` : max < 50 ? `Escolha até ${max}` : "Ninguém escolhido"}</span>
        {chosen.slice(0, 10).map((r) => <button key={r.id} title="Tirar da equipe" onClick={() => onChange(value.filter((x) => x !== r.id))} className="chip chip-on">{r.name} ✕</button>)}
        {chosen.length > 10 && <span className="text-stone-500">e mais {chosen.length - 10}</span>}
        {off > 0 && <label className="ml-auto flex items-center gap-1.5 text-stone-400"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="accent-red-600" />ver indisponíveis ({off})</label>}</div>
      {ninjas.length > 6 && f.bar}
      <div className="max-h-72 space-y-1 overflow-y-auto overscroll-contain pr-1">
      {f.shown.map((r) => {
        const on = value.includes(r.id) && free(r); const ok = free(r);
        const extra = note?.(r);
        return (
          <button key={r.id} data-ninja={r.id} disabled={!ok} onClick={() => onChange(on ? value.filter((x) => x !== r.id) : max === 1 ? [r.id] : value.length < max ? [...value, r.id] : value)}
            className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-sm ${on ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-40`}>
            <Avatar r={r} clan={clan(r.clan_id)} size={30} />
            <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.name}</div>
              <div className="text-[11px] text-stone-500">{roleLabel(r)} · {Math.floor(r.age)}a{!ok ? " · " + why(r) : ""}{extra ? " · " + extra : ""}</div></div>
            {top === "furtivo" ? <span className="grid shrink-0 grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">{(["speed", "charisma", "intel"] as const).map((a) => <span key={a}><span className="block text-[9px] leading-none text-stone-500">{ATTR_SHORT[a]}</span><b style={{ color: ATTR_COLOR[a] }}>{r[a]}</b></span>)}</span>
              : civis ? <span className="shrink-0 text-xs text-stone-400">nível {workLevel(r, "extracao")}</span> : <span className="flex items-center gap-1 text-xs text-stone-400"><Icon name="sword" size={12} />{r.power}</span>}
          </button>
        );
      })}{f.more}</div>
    </div>
  );
}

// Terminar na hora gastando pergaminhos
export function RushButton({ end, now, scrolls, label = "Terminar agora", onClick }: { end: string; now: number; scrolls: number; label?: string; onClick: () => void }) {
  const n = rushCost(end, now);
  return <button className="btn-scroll" disabled={scrolls < n} title={scrolls < n ? `Você tem ${scrolls} pergaminho(s)` : "Usa pergaminhos de convocação"} onClick={(e) => { e.stopPropagation(); onClick(); }}><Icon name="convocar" size={14} />{label} · {n}</button>;
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  // no celular as abas rolam de lado: a escolhida fica sempre à vista
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { const c = caixa.current, b = c?.querySelector<HTMLElement>("[data-aba-on]"); if (c && b && (b.offsetLeft < c.scrollLeft || b.offsetLeft + b.offsetWidth > c.scrollLeft + c.clientWidth)) c.scrollLeft = b.offsetLeft - 16; }, [value, items.length]);
  return (
    <div ref={caixa} className="relative mb-4 flex gap-1 overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/50 p-1">
      {items.map(([k, l]) => (
        <button key={k} data-aba-on={value === k || undefined} onClick={() => onChange(k)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${value === k ? "bg-red-900/70 text-red-50" : "text-stone-400 hover:bg-stone-800"}`}>{l}</button>
      ))}
    </div>
  );
}

export function ResidentRow({ r, clan, onClick, right, now, emotion, thought, extra }: { extra?: React.ReactNode; r: Resident; clan?: Clan | null; onClick?: () => void; right?: React.ReactNode; now: number; emotion?: Emotion; thought?: string }) {
  const st = statusOf(r, now);
  return (
    <div onClick={onClick} data-clica={onClick ? "" : undefined} className={`flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 ${r.tier === 5 ? "kv-god-card" : ""} ${onClick ? "cursor-pointer hover:border-stone-600" : ""}`}>
      <Avatar r={r} clan={clan} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className={`font-semibold ${r.is_legend ? "text-amber-300" : ""}`}>{r.name}</span><TierTag r={r} /><SpecTag r={r} />{r.defender && <span title="Escalado na defesa" className="text-sky-400"><Icon name="shield" size={12} /></span>}
          <span className="text-xs text-stone-500">{Math.floor(r.age)} anos · {roleLabel(r)}</span>
          {st && <span className="rounded bg-stone-800 px-1.5 text-[10px] text-amber-300">{st}</span>}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1"><ClanTag clan={clan} kekkei={r.kekkei} olho={r.olho} id={r.id} /><Traits traits={r.traits} /></div>
        {thought && emotion && <div className="mt-1 flex items-start gap-1.5 text-xs"><MoodFace e={emotion} size={18} /><span><b style={{ color: emotion.color }}>{emotion.label}</b> <i className="text-stone-400">“{thought}”</i></span></div>}
        {extra}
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

export function Modal({ open, onClose, children, title, wide }: { wide?: boolean; open: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-0 backdrop-blur-sm md:place-items-center md:p-4" onClick={onClose}>
      <div className={`kv-pop max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-stone-700 bg-stone-950 p-4 md:rounded-2xl ${wide ? "md:max-w-4xl" : "md:max-w-xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg px-2 text-2xl leading-none text-stone-500 hover:text-stone-200">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
