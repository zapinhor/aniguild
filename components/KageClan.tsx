"use client";
// Roleta do clã do Kage: 3 clãs do jogo todo, escolhe 1. Quem sorteia é o banco (kv_kage_clan_roll); aqui só giramos os rolos até o resultado.
import { tituloCla } from "@/lib/clans";
import { NomeCla } from "./NomeCla";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "./Game";
import { Crest, temSimbolo } from "./Crest";
import { Icon } from "./Icon";
import { sfx } from "@/lib/sfx";
import { ATTR_COLOR, ATTR_LABEL, type Clan, type GameState } from "@/lib/kv";

const kageDe = (s: GameState) => s.residents.find((r) => r.is_kage && r.status === "morador");
export const semCla = (s: GameState) => { const k = kageDe(s); return !!k && !k.clan_id; };

const FILA = 26, PARA = [2300, 3500, 4900];   // cartas por rolo e quando cada rolo para (ms)
const calmo = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Rolo({ clans, alvo, i, giro, parou }: { clans: Clan[]; alvo: Clan | null; i: number; giro: boolean; parou: boolean }) {
  // enche o rolo com os símbolos oficiais do anime; a última carta é a sorteada
  const fila = useMemo(() => { const of = clans.filter(temSimbolo), l = Array.from({ length: FILA }, () => of[Math.floor(Math.random() * of.length)]).filter(Boolean); if (alvo) l[l.length - 2] = alvo; return l; }, [clans, alvo]);
  return (
    <div className={`kv-rolo relative overflow-hidden rounded-2xl border-2 ${parou ? "kv-rolo-ok" : ""}`} style={{ borderColor: parou && alvo ? alvo.color : "#7c5a2a", "--cor": alvo?.color ?? "#f59e0b" } as React.CSSProperties}>
      <div className={giro ? "kv-rolo-gira" : ""} style={{ "--fim": `${-((fila.length - 2) / fila.length) * 100}%`, "--t": `${PARA[i]}ms` } as React.CSSProperties}>
        {fila.map((c, j) => <div key={j} className="grid aspect-square w-full place-items-center p-[14%]"><div className="h-full w-full [&>*]:!h-full [&>*]:!w-full"><Crest clan={c} size={120} /></div></div>)}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(#0c0a09ee,transparent_28%,transparent_72%,#0c0a09ee)]" />
      {parou && <div className="kv-rolo-flash pointer-events-none absolute inset-0" />}
    </div>
  );
}

function Carta({ c, i, on, off, fim, onClick }: { c: Clan; i: number; on: boolean; off: boolean; fim: boolean; onClick: () => void }) {
  return (
    <button type="button" data-cla={c.id} aria-pressed={on} disabled={fim} onClick={onClick} style={{ "--cor": c.color, animationDelay: `${i * 0.14}s` } as React.CSSProperties}
      className={`kv-cla-carta relative flex min-w-0 items-center gap-3 rounded-2xl border-2 p-3 text-left sm:flex-col sm:gap-2 sm:p-4 sm:text-center ${on ? "kv-cla-on" : off ? "opacity-45 saturate-50" : ""}`}>
      <span className="kv-cla-halo relative grid h-20 w-20 shrink-0 place-items-center sm:h-32 sm:w-32 [&>*]:!h-full [&>*]:!w-full"><Crest clan={c} size={128} /></span>
      <span className="min-w-0 flex-1 space-y-1 sm:w-full">
        <b className="block text-lg leading-tight sm:text-xl"><NomeCla c={c}>{tituloCla(c.name)}</NomeCla></b>
        <span className="block text-xs text-stone-400">Especialidade: <b style={{ color: ATTR_COLOR[c.specialty] }}>{ATTR_LABEL[c.specialty]}</b></span>
        {c.kekkei ? <span className="block rounded-lg bg-amber-950/70 px-2 py-1 text-xs text-amber-100"><b className="text-amber-300">✦ {c.kekkei}</b>{c.kekkei_desc && <span className="mt-0.5 block text-[11px] leading-snug text-amber-100/80">{c.kekkei_desc}</span>}</span>
          : <span className="block text-[11px] text-stone-500">Sem kekkei genkai</span>}
      </span>
    </button>
  );
}

export function KageClanRoleta({ onClose, novo }: { onClose: () => void; novo?: boolean }) {
  const { state, act } = useGame();
  const s = state!, k = kageDe(s)!;
  const [ids, setIds] = useState<number[] | null>(k.clan_id ? null : k.clan_roll ?? null);
  const [fase, setFase] = useState<"antes" | "gira" | "escolhe" | "fim">(k.clan_roll ? "escolhe" : "antes");
  const [parou, setParou] = useState(0);
  const [sel, setSel] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const ts = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => ts.current.forEach(clearTimeout), []);
  // os símbolos já ficam carregados antes de girar
  const clans = useMemo(() => s.clans.filter((c) => !c.custom && (s.village.master || !c.country || c.country === s.village.country)), []);   // eslint-disable-line react-hooks/exhaustive-deps
  const tres = useMemo(() => (ids ?? []).map((id) => s.clans.find((c) => c.id === id)).filter((c): c is Clan => !!c), [ids]);   // eslint-disable-line react-hooks/exhaustive-deps
  const dono = tres.find((c) => c.id === sel);

  const girar = async () => {
    setBusy(true); const r = await act<number[]>("kv_kage_clan_roll"); setBusy(false);
    if (!r) return;
    setIds(r); setParou(0); setFase("gira"); sfx.charge();
    if (calmo()) { setFase("escolhe"); return; }
    const em = (ms: number, f: () => void) => ts.current.push(setTimeout(f, ms));
    for (let t = 120, d = 70; t < PARA[2] - 150; t += d, d *= 1.035) em(t, sfx.tick);
    PARA.forEach((t, i) => em(t, () => { setParou(i + 1); if (i < 2) sfx.drum(); else sfx.gong(); }));
    em(PARA[2] + 900, () => { setFase("escolhe"); sfx.reveal(r.some((id) => s.clans.find((c) => c.id === id)?.kekkei)); });
  };
  const escolher = async () => {
    if (!dono) return;
    setBusy(true); const r = await act<string>("kv_kage_clan_pick", { p_clan: dono.id }); setBusy(false);
    if (r) { setFase("fim"); sfx.win(); }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Clã do Kage" className="fixed inset-0 z-[60] overflow-y-auto bg-[radial-gradient(ellipse_at_50%_35%,#5b1a12_0%,#1a0b09_55%,#0a0606_100%)]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden><div className={`kv-raios ${fase === "gira" ? "kv-raios-on" : ""}`} style={{ "--cor": dono && fase === "fim" ? dono.color : "#f59e0b" } as React.CSSProperties} />
        {Array.from({ length: 18 }, (_, i) => <i key={i} className="kv-brasa" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.7) % 9}s`, animationDuration: `${6 + (i % 5) * 1.4}s` }} />)}</div>
      <div className="relative mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-5 px-3 py-6 text-center">
        <div><div className="text-xs font-bold uppercase tracking-[.3em] text-amber-400">{novo ? "Último passo" : "Origem do Kage"}</div>
          <h2 className="mt-1 text-2xl font-black sm:text-4xl">{fase === "fim" ? "O sangue despertou!" : fase === "escolhe" ? "Escolha o seu clã" : `De que clã vem ${k.name}?`}</h2>
          <p className="mt-1 text-sm text-stone-300">{fase === "antes" ? "A roleta sorteia 3 clãs do seu país, todos com a mesma chance. Você fica com 1, e a escolha é definitiva." : fase === "gira" ? "Os pergaminhos dos clãs estão girando…" : fase === "escolhe" ? "Toque em um para ver melhor. O sorteio é um só e fica guardado." : ""}</p></div>

        {(fase === "antes" || fase === "gira") && <div className="grid w-full max-w-xl grid-cols-3 gap-2 sm:gap-4">{[0, 1, 2].map((i) => <Rolo key={i} i={i} clans={clans} alvo={tres[i] ?? null} giro={fase === "gira"} parou={fase === "gira" && parou > i} />)}</div>}
        {fase === "antes" && <button className="btn kv-seal-idle px-8 py-3 text-lg" disabled={busy} onClick={girar}>{busy ? "Sorteando…" : "Girar"}</button>}

        {fase === "escolhe" && <><div className="grid w-full gap-3 sm:grid-cols-3">{tres.map((c, i) => <Carta key={c.id} c={c} i={i} on={sel === c.id} off={sel !== null && sel !== c.id} fim={busy} onClick={() => { setSel(c.id); sfx.click(); }} />)}</div>
          <button className="btn px-8 py-3 text-lg" disabled={!dono || busy} onClick={escolher}>{dono ? `Ser do clã ${dono.name.replace(/^Clã de /, "de ")}` : "Escolha um dos três"}</button></>}

        {fase === "fim" && dono && <div className="kv-reveal space-y-3" style={{ "--cor": dono.color } as React.CSSProperties}>
          <div className="kv-cla-halo kv-cla-fim mx-auto grid h-44 w-44 place-items-center sm:h-56 sm:w-56 [&>*]:!h-full [&>*]:!w-full"><Crest clan={dono} size={224} /></div>
          <div className="text-xl"><b>{k.name}</b> agora é do clã <b style={{ color: "#fcd34d" }}><NomeCla c={dono} /></b>{dono.kekkei && <> e despertou <b className="text-amber-300">{dono.kekkei}</b></>}.</div>
          <button className="btn px-8 py-3 text-lg" onClick={onClose}>Continuar</button></div>}
        {fase !== "gira" && fase !== "fim" && <button className="text-sm text-stone-400 underline-offset-2 hover:text-stone-200 hover:underline" onClick={onClose}>Decidir depois</button>}
      </div>
    </div>
  );
}

// quem acabou de fundar a vila vai direto para a roleta
export function KageClanStart() {
  const { state } = useGame();
  const [on, setOn] = useState(false), pode = !!state && semCla(state);
  useEffect(() => { if (pode && sessionStorage.getItem("kv-sortear-cla")) { sessionStorage.removeItem("kv-sortear-cla"); setOn(true); } }, [pode]);
  return on ? <KageClanRoleta novo onClose={() => setOn(false)} /> : null;
}

// convite em Meu Kage para quem já tinha conta
export function KageClanPanel() {
  const { state } = useGame();
  const [on, setOn] = useState(false), s = state!, k = kageDe(s);
  const vitrine = useMemo(() => s.clans.filter((c) => temSimbolo(c) && (!c.country || c.country === s.village.country)).sort(() => Math.random() - 0.5).slice(0, 5), []);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!k) return null;
  return <>
    {!k.clan_id && <div className="panel mb-4 flex flex-wrap items-center gap-3 border-amber-600 bg-gradient-to-r from-amber-950/60 to-red-950/50">
      <span className="flex -space-x-3">{vitrine.map((c) => <Crest key={c.id} clan={c} size={42} className="drop-shadow" />)}</span>
      <div className="min-w-0 flex-1 basis-52"><b className="flex items-center gap-1.5 text-amber-200"><Icon name="crown" size={15} />{k.name} ainda não tem clã</b><p className="text-xs text-stone-300">{k.clan_roll ? "Seus 3 clãs já foram sorteados. Falta escolher 1." : "Gire a roleta: saem 3 clãs do jogo todo e você escolhe 1."}</p></div>
      <button className="btn kv-seal-idle" onClick={() => setOn(true)}>{k.clan_roll ? "Escolher o clã" : "Girar a roleta"}</button></div>}
    {on && <KageClanRoleta onClose={() => setOn(false)} />}
  </>;
}
