"use client";
import { liveMood } from "@/lib/mood";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useGame, useNow } from "./Game";
import { Found } from "./Found";
import { KageClanStart, semCla } from "./KageClan";
import { Res } from "./ui";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { VillageCrest } from "./VillageCrest";
import { ChatButton, ChatDock } from "./Chat";
import { Tutorial, restartTutorial } from "./Tutorial";
import { useRpc } from "./useRpc";
import { computeProduction, fmtRate, type Mods } from "@/lib/production";
import { isMuted, onMuteChange, setMuted, sfx } from "@/lib/sfx";
import { equipesEmRisco, hora, lista } from "@/lib/exame";
import { COUNTRIES, KAGE_TITLES, fmt, happyColor, until } from "@/lib/kv";

const NAV_ALL: { href: string; label: string; icon: string; group: string; master?: boolean }[] = [
  { href: "/", label: "Vila", icon: "vila", group: "Vila" },
  { href: "/recursos/", label: "Recursos", icon: "bag", group: "Vila" },
  { href: "/moradores/", label: "Moradores", icon: "moradores", group: "Vila" },
  { href: "/casamentos/", label: "Casamentos", icon: "casamentos", group: "Vila" },
  { href: "/clas/", label: "Clãs e linhagens", icon: "moradores", group: "Vila" },
  { href: "/construcoes/", label: "Construções", icon: "construcoes", group: "Vila" },
  { href: "/kage/", label: "Meu Kage", icon: "crown", group: "Vila" },
  { href: "/academia/", label: "Academia e equipes", icon: "academia", group: "Vila" },
  { href: "/hospital/", label: "Hospital", icon: "hospital", group: "Vila" },
  { href: "/missoes/", label: "Missões", icon: "missoes", group: "Vila" },
  { href: "/convocar/", label: "Convocar", icon: "convocar", group: "Vila" },
  { href: "/reliquias/", label: "Relíquias", icon: "reliquia", group: "Vila" },
  { href: "/mapa/", label: "Mapa", icon: "mapa", group: "Mundo" },
  { href: "/expedicoes/", label: "Expedições", icon: "expedicao", group: "Mundo" },
  { href: "/sabios/", label: "Treino sábio", icon: "sabio", group: "Mundo" },
  { href: "/ao-vivo/", label: "Ao vivo", icon: "aovivo", group: "Mundo" },
  { href: "/mercado/", label: "Mercado", icon: "mercado", group: "Mundo" },
  { href: "/negocios/", label: "Negócios", icon: "diplomacia", group: "Mundo" },
  { href: "/reserva/", label: "Reserva natural", icon: "reserva", group: "Mundo" },
  { href: "/obra/", label: "Obra do país", icon: "obrapais", group: "Mundo" },
  { href: "/leilao/", label: "Leilões", icon: "martelo", group: "Mundo" },
  { href: "/diplomacia/", label: "Diplomacia", icon: "diplomacia", group: "Conflito" },
  { href: "/guerra/", label: "Guerra", icon: "guerra", group: "Conflito" },
  { href: "/bestas/", label: "Bestas com cauda", icon: "besta", group: "Conflito" },
  { href: "/jounin/", label: "Prova Jounin e ANBU", icon: "sword", group: "Conflito" },
  { href: "/exame/", label: "Exame Chunin", icon: "scroll", group: "Conflito" },
  { href: "/exame-interno/", label: "Exame Chunin interno", icon: "scroll", group: "Conflito", master: true },
  { href: "/lendarios/", label: "Lendários", icon: "lendario", group: "Lendas" },
  { href: "/ranking/", label: "Ranking", icon: "ranking", group: "Lendas" },
  { href: "/mundo/", label: "Notícias", icon: "feed", group: "Lendas" },
  { href: "/perfil/", label: "Perfil", icon: "perfil", group: "Recompensas" },
  { href: "/convidar/", label: "Convidar amigos", icon: "convidar", group: "Recompensas" },
  { href: "/codigos/", label: "Códigos", icon: "codigo", group: "Recompensas" },
];
const MOBILE = ["/", "/moradores/", "/missoes/", "/mapa/"];

