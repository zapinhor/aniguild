"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Avatar, Bar, ClanTag, Attrs, Item, Traits } from "@/components/ui";
import { useRpc } from "@/components/useRpc";
import { BeastBanner } from "@/components/Beast";
import { ClanDistricts } from "@/components/Clans";
import { VillageScene } from "@/components/VillageScene";
import { MoodFace } from "@/components/Mood";
import { LEVELS, emotionOf, happinessFactors, levelOf, liveMood, thoughtNow } from "@/lib/mood";
import { computeProduction, fmtRate, type Mods } from "@/lib/production";
import { TIERS, rankName, roomOf, ago, age, fmt, happyColor, stock, until, JOB_LABEL, type GameState, type Resident } from "@/lib/kv";

export default function Vila() {
  const { state, act, toast } = useGame();
  const now = useNow();
  const [showFx, setShowFx] = useState(false);
  const s = state!;
  const v = s.village;
  const fx = useMemo(() => happinessFactors(s), [s]);
  const { data: mods } = useRpc<Mods>("kv_production");
  const P = useMemo(() => (mods ? computeProduction(s, mods, now) : null), [mods, s, now]);
  const travelers = s.residents.filter((r) => r.status === "viajante");
  const living = s.residents.filter((r) => r.status === "morador");
  const kage = living.find((r) => r.is_kage);
  const mood = useMemo(() => liveMood(s, now), [s, now]);
  const ap = mood.approval, trend = mood.trend;
  const sad = [...living].filter((r) => age(r) >= 6).sort((a, b) => (mood.happy.get(a.id) ?? 0) - (mood.happy.get(b.id) ?? 0))[0];
  const clan = (id: number | null) => s.clans.find((c) => c.id === id);
  const pregnant = living.filter((r) => r.pregnant_until);
  const room = roomOf(s);
  const lowFor = v.low_since ? (now - new Date(v.low_since).getTime()) / 86400000 : 0;

  return (
    <div className="space-y-4">
      <VillageScene />
      <ClanDistricts />
      <BeastBanner />
      {s.council.length > 0 && (
        <div className="panel space-y-2 border-amber-800/70">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="conselho" />Conselho da vila <span className="text-xs font-normal text-stone-500">pedidos expiram em 1 dia</span></h2>
          {s.council.map((c) => (
            <div key={c.id} className="kv-pop rounded-xl border border-stone-700 bg-stone-950 p-3">
              <p className="text-sm">{c.text}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button className="btn btn-sm" onClick={() => act("kv_council_answer", { p_id: c.id, p_accept: true }).then((r) => r && toast(String(r), "ok"))}>Atender</button>
                <button className="btn-ghost btn-sm" onClick={() => act("kv_council_answer", { p_id: c.id, p_accept: false }).then((r) => r && toast(String(r), "info"))}>Recusar</button>
                {c.code !== "vinganca" && <button className="btn-scroll" disabled={v.scrolls < 1} title={v.scrolls < 1 ? "Você não tem pergaminhos" : "Atende sem gastar recursos nem contrariar ninguém"} onClick={() => act("kv_council_answer", { p_id: c.id, p_accept: true, p_scroll: true }).then((r) => r && toast(String(r), "ok"))}><Icon name="convocar" size={14} />Atender sem gastar · 1</button>}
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
        <Link href="/moradores/" className="panel block border-red-800 bg-red-950/40 text-sm">Seu Kage se foi e a vila está sem comando. Abra um morador adulto e nomeie o sucessor: ele passa a ser você, e a escolha é definitiva.</Link>
      )}

      {/* Aprovação */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <div className="panel" data-tut="aprovacao">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-stone-500">Aprovação do Kage <span className="flex items-center gap-1 normal-case tracking-normal text-stone-400"><span className="kv-pulse h-1.5 w-1.5 rounded-full bg-red-500" />ao vivo</span></div>
            <div className="flex items-baseline gap-2"><span className="text-4xl font-black tabular-nums" style={{ color: happyColor(ap) }}>{ap.toFixed(2).replace(".", ",")}%</span>
              <span className={`text-sm font-semibold tabular-nums ${trend > 0.02 ? "text-emerald-400" : trend < -0.02 ? "text-red-400" : "text-stone-500"}`}>{trend > 0.02 ? "▲" : trend < -0.02 ? "▼" : "="} {Math.abs(trend).toFixed(1).replace(".", ",")}/h</span></div>
          </div>
          <button onClick={() => setShowFx(!showFx)} className="text-xs text-stone-400 underline-offset-2 hover:underline">{showFx ? "esconder" : "o que pesa?"}</button>
        </div>
        <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-stone-800">
          <div className="h-full rounded-full transition-all" style={{ width: `${ap}%`, background: happyColor(ap) }} />
          {[15, 25, 40].map((t) => <div key={t} className="absolute top-0 h-full w-px bg-stone-950" style={{ left: `${t}%` }} />)}
        </div>
        <div className="relative mt-1 h-3 text-[10px] text-stone-600">
          {[[15, "golpe"], [25, "deserção"], [40, "protestos"]].map(([t, l]) => <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${t}%` }}>{l}</span>)}
        </div>
        {ap < 40 && (
          <p className={`mt-2 text-sm ${ap < 15 ? "text-red-400 kv-pulse" : ap < 25 ? "text-orange-400" : "text-amber-300"}`}>
            {ap < 15 ? `GOLPE EM ${Math.max(0, 3 - lowFor).toFixed(1)} DIAS se a aprovação não subir acima de 15%.`
              : ap < 25 ? "Ambiciosos estão desertando e levando parentes." : "Protestos nas ruas: a produção caiu 10%."}
          </p>
        )}
        {showFx && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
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

      {/* Felicidade dos moradores */}
      <div className="panel flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div><div className="text-xs uppercase tracking-wider text-stone-500">Felicidade dos moradores</div>
            <div className="flex items-center gap-2"><MoodFace e={LEVELS[levelOf(mood.avg)]} size={34} /><span className="text-4xl font-black tabular-nums" style={{ color: happyColor(mood.avg) }}>{mood.avg.toFixed(1).replace(".", ",")}%</span></div></div>
          <Link href="/moradores/" className="text-xs text-stone-400 underline-offset-2 hover:underline">ver cada um</Link>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-800">
          {[...LEVELS].reverse().map((l) => { const n = living.filter((r) => levelOf(mood.happy.get(r.id) ?? 0) === l.level).length; return n ? <div key={l.key} title={`${l.label}: ${n}`} style={{ width: `${(n / living.length) * 100}%`, background: l.color }} /> : null; })}
        </div>
        <div className="grid grid-cols-5 gap-1 text-center text-[11px]">
          {[...LEVELS].reverse().map((l) => <div key={l.key} className="flex flex-col items-center gap-0.5"><MoodFace e={l} size={22} /><b className="tabular-nums">{living.filter((r) => levelOf(mood.happy.get(r.id) ?? 0) === l.level).length}</b><span className="text-stone-500">{l.label}</span></div>)}
        </div>
        {sad && <div className="flex items-start gap-2 border-t border-stone-800 pt-2 text-xs"><MoodFace e={emotionOf(sad, mood.happy.get(sad.id) ?? 0, now)} size={20} /><p className="text-stone-300"><b>{sad.name}</b> é quem está menos feliz: <i>“{thoughtNow(sad, s, mood.happy.get(sad.id) ?? 0, now)}”</i></p></div>}
      </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Produção e conselho */}
        <div className="panel space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-bold">Produção por hora</h2><Link href="/recursos/" className="text-xs text-red-400 hover:underline">detalhes e trabalhadores →</Link></div>
          {!P ? <p className="text-sm text-stone-500">Calculando…</p> : (
            <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              {P.keys.map((k) => {
                const n = P.net(k);
                return (
                  <Link key={k} href="/recursos/" className="rounded-lg bg-stone-950 p-2 hover:bg-stone-800">
                    <div className="flex items-center justify-between gap-1"><Item k={k} bare s={s} /><span className="text-[10px] tabular-nums text-stone-500">{fmt(stock(v, k))}</span></div>
                    <div className={`font-bold tabular-nums ${n < 0 ? "text-red-400" : n > 0 ? "text-emerald-400" : "text-stone-500"}`}>{fmtRate(n)}<span className="text-[10px] font-normal text-stone-500">/h</span></div>
                    <div className="text-[10px] text-stone-500">{k === "ryo" ? `impostos ${v.tax}%` : `${P.rate[k]?.who.length ?? 0} trabalhando`}</div>
                  </Link>
                );
              })}
            </div>
          )}
          {P && P.net("food") < 0 && <p className="text-xs text-red-400">A vila come mais do que produz ({P.eat.toFixed(2)}/h): coloque mais agricultores ou pescadores. Estoque dura {(() => { const h = v.food / -P.net("food"); return h > 48 ? `${Math.floor(h / 24)} dia(s)` : `${Math.floor(h)} hora(s)`; })()}.</p>}
          <div className="border-t border-stone-800 pt-3" data-tut="imposto">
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
        <div className="panel space-y-3" data-tut="viajantes">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold"><Icon name="traveler" />Entrada da vila</h2>
            <span className="text-xs text-stone-500">próxima leva em {until(v.next_traveler_at, now)}</span>
          </div>
          {travelers.length === 0 && <p className="text-sm text-stone-500">Ninguém esperando. Viajantes chegam em levas de 2 a 5 (até {s.config.traveler_queue ?? 10} na fila); no começo a cada 30 minutos, depois mais espaçado.</p>}
          <div className={`rounded-lg px-3 py-2 text-xs ${room <= 0 ? "border border-red-800 bg-red-950/40 text-red-200" : "bg-stone-900 text-stone-400"}`}>
            {room > 0 ? <>Vagas livres: <b className="text-emerald-300">{room}</b></> : <>A vila está cheia ({living.length}/{living.length + room}). <Link href="/construcoes/" className="font-bold underline">Construa mais casas</Link> para receber moradores.</>}
          </div>
          {travelers.length > 1 && room > 0 && <button className="btn mb-2 w-full" onClick={() => act("kv_traveler_all", {}, `${Math.min(room, travelers.length)} viajantes agora moram na vila!`)}><Icon name="moradores" />{room >= travelers.length ? `Aceitar todos (${travelers.length})` : `Aceitar os ${room} mais fortes`}</button>}
          {travelers.map((t) => <Traveler key={t.id} full={room <= 0} r={t} clan={clan(t.clan_id)} onAnswer={(ok) => act("kv_traveler", { p_id: t.id, p_accept: ok }, ok ? `${t.name} agora mora na vila.` : `${t.name} seguiu viagem.`)} />)}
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

function Traveler({ r, clan, full, onAnswer }: { r: Resident; full: boolean; clan?: ReturnType<GameState["clans"]["find"]>; onAnswer: (ok: boolean) => void }) {
  return (
    <div className={`kv-pop rounded-xl border border-stone-700 bg-stone-950 p-3 ${r.tier === 5 ? "kv-god-card" : ""}`}>
      {TIERS[r.tier] && <div className="mb-2 text-[11px] font-bold uppercase tracking-widest" style={{ color: TIERS[r.tier]!.color }}>{r.tier === 5 ? "Um deus shinobi está na porta da vila!" : `Personagem ${TIERS[r.tier]!.label.toLowerCase()}`}</div>}
      <div className="flex items-center gap-3">
        <Avatar r={r} clan={clan} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{r.name} <span className="text-xs font-normal text-stone-500">{Math.floor(r.age)} anos{r.role === "ninja" ? (r.rank < 0 ? " · quer entrar na academia" : ` · ${rankName(r.rank)}`) : ""}</span></div>
          <div className="flex flex-wrap gap-1"><ClanTag clan={clan} kekkei={r.kekkei} /><Traits traits={r.traits} /></div>
        </div>
      </div>
      <div className="mt-2"><Attrs r={r} compact /></div>
      {clan?.kekkei_desc && <p className="mt-1 text-[11px] text-amber-200/80">{clan.kekkei_desc}</p>}
      <div className="mt-2 flex gap-2">
        <button className="btn btn-sm flex-1" disabled={full} onClick={() => onAnswer(true)}>{full ? "Vila cheia" : "Aceitar"}</button>
        <button className="btn-ghost btn-sm flex-1" onClick={() => onAnswer(false)}>Recusar</button>
      </div>
    </div>
  );
}
