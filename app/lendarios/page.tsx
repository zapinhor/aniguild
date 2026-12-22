"use client";
import { useState } from "react";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { NinjaPicker } from "@/components/ui";
import { ATTR_LABEL, BONUS, METHOD, ago, until, type Attr } from "@/lib/kv";

type Char = { id: number; name: string; name_native: string | null; image: string | null; gender: string | null; favourites: number; description: string | null };
type Ev = { id: number; char: Char; method: string; region: string; region_id: number; ends_at: string; question: string | null; bonus: string; strength: string;
  entries: number; my: { score: number; tries: number; last_try: string | null; ninjas: number[] } | null; leader: string | null };
type Info = { mine: string | null; torre: number; events: Ev[];
  legends: { char: Char; status: string; method: string; bonus: string; strength: string; village: string | null; village_id: string | null; mine: boolean; next_event_at: string }[];
  history: { name: string; winner: string | null; at: string }[] };

export default function Lendarios() {
  const { state } = useGame();
  const now = useNow();
  const s = state!;
  const { data, reload } = useRpc<Info>("kv_legends_info");
  const [q, setQ] = useState("");
  if (!data) return <p className="text-stone-500">Carregando…</p>;
  const shown = data.legends.filter((l) => !q || l.char.name.toLowerCase().includes(q.toLowerCase()));
  const myCount = s.residents.filter((r) => r.status === "morador" && r.is_legend).length;

  return (
    <div>
      <h1 className="h1">Lendários</h1>
      <p className="sub">Personagens famosos do anime aparecem pelo mundo. Cada um tem uma prova: duelo, enigma, cura, felicidade ou comboio. A vila que vencer ganha o personagem como morador (+100 prestígio e um bônus permanente enquanto ele viver). Máximo de {s.config.max_legends ?? 3} por vila — sua vila tem {myCount}. Nas provas de duelo, cura e comboio, quem manda ninjas mais fortes tem mais chance, mas não é garantido. Eventos exigem Torre 5. Quando um lendário morre, ele volta a vagar pelo mundo.</p>
      <h2 className="mb-2 font-bold" data-tut="lendarios">Avistados agora</h2>
      {data.events.length === 0 && <p className="mb-4 text-sm text-stone-500">Nenhum lendário à vista. Novos aparecem a cada poucas horas.</p>}
      <div className="mb-6 grid gap-3 md:grid-cols-2">
        {data.events.map((e) => <Event key={e.id} e={e} s={s} torre={data.torre} now={now} reload={reload} />)}
      </div>
      <div className="mb-2 flex items-center gap-2"><h2 className="font-bold">Todos os lendários ({data.legends.length})</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="buscar…" className="ml-auto w-40 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-sm" /></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((l) => (
          <div key={l.char.id} className={`overflow-hidden rounded-xl border ${l.mine ? "border-amber-500" : "border-stone-800"} bg-stone-900/50`}>
            <div className="relative aspect-[3/4] bg-stone-800">
              {l.char.image && <img src={l.char.image} alt={l.char.name} loading="lazy" className="h-full w-full object-cover" />}
              <span className={`absolute left-1 top-1 rounded px-1.5 text-[10px] font-bold ${l.status === "vila" ? "bg-red-900 text-red-100" : l.status === "evento" ? "bg-amber-600 text-stone-950" : "bg-stone-950/80 text-stone-300"}`}>
                {l.status === "vila" ? (l.mine ? "Sua vila" : "Numa vila") : l.status === "evento" ? "Avistado!" : "Vagando"}</span>
            </div>
            <div className="p-2">
              <div className="truncate text-sm font-bold">{l.char.name}</div>
              <div className="text-[10px] text-stone-400">{BONUS[l.bonus] ?? l.bonus}</div>
              <div className="text-[10px] text-stone-500">Prova: {METHOD[l.method]?.label} · forte em {ATTR_LABEL[l.strength as Attr] ?? l.strength}</div>
              {l.village && <div className="truncate text-[10px] text-amber-300">em {l.village}</div>}
            </div>
          </div>
        ))}
      </div>
      {data.history.length > 0 && (
        <div className="mt-6 panel">
          <h2 className="mb-2 font-bold">Histórico</h2>
          {data.history.map((h, i) => <div key={i} className="text-sm">{h.name} → <b>{h.winner ?? "ninguém (partiu)"}</b> <span className="text-xs text-stone-500">{ago(h.at, now)}</span></div>)}
        </div>
      )}
    </div>
  );
}

