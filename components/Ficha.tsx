"use client";
// Ficha completa de um morador (atributos, genes, treino, golpes e família). Usada nos Moradores e na Academia.
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { rpc } from "@/lib/supabase";
import { RumoKage, Treino, TreinoSannin } from "@/components/Evolucao";
import { DotePainel } from "@/components/Dote";
import { OlhoPainel } from "@/components/Olho";
import { PoderTag, PoderesPainel } from "@/components/Poderes";
import { Attrs, ClanTag, Modal, RetratoGrande, SpecTag, Traits, Bar } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { RelicIcon } from "@/components/RelicIcon";
import { TIER, fxText, relicDef } from "@/lib/relics";
import Link from "next/link";
import { PurityTag } from "@/components/Clans";
import { Genes } from "@/components/Genes";
import { DismissNinjas, canDismiss } from "@/components/Jobs";
import { FamilyTree } from "@/components/FamilyTree";
import { BotaoFav } from "@/components/Favoritos";
import { FotoMorador } from "@/components/FotoMorador";
import { useTemFoto } from "@/lib/fotos";
import { Elements, JutsuList, type Kit } from "@/components/Jutsus";
import { FN_LABEL, WORK_MAX, fitColor, fitness, workBonus, workHours, workLevel, workNext, type Fn } from "@/lib/work";
import { MoodFace } from "@/components/Mood";
import { emotionOf, liveMood, thoughtsOf } from "@/lib/mood";
import { FORMAS, comBesta } from "@/lib/jin";
import { ATTRS, ATTR_LABEL, ATTR_SHORT, JOB_DESC, JOB_LABEL, age, daysTo, happyColor, TIERS, inDays, nextRank, rankName, rankXp, roleLabel, sageOf, statusOf, trainOf, until, type Resident } from "@/lib/kv";

type Full = Resident & { kit?: Kit };

