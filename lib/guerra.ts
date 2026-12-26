// Invasões, terras raras, forja, raids e Grande Guerra: tipos, fotos e textos da tela. As regras e os números moram no banco.
import type { VCrest } from "./kv";

const B = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const fotoTerra = (c: string, mini = false) => `${B}/arte/terras/${c}${mini ? "-p" : ""}.webp`;
export const fotoChefe = (c: string, mini = false) => `${B}/arte/chefes/${c}${mini ? "-p" : ""}.webp`;
/** peças com foto oficial do anime; as outras relíquias seguem com o desenho */
const COM_FOTO = new Set("f_kunai f_shuriken fuma laminas_chakra f_tanto f_sabre f_katana f_raijin f_kusarigama bastao tessen gunbai foice f_bashosen f_kokinjo f_shichiseiken f_benihisago f_jarro f_gudodama kabutowari kubikiribocho samehada shibuki nuibari kiba hiramekarei f_totsuka kusanagi f_yata kunai_tres f_papel f_senbon f_kurosawa f_armadura f_garra".split(" "));
export const fotoArma = (c: string, mini = false) => (COM_FOTO.has(c) ? `${B}/arte/armas/${c}${mini ? "-p" : ""}.webp` : null);

export type Fate = { id?: number; name: string; fate: string; salvo?: string };
export const RARO: Record<string, { l: string; c: string }> = { comum: { l: "Comum", c: "#a8a29e" }, incomum: { l: "Incomum", c: "#4ade80" }, raro: { l: "Raro", c: "#38bdf8" }, "lendário": { l: "Lendário", c: "#fbbf24" }, "mítico": { l: "Mítico", c: "#fb7185" } };
export const FRAG_COR = ["#a8a29e", "#a8a29e", "#4ade80", "#38bdf8", "#fbbf24", "#fb7185"];
export type Premio = { k: "item" | "relic"; r?: string; q: number; code: string };

// ---- invasões
export type Kind = "cla" | "pessoa" | "jinchuuriki" | "reliquia";
export type Style = "sombra" | "assalto";
export const KIND: Record<Kind, { l: string; icon: string; d: string }> = {
  cla: { l: "Alguém de um clã", icon: "casamentos", d: "Você escolhe o clã. O grupo traz a primeira pessoa adulta dele que encontrar." },
  pessoa: { l: "Lendário ou famoso", icon: "lendario", d: "Um personagem do anime. Lendários têm escolta e a fuga fica mais difícil." },
  jinchuuriki: { l: "Jinchuuriki", icon: "besta", d: "Vem com a besta selada nele. É a fuga mais difícil de todas." },
  reliquia: { l: "Relíquia ou pergaminho", icon: "reliquia", d: "Uma arma, um tesouro ou um jutsu proibido da outra vila." },
};
export type Watch = { n: number; ids: number[]; alvo: number; fuga: number; muro: number; guardas: number; seal: boolean; wall: number; alert: boolean; total: number; police: number };
export type InvRep = { off?: string; win?: boolean; style?: Style; plan?: string | null; steps?: { k: string; ok: boolean; p: number; who: string | null }[]; rounds?: { atk: number; def: number }[]; silent?: boolean; got?: string | null; home?: boolean; taken?: string[]; attackers?: Fate[]; defenders?: Fate[]; est?: number };
export type InvReport = { id: number; mine: boolean; other: string; kind: Kind; label: string | null; at: string; report: InvRep };
export type Alvo = { id: string; name: string; kage: string; country: string; torre: number; dist: number; why: string | null; relics: number; jin: boolean; mine: number };
export type Invasoes = {
  torre: number; watch: Watch; alert_until: string | null; alert_cost: number; plans: Record<string, { name: string; d: string; min: number }>; max: number; room: number; beast: boolean; novice: boolean;
  out: { id: number; to: string; kind: Kind; label: string; style: Style; plan: string | null; n: number; names: string; started_at: string; arrives_at: string; ends_at: string; est: number }[];
  in: { id: number; from: string | null; style: Style; n: number | null; ends_at: string }[]; reports: InvReport[]; targets: Alvo[];
};
type Pessoa = { id: number; name: string; image: string | null; sex: "M" | "F"; power: number };
export type Alvos = { id: string; why: string | null; clans: { id: number; n: number }[]; legends: (Pessoa & { tier: number; legend: boolean })[]; jin: (Pessoa & { tails: number; beast: string; why: string | null }) | null;
  relics: { id: number; code: string; uses: number | null; plus: number | null; holder: string | null }[]; mine: (Pessoa & { until: string })[] };
