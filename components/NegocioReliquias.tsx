"use client";
// Relíquias das outras vilas: quem tem o quê. A oferta abre o montador de negócio livre com a relíquia já escolhida.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useGame } from "./Game";
import { Montar, Selo, type Livre } from "./NegocioLivre";
import { VillageName } from "./VillageCrest";
import { Modal } from "./ui";
import { useRpc } from "./useRpc";
import { fmt, type Flag } from "@/lib/kv";
import { KIND, TIER, VALOR, relicDef } from "@/lib/relics";

type Rel = { id: number; code: string; v: string; lot?: number };
type Data = { torre: number; world: Rel[]; vilas: Record<string, { name: string; country: string; flag: Flag; embargo: boolean }> };
const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function NegocioReliquias({ foco, abertos, feito }: { foco?: string | null; abertos: Livre[]; feito: () => void }) {
  const { state } = useGame(), s = state!, { data } = useRpc<Data>("kv_relic_deals", undefined, 30000);
  const [q, setQ] = useState(foco ? relicDef(s, foco)?.name ?? "" : ""), [nivel, setNivel] = useState<"especiais" | "todas">("especiais"), [tipo, setTipo] = useState(""), [alvo, setAlvo] = useState<Rel | null>(null);
  const lista = useMemo(() => { const x = sem(q.trim()); return (data?.world ?? []).filter((r) => { const d = relicDef(s, r.code); return d && (x || nivel === "todas" || d.tier >= 2) && (!tipo || d.kind === tipo) && (!x || sem(`${d.name} ${data!.vilas[r.v]?.name}`).includes(x)); })
    .sort((a, b) => relicDef(s, b.code)!.tier - relicDef(s, a.code)!.tier || b.id - a.id); }, [data, q, nivel, tipo, s]);
  if (!data) return <p className="text-stone-500">Carregando…</p>;
  const v = alvo && data.vilas[alvo.v];
  return (
    <div className="space-y-3" data-negocio-reliquias>
      <p className="text-sm text-stone-400">Escolha uma relíquia e monte a oferta: ryō, itens, outra relíquia, moradores ou até um casal de puro sangue em troca.</p>
      <div className="flex flex-wrap items-center gap-1.5">{([["especiais", "Épicas e lendárias"], ["todas", "Todas"]] as const).map(([k, l]) => <button key={k} aria-pressed={nivel === k} className={`chip ${nivel === k ? "chip-on" : ""}`} onClick={() => setNivel(k)}>{l}</button>)}<span className="mx-1 h-4 w-px bg-stone-700" />{(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => <button key={k} aria-pressed={tipo === k} className={`chip ${tipo === k ? "chip-on" : ""}`} onClick={() => setTipo(tipo === k ? "" : k)}>{KIND[k].pl}</button>)}</div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar relíquia ou vila" aria-label="Pesquisar relíquia ou vila" className="input text-sm" />
      {!lista.length ? <p className="panel text-center text-sm text-stone-400">{q ? "Nenhuma relíquia com esse nome em outra vila agora." : data.world.length ? "Nenhuma relíquia assim em outras vilas agora." : "Nenhuma vila tem relíquias ainda. Quando alguém achar uma especial, o sino avisa."}</p>
        : <div className="grid max-h-[65vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">{lista.map((r) => { const x = data.vilas[r.v], ja = abertos.some((d) => d.other === r.v && d.want?.relics.some((y) => y.id === r.id)); return (
          <div key={r.id} data-rel={r.code} className="flex flex-col gap-2 rounded-xl border bg-stone-900/50 p-3" style={{ borderColor: TIER[relicDef(s, r.code)!.tier].c + "55" }}><Selo code={r.code} sub={<span className="mt-1 flex items-center gap-1 text-stone-400">com {x && <VillageName flag={x.flag} name={x.name} size={16} className="font-bold" />}</span>} />
            <div className="mt-auto space-y-1">{ja && <p className="text-xs text-amber-200">Você já tem uma negociação aberta por ela, na aba Ofertas.</p>}{r.lot ? <Link href="/leilao/" className="btn-ghost btn-sm w-full">Em leilão: dar lance</Link> : <button data-ofertar className="btn btn-sm w-full" disabled={x?.embargo || data.torre < 2} onClick={() => setAlvo(r)}>{x?.embargo ? "Embargo entre as vilas" : "Fazer oferta"}</button>}</div></div>); })}</div>}
      {alvo && v && <Modal open wide onClose={() => setAlvo(null)} title={`Negócio com ${v.name}`}><p className="mb-3 text-xs text-stone-400">Uma relíquia {TIER[relicDef(s, alvo.code)!.tier].l.toLowerCase()} costuma valer cerca de {fmt(VALOR[relicDef(s, alvo.code)!.tier])} ryō.</p><Montar outra={{ id: alvo.v, name: v.name, country: v.country }} inicio={{ want: { relics: [{ id: alvo.id, code: alvo.code }] } }} done={() => { setAlvo(null); feito(); }} /></Modal>}
    </div>
  );
}
