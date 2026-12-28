"use client";
import { NomeVila } from "@/components/Selo";
import { LOC } from "@/lib/idioma";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { rpc, supabase } from "@/lib/supabase";
import { openChat, setChat, chatUi, useChat } from "@/lib/chat";
import { tocarAvisos } from "@/lib/avisos";
import { sfx } from "@/lib/sfx";
import { COUNTRIES, COUNTRY_NAME, ago, type Country } from "@/lib/kv";
import { useGame, useNow } from "./Game";
import { Icon } from "./Icon";
import { fotoUrl } from "@/lib/passe";

type Msg = { id: number; mine: boolean; body: string; at: string; read: boolean };
type Who = { id: string; name: string; country: string; kage: string; active: boolean; avatar: string | null };
type Conv = Who & { last: string; at: string; mine: boolean; unread: number };
type Thread = Who & { blocked: boolean; messages: Msg[] };
type News = { unread: number; last: number; fresh: { id: number; from: string; name: string; body: string }[] };

const Foto = ({ w, size = 38 }: { w: Who; size?: number }) => (
  <span className="grid shrink-0 place-items-center overflow-hidden rounded-lg border-2 bg-stone-900 font-black text-stone-300" style={{ width: size, height: size, borderColor: COUNTRIES[w.country as Country]?.color ?? "#57534e" }}>
    {w.avatar ? <img src={fotoUrl(w.avatar)!} alt="" className="h-full w-full object-cover object-top" /> : w.name.replace(/^Vila (Oculta )?(d[aeo]s? )?/i, "").slice(0, 1).toUpperCase()}</span>);

export function ChatButton() {
  const { unread, open } = useChat();
  return (
    <button data-chat-abrir onClick={() => (open ? setChat({ open: false }) : openChat())} title="Mensagens de outras vilas" aria-label={unread ? `Mensagens: ${unread} não lidas` : "Mensagens"}
      className={`relative flex h-9 items-center gap-1.5 rounded-lg border px-2 ${unread ? "border-red-600 bg-red-950/70 text-red-100" : "border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500"}`}>
      <Icon name="chat" size={18} />{unread > 0 && <b data-chat-naolidas className="kv-bump rounded-full bg-red-600 px-1.5 text-[11px] text-white">{unread > 99 ? "99+" : unread}</b>}
    </button>);
}

// Toque na outra vila: quem manda avisa pelo canal ao vivo, sem passar pelo banco. O toque não leva texto nenhum, só faz o outro lado reler.
const canal = (id: string) => `kv-chat-${id}`;
async function tocar(id: string) {
  const c = supabase().channel(canal(id));
  try { await c.httpSend("novo", {}); } catch { /* a leitura de tempos em tempos pega */ } finally { supabase().removeChannel(c); }
}

