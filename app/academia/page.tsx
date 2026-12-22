"use client";
import Link from "next/link";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Attrs, Avatar, Bar, ClanTag, Modal, TierTag, Traits } from "@/components/ui";
import { ATTR_SHORT, NO_SCHOOL, age, bestAttr, facultyIds, gradeGain, mentorCap, mentorRate, quality, rankName, type Resident, type Team } from "@/lib/kv";

function Quality({ q, label }: { q: number; label: string }) {
  const x = quality(q);
  return <span className="whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ color: x.c, background: x.c + "1f" }}>{label} {x.l.toLowerCase()} · {q}</span>;
}

export default function Academia() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const living = s.residents.filter((r) => r.status === "morador");
  const students = living.filter((r) => r.role === "ninja" && r.rank < 0).sort((a, b) => (b.prep ?? 0) - (a.prep ?? 0) || b.power - a.power);
  const ready = students.filter((r) => (r.prep ?? 0) >= 100 && age(r) >= 12);
  const picks = s.village.jonin_picks ?? 0;
  const [picking, setPicking] = useState(false);
  const [edit, setEdit] = useState<Team | "new" | null>(null);
  const inTeam = new Set(s.teams.flatMap((t) => [t.leader_id, ...t.member_ids]));
  // membros: genins e chunins, e no máximo 1 jounin além do líder
  const staff = new Set(facultyIds(s.village));
  const genins = living.filter((r) => r.role === "ninja" && r.rank >= 0 && !r.is_kage && !r.medic && !staff.has(r.id) && age(r) >= 12).sort((a, b) => a.rank - b.rank || b.power - a.power);
  const jonins = living.filter((r) => r.role === "ninja" && r.rank >= 2 && !r.is_kage && !r.medic && !staff.has(r.id)).sort((a, b) => b.mentor_q - a.mentor_q);
  const candidates = living.filter((r) => !r.is_kage && r.rank < 2 && age(r) >= 16).sort((a, b) => b.mentor_q - a.mentor_q || b.power - a.power);
  const sc = s.village.school ?? NO_SCHOOL, lvl = sc.level;
  const [choosing, setChoosing] = useState<"diretor" | "professor" | null>(null);
  const teachers = living.filter((r) => age(r) >= 16 && !(r.role === "ninja" && r.rank < 0) && (choosing === "diretor" ? r.id !== s.village.director_id : !(s.village.prof_ids ?? []).includes(r.id))).sort((a, b) => b.teacher_q - a.teacher_q);
  const special = sc.profs.reduce<Record<string, number>>((m, p) => ({ ...m, [p.best]: (m[p.best] ?? 0) + Math.round(p.eff / 10) }), {});
  const spText = Object.entries(special).filter(([, n]) => n > 0).map(([k, n]) => `+${n} ${ATTR_SHORT[k as keyof typeof ATTR_SHORT]}`).join(", ");
  const gain = (prep: number) => gradeGain(prep, sc);
  const speed = 1 + 0.25 * lvl + 0.1 * sc.helpers + 0.005 * sc.q;
  const find = (id: number) => living.find((r) => r.id === id);

  return (
    <div>
      <h1 className="h1">Academia e equipes</h1>
      <p className="sub">Todo ninja novo começa como estudante. Você olha os atributos e decide quem se forma genin; depois junta os genins em equipes de 3, cada uma liderada por um jounin.</p>

      {picks > 0 && (
        <div data-tut="jounins" className="panel mb-4 flex flex-wrap items-center gap-3 border-amber-700 bg-amber-950/20">
          <Icon name="crown" size={26} className="text-amber-300" />
          <div className="min-w-0 flex-1 basis-52"><b>Escolha seus primeiros jounins</b><p className="text-sm text-stone-400">Você ainda pode nomear {picks} {picks === 1 ? "pessoa" : "pessoas"} direto a jounin para liderar as primeiras equipes. Quem é escolhido ganha +10 nos atributos de combate e inteligência.</p></div>
          <button className="btn" onClick={() => setPicking(true)}>Escolher jounin</button>
        </div>
      )}

      <div className="panel mb-4 space-y-3" data-tut="professor">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-emerald-800 bg-emerald-950/40 text-emerald-300"><Icon name="academia" size={30} /></div>
          <div className="min-w-0 flex-1 basis-60"><b className="text-lg">Academia Ninja</b> <span className="text-xs text-stone-400">nível {lvl}/3</span>
            <p className="text-xs text-stone-400">Cada nível forma os alunos 25% mais rápido <b>e 10% mais fortes</b>.{lvl < 3 ? <> Melhore em <Link href="/construcoes/" className="underline">Construções</Link>.</> : ""}{sc.helpers > 0 ? ` ${sc.helpers} assistente${sc.helpers > 1 ? "s" : ""}: +${sc.helpers * 10}% de velocidade.` : ""}</p></div>
          <div className="grid grid-cols-2 gap-2 text-center text-xs text-stone-500"><div className="rounded-lg bg-stone-950 px-3 py-1.5"><b className="block text-base text-emerald-300">×{((1 + sc.q / 100) * sc.power).toFixed(2).replace(".", ",")}</b>força na formatura</div><div className="rounded-lg bg-stone-950 px-3 py-1.5"><b className="block text-base text-sky-300">{(24 / speed).toFixed(0)} h</b>até 100% de preparo</div></div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[null, 0, 1, 2].map((k) => {
            const dir = k === null, id = dir ? sc.director : sc.profs[k]?.id, r = id ? find(id) : null, eff = dir ? sc.dq : sc.profs[k]?.eff ?? 0;
            return r ? (
              <div key={k ?? "d"} className={`flex min-w-0 items-center gap-2.5 rounded-xl border p-2.5 ${dir ? "border-amber-800 bg-amber-950/20" : "border-stone-800 bg-stone-950/60"}`}>
                <Avatar r={r} clan={clan(r.clan_id)} size={44} />
                <div className="min-w-0 flex-1 text-[11px]"><div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{dir ? "Diretor(a)" : "Professor(a)"}</div><b className="block truncate text-sm">{r.name}</b>
                  <div className="text-emerald-300">{dir ? `professores +${Math.round(sc.dq / 2.5)}%` : `ensino ${sc.profs[k].q}${eff > sc.profs[k].q ? ` → ${eff}` : ""} · +${Math.round(eff / 10)} ${ATTR_SHORT[sc.profs[k].best]}`}</div></div>
                <button className="btn-ghost btn-sm" aria-label={`Dispensar ${r.name}`} title="Dispensar" onClick={() => { if (confirm(`Dispensar ${r.name} da academia?`)) act("kv_set_faculty", { p_id: r.id, p_role: null }, `${r.name} deixou a academia.`); }}>✕</button>
              </div>
            ) : (
              <button key={k ?? "d"} onClick={() => setChoosing(dir ? "diretor" : "professor")} className="flex items-center gap-2.5 rounded-xl border border-dashed border-stone-700 p-2.5 text-left text-xs text-stone-400 hover:border-amber-700 hover:bg-stone-900">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-dashed border-stone-600 text-lg">+</span><span><b className="block text-sm text-stone-200">{dir ? "Escolher diretor(a)" : "Escolher professor(a)"}</b>{dir ? "melhora todos os professores" : "ensina os alunos"}</span></button>);
          })}
        </div>
      </div>

      <Link href="/jounin/" className="panel mb-4 flex flex-wrap items-center gap-3 border-orange-900 transition hover:border-orange-600"><Icon name="sword" size={24} className="text-orange-300" /><div className="min-w-0 flex-1 basis-52"><b>Prova Jounin e ANBU</b><p className="text-xs text-stone-400">Uma vez por semana seus chunins disputam até 4 vagas de jounin. Os 3 caçadores ANBU são escolhidos por você.</p></div><span className="text-sm text-orange-300">{s.village.jonin_exam && new Date(s.village.jonin_exam.ends_at).getTime() > now ? "ao vivo agora" : "abrir"} →</span></Link>

      <div className="grid items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section className="panel space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold"><Icon name="academia" />Estudantes ({students.length})</h2>
            {ready.length > 1 && <button className="btn btn-sm" onClick={() => act("kv_graduate", { p_ids: ready.map((r) => r.id) }, `${ready.length} novos genins!`)}>Formar os {ready.length} prontos</button>}
          </div>
          <p className="text-xs text-stone-500">O preparo chega a 100% em {(24 / speed).toFixed(0)} h. O ganho na formatura vale para ATQ, RES, CHK e VEL (metade em INT) e cresce com o preparo, os professores e o nível da academia.</p>
          {students.length === 0 && <p className="text-sm text-stone-500">Nenhum estudante agora. Aceite viajantes ninja na <Link href="/" className="underline">entrada da vila</Link>, convoque ou matricule jovens a partir de 12 anos em <Link href="/moradores/" className="underline">Moradores</Link>.</p>}
          {students.map((r) => {
            const p = r.prep ?? 0, young = age(r) < 12;
            return (
              <div key={r.id} className={`rounded-xl border border-stone-800 bg-stone-950/60 p-3 ${r.tier === 5 ? "kv-god-card" : ""}`}>
                <div className="flex items-center gap-3">
                  <Avatar r={r} clan={clan(r.clan_id)} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2"><b>{r.name}</b><TierTag r={r} /><span className="text-xs text-stone-500">{Math.floor(age(r))} anos · poder {r.power}</span></div>
                    <div className="flex flex-wrap gap-1"><ClanTag clan={clan(r.clan_id)} kekkei={r.kekkei} /><Traits traits={r.traits} /></div>
                  </div>
                  <button className={p >= 100 ? "btn btn-sm" : "btn-ghost btn-sm"} disabled={young} title={young ? "Só com 12 anos" : ""}
                    onClick={() => act("kv_graduate", { p_ids: [r.id] }, `${r.name} agora é genin!`)}>Formar genin</button>
                </div>
                <div className="mt-2"><Attrs r={r} compact /></div>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-stone-400"><div className="flex-1"><Bar value={p} color={p >= 100 ? "#34d399" : "#fbbf24"} /></div>{p}% · formando agora: <b className="text-emerald-300">+{gain(p)}{spText ? ` e ${spText}` : ""}</b></div>
              </div>
            );
          })}
        </section>

        <section className="panel space-y-3" data-tut="equipes">
          <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><Icon name="moradores" />Equipes ({s.teams.length})</h2>
            <button className="btn btn-sm" onClick={() => setEdit("new")} disabled={genins.filter((r) => !inTeam.has(r.id)).length < 3 || !jonins.some((r) => !inTeam.has(r.id))}>Montar equipe</button></div>
          <p className="text-xs text-stone-500">Livres: {genins.filter((r) => !inTeam.has(r.id) && r.rank === 0).length} genins, {genins.filter((r) => !inTeam.has(r.id) && r.rank === 1).length} chunins e {jonins.filter((r) => !inTeam.has(r.id)).length} jounins. As missões são feitas por equipe. Completa, ela tem +15% de poder e os genins ganham 50% mais experiência. Para o Exame Chunin, os 3 membros precisam ser genins.</p>
          {s.teams.length === 0 && <p className="text-sm text-stone-500">Nenhuma equipe ainda. Você precisa de 1 jounin para liderar e 3 membros.</p>}
          {s.teams.map((t) => {
            const lead = find(t.leader_id), ms = t.member_ids.map(find), ok = lead && ms.every(Boolean);
            return (
              <div key={t.id} className={`rounded-xl border p-3 ${ok ? "border-stone-800 bg-stone-950/60" : "border-red-900 bg-red-950/20"}`}>
                <div className="flex items-center justify-between gap-2"><b>{t.name}</b>
                  <span className="flex items-center gap-1">{s.exam?.team_ids.includes(t.id) && <Link href="/exame/" className="rounded bg-amber-900/60 px-1.5 text-[10px] font-bold text-amber-200">Exame Chunin</Link>}
                    <button className="btn-ghost btn-sm" onClick={() => setEdit(t)}>Editar</button>
                    <button className="btn-ghost btn-sm" onClick={() => { if (confirm(`Desfazer ${t.name}?`)) act("kv_team_delete", { p_id: t.id }, `${t.name} foi desfeita.`); }}>Desfazer</button></span></div>
                <div className="mt-2 grid grid-cols-4 gap-2 text-center text-[11px]">
                  {[lead, ...ms].map((r, i) => (
                    <div key={i} className="flex min-w-0 flex-col items-center gap-1">
                      {r ? <Avatar r={r} clan={clan(r.clan_id)} size={i ? 38 : 46} /> : <span className="grid h-10 w-10 place-items-center rounded-full border border-dashed border-red-700 text-red-400">?</span>}
                      <span className="w-full truncate font-semibold">{r?.name ?? "vaga aberta"}</span>
                      {r && i > 0 && r.trained >= 1 && <span className="text-emerald-400">+{Math.floor(r.trained)} treino</span>}
                      <span className="text-stone-500">{r ? (i ? rankName(r.rank) : `Líder · ${rankName(r.rank)}`) : "morreu ou partiu"}</span>
                    </div>
                  ))}
                </div>
                {lead?.is_kage && <p className="mt-2 text-[11px] text-red-300">{lead.name} agora é o Kage e não pode sair com a equipe. Edite e escolha outro líder.</p>}
                {lead && <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-stone-800 pt-2 text-[11px] text-stone-400"><Quality q={lead.mentor_q} label="Líder" />
                  <span>treino <b className="text-emerald-300">+{mentorRate(lead.mentor_q).toFixed(1).replace(".", ",")}/dia</b> por atributo (até +{Math.round(mentorCap(lead.mentor_q))}) · XP de missão +{lead.mentor_q}%</span></div>}
              </div>
            );
          })}
        </section>
      </div>

      <Modal open={picking} onClose={() => setPicking(false)} title={`Nomear jounin (${picks} restante${picks === 1 ? "" : "s"})`}>
        <div className="space-y-1.5">{candidates.map((r) => (
          <button key={r.id} onClick={async () => { const ok = await act("kv_pick_jonin", { p_id: r.id }, `${r.name} agora é jounin!`); if (ok !== null && picks <= 1) setPicking(false); }}
            className="flex w-full items-center gap-3 rounded-lg border border-stone-800 p-2 text-left text-sm hover:bg-stone-800">
            <Avatar r={r} clan={clan(r.clan_id)} size={36} />
            <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1"><b>{r.name}</b><TierTag r={r} /></span><span className="block text-[11px] text-stone-500">{Math.floor(age(r))} anos · {r.role === "ninja" ? rankName(r.rank) : r.job ? "civil com trabalho" : "civil"}{r.kekkei ? ` · ✦ ${r.kekkei}` : ""}</span><span className="mt-0.5 block"><Quality q={r.mentor_q} label="Líder" /></span></span>
            <span className="flex items-center gap-1 text-xs text-stone-400"><Icon name="sword" size={12} />{r.power}</span>
          </button>))}</div>
      </Modal>
      <Modal open={!!choosing} onClose={() => setChoosing(null)} title={choosing === "diretor" ? "Escolher diretor(a)" : "Escolher professor(a)"}>
        <p className="mb-2 text-xs text-stone-400">Vale o <b>Ensino</b> (60%), os atributos de combate (25%) e a <b>Reputação</b> (15%). {choosing === "diretor" ? "O diretor deixa cada professor até 40% melhor." : "São até 3: o melhor ensina por inteiro, e os outros somam 25% e 15%. Cada um também puxa o atributo em que é especialista."} Quem trabalha na academia não sai em missões nem entra em equipes. O Kage também pode.</p>
        <div className="space-y-1.5">{teachers.map((r) => {
          const no = inTeam.has(r.id) ? "em equipe" : r.busy_until && new Date(r.busy_until).getTime() > now ? "fora da vila" : null, cur = r.id === s.village.director_id ? "diretor(a) hoje" : staff.has(r.id) ? "professor(a) hoje" : null;
          return (
            <button key={r.id} disabled={!!no} onClick={async () => { const x = await act("kv_set_faculty", { p_id: r.id, p_role: choosing }, `${r.name} assumiu ${choosing === "diretor" ? "a direção da academia" : "uma turma na academia"}!`); if (x !== null) setChoosing(null); }}
              className="flex w-full items-center gap-3 rounded-lg border border-stone-800 p-2 text-left text-sm hover:bg-stone-800 disabled:opacity-40">
              <Avatar r={r} clan={clan(r.clan_id)} size={36} />
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1"><b>{r.name}</b><TierTag r={r} /></span><span className="block text-[11px] text-stone-500">{r.is_kage ? "Kage" : r.role === "ninja" ? rankName(r.rank) : "civil"} · Ensino {r.teach} · Reputação {r.rep} · melhor em {ATTR_SHORT[bestAttr(r)]}{no || cur ? ` · ${no ?? cur}` : ""}</span></span>
              <Quality q={r.teacher_q} label="" />
            </button>);
        })}</div>
      </Modal>
      {edit && <TeamForm team={edit === "new" ? null : edit} onClose={() => setEdit(null)} genins={genins} jonins={jonins} />}
    </div>
  );
}

