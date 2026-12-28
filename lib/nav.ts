// Menu do jogo: poucas entradas, cada uma com as suas telas em abas no topo da página.
import type { GameState } from "./kv";
import { equipesEmRisco } from "./exame";
import { NOTAS, temNota } from "./notas";

export type Tela = { href: string; label: string; torre?: number; master?: boolean };
export type Area = { label: string; icon: string; telas: Tela[]; so?: "passe" | "apoio" };   // so: fica no grupo separado do menu e só existe quando o servidor manda o passe (temporada aberta) ou o apoio
export const AREAS: Area[] = [
  { label: "Vila", icon: "vila", telas: [{ href: "/", label: "Vila" }, { href: "/recursos/", label: "Recursos" }, { href: "/reliquias/", label: "Relíquias" }, { href: "/forja/", label: "Forja" }] },
  { label: "Moradores", icon: "moradores", telas: [{ href: "/moradores/", label: "Moradores" }, { href: "/casamentos/", label: "Casamentos" }, { href: "/clas/", label: "Clãs e linhagens" }, { href: "/hospital/", label: "Hospital" }] },
  { label: "Construções", icon: "construcoes", telas: [{ href: "/construcoes/", label: "Construções" }] },
  { label: "Missões", icon: "missoes", telas: [{ href: "/missoes/", label: "Missões" }, { href: "/expedicoes/", label: "Expedições", torre: 3 }, { href: "/ao-vivo/", label: "Ao vivo" }] },
  { label: "Academia", icon: "academia", telas: [{ href: "/academia/", label: "Academia e equipes" }, { href: "/exame/", label: "Exame Chunin" }, { href: "/exame-interno/", label: "Exame interno" }, { href: "/jounin/", label: "Prova Jounin e ANBU" }, { href: "/sabios/", label: "Treino sábio" }, { href: "/poderes/", label: "Selo e portões" }] },
  { label: "Convocar", icon: "convocar", telas: [{ href: "/convocar/", label: "Convocar" }] },
  { label: "Meu Kage", icon: "crown", telas: [{ href: "/kage/", label: "Meu Kage" }, { href: "/perfil/", label: "Perfil e avisos" }] },
  { label: "Mapa", icon: "mapa", telas: [{ href: "/mapa/", label: "Mapa" }, { href: "/obra/", label: "Meu país" }, { href: "/reserva/", label: "Reserva natural", torre: 2 }] },
  { label: "Comércio", icon: "mercado", telas: [{ href: "/mercado/", label: "Mercado", torre: 2 }, { href: "/negocios/", label: "Negócios", torre: 2 }, { href: "/leilao/", label: "Leilões", torre: 2 }] },
  { label: "Guerra", icon: "guerra", telas: [{ href: "/guerra/", label: "Guerra e invasões", torre: 4 }, { href: "/terras/", label: "Terras raras", torre: 3 }, { href: "/raid/", label: "Raids" }, { href: "/grande-guerra/", label: "Grande Guerra" }, { href: "/diplomacia/", label: "Diplomacia", torre: 3 }, { href: "/bestas/", label: "Bestas com cauda" }, { href: "/jinchuuriki/", label: "Jinchuuriki" }] },
  { label: "Lendários", icon: "lendario", telas: [{ href: "/lendarios/", label: "Lendários", torre: 5 }] },
  { label: "Notícias", icon: "feed", telas: [{ href: "/mundo/", label: "Notícias" }, { href: "/novidades/", label: "Notas da versão" }] },
  { label: "Ranking", icon: "ranking", telas: [{ href: "/ranking/", label: "Ranking" }] },
  { label: "Convites e códigos", icon: "convidar", telas: [{ href: "/convidar/", label: "Convidar amigos" }, { href: "/codigos/", label: "Códigos" }] },
  { label: "Passe de batalha", icon: "passe", so: "passe", telas: [{ href: "/passe/", label: "Passe de batalha" }] },
  { label: "Apoie aqui", icon: "heart", so: "apoio", telas: [{ href: "/apoie/", label: "Apoie aqui" }] },
];
// na barra de baixo do celular
export const NA_BARRA = ["Vila", "Moradores", "Missões", "Mapa"];

export const naTela = (href: string, path: string | null) => (href === "/" ? path === "/" : path === href.replace(/\/$/, "") || !!path?.startsWith(href));
export const areaDe = (path: string | null) => AREAS.find((a) => a.telas.some((t) => naTela(t.href, path))) ?? null;

