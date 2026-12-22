"use client";
import { useState } from "react";
import { Logo } from "./Logo";
import { useGame } from "./Game";
import { COUNTRIES, type Country, type Fallen } from "@/lib/kv";
import { supabase } from "@/lib/supabase";

// Tela de fundação: primeira vila ou recomeço depois de um golpe (com o sobrevivente).
export function Found({ fallen }: { fallen: Fallen | null }) {
  const { act } = useGame();
  const [country, setCountry] = useState<Country>("fogo");
  const [name, setName] = useState("");
  const [kage, setKage] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [survivor, setSurvivor] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(() => (typeof localStorage !== "undefined" && localStorage.getItem("kv-invite")) || "");

  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    sessionStorage.setItem("kv-sortear-cla", "1");   // assim que a vila abre, o Kage sorteia o clã
    await act("kv_found", { p_name: name, p_country: country, p_kage_name: kage, p_kage_sex: sex, p_survivor: survivor, p_invite: invite.trim() || null }, "Vila fundada!");
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#451a1a_0%,#0c0a09_55%)] p-4">
      <form onSubmit={go} className="mx-auto max-w-3xl space-y-5 py-6">
        <div className="text-center">
          <h1><Logo size={52} text="text-4xl" /></h1>
          <p className="mt-1 text-sm text-stone-400">Funde uma vila ninja e faça ela atravessar gerações. Você é o Kage — e o povo julga cada decisão.</p>
        </div>

        {fallen && (
          <div className="panel border-red-900 bg-red-950/30">
            <div className="text-xs font-bold uppercase tracking-wider text-red-400">Golpe de Estado</div>
            <h2 className="text-xl font-bold">A era de {fallen.name} terminou</h2>
            <p className="mt-1 text-sm text-stone-300">
              {(() => { const y = Math.max(1, Math.round((new Date(fallen.ended_at).getTime() - new Date(fallen.created_at).getTime()) / 86400000)); return `${y} ano${y > 1 ? "s" : ""} de história`; })()} ·
              {" "}{fallen.generations ?? 1} geraç{(fallen.generations ?? 1) > 1 ? "ões" : "ão"} · {fallen.record?.births ?? 0} nascimentos · {fallen.population} moradores no total
            </p>
            {fallen.survivors.length > 0 && (
              <>
                <p className="mt-3 text-sm text-stone-400">Escolha 1 sobrevivente para levar à nova vila:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {fallen.survivors.map((s) => (
                    <button type="button" key={s.id} onClick={() => setSurvivor(survivor === s.id ? null : s.id)}
                      className={`rounded-xl border px-3 py-1.5 text-sm ${survivor === s.id ? "border-red-500 bg-red-900/40" : "border-stone-700 bg-stone-900"}`}>
                      {s.name} <span className="text-stone-500">{s.clan ?? "sem clã"} · {s.age} anos · poder {s.power}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <div>
          <div className="mb-2 text-sm font-semibold text-stone-300">1. Escolha o país</div>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {(Object.keys(COUNTRIES) as Country[]).map((c) => {
              const d = COUNTRIES[c];
              return (
                <button type="button" key={c} onClick={() => setCountry(c)}
                  className={`rounded-xl border p-3 text-left transition ${country === c ? "bg-stone-900" : "border-stone-800 bg-stone-950/60 hover:border-stone-600"}`}
                  style={country === c ? { borderColor: d.color, boxShadow: `0 0 0 1px ${d.color}` } : {}}>
                  <div className="font-bold" style={{ color: d.color }}>{d.name}</div>
                  <div className="mt-1 text-xs text-emerald-300">▲ {d.bonus}</div>
                  <div className="text-xs text-red-300">▼ {d.weak}</div>
                  <div className="mt-1 text-[11px] text-stone-500">{d.res}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-sm font-semibold text-stone-300">2. Nome da vila</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Vila Oculta da Névoa Rubra" minLength={3} maxLength={24} required /></label>
          <label className="block"><span className="mb-1 block text-sm font-semibold text-stone-300">3. Seu Kage</span>
            <div className="flex gap-2">
              <input className="input" value={kage} onChange={(e) => setKage(e.target.value)} placeholder="Nome" minLength={2} maxLength={16} required />
              <div className="flex rounded-xl border border-stone-700 p-1">
                {(["M", "F"] as const).map((s) => (
                  <button type="button" key={s} onClick={() => setSex(s)} className={`rounded-lg px-3 ${sex === s ? "bg-red-700" : "text-stone-400"}`}>{s === "M" ? "♂" : "♀"}</button>
                ))}
              </div>
            </div></label>
        </div>

        {!fallen && (
          <label className="block"><span className="mb-1 block text-sm font-semibold text-stone-300">4. Código de convite <span className="font-normal text-stone-500">(opcional: você ganha +2 pergaminhos e 500 ryō)</span></span>
            <input className="input uppercase tracking-widest" value={invite} onChange={(e) => setInvite(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={8} /></label>
        )}
        <p className="text-sm text-stone-400">Depois de fundar, você gira a roleta e escolhe o clã do seu Kage entre 3 sorteados. Você começa com o Kage, 3 moradores (pelo menos um de um clã), duas casas, a Torre do Kage, 3 Pergaminhos de convocação e recursos para as primeiras obras. Viajantes chegam em levas a cada poucos minutos. Na vila, 1 dia real = 1 ano.</p>
        <button className="btn w-full py-3 text-lg" disabled={busy}>{busy ? "Fundando…" : "Fundar a vila"}</button>
        <button type="button" onClick={() => supabase().auth.signOut()} className="w-full text-sm text-stone-500">Sair da conta</button>
      </form>
    </div>
  );
}
