"use client";
// O olho dos Uchiha: desenho de cada nível, etiqueta curta e o painel da ficha com o caminho até o Rinnegan.
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { ago, until, type Resident } from "@/lib/kv";
import { OLHOS, OLHO_EV, OLHO_GENES, OLHO_TREINO, evolui, olhoVivido, type Olho } from "@/lib/olho";
import { sfx } from "@/lib/sfx";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Bar } from "./ui";

const TOMOE = "M0 -5 A5 5 0 1 1 -4.4 2.2 Q-7.8 -2.2 -10 1.1 Q-7.8 -6.6 0 -5Z";
// Mangekyō: três desenhos próprios do jogo, um para cada técnica (Amaterasu, Tsukuyomi e Kamui)
const LAMINA = ["M0 0 C-9 -4 -8 -15 0 -20 C2 -14 7 -9 5 -2Z", "M0 -2 C-5 -9 -12 -10 -15 -17 C-6 -21 5 -19 8 -11 C5 -12 1 -9 0 -2Z", "M-4 0 L-7 -13 Q0 -23 11 -17 L3 -13 L4 0Z"];

/** Só a íris, para qualquer tamanho. */
export function Iris({ s, id = 0, size = 20, gira }: { s: number; id?: number; size?: number; gira?: boolean }) {
  const roda = gira ? "kv-olho-gira" : "", tomoe = s === 1 ? [0] : s === 2 ? [0, 180] : [0, 120, 240];
  return <svg data-olho={s} viewBox="-24 -24 48 48" width={size} height={size} className="shrink-0" aria-hidden>
    {s === 6 ? <><circle r="22" fill="#a78bfa" stroke="#1e1b4b" strokeWidth="2.5" /><g fill="none" stroke="#3b0764" strokeWidth="1.7">{[7, 11.5, 16].map((r) => <circle key={r} r={r} />)}</g><circle r="3" fill="#1e1b4b" /></>
      : s === 0 ? <><circle r="22" fill="#3f3a36" stroke="#0c0a09" strokeWidth="2.5" /><circle r="14" fill="none" stroke="#57534e" strokeWidth="1.5" /><circle r="7" fill="#0c0a09" /><circle cx="-6" cy="-7" r="2.6" fill="#a8a29e" /></>
        : <><circle r="22" fill={s >= 4 ? "#b91c1c" : "#dc2626"} stroke="#0c0a09" strokeWidth="2.5" />
          {s < 4 ? <><circle r="13" fill="none" stroke="#7f1d1d" strokeWidth="1.4" /><circle r="5" fill="#0c0a09" /><g className={roda}>{tomoe.map((a) => <path key={a} transform={`rotate(${a}) translate(0 -13)`} d={TOMOE} fill="#0c0a09" />)}</g></>
            : <g className={roda}>{[0, 120, 240].map((a) => <path key={a} transform={`rotate(${a})`} d={LAMINA[id % 3]} fill="#0c0a09" />)}{s === 5 && [60, 180, 300].map((a) => <path key={a} transform={`rotate(${a}) scale(.86)`} d={LAMINA[(id + 1) % 3]} fill="none" stroke="#0c0a09" strokeWidth="2.6" />)}<circle r="4.5" fill="#0c0a09" /><circle r="1.8" fill="#dc2626" /></g>}</>}
  </svg>;
}

/** O olho inteiro abrindo: usado na janela de evolução. */
export function OlhoAbre({ s, id, className = "" }: { s: number; id: number; className?: string }) {
  return <span className={`relative block ${className}`}><span className={`absolute inset-0 rounded-[50%] ${s === 6 ? "shadow-[0_0_38px_rgba(167,139,250,.6)]" : "shadow-[0_0_38px_rgba(239,68,68,.55)]"}`} />
    <span className="kv-olho-abre absolute inset-0 grid place-items-center overflow-hidden rounded-[50%] border-2 border-stone-950 bg-stone-100"><Iris s={s} id={id} size={92} gira /></span></span>;
}

