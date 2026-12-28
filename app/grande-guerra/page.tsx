"use client";
// Grande Guerra: a Árvore Divina, a convocação, as ordens de cada turno, as fases da luta, o memorial e os prêmios.
import { NomeVila } from "@/components/Selo";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Cena, PremioTag, Vida } from "@/components/Cena";
import { VillageCrest } from "@/components/VillageCrest";
import { Tabs } from "@/components/ui";
import { ARVORE, etapaArvore, fotoChefe, type GrandeGuerra } from "@/lib/guerra";
import { ago, fmt, until } from "@/lib/kv";
import { LOC } from "@/lib/idioma";

type War = NonNullable<GrandeGuerra["war"]>;
const TURNOS = 12;
const FOTO_ARVORE = ["g_alianca", "g_dez", "g_dez", "g_arvore", "g_lua"];
const foto = (w: War, f = w.phase ?? 1) => (f === 1 ? "g_1" : f === 2 ? "g_2" : w.villain === "madara" ? "g_madara4" : "g_obito");
const medalha = (e: number | null) => (e === null ? null : e >= 1.15 ? { l: "Ouro", c: "#fbbf24" } : e >= 0.95 ? { l: "Prata", c: "#d6d3d1" } : { l: "Bronze", c: "#d97706" });
const data = (d: string) => new Date(d).toLocaleString(LOC, { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function GrandeGuerraPage() {
  const now = useNow(), { data: d, reload } = useRpc<GrandeGuerra>("kv_grande_guerra", undefined, 90000), [tab, setTab] = useState<"guerra" | "ordens" | "vilas" | "memorial" | "regras">("guerra");
  if (!d) return <div className="p-8 text-center text-stone-500">Chamando os cinco países…</div>;
  const w = d.war, on = w?.status === 1;
  return (
    <div>
      <h1 className="h1">A Grande Guerra Ninja</h1>
      <p className="sub">Uma vez por temporada, a Akatsuki volta com força total. Todas as vilas param por 3 dias e lutam juntas do mesmo lado. Ninjas podem morrer. Vencer enche os depósitos; perder escurece o mundo.</p>
      <Tabs value={tab} onChange={setTab} items={[["guerra", on ? "Agora" : w && w.status >= 2 ? "Resultado" : "Convocação"], ...(on ? [["ordens", "Turnos"] as ["ordens", string]] : w && w.turns.length ? [["ordens", "Como foi"] as ["ordens", string]] : []), ...(w && w.sides.length ? [["vilas", `Vilas (${w.sides.length})`] as ["vilas", string]] : []), ...(w && w.fallen.length ? [["memorial", `Memorial (${w.fallen.length})`] as ["memorial", string]] : []), ["regras", "Como funciona"]]} />
      {tab === "guerra" && (!w || w.status === 0 ? <Antes d={d} reload={reload} now={now} /> : w.status === 1 ? <Durante d={d} w={w} reload={reload} now={now} /> : <Fim d={d} w={w} now={now} />)}
      {tab === "ordens" && w && <Turnos d={d} w={w} now={now} />}
      {tab === "vilas" && w && <Vilas w={w} />}
      {tab === "memorial" && w && <Memorial w={w} />}
      {tab === "regras" && <Regras d={d} />}
    </div>
  );
}

function Arvore({ d }: { d: GrandeGuerra }) {
  const e = etapaArvore(d.tree);
  return <section className="overflow-hidden rounded-xl border border-stone-700 bg-stone-950/60" data-arvore><Cena src={fotoChefe(FOTO_ARVORE[e])} alt="Árvore Divina" className="rounded-none border-0" apagada={e === 0}><b className="font-ninja text-xl">Árvore Divina</b><span className="block text-xs text-stone-300">{ARVORE[e]}</span></Cena>
    <div className="space-y-2 p-3 text-sm"><Vida v={d.tree} max={100} c="#dc2626" h={12} /><div className="flex justify-between text-[10px] text-stone-500"><span>Vazia</span><span>Raízes</span><span>Tronco</span><span>Flor</span><span>Madara</span></div>
      <p className="text-xs text-stone-300">Todo sangue de ninja derramado entre as vilas alimenta a árvore: guerras, invasões, saques e terras tomadas. Se ela chegar cheia à Grande Guerra, quem espera no fim não é Obito, é <b className="text-red-300">Madara dos Seis Caminhos</b>, e o exército inteiro da Akatsuki fica mais forte.</p>
      <p className="text-xs text-stone-500">Agora: {Math.floor(d.tree)} de 100. Ela só volta à raiz quando o mundo vence a guerra.</p></div></section>;
}

function Antes({ d, reload, now }: { d: GrandeGuerra; reload: () => void; now: number }) {
  const { act } = useGame(), [busy, setBusy] = useState(false), w = d.war, fora = !!w?.mine?.refused;
  return <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]"><div className="space-y-4">
    <Cena src={fotoChefe(w ? "g_convoca" : "g_alianca")} alt="A Grande Guerra Ninja"><b className="font-ninja text-2xl">{w ? "A guerra foi declarada" : "Os países ainda estão em paz"}</b>{w && <span className="block text-sm">Começa em <b className="text-orange-300">{until(w.starts_at, now)}</b></span>}</Cena>
    {w ? <section className="panel space-y-3 text-sm" data-convocacao><p>No começo, em <b>{data(w.starts_at)}</b>, todos os ninjas livres da sua vila marcham com a aliança. Eles voltam quando a guerra acabar, em até 3 dias.</p>
      <ul className="list-disc space-y-1 pl-5 text-xs text-stone-300"><li>Quem estiver em missão, ferido, de guarda, em terra rara ou em treino fica fora.</li><li>Seu Kage, os estudantes e as crianças não vão.</li><li>Durante a guerra, saques e invasões ficam proibidos entre as vilas.</li><li>Cure os feridos e chame as equipes de volta antes. Quem ficar livre depois entra no turno seguinte.</li></ul>
      <div className={`rounded-xl border p-3 ${fora ? "border-red-800 bg-red-950/30" : "border-emerald-800 bg-emerald-950/20"}`}><b>{fora ? "Sua vila vai ficar de fora" : "Sua vila vai lutar"}</b><p className="mt-0.5 text-xs text-stone-300">{fora ? "Ninguém marcha nem morre, mas a vila não recebe pagamento, prêmios nem a bênção da vitória." : "Você não precisa fazer nada para participar. Se quiser poupar seus ninjas, pode recusar até a hora do começo."}</p>
        <button data-recusar className="btn-ghost btn-sm mt-2" disabled={busy} onClick={async () => { if (!fora && !confirm("Recusar a convocação? Sua vila não recebe pagamento nem prêmios.")) return; setBusy(true); const r = await act("kv_gw_refuse", { p_out: !fora }, fora ? "Sua vila voltou para a aliança!" : "Sua vila recusou a convocação."); setBusy(false); if (r !== null) reload(); }}>{fora ? "Voltar para a aliança" : "Recusar a convocação"}</button></div></section>
      : <section className="panel text-sm">{d.when ? <p>A próxima Grande Guerra está marcada para <b>{data(d.when)}</b>, daqui a <b className="text-orange-300">{until(d.when, now)}</b>. O aviso chega 7 dias antes.</p> : <p className="text-stone-300">A Grande Guerra acontece no último fim de semana de cada temporada, a partir da Temporada 1. O aviso chega 7 dias antes.</p>}</section>}</div>
    <Arvore d={d} /></div>;
}

function Fases({ d, w }: { d: GrandeGuerra; w: War }) {
  return <div className="grid grid-cols-3 gap-2">{[1, 2, 3].map((f) => { const x = d.defs[f === 3 ? w.villain ?? "obito" : String(f)], hp = w.hp?.[f - 1] ?? 0, max = w.hp0?.[f - 1] ?? 1, agora = w.status === 1 && w.phase === f, ok = hp <= 0; return <div key={f} data-fase={f} className={`overflow-hidden rounded-xl border ${agora ? "border-red-600" : "border-stone-800"}`}><div className="relative"><img src={fotoChefe(foto(w, f), true)} alt={x.name} loading="lazy" className={`aspect-[16/9] w-full object-cover ${ok ? "grayscale" : ""} ${!agora && !ok ? "opacity-50" : ""}`} />{ok && <span className="absolute inset-0 grid place-items-center bg-black/40 font-ninja text-lg text-emerald-300">Vencida</span>}</div><div className="space-y-1 p-2 text-[11px] sm:text-xs"><span className="text-stone-500">{f}ª fase</span><b className="block leading-tight">{x.name}</b><Vida v={hp} max={max} h={6} /></div></div>; })}</div>;
}

function Durante({ d, w, reload, now }: { d: GrandeGuerra; w: War; reload: () => void; now: number }) {
  const s = useGame().state!, f = w.phase ?? 1, x = d.defs[f === 3 ? w.villain ?? "obito" : String(f)], hp = w.hp?.[f - 1] ?? 0, max = w.hp0?.[f - 1] ?? 1, m = w.mine, eu = w.sides.find((q) => q.id === s.village.id), med = medalha(eu?.effort ?? null), ult = w.turns.find((t) => t.turn === w.turn - 1)?.r;
  return <div className="space-y-4">
    <Cena src={fotoChefe(foto(w))} alt={x.name}><div className="space-y-1.5" data-guerra-agora><div className="flex flex-wrap items-end justify-between gap-2"><div><span className="text-xs font-bold text-red-300">Turno {Math.min(w.turn, TURNOS)} de {TURNOS}</span><b className="block font-ninja text-2xl leading-tight">{x.name}</b></div><span className="text-xs">próximo combate em <b className="text-orange-300">{until(w.turn_at!, now)}</b></span></div><Vida v={hp} max={max} h={12} /><div className="flex justify-between text-xs"><span>{x.d}</span><b className="shrink-0 pl-2">{Math.ceil((hp / max) * 100)}%</b></div></div></Cena>
    <Fases d={d} w={w} />
    {m && !m.refused ? <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]"><Ordens d={d} w={w} fronts={x.fronts} reload={reload} now={now} />
      <section className="panel space-y-2 text-sm"><h2 className="font-bold">Sua vila na guerra</h2>
        <dl className="grid grid-cols-2 gap-2 text-xs">{([["Ninjas lutando", fmt(m.n)], ["Força agora", `${fmt(m.pow ?? 0)}${m.pow0 && m.pow !== null && m.pow < m.pow0 ? ` de ${fmt(m.pow0)}` : ""}`], ["Dano causado", fmt(m.dmg)], ["Recebido até agora", `${fmt(m.paid)} ryō`], ["Feridos", fmt(m.hurt)], ["Mortos", fmt(m.dead)]] as const).map(([k, v]) => <div key={k} className="rounded-lg bg-stone-900 p-2"><dt className="text-stone-500">{k}</dt><dd className="text-base font-bold tabular-nums">{v}</dd></div>)}</dl>
        {med && <p className="text-xs">Medalha no ritmo atual: <b style={{ color: med.c }}>{med.l}</b>. Ela compara o dano da vila com o tamanho dela, então vila pequena também pode levar ouro.</p>}
        <p className="text-xs text-stone-400">A aliança paga {fmt(m.pay)} ryō por turno pelo que a vila deixa de ganhar em missões.</p></section></div>
      : <p className="panel text-sm text-stone-400">Sua vila ficou de fora desta guerra. Dá para acompanhar por aqui, mas não há pagamento nem prêmios.</p>}
    {ult && <Turno r={ult} n={w.turn - 1} d={d} w={w} now={now} />}
  </div>;
}

