"use client";
// Terras raras: dominar, manter, tirar o recurso e levar a carga para a vila.
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { Cena, Lutaram, Vida } from "@/components/Cena";
import { Avatar, Item, Modal, NinjaPicker, Tabs } from "@/components/ui";
import { NIVEL_TERRA, PAPEL, fotoTerra, horas, type Land, type LandDef, type LandReport, type Papel, type Terras } from "@/lib/guerra";
import { ago, fmt, itemName, stock, until, type Resident } from "@/lib/kv";

const NIVEL_COR = ["", "#4ade80", "#fbbf24", "#fb7185"];
export default function TerrasPage() {
  const { state } = useGame(), s = state!, now = useNow(), { data: d, reload } = useRpc<Terras>("kv_terras");
  const [tab, setTab] = useState<"minhas" | "mundo" | "relatorios">("mundo"), [atk, setAtk] = useState<string | null>(null), [f, setF] = useState<"" | "livre" | "vila" | "1" | "2" | "3">("");
  if (!d) return <div className="p-8 text-center text-stone-500">Abrindo o mapa das terras raras…</div>;
  const minhas = d.lands.filter((l) => l.stock !== undefined), fora = d.moves.find((m) => m.kind === "ataque"), cheio = minhas.length >= d.max;
  const lista = d.lands.filter((l) => !f || (f === "livre" ? !l.owner : f === "vila" ? !!l.owner : d.defs[l.code].t === +f)).sort((a, b) => d.defs[a.code].t - d.defs[b.code].t || d.defs[a.code].name.localeCompare(d.defs[b.code].name));
  return (
    <div>
      <h1 className="h1">Terras raras</h1>
      <p className="sub">Lugares do anime que nenhuma vila controla. Vença quem mora lá, deixe trabalhadores, guardas e médicos no posto e traga a carga para casa. A terra pode ser atacada por bandos e por outras vilas.</p>
      {d.coming.map((c) => <div key={c.id} className="panel mb-3 border-red-700 bg-red-950/40 text-sm" data-terra-ataque><b className="flex items-center gap-2 text-red-200"><Icon name="alert" />Ataque a caminho de {d.defs[c.code].name}</b><span translate="no">{c.from}</span> mandou {c.n} ninjas. Eles chegam em <b className="kv-pulse">{until(c.ends_at, now)}</b>. Reforce a guarda.</div>)}
      {d.moves.map((m) => <div key={m.id} className="panel mb-3 flex flex-wrap items-center gap-2 text-sm"><Icon name={m.kind === "carga" ? "bag" : "guerra"} /><span className="min-w-0 flex-1">{m.kind === "carga" ? <>Carga de {d.defs[m.code].name} na estrada: <b>{m.qty} × {itemName(s, d.defs[m.code].item)}</b>{m.n > 0 ? `, com ${m.n} guarda${m.n > 1 ? "s" : ""}` : ", sem escolta"}</> : <>{m.n} ninjas marcham para <b>{d.defs[m.code].name}</b></>}</span><b className="text-orange-300">{until(m.ends_at, now)}</b></div>)}
      <Tabs value={tab} onChange={setTab} items={[["mundo", `Mundo (${d.lands.length})`], ["minhas", `Minhas (${minhas.length} de ${d.max})`], ["relatorios", `Relatórios (${d.reports.length})`]]} />

      {tab === "mundo" && <>
        {d.torre < 3 && <p className="panel mb-3 border-amber-800 bg-amber-950/30 text-sm">Dominar terras raras exige a Torre do Kage nível 3.</p>}
        <div className="mb-3 flex flex-wrap gap-1.5">{([["", "Todas"], ["livre", "Sem dono"], ["vila", "Com dono"], ["1", "Próximas"], ["2", "Perigosas"], ["3", "Lendárias"]] as const).map(([k, l]) => <button key={k} onClick={() => setF(k)} className={`chip ${f === k ? "chip-on" : ""}`}>{l}</button>)}</div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">{lista.map((l) => <CartaTerra key={l.code} l={l} d={d.defs[l.code]} now={now} mine={l.stock !== undefined} onAtk={() => setAtk(l.code)} onMine={() => setTab("minhas")}
          why={l.torre > d.torre ? `Exige a Torre do Kage nível ${l.torre}` : fora ? "Seu grupo de ataque ainda não voltou" : cheio ? "Sem vaga para outra terra: suba a Torre ou deixe uma" : l.ally ? "É de um aliado" : l.shield && new Date(l.shield).getTime() > now ? `Protegida por mais ${until(l.shield, now)}` : null} />)}</div>
        {lista.length === 0 && <p className="py-6 text-center text-sm text-stone-500">Nenhuma terra com esse filtro.</p>}</>}

      {tab === "minhas" && <div className="space-y-4">
        {minhas.length === 0 && <div className="panel text-sm text-stone-400">Sua vila ainda não tem nenhuma terra rara. Na aba Mundo, escolha uma e mande de 3 a 12 ninjas. O chefe local guarda a vida que perdeu entre um ataque e outro, por um tempo.</div>}
        {minhas.map((l) => <Posto key={l.code} l={l} d={d.defs[l.code]} t={d} reload={reload} />)}</div>}

      {tab === "relatorios" && <div className="space-y-2">{d.reports.length === 0 && <p className="text-sm text-stone-500">Nada aconteceu nas suas terras ainda.</p>}{d.reports.map((r) => <Relato key={r.id} r={r} d={d.defs[r.code]} now={now} />)}</div>}
      <Modal open={!!atk} onClose={() => setAtk(null)} title={atk ? `Atacar ${d.defs[atk].name}` : ""}>{atk && <Atacar l={d.lands.find((x) => x.code === atk)!} d={d.defs[atk]} fim={() => { setAtk(null); reload(); }} />}</Modal>
    </div>
  );
}

