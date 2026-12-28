"use client";
// Matrícula na academia: as crianças de 12 a 15 anos que ainda não são ninjas, uma por uma, por clã ou em lote.
import { memo, useMemo, useState } from "react";
import { GeneTag } from "@/components/Genes";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Avatar, ClanTag, TierTag } from "@/components/ui";
import { plain } from "./Finder";
import { age, daysTo, until, type Resident } from "@/lib/kv";

const LOTES = [5, 10, 15], PAGINA = 30;
const livre = (r: Resident) => !r.busy_until || new Date(r.busy_until).getTime() <= Date.now();
/** Quem pode entrar na academia agora, do mais forte para o mais fraco. */
export const matriculaveis = (l: Resident[]) => l.filter((r) => r.status === "morador" && r.role === "civil" && !r.is_kage && age(r) >= 12 && age(r) < 16 && livre(r)).sort((a, b) => b.power - a.power || a.id - b.id);

export const Matricula = memo(function Matricula({ onVer }: { onVer: (id: number) => void }) {
  const { state, act } = useGame(), s = state!, [cla, setCla] = useState(""), [q, setQ] = useState(""), [n, setN] = useState(PAGINA), [busy, setBusy] = useState(false);
  const todos = useMemo(() => matriculaveis(s.residents), [s.residents]);
  const novas = useMemo(() => s.residents.filter((r) => r.status === "morador" && age(r) < 12), [s.residents]);
  const clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  // só os clãs que têm criança para matricular, com a quantidade de cada um
  const clas = useMemo(() => { const m = new Map<number, number>(); for (const r of todos) m.set(r.clan_id ?? 0, (m.get(r.clan_id ?? 0) ?? 0) + 1);
    return [...m].map(([id, x]) => ({ id, x, nome: id ? s.clans.find((c) => c.id === id)?.name ?? "" : "" })).sort((a, b) => b.x - a.x || a.nome.localeCompare(b.nome, "pt-BR")); }, [todos, s.clans]);
  const escolhido = clas.some((c) => String(c.id) === cla) ? cla : "", palavras = plain(q).split(/\s+/).filter(Boolean);
  const lista = todos.filter((r) => (!escolhido || String(r.clan_id ?? 0) === escolhido) && palavras.every((w) => plain(`${r.name} ${clan(r.clan_id)?.name ?? ""} ${r.kekkei ?? ""}`).includes(w)));
  const proxima = novas.length ? until(new Date(Date.now() + Math.max(0, Math.min(...novas.map((r) => daysTo(12) - daysTo(age(r))))) * 86400000).toISOString()) : "";
  const matricula = async (l: Resident[]) => {
    if (l.length > 15 && !confirm(`Matricular ${l.length} crianças na academia? Elas viram estudantes e deixam de ser civis.`)) return;
    setBusy(true); await act("kv_enroll", { p_ids: l.map((r) => r.id) }, l.length === 1 ? `${l[0].name} entrou na academia ninja.` : `${l.length} crianças entraram na academia ninja.`); setBusy(false); setN(PAGINA);
  };
  if (!todos.length && !novas.length) return null;
  const nome = escolhido && escolhido !== "0" ? clan(+escolhido)?.name : null;
  return (
    <section data-matricula className="panel mb-4 space-y-3">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 font-bold"><Icon name="moradores" />{`Matrícula (${todos.length})`}</h2>
        <p className="min-w-0 flex-1 basis-64 text-xs text-stone-400">Crianças de 12 a 15 anos que já podem entrar na academia. Estudar não custa nada: o salário só começa quando viram genin.</p>
      </div>
      {todos.length === 0 ? <p className="text-sm text-stone-500">Nenhuma criança para matricular agora.</p> : <>
        <div className="grid gap-2 sm:grid-cols-2">
          <select aria-label="Escolher clã" className={`input !py-2 text-sm ${escolhido ? "!border-red-500 !bg-red-950/50" : ""}`} value={escolhido} onChange={(e) => { setCla(e.target.value); setN(PAGINA); }}>
            <option value="">{`Todos os clãs (${todos.length})`}</option>{clas.map((c) => <option key={c.id} value={c.id}>{c.id ? `${c.nome} (${c.x})` : `Sem clã (${c.x})`}</option>)}</select>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(PAGINA); }} placeholder="Pesquisar nome ou clã…" aria-label="Pesquisar" className="input !py-2 text-sm" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button data-lote="todos" className="btn w-full sm:w-auto" disabled={busy || !lista.length} onClick={() => matricula(lista)}><Icon name="academia" size={16} />{nome ? `Matricular clã ${nome} (${lista.length})` : `Matricular todos (${lista.length})`}</button>
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">{LOTES.map((k) => <button key={k} data-lote={k} className="btn-ghost whitespace-nowrap !px-1 !text-[13px] sm:!px-4 sm:!text-sm" disabled={busy || lista.length <= k} onClick={() => matricula(lista.slice(0, k))}>{`${k} mais fortes`}</button>)}</div>
        </div>
        {lista.length === 0 && <p className="text-sm text-stone-500">Ninguém com esse nome.</p>}
        <div className="max-h-[46vh] overflow-y-auto pr-1"><div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">{lista.slice(0, n).map((r, i) => (
          <div key={r.id} data-crianca={r.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/60 p-2">
            <button data-ficha={r.id} title="Ver a ficha" onClick={() => onVer(r.id)} className="group flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <span className="w-5 shrink-0 text-center text-[11px] tabular-nums text-stone-500">{i + 1}</span><Avatar r={r} clan={clan(r.clan_id)} size={38} />
              <span className="min-w-0 flex-1 leading-tight"><span className="flex items-center gap-1.5"><b className="truncate text-sm group-hover:text-orange-300">{r.name}</b><TierTag r={r} /></span>
                <span className="block text-[11px] text-stone-400">{`${Math.floor(age(r))} anos · poder ${r.power}`}</span>
                <span className="mt-0.5 flex flex-wrap gap-1"><ClanTag clan={clan(r.clan_id)} kekkei={r.kekkei} olho={r.olho} id={r.id} /><GeneTag r={r} /></span></span></button>
            <button className="btn-ghost btn-sm shrink-0" disabled={busy} aria-label={`Matricular ${r.name}`} onClick={() => matricula([r])}>Matricular</button>
          </div>))}</div>
          {lista.length > n && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setN(n + PAGINA)}>{`Mostrar mais (${lista.length - n})`}</button>}</div>
      </>}
      {novas.length > 0 && <p className="text-[11px] text-stone-500">{novas.length === 1 ? `Mais 1 criança ainda não tem 12 anos. Pode entrar em ${proxima}.` : `Mais ${novas.length} crianças ainda não têm 12 anos. A próxima pode entrar em ${proxima}.`}</p>}
    </section>
  );
});
