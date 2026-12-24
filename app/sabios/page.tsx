"use client";
// Treino sábio: 3 lugares, 3 dias, uma única tentativa por pessoa em cada lugar.
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { useSearch } from "@/components/Finder";
import { Icon } from "@/components/Icon";
import { TreinoSannin } from "@/components/Evolucao";
import { Avatar, Bar, Modal, TierTag } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { facultyIds, rankName, sageOf, until } from "@/lib/kv";
import { sfx } from "@/lib/sfx";

type Place = "sapos" | "cobras" | "lesmas";
type Data = { now: string; tries: { id: number; name: string; place: Place; started_at: string; ends_at: string; p: number; i: number; result: string | null }[]; people: { id: number; parts: { k: string; v: number; m: number }[]; base: number; bond: Record<Place, number> }[] };
const PLACES: { k: Place; name: string; sub: string; about: string; dom: string; color: string }[] = [
  { k: "sapos", name: "Monte Myoboku", sub: "A terra dos sapos", about: "Fontes de óleo e plantas maiores que casas. Quem erra a medida da energia vira estátua de sapo.", dom: "Golpe sábio de força bruta e mais dano a luta toda", color: "#f59e0b" },
  { k: "cobras", name: "Caverna Ryuchi", sub: "O covil das serpentes", about: "A Serpente Branca testa a coragem de quem entra. Quem hesita é engolido pela dúvida.", dom: "Mais velocidade; o golpe sábio não falha e tira a vez do alvo", color: "#a78bfa" },
  { k: "lesmas", name: "Floresta Shikkotsu", sub: "O reino das lesmas", about: "Neblina ácida e silêncio. Só a calma absoluta sente a energia que cura.", dom: "Mais HP, cura durante a luta e 40% menos risco de morrer ou se ferir em missões e guerras", color: "#5eead4" },
];
const ART = "https://s4.anilist.co/file/anilistcdn/character/large/";
// personagens de cada lugar, com a arte oficial; o primeiro é o destaque
const CAST: Record<Place, [string, string][]> = {
  sapos: [["Fukasaku", "24486.jpg"], ["Shima", "24487.jpg"], ["Grande Sapo Sábio", "30924.jpg"], ["Gamabunta", "4223.jpg"], ["Gamaken", "26933.jpg"], ["Gamakichi", "16999.jpg"], ["Gamatatsu", "16952.jpg"]],
  cobras: [["Ichikishimahime", "b40868-WKMq4MxKM7eV.jpg"], ["Tagorihime", "b28130-uoUv27NoBb8O.jpg"], ["Aoda", "b80581-vp8LzIVvLjiK.jpg"], ["Manda", "n37929-pewxLnzzHI8U.png"], ["Garaga", "b183290-tuTqYP467z1E.png"], ["Kabuto", "b2405-CqbcGW2tfaMV.png"]],
  lesmas: [["Katsuyu", "n7608-cFcxt6wyh4KF.png"], ["Tsunade", "b2767-r61Cj9v8I0wl.png"], ["Sakura", "b145-IorfpI8arxeX.png"], ["Hashirama", "n12464-fcgqkCPZoREw.png"]],
};
const ms = (x?: string | null) => (x ? new Date(x).getTime() : 0), fmt = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const sageChance = (base: number, bond: number) => ({ p: Math.min(60, 10 + base + bond), i: Math.min(35, 15 + (base + bond) / 2) });

