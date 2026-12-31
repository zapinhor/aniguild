"use client";
// Site fechado até o reset: a contagem cobre o jogo inteiro e nada do jogo é carregado por baixo.
// Quem manda é o servidor (kv_0123): ele recusa tudo até a temporada virar; esta tela só conta o tempo e espera a resposta.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FECHOU, supabase } from "@/lib/supabase";
import "./fechado.css";

const RESET = Date.UTC(2027, 0, 1, 3), IMG = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/arte/fundos/reset.webp`;
const DURA = 6200, MONTA = 2600;   // a abertura inteira, e quando o jogo começa a carregar por baixo dela
type Fase = "fechado" | "abrindo" | "aberto";
type Abertura = { fechado: boolean; fim: string | null; agora: string };
const naTela = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Fechado({ children }: { children: React.ReactNode }) {
  const [fase, setFase] = useState<Fase | null>(null), [monta, setMonta] = useState(false);
  naTela(() => {
    setFase(Date.now() < RESET ? "fechado" : "aberto");
    const f = () => setFase((x) => (x === "abrindo" ? x : "fechado")); window.addEventListener(FECHOU, f); return () => window.removeEventListener(FECHOU, f);
  }, []);
  // com o relógio do aparelho atrasado, a página pode começar fechada depois da hora: aí entra direto, sem a cena
  const abre = useCallback((cena: boolean) => setFase(cena ? "abrindo" : "aberto"), []);
  useEffect(() => {
    if (fase !== "abrindo") { setMonta(false); return; }
    const a = setTimeout(() => setMonta(true), MONTA), b = setTimeout(() => setFase("aberto"), DURA); return () => { clearTimeout(a); clearTimeout(b); };
  }, [fase]);
  if (!fase) return null;
  return <>{(fase === "aberto" || monta) && children}{fase !== "aberto" && <Contagem abrindo={fase === "abrindo"} abre={abre} />}</>;
}

function Contagem({ abrindo, abre }: { abrindo: boolean; abre: (cena: boolean) => void }) {
  const [agora, setAgora] = useState(() => Date.now()), [fim, setFim] = useState(RESET), dif = useRef(0), falta = Math.max(0, Math.ceil((fim - agora) / 1000)), zero = falta === 0;
  useEffect(() => { const t = setInterval(() => setAgora(Date.now() + dif.current), 250); return () => clearInterval(t); }, []);
  useEffect(() => { const o = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden"; return () => { document.documentElement.style.overflow = o; }; }, []);
  const zerou = useRef(false), perguntou = useRef(false); zerou.current = zero;
  // pergunta ao servidor ao abrir e de 5 em 5 minutos; depois do zero, a cada poucos segundos, cada aparelho num instante diferente
  useEffect(() => {
    if (abrindo) return;
    let vivo = true, t: ReturnType<typeof setTimeout>, n = 0;
    const pergunta = async () => {
      const i = Date.now(), corte = new AbortController(), lim = setTimeout(() => corte.abort(), 12000); let foi = false;
      try {
        const { data } = await supabase().rpc("kv_abertura").abortSignal(corte.signal), r = data as Abertura | null;
        if (!vivo) return;
        if (r) { foi = true; dif.current = Date.parse(r.agora) - (i + Date.now()) / 2; if (r.fim) setFim(Date.parse(r.fim)); if (!r.fechado) return abre(zerou.current && Date.now() + dif.current - RESET < 3600000); }
      } catch { /* sem resposta: a contagem segue pelo relógio do aparelho */ } finally { clearTimeout(lim); }
      if (vivo) t = setTimeout(pergunta, zerou.current ? (n++ < 20 ? 2500 : 8000) + Math.random() * 1500 : foi ? 300000 : 20000 + Math.random() * 10000);
    };
    t = setTimeout(pergunta, zero && perguntou.current ? 1500 + Math.random() * 1500 : 0); perguntou.current = true;
    const volta = () => { if (document.visibilityState === "visible") { clearTimeout(t); t = setTimeout(pergunta, 300); } };
    document.addEventListener("visibilitychange", volta); return () => { vivo = false; clearTimeout(t); document.removeEventListener("visibilitychange", volta); };
  }, [zero, abrindo, abre]);
  const p = [Math.floor(falta / 3600), Math.floor(falta / 60) % 60, falta % 60], nomes = ["horas", "minutos", "segundos"];
  return (
    <div className="kv-fec" data-fechado={abrindo ? "abrindo" : zero ? "zero" : "contando"}>
      {abrindo && <div className="kv-fec-novo"><div className="kv-fec-titulo font-ninja"><b>Temporada 1</b><span>Um novo mundo começa agora</span></div></div>}
      {["a", "b"].map((m) => <div key={m} className={`kv-fec-metade kv-fec-${m}`} aria-hidden={m === "b"}>{(m === "a" || abrindo) && <div className="kv-fec-cena" style={{ backgroundImage: `url(${IMG})` }}><i className="kv-fec-lua" /><i className="kv-fec-selo" />{(zero || abrindo) && <><i className="kv-fec-anel" /><i className="kv-fec-anel" /><i className="kv-fec-anel" /></>}</div>}</div>)}
      <div className="kv-fec-brasas" aria-hidden>{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 5) % 100}%`, animationDelay: `${-(i * 1.7) % 11}s`, animationDuration: `${8 + (i * 5) % 7}s`, width: 2 + (i % 3), height: 2 + (i % 3) }} />)}</div>
      {abrindo ? <><svg className="kv-fec-racha" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><path d="M51 0 49.2 7 50.6 11 48.4 21 49.6 26 49 34 51.3 43 50.2 49 51.6 57 49.4 66 50.1 71 48.6 81 50.4 90 49.7 100" /></svg><div className="kv-fec-clarao" /></> : (
        <div className="kv-fec-texto">
          <div className="kv-fec-relogio"><h1 className="font-ninja">Reset</h1>
          <div role="timer" className="kv-fec-tempo font-ninja" data-falta={falta}>{p.map((n, i) => <span key={i}><b translate="no">{String(n).padStart(2, "0").split("").map((d, j) => <i key={j}>{d}</i>)}</b><small>{nomes[i]}</small></span>)}</div></div>
          <p>{zero ? "Recomeçando o mundo. Fique nesta página." : "O jogo está fechado. A Temporada 1 abre à meia-noite de 1º de janeiro, horário de Brasília."}</p>
        </div>)}
    </div>);
}
