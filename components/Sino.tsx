"use client";
// Sino de avisos. Não consulta o servidor por conta própria: usa o registro que a leitura normal da vila já traz.
// O tempo real vem de um sinal vazio mandado pelo banco; cada sinal só adianta essa mesma leitura, com intervalo mínimo e teto.
import { TextoClas } from "./NomeCla";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AVISOS, avisoDe } from "@/lib/avisos";
import { setChat } from "@/lib/chat";
import { ago, type LogEntry } from "@/lib/kv";
import { selos } from "@/lib/nav";
import { rpc, supabase } from "@/lib/supabase";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { semCla } from "./KageClan";

const FORA = ["convocacao", "codigo"];   // o próprio jogador acabou de fazer e viu na tela
const GRUPOS: { id: string; nome: string; kinds: string[] | null }[] = [
  { id: "tudo", nome: "Tudo", kinds: null },
  { id: "negocios", nome: "Negócios", kinds: ["negocio", "leilao", "aposta", "mercado", "rota", "presente", "reserva", "reliquiamundo"] },
  { id: "guerra", nome: "Guerra e perdas", kinds: ["guerra", "golpe", "ameaca", "besta", "jin", "morte", "desercao"] },
  { id: "ninjas", nome: "Ninjas", kinds: ["missao", "expedicao", "exame", "academia", "treino", "sabio", "reliquia", "pergaminho", "lendario", "kage", "olho", "selo", "portao", "dote"] },
];
const IR: Record<string, string> = { apoio: "/apoie/?aba=imagens", passe: "/passe/", mercado: "/mercado/", missao: "/missoes/", expedicao: "/expedicoes/", exame: "/exame/", povo: "/", guerra: "/guerra/", morte: "/moradores/", chegada: "/moradores/", familia: "/moradores/", casamento: "/casamentos/", obra: "/construcoes/", academia: "/academia/", hospital: "/hospital/", kage: "/kage/",
  diplomacia: "/diplomacia/", negocio: "/negocios/", reserva: "/reserva/", leilao: "/leilao/", pais: "/obra/", besta: "/bestas/", lendario: "/lendarios/", pergaminho: "/convocar/", reliquia: "/reliquias/", temporada: "/#temporada", olho: "/moradores/?grupo=olho", poder: "/poderes/", dote: "/clas/" };
const REL = "/negocios/?aba=reliquias", destino = (l: LogEntry) => l.kind === "jin" ? "/jinchuuriki/" : l.kind === "reliquiamundo" ? `${REL}&n=${l.id}` : l.kind === "negocio" && /aba Relíquias/.test(l.text) ? `${REL}&n=${l.id}` : l.kind === "apoio" && !/imagem/i.test(l.text) ? "/apoie/" : IR[avisoDe(l.kind)] ?? "/";
const chave = (id: string) => `kv-sino:${id}`;
const lerVisto = (id: string) => { try { const n = Number(localStorage.getItem(chave(id))); return n > 0 ? n : null; } catch { return null; } };
const MIN = 8000, JANELA = 600_000, TETO = 30;   // no máximo uma leitura adiantada a cada 8 s e 30 a cada 10 minutos; depois disso vale o ritmo normal

function useSinal(id: string | undefined, refresh: (quieto?: boolean) => Promise<unknown>) {
  const ref = useRef(refresh); ref.current = refresh;
  useEffect(() => {
    if (!id) return;
    let espera: ReturnType<typeof setTimeout> | null = null, feitas: number[] = [];
    const ch = supabase().channel(`kv-aviso-${id}`).on("broadcast", { event: "novo" }, () => {
      if (espera || document.visibilityState !== "visible") return;   // aba escondida: ela já relê quando o jogador volta
      const agora = Date.now(); feitas = feitas.filter((t) => agora - t < JANELA);
      if (feitas.length >= TETO) return;
      // um aviso para todas as vilas não pode fazer todo mundo ler no mesmo instante
      espera = setTimeout(() => { espera = null; feitas.push(Date.now()); ref.current(true); }, Math.max(300 + Math.random() * 1500, (feitas.at(-1) ?? 0) + MIN - agora));
    }).subscribe();
    return () => { supabase().removeChannel(ch); if (espera) clearTimeout(espera); };
  }, [id]);
}

export function Sino() {
  const { state, refresh } = useGame(), id = state?.village.id, log = useMemo(() => (state?.log ?? []).filter((l) => !FORA.includes(l.kind)), [state?.log]);
  const [aberto, setAberto] = useState(false), [visto, setVisto] = useState<number | null>(null), [marca, setMarca] = useState(0), topo = state?.log[0]?.id ?? 0;
  useSinal(id, refresh);
  useEffect(() => { setAberto(false); setVisto(id ? lerVisto(id) : null); }, [id]);
  const grava = useCallback((n: number) => { if (!id) return; setVisto(n); try { localStorage.setItem(chave(id), String(n)); } catch { /* sem espaço: volta a contar na próxima visita */ } }, [id]);
  useEffect(() => { if (id && topo && lerVisto(id) === null) grava(topo); }, [id, topo, grava]);   // primeira vez: começa do zero
  useEffect(() => { if (aberto && topo > (visto ?? 0)) grava(topo); }, [aberto, topo, visto, grava]);
  const n = visto === null ? 0 : log.filter((l) => l.id > visto).length, neg = visto !== null && log.some((l) => l.id > visto && l.kind === "negocio");
  const fechar = useCallback(() => setAberto(false), []);
  const abrir = () => { if (aberto) return setAberto(false); setMarca(visto ?? topo); setChat({ open: false }); setAberto(true); };
  return (<>
    <button data-sino onClick={abrir} title="Notificações" aria-expanded={aberto} aria-label={n ? `Notificações: ${n} novas` : "Notificações"}
      className={`relative flex h-9 items-center gap-1.5 rounded-lg border px-2 ${n ? neg ? "border-amber-500 bg-amber-950/70 text-amber-100" : "border-red-600 bg-red-950/70 text-red-100" : "border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500"}`}>
      <Icon name="sino" size={18} />{n > 0 && <b key={n} data-sino-n className={`kv-bump rounded-full px-1.5 text-[11px] text-white ${neg ? "bg-amber-600" : "bg-red-600"}`}>{n >= log.length && n > 30 ? `${n}+` : n}</b>}
    </button>
    {aberto && state && createPortal(<Painel log={log} marca={marca} fundo={state.log.at(-1)?.id ?? 0} fechar={fechar} />, document.body)}</>);
}

