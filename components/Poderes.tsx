"use client";
// Selo Byakugou e Oito Portões: desenhos, etiquetas curtas e os painéis da ficha, com o caminho e o que falta.
import Link from "next/link";
import { until, type Resident } from "@/lib/kv";
import { PORTOES, SELO_CONTROLE, SELO_COR, controle, corpo, oitavoTrava, portaoDias, portaoGanho, portaoPede, portaoTrava, portaoVagas, portoes, seloCheio, seloDias, seloEnche, treinandoPortao } from "@/lib/poderes";
import { inDays } from "@/lib/kv";
import { sfx } from "@/lib/sfx";
import { useGame, useNow } from "./Game";
import { DoteTag } from "./Dote";
import { Icon } from "./Icon";
import { Bar } from "./ui";

/** O losango da testa: enche de baixo para cima com o chakra guardado. */
export function SeloArte({ c, size = 20, id = "s" }: { c: number; size?: number; id?: string }) {
  const cheio = c >= 100, y = 22 - (Math.min(100, Math.max(0, c)) / 100) * 44, corte = `selo-${id}-${size}`;
  return <svg data-selo={Math.floor(c)} viewBox="-24 -24 48 48" width={size} height={size} className="shrink-0" aria-hidden>
    <clipPath id={corte}><rect x="-24" y={y} width="48" height="48" /></clipPath>
    {cheio && <path d="M0 -23 L19 0 L0 23 L-19 0Z" fill={SELO_COR} opacity=".22" />}
    <path d="M0 -20 L15 0 L0 20 L-15 0Z" fill="#2e1065" stroke="#a78bfa" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M0 -20 L15 0 L0 20 L-15 0Z" fill={cheio ? "#c084fc" : "#7e22ce"} clipPath={`url(#${corte})`} />
    {cheio && <path d="M0 -11 L8 0 L0 11 L-8 0Z" fill="#f3e8ff" />}
  </svg>;
}

/** Portão de madeira com a letra dele: fechado, em treino ou aberto com luz. */
export function PortaoArte({ g, aberto, size = 30 }: { g: number; aberto: boolean; size?: number }) {
  const p = PORTOES[g - 1];
  return <svg data-portao={g} viewBox="0 0 40 40" width={size} height={size} className="shrink-0" aria-hidden>
    {aberto ? <><rect x="8" y="12" width="24" height="26" fill={p.cor} /><path d="M8 12 L2 16 V38 H8Z M32 12 L38 16 V38 H32Z" fill="#57341b" stroke="#1c0f07" strokeWidth="1.2" /></> : <><rect x="8" y="12" width="24" height="26" fill="#3a2413" /><path d="M20 12 V38" stroke="#1c0f07" strokeWidth="1.6" /><circle cx="17.500" cy="29" r="1.300" fill="#a16207" /><circle cx="22.500" cy="29" r="1.300" fill="#a16207" /></>}
    <path d="M1 7 Q20 2 39 7 L37 11 H3Z" fill={aberto ? "#b91c1c" : "#57534e"} stroke="#1c0f07" strokeWidth="1.2" /><path d="M5 11 V38 M35 11 V38" stroke={aberto ? "#b91c1c" : "#57534e"} strokeWidth="3.4" />
    <text x="20" y="29" textAnchor="middle" fontSize="15" fontWeight="900" fontFamily="serif" fill={aberto ? "#1c0f07" : "#a8a29e"}>{p.k}</text></svg>;
}