function TeamForm({ team, onClose, genins, jonins }: { team: Team | null; onClose: () => void; genins: Resident[]; jonins: Resident[] }) {
  const { state, act } = useGame();
  const s = state!;
  const others = new Set(s.teams.filter((t) => t.id !== team?.id).flatMap((t) => [t.leader_id, ...t.member_ids]));
  const mine = s.residents.filter((r) => r.status === "morador" && !r.is_kage && team?.member_ids.includes(r.id));
  const leads = jonins.filter((r) => !others.has(r.id));
  const [lead, setLead] = useState<number | null>(team && leads.some((r) => r.id === team.leader_id) ? team.leader_id : leads[0]?.id ?? null);
  const pool = [...mine, ...genins.filter((g) => !mine.some((m) => m.id === g.id))].filter((r) => !others.has(r.id) && r.id !== lead);
  const used = new Set(s.teams.map((t) => t.name)); let num = 1; while (used.has(`Equipe ${num}`)) num++;
  const name = team?.name ?? `Equipe ${num}`;
  const [ms, setMs] = useState<number[]>(mine.map((r) => r.id));
  const jon = pool.filter((r) => ms.includes(r.id) && r.rank >= 2).length;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const card = (r: Resident, on: boolean, click: () => void, leader = false) => (
    <button key={r.id} onClick={click} className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs ${on ? "border-orange-500 bg-orange-950/40" : "border-stone-800 hover:bg-stone-800"}`}>
      <Avatar r={r} clan={clan(r.clan_id)} size={32} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b><span className="block text-stone-500">{rankName(r.rank)} · {leader ? `Ensino ${r.teach} · Reputação ${r.rep}` : `INT ${r.intel}`} · poder {r.power}</span>{leader && <Quality q={r.mentor_q} label="Líder" />}</span>
    </button>
  );
  return (
    <Modal open onClose={onClose} title={team ? `Editar ${name}` : `Montar a ${name}`}>
      <div className="space-y-3">
        <div><div className="mb-1 text-sm font-bold">Líder jounin <span className="font-normal text-stone-500">— quanto melhor, mais rápido a equipe evolui</span></div><div className="grid gap-1.5 sm:grid-cols-2">{leads.map((r) => card(r, lead === r.id, () => { setLead(r.id); setMs(ms.filter((x) => x !== r.id)); }, true))}{!leads.length && <p className="text-xs text-stone-500">Nenhum jounin livre.</p>}</div></div>
        <div><div className="mb-1 text-sm font-bold">Membros ({ms.length}/3) <span className="font-normal text-stone-500">— genins, chunins e no máximo 1 jounin (algumas missões pedem)</span></div><div className="grid gap-1.5 sm:grid-cols-2">{pool.map((r) => card(r, ms.includes(r.id), () => setMs(ms.includes(r.id) ? ms.filter((x) => x !== r.id) : ms.length < 3 && !(r.rank >= 2 && jon >= 1) ? [...ms, r.id] : ms)))}</div></div>
        <button className="btn w-full" disabled={ms.length !== 3 || !lead} onClick={async () => { const r = await act("kv_team_save", { p_id: team?.id ?? null, p_leader: lead, p_members: ms }, `${name} pronta para o serviço!`); if (r !== null) onClose(); }}>Salvar equipe</button>
      </div>
    </Modal>
  );
}
