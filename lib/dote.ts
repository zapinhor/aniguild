// O poder dos clãs criados (mesmas tabelas de kv_0103_poder_do_cla.sql): tipo, aparência, despertar, benefícios e malefícios.
import { PROPRIAS, type Fx } from "./jutsu";
import { age, type Clan, type GameState, type Resident } from "./kv";

/** Desenho do olho ou da marca: s = peça, n = quantas, s2/n2 = segunda camada, p = centro, r = anéis, i = fundo, a = desenho, b = brilho. */
export type Desenho = { s: string; n: number; s2?: string; n2?: number; p: string; r: number; i: string; a: string; b: string };
export type Tipo = "olho" | "corpo" | "jutsu" | "arma" | "manto" | "forma";
export type Forma = "imediato" | "idade" | "treino" | "ritual" | "batalha" | "feito" | "sangue" | "morte" | "perda";
export type Poder = { t: Tipo; v: string; d?: string; cor: string; mc: string; e: Desenho; ea?: string; m?: string; f: Forma; tr: string[]; g1: string; g2: string; pt: number; at?: string; a0?: string; k?: Record<string, number | string> };
/** O poder numa pessoa: s = 0 dormindo, 1 desperto, 2 forma plena; x = barra; p, h, t, r = % que já valem. */
export type Dote = { c: number; s: 0 | 1 | 2; x: number; p?: number; h?: number; t?: number; r?: number; at?: string; w?: string };