export function OlhoTag({ o, id }: { o?: Olho | null; id?: number }) {
  if (!o || (o.s === 0 && o.b === 0)) return null;
  const n = OLHOS[o.s];
  return <span data-olho-tag={o.s} title={o.s ? n.nome : "Sangue Uchiha: o Sharingan ainda não despertou"} className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px]" style={{ background: `${n.cor}22`, color: n.cor }}><Iris s={o.s} id={id} size={13} />{n.curto}</span>;
}

type Info = { hospital: number; sage: boolean; ready: boolean; two: boolean; donors: { id: number; name: string; dead: boolean; rel: string }[]; cells: { id: number; name: string }[] };

function Cirurgia({ r, info, faz }: { r: Resident; info: Info; faz: (id: number, txt: string, ok: string) => void }) {
  const lista = r.olho!.s === 4 ? info.donors.map((d) => ({ id: d.id, l: `${d.name}, ${d.rel}${d.dead ? " (falecido)" : ""}`, q: `Transplantar os olhos de ${d.name} para ${r.name}? ${d.dead ? "" : `${d.name} fica sem o Sharingan para sempre. `}A recuperação leva 24 horas.`, ok: `${r.name} despertou o Mangekyō Eterno.` }))
    : info.cells.map((d) => ({ id: d.id, l: d.name, q: `Implantar células de ${d.name} em ${r.name}? A recuperação leva 24 horas.`, ok: `${r.name} recebeu as células Senju.` }));
  if (!lista.length) return <p className="text-[11px] text-amber-200/90">{r.olho!.s === 4 ? "Ninguém da família tem o Mangekyō ainda. Vale quem está vivo e quem já morreu." : "Ninguém na vila tem a Liberação de Madeira ainda."}</p>;
  return <div className="space-y-1.5">{info.hospital < 2 && <p className="text-[11px] text-amber-300">A cirurgia pede um Hospital de nível 2. O seu está no nível {info.hospital}.</p>}
    <div className="flex flex-wrap gap-1.5">{lista.map((d) => <button key={d.id} data-cirurgia={d.id} disabled={info.hospital < 2} className="btn-ghost btn-sm" onClick={() => { if (confirm(d.q)) faz(d.id, d.q, d.ok); }}><Icon name="hospital" size={14} />{d.l}</button>)}</div></div>;
}

