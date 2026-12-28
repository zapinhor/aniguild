"use client";
// Casa de leilões: lances ao vivo, lotes da casa e dos jogadores, e o direito de caçar uma besta com cauda.
import { LOC } from "@/lib/idioma";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { BeastArt } from "@/components/Beast";
import { useServerClock } from "@/lib/useServerClock";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Attrs, Avatar, ClanTag, Modal, NinjaPicker, SpecTag, TierTag, Traits } from "@/components/ui";
import { RelicIcon, TierBadge } from "@/components/RelicIcon";
import { Vender } from "@/components/Vender";
import { KIND, TIER, fxText, relicDef } from "@/lib/relics";
import { VillageCrest, flagColor } from "@/components/VillageCrest";
import { COUNTRIES, ago, fmt, rankName, until, type Flag, type Resident } from "@/lib/kv";
import { sfx } from "@/lib/sfx";
import { fotoUrl } from "@/lib/passe";

type Card = Resident & { mate: string | null };
type Lot = { id: number; kind: "item" | "convocacao" | "besta" | "reliquia" | "personagem"; who?: Card | null; item: string | null; qty: number; tails: number | null; title: string; min: number; bid: number | null; bids: number; ends_at: string; seller: string | null; own: boolean | null; leader: string | null; winning: boolean | null; joined: boolean; by?: string | null; from?: string | null; last: { v: string; w?: string; a: number; at: string }[] };
type Face = { id: string; name: string; kage: string; country: string; flag: Flag; avatar: string | null; k: { id: number; name: string; sex: "M" | "F"; image: string | null; look: Resident["look"]; clan_id: number | null; age: number } | null };
type House = { faces?: Record<string, Face>; now: string; me: string; torre: number; ryo: number; beast: boolean; lots: Lot[]; rights: { id: number; tails: number; beast: string; until: string; power: number }[]; next: { at: string; k: string }[];
  done: { title: string; bid: number; winner: string | null; by?: string | null; mine: boolean; at: string; result: { win?: boolean; refund?: boolean; expired?: boolean } | null }[] };
type Hunt = { win?: boolean; refund?: boolean; beast?: string; chance?: number };
const TIPO: Record<string, string> = { raro: "Item raro ou relíquia", pergaminhos: "Pergaminhos", besta: "Direito de caçar uma besta com cauda" };
const DIA = new Intl.DateTimeFormat(LOC, { weekday: "short", hour: "2-digit", minute: "2-digit" });

// a foto de quem deu o lance: o avatar do perfil ou, sem ele, o rosto do Kage, com a borda na cor da vila
function Rosto({ f, size }: { f: Face; size: number }) {
  const cor = flagColor(f.flag);
  return <span className="relative shrink-0 rounded-full" style={{ boxShadow: `0 0 0 2px ${cor}`, width: size, height: size }}>
    {f.avatar ? <img src={fotoUrl(f.avatar)!} alt="" className="h-full w-full rounded-full object-cover object-top" /> : f.k ? <Avatar r={{ ...f.k, is_kage: true, role: "ninja", rank: 2 }} size={size} country={f.country} /> : <VillageCrest flag={f.flag} size={size} />}
    {(f.avatar || f.k) && size > 24 && <span className="absolute -bottom-1 -left-1.5"><VillageCrest flag={f.flag} size={Math.round(size * 0.46)} /></span>}</span>;
}
function Quem({ f, name, children, me }: { f?: Face; name: string; children?: React.ReactNode; me?: boolean }) {
  if (!f) return <div className="text-xs text-stone-400">{name} {children}</div>;
  const cor = flagColor(f.flag);
  return <div data-lance className="flex items-center gap-2.5 rounded-lg border p-1.5" style={{ borderColor: cor + "88", background: `linear-gradient(90deg, ${cor}30, transparent)` }}><Rosto f={f} size={36} />
    <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-sm" style={{ color: cor }}>{f.name}{me ? " (você)" : ""}</b><span className="block truncate text-[11px] text-stone-400">Kage {f.kage} · {COUNTRIES[f.country as keyof typeof COUNTRIES]?.name ?? ""}</span></span>{children}</div>;
}

