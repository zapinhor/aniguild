"use client";
import { TextoClas } from "@/components/NomeCla";
import { NomeVila } from "@/components/Selo";
import { FaixaViva } from "@/components/Vivos";
import { useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Modal } from "@/components/ui";
import { VillageCrestEditor } from "@/components/VillageCrestEditor";
import { AvisosCelular } from "@/components/AvisosCelular";
import { Personalizar, type Prova } from "@/components/Personalizar";
import { Titulo, VillageCrest } from "@/components/VillageCrest";
import { SonsAvisos } from "@/components/SonsAvisos";
import { ATTRS, ATTR_COLOR, ATTR_LABEL, COUNTRIES, KAGE_TITLES, rankName, fmt, type Country } from "@/lib/kv";
import { sfx } from "@/lib/sfx";
import { FotoPerfil, folgaAura, fundoDe } from "@/components/Cosmeticos";

type Char = { id: number; name: string; image: string; legend: boolean; clan: string | null };
type Stats = Record<string, number>;
type Profile = {
  username: string;
  avatar: { id: number; name: string; image: string } | null;
  village: { name: string; country: Country; created_at: string; kage_level: number; prestige: number; approval: number; titles: string[] | null; alliance: string | null };
  kage: (Record<string, number | string | null> & { name: string; traits: string[]; clan: string | null; kekkei: string | null; image: string | null }) | null;
  stats: Stats; reputation: number; rank_pos: number | null;
};

// Faixas de reputação: o título que aparece no perfil
const REP = [[0, "Desconhecido"], [100, "Promissor"], [300, "Respeitado"], [700, "Renomado"], [1500, "Lendário"], [3000, "Sombra do Mundo Ninja"]] as const;
function repTier(n: number) {
  let i = 0; while (i + 1 < REP.length && n >= REP[i + 1][0]) i++;
  const next = REP[i + 1];
  return { name: REP[i][1], next: next?.[1], pct: next ? ((n - REP[i][0]) / (next[0] - REP[i][0])) * 100 : 100, need: next ? next[0] - n : 0 };
}

const FEATS: { k: string; label: string; icon: string; goal: number }[] = [
  { k: "missions_ok", label: "Missões cumpridas", icon: "missoes", goal: 50 },
  { k: "missions_s", label: "Missões rank S", icon: "lendario", goal: 5 },
  { k: "expeditions_ok", label: "Expedições bem-sucedidas", icon: "expedicao", goal: 25 },
  { k: "attacks_won", label: "Batalhas vencidas", icon: "guerra", goal: 10 },
  { k: "births", label: "Nascimentos na vila", icon: "baby", goal: 30 },
  { k: "known", label: "Ninjas famosos recrutados", icon: "convocar", goal: 10 },
  { k: "legends", label: "Lendários na vila", icon: "crown", goal: 3 },
  { k: "buildings", label: "Níveis de construção", icon: "construcoes", goal: 60 },
  { k: "invites", label: "Amigos convidados", icon: "convidar", goal: 5 },
];

