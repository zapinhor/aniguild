"use client";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import type { GameState } from "@/lib/kv";

// Tutorial guiado: cada passo leva à tela certa, acende o lugar onde clicar e avança sozinho quando o jogador cumpre a tarefa.
type Step = { title: string; text: string; page: string; target?: string; done?: (s: GameState) => boolean };
const adults = (s: GameState) => s.residents.filter((r) => r.status === "morador" && r.age >= 16);
const STEPS: Step[] = [
  { title: "Bem-vindo, Kage!", page: "/", target: "aprovacao", text: "Você comanda uma vila ninja que vive sozinha: as crianças crescem 4 anos por dia real até os 12, os jovens 2 por dia até os 25, e os adultos 1. Seu trabalho é manter o povo feliz. Esta barra é a sua aprovação — se cair abaixo de 15% por 3 dias, você sofre um golpe." },
  { title: "Comida primeiro", page: "/moradores/", target: "lista-moradores", text: "Toque num morador adulto e escolha Agricultor. Faça isso com 2 moradores para a vila não passar fome.",
    done: (s) => adults(s).filter((r) => r.job === "agricultor" || r.job === "pescador").length >= 2 },
  { title: "Um construtor", page: "/moradores/", target: "lista-moradores", text: "Agora escolha outro morador e coloque como Construtor. Sem construtor, nada é construído.",
    done: (s) => adults(s).some((r) => r.job === "construtor") },
  { title: "Construa uma casa", page: "/construcoes/", target: "build-casa", text: "Cada casa abriga 12 pessoas; com a vila cheia, ninguém novo entra. Toque em Construir — a primeira fica pronta em poucos minutos.", done: (s) => s.village.tutorial >= 1 },
  { title: "Viajantes", page: "/", target: "viajantes", text: "Viajantes chegam na entrada da vila — às vezes personagens do anime! Veja os atributos e o clã e aceite ou recuse um.", done: (s) => s.village.tutorial >= 2 },
  { title: "Casamentos", page: "/casamentos/", target: "casais", text: "Case um casal: os filhos herdam atributos dos pais e a kekkei genkai do clã. Assim sua vila fica mais forte a cada geração.", done: (s) => s.village.tutorial >= 3 },
  { title: "Seus 15 ninjas", page: "/moradores/", target: "lista-moradores", text: "Sua vila começa com 15 ninjas: 3 jounins, 4 chunins e 8 genins. Eles são a base das equipes, da academia e da defesa. Cada um tem um treino de 0 a 100%: quem completa fica muito mais forte antes de subir de patente." },
  { title: "Diretor e professores", page: "/academia/", target: "professor", text: "Escolha pelo menos um professor (cabem 3 e um diretor). Um chunin ou o próprio Kage servem bem: guarde os jounins para liderar equipes. Quanto melhor o Ensino, mais fortes os genins se formam.", done: (s) => !!s.village.professor_id },
  { title: "Equipe 1 e formatura", page: "/academia/", target: "equipes", text: "Toque em Montar equipe: 1 jounin + 3 genins = Equipe 1. Dá para montar mais de uma. Três estudantes também já podem se formar: espere os 100% de preparo de cada um para sair mais forte.", done: (s) => s.teams.length > 0 },
  { title: "Primeira missão", page: "/missoes/", target: "missoes-lista", text: "Escolha a missão rank D de 5 minutos, toque na Equipe 1 e envie. Missões trazem ryō e aceleram o treino. Jounins também podem sair sozinhos em Grupo livre.", done: (s) => s.missions.length > 0 },
  { title: "Impostos e festivais", page: "/", target: "imposto", text: "Imposto alto enche o cofre, mas deixa o povo infeliz. Festivais custam caro e alegram todo mundo. Fique de olho no Conselho: os moradores fazem pedidos." },
  { title: "Torre do Kage", page: "/construcoes/", target: "build-torre", text: "Subir a Torre libera o mundo: nível 2 mercado, 3 expedições, 4 guerra, 5 alianças e lendários, 6 conquista de regiões." },
  { title: "O mundo ninja", page: "/mapa/", target: "mapa", text: "Este é o mapa. Toque num país para ver as vilas dos outros jogadores, os recursos típicos, os clãs e os locais de exploração." },
  { title: "Mercado", page: "/mercado/", target: "mercado", text: "Cada país produz um recurso raro (ferro, ervas, sal...). Compre e venda com outros jogadores aqui para construir o que falta." },
  { title: "Lendários", page: "/lendarios/", target: "lendarios", text: "Personagens famosos do anime aparecem pelo mundo. Vença a prova (duelo, enigma, cura...) e ele vira morador da sua vila!" },
];
const KEY = "kv-tut";