function Scene({ k }: { k: Place }) {
  return <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">{k === "sapos" ? <>
    <defs><linearGradient id="sa" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fed7aa" /><stop offset="1" stopColor="#84a65a" /></linearGradient></defs><rect width="400" height="190" fill="url(#sa)" /><path d="M0 120 L70 40 L120 100 L200 20 L280 105 L330 55 L400 120 V190 H0Z" fill="#6b8e4e" />
    {[40, 110, 300, 365].map((x, i) => <g key={x}><path d={`M${x} 190 V${92 + i * 7}`} stroke="#3f6212" strokeWidth="6" /><ellipse cx={x} cy={90 + i * 7} rx="36" ry="13" fill={i % 2 ? "#4d7c0f" : "#65a30d"} /></g>)}
    <ellipse cx="205" cy="170" rx="90" ry="15" fill="#fbbf24" /></>
    : k === "cobras" ? <><rect width="400" height="190" fill="#120d20" /><path d="M0 0 H400 V44 L372 88 L352 40 L320 72 L300 30 L262 60 L240 26 L190 52 L160 24 L118 74 L92 34 L52 92 L28 40 L0 66Z" fill="#2b2140" /><path d="M0 190 V152 L44 128 L72 160 L120 140 L280 150 L330 124 L400 156 V190Z" fill="#2b2140" />
    {[64, 338].map((x) => <g key={x}><rect x={x - 5} y="112" width="10" height="38" fill="#78350f" /><path className="kv-pulse" d={`M${x} 82 Q${x + 15} 100 ${x} 114 Q${x - 15} 100 ${x} 82Z`} fill="#c084fc" /></g>)}</>
    : <><defs><linearGradient id="sl" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#0f3b3d" /><stop offset="1" stopColor="#7fb8a9" /></linearGradient></defs><rect width="400" height="190" fill="url(#sl)" />{[26, 88, 150, 262, 318, 380].map((x, i) => <path key={x} d={`M${x - 9} 190 Q${x - 3} 90 ${x - 8 + i} 0 H${x + 9} Q${x + 5} 100 ${x + 13} 190Z`} fill={i % 2 ? "#0d2c2c" : "#143c3a"} />)}
    <path d="M0 158 Q200 140 400 160 V190 H0Z" fill="#26594f" />
    <ellipse className="kv-mist" cx="200" cy="150" rx="240" ry="14" fill="#fff" opacity=".22" /><ellipse className="kv-mist" cx="160" cy="80" rx="220" ry="11" fill="#fff" opacity=".12" /></>}</svg>;
}

function Cast({ k, color }: { k: Place; color: string }) {
  const cast = CAST[k], [i, setI] = useState(0), c = cast[i];
  return <div className="relative h-72 overflow-hidden"><Scene k={k} />
    <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-stone-950 to-transparent" />
    <div className="absolute inset-x-3 top-3 flex h-[212px] gap-2">{[c, cast[(i + 1) % cast.length]].map((x, j) => <figure key={x[1]} className={`relative min-w-0 flex-1 overflow-hidden rounded-xl border-2 shadow-2xl ${j ? "opacity-80" : ""}`} style={{ borderColor: j ? "#57534e" : color }}><img src={ART + x[1]} alt={x[0]} className="kv-pop h-full w-full object-cover object-top" /><figcaption className="absolute inset-x-0 bottom-0 truncate bg-stone-950/85 px-1 py-1 text-center text-xs font-bold" style={{ color: j ? "#d6d3d1" : color }}>{x[0]}</figcaption></figure>)}</div>
    <div className="absolute inset-x-3 bottom-2 flex gap-1">{cast.map((x, j) => <button key={x[1]} title={x[0]} aria-label={x[0]} onClick={() => setI(j)} className={`h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 bg-stone-900 transition ${i === j ? "" : "opacity-70 hover:opacity-100"}`} style={{ borderColor: i === j ? color : "#44403c" }}><img src={ART + x[1]} alt="" loading="lazy" className="h-full w-full object-cover object-top" /></button>)}</div></div>;
}

