// Genes (IV) de cada pessoa: 7 números de 0 a 31, na ordem do banco. Nos atributos, cada 3 pontos de gene valem +1.
import type { Attr, Resident } from "./kv";

export const GENE_MAX = 31;
export const GENES: { k: Attr | "hp"; l: string; c: string }[] = [
  { k: "hp", l: "HP", c: "#4ade80" }, { k: "atk", l: "Ataque", c: "#f87171" }, { k: "def", l: "Resistência", c: "#fbbf24" }, { k: "chakra", l: "Chakra", c: "#60a5fa" },
  { k: "intel", l: "Inteligência", c: "#c084fc" }, { k: "speed", l: "Velocidade", c: "#34d399" }, { k: "charisma", l: "Carisma", c: "#f472b6" }];
type ComGene = { iv?: number[] | null; inbreeding?: number; purity?: number | null };
export const genePct = (r: ComGene) => (r.iv?.length === 7 ? Math.round((r.iv.reduce((a, x) => a + x, 0) * 100) / 217) : null);
export const geneNota = (p: number) => (p >= 90 ? { l: "Lendários", c: "#fbbf24" } : p >= 75 ? { l: "Excelentes", c: "#e879f9" } : p >= 60 ? { l: "Bons", c: "#38bdf8" } : p >= 40 ? { l: "Comuns", c: "#a8a29e" } : { l: "Fracos", c: "#f87171" });
export const geneBonus = (iv: number) => Math.floor(iv / 3);
// o que é treino e estudo (EV): academia + treino das patentes; o do Kage vem pronto do servidor
export const treinoGanho = (r: Pick<Resident, "trained" | "school" | "ev">) => Math.floor(r.ev ?? (r.trained ?? 0) + (r.school ?? 0));
// reservas da luta: o chakra paga os jutsus, a stamina paga os golpes físicos (mesma conta de kv_fight)
export const reservas = (r: Pick<Resident, "atk" | "def" | "speed" | "chakra">) => ({ chakra: 10 + r.chakra, stamina: Math.round(10 + (r.atk + r.def + r.speed) / 3) });
export const RANKJ = ["E", "D", "C", "B", "A", "S"], CUSTO = [12, 20, 30, 42, 56, 74];
export const RANK_COR: Record<string, string> = { E: "#a8a29e", D: "#4ade80", C: "#38bdf8", B: "#a78bfa", A: "#fb923c", S: "#fbbf24" };
const PAT = ["genin", "chunin", "jounin", "jounin de elite", "sannin"];
export const quando = (nv: number) => { if (nv < 0) return "na academia"; const p = Math.min(4, Math.floor(nv)), f = Math.round((nv - p) * 100); return f ? `${PAT[p]} com ${f}% de treino` : `ao virar ${PAT[p]}`; };

// Genes médios esperados nos filhos: mesma conta de kv_genes_child (3 a 6 genes do melhor dos pais, o resto na média, parentes perdem 2 por nível)
export function genesFilhos(a: ComGene, b: ComGene, pureza: number, consang: number): { pct: number; iv: number[] } | null {
  if (a.iv?.length !== 7 || b.iv?.length !== 7) return null;
  const n = 3 + (pureza >= 95 ? 3 : pureza >= 80 ? 2 : pureza >= 60 ? 1 : 0), p = n / 7, l = (x: number) => Math.max(0, Math.min(GENE_MAX, x));
  const iv = a.iv.map((x, i) => l(p * Math.max(x, b.iv![i]) + (1 - p) * Math.min(30, (x + b.iv![i]) / 2 + 1) - 2 * consang));
  return { pct: Math.round((iv.reduce((s, x) => s + x, 0) * 100) / 217), iv };
}
