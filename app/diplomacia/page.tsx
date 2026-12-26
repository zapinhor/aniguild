"use client";
import { useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/Game";
import { useSearch } from "@/components/Finder";
import { Icon } from "@/components/Icon";
import { PropostaFicha } from "@/components/Proposta";
import { useRpc } from "@/components/useRpc";
import { Avatar, ClanTag, Tabs } from "@/components/ui";
import type { Visit } from "@/components/World";
import { rpc } from "@/lib/supabase";
import { ago, fmt, itemName, type GameState } from "@/lib/kv";

type Dip = {
  me: string; torre: number; gifts_left: number;
  friends: { id: string; name: string; kage: string; status: string; incoming: boolean }[];
  alliance: null | { id: number; name: string; tag: string; leader: string; bank: Record<string, number>; territories: number;
    members: { id: string; name: string; kage: string; prestige: number; torre: number }[];
    requests: { id: string; name: string; prestige: number }[]; chat: { at: string; text: string; from: string | null }[]; embargoes: { id: string; name: string }[] };
  alliances: { id: number; name: string; tag: string; members: number; requested: boolean }[];
  treaties: { id: number; status: string; incoming: boolean; other: string }[];
  routes: { id: number; status: string; incoming: boolean; runs: number; last_run: string | null; other: string; give_item: string; give_qty: number; get_item: string; get_qty: number }[];
  proposals: { id: number; incoming: boolean; dowry: number; from: string; to: string; mine: string; theirs: string }[];
};
type Tab = "amigos" | "alianca" | "acordos" | "casamento";
const BASE = ["ryo", "food", "wood", "stone", "ferro", "ervas", "polvora", "sal", "metal_condutor", "seda", "papel_selo", "armas", "cristal_chakra", "metal_meteoro", "pergaminho"];
// tudo que dá para dar ou trocar: os de sempre, mais os recursos das terras raras e os fragmentos
const trocaveis = (s: GameState) => [...BASE, ...Object.keys(s.defs.items).filter((k) => ["terra", "fragmento"].includes(s.defs.items[k].kind))];

export default function Diplomacia() {
  const { state, act } = useGame();
  const s = state!;
  const { data: d, reload } = useRpc<Dip>("kv_diplomacy");
  const [tab, setTab] = useState<Tab>("amigos");
  const [target, setTarget] = useState<string>("");
  useEffect(() => { const v = new URLSearchParams(window.location.search).get("vila"); if (v) { setTarget(v); setTab("acordos"); } }, []);
  const a = async (fn: string, args: Record<string, unknown>, ok: string) => { const r = await act(fn, args, ok); reload(); return r; };
  if (!d) return <p className="text-stone-500">Carregando…</p>;
  const contacts = [...d.friends.filter((f) => f.status === "amigos").map((f) => ({ id: f.id, name: f.name })),
    ...(d.alliance?.members.filter((m) => m.id !== d.me).map((m) => ({ id: m.id, name: m.name })) ?? [])]
    .filter((x, i, l) => l.findIndex((y) => y.id === x.id) === i);
  const pending = d.friends.filter((f) => f.incoming && f.status === "pedido").length + d.treaties.filter((t) => t.incoming && t.status === "proposto").length
    + d.routes.filter((r) => r.incoming && r.status === "proposta").length + d.proposals.filter((p) => p.incoming).length;

  return (
    <div>
      <h1 className="h1">Diplomacia</h1>
      <p className="sub">Amizades liberam presentes e casamentos entre vilas. Alianças (Torre 5) dividem banco, chat, território e defesa. Pactos de não agressão impedem ataques — quem quebra vira traidor por 3 dias.{pending > 0 && <b className="ml-1 text-amber-300">{pending} pedido(s) esperando resposta.</b>}</p>
      <Tabs value={tab} onChange={setTab} items={[["amigos", "Amigos"], ["alianca", "Aliança"], ["acordos", "Pactos e rotas"], ["casamento", "Casamentos políticos"]]} />

      {tab === "amigos" && (
        <div className="space-y-3">
          {d.friends.length === 0 && <p className="text-sm text-stone-500">Sem amigos ainda. Abra o Mapa, visite uma vila e peça amizade.</p>}
          {d.friends.map((f) => (
            <div key={f.id} className="panel flex flex-wrap items-center gap-2 p-3">
              <div className="flex-1"><b>{f.name}</b> <span className="text-xs text-stone-500">Kage {f.kage}</span>
                <div className="text-xs text-stone-500">{f.status === "amigos" ? "Amigos" : f.incoming ? "Quer ser sua amiga" : "Pedido enviado"}</div></div>
              {f.status === "pedido" && f.incoming && <>
                <button className="btn btn-sm" onClick={() => a("kv_friend_answer", { p_from: f.id, p_ok: true }, `Agora vocês são amigos.`)}>Aceitar</button>
                <button className="btn-ghost btn-sm" onClick={() => a("kv_friend_answer", { p_from: f.id, p_ok: false }, "Recusado.")}>Recusar</button></>}
              {f.status === "amigos" && <Gift s={s} target={f.id} left={d.gifts_left} onSend={(it, q) => a("kv_gift", { p_target: f.id, p_item: it, p_qty: q }, "Presente enviado!")} />}
              {(f.status === "amigos" || !f.incoming) && <button className="text-xs text-stone-500 hover:text-red-300" onClick={() => a("kv_friend_remove", { p_target: f.id }, "Amizade desfeita.")}>desfazer</button>}
            </div>
          ))}
          <p className="text-[11px] text-stone-500">{d.gifts_left} presente(s) restantes hoje.</p>
        </div>
      )}

      {tab === "alianca" && <Alliance d={d} s={s} a={a} />}

      {tab === "acordos" && (
        <div className="space-y-4">
          <div className="panel space-y-2">
            <h2 className="font-bold">Pactos de não agressão</h2>
            {d.treaties.length === 0 && <p className="text-sm text-stone-500">Nenhum. Proponha um pelo Mapa (visitando uma vila).</p>}
            {d.treaties.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-2 text-sm">
                <Icon name="shield" size={14} className="text-sky-400" /><b>{t.other}</b><span className="text-xs text-stone-500">{t.status === "ativo" ? "ativo" : t.incoming ? "propôs um pacto" : "aguardando resposta"}</span>
                <span className="ml-auto flex gap-2">
                  {t.status === "proposto" && t.incoming && <><button className="btn btn-sm" onClick={() => a("kv_treaty_answer", { p_id: t.id, p_ok: true }, "Pacto selado.")}>Aceitar</button><button className="btn-ghost btn-sm" onClick={() => a("kv_treaty_answer", { p_id: t.id, p_ok: false }, "Recusado.")}>Recusar</button></>}
                  {t.status === "ativo" && <button className="btn-ghost btn-sm text-red-300" onClick={() => confirm("Quebrar o pacto? Sua vila fica marcada como traidora por 3 dias e perde prestígio.") && a("kv_treaty_break", { p_id: t.id }, "Pacto quebrado.")}>Quebrar</button>}
                </span>
              </div>
            ))}
          </div>
          <Routes d={d} s={s} a={a} target={target} setTarget={setTarget} />
        </div>
      )}

      {tab === "casamento" && <Proposals d={d} s={s} a={a} contacts={contacts} target={target} setTarget={setTarget} />}
    </div>
  );
}

