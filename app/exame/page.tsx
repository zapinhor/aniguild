"use client";
import { useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { NinjaPicker } from "@/components/ui";
import { until } from "@/lib/kv";

type Result = { fights: { round: number; winner: string; wv: string; loser: string; lv: string }[]; promoted: number; champion?: { name: string; vname: string } };
type Exam = { id: number; ends_at: string; entrants: number; mine: number[] | null; last: Result | null };

export default function Exame() {
  const { state, act, now } = useGame();
  const s = state!;
  const { data, reload } = useRpc<{ torre: number; exam: Exam | null }>("kv_diplomacy");
  const [team, setTeam] = useState<number[]>([]);
  const e = data?.exam;
  const name = (id: number) => s.residents.find((r) => r.id === id)?.name ?? "—";
  const rounds = e?.last ? Math.max(0, ...e.last.fights.map((f) => f.round)) : 0;
  const RN = (r: number) => (r === rounds ? "Final" : r === rounds - 1 ? "Semifinal" : r === rounds - 2 ? "Quartas" : `Rodada ${r}`);

  return (
    <div>
      <h1 className="h1">Exame Chunin</h1>
      <p className="sub">Toda semana, cada vila (Torre 4) inscreve 3 genins de 12 anos ou mais. O torneio é um mata-mata com ninjas de todas as vilas: quem vence pelo menos uma luta vira Chunin (+20 prestígio para a vila). O campeão dá +60. Quem perde volta ferido, mas ganha experiência.</p>
      {!data ? <p className="text-stone-500">Carregando…</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-bold">Exame desta semana</h2>{e && <span className="flex items-center gap-1 text-sm text-amber-300"><Icon name="clock" size={14} />{until(e.ends_at, now)}</span>}</div>
            {e && <p className="text-sm text-stone-400">{e.entrants} vila(s) inscritas. Faltando vagas, a banca completa com genins de vilas neutras.</p>}
            {data.torre < 4 ? <p className="text-sm text-stone-500">Sua vila precisa da Torre do Kage nível 4 para participar.</p>
              : e?.mine ? <div className="text-sm">Inscritos: <b>{e.mine.map(name).join(", ")}</b>. Boa sorte!</div>
              : <>
                <NinjaPicker s={s} now={now} value={team} onChange={setTeam} max={3} minAge={12} filter={(r) => r.rank === 0 && !r.is_kage} />
                <button className="btn w-full" disabled={team.length !== 3} onClick={async () => { const r = await act("kv_exam_enter", { p_ids: team }, "Genins inscritos no Exame Chunin!"); if (r !== null) { setTeam([]); reload(); } }}>Inscrever 3 genins ({team.length}/3)</button>
              </>}
          </div>
          <div className="panel space-y-2">
            <h2 className="font-bold">Último exame</h2>
            {!e?.last ? <p className="text-sm text-stone-500">Nenhum exame encerrado ainda.</p> : <>
              {e.last.champion && <p className="text-sm">Campeão: <b className="text-amber-300">{e.last.champion.name}</b> ({e.last.champion.vname}) · {e.last.promoted} novo(s) Chunin</p>}
              <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
                {Array.from({ length: rounds }, (_, i) => rounds - i).map((r) => (
                  <div key={r}><div className="mb-0.5 font-semibold text-stone-400">{RN(r)}</div>
                    {e.last!.fights.filter((f) => f.round === r).map((f, i) => <div key={i}><b className="text-emerald-300">{f.winner}</b> <span className="text-stone-500">({f.wv})</span> venceu {f.loser} <span className="text-stone-500">({f.lv})</span></div>)}</div>
                ))}
              </div></>}
          </div>
        </div>
      )}
    </div>
  );
}
