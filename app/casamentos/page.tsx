"use client";
import { TextoClas } from "@/components/NomeCla";
import { useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { PurityTag } from "@/components/Clans";
import { Avatar, ClanTag } from "@/components/ui";
import { GeneTag, GenesFilhos } from "@/components/Genes";
import { genesFilhos } from "@/lib/genes";
import { useSearch } from "@/components/Finder";
import { useRpc } from "@/components/useRpc";
import { STAGES, MUTATION, childPurity, mixOf, stageOf } from "@/lib/clans";
import { ATTRS, ATTR_SHORT, age, until, type Clan, type Resident } from "@/lib/kv";

function single(r: Resident, all: Resident[]) {
  return !r.spouse_id || !all.some((x) => x.id === r.spouse_id && x.status === "morador");
}
function related(a: Resident, b: Resident) {
  return a.id === b.father_id || a.id === b.mother_id || b.id === a.father_id || b.id === a.mother_id
    || (a.mother_id !== null && a.mother_id === b.mother_id) || (a.father_id !== null && a.father_id === b.father_id);
}
// Prévia do casamento com as mesmas regras do banco (kv_marry / kv_birth)
function preview(a: Resident, b: Resident, clans: Clan[], kin: Record<string, number[]>) {
  const ca = clans.find((c) => c.id === a.clan_id), cb = clans.find((c) => c.id === b.clan_id);
  let effect = "A vila celebra.", tone = 0, kk = "";
  if (ca && cb && ca.id === cb.id) { effect = `Clã ${ca.name} comemora (+5)`; tone = 1; kk = ca.kekkei ? `${childPurity(a, b, ca.id) >= 80 ? 100 : 90}% de herdar ${ca.kekkei}` : childPurity(a, b, ca.id) >= 60 ? "desperta a herança do clã" : ""; }
  else if (ca && cb) {
    if (ca.rival_id === cb.id) { effect = `Clãs rivais! −15 nos dois clãs`; tone = -2; } else { effect = `Clãs ${ca.name} e ${cb.name}: −5`; tone = -1; }
    const ks = [a.kekkei, b.kekkei].filter(Boolean);
    kk = ks.length === 2 ? "60% só a habilidade de um dos pais · 30% as duas" : ks.length ? `pode herdar ${ks[0]}` : "";
  } else if (ca || cb) { effect = `Clã ${(ca ?? cb)!.name}: −2`; tone = -0.5; kk = (a.kekkei || b.kekkei) ? `40% de herdar ${a.kekkei ?? b.kekkei}` : ""; }
  const legend = [...a.traits, ...b.traits].includes("sangue_lendario") ? 1.2 : 1;
  const child = Object.fromEntries(ATTRS.map((k) => [k, Math.round(((a[k] + b[k]) / 2) * 1.025 * legend)])) as Record<(typeof ATTRS)[number], number>;
  const ka = kin[a.id], kb = kin[b.id], related = !!ka && !!kb && ka.some((x) => kb.includes(x)), inb = related ? Math.max(a.inbreeding, b.inbreeding) + 1 : Math.max(0, Math.max(a.inbreeding, b.inbreeding) - 1);
  const same = !!ca && ca.id === cb?.id, pure = same ? childPurity(a, b, ca!.id) : 0, cross = !!ca && !!cb && !same;
  const score = ATTRS.reduce((s, k) => s + child[k], 0) + tone * 15 + (kk ? 20 : 0) - (inb >= 2 ? inb * 10 : 0) + (pure >= 60 ? pure / 2 : 0);
  return { effect, tone, kk, child, inb, score, same, pure, cross, mix: cross ? mixOf(ca!.id, cb!.id, clans) : null, related, genes: genesFilhos(a, b, clans, inb)?.pct ?? 0 };
}

export default function Casamentos() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const [pick, setPick] = useState<number | null>(null), [mode, setMode] = useState<"todos" | "genes" | "puro" | "mut">("todos");
  const { data: kin } = useRpc<Record<string, number[]>>("kv_ancestors");
  const living = s.residents.filter((r) => r.status === "morador");
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const singles = living.filter((r) => age(r) >= 16 && single(r, living));
  const couples = living.filter((r) => r.sex === "F" && r.spouse_id && !single(r, living)).map((f) => [living.find((m) => m.id === f.spouse_id)!, f] as const);

  const ss = useSearch(singles, s.clans, undefined, { hint: "Pesquisar solteiro por nome ou clã…" }), sc = useSearch(couples, s.clans, (c) => c, { hint: "Pesquisar casal por nome ou clã…" });
  const suggestions = useMemo(() => {
    const out: { a: Resident; b: Resident; p: ReturnType<typeof preview> }[] = [];
    const men = singles.filter((r) => r.sex === "M"), women = singles.filter((r) => r.sex === "F");
    for (const m of men) for (const w of women) if (!related(m, w) && (mode === "todos" || mode === "genes" || !!m.clan_id && !!w.clan_id && (m.clan_id === w.clan_id) === (mode === "puro")) && (pick === null || pick === m.id || pick === w.id)) out.push({ a: m, b: w, p: preview(m, w, s.clans, kin ?? {}) });
    return out.sort((x, y) => (mode === "genes" ? y.p.genes - x.p.genes : 0) || (mode === "puro" ? y.p.pure - x.p.pure : 0) || y.p.score - x.p.score).slice(0, pick === null ? 8 : 30);
  }, [singles, pick, s.clans, kin, mode]); // eslint-disable-line

  return (
    <div>
      <h1 className="h1">Casamentos</h1>
      <p className="sub">Filhos herdam a média dos pais com variação de −10% a +15%, e os genes puxam os pontos fortes de cada um: 3 dos 7 genes vêm sempre do melhor dos pais, e até 6 nas linhagens puras. O clã e a pureza do filho somam por cima. Casar no mesmo clã deixa a linhagem mais pura e mais forte; casar clãs diferentes pode criar uma kekkei genkai nova. Só evite casar parentes entre si. Para desfazer um casamento, use Separar em “Casais da vila”.</p>

      <div className="mb-2 flex flex-wrap gap-1.5">{([["todos", "Todos os pares"], ["genes", "Melhores genes"], ["puro", "Linhagem pura"], ["mut", "Buscar mutação"]] as const).map(([k, l]) => <button key={k} className={`chip ${mode === k ? "chip-on" : ""}`} onClick={() => setMode(k)}>{l}</button>)}</div>
      {ss.box}
      <div className="mb-3 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
        <button className={`chip ${pick === null ? "chip-on" : ""}`} onClick={() => setPick(null)}>Melhores pares</button>
        {ss.shown.map((r) => <button key={r.id} className={`chip ${pick === r.id ? "chip-on" : ""}`} onClick={() => setPick(pick === r.id ? null : r.id)}>{r.sex === "M" ? "♂" : "♀"} {r.name}</button>)}
      </div>

      <div className="space-y-2" data-tut="casais">
        {suggestions.length === 0 && <p className="panel text-sm text-stone-500">Nenhum par possível agora. Aceite viajantes do sexo que falta ou espere as crianças crescerem (chegam aos 16 anos em 5 dias reais).</p>}
        {suggestions.map(({ a, b, p }) => (
          <div key={`${a.id}-${b.id}`} className="panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2">
              <Person r={a} clan={clan(a.clan_id)} /><span className="text-pink-400">♥</span><Person r={b} clan={clan(b.clan_id)} />
            </div>
            <div className="text-xs sm:w-64">
              <div className={p.tone > 0 ? "text-emerald-300" : p.tone < -1 ? "text-red-400" : p.tone < 0 ? "text-amber-300" : "text-stone-300"}><TextoClas t={p.effect} /></div>
              {p.kk && <div className="text-amber-200/80">✦ {p.kk}</div>}
              <GenesFilhos a={a} b={b} consang={p.inb} />
              {p.same && <div style={{ color: STAGES[stageOf(p.pure)].color }}>Filhos com {p.pure}% de pureza ({STAGES[stageOf(p.pure)].label.toLowerCase()}), nascem com até {STAGES[stageOf(p.pure)].cap} por atributo</div>}
              {p.cross && <div className="text-fuchsia-300"><TextoClas t={`${MUTATION * 100}% de chance de mutação por filho (${p.mix ? `clã ${p.mix.name}` : "clã novo"})`} /></div>}
              {p.related && p.inb < 2 && <div className="text-orange-300">São parentes distantes</div>}
              {p.inb >= 2 && <div className="text-orange-300">Consanguinidade nível {p.inb}: risco de filhos doentes</div>}
              <div className="mt-1 flex gap-1.5 text-[10px] text-stone-400">{ATTRS.map((k) => <span key={k}>{ATTR_SHORT[k]} <b className="text-stone-200">~{p.child[k]}</b></span>)}</div>
            </div>
            <button className="btn btn-sm" onClick={() => act<{ effect: string }>("kv_marry", { p_a: a.id, p_b: b.id }, `${a.name} e ${b.name} se casaram!`)}>Casar</button>
          </div>
        ))}
      </div>

      {couples.length > 0 && (
        <>
          <h2 className="mt-6 mb-2 font-bold">Casais da vila</h2>
          {sc.box}
          <div className="grid max-h-[60vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {sc.shown.map(([m, f]) => (
              <div key={f.id} className="panel flex min-w-0 flex-col gap-2 p-3 text-sm xl:flex-row xl:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-2"><Person r={m} clan={clan(m.clan_id)} /><span className="text-pink-400">♥</span><Person r={f} clan={clan(f.clan_id)} /></div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-400 xl:block xl:text-right">
                  {f.children}/{s.config.max_children} filhos
                  <div>{f.pregnant_until ? <span className="text-pink-300">nasce em {until(f.pregnant_until, now)}</span>
                    : age(f) < 18 ? "jovem demais" : age(f) > 40 ? "não terão mais filhos" : f.children >= (s.config.max_children ?? 4) ? "família completa" : `${Math.round((s.config.birth_chance_year ?? 0.4) * 100)}% de chance por dia`}</div>
                  <button data-separar className="btn-ghost btn-sm ml-auto xl:mt-1" onClick={() => { if (confirm(`Separar ${m.name} e ${f.name}? Os dois ficam tristes (−10 de felicidade${m.clan_id && m.clan_id === f.clan_id ? ", e −5 em todo o clã" : ""}) e podem casar de novo com outras pessoas.${f.pregnant_until ? " O bebê que está a caminho nasce normalmente." : ""}`)) act("kv_separate", { p_a: m.id, p_b: f.id }, `${m.name} e ${f.name} se separaram.`); }}>Separar</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Person({ r, clan }: { r: Resident; clan: Clan | null }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar r={r} clan={clan} size={34} />
      <div className="min-w-0"><div className="truncate text-sm font-semibold">{r.name} <span className="text-xs font-normal text-stone-500">{Math.floor(r.age)}a</span></div><ClanTag clan={clan} kekkei={r.kekkei} kekkei2={r.kekkei2} olho={r.olho} id={r.id} /> <PurityTag r={r} /> <GeneTag r={r} /></div>
    </div>
  );
}