export const TIPOS: Record<Tipo, { nome: string; desc: string; pt: number; base: string; icon: string }> = {
  olho: { nome: "Dōjutsu", desc: "Um olho próprio do clã, com a íris que você desenhar.", pt: 6, base: "+4 em golpe crítico", icon: "olho" },
  corpo: { nome: "Poder físico", desc: "O corpo do clã é a arma: pele, ossos, músculos ou garras.", pt: 6, base: "+4% nos golpes físicos", icon: "besta" },
  jutsu: { nome: "Poder de jutsu", desc: "Um elemento ou uma arte que só o seu clã domina.", pt: 6, base: "+4% nos jutsus", icon: "scroll" },
  arma: { nome: "Arma do clã", desc: "Uma arma que nasce do chakra ou do próprio corpo.", pt: 6, base: "+4 em golpe crítico", icon: "sword" },
  manto: { nome: "Manto gigante", desc: "Uma armadura gigante de chakra em volta do corpo, como o Susanoo.", pt: 3, base: "já vem com o manto", icon: "shield" },
  forma: { nome: "Transformação", desc: "Na forma plena, a pessoa muda de forma na luta.", pt: 6, base: "+4% de HP", icon: "lendario" },
};
export const FORMAS: Record<Forma, { nome: string; pt: number; desc: string; falta: string }> = {
  imediato: { nome: "Imediato", pt: 0, desc: "Quem tem o sangue já nasce com o poder. Não dá pontos.", falta: "Já nasce desperto." },
  idade: { nome: "Aos 12 anos", pt: 1, desc: "Desperta sozinho quando a pessoa faz 12 anos.", falta: "Desperta quando fizer 12 anos." },
  treino: { nome: "Treino completo", pt: 2, desc: "Desperta quando o treino da patente chega a 100%.", falta: "Desperta quando o treino da patente chegar a 100%." },
  ritual: { nome: "Ritual do clã", pt: 2, desc: "A vila paga 4.000 ryō por pessoa, a partir dos 12 anos, e ela descansa 12 horas.", falta: "Desperta num ritual da vila, a partir dos 12 anos." },
  batalha: { nome: "No calor da batalha", pt: 3, desc: "Missões, exames, guerras e ferimentos enchem uma barra. Cheia, o poder desperta.", falta: "Missões, exames, guerras e ferimentos enchem a barra. Cheia, o poder desperta." },
  feito: { nome: "Um grande feito", pt: 3, desc: "Desperta ao vencer uma missão de rank A ou S.", falta: "Desperta ao vencer uma missão de rank A ou S." },
  sangue: { nome: "Sangue puro", pt: 4, desc: "Só desperta em quem tem 80% de pureza ou mais.", falta: "Desperta em quem tem 80% de pureza ou mais, a partir dos 6 anos." },
  morte: { nome: "À beira da morte", pt: 5, desc: "Cada ferimento em combate tem 35% de chance de despertar o poder.", falta: "Cada ferimento em combate tem 35% de chance de despertar o poder. No terceiro, vem com certeza." },
  perda: { nome: "Pela perda", pt: 6, desc: "Só desperta ao perder alguém: família, marido ou esposa, ou alguém da equipe.", falta: "Desperta ao perder alguém: família, marido ou esposa, ou alguém da equipe." },
};
// pt negativo custa, positivo devolve. vale: "luta" = nas lutas ao vivo; "tudo" = em missões, guerras, exames e no dia a dia
export type Traco = { id: string; pt: number; nome: string; desc: string; vale: "tudo" | "luta"; contra?: string; fx?: boolean };
export const TRACOS: Traco[] = [
  { id: "sangue_forte", pt: -4, nome: "Sangue forte", desc: "+10% de poder.", vale: "tudo" },
  { id: "corpo_resistente", pt: -3, nome: "Corpo resistente", desc: "+12% de HP.", vale: "tudo", contra: "corpo_fragil" },
  { id: "aprende_rapido", pt: -3, nome: "Aprende rápido", desc: "+15% em todo treino e ganho.", vale: "tudo", contra: "treino_lento" },
  { id: "incansavel", pt: -2, nome: "Incansável", desc: "Descansa 30% menos depois das missões.", vale: "tudo", contra: "cansaco" },
  { id: "manto", pt: -4, nome: "Manto de chakra", desc: "Na forma plena, um manto gigante corta pela metade os próximos 4 golpes recebidos.", vale: "luta" },
  { id: "vontade", pt: -4, nome: "Vontade de ferro", desc: "Uma vez por luta, levanta com 12% da vida em vez de cair.", vale: "luta" },
  { id: "punho_pesado", pt: -3, nome: "Punho pesado", desc: "+20% de dano nos golpes físicos.", vale: "luta", contra: "punho_leve" },
  { id: "chakra_denso", pt: -3, nome: "Chakra denso", desc: "+22% de dano nos jutsus.", vale: "luta", contra: "jutsu_fraco" },
  { id: "reflexo", pt: -3, nome: "Reflexo", desc: "+15% de velocidade e mais esquiva.", vale: "luta", contra: "passo_pesado" },
  { id: "regenera", pt: -3, nome: "Regeneração", desc: "Recupera 2% da vida a cada ação.", vale: "luta" },
  { id: "pele_dura", pt: -3, nome: "Pele dura", desc: "Recebe 10% menos dano.", vale: "luta", contra: "guarda_aberta" },
  { id: "certeiro", pt: -2, nome: "Certeiro", desc: "+12 em golpe crítico.", vale: "luta" },
  { id: "folego", pt: -2, nome: "Fôlego longo", desc: "Golpes e jutsus gastam 40% menos.", vale: "luta", contra: "gasto_alto" },
  { id: "tec_prende", pt: -2, nome: "Técnica que prende", desc: "O alvo perde a vez.", vale: "luta", fx: true },
  { id: "tec_queima", pt: -1, nome: "Técnica que queima", desc: "O alvo continua perdendo vida.", vale: "luta", fx: true },
  { id: "tec_cura", pt: -1, nome: "Técnica que cura", desc: "Quem usa recupera 10% da vida, até 2 vezes por luta.", vale: "luta", fx: true },
  { id: "tec_perfura", pt: -1, nome: "Técnica que perfura", desc: "Não dá para desviar e ignora a defesa.", vale: "luta", fx: true },
  { id: "talento", pt: -1, nome: "Talento natural", desc: "Chega à forma plena 50% mais rápido.", vale: "tudo", contra: "dificil" },
  { id: "corpo_fragil", pt: 2, nome: "Corpo frágil", desc: "−7% de HP.", vale: "tudo", contra: "corpo_resistente" },
  { id: "treino_lento", pt: 2, nome: "Treino lento", desc: "−10% em todo treino e ganho.", vale: "tudo", contra: "aprende_rapido" },
  { id: "cansaco", pt: 2, nome: "Cansaço", desc: "Descansa 40% mais depois das missões.", vale: "tudo", contra: "incansavel" },
  { id: "gasto_alto", pt: 2, nome: "Gasto alto", desc: "Golpes e jutsus gastam 50% mais.", vale: "luta", contra: "folego" },
  { id: "guarda_aberta", pt: 2, nome: "Guarda aberta", desc: "Recebe 8% mais dano.", vale: "luta", contra: "pele_dura" },
  { id: "passo_pesado", pt: 2, nome: "Passo pesado", desc: "−8% de velocidade e menos esquiva.", vale: "luta", contra: "reflexo" },
  { id: "instavel", pt: 2, nome: "Poder instável", desc: "A técnica do clã cobra 9% da própria vida.", vale: "luta" },
  { id: "visao_falha", pt: 2, nome: "Visão falha", desc: "Erra 8% mais golpes.", vale: "luta" },
  { id: "demora", pt: 2, nome: "Demora a esquentar", desc: "Os 2 primeiros golpes da luta saem 18% mais fracos.", vale: "luta" },
  { id: "jutsu_fraco", pt: 2, nome: "Jutsu fraco", desc: "−12% de dano nos jutsus.", vale: "luta", contra: "chakra_denso" },
  { id: "punho_leve", pt: 2, nome: "Punho leve", desc: "−12% de dano nos golpes físicos.", vale: "luta", contra: "punho_pesado" },
  { id: "dificil", pt: 1, nome: "Domínio difícil", desc: "Chega à forma plena 40% mais devagar.", vale: "tudo", contra: "talento" },
];
export const tracoDe = (id: string) => TRACOS.find((t) => t.id === id);
export const MAX_BENS = 6, MAX_MALES = 4, RITUAL_RYO = 4000;
export const pontos = (t: Tipo, f: Forma, tr: string[]) => TIPOS[t].pt + FORMAS[f].pt + tr.reduce((s, x) => s + (tracoDe(x)?.pt ?? 0), 0);
/** Por que este traço não pode entrar agora (null = pode). */
export function tracoTrava(id: string, t: Tipo, tr: string[]): string | null {
  const x = tracoDe(id)!; if (tr.includes(id)) return null;
  if (id === "manto" && t === "manto") return "Já vem no tipo";
  const c = TRACOS.find((y) => tr.includes(y.id) && (y.contra === id || x.contra === y.id)); if (c) return `Não combina com ${c.nome}`;
  if (x.fx && tr.some((y) => tracoDe(y)?.fx)) return "Só um efeito na técnica";
  if (x.pt < 0 && tr.filter((y) => (tracoDe(y)?.pt ?? 0) < 0).length >= MAX_BENS) return `São até ${MAX_BENS} benefícios`;
  if (x.pt > 0 && tr.filter((y) => (tracoDe(y)?.pt ?? 0) > 0).length >= MAX_MALES) return `São até ${MAX_MALES} malefícios`;
  return null;
}
export const temManto = (t: Tipo, tr: string[]) => t === "manto" || tr.includes("manto");
/** Quem usa a silhueta em volta do corpo: mantos e transformações. */
export const temSilhueta = (t: Tipo, tr: string[]) => t === "forma" || temManto(t, tr);

