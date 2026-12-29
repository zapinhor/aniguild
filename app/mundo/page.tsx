"use client";
import { TextoClas } from "@/components/NomeCla";
import Link from "next/link";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { RelicIcon, TierBadge } from "@/components/RelicIcon";
import { useRpc } from "@/components/useRpc";
import { VillageName } from "@/components/VillageCrest";
import { TIERS, ago, type Flag } from "@/lib/kv";
import { TIER, fxText, relicDef } from "@/lib/relics";

type Gente = { n: string; t: number; i: string | null; c: number | null };
type F = { id: number; at: string; kind: string; text: string; village?: string; flag?: Flag; data?: { n: number; anime: number; who: Gente[]; code?: string; how?: string; place?: string; finder?: string; from?: string; price?: string } };
const KIND: Record<string, [string, string]> = { olho: ["olho", "text-red-300"], sabio: ["sabio", "text-amber-300"], selo: ["selo", "text-purple-300"], dote: ["lendario", "text-fuchsia-300"], portao: ["portao", "text-emerald-300"],
  lendario: ["lendario", "text-amber-300"], guerra: ["guerra", "text-red-300"], exame: ["scroll", "text-emerald-300"], temporada: ["ranking", "text-fuchsia-300"],
  alianca: ["diplomacia", "text-sky-300"], golpe: ["crown", "text-red-400"], conquista: ["mapa", "text-yellow-300"], obrapais: ["obrapais", "text-orange-300"], ameaca: ["sword", "text-red-300"], reliquia: ["reliquia", "text-fuchsia-300"],
  leilao: ["martelo", "text-amber-200"], negocio: ["diplomacia", "text-teal-300"], diplomacia: ["diplomacia", "text-sky-300"], nascimento: ["baby", "text-pink-300"], casamento: ["heart", "text-pink-300"], besta: ["besta", "text-orange-300"], vila: ["vila", "text-stone-300"], arvore: ["arvore", "text-red-300"], terra: ["globo", "text-teal-300"], raid: ["sword", "text-orange-300"], kage: ["crown", "text-amber-300"],
};
// destaques coloridos: gente do anime chegando e convocações
const DESTAQUE = {
  anime: { icon: "traveler", l: "Chegada do anime", box: "border-sky-500/70 bg-gradient-to-r from-sky-950/90 via-cyan-950/60 to-stone-950", tag: "bg-sky-500 text-sky-950", icone: "text-sky-300" },
  convocacao: { icon: "convocar", l: "Convocação", box: "border-orange-500/70 bg-gradient-to-r from-orange-950/90 via-fuchsia-950/50 to-stone-950", tag: "bg-orange-500 text-orange-950", icone: "text-orange-300" },
} as const;
const FILTROS = [["", "Tudo"], ["anime", "Chegadas do anime"], ["convocacao", "Convocações"], ["reliquia", "Relíquias"], ["resto", "Outras notícias"]] as const;

