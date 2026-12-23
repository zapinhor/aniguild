"use client";
// Apostas no Exame Chunin, em ryō do jogo: o bolo é dividido entre quem acertar a melhor equipe de vila.
import { useEffect, useState } from "react";
import { fmt, until, type Resident } from "@/lib/kv";
import { useSearch } from "./Finder";
import { useGame } from "./Game";
import { Avatar } from "./ui";
import { useRpc } from "./useRpc";

type B = { open: boolean; closes_at: string; limit: number; used: number; own: boolean; pot: number; house: number; last: { team: string; ryo: number; paid: number; status: string }[];
  teams: { id: number; team: string; village: string; mine_team: boolean; ninjas: Resident[] | null; power: number; total: number; mine: number }[] };

export function Apostas({ clock }: { clock: number }) {
  const { state, act } = useGame(), s = state!, [aberta, setAberta] = useState(true), { data: b, reload } = useRpc<B>("kv_bets_view", undefined, aberta ? 20000 : 0);
  useEffect(() => { if (b) setAberta(b.open); }, [b]);   // com as apostas fechadas nada muda: não fica perguntando
  const [sel, setSel] = useState<number | null>(null), [ryo, setRyo] = useState(100), [busy, setBusy] = useState(false);
  const f = useSearch(b?.teams ?? [], [], (t) => ({ name: `${t.team} ${t.village} ${(t.ninjas ?? []).map((n) => n.name).join(" ")}` }), { hint: "Pesquisar equipe, vila ou ninja…" });
  if (!b || (!b.open && b.used === 0 && !b.last.length)) return null;
  const left = b.limit - b.used, t = b.teams.find((x) => x.id === sel), prize = t ? ryo + Math.floor(((b.pot - t.total) * 0.95 + b.house) * ryo / (t.total + ryo)) : 0;
  return (
    <div className="panel mb-4 space-y-3" data-apostas>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Apostas do exame</h2><span className="text-xs text-stone-400">Bolo: <b className="text-amber-200">{fmt(b.pot + b.house)} ryō</b>{b.open ? ` · fecham em ${until(b.closes_at, clock)}` : " · fechadas"}</span></div>
      <p className="text-xs text-stone-400">Escolha qual equipe de vila vai terminar mais bem colocada. Quem acerta recebe a aposta de volta e divide o bolo, conforme o valor que pôs. Se ninguém acertar, ele acumula para o dia seguinte. Quem tem equipe na prova só pode apostar nas próprias.</p>
      {s.village.master ? <p className="text-sm text-amber-300">A vila mestre só assiste às apostas.</p> : <p className="text-xs">Limite da sua vila neste exame: <b>{fmt(b.limit)} ryō</b> (500 por nível da Torre). Já apostou <b>{fmt(b.used)}</b>.</p>}
      {!b.teams.length ? <p className="text-sm text-stone-500">Nenhuma equipe inscrita ainda.</p> : <>{f.box}<div className="grid max-h-80 gap-2 overflow-y-auto pr-1 md:grid-cols-2">{f.shown.map((x) => { const no = b.own && !x.mine_team; return (
        <button key={x.id} data-aposta disabled={!b.open || no || s.village.master} onClick={() => setSel(sel === x.id ? null : x.id)} className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm ${sel === x.id ? "border-orange-500 bg-orange-950/40" : x.mine > 0 ? "border-emerald-800 bg-emerald-950/20" : "border-stone-800"} disabled:opacity-50`}>
          <span className="flex shrink-0 -space-x-2">{(x.ninjas ?? []).map((n) => <Avatar key={n.id} r={n} clan={s.clans.find((c) => c.id === n.clan_id)} size={30} />)}</span>
          <span className="min-w-0 flex-1"><b className="block truncate">{x.team}</b><span className="block truncate text-[11px] text-stone-500">{x.village} · poder {fmt(x.power ?? 0)}</span></span>
          <span className="text-right text-[11px] text-stone-400">apostado<b className="block text-sm text-amber-200">{fmt(x.total)}</b>{x.mine > 0 && <span className="text-emerald-300">seu: {fmt(x.mine)}</span>}</span></button>); })}</div></>}
      {b.open && t && <div className="flex flex-wrap items-end gap-2 rounded-xl bg-stone-900/70 p-2.5"><label className="block text-xs text-stone-400"><span className="block">Quanto apostar em {t.team}</span><input data-valor type="number" min={100} max={left} step={50} value={ryo || ""} onChange={(e) => setRyo(Math.max(0, Math.floor(+e.target.value) || 0))} className="input mt-1 !w-36 !py-1.5 text-sm" /></label>
        <span className="flex-1 basis-40 text-xs text-stone-400">Se acertar, hoje você receberia <b className="text-emerald-300">{fmt(prize)} ryō</b>. O valor muda conforme entram apostas.</span>
        <button className="btn btn-sm" disabled={busy || ryo < 100 || ryo > left} onClick={async () => { setBusy(true); const r = await act("kv_bet", { p_team: t.id, p_ryo: ryo }, `Aposta de ${fmt(ryo)} ryō em ${t.team}.`); setBusy(false); if (r !== null) { setSel(null); reload(); } }}>{ryo > left ? "Passa do limite" : "Apostar"}</button></div>}
      {b.last.length > 0 && <div className="space-y-0.5 border-t border-stone-800 pt-2 text-xs">{b.last.map((x, i) => <div key={i} className="flex justify-between gap-2"><span className="truncate text-stone-400">{x.team} · {fmt(x.ryo)} ryō</span><b className={x.status === "ganhou" ? "text-emerald-300" : "text-stone-500"}>{x.status === "ganhou" ? `recebeu ${fmt(x.paid)}` : x.status === "devolvida" ? "devolvida" : "perdeu"}</b></div>)}</div>}
    </div>
  );
}
