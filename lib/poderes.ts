// Selo Byakugou e Oito Portões: poderes que qualquer vila pode buscar (mesmas contas de kv_0102_selo_portoes.sql).
import { age, evDe, type Clan, type GameState, type Resident } from "./kv";

export type SeloP = { c: number; n: number; at?: string };
export type PortaoP = { g: number; x: number; on?: boolean; at?: string; m?: string };

/* ---------- Selo Byakugou ---------- */
export const SELO_COR = "#d8b4fe", SELO_CONTROLE = 105;
export const seloCheio = (r: { selo?: SeloP | null }) => (r.selo?.c ?? 0) >= 100;
/** Controle de chakra: média de inteligência e chakra. */
export const controle = (r: { intel: number; chakra: number }) => (r.intel + r.chakra) / 2;
const patente = (r: { rank: number }) => 1 + 0.15 * Math.min(4, Math.max(0, r.rank));
export const seloRitmo = (r: Resident) => 10 * patente(r) * Math.min(1.5, Math.max(1, controle(r) / SELO_CONTROLE)) * ((r.selo?.n ?? 0) > 0 ? 2 : 1);
export const seloDias = (r: Resident) => (100 - (r.selo?.c ?? 0)) / seloRitmo(r);
/** Está guardando chakra agora: no plantão até formar, em qualquer lugar depois. */
export const seloEnche = (r: Resident, now: number) => r.role === "ninja" && r.rank >= 0 && !seloCheio(r) && ((r.selo?.n ?? 0) > 0 || (!!r.medic && !(r.injured_until && new Date(r.injured_until).getTime() > now) && controle(r) >= SELO_CONTROLE));

/* ---------- Oito Portões ---------- */
export const MIGHT = 102;
// nome, onde fica, cor da energia no anime, letra
export const PORTOES = [
  { nome: "Portão da Abertura", cor: "#fcd34d", k: "開", lugar: "cabeça" }, { nome: "Portão da Cura", cor: "#a3e635", k: "休", lugar: "cabeça" }, { nome: "Portão da Vida", cor: "#4ade80", k: "生", lugar: "coluna" },
  { nome: "Portão da Dor", cor: "#2dd4bf", k: "傷", lugar: "coluna" }, { nome: "Portão do Limite", cor: "#38bdf8", k: "杜", lugar: "barriga" }, { nome: "Portão da Visão", cor: "#34d399", k: "景", lugar: "barriga" },
  { nome: "Portão da Maravilha", cor: "#60a5fa", k: "驚", lugar: "abaixo do estômago" }, { nome: "Portão da Morte", cor: "#ef4444", k: "死", lugar: "coração" }] as const;
const PEDE = [100, 104, 109, 115, 122, 130, 140], DIAS = [1, 1, 1.5, 2, 2.5, 3, 4];
export const portoes = (r: { portao?: PortaoP | null }) => (r.portao?.m ? 8 : r.portao?.g ?? 0);
/** Força física: ataque em dobro, com defesa e velocidade. */
export const corpo = (r: { atk: number; def: number; speed: number }) => (2 * r.atk + r.def + r.speed) / 4;
export const portaoPede = (g: number, clan: number | null) => PEDE[g - 1] - (clan === MIGHT ? 8 : 0);
export const portaoRitmo = (r: Resident, g: number) => (100 / DIAS[g - 1]) * patente(r) * Math.min(1.5, Math.max(1, corpo(r) / 100)) * (r.clan_id === MIGHT ? 1.25 : 1);
export const portaoDias = (r: Resident) => (100 - (r.portao?.x ?? 0)) / portaoRitmo(r, (r.portao?.g ?? 0) + 1);
export const portaoVagas = (s: GameState) => 2 * (s.buildings.campo_treino?.level ?? 0);
export const treinandoPortao = (s: GameState) => s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.portao?.on);
/** Por que ainda não pode treinar (null = pode). Mesmas regras de kv_gate_set. */
export function portaoTrava(r: Resident): string | null {
  const g = r.portao?.g ?? 0;
  if (r.role !== "ninja" || r.rank < 0) return "ainda não é ninja formado";
  if (age(r) < 12) return "começa aos 12 anos";
  if (r.loan_from) return "está emprestado";
  if (r.medic) return "de plantão no hospital";
  if (g >= 7) return "já abriu os 7 portões";
  const p = portaoPede(g + 1, r.clan_id);
  return corpo(r) < p ? `força física ${Math.floor(corpo(r))} de ${p}` : null;
}
/** Por que não pode abrir o 8º (null = pode). Mesmas regras de kv_gate_eighth. */
export function oitavoTrava(r: Resident, s: GameState, now: number): string | null {
  if (age(r) < 18) return "Só um adulto pode fazer essa escolha.";
  if (r.is_kage) return "O Kage não pode abandonar a vila assim.";
  if (r.loan_from) return "Só quem é morador fixo da vila.";
  if (r.jin) return "Quem guarda uma besta com cauda não pode abrir o 8º portão.";
  if (s.village.keep === r.id) return "Foi escolhido para ficar na próxima temporada.";
  if (r.busy_until && new Date(r.busy_until).getTime() > now) return "Está fora da vila.";
  if (r.injured_until && new Date(r.injured_until).getTime() > now) return "Está ferido.";
  return null;
}
/** O que o próximo portão dá, já com o bônus do clã e do olho. */
export const portaoGanho = (c: Clan | null, r: Resident) => { const m = evDe(c, r); return { atk: Math.round(4 * m), def: Math.round(2 * m), speed: Math.round(3 * m) }; };
