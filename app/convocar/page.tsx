"use client";
import { NomeCla } from "@/components/NomeCla";
import { tituloCla } from "@/lib/clans";
import Link from "next/link";
import { useState } from "react";
import { FaixaTag, RaridadeClas } from "@/components/Clans";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Selo } from "@/components/Selo";
import { Avatar, Bar, Modal, SpecTag, Traits } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { sfx } from "@/lib/sfx";
import { ATTRS, ATTR_COLOR, ATTR_SHORT, JOB_LABEL, TIERS, roomOf } from "@/lib/kv";

type Got = { id: number; name: string; image: string | null; sex: "M" | "F"; tier: "comum" | "raro" | "conhecido"; power: number; level: number; student: boolean; spec?: string | null; role?: string;
  clan: string | null; kekkei: string | null; traits: string[]; attrs: Record<string, number> };
const TIER = { comum: { label: "Ninja habilidoso", c: "#a8a29e" }, raro: { label: "Prodígio raro", c: "#c084fc" }, conhecido: { label: "Personagem do anime!", c: "#fbbf24" } };

export default function Convocar() {
  const { state, act } = useGame();
  const s = state!;
  const [phase, setPhase] = useState<"idle" | "seal" | "reveal">("idle");
  const [got, setGot] = useState<Got | null>(null), [muitos, setMuitos] = useState<Got[]>([]);
  const v = s.village, alvo = s.config.apoio_garantia ?? 100, n = s.village.scrolls ?? 0, vagas = roomOf(s), full = vagas <= 0;

  async function summon(q = 1) {
    setPhase("seal"); setGot(null); setMuitos([]); sfx.charge();
    const wait = new Promise((r) => setTimeout(r, 1500));
    const l = await act<Got[]>("kv_summon_many", { p_n: q });
    await wait;
    if (!l?.length) { setPhase("idle"); return; }
    if (l.length > 1) { sfx.poof(); setMuitos(l); setPhase("reveal"); setTimeout(() => sfx.reveal(l.some((x) => x.tier !== "comum")), 350); return; }
    const r = l[0];
    sfx.poof(); setGot(r); setPhase("reveal");
    setTimeout(() => sfx.reveal(r.tier !== "comum"), 350);
    if (r.level === 5) setTimeout(() => sfx.reveal(true), 1100);
  }
  const col = got ? TIERS[got.level]?.color ?? TIER[got.tier].c : "#fff";
  const clan = got ? s.clans.find((c) => c.name === got.clan) ?? null : null;

  return (
    <div>
      <h1 className="h1">Convocação</h1>
      <p className="sub">Abra um Pergaminho de convocação e chame um ninja acima da média direto para a vila. Com muita sorte, quem atende é um personagem do anime.</p>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="panel relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden text-center">
          {phase === "idle" && (
            <div className="kv-pop flex flex-col items-center gap-4">
              <div className="kv-seal-idle relative grid h-44 w-44 place-items-center rounded-full border-2 border-orange-700/60">
                <div className="absolute inset-3 rounded-full border border-dashed border-orange-800/70" />
                <span className="font-[family-name:var(--font-ninja)] text-6xl text-orange-500/80">召</span>
              </div>
              <div className="text-lg">Você tem <b className="text-orange-300">{n}</b> pergaminho{n === 1 ? "" : "s"}</div>
              <div className="flex flex-wrap justify-center gap-2" data-convocar>{[1, 5, 10].map((q) => <button key={q} className={q === 1 ? "btn px-4 py-3 sm:px-6 sm:text-lg" : "btn-ghost px-4 py-3 sm:px-6 sm:text-lg"} onClick={() => summon(q)} disabled={n < q || vagas < q} title={n < q ? "Faltam pergaminhos" : vagas < q ? "Faltam vagas nas casas" : ""}>{q === 1 && <Icon name="convocar" />}Convocar {q}</button>)}</div>
              <p className="text-xs text-stone-500">1 pergaminho por ninja · {vagas > 0 ? `${vagas} vaga${vagas === 1 ? "" : "s"} nas casas` : "nenhuma vaga nas casas"}</p>
              {full && <p className="text-sm text-red-300">A vila está cheia. <Link href="/construcoes/" className="underline">Construa mais casas</Link> antes de convocar.</p>}
              {n < 1 && <p className="text-sm text-stone-400">Sem pergaminhos. Ganhe em <Link href="/missoes/" className="text-orange-300 underline">missões</Link> e <Link href="/expedicoes/" className="text-orange-300 underline">expedições</Link>, ou com <Link href="/codigos/" className="text-orange-300 underline">códigos</Link> e <Link href="/convidar/" className="text-orange-300 underline">convites</Link>.</p>}
            </div>
          )}
          {phase === "seal" && (
            <div className="relative grid h-56 w-56 place-items-center">
              <div className="kv-seal-spin absolute inset-0 rounded-full border-4 border-orange-500 shadow-[0_0_40px_rgba(249,115,22,.6)]" />
              <div className="kv-seal-spin-rev absolute inset-6 rounded-full border-2 border-dashed border-amber-300" />
              <span className="kv-pulse font-[family-name:var(--font-ninja)] text-7xl text-orange-400">召</span>
            </div>
          )}
          {phase === "reveal" && muitos.length > 0 && <>
            <div className="kv-smoke pointer-events-none absolute inset-0" />
            <div className="w-full" data-varios><h2 className="mb-3 text-lg font-bold">{muitos.length} ninjas atenderam ao chamado</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">{muitos.map((g, i) => { const c = TIERS[g.level]?.color ?? TIER[g.tier].c; return (
                <button key={g.id} onClick={() => setGot(g)} className="kv-sobe flex flex-col items-center gap-1 rounded-xl border bg-stone-950/60 p-2.5 hover:brightness-125" style={{ animationDelay: `${0.15 + i * 0.12}s`, borderColor: c + "88", boxShadow: g.tier !== "comum" ? `0 0 18px ${c}44` : undefined }}>
                  <Avatar r={{ ...g, is_kage: false, tier: g.level }} clan={s.clans.find((x) => x.name === g.clan) ?? null} size={56} country={s.village.country} />
                  <b className="w-full truncate text-sm">{g.name}</b><span className="text-[10px] font-bold uppercase" style={{ color: c }}>{TIERS[g.level]?.label ?? (g.tier === "comum" ? "Habilidoso" : g.tier === "raro" ? "Prodígio" : "Do anime")}</span><span className="text-[11px] text-stone-400"><NomeCla c={s.clans.find((x) => x.name === g.clan)}>{g.clan ?? "sem clã"}</NomeCla> · poder {g.power}</span></button>); })}</div>
              <p className="mt-2 text-xs text-stone-500">Toque em um ninja para ver os atributos.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2"><Link href="/moradores/" className="btn-ghost">Ver moradores</Link><button className="btn" onClick={() => { setMuitos([]); setPhase("idle"); }}>Continuar</button></div></div></>}
          {phase === "reveal" && got && muitos.length > 0 && <Modal open onClose={() => setGot(null)} title={got.name}><div className="flex flex-col items-center gap-3 text-center"><Avatar r={{ ...got, is_kage: false, tier: got.level }} clan={clan} size={96} country={s.village.country} /><div className="text-sm text-stone-400">{got.clan ? <NomeCla c={clan}>{tituloCla(got.clan)}</NomeCla> : "Sem clã"}{clan && <> <FaixaTag c={clan} /></>}{got.kekkei ? ` · ✦ ${got.kekkei}` : ""} · poder {got.power}</div>
            <div className="grid w-full grid-cols-6 gap-1">{ATTRS.map((a) => <div key={a} className="rounded-lg bg-stone-900 py-1 text-center"><div className="text-[9px] text-stone-500">{ATTR_SHORT[a]}</div><div className="font-bold tabular-nums" style={{ color: ATTR_COLOR[a] }}>{got.attrs[a]}</div></div>)}</div>
            <div className="flex flex-wrap justify-center gap-1"><SpecTag r={got} /><Traits traits={got.traits} /></div><p className="text-xs text-stone-400">{got.role === "civil" ? "Não é ninja: chega pronto para trabalhar." : got.student ? "Entrou como estudante da academia." : "Já chega pronto para missões."}</p></div></Modal>}
          {phase === "reveal" && got && muitos.length === 0 && (
            <>
              <div className="kv-smoke pointer-events-none absolute inset-0" />
              <div className="kv-reveal flex w-full max-w-sm flex-col items-center gap-3">
                <div className="text-sm font-bold uppercase tracking-widest" style={{ color: col }}>{TIERS[got.level]?.label ?? TIER[got.tier].label}</div>
                <div className="rounded-full p-1" style={{ boxShadow: `${got.level >= 3 ? "0 0 0 0" : "0 0 0 3px"} ${col}, 0 0 40px ${col}88` }}>
                  <Avatar r={{ ...got, is_kage: false, tier: got.level }} clan={clan} size={120} country={s.village.country} />
                </div>
                <div className="text-2xl font-black">{got.name}</div>
                <div className="text-sm text-stone-400">{got.clan ? <NomeCla c={clan}>{tituloCla(got.clan)}</NomeCla> : "Sem clã"}{clan && <> <FaixaTag c={clan} /></>}{got.kekkei ? ` · ✦ ${got.kekkei}` : ""} · poder {got.power}</div>
                <div className="grid w-full grid-cols-6 gap-1">
                  {ATTRS.map((a) => (
                    <div key={a} className="rounded-lg bg-stone-950 py-1 text-center">
                      <div className="text-[9px] text-stone-500">{ATTR_SHORT[a]}</div>
                      <div className="font-bold tabular-nums" style={{ color: ATTR_COLOR[a] }}>{got.attrs[a]}</div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap justify-center gap-1"><SpecTag r={got} /><Traits traits={got.traits} /></div>
                <p className="text-xs text-stone-400">{got.role === "civil" ? `Não é ninja: chega pronto para trabalhar como ${(JOB_LABEL[got.spec ?? ""] ?? "civil").toLowerCase()} e rende 50% a mais nisso.` : got.student ? "Entrou como estudante da academia. Você decide quando vira genin." : "Já chega pronto para missões."}</p>
                <div className="mt-2 flex gap-2">
                  <Link href="/moradores/" className="btn-ghost">Ver moradores</Link>
                  <button className="btn" onClick={() => (n > 0 && !full ? summon() : setPhase("idle"))}>{n > 0 && !full ? `Convocar de novo (${n})` : "Fechar"}</button>{(n >= 5 && vagas >= 5) && <button className="btn-ghost" onClick={() => setPhase("idle")}>Voltar</button>}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="space-y-3">
          {s.apoio && <section className="panel text-sm" data-garantia><h2 className="flex items-center gap-1.5 font-bold"><Selo />Personagem garantido</h2>{s.apoio.on ? <><p className="mb-1.5 mt-1 text-stone-300">{(v.conv ?? 0) >= alvo ? "A próxima convocação traz um personagem do anime, raro ou melhor." : <>Faltam <b className="text-amber-200 tabular-nums">{alvo - (v.conv ?? 0)}</b> convocações para vir um personagem do anime, raro ou melhor.</>}</p><Bar value={v.conv ?? 0} max={alvo} color="#f59e0b" /></> : <p className="mt-1 text-xs text-stone-400">Quem apoia o jogo recebe um personagem do anime, raro ou melhor, a cada {alvo} convocações. <Link href="/apoie/" className="underline">Ver o apoio</Link></p>}</section>}
          <Odds />
          <div className="panel space-y-2 text-sm">
            <h2 className="font-bold">Como conseguir pergaminhos</h2>
            <p className="text-stone-400"><Icon name="missoes" size={15} className="mr-1 text-orange-400" />Missões concluídas: chance pequena nas fáceis, maior nas difíceis.</p>
            <p className="text-stone-400"><Icon name="expedicao" size={15} className="mr-1 text-orange-400" />Expedições bem-sucedidas: quanto mais longa, mais chance (as de 24h quase sempre trazem).</p>
            <p className="text-stone-400"><Icon name="crown" size={15} className="mr-1 text-orange-400" /><Link href="/kage/" className="underline">Meu Kage</Link>: 1 pergaminho na primeira vitória em cada um dos 10 lugares.</p>
            <p className="text-stone-400"><Icon name="codigo" size={15} className="mr-1 text-orange-400" /><Link href="/codigos/" className="underline">Códigos de resgate</Link> e <Link href="/convidar/" className="underline">convites de amigos</Link>.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// chances de cada nível, lidas do banco (as mesmas que o sorteio usa)
type OddsData = { clas?: number[]; raro: number; anime: number; elite: number; kage: number; deus: number; free: Record<string, number> };
function Odds() {
  const { data: o } = useRpc<OddsData>("kv_summon_odds");
  const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`, one = (n: number) => (n > 0 && n < 5 ? `1 em ${Math.round(100 / n).toLocaleString("pt-BR")}` : "");
  const rows: [string, string, string, number, string?][] = o ? [
    ["Ninja habilidoso", "#d6d3d1", "Sempre de um clã, acima de um viajante comum.", Math.max(0, 100 - o.raro - o.anime - o.elite - o.kage - o.deus)],
    ["Prodígio raro", "#c084fc", "Ainda mais forte e com o traço Prodígio.", o.raro],
    ["Personagem do anime", "#fbbf24", "Com o clã, os atributos e a especialidade dele. Nem todos são ninjas: há médicos, ferreiros, policiais…", o.anime, "anime"],
    ["Elite", TIERS[3]!.color, "Os ninjas de destaque do anime.", o.elite, "elite"],
    ["Nível Kage", TIERS[4]!.color, "Os mais poderosos do anime.", o.kage, "kage"],
    ["Deus shinobi", TIERS[5]!.color, "O sangue Ootsutsuki.", o.deus, "deus"]] : [];
  return (
    <div className="panel space-y-2.5 text-sm">
      <h2 className="font-bold">O que pode vir</h2>
      {!o && <p className="text-stone-500">Carregando…</p>}
      {rows.map(([l, c, d, n, k]) => (
        <div key={l} className="flex items-start gap-3"><div className="min-w-0 flex-1"><b style={{ color: c }}>{l}</b><p className="text-xs text-stone-400">{d}{k ? (o!.free[k] ? ` Livres no mundo: ${o!.free[k]}.` : " Nenhum livre no mundo agora: no lugar vem um Prodígio raro.") : ""}</p></div>
          <div className="shrink-0 text-right"><b className="tabular-nums">{pct(n)}</b>{one(n) && <div className="text-[11px] text-stone-500">{one(n)}</div>}</div></div>))}
      {o?.clas && <div className="border-t border-stone-800 pt-2.5"><h3 className="mb-1.5 font-bold">De qual clã</h3><RaridadeClas odds={o.clas} /></div>}
      <p className="border-t border-stone-800 pt-2 text-[11px] text-stone-500">Só existe um de cada personagem do anime no mundo, e quem tem clã só aparece no país do clã. Quando ele morre ou vai embora, volta a ficar livre.</p>
    </div>
  );
}