export type Selo = { n?: number; text?: string; tone: "red" | "amber" | "green"; title: string; pulse?: boolean };
/** O que espera o jogador em cada tela. */
export function selos(s: GameState, semCla: boolean): Record<string, Selo> {
  const o: Record<string, Selo> = {}, v = s.village, risco = equipesEmRisco(s).length;
  const grads = s.residents.filter((r) => r.status === "morador" && (r.prep ?? 0) >= 100 && r.age >= 12).length + (v.jonin_picks ?? 0);
  if (temNota()) o["/novidades/"] = { text: "novo", tone: "green", title: `Saíram as notas da versão ${NOTAS[0].v}` };
  if (s.council.length) o["/"] = { n: s.council.length, tone: "amber", title: "Pedidos do povo" };
  if (grads) o["/academia/"] = { n: grads, tone: "green", title: "Estudantes prontos para a formatura" };
  if (s.exam?.live) o["/exame/"] = { text: "AO VIVO", tone: "red", title: "O exame está acontecendo", pulse: true };
  else if (risco) o["/exame/"] = { n: risco, tone: "red", title: "Equipes que podem ser desclassificadas" };
  const ex = s.jonin_ext, agora = Date.now();
  if (ex?.live) o["/jounin/"] = { text: "AO VIVO", tone: "red", title: "A Prova Jounin externa está acontecendo", pulse: true };
  else if (v.jonin_exam && new Date(v.jonin_exam.ends_at).getTime() > agora) o["/jounin/"] = { text: "AO VIVO", tone: "red", title: "A Prova Jounin da vila está acontecendo", pulse: true };
  if (v.chunin_exam && new Date(v.chunin_exam.ends_at).getTime() > agora) o["/exame-interno/"] = { text: "AO VIVO", tone: "red", title: "O exame interno está acontecendo", pulse: true };
  if (semCla) o["/kage/"] = { text: "clã", tone: "amber", title: "Sorteie o clã do seu Kage", pulse: true };
  if (s.passe?.n) o["/passe/"] = { n: s.passe.n, tone: "green", title: "Recompensas do passe para pegar" };
  if (s.apoio?.fila) o["/apoie/"] = { n: s.apoio.fila, tone: "amber", title: "Imagens esperando a sua aprovação" };
  if (s.offers) o["/negocios/"] = { n: s.offers, tone: "amber", title: "Ofertas e resgates esperando você" };
  if (s.leitos) o["/hospital/"] = { n: s.leitos, tone: "amber", title: "Vilas pedindo leitos no seu hospital" };
  if (s.reserva) o["/reserva/"] = { n: s.reserva, tone: "amber", title: "Propostas de aluguel e escolta esperando você" };
  if (s.work?.todo) o["/obra/"] = { text: "doar", tone: "amber", title: "Você já pode pagar o mínimo que dá direito ao bônus da obra" };
  if (s.incoming.length) o["/guerra/"] = { n: s.incoming.length, tone: "red", title: "Ataques chegando", pulse: true };
  if (s.raid) o["/raid/"] = { text: "chefe", tone: "red", title: "Um chefe de raid apareceu e sua vila ainda não lutou" };
  if (s.terra) o["/terras/"] = { n: s.terra, tone: "red", title: "Suas terras raras precisam de atenção", pulse: true };
  if (s.gw?.status === 1) o["/grande-guerra/"] = s.gw.order ? { text: "ordens", tone: "red", title: "Dê a ordem deste turno da Grande Guerra", pulse: true } : { text: "guerra", tone: "red", title: "A Grande Guerra está acontecendo" };
  else if (s.gw?.status === 0) o["/grande-guerra/"] = { text: "convocação", tone: "red", title: "A Grande Guerra foi declarada" };
  const jin = s.besta?.host ? s.residents.find((r) => r.id === s.besta!.host)?.jin : null;
  if (s.besta && !s.besta.host) o["/jinchuuriki/"] = { text: "escolher", tone: "red", title: `Escolha quem vai guardar ${s.besta.name}`, pulse: true };
  else if (jin?.w) o["/jinchuuriki/"] = { text: "perigo", tone: "red", title: `${s.besta!.name} está tentando sair`, pulse: true };
  return o;
}
/** Um selo só para a área: o mais urgente, somando os números quando dá. */
export function seloDaArea(a: Area, m: Record<string, Selo>): Selo | null {
  const l = a.telas.map((t) => m[t.href]).filter(Boolean) as Selo[];
  if (!l.length) return null;
  const top = l.find((x) => x.tone === "red") ?? l.find((x) => x.text) ?? l[0];
  return top.text || l.some((x) => x.text) ? top : { ...top, n: l.reduce((t, x) => t + (x.n ?? 0), 0), title: l.map((x) => x.title).join(" · ") };
}