function Cartao({ f, k, now }: { f: F; k: keyof typeof DESTAQUE; now: number }) {
  const { state } = useGame(), d = DESTAQUE[k], { n, anime, who } = f.data!, comuns = n - anime, mais = anime - who.length;
  return (
    <li data-destaque={k} className={`rounded-xl border-2 p-3 text-sm shadow-lg ${d.box}`}>
      <div className="flex items-center gap-2"><span className={d.icone}><Icon name={d.icon} size={18} /></span><span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${d.tag}`}>{d.l}</span><span className="ml-auto shrink-0 text-[11px] text-stone-400">{ago(f.at, now)}</span></div>
      <p className="mt-2 leading-snug"><VillageName flag={f.flag!} name={f.village!} size={18} className="align-bottom font-bold" />{" "}
        {k === "anime" ? <>recebeu <b>{n > 1 ? `${n} moradores do anime` : "um morador do anime"}</b> na entrada.</>
          : <>girou a convocação <b>{n > 1 ? `${n} vezes` : "uma vez"}</b>. {anime ? <><b className="text-amber-200">{anime} do anime</b>{comuns ? ` e ${comuns} ${comuns > 1 ? "comuns" : "comum"}` : ""}.</> : <span className="text-stone-400">Nenhum personagem do anime dessa vez.</span>}</>}</p>
      {who.length > 0 && <div className="mt-2.5 flex flex-wrap gap-2">{who.map((g, i) => { const c = TIERS[g.t]?.color ?? "#a8a29e", clan = state?.clans.find((x) => x.id === g.c)?.name; return (
        <span key={i} className="flex min-w-0 items-center gap-2 rounded-full border bg-black/40 py-0.5 pl-0.5 pr-3" style={{ borderColor: c + "99" }}>
          {g.i ? <img src={g.i} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full border-2 object-cover object-top" style={{ borderColor: c }} /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 font-black" style={{ borderColor: c }}>{g.n[0]}</span>}
          <span className="min-w-0 leading-tight"><b className="block truncate text-xs">{g.n}</b><span className="block truncate text-[10px]" style={{ color: c }}>{TIERS[g.t]?.label ?? "Comum"}{clan ? ` · ${clan}` : ""}</span></span></span>); })}
        {mais > 0 && <span className="self-center text-xs text-stone-400">e mais {mais}</span>}</div>}
    </li>
  );
}

// relíquia épica ou lendária com dono novo: quem quiser já vai para a negociação
function Achado({ f, now }: { f: F; now: number }) {
  const { state } = useGame(), s = state!, x = f.data!, d = relicDef(s, x.code); if (!d) return null;
  const c = TIER[d.tier].c, minha = f.village === s.village.name;
  return (
    <li data-destaque="reliquia" className="rounded-xl border-2 bg-gradient-to-r from-stone-950 to-stone-900 p-3 text-sm shadow-lg" style={{ borderColor: c + "99", backgroundImage: `linear-gradient(90deg, ${c}26, #0c0a09 70%)` }}>
      <div className="flex items-center gap-2"><span style={{ color: c }}><Icon name="reliquia" size={18} /></span><span className="rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-stone-950" style={{ background: c }}>Relíquia {TIER[d.tier].l.toLowerCase()}</span><span className="ml-auto shrink-0 text-[11px] text-stone-400">{ago(f.at, now)}</span></div>
      <p className="mt-2 leading-snug"><VillageName flag={f.flag!} name={f.village!} size={18} className="align-bottom font-bold" /> {x.how === "leilao" ? <>arrematou no leilão por <b className="text-amber-200">{x.price}</b>.</> : x.how === "forja" ? "forjou uma relíquia." : x.how === "raid" ? "ganhou uma relíquia no raid." : x.how === "negocio" ? <>negociou com <b>{x.from}</b>: <span className="text-amber-200">{x.price}</span>.</> : <>achou uma relíquia em {x.place}{x.finder ? `, com ${x.finder}` : ""}.</>}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-3"><RelicIcon code={x.code!} d={d} size={52} /><span className="min-w-0 flex-1 text-xs"><TierBadge d={d} /><b className="block text-sm leading-tight">{d.name}</b><span className="text-emerald-300">{fxText(d).join(" · ")}</span></span>
        {!minha && !s.village.master && <Link href={`/negocios/?aba=reliquias&r=${x.code}`} className="btn btn-sm">Negociar</Link>}</div>
    </li>
  );
}

export default function Mundo() {
  const now = useNow(), [ver, setVer] = useState("");
  const { data } = useRpc<F[]>("kv_feed_list", undefined, 30000);
  const dest = (f: F) => (f.data && f.flag && f.kind in DESTAQUE ? (f.kind as keyof typeof DESTAQUE) : null), achado = (f: F) => f.kind === "reliquia" && !!f.data?.code && !!f.flag, list = data?.filter((f) => !ver || (ver === "resto" ? !dest(f) && f.kind !== "reliquia" : f.kind === ver));
  return (
    <div>
      <h1 className="h1">Notícias do mundo</h1>
      <p className="sub">O que acontece entre as vilas: gente do anime chegando, convocações, relíquias especiais, lendários avistados, guerras, exames, golpes e fim de temporada.</p>
      <div className="mb-3 flex flex-wrap gap-1.5">{FILTROS.map(([k, l]) => <button key={k} aria-pressed={ver === k} onClick={() => setVer(k)} className={`chip ${ver === k ? "chip-on" : ""}`}>{l}</button>)}</div>
      {!list ? <p className="text-stone-500">Carregando…</p> : list.length === 0 ? <p className="text-sm text-stone-500">Nada por aqui ainda.</p> : (
        <ul className="space-y-2">
          {list.map((f) => {
            if (achado(f)) return <Achado key={f.id} f={f} now={now} />;
            const k = dest(f); if (k) return <Cartao key={f.id} f={f} k={k} now={now} />;
            const [ic, c] = KIND[f.kind] ?? ["feed", "text-stone-300"];
            return (
              <li key={f.id} className="panel flex gap-3 p-3 text-sm">
                <span className={c}><Icon name={ic} /></span>
                <span className="flex-1"><TextoClas t={f.text} /></span>
                <span className="shrink-0 text-[11px] text-stone-600">{ago(f.at, now)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
