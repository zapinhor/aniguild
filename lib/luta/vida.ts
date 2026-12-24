// Vida nas lutas: o servidor manda sempre em % do HP de cada um; aqui ela vira número. Lutas gravadas antes do HP mostram só a %.
import { RANK_COR } from "@/lib/genes";
import type { Fighter, Hit } from "@/components/Fight";

export const hpDe = (l: { hp?: number | null }[]) => (l.length && l.every((f) => !!f.hp) ? l.reduce((s, f) => s + f.hp!, 0) : null);
const pc = (v: number) => (v > 0 ? Math.max(1, Math.round(v)) : 0);
export const vidaTxt = (v: number, max: number | null) => (max ? `${v > 0 ? Math.max(1, Math.round((max * v) / 100)) : 0}/${max} HP · ${pc(v)}%` : `${pc(v)}%`);
export const danoNum = (h: Hit, max: number | null) => (max ? Math.max(1, Math.round((h[2] * max) / 100)) : Math.round(h[2]));
// efeito dos golpes especiais (kv_move_fx)
export const EFEITO: Record<string, { l: string; d: string; c: string }> = {
  sapos: { l: "Força dos sapos", d: "Modo sábio dos sapos: golpe muito mais forte e um pouco mais de dano em toda a luta.", c: "#f59e0b" },
  cobras: { l: "Bote da serpente", d: "Modo sábio das cobras: mais velocidade, não dá para desviar e o alvo perde a vez.", c: "#a78bfa" },
  lesmas: { l: "Cura das lesmas", d: "Modo sábio das lesmas: recupera vida a cada ação, tem mais HP e corre menos risco de morrer.", c: "#5eead4" },
  portoes: { l: "Portão aberto", d: "Golpe muito mais forte, que também cobra vida de quem usa. Cada portão aberto dá mais força, fôlego e velocidade na luta inteira.", c: "#4ade80" }, byakugou: { l: "Cem Curas", d: "Recupera 10% da própria vida, até 2 vezes por luta. Uma vez por luta, o selo não deixa a pessoa cair.", c: "#c084fc" },
  renasce: { l: "O Selo Byakugou segurou o golpe", d: "O alvo ia cair, mas o selo dele se abriu e curou as feridas.", c: "#c084fc" },
  manto: { l: "Manto de chakra", d: "Golpe muito mais forte. O manto fica em volta de quem usa e corta pela metade os próximos 4 golpes recebidos.", c: "#e879f9" }, vontade: { l: "A vontade falou mais alto", d: "O alvo ia cair, mas levantou de novo.", c: "#f0abfc" },
  impacto: { l: "Impacto", d: "Tira bem mais vida.", c: "#60a5fa" }, perfura: { l: "Perfura", d: "Mais dano, não dá para desviar e ignora a defesa.", c: "#fde047" },
  queima: { l: "Queima", d: "O alvo continua perdendo vida nas 2 próximas ações dele.", c: "#fb923c" }, prende: { l: "Prende", d: "Menos dano, mas o alvo perde a vez.", c: "#c084fc" },
  escudo: { l: "Protege", d: "O próximo golpe recebido tira 40% menos.", c: "#94a3b8" }, cura: { l: "Cura", d: "Fere o adversário e recupera 10% da própria vida, até 2 vezes por luta.", c: "#4ade80" }, golpe: { l: "Golpe forte", d: "Tira um pouco mais de vida.", c: "#fca5a5" },
};
export const especial = (h?: Hit | null) => (h && h[6] && EFEITO[h[6]] ? EFEITO[h[6]] : null);
// cena de destaque: golpes de rank B para cima e os dos sábios
export const destaque = (h?: Hit | null) => (h && h[6] !== "esquiva" && (/^[BAS]$/.test(h[9] ?? "") || /sapos|cobras|lesmas|portoes|byakugou|renasce|manto|vontade/.test(h[6] ?? "")) ? { ...(especial(h) ?? { l: h[6] === "critico" ? "Golpe crítico!" : "Golpe forte", d: "", c: RANK_COR[h[9] ?? "B"] }), r: h[9] ?? null } : null);
export const selo = (h: Hit) => (h[6] === "esquiva" ? "Esquivou!" : h[6] === "critico" ? "Golpe crítico!" : h[6] === "cansado" ? "Sem chakra e sem fôlego" : h[6] === "golpe" ? "" : especial(h)?.l ?? "");
export const maxDoAlvo = (h: Hit, a: { hp?: number | null }[], b: { hp?: number | null }[]) => hpDe(h[1] === 1 ? b : a);
export const corVida = (v: number) => (v > 50 ? "#4ade80" : v > 22 ? "#facc15" : "#ef4444");
export type { Fighter };