export function useTutorial() {
  const [i, setI] = useState<number>(-1);
  useEffect(() => {
    const load = () => setI(Number(localStorage.getItem(KEY) ?? 0));
    load(); window.addEventListener("kv-tut", load); return () => window.removeEventListener("kv-tut", load);
  }, []);
  return i;
}
export function restartTutorial() { localStorage.setItem(KEY, "0"); window.dispatchEvent(new Event("kv-tut")); }
function setStep(n: number) { localStorage.setItem(KEY, String(n)); window.dispatchEvent(new Event("kv-tut")); }

export function Tutorial() {
  const { state } = useGame();
  const path = usePathname() ?? "/";
  const router = useRouter();
  const i = useTutorial();
  const [min, setMin] = useState(false);
  const step = i >= 0 && i < STEPS.length ? STEPS[i] : null;
  const here = step ? (step.page === "/" ? path === "/" : path.startsWith(step.page.replace(/\/$/, ""))) : false;

  // avança sozinho os passos já cumpridos
  useEffect(() => {
    if (!state || i < 0 || i >= STEPS.length) return;
    let n = i;
    while (n < STEPS.length && STEPS[n].done?.(state)) n++;
    if (n !== i) setStep(n);
  }, [state, i]);

  // acende o alvo (na tela certa) ou o item do menu que leva até ela
  const sel = useMemo(() => !step ? null : here ? `[data-tut="${step.target}"]` : `[data-tut~="nav-${step.page}"]`, [step, here]);
  useEffect(() => {
    if (!sel || min) return;
    let els: Element[] = [];
    const apply = () => {
      els.forEach((e) => e.classList.remove("kv-tut-glow"));
      els = [...document.querySelectorAll(sel)].filter((e) => (e as HTMLElement).offsetParent !== null);
      if (!els.length && !here) els = [...document.querySelectorAll('[data-tut="nav-mais"]')].filter((e) => (e as HTMLElement).offsetParent !== null);
      els.forEach((e) => e.classList.add("kv-tut-glow"));
    };
    apply();
    const t = setInterval(apply, 800);
    return () => { clearInterval(t); els.forEach((e) => e.classList.remove("kv-tut-glow")); };
  }, [sel, here, min, path]);

  if (!step || !state) return null;
  const last = i === STEPS.length - 1;
  if (min) return (
    <button onClick={() => setMin(false)} className="fixed bottom-20 right-3 z-50 flex items-center gap-2 rounded-full border border-amber-600 bg-amber-950/95 px-3 py-2 text-xs font-bold text-amber-200 shadow-xl md:bottom-4">
      <Icon name="scroll" size={14} />Tutorial {i + 1}/{STEPS.length}
    </button>
  );
  return (
    <div className="kv-pop fixed inset-x-2 bottom-[4.5rem] z-50 rounded-2xl border border-amber-600 bg-stone-950/95 p-4 shadow-2xl backdrop-blur md:inset-x-auto md:bottom-4 md:right-4 md:w-96">
      <div className="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-400">
        <Icon name="scroll" size={14} />Tutorial · {i + 1}/{STEPS.length}
        <button onClick={() => setMin(true)} className="ml-auto text-stone-500 hover:text-stone-200" title="Minimizar">—</button>
      </div>
      <div className="mb-2 h-1 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-amber-500 transition-all" style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></div>
      <div className="font-bold">{step.title}</div>
      <p className="mt-1 text-sm text-stone-300">{step.text}</p>
      {!here && <p className="mt-1 text-xs text-amber-300">O item que brilha no menu leva até lá.</p>}
      <div className="mt-3 flex items-center gap-2">
        {!here ? <button className="btn btn-sm" onClick={() => router.push(step.page)}>Me leve lá</button>
          : !step.done ? <button className="btn btn-sm" onClick={() => setStep(i + 1)}>{last ? "Concluir" : "Entendi"}</button>
          : <span className="flex items-center gap-1 text-xs text-stone-400"><span className="h-2 w-2 animate-ping rounded-full bg-amber-400" />Faça a tarefa para continuar</span>}
        {i > 0 && <button className="text-xs text-stone-500 hover:text-stone-200" onClick={() => setStep(i - 1)}>voltar</button>}
        <button className="ml-auto text-xs text-stone-500 hover:text-red-300" onClick={() => confirm("Pular o tutorial? Dá para rever no menu.") && setStep(STEPS.length)}>pular</button>
      </div>
    </div>
  );
}
