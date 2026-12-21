"use client";
import { sfx } from "@/lib/sfx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { rpc, supabase } from "@/lib/supabase";
import { STAT_LABEL, fmt, timeLeft, type StatKey } from "@/lib/game";
import { Icon, Stat } from "@/components/Icon";

type Guild = { id: string; name: string; tag: string; owner_id: string };
type Raid = {
  id: string; hp: number; max_hp: number; defeated_at: string | null; ends_at: string; next_attack_at: string | null;
  weakness: StatKey; expected_damage: number;
  boss: { name: string; image_url: string | null; anime_title: string | null };
  ranking: { username: string; damage: number }[];
};

export default function Guilda() {
  const { state, act, noteTick } = useGame();
  const [guilds, setGuilds] = useState<(Guild & { members: number })[]>([]);
  const [members, setMembers] = useState<{ username: string }[]>([]);
  const [raid, setRaid] = useState<Raid | null>(null);
  const [form, setForm] = useState({ name: "", tag: "" });
  const [hit, setHit] = useState<number | null>(null);

  const gid = state?.guild_id;
  const seq = useRef(0);
  const load = useCallback(async () => {
    const my = ++seq.current; // respostas de uma carga antiga (ex.: antes de criar a guilda) são descartadas
    const sb = supabase();
    const [{ data: gs }, { data: ps }] = await Promise.all([
      sb.from("guilds").select("*").order("created_at"),
      sb.from("profiles").select("guild_id").not("guild_id", "is", null),
    ]);
    if (my !== seq.current) return;
    const count = new Map<string, number>();
    ((ps as { guild_id: string }[]) ?? []).forEach((p) => count.set(p.guild_id, (count.get(p.guild_id) ?? 0) + 1));
    setGuilds(((gs as Guild[]) ?? []).map((g) => ({ ...g, members: count.get(g.id) ?? 0 })));
    if (gid) {
      const { data } = await sb.from("profiles").select("username").eq("guild_id", gid).order("username");
      const r = await rpc<Raid>("current_raid").catch(() => null);
      if (my !== seq.current) return;
      setMembers((data as { username: string }[]) ?? []);
      setRaid(r);
    } else setRaid(null);
  }, [gid]);

  useEffect(() => { load(); }, [load, noteTick]);
  useEffect(() => {
    if (!raid) return;
    const ch = supabase().channel("raid").on("postgres_changes",
      { event: "UPDATE", schema: "public", table: "raids", filter: `id=eq.${raid.id}` }, () => load()).subscribe();
    return () => { supabase().removeChannel(ch); };
  }, [raid?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = guilds.find((g) => g.id === gid);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await act(() => rpc("create_guild", { p_name: form.name, p_tag: form.tag }), () => `Guilda ${form.name} criada!`);
  }
  async function attack() {
    const r = await act(() => rpc<{ damage: number; defeated: boolean }>("raid_attack"),
      (x) => x.defeated ? `Golpe final! ${fmt(x.damage)} de dano. Toda a guilda ganhou 2.500 moedas!` : `${fmt(x.damage)} de dano!`);
    if (r) { sfx.burst(); setHit(r.damage); setTimeout(() => setHit(null), 1200); load(); }
  }

  if (!gid) return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">Guilda</h1>
        <p className="sub">Junte-se a outros jogadores para derrubar o chefe da semana. A vida dele é compartilhada e todo mundo ganha a recompensa.</p>
      </div>
      <form onSubmit={create} className="panel flex max-w-lg flex-wrap gap-2">
        <input className="input flex-1" placeholder="Nome da guilda" minLength={3} maxLength={24} required
          value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="input w-24" placeholder="TAG" minLength={2} maxLength={5} required
          value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} />
        <button className="btn">Criar</button>
      </form>
      <section className="space-y-2">
        <h2 className="font-bold">Guildas abertas</h2>
        {guilds.length === 0 && <p className="text-sm text-zinc-500">Nenhuma guilda ainda. Crie a primeira!</p>}
        {guilds.map((g) => (
          <div key={g.id} className="panel flex items-center gap-3">
            <span className="rounded bg-fuchsia-600/30 px-2 py-0.5 text-xs font-bold">{g.tag}</span>
            <span className="flex-1 font-semibold">{g.name}</span>
            <span className="text-sm text-zinc-400">{g.members}/20</span>
            <button className="btn px-3 py-1 text-sm" disabled={g.members >= 20}
              onClick={() => act(() => rpc("join_guild", { p_guild: g.id }), () => `Você entrou em ${g.name}!`)}>Entrar</button>
          </div>
        ))}
      </section>
    </div>
  );

  const pct = raid ? (raid.hp / raid.max_hp) * 100 : 0;
  const canAttack = raid && !raid.defeated_at && (!raid.next_attack_at || new Date(raid.next_attack_at).getTime() <= Date.now());

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="h1">[{mine?.tag}] {mine?.name}</h1>
        <button className="btn-ghost ml-auto text-sm" onClick={() => act(() => rpc("leave_guild"), () => "Você saiu da guilda.")}>Sair da guilda</button>
      </div>

      {raid && (
        <section className="panel relative overflow-hidden">
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="relative w-36 shrink-0 self-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {raid.boss.image_url ? <img src={raid.boss.image_url} alt={raid.boss.name}
                className={`w-full rounded-xl ring-2 ring-rose-500 ${raid.defeated_at ? "grayscale" : ""} ${hit ? "animate-[shake_.4s]" : ""}`} /> : <div className="grid aspect-[3/4] place-items-center rounded-xl bg-rose-950 text-rose-300 ring-2 ring-rose-500"><Icon name="chefe" size={64} strokeWidth={1.5} /></div>}
              {hit && <span className="absolute inset-x-0 top-1/3 text-center text-3xl font-black text-rose-400 drop-shadow animate-[pop_1.2s_ease_forwards]">-{fmt(hit)}</span>}
            </div>
            <div className="flex-1 space-y-2">
              <p className="text-xs uppercase tracking-wider text-rose-300">Raid da semana · termina em {timeLeft(raid.ends_at)}</p>
              <p className="text-2xl font-black">{raid.boss.name}</p>
              <p className="text-sm text-zinc-400">{raid.boss.anime_title}</p>
              <p className="flex items-center gap-2 text-sm">Fraqueza da semana:
                <Stat icon={raid.weakness} className="rounded-full bg-rose-500/15 px-2 py-0.5 font-semibold text-rose-200">{STAT_LABEL[raid.weakness]}</Stat>
              </p>
              <div className="h-4 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full bg-gradient-to-r from-rose-600 to-orange-400 transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-sm"><Stat icon="vida" className="text-rose-300">{fmt(raid.hp)} / {fmt(raid.max_hp)}</Stat></p>
              {raid.defeated_at ? <p className="font-bold text-emerald-300">Derrotado! Toda a guilda recebeu 2.500 moedas. Novo chefe na segunda.</p> : (
                <button className="btn bg-rose-600 hover:bg-rose-500" disabled={!canAttack} onClick={attack}>
                  {canAttack ? `Atacar (≈ ${fmt(raid.expected_damage)} de dano)` : `Time descansando · ${timeLeft(raid.next_attack_at!)}`}
                </button>
              )}
              <p className="text-xs text-zinc-500">Cada membro ataca a cada 4h. O dano vem do poder do seu time, mais a soma do status que é a fraqueza do chefe.</p>
            </div>
          </div>
          <style>{`@keyframes shake{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
            @keyframes pop{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-40px)}}`}</style>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="panel">
          <h2 className="mb-2 font-bold">Dano nesta raid</h2>
          {raid?.ranking.length ? (
            <ol className="space-y-1 text-sm">
              {raid.ranking.map((r, i) => <li key={r.username} className="flex"><span className="w-6 text-zinc-500">{i + 1}.</span><span className="flex-1">{r.username}</span><span>{fmt(r.damage)}</span></li>)}
            </ol>
          ) : <p className="text-sm text-zinc-500">Ninguém atacou ainda.</p>}
        </section>
        <section className="panel">
          <h2 className="mb-2 font-bold">Membros ({members.length}/20)</h2>
          <p className="text-sm text-zinc-300">{members.map((m) => m.username).join(" · ")}</p>
        </section>
      </div>
    </div>
  );
}