type P = { selo?: Resident["selo"]; portao?: Resident["portao"]; dote?: Resident["dote"]; id?: number };
/** Etiquetas curtas de quem já tem um dos poderes. */
export function PoderTag({ r }: { r: P }) {
  const g = portoes(r), cheio = seloCheio(r), n = r.selo?.n ?? 0;
  return <><DoteTag d={r.dote} />{n > 0 && <span data-selo-tag title={cheio ? "Selo Byakugou cheio: salva a vida uma vez" : `Selo Byakugou guardando chakra: ${Math.floor(r.selo!.c)}%`} className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px]" style={{ background: "#a855f722", color: SELO_COR }}><SeloArte c={r.selo!.c} size={13} id={`t${r.id ?? 0}`} />Byakugou{cheio ? "" : ` ${Math.floor(r.selo!.c)}%`}</span>}
    {g > 0 && <span data-portao-tag={g} title={PORTOES[g - 1].nome} className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] ${g === 8 ? "kv-pulse font-bold" : ""}`} style={{ background: `${PORTOES[g - 1].cor}22`, color: PORTOES[g - 1].cor }}><b className="font-serif">{PORTOES[g - 1].k}</b>{g === 8 ? "8º portão" : g === 1 ? "1 portão" : `${g} portões`}</span>}</>;
}

/** O selo se formando: usado na janela de evolução. */
export function SeloAbre({ className = "" }: { className?: string }) {
  return <svg data-selo-abre viewBox="-100 -60 200 120" className={className} aria-hidden>
    <g className="kv-marcas" fill="none" stroke="#a855f7" strokeWidth="5" strokeLinecap="round">{[1, -1].map((s) => <g key={s} transform={`scale(${s} 1)`}><path d="M20 -6 Q44 -10 56 -30 Q70 -34 88 -30" /><path d="M20 6 Q46 8 58 28 Q74 34 88 28" /><path d="M24 0 H70" /></g>)}</g>
    <g className="kv-pop"><path d="M0 -46 L34 0 L0 46 L-34 0Z" fill={SELO_COR} opacity=".25" /><path d="M0 -36 L26 0 L0 36 L-26 0Z" fill="#7e22ce" stroke={SELO_COR} strokeWidth="3.5" strokeLinejoin="round" /><path d="M0 -18 L13 0 L0 18 L-13 0Z" fill="#f3e8ff" /></g></svg>;
}
/** As duas folhas do portão abrindo: usado na janela de evolução. */
export function PortaoAbre({ g, className = "" }: { g: number; className?: string }) {
  const p = PORTOES[g - 1];
  return <svg data-portao-abre={g} viewBox="0 0 200 130" className={className} aria-hidden>
    <radialGradient id={`luz-${g}`}><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor={p.cor} /><stop offset="1" stopColor={p.cor} stopOpacity="0" /></radialGradient>
    <ellipse cx="100" cy="78" rx="98" ry="64" fill={`url(#luz-${g})`} opacity=".55" />
    <rect x="46" y="32" width="108" height="96" fill={p.cor} /><circle cx="100" cy="82" r="58" fill={`url(#luz-${g})`} opacity=".9" />
    <text x="100" y="102" textAnchor="middle" fontSize="58" fontWeight="900" fontFamily="serif" fill={g === 8 ? "#450a0a" : "#1c1917"}>{p.k}</text>
    <g className="kv-folha-e"><rect x="46" y="32" width="54" height="96" fill="#57341b" stroke="#1c0f07" strokeWidth="2" /><path d="M58 40 V122 M72 40 V122 M86 40 V122" stroke="#3a2413" strokeWidth="2" /><circle cx="92" cy="84" r="4" fill="#d6a75c" /></g>
    <g className="kv-folha-d"><rect x="100" y="32" width="54" height="96" fill="#57341b" stroke="#1c0f07" strokeWidth="2" /><path d="M114 40 V122 M128 40 V122 M142 40 V122" stroke="#3a2413" strokeWidth="2" /><circle cx="108" cy="84" r="4" fill="#d6a75c" /></g>
    <path d="M20 16 Q100 0 180 16 L174 30 H26Z" fill="#b91c1c" stroke="#1c0f07" strokeWidth="2.5" /><path d="M40 30 V128 M160 30 V128" stroke="#b91c1c" strokeWidth="11" /></svg>;
}

const Falta = ({ l, v, de }: { l: string; v: number; de: number }) => <div><div className="mb-1 flex justify-between"><span className="text-stone-400">{l}</span><b className={`shrink-0 whitespace-nowrap pl-2 tabular-nums ${v >= de ? "text-emerald-300" : "text-amber-200"}`}>{Math.floor(v)} de {de}</b></div><Bar value={Math.min(v, de)} max={de} color={v >= de ? "#34d399" : "#f59e0b"} /></div>;

/** Painel do selo na ficha: quanto chakra já guardou, o que falta e o que ele dá. */
export function SeloPainel({ r, meu }: { r: Resident; meu: boolean }) {
  const now = useNow(), o = r.selo, c = o?.c ?? 0, n = o?.n ?? 0, cheio = seloCheio(r), enche = meu && seloEnche(r, now), ctl = controle(r);
  if (!meu && !n) return null;
  return (
    <section data-selo-painel={Math.floor(c)} className="mt-3 rounded-lg border bg-gradient-to-br from-purple-950/40 to-stone-950 p-3" style={{ borderColor: `${SELO_COR}55` }}>
      <div className="flex items-center gap-3"><span className={cheio ? "drop-shadow-[0_0_10px_rgba(192,132,252,.7)]" : ""}><SeloArte c={c} size={50} id={`p${r.id}`} /></span>
        <div className="min-w-0 flex-1 leading-tight"><b className="block" style={{ color: SELO_COR }}>Selo Byakugou</b>
          <span className="text-xs text-stone-400">{cheio ? "Cheio: na hora da morte, ele se abre e salva a vida." : n > 0 ? "Guardando chakra de novo, no dobro do ritmo, em qualquer lugar." : enche ? "Guardando chakra na testa durante o plantão." : c > 0 ? "Parado: só guarda chakra de plantão no hospital, sem ferimento." : "Ainda não começou."}</span></div>
        <b className="text-lg tabular-nums" style={{ color: SELO_COR }}>{Math.floor(c)}%</b></div>
      <div className="mt-2.5 space-y-2 text-xs text-stone-300">
        <Bar value={c} color="#a855f7" />
        {!cheio && enche && <p>Cheio em <b>{inDays(seloDias(r))}</b>. Patente mais alta e mais controle de chakra enchem mais rápido.</p>}
        {meu && n === 0 && !cheio && <><Falta l="Controle de chakra (média de inteligência e chakra)" v={ctl} de={SELO_CONTROLE} />
          {!enche && <p>{ctl < SELO_CONTROLE ? "Treine até o controle chegar lá." : r.medic ? "Precisa estar sem ferimento." : <>Já tem controle. Falta entrar no plantão do <Link href="/hospital/" className="underline">hospital</Link> como ninja médico.</>}</p>}</>}
        <p className="text-[11px] text-stone-500">{n > 0 ? "Cheio, dá +15% de HP, +8% de poder, cura em dobro no hospital e o jutsu Cem Curas. Depois de salvar a vida, esvazia e volta a encher." : "Ao formar: chakra, inteligência e genes maiores, +15% de HP, +8% de poder, cura em dobro no hospital, o jutsu Cem Curas e a vida salva uma vez a cada carga."}</p></div>
    </section>);
}

/** Painel dos portões na ficha: os 8 marcadores, a barra do próximo e o botão de treinar. */
export function PortoesPainel({ r, meu }: { r: Resident; meu: boolean }) {
  const { state, act } = useGame(), now = useNow(), s = state!, g = r.portao?.g ?? 0, oito = !!r.portao?.m, clan = s.clans.find((c) => c.id === r.clan_id) ?? null;
  if (!meu && !g) return null;
  const on = meu && !!r.portao?.on, prox = PORTOES[g], trava = meu && g < 7 ? portaoTrava(r) : null, vagas = portaoVagas(s), usadas = treinandoPortao(s).length, pede = g < 7 ? portaoPede(g + 1, r.clan_id) : 0, oitavo = meu && g >= 7 && !oito ? oitavoTrava(r, s, now) : null, gn = g < 7 ? portaoGanho(clan, r) : null;
  const treina = (p_on: boolean) => act("kv_gate_set", { p_id: r.id, p_on }, p_on ? `${r.name} começou a treinar o ${g + 1}º portão.` : `${r.name} parou o treino dos portões.`).then((x) => { if (x !== null && p_on) sfx.reveal(false); });
  const abre8 = async () => {
    if (!confirm(`Abrir o Portão da Morte de ${r.name}? O poder triplica por 3 horas e depois ${r.name} morre. Nada salva: nem o Selo Byakugou.`)) return;
    if (!confirm(`Última pergunta: ${r.name} vai morrer daqui a 3 horas. Abrir mesmo assim?`)) return;
    if (await act("kv_gate_eighth", { p_id: r.id }, `${r.name} abriu o Portão da Morte.`) !== null) sfx.reveal(true);
  };
  return (
    <section data-portoes-painel={oito ? 8 : g} className="mt-3 rounded-lg border bg-gradient-to-br from-emerald-950/30 to-stone-950 p-3" style={{ borderColor: oito ? "#ef4444" : g ? `${PORTOES[g - 1].cor}66` : "#44403c" }}>
      <div className="flex items-center justify-between gap-2"><b style={{ color: oito ? "#fca5a5" : g ? PORTOES[g - 1].cor : "#d6d3d1" }}>Oito Portões</b><span className="text-xs text-stone-400">{oito ? <b className="kv-pulse text-red-300">vive mais {until(r.portao!.m!, now)}</b> : g ? <>{PORTOES[g - 1].nome} · <b className="text-emerald-300">+{g * 5}% de poder</b></> : "nenhum aberto"}</span></div>
      <div className="mt-2 grid grid-cols-8 gap-1" aria-label={`${oito ? 8 : g} de 8 portões abertos`}>{PORTOES.map((p, i) => { const ab = oito || i < g; return <span key={p.nome} title={`${p.nome}, ${p.lugar}`} className={`grid place-items-center rounded-md border py-1 ${ab ? "" : "border-stone-800 opacity-55"}`} style={ab ? { borderColor: `${p.cor}88`, background: `${p.cor}1a` } : undefined}><PortaoArte g={i + 1} aberto={ab} size={26} /></span>; })}</div>
      {oito ? <p className="mt-2 text-xs text-red-200">Poder triplicado até lá. Se estiver em combate fora da vila quando o tempo acabar, aguenta até voltar.</p>
        : meu && <div className="mt-3 space-y-2 text-xs text-stone-300">
          {g < 7 ? <>
            <div><div className="mb-1 flex justify-between"><span className="text-stone-400">Treino do {g + 1}º: <b className="text-stone-200">{prox.nome}</b></span><b className="tabular-nums">{Math.floor(r.portao?.x ?? 0)}%</b></div><Bar value={r.portao?.x ?? 0} color={prox.cor} /></div>
            <Falta l="Força física (ataque vale em dobro, com defesa e velocidade)" v={corpo(r)} de={pede} />
            {on ? <p>{trava ? <b className="text-amber-200">O corpo parou no limite. Fique mais forte para o próximo portão continuar.</b> : <>Abre em <b>{inDays(portaoDias(r))}</b> e já segue para o próximo. Pode sair em missão enquanto treina.</>}</p>
              : trava ? <p className="text-amber-200/90">Não pode treinar agora: {trava}.</p>
                : vagas === 0 ? <p>Falta construir o <Link href="/construcoes/" className="underline">Campo de Treino</Link>.</p> : usadas >= vagas ? <p className="text-amber-200/90">As {vagas} vagas do Campo de Treino estão ocupadas.</p> : null}
            <div className="flex flex-wrap items-center gap-2">{on ? <button className="btn-ghost btn-sm" onClick={() => treina(false)}>Parar o treino</button> : <button data-treinar-portao className="btn btn-sm" disabled={!!trava || usadas >= vagas} onClick={() => treina(true)}><Icon name="portao" size={14} />Treinar o {g + 1}º portão</button>}<span className="text-[11px] text-stone-500">{usadas} de {vagas} vagas em uso</span></div>
            <p className="text-[11px] text-stone-500">Ao abrir: +5% de poder, +{gn!.atk} ataque, +{gn!.def} defesa, +{gn!.speed} velocidade, genes maiores e golpe novo. Cada portão aberto aumenta em 5% o descanso depois das missões.</p></>
            : <div className="rounded-lg border border-red-900 bg-red-950/40 p-2.5"><b className="block text-red-200">O 8º portão não tem volta</b><p className="mt-1">Por 3 horas, {r.name} luta com o triplo do poder. Depois morre, e nada evita isso. A vila ganha 10 de prestígio pelo sacrifício.</p>
              {oitavo ? <p className="mt-1.5 text-amber-200/90">{oitavo}</p> : <button data-oitavo className="btn-ghost btn-sm mt-2 !border-red-700 !text-red-200" onClick={abre8}><Icon name="portao" size={14} />Abrir o Portão da Morte</button>}</div>}
        </div>}
    </section>);
}

/** Os dois juntos: aberto para quem já começou, recolhido para quem ainda pode buscar. */
export function PoderesPainel({ r, meu }: { r: Resident; meu: boolean }) {
  if (r.role !== "ninja" || r.rank < 0) return null;
  const selo = (r.selo?.c ?? 0) > 0 || (r.selo?.n ?? 0) > 0, portao = portoes(r) > 0 || !!r.portao?.on || (r.portao?.x ?? 0) > 0;
  if (!meu && !selo && !portao) return null;
  return <>{selo && <SeloPainel r={r} meu={meu} />}{portao && <PortoesPainel r={r} meu={meu} />}
    {meu && (!selo || !portao) && <details data-poderes-buscar className="mt-3 rounded-lg border border-stone-800 bg-stone-900/40 p-2.5 text-sm"><summary className="cursor-pointer text-xs text-stone-300">{!selo && !portao ? "Poderes que pode buscar: Selo Byakugou e Oito Portões" : !selo ? "Também pode buscar: Selo Byakugou" : "Também pode buscar: Oito Portões"}</summary>{!selo && <SeloPainel r={r} meu={meu} />}{!portao && <PortoesPainel r={r} meu={meu} />}</details>}</>;
}
