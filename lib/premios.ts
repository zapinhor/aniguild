// Títulos e cosméticos de fim de temporada: os 3 primeiros de cada ranking levam para sempre.
// O servidor guarda só [temporada, categoria, posição]; nomes, cores e desenhos ficam aqui.
export type Premio = [number, string, number];
// t, m e f são prêmios de ranking; o resto são códigos do guarda-roupa do passe (título, moldura, fundo, efeito da logo, borda, aura e efeito da foto, cena, monumento) as versões dos gifs e a cor do nome (nc, grátis)
export type Cos = { t?: Premio; m?: Premio; f?: Premio; ti?: string; ml?: string; fu?: string; fx?: string; bo?: string; au?: string; fo?: string; ce?: string; mo?: string; nc?: string; gv?: string; gp?: string;
  ap?: number; nm?: string; bv?: string; fv?: string };   // só de quem apoia: marca, estilo do nome, borda viva e fundo vivo
type Cat = { nome: string; icon: string; cor: string; titulos: [string, string, string] };
export const CATS: Record<string, Cat> = {
  prestigio: { nome: "Prestígio", icon: "lendario", cor: "#f59e0b", titulos: ["Lenda Viva", "Glória da Nação", "Nome Respeitado"] },
  aprovacao: { nome: "Aprovação do povo", icon: "heart", cor: "#fb7185", titulos: ["Coração do Povo", "Voz do Povo", "Orgulho do Povo"] },
  moradores: { nome: "Moradores", icon: "pop", cor: "#38bdf8", titulos: ["Vila Sem Fim", "Grande Vila", "Vila Próspera"] },
  ryo: { nome: "Dinheiro", icon: "ryo", cor: "#facc15", titulos: ["Cofre de Ouro", "Mão de Ouro", "Bolsa Cheia"] },
  nascimentos: { nome: "Nascimentos", icon: "baby", cor: "#f9a8d4", titulos: ["Berço da Nação", "Vila das Famílias", "Nova Geração"] },
  fortes: { nome: "Ninjas mais fortes", icon: "sword", cor: "#ef4444", titulos: ["Exército Imbatível", "Tropa de Elite", "Lâmina Afiada"] },
  kage: { nome: "Força do Kage", icon: "crown", cor: "#f97316", titulos: ["Sombra Suprema", "Punho de Ferro", "Chama da Vontade"] },
  chunins: { nome: "Chunins no exame", icon: "scroll", cor: "#a3e635", titulos: ["Escola de Campeões", "Celeiro de Chunins", "Nova Guarda"] },
  jounins: { nome: "Jounins na prova", icon: "academia", cor: "#34d399", titulos: ["Berço de Mestres", "Mestres da Lâmina", "Guarda Jounin"] },
  puros: { nome: "Puro sangue", icon: "shield", cor: "#e11d48", titulos: ["Sangue Primordial", "Sangue Puro", "Sangue Nobre"] },
  linhagens: { nome: "Linhagens", icon: "casamentos", cor: "#4ade80", titulos: ["Clã Soberano", "Linhagem Ilustre", "Linhagem Forte"] },
  missoes: { nome: "Missões", icon: "missoes", cor: "#60a5fa", titulos: ["Vontade de Fogo", "Sempre em Campo", "Dever Cumprido"] },
  expedicoes: { nome: "Expedições", icon: "expedicao", cor: "#2dd4bf", titulos: ["Além do Mapa", "Rota Desconhecida", "Pé na Estrada"] },
  negocios: { nome: "Negociações", icon: "mercado", cor: "#fbbf24", titulos: ["Império Comercial", "Rota de Ouro", "Bom Negócio"] },
  clas: { nome: "Clãs por mutação", icon: "conselho", cor: "#c084fc", titulos: ["Origem dos Clãs", "Berço de Linhagens", "Sangue Novo"] },
  anime: { nome: "Personagens do anime", icon: "convocar", cor: "#fb923c", titulos: ["Casa dos Heróis", "Rostos Famosos", "Nomes Conhecidos"] },
  lendarios: { nome: "Lendários", icon: "lendario", cor: "#fde68a", titulos: ["Panteão Ninja", "Morada das Lendas", "Toque Lendário"] },
  aliancas: { nome: "Alianças", icon: "diplomacia", cor: "#7dd3fc", titulos: ["Pacto Supremo", "Pacto Forte", "Pacto Firme"] },
};
export const METAL = [["#fde68a", "#f59e0b", "#92400e"], ["#f5f5f4", "#a8a29e", "#57534e"], ["#fdba74", "#c2703d", "#7c2d12"]] as const;   // claro, médio e escuro de cada posição
export const tituloDe = (p?: Premio | null) => (p ? CATS[p[1]]?.titulos[p[2] - 1] ?? null : null);
export const metalDe = (p: Premio) => METAL[p[2] - 1] ?? METAL[2];