function CartaTerra({ l, d, now, mine, why, onAtk, onMine }: { l: Land; d: LandDef; now: number; mine: boolean; why: string | null; onAtk: () => void; onMine: () => void }) {
  const s = useGame().state!, hp = l.hp ?? l.gar;
  return <article data-terra={l.code} className={`flex flex-col overflow-hidden rounded-xl border bg-stone-950/60 ${mine ? "border-emerald-700" : "border-stone-800"}`}>
    <div className="relative"><img src={fotoTerra(l.code, true)} alt={d.name} loading="lazy" className="aspect-[16/9] w-full object-cover" /><span className="absolute left-2 top-2 rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-bold" style={{ color: NIVEL_COR[d.t] }}>{NIVEL_TERRA[d.t]}</span>{mine && <span className="absolute right-2 top-2 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold">Sua</span>}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black to-transparent p-2.5 pt-8"><b className="block text-sm leading-tight sm:text-base">{d.name}</b><span className="hidden text-[11px] text-stone-300 sm:block">{d.lugar}</span></div></div>
    <div className="flex flex-1 flex-col gap-1.5 p-2 text-[11px] sm:gap-2 sm:p-3 sm:text-xs"><p className="hidden text-stone-400 sm:block">{d.d}</p><div className="flex flex-wrap items-center gap-x-1.5"><Item k={d.item} s={s} bare /><span className="text-stone-500">você tem {fmt(stock(s.village, d.item))}</span></div>
      {l.owner ? <p className="text-stone-300">Dona: <b translate="no">{l.name}</b>{l.level ? ` · posto nível ${l.level}` : ""}</p> : <div><div className="mb-0.5 flex flex-wrap justify-between gap-x-2"><span className="text-red-200">{d.npc}</span><span className="tabular-nums text-stone-400">{fmt(hp)}{hp < l.gar ? ` de ${fmt(l.gar)}` : ""}</span></div><Vida v={hp} max={l.gar} h={6} /></div>}
      <div className="mt-auto pt-1">{mine ? <button className="btn-ghost btn-sm w-full" onClick={onMine}>Cuidar do posto</button> : <button data-atacar className="btn btn-sm w-full whitespace-normal !text-[11px] leading-tight sm:!text-xs" disabled={!!why} onClick={onAtk}>{why ?? `Atacar · chega em até ${horas(d.mins)}`}</button>}</div></div></article>;
}