export default function Perfil() {
  const { act, state } = useGame();
  const torre = state?.buildings.torre?.level ?? 1;
  const { data: p, reload } = useRpc<Profile>("kv_profile");
  const [pick, setPick] = useState(false), [prova, setProva] = useState<Prova>(null);
  if (!p) return <p className="text-stone-500">Carregando perfil…</p>;
  const st = p.stats; const tier = repTier(p.reputation);
  const k = p.kage;
  const days = st.days ?? 0, cos = prova ? { ...state?.village.cos, ...prova } : state?.village.cos;   // prova: o que a pessoa está experimentando em Personalizar
  const ok = st.missions_ok ?? 0, fail = st.missions_fail ?? 0;

  async function choose(c: Char) {
    const r = await act("kv_set_avatar", { p_char: c.id }, `Foto de perfil: ${c.name}.`);
    if (r !== null) { sfx.reveal(c.legend); setPick(false); reload(); }
  }

  return (
    <div>
      <h1 className="h1">Perfil do Kage</h1>
      <p className="sub">Sua história no mundo ninja: o que você já fez, sua reputação e o seu Kage.</p>

      <FaixaViva id="cartao-perfil" k={cos?.fv} className="mb-4 scroll-mt-28" style={fundoDe(cos)}>
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-orange-600/10 blur-2xl" />
        <div className="flex flex-wrap items-center gap-4">
          <button onClick={() => setPick(true)} className="group relative shrink-0" title="Trocar foto">
            <FotoPerfil src={p.avatar?.image} alt={p.avatar?.name} cos={cos} size={112} className={folgaAura(cos?.au, "mx-2")} vazio={<span className="grid h-full w-full place-items-center text-4xl font-black text-stone-600">?</span>} />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-bold text-white shadow group-hover:bg-orange-500">trocar foto</span>
          </button>
          <div className={`min-w-0 flex-1 ${cos?.au ? "basis-52" : ""}`}>
            <div className="font-ninja text-2xl leading-tight">{p.username}</div>
            {p.avatar && <div className="text-xs text-stone-500">foto: {p.avatar.name}</div>}
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-300">{state && <VillageCrest flag={{ ...state.village, cos }} size={cos?.m || cos?.ml || cos?.fx ? 60 : 32} />}<span className="min-w-0">Kage de <b className="inline-flex max-w-full align-bottom"><NomeVila name={p.village.name} id={prova ? null : state?.village.id} cos={prova ? { ...cos, ap: prova.nm ? 1 : cos?.ap } : cos} /></b> <span className="text-xs text-stone-400">({KAGE_TITLES[torre] ?? "Vila"})</span>
              <span className="ml-1 text-xs" style={{ color: COUNTRIES[p.village.country]?.color }}>● {COUNTRIES[p.village.country]?.name}</span>
              {p.village.alliance && <span className="ml-1 text-xs text-sky-300">[{p.village.alliance}]</span>}</span></div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Titulo p={cos?.t ?? cos?.ti} />
              {(p.village.titles ?? []).map((t) => <span key={t} className="rounded-full border border-amber-700 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">{t}</span>)}
              <span className="rounded-full border border-stone-700 bg-stone-900 px-2 py-0.5 text-[11px] text-stone-300">{days} dia(s) no comando</span>
              {p.rank_pos && <span className="rounded-full border border-stone-700 bg-stone-900 px-2 py-0.5 text-[11px] text-stone-300">#{p.rank_pos} no ranking</span>}
            </div>
          </div>
          <div className="w-full rounded-xl border border-orange-800/60 bg-gradient-to-br from-orange-950/60 to-stone-950 p-3 sm:w-60">
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-300">Reputação</div>
            <div className="flex items-baseline gap-2"><span className="text-3xl font-black tabular-nums">{fmt(p.reputation)}</span><span className="text-sm font-bold text-amber-200">{tier.name}</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-gradient-to-r from-orange-500 to-red-600" style={{ width: `${tier.pct}%` }} /></div>
            <div className="mt-1 text-[10px] text-stone-500">{tier.next ? `faltam ${fmt(tier.need)} para ${tier.next}` : "reputação máxima"}</div>
          </div>
        </div>
      </FaixaViva>

      {state && <Personalizar setProva={setProva} onFoto={() => setPick(true)} />}
      {state && <VillageCrestEditor v={state.village} />}

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="panel space-y-3">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="crown" size={16} className="text-amber-300" />Status do Kage</h2>
          {!k ? <p className="text-sm text-stone-500">Sua vila está sem Kage no momento.</p> : <>
            <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
              <b className="text-lg">{k.name}</b>
              <span className="text-stone-400"><TextoClas t={`${rankName(Number(k.rank))} · ${Math.floor(Number(k.age))} anos${k.clan ? ` · clã ${k.clan}` : ""}`} /></span>
              <span className="ml-auto flex items-center gap-1 font-bold text-red-300"><Icon name="sword" size={14} />{fmt(Number(k.power))} de poder</span>
            </div>
            {k.kekkei && <div className="text-xs text-fuchsia-300">Kekkei genkai: {k.kekkei}</div>}
            <div className="space-y-1.5">
              {ATTRS.map((a) => {
                const n = Number(k[a] ?? 0);
                return (
                  <div key={a} className="flex items-center gap-2 text-xs">
                    <span className="w-24 text-stone-400">{ATTR_LABEL[a]}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${Math.min(100, n)}%`, background: ATTR_COLOR[a] }} /></div>
                    <span className="w-7 text-right tabular-nums font-bold">{n}</span>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-stone-950 p-2"><div className="text-stone-500">Felicidade</div><b>{Number(k.happiness)}%</b></div>
              <div className="rounded-lg bg-stone-950 p-2"><div className="text-stone-500">Aprovação</div><b>{Math.round(p.village.approval)}%</b></div>
              <div className="rounded-lg bg-stone-950 p-2"><div className="text-stone-500">Prestígio</div><b>{fmt(p.village.prestige)}</b></div>
            </div>
            {k.traits?.length > 0 && <div className="flex flex-wrap gap-1">{k.traits.map((t) => <span key={t} className="rounded bg-stone-800 px-1.5 py-0.5 text-[11px] text-stone-300">{t}</span>)}</div>}
          </>}
          <div className="grid grid-cols-3 gap-2 border-t border-stone-800 pt-3 text-center text-xs">
            <div><div className="text-lg font-black tabular-nums">{st.population}</div><div className="text-stone-500">moradores</div></div>
            <div><div className="text-lg font-black tabular-nums">{st.ninjas}</div><div className="text-stone-500">ninjas</div></div>
            <div><div className="text-lg font-black tabular-nums">{st.generations}</div><div className="text-stone-500">geração</div></div>
          </div>
        </div>

        <div className="panel space-y-3">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="scroll" size={16} className="text-orange-300" />O que você já fez</h2>
          <div className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-stone-950 p-2"><div className="text-lg font-black text-emerald-300">{ok}</div><div className="text-stone-500">missões ok</div></div>
            <div className="rounded-lg bg-stone-950 p-2"><div className="text-lg font-black text-red-300">{fail}</div><div className="text-stone-500">falhas</div></div>
            <div className="rounded-lg bg-stone-950 p-2"><div className="text-lg font-black">{ok + fail ? Math.round((ok / (ok + fail)) * 100) : 0}%</div><div className="text-stone-500">aproveitamento</div></div>
            <div className="rounded-lg bg-stone-950 p-2"><div className="text-lg font-black">{st.attacks_won}–{st.attacks_lost}</div><div className="text-stone-500">batalhas V–D</div></div>
          </div>
          <div className="space-y-2">
            {FEATS.map((f) => {
              const n = st[f.k] ?? 0; const done = n >= f.goal;
              return (
                <div key={f.k} className="flex items-center gap-2 text-xs">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${done ? "bg-amber-500 text-stone-950" : "bg-stone-800 text-stone-400"}`}><Icon name={f.icon} size={14} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between"><span>{f.label}</span><span className="tabular-nums text-stone-400">{fmt(n)}/{f.goal}</span></div>
                    <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-stone-800"><div className={`h-full ${done ? "bg-amber-400" : "bg-orange-700"}`} style={{ width: `${Math.min(100, (n / f.goal) * 100)}%` }} /></div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-stone-800 pt-2 text-[11px] text-stone-500">
            <span>{st.villages} vila(s) fundada(s)</span>{st.fallen > 0 && <span>· {st.fallen} vila(s) perdida(s)</span>}<span>· {st.codes} código(s) resgatado(s)</span>
          </div>
        </div>
      </div>

      <Modal open={pick} onClose={() => setPick(false)} title="Escolha sua foto de perfil">
        {pick && <CharPicker current={p.avatar?.id} onPick={choose} />}
      </Modal>
      <AvisosCelular />
      <SonsAvisos />
    </div>
  );
}

function CharPicker({ current, onPick }: { current?: number; onPick: (c: Char) => void }) {
  const { data } = useRpc<Char[]>("kv_characters_list");
  const [q, setQ] = useState("");
  const [legends, setLegends] = useState(false);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data ?? []).filter((c) => (!legends || c.legend) && (!t || c.name.toLowerCase().includes(t) || (c.clan ?? "").toLowerCase().includes(t)));
  }, [data, q, legends]);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar personagem ou clã…" className="flex-1 rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm" />
        <button onClick={() => setLegends(!legends)} className={`btn-ghost btn-sm ${legends ? "border-amber-500 text-amber-300" : ""}`}>Lendários</button>
      </div>
      {!data ? <p className="text-sm text-stone-500">Carregando personagens…</p> : (
        <div className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {list.slice(0, 200).map((c) => (
            <button key={c.id} onClick={() => onPick(c)} className={`group overflow-hidden rounded-xl border text-left transition hover:-translate-y-0.5 ${c.id === current ? "border-orange-500" : c.legend ? "border-amber-700" : "border-stone-800 hover:border-stone-500"}`}>
              <div className="aspect-[3/4] bg-stone-900"><img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover object-top" /></div>
              <div className="truncate px-1.5 py-1 text-[11px] font-semibold">{c.legend && <span className="text-amber-300">★ </span>}{c.name}</div>
            </button>
          ))}
          {list.length === 0 && <p className="col-span-full text-sm text-stone-500">Ninguém com esse nome.</p>}
        </div>
      )}
    </div>
  );
}