// enfeites da moldura e do fundo: um desenho pequeno por categoria, numa caixa de -5 a 5
export const ENFEITE: Record<string, string> = {
  prestigio: "M0 -5 L1.4 -1.6 L5 -1.4 L2.2 .9 L3.1 4.5 L0 2.5 L-3.1 4.5 L-2.2 .9 L-5 -1.4 L-1.4 -1.6Z",
  aprovacao: "M0 4.6 C-7 -.6 -3.8 -5.6 0 -2.4 C3.8 -5.6 7 -.6 0 4.6Z",
  moradores: "M0 -5 L5 -.6 H3.4 V4.6 H-3.4 V-.6 H-5Z",
  ryo: "M0 -4.8 A4.8 4.8 0 1 1 -.01 -4.8Z M-1.5 -1.5 V1.5 H1.5 V-1.5Z",
  nascimentos: "M0 -5 C2.4 -1.6 4.4 .2 4.4 2 A4.4 3.4 0 0 1 -4.4 2 C-4.4 .2 -2.4 -1.6 0 -5Z",
  fortes: "M0 -5.6 L1.6 -2.6 V2 H3.4 V3.4 H.9 V5.4 H-.9 V3.4 H-3.4 V2 H-1.6 V-2.6Z",
  kage: "M0 -5.6 C1 -3 4.6 -1.6 4 2 C3.6 4.4 1.8 5.2 0 5.2 C-1.8 5.2 -3.6 4.4 -4 2 C-4.2 .4 -2.8 -.4 -2.6 -2 C-1.4 -1.4 -.4 -3 0 -5.6Z",
  chunins: "M-4 -5 H4 V-3 H3 V3 H4 V5 H-4 V3 H-3 V-3 H-4Z",
  jounins: "M0 -5.4 L1.6 -1.6 L5.4 0 L1.6 1.6 L0 5.4 L-1.6 1.6 L-5.4 0 L-1.6 -1.6Z M0 -1.1 A1.1 1.1 0 1 0 .01 -1.1Z",
  puros: "M-1 -4.4 A3.2 3.2 0 1 1 -1.4 1.9 C-.4 3.6 1.6 4.6 4 4.6 C-1.6 6.6 -5 2.6 -4.2 -1.6 A3.2 3.2 0 0 1 -1 -4.4Z",
  linhagens: "M0 -5.4 C4.6 -2.6 4.6 2.4 0 5.4 C-4.6 2.4 -4.6 -2.6 0 -5.4Z M-.4 -3 V4 H.4 V-3Z",
  missoes: "M0 -5.6 L2.6 -.4 L0 1.6 L-2.6 -.4Z M-.8 1.4 H.8 V3.4 A1.5 1.5 0 1 1 -.8 3.4Z",
  expedicoes: "M0 -5.4 L4.6 4.8 L0 2.2 L-4.6 4.8Z",
  negocios: "M-3 -4 H3 L5.2 -.8 L0 5 L-5.2 -.8Z",
  clas: "M0 -5.2 C1.8 -2.8 1.8 -1.8 0 0 C-1.8 -1.8 -1.8 -2.8 0 -5.2Z M4.6 3 C1.6 2.8 .8 2 0 0 C2.6 -.4 3.4 .2 4.6 3Z M-4.6 3 C-1.6 2.8 -.8 2 0 0 C-2.6 -.4 -3.4 .2 -4.6 3Z",
  anime: "M0 -5.6 C.6 -1.4 1.4 -.6 5.6 0 C1.4 .6 .6 1.4 0 5.6 C-.6 1.4 -1.4 .6 -5.6 0 C-1.4 -.6 -.6 -1.4 0 -5.6Z",
  lendarios: "M-5 3.6 L-5.4 -3.2 L-2.2 -.4 L0 -5 L2.2 -.4 L5.4 -3.2 L5 3.6Z",
  aliancas: "M-2 -3.4 A3.4 3.4 0 1 0 -1.9 3.4 A3.4 3.4 0 0 0 -2 -3.4Z M-2 -1.6 A1.6 1.6 0 1 1 -2.1 1.6Z M2 -3.4 A3.4 3.4 0 1 1 1.9 3.4 A3.4 3.4 0 0 1 2 -3.4Z M2 -1.6 A1.6 1.6 0 1 0 2.1 1.6Z",
};
/** Fundo do 1º lugar: brilho na cor da categoria e o desenho dela repetido. Serve para qualquer cartão. */
export function fundoCss(p?: Premio | null, base = ""): React.CSSProperties {
  const c = p && CATS[p[1]]; if (!c) return base ? { backgroundImage: base } : {};
  const d = ENFEITE[p[1]], svg = `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56'><g fill='${c.cor}' fill-opacity='.2' fill-rule='evenodd'><path transform='translate(14 14) scale(1.5)' d='${d}'/><path transform='translate(42 42) scale(1.5)' d='${d}'/></g></svg>`;
  return { backgroundImage: [`linear-gradient(100deg, ${c.cor}40, transparent 45%, ${c.cor}26)`, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, base].filter(Boolean).join(", ") };
}
export type Agora = { cat: string; place: number; value: number };
export type Legado = { vid: string; logo?: string | null; name: string; country: string; crest: import("./kv").VCrest | null; color: string | null; kage: string | null; sex: "M" | "F" | null; master?: boolean;
  keep: { id: number; name: string; sex: "M" | "F"; rank: number; power: number; age: number; kekkei: string | null; clan: string | null; photo: string | null } | null };
export type InfoTemporada = { n: number; fim: string | null; keep: number | null; perdeu: boolean; auto: number | null; agora: Agora[]; premios: { s: number; cat: string; place: number; value: number; village: string }[]; cos: Cos | null; legado: Legado | null };