export function Shell({ children }: { children: React.ReactNode }) {
  const { session, ready, state, fallen, loaded, offline } = useGame();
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
  if (!ready || !session || !loaded) return <div className="grid min-h-screen place-items-center px-6 text-center text-stone-500">{offline ? "O servidor está demorando para responder. Sua vila está salva; tentando de novo…" : "Carregando a vila…"}</div>;
  if (!state) return <Found fallen={fallen} />;

  const v = state.village, NAV = NAV_ALL.filter((n) => !n.master || v.master);
  const live = liveMood(state, now), risco = equipesEmRisco(state);
  const grads = state.residents.filter((r) => r.status === "morador" && (r.prep ?? 0) >= 100 && r.age >= 12).length + (v.jonin_picks ?? 0);
  const torre = state.buildings.torre?.level ?? 1;
  const pop = state.residents.filter((r) => r.status === "morador").length;
  const cap = (state.buildings.casa?.level ?? 0) * (state.config.house_capacity ?? 12);
  const active = (href: string) => (href === "/" ? path === "/" : (path === href.replace(/\/$/, "") || path?.startsWith(href)));

  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-56">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col gap-1 border-r border-stone-800 bg-stone-950 p-3 md:flex">
        <Link href="/" className="mb-3 px-2 pt-2"><Logo /></Link>
        <div className="-mx-1 flex-1 overflow-y-auto px-1">
          {NAV.map((n, i) => (
            <div key={n.href}>
              {(i === 0 || NAV[i - 1].group !== n.group) && <div className="mt-3 mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-stone-600">{n.group}</div>}
              <Link href={n.href} data-tut={`nav-${n.href}`} className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm ${active(n.href) ? "bg-gradient-to-r from-red-950/80 to-transparent text-orange-100 shadow-[inset_3px_0_0_#ea580c]" : "text-stone-400 hover:bg-stone-900 hover:text-stone-200"}`}>
                <Icon name={n.icon} />{n.label}
                {n.href === "/exame/" && state.exam?.live && <span className="kv-pulse ml-auto shrink-0 whitespace-nowrap rounded-full bg-red-600 px-1.5 text-[9px] font-bold text-white">AO VIVO</span>}
                {n.href === "/exame/" && risco.length > 0 && <span title="Equipes que podem ser desclassificadas" className="ml-auto rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{risco.length}</span>}
                {n.href === "/kage/" && semCla(state) && <span title="Sorteie o clã do seu Kage" className="kv-pulse ml-auto rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-stone-950">clã</span>}
                {n.href === "/negocios/" && !!state.offers && <span title="Ofertas e resgates esperando você" className="ml-auto rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">{state.offers}</span>}
                {n.href === "/obra/" && state.work?.todo && <span title="Você já pode pagar o mínimo que dá direito ao bônus da obra" className="ml-auto rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">doar</span>}
                {n.href === "/reserva/" && !!state.reserva && <span title="Propostas de aluguel e escolta esperando você" className="ml-auto rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">{state.reserva}</span>}
                {n.href === "/guerra/" && state.incoming.length > 0 && <span className="ml-auto rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{state.incoming.length}</span>}
                {n.href === "/academia/" && grads > 0 && <span title="Estudantes prontos para a formatura" className="ml-auto rounded-full bg-emerald-700 px-1.5 text-[10px] font-bold text-white">{grads}</span>}
                {n.href === "/" && state.council.length > 0 && <span className="ml-auto rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">{state.council.length}</span>}
              </Link>
            </div>
          ))}
        </div>
        <div className="space-y-1 border-t border-stone-800 pt-2">
          <button onClick={restartTutorial} className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name="scroll" className="mr-2" />Rever tutorial</button>
          <button onClick={() => setMuted(!muted)} className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name={muted ? "mute" : "sound"} className="mr-2" />{muted ? "Som desligado" : "Som ligado"}</button>
          <button onClick={() => supabase().auth.signOut()} className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name="logout" className="mr-2" />Sair</button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 bg-stone-950/90 px-3 py-2 backdrop-blur md:px-6">
        <div className="kv-headband absolute inset-x-0 bottom-0" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link href="/perfil/" title="Perfil" className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border-2 border-orange-600 bg-stone-900 hover:border-orange-400">
            {v.avatar ? <img src={v.avatar} alt="" className="h-full w-full object-cover object-top" /> : <span className="grid h-full w-full place-items-center text-stone-500"><Icon name="perfil" size={18} /></span>}
          </Link>
          <div className="min-w-0">
            <Link href="/perfil/#logo" title="Logo e cor da vila" className="flex items-center gap-1.5 font-bold leading-tight hover:brightness-125"><VillageCrest flag={v} size={20} /><span className="truncate">{v.name}</span></Link>
            <div className="text-[11px] text-stone-500"><span style={{ color: COUNTRIES[v.country].color }}>●</span> {COUNTRIES[v.country].name} · {KAGE_TITLES[torre] ?? "Vila"}{v.alliance ? ` · [${v.alliance.tag}]` : ""}</div>
          </div>
          <div className="ml-auto md:order-last md:ml-0"><ChatButton /></div>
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
        {state.incoming.length > 0 && (
          <Link href="/guerra/" className="kv-pulse mt-2 flex items-center gap-2 rounded-lg border border-red-700 bg-red-950/70 px-3 py-1.5 text-sm text-red-100">
            <Icon name="alert" size={16} />
            {state.incoming.map((a) => `${a.from} ataca (${a.n} ninja${a.n > 1 ? "s" : ""}) em ${until(a.arrives_at, now)}`).join(" · ")} — escale a defesa!
          </Link>
        )}
      </header>

      <main className="mx-auto max-w-6xl p-3 md:p-6">{children}</main>
      <Tutorial />
      <KageClanStart />
      <ChatDock />

      {more && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setMore(false)}>
          <div className="kv-pop absolute inset-x-0 bottom-14 grid grid-cols-3 gap-2 rounded-t-2xl border-t border-stone-800 bg-stone-950 p-3" onClick={(e) => e.stopPropagation()}>
            {NAV.filter((n) => !MOBILE.includes(n.href)).map((n) => (
              <Link key={n.href} href={n.href} data-tut={`nav-${n.href}`} className={`relative flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] ${active(n.href) ? "text-red-400" : "text-stone-300"}`}>
                <Icon name={n.icon} size={22} />{n.label}
                {n.href === "/exame/" && state.exam?.live && <span className="kv-pulse ml-auto shrink-0 whitespace-nowrap rounded-full bg-red-600 px-1.5 text-[9px] font-bold text-white">AO VIVO</span>}
                {n.href === "/exame/" && risco.length > 0 && <span className="absolute right-2 top-1 rounded-full bg-red-600 px-1.5 text-[9px] font-bold text-white">{risco.length}</span>}
                {n.href === "/negocios/" && !!state.offers && <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-amber-500" />}
                {n.href === "/obra/" && state.work?.todo && <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-amber-500" />}
                {n.href === "/reserva/" && !!state.reserva && <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-amber-500" />}
                {n.href === "/guerra/" && state.incoming.length > 0 && <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-red-500" />}
              </Link>
            ))}
            <button onClick={restartTutorial} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400"><Icon name="scroll" size={22} />Tutorial</button>
            <button onClick={() => setMuted(!muted)} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400"><Icon name={muted ? "mute" : "sound"} size={22} />{muted ? "Som off" : "Som on"}</button>
            <button onClick={() => supabase().auth.signOut()} className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 py-3 text-[11px] text-stone-400"><Icon name="logout" size={22} />Sair</button>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-800 bg-stone-950/95 backdrop-blur md:hidden">
        {NAV.filter((n) => MOBILE.includes(n.href)).map((n) => (
          <Link key={n.href} href={n.href} data-tut={`nav-${n.href}`} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] ${active(n.href) ? "text-red-400" : "text-stone-500"}`}>
            <Icon name={n.icon} size={20} />{n.label}
            {n.href === "/" && state.council.length > 0 && <span className="absolute right-[30%] top-1 h-2 w-2 rounded-full bg-amber-500" />}
          </Link>
        ))}
        <button data-tut="nav-mais" onClick={() => setMore(!more)} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] ${more || NAV.some((n) => !MOBILE.includes(n.href) && active(n.href)) ? "text-red-400" : "text-stone-500"}`}>
          <Icon name="mais" size={20} />Mais
          {state.incoming.length > 0 && <span className="absolute right-[30%] top-1 h-2 w-2 rounded-full bg-red-500" />}
          {!state.incoming.length && !!(state.offers || state.reserva) && <span className="absolute right-[30%] top-1 h-2 w-2 rounded-full bg-amber-500" />}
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
  const float = (k: string) => gains.filter((g) => g.k === k).map((g) => (
    <span key={g.id} className={`kv-float pointer-events-none absolute -top-1 left-4 text-xs font-bold tabular-nums ${g.d > 0 ? "text-emerald-300" : "text-red-300"}`}>{g.d > 0 ? "+" : ""}{fmt(g.d)}</span>
  ));
  return (
    <>
      {(["ryo", "food", "wood", "stone"] as const).map((k) => {
        const n = v.master ? undefined : P?.net(k);
        const hit = gains.some((g) => g.k === k && g.d > 0);
        return (
          <Link key={k} href="/recursos/" className={`relative flex flex-col items-start leading-tight hover:opacity-80 ${hit ? "kv-bump" : ""}`}>
            <Res k={k} v={Math.floor(k === "ryo" && s.vault != null ? Math.min(liveOf(k, now), Math.max(s.vault, v.ryo)) : liveOf(k, now))} />
            <span className={`pl-5 text-[10px] tabular-nums ${n === undefined ? "text-transparent" : n < 0 ? "text-red-400" : n > 0 ? "text-emerald-400" : "text-stone-600"}`}>{n === undefined ? "·" : k === "ryo" && P?.full ? <b className="text-amber-300">cofre cheio</b> : `${fmtRate(n)}/h`}</span>
            {float(k)}
          </Link>
        );
      })}
      <Link href="/convocar/" title="Pergaminhos de convocação" className={`relative flex items-center gap-1 rounded-lg border border-orange-800/60 bg-orange-950/40 px-2 py-0.5 tabular-nums text-orange-200 hover:bg-orange-900/50 ${gains.some((g) => g.k === "scrolls" && g.d > 0) ? "kv-bump" : ""}`}>
        <Icon name="convocar" size={15} />{v.master ? "∞" : v.scrolls ?? 0}{float("scrolls")}
      </Link>
    </>
  );
}