export default function Leilao() {
  const { state, act } = useGame(), s = state!, now = useNow();
  const { data, reload } = useRpc<House>("kv_auction_house", undefined, 4000), relogio = useServerClock(data?.now, now);
  const [hunt, setHunt] = useState<House["rights"][number] | null>(null), [sell, setSell] = useState(false);
  // som quando alguém cobre o seu lance com a tela aberta
  const win = useRef<Set<number>>(new Set());
  useEffect(() => { if (!data) return; const cur = new Set(data.lots.filter((l) => l.winning).map((l) => l.id)); if ([...win.current].some((id) => !cur.has(id) && data.lots.some((l) => l.id === id))) sfx.avMercado(); win.current = cur; }, [data]);
  if (!data) return <p className="text-stone-500">Abrindo a casa de leilões…</p>;
  const t = relogio, master = !!s.village.master;
  return (
    <div className="space-y-5">
      <div><h1 className="h1">Casa de leilões</h1>
        <p className="sub !mb-0">Lances ao vivo entre as vilas. Seu ryō fica guardado enquanto você estiver na frente e volta na hora se alguém cobrir. Lance nos 2 minutos finais estica o leilão, para todos poderem responder.</p></div>
      {master && <p className="panel text-sm text-amber-300">A vila mestre só assiste: com ryō infinito, ninguém conseguiria disputar com ela.</p>}
      {data.torre < 2 && <p className="panel text-sm text-amber-300">Para dar lances, sua vila precisa da Torre do Kage nível 2.</p>}
      {data.rights.map((r) => <div key={r.id} className="panel flex flex-wrap items-center gap-3 border-amber-600 bg-amber-950/30"><Icon name="besta" size={28} className="text-amber-300" /><div className="min-w-0 flex-1 basis-52"><b>O direito de caçar {r.beast} é seu!</b><p className="text-xs text-stone-300">Mande de 2 a 4 ninjas. A caçada só pode ser feita uma vez. Prazo: {until(r.until, t)}.</p></div><button className="btn" onClick={() => setHunt(r)}>Montar a caçada</button></div>)}
      <section><div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-bold">Lotes abertos ({data.lots.length})</h2>{!master && <button className="btn-ghost btn-sm" disabled={data.torre < 2} onClick={() => setSell(true)}>Pôr um lote em leilão</button>}</div>
        {!data.lots.length && <p className="panel text-sm text-stone-500">Nenhum lote aberto agora. Veja abaixo quando abre o próximo.</p>}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.lots.map((l) => <Lote key={l.id} l={l} d={data} now={t} master={master} reload={reload} />)}</div></section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel"><h2 className="mb-2 font-bold">Próximos lotes da casa</h2><div className="space-y-1.5 text-sm">{data.next.slice(0, 5).map((x) => <div key={x.at} className="flex justify-between gap-2"><span className={x.k === "besta" ? "font-bold text-amber-200" : ""}>{TIPO[x.k]}</span><span className="shrink-0 text-xs text-stone-400">{DIA.format(new Date(x.at))}</span></div>)}</div><p className="mt-2 text-xs text-stone-500">Todo sábado a casa leiloa o direito de caçar uma besta com cauda sem concorrência.</p></section>
        <section className="panel"><h2 className="mb-2 font-bold">Últimos arremates</h2>{!data.done.length ? <p className="text-sm text-stone-500">Nenhum ainda.</p> : <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1 text-sm">{data.done.map((x, i) => <div key={i} className="flex items-center gap-2.5 py-0.5">{x.by && data.faces?.[x.by] && <Rosto f={data.faces[x.by]} size={28} />}<span className="min-w-0"><b>{x.title}</b> · {fmt(x.bid)} ryō<span className="block text-xs text-stone-500">{x.mine ? <b className="text-emerald-300">sua vila</b> : x.by && data.faces?.[x.by] ? <b style={{ color: flagColor(data.faces[x.by].flag) }}>{x.winner}</b> : x.winner ?? "vila extinta"} · {ago(x.at, now)}{x.result?.win === true ? " · besta selada" : x.result?.win === false ? " · a besta escapou" : ""}</span></span></div>)}</div>}</section>
      </div>
      {sell && <Vender onClose={() => setSell(false)} done={() => { setSell(false); reload(); }} />}
      {hunt && <Cacada r={hunt} beast={data.beast} onClose={() => { setHunt(null); reload(); }} act={act} />}
    </div>
  );
}

