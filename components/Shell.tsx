"use client";
import { liveMood } from "@/lib/mood";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PREVIA, supabase } from "@/lib/supabase";
import { Previa } from "./Previa";
import { useGame, useNow } from "./Game";
import { Found } from "./Found";
import { KageClanStart, semCla } from "./KageClan";
import { Extrato } from "./Extrato";
import { Modal, Res } from "./ui";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Titulo, VillageCrest } from "./VillageCrest";
import { SeloTemporada, temporada } from "./Temporada";
import { ChatButton, ChatDock } from "./Chat";
import { Sino } from "./Sino";
import { Tutorial, restartTutorial } from "./Tutorial";
import { useRpc } from "./useRpc";
import { computeProduction, fmtRate, type Mods } from "@/lib/production";
import { isMuted, onMuteChange, setMuted, sfx } from "@/lib/sfx";
import { equipesEmRisco, hora, lista } from "@/lib/exame";
import { AREAS, NA_BARRA, areaDe, seloDaArea, selos, type Area } from "@/lib/nav";
import { AreaTabs, Etiqueta } from "./AreaTabs";
import { RaidPopup } from "./RaidPopup";
import { Fora } from "./Fora";
import { FotoGrande } from "./FotoGrande";
import { JanelaCla } from "./JanelaCla";
import { Evolucao } from "./Evolucao";
import { TrocaIdioma } from "./Idioma";
import { VolumeAvisos, VolumeBotao } from "./VolumeAvisos";
import { COUNTRIES, KAGE_TITLES, fmt, happyColor, novaVila, until } from "@/lib/kv";
import { FotoPerfil } from "./Cosmeticos";
import { NomeVila } from "./Selo";