type A = (fn: string, args: Record<string, unknown>, ok: string) => Promise<unknown>;
type S = NonNullable<ReturnType<typeof useGame>["state"]>;

function Gift({ s, onSend, left }: { s: S; target: string; left: number; onSend: (it: string, q: number) => void }) {
  const [it, setIt] = useState("food"); const [q, setQ] = useState(50);
  return (
    <span className="flex items-center gap-1 text-xs">
      <select value={it} onChange={(e) => setIt(e.target.value)} className="rounded border border-stone-700 bg-stone-900 p-1">{trocaveis(s).map((k) => <option key={k} value={k}>{itemName(s, k)}</option>)}</select>
      <input type="number" value={q} min={1} max={1000} onChange={(e) => setQ(+e.target.value)} className="w-16 rounded border border-stone-700 bg-stone-900 p-1" />
      <button className="btn-ghost btn-sm" disabled={left <= 0} onClick={() => onSend(it, q)}>Presentear</button>
    </span>
  );
}

function Alliance({ d, s, a }: { d: Dip; s: S; a: A }) {
  const [name, setName] = useState(""); const [tag, setTag] = useState(""); const [msg, setMsg] = useState("");
  const [it, setIt] = useState("ryo"); const [q, setQ] = useState(100); const [to, setTo] = useState("");
  const al = d.alliance;
  if (!al) return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="panel space-y-2">
        <h2 className="font-bold">Fundar uma aliança</h2>
        {d.torre < 5 ? <p className="text-sm text-stone-500">Precisa da Torre do Kage nível 5.</p> : <>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome (ex.: Akatsuki da Folha)" className="w-full rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm" />
          <input value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} maxLength={5} placeholder="Sigla (2–5)" className="w-full rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm" />
          <button className="btn w-full" onClick={() => a("kv_alliance_create", { p_name: name, p_tag: tag }, "Aliança fundada!")}>Fundar</button></>}
      </div>
      <div className="panel space-y-2">
        <h2 className="font-bold">Alianças existentes</h2>
        {d.alliances.length === 0 && <p className="text-sm text-stone-500">Nenhuma ainda.</p>}
        {d.alliances.map((x) => (
          <div key={x.id} className="flex items-center gap-2 text-sm"><b>[{x.tag}]</b> {x.name} <span className="text-xs text-stone-500">{x.members}/{s.config.alliance_max ?? 10}</span>
            <button className="btn-ghost btn-sm ml-auto" disabled={x.requested || d.torre < 5} onClick={() => a("kv_alliance_apply", { p_alliance: x.id }, "Pedido enviado.")}>{x.requested ? "pedido enviado" : "Pedir entrada"}</button></div>
        ))}
      </div>
    </div>
  );
  const leader = al.leader === d.me;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-4">
        <div className="panel space-y-2">
          <div className="flex items-baseline justify-between"><h2 className="text-lg font-bold">[{al.tag}] {al.name}</h2><span className="text-xs text-stone-500">{al.territories} território(s)</span></div>
          {al.members.map((m) => (
            <div key={m.id} className="flex items-center gap-2 text-sm">{m.id === al.leader && <Icon name="crown" size={14} className="text-amber-400" />}<b>{m.name}</b><span className="text-xs text-stone-500">{m.kage} · Torre {m.torre} · {m.prestige} prestígio</span>
              {leader && m.id !== d.me && <button className="ml-auto text-xs text-stone-500 hover:text-red-300" onClick={() => confirm(`Expulsar ${m.name}?`) && a("kv_alliance_kick", { p_village: m.id }, "Expulsa.")}>expulsar</button>}</div>
          ))}
          {leader && al.requests.length > 0 && <div className="border-t border-stone-800 pt-2"><div className="text-xs font-semibold text-amber-300">Pedidos de entrada</div>
            {al.requests.map((r) => <div key={r.id} className="flex items-center gap-2 text-sm">{r.name} <span className="text-xs text-stone-500">{r.prestige} prestígio</span>
              <button className="btn btn-sm ml-auto" onClick={() => a("kv_alliance_answer", { p_village: r.id, p_ok: true }, "Aceita!")}>Aceitar</button><button className="btn-ghost btn-sm" onClick={() => a("kv_alliance_answer", { p_village: r.id, p_ok: false }, "Recusada.")}>Recusar</button></div>)}</div>}
          <button className="text-xs text-stone-500 hover:text-red-300" onClick={() => confirm("Sair da aliança?") && a("kv_alliance_leave", {}, "Você saiu da aliança.")}>Sair da aliança</button>
        </div>
        <div className="panel space-y-2">
          <h2 className="font-bold">Banco da aliança</h2>
          <div className="flex flex-wrap gap-2 text-xs">{Object.entries(al.bank ?? {}).filter(([, v]) => v > 0).map(([k, v]) => <span key={k} className="rounded bg-stone-900 px-2 py-1">{itemName(s, k)}: {fmt(v)}</span>)}{!Object.values(al.bank ?? {}).some((v) => v > 0) && <span className="text-stone-500">Vazio.</span>}</div>
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <select value={it} onChange={(e) => setIt(e.target.value)} className="rounded border border-stone-700 bg-stone-900 p-1">{trocaveis(s).map((k) => <option key={k} value={k}>{itemName(s, k)}</option>)}</select>
            <input type="number" min={1} value={q} onChange={(e) => setQ(+e.target.value)} className="w-20 rounded border border-stone-700 bg-stone-900 p-1" />
            <button className="btn-ghost btn-sm" onClick={() => a("kv_alliance_deposit", { p_item: it, p_qty: q }, "Depositado.")}>Depositar</button>
            {leader && <><select value={to} onChange={(e) => setTo(e.target.value)} className="rounded border border-stone-700 bg-stone-900 p-1"><option value="">para…</option>{al.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
              <button className="btn-ghost btn-sm" disabled={!to} onClick={() => a("kv_alliance_withdraw", { p_village: to, p_item: it, p_qty: q }, "Enviado do banco.")}>Enviar</button></>}
          </div>
        </div>
        {leader && <Embargo d={d} a={a} />}
      </div>
      <div className="panel flex h-[480px] flex-col">
        <h2 className="mb-2 font-bold">Chat da aliança</h2>
        <div className="flex-1 space-y-1 overflow-y-auto text-sm">
          {al.chat.map((c, i) => <div key={i}><span className="text-[10px] text-stone-600">{ago(c.at)}</span> <b className="text-red-300">{c.from ?? "—"}:</b> {c.text}</div>)}
          {al.chat.length === 0 && <p className="text-stone-500">Ninguém falou ainda.</p>}
        </div>
        <form className="mt-2 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!msg.trim()) return; await a("kv_alliance_say", { p_text: msg }, ""); setMsg(""); }}>
          <input value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={300} placeholder="Mensagem…" className="flex-1 rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm" />
          <button className="btn btn-sm">Enviar</button>
        </form>
      </div>
    </div>
  );
}