function Lote({ l, d, now, master, reload }: { l: Lot; d: House; now: number; master: boolean; reload: () => void }) {
  const { act, state } = useGame(), s = state!, rd = l.kind === "reliquia" ? relicDef(s, l.item) : undefined, w = l.who, clan = w ? s.clans.find((c) => c.id === w.clan_id) ?? null : null, [see, setSee] = useState(false), [v, setV] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const left = new Date(l.ends_at).getTime() - now, val = Math.max(v ?? l.min, 0), hot = left < 600000, need = l.winning ? val - (l.bid ?? 0) : val;
  return (
    <div className={`flex flex-col gap-2 rounded-xl border p-3 ${l.kind === "besta" ? "border-amber-600 bg-gradient-to-br from-amber-950/60 to-stone-950" : l.winning ? "border-emerald-700 bg-emerald-950/20" : "border-stone-800 bg-stone-900/50"}`}>
      <div className="flex items-start gap-3">{l.kind === "besta" ? <BeastArt b={{ tails: l.tails!, name: l.title, color: "#f59e0b" }} className="h-20 w-14 shrink-0" /> : rd ? <RelicIcon code={l.item!} d={rd} size={52} /> : w ? <button onClick={() => setSee(true)} aria-label={`Ver ${w.name}`}><Avatar r={w} clan={clan} size={52} /></button> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-stone-800 text-amber-300"><Icon name={l.kind === "convocacao" ? "convocar" : "bag"} size={26} /></span>}
        <div className="min-w-0 flex-1"><b className="block leading-tight">{l.title}</b><span className="text-xs text-stone-500">{l.own ? "seu lote" : l.seller ? <>de <b style={{ color: l.from && d.faces?.[l.from] ? flagColor(d.faces[l.from].flag) : undefined }}>{l.seller}</b></> : "da casa de leilões"}</span>{rd && <span className="mt-1 flex flex-wrap items-center gap-1 text-xs"><TierBadge d={rd} /><span className="text-stone-500">{KIND[rd.kind].l}</span></span>}{w && <span className="mt-1 flex flex-wrap items-center gap-1"><TierTag r={w} /><ClanTag clan={clan} kekkei={w.kekkei} olho={w.olho} id={w.id} /></span>}</div>
        <span className={`flex shrink-0 items-center gap-1 text-xs ${hot ? "kv-pulse font-bold text-red-300" : "text-amber-300"}`}><Icon name="clock" size={13} />{left > 0 ? until(l.ends_at, now) : "fechando…"}</span></div>
      {rd && <p className="text-xs text-stone-300"><b style={{ color: TIER[rd.tier].c }}>{fxText(rd).join(" · ")}</b>{rd.mv ? <span className="block text-stone-500">Golpe: {rd.mv[0].replace(/: .*/, "")}</span> : null}</p>}
      {w && <button onClick={() => setSee(true)} className="flex items-center justify-between rounded-lg border border-stone-800 px-2 py-1 text-left text-xs text-stone-300 hover:border-stone-600"><span>{w.role === "ninja" ? rankName(w.rank) : "Civil"} · {Math.floor(w.age)} anos · poder <b>{w.power}</b></span><span className="text-orange-300">ver ficha</span></button>}
      {w && see && <Modal open onClose={() => setSee(false)} title={w.name}><div className="space-y-3 text-sm"><div className="flex items-center gap-3"><Avatar r={w} clan={clan} size={72} /><div className="space-y-1"><div className="flex flex-wrap gap-1"><TierTag r={w} /><ClanTag clan={clan} kekkei={w.kekkei} kekkei2={w.kekkei2} olho={w.olho} id={w.id} /></div><div className="text-xs text-stone-400">{w.role === "ninja" ? rankName(w.rank) : "Civil"} · {Math.floor(w.age)} anos · poder {w.power}</div><div className="flex flex-wrap gap-1"><SpecTag r={w} /><Traits traits={w.traits} /></div></div></div><Attrs r={w} />{w.mate && <p className="text-xs text-amber-200">Casamento atual: {w.mate}. Ele termina se a pessoa mudar de vila.</p>}<p className="text-xs text-stone-500">Quem vencer precisa ter uma vaga nas casas. A pessoa se muda assim que o leilão fecha.</p></div></Modal>}
      <div className="rounded-lg bg-stone-950/70 p-2 text-sm"><div className="flex items-baseline justify-between"><span className="text-xs text-stone-400">{l.bid === null ? "Lance inicial" : `Lance atual · ${l.bids}`}</span><b className="text-lg tabular-nums text-amber-200">{fmt(l.bid ?? l.min)}</b></div>
        {l.leader && <div className="mt-1"><Quem f={l.by ? d.faces?.[l.by] : undefined} name={l.leader} me={!!l.winning}><span className={`shrink-0 text-right text-[11px] font-bold ${l.winning ? "text-emerald-300" : l.joined ? "text-red-300" : "text-stone-300"}`}>{l.joined && !l.winning ? "cobriu seu lance" : "na frente"}</span></Quem></div>}
        {l.last.length > 1 && <div className="mt-1 space-y-0.5 border-t border-stone-800 pt-1 text-[11px] text-stone-500">{l.last.slice(1, 4).map((b, i) => <div key={i} className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5">{b.w && d.faces?.[b.w] && <><Rosto f={d.faces[b.w]} size={18} /><b className="truncate pl-0.5" style={{ color: flagColor(d.faces[b.w].flag) }}>{b.v}</b></>}{!(b.w && d.faces?.[b.w]) && <span className="truncate">{b.v}</span>}<span className="shrink-0">{ago(b.at, now)}</span></span><span className="tabular-nums">{fmt(b.a)}</span></div>)}</div>}</div>
      {l.own ? <button className="btn-ghost btn-sm mt-auto" disabled={l.bid !== null || busy} onClick={async () => { setBusy(true); await act("kv_auction_cancel", { p_id: l.id }, l.kind === "personagem" ? "Lote retirado. A pessoa voltou à rotina." : "Lote retirado. Tudo voltou para a vila."); setBusy(false); reload(); }}>{l.bid !== null ? "Já tem lance" : "Retirar o lote"}</button>
        : !master && <div className="mt-auto space-y-1.5"><div className="flex gap-1.5">{[0, 0.1, 0.25].map((p) => { const x = Math.ceil(l.min * (1 + p)); return <button key={p} className={`chip flex-1 justify-center !px-1 text-xs ${val === x ? "chip-on" : ""}`} onClick={() => setV(p ? x : null)}>{fmt(x)}</button>; })}</div>
          <div className="flex gap-1.5"><input type="number" aria-label={`Seu lance em ${l.title}`} min={l.min} value={val || ""} onChange={(e) => setV(Math.floor(+e.target.value) || 0)} className="input min-w-0 flex-1 !py-1.5 text-sm" />
            <button className="btn btn-sm" disabled={busy || left <= 0 || val < l.min || need > d.ryo || d.torre < 2 || (l.kind === "besta" && d.beast)} onClick={async () => { setBusy(true); const r = await act("kv_auction_bid", { p_id: l.id, p_amount: val }, `Lance de ${fmt(val)} ryō registrado!`); setBusy(false); if (r !== null) setV(null); reload(); }}>{need > d.ryo ? "Falta ryō" : l.winning ? "Aumentar" : "Dar lance"}</button></div>
          {l.kind === "besta" && d.beast ? <p className="text-[11px] text-stone-500">Sua vila já guarda uma besta.</p> : val < l.min ? <p className="text-[11px] text-red-300">O próximo lance é de {fmt(l.min)} ou mais.</p> : null}</div>}
    </div>
  );
}

function Cacada({ r, beast, onClose, act }: { r: House["rights"][number]; beast: boolean; onClose: () => void; act: ReturnType<typeof useGame>["act"] }) {
  const { state } = useGame(), s = state!, now = useNow(), [team, setTeam] = useState<number[]>([]), [res, setRes] = useState<Hunt | null>(null), [busy, setBusy] = useState(false);
  const gear = 1 + Math.min(0.3, (s.village.items?.armas ?? 0) * 0.005), pw = s.residents.filter((x) => team.includes(x.id)).reduce((a, x) => a + x.power, 0) * gear, ch = Math.min(0.9, Math.max(0.1, 1 / (1 + Math.pow(r.power / Math.max(1, pw), 1.7))));
  if (res) return <Modal open onClose={onClose} title={res.refund ? "Sem besta livre" : res.win ? `${res.beast} foi selada!` : `${res.beast} escapou`}><p className="text-sm text-stone-300">{res.refund ? "Todas as bestas já têm dono. O ryō do seu lance voltou inteiro." : res.win ? "Agora escolha, em até 48 horas, o ninja que vai guardar a besta no corpo." : "A equipe volta em 3 horas, e parte dela se feriu. Todos ganharam experiência."}</p>{res.win && <Link href="/jinchuuriki/" className="btn mt-3 w-full">Escolher o jinchuuriki</Link>}<button className={`${res.win ? "btn-ghost" : "btn"} mt-2 w-full`} onClick={onClose}>Fechar</button></Modal>;
  return <Modal open onClose={onClose} title={`Caçar ${r.beast}`}><p className="mb-2 text-sm text-stone-400">Escolha de 2 a 4 ninjas com 16 anos ou mais. Quanto mais força, maior a chance, mas nunca é garantido.</p>
    <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={4} minAge={16} />
    <div className="my-3 flex items-center justify-between rounded-lg bg-stone-900 p-2 text-sm"><span className="text-stone-400">Poder {fmt(Math.round(pw))} contra {fmt(r.power)}</span><b className={ch >= 0.5 ? "text-emerald-300" : "text-amber-300"}>{team.length < 2 ? "—" : `${Math.round(ch * 100)}% de chance`}</b></div>
    <button className="btn w-full" disabled={busy || team.length < 2 || beast} onClick={async () => { setBusy(true); const x = await act<Hunt>("kv_auction_hunt", { p_id: r.id, p_ninjas: team }); setBusy(false); if (x) { (x.win ? sfx.win : sfx.gong)(); setRes(x); } }}>{beast ? "Sua vila já guarda uma besta" : "Partir para a caçada"}</button></Modal>;
}
