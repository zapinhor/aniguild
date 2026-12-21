"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Avatar, Bar, ClanTag, Attrs, Traits } from "@/components/ui";
import { ago, age, fmt, happyColor, until, JOB_LABEL, type GameState, type Resident } from "@/lib/kv";

// Mesmo cálculo do banco (kv_process), só para mostrar ao jogador o que pesa na felicidade.
function happinessFactors(s: GameState) {
  const v = s.village;
  const res = s.residents.filter((r) => r.status === "morador");
  const pop = res.length;
  const cap = (s.buildings.casa?.level ?? 0) * (s.config.house_capacity ?? 10);
  const police = res.filter((r) => r.job === "policial" && age(r) >= 16).length;
  const temple = s.buildings.templo?.level ?? 0;
  const starvingDays = v.starving_since ? Math.max(1, Math.ceil((Date.now() - new Date(v.starving_since).getTime()) / 86400000)) : 0;
  return [
    { label: "Comida", value: v.starving_since ? -3 * starvingDays : 10, hint: v.starving_since ? "A comida acabou!" : "Todos comem" },
    { label: "Moradia", value: pop > cap ? -10 : 5, hint: pop > cap ? `Superlotação: ${pop}/${cap}` : `${pop}/${cap} vagas` },
    { label: "Segurança", value: pop < 15 ? 5 : police >= Math.ceil(pop / 50) ? 10 : -5, hint: pop < 15 ? "Vila pequena e tranquila" : `${police} policial(is)` },
    { label: "Impostos", value: v.tax === 0 ? 10 : v.tax <= 20 ? 0 : -5 * Math.ceil((v.tax - 20) / 10), hint: `${v.tax}%` },
    { label: "Templo", value: temple * 5, hint: temple ? `nível ${temple}` : "sem templo" },
  ];
}

function production(s: GameState) {
  const v = s.village;
  const res = s.residents.filter((r) => r.status === "morador");
  const adults = res.filter((r) => age(r) >= 16);
  const cf = v.country === "fogo" ? 1.1 : v.country === "vento" ? 0.8 : v.country === "terra" ? 0.9 : 1;
  const out = { food: 0, wood: 0, stone: 0, ryo: (adults.length * (s.config.income_per_adult ?? 50) * v.tax) / 100 };
  const farm = s.buildings.fazenda?.level ?? 0;
  for (const r of adults) {
    if (r.role !== "civil" || !r.job) continue;
    const j = s.defs.jobs[r.job]; if (j?.res !== "food" && j?.res !== "wood" && j?.res !== "stone") continue;
    let m = (1 + r[j.attr] / 100) * (0.7 + (0.6 * r.happiness) / 100);
    if (r.traits.includes("preguicoso")) m *= 0.7;
    if (r.traits.includes("prodigio")) m *= 1.1;
    if (v.approval < 40) m *= 0.9;
    let a = j.base * m;
    if (r.job === "agricultor") a *= cf * (1 + 0.2 * farm);
    if (r.job === "pescador" && v.country === "agua") a *= 1.1;
    if (r.job === "mineiro" && v.country === "terra") a *= 1.1;
    out[j.res] += a;
  }
  out.food -= (adults.length + (res.length - adults.length) * 0.5) * (s.config.food_per_resident ?? 1);
  return out;
}

const TUTORIAL = [
  { n: 0, text: "Coloque 2 moradores como agricultores e 1 como construtor, depois construa uma casa.", href: "/moradores/" },
  { n: 1, text: "Um viajante vai chegar na entrada da vila. Aceite ou recuse.", href: "/" },
  { n: 2, text: "Case um casal compatível: os filhos herdam atributos e a kekkei genkai do clã.", href: "/casamentos/" },
  { n: 3, text: "Mande seu Kage na missão rank D de 5 minutos para ganhar ryō.", href: "/missoes/" },
];