function Ordens({ d, w, fronts, reload, now }: { d: GrandeGuerra; w: War; fronts: string[]; reload: () => void; now: number }) {
  const { act } = useGame(), [t, setT] = useState(0), turno = w.turn + t, dada = w.mine?.orders?.[String(turno)], crit = t ? w.crit2 : w.crit, [f, setF] = useState<number | null>(null), [st, setSt] = useState<string | null>(null), [busy, setBusy] = useState(false), ff = f ?? dada?.f ?? crit ?? 1, ss = st ?? dada?.s ?? "firme";
  const troca = (n: number) => { setT(n); setF(null); setSt(null); };
  return <section className="panel space-y-3" data-ordens><div><h2 className="font-bold">Suas ordens</h2><p className="text-xs text-stone-400">Sem ordem, seus ninjas cobrem a frente mais vazia. Com ordem, causam 15% mais dano, e mais 25% na frente crítica.</p></div>
    <div className="flex gap-1.5">{[0, 1].filter((n) => w.turn + n <= TURNOS).map((n) => <button key={n} data-turno={n} className={`chip ${t === n ? "chip-on" : ""}`} onClick={() => troca(n)}>{n ? `Turno ${w.turn + 1}, o próximo` : `Turno ${w.turn}, em ${until(w.turn_at!, now)}`}{w.mine?.orders?.[String(w.turn + n)] ? " ✓" : ""}</button>)}</div>
    <div className="grid gap-1.5">{fronts.map((n, i) => <button key={n} data-frente={i + 1} aria-pressed={ff === i + 1} onClick={() => setF(i + 1)} className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-sm ${ff === i + 1 ? "border-red-500 bg-red-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="text-stone-500">{i + 1}ª</b><b className="min-w-0 flex-1">{n}</b>{crit === i + 1 && <span className="kv-pulse shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold">Frente crítica</span>}</button>)}</div>
    <div className="grid gap-1.5 sm:grid-cols-3">{Object.entries(d.stances).sort((a, b) => a[1].risk - b[1].risk).map(([k, x]) => <button key={k} data-postura={k} aria-pressed={ss === k} onClick={() => setSt(k)} className={`rounded-xl border p-2 text-left text-xs ${ss === k ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:border-stone-600"}`}><b className="block text-sm">{x.name}</b><span className="text-stone-400">{x.d}</span></button>)}</div>
    <button data-ordenar className="btn w-full" disabled={busy || (!!dada && dada.f === ff && dada.s === ss)} onClick={async () => { setBusy(true); const r = await act("kv_gw_order", { p_turn: turno, p_front: ff, p_stance: ss }, `Ordem do turno ${turno} enviada.`); setBusy(false); if (r !== null) { setF(null); setSt(null); reload(); } }}><Icon name="guerra" size={16} />{dada && dada.f === ff && dada.s === ss ? `Ordem do turno ${turno} dada` : dada ? "Trocar a ordem" : `Dar a ordem do turno ${turno}`}</button>
    <p className="text-[11px] text-stone-500">Se uma frente ficar com menos de 18% das forças da aliança, ela cede e o inimigo se recupera um pouco. Vale combinar no chat.</p></section>;
}

function Turno({ r, n, d, w, now }: { r: War["turns"][number]["r"]; n: number; d: GrandeGuerra; w: War; now: number }) {
  const x = d.defs[r.phase === 3 ? w.villain ?? "obito" : String(r.phase)], m = r.mine;
  return <article className="panel space-y-2 text-sm" data-turno-relato={n}><div className="flex flex-wrap items-baseline gap-x-2"><b>Turno {n}</b><span className="text-stone-400">{x.name}</span><span className="ml-auto text-xs text-stone-500">{ago(r.at, now)}</span></div>
    <div className="grid gap-1.5 sm:grid-cols-3">{x.fronts.map((f, i) => <div key={f} className={`rounded-lg border p-2 text-xs ${r.broke[i] ? "border-red-700 bg-red-950/30" : "border-stone-800"}`}><span className="block leading-tight">{f}</span><b className="tabular-nums">{r.share[i]}% das forças</b>{r.crit === i + 1 && <span className="ml-1 text-red-300">· crítica</span>}{r.broke[i] && <span className="block font-bold text-red-300">A frente cedeu</span>}</div>)}</div>
    <p className="text-xs text-stone-300">A aliança causou <b className="text-orange-300">{fmt(r.dmg)}</b> de dano. Restou {r.left.toLocaleString("pt-BR")}% do inimigo desta fase. {r.dead ? `${r.dead} ninja${r.dead > 1 ? "s" : ""} do mundo não ${r.dead > 1 ? "voltaram" : "voltou"}` : "Ninguém morreu"}{r.hurt ? ` e ${r.hurt} se feriram.` : "."}</p>
    {m && <p className="text-xs">Sua vila: {fmt(m.d ?? 0)} de dano na {m.f}ª frente{m.m ? ", com ordens suas" : ", sem ordens"}{m.x ? <b className="text-red-300">, {m.x} morto{m.x > 1 ? "s" : ""}</b> : ""}{m.h ? `, ${m.h} ferido${m.h > 1 ? "s" : ""}` : ""}.</p>}
    {r.names.length > 0 && <p className="text-[11px] text-stone-500">Caíram: {r.names.map((q, i) => <span key={i} translate="no">{i ? ", " : ""}{q.n} ({q.v})</span>)}</p>}</article>;
}
const Turnos = ({ d, w, now }: { d: GrandeGuerra; w: War; now: number }) => <div className="space-y-3">{w.turns.length === 0 && <p className="text-sm text-stone-500">O primeiro combate ainda não aconteceu.</p>}{w.turns.map((t) => <Turno key={t.turn} r={t.r} n={t.turn} d={d} w={w} now={now} />)}</div>;

function Vilas({ w }: { w: War }) {
  const s = useGame().state!, l = [...w.sides].sort((a, b) => +a.refused - +b.refused || b.dmg - a.dmg);
  return <section className="space-y-1.5"><p className="mb-2 text-xs text-stone-400">O esforço compara o dano de cada vila com o que se esperava da força dela. De 1,15 para cima é ouro; de 0,95, prata.</p>{l.map((v, i) => { const m = medalha(v.effort); return <div key={v.id} className={`flex items-center gap-2 rounded-xl border p-2 text-xs ${v.id === s.village.id ? "border-orange-600 bg-orange-950/30" : "border-stone-800 bg-stone-950/50"} ${v.refused ? "opacity-50" : ""}`}><b className="w-5 text-center text-stone-500">{v.refused ? "–" : i + 1}</b><VillageCrest flag={{ id: v.id, crest: v.crest, color: v.color }} name={v.name} size={28} /><span className="min-w-0 flex-1"><b className="flex text-sm" translate="no"><NomeVila name={v.name} id={v.id} /></b><span className="text-stone-500">{v.refused ? "Ficou de fora" : `${v.managed} de ${Math.min(TURNOS, w.turns.length)} turnos com ordens${v.dead ? ` · ${v.dead} morto${v.dead > 1 ? "s" : ""}` : ""}`}</span></span>{!v.refused && <span className="text-right"><b className="block tabular-nums">{fmt(v.dmg)}</b>{m && <span style={{ color: m.c }}>{m.l} · {v.effort!.toLocaleString("pt-BR")}</span>}</span>}</div>; })}</section>;
}

function Memorial({ w }: { w: War }) {
  return <section className="mx-auto max-w-2xl rounded-2xl border border-stone-600 bg-gradient-to-b from-stone-800 to-stone-900 p-5 text-center" data-memorial><h2 className="font-ninja text-2xl text-stone-100">Pedra do Memorial</h2><p className="mb-4 text-xs text-stone-400">Os que não voltaram desta guerra. Os da sua vila aparecem primeiro.</p>
    <ul className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">{[...w.fallen].sort((a, b) => +b.mine - +a.mine || a.t - b.t).map((f, i) => <li key={i} className={f.mine ? "rounded-lg border border-orange-700 bg-orange-950/30 p-1.5" : "p-1.5"}><b className="block" translate="no">{f.n}</b><span className="text-xs text-stone-400"><span translate="no">{f.v}</span> · turno {f.t} · {f.f}</span></li>)}</ul></section>;
}

function Fim({ d, w, now }: { d: GrandeGuerra; w: War; now: number }) {
  const s = useGame().state!, won = w.status === 2, m = w.mine, med = medalha(m?.effort ?? null);
  return <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]"><div className="space-y-4">
    <Cena src={fotoChefe(won ? "g_alianca" : "g_lua")} alt={won ? "A aliança venceu" : "Tsukuyomi Infinito"}><b className="font-ninja text-2xl">{won ? "A aliança venceu" : "O Tsukuyomi Infinito caiu sobre o mundo"}</b><span className="block text-xs text-stone-300">{w.closed_at && ago(w.closed_at, now)} · {won ? `${d.defs[w.villain ?? "obito"].name} foi derrotado no turno ${Math.min(TURNOS, w.turns.length)}` : `O inimigo resistiu aos ${TURNOS} turnos`}</span></Cena>
    <Fases d={d} w={w} />
    <p className="panel text-sm text-stone-300">{won ? "Por 3 dias, as vilas que lutaram têm a bênção da vitória: mais produção e mais felicidade." : "Por 3 dias o povo vive meio dormindo: menos produção e menos felicidade em todas as vilas."}{won ? " A Árvore Divina voltou a ser só uma raiz." : " A Árvore Divina perdeu força, mas não sumiu."}</p></div>
    <section className="panel space-y-3 self-start text-sm" data-premios><h2 className="font-bold">Sua vila</h2>{!m || m.refused ? <p className="text-stone-400">Sua vila ficou de fora desta guerra.</p> : <>
      {med && <div className="rounded-xl border p-3 text-center" style={{ borderColor: med.c + "88" }}><span className="text-xs text-stone-400">Medalha</span><b className="block font-ninja text-3xl" style={{ color: med.c }}>{med.l}</b><span className="text-xs text-stone-400">esforço {m.effort!.toLocaleString("pt-BR")}</span></div>}
      <p className="text-xs">Dano: <b>{fmt(m.dmg)}</b> · Turnos com ordens: <b>{m.managed}</b> · Recebido: <b className="text-amber-200">{fmt(m.paid)} ryō</b></p>{!!m.prizes?.length && <div><b className="text-xs">Prêmios</b><div className="mt-1 flex flex-wrap gap-1.5">{m.prizes.map((p, i) => <PremioTag key={i} p={p} s={s} />)}</div></div>}</>}</section></div>;
}

function Regras({ d }: { d: GrandeGuerra }) {
  const R: [string, string, string][] = [["alert", "Quando", "No último fim de semana da temporada, por 3 dias. O aviso chega 7 dias antes, no sino e no celular."], ["moradores", "Quem luta", "Todos os ninjas livres de todas as vilas ativas marcham sozinhos na hora marcada. O Kage pode recusar antes, mas perde pagamento e prêmios."], ["clock", "Como se luta", "São 12 turnos de 6 horas. Em cada um você escolhe a frente e o jeito de lutar. Quem não puder entrar luta mesmo assim, só que com menos força."], ["guerra", "O inimigo", "Primeiro o exército de Zetsus, depois a Akatsuki inteira reanimada e, no fim, Obito dos Seis Caminhos. Com a Árvore Divina cheia, é Madara quem aparece."], ["hospital", "O preço", "Ninjas se ferem e podem morrer. Segurar a linha corta as mortes pela metade; o tudo ou nada dobra."], ["lendario", "A vitória", "Todas as vilas que lutaram ganham fragmentos, recursos raros e 3 dias de produção maior. As que mais se esforçaram levam mais, e a melhor do mundo recebe uma relíquia."]];
  return <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]"><div className="grid content-start gap-2 sm:grid-cols-2">{R.map(([i, t, x]) => <div key={t} className="panel text-sm"><b className="flex items-center gap-2"><Icon name={i} size={16} />{t}</b><p className="mt-1 text-xs text-stone-400">{x}</p></div>)}</div><Arvore d={d} /></div>;
}