export type Palpite = { win: number; steps: number[]; mins: number; trip: number; spy: Record<string, unknown> } | null;
export const PASSO: Record<string, { l: string; por: string }> = { muro: { l: "Passar o muro", por: "velocidade" }, guardas: { l: "Enganar os guardas", por: "carisma" }, alvo: { l: "Achar o alvo", por: "inteligência" }, fuga: { l: "Sair sem ser visto", por: "velocidade" } };
export const PASSOS = ["muro", "guardas", "alvo", "fuga"];
/** palavras para uma chance em % */
export const chance = (n: number) => (n >= 75 ? { l: "ótima", c: "#4ade80" } : n >= 55 ? { l: "boa", c: "#a3e635" } : n >= 35 ? { l: "arriscada", c: "#fbbf24" } : { l: "muito difícil", c: "#f87171" });
export const horas = (m: number) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${Math.round(m % 60)} min` : ""}`);

// ---- terras raras
export type Papel = "obra" | "guarda" | "medico";
export type LandDef = { t: 1 | 2 | 3; name: string; lugar: string; item: string; npc: string; gar: number; raid: number; mins: number; d: string };
export type Land = { code: string; torre: number; gar: number; hp?: number; owner?: string; name?: string; kage?: string; level?: number; since?: string; shield?: string; ally?: boolean;
  stock?: number; cap?: number; rate?: number; def?: number; care?: number; raid_at?: string; raid_pw?: number; losses?: number; up_until?: string; auto_n?: number; slots?: Record<Papel, number> };
export type LandMove = { id: number; code: string; kind: "ataque" | "carga"; n: number; ids: number[]; qty: number; starts_at: string; ends_at: string };
export type LandReport = { id: number; code: string; kind: "ataque" | "carga" | "defesa"; at: string; win: boolean; report: { off?: string; att?: number; def?: number; dmg?: number; left?: number; gar?: number; npc?: string; other?: string; attackers?: Fate[]; defenders?: Fate[]; lost?: number | boolean; item?: string; qty?: number; stock?: number; hurt?: number } };
export type Terras = { defs: Record<string, LandDef>; torre: number; max: number; scale: number; lands: Land[]; moves: LandMove[]; coming: { id: number; code: string; from: string; n: number; ends_at: string }[]; reports: LandReport[] };
export type NaTerra = { c: string; r: Papel; at: string; cg?: number };
export const PAPEL: Record<Papel, { l: string; pl: string; icon: string; d: string }> = {
  obra: { l: "Extrator", pl: "Trabalhadores", icon: "martelo", d: "Civis que tiram o recurso da terra. Sem eles nada é produzido." },
  guarda: { l: "Guarda", pl: "Guardas", icon: "shield", d: "Ninjas que seguram os ataques e escoltam a carga até a vila." },
  medico: { l: "Médico", pl: "Médicos", icon: "hospital", d: "Ninjas com bom controle de chakra. Evitam mortes e curam os feridos do posto." },
};
export const NIVEL_TERRA = ["", "Terra próxima", "Terra perigosa", "Terra lendária"];

