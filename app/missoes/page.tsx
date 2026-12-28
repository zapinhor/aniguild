"use client";
import { horasMin, ritmo } from "@/lib/apoio";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DesignarMissao, EquipesAutomaticas } from "@/components/Automaticas";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { LeitoReservado, LeitosEscolha, type Leito } from "@/components/Leitos";
import { Patrulha } from "@/components/Patrulha";
import { BotaoRelatorio } from "@/components/Relatorio";
import { Avatar, Item, NinjaPicker, RushButton } from "@/components/ui";
import { useAntigos } from "@/components/useAntigos";
import { chanceMissao, COUNTRY_NAME, RANKS, facultyIds, hm, missionForm, rankName, soft, until, type Resident, type Team } from "@/lib/kv";

// Manda de uma vez toda equipe que está livre, cada uma na melhor missão que ela aguenta
function EnviarTodas({ prontas }: { prontas: number }) {
  const { act, toast } = useGame(), now = useNow(), [longa, setLonga] = useState(false), [min, setMin] = useState(70), [busy, setBusy] = useState(false), [foi, setFoi] = useState<{ team: string; mission: string; chance: number; ends_at: string }[]>([]);
  async function enviar() {
    setBusy(true); const r = await act<{ sent: typeof foi; left: number }>("kv_send_all", { p_long: longa, p_min: min }); setBusy(false);
    if (!r) return;
    setFoi(r.sent);
    if (r.sent.length) toast(`${r.sent.length} equipe${r.sent.length > 1 ? "s partiram" : " partiu"}.${r.left ? ` ${r.left} ficou na vila: nenhuma missão livre com ${min}% de chance.`.replace(" ficou", r.left > 1 ? " ficaram" : " ficou") : ""}`, "ok");
    else toast(`Nenhuma missão livre com pelo menos ${min}% de chance para as equipes prontas.`, "info");
  }
  return (
    <section className="panel mb-4" data-enviar-todas>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56"><h2 className="font-bold">Enviar todas as equipes</h2><p className="text-xs text-stone-400">Cada equipe vai para a melhor missão livre que ela aguenta. Quem está inscrito no exame só vai se voltar a tempo.</p></div>
        <div className="flex gap-1 rounded-lg border border-stone-800 p-1 text-xs">{([[false, "Rápidas"], [true, "Longas"]] as const).map(([v, l]) => <button key={l} aria-pressed={longa === v} title={v ? "Mais ryō por viagem: boas para a noite" : "Mais ryō por minuto: boas para quem está jogando"} onClick={() => setLonga(v)} className={`rounded-md px-2.5 py-1 ${longa === v ? "bg-red-900/70 text-red-50" : "text-stone-400"}`}>{l}</button>)}</div>
        <label className="flex items-center gap-2 text-xs text-stone-400">Chance mínima<select value={min} onChange={(e) => setMin(+e.target.value)} className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-stone-200">{[50, 60, 70, 80].map((x) => <option key={x} value={x}>{x}%</option>)}</select></label>
        <button className="btn" disabled={!prontas || busy} onClick={enviar}><Icon name="missoes" size={16} />{busy ? "Enviando…" : prontas ? `Enviar ${prontas} equipe${prontas > 1 ? "s" : ""}` : "Nenhuma equipe pronta"}</button>
      </div>
      {foi.length > 0 && <div className="mt-3 grid gap-1 border-t border-stone-800 pt-2 text-xs sm:grid-cols-2">{foi.map((x) => <div key={x.team} className="flex justify-between gap-2"><span className="min-w-0 truncate"><b className="text-orange-300">{x.team}</b> {x.mission}</span><span className="shrink-0 text-stone-400">{x.chance}% · {until(x.ends_at, now)}</span></div>)}</div>}
    </section>
  );
}

