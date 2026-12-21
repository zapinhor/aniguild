"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { Icon, Stat } from "@/components/Icon";
import { useOwned } from "@/lib/useOwned";
import { rpc } from "@/lib/supabase";
import { RARITY, fmt, type Owned, type Rarity } from "@/lib/game";
import { sfx } from "@/lib/sfx";

type Friend = { id: string; username: string; status: string; showcase: { id: number } | null };
type Mini = { id: number; name: string; image_url: string | null; rarity: Rarity; anime_title: string | null };
type Trade = { id: string; status: "pending" | "accepted" | "declined" | "cancelled"; incoming: boolean; other: string;
  coins: number; give: Mini[]; want: Mini[]; created_at: string };

const STATUS: Record<Trade["status"], string> = { pending: "Esperando resposta", accepted: "Aceita", declined: "Recusada", cancelled: "Cancelada" };

function MiniCard({ c }: { c: Mini }) {
  const r = RARITY[c.rarity];
  return (
    <div className="w-16 shrink-0 rounded-lg p-[2px]" style={{ background: r.frame }} title={`${c.name} (${r.label})`}>
      <div className="overflow-hidden rounded-md bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {c.image_url ? <img src={c.image_url} alt={c.name} className="aspect-[3/4] w-full object-cover" loading="lazy" /> : <div className="aspect-[3/4]" />}
        <p className="truncate px-1 py-0.5 text-[9px]">{c.name}</p>
      </div>
    </div>
  );
}

/** Pode sair na troca? Cópias extras sempre; a última só se não estiver ocupada (mesma regra do banco). */
const tradeable = (c: Owned, team: number[], busy: number[], showcase: number | null | undefined) =>
  c.copies > 0 || (!team.includes(c.id) && !busy.includes(c.id) && showcase !== c.id);

