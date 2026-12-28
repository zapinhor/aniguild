// Apoiadores do jogo: tipos do que o servidor manda, nomes dos cosméticos exclusivos e tudo o que pode ser desbloqueado.
import { PECA_APOIO } from "./passe";
import type { Premio } from "./premios";
export type ApoioMini = { on: boolean; ate?: string | null; v?: string; staff?: boolean; fila?: number };
export type Pedido = { id: number; r: number; nome?: string; photo?: string; status: "espera" | "ok" | "nao"; why?: string; at: string };
export type Apoio = { on: boolean; desde?: string; ate?: string; staff?: boolean; fila?: number; fotos: number; fotos_max: number; conv: number; convites: number; cartao?: boolean; pedidos: Pedido[] };
export type NaFila = { id: number; at: string; photo: string; big: string | null; nome: string; antes: string | null; tier: number; vila: string; vid: string; kage: string | null };

export const NOMES: Record<string, string> = { katon: "Katon", suiton: "Suiton", raiton: "Raiton", futon: "Fūton", hyoton: "Hyōton", sakura: "Cerejeira", kurama: "Chakra de Kurama", rinnegan: "Rinnegan", kamui: "Kamui", ouro: "Ouro do Kage", veneno: "Veneno", seis: "Seis Caminhos", sharingan: "Sharingan", itachi: "Mangekyō Sharingan", amaterasu: "Amaterasu", raionegro: "Raio negro", sangue: "Sangue", chuva: "Chuva", areia: "Areia", nevoa: "Névoa", folhas: "Folhas ao vento", corvos: "Corvos", akatsuki: "Akatsuki" };
export const VIVAS: Record<string, string> = { cerejeira: "Tempestade de pétalas", prisma: "Prisma", neon: "Neon", raikiri: "Raikiri", manda: "Manda", gelo: "Espelhos de gelo", jade: "Amuleto de jade", mokuton: "Mokuton", akatsuki: "Marca da Akatsuki" };
export const FVIVOS: Record<string, string> = { cerejas: "Cerejeiras ao vento", neve: "Nevasca na montanha", lanternas: "Festival das lanternas", floresta: "Floresta dos olhos", chuva: "Cidade sob a chuva", deserto: "Tempestade de areia", lua: "Lua vermelha no bambuzal", mar: "Mar bravo", ilusao: "Lua da ilusão", akatsuki: "Reunião da Akatsuki" };
export const CAPAS: Record<string, string> = { cena: "Cena viva", manga: "Página de mangá", mural: "Mural de fotos", bingo: "Livro Bingo", rolo: "Pergaminho", akatsuki: "Anéis da Akatsuki" };
export const EXCL: Record<string, Record<string, string>> = { nm: NOMES, bv: VIVAS, fv: FVIVOS, cp: CAPAS, pc: PECA_APOIO };

/** Informações que podem ir no cartão: nome e ícone. */
export const INFOS: Record<string, [string, string]> = { tempo: ["Tempo de jogo", "clock"], idade: ["Idade da vila", "calendar"], prestigio: ["Prestígio", "lendario"], aprovacao: ["Aprovação", "heart"], felicidade: ["Felicidade", "heart"], moradores: ["Moradores", "pop"], ninjas: ["Ninjas", "shuriken"], forca: ["Força do top 10", "sword"], missoes: ["Missões cumpridas", "missoes"], expedicoes: ["Expedições", "expedicao"], lendarios: ["Lendários", "lendario"], anime: ["Personagens do anime", "convocar"], clas: ["Clãs criados", "conselho"], nascimentos: ["Nascimentos", "baby"], geracoes: ["Gerações", "casamentos"] };
export type Pessoa = { id: number; name: string; sex: "M" | "F"; image?: string | null; look?: import("./kv").KageLook | null; clan_id?: number | null; kekkei?: string | null; olho?: import("./olho").Olho | null; tier?: number; char_id?: number; is_legend?: boolean; is_kage?: boolean; role: string; rank: number; age: number; power: number };
export type DadosCartao = { i?: string[]; t?: (Premio | string)[]; n?: number; r?: string; cp?: string; ci?: number[] };
export type Cartao = { id: string; name: string; country: string; kage: string | null; flag: import("./kv").Flag; avatar?: string | null; torre?: number; alianca?: { name: string; tag: string } | null; data: DadosCartao; photo?: string | null; nums: Record<string, number>; ranks?: Record<string, [number, number, number]> | null; meu?: boolean; ninja?: Pessoa | null; capa?: Pessoa[] | null; titulos?: (Premio | string)[] };
/** 90061 segundos vira "1 dia e 1 h". */
export function tempoDe(s: number) { const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return d ? `${d} dia${d > 1 ? "s" : ""}${h ? ` e ${h} h` : ""}` : h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`; }
/** Tudo o que muda para quem apoia, com o normal ao lado. */
export const VANTAGENS: { k: string; icon: string; nome: string; todos: string; apoia: string; nota?: string }[] = [
  { k: "tempo", icon: "clock", nome: "Tempo das atividades", todos: "Normal", apoia: "20% menor", nota: "Missões, expedições, obras, forja, viagens, treinos, ferimentos e gravidez. Exames, raids, invasões, leilões e a Grande Guerra têm hora marcada para todos e não mudam." },
  { k: "descanso", icon: "heart", nome: "Descanso dos ninjas", todos: "Normal", apoia: "Metade do tempo" },
  { k: "garantia", icon: "convocar", nome: "Personagem garantido", todos: "Só na sorte", apoia: "A cada 100 convocações", nota: "A centésima traz um personagem do anime de nível raro ou melhor." },
  { k: "convite", icon: "convidar", nome: "Prêmio por amigo convidado", todos: "1.500 ryō, 300 de cada recurso e 2 pergaminhos", apoia: "O dobro de ryō, recursos e pergaminhos" },
  { k: "fotos", icon: "camera", nome: "Moradores com foto escolhida", todos: "Até 5", apoia: "Até 10", nota: "O Kage não conta." },
  { k: "lendario", icon: "lendario", nome: "Imagem dos personagens do anime", todos: "Original ou skins do passe", apoia: "Você envia a sua", nota: "Vale para quem mora na sua vila, e a imagem passa por aprovação antes de aparecer." },
  { k: "olhos", icon: "olho", nome: "Olhos do Kage", todos: "Os que você ganhar no passe", apoia: "Todos os 28, um diferente de cada lado" },
  { k: "cartao", icon: "scroll", nome: "Cartão de visitas", todos: "Não tem", apoia: "Com foto, 3 títulos, ninja, ranking e capa" },
  { k: "selo", icon: "shield", nome: "Selo ao lado do nome", todos: "Não tem", apoia: "Em todas as telas do jogo" },
  { k: "mapa", icon: "mapa", nome: "Vila no mapa", todos: "Normal", apoia: "Com brilho dourado" },
];
/** Quanto do tempo normal as atividades levam na vila: 0,8 para quem apoia. O servidor faz a mesma conta. */
export const ritmo = (s: { apoio?: ApoioMini | null; config: Record<string, number> }) => (s.apoio?.on ? s.config.apoio_tempo ?? 0.8 : 1);
export const horasMin = (m: number) => { const t = Math.max(1, Math.round(m)), h = Math.floor(t / 60); return h ? `${h}h${t % 60 ? ` ${t % 60}min` : ""}` : `${t} min`; };