// ---- raids
export type Boss = { name: string; title: string; m: number; weak: string; scrolls: string[]; items: string[]; d: string };
export type Stance = { name: string; d: string; dmg: number; risk: number };
/** Um jutsu levado ao raid: p é a força em golpes automáticos de um minuto, cd a recarga em segundos, w se é o que o chefe teme. */
export type Golpe = { n: string; rk: number; tp: "j" | "f"; cd: number; p: number; w: boolean; own?: boolean };
export type RaidNinja = { id: number; hp: number; dmg: number; st: "luta" | "caiu" | "saiu" | "voltou"; fate?: string | null; pow: number; mv: Golpe[]; cds: Record<string, number>; e: number };
export type RaidLado = { id: string; name: string; crest?: VCrest | null; color?: string | null; dmg: number; n: number; t: number; rc: [number, string, string, number, boolean][] };   // rc: últimos golpes clicados
export type RaidLive = { id: number; st: 0 | 1 | 2 | 3; now: number; hp0: number | null; hp: number | null; foe: { at: number; v: string | null; m: number } | null; sides: RaidLado[]; mine: RaidNinja[]; boss: string; starts_at: string; ends_at: string; closed_at: string | null; stance: string | null; prizes: Premio[] | null };
export type Raid = {
  defs: Record<string, Boss>; stances: Record<string, Stance>; odds: { de: number; n: number; w: number[] }[]; auto: string | null; live: RaidLive | null; next: { boss: string; starts_at: string } | null;
  past: { id: number; boss: string; won: boolean; at: string; left: number; hp0: number; mins: number; prizes: Premio[] | null; sides: Pick<RaidLado, "id" | "name" | "crest" | "color" | "dmg">[] }[];
};
// golpes com que cada chefe revida, só para mostrar na tela
export const GOLPES_CHEFE: Record<string, string[]> = {
  hanzo: ["Veneno de Ibuse", "Bakuen Jin"], hidan: ["Jujutsu: Shiji Hyōketsu", "Foice Tripla"], deidara: ["C3", "C4: Karura"], sasori: ["Akahigi: Hyakki no Sōen", "Satetsu Shigure"], kakuzu: ["Raiton: Gian", "Fūton: Atsugai", "Katon: Zukokku"], kisame: ["Suiton: Daikōdan", "Suirō Sameodori"],
  orochimaru: ["Yamata no Jutsu", "Espada de Kusanagi"], boro: ["Névoa Negra", "Núcleo Instável"], shin: ["Lâminas Teleguiadas", "Kamui"], pain: ["Shinra Tensei", "Banshō Ten'in", "Chibaku Tensei"], code: ["Garras-Verme", "Marcas de Garra"], urashiki: ["Anzol de Chakra", "Pilares de Chakra"],
  kinshiki: ["Machado de Chakra", "Lâminas Vermelhas"], momoshiki: ["Ninjutsu Devolvido", "Golem de Lava"], jigen: ["Sukunahikona", "Estacas Negras"], madara: ["Tengai Shinsei", "Susanoo Perfeito", "Limbo: Hengoku"], isshiki: ["Sukunahikona", "Daikokuten"] };

// ---- Grande Guerra
export type GwTurn = { phase: number; crit: number; share: number[]; broke: boolean[]; dmg: number; left: number; dead: number; hurt: number; names: { n: string; v: string }[]; at: string; mine?: { f: number; s: string; m: boolean; p: number; d?: number; x?: number; h?: number } | null };
export type GrandeGuerra = {
  defs: Record<string, { name: string; d: string; fronts: string[] }>; stances: Record<string, Stance>; tree: number; when: string | null; season: number; active: boolean;
  war: { id: number; season: number; status: 0 | 1 | 2 | 3; starts_at: string; ends_at: string | null; closed_at: string | null; turn: number; turn_at: string | null; phase: number | null; villain: string | null; crit: number | null; crit2: number | null; hp: number[] | null; hp0: number[] | null;
    mine: { refused: boolean; orders: Record<string, { f: number; s: string }>; pow: number | null; pow0: number | null; dmg: number; managed: number; pay: number; paid: number; effort: number | null; prizes: Premio[] | null; n: number; hurt: number; dead: number } | null;
    sides: { id: string; name: string; crest?: VCrest | null; color?: string | null; refused: boolean; pow: number | null; dmg: number; managed: number; effort: number | null; f: number | null; f2: number | null; dead: number }[];
    turns: { turn: number; r: GwTurn }[]; fallen: { n: string; v: string; mine: boolean; t: number; f: string }[] } | null;
};
export const ARVORE = ["O chão ainda está quieto.", "As raízes brotaram.", "O tronco rasgou a terra.", "A flor apareceu no alto.", "A flor se abriu. Madara está vindo."];
export const etapaArvore = (n: number) => Math.min(4, Math.floor(n / 25));