// Fica sempre montado: escuta as mensagens novas (toque na hora e, por garantia, uma leitura leve de tempos em tempos) e mostra a janela
export function ChatDock() {
  const { state, toast } = useGame();
  const me = state?.village.id, { open, who, unread } = useChat();
  const last = useRef<number | null>(null), busy = useRef(false), again = useRef(false);
  const [tick, setTick] = useState(0);   // sobe quando chega algo: a janela aberta relê

  const check = useCallback(async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    try {
      do {
        again.current = false;
        const n = await rpc<News>("kv_chat_news", { p_after: last.current });
        const novo = last.current !== null && n.last > last.current; last.current = Math.max(last.current ?? 0, n.last);
        const u = chatUi(), lendo = (id: string) => u.open && u.who === id && document.visibilityState === "visible";
        const fora = n.fresh.filter((f) => !lendo(f.from));
        if (novo) setTick((t) => t + 1);
        if (n.fresh.some((f) => lendo(f.from))) sfx.tick();
        if (fora.length) {
          tocarAvisos(["chat"]);
          const por = new Map(fora.map((f) => [f.from, f]));
          por.forEach((f) => toast(`${f.name}: ${f.body}`, "info", { icon: "chat", go: () => openChat(f.from) }));
        }
        setChat({ unread: n.unread - (n.fresh.length - fora.length) });
      } while (again.current);
    } catch { /* tenta de novo na próxima volta */ } finally { busy.current = false; }
  }, [toast]);

  useEffect(() => {
    if (!me) return;
    last.current = null; setChat({ unread: 0, open: false, who: null }); check();
    // vários toques seguidos viram no máximo uma leitura a cada 2 s
    let espera: ReturnType<typeof setTimeout> | null = null, ult = 0;
    const ch = supabase().channel(canal(me)).on("broadcast", { event: "novo" }, () => { if (!espera) espera = setTimeout(() => { espera = null; ult = Date.now(); check(); }, Math.max(0, ult + 2000 - Date.now())); }).subscribe();
    const t = setInterval(check, 60000);
    const back = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", back);
    return () => { supabase().removeChannel(ch); clearInterval(t); if (espera) clearTimeout(espera); document.removeEventListener("visibilitychange", back); };
  }, [me, check]);
  // conversa aberta: leitura mais frequente
  useEffect(() => { if (!open || !who) return; const t = setInterval(() => { if (document.visibilityState === "visible") check(); }, 10000); return () => clearInterval(t); }, [open, who, check]);
  // o título da aba do navegador mostra as não lidas
  useEffect(() => { const base = document.title.replace(/^\(\d+\+?\) /, ""); document.title = unread ? `(${unread}) ${base}` : base; }, [unread]);
  useEffect(() => { if (!open) return; const f = (e: KeyboardEvent) => { if (e.key === "Escape") setChat({ open: false }); }; document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f); }, [open]);

  if (!open) return null;
  return (
    <div data-chat role="dialog" aria-label="Mensagens" className="kv-pop fixed inset-0 z-[60] flex flex-col border-stone-700 bg-stone-950 shadow-2xl md:inset-auto md:bottom-4 md:right-4 md:h-[min(560px,calc(100vh-110px))] md:w-[370px] md:overflow-hidden md:rounded-2xl md:border">
      {who ? <Conversa key={who} id={who} tick={tick} onRead={check} /> : <Lista tick={tick} />}
    </div>);
}

const Fechar = () => <button aria-label="Fechar mensagens" onClick={() => setChat({ open: false })} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-2xl leading-none text-stone-400 hover:bg-stone-800">×</button>;