export default function Sabios() {
  const { state, act } = useGame(), now = useNow(), s = state!;
  const { data, reload } = useRpc<Data>("kv_sage");
  const [place, setPlace] = useState<Place | null>(null), [who, setWho] = useState<number | null>(null);
  const seen = useRef<string | null>(null);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null, by = (id: number) => s.residents.find((r) => r.id === id && r.status === "morador");
  const done = useMemo(() => data?.tries.filter((t) => t.result) ?? [], [data]);
  useEffect(() => { if (!data) return; const k = done.map((t) => t.id + t.place).join(); if (seen.current !== null && seen.current !== k && done[0]?.result !== "falhou") sfx.sage(); seen.current = k; }, [data, done]);
  const staff = new Set(facultyIds(s.village)), sages = s.residents.filter((r) => r.status === "morador" && r.sage);
  const P = PLACES.find((x) => x.k === place), people = place && data ? data.people.map((q) => ({ ...q, r: by(q.id)!, ...sageChance(q.base, q.bond[place]), tried: data.tries.some((t) => t.id === q.id && t.place === place) })).filter((q) => q.r).sort((a, b) => Number(a.tried) - Number(b.tried) || b.p - a.p) : [];
  const fs = useSearch(people, s.clans, (q) => q.r);
  const sel = people.find((q) => q.id === who) ?? null;
  const block = (r: NonNullable<ReturnType<typeof by>>, tried: boolean) => tried ? "já tentou aqui" : r.medic ? "de plantão no hospital" : staff.has(r.id) ? "trabalha na academia" : ms(r.busy_until) > now ? "fora da vila" : ms(r.injured_until) > now ? "ferido" : ms(r.rest_until) > now ? "descansando" : null;
  return (
    <div className="space-y-4">
      <div><h1 className="h1">Treino sábio</h1><p className="sub !mb-0">Leve 1 morador por vez a cada lugar. São 3 dias fora e <b>uma única tentativa</b> por pessoa em cada um: quem falha nunca mais pode voltar lá. Sábio perfeito já volta com +35% de poder; imperfeito, +15%. Depois disso abre o <b>treino sannin</b>, uma barra separada da patente: completa, o perfeito luta com a força da patente Sannin e o imperfeito com a de um jounin, mesmo que ainda seja genin. Leva 7 dias no perfeito e 10 dias e meio no imperfeito para um genin, e menos a cada patente. Cada lugar também dá um dom próprio nas lutas.</p></div>
      <div className="grid gap-4 lg:grid-cols-3">{PLACES.map((x) => { const t = data?.tries.find((q) => q.place === x.k && !q.result), r = t && by(t.id), pct = t ? Math.min(100, ((now - ms(t.started_at)) / (ms(t.ends_at) - ms(t.started_at))) * 100) : 0; return (
        <section key={x.k} className="overflow-hidden rounded-2xl border bg-stone-950" style={{ borderColor: x.color + "88" }}><Cast k={x.k} color={x.color} />
          <div className="space-y-2 p-4"><div><b className="font-ninja text-lg" style={{ color: x.color }}>{x.name}</b><div className="text-[11px] uppercase tracking-wider text-stone-500">{x.sub}</div></div><p className="min-h-[60px] text-sm text-stone-300">{x.about}</p><p className="text-sm"><b style={{ color: x.color }}>Dom nas lutas:</b> <span className="text-stone-300">{x.dom}.</span></p>
            {t ? <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-2.5"><div className="flex items-center gap-2.5">{r && <Avatar r={r} clan={clan(r.clan_id)} size={42} />}<div className="min-w-0 flex-1 text-sm"><b className="block truncate">{t.name}</b><span className="text-xs text-stone-400">volta em {until(t.ends_at, now)}</span></div><span className="text-right text-[11px]"><b className="block text-emerald-300">{t.p}% perfeito</b><span className="text-amber-300">{t.i}% imperfeito</span></span></div><div className="mt-2"><Bar value={pct} color={x.color} /></div></div>
              : <button className="btn w-full" disabled={!data} onClick={() => { setPlace(x.k); setWho(null); }}>Levar um morador</button>}</div></section>); })}</div>

      <section className="panel"><h2 className="mb-2 font-bold">Sábios da vila ({sages.length})</h2>{sages.length === 0 ? <p className="text-sm text-stone-500">Nenhum ainda.</p> : <div className="flex flex-wrap gap-3">{sages.map((r) => <div key={r.id} className="flex items-center gap-2 rounded-xl border p-2 text-sm" style={{ borderColor: PLACES.find((x) => x.k === r.sage_place)?.color }}><Avatar r={r} clan={clan(r.clan_id)} size={40} /><div className="min-w-0 flex-1"><b>{r.name}</b><div className="text-[11px] text-stone-400">{r.sage === 2 ? "Sábio perfeito" : "Sábio imperfeito"} · {PLACES.find((x) => x.k === r.sage_place)?.name}</div>{sageOf(s, r) && <div className="mt-1 w-56 max-w-full"><TreinoSannin t={sageOf(s, r)!} /></div>}</div></div>)}</div>}
        {done.length > 0 && <div className="mt-3 space-y-1 border-t border-stone-800 pt-3 text-xs">{done.slice(0, 12).map((t) => <div key={t.id + t.place} className="flex gap-2"><b className={t.result === "perfeito" ? "text-emerald-300" : t.result === "imperfeito" ? "text-amber-300" : "text-stone-500"}>{t.result === "perfeito" ? "Sábio perfeito" : t.result === "imperfeito" ? "Sábio imperfeito" : "Não aprendeu"}</b><span>{t.name} · {PLACES.find((x) => x.k === t.place)?.name}</span></div>)}</div>}</section>

      <Modal open={!!place} wide onClose={() => setPlace(null)} title={P ? `Quem vai para ${P.name}?` : ""}>
        <div className="grid gap-4 md:grid-cols-2">
          <div>{fs.box}<div className="max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">{people.length === 0 && <p className="text-sm text-stone-500">Nenhum ninja formado na vila.</p>}{fs.shown.map((q) => { const no = block(q.r, q.tried); return (
            <button key={q.id} disabled={!!no} onClick={() => setWho(q.id)} className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left text-sm ${who === q.id ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-40`}><Avatar r={q.r} clan={clan(q.r.clan_id)} size={36} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1"><b className="truncate">{q.r.name}</b><TierTag r={q.r} /></span><span className="block text-[11px] text-stone-500">{q.r.is_kage ? "Kage" : rankName(q.r.rank)}{no ? ` · ${no}` : ""}</span></span><span className="text-right text-xs"><b className="text-emerald-300">{fmt(q.p)}%</b><span className="block text-amber-300">{fmt(q.i)}%</span></span></button>); })}</div></div>
          <div className="space-y-3">{!sel ? <p className="rounded-xl border border-dashed border-stone-700 p-6 text-center text-sm text-stone-500">Escolha alguém para ver de onde vem a chance. Ela cresce com tudo o que a pessoa já viveu.</p> : <>
            <div className="flex h-7 overflow-hidden rounded-lg text-[11px] font-bold text-stone-950"><div className="grid place-items-center bg-emerald-400" style={{ width: `${sel.p}%` }}>{fmt(sel.p)}%</div><div className="grid place-items-center bg-amber-400" style={{ width: `${sel.i}%` }}>{fmt(sel.i)}%</div><div className="grid flex-1 place-items-center bg-stone-700 text-stone-200">{fmt(100 - sel.p - sel.i)}%</div></div>
            <div className="flex flex-wrap gap-x-3 text-[11px] text-stone-400"><span><b className="text-emerald-300">■</b> perfeito</span><span><b className="text-amber-300">■</b> imperfeito</span><span><b className="text-stone-500">■</b> não aprende</span></div>
            <div className="space-y-1.5"><div className="flex justify-between text-xs"><span>Chance inicial</span><b>10%</b></div>{sel.parts.map((x) => <div key={x.k}><div className="flex justify-between text-xs"><span className="text-stone-400">{x.k}</span><b className={x.v > 0 ? "text-emerald-300" : "text-stone-600"}>+{fmt(x.v)}% <span className="font-normal text-stone-600">de {x.m}%</span></b></div><Bar value={x.v} max={x.m} color="#34d399" /></div>)}{sel.bond[place!] > 0 && <div className="flex justify-between text-xs text-amber-200"><span>Laço com este lugar no anime</span><b>+{sel.bond[place!]}%</b></div>}</div>
            <p className="text-[11px] text-stone-500">A chance de imperfeito sobe pela metade desses bônus.</p>
            <button className="btn w-full" onClick={async () => { if (!confirm(`${sel.r.name} só pode tentar uma vez em ${P!.name}. Partir agora por 3 dias?`)) return; const r = await act("kv_sage_send", { p_id: sel.id, p_place: place }, `${sel.r.name} partiu para ${P!.name}.`); if (r !== null) { sfx.sage(); setPlace(null); reload(); } }}><Icon name="clock" size={15} />Levar {sel.r.name} por 3 dias</button></>}</div>
        </div>
      </Modal>
    </div>
  );
}
