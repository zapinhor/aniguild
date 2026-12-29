"use client";
// O poder dos clãs criados: o desenho do olho ou da marca, o manto, a etiqueta, a abertura e o painel da ficha.
import { TextoClas } from "./NomeCla";
import { useId } from "react";
import { FORMAS, MANTO_NOME, NIVEL, RITUAL_RYO, TIPOS, barra, clanDoPoder, ritualTrava, temManto, temSilhueta, tracoDe, type Desenho, type Dote, type Poder, type Tipo } from "@/lib/dote";
import { ago, fmt, type Clan, type Resident } from "@/lib/kv";
import { logoStore } from "@/lib/logos";
import { ARMAS, MANTOS } from "@/lib/mantos";
import { sfx } from "@/lib/sfx";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { Bar } from "./ui";
import { Aura, FX_COR, Tira, useGif } from "./Cosmeticos";

/* ---------- o desenho ---------- */
// cada peça aponta para cima, do centro para a borda; o desenho gira as cópias em volta
const PECA: Record<string, string> = {
  tomoe: "M0 -18 A5 5 0 1 1 -4.400 -10.800 Q-7.800 -15.200 -10 -11.900 Q-7.800 -19.600 0 -18Z", petala: "M0 -4 C-6.500 -8 -6.500 -15 0 -20.500 C6.500 -15 6.500 -8 0 -4Z", lamina: "M0 0 C-9 -4 -8 -15 0 -20.500 C2 -14 7 -9 5 -2Z",
  estrela: "M0 -20.500 L2 -15 L7.500 -13 L2 -11 L0 -5.500 L-2 -11 L-7.500 -13 L-2 -15Z", lua: "M-6 -18 A7 7 0 1 0 6 -18 A6.400 5.600 0 0 1 -6 -18Z", raio: "M2.500 -20.500 L-4.500 -11 H-0.500 L-3 -3.500 L5.500 -13.500 H1.200Z",
  cruz: "M-1.700 -20 H1.700 V-14.700 H6.500 V-11.300 H1.700 V-5 H-1.700 V-11.300 H-6.500 V-14.700 H-1.700Z", espiral: "M0 0 C-12 -2 -16 -13 -4 -20 C-9 -13 -6 -6 4 -4Z", gota: "M0 -20.500 C4 -15 5.300 -12 5.300 -9.500 A5.300 5.300 0 0 1 -5.300 -9.500 C-5.300 -12 -4 -15 0 -20.500Z",
  floco: "M-1.100 -3 V-20.500 H1.100 V-3Z M1.100 -9.500 L6 -14.500 L7.400 -13 L1.100 -6.600Z M-1.100 -9.500 L-6 -14.500 L-7.400 -13 L-1.100 -6.600Z", foice: "M-2 -3 C-13 -8 -10 -21 4 -20 C-4 -16 -5 -9 2 -4Z",
  chama: "M0 -20.500 C2 -15 7 -13 6.300 -8 C5.700 -4.500 2.500 -3 0 -3 C-2.500 -3 -5.700 -4.500 -6.300 -8 C-6.300 -11 -3.300 -12 -3.300 -15 C-1.700 -14 -1.200 -13 -0.700 -12 C0.800 -14 0.800 -17 0 -20.500Z",
  olho: "M-7.500 -13 Q0 -20 7.500 -13 Q0 -6 -7.500 -13Z M2.200 -13 A2.200 2.200 0 1 0 -2.200 -13 A2.200 2.200 0 1 0 2.200 -13Z", garra: "M-4.500 -3 C-6 -11 -3 -17 3 -20.500 C1.200 -14 2 -8 4.500 -3Z", losango: "M0 -20.500 L5.500 -12.200 L0 -4 L-5.500 -12.200Z",
  asa: "M0 -4 C-3 -12 3 -19 14 -17 C10 -14.500 9 -12 9 -9.500 C6 -9.500 4 -7 0 -4Z",
};
const centro = (p: string, c: string) => p === "redonda" ? <circle r="5" fill={c} /> : p === "fenda" ? <ellipse rx="2.300" ry="9.500" fill={c} /> : p === "anel" ? <><circle r="5.500" fill="none" stroke={c} strokeWidth="2" /><circle r="1.600" fill={c} /></>
  : p === "estrela" ? <path d="M0 -7 L1.700 -2.300 L6.700 -2.200 L2.700 0.900 L4.100 5.700 L0 2.800 L-4.100 5.700 L-2.700 0.900 L-6.700 -2.200 L-1.700 -2.300Z" fill={c} /> : p === "cruz" ? <path d="M-1.600 -7 H1.600 V-1.600 H7 V1.600 H1.600 V7 H-1.600 V1.600 H-7 V-1.600 H-1.600Z" fill={c} />
    : p === "ponto" ? <circle r="2.200" fill={c} /> : p === "tripla" ? <>{[0, 120, 240].map((a) => <circle key={a} r="2.200" cx="0" cy="-3.600" transform={`rotate(${a})`} fill={c} />)}</> : null;
