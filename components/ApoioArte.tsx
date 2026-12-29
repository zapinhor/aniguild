"use client";
// Capas e cartão de visitas de quem apoia.
import { NomeCla } from "./NomeCla";
import type { CSSProperties, ReactNode } from "react";
import { FotoPerfil, folgaAura } from "./Cosmeticos";
import { Icon } from "./Icon";
import { NomeVila } from "./Selo";
import { Titulo, VillageCrest, flagColor } from "./VillageCrest";
import { FundoVivo } from "./Vivos";
import { Rosto } from "./ui";
import { INFOS, tempoDe, type Cartao, type Pessoa } from "@/lib/apoio";
import { COUNTRIES, KAGE_TITLES, fmt, roleLabel, type Clan, type Country, type Resident } from "@/lib/kv";
import { CATS, type Cos } from "@/lib/premios";

/* ---------- capas do cartão ---------- */
const ANEIS = [["朱", "#dc2626"], ["南", "#0f766e"], ["零", "#7c3aed"], ["青", "#1d4ed8"], ["玉", "#a21caf"], ["北", "#a16207"]] as const;
const comoMorador = (p: Pessoa) => p as unknown as Resident;
function Cara({ p, clans, className = "", style }: { p: Pessoa; clans: Clan[]; className?: string; style?: CSSProperties }) { return <span className={`block overflow-hidden bg-stone-800 ${className}`} style={style}><Rosto r={comoMorador(p)} clan={clans.find((c) => c.id === p.clan_id)} /></span>; }
export function Capa({ k, l, clans, fv }: { k: string; l: Pessoa[]; clans: Clan[]; fv?: string | null }) {
  if (!l.length) return null;
  const n = l.length, alt = "h-44 sm:h-52";
  // as pessoas dentro do fundo vivo escolhido (sem escolha, as cerejeiras)
  if (k === "cena") return <div data-capa={k} className={`relative isolate flex items-end justify-center gap-2 overflow-hidden px-3 pb-3 sm:gap-3 aspect-[16/7] min-h-44 w-full`}><FundoVivo k={fv ?? "cerejas"} puro /><span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3" style={{ background: "linear-gradient(transparent, #0c0a09b3)" }} />
    {l.map((p, i) => <span key={p.id} className="kv-cx-flutua block min-w-0 flex-1 text-center" style={{ maxWidth: n > 3 ? 84 : 112, marginBottom: Math.round((1 - Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2)) * 16), animationDelay: `${-i * 1.3}s` }}><Cara p={p} clans={clans} className="aspect-[4/5] w-full rounded-xl border-2 border-white/80 shadow-[0_8px_18px_#000a] [&_img]:!object-top" /><b className="mt-1 block truncate text-[11px] leading-tight text-white [text-shadow:0_0_4px_#000,0_1px_2px_#000]">{p.name}</b></span>)}</div>;
  // o manto passando atrás, e cada pessoa num anel da organização
  if (k === "akatsuki") return <div data-capa={k} className={`relative isolate flex items-center justify-center gap-2 overflow-hidden border-t-4 border-[#b9161b] bg-[#0b090f] px-3 sm:gap-4 ${alt}`}><span aria-hidden className="kv-nf-anda absolute -z-10" style={{ left: -300, right: 0, top: 0, bottom: -200, backgroundImage: `url(${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/arte/nomes/manto.svg)`, backgroundSize: "300px 200px", animationDuration: "24s", "--x": "300px", "--y": "-200px" } as CSSProperties} /><span aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(#0b090f33, #0b090f8c 60%, #0b090fcc)" }} />
    {l.map((p, i) => { const [kj, cor] = ANEIS[i % ANEIS.length]; return <span key={p.id} className="kv-cx-flutua block min-w-0 flex-1 text-center" style={{ maxWidth: n > 3 ? 88 : 112, animationDelay: `${-i * 1.2}s` }}><span className="relative mx-auto block aspect-square w-full"><Cara p={p} clans={clans} className="h-full w-full rounded-full border-4 shadow-[0_6px_16px_#000c]" style={{ borderColor: cor }} /><i aria-hidden translate="no" className="absolute -bottom-1.5 left-1/2 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full border-2 border-amber-300 text-sm font-bold not-italic leading-none text-white [text-shadow:0_1px_2px_#000]" style={{ background: cor }}>{kj}</i></span><b className="mt-2.5 block truncate text-[11px] leading-tight text-white [text-shadow:0_0_4px_#000,0_1px_2px_#000]">{p.name}</b></span>; })}</div>;
  if (k === "manga") {
    // quadros cortados na diagonal, como uma página de ação
    const w = 100 / n, inc = n > 3 ? 4 : 7;
    return <div data-capa={k} className={`relative overflow-hidden bg-stone-100 ${alt}`}>{l.map((p, i) => { const a = i * w, b = a + w, esq = i ? a + (i % 2 ? -inc : inc) / 2 : -2, esq2 = i ? a - (i % 2 ? -inc : inc) / 2 : -2, dir = i < n - 1 ? b + (i % 2 ? inc : -inc) / 2 : 102, dir2 = i < n - 1 ? b - (i % 2 ? inc : -inc) / 2 : 102;
      return <span key={p.id} className="absolute inset-0" style={{ clipPath: `polygon(${esq + 0.5}% 3%, ${dir - 0.5}% 3%, ${dir2 - 0.5}% 97%, ${esq2 + 0.5}% 97%)` }}><span className="absolute inset-y-0" style={{ left: `${Math.min(esq, esq2)}%`, width: `${Math.max(dir, dir2) - Math.min(esq, esq2)}%` }}><span className="kv-cx-zoom block h-full w-full" style={{ animationDelay: `${-i * 4}s` }}><Cara p={p} clans={clans} className="h-full w-full [&_img]:!object-top" /></span><span aria-hidden className="kv-cx-foco absolute inset-0" style={{ animationDelay: `${-i * 1.7}s`, background: "repeating-radial-gradient(circle at 50% 40%, transparent 0 46%, #0c0a0926 46.500% 47%, transparent 47.500% 49%)" }} /><b className="absolute inset-x-0 bottom-[6%] truncate px-3 text-center font-ninja text-xs text-white [text-shadow:0_0_4px_#000,0_1px_2px_#000]">{p.name}</b></span></span>; })}</div>;
  }
  if (k === "mural") return <div data-capa={k} className={`relative flex flex-wrap items-center justify-center gap-x-1 overflow-hidden px-3 ${alt}`} style={{ background: "radial-gradient(#a8743f 12%, transparent 13%) 0 0/9px 9px, radial-gradient(#7a4f27 10%, transparent 11%) 4px 5px/11px 11px, #92602f" }}>{l.map((p, i) => <span key={p.id} className="relative -mx-1 block bg-stone-50 p-1.5 pb-1 shadow-[0_5px_10px_#0009]" style={{ width: `min(${n > 3 ? 26 : 30}%, 128px)`, transform: `rotate(${[-6, 4, -3, 7, -5, 3][i]}deg) translateY(${[4, -6, 6, -3, 5, -5][i]}px)` }}><span className="kv-cx-pende block" style={{ animationDelay: `${-i * 1.1}s`, animationDuration: `${4.5 + i * 0.6}s` }}><span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-red-600 shadow-[inset_-2px_-2px_3px_#7f1d1d,0_2px_3px_#0008]" /><Cara p={p} clans={clans} className="aspect-square w-full" /><span className="mt-0.5 block truncate text-center text-[10px] font-semibold text-stone-800">{p.name}</span></span></span>)}</div>;
  if (k === "bingo") return <div data-capa={k} className={`relative flex items-stretch justify-center gap-1.5 overflow-hidden p-3 ${alt}`} style={{ background: "linear-gradient(90deg, #0c0a09 0 1%, #1c1917 1% 49%, #0c0a09 49% 51%, #1c1917 51% 99%, #0c0a09 99%)" }}>{l.map((p) => <span key={p.id} className="flex min-w-0 max-w-[150px] flex-1 flex-col border-2 border-double border-stone-700 bg-[#e9dcc0] p-1.5 text-stone-900"><span className="block min-h-0 w-full flex-1 overflow-hidden"><Cara p={p} clans={clans} className="kv-cx-zoom h-full w-full [filter:sepia(.55)_contrast(1.100)] [&_img]:!object-top" /></span><b className="mt-1 truncate text-center text-[11px] leading-tight">{p.name}</b><span className="truncate text-center text-[10px] font-bold text-red-800">poder {fmt(p.power)}</span></span>)}</div>;
  return <div data-capa={k} className={`relative flex items-center gap-2 overflow-hidden px-7 ${alt}`} style={{ background: "linear-gradient(#8a5a2b 0 5%, #f1dfb8 5% 95%, #8a5a2b 95%)" }}>
    {["left-0", "right-0"].map((s) => <span key={s} className={`absolute inset-y-0 ${s} w-5`} style={{ background: "linear-gradient(90deg, #4a2511, #b7793c 45%, #4a2511)" }} />)}
    <span aria-hidden className="absolute inset-x-6 inset-y-[12%] border-y border-[#b91c1c66]" />{l.map((p, i) => <span key={p.id} className="kv-cx-flutua relative min-w-0 flex-1 text-center" style={{ animationDelay: `${-i * 1.2}s` }}><Cara p={p} clans={clans} className="mx-auto aspect-square w-full max-w-[104px] rounded-full border-[3px] border-[#7f1d1d]" /><b className="mt-1 block truncate text-[11px] text-[#4a1d0c]">{p.name}</b></span>)}</div>;
}

/* ---------- cartão de visitas ---------- */
export const infoTexto = (k: string, v: number) => (k === "tempo" ? tempoDe(v) : k === "idade" ? (v < 1 ? "menos de 1 dia" : v === 1 ? "1 dia" : `${fmt(v)} dias`) : k === "aprovacao" || k === "felicidade" ? `${Math.round(v)}%` : fmt(v));
export function CartaoVisitas({ c, clans, vazio }: { c: Cartao; clans: Clan[]; vazio?: ReactNode }) {
  const d = c.data, cos: Cos = c.flag.cos ?? {}, r = d.r ? c.ranks?.[d.r] : null, cat = d.r ? CATS[d.r] : null, ninja = c.ninja, clan = ninja ? clans.find((x) => x.id === ninja.clan_id) : null, cor = flagColor(c.flag);
  const infos = (d.i ?? []).filter((k) => INFOS[k] && c.nums[k] !== undefined);
  return <article data-cartao={c.id} className="overflow-hidden rounded-2xl border-2 bg-stone-950 shadow-[0_10px_34px_#000a]" style={{ borderColor: cor }}>
    {d.cp && !!c.capa?.length && <Capa k={d.cp} l={c.capa} clans={clans} fv={cos.fv} />}
    <div className="relative isolate p-4"><FundoVivo k={cos.fv} />
      <div className="flex flex-wrap items-center gap-4">
        {c.photo ? <FotoPerfil src={c.photo} cos={{ bv: cos.bv, bo: cos.bo, au: cos.au, fo: cos.fo }} size={104} className={folgaAura(cos.au, "mx-1")} /> : <FotoPerfil src={c.avatar} cos={cos} size={104} className={folgaAura(cos.au, "mx-1")} vazio={vazio} />}
        <div className="min-w-0 flex-1 basis-56"><div className="flex items-center gap-2"><VillageCrest flag={c.flag} size={34} /><NomeVila name={c.name} cos={cos} quebra className={`${cos.au ? "text-lg" : "text-xl"} font-bold leading-tight`} style={{ color: cor }} /></div>
          <div className="mt-1 text-sm text-stone-200">{KAGE_TITLES[c.torre ?? 1] ?? "Vila"} · <span style={{ color: COUNTRIES[c.country as Country]?.color }}>{COUNTRIES[c.country as Country]?.name}</span>{c.alianca && <span className="text-sky-300"> · {c.alianca.name}</span>}</div>
          {c.kage && <div className="text-xs text-stone-400">Kage {c.kage}</div>}
          {!!d.t?.length && <div className="mt-2 flex flex-wrap gap-1.5" data-cartao-titulos>{d.t.map((t, i) => <Titulo key={i} p={t} />)}</div>}</div>
      </div>
      {(ninja || r) && <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {ninja && <div data-cartao-ninja className="flex items-center gap-3 rounded-xl border border-stone-700 bg-stone-950/75 p-2"><Cara p={ninja} clans={clans} className="h-16 w-16 shrink-0 rounded-lg" /><div className="min-w-0 text-xs text-stone-300"><b className="block truncate text-sm text-stone-50">{ninja.name}</b>{roleLabel(comoMorador(ninja))}{clan && <span style={{ color: clan.color }}> · <NomeCla c={clan} /></span>}<b className="block text-orange-300">poder {fmt(ninja.power)}</b></div></div>}
        {r && cat && <div data-cartao-ranking className="flex items-center gap-3 rounded-xl border bg-stone-950/75 p-2" style={{ borderColor: `${cat.cor}88` }}><span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg font-ninja text-2xl" style={{ color: cat.cor, background: `${cat.cor}1f` }}>{r[0]}º</span><div className="min-w-0 text-xs text-stone-300"><b className="block truncate text-sm text-stone-50">{cat.nome}</b>entre {r[1]} vila{r[1] > 1 ? "s" : ""}</div></div>}
      </div>}
      {!!infos.length && <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" data-cartao-infos>{infos.map((k) => <div key={k} className="min-w-0 rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5"><dt className="flex items-center gap-1 truncate text-[10px] text-stone-400"><Icon name={INFOS[k][1]} size={11} className="shrink-0" />{INFOS[k][0]}</dt><dd className="truncate text-sm font-bold tabular-nums">{infoTexto(k, c.nums[k])}</dd></div>)}</dl>}
    </div></article>;
}
