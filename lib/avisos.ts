"use client";
import { comVolume, sfx } from "./sfx";
// Cada tipo de aviso tem o seu som, criado aqui (sem áudio do anime). O jogador ouve e desliga um por um no Perfil.
export type Aviso = { nome: string; icon: string; quando: string; som: () => void };
export const AVISOS: Record<string, Aviso> = {
  chat: { nome: "Chat", icon: "chat", quando: "Mensagem de outra vila", som: sfx.avChat },
  mercado: { nome: "Mercado", icon: "mercado", quando: "Compras, vendas, presentes e rotas", som: sfx.avMercado },
  missao: { nome: "Missões", icon: "missoes", quando: "Equipe voltou de missão", som: sfx.avMissao },
  expedicao: { nome: "Expedições", icon: "expedicao", quando: "Expedição voltou", som: sfx.avExpedicao },
  reliquia: { nome: "Relíquias", icon: "reliquia", quando: "Relíquia achada na sua vila ou uma especial em outra", som: sfx.avLendario },
  exame: { nome: "Exames", icon: "scroll", quando: "Exame começou, fases e resultados", som: sfx.avExame },
  povo: { nome: "Pedidos do povo", icon: "conselho", quando: "Pedido novo no Conselho e festas", som: sfx.avPovo },
  guerra: { nome: "Guerra", icon: "guerra", quando: "Ataques, emboscadas e golpes", som: sfx.avGuerra },
  morte: { nome: "Perdas", icon: "alert", quando: "Mortes e deserções", som: sfx.avMorte },
  chegada: { nome: "Chegadas", icon: "traveler", quando: "Viajantes na entrada e novos moradores", som: sfx.avChegada },
  familia: { nome: "Nascimentos", icon: "baby", quando: "Um bebê nasceu", som: sfx.birth },
  casamento: { nome: "Casamentos", icon: "casamentos", quando: "Casamentos na vila", som: sfx.avCasamento },
  obra: { nome: "Construções", icon: "construcoes", quando: "Obra concluída na vila ou no país", som: sfx.avObra },
  academia: { nome: "Academia", icon: "academia", quando: "Formaturas, treinos e trabalho", som: sfx.avAcademia },
  hospital: { nome: "Hospital", icon: "hospital", quando: "Curas e leitos para outras vilas", som: sfx.avHospital },
  kage: { nome: "Meu Kage", icon: "crown", quando: "Treinos e lutas do Kage", som: sfx.avKage },
  diplomacia: { nome: "Diplomacia", icon: "diplomacia", quando: "Pactos, alianças e amizades", som: sfx.avDiplomacia },
  negocio: { nome: "Negócios", icon: "diplomacia", quando: "Ofertas, trocas, empréstimos e resgates", som: sfx.avNegocio },
  reserva: { nome: "Reserva natural", icon: "reserva", quando: "Aluguel de lote, carga que chegou e pedido de escolta", som: sfx.avReserva },
  leilao: { nome: "Leilões e apostas", icon: "martelo", quando: "Lance coberto, arremate e resultado de aposta", som: sfx.avLeilao },
  pais: { nome: "Ameaça do país", icon: "sword", quando: "Uma ameaça apareceu, seus ninjas voltaram ou ela foi vencida", som: sfx.avBesta },
  terra: { nome: "Terras raras", icon: "globo", quando: "Ataque ao posto, carga que chegou e terra tomada", som: sfx.avGuerra },
  raid: { nome: "Raids", icon: "sword", quando: "A sala de espera abriu, o chefe apareceu e os prêmios saíram", som: sfx.avBesta },
  grandeguerra: { nome: "Grande Guerra", icon: "guerra", quando: "Convocação, turnos e o fim da guerra", som: sfx.avLendario },
  forja: { nome: "Forja", icon: "martelo", quando: "Uma peça ficou pronta", som: sfx.avObra },
  besta: { nome: "Bestas e jinchuuriki", icon: "besta", quando: "Eventos das bestas e sinais do jinchuuriki", som: sfx.avBesta },
  lendario: { nome: "Lendários", icon: "lendario", quando: "Um lendário apareceu ou chegou", som: sfx.avLendario },
  olho: { nome: "Sharingan", icon: "olho", quando: "Um Sharingan despertou ou evoluiu", som: sfx.avOlho },
  dote: { nome: "Poder do clã", icon: "lendario", quando: "O poder de um clã criado despertou, chegou à forma plena ou mudou", som: sfx.avOlho },
  poder: { nome: "Selo e portões", icon: "portao", quando: "Selo Byakugou cheio, vida salva e portão aberto", som: sfx.avOlho },
  temporada: { nome: "Temporadas", icon: "ranking", quando: "Fim e começo de temporada", som: sfx.avLendario },
  apoio: { nome: "Apoie aqui", icon: "heart", quando: "Pagamentos, prazo do seu apoio e resposta das imagens que você pediu", som: sfx.scroll },
  passe: { nome: "Passe de batalha", icon: "bag", quando: "Abertura da trilha paga e recompensas entregues no fim da temporada", som: sfx.scroll },
  pergaminho: { nome: "Pergaminhos", icon: "convocar", quando: "Pergaminhos e convites", som: sfx.scroll },
};
const DO_REGISTRO: Record<string, string> = { mercado: "mercado", presente: "mercado", rota: "mercado", missao: "missao", expedicao: "expedicao", reliquia: "reliquia", reliquiamundo: "reliquia", exame: "exame", conselho: "povo", festival: "povo", guerra: "guerra", golpe: "guerra",
  morte: "morte", desercao: "morte", viajantes: "chegada", chegada: "chegada", fundacao: "chegada", mestre: "chegada", nascimento: "familia", casamento: "casamento", construcao: "obra", obrapais: "obra", ameaca: "pais", meta: "povo", academia: "academia", treino: "academia", sabio: "academia", trabalho: "academia",
  apoio: "apoio", passe: "passe", hospital: "hospital", kage: "kage", diplomacia: "diplomacia", besta: "besta", jin: "besta", negocio: "negocio", reserva: "reserva", leilao: "leilao", aposta: "leilao", lendario: "lendario", pergaminho: "pergaminho", convite: "pergaminho", selo: "poder", portao: "poder", dote: "dote", temporada: "temporada", olho: "olho", terra: "terra", raid: "raid", grandeguerra: "grandeguerra", forja: "forja" };
export const avisoDe = (kind: string) => DO_REGISTRO[kind] ?? "povo";

const KEY = "kv-avisos-off";
export const desligados = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
export const ligarAviso = (id: string, on: boolean) => localStorage.setItem(KEY, JSON.stringify([...desligados().filter((x) => x !== id), ...(on ? [] : [id])]));
// vários avisos juntos: um som de cada tipo, um depois do outro, até 3
let livre = 0;
export function tocarAvisos(ids: string[]) {
  const off = desligados();
  [...new Set(ids)].filter((x) => AVISOS[x] && !off.includes(x)).slice(0, 3).forEach((x) => {
    const t = Math.max(Date.now(), livre); livre = t + 900; setTimeout(() => comVolume(AVISOS[x].som), t - Date.now());
  });
}
