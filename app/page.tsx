"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { rpc, supabase } from "@/lib/supabase";
import { fmt } from "@/lib/game";
import { Icon, Stat } from "@/components/Icon";
import { sfx } from "@/lib/sfx";

type FeedItem = { id: number; message: string; created_at: string };

export default function Home() {
  const { state, act } = useGame();
  const [feed, setFeed] = useState<FeedItem[]>([]);

  useEffect(() => {
    const load = () => supabase().from("feed").select("id,message,created_at").in("kind", ["summon", "raid"]).order("id", { ascending: false }).limit(15)
      .then(({ data }) => setFeed((data as FeedItem[]) ?? []));
    load();
    const ch = supabase().channel("feed").on("postgres_changes", { event: "INSERT", schema: "public", table: "feed" }, load).subscribe();
    return () => { supabase().removeChannel(ch); };
  }, []);

  if (!state) return <p className="text-zinc-400">Carregando seu dojo…</p>;
  const full = state.idle_seconds >= 43200;
  const pct = Math.min(100, (state.idle_seconds / 43200) * 100);
  const rifts = Object.values(state.rifts ?? {}).reduce((s, n) => s + n, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">Bem-vindo, {state.username}!</h1>
        <p className="sub">Seu time gera moedas mesmo com o navegador fechado (até 12h acumuladas).</p>
      </div>

      <section className="panel space-y-3 bg-gradient-to-br from-fuchsia-900/40 to-zinc-900/60">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-fuchsia-300">Renda do time</p>
            <p className="flex items-center gap-2 text-3xl font-black"><Icon name="moeda" size={30} className="text-amber-300" />{fmt(state.idle_pending)}</p>
            <p className="text-sm text-zinc-400">{fmt(state.idle_rate)} moedas por hora</p>
          </div>
          <button className="btn" disabled={state.idle_pending < 1}
            onClick={async () => { if (await act(() => rpc<number>("claim_idle"), (g) => `+${fmt(g)} moedas coletadas!`)) sfx.coin(); }}>
            Coletar
          </button>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
          <div className={`h-full ${full ? "bg-amber-400" : "bg-fuchsia-500"}`} style={{ width: `${pct}%` }} />
        </div>
        {full && <p className="text-xs text-amber-300">O cofre está cheio! Colete para continuar acumulando.</p>}
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/invocar" className="panel hover:border-fuchsia-600">
          <Tile icon="fenda" />
          <p className="font-bold">Multiverso</p>
          <p className="text-sm text-zinc-400">{state.free_summon ? "Sua fenda grátis do dia está esperando!"
            : rifts > 0 ? `${rifts} ${rifts === 1 ? "fenda guardada" : "fendas guardadas"} para abrir` : "Fendas de 5 personagens a partir de 500 moedas"}</p>
        </Link>
        <Link href="/time" className="panel hover:border-fuchsia-600">
          <Tile icon="time" />
          <p className="font-bold">Time · <Stat icon="poder">{fmt(state.team_power)}</Stat></p>
          <p className="text-sm text-zinc-400">Mesmo anime no time = sinergia</p>
        </Link>
        <Link href="/colecao" className="panel hover:border-fuchsia-600">
          <Tile icon="colecao" />
          <p className="font-bold">{fmt(state.collection)} personagens</p>
          <p className="text-sm text-zinc-400">Repetidos viram cópias para fundir</p>
        </Link>
      </div>

      <section className="panel">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Icon name="feed" className="text-fuchsia-300" />O que está rolando</h2>
        {feed.length === 0 ? <p className="text-sm text-zinc-500">Nada ainda. Seja o primeiro a invocar um Lendário!</p> : (
          <ul className="space-y-2 text-sm">
            {feed.map((f) => (
              <li key={f.id} className="flex gap-2">
                <span className="text-zinc-500">{new Date(f.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                <span>{f.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Tile({ icon }: { icon: "fenda" | "time" | "colecao" }) {
  return (
    <span className="mb-2 grid size-10 place-items-center rounded-xl bg-fuchsia-500/15 text-fuchsia-300">
      <Icon name={icon} size={22} />
    </span>
  );
}