function Lista({ tick }: { tick: number }) {
  const { toast } = useGame(); const now = useNow();
  const [l, setL] = useState<Conv[] | null>(null);
  useEffect(() => { rpc<Conv[]>("kv_chat_list").then(setL).catch((e) => { toast(e.message, "err"); setL((x) => x ?? []); }); }, [tick, toast]);
  return (<>
    <header className="flex items-center gap-2 border-b border-stone-800 bg-stone-900 p-2 pl-4"><Icon name="chat" className="text-orange-300" /><b className="flex-1">Mensagens</b><Fechar /></header>
    <div className="flex-1 overflow-y-auto p-2">
      {!l ? <p className="p-3 text-sm text-stone-500">Carregando…</p> : !l.length ? (
        <div className="grid h-full place-content-center gap-3 px-6 text-center text-sm text-stone-400"><p>Nenhuma conversa ainda. No Mapa, toque em uma vila e escolha <b className="text-stone-200">Abrir chat</b>.</p>
          <Link href="/mapa/" onClick={() => setChat({ open: false })} className="btn">Ir para o Mapa</Link></div>
      ) : l.map((c) => (
        <button key={c.id} onClick={() => openChat(c.id)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-stone-900">
          <Foto w={c} /><span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><b className="flex min-w-0 text-sm"><NomeVila name={c.name} id={c.id} /></b><span className="ml-auto shrink-0 text-[10px] text-stone-500">{ago(c.at, now)}</span></span>
            <span className={`block truncate text-xs ${c.unread ? "font-semibold text-stone-100" : "text-stone-500"}`}>{c.mine ? <span>Você: </span> : null}<span translate="no">{c.last}</span></span></span>
          {c.unread > 0 && <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{c.unread}</span>}
        </button>))}
    </div></>);
}

const hhmm = (x: string) => new Date(x).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
const dia = (x: string) => { const d = new Date(x), h = new Date(), o = new Date(h.getTime() - 86400000); return d.toDateString() === h.toDateString() ? "Hoje" : d.toDateString() === o.toDateString() ? "Ontem" : d.toLocaleDateString(LOC, { day: "numeric", month: "long" }); };

function Conversa({ id, tick, onRead }: { id: string; tick: number; onRead: () => void }) {
  const { toast } = useGame();
  const [t, setT] = useState<Thread | null>(null), [old, setOld] = useState<Msg[]>([]), [fim, setFim] = useState(false), [txt, setTxt] = useState(""), [envia, setEnvia] = useState(false), [sure, setSure] = useState(false);
  const box = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null), perto = useRef(true), alto = useRef(0);
  const load = useCallback(async () => {
    try { const r = await rpc<Thread>("kv_chat_open", { p_with: id }); setT((p) => { if (p && r.messages[0] && p.messages[0] && r.messages[0].id > p.messages[0].id) setOld((o) => { const has = new Set([...o, ...r.messages].map((m) => m.id)); return [...o, ...p.messages.filter((m) => !has.has(m.id))]; }); return r; }); if (r.messages.length < 40) setFim(true); onRead(); }
    catch (e) { toast((e as Error).message, "err"); }
  }, [id, onRead, toast]);
  // "visto" da outra vila também aparece: relê a cada 20 s com a conversa aberta
  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => { const i = setInterval(() => { if (document.visibilityState === "visible") load(); }, 20000); return () => clearInterval(i); }, [load]);
  useEffect(() => { if (window.matchMedia("(min-width: 768px)").matches) campo.current?.focus(); }, [t?.id]);
  const all = t ? [...old, ...t.messages.filter((m) => !old.some((o) => o.id === m.id))] : [];
  useLayoutEffect(() => { const b = box.current; if (!b) return; if (alto.current) { b.scrollTop = b.scrollHeight - alto.current; alto.current = 0; } else if (perto.current) b.scrollTop = b.scrollHeight; }, [all.length]);

  const antes = async () => {
    try { const r = await rpc<Thread>("kv_chat_open", { p_with: id, p_before: all[0].id }); alto.current = box.current ? box.current.scrollHeight - box.current.scrollTop : 0; if (r.messages.length < 40) setFim(true); setOld((o) => [...r.messages, ...o]); }
    catch (e) { toast((e as Error).message, "err"); }
  };
  const mandar = async () => {
    const b = txt.trim(); if (!b || envia) return;
    setEnvia(true);
    try { const m = await rpc<Msg>("kv_chat_send", { p_to: id, p_body: b }); tocar(id); perto.current = true; setTxt(""); sfx.click(); setT((p) => p && { ...p, messages: [...p.messages.filter((x) => x.id !== m.id), m] }); }
    catch (e) { sfx.error(); toast((e as Error).message, "err"); } finally { setEnvia(false); campo.current?.focus(); }
  };
  const bloquear = async (on: boolean) => { setSure(false); try { await rpc("kv_chat_block", { p_with: id, p_on: on }); toast(on ? "Vila bloqueada: ela não consegue mais te mandar mensagens." : "Vila desbloqueada.", "ok"); load(); } catch (e) { toast((e as Error).message, "err"); } };

  return (<>
    <header className="flex items-center gap-2 border-b border-stone-800 bg-stone-900 p-2">
      <button aria-label="Voltar para as conversas" onClick={() => openChat()} className="grid h-9 w-8 shrink-0 place-items-center rounded-lg text-xl text-stone-400 hover:bg-stone-800">‹</button>
      {t && <Foto w={t} size={34} />}
      <div className="min-w-0 flex-1 leading-tight"><b className="flex text-sm">{t ? <NomeVila name={t.name} id={t.id} /> : "Abrindo…"}</b>{t && <span className="block truncate text-[11px] text-stone-500">Kage {t.kage} · {COUNTRY_NAME[t.country]}</span>}</div>
      {t && <button onClick={() => (t.blocked ? bloquear(false) : setSure(true))} className="shrink-0 rounded-lg px-2 py-1 text-[11px] text-stone-500 hover:bg-stone-800 hover:text-stone-200">{t.blocked ? "Desbloquear" : "Bloquear"}</button>}
      <Fechar />
    </header>
    {sure && <div className="flex items-center gap-2 border-b border-red-900 bg-red-950/60 p-2 text-xs"><span className="flex-1">Bloquear {t?.name}? Ela não vai mais conseguir te escrever.</span><button className="btn-ghost btn-sm" onClick={() => setSure(false)}>Não</button><button className="btn btn-sm" onClick={() => bloquear(true)}>Bloquear</button></div>}
    <div ref={box} data-chat-msgs onScroll={(e) => { const b = e.currentTarget; perto.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80; }} className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
      {t && !fim && all.length > 0 && <button onClick={antes} className="mx-auto block rounded-full border border-stone-700 px-3 py-1 text-[11px] text-stone-400">Ver mensagens anteriores</button>}
      {!t ? <p className="text-sm text-stone-500">Carregando…</p> : !all.length && <p className="grid h-full place-content-center px-6 text-center text-sm text-stone-500">Mande a primeira mensagem. Só vocês dois leem esta conversa.</p>}
      {all.map((m, i) => {
        const p = all[i - 1], novoDia = !p || dia(p.at) !== dia(m.at), ultimo = m.mine && !all.slice(i + 1).some((x) => x.mine);
        return (<div key={m.id}>
          {novoDia && <div className="my-2 text-center text-[10px] font-semibold uppercase tracking-wider text-stone-600">{dia(m.at)}</div>}
          <div className={`flex ${m.mine ? "justify-end" : "justify-start"} ${p && p.mine !== m.mine && !novoDia ? "mt-2" : ""}`}>
            <div className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-3 py-1.5 text-sm [overflow-wrap:anywhere] ${m.mine ? "rounded-br-md bg-orange-800 text-orange-50" : "rounded-bl-md bg-stone-800 text-stone-100"}`}><span translate="no">{m.body}</span>
              <span className={`ml-2 inline-block align-bottom text-[10px] ${m.mine ? "text-orange-200/80" : "text-stone-400"}`}>{hhmm(m.at)}{ultimo && m.read ? " · visto" : ""}</span></div></div></div>);
      })}
    </div>
    {t && (t.blocked ? <p className="border-t border-stone-800 p-3 text-center text-xs text-stone-500">Você bloqueou essa vila.</p> : !t.active ? <p className="border-t border-stone-800 p-3 text-center text-xs text-stone-500">Essa vila não existe mais.</p> : (
      <form onSubmit={(e) => { e.preventDefault(); mandar(); }} className="flex items-end gap-2 border-t border-stone-800 bg-stone-900 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <textarea ref={campo} value={txt} onChange={(e) => setTxt(e.target.value)} maxLength={500} rows={Math.min(4, Math.max(1, txt.split("\n").length, Math.ceil(txt.length / 36)))} placeholder={`Mensagem para ${t.name}`} aria-label="Mensagem"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }} className="input min-h-10 flex-1 resize-none text-base md:text-sm" />
        <button className="btn h-10 shrink-0" disabled={!txt.trim() || envia}>Enviar</button>
      </form>))}
  </>);
}