function Embargo({ d, a }: { d: Dip; a: A }) {
  const { data } = useRpc<{ villages: { id: string; name: string; alliance: string | null }[] }>("kv_ranking");
  const [v, setV] = useState("");
  const al = d.alliance!;
  return (
    <div className="panel space-y-2">
      <h2 className="font-bold">Embargos</h2>
      <p className="text-[11px] text-stone-500">Vilas embargadas não negociam no mercado com membros da aliança.</p>
      {al.embargoes.map((e) => <div key={e.id} className="flex items-center text-sm">{e.name}<button className="ml-auto text-xs text-stone-500" onClick={() => a("kv_embargo", { p_village: e.id, p_on: false }, "Embargo suspenso.")}>suspender</button></div>)}
      <div className="flex gap-1 text-xs"><select value={v} onChange={(e) => setV(e.target.value)} className="flex-1 rounded border border-stone-700 bg-stone-900 p-1"><option value="">vila…</option>
        {data?.villages.filter((x) => x.alliance !== al.tag).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <button className="btn-ghost btn-sm" disabled={!v} onClick={() => a("kv_embargo", { p_village: v, p_on: true }, "Embargo declarado.")}>Embargar</button></div>
    </div>
  );
}

function VillagePick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { state } = useGame();
  const { data } = useRpc<{ villages: { id: string; name: string; kage: string }[] }>("kv_ranking");
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm">
      <option value="">Escolha uma vila…</option>
      {data?.villages.filter((x) => x.id !== state!.village.id).map((x) => <option key={x.id} value={x.id}>{x.name} ({x.kage})</option>)}
    </select>
  );
}