export function Ficha({ id, onClose, onOpen }: { id: number; onClose: () => void; onOpen: (id: number) => void }) {
  const { state, act } = useGame();
  const now = useNow();
  const [full, setFull] = useState<Full | null>(null);
  const [tab, setTab] = useState<"ficha" | "familia">("ficha"), [leave, setLeave] = useState(false), [foto, setFoto] = useState(false), temFoto = useTemFoto(id);
  const s = state!;
  const live = s.residents.find((r) => r.id === id);
  useEffect(() => setFoto(false), [id]);
  useEffect(() => { setFull(null); rpc<Full>("kv_resident", { p_id: id }).then(setFull).catch(() => { if (!live) onClose(); }); }, [id, live?.job, live?.role, live?.spouse_id, live?.is_kage, live?.olho?.s, live?.olho?.c, live?.portao?.g, live?.portao?.m, (live?.selo?.c ?? 0) >= 100, live?.dote?.s]);
  const r = live ?? full;
  const clan = (cid: number | null) => s.clans.find((c) => c.id === cid) ?? null;
  if (!r) return <Modal open onClose={onClose} title="…"><p className="text-stone-500">Carregando…</p></Modal>;
  const c = clan(r.clan_id);
  const adult = age(r) >= 16;
  const st = statusOf(r as Resident, now);
  const h = live ? liveMood(s, now).happy.get(id) ?? r.happiness : r.happiness;
  const emo = emotionOf(r as Resident, h, now), thoughts = live ? thoughtsOf(live, s, h, now).slice(0, 3) : [];
  const team = s.teams.find((t) => t.leader_id === id || t.member_ids.includes(id));
  const xpNext = r.role === "ninja" ? rankXp(r.rank) : null, treino = live ? trainOf(s, live) : null, sannin = live ? sageOf(s, live) : null;
  const items = s.village.items ?? {};

  async function setJob(role: "civil" | "ninja", job: string | null) { await act("kv_assign", { p_id: r!.id, p_role: role, p_job: job }, role === "ninja" ? (r!.rank < 0 ? `${r!.name} entrou na academia ninja.` : `${r!.name} agora é ninja.`) : job ? `${r!.name} agora trabalha como ${JOB_LABEL[job]}.` : `${r!.name} está sem trabalho.`); }

  if (foto && live) return <Modal open onClose={onClose} title={`Fotos de ${r.name}`}><FotoMorador r={live} onDone={() => setFoto(false)} /></Modal>;
  return (
    <Modal open wide={tab === "familia"} onClose={onClose} title={r.name}>
      <div className="mb-3 flex gap-1.5">{([["ficha", "Ficha e jutsus"], ["familia", "Árvore da família"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`chip ${tab === k ? "chip-on" : ""}`}>{l}</button>)}</div>
      {tab === "familia" ? <FamilyTree id={id} clan={clan} onOpen={onOpen} /> : <>
      <div className="flex items-start gap-3">
        <RetratoGrande r={r} clan={c} size={72} />
        <div className="min-w-0 flex-1 space-y-1">
          {(r as Resident).is_legend && <div className="text-xs font-bold text-amber-300">LENDÁRIO do anime · não deserta · filhos com sangue lendário</div>}
          {(r as Resident).char_id && !(r as Resident).is_legend && <div className="text-xs font-semibold" style={{ color: TIERS[(r as Resident).tier]?.color ?? "#7dd3fc" }}>{TIERS[(r as Resident).tier] ? `${TIERS[(r as Resident).tier]!.label} · personagem do anime` : "Personagem do anime"}</div>}
          <div className="text-sm text-stone-400">{Math.floor(age(r))} anos · {roleLabel(r as Resident)} · {r.generation}ª geração{st ? ` · ${st}` : ""}</div>
          {r.status === "morador" && !r.char_id && age(r) < 25 && (() => { const a = age(r), alvo = a < 12 ? 12 : a < 16 ? 16 : 25; return <div className="text-[11px] text-sky-300">Cresce {a < 12 ? 4 : 2} anos por dia: faz {alvo} em {until(new Date(now + (daysTo(alvo) - daysTo(a)) * 86400000).toISOString(), now)}.</div>; })()}
          <div className="flex flex-wrap items-center gap-1"><ClanTag clan={c} kekkei={r.kekkei} kekkei2={r.kekkei2} olho={r.olho} id={r.id} /><PoderTag r={r} /><PurityTag r={r} long /></div>
          <div className="flex flex-wrap items-center gap-1"><SpecTag r={r} /><Traits traits={r.traits} /></div>
          {c?.kekkei_desc && !c.poder?.d && r.kekkei === c.kekkei && <p className="text-[11px] text-amber-200/80">{c.kekkei_desc}</p>}
        </div>
        <div className="text-right">
          <div className="text-lg font-bold" style={{ color: happyColor(h) }}>{Math.round(h)}%</div>
          <div className="text-[10px] text-stone-500">felicidade</div>
        </div>
      </div>
      {live?.status === "morador" && <div className="mt-3 flex flex-wrap gap-2"><BotaoFav r={live} texto />{!live.loan_from && <button data-trocar-foto className="btn-ghost btn-sm" onClick={() => setFoto(true)}><Icon name="camera" size={16} />{temFoto ? "Trocar ou tirar fotos" : "Escolher fotos"}</button>}</div>}
      {thoughts.length > 0 && r.status === "morador" && (
        <div className="mt-3 flex gap-3 rounded-xl border border-stone-800 bg-stone-900 p-3">
          <div className="flex w-16 shrink-0 flex-col items-center gap-1 text-center text-[11px] font-semibold" style={{ color: emo.color }}><MoodFace e={emo} size={34} />{emo.label}</div>
          <div className="space-y-1 text-sm italic">{thoughts.map((t, i) => <p key={t} className={i ? "text-xs text-stone-500" : "text-stone-200"}>“{t}”</p>)}</div>
        </div>
      )}

      <div className="mt-4"><Attrs r={r as Resident} /></div>
      {live?.jin && <Link href="/jinchuuriki/" data-jin className="mt-3 block rounded-lg border border-orange-700 bg-orange-950/20 p-2.5 text-xs hover:border-orange-500"><span className="flex items-center justify-between gap-2"><b className="flex items-center gap-1.5 text-sm text-orange-200"><Icon name="besta" size={15} />Jinchuuriki{s.besta ? ` de ${s.besta.name}` : ""}</b><span className="underline">acompanhar</span></span>
        <span className="mt-0.5 block text-stone-300">{FORMAS[live.jin.s - 1].nome} · controle {Math.round(live.jin.c)}% · amizade {Math.round(live.jin.b)}%{live.jin.w ? <b className="text-red-300"> · a besta quer sair</b> : ""}</span>
        <span className="mt-1.5 grid grid-cols-3 gap-x-3 gap-y-0.5 tabular-nums sm:grid-cols-6">{ATTRS.map((a) => <span key={a} className="flex justify-between gap-1"><span className="text-stone-400">{ATTR_SHORT[a]}</span><b className="text-emerald-300">{comBesta(live[a], live.jin!.m, a)}</b></span>)}</span><span className="mt-1 block text-[11px] text-stone-500">Atributos com a força da besta. Os de cima são os da própria pessoa.</span></Link>}
      {live?.raposa ? <Link href="/passe/?aba=kurama" data-raposa className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-orange-600 bg-gradient-to-r from-orange-950/60 to-stone-950 p-2.5 text-xs hover:border-orange-400"><span><b className="flex items-center gap-1.5 text-sm text-orange-200"><Icon name="besta" size={15} />Guarda uma parte de Kurama</b><span className="text-stone-300">+{(live.raposa * 100).toFixed(1).replace(".", ",").replace(",0", "")}% de força, já contada no poder</span></span><span className="underline">ver</span></Link> : null}
      <Genes r={{ ...(r as Resident), hp: r.hp ?? full?.hp, ev: full?.ev }} />
      <OlhoPainel r={r as Resident} meu={!!live && live.status === "morador" && !live.loan_from} hist={full?.olho} />
      <DotePainel r={r as Resident} meu={!!live && live.status === "morador" && !live.loan_from} />
      <PoderesPainel r={r as Resident} meu={!!live && live.status === "morador" && !live.loan_from} />
      {treino && live && <div data-treino className="mt-3 space-y-2.5 rounded-lg border border-orange-900/60 bg-orange-950/10 p-3"><Treino form={treino.form} rank={live.rank} />
        <p className="text-[11px] text-stone-400">{treino.form >= 100 ? `Força máxima de ${rankName(live.rank).toLowerCase()}. Próximo passo: ${nextRank(live.rank)}.` : `100% em ${inDays(treino.days)}, com até +${treino.gain} em cada atributo nesta patente. Missões aceleram.`}{treino.up > 0 ? <> Nesta patente já ganhou <b className="text-emerald-300">+{treino.up} de poder</b>.</> : null}{live.rank === 0 && treino.q === null && treino.form < 100 ? <b className="text-amber-300"> Sem equipe, o treino é bem mais lento.</b> : null}</p>
        {sannin && <TreinoSannin t={sannin} texto />}
        <RumoKage power={live.power} alvo={s.config.kage_power ?? 800} /></div>}
      {sannin && !treino && <div className="mt-3 rounded-lg border border-amber-900/60 bg-amber-950/10 p-3"><TreinoSannin t={sannin} texto /></div>}
      {live?.gear && <div data-reliquias className="mt-3 rounded-lg border border-fuchsia-900/60 bg-fuchsia-950/10 p-2.5"><div className="mb-1.5 flex items-center justify-between text-xs"><b className="text-fuchsia-200">Relíquias</b><Link href="/reliquias/" className="text-stone-400 underline">trocar</Link></div>
        <div className="space-y-1.5">{live.gear.it.map((c) => { const d = relicDef(s, c); return d && <div key={c} className="flex items-center gap-2 text-xs"><RelicIcon code={c} d={d} size={34} /><span className="min-w-0"><b className="block truncate" style={{ color: TIER[d.tier].c }}>{d.name}{c === live.forbidden ? " · aprendido" : ""}</b><span className="text-emerald-300">{fxText(d).join(" · ")}</span></span></div>; })}</div></div>}
      {full?.kit && r.role === "ninja" && <div className="mt-3 space-y-2 rounded-lg border border-stone-800 bg-stone-950/60 p-2.5">
        <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-stone-400">Natureza do chakra</span><Elements list={full.kit.elements} /></div>
        <JutsuList list={full.kit.jutsus} next={full.kit.next} /><p className="text-[10px] text-stone-500">★ {r.char_id ? "jutsus próprios do anime" : "jutsu do clã ou conquistado"}. São os golpes usados nas lutas ao vivo; toque para ouvir. Golpes novos vêm com a patente e com o treino, e nenhum aprendido se perde.</p></div>}
      {live && adult && <div className="mt-2 grid grid-cols-2 gap-3 rounded-lg bg-stone-900 p-2">
        {([["Ensino", live.teach, "#38bdf8", "Forma genins melhores como professor e evolui a equipe como líder. Vem de INT, CAR, talento e prática."], ["Reputação", live.rep, "#f472b6", "Sobe com missões cumpridas e alunos promovidos; cai com falhas e mortes na equipe."]] as const).map(([l, x, c, d]) => (
          <div key={l} title={d}><div className="flex justify-between text-[11px] text-stone-400"><span>{l}</span><b className="text-stone-200">{x}</b></div><Bar value={x} color={c} /><p className="mt-1 text-[10px] leading-snug text-stone-500">{d}</p></div>))}
      </div>}
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Poder</div><div className="font-bold">{r.power}</div></div>
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Vida esperada</div><div className="font-bold">{r.lifespan} anos</div></div>
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Filhos</div><div className="font-bold">{r.children}</div></div>
      </div>
      {r.inbreeding >= 2 && <p className="mt-2 text-xs text-orange-300">Consanguinidade nível {r.inbreeding}: houve casamento entre parentes na família. Os filhos têm mais chance de nascer doentes, então case fora da família (pode ser no mesmo clã).</p>}
      {r.pregnant_until && <p className="mt-2 text-sm text-pink-300">Grávida — o bebê nasce em {until(r.pregnant_until, now)}.</p>}

      {r.status === "morador" && adult && (
        <div className="mt-4 space-y-2 border-t border-stone-800 pt-3">
          <div className="text-sm font-semibold">Papel na vila</div>
          {r.role === "ninja" && (
            <div className="text-sm text-stone-300">
              {r.is_kage ? "Kage" : rankName(r.rank)}{r.anbu ? " · caçador ANBU" : ""}{r.sage ? ` · sábio ${r.sage === 2 ? "perfeito" : "imperfeito"}` : ""}{r.rank >= 0 ? ` · ${r.xp} XP` : ""}{team ? ` · ${team.leader_id === id ? "lidera" : "faz parte de"} ${team.name}` : ""}
              {xpNext && <div className="mt-1"><Bar value={r.xp} max={xpNext} color="#dc2626" /><div className="text-[10px] text-stone-500">{Math.max(0, xpNext - r.xp).toLocaleString("pt-BR")} XP para {rankName(r.rank + 1)} (missões), com o treino em 100%</div></div>}
              {r.rank === 0 && <div className="text-[10px] text-stone-500">Genin vira chunin no <Link href="/exame-interno/" className="underline">exame interno</Link>, todo dia, ou no <Link href="/exame/" className="underline">Exame Chunin</Link> geral.</div>}
              {r.rank === 1 && !r.is_kage && <div className="text-[10px] text-stone-500">Chunin vira jounin na <Link href="/jounin/" className="underline">Prova Jounin</Link>: a da vila, a cada 2 dias, ou a externa, a cada 3.</div>}
              {r.rank < 0 && <div className="mt-1"><Bar value={r.prep ?? 0} color="#34d399" /><div className="text-[11px] text-stone-400">Preparo na academia: {r.prep ?? 0}%. Quem decide a formatura é você, na aba <Link href="/academia/" className="text-emerald-300 underline">Academia</Link>.</div></div>}
              {r.rank >= 0 && <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={!!(r as Resident).defender} onChange={(e) => act("kv_set_defender", { p_id: r.id, p_on: e.target.checked }, e.target.checked ? `${r.name} vai defender a vila.` : `${r.name} saiu da defesa.`)} className="accent-sky-500" />
                <Icon name="shield" size={13} />Escalar na defesa da vila (fica em casa quando atacarem)</label>}
            </div>
          )}
          {(items.pergaminho || items.cristal_chakra || items.metal_meteoro) ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-stone-500">Treinar com item:</span>
              {items.pergaminho ? (["atk", "def", "chakra", "intel", "speed", "charisma"] as const).map((a) => (
                <button key={a} className="btn-ghost btn-sm" onClick={() => act("kv_use_item", { p_id: r.id, p_item: "pergaminho", p_attr: a }, `${r.name} estudou o pergaminho.`)}>Pergaminho +6 {ATTR_LABEL[a]}</button>
              )) : null}
              {items.cristal_chakra ? <button className="btn-ghost btn-sm" onClick={() => act("kv_use_item", { p_id: r.id, p_item: "cristal_chakra", p_attr: "chakra" }, "Chakra fortalecido.")}>Cristal +8 Chakra</button> : null}
              {items.metal_meteoro ? <button className="btn-ghost btn-sm" onClick={() => act("kv_use_item", { p_id: r.id, p_item: "metal_meteoro", p_attr: "atk" }, "Arma lendária forjada.")}>Meteoro +8 Ataque</button> : null}
            </div>
          ) : null}
          {(() => { const w = r.medic ? "medico_ninja" : r.role === "civil" ? r.job : null; if (!w) return null; const n = workNext(r as Resident, w), l = workLevel(r as Resident, w); return (
            <div className="rounded-lg border border-amber-900/60 bg-amber-950/20 p-2.5"><div className="flex items-center justify-between text-xs"><b className="text-amber-200">{FN_LABEL[w as Fn]} nível {l}</b><span className="text-emerald-300">+{Math.round(workBonus(r as Resident, w) * 100)}% de rendimento</span></div><div className="mt-1.5"><Bar value={n ? n.pct : 100} color="#fbbf24" /></div>
              <div className="mt-1 text-[11px] text-stone-400">{n ? `Faltam ${n.left < 1 ? `${Math.ceil(n.left * 60)} min` : `${Math.ceil(n.left)} h`} de trabalho para o nível ${l + 1}. Se mudar de função, a experiência aqui fica guardada.` : `Mestre: nível ${WORK_MAX}, o máximo.`}</div></div>); })()}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {!r.is_kage && ["agricultor", "pescador", "lenhador", "mineiro", "coletor", "construtor", "policial", "escolta", "medico", "professor", "ferreiro", "comerciante"].filter((j) => s.defs.jobs[j]).map((j) => {
              const need = s.defs.jobs[j].need; const locked = need && !(s.buildings[need]?.level);
              return (
                <button key={j} disabled={!!locked} title={locked ? `Precisa de ${need}` : JOB_DESC[j]} onClick={() => setJob("civil", j)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-xs ${r.role === "civil" && r.job === j ? "border-red-500 bg-red-950/50" : "border-stone-700 hover:bg-stone-800"} disabled:opacity-35`}>
                  <div className="font-semibold">{JOB_LABEL[j]}</div>
                  <div className="text-[10px] text-stone-500">{locked ? `precisa de ${need}` : <>nota <b style={{ color: fitColor(fitness(r as Resident, j as Fn, s)) }}>{fitness(r as Resident, j as Fn, s)}</b>{workHours(r as Resident, j) >= 3 ? ` · nível ${workLevel(r as Resident, j)}` : ` · ${ATTR_LABEL[s.defs.jobs[j].attr]}`}</>}</div>
                </button>
              );
            })}
            <button onClick={() => setJob("ninja", null)} className={`rounded-lg border px-2 py-1.5 text-left text-xs ${r.role === "ninja" ? "border-red-500 bg-red-950/50" : "border-stone-700 hover:bg-stone-800"}`}>
              <div className="font-semibold">Ninja</div><div className="text-[10px] text-stone-500">{r.rank < 0 ? "entra na academia" : "missões e ryō"}</div>
            </button>
          </div>
          {live && canDismiss(live, now) && <button className="btn-ghost btn-sm" onClick={() => setLeave(true)}>Tirar da função de ninja</button>}
          {leave && <DismissNinjas ids={[r.id]} onClose={() => setLeave(false)} onDone={() => setLeave(false)} />}
          {age(r) >= 30 && !r.char_id && !(r.role === "ninja" && r.rank < 0) && <p className="text-[11px] text-stone-500">{r.role === "ninja" ? "Com 30 anos ou mais, para dar outra tarefa tire antes a função de ninja. Depois não dá para voltar." : "Com 30 anos ou mais, não dá mais para virar ninja."}</p>}
          {!r.is_kage && !s.residents.some((x) => x.is_kage && x.status === "morador") && (
            <button className="btn mt-1 w-full" onClick={() => { if (confirm(`${r.name} assume como seu novo Kage? A escolha é definitiva.`)) act("kv_set_kage", { p_id: r.id }, `${r.name} é o novo Kage.`); }}>
              <Icon name="crown" size={15} />Nomear sucessor
            </button>
          )}
        </div>
      )}

      {r.status === "morador" && !adult && age(r) >= 12 && (
        <div className="mt-4 border-t border-stone-800 pt-3 text-sm">
          {r.role === "ninja" ? <p className="text-stone-300">{rankName(r.rank)}{r.rank < 0 ? ` · preparo ${r.prep ?? 0}%` : ` · ${r.xp} XP`} · <Link href="/academia/" className="text-emerald-300 underline">ver na Academia</Link></p>
            : <button className="btn-ghost btn-sm" onClick={() => setJob("ninja", null)}><Icon name="academia" size={15} />Matricular na academia ninja</button>}
        </div>
      )}
      </>}
    </Modal>
  );
}