const volta = (n: number) => Array.from({ length: Math.min(8, Math.max(1, n)) }, (_, i) => (360 / Math.min(8, Math.max(1, n))) * i);

/** Olho (íris) ou marca (selo do clã), em qualquer tamanho. */
export function Padrao({ e, t = "olho", size = 20, gira, apagado, className = "" }: { e: Desenho; t?: Tipo; size?: number; gira?: boolean; apagado?: boolean; className?: string }) {
  const id = useId().replace(/:/g, ""), olho = t === "olho", roda = gira ? "kv-olho-gira" : "", n2 = e.n2 ?? e.n;
  return <svg data-padrao={t} viewBox="-24 -24 48 48" width={size} height={size} className={`shrink-0 ${apagado ? "opacity-50 grayscale" : ""} ${className}`} aria-hidden>
    <radialGradient id={id}><stop offset="0" stopColor={e.b} stopOpacity=".55" /><stop offset=".55" stopColor={e.b} stopOpacity=".08" /><stop offset="1" stopColor="#000" stopOpacity=".45" /></radialGradient>
    {olho ? <><circle r="22" fill={e.i} /><circle r="22" fill={`url(#${id})`} stroke="#0c0a09" strokeWidth="2.500" /></>
      : <>{[0, 45].map((a) => <rect key={a} x="-16.500" y="-16.500" width="33" height="33" rx="2.500" transform={`rotate(${a})`} fill={e.i} stroke="#0c0a09" strokeWidth="2.400" />)}<circle r="17.500" fill={e.i} /><circle r="21.500" fill={`url(#${id})`} /><circle r="19.500" fill="none" stroke={e.b} strokeOpacity=".7" strokeWidth=".9" strokeDasharray="2.500 1.800" /></>}
    <g transform={olho ? undefined : "scale(.86)"}>
      {Array.from({ length: Math.min(4, e.r) }, (_, i) => <circle key={i} r={20 - i * 3.800} fill="none" stroke={e.a} strokeOpacity=".5" strokeWidth="1.100" />)}
      {e.s2 && PECA[e.s2] && <g className={roda} style={gira ? { animationDirection: "reverse", animationDuration: "16s" } : undefined}>{volta(n2).map((a) => <path key={a} transform={`rotate(${a + 180 / n2}) scale(.94)`} d={PECA[e.s2!]} fill={e.b} fillOpacity=".85" fillRule="evenodd" />)}</g>}
      <g className={roda}>{volta(e.n).map((a) => <path key={a} transform={`rotate(${a})`} d={e.s === "nada" ? "" : PECA[e.s] ?? PECA.tomoe} fill={e.a} fillRule="evenodd" />)}</g>
      {centro(e.p, e.a)}</g>
  </svg>;
}

