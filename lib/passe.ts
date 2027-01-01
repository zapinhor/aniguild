// Passe de batalha: nomes e tipos. O servidor guarda só códigos ("olho:itachi", "aura:fogo"); o desenho de cada um fica em components/Cosmeticos.
import { NOMES_GRATIS, TITULOS_GRATIS } from "./gratis";
import skins from "./skins.json";

export type Rec = { k: "cos" | "skin" | "kurama" | "ryo" | "perg" | "prest" | "item" | "rel"; c?: string; q?: number; t?: number };
export type Metade = { n: number; meu: boolean; id: number | null; at: string | null };
export type Passe = {
  s: number | null; fim: string | null; pontos: number; lv: number; pago: boolean; g: number[]; p: number[]; niveis: [number, "g" | "p", Rec[]][] | null;
  semana: { code: string; name: string; need: number; done: number; ok: boolean; href: string; icon: string }[] | null; semana_fim: string | null; valor: { meta: number; desafio: number };
  tem: string[]; escolhas: [number, number] | null; skins: Record<string, string>; avatar: { char: number; skin: string | null; img: string | null } | null; monte: Rosto5[]; kurama: Record<"yin" | "yang", Metade>; metade: number;
};
export type Rosto5 = { id: number; n: string; s: "M" | "F"; l: import("./kage").KageLook | null; i: string | null };
export type PasseMini = { s: number; lv?: number; pt?: number; pago?: boolean; n?: number };

export const SKINS = skins as unknown as Record<string, [number, string, 1 | 2]>;   // código: [personagem, nome, 1 comum ou 2 especial]
const RAIZ = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const skinUrl = (c: string) => `${RAIZ}/arte/skins/${c}.webp`;
export const olhoUrl = (c: string) => `${RAIZ}/arte/olhos/${c}.webp`;
/** Skin escolhida como foto de perfil vem do servidor como caminho do próprio site. */
export const fotoUrl = (u?: string | null) => (u?.startsWith("/arte/") ? RAIZ + u : u ?? null);