/* ---------- estilo da técnica: o desenho e o som dela nas lutas ---------- */
const JUTSU = ["fogo", "agua", "vento", "raio", "terra", "gelo", "areia", "madeira", "sombra", "insetos", "gravidade", "mente"], CORPO = ["punho", "impacto"];
export const ESTILOS: Record<Tipo, string[]> = { olho: ["mente", "fogo", "gravidade", "sombra", "raio", "gelo"], corpo: CORPO, jutsu: JUTSU, arma: ["espada", "lanca", "foice", "martelo", "corrente", "arco"], manto: [...JUTSU, ...CORPO], forma: [...CORPO, ...JUTSU] };
export const ESTILO: Record<string, { nome: string; fx: Fx }> = {
  mente: { nome: "Ilusão", fx: "olho" }, fogo: { nome: "Fogo", fx: "fogo" }, agua: { nome: "Água", fx: "agua" }, vento: { nome: "Vento", fx: "vento" }, raio: { nome: "Raio", fx: "raio" }, terra: { nome: "Terra", fx: "terra" }, gelo: { nome: "Gelo", fx: "agua" }, areia: { nome: "Areia", fx: "areia" },
  madeira: { nome: "Madeira", fx: "madeira" }, sombra: { nome: "Sombra", fx: "sombra" }, insetos: { nome: "Insetos", fx: "insetos" }, gravidade: { nome: "Esfera de chakra", fx: "rasengan" }, punho: { nome: "Punhos", fx: "corpo" }, impacto: { nome: "Explosão de força", fx: "rasengan" },
  espada: { nome: "Espada", fx: "arma" }, lanca: { nome: "Lança", fx: "arma" }, foice: { nome: "Foice", fx: "arma" }, martelo: { nome: "Martelo", fx: "arma" }, corrente: { nome: "Corrente", fx: "arma" }, arco: { nome: "Arco", fx: "arma" },
};
export const MANTO_NOME: Record<string, string> = { guardiao: "Guardião", fera: "Fera", asas: "Asas", chamas: "Chamas", armadura: "Armadura" };

