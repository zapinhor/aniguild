"use client";
import { TextoClas } from "./NomeCla";
import { useEffect, useState } from "react";
import { TrocaIdioma } from "./Idioma";
import { Logo } from "./Logo";
import { useGame } from "./Game";
import { COUNTRIES, fmt, rankName, type Country, type Fallen } from "@/lib/kv";
import { rpc, supabase } from "@/lib/supabase";
import { CATS, type InfoTemporada, type Premio } from "@/lib/premios";
import { Icon } from "./Icon";
import { NinjaFace } from "./NinjaFace";
import { Moldura, Titulo, VillageCrest, autoCrest, flagColor } from "./VillageCrest";

// Tela de fundação: primeira vila ou recomeço depois de um golpe (com o sobrevivente).
export function Found({ fallen }: { fallen: Fallen | null }) {
  const { act, toast } = useGame();
  const [country, setCountry] = useState<Country>("fogo");
  const [name, setName] = useState("");
  const [kage, setKage] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [survivor, setSurvivor] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(() => (typeof localStorage !== "undefined" && localStorage.getItem("kv-invite")) || "");

  // começo de temporada: o que veio da anterior já aparece preenchido
  const [info, setInfo] = useState<InfoTemporada | null>(null), L = info?.legado ?? null, sorteia = info ? info.n >= 1 : Date.now() >= Date.parse("2027-01-01T03:00:00Z");   // desde a Temporada 1 o país é sorteado pelo servidor
  useEffect(() => { let vivo = true; rpc<InfoTemporada>("kv_temporada").then((r) => { if (!vivo) return; setInfo(r); const l = r.legado; if (l) { setCountry(l.country as Country); setName(l.name); if (l.kage) setKage(l.kage); if (l.sex) setSex(l.sex); } }).catch(() => { /* sem isso, a fundação normal continua valendo */ }); return () => { vivo = false; }; }, []);

  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    sessionStorage.setItem("kv-sortear-cla", "1");   // assim que a vila abre, o Kage sorteia o clã
    await act<{ country?: Country }>("kv_found", { p_name: name, p_country: country, p_kage_name: kage, p_kage_sex: sex, p_survivor: survivor, p_invite: invite.trim() || null }).then((r) => {
      if (r !== null) toast(sorteia && r.country ? `Vila fundada no ${COUNTRIES[r.country].name}!` : "Vila fundada!", "ok");
      // quem usava a logo automática fica com a mesma: ela nasce do número da vila antiga
      if (r !== null && L && !L.crest && !L.logo) { const velha = { id: L.vid, color: L.color }; return act("kv_village_crest_set", { p_crest: autoCrest(velha), p_color: flagColor(velha), p_logo: null }); }
    });
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#451a1a_0%,#0c0a09_55%)] p-4">
      <form onSubmit={go} className="mx-auto max-w-3xl space-y-5 py-6">
        <div className="text-center">
          <h1><Logo size={52} text="text-4xl" /></h1>
          <p className="mt-1 text-sm text-stone-400">Funde uma vila ninja e faça ela atravessar gerações. Você é o Kage — e o povo julga cada decisão.</p>
        </div>

        {info && !L && !fallen && <p className="text-center text-xs text-stone-500" data-temporada-n>Temporada {info.n}{info.n === 0 && " · playtest: à meia-noite de 1º de janeiro de 2027 todas as vilas recomeçam do zero"}</p>}
        {L && info && (
          <section data-recomeco className="panel space-y-4 border-orange-700/70 bg-gradient-to-br from-orange-950/70 via-stone-900 to-red-950/40">
            <div className="text-center"><h2 className="font-ninja text-3xl text-orange-200">Temporada {info.n}</h2><p className="mt-1 text-sm text-stone-300">O playtest acabou e a versão 1.0 começou. Todos recomeçam do zero, e isto veio com você:</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-xl border border-stone-700 bg-stone-950/70 p-3">{L.logo ? <span className="relative grid h-14 w-14 shrink-0 place-items-center"><img src={L.logo} alt="" className={info.cos?.m ? "h-10 w-10 object-contain" : "h-14 w-14 object-contain"} />{info.cos?.m && <Moldura p={info.cos.m} />}</span> : <VillageCrest flag={{ id: L.vid, crest: L.crest, color: L.color, cos: info.cos }} size={56} />}<div className="min-w-0"><b className="block truncate">{L.name}</b><span className="block text-xs text-stone-400">nome, logo e cor guardados</span></div></div>
              {L.keep && <div data-legado-fica className="flex items-center gap-3 rounded-xl border border-emerald-800 bg-emerald-950/30 p-3"><span className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-emerald-600 bg-stone-900">{L.keep.photo ? <img src={L.keep.photo} alt="" className="h-full w-full object-cover" /> : <NinjaFace p={{ id: L.keep.id, sex: L.keep.sex, age: L.keep.age, clan: L.keep.clan, kekkei: L.keep.kekkei }} />}</span>
                <div className="min-w-0"><b className="block truncate">{L.keep.name}</b><span className="block text-xs text-stone-300"><TextoClas t={`${L.keep.rank >= 0 ? rankName(L.keep.rank) : `${L.keep.age} anos`}${L.keep.clan ? ` · clã ${L.keep.clan}` : ""}`} /></span><span className="flex items-center gap-1 text-xs font-bold text-red-300"><Icon name="sword" size={12} />{fmt(L.keep.power)} de poder</span></div></div>}
            </div>
            {info.premios.length > 0 && <div><div className="mb-1.5 text-xs font-bold text-amber-200">Seus prêmios da Temporada 0</div><div className="flex flex-wrap gap-1.5">{info.premios.filter((p) => CATS[p.cat]).map((p) => <Titulo key={p.s + p.cat} p={[p.s, p.cat, p.place] as Premio} />)}</div><p className="mt-1.5 text-xs text-stone-500">Depois de fundar, escolha no Perfil o título, a moldura e o fundo que quer usar.</p></div>}
          </section>
        )}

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

        {sorteia ? <section data-pais-sorteado className="panel border-stone-700">
          <h2 className="text-sm font-semibold text-stone-200">1. O país é sorteado</h2>
          <p className="mt-1 text-sm text-stone-400">Quando você funda a vila, o jogo sorteia o país dela entre os que têm menos vilas. Os clãs do anime também foram sorteados: cada país tem o mesmo número de clãs de cada raridade.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">{(Object.keys(COUNTRIES) as Country[]).map((c) => { const d = COUNTRIES[c]; return <div key={c} className="rounded-lg border border-stone-800 bg-stone-950/60 p-2 text-xs"><b style={{ color: d.color }}>{d.name}</b><div className="mt-0.5 text-emerald-300">▲ {d.bonus}</div><div className="text-red-300">▼ {d.weak}</div></div>; })}</div>
        </section> : <div>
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
        </div>}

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

        {!fallen && !L && (
          <label className="block"><span className="mb-1 block text-sm font-semibold text-stone-300">4. Código de convite <span className="font-normal text-stone-500">(opcional: você ganha +2 pergaminhos e 500 ryō)</span></span>
            <input className="input uppercase tracking-widest" value={invite} onChange={(e) => setInvite(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={8} /></label>
        )}
        <p className="text-sm text-stone-400">Depois de fundar, você gira a roleta e escolhe o clã do seu Kage entre 3 sorteados. Você começa com o Kage, 3 moradores (pelo menos um de um clã), duas casas, a Torre do Kage, 3 Pergaminhos de convocação e recursos para as primeiras obras. Viajantes chegam em levas a cada poucos minutos. Na vila, 1 dia real = 1 ano.</p>
        <button className="btn w-full py-3 text-lg" disabled={busy}>{busy ? "Fundando…" : "Fundar a vila"}</button>
        <button type="button" onClick={() => supabase().auth.signOut()} className="w-full text-sm text-stone-500">Sair da conta</button>
        <TrocaIdioma className="mx-auto flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-200" />
      </form>
    </div>
  );
}