function Atacar({ l, d, fim }: { l: Land; d: LandDef; fim: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), [team, setTeam] = useState<number[]>([]), [busy, setBusy] = useState(false);
  const pow = s.residents.filter((r) => team.includes(r.id)).reduce((a, r) => a + r.power, 0), hp = l.hp ?? l.gar, novo = l.owner && s.village.protected_until && new Date(s.village.protected_until).getTime() > now;
  const go = async () => { if (novo && !confirm("Atacar a terra de outra vila acaba com a proteção de vila nova da sua. Atacar mesmo assim?")) return; setBusy(true); const r = await act("kv_land_attack", { p_code: l.code, p_ids: team }, `O grupo partiu para ${d.name}!`); setBusy(false); if (r !== null) fim(); };
  return <div className="space-y-3 text-sm"><Cena src={fotoTerra(l.code)} alt={d.name}><b>{d.name}</b><span className="block text-xs text-stone-300">{l.owner ? <>Defendida por <span translate="no">{l.name}</span></> : d.npc}</span></Cena>
    <p className="text-xs text-stone-400">{l.owner ? "A força dos guardas de lá é secreta. Quem vence toma a terra, e o que estava no depósito vai junto." : "O dano que o seu grupo causar fica: quem defende perde força e só se recupera aos poucos. Vários ataques derrubam uma terra forte."}</p>
    <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={12} minAge={16} filter={(r) => !r.is_kage && !r.loan_from} />
    <div className="rounded-xl border border-stone-700 bg-stone-950/60 p-3 text-xs"><div className="flex justify-between"><span>Força do grupo</span><b className="text-orange-300">{fmt(pow)}</b></div>{!l.owner && <div className="flex justify-between"><span>Força de quem defende</span><b className="text-red-300">{fmt(hp)}</b></div>}</div>
    <button className="btn w-full" disabled={busy || team.length < 3} onClick={go}><Icon name="guerra" size={16} />{team.length < 3 ? "Escolha de 3 a 12 ninjas" : `Atacar com ${team.length} ninjas`}</button></div>;
}