const useImagem = logoStore("kv_clan_poderes");
/** O desenho do poder do clã: a imagem enviada ou o desenho montado. */
export function PoderArte({ clan, size = 20, gira, apagado }: { clan: Clan; size?: number; gira?: boolean; apagado?: boolean }) {
  const p = clan.poder, img = useImagem(clan.id, p?.ea), gif = useGif(clan.fx?.kg), k = clan.fx?.k;
  if (!p) return null;
  const arte = gif ? <Tira g={gif} className={`shrink-0 rounded-full ${apagado ? "opacity-50 grayscale" : ""}`} style={{ width: size, height: size }} /> : img ? <img data-padrao="imagem" src={img} alt="" width={size} height={size} className={`shrink-0 rounded-full object-cover ${apagado ? "opacity-50 grayscale" : ""}`} style={{ width: size, height: size, boxShadow: size > 30 ? `0 0 0 2px #0c0a09, 0 0 ${size / 5}px ${p.cor}88` : undefined }} /> : <Padrao e={p.e} t={p.t} size={size} gira={gira} apagado={apagado} />;
  return k && !apagado ? <span data-kekkei-efeito={k} className="relative isolate inline-block shrink-0" style={{ width: size, height: size, filter: size < 30 ? `drop-shadow(0 0 2px ${FX_COR[k]})` : undefined }}>{size >= 30 && <span className="absolute inset-0 -z-10"><Aura k={k} folga={0.3} /></span>}{arte}</span> : arte;
}

/** O manto ou a transformação: silhueta de energia, com a pessoa na frente quando houver. */
export function MantoArte({ m, cor, className = "", vivo }: { m: string; cor: string; className?: string; vivo?: boolean }) {
  const id = useId().replace(/:/g, ""), t = MANTOS[m] ?? MANTOS.guardiao;
  const lado = (s: 1 | -1) => <g transform={`scale(${s} 1)`}>{t.filter((x) => s === 1 || !x.so).map((x, i) => <path key={i} d={x.d} fill={x.n === 2 ? "#fff" : cor} fillOpacity={x.n === 0 ? 0.3 : x.n === 1 ? 0.5 : 0.75} stroke={x.n === 2 ? cor : "#fff"} strokeOpacity={x.n === 2 ? 0.9 : 0.45} strokeWidth="1.600" strokeLinejoin="round" />)}</g>;
  return <svg data-manto={m} viewBox="-180 -290 360 300" className={className} aria-hidden>
    <radialGradient id={id} cx=".5" cy=".55" r=".55"><stop offset="0" stopColor={cor} stopOpacity=".55" /><stop offset="1" stopColor={cor} stopOpacity="0" /></radialGradient>
    <ellipse cx="0" cy="-125" rx="175" ry="150" fill={`url(#${id})`} /><g className={vivo ? "kv-manto" : ""}>{lado(-1)}{lado(1)}</g></svg>;
}
export const ArmaArte = ({ a, cor, className = "" }: { a: string; cor: string; className?: string }) => <svg data-arma={a} viewBox="-60 -95 225 190" className={className} aria-hidden><g transform="rotate(-24 50 0)"><path d={ARMAS[a] ?? ARMAS.espada} fill={cor} fillOpacity=".35" stroke={cor} strokeWidth="9" strokeOpacity=".3" strokeLinejoin="round" /><path d={ARMAS[a] ?? ARMAS.espada} fill={cor} stroke="#fff" strokeWidth="1.800" strokeLinejoin="round" fillRule="evenodd" /></g></svg>;

