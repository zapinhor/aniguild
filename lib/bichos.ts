// Bichos do anime que ameaçam os países: foto da cena, nome original e onde fica a cabeça (para o corte da imagem).
import type { Country } from "./kv";
export type Bicho = { nome: string; foco: string };
export const BICHOS: Record<string, Bicho> = {
  aranha: { nome: "Kyodaigumo, a aranha de Kidōmaru", foco: "50% 30%" }, cobras: { nome: "As três cobras gigantes", foco: "50% 28%" }, camaleao: { nome: "Camaleão gigante, invocação de Pain", foco: "50% 55%" },
  serpente: { nome: "Manda, a cobra de Orochimaru", foco: "50% 60%" }, lula: { nome: "Lula gigante", foco: "50% 45%" }, marlim: { nome: "Marlim gigante", foco: "50% 45%" },
  golem: { nome: "Golem de terra de Jirōbō", foco: "50% 25%" }, rinoceronte: { nome: "Rinoceronte gigante, invocação de Pain", foco: "50% 45%" }, panda: { nome: "Panda gigante, invocação de Pain", foco: "50% 18%" },
  ave: { nome: "Águia gigante", foco: "50% 78%" }, garuda: { nome: "Garuda, o falcão de Sasuke", foco: "50% 35%" }, planador: { nome: "Ave gigante", foco: "50% 55%" },
  lacraia: { nome: "Lacraia gigante", foco: "50% 38%" }, tartaruga: { nome: "Tartaruga-leão", foco: "50% 60%" }, baku: { nome: "Baku, a invocação de Danzō", foco: "50% 65%" },
};
const PAIS: Record<Country, string> = { fogo: "aranha", agua: "serpente", terra: "golem", raio: "ave", vento: "lacraia" };
/** código do bicho com foto; código antigo cai no bicho do país */
export const bichoDe = (code: string | undefined, pais: string) => (code && BICHOS[code] ? code : PAIS[pais as Country] ?? "aranha");
export const fotoBicho = (code: string, mini = false) => `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/bichos/${code}${mini ? "-p" : ""}.webp`;