function Event({ e, s, torre, now, reload }: { e: Ev; s: NonNullable<ReturnType<typeof useGame>["state"]>; torre: number; now: number; reload: () => void }) {
  const { act, toast } = useGame();
  const [team, setTeam] = useState<number[]>([]);
  const [ans, setAns] = useState("");
  const m = METHOD[e.method];
  const max = e.method === "duelo" ? 1 : e.method === "felicidade" ? 0 : 4;
  const cool = e.my?.last_try ? new Date(e.my.last_try).getTime() + 600000 - now : 0;
  return (
    <div className="kv-pop overflow-hidden rounded-xl border border-amber-700/60 bg-gradient-to-br from-amber-950/40 to-stone-950">
      <div className="flex gap-3 p-3">
        {e.char.image && <img src={e.char.image} alt={e.char.name} className="h-28 w-20 shrink-0 rounded-lg object-cover" />}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2"><div className="text-lg font-black leading-tight text-amber-200">{e.char.name}</div><span className="flex shrink-0 items-center gap-1 text-xs text-amber-300"><Icon name="clock" size={13} />{until(e.ends_at, now)}</span></div>
          <div className="text-xs text-stone-400">em {e.region} · {e.entries} vila(s) disputando{e.leader ? ` · na frente: ${e.leader}` : ""}</div>
          <div className="text-xs"><b>{m?.label}:</b> {m?.desc}</div>
          <div className="text-xs text-emerald-300">Bônus: {BONUS[e.bonus] ?? e.bonus}</div>
        </div>
      </div>
      <div className="space-y-2 border-t border-stone-800 p-3">
        {torre < 5 ? <p className="text-xs text-stone-500">Precisa da Torre do Kage nível 5 para disputar.</p>
          : e.method === "estrategia" ? (
            <form className="space-y-2" onSubmit={async (ev) => { ev.preventDefault(); const ok = await act<boolean>("kv_event_answer", { p_event: e.id, p_answer: ans }); if (ok === true) toast(`Resposta certa! ${e.char.name} vai morar na sua vila!`, "ok"); else if (ok === false) toast("Resposta errada. Tente de novo em 10 minutos.", "err"); setAns(""); reload(); }}>
              <p className="rounded-lg bg-stone-900 p-2 text-sm italic">“{e.question}”</p>
              <div className="flex gap-2"><input value={ans} onChange={(x) => setAns(x.target.value)} placeholder="Sua resposta (uma palavra)" className="flex-1 rounded-lg border border-stone-700 bg-stone-900 p-2 text-sm" />
                <button className="btn btn-sm" disabled={!ans.trim() || cool > 0}>{cool > 0 ? until(new Date(now + cool).toISOString(), now) : "Responder"}</button></div>
              {e.my && <p className="text-[11px] text-stone-500">{e.my.tries} tentativa(s).</p>}
            </form>
          ) : e.my && (e.my.ninjas?.length || e.method === "felicidade") ? <p className="text-sm text-emerald-300">Sua vila está na disputa{e.method !== "felicidade" ? ` (pontuação ${Math.round(e.my.score)})` : ""}. O resultado sai quando o tempo acabar.</p>
          : e.method === "felicidade" ? <button className="btn btn-sm w-full" onClick={() => act("kv_event_enter", { p_event: e.id, p_ninjas: [] }, "Vila inscrita! Ele vai observar a felicidade do seu povo.").then(reload)}>Inscrever a vila</button>
          : <>
            <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={max} minAge={e.method === "comboio" ? 14 : 16} />
            <button className="btn btn-sm w-full" disabled={!team.length} onClick={async () => { const r = await act("kv_event_enter", { p_event: e.id, p_ninjas: team }, "Equipe enviada para a prova!"); if (r !== null) { setTeam([]); reload(); } }}>Enviar ({team.length}/{max})</button>
          </>}
      </div>
    </div>
  );
}