const custo = (l: number) => { const k = l === 1 ? 1 : 3; return [["ryo", 3000 * k], ["wood", 1200 * k], ["stone", 1200 * k], ["ferro", 60 * k]] as [string, number][]; };
function Posto({ l, d, t, reload }: { l: Land; d: LandDef; t: Terras; reload: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), [papel, setPapel] = useState<Papel | null>(null), [busy, setBusy] = useState(false), [n, setN] = useState(2);
  const gente = (p: Papel) => s.residents.filter((r) => r.land?.c === l.code && r.land.r === p), run = async (fn: string, a: Record<string, unknown>, ok: string) => { setBusy(true); const r = await act(fn, a, ok); setBusy(false); if (r !== null) reload(); return r; };
  const obra = gente("obra"), guarda = gente("guarda"), med = gente("medico"), st = l.stock ?? 0, cap = l.cap ?? 1, nv = l.level ?? 1, carga = t.moves.find((m) => m.kind === "carga" && m.code === l.code), caminho = (r: Resident) => !!r.land && new Date(r.land.at).getTime() > now, ferido = (r: Resident) => !!r.injured_until && new Date(r.injured_until).getTime() > now, livres = guarda.filter((r) => !r.land?.cg && !caminho(r) && !ferido(r)).length, falta = custo(nv).filter(([k, q]) => stock(s.village, k) < q), leva = Math.min(n, livres);
  const raid = l.raid_at ? new Date(l.raid_at).getTime() : 0, perigo = raid > now && raid - now < 6 * 3600000;
  return <article className="overflow-hidden rounded-xl border border-stone-700 bg-stone-950/60" data-posto={l.code}>
    <Cena src={fotoTerra(l.code)} alt={d.name} alta className="rounded-none border-0"><div className="flex flex-wrap items-end justify-between gap-2"><div><b className="font-ninja text-xl">{d.name}</b><span className="block text-xs text-stone-300">Posto nível {nv} · seu há {ago(l.since!, now).replace(/^há /, "")}</span></div><Item k={d.item} s={s} bare /></div></Cena>
    <div className="grid gap-4 p-3 lg:grid-cols-2">
      <div className="space-y-3">
        {l.raid_at && <div className={`rounded-xl border p-2.5 text-xs ${perigo ? "border-red-700 bg-red-950/40" : "border-stone-800"}`}><b className="flex items-center gap-1.5 text-red-200"><Icon name="alert" size={14} />{d.npc} querem a terra de volta</b>Ataque em <b>{until(l.raid_at, now)}</b> com força perto de <b>{fmt(l.raid_pw ?? 0)}</b>. Sua guarda soma <b className={(l.def ?? 0) >= (l.raid_pw ?? 0) ? "text-emerald-300" : "text-red-300"}>{fmt(l.def ?? 0)}</b>.</div>}
        {!l.raid_at && <p className="text-xs text-stone-400">Força da guarda: <b className="text-sky-300">{fmt(l.def ?? 0)}</b>. Bandos daqui costumam atacar com força perto de {fmt(l.raid_pw ?? 0)}.</p>}
        {(l.losses ?? 0) > 0 && <p className="text-xs text-amber-300">O posto perdeu {l.losses === 1 ? "a última defesa" : `as últimas ${l.losses} defesas`}. Com 3 derrotas seguidas, a terra volta a ser de quem morava lá.</p>}
        {(Object.keys(PAPEL) as Papel[]).map((p) => { const q = gente(p), max = l.slots?.[p] ?? 0; return <div key={p} className="rounded-xl border border-stone-800 p-2.5"><div className="flex items-center gap-2"><Icon name={PAPEL[p].icon} size={16} /><b className="text-sm">{PAPEL[p].pl}</b><span className="text-xs text-stone-500">{q.length} de {max}</span><button data-papel={p} className="btn-ghost btn-sm ml-auto" onClick={() => setPapel(p)}>{q.length ? "Trocar" : "Escolher"}</button></div>
          {q.length > 0 ? <div className="mt-1.5 flex flex-wrap gap-1">{q.map((r) => { const f = ferido(r), vai = caminho(r); return <span key={r.id} title={`${r.name}${f ? " · ferido" : r.land?.cg ? " · na escolta" : vai ? ` · chega em ${until(r.land!.at, now)}` : ""}`} className={`relative ${r.land?.cg || vai ? "opacity-40" : ""}`}><Avatar r={r} size={30} />{f && <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-red-600 p-0.5"><Icon name="hospital" size={9} /></span>}</span>; })}</div> : <p className="mt-1 text-[11px] text-stone-500">{PAPEL[p].d}</p>}{q.some(caminho) && <p className="mt-1 text-[11px] text-orange-300">{q.filter(caminho).length} a caminho, chegam em {until(q.filter(caminho).map((r) => r.land!.at).sort().at(-1)!, now)}.</p>}</div>; })}
        {med.length > 0 && <p className="text-[11px] text-stone-500">Os médicos cortam {Math.round((l.care ?? 0) * 100)}% do risco de morte e aceleram a cura no posto.</p>}
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-stone-800 p-3"><div className="flex items-baseline justify-between text-sm"><b>Depósito do posto</b><span className="tabular-nums"><b className="text-teal-300">{Math.floor(st)}</b> de {cap}</span></div><div className="my-1.5"><Vida v={st} max={cap} c="#2dd4bf" /></div>
          <p className="text-xs text-stone-400">{obra.length ? `Produz ${(l.rate ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} por hora${st >= cap ? ". O depósito está cheio, mande a carga." : "."}` : "Sem trabalhadores, nada é produzido."}</p>
          {carga ? <p className="mt-2 text-xs text-orange-300">Carga na estrada: chega em {until(carga.ends_at, now)}.</p> : <><label className="mt-2 flex items-center gap-2 text-xs"><span className="flex-1">Guardas na escolta: <b>{leva}</b></span><input type="range" min={0} max={Math.max(1, Math.min(6, livres))} value={leva} disabled={!livres} onChange={(e) => setN(+e.target.value)} aria-label="Guardas na escolta" className="w-32 accent-orange-500" /></label>
            <button data-carga className="btn btn-sm mt-2 w-full" disabled={busy || st < 5} onClick={() => run("kv_land_send", { p_code: l.code, p_n: leva }, "A carga saiu para a vila!")}><Icon name="bag" size={14} />{st < 5 ? "Junte pelo menos 5 unidades" : `Mandar ${Math.floor(st)} para a vila`}</button>{leva === 0 && st >= 5 && <p className="mt-1 text-[11px] text-amber-300">Sem escolta, o risco de assalto na estrada é maior.</p>}</>}</div>
        <div className="rounded-xl border border-stone-800 p-3 text-xs"><b className="text-sm">Carga automática</b><p className="text-stone-400">Quando o depósito encher, a carga sai sozinha com a escolta escolhida.</p><div className="mt-1.5 flex flex-wrap gap-1">{[null, 0, 1, 2, 3, 4, 6].map((q) => <button key={String(q)} disabled={busy} className={`chip ${(l.auto_n ?? null) === q ? "chip-on" : ""}`} onClick={() => run("kv_land_auto", { p_code: l.code, p_n: q }, q === null ? "Carga automática desligada." : "Carga automática ligada.")}>{q === null ? "Desligada" : q === 0 ? "Sem escolta" : `${q} guarda${q > 1 ? "s" : ""}`}</button>)}</div></div>
        {nv < 3 && <div className="rounded-xl border border-stone-800 p-3 text-xs"><b className="text-sm">Melhorar para o nível {nv + 1}</b>{l.up_until ? <p className="text-orange-300">Obra pronta em {until(l.up_until, now)}.</p> : <><p className="text-stone-400">Mais vagas, depósito maior e +1 vaga de médico. Leva {6 * nv} h.</p><div className="my-1.5 flex flex-wrap gap-1.5">{custo(nv).map(([k, q]) => <span key={k} className={falta.some(([x]) => x === k) ? "text-red-300" : ""}><Item k={k} q={stock(s.village, k)} need={q} s={s} /></span>)}</div><button className="btn-ghost btn-sm w-full" disabled={busy || falta.length > 0} onClick={() => run("kv_land_up", { p_code: l.code }, "Obra do posto começou!")}>{falta.length ? "Faltam recursos" : "Começar a obra"}</button></>}</div>}
        <button className="text-xs text-stone-500 underline hover:text-red-300" disabled={busy} onClick={() => { if (confirm(`Deixar ${d.name}? Todos voltam para a vila, e o que está no depósito se perde.`)) run("kv_land_leave", { p_code: l.code }, `Sua vila deixou ${d.name}.`); }}>Deixar esta terra</button>
      </div></div>
    <Modal open={!!papel} onClose={() => setPapel(null)} title={papel ? `${PAPEL[papel].pl} em ${d.name}` : ""}>{papel && <Escala key={papel} papel={papel} l={l} atual={gente(papel).map((r) => r.id)} fim={() => { setPapel(null); reload(); }} />}</Modal></article>;
}

const podeMedico = (r: Resident) => (r.intel + r.chakra) / 2 >= 75;
function Escala({ papel, l, atual, fim }: { papel: Papel; l: Land; atual: number[]; fim: () => void }) {
  const { state, act } = useGame(), s = state!, now = useNow(), [ids, setIds] = useState<number[]>(atual), [busy, setBusy] = useState(false), max = l.slots?.[papel] ?? 1;
  return <div className="space-y-3 text-sm"><p className="text-xs text-stone-400">{PAPEL[papel].d} Quem fica no posto não trabalha nem luta na vila até voltar.</p>
    <NinjaPicker s={s} now={now} value={ids} onChange={setIds} max={max} minAge={16} civis={papel === "obra"} dentro={atual} noTeams filter={(r) => !r.is_kage && !r.jin && !r.loan_from && (papel !== "medico" || podeMedico(r) || atual.includes(r.id))} />
    <button data-salvar className="btn w-full" disabled={busy || (ids.length === atual.length && ids.every((x) => atual.includes(x)))} onClick={async () => { setBusy(true); const r = await act("kv_land_staff", { p_code: l.code, p_role: papel, p_ids: ids }, "Posto atualizado."); setBusy(false); if (r !== null) fim(); }}>{ids.length ? `Deixar ${ids.length} no posto` : "Chamar todos de volta"}</button></div>;
}

function Relato({ r, d, now }: { r: LandReport; d: LandDef; now: number }) {
  const s = useGame().state!, p = r.report, outro = p.other ? <span translate="no">{p.other}</span> : p.npc;
  const t = p.off ? "Voltaram sem lutar" : r.kind === "ataque" ? (r.win ? "Terra dominada" : "O ataque não bastou") : r.kind === "carga" ? (r.win ? "Carga entregue" : "Carga assaltada") : r.win ? "Ataque repelido" : p.lost === true ? "Terra perdida" : "O posto foi saqueado";
  return <div data-relato className={`flex gap-3 rounded-xl border p-3 text-sm ${p.off ? "border-stone-800" : r.win ? "border-emerald-900 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}><img src={fotoTerra(r.code, true)} alt="" loading="lazy" className="hidden h-14 w-24 shrink-0 rounded-lg object-cover sm:block" /><div className="min-w-0 flex-1">
    <div className="flex flex-wrap items-baseline gap-x-2"><b>{t}</b><span className="text-stone-400">{d.name}</span><span className="ml-auto text-xs text-stone-500">{ago(r.at, now)}</span></div>
    {p.off ? <p className="text-xs text-stone-400">{p.off}</p> : r.kind === "carga" ? <p className="text-xs">Chegaram <b className="text-teal-300">{p.qty} × {itemName(s, p.item ?? d.item)}</b>{typeof p.lost === "number" && p.lost > 0 ? `. Bandidos levaram ${p.lost}.` : "."}</p>
      : <><p className="text-xs">{r.kind === "ataque" ? "Seu grupo" : outro} <b className="text-orange-300">{fmt(p.att ?? 0)}</b> × <b className="text-sky-300">{fmt(p.def ?? 0)}</b> {r.kind === "ataque" ? outro : "sua guarda"}</p>
        {r.kind === "ataque" && !r.win && p.left !== undefined && !p.other && <p className="text-xs text-stone-400">Causou {fmt(p.dmg ?? 0)} de dano. Restam {fmt(p.left)} de {fmt(p.gar ?? 0)}.</p>}
        {r.kind === "defesa" && !r.win && (p.stock ?? 0) > 0 && <p className="text-xs text-red-300">Levaram {p.stock} do depósito.</p>}</>}
    <div className="mt-1 space-y-0.5"><Lutaram t={r.kind === "ataque" ? "Seus ninjas" : r.kind === "carga" ? "Escolta" : "Atacantes"} l={p.attackers} /><Lutaram t="Defensores" l={p.defenders} /></div></div></div>;
}
