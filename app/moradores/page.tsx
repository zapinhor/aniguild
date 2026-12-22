"use client";
import { useEffect, useMemo, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { rpc } from "@/lib/supabase";
import { Attrs, Avatar, ClanTag, Modal, ResidentRow, Traits, Bar } from "@/components/ui";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { MoodFace } from "@/components/Mood";
import { emotionOf, liveMood, thoughtNow, thoughtsOf } from "@/lib/mood";
import { ATTR_LABEL, JOB_DESC, JOB_LABEL, age, happyColor, TIERS, rankName, roleLabel, statusOf, until, type Clan, type Resident } from "@/lib/kv";

const FILTERS = [
  { k: "todos", label: "Todos" }, { k: "desocupados", label: "Desocupados" }, { k: "ninjas", label: "Ninjas" }, { k: "anime", label: "Do anime" },
  { k: "civis", label: "Civis" }, { k: "criancas", label: "Crianças" }, { k: "solteiros", label: "Solteiros" },
] as const;

export default function Moradores() {
  const { state } = useGame();
  const now = useNow();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["k"]>("todos");
  const [sort, setSort] = useState<"idade" | "poder" | "felicidade" | "nome">("idade");
  const [open, setOpen] = useState<number | null>(null);
  const s = state!;
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const mood = useMemo(() => liveMood(s, now), [s, now]);
  const list = useMemo(() => {
    let l = s.residents.filter((r) => r.status === "morador");
    if (filter === "desocupados") l = l.filter((r) => age(r) >= 16 && r.role === "civil" && !r.job);
    if (filter === "ninjas") l = l.filter((r) => age(r) >= 16 && r.role === "ninja");
    if (filter === "anime") l = l.filter((r) => r.char_id);
    if (filter === "civis") l = l.filter((r) => age(r) >= 16 && r.role === "civil");
    if (filter === "criancas") l = l.filter((r) => age(r) < 16);
    if (filter === "solteiros") l = l.filter((r) => age(r) >= 16 && !r.spouse_id);
    const k = { idade: (r: Resident) => -r.age, poder: (r: Resident) => -r.power, felicidade: (r: Resident) => r.happiness, nome: () => 0 }[sort];
    return [...l].sort((a, b) => (sort === "nome" ? a.name.localeCompare(b.name) : k(a) - k(b)) || (b.is_kage ? 1 : 0) - (a.is_kage ? 1 : 0));
  }, [s, filter, sort]);

  return (
    <div>
      <h1 className="h1">Moradores</h1>
      <p className="sub">Cada morador é único. Veja o que cada um está sentindo e pensando, dê trabalho aos civis e cuide da felicidade de todos.</p>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => <button key={f.k} onClick={() => setFilter(f.k)} className={`chip ${filter === f.k ? "chip-on" : ""}`}>{f.label}</button>)}
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="ml-auto rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-xs">
          <option value="idade">Mais velhos</option><option value="poder">Mais fortes</option><option value="felicidade">Menos felizes</option><option value="nome">Nome</option>
        </select>
      </div>
      <div className="space-y-2" data-tut="lista-moradores">
        {list.map((r) => {
          const h = mood.happy.get(r.id) ?? r.happiness, e = emotionOf(r, h, now);
          return <ResidentRow key={r.id} r={{ ...r, happiness: h }} clan={clan(r.clan_id)} now={now} onClick={() => setOpen(r.id)} emotion={e} thought={thoughtNow(r, s, h, now)} />;
        })}
        {list.length === 0 && <p className="text-sm text-stone-500">Ninguém aqui.</p>}
      </div>
      {open !== null && <Ficha id={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </div>
  );
}

type Rel = { id: number; name: string; status: string; clan_id: number | null; age?: number };
type Full = Resident & { father: Rel | null; mother: Rel | null; spouse: Rel | null; grandparents: Rel[]; siblings: Rel[]; kids: Rel[] };

function Ficha({ id, onClose, onOpen }: { id: number; onClose: () => void; onOpen: (id: number) => void }) {
  const { state, act } = useGame();
  const now = useNow();
  const [full, setFull] = useState<Full | null>(null);
  const s = state!;
  const live = s.residents.find((r) => r.id === id);
  useEffect(() => { setFull(null); rpc<Full>("kv_resident", { p_id: id }).then(setFull).catch(() => {}); }, [id, live?.job, live?.role, live?.spouse_id, live?.is_kage]);
  const r = live ?? full;
  const clan = (cid: number | null) => s.clans.find((c) => c.id === cid) ?? null;
  if (!r) return <Modal open onClose={onClose} title="…"><p className="text-stone-500">Carregando…</p></Modal>;
  const c = clan(r.clan_id);
  const adult = age(r) >= 16;
  const st = statusOf(r as Resident, now);
  const h = live ? liveMood(s, now).happy.get(id) ?? r.happiness : r.happiness;
  const emo = emotionOf(r as Resident, h, now), thoughts = live ? thoughtsOf(live, s, h, now).slice(0, 3) : [];
  const team = s.teams.find((t) => t.leader_id === id || t.member_ids.includes(id));
  const xpNext = r.rank === 2 ? 5000 : null;
  const items = s.village.items ?? {};

  async function setJob(role: "civil" | "ninja", job: string | null) { await act("kv_assign", { p_id: r!.id, p_role: role, p_job: job }, role === "ninja" ? (r!.rank < 0 ? `${r!.name} entrou na academia ninja.` : `${r!.name} agora é ninja.`) : job ? `${r!.name} agora trabalha como ${JOB_LABEL[job]}.` : `${r!.name} está sem trabalho.`); }

  return (
    <Modal open onClose={onClose} title={r.name}>
      <div className="flex items-start gap-3">
        <Avatar r={r} clan={c} size={56} />
        <div className="min-w-0 flex-1 space-y-1">
          {(r as Resident).is_legend && <div className="text-xs font-bold text-amber-300">LENDÁRIO do anime · não deserta · filhos com sangue lendário</div>}
          {(r as Resident).char_id && !(r as Resident).is_legend && <div className="text-xs font-semibold" style={{ color: TIERS[(r as Resident).tier]?.color ?? "#7dd3fc" }}>{TIERS[(r as Resident).tier] ? `${TIERS[(r as Resident).tier]!.label} · personagem do anime` : "Personagem do anime"}</div>}
          <div className="text-sm text-stone-400">{Math.floor(age(r))} anos · {roleLabel(r as Resident)} · {r.generation}ª geração{st ? ` · ${st}` : ""}</div>
          <ClanTag clan={c} kekkei={r.kekkei} />
          <Traits traits={r.traits} />
          {c?.kekkei_desc && r.kekkei === c.kekkei && <p className="text-[11px] text-amber-200/80">{c.kekkei_desc}</p>}
        </div>
        <div className="text-right">
          <div className="text-lg font-bold" style={{ color: happyColor(h) }}>{Math.round(h)}%</div>
          <div className="text-[10px] text-stone-500">felicidade</div>
        </div>
      </div>
      {thoughts.length > 0 && r.status === "morador" && (
        <div className="mt-3 flex gap-3 rounded-xl border border-stone-800 bg-stone-900 p-3">
          <div className="flex w-16 shrink-0 flex-col items-center gap-1 text-center text-[11px] font-semibold" style={{ color: emo.color }}><MoodFace e={emo} size={34} />{emo.label}</div>
          <div className="space-y-1 text-sm italic">{thoughts.map((t, i) => <p key={t} className={i ? "text-xs text-stone-500" : "text-stone-200"}>“{t}”</p>)}</div>
        </div>
      )}

      <div className="mt-4"><Attrs r={r as Resident} /></div>
      {live && adult && <div className="mt-2 grid grid-cols-2 gap-3 rounded-lg bg-stone-900 p-2">
        {([["Ensino", live.teach, "#38bdf8", "Forma genins melhores como professor e evolui a equipe como líder. Vem de INT, CAR, talento e prática."], ["Reputação", live.rep, "#f472b6", "Sobe com missões cumpridas e alunos promovidos; cai com falhas e mortes na equipe."]] as const).map(([l, x, c, d]) => (
          <div key={l} title={d}><div className="flex justify-between text-[11px] text-stone-400"><span>{l}</span><b className="text-stone-200">{x}</b></div><Bar value={x} color={c} /><p className="mt-1 text-[10px] leading-snug text-stone-500">{d}</p></div>))}
      </div>}
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Poder</div><div className="font-bold">{r.power}</div></div>
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Vida esperada</div><div className="font-bold">{r.lifespan} anos</div></div>
        <div className="rounded-lg bg-stone-900 p-2"><div className="text-stone-500">Filhos</div><div className="font-bold">{r.children}</div></div>
      </div>
      {r.inbreeding >= 2 && <p className="mt-2 text-xs text-orange-300">Consanguinidade: {r.inbreeding} gerações dentro do mesmo clã. Os filhos têm mais chance de nascer doentes — traga sangue novo.</p>}
      {r.pregnant_until && <p className="mt-2 text-sm text-pink-300">Grávida — o bebê nasce em {until(r.pregnant_until, now)}.</p>}

      {r.status === "morador" && adult && (
        <div className="mt-4 space-y-2 border-t border-stone-800 pt-3">
          <div className="text-sm font-semibold">Papel na vila</div>
          {r.role === "ninja" && (
            <div className="text-sm text-stone-300">
              {r.is_kage ? "Kage" : rankName(r.rank)}{r.anbu ? " · caçador ANBU" : ""}{r.rank >= 0 ? ` · ${r.xp} XP` : ""}{team ? ` · ${team.leader_id === id ? "lidera" : "faz parte de"} ${team.name}` : ""}
              {xpNext && <div className="mt-1"><Bar value={r.xp} max={xpNext} color="#dc2626" /><div className="text-[10px] text-stone-500">{Math.max(0, xpNext - r.xp)} XP para {rankName(r.rank + 1)} (missões)</div></div>}
              {r.rank === 0 && <div className="text-[10px] text-stone-500">Genin só vira Chunin passando no Exame Chunin (aba Exame).</div>}
              {r.rank === 1 && !r.is_kage && <div className="text-[10px] text-stone-500">Chunin vira jounin na <Link href="/jounin/" className="underline">Prova Jounin</Link> da vila, uma vez por semana.</div>}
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
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {!r.is_kage && ["agricultor", "pescador", "lenhador", "mineiro", "coletor", "construtor", "policial", "medico", "professor", "ferreiro", "comerciante"].filter((j) => s.defs.jobs[j]).map((j) => {
              const need = s.defs.jobs[j].need; const locked = need && !(s.buildings[need]?.level);
              return (
                <button key={j} disabled={!!locked} title={locked ? `Precisa de ${need}` : JOB_DESC[j]} onClick={() => setJob("civil", j)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-xs ${r.role === "civil" && r.job === j ? "border-red-500 bg-red-950/50" : "border-stone-700 hover:bg-stone-800"} disabled:opacity-35`}>
                  <div className="font-semibold">{JOB_LABEL[j]}</div>
                  <div className="text-[10px] text-stone-500">{locked ? `precisa de ${need}` : `+${ATTR_LABEL[s.defs.jobs[j].attr]}`}</div>
                </button>
              );
            })}
            <button onClick={() => setJob("ninja", null)} className={`rounded-lg border px-2 py-1.5 text-left text-xs ${r.role === "ninja" ? "border-red-500 bg-red-950/50" : "border-stone-700 hover:bg-stone-800"}`}>
              <div className="font-semibold">Ninja</div><div className="text-[10px] text-stone-500">{r.rank < 0 ? "entra na academia" : "missões e ryō"}</div>
            </button>
          </div>
          {age(r) >= 30 && !(r.role === "ninja" && r.rank < 0) && <p className="text-[11px] text-stone-500">Com 30 anos ou mais, não dá mais para trocar entre civil e ninja.</p>}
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

      <div className="mt-4 border-t border-stone-800 pt-3">
        <div className="mb-2 text-sm font-semibold">Árvore da família</div>
        {!full ? <p className="text-xs text-stone-500">Carregando…</p> : (
          <div className="space-y-2 text-sm">
            <Gen label="Avós" people={full.grandparents} clan={clan} onOpen={onOpen} />
            <Gen label="Pais" people={[full.father, full.mother].filter(Boolean) as Rel[]} clan={clan} onOpen={onOpen} />
            <Gen label="Irmãos" people={full.siblings} clan={clan} onOpen={onOpen} />
            <Gen label="Cônjuge" people={full.spouse ? [full.spouse] : []} clan={clan} onOpen={onOpen} />
            <Gen label="Filhos" people={full.kids} clan={clan} onOpen={onOpen} />
          </div>
        )}
      </div>
    </Modal>
  );
}

function Gen({ label, people, clan, onOpen }: { label: string; people: Rel[]; clan: (id: number | null) => Clan | null; onOpen: (id: number) => void }) {
  const { state } = useGame();
  if (!people.length) return null;
  return (
    <div className="flex gap-2">
      <span className="w-16 shrink-0 pt-1 text-[11px] text-stone-500">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {people.map((p) => {
          const c = clan(p.clan_id); const here = state!.residents.some((x) => x.id === p.id); const gone = p.status !== "morador" || !here;
          return (
            <button key={p.id} onClick={() => !gone && onOpen(p.id)} disabled={gone}
              className={`rounded-lg border px-2 py-1 text-xs ${gone ? "border-stone-800 text-stone-500 line-through decoration-stone-600" : "border-stone-700 hover:bg-stone-800"}`}
              style={c && !gone ? { borderColor: c.color + "88" } : {}}>
              {p.name}{p.age !== undefined ? ` · ${p.age}a` : ""}{p.status === "desertor" ? " (desertou)" : p.status === "morto" ? " †" : !here ? " (vila antiga)" : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}