function Routes({ d, s, a, target, setTarget }: { d: Dip; s: S; a: A; target: string; setTarget: (v: string) => void }) {
  const [give, setGive] = useState("wood"); const [gq, setGq] = useState(50); const [get, setGet] = useState("ferro"); const [rq, setRq] = useState(10);
  return (
    <div className="panel space-y-3">
      <h2 className="font-bold">Rotas comerciais</h2>
      <p className="text-[11px] text-stone-500">Uma caravana por dia troca as mercadorias automaticamente; cada lado ainda ganha 5% do valor em ryō. Máximo de 5 rotas (Torre 3).</p>
      {d.routes.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-800 p-2 text-sm">
          <b>{r.other}</b>
          <span className="text-xs">você manda <b>{fmt(r.give_qty)} {itemName(s, r.give_item)}</b> e recebe <b>{fmt(r.get_qty)} {itemName(s, r.get_item)}</b> por dia</span>
          <span className="text-[11px] text-stone-500">{r.status === "ativa" ? `${r.runs} viagem(ns)${r.last_run ? ` · última ${ago(r.last_run)}` : ""}` : r.incoming ? "proposta recebida" : "aguardando"}</span>
          <span className="ml-auto flex gap-2">
            {r.status === "proposta" && r.incoming && <><button className="btn btn-sm" onClick={() => a("kv_route_answer", { p_id: r.id, p_ok: true }, "Rota aberta!")}>Aceitar</button><button className="btn-ghost btn-sm" onClick={() => a("kv_route_answer", { p_id: r.id, p_ok: false }, "Recusada.")}>Recusar</button></>}
            <button className="text-xs text-stone-500 hover:text-red-300" onClick={() => a("kv_route_cancel", { p_id: r.id }, "Rota encerrada.")}>encerrar</button>
          </span>
        </div>
      ))}
      <div className="space-y-2 border-t border-stone-800 pt-3">
        <div className="text-sm font-semibold">Propor rota</div>
        <VillagePick value={target} onChange={setTarget} />
        <div className="flex flex-wrap items-center gap-1 text-xs">
          Mando <input type="number" min={1} value={gq} onChange={(e) => setGq(+e.target.value)} className="w-16 rounded border border-stone-700 bg-stone-900 p-1" />
          <select value={give} onChange={(e) => setGive(e.target.value)} className="rounded border border-stone-700 bg-stone-900 p-1">{trocaveis(s).filter((k) => k !== "ryo").map((k) => <option key={k} value={k}>{itemName(s, k)}</option>)}</select>
          e recebo <input type="number" min={1} value={rq} onChange={(e) => setRq(+e.target.value)} className="w-16 rounded border border-stone-700 bg-stone-900 p-1" />
          <select value={get} onChange={(e) => setGet(e.target.value)} className="rounded border border-stone-700 bg-stone-900 p-1">{trocaveis(s).filter((k) => k !== "ryo").map((k) => <option key={k} value={k}>{itemName(s, k)}</option>)}</select>
          por dia
        </div>
        <button className="btn btn-sm" disabled={!target || d.torre < 3} onClick={() => a("kv_route_propose", { p_target: target, p_give: give, p_give_qty: gq, p_get: get, p_get_qty: rq }, "Rota proposta.")}>Propor rota</button>
      </div>
    </div>
  );
}

