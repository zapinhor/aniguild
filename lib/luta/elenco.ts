// Quem é quem na luta: escolhe o corpo desenhado de cada ninja. Sempre o mesmo para o mesmo id, e sem repetir corpo dentro da luta enquanto houver opção.
type Quem = { id: number; sex: "M" | "F"; age?: number | null; image?: string | null };
export const CORPOS = { M: ["brasa", "mare", "breu", "rocha", "broto", "cinza"], F: ["brisa", "faisca", "estela", "ameixa", "jade", "canela"] } as const;

const CABELO_LONGO: string[] = ["mare", "brisa", "faisca", "canela"];   // sobra em volta da foto: quem tem foto só usa estes se faltar corpo

export function elenco(lista: Quem[]): string[] {
  const usados = new Set<string>();
  return lista.map((q) => {
    const op = CORPOS[q.sex === "F" ? "F" : "M"], i = Math.abs(Math.imul(q.id, 2654435761) >>> 0) % op.length;
    const livres = op.map((_, k) => op[(i + k) % op.length]).filter((x) => !usados.has(x)), n = (q.image && livres.find((x) => !CABELO_LONGO.includes(x))) || livres[0] || op[i];
    usados.add(n);
    return n;
  });
}
// criança é menor: 8 anos = 74% da altura, adulto a partir dos 17
export const porte = (idade?: number | null) => (idade == null || idade >= 17 ? 1 : 0.74 + 0.26 * Math.max(0, Math.min(1, (idade - 8) / 9)));