export default function Missoes() {
  const { state, act, toast } = useGame();
  const now = useNow();
  const s = state!;
  const torre = s.buildings.torre?.level ?? 1;
  const open = s.missions.filter((m) => !m.done);
  const active = new Set(open.map((m) => m.code));
  const sorted = Object.entries(s.defs.missions).sort(([, a], [, b]) => "DCBAS".indexOf(a.rank) - "DCBAS".indexOf(b.rank) || a.minutes - b.minutes);
  const [code, setCode] = useState<string>(() => sorted.find(([k, d]) => !active.has(k) && d.torre <= torre)?.[0] ?? "d_gato");
  const [tab, setTab] = useState<string>("todas");
  const [teamId, setTeamId] = useState<number | null>(null), [livre, setLivre] = useState(false), [grupo, setGrupo] = useState<number[]>([]), [leito, setLeito] = useState<Leito | null>(null);
  useEffect(() => setLeito(null), [code]);
  const md = s.defs.missions[code];
  const bonus = !!s.work?.until && new Date(s.work.until).getTime() > now, cap = (s.config.mission_cap ?? 0.85) + (bonus ? s.config.work_bonus ?? 0.05 : 0);
  const wait = (k: string) => { const x = s.cooldowns?.[k]; return x && new Date(x).getTime() > now ? x : null; };
  const biblio = s.buildings.biblioteca?.level ?? 0;
  const t = (x?: string | null) => (x ? new Date(x).getTime() : 0);
  // situação de cada equipe para a missão escolhida: vai o líder e quem estiver em condições (mesma regra do banco)
  const by = (id: number) => s.residents.find((r) => r.id === id && r.status === "morador");
  const why = (r?: Resident) => !r ? "vaga aberta" : t(r.busy_until) > now ? `fora ${until(r.busy_until!, now)}` : t(r.injured_until) > now ? `ferido ${until(r.injured_until!, now)}` : t(r.rest_until) > now ? `descansa ${until(r.rest_until!, now)}` : null;
  const has = (n: number | undefined, f: (r: Resident) => boolean, l: Resident[]) => l.filter(f).length >= (n ?? 0);
  // o que a missão exige do grupo (mesma regra do banco)
  const exige = (c: string, lead: Resident, go: Resident[]) => { const d = s.defs.missions[c], mem = go.filter((r) => r.id !== lead.id);
    return lead.rank < 2 && !"DC".includes(d.rank) ? "chunin só lidera rank D e C" : lead.rank < d.min_rank ? `exige líder ${RANKS[d.min_rank]}+` : mem.some((r) => r.rank < Math.min(d.min_rank - 1, 1)) ? `exige todos ${rankName(Math.min(d.min_rank - 1, 1))}+`
      : !has(d.chunin, (r) => r.rank >= 1, mem) ? `exige ${d.chunin} chunin(s) entre os membros` : !has(d.jonin, (r) => r.rank >= 2, mem) ? "exige mais 1 jounin além do líder" : !has(d.anbu, (r) => !!r.anbu, go) ? "exige um caçador ANBU" : null; };
  const conta = (c: string, go: Resident[]) => { const full = go.length === 4, power = go.reduce((a, r) => a + r.power, 0) * (s.village.country === "raio" ? 1.1 : 1) * (full ? 1.15 : 1);
    return { full, power, chance: Math.round(chanceMissao((power / s.defs.missions[c].diff) * 0.75 * (1 + (s.mods?.miss ?? 0)) * (1 + 0.05 * soft(biblio, 3, 0.2)), c === "d_gato" ? 0.97 : cap) * 100) }; };
  const info = (tm: Team) => {
    const lead = by(tm.leader_id), ms = tm.member_ids.map(by), all = [lead, ...ms], go = all.filter((r): r is Resident => !!r && !why(r)), mem = go.filter((r) => r.id !== tm.leader_id);
    const away = open.find((m) => m.team_id === tm.id);
    const block = away ? `em missão, volta em ${until(away.ends_at, now)}` : !lead ? "sem líder: edite a equipe" : lead.is_kage ? "o Kage não lidera: troque o líder na Academia" : why(lead) ? `líder ${why(lead)}` : !mem.length ? "nenhum membro disponível" : exige(code, lead, go);
    return { all, go, block, ...conta(code, go) };
  };
  // a equipe automática só parte completa, então a conta é com os quatro
  const plano = (tm: Team, c: string) => { const l = [by(tm.leader_id), ...tm.member_ids.map(by)], go = l.filter((r): r is Resident => !!r); return { chance: conta(c, go).chance, rule: go.length < 4 || !l[0] ? "equipe incompleta" : exige(c, l[0], go) }; };
  const picked = s.teams.find((x) => x.id === teamId) ?? null, pi = picked ? info(picked) : null;
  const ninjas = s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank >= 0);
  const resting = ninjas.filter((r) => t(r.rest_until) > now && t(r.busy_until) < now).sort((a, b) => t(a.rest_until) - t(b.rest_until));
  const busyHere = active.has(code);
  // grupo livre: jounin ou acima vai sozinho ou com outros; chunin lidera D e C e chama quem está sem equipe
  const emEquipe = new Set(s.teams.flatMap((x) => [x.leader_id, ...x.member_ids])), casa = new Set(facultyIds(s.village));
  const cabe = (r: Resident) => !r.is_kage && !r.medic && !casa.has(r.id) && (r.rank >= 2 || !emEquipe.has(r.id));
  const gs = grupo.map(by).filter((r): r is Resident => !!r && !why(r) && cabe(r)), chefe = [...gs].sort((a, b) => b.rank - a.rank || b.power - a.power)[0];
  const gBlock = !chefe ? "Escolha de 1 a 4 ninjas" : chefe.rank < 1 ? "o grupo precisa de um chunin ou jounin para liderar" : exige(code, chefe, gs), gChance = gs.length ? conta(code, gs).chance : 0;
  async function sendGroup() {
    const ok = await act("kv_hosp_go", { p_host: leito?.id ?? null, p_price: leito?.price ?? null, p_code: code, p_ids: gs.map((r) => r.id) }, `${gs.length === 1 ? chefe.name + " partiu" : `Grupo de ${chefe.name} partiu`}: ${md.name}.`);
    if (ok !== null) { setGrupo([]); const next = sorted.find(([k, d]) => k !== code && !active.has(k) && !wait(k) && d.torre <= torre); if (next) setCode(next[0]); }
  }
  const rel = useAntigos("m", s.missions.filter((m) => m.done), 8), done = rel.lista;
  const name = (id: number) => s.residents.find((r) => r.id === id)?.name ?? "—";

  const escolha = (n: number) => <LeitosEscolha key={code} code={code} n={n} risk={"DC".includes(md.rank) ? 0 : md.risk} sel={leito} onSel={setLeito} />;
  const custo = (n: number) => (leito && leito.price > 0 ? ` · leitos ${Math.round(leito.price * n)} ryō` : "");

  async function send() {
    const ok = await act("kv_hosp_go", { p_host: leito?.id ?? null, p_price: leito?.price ?? null, p_code: code, p_team: teamId }, `${picked?.name} partiu: ${md.name}.`);
    if (ok !== null) {
      setTeamId(null);
      const next = sorted.find(([k, d]) => k !== code && !active.has(k) && !wait(k) && d.torre <= torre);
      if (next) setCode(next[0]);
    }
  }

  return (
    <div>
      <h1 className="h1">Missões</h1>
      <p className="sub">Mande uma equipe montada na <Link href="/academia/" className="underline">Academia</Link> ou um <b>grupo livre</b>: jounins e acima saem sozinhos ou juntos, e chunins lideram até rank C. Cada missão recebe um grupo por vez, traz ryō e experiência e <b>acelera o treino</b> de quem vai. Na volta todos descansam. <b>A força da equipe decide</b>: com o poder igual à dificuldade a chance é de 75%, e com 2,5 vezes a dificuldade o sucesso é certo. A <Link href="/obra/" className="underline">obra do país</Link> soma {Math.round((s.config.work_bonus ?? 0.05) * 100)}%{bonus ? <> (valendo por mais {until(s.work!.until!, now)})</> : null}. Se der errado, quanto mais forte o ninja, menor o risco de ele se ferir. Ninguém morre em rank D e C; de B para cima, falhar pode matar, e um leito no <Link href="/hospital/?aba=leitos" className="underline">hospital de outra vila</Link> do caminho reduz esse risco.</p>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-emerald-300">{s.teams.filter((x) => !open.some((m) => m.team_id === x.id)).length}</b> equipe(s) na vila</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-red-300">{open.length}</b> grupo(s) em missão</span>
        <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1"><b className="text-sky-300">{resting.length}</b> descansando</span>
      </div>

      {s.teams.length > 0 && <EnviarTodas prontas={s.teams.filter((x) => !x.auto && !open.some((m) => m.team_id === x.id) && by(x.leader_id) && !why(by(x.leader_id)) && x.member_ids.some((id) => by(id) && !why(by(id)))).length} />}
      {s.teams.length > 0 && <EquipesAutomaticas><DesignarMissao plano={plano} /></EquipesAutomaticas>}
      <Patrulha />

      {open.length > 0 && (
        <div className="mb-4 space-y-2">
          {open.map((m) => {
            const d = s.defs.missions[m.code];
            const total = new Date(m.ends_at).getTime() - new Date(m.started_at).getTime();
            const pct = Math.min(100, ((now - new Date(m.started_at).getTime()) / total) * 100);
            return (
              <div key={m.id} className="panel p-3">
                <div className="flex items-center justify-between text-sm"><b>{m.team_name ? <span className="text-orange-300">{m.team_name} · </span> : null}{d.name}{m.auto && <span className="ml-1.5 rounded bg-sky-950 px-1.5 text-[10px] font-bold text-sky-300">automática</span>}</b><span className="flex shrink-0 items-center gap-1 text-amber-300"><Icon name="clock" size={14} />{until(m.ends_at, now)}</span></div>
                <div className="flex items-center justify-between gap-2 text-xs text-stone-500"><span className="truncate">{m.ninja_ids.map(name).join(", ")}</span>
                  <Link href={`/ao-vivo/?op=m${m.id}`} className="flex shrink-0 items-center gap-1 rounded-full bg-orange-600/20 px-2 py-0.5 font-semibold text-orange-300 hover:bg-orange-600/40"><Icon name="aovivo" size={12} />assistir</Link></div>
                {!!m.route?.length && <div className="mt-1 text-[11px] text-stone-500">Passa por {m.route.map((k) => COUNTRY_NAME[k] ?? k).join(" → ")}</div>}
                {m.hosp_name && <LeitoReservado nome={m.hosp_name} />}
                <div className="mt-2"><RushButton end={m.ends_at} now={now} scrolls={s.village.scrolls} label="Concluir agora" onClick={async () => { const r = await act<{ ok: boolean; casualty: string | null }>("kv_mission_now", { p_id: m.id }); if (r) toast(`${m.team_name ?? "A equipe"} ${r.ok ? "cumpriu a missão!" : "falhou na missão."}${r.casualty ? ` ${r.casualty}.` : ""}`, r.ok ? "ok" : "err"); }} /></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-red-600 transition-all" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2" data-tut="missoes-lista">
          <div className="flex flex-wrap gap-1.5">{[["todas", "Todas"], ["D", "D"], ["C", "C"], ["B", "B"], ["A", "A"], ["S", "S"], ["esp", "Equipe especial"]].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`chip ${tab === k ? "chip-on" : ""}`}>{l}</button>)}</div>
          {sorted.filter(([, d]) => tab === "todas" || d.rank === tab || (tab === "esp" && (d.chunin || d.jonin || d.anbu))).map(([k, d]) => {
            const locked = d.torre > torre;
            const running = open.find((m) => m.code === k);
            return (
              <button key={k} disabled={locked} onClick={() => { setCode(k); if (window.innerWidth < 768) document.getElementById("qual-equipe")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
                className={`w-full rounded-xl border p-3 text-left transition ${code === k ? "border-red-600 bg-red-950/40" : "border-stone-800 bg-stone-900/50 hover:border-stone-600"} disabled:opacity-40`}>
                <div className="flex items-center gap-2">
                  <span className={`grid h-7 w-7 place-items-center rounded-lg text-sm font-black ${({ D: "bg-emerald-900 text-emerald-200", C: "bg-amber-900 text-amber-200", B: "bg-orange-900 text-orange-200", A: "bg-red-900 text-red-200", S: "bg-fuchsia-900 text-fuchsia-200" } as Record<string, string>)[d.rank]}`}>{d.rank}</span>
                  <span className="font-semibold">{d.name}</span>
                  {running && <span className="ml-auto flex items-center gap-1 rounded-full bg-red-950 px-2 py-0.5 text-[10px] font-bold text-red-300"><Icon name="clock" size={11} />{running.team_name ?? "equipe"} · {until(running.ends_at, now)}</span>}
                  {!running && wait(k) && <span data-espera className="ml-auto flex items-center gap-1 rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-300"><Icon name="clock" size={11} />volta em {until(wait(k)!, now)}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-400">
                  <span>{ritmo(s) < 1 ? horasMin(d.minutes * ritmo(s)) : d.minutes >= 60 ? `${String(d.minutes / 60).replace(".", ",")}h` : `${d.minutes} min`}</span>
                  <span className="text-amber-300">+{d.ryo} ryō</span>
                  {d.food && <span>+{d.food} comida</span>}{d.wood && <span>+{d.wood} madeira</span>}{d.stone && <span>+{d.stone} pedra</span>}
                  <span>+{d.xp} XP</span><span className="text-emerald-300">treino +{(() => { const x = missionForm(d.xp, "DC".includes(d.rank) ? 0 : 2); return x < 10 ? x.toFixed(1).replace(".", ",") : Math.round(x); })()}%{"DC".includes(d.rank) ? " (genin)" : " (jounin)"}</span>
                  <span>dificuldade {d.diff}</span>
                  {d.risk > 0 && !"DC".includes(d.rank) && <span className="text-red-400">risco de morte {(d.risk * 100).toFixed(d.risk < 0.1 ? 1 : 0).replace(".0", "").replace(".", ",")}% se falhar</span>}
                  {d.risk >= 0.015 && <span title="Missões perigosas viajam por outros países. Vilas inimigas de lá podem atacar a equipe e roubar a recompensa." className="text-orange-300">pode ser emboscada no caminho</span>}
                  {d.prestige > 0 && <span className="text-amber-200">+{d.prestige} prestígio</span>}
                  {d.min_rank > 0 && <span>líder {RANKS[d.min_rank]}+{d.min_rank > 1 ? `, equipe ${rankName(Math.min(d.min_rank - 1, 1))}+` : ""}</span>}
                  {d.chunin && <span className="rounded bg-emerald-950 px-1.5 font-semibold text-emerald-300">{d.chunin} chunin{d.chunin > 1 ? "s" : ""} na equipe</span>}
                  {d.jonin && <span className="rounded bg-orange-950 px-1.5 font-semibold text-orange-300">líder + 1 jounin</span>}
                  {d.anbu && <span className="rounded bg-slate-800 px-1.5 font-semibold text-slate-200">1 caçador ANBU</span>}
                  {d.cool && <span>repete a cada {d.cool} dias</span>}
                  {locked && <span>Torre nível {d.torre}</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div id="qual-equipe" className="panel h-fit space-y-3 md:sticky md:top-20">
          <div className="text-xs text-stone-400">Missão: <b className="text-stone-100">{md.name}</b></div>
          {busyHere ? <p className="rounded-lg border border-red-900 bg-red-950/30 p-3 text-sm">Já tem um grupo nessa missão. Escolha outra da lista para mandar mais gente ao mesmo tempo.</p> : wait(code) ? <p className="rounded-lg border border-stone-700 bg-stone-950 p-3 text-sm">Essa missão é rara: volta em <b>{until(wait(code)!, now)}</b>. Missões rank A aparecem a cada 2 dias e rank S a cada 7.</p> : <>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Quem vai?</h2><div className="flex gap-1 rounded-lg border border-stone-800 p-1 text-xs">{([[false, "Equipe"], [true, "Grupo livre"]] as const).map(([v, l]) => <button key={l} aria-pressed={livre === v} onClick={() => setLivre(v)} className={`rounded-md px-2.5 py-1 ${livre === v ? "bg-red-900/70 text-red-50" : "text-stone-400"}`}>{l}</button>)}</div></div>
          {md.items && <div className="flex flex-wrap gap-2 text-sm">Leva: {Object.entries(md.items).map(([it, q]) => <Item key={it} k={it} need={q} s={s} />)}</div>}
          {livre ? <div className="space-y-2" data-grupo-livre>
            <p className="text-xs text-stone-400">{"DC".includes(md.rank) ? "Escolha 1 a 4: um jounin (ou acima) sozinho ou acompanhado, ou um chunin liderando genins e chunins sem equipe." : "Rank " + md.rank + ": o líder precisa ser jounin ou acima. Ele pode ir sozinho ou com outros."} Lidera quem tem a maior patente.</p>
            <NinjaPicker s={s} now={now} value={grupo} onChange={setGrupo} max={4} minAge={0} noTeams filter={cabe} note={(r) => (r.id === chefe?.id ? "lidera" : `treino ${Math.floor(r.form ?? 0)}%`)} />
            {escolha(gs.length)}
            {gs.length > 0 && gBlock && <p className="text-xs text-amber-300">Não dá ainda: {gBlock}.</p>}
            <button className="btn w-full" disabled={!!gBlock} onClick={sendGroup}>{gs.length ? `Enviar ${gs.length === 1 ? gs[0].name : `${gs.length} ninjas`}${gBlock ? "" : ` (${gChance}% de sucesso)`}${custo(gs.length)}` : "Escolha quem vai"}</button>
          </div> : <>
          {s.teams.length === 0 && <div className="rounded-lg border border-amber-800 bg-amber-950/30 p-3 text-sm">Você ainda não tem equipes. <Link href="/academia/" className="btn btn-sm mt-2">Montar a Equipe 1</Link></div>}
          <div className="space-y-2">
            {s.teams.map((tm) => {
              const x = info(tm), on = tm.id === teamId;
              return (
                <button key={tm.id} disabled={!!x.block} onClick={() => setTeamId(on ? null : tm.id)} className={`w-full rounded-xl border p-2.5 text-left ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"} disabled:opacity-50`}>
                  <div className="flex items-center justify-between gap-2 text-sm"><b>{tm.name}{tm.auto && <span className="ml-1.5 rounded bg-sky-950 px-1.5 text-[10px] font-bold text-sky-300">automática</span>}</b>
                    {x.block ? <span className="text-right text-[11px] text-stone-400">{x.block}</span> : <span className={`font-bold ${x.chance >= 70 ? "text-emerald-400" : x.chance >= 40 ? "text-amber-300" : "text-red-400"}`}>{x.chance}%</span>}</div>
                  <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[10px]">
                    {x.all.map((r, k) => <div key={k} className={`flex min-w-0 flex-col items-center gap-0.5 ${why(r) ? "opacity-50" : ""}`}>
                      {r ? <Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id) ?? null} size={k ? 30 : 34} /> : <span className="grid h-8 w-8 place-items-center rounded-full border border-dashed border-red-700 text-red-400">?</span>}
                      <span className="w-full truncate">{r?.name ?? "vaga"}</span><span className="w-full truncate text-stone-500">{why(r) ?? (k ? rankName(r!.rank) : "líder")}</span></div>)}
                  </div>
                </button>);
            })}
          </div>
          {pi && !pi.block && !pi.full && <p className="text-xs text-amber-300">Vão só {pi.go.length} ninjas: quem está fora de condições fica na vila, e a equipe perde o bônus de +15%.</p>}
          {escolha(pi && !pi.block ? pi.go.length : 0)}
          <button className="btn w-full" disabled={!pi || !!pi.block} onClick={send}>{picked ? `Enviar a ${picked.name}${pi && !pi.block ? ` (${pi.chance}% de sucesso)${custo(pi.go.length)}` : ""}` : "Escolha uma equipe"}</button></>}
          </>}
          {resting.length > 0 && (
            <div className="border-t border-stone-800 pt-2">
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">Descansando</div>
              <div className="space-y-0.5 text-xs">{resting.slice(0, 8).map((r) => (
                <div key={r.id} className="flex justify-between"><span>{r.name} <span className="text-stone-500">RES {r.def} · VEL {r.speed} · CHK {r.chakra}</span></span><span className="tabular-nums text-sky-300">{until(r.rest_until!, now)}</span></div>
              ))}</div>
            </div>
          )}
        </div>
      </div>

      {done.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-bold">Relatórios</h2>
          <div className="space-y-1.5 text-sm">
            {done.map((m) => (
              <div key={m.id} className={`rounded-lg border px-3 py-2 ${m.result?.ok ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
                <b>{m.result?.ok ? "Sucesso" : m.result?.ambush ? `Emboscada por ${m.result.ambush}` : "Falha"}</b> · {m.team_name ? `${m.team_name} · ` : ""}{s.defs.missions[m.code]?.name} <span className="text-xs text-stone-500">({m.result?.chance}% de chance · {m.ninja_ids.map(name).join(", ")})</span>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500"><span className="mr-auto tabular-nums">saiu {hm(m.started_at)} · voltou {hm(m.ends_at)}</span><BotaoRelatorio kind="m" id={m.id} />
                {m.team_id && s.teams.some((x) => x.id === m.team_id) && s.defs.missions[m.code] && <button className="btn-ghost btn-sm" data-repetir disabled={active.has(m.code) || open.some((x) => x.team_id === m.team_id) || !!wait(m.code)} title={active.has(m.code) ? "Já tem uma equipe nessa missão" : open.some((x) => x.team_id === m.team_id) ? "Essa equipe está em missão" : "Manda a mesma equipe na mesma missão"}
                  onClick={() => act("kv_send_mission", { p_code: m.code, p_team: m.team_id }, `${m.team_name} partiu de novo: ${s.defs.missions[m.code].name}.`)}>Repetir</button>}</div>
                {m.result?.casualty && <div className="text-xs text-red-300">{m.result.casualty}</div>}
              </div>
            ))}
          </div>
          {rel.tem && <button className="btn-ghost btn-sm mt-3 w-full" disabled={rel.busy} onClick={rel.mais}>Ver relatórios anteriores</button>}
        </div>
      )}
    </div>
  );
}