/** Tela antes da vila aparecer. Se demorar, diz o que houve e deixa tentar na hora. */
function Espera({ offline, tentar }: { offline: boolean; tentar: () => void }) {
  const [seg, setSeg] = useState(0), [ate, setAte] = useState(0);
  useEffect(() => { const t = setInterval(() => setSeg((s) => s + 1), 1000); return () => clearInterval(t); }, []);
  if (!offline && seg < 8) return <div className="grid min-h-screen place-items-center px-6 text-center text-stone-500">Carregando a vila…</div>;
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center" role="status">
      <div className="max-w-md space-y-3">
        <p className="text-stone-300">{offline ? "O servidor está demorando para responder. Sua vila está salva; tentando de novo…" : "Está demorando mais que o normal. Sua vila está salva."}</p>
        {seg >= 25 && <p className="text-sm text-stone-500">Se continuar, a falha pode estar no caminho até o servidor. Confira a internet ou troque de rede, do Wi-Fi para os dados do celular.</p>}
        <button className="btn" disabled={seg < ate} onClick={() => { setAte(seg + 4); tentar(); }}>Tentar agora</button>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { session, ready, state, fallen, loaded, offline, tentar } = useGame();
  const now = useNow();
  const path = usePathname();
  const router = useRouter();
  const [muted, setM] = useState(false);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  useEffect(() => { setM(isMuted()); return onMuteChange(() => setM(isMuted())); }, []);
  const onLogin = path?.startsWith("/login") || path?.startsWith("/nova-senha");

  useEffect(() => { if (ready && !session && !onLogin) router.replace("/login/"); }, [ready, session, onLogin, router]);

  if (onLogin) return <>{children}</>;
  if (!ready || !session || !loaded) return <Espera offline={offline} tentar={tentar} />;
  if (!state) return <Found fallen={fallen} />;

  const v = state.village;
  const live = liveMood(state, now), risco = equipesEmRisco(state);
  const torre = state.buildings.torre?.level ?? 1;
  const pop = state.residents.filter((r) => r.status === "morador").length;
  const cap = (state.buildings.casa?.level ?? 0) * (state.config.house_capacity ?? 12);
  const active = (href: string) => (path ?? "").startsWith(href.replace(/\/$/, ""));
  const tem = (a: Area) => !a.so || !!state[a.so];   // passe e apoio só existem quando o servidor já conhece os dois
  const aqui = areaDe(path), marcas = selos(state, semCla(state));
  // a área toda ainda fechada pela Torre aparece apagada, com o nível que libera
  const trava = (a: Area) => { const n = Math.min(...a.telas.map((t) => t.torre ?? 0)); return n > torre ? n : 0; };
  const tut = (a: Area) => a.telas.map((t) => `nav-${t.href}`).join(" ");
  const extras = AREAS.filter((a) => a.so && tem(a));   // passe e apoio: grupo próprio, sempre à vista
  const linha = (a: Area) => { const on = a === aqui, selo = seloDaArea(a, marcas), fechada = trava(a); return (
    <Link key={a.label} href={a.telas[0].href} data-tut={tut(a)} data-area className={`mb-0.5 flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm ${on ? "bg-gradient-to-r from-red-950/80 to-transparent text-orange-100 shadow-[inset_3px_0_0_#ea580c]" : fechada ? "text-stone-600 hover:bg-stone-900" : a.so ? "text-amber-200/90 hover:bg-stone-900 hover:text-amber-100" : "text-stone-400 hover:bg-stone-900 hover:text-stone-200"}`}>
      <Icon name={a.icon} className="shrink-0" /><span className="whitespace-nowrap">{a.label}</span>
      {fechada ? <span className="ml-auto rounded bg-stone-800 px-1.5 text-[10px] text-stone-400">Torre {fechada}</span> : selo && <Etiqueta s={selo} className="ml-auto" />}
    </Link>); };

  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-56">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col gap-1 border-r border-stone-800 bg-stone-950 p-3 md:flex">
        <Link href="/" className="mb-3 px-2 pt-2"><Logo /></Link>
        <SeloTemporada />
        <div className="-mx-1 flex-1 overflow-y-auto px-1">
          {AREAS.filter((a) => !a.so).map(linha)}
        </div>
        {extras.length > 0 && <div data-grupo-extra className="-mx-1 border-t border-stone-800 px-1 pt-2">{extras.map(linha)}</div>}
        <div className="space-y-0.5 border-t border-stone-800 pt-2">
          <div className="px-3 py-1"><VolumeAvisos titulo="Notificações" /></div>
          <button onClick={restartTutorial} className="w-full rounded-lg px-3 py-1.5 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name="scroll" className="mr-2" />Rever tutorial</button>
          <button onClick={() => setMuted(!muted)} className="w-full rounded-lg px-3 py-1.5 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name={muted ? "mute" : "sound"} className="mr-2" />{muted ? "Som desligado" : "Som ligado"}</button>
          <TrocaIdioma className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-stone-500 hover:bg-stone-900" />
          <button onClick={() => supabase().auth.signOut()} className="w-full rounded-lg px-3 py-1.5 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name="logout" className="mr-2" />Sair</button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 bg-stone-950/90 px-3 py-2 backdrop-blur md:px-6">
        <div className="kv-headband absolute inset-x-0 bottom-0" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link href="/perfil/" title="Perfil" className="relative h-9 w-9 shrink-0 hover:brightness-125">
            <FotoPerfil src={v.avatar} cos={v.cos} size={36} vazio={<span className="grid h-full w-full place-items-center text-stone-500"><Icon name="perfil" size={18} /></span>} />
          </Link>
          <div className="min-w-0 flex-1 basis-0 md:flex-none md:basis-auto">
            <Link href="/perfil/#logo" title="Logo e cor da vila" className="flex items-center gap-1.5 font-bold leading-tight hover:brightness-125"><VillageCrest flag={v} size={20} /><NomeVila name={v.name} id={v.id} cos={v.cos} /></Link>
            <div className="truncate text-[11px] text-stone-500"><Link href="/#temporada" data-temporada-topo className="font-semibold text-orange-300 md:hidden">Temporada {temporada(state).n} · </Link>{(v.cos?.t ?? v.cos?.ti) && <Titulo p={v.cos!.t ?? v.cos!.ti} className="mr-1.5 align-middle max-2xl:hidden" />}<span style={{ color: COUNTRIES[v.country].color }}>●</span> {COUNTRIES[v.country].name} · {KAGE_TITLES[torre] ?? "Vila"}{v.alliance ? ` · [${v.alliance.tag}]` : ""}</div>
          </div>
          <div className="ml-auto flex items-center gap-1.5 md:order-last md:ml-0"><VolumeBotao /><Sino /><ChatButton /></div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm md:ml-auto">
            <TopResources />
            <span title="População / capacidade das casas" className={`flex items-center gap-1 ${pop > cap ? "text-red-400" : "text-stone-300"}`}><Icon name="pop" size={15} />{pop}/{cap}</span>
            <span title="Prestígio da temporada" className="flex items-center gap-1 text-amber-200"><Icon name="lendario" size={14} />{v.prestige}</span>
            <span title="Aprovação do Kage" className="flex items-center gap-1 font-semibold" style={{ color: happyColor(live.approval) }}><Icon name="crown" size={15} />{Math.round(live.approval)}%</span>
          </div>
        </div>
        {offline && <div className="mt-2 rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-sm text-stone-300">Conexão lenta. Reconectando…</div>}
        {semCla(state) && !active("/kage/") && (
          <Link href="/kage/" data-aviso-cla className="mt-2 flex items-center gap-2 rounded-lg border border-amber-600 bg-gradient-to-r from-amber-950/80 to-red-950/60 px-3 py-1.5 text-sm text-amber-100">
            <span className="kv-pulse text-amber-300"><Icon name="crown" size={16} /></span>Seu Kage ainda não tem clã. Entre em Meu Kage, gire a roleta e escolha 1 entre 3!
          </Link>
        )}
        {risco.length > 0 && !active("/exame/") && (
          <Link href="/exame/" data-aviso-risco className="mt-2 flex items-start gap-2 rounded-lg border border-red-600 bg-red-950/80 px-3 py-1.5 text-sm text-red-100">
            <span className="kv-pulse mt-0.5 shrink-0 text-red-300"><Icon name="alert" size={16} /></span>
            <span><b>{lista(risco.map((r) => r.team.name))}</b> {risco.length > 1 ? "podem ser desclassificadas" : "pode ser desclassificada"} do Exame Chunin de {hora(state.exam!.starts_at, now)}. <u>Ver como resolver</u></span>
          </Link>
        )}
        {state.exam && !risco.length && !active("/exame/") && (state.exam.live || (state.exam.phase === 0 && new Date(state.exam.starts_at).getTime() - now < 7200000)) && (
          <Link href="/exame/" className="mt-2 flex items-center gap-2 rounded-lg border border-orange-700 bg-orange-950/60 px-3 py-1.5 text-sm text-orange-100">
            <span className={state.exam.live ? "kv-pulse text-red-400" : "text-orange-300"}><Icon name="scroll" size={16} /></span>
            {state.exam.live ? "Exame Chunin ao vivo agora. Toque para assistir!" : `O Exame Chunin começa em ${until(state.exam.starts_at, now)}. ${state.exam.team_ids.length ? `${state.exam.team_ids.length} equipe(s) sua(s) inscrita(s).` : "Inscreva suas equipes!"}`}
          </Link>
        )}
        {state.raide && !active("/raid/") && new Date(state.raide.at).getTime() - 3600000 <= now && new Date(state.raide.end).getTime() > now && (
          <Link href="/raid/" data-aviso-raid className="mt-2 flex items-center gap-2 rounded-lg border border-red-700 bg-red-950/60 px-3 py-1.5 text-sm text-red-100">
            <span className={state.raide.on ? "kv-pulse text-red-400" : "text-red-300"}><Icon name="guerra" size={16} /></span>
            <span>{state.raide.on || new Date(state.raide.at).getTime() <= now ? state.raide.in ? `Raid ao vivo contra ${state.raide.boss}. Toque para soltar os jutsus do seu time!` : `Raid ao vivo contra ${state.raide.boss}. Sua vila ainda não entrou!` : state.raide.in ? `Raid contra ${state.raide.boss} em ${until(state.raide.at, now)}. Seu time já está na sala de espera.` : `Raid contra ${state.raide.boss} em ${until(state.raide.at, now)}. A sala de espera está aberta: monte seu time!`}</span>
          </Link>
        )}
        {novaVila(state, now) && new Date(state.shield!).getTime() - now < 86400000 && path !== "/" && (
          <Link href="/#protecao" data-aviso-protecao className="mt-2 flex items-center gap-2 rounded-lg border border-sky-700 bg-sky-950/60 px-3 py-1.5 text-sm text-sky-100">
            <Icon name="shield" size={16} />A proteção da sua vila acaba em {until(state.shield!, now)}. Veja se a defesa está pronta.
          </Link>
        )}
        {state.gw && state.gw.status < 2 && !active("/grande-guerra/") && (
          <Link href="/grande-guerra/" data-aviso-guerra className={`mt-2 flex items-center gap-2 rounded-lg border border-red-600 bg-gradient-to-r from-red-950 to-stone-950 px-3 py-1.5 text-sm text-red-100 ${state.gw.status === 1 && state.gw.order ? "kv-pulse" : ""}`}>
            <Icon name="guerra" size={16} />{state.gw.status === 0 ? `A Grande Guerra começa em ${until(state.gw.at!, now)}. Prepare a vila.` : state.gw.order ? `Grande Guerra: dê a ordem do turno ${state.gw.turn}. Faltam ${until(state.gw.at!, now)}.` : `Grande Guerra: o turno ${state.gw.turn} acaba em ${until(state.gw.at!, now)}.`}
          </Link>
        )}
        {state.incoming.length > 0 && (
          <Link href="/guerra/#defesa" className="kv-pulse mt-2 flex items-center gap-2 rounded-lg border border-red-700 bg-red-950/70 px-3 py-1.5 text-sm text-red-100">
            <Icon name="alert" size={16} />
            {state.incoming.map((a) => a.objective === "espioes" ? `Espiões dentro da vila! Eles fogem em ${until(a.arrives_at, now)}` : `${a.from} ataca (${a.n} ninja${a.n > 1 ? "s" : ""}) em ${until(a.arrives_at, now)}`).join(" · ")} — escale a defesa!
          </Link>
        )}
      </header>

      <main className="mx-auto max-w-6xl p-3 md:p-6">{PREVIA && <Previa />}<AreaTabs />{children}</main>
      <FotoGrande />
      <JanelaCla />
      <Tutorial />
      <KageClanStart />
      <ChatDock />
      <Fora />
      <RaidPopup />
      {!PREVIA && <Evolucao />}

      {more && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setMore(false)}>
          <div className="kv-pop absolute inset-x-0 bottom-14 grid grid-cols-3 gap-2 rounded-t-2xl border-t border-stone-800 bg-stone-950 p-3" onClick={(e) => e.stopPropagation()}>
            {extras.length > 0 && <div data-grupo-extra className="col-span-3 grid grid-cols-2 gap-2 border-b border-stone-800 pb-2">{extras.map((a) => { const selo = seloDaArea(a, marcas); return (
              <Link key={a.label} href={a.telas[0].href} data-tut={tut(a)} data-area className={`flex items-center justify-center gap-2 rounded-xl border border-amber-900/70 px-2 py-3 text-xs ${a === aqui ? "text-red-400" : "text-amber-200"}`}><Icon name={a.icon} size={20} />{a.label}{selo && <Etiqueta s={selo} />}</Link>); })}</div>}
            {AREAS.filter((a) => !a.so && !NA_BARRA.includes(a.label)).map((a) => { const selo = seloDaArea(a, marcas), fechada = trava(a); return (
              <Link key={a.label} href={a.telas[0].href} data-tut={tut(a)} data-area className={`relative flex flex-col items-center gap-1 rounded-xl border border-stone-800 px-1 py-3 text-center text-[11px] ${a === aqui ? "text-red-400" : fechada ? "text-stone-600" : "text-stone-300"}`}>
                <Icon name={a.icon} size={22} />{a.label}
                {fechada ? <span className="absolute right-1.5 top-1 rounded bg-stone-800 px-1 text-[9px] text-stone-400">Torre {fechada}</span> : selo && <Etiqueta s={selo} className="absolute right-1.5 top-1" />}
              </Link>); })}
            <button onClick={restartTutorial} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400"><Icon name="scroll" size={22} />Tutorial</button>
            <button onClick={() => setMuted(!muted)} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400"><Icon name={muted ? "mute" : "sound"} size={22} />{muted ? "Som off" : "Som on"}</button>
            <TrocaIdioma icone={22} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400" />
            <button onClick={() => supabase().auth.signOut()} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400"><Icon name="logout" size={22} />Sair</button>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-800 bg-stone-950/95 backdrop-blur md:hidden">
        {AREAS.filter((a) => NA_BARRA.includes(a.label)).map((a) => { const selo = seloDaArea(a, marcas); return (
          <Link key={a.label} href={a.telas[0].href} data-tut={tut(a)} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] ${a === aqui ? "text-red-400" : "text-stone-500"}`}>
            <Icon name={a.icon} size={20} />{a.label}
            {selo && <span className={`absolute right-[30%] top-1 h-2 w-2 rounded-full ${selo.tone === "red" ? "bg-red-500" : "bg-amber-500"}`} />}
          </Link>); })}
        <button data-tut="nav-mais" onClick={() => setMore(!more)} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] ${more || (aqui && !NA_BARRA.includes(aqui.label)) ? "text-red-400" : "text-stone-500"}`}>
          <Icon name="mais" size={20} />Mais
          {(() => { const l = AREAS.filter((a) => tem(a) && !NA_BARRA.includes(a.label)).map((a) => seloDaArea(a, marcas)).filter(Boolean); return l.length > 0 && <span className={`absolute right-[30%] top-1 h-2 w-2 rounded-full ${l.some((x) => x!.tone === "red") ? "bg-red-500" : "bg-amber-500"}`} />; })()}
        </button>
      </nav>
    </div>
  );
}

// Recursos no topo com a produção líquida por hora embaixo (mesma conta da aba Recursos)
function TopResources() {
  const { state } = useGame();
  const now = useNow();
  const s = state!;
  const mods = useGame().state?.mods ?? null;
  const P = useMemo(() => (mods ? computeProduction(s, mods, now) : null), [mods, s, now]);
  const v = s.village;
  // ganhos desde a última leitura: número sobe flutuando e o recurso pisca
  // entre as leituras do servidor o número sobe sozinho, a cada inteiro completo, pela produção por hora
  const base = useRef<{ at: number; vals: Record<string, number> } | null>(null);
  const rateRef = useRef<Record<string, number>>({});
  if (P) for (const k of ["ryo", "food", "wood", "stone"]) rateRef.current[k] = P.net(k);
  const liveOf = (k: string, t: number, b = base.current) => {
    if (!b) return (v as unknown as Record<string, number>)[k] ?? 0;
    return Math.max(0, b.vals[k] + ((rateRef.current[k] ?? 0) * (t - b.at)) / 3_600_000);
  };
  const prev = useRef<Record<string, number> | null>(null);
  const [gains, setGains] = useState<{ id: number; k: string; d: number }[]>([]);
  useEffect(() => {
    const cur: Record<string, number> = { ryo: v.ryo, food: v.food, wood: v.wood, stone: v.stone, scrolls: v.scrolls ?? 0 };
    const t = Date.now();
    const shown: Record<string, number> = {};
    for (const k of Object.keys(cur)) shown[k] = k === "scrolls" ? prev.current?.[k] ?? cur[k] : Math.floor(liveOf(k, t));
    // os valores são do último cálculo do servidor, que pode ter até 1 minuto
    base.current = { at: t - Math.max(0, new Date(s.now).getTime() - new Date(v.last_tick).getTime()), vals: cur };
    if (prev.current) {
      // só anima o que não veio da produção contínua (missões, mercado, obras...)
      const fresh = Object.keys(cur).map((k) => ({ id: Math.random(), k, d: Math.floor(cur[k]) - shown[k] }))
        .filter((g) => Math.abs(g.d) >= (g.k === "scrolls" ? 1 : Math.max(3, Math.abs(rateRef.current[g.k] ?? 0) / 60)));
      if (fresh.length) {
        setGains((x) => [...x, ...fresh]);
        if (fresh.some((g) => g.k === "scrolls" && g.d > 0)) sfx.scroll(); else if (fresh.some((g) => g.d >= 100)) sfx.coin();
        setTimeout(() => setGains((x) => x.filter((g) => !fresh.includes(g))), 1600);
      }
    }
    prev.current = cur;
  }, [v.ryo, v.food, v.wood, v.stone, v.scrolls]);
  const [caixa, setCaixa] = useState(false);
  const float = (k: string) => gains.filter((g) => g.k === k).map((g) => (
    <span key={g.id} className={`kv-float pointer-events-none absolute -top-1 left-4 text-xs font-bold tabular-nums ${g.d > 0 ? "text-emerald-300" : "text-red-300"}`}>{g.d > 0 ? "+" : ""}{fmt(g.d)}</span>
  ));
  return (
    <>
      {(["ryo", "food", "wood", "stone"] as const).map((k) => {
        const n = v.master ? undefined : P?.shown(k);
        const hit = gains.some((g) => g.k === k && g.d > 0);
        const corpo = (<>
            <Res k={k} v={Math.floor(k === "ryo" && s.vault != null ? Math.min(liveOf(k, now), Math.max(s.vault, v.ryo)) : liveOf(k, now))} />
            <span className={`pl-5 text-[10px] tabular-nums ${n === undefined ? "text-transparent" : n < 0 ? "text-red-400" : n > 0 ? "text-emerald-400" : "text-stone-600"}`}>{n === undefined ? "·" : k === "ryo" && P?.full ? <b className="text-amber-300">cofre cheio</b> : `${fmtRate(n)}/h`}</span>
            {float(k)}
          </>);
        return (
          k === "ryo" ? <button key={k} data-ryo title="Ver entradas e saídas" onClick={() => setCaixa(true)} className={`relative flex flex-col items-start text-left leading-tight hover:opacity-80 ${hit ? "kv-bump" : ""}`}>{corpo}</button>
            : <Link key={k} href="/recursos/" className={`relative flex flex-col items-start leading-tight hover:opacity-80 ${hit ? "kv-bump" : ""}`}>{corpo}</Link>
        );
      })}
      <Link href="/convocar/" title="Pergaminhos de convocação" className={`relative flex items-center gap-1 rounded-lg border border-orange-800/60 bg-orange-950/40 px-2 py-0.5 tabular-nums text-orange-200 hover:bg-orange-900/50 ${gains.some((g) => g.k === "scrolls" && g.d > 0) ? "kv-bump" : ""}`}>
        <Icon name="convocar" size={15} />{v.master ? "∞" : v.scrolls ?? 0}{float("scrolls")}
      </Link>
      {caixa && createPortal(<Modal open onClose={() => setCaixa(false)} title="Entradas e saídas de ryō"><Extrato />
        <Link href="/recursos/?item=ryo" onClick={() => setCaixa(false)} className="btn-ghost btn-sm mt-4 inline-block">Ver cofre, impostos e salários</Link></Modal>, document.body)}
    </>
  );
}