export const OLHOS: Record<string, string> = {
  tomoe1: "Sharingan de 1 tomoe", tomoe2: "Sharingan de 2 tomoes", tomoe3: "Sharingan de 3 tomoes", itachi: "Mangekyou de Itachi", sasuke: "Mangekyou de Sasuke", madara: "Mangekyou de Madara", izuna: "Mangekyou de Izuna", kamui: "Mangekyou do Kamui", shisui: "Mangekyou de Shisui",
  coroa: "Mangekyou Coroa", espiral: "Mangekyou Espiral", petala: "Mangekyou Pétala", trevo: "Mangekyou Trevo", trindade: "Mangekyou Trindade", turbina: "Mangekyou Turbina", lamina: "Mangekyou Lâmina", eterno_sasuke: "Mangekyou Eterno de Sasuke", eterno_madara: "Mangekyou Eterno de Madara",
  rinnegan: "Rinnegan", rinnetomoe: "Rinnegan de Sasuke", dezcaudas: "Rinne Sharingan", byakugan: "Byakugan", estrela: "Olho Estrela", brasa: "Olho em Brasa", fenda: "Olho da Raposa", cruz: "Sábio com Kurama", serpente: "Olho de Serpente", sapo: "Olho do Modo Sábio",
};
/** Peças que só quem apoia tem (não vêm no passe). */
export const PECA_APOIO: Record<string, string> = { "roupa-akatsuki": "Manto da Akatsuki", "chapeu-akatsuki": "Chapéu da Akatsuki" };
const PECA: Record<string, string> = { ...PECA_APOIO,
  "acess-anbu": "Máscara da ANBU", "acess-tobi": "Máscara espiral", "chapeu-chifres": "Chifres dos Seis Caminhos", "roupa-anbu": "Uniforme da ANBU", "roupa-jiraiya": "Roupa de Jiraiya", "roupa-tsunade": "Roupa de Tsunade", "roupa-orochimaru": "Roupa de Orochimaru", "roupa-raikage": "Manto do Raikage",
  "roupa-guerra": "Colete da Grande Guerra", "roupa-setimo": "Manto do Sétimo", "roupa-sabio": "Manto dos Seis Caminhos", "roupa-kurama": "Manto de Kurama",
};
export const TITULOS: Record<string, [string, string, string]> = {   // nome, cor clara e cor da borda
  nunca: ["Nunca Desiste", "#fed7aa", "#c2410c"], andarilho: ["Andarilho das Cinco Nações", "#bbf7d0", "#15803d"], yin: ["Guardião da Raposa", "#fecaca", "#b91c1c"], sapos: ["Sábio dos Sapos", "#fde68a", "#b45309"],
  herdeiro: ["Herdeiro do Sharingan", "#fca5a5", "#dc2626"], rinnegan: ["Portador do Rinnegan", "#ddd6fe", "#7c3aed"], seis: ["Vontade dos Seis Caminhos", "#fef9c3", "#eab308"],
  ...TITULOS_GRATIS,
};
const N: Record<string, Record<string, string>> = {
  aura: { folhas: "Folhas da vila", areia: "Areia", petalas: "Pétalas", sombras: "Sombras", fogo: "Fogo", raio: "Raios", susanoo: "Susanoo", kurama: "Chakra de Kurama", seis: "Seis Caminhos" },
  borda: { pergaminho: "Pergaminho", kunai: "Kunai", nuvem: "Nuvens vermelhas", serpente: "Serpente", sharingan: "Sharingan", dragao: "Dragão", caudas: "Nove caudas", rinnegan: "Rinnegan" },
  foto: { respira: "Respira", chuva: "Chuva", brasas: "Brasas", kamui: "Kamui", relampago: "Relâmpago", brilho: "Brilho" },
  fundo: { noite: "Noite de lua", vale: "Vale do Fim", akatsuki: "Nuvens da Akatsuki", tsukuyomi: "Tsukuyomi", kurama: "Selo de Kurama" },
  cena: { folhas: "Folhas ao vento", lanternas: "Lanternas no céu", petalas: "Cerejeiras", vagalumes: "Vaga-lumes", nevoa: "Névoa da manhã", aurora: "Aurora", raposa: "Sombra da raposa" },
  moldura: { bambu: "Bambu", laminas: "Lâminas", chamas: "Chamas", caudas: "Nove caudas" },
  fx: { brilho: "Brilho", petalas: "Pétalas", agua: "Ondas", brasa: "Brasa", raio: "Raios", sombra: "Sombra", tomoe: "Tomoes girando", kurama: "Chakra de Kurama" },
  monte: { pedra: "Rostos de pedra", bronze: "Rostos de bronze", ouro: "Rostos de ouro", cristal: "Rostos de cristal" },
  gif: { perfil: "Gif na foto de perfil", cla: "Gif na logo do clã", kekkei: "Gif na kekkei genkai", vila: "Gif na logo da vila" },
};
export const TIPO: Record<string, string> = { cor: "Cor do nome da vila", olho: "Olhos do Kage", peca: "Roupa do Kage", titulo: "Título", aura: "Aura do Kage", borda: "Borda da foto", foto: "Efeito da foto", fundo: "Fundo do cartão", cena: "Cena da vila", moldura: "Moldura da logo", fx: "Efeito da logo", monte: "Monumento dos Kages", gif: "Gif seu", skin: "Skin" };
export const partes = (c: string): [string, string] => { const i = c.indexOf(":"); return [c.slice(0, i), c.slice(i + 1)]; };
export function nomeCos(c: string): string {
  const [t, x] = partes(c);
  return t === "olho" ? OLHOS[x] ?? x : t === "peca" ? PECA[x] ?? x : t === "titulo" ? TITULOS[x]?.[0] ?? x : t === "skin" ? SKINS[x]?.[1] ?? x : N[t]?.[x] ?? NOMES_GRATIS[t]?.[x] ?? x;
}
export const RECURSO: Record<string, [string, string]> = { ryo: ["ryō", "ryo"], perg: ["pergaminhos", "scroll"], prest: ["prestígio", "lendario"], food: ["comida", "food"], wood: ["madeira", "wood"], stone: ["pedra", "stone"] };
export const METADE: Record<string, string> = { yin: "Metade Yin de Kurama", yang: "Metade Yang de Kurama" };
/** Pontos que faltam para o próximo nível e quanto da barra já encheu. */
export function progresso(pontos: number, lv: number) {
  if (lv >= 125) return { falta: 0, pct: 100, de: 0, tem: 0 };
  const base = lv < 100 ? lv * 100 : 10000 + (lv - 100) * 160, de = lv < 100 ? 100 : 160;
  return { falta: base + de - pontos, pct: Math.round(((pontos - base) / de) * 100), de, tem: pontos - base };
}
