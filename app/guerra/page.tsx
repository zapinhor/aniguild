"use client";
import { useEffect, useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Chave } from "@/components/Chave";
import { useRpc } from "@/components/useRpc";
import { Item, NinjaPicker, Tabs } from "@/components/ui";
import { Invadir } from "@/components/Invadir";
import { RelatoInvasao, Vigilancia } from "@/components/Vigilancia";
import type { Invasoes } from "@/lib/guerra";
import type { MapRegion } from "@/components/World";
import { OBJECTIVE, ago, fmt, novaVila, until } from "@/lib/kv";

type Fate = { name: string; fate: string };
type Report = { win: boolean; attack: number; defense: number; rounds: number; attackers: Fate[]; defenders: Fate[]; loot: Record<string, number>; captured: string | null;
  highlight: string; powder: boolean; wall: number; allies: number; attacker_name: string; defender_name: string };
type War = {
  defense: { auto?: number[]; patrol?: number; total: number; ninjas: number; wall: number; allies: number; ids: number[] } & Record<string, unknown>; gear: number; powder: number; torre: number; protected_until: string;
  outgoing: { id: number; target: string; objective: string; arrives_at: string; n: number }[];
  incoming: { id: number; from: string; objective: string; arrives_at: string; n: number }[];
  reports: { id: number; mine: boolean; objective: string; at: string; report: Report }[];
  targets: { id: string; name: string; kage: string; torre: number; dist: number; prestige: number; alliance: string | null; protected: boolean; treaty: boolean; ally: boolean; traitor: boolean }[];
};
const FATE: Record<string, string> = { morto: "morto", ferido: "ferido", ileso: "ileso", capturado: "capturado" };