/** Painel da ficha: se já despertou, em que nível está, o que falta e a história do olho. */
export function OlhoPainel({ r, meu, hist }: { r: Resident; meu: boolean; hist?: Olho | null }) {
  const { act } = useGame(), now = useNow(), o = r.olho, [info, setInfo] = useState<Info | null>(null), s = o?.s ?? 0, caro = meu && !!o && o.b !== 0 && (s === 4 || s === 5);
  useEffect(() => { setInfo(null); if (caro) rpc<Info>("kv_eye_info", { p_id: r.id }).then(setInfo).catch(() => {}); }, [caro, r.id, s, o?.c]);
  if (!o || (o.b === 0 && s === 0 && !hist?.h?.length)) return null;
  const n = OLHOS[s], v = olhoVivido(o), cresce = evolui(o), idade = r.age ?? 0, h = [...(hist?.h ?? [])].reverse(), pronto = o.c ? new Date(new Date(o.c).getTime() + 5 * 86400000).toISOString() : null;
  const faz = async (id: number, _q: string, ok: string) => { const x = await act("kv_eye_surgery", { p_id: r.id, p_donor: id }, ok); if (x !== null) sfx.reveal(true); };
  return (
    <section data-olho-painel={s} className="mt-3 rounded-lg border bg-gradient-to-br from-red-950/40 to-stone-950 p-3" style={{ borderColor: `${n.cor}66` }}>
      <div className="flex items-center gap-3"><Iris s={s} id={r.id} size={54} gira={s > 0} />
        <div className="min-w-0 flex-1 leading-tight"><b className="block" style={{ color: n.cor }}>{o.b === 0 && s === 0 ? "Doou os olhos" : n.nome}</b>
          <span className="text-xs text-stone-400">{o.b === 0 ? (s ? "Olho do personagem no anime: já está no nível dele." : "Não pode mais despertar o Sharingan.") : s === 0 ? "Ainda não despertou. Dorme no sangue Uchiha." : <>Treino e ganhos <b className="text-emerald-300">+{OLHO_EV[s]}%</b> daqui em diante</>}</span></div></div>
      {cresce && <div className="mt-2 flex gap-1" aria-label={`Nível ${s} de 6`}>{OLHOS.slice(1).map((x, i) => <span key={x.nome} title={x.nome} className={`grid flex-1 place-items-center rounded-md border py-1 ${i + 1 <= s ? "border-red-800 bg-red-950/60" : "border-stone-800 bg-stone-950 opacity-40 grayscale"}`}><Iris s={i + 1} id={r.id} size={20} /></span>)}</div>}
      {cresce && <div className="mt-3 space-y-2 text-xs text-stone-300">
        {v !== null && <div><div className="mb-1 flex justify-between"><span className="text-stone-400">{s < 3 ? "O que já viveu" : "Peso do que já viveu"}</span><b className="tabular-nums">{v}%</b></div><Bar value={v} color={n.cor} /></div>}
        <p>{s < 3 ? <>Próximo: <b>{OLHOS[s + 1].nome}</b>. Missões, exames, guerras, ferimentos, casamento, filhos e festivais enchem a barra, e cada um deles já pode {s === 0 ? "despertar" : "evoluir"} o olho. Em 100%, vem com certeza no próximo acontecimento.{idade < 6 ? " Começa a contar aos 6 anos." : ""}</>
          : s === 3 ? <>Próximo: <b>Mangekyō Sharingan</b>. Ele vem da dor de perder alguém: família, marido ou esposa, ou alguém da equipe. No resto da vida a chance é bem pequena, mas cresce com a barra.{idade < 12 ? " Só a partir dos 12 anos." : ""}</>
            : s === 4 ? <>Próximo: <b>Mangekyō Sharingan Eterno</b>. Precisa receber os olhos de pai, mãe, filho ou irmão que também tenha o Mangekyō.</>
              : info?.ready ? <>Próximo: <b>Rinnegan</b>. As duas linhagens já estão no corpo. Falta chegar à beira da morte: cada ferimento em combate tem 12% de chance, e depois dos 60 anos ele também pode vir sozinho.</>
                : pronto ? <>Próximo: <b>Rinnegan</b>. O corpo ainda se acostuma com as células Senju: pronto em <b>{until(pronto, now)}</b>.</>
                  : <>Próximo: <b>Rinnegan</b>. Precisa juntar as linhagens Uchiha e Senju: implante as células de alguém da vila com a Liberação de Madeira.</>}</p>
        {caro && info && (s === 4 || !pronto && !info.ready) && <Cirurgia r={r} info={info} faz={faz} />}
        <p className="text-[11px] text-stone-500">No próximo nível: +{OLHO_TREINO[s + 1]} em cada atributo e no HP, +{OLHO_GENES[s + 1]} pontos de genes{s + 1 >= 4 ? " e técnicas novas" : ""}.</p></div>}
      {h.length > 0 && <details className="mt-2 text-xs"><summary className="cursor-pointer text-stone-400">História do olho</summary><ul className="mt-1 space-y-1">{h.map((x, i) => <li key={i} className="flex items-start gap-2"><Iris s={x.s} id={r.id} size={15} /><span><b>{OLHOS[x.s].nome}</b> <span className="text-stone-400">{x.w} · {ago(x.at, now)}</span></span></li>)}</ul></details>}
    </section>);
}
