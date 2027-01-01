// Personalização grátis do Perfil: qualquer conta usa, sem passe nem apoio. A mesma lista fica no servidor (kv_gratis, migração 0125).
/** Cor do nome da vila: nome e cor, sempre clara para ler no fundo escuro. */
export const CORES: Record<string, [string, string]> = {
  brasa: ["Vermelho brasa", "#f87171"], raposa: ["Laranja raposa", "#fb923c"], relampago: ["Amarelo relâmpago", "#fde047"], folha: ["Verde folha", "#86efac"],
  chakra: ["Azul chakra", "#7dd3fc"], veneno: ["Roxo veneno", "#c4b5fd"], cerejeira: ["Rosa cerejeira", "#f9a8d4"], aco: ["Cinza aço", "#a8b3c4"],
};
export const TITULOS_GRATIS: Record<string, [string, string, string]> = {   // nome, cor clara e cor da borda
  aprendiz: ["Kage Aprendiz", "#e7e5e4", "#78716c"], vontade: ["Vontade do Fogo", "#fed7aa", "#ea580c"], ramen: ["Fã de Rāmen", "#fef3c7", "#d97706"], estrategia: ["Mente Estrategista", "#bae6fd", "#0284c7"],
  familia: ["Vila é Família", "#fbcfe8", "#db2777"], paz: ["Em Busca da Paz", "#d1fae5", "#059669"], treino: ["Treino Todo Dia", "#fecaca", "#dc2626"], comercio: ["Bom de Negócio", "#fde68a", "#ca8a04"],
};
export const NOMES_GRATIS: Record<string, Record<string, string>> = {
  cor: Object.fromEntries(Object.entries(CORES).map(([k, [n]]) => [k, n])),
  borda: { madeira: "Madeira", corda: "Corda trançada", bandana: "Placa da bandana", shuriken: "Shurikens", explosiva: "Papel-bomba", ramos: "Ramos verdes" },
  aura: { azul: "Chakra azul", verde: "Chakra verde", vermelho: "Chakra vermelho", dourado: "Chakra dourado" },
  foto: { pb: "Preto e branco", antiga: "Foto antiga", nanquim: "Tinta nanquim" },
  fundo: { mata: "Mata da folha", dunas: "Dunas do deserto", ondas: "Ondas do mar", picos: "Picos nas nuvens", rochas: "Vale de rochas", papel: "Pergaminho" },
  titulo: Object.fromEntries(Object.entries(TITULOS_GRATIS).map(([k, [n]]) => [k, n])),
  moldura: { ferro: "Ferro", corda: "Corda", madeira: "Madeira", ondas: "Ondas" },
};
/** Todos os códigos grátis, no formato do guarda-roupa: "borda:madeira". */
export const GRATIS = Object.entries(NOMES_GRATIS).flatMap(([t, m]) => Object.keys(m).map((c) => `${t}:${c}`));
const DE = new Set(GRATIS);
export const ehGratis = (c: string) => DE.has(c);