export default function Trocas() {
  const { state, act, noteTick } = useGame();
  const mine = useOwned();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [friend, setFriend] = useState("");
  const theirs = useOwned(friend || undefined);
  const [give, setGive] = useState<number[]>([]);
  const [want, setWant] = useState<number[]>([]);
  const [coins, setCoins] = useState(0);
  const [qMine, setQMine] = useState("");
  const [qTheirs, setQTheirs] = useState("");

  const load = useCallback(async () => {
    const [f, t] = await Promise.all([rpc<Friend[]>("list_friends").catch(() => []), rpc<Trade[]>("list_trades").catch(() => [])]);
    setFriends(f.filter((x) => x.status === "accepted"));
    setTrades(t);
  }, []);
  useEffect(() => { load(); }, [load, noteTick]);
  useEffect(() => { setGive([]); setWant([]); setCoins(0); }, [friend]);

  const fr = friends.find((f) => f.id === friend);
  const myList = useMemo(() => mine.owned.filter((c) => tradeable(c, mine.team, mine.busyIds, state?.showcase_character_id)
    && (!qMine || `${c.name} ${c.anime_title}`.toLowerCase().includes(qMine.toLowerCase()))), [mine.owned, mine.team, mine.busyIds, state?.showcase_character_id, qMine]);
  const theirList = useMemo(() => !friend ? [] : theirs.owned.filter((c) => tradeable(c, theirs.team, [], fr?.showcase?.id)
    && (!qTheirs || `${c.name} ${c.anime_title}`.toLowerCase().includes(qTheirs.toLowerCase()))), [friend, theirs.owned, theirs.team, fr, qTheirs]);

  const toggle = (set: (f: (p: number[]) => number[]) => void, id: number) => {
    sfx.click();
    set((p) => p.includes(id) ? p.filter((x) => x !== id) : p.length >= 5 ? p : [...p, id]);
  };

  async function propose() {
    const r = await act(() => rpc<string>("propose_trade", { p_to: friend, p_give: give, p_want: want, p_coins: coins }),
      () => `Proposta enviada para ${fr?.username}!`);
    if (r) { sfx.trade(); setGive([]); setWant([]); setCoins(0); load(); }
  }
  async function respond(t: Trade, accept: boolean) {
    const r = await act(() => rpc("respond_trade", { p_id: t.id, p_accept: accept }).then(() => true),
      () => accept ? `Troca com ${t.other} feita! Os personagens já estão na sua coleção.` : "Proposta recusada.");
    if (r) { if (accept) sfx.trade(); load(); mine.reload(); }
  }
  async function cancel(t: Trade) {
    const r = await act(() => rpc("cancel_trade", { p_id: t.id }).then(() => true), () => "Proposta cancelada.");
    if (r) load();
  }

  const pending = trades.filter((t) => t.status === "pending");
  const history = trades.filter((t) => t.status !== "pending");

  return (
    <div>
      <h1 className="h1">Trocas</h1>
      <p className="sub">Troque personagens (e moedas) com amigos. Cópias repetidas podem ir sempre; a última cópia só se não estiver no time, em um arco ou na vitrine. Se for a última, ela vai com o nível.</p>

      {pending.length > 0 && (
        <section className="mb-6 space-y-3">
          <h2 className="font-bold">Propostas abertas</h2>
          {pending.map((t) => <TradeRow key={t.id} t={t} onAccept={() => respond(t, true)} onDecline={() => respond(t, false)} onCancel={() => cancel(t)} />)}
        </section>
      )}

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-bold">Nova troca</h2>
          {friends.length === 0 ? (
            <p className="text-sm text-zinc-400">Você precisa de amigos para trocar. <Link href="/amigos" className="text-fuchsia-300 underline">Adicionar amigos</Link></p>
          ) : (
            <select className="input w-auto" value={friend} onChange={(e) => setFriend(e.target.value)} aria-label="Trocar com">
              <option value="">Escolha um amigo</option>
              {friends.map((f) => <option key={f.id} value={f.id}>{f.username}</option>)}
            </select>
          )}
        </div>

        {friend && (
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Você dá <span className="text-zinc-500">({give.length}/5)</span></h3>
                  <input className="input max-w-[180px] py-1 text-sm" placeholder="Buscar" value={qMine} onChange={(e) => setQMine(e.target.value)} aria-label="Buscar nos seus" />
                </div>
                <div className="grid max-h-[460px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                  {myList.map((c) => <CharCard key={c.id} c={c} selected={give.includes(c.id)} dim={!give.includes(c.id) && give.length >= 5} onClick={() => toggle(setGive, c.id)} />)}
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{fr?.username} dá <span className="text-zinc-500">({want.length}/5)</span></h3>
                  <input className="input max-w-[180px] py-1 text-sm" placeholder="Buscar" value={qTheirs} onChange={(e) => setQTheirs(e.target.value)} aria-label="Buscar nos do amigo" />
                </div>
                {theirs.loading ? <p className="text-sm text-zinc-400">Carregando…</p> : (
                  <div className="grid max-h-[460px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                    {theirList.map((c) => <CharCard key={c.id} c={c} selected={want.includes(c.id)} dim={!want.includes(c.id) && want.length >= 5} onClick={() => toggle(setWant, c.id)} />)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-zinc-800 pt-4">
              <label className="flex items-center gap-2 text-sm">
                <Icon name="moeda" className="text-amber-300" />Somar moedas
                <input type="number" min={0} max={state?.coins ?? 0} step={50} className="input w-32 py-1" value={coins}
                  onChange={(e) => setCoins(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
              </label>
              <span className="text-sm text-zinc-400">{give.length} por {want.length}{coins ? <> + <Stat icon="moeda">{fmt(coins)}</Stat></> : null}</span>
              <button className="btn ml-auto" disabled={give.length + want.length === 0 || coins > (state?.coins ?? 0)} onClick={propose}>
                <Icon name="troca" size={16} className="mr-1 align-[-3px]" />Enviar proposta
              </button>
            </div>
          </>
        )}
      </section>

      {history.length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="font-bold">Últimos 7 dias</h2>
          {history.map((t) => <TradeRow key={t.id} t={t} />)}
        </section>
      )}
    </div>
  );
}

function TradeRow({ t, onAccept, onDecline, onCancel }: { t: Trade; onAccept?: () => void; onDecline?: () => void; onCancel?: () => void }) {
  // "give" é sempre de quem propôs; do ponto de vista de quem recebe, é o que ele ganha
  const youGet = t.incoming ? t.give : t.want;
  const youGive = t.incoming ? t.want : t.give;
  const coinsIn = t.incoming && t.coins > 0;
  const coinsOut = !t.incoming && t.coins > 0;
  return (
    <div className="panel flex flex-wrap items-center gap-4">
      <div className="min-w-[160px]">
        <p className="font-semibold">{t.incoming ? `${t.other} propôs` : `Para ${t.other}`}</p>
        <p className={`text-xs ${t.status === "accepted" ? "text-emerald-300" : t.status === "pending" ? "text-amber-300" : "text-zinc-500"}`}>{STATUS[t.status]}</p>
      </div>
      <div className="flex flex-1 flex-wrap items-center gap-3">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">Você recebe</p>
          <div className="flex flex-wrap gap-1.5">
            {youGet.map((c) => <MiniCard key={c.id} c={c} />)}
            {coinsIn && <span className="self-center"><Stat icon="moeda" className="text-amber-300">{fmt(t.coins)}</Stat></span>}
            {!youGet.length && !coinsIn && <span className="text-xs text-zinc-500">nada</span>}
          </div>
        </div>
        <Icon name="troca" className="text-zinc-500" />
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">Você dá</p>
          <div className="flex flex-wrap gap-1.5">
            {youGive.map((c) => <MiniCard key={c.id} c={c} />)}
            {coinsOut && <span className="self-center"><Stat icon="moeda" className="text-amber-300">{fmt(t.coins)}</Stat></span>}
            {!youGive.length && !coinsOut && <span className="text-xs text-zinc-500">nada</span>}
          </div>
        </div>
      </div>
      {t.status === "pending" && (t.incoming ? (
        <div className="flex gap-2">
          <button className="btn bg-emerald-600 hover:bg-emerald-500" onClick={onAccept}>Aceitar</button>
          <button className="btn-ghost" onClick={onDecline}>Recusar</button>
        </div>
      ) : <button className="btn-ghost" onClick={onCancel}>Cancelar</button>)}
    </div>
  );
}
