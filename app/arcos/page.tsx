"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { useOwned } from "@/lib/useOwned";
import { rpc, supabase } from "@/lib/supabase";
import { STAT_LABEL, charPower, charStat, fmt, timeLeft, type Character, type StatKey } from "@/lib/game";
import { Icon, Stat } from "@/components/Icon";
import { RIFT, type RiftKind } from "@/lib/universes";
import { sfx } from "@/lib/sfx";

type Arc = { id: string; name: string; description: string; duration_minutes: number; coins_per_power: number; min_power: number; focus: StatKey[];
  rifts: number; rift_chance: number; nexo_chance: number };
type Exp = { id: string; arc_id: string; character_ids: number[]; power: number; bonus: number; reward_coins: number; ends_at: string; loan_owner_id: string | null };
type Friend = { id: string; username: string; status: string; loan_available: boolean;
  showcase: (Character & { power: number; level: number }) | null };

export default function Arcos() {
  const { act } = useGame();
  const { owned, team, busyIds, reload } = useOwned();
  const [arcs, setArcs] = useState<Arc[]>([]);
  const [exps, setExps] = useState<Exp[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [arc, setArc] = useState<Arc | null>(null);
  const [pick, setPick] = useState<number[]>([]);
  const [loan, setLoan] = useState<string>("");
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    const sb = supabase();
    const [a, e] = await Promise.all([
      sb.from("arcs").select("*").order("duration_minutes"),
      sb.from("expeditions").select("*").is("claimed_at", null).order("ends_at"),
    ]);
    setArcs((a.data as Arc[]) ?? []);
    setExps((e.data as Exp[]) ?? []);
    rpc<Friend[]>("list_friends").then((f) => setFriends(f.filter((x) => x.status === "accepted" && x.showcase && x.loan_available))).catch(() => {});
  }, []);
  useEffect(() => { load(); const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, [load]);

  // Libera o botão "Coletar" no segundo em que o próximo arco termina
  useEffect(() => {
    const next = exps.map((e) => new Date(e.ends_at).getTime()).filter((t) => t > Date.now()).sort((a, b) => a - b)[0];
    if (!next) return;
    const t = setTimeout(() => tick((x) => x + 1), next - Date.now() + 300);
    return () => clearTimeout(t);
  }, [exps]);

  const free = owned.filter((c) => !team.includes(c.id) && !busyIds.includes(c.id));
  const loanFriend = friends.find((f) => f.id === loan);
  const power = useMemo(() => pick.reduce((s, id) => {
    const c = owned.find((o) => o.id === id); return s + (c ? charPower(c.base_power, c.level) : 0);
  }, 0) + (loanFriend?.showcase?.power ?? 0), [pick, owned, loanFriend]);
  // Bônus do arco: média dos status que ele favorece, somada por personagem (igual ao banco, arc_bonus)
  const bonusOf = (c: Character, level: number) => !arc?.focus.length ? 0
    : Math.floor(arc.focus.reduce((t, k) => t + charStat(c, k, level), 0) / arc.focus.length);
  const bonus = pick.reduce((s, id) => { const c = owned.find((o) => o.id === id); return s + (c ? bonusOf(c, c.level) : 0); }, 0)
    + (loanFriend?.showcase ? bonusOf(loanFriend.showcase, loanFriend.showcase.level) : 0);

  async function start() {
    if (!arc) return;
    const r = await act(() => rpc("start_expedition", { p_arc: arc.id, p_characters: pick, p_loan_owner: loan || null }),
      () => `Equipe partiu para ${arc.name}!`);
    if (r) { setArc(null); setPick([]); setLoan(""); load(); reload(); }
  }
  async function claim(e: Exp) {
    const r = await act(() => rpc<{ coins: number; loan_cut: number; rifts: Partial<Record<RiftKind, number>> }>("claim_expedition", { p_id: e.id }),
      (x) => {
        const got = Object.entries(x.rifts ?? {}).map(([k, n]) => `${n} ${RIFT[k as RiftKind].name}`).join(", ");
        return `+${fmt(x.coins)} moedas${got ? ` e fendas: ${got}` : ""}!${x.loan_cut ? ` Seu amigo ganhou ${fmt(x.loan_cut)} pelo empréstimo.` : ""}`;
      });
    if (r) { sfx.coin(); load(); reload(); }
  }

  const name = (id: number) => owned.find((o) => o.id === id)?.name ?? "?";
  const rewardText = (a: Arc) => {
    const parts: string[] = [];
    if (a.rifts) parts.push(`${a.rifts} ${a.rifts === 1 ? "fenda" : "fendas"}`);
    if (a.rift_chance) parts.push(`${Math.round(a.rift_chance * 100)}% de chance de ${a.rifts ? "+1 " : ""}fenda`);
    if (a.nexo_chance) parts.push(`${Math.round(a.nexo_chance * 100)}% de Nexo`);
    return parts.join(" · ");
  };

  return (
    <div>
      <h1 className="h1">Arcos</h1>
      <p className="sub">Mande até 3 personagens que não estão no time em uma missão. Eles voltam com moedas e fendas do universo deles, então use os arcos para conseguir repetidos de quem você quer fundir. Dá para levar o personagem de vitrine de um amigo (ele ganha 10%).</p>

      {exps.length > 0 && (
        <section className="mb-5 space-y-2">
          <h2 className="font-bold">Em andamento ({exps.length}/3)</h2>
          {exps.map((e) => {
            const done = new Date(e.ends_at).getTime() <= Date.now();
            return (
              <div key={e.id} className="panel flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{arcs.find((a) => a.id === e.arc_id)?.name}</p>
                  <p className="truncate text-sm text-zinc-400">{e.character_ids.map(name).join(", ")}{e.loan_owner_id ? " + emprestado" : ""} · <Stat icon="poder">{e.power}{e.bonus ? ` +${e.bonus}` : ""}</Stat></p>
                </div>
                <span className="text-sm text-amber-300"><Stat icon="moeda">{fmt(e.reward_coins)}</Stat>{(() => { const a = arcs.find((x) => x.id === e.arc_id); return a ? <span className="text-fuchsia-200"> + {rewardText(a)}</span> : null; })()}</span>
                <button className="btn" disabled={!done} onClick={() => claim(e)}>{done ? "Coletar" : timeLeft(e.ends_at)}</button>
              </div>
            );
          })}
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {arcs.map((a) => (
          <button key={a.id} onClick={() => { setArc(a); setPick([]); }} disabled={exps.length >= 3}
            className={`panel text-left transition hover:border-fuchsia-600 disabled:opacity-40 ${arc?.id === a.id ? "border-fuchsia-500" : ""}`}>
            <p className="font-bold">{a.name}</p>
            <p className="text-sm text-zinc-400">{a.description}</p>
            <p className="mt-2 text-xs text-zinc-300">
              <Stat icon="tempo">{a.duration_minutes >= 60 ? `${a.duration_minutes / 60}h` : `${a.duration_minutes}min`}</Stat> · <Stat icon="moeda">{a.coins_per_power}× poder</Stat>
              {a.min_power ? <> · requer <Stat icon="poder">{a.min_power}</Stat></> : null}
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fuchsia-200">
              <Icon name="fenda" size={14} />{rewardText(a)}
            </p>
            {a.focus.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-400">Favorece
                {a.focus.map((k) => <Stat key={k} icon={k} className="rounded-full bg-zinc-800 px-2 py-0.5 text-zinc-200">{STAT_LABEL[k]}</Stat>)}
              </p>
            )}
          </button>
        ))}
      </div>

      {arc && (
        <section className="panel mt-5 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-bold">Equipe para {arc.name}</h2>
            <span className={`text-sm ${power >= arc.min_power ? "text-emerald-300" : "text-rose-300"}`}><Stat icon="poder">{power} / {arc.min_power}</Stat></span>
            {bonus > 0 && <span className="text-sm text-emerald-300">+{fmt(bonus)} de bônus ({arc.focus.map((k) => STAT_LABEL[k]).join(" e ")})</span>}
            <span className="text-sm text-zinc-400">Recompensa: <Stat icon="moeda">{fmt(Math.floor((power + bonus) * arc.coins_per_power))}</Stat> + {rewardText(arc)}</span>
            <button className="btn ml-auto" disabled={pick.length === 0 || power < arc.min_power} onClick={start}>Partir</button>
          </div>
          {friends.length > 0 && (
            <select className="input max-w-sm" value={loan} onChange={(e) => setLoan(e.target.value)}>
              <option value="">Sem empréstimo de amigo</option>
              {friends.map((f) => <option key={f.id} value={f.id}>{f.username}: {f.showcase!.name} (poder {f.showcase!.power})</option>)}
            </select>
          )}
          {free.length === 0 ? <p className="text-sm text-zinc-400">Todos os seus personagens estão no time ou em arcos. Invoque mais!</p> : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {free.map((c) => (
                <CharCard key={c.id} c={c} selected={pick.includes(c.id)} dim={!pick.includes(c.id) && pick.length >= 3}
                  onClick={() => setPick((p) => p.includes(c.id) ? p.filter((x) => x !== c.id) : p.length >= 3 ? p : [...p, c.id])} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