/* ---------- técnicas próprias: as lutas reconhecem pelo nome ---------- */
let visto: Clan[] | null = null;
/** Guarda as técnicas dos clãs criados para o desenho, a cor e o som das lutas. */
export function guardaTecnicas(clans: Clan[]) {
  if (clans === visto) return; visto = clans; PROPRIAS.clear();
  for (const c of clans) if (c.poder) { const p = c.poder, fx = ESTILO[p.v]?.fx ?? "corpo", sil = temSilhueta(p.t, p.tr) ? p.m : undefined, arma = p.t === "arma" ? p.v : undefined;
    PROPRIAS.set(p.g1, { fx, cor: p.cor, clan: c.id, arma }); PROPRIAS.set(p.g2, { fx, cor: p.cor, clan: c.id, arma, manto: sil, mantoCor: p.mc, forma: p.t === "forma" }); }
}

/* ---------- a pessoa ---------- */
export const NIVEL = ["Dormindo", "Desperto", "Forma plena"] as const;
export const clanDoPoder = (s: GameState | null | undefined, d?: Dote | null) => (d ? s?.clans.find((c) => c.id === d.c && c.poder) ?? null : null);
/** Barra até o próximo nível, em % (null quando o despertar não usa barra). */
export function barra(d: Dote, p: Poder): number | null {
  if (d.s === 2) return null;
  if (d.s === 1) return Math.min(99, Math.floor((d.x / 120) * 100));
  return p.f === "batalha" ? Math.min(99, Math.floor((d.x / 40) * 100)) : p.f === "morte" || p.f === "perda" ? Math.min(99, Math.floor(d.x)) : null;
}
/** Por que a pessoa não pode fazer o ritual agora (null = pode). Mesmas regras de kv_dote_ritual. */
export function ritualTrava(r: Resident, s: GameState, now: number): string | null {
  if (age(r) < 12) return "O ritual do clã começa aos 12 anos.";
  if (r.loan_from) return "Só quem é morador fixo da vila.";
  if (r.busy_until && new Date(r.busy_until).getTime() > now) return "Está fora da vila.";
  if (r.injured_until && new Date(r.injured_until).getTime() > now) return "Precisa se recuperar do ferimento primeiro.";
  if (s.village.ryo < RITUAL_RYO) return "Faltam ryō para o ritual.";
  return null;
}
/** Clãs que o jogador criou e que ainda não têm poder. */
export const semPoder = (s: GameState) => s.clans.filter((c) => c.mine && c.custom && c.named && !c.poder);

/* ---------- pontos de partida e sorteio do desenho ---------- */
export const PECAS = ["tomoe", "petala", "lamina", "estrela", "lua", "raio", "cruz", "espiral", "gota", "floco", "foice", "chama", "olho", "garra", "losango", "asa"];
export const CENTROS = ["redonda", "fenda", "anel", "estrela", "cruz", "ponto", "tripla", "nenhum"];
const pega = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const hsl = (h: number, s: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };
export function sorteia(): Desenho {
  const h = Math.random() * 360, dois = Math.random() < 0.55;
  return { s: pega(PECAS), n: pega([2, 3, 3, 4, 5, 6, 8]), ...(dois ? { s2: pega(PECAS), n2: pega([3, 4, 5, 6, 8]) } : {}), p: pega(CENTROS), r: pega([0, 0, 1, 2, 3]), i: hsl(h, 0.75, 0.5), a: Math.random() < 0.7 ? "#0c0a09" : hsl(h + 180, 0.9, 0.85), b: hsl(h + pega([0, 40, 180]), 0.95, 0.75) };
}
export const novoPoder = (c: Clan): Poder => { const t: Tipo = c.olhar ? "olho" : "jutsu"; return { t, v: ESTILOS[t][0], d: "", cor: c.color, mc: c.color, e: { s: "tomoe", n: 3, p: "redonda", r: 1, i: c.color, a: "#0c0a09", b: "#ffffff" }, m: "guardiao", f: "batalha", tr: [], g1: "", g2: "", pt: 0 }; };