function Painel({ log, marca, fundo, fechar }: { log: LogEntry[]; marca: number; fundo: number; fechar: () => void }) {
  const { state, toast } = useGame(), now = useNow(), s = state!;
  const [g, setG] = useState("tudo"), [velhos, setVelhos] = useState<LogEntry[]>([]), [fim, setFim] = useState(false), [busca, setBusca] = useState(false), pedido = useRef(0);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); }; document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f); }, [fechar]);
  const kinds = GRUPOS.find((x) => x.id === g)!.kinds, espera = Object.entries(selos(s, semCla(s)));
  // o começo da lista é o registro vivo; os antigos emendam a partir do ponto em que foram pedidos
  const lista = useMemo(() => { const m = new Map<number, LogEntry>(); [...log, ...velhos].forEach((l) => m.set(l.id, l)); return [...m.values()].filter((l) => !kinds || kinds.includes(l.kind)).sort((a, b) => b.id - a.id); }, [log, velhos, kinds]);
  const troca = (x: string) => { pedido.current++; setG(x); setVelhos([]); setFim(false); setBusca(false); };
  const mais = async () => {
    const meu = ++pedido.current; setBusca(true);
    try { const r = await rpc<LogEntry[]>("kv_avisos", { p_before: velhos.at(-1)?.id ?? fundo, p_kinds: kinds }); if (meu !== pedido.current) return; setVelhos((v) => [...v, ...r]); if (r.length < 30) setFim(true); }
    catch (e) { toast((e as Error).message, "err"); } finally { if (meu === pedido.current) setBusca(false); }
  };
  return (<>
    <button aria-label="Fechar notificações" tabIndex={-1} onClick={fechar} className="fixed inset-0 z-[59] hidden cursor-default md:block" />
    <div data-sino-painel role="dialog" aria-label="Notificações" className="fixed inset-0 z-[60] flex flex-col bg-stone-950 text-sm shadow-2xl md:inset-auto md:right-4 md:top-14 md:h-[min(620px,calc(100vh-80px))] md:w-[400px] md:overflow-hidden md:rounded-2xl md:border md:border-stone-700">
      <header className="flex items-center gap-2 border-b border-stone-800 bg-stone-900 p-2 pl-4"><Icon name="sino" className="text-orange-300" /><b className="flex-1">Notificações</b><button aria-label="Fechar" onClick={fechar} className="grid h-9 w-9 place-items-center rounded-lg text-2xl leading-none text-stone-400 hover:bg-stone-800">×</button></header>
      <div className="flex gap-1.5 overflow-x-auto border-b border-stone-800 p-2">{GRUPOS.map((x) => <button key={x.id} data-grupo={x.id} aria-pressed={g === x.id} onClick={() => troca(x.id)} className={`chip shrink-0 ${g === x.id ? "chip-on" : ""}`}>{x.nome}</button>)}</div>
      <div className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-2">
        {g === "tudo" && espera.length > 0 && <section className="mb-2 rounded-xl border border-amber-900/70 bg-amber-950/20 p-1.5"><h3 className="px-1.5 pb-1 text-xs font-bold text-amber-200">Esperando por você</h3>
          {espera.map(([h, x]) => <Link key={h} href={h} onClick={fechar} className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-xs hover:bg-amber-950/50"><span className="min-w-0 flex-1">{x.title}</span>{x.n ? <b className="rounded-full bg-amber-600 px-1.5 text-[11px] text-white">{x.n}</b> : <span className="text-amber-300">ver</span>}</Link>)}</section>}
        {lista.map((l) => { const a = avisoDe(l.kind), novo = l.id > marca, neg = l.kind === "negocio"; return (
          <Link key={l.id} href={destino(l)} onClick={fechar} data-aviso={l.kind} className={`flex gap-2.5 rounded-lg border-l-2 p-2 hover:bg-stone-900 ${novo ? "bg-stone-900/80" : ""} ${neg ? "border-amber-500" : novo ? "border-orange-600" : "border-transparent"}`}>
            <Icon name={AVISOS[a].icon} size={17} className={`mt-0.5 shrink-0 ${neg ? "text-amber-300" : a === "morte" || a === "guerra" ? "text-red-400" : "text-orange-300"}`} />
            <span className="min-w-0 flex-1"><span className={`block [overflow-wrap:anywhere] ${novo ? "text-stone-100" : "text-stone-300"}`}><TextoClas t={l.text} /></span><span className="text-[11px] text-stone-500">{AVISOS[a].nome} · {ago(l.at, now)}</span></span>
          </Link>); })}
        {!lista.length && <p className="p-4 text-center text-stone-500">{fim ? "Nada por aqui ainda." : "Nada nos avisos mais recentes."}</p>}
        {!fim && fundo > 0 && <button data-sino-mais disabled={busca} onClick={mais} className="btn-ghost btn-sm w-full">{busca ? "Buscando…" : "Ver mais antigas"}</button>}
      </div>
    </div></>);
}
