// Linhagens: pureza do sangue, essências genéticas e mutações. As mesmas contas do banco (kv_0029).
import type { Clan, Resident } from "./kv";

export type Gene = { id: number; e1: string; e2: string; gift: string; awakens?: string[]; moves: string[]; founder?: string; village?: string; at?: string };
export type Codex = { essences: { id: string; name: string }[]; recipes: number; clans: Gene[] };

// cap: o máximo de cada atributo ao nascer. Depois disso o ninja cresce sem limite (kv_0096)
export const STAGES = [
  { min: 0, label: "Comum", color: "#a8a29e", cap: 100, power: 10 },
  { min: 60, label: "Nobre", color: "#38bdf8", cap: 110, power: 18 },
  { min: 80, label: "Pura", color: "#c084fc", cap: 125, power: 28 },
  { min: 95, label: "Primordial", color: "#fbbf24", cap: 150, power: 40 },
] as const;
export const stageOf = (p: number | null | undefined) => ((p ?? 0) >= 95 ? 3 : (p ?? 0) >= 80 ? 2 : (p ?? 0) >= 60 ? 1 : 0);

// raridade dos clãs: 1 comum a 5 divino; os clãs criados por mutação têm nome próprio e valem como raros
export const FAIXAS = [{ l: "Comum", c: "#a8a29e" }, { l: "Incomum", c: "#4ade80" }, { l: "Raro", c: "#38bdf8" }, { l: "Lendário", c: "#fbbf24" }, { l: "Divino", c: "#f472b6" }] as const;
export const faixa = (c: Pick<Clan, "grade" | "custom">) => (c.custom ? { l: "Mutação", c: "#e879f9" } : FAIXAS[(c.grade ?? 1) - 1]);
// chance de cada faixa quando chega alguém de clã no portão (kv_clan_odds); a da convocação vem do banco em kv_summon_odds
export const PORTAO = [55, 33, 10, 2];

type P = Pick<Resident, "clan_id" | "purity">;
export function childPurity(a: P, b: P, clan: number | null) {
  if (!clan) return 0;
  if (a.clan_id === b.clan_id) return Math.min(100, Math.round(((a.purity ?? 0) + (b.purity ?? 0)) / 2) + 20);
  return Math.round(((a.clan_id === clan ? a.purity : b.purity) ?? 0) / 2) + 10;
}
// filhos de clãs diferentes: 10% mutação (clã novo), 30% as duas habilidades sem misturar, 60% só a de um dos pais
export const MUTATION = 0.1;

const WEIGHT = [0.4, 0.25, 0.25, 0.1];
// o clã que a mistura de dois clãs já criou: toda mutação entre eles dá esse mesmo (kv_0110). Nos pares repetidos de antes da regra, vale o meu e depois o mais antigo
export const mixOf = (x: number, y: number, clans: Clan[]) => clans.filter((c) => c.custom && c.parent_a === Math.min(x, y) && c.parent_b === Math.max(x, y)).sort((p, q) => Number(!!q.mine) - Number(!!p.mine) || p.id - q.id)[0] ?? null;
// mistura ainda não descoberta: a primeira mutação sorteia uma destas 4 e ela vale para sempre
export function mixes(x: number, y: number, codex: Codex) {
  const a = codex.clans.find((c) => c.id === Math.min(x, y)), b = codex.clans.find((c) => c.id === Math.max(x, y));
  if (!a || !b || a.id === b.id) return [];
  return WEIGHT.map((w, i) => { const k = i + 1; return { k, w, ea: k === 2 || k === 4 ? a.e2 : a.e1, eb: k === 3 || k === 4 ? b.e2 : b.e1 }; });
}

// Kanji do selo de cada clã quando não há um símbolo desenhado
export const CLAN_KANJI: Record<string, string> = {
  Abumi: "鐙", Akado: "赤", Akame: "目", Akebino: "爆", "Família do Tsuchikage": "塵", Fuuma: "風", Gekkou: "月", Hagane: "鋼", Hijiri: "聖", Ichiraku: "楽", "Irmãos Honrados": "傀", Kamizuki: "神", Katou: "霊",
  Kazamatsuri: "祭", Kinuta: "響", Kuriarare: "縫", Kurosuki: "雷", Maruboshi: "丸", Might: "拳", Mitarashi: "蛇", Mitokado: "門", Momochi: "霧", Morino: "森", Munashi: "爆", Namiashi: "並", Nii: "猫", Nohara: "野", Oyashiro: "刀",
  Ringo: "牙", Rokusho: "緑", Shimura: "根", Shirakumo: "雲", Suikazan: "鮫", Tatami: "畳", Tazuna: "橋", Terumi: "照", Tobitake: "飛", Touji: "水", Tsuchi: "鈴", Tsuchigumo: "蜘", Tsurugi: "剣", Umino: "海", Utatane: "歌", Uzuki: "卯",
  Wasabi: "走", Yakushi: "薬", Yamashiro: "烏", Yotsuki: "夜", Yuuhi: "夕", Kurama: "幻", "Clã de Juugo": "呪", Kamizuru: "蜂",
};

// "Clã Uchiha", mas "Clã de Juugo" e "Irmãos Honrados" já dizem o que são
export const tituloCla = (n: string) => (/^(Clã|Família|Irmãos)/.test(n) ? n : `Clã ${n}`);