export default function Vila() {
  const { state, act, now, toast } = useGame();
  const [showFx, setShowFx] = useState(false);
  const s = state!;
  const v = s.village;
  const fx = useMemo(() => happinessFactors(s), [s]);
  const prod = useMemo(() => production(s), [s]);
  const travelers = s.residents.filter((r) => r.status === "viajante");
  const living = s.residents.filter((r) => r.status === "morador");
  const kage = living.find((r) => r.is_kage);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id);
  const missionsDone = s.missions.length > 0;
  const step = v.tutorial === 3 && missionsDone ? 4 : v.tutorial;
  const tut = TUTORIAL.find((t) => t.n === step);
  const pregnant = living.filter((r) => r.pregnant_until);
  const lowFor = v.low_since ? (now - new Date(v.low_since).getTime()) / 86400000 : 0;

  return (
    <div className="space-y-4">
      {tut && (
        <Link href={tut.href} className="panel flex items-center gap-3 border-amber-800 bg-amber-950/30 hover:border-amber-600">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-700 text-sm font-black">{step + 1}</span>
          <div className="text-sm"><div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Primeiros passos</div>{tut.text}</div>
        </Link>
      )}
      {s.council.length > 0 && (
        <div className="panel space-y-2 border-amber-800/70">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="conselho" />Conselho da vila <span className="text-xs font-normal text-stone-500">pedidos expiram em 1 dia</span></h2>
          {s.council.map((c) => (
            <div key={c.id} className="kv-pop rounded-xl border border-stone-700 bg-stone-950 p-3">
              <p className="text-sm">{c.text}</p>
              <div className="mt-2 flex items-center gap-2">
                <button className="btn btn-sm" onClick={() => act("kv_council_answer", { p_id: c.id, p_accept: true }).then((r) => r && toast(String(r), "ok"))}>Atender</button>
                <button className="btn-ghost btn-sm" onClick={() => act("kv_council_answer", { p_id: c.id, p_accept: false }).then((r) => r && toast(String(r), "info"))}>Recusar</button>
                <span className="ml-auto text-[11px] text-stone-500">{until(c.expires_at, now)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {v.protected_until && new Date(v.protected_until).getTime() > now && (
        <p className="flex items-center gap-2 text-xs text-sky-300"><Icon name="shield" size={14} />Vila protegida contra ataques por mais {until(v.protected_until, now)}.</p>
      )}
      {!kage && (
        <Link href="/moradores/" className="panel block border-red-800 bg-red-950/40 text-sm">A vila está sem Kage. Abra um morador adulto e nomeie o sucessor.</Link>
      )}

      {/* Aprovação */}
      <div className="panel">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wider text-stone-500">Aprovação do Kage</div>
            <div className="text-4xl font-black" style={{ color: happyColor(v.approval) }}>{Math.round(v.approval)}%</div>
          </div>
          <button onClick={() => setShowFx(!showFx)} className="text-xs text-stone-400 underline-offset-2 hover:underline">{showFx ? "esconder" : "o que pesa?"}</button>
        </div>
        <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-stone-800">
          <div className="h-full rounded-full transition-all" style={{ width: `${v.approval}%`, background: happyColor(v.approval) }} />
          {[15, 25, 40].map((t) => <div key={t} className="absolute top-0 h-full w-px bg-stone-950" style={{ left: `${t}%` }} />)}
        </div>
        <div className="relative mt-1 h-3 text-[10px] text-stone-600">
          {[[15, "golpe"], [25, "deserção"], [40, "protestos"]].map(([t, l]) => <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${t}%` }}>{l}</span>)}
        </div>
        {v.approval < 40 && (
          <p className={`mt-2 text-sm ${v.approval < 15 ? "text-red-400 kv-pulse" : v.approval < 25 ? "text-orange-400" : "text-amber-300"}`}>
            {v.approval < 15 ? `GOLPE EM ${Math.max(0, 3 - lowFor).toFixed(1)} DIAS se a aprovação não subir acima de 15%.`
              : v.approval < 25 ? "Ambiciosos estão desertando e levando parentes." : "Protestos nas ruas: a produção caiu 10%."}
          </p>
        )}
        {showFx && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
            {fx.map((f) => (
              <div key={f.label} className="rounded-lg bg-stone-950 p-2">
                <div className="text-[11px] text-stone-500">{f.label}</div>
                <div className={`font-bold ${f.value > 0 ? "text-emerald-400" : f.value < 0 ? "text-red-400" : "text-stone-400"}`}>{f.value > 0 ? "+" : ""}{f.value}</div>
                <div className="text-[10px] text-stone-500">{f.hint}</div>
              </div>
            ))}
            <p className="col-span-full text-[11px] text-stone-500">Base 45 + fatores, mais o humor de cada um (casamentos, luto, festivais). Líderes de clã pesam 3× na aprovação.</p>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Produção e conselho */}
        <div className="panel space-y-3">
          <h2 className="font-bold">Produção por dia</h2>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {([["ryo", "Ryō (impostos)", "#fbbf24"], ["food", "Comida", "#a3e635"], ["wood", "Madeira", "#d97706"], ["stone", "Pedra", "#a8a29e"]] as const).map(([k, l, c]) => (
              <div key={k} className="flex items-center gap-2 rounded-lg bg-stone-950 p-2">
                <span style={{ color: c }}><Icon name={k} /></span>
                <div><div className="text-[11px] text-stone-500">{l}</div>
                  <div className={`font-bold tabular-nums ${prod[k] < 0 ? "text-red-400" : ""}`}>{prod[k] >= 0 ? "+" : ""}{prod[k].toFixed(k === "food" ? 1 : 0)}</div></div>
              </div>
            ))}
          </div>
          {prod.food < 0 && <p className="text-xs text-red-400">A comida não fecha a conta: coloque mais agricultores ou pescadores. Estoque dura {Math.floor(v.food / -prod.food)} dia(s).</p>}
          <div className="border-t border-stone-800 pt-3">
            <div className="flex items-center justify-between text-sm"><span>Imposto</span><span className="font-bold">{v.tax}%</span></div>
            <input type="range" min={0} max={60} step={5} defaultValue={v.tax} key={v.tax} className="w-full accent-red-600"
              onMouseUp={(e) => act("kv_set_tax", { p_tax: +(e.target as HTMLInputElement).value }, "Imposto alterado.")}
              onTouchEnd={(e) => act("kv_set_tax", { p_tax: +(e.target as HTMLInputElement).value }, "Imposto alterado.")}
              onKeyUp={(e) => act("kv_set_tax", { p_tax: +(e.target as HTMLInputElement).value }, "Imposto alterado.")} />
            <p className="text-[11px] text-stone-500">0% deixa o povo feliz (+10). Acima de 20%, cada 10% custa −5 de felicidade.</p>
          </div>
          <button className="btn-ghost btn-sm w-full" onClick={() => act("kv_festival", {}, "Festival realizado!")}>
            <Icon name="fest" size={16} />Festival na praça ({fmt(40 * living.length)} ryō, {2 * living.length} comida)
          </button>
        </div>

        {/* Viajantes */}
        <div className="panel space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold"><Icon name="traveler" />Entrada da vila</h2>
            <span className="text-xs text-stone-500">próximo em {until(v.next_traveler_at, now)}</span>
          </div>
          {travelers.length === 0 && <p className="text-sm text-stone-500">Ninguém esperando. Chega um viajante a cada 3 horas (até 4 na fila).</p>}
          {travelers.map((t) => <Traveler key={t.id} r={t} clan={clan(t.clan_id)} onAnswer={(ok) => act("kv_traveler", { p_id: t.id, p_accept: ok }, ok ? `${t.name} agora mora na vila.` : `${t.name} seguiu viagem.`)} />)}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel">
          <h2 className="mb-2 flex items-center gap-2 font-bold"><Icon name="baby" />Família</h2>
          <div className="space-y-1 text-sm text-stone-300">
            <div>{living.length} moradores vivos · {living.filter((r) => age(r) < 16).length} crianças · {s.dead} mortos ou desertores</div>
            <div>{v.record?.births ?? 0} nascimentos nesta era · geração mais nova: {Math.max(...living.map((r) => r.generation))}ª</div>
            {pregnant.map((p) => <div key={p.id} className="text-pink-300">{p.name} está grávida — nasce em {until(p.pregnant_until, now)}</div>)}
          </div>
          <Link href="/casamentos/" className="mt-3 inline-block text-sm text-red-400 hover:underline">Ver casais sugeridos →</Link>
        </div>
        <div className="panel">
          <h2 className="mb-2 flex items-center gap-2 font-bold"><Icon name="moradores" />Trabalho</h2>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {Object.entries(living.filter((r) => age(r) >= 16).reduce<Record<string, number>>((a, r) => {
              const k = r.role === "ninja" ? "Ninjas" : r.job ? JOB_LABEL[r.job] : "Desocupados"; a[k] = (a[k] ?? 0) + 1; return a;
            }, {})).map(([k, n]) => <span key={k} className={`rounded-full px-2.5 py-1 ${k === "Desocupados" ? "bg-amber-950 text-amber-300" : "bg-stone-800"}`}>{k}: {n}</span>)}
          </div>
          <Link href="/moradores/" className="mt-3 inline-block text-sm text-red-400 hover:underline">Distribuir trabalho →</Link>
        </div>
      </div>

      <div className="panel">
        <h2 className="mb-2 flex items-center gap-2 font-bold"><Icon name="scroll" />Crônica da vila</h2>
        <ul className="space-y-1.5 text-sm">
          {s.log.map((l) => (
            <li key={l.id} className="flex gap-2">
              <span className="w-16 shrink-0 text-[11px] leading-5 text-stone-600">{ago(l.at, now)}</span>
              <span className={l.kind === "morte" || l.kind === "desercao" || l.kind === "golpe" ? "text-red-300" : l.kind === "nascimento" ? "text-pink-200" : l.kind === "casamento" ? "text-amber-200" : "text-stone-300"}>{l.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Traveler({ r, clan, onAnswer }: { r: Resident; clan?: ReturnType<GameState["clans"]["find"]>; onAnswer: (ok: boolean) => void }) {
  return (
    <div className="kv-pop rounded-xl border border-stone-700 bg-stone-950 p-3">
      <div className="flex items-center gap-3">
        <Avatar r={r} clan={clan} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{r.name} <span className="text-xs font-normal text-stone-500">{Math.floor(r.age)} anos</span></div>
          <div className="flex flex-wrap gap-1"><ClanTag clan={clan} kekkei={r.kekkei} /><Traits traits={r.traits} /></div>
        </div>
      </div>
      <div className="mt-2"><Attrs r={r} compact /></div>
      {clan?.kekkei_desc && <p className="mt-1 text-[11px] text-amber-200/80">{clan.kekkei_desc}</p>}
      <div className="mt-2 flex gap-2">
        <button className="btn btn-sm flex-1" onClick={() => onAnswer(true)}>Aceitar</button>
        <button className="btn-ghost btn-sm flex-1" onClick={() => onAnswer(false)}>Recusar</button>
      </div>
    </div>
  );
}