export default function Guerra() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const { data: w, reload } = useRpc<War>("kv_war");
  const { data: inv, reload: reinv } = useRpc<Invasoes>("kv_invasoes");
  const [tab, setTab] = useState<"invadir" | "defesa" | "ataque" | "conquista" | "relatorios">("invadir");
  const [target, setTarget] = useState("");
  const [team, setTeam] = useState<number[]>([]);
  useEffect(() => { const t = new URLSearchParams(window.location.search).get("alvo"); if (t) setTarget(t); const h = () => { if (window.location.hash === "#defesa") setTab("defesa"); }; h(); window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);
  if (!w || !inv) return <p className="text-stone-500">Carregando…</p>;
  const defenders = s.residents.filter((r) => r.status === "morador" && r.defender);
  const myTorre = w.torre;
  const tgt = w.targets.find((t) => t.id === target);
  const blocked = (t: War["targets"][number]) => t.protected ? "sob proteção" : t.ally ? "aliado" : t.treaty ? "pacto ativo" : Math.abs(t.torre - myTorre) > 1 ? "nível muito diferente" : null;

  return (
    <div>
      <h1 className="h1">Guerra</h1>
      <p className="sub">Mande um grupo a outra vila buscar alguém de um clã, um lendário, o jinchuuriki ou uma relíquia, em silêncio ou lutando. Ataques abrem com a Torre 4, e vilas novas ficam 7 dias protegidas. Ninjas que morrem não voltam.</p>
      {inv.in.length > 0 && <div className="panel mb-4 border-red-700 bg-red-950/40" data-invasao-dentro>
        <h2 className="mb-1 flex items-center gap-2 font-bold text-red-200"><Icon name="alert" />Invasão!</h2>
        {inv.in.map((i) => <div key={i.id} className="text-sm">{i.style === "assalto" ? <><span translate="no">{i.from}</span> mandou {i.n} ninjas contra a vila. Eles agem em <b className="kv-pulse">{until(i.ends_at, now)}</b></> : <>Os vigias viram espiões desconhecidos dentro da vila. Eles fogem em <b className="kv-pulse">{until(i.ends_at, now)}</b></>}</div>)}
        <p className="mt-1 text-xs text-red-200/80">Escale os melhores defensores e dobre a guarda. Vale até o último minuto.</p>{tab !== "defesa" && <button className="btn btn-sm mt-2" data-abrir-defesa onClick={() => setTab("defesa")}><Icon name="shield" size={14} />Abrir a defesa</button>}</div>}
      {w.incoming.length > 0 && (
        <div className="panel mb-4 border-red-700 bg-red-950/40">
          <h2 className="mb-1 flex items-center gap-2 font-bold text-red-200"><Icon name="alert" />Ataques chegando</h2>
          {w.incoming.map((a) => <div key={a.id} className="text-sm">{a.from} · {OBJECTIVE[a.objective]} · {a.n} ninja(s) · chega em <b className="kv-pulse">{until(a.arrives_at, now)}</b></div>)}
          <p className="mt-1 text-xs text-red-200/80">Escale defensores agora (aba Defesa). Ninjas fora da vila não defendem.</p>
        </div>
      )}
      <Tabs value={tab} onChange={setTab} items={[["invadir", "Invadir"], ["defesa", "Defesa e vigilância"], ["ataque", "Saque"], ["conquista", "Conquistar região"], ["relatorios", `Relatórios (${w.reports.length + inv.reports.length})`]]} />

      {tab === "invadir" && <Invadir d={inv} inicio={target || undefined} reload={() => { reinv(); reload(); }} />}

      {tab === "defesa" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-4"><Vigilancia d={inv} reload={reinv} />
          <div className="panel space-y-2">
            <h2 className="font-bold">Poder de defesa: {fmt(Number(w.defense.total ?? 0))}</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-stone-950 p-2">Defensores em casa<br /><b className="text-base">{w.defense.ids.length}</b>{!!w.defense.auto?.length && <span className="text-sky-300"> {w.defense.auto.length} automático{w.defense.auto.length > 1 ? "s" : ""}</span>}</div>
              <div className="rounded-lg bg-stone-950 p-2">Muralha<br /><b className="text-base">nível {s.buildings.muralha?.level ?? 0}</b></div>
              <div className="rounded-lg bg-stone-950 p-2">Armas (kunais)<br /><b className="text-base">{fmt(s.village.items?.armas ?? 0)}</b> <span className="text-emerald-400">+{Math.round((w.gear - 1) * 100)}% poder</span></div>
              <div className="rounded-lg bg-stone-950 p-2">Pólvora (armadilhas)<br /><b className="text-base">{fmt(w.powder)}</b></div>
            </div>
            <p className="text-[11px] text-stone-500">Defensores somam o poder todo e a patrulha soma 10% do dela. Muralha +15%/nível, cada arma +0,5% (até 30%), pólvora gasta 5 para +10%. Aliados da sua aliança mandam 25% da defesa escalada deles.</p>
            {new Date(w.protected_until).getTime() > now && <p className="text-xs text-sky-300"><Icon name="shield" size={13} /> Protegida por mais {until(w.protected_until, now)}.</p>}
          </div></div>
          <div className="panel space-y-2">
            <h2 className="font-bold">Escalar defensores</h2>
            <Chave on={!!s.village.auto_def} label="Defesa automática" hint={`se faltarem defensores, os mais fortes em casa completam ${s.config.auto_def ?? 6}`} onChange={(on) => act("kv_auto_set", { p_what: "defesa", p_on: on }, on ? "Defesa automática ligada." : "Defesa automática desligada.").then(reload)} />
            {!!w.defense.auto?.length && <p className="text-xs text-sky-200">De guarda agora, sem você escolher: {s.residents.filter((r) => w.defense.auto!.includes(r.id)).map((r) => r.name).join(", ")}.</p>}
            <p className="text-[11px] text-stone-500">Marque quem fica de guarda. Também dá para marcar na ficha do morador.</p>
            <NinjaPicker s={s} now={now} value={defenders.map((r) => r.id)} max={99} minAge={14}
              onChange={(ids) => {
                const on = ids.find((id) => !defenders.some((r) => r.id === id));
                const off = defenders.find((r) => !ids.includes(r.id));
                if (on) act("kv_set_defender", { p_id: on, p_on: true }, "Escalado na defesa.").then(reload);
                else if (off) act("kv_set_defender", { p_id: off.id, p_on: false }, "Saiu da defesa.").then(reload);
              }} />
          </div>
        </div>
      )}

      {tab === "ataque" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            {myTorre < 4 && <p className="panel border-amber-800 bg-amber-950/30 text-sm">Ataques abrem com a Torre do Kage nível 4.</p>}
            {w.outgoing.length > 0 && <div className="panel space-y-1"><h2 className="text-sm font-bold">Tropas em marcha</h2>
              {w.outgoing.map((o) => <div key={o.id} className="text-xs">{OBJECTIVE[o.objective]} em {o.target} · {o.n} ninja(s) · chega em {until(o.arrives_at, now)}</div>)}</div>}
            {w.targets.length === 0 && <p className="text-sm text-stone-500">Nenhuma outra vila no mundo ainda.</p>}
            {w.targets.map((t) => {
              const b = blocked(t);
              return (
                <button key={t.id} onClick={() => setTarget(t.id)} className={`w-full rounded-xl border p-2.5 text-left text-sm ${target === t.id ? "border-red-500 bg-red-950/40" : "border-stone-800 bg-stone-900/50"} ${b ? "opacity-50" : ""}`}>
                  <div className="flex items-center gap-2"><b>{t.name}</b>{t.alliance && <span className="text-xs text-sky-300">[{t.alliance}]</span>}{t.traitor && <span className="rounded bg-red-900 px-1 text-[10px]">traidora</span>}<span className="ml-auto text-xs text-stone-500">Torre {t.torre}</span></div>
                  <div className="text-xs text-stone-500">Kage {t.kage} · distância {t.dist} · {t.prestige} prestígio{b ? ` · ${b}` : ""}</div>
                </button>
              );
            })}
          </div>
          <div className="panel h-fit space-y-3 md:sticky md:top-20">
            <h2 className="font-bold">{tgt ? `Saquear ${tgt.name}` : "Escolha um alvo"}</h2>
            <p className="text-xs text-stone-400">O saque leva 20% dos recursos da outra vila. Para trazer alguém ou uma relíquia, use a aba Invadir.</p>
            <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={8} minAge={16} />
            {novaVila(s, now) && myTorre >= 4 && <p className="rounded-lg border border-amber-800 bg-amber-950/30 p-2 text-xs text-amber-200">Sua vila ainda tem a proteção de vila nova por {until(w.protected_until, now)}. <b>Atacar acaba com ela na hora.</b></p>}
            <button className="btn w-full" disabled={!tgt || !team.length || myTorre < 4} onClick={async () => {
              if (novaVila(s, now) && !confirm("Atacar acaba com a proteção de vila nova da sua vila. Marchar mesmo assim?")) return;
              const r = await act("kv_attack", { p_target: target, p_objective: "saque", p_ninjas: team }, `Tropas a caminho de ${tgt?.name}!`);
              if (r !== null) { setTeam([]); reload(); }
            }}><Icon name="guerra" size={16} />Marchar ({team.length}/8)</button>
            <p className="text-[11px] text-stone-500">O tempo de marcha depende da distância. O alvo recebe um alerta e pode escalar a defesa.</p>
          </div>
        </div>
      )}

      {tab === "conquista" && <Conquest s={s} torre={myTorre} reload={reload} />}

      {tab === "relatorios" && (
        <div className="space-y-2">
          {w.reports.length + inv.reports.length === 0 && <p className="text-sm text-stone-500">Nenhuma batalha ainda.</p>}
          {inv.reports.filter((r) => r.report).map((r) => <RelatoInvasao key={`i${r.id}`} r={r} plans={inv.plans} />)}
          {w.reports.map((r) => {
            const good = r.mine ? r.report.win : !r.report.win;
            return (
              <div key={r.id} className={`rounded-xl border p-3 text-sm ${good ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
                <div className="flex flex-wrap items-baseline gap-2"><b>{good ? "Vitória" : "Derrota"}</b> · {r.report.attacker_name} → {r.report.defender_name} ({OBJECTIVE[r.objective]})<span className="ml-auto text-xs text-stone-500">{ago(r.at, now)}</span></div>
                <div className="text-xs text-stone-400">Ataque {fmt(r.report.attack)} × defesa {fmt(r.report.defense)} · {r.report.rounds} rodada(s){r.report.wall ? ` · muralha ${r.report.wall}` : ""}{r.report.powder ? " · armadilhas de pólvora" : ""}{r.report.allies ? ` · ${r.report.allies} aliado(s) ajudaram` : ""}</div>
                <p className="mt-1 italic text-stone-300">{r.report.highlight}</p>
                {Object.keys(r.report.loot ?? {}).length > 0 && <div className="mt-1 flex flex-wrap gap-3">Saque: {Object.entries(r.report.loot).map(([k, q]) => <Item key={k} k={k} q={q} s={s} />)}</div>}
                {r.report.captured && <div className="text-xs text-amber-300">Sequestrado: {r.report.captured}</div>}
                <div className="mt-1 grid gap-1 text-[11px] text-stone-400 sm:grid-cols-2">
                  <div>Atacantes: {r.report.attackers?.map((f) => `${f.name} (${FATE[f.fate] ?? f.fate})`).join(", ")}</div>
                  <div>Defensores: {r.report.defenders?.length ? r.report.defenders.map((f) => `${f.name} (${FATE[f.fate] ?? f.fate})`).join(", ") : "ninguém"}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Conquest({ s, torre, reload }: { s: NonNullable<ReturnType<typeof useGame>["state"]>; torre: number; reload: () => void }) {
  const { act } = useGame();
  const now = useNow();
  const { data } = useRpc<{ regions: MapRegion[] }>("kv_map");
  const [reg, setReg] = useState<number | null>(null);
  const [team, setTeam] = useState<number[]>([]);
  const myA = s.village.alliance_id;
  const home = s.village.region;
  const list = (data?.regions ?? []).filter((g) => !g.village && g.kind !== "ruina_vila" && g.owner_alliance !== myA)
    .map((g) => ({ ...g, dist: home ? Math.abs(g.x - home.x) + Math.abs(g.y - home.y) : 0 })).sort((a, b) => a.dist - b.dist).slice(0, 40);
  if (torre < 6 || !myA) return <p className="panel text-sm text-stone-400">Conquistar regiões exige Torre do Kage nível 6 e estar numa aliança. Regiões conquistadas dão prestígio contínuo à aliança e aparecem no mapa com a sigla dela. Regiões de outra aliança são defendidas pelos membros dela.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="max-h-[520px] space-y-1 overflow-y-auto">
        {list.map((g) => <button key={g.id} onClick={() => setReg(g.id)} className={`w-full rounded-lg border p-2 text-left text-sm ${reg === g.id ? "border-red-500 bg-red-950/40" : "border-stone-800"}`}>
          <b>{g.name}</b> <span className="text-xs text-stone-500">distância {g.dist}{g.alliance_tag ? ` · de [${g.alliance_tag}]` : " · livre"}</span></button>)}
      </div>
      <div className="panel h-fit space-y-3">
        <h2 className="font-bold">Tropa de conquista (2–8 ninjas, Chunin+)</h2>
        <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={8} minAge={16} filter={(r) => r.rank >= 1 || r.is_kage} />
        <button className="btn w-full" disabled={!reg || team.length < 2} onClick={async () => { const r = await act("kv_conquer", { p_region: reg, p_ninjas: team }, "Tropa de conquista partiu!"); if (r !== null) { setTeam([]); reload(); } }}>Conquistar</button>
      </div>
    </div>
  );
}
