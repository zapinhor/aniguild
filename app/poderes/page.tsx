"use client";
// Selo Byakugou e Oito Portões: quem tem, quem está treinando e quem já pode começar.
import Link from "next/link";
import { useState } from "react";
import { Ficha } from "@/components/Ficha";
import { useSearch } from "@/components/Finder";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { PortaoArte, SeloArte } from "@/components/Poderes";
import { Avatar, Bar } from "@/components/ui";
import { age, inDays, rankName, until, type Resident } from "@/lib/kv";
import { PORTOES, SELO_CONTROLE, SELO_COR, controle, corpo, portaoDias, portaoPede, portaoTrava, portaoVagas, portoes, seloCheio, seloDias, seloEnche, treinandoPortao } from "@/lib/poderes";
import { sfx } from "@/lib/sfx";

const DAO = ["Lótus Primária", "", "Lótus Reversa", "", "", "Pavão da Manhã", "Tigre do Meio-Dia", "Guy da Noite"];

export default function Poderes() {
  const { state, act } = useGame(), now = useNow(), s = state!, [aberta, setAberta] = useState<number | null>(null);
  const ninjas = s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank >= 0), clan = (id: number | null) => s.clans.find((c) => c.id === id) ?? null;
  const kage = (r: Resident) => (r.is_kage ? "Kage" : rankName(r.rank));
  // selo: quem já tem, quem está guardando e quem tem controle para começar
  const donos = ninjas.filter((r) => (r.selo?.n ?? 0) > 0), guardando = ninjas.filter((r) => !(r.selo?.n ?? 0) && ((r.selo?.c ?? 0) > 0 || seloEnche(r, now))).sort((a, b) => (b.selo?.c ?? 0) - (a.selo?.c ?? 0));
  const aptos = ninjas.filter((r) => !(r.selo?.n ?? 0) && !(r.selo?.c ?? 0) && !r.medic && !r.is_kage && !r.loan_from).sort((a, b) => controle(b) - controle(a));
  // portões
  const vagas = portaoVagas(s), treinando = treinandoPortao(s).sort((a, b) => (b.portao!.g - a.portao!.g) || b.portao!.x - a.portao!.x), abertos = ninjas.filter((r) => portoes(r) > 0 && !r.portao?.on).sort((a, b) => portoes(b) - portoes(a));
  const cand = ninjas.filter((r) => !r.portao?.on && (r.portao?.g ?? 0) < 7 && !r.loan_from && age(r) >= 12).map((r) => ({ r, falta: portaoPede((r.portao?.g ?? 0) + 1, r.clan_id) - corpo(r), trava: portaoTrava(r) })).sort((a, b) => Number(!!a.trava) - Number(!!b.trava) || (b.r.portao?.x ?? 0) - (a.r.portao?.x ?? 0) || a.falta - b.falta);
  const fs = useSearch(aptos, s.clans), fp = useSearch(cand, s.clans, (q) => q.r), prontos = aptos.filter((r) => controle(r) >= SELO_CONTROLE).length, livres = cand.filter((q) => !q.trava).length;
  const treina = async (r: Resident, on: boolean) => { if (await act("kv_gate_set", { p_id: r.id, p_on: on }, on ? `${r.name} começou a treinar o ${(r.portao?.g ?? 0) + 1}º portão.` : `${r.name} parou o treino dos portões.`) !== null && on) sfx.reveal(false); };
  const Pessoa = ({ r, sub, children }: { r: Resident; sub: React.ReactNode; children?: React.ReactNode }) => (
    <div data-poder={r.id} className="flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-900/50 p-2 text-sm"><button onClick={() => setAberta(r.id)} aria-label={`Abrir ficha de ${r.name}`} className="flex min-w-0 flex-1 items-center gap-2.5 text-left"><Avatar r={r} clan={clan(r.clan_id)} size={38} /><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="block text-[11px] text-stone-400">{sub}</span></span></button>{children}</div>);
  return (
    <div className="space-y-4">
      <div><h1 className="h1">Selo e portões</h1><p className="sub !mb-0">Dois poderes que qualquer vila pode buscar, sem clã raro. O <b>Selo Byakugou</b> vem da paciência: chakra guardado por dias. Os <b>Oito Portões</b> vêm do corpo: treino físico, um portão por vez.</p></div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section data-lado="selo" className="space-y-3 rounded-2xl border bg-gradient-to-b from-purple-950/40 to-stone-950 p-4" style={{ borderColor: `${SELO_COR}55` }}>
          <div className="flex items-center gap-3"><SeloArte c={100} size={56} id="topo" /><div><h2 className="font-ninja text-lg" style={{ color: SELO_COR }}>Selo Byakugou</h2><p className="text-xs text-stone-400">Para ninjas médicos com controle fino de chakra</p></div></div>
          <ul className="space-y-1 text-sm text-stone-300"><li><b className="text-stone-100">Como formar:</b> plantão no hospital com {SELO_CONTROLE} de controle de chakra (média de inteligência e chakra). Um genin leva 10 dias; patente e controle maiores enchem antes.</li>
            <li><b className="text-stone-100">Cheio:</b> +15% de HP, +8% de poder, cura em dobro no hospital e o jutsu Cem Curas nas lutas.</li>
            <li><b className="text-stone-100">Na hora da morte:</b> o selo se abre, salva a vida e esvazia. Depois enche de novo no dobro do ritmo, em qualquer lugar. Não salva da velhice nem do 8º portão.</li></ul>
          {donos.length > 0 && <div className="space-y-1.5"><h3 className="text-sm font-bold">Com o selo ({donos.length})</h3>{donos.map((r) => <Pessoa key={r.id} r={r} sub={seloCheio(r) ? "Cheio: protege a vida" : `Enchendo de novo: ${inDays(seloDias(r))}`}><span className="flex items-center gap-1.5 text-sm font-bold tabular-nums" style={{ color: SELO_COR }}><SeloArte c={r.selo!.c} size={22} id={`d${r.id}`} />{Math.floor(r.selo!.c)}%</span></Pessoa>)}</div>}
          <div className="space-y-1.5"><h3 className="text-sm font-bold">Guardando chakra ({guardando.length})</h3>{guardando.length === 0 && <p className="text-xs text-stone-500">Ninguém ainda. Escale um ninja com controle de chakra no plantão do hospital.</p>}
            {guardando.map((r) => <Pessoa key={r.id} r={r} sub={seloEnche(r, now) ? <>Forma em {inDays(seloDias(r))}</> : "Parado: precisa estar de plantão e sem ferimento"}><span className="w-24 shrink-0 text-right text-xs"><b className="tabular-nums" style={{ color: SELO_COR }}>{Math.floor(r.selo?.c ?? 0)}%</b><Bar value={r.selo?.c ?? 0} color="#a855f7" /></span></Pessoa>)}</div>
          <div><div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Quem tem mais controle</h3><Link href="/hospital/" className="btn-ghost btn-sm"><Icon name="hospital" size={14} />Escalar no hospital</Link></div>
            <p className="mb-2 text-xs text-stone-500">{prontos === 0 ? "Ninguém fora do plantão chegou ao controle pedido ainda." : prontos === 1 ? "1 ninja já pode começar." : `${prontos} ninjas já podem começar.`}</p>{fs.box}
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">{fs.shown.slice(0, 40).map((r) => { const c = controle(r); return <Pessoa key={r.id} r={r} sub={kage(r)}><span className="w-24 shrink-0 text-right text-xs"><b className={`tabular-nums ${c >= SELO_CONTROLE ? "text-emerald-300" : "text-stone-300"}`}>{Math.floor(c)} de {SELO_CONTROLE}</b><Bar value={Math.min(c, SELO_CONTROLE)} max={SELO_CONTROLE} color={c >= SELO_CONTROLE ? "#34d399" : "#78716c"} /></span></Pessoa>; })}</div></div>
        </section>

        <section data-lado="portoes" className="space-y-3 rounded-2xl border border-emerald-800/70 bg-gradient-to-b from-emerald-950/30 to-stone-950 p-4">
          <div className="flex items-center gap-3"><PortaoArte g={6} aberto size={56} /><div><h2 className="font-ninja text-lg text-emerald-300">Oito Portões</h2><p className="text-xs text-stone-400">Para quem luta com o corpo</p></div></div>
          <ul className="space-y-1 text-sm text-stone-300"><li><b className="text-stone-100">Como treinar:</b> no Campo de Treino, a partir dos 12 anos, com força física que cresce a cada portão (o ataque vale em dobro, com defesa e velocidade). Um genin leva 15 dias até o 7º; patente e corpo mais fortes abrem antes.</li>
            <li><b className="text-stone-100">Cada portão:</b> +5% de poder, mais ataque, defesa e velocidade, genes maiores e golpe novo. Em troca, 5% a mais de descanso depois das missões.</li>
            <li><b className="text-red-200">O 8º mata:</b> o poder triplica por 3 horas e a pessoa morre. É uma escolha, na ficha de quem abriu os 7.</li></ul>
          <details className="rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-xs"><summary className="cursor-pointer text-stone-300">Os 8 portões, um por um</summary><ul className="mt-2 space-y-1.5">{PORTOES.map((p, i) => <li key={p.nome} className="flex items-center gap-2"><PortaoArte g={i + 1} aberto size={26} /><span className="min-w-0 flex-1"><b style={{ color: p.cor }}>{i + 1}º {p.nome}</b>{DAO[i] && <span className="text-stone-400"> · {DAO[i]}</span>}</span><span className="shrink-0 text-stone-400">{i < 7 ? `força física ${portaoPede(i + 1, null)}` : "uma escolha"}</span></li>)}</ul></details>
          <div className="space-y-1.5"><div className="flex items-center justify-between"><h3 className="text-sm font-bold">Treinando ({treinando.length} de {vagas})</h3><Link href="/construcoes/" className="text-xs text-stone-400 underline">{vagas ? "Conseguir mais vagas" : "Construir o Campo de Treino"}</Link></div>
            {treinando.length === 0 && <p className="text-xs text-stone-500">{vagas ? "Ninguém treinando agora. Escolha abaixo." : "O Campo de Treino dá 2 vagas por nível."}</p>}
            {treinando.map((r) => { const g = r.portao!.g, limite = portaoTrava(r); return <Pessoa key={r.id} r={r} sub={limite ? <span className="text-amber-300">Parado no limite do corpo: {limite}</span> : <>{g + 1}º portão em {inDays(portaoDias(r))}</>}><span className="w-24 shrink-0 text-right text-xs"><b className="tabular-nums" style={{ color: PORTOES[g].cor }}>{Math.floor(r.portao!.x)}%</b><Bar value={r.portao!.x} color={PORTOES[g].cor} /></span><button className="shrink-0 text-xs text-stone-500 hover:text-red-300" onClick={() => treina(r, false)}>parar</button></Pessoa>; })}</div>
          {abertos.length > 0 && <div className="space-y-1.5"><h3 className="text-sm font-bold">Com portões abertos</h3>{abertos.map((r) => { const g = portoes(r); return <Pessoa key={r.id} r={r} sub={r.portao?.m ? <span className="text-red-300">Portão da Morte: vive mais {until(r.portao.m, now)}</span> : `${PORTOES[g - 1].nome} · +${g * 5}% de poder`}><PortaoArte g={g} aberto size={30} /></Pessoa>; })}</div>}
          <div><h3 className="mb-1 text-sm font-bold">Quem pode treinar</h3><p className="mb-2 text-xs text-stone-500">{livres === 0 ? "Ninguém tem corpo para o próximo portão ainda." : livres === 1 ? "1 ninja já aguenta o próximo portão." : `${livres} ninjas já aguentam o próximo portão.`}</p>{fp.box}
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">{fp.shown.slice(0, 40).map(({ r, trava }) => <Pessoa key={r.id} r={r} sub={<>{kage(r)} · {trava ?? `força física ${Math.floor(corpo(r))}`}</>}><button data-treinar className="btn btn-sm shrink-0" disabled={!!trava || treinando.length >= vagas} onClick={() => treina(r, true)}>Treinar {(r.portao?.g ?? 0) + 1}º</button></Pessoa>)}</div></div>
        </section>
      </div>
      {aberta && <Ficha id={aberta} onClose={() => setAberta(null)} onOpen={setAberta} />}
    </div>);
}