/* ---------- etiqueta e abertura ---------- */
/** Etiqueta curta: o desenho e o nível de quem carrega o sangue. */
export function DoteTag({ d }: { d?: Dote | null }) {
  const { state } = useGame(), c = clanDoPoder(state, d); if (!d || !c) return null;
  const nome = c.kekkei ?? c.name, cor = d.s ? c.poder!.cor : "#a8a29e";
  return <span data-dote-tag={d.s} title={`${nome}: ${NIVEL[d.s].toLowerCase()}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px]" style={{ background: `${cor}22`, color: d.s ? claro(cor) : cor }}><PoderArte clan={c} size={14} apagado={!d.s} />{["Poder dormindo", "Poder desperto", "Forma plena"][d.s]}</span>;
}
// cor escolhida pelo jogador pode ser escura demais para virar texto no fundo preto
export const claro = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), l = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255; if (!(l < 0.55)) return h; const k = (0.62 - l) / (1 - l); return "#" + v.map((x) => Math.round(x + (255 - x) * k).toString(16).padStart(2, "0")).join(""); };

/** O poder se abrindo: usado na janela de evolução. */
export function DoteAbre({ clan, s, className = "", children }: { clan: Clan; s: number; className?: string; children?: React.ReactNode }) {
  const p = clan.poder!, sil = s >= 2 && temSilhueta(p.t, p.tr) && p.m;
  if (sil) return <span data-dote-abre="manto" className={`relative block ${className}`}><MantoArte m={sil} cor={p.mc} vivo className="kv-manto-sobe h-full w-full" />{children && <span className="absolute bottom-0 left-1/2 -translate-x-1/2">{children}</span>}<span className="kv-pop absolute left-0 top-0"><PoderArte clan={clan} size={48} gira /></span></span>;
  if (p.t === "olho") return <span data-dote-abre="olho" className={`relative mx-auto block aspect-[2/1] h-full ${className}`}><span className="absolute inset-0 rounded-[50%]" style={{ boxShadow: `0 0 38px ${p.cor}` }} /><span className="kv-olho-abre absolute inset-0 grid place-items-center overflow-hidden rounded-[50%] border-2 border-stone-950 bg-stone-100"><PoderArte clan={clan} size={94} gira /></span></span>;
  return <span data-dote-abre="marca" className={`relative grid place-items-center ${className}`}><span className="absolute h-28 w-28 rounded-full blur-2xl" style={{ background: p.cor, opacity: 0.5 }} />{p.t === "arma" ? <span className="kv-pop relative flex items-center gap-2"><PoderArte clan={clan} size={84} gira /><ArmaArte a={p.v} cor={p.cor} className="h-24 w-28" /></span> : <span className="kv-pop relative"><PoderArte clan={clan} size={112} gira /></span>}</span>;
}

/** O olho do clã aberto, para as lutas: dōjutsu dentro do olho, os outros poderes só com a marca. */
export function OlhoDoCla({ clan, className = "" }: { clan: Clan | null; className?: string }) {
  const { state } = useGame(), c = clan?.poder ? clan : state?.clans.find((x) => x.id === clan?.id && x.poder); if (!c?.poder) return null;
  if (c.poder.t !== "olho") return <span className={`grid place-items-center ${className}`}><PoderArte clan={c} size={72} gira /></span>;
  return <span data-olho-cla className={`relative block aspect-[2/1] overflow-hidden rounded-[50%] border-2 border-stone-950 bg-stone-100 ${className}`} style={{ boxShadow: `0 0 18px ${c.poder.cor}` }}><span className="absolute inset-0 grid place-items-center"><PoderArte clan={c} size={56} gira /></span></span>;
}

/* ---------- o que o poder dá ---------- */
const sinal = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
export function Tracos({ p, metade }: { p: Poder; metade?: boolean }) {
  const l = p.tr.map(tracoDe).filter((x) => !!x).sort((a, b) => a!.pt - b!.pt);
  return <><ul data-tracos className="grid gap-1 sm:grid-cols-2">{l.map((x) => <li key={x!.id} className={`rounded-lg border px-2 py-1 text-xs ${x!.pt < 0 ? "border-emerald-900 bg-emerald-950/40" : "border-red-900 bg-red-950/40"}`}><b className={x!.pt < 0 ? "text-emerald-300" : "text-red-300"}>{x!.nome}</b> <span className="text-stone-300">{x!.desc}</span></li>)}{!l.length && <li className="text-xs text-stone-500">Sem traços: só a força básica do poder.</li>}</ul>
    {metade && l.length > 0 && <p className="mt-1 text-[11px] text-stone-500">Ao despertar, os traços valem pela metade. Na forma plena, valem inteiros.</p>}</>;
}

/** Painel da ficha: em que nível está, como desperta, o que já dá e as técnicas. */
export function DotePainel({ r, meu }: { r: Resident; meu: boolean }) {
  const { state, act } = useGame(), now = useNow(), d = r.dote, c = clanDoPoder(state, d); if (!d || !c) return null;
  const p = c.poder!, nome = c.kekkei ?? c.name, b = barra(d, p), cor = claro(p.cor), trava = meu && d.s === 0 && p.f === "ritual" ? ritualTrava(r, state!, now) : null;
  const ganha = [[d.p, "de poder"], [d.h, "de HP"], [d.t, "de treino"], [d.r, "de descanso"]].filter(([n]) => !!n) as [number, string][];
  const ritual = async () => { if (!confirm(`Fazer o ritual do clã com ${r.name}? Custa ${fmt(RITUAL_RYO)} ryō e pede 12 horas de descanso.`)) return; if (await act("kv_dote_ritual", { p_id: r.id }, `${r.name} despertou seu poder.`) !== null) sfx.reveal(true); };
  return (
    <section data-dote-painel={d.s} className="mt-3 rounded-lg border p-3" style={{ borderColor: `${p.cor}66`, background: `linear-gradient(135deg, ${p.cor}22, #0c0a09 65%)` }}>
      <div className="flex items-center gap-3"><PoderArte clan={c} size={56} gira={d.s > 0} apagado={!d.s} />
        <div className="min-w-0 flex-1 leading-tight"><b className="block" style={{ color: cor }}>{nome}</b><span className="text-xs text-stone-400"><TextoClas t={`Clã ${c.name} · ${TIPOS[p.t].nome} · `} /><b className="text-stone-200">{NIVEL[d.s]}</b></span>
          {ganha.length > 0 && <span className="mt-0.5 block text-xs text-stone-300">{ganha.map(([n, l], i) => <span key={l}>{i > 0 && " · "}<b className={(l === "de descanso" ? n < 0 : n > 0) ? "text-emerald-300" : "text-red-300"}>{sinal(n)}%</b> {l}</span>)}</span>}</div>
        {d.s === 2 && temSilhueta(p.t, p.tr) && p.m && <MantoArte m={p.m} cor={p.mc} className="h-16 w-20" />}{p.t === "arma" && d.s > 0 && <ArmaArte a={p.v} cor={p.cor} className="h-14 w-16" />}</div>
      {p.d && <p className="mt-2 text-xs italic text-stone-300" translate="no">“{p.d}”</p>}
      <div className="mt-2 space-y-2 text-xs text-stone-300">
        {b !== null && <div><div className="mb-1 flex justify-between"><span className="text-stone-400">{d.s ? "Domínio até a forma plena" : "Até despertar"}</span><b className="tabular-nums">{b}%</b></div><Bar value={b} color={p.cor} /></div>}
        <p>{d.s === 0 ? FORMAS[p.f].falta : d.s === 1 ? "Missões, exames, guerras, ferimentos e grandes momentos da vida enchem o domínio." : "Chegou ao máximo do poder do clã."}{d.s < 2 && (r.age ?? 0) < 6 ? " Começa a contar aos 6 anos." : ""}{d.s === 0 ? " Enquanto dorme, a força do sangue continua a mesma de sempre." : ""}</p>
        {meu && d.s === 0 && p.f === "ritual" && <div className="flex flex-wrap items-center gap-2"><button data-ritual className="btn btn-sm" disabled={!!trava} onClick={ritual}><Icon name="sabio" size={14} />Fazer o ritual ({fmt(RITUAL_RYO)} ryō)</button>{trava && <span className="text-amber-200/90">{trava}</span>}</div>}
        <p>Técnicas: <b className={d.s >= 1 ? "" : "text-stone-500"} style={d.s >= 1 ? { color: cor } : undefined}>{p.g1}</b> <span className="text-stone-500">ao despertar</span> · <b className={d.s === 2 ? "" : "text-stone-500"} style={d.s === 2 ? { color: cor } : undefined}>{p.g2}</b> <span className="text-stone-500">na forma plena{temManto(p.t, p.tr) && p.m ? `, com o manto ${MANTO_NOME[p.m].toLowerCase()}` : ""}</span></p>
        <details><summary className="cursor-pointer text-stone-400">Benefícios e malefícios</summary><div className="mt-1.5"><Tracos p={p} metade /></div></details>
        {d.s > 0 && d.at && d.w && <p className="text-[11px] text-stone-500">{d.s === 2 ? "Forma plena" : "Despertou"} {d.w} · {ago(d.at, now)}</p>}
      </div>
    </section>);
}