function Proposals({ d, s, a, contacts, target, setTarget }: { d: Dip; s: S; a: A; contacts: { id: string; name: string }[]; target: string; setTarget: (v: string) => void }) {
  const { toast } = useGame();
  const [ver, setVer] = useState<number | null>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [mine, setMine] = useState<number | null>(null); const [theirs, setTheirs] = useState<number | null>(null); const [dowry, setDowry] = useState(0);
  const tgt = contacts.some((c) => c.id === target) ? target : "";
  useEffect(() => { setVisit(null); setTheirs(null); if (tgt) rpc<Visit>("kv_visit", { p_village: tgt }).then(setVisit).catch((e) => toast(e.message, "err")); }, [tgt, toast]);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const me = s.residents.find((r) => r.id === mine);
  const singles = useMemo(() => s.residents.filter((r) => r.status === "morador" && r.age >= 16 && !r.spouse_id && !r.is_kage), [s]);
  const theirSingles = (visit?.residents ?? []).filter((r) => r.single && r.age >= 16 && !r.is_kage && (!me || r.sex !== me.sex));
  const f1 = useSearch(singles, s.clans), f2 = useSearch(theirSingles, s.clans);
  return (
    <div className="space-y-4">
      {d.proposals.length > 0 && (
        <div className="panel space-y-2">
          <h2 className="font-bold">Propostas abertas</h2>
          {d.proposals.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
              <button onClick={() => setVer(p.id)} className="min-w-0 rounded-lg text-left hover:brightness-125" title="Ver os dois e o que pode resultar">
                <span>{p.incoming ? <><b>{p.from}</b> quer casar <b className="underline decoration-dotted underline-offset-4">{p.theirs}</b> <span className="text-emerald-300">(sua vila)</span> com <b className="underline decoration-dotted underline-offset-4">{p.mine}</b> <span className="text-sky-300">({p.from})</span></> : <>Você pediu <b className="underline decoration-dotted underline-offset-4">{p.theirs}</b> <span className="text-sky-300">({p.to})</span> em casamento para <b className="underline decoration-dotted underline-offset-4">{p.mine}</b> <span className="text-emerald-300">(sua vila)</span></>}{p.dowry > 0 && ` · dote de ${fmt(p.dowry)} ryō`}</span>
                <span className="mt-0.5 block text-xs text-red-400">Ver os dois, os clãs e o que pode resultar →</span></button>
              {p.incoming ? <span className="ml-auto flex gap-2"><button className="btn btn-sm" onClick={() => a("kv_proposal_answer", { p_id: p.id, p_ok: true }, "Casamento celebrado!")}>Aceitar</button><button className="btn-ghost btn-sm" onClick={() => a("kv_proposal_answer", { p_id: p.id, p_ok: false }, "Recusado.")}>Recusar</button></span>
                : <span className="ml-auto text-xs text-stone-500">aguardando {p.to}</span>}
            </div>
          ))}
        </div>
      )}
      {ver !== null && <PropostaFicha id={ver} onClose={() => setVer(null)} answer={(ok) => a("kv_proposal_answer", { p_id: ver, p_ok: ok }, ok ? "Casamento celebrado!" : "Recusado.")} />}
      <div className="panel space-y-3">
        <h2 className="font-bold">Arranjar casamento com outra vila</h2>
        <p className="text-[11px] text-stone-500">Só com amigos e aliados. O morador deles se muda para a sua vila e casa com o seu: sangue novo, outra kekkei genkai. O dote é pago por você a eles.</p>
        {contacts.length === 0 ? <p className="text-sm text-stone-500">Faça amizade com outra vila primeiro.</p> : (
          <select value={tgt} onChange={(e) => setTarget(e.target.value)} className="w-full rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm">
            <option value="">Vila amiga ou aliada…</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {tgt && (
          <div className="grid gap-3 md:grid-cols-2">
            <div><div className="mb-1 text-xs text-stone-500">Seu morador (solteiro, 16+)</div>{f1.box}
              <div className="max-h-72 space-y-1 overflow-y-auto">{f1.shown.map((r) => (
                <button key={r.id} onClick={() => setMine(r.id)} className={`flex w-full items-center gap-2 rounded-lg border p-1.5 text-left text-xs ${mine === r.id ? "border-red-500 bg-red-950/40" : "border-stone-800"}`}><Avatar r={r} clan={clan(r.clan_id)} size={26} /><span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5"><span>{r.name} · {Math.floor(r.age)}a</span><ClanTag clan={clan(r.clan_id)} kekkei={r.kekkei} olho={r.olho} id={r.id} /></span><span className="ml-auto text-stone-500">{r.power}</span></button>))}</div></div>
            <div><div className="mb-1 text-xs text-stone-500">Morador de {visit?.name ?? "…"}</div>{f2.box}
              <div className="max-h-72 space-y-1 overflow-y-auto">{f2.shown.map((r) => (
                <button key={r.id} onClick={() => setTheirs(r.id)} className={`flex w-full items-center gap-2 rounded-lg border p-1.5 text-left text-xs ${theirs === r.id ? "border-red-500 bg-red-950/40" : "border-stone-800"}`}><Avatar r={{ ...r }} clan={clan(r.clan_id)} size={26} country={visit?.country} /><span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5"><span>{r.name} · {r.age}a</span><ClanTag clan={clan(r.clan_id)} kekkei={r.kekkei} /></span><span className="ml-auto text-stone-500">{r.power}</span></button>))}
                {visit && theirSingles.length === 0 && <p className="text-xs text-stone-500">Ninguém compatível.</p>}</div></div>
          </div>
        )}
        {tgt && <div className="flex items-center gap-2 text-sm">Dote (ryō que você oferece): <input type="number" min={0} value={dowry} onChange={(e) => setDowry(+e.target.value)} className="w-24 rounded border border-stone-700 bg-stone-900 p-1" />
          <button className="btn btn-sm ml-auto" disabled={!mine || !theirs} onClick={() => a("kv_proposal", { p_target: tgt, p_mine: mine, p_theirs: theirs, p_dowry: dowry }, "Proposta enviada.")}>Enviar proposta</button></div>}
      </div>
    </div>
  );
}
