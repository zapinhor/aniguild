// Guarda, neste aparelho, como a vila estava na última vez que o jogador olhou para ela.
import type { GameState } from "./kv";
export type Foto = { at: number; log: number; ryo: number; food: number; wood: number; stone: number; scrolls: number; pop: number };
export type Volta = { antes: Foto; at: number };
export const FORA_MIN = 5 * 60_000;   // menos que isso não vira resumo
const chave = (id: string) => `kv-visto:${id}`;

export const foto = (s: GameState): Foto => ({ at: Date.now(), log: s.log[0]?.id ?? 0, ryo: s.village.ryo, food: s.village.food, wood: s.village.wood, stone: s.village.stone, scrolls: s.village.scrolls ?? 0, pop: s.residents.filter((r) => r.status === "morador").length });
export function lerFoto(id: string): Foto | null { try { const f = JSON.parse(localStorage.getItem(chave(id)) ?? "null"); return f && typeof f.at === "number" ? f : null; } catch { return null; } }
export function gravarFoto(id: string, f: Foto) { try { localStorage.setItem(chave(id), JSON.stringify(f)); } catch { /* sem espaço: só não mostra o resumo */ } }
/** O jogador saiu da aba agora: o tempo fora conta a partir daqui. */
export function marcarSaida(id: string) { const f = lerFoto(id); if (f && Date.now() - f.at < FORA_MIN) gravarFoto(id, { ...f, at: Date.now() }); }
