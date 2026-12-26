// Relíquias: textos e contas da tela. As regras e a lista moram no banco (kv_relic_defs).
import type { GameState, Relic, RelicDef, Resident } from "./kv";

export const TIER = { 0: { l: "Comum", c: "#a8a29e" }, 1: { l: "Rara", c: "#38bdf8" }, 2: { l: "Épica", c: "#c084fc" }, 3: { l: "Lendária", c: "#fbbf24" }, 4: { l: "Mítica", c: "#fb7185" } } as const;
export const KIND = { arma: { l: "Arma", pl: "Armas" }, amuleto: { l: "Acessório", pl: "Acessórios" }, jutsu: { l: "Jutsu proibido", pl: "Jutsus proibidos" }, vila: { l: "Tesouro da vila", pl: "Tesouros da vila" } } as const;
export const VALOR = [400, 1500, 6000, 20000, 60000];   // referência para negociar: o leilão do mundo abre em 1.500 e 6.000
const pct = (n: number) => `${n > 0 ? "+" : "−"}${Math.round(Math.abs(n) * 100)}%`;
const FX: Record<string, (n: number) => string> = {
  pw: (n) => `${pct(n)} de poder`, guarda: (n) => (n > 0 ? `${Math.round(n * 100)}% menos mortes e ferimentos` : `${Math.round(-n * 100)}% mais ferimentos`),
  prod: (n) => `${pct(n)} em toda a produção`, ryo: (n) => `${pct(n)} de ryō dos impostos`, def: (n) => `${pct(n)} de defesa da vila`, cura: (n) => `${pct(n)} na cura dos feridos`,
  alegria: (n) => `+${n} de felicidade para todos`, miss: (n) => `${pct(n)} na chance das missões`, xp: (n) => `${pct(n)} de experiência`,
  vigia: (n) => `${pct(n)} de vigilância contra invasores`, exame: (n) => `${pct(n)} de força nos exames externos`,
};
export const fxText = (d: Pick<RelicDef, "fx" | "kind">) => Object.entries(d.fx).map(([k, n]) => (k === "expe" ? (d.kind === "vila" ? `${pct(n)} na chance das expedições e de achar relíquias` : `${pct(n)} na chance das expedições`) : FX[k]?.(n) ?? k));
export const relicDef = (s: GameState, code?: string | null): RelicDef | undefined => (code ? s.defs.relics?.[code] : undefined);
export const slots = (torre: number) => (torre >= 6 ? 4 : torre === 5 ? 3 : torre === 4 ? 2 : 1);
export const holder = (s: GameState, r: Relic): Resident | undefined => (r.resident_id ? s.residents.find((x) => x.id === r.resident_id) : undefined);
export const sortRelics = (s: GameState, l: Relic[]) => [...l].sort((a, b) => (relicDef(s, b.code)?.tier ?? 0) - (relicDef(s, a.code)?.tier ?? 0) || (relicDef(s, a.code)?.name ?? "").localeCompare(relicDef(s, b.code)?.name ?? "", "pt-BR"));
