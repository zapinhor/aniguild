"use client";
import { useCallback, useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { CharCard } from "@/components/CharCard";
import { rpc, supabase } from "@/lib/supabase";
import { fmt, type Rarity } from "@/lib/game";
import { Stat } from "@/components/Icon";

type Friend = {
  id: string; username: string; status: "pending" | "accepted"; incoming: boolean; team_power: number; loan_available: boolean;
  showcase: { id: number; name: string; image_url: string | null; rarity: Rarity; power: number } | null;
};
type Note = { id: number; message: string; created_at: string };

export default function Amigos() {
  const { act, session, noteTick } = useGame();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);

  const load = useCallback(async () => {
    setFriends(await rpc<Friend[]>("list_friends").catch(() => []));
    if (session) {
      const { data } = await supabase().from("feed").select("id,message,created_at")
        .eq("user_id", session.user.id).eq("kind", "loan").order("id", { ascending: false }).limit(5);
      setNotes((data as Note[]) ?? []);
    }
  }, [session]);
  useEffect(() => { load(); }, [load, noteTick]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await act(() => rpc("send_friend_request", { p_username: name }), () => `Pedido enviado para ${name}!`);
    if (r !== undefined) { setName(""); load(); }
  }
  const respond = async (f: Friend, ok: boolean) => { await act(() => rpc("respond_friend_request", { p_from: f.id, p_accept: ok })); load(); };
  const remove = async (f: Friend) => { await act(() => rpc("remove_friend", { p_other: f.id })); load(); };

  const incoming = friends.filter((f) => f.status === "pending" && f.incoming);
  const outgoing = friends.filter((f) => f.status === "pending" && !f.incoming);
  const accepted = friends.filter((f) => f.status === "accepted");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">Amigos</h1>
        <p className="sub">Amigos podem levar o seu personagem de vitrine nos arcos deles, e você ganha 10% do que ele render. Escolha a vitrine na Coleção.</p>
      </div>

      <form onSubmit={add} className="flex max-w-md gap-2">
        <input className="input" placeholder="Nome do jogador" value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="btn shrink-0">Adicionar</button>
      </form>

      {incoming.length > 0 && (
        <section className="panel space-y-2">
          <h2 className="font-bold">Pedidos recebidos</h2>
          {incoming.map((f) => (
            <div key={f.id} className="flex items-center gap-2">
              <span className="flex-1">{f.username}</span>
              <button className="btn px-3 py-1 text-sm" onClick={() => respond(f, true)}>Aceitar</button>
              <button className="btn-ghost px-3 py-1 text-sm" onClick={() => respond(f, false)}>Recusar</button>
            </div>
          ))}
        </section>
      )}

      {notes.length > 0 && (
        <section className="panel">
          <h2 className="mb-2 font-bold">Seus empréstimos</h2>
          <ul className="space-y-1 text-sm text-zinc-300">{notes.map((n) => <li key={n.id}>{n.message}</li>)}</ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-bold">Amigos ({accepted.length})</h2>
        {accepted.length === 0 ? <p className="text-sm text-zinc-500">Adicione alguém pelo nome de jogador.</p> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {accepted.map((f) => (
              <div key={f.id} className="panel flex gap-3">
                <div className="w-24 shrink-0">
                  {f.showcase ? <CharCard c={{ ...f.showcase, anime_id: null, anime_title: "Vitrine", base_power: f.showcase.power }} />
                    : <div className="grid aspect-[3/4] place-items-center rounded-xl border border-dashed border-zinc-700 text-xs text-zinc-500">Sem vitrine</div>}
                </div>
                <div className="flex flex-1 flex-col">
                  <p className="font-bold">{f.username}</p>
                  <p className="text-sm text-zinc-400">Time <Stat icon="poder">{fmt(f.team_power)}</Stat></p>
                  <p className="mt-1 text-xs text-zinc-500">{f.loan_available ? "Empréstimo disponível nos Arcos" : "Já emprestado hoje"}</p>
                  <button className="mt-auto self-start text-xs text-rose-400 hover:underline" onClick={() => remove(f)}>Remover</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {outgoing.length > 0 && <p className="text-sm text-zinc-500">Aguardando resposta: {outgoing.map((f) => f.username).join(", ")}</p>}
    </div>
  );
}
