// Jinchuuriki: textos e contas da tela. Quem decide tudo é o banco (kv_jin_*); aqui só se mostra o mesmo resultado.
import { statusOf, type Attr, type GameState, type Resident } from "./kv";

export type Jin = { t: number; s: number; c: number; b: number; e: number; m: number; w?: string };
export const FORMAS: { nome: string; de: string; desc: string }[] = [
  { nome: "Forma inicial", de: "ao selar", desc: "A força da besta vaza aos poucos para o corpo." },
  { nome: "Manto da besta", de: "15% de controle", desc: "O chakra cobre o corpo como um manto, e as caudas começam a aparecer." },
  { nome: "Manto sombrio", de: "35% de controle", desc: "O manto fica denso e escuro. É muita força e muita raiva." },
  { nome: "Transformação parcial", de: "60% de controle", desc: "Partes da besta surgem quando o ninja quer." },
  { nome: "Modo besta com cauda", de: "85% de controle e 60% de amizade", desc: "Os dois lutam como um só. A besta nunca mais tenta fugir." },
];
export const MARCOS = [0, 15, 35, 60, 85];
export type Foco = "equilibrio" | "dominar" | "amizade" | "selo";
export const FOCOS: { k: Foco; nome: string; desc: string }[] = [
  { k: "equilibrio", nome: "Equilibrado", desc: "Controle e amizade sobem no ritmo normal." },
  { k: "dominar", nome: "Dominar à força", desc: "Controle 40% mais rápido, mas a amizade cai e o selo gasta mais." },
  { k: "amizade", nome: "Fazer amizade", desc: "Amizade 2,5 vezes mais rápida; o controle anda mais devagar." },
  { k: "selo", nome: "Cuidar do selo", desc: "O selo se recupera sozinho, e o resto quase para." },
];
// o chakra sobe uma vez e meia o que os outros sobem
export const comBesta = (v: number, m: number, a: Attr) => Math.round(v * (1 + (a === "chakra" ? 1.5 : 1) * m));
/** Quanto os atributos sobem com este controle, amizade e compatibilidade (a mesma conta de kv_jin_mult). */
export function multiplicador(c: number, b: number, fit: number, t: number) {
  const x = c < 15 ? 0.25 + (0.15 * c) / 15 : c < 35 ? 0.4 + (0.25 * (c - 15)) / 20 : c < 60 ? 0.65 + (0.35 * (c - 35)) / 25 : c < 85 ? 1 + (0.25 * (c - 60)) / 25 : b < 60 ? 1.25 : 1.25 + (0.25 * (c - 85)) / 15;
  return x * (0.85 + (0.3 * fit) / 100) * (0.9 + 0.025 * t);
}
/** Poder com a besta, a partir do poder sem ela: o chakra pesa mais. */
export const poderCom = (r: Resident, base: number, m: number) => { const x = r.atk * 2 + r.def + r.chakra + r.speed; return Math.round(base * (1 + m + (0.5 * m * r.chakra) / Math.max(1, x))); };
export const humorBesta = (b: number) => b >= 60 ? "confia de verdade em quem a guarda" : b >= 35 ? "já conversa e aceita ajudar" : b >= 15 ? "desconfia, mas começou a ouvir" : "odeia estar presa e não responde";
/** O que o jinchuuriki está fazendo agora: ele segue a vida normal de morador. */
export function fazendo(s: GameState, r: Resident, now: number) {
  const m = s.missions.find((x) => !x.done && x.ninja_ids.includes(r.id)); if (m) return `Em missão: ${s.defs.missions[m.code]?.name ?? "fora da vila"}`;
  const e = s.expeditions.find((x) => !x.done && x.ninja_ids.includes(r.id)); if (e) return `Em expedição: ${e.region}`;
  if (s.outgoing.some((x) => x.ninja_ids.includes(r.id))) return "Em marcha para um ataque";
  return statusOf(r, now) ?? "Na vila, livre";
}
