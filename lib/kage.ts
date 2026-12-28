// Opções da aparência do Kage. As mesmas listas são conferidas no banco (kv_kage_look, migração 0042).
export type KageCor = "fundo" | "pele" | "cabelo" | "cabelo2" | "sobr1" | "iris" | "iris2" | "roupa1" | "roupa2" | "chapeu1" | "chapeu2" | "rosto1" | "barba1" | "acess1" | "acess2" | "brinco1";
export type KagePeca = "frente" | "tras" | "sobr" | "olhos" | "padrao" | "boca" | "roupa" | "chapeu" | "rosto" | "barba" | "acess" | "brinco";
export type KageLook = Record<KageCor | KagePeca, string> & { padrao2?: string };   // padrao2: outro olho especial do lado direito
type Antigo = { pele: string; corte: string; cabelo: string; roupa: string; olhar: string; iris: string; boca: string; chapeu: string };

export const PECAS: Record<KagePeca, Record<string, string>> = {
  frente: { curto: "Curto", espetado: "Espetado", longo: "Repartido", rabo: "Franja solta", chanel: "Franja reta", cacheado: "Cacheado", lado: "De lado", caido: "Bagunçado", espinhos: "Espinhos", topete: "Para trás", ondas: "Ondas", hime: "Mechas", moicano: "Moicano", raspado: "Raspado", careca: "Careca" },
  tras: { nenhum: "Nada", longo: "Longo", medio: "Médio", chanel: "Chanel", espigado: "Juba", rabo: "Rabo", marias: "Marias", coques: "Dois coques", "coque-alto": "Coque alto", tranca: "Trança", cacheado: "Cacheado" },
  sobr: { firme: "Firme", calmo: "Calma", vivo: "Leve", grossa: "Grossa", fina: "Fina", triste: "Preocupada", raio: "Raio", nenhuma: "Nenhuma" },
  olhos: { firme: "Firme", calmo: "Calmo", vivo: "Vivo", cansado: "Cansado", raposa: "Raposa", fechado: "Fechado" },
  padrao: { normal: "Normal", sharingan: "Sharingan", mangekyou: "Mangekyou", rinnegan: "Rinnegan", byakugan: "Byakugan", gato: "Felino", sapo: "Modo Sábio" },
  boca: { serio: "Séria", "meio-sorriso": "Meio sorriso", sorriso: "Sorriso", grito: "Grito", dentes: "Sorrisão", presa: "Presas", triste: "Triste", bico: "Bico", palito: "Senbon" },
  roupa: { manto: "Manto", armadura: "Armadura", quimono: "Quimono", colete: "Jounin", capa: "Nuvens", haori: "Chamas", general: "Farda", pelo: "Com pelo", cachecol: "Cachecol", gola: "Gola alta", monge: "Monge" },
  chapeu: { kage: "De Kage", palha: "Palha", bandana: "Bandana", capuz: "Capuz", coroa: "Coroa", diadema: "Diadema", sem: "Nada" },
  rosto: { nenhum: "Nada", bigodes: "Bigodes", listras: "Listras", presas: "Presas", guerra: "Guerra", losango: "Losango", selo: "Selo", cicatriz: "Cicatriz", "cicatriz-x": "Em X", "cicatriz-nariz": "No nariz", olheiras: "Olheiras", sardas: "Sardas" },
  barba: { nenhuma: "Nada", curta: "Por fazer", cavanhaque: "Cavanhaque", bigode: "Bigode", cheia: "Cheia", longa: "Longa" },
  acess: { nenhum: "Nada", mascara: "Máscara", oculos: "Óculos", escuros: "Escuros", "tapa-olho": "Tapa-olho", bandagem: "Faixa", curativo: "Curativo", raposa: "De raposa" },
  brinco: { nenhum: "Nada", argola: "Argola", gota: "Gota", longo: "Longo" },
};
export const CORES: Record<KageCor, string[]> = {
  fundo: ["#6b4a3c", "#7c2a2a", "#2f4f7c", "#3f6a4a", "#5a3f7c", "#c98a22", "#2a2630"],
  pele: ["#f3d2ac", "#e7b88d", "#c78c62", "#92603f", "#6d4630"],
  cabelo: ["#2a2236", "#69402a", "#b2532c", "#e2b93c", "#d5dbe2", "#b3262b", "#e58fb5", "#3d5fa0", "#3f6a4a"], cabelo2: [], sobr1: ["#2c1828", "#69402a", "#b2532c", "#c99a2c", "#b8bec8"],
  iris: ["#7a4a2a", "#d98a1e", "#2f8fc8", "#4f8a4a", "#8a5ac0", "#d01c22", "#e8e4f4"], iris2: [],
  roupa1: ["#b2262a", "#305f8a", "#4a6a3a", "#3a3348", "#ece4d0", "#e08a2c", "#1f1b26"], roupa2: ["#e0a844", "#8a92a2", "#b2262a", "#ece4d0", "#2b2540"],
  chapeu1: ["#c02629", "#2a5f9b", "#4a7a35", "#c88a22", "#1f8a80", "#ece4d0", "#2b2540"], chapeu2: ["#e0a844", "#aab2c0", "#c02629", "#ece4d0"],
  rosto1: ["#c0262b", "#8c4a3a", "#4a2a20", "#6a3fa0", "#1c1024"], barba1: ["#2a2236", "#69402a", "#b2532c", "#d5dbe2"],
  acess1: ["#2c3f6c", "#1c1c24", "#c98a22", "#ece4d0", "#c0262b"], acess2: ["#c0262b", "#e0a844", "#1c1024"], brinco1: ["#e0a844", "#aab2c0", "#c0262b", "#2f8fc8"],
};
// cor que faz sentido ao trocar de peça, enquanto a pessoa não escolheu outra
export const SUGERE: Record<string, Partial<Record<KageCor, string>>> = {
  "padrao-sharingan": { iris: "#d01c22", iris2: "#d01c22" }, "padrao-mangekyou": { iris: "#d01c22", iris2: "#d01c22" }, "padrao-rinnegan": { iris: "#a58ad0", iris2: "#a58ad0" }, "padrao-byakugan": { iris: "#e8e4f4", iris2: "#e8e4f4" }, "padrao-gato": { iris: "#e0b02c", iris2: "#e0b02c" }, "padrao-sapo": { iris: "#e0b02c", iris2: "#e0b02c" },
  "roupa-manto": { roupa2: "#e0a844" }, "roupa-armadura": { roupa2: "#8a92a2" }, "roupa-colete": { roupa1: "#5f7a4a", roupa2: "#2c3a5c" }, "roupa-capa": { roupa1: "#1f1b26", roupa2: "#b3262b" }, "roupa-haori": { roupa1: "#f4f0e6", roupa2: "#c0262b" }, "roupa-general": { roupa1: "#1f3a5c", roupa2: "#c0262b" },
  "roupa-pelo": { roupa1: "#4a3a5c", roupa2: "#d8cbb8" }, "roupa-cachecol": { roupa1: "#3a3348", roupa2: "#c0262b" }, "roupa-gola": { roupa1: "#3a5f8c", roupa2: "#e0a844" }, "roupa-monge": { roupa1: "#e08a2c", roupa2: "#7c2a2a" },
  "chapeu-kage": { chapeu2: "#e0a844" }, "chapeu-palha": { chapeu1: "#d8b878", chapeu2: "#c0262b" }, "chapeu-bandana": { chapeu1: "#2c3f6c", chapeu2: "#aab2c0" }, "chapeu-capuz": { chapeu1: "#3a3348", chapeu2: "#c0262b" }, "chapeu-coroa": { chapeu1: "#c0262b", chapeu2: "#e0a844" }, "chapeu-diadema": { chapeu1: "#2f8fc8", chapeu2: "#e0a844" },
  "rosto-bigodes": { rosto1: "#4a2a20" }, "rosto-listras": { rosto1: "#c0262b" }, "rosto-presas": { rosto1: "#c0262b" }, "rosto-guerra": { rosto1: "#c0262b" }, "rosto-losango": { rosto1: "#6a3fa0" }, "rosto-selo": { rosto1: "#1c1024" }, "rosto-cicatriz": { rosto1: "#8c4a3a" }, "rosto-cicatriz-x": { rosto1: "#8c4a3a" }, "rosto-cicatriz-nariz": { rosto1: "#8c4a3a" }, "rosto-olheiras": { rosto1: "#2a1830" }, "rosto-sardas": { rosto1: "#a8643c" },
  "acess-mascara": { acess1: "#2c3f6c" }, "acess-oculos": { acess1: "#c98a22" }, "acess-escuros": { acess1: "#1c1c24" }, "acess-tapa-olho": { acess1: "#2a2030" }, "acess-bandagem": { acess1: "#ece4d0" }, "acess-curativo": { acess1: "#f0d8b0" }, "acess-raposa": { acess1: "#f4f0ea", acess2: "#c0262b" },
};
// peças do guarda-roupa do passe: só aparecem no editor de quem tem. As cores sugeridas são as do anime
export const PASSE_CORES: Record<string, Partial<Record<KageCor, string>>> = {
  "roupa-jiraiya": { roupa1: "#5f7a4a", roupa2: "#b3262b" }, "roupa-tsunade": { roupa1: "#4f7a4a", roupa2: "#b8b4a8" }, "roupa-orochimaru": { roupa1: "#e4ddca", roupa2: "#7a5aa0" }, "roupa-anbu": { roupa1: "#aab2c0", roupa2: "#23283a" }, "roupa-setimo": { roupa1: "#f4f0e6", roupa2: "#d9481c" }, "roupa-raikage": { roupa1: "#f1ede2", roupa2: "#d8b23c" },
  "roupa-guerra": { roupa1: "#46566a", roupa2: "#2a3550" }, "roupa-sabio": { roupa1: "#f1ede2", roupa2: "#2a2236" }, "roupa-kurama": { roupa1: "#f2a51e", roupa2: "#1c1210" }, "chapeu-chifres": { chapeu1: "#d9c8b0", chapeu2: "#b3262b" }, "acess-anbu": { acess1: "#f4f0ea", acess2: "#c0262b" }, "acess-tobi": { acess1: "#e07a1e", acess2: "#3a1a0c" },
  "roupa-akatsuki": { roupa1: "#14111a", roupa2: "#b9161b" }, "chapeu-akatsuki": { chapeu1: "#cfae74", chapeu2: "#f4efe4" },
};
Object.assign(SUGERE, PASSE_CORES);
const DO_PAIS: Record<string, [string, string]> = { fogo: ["#c02629", "#b2262a"], agua: ["#2a5f9b", "#305f8a"], vento: ["#4a7a35", "#4a6a3a"], terra: ["#c88a22", "#3a3348"], raio: ["#1f8a80", "#3a3348"] };
export function lookInicial(sex: string, country: string): KageLook {
  const [c, r] = DO_PAIS[country] ?? DO_PAIS.fogo;
  return { fundo: "#6b4a3c", pele: "#f3d2ac", frente: sex === "F" ? "longo" : "curto", tras: sex === "F" ? "longo" : "nenhum", cabelo: "#2a2236", cabelo2: "#2a2236", sobr: "firme", sobr1: "#2c1828", olhos: "firme", padrao: "normal", iris: "#7a4a2a", iris2: "#7a4a2a", boca: "serio",
    roupa: "manto", roupa1: r, roupa2: "#e0a844", chapeu: "kage", chapeu1: c, chapeu2: "#e0a844", rosto: "nenhum", rosto1: "#c0262b", barba: "nenhuma", barba1: "#2a2236", acess: "nenhum", acess1: "#2c3f6c", acess2: "#c0262b", brinco: "nenhum", brinco1: "#e0a844" };
}
// quem salvou antes das cores livres continua igual
export function lookNovo(l: KageLook | Antigo): KageLook {
  if (!("corte" in l)) return l;
  const cab = ({ nanquim: "#2a2236", castanho: "#69402a", cobre: "#b2532c", prata: "#d5dbe2", azul: "#3d5fa0", musgo: "#3f6a4a" } as Record<string, string>)[l.cabelo] ?? "#2a2236", ir = ({ castanho: "#7a4a2a", ambar: "#d98a1e", azul: "#2f8fc8", verde: "#4f8a4a", violeta: "#8a5ac0" } as Record<string, string>)[l.iris] ?? "#7a4a2a", [tipo, n] = l.roupa.split("-");
  const r1 = ({ manto: ["#b2262a", "#305f8a", "#4a6a3a", "#3a3348"], armadura: ["#b2262a", "#2f4a44", "#3a2f4c", "#6a4a2a"], quimono: ["#8c4a5a", "#33607c", "#e0a33c", "#3a3348"] } as Record<string, string[]>)[tipo]?.[+n - 1] ?? "#b2262a";
  return { ...lookInicial("M", "fogo"), pele: ({ clara: "#f3d2ac", dourada: "#e7b88d", morena: "#c78c62", castanha: "#92603f", escura: "#6d4630" } as Record<string, string>)[l.pele] ?? "#f3d2ac", frente: l.corte, tras: l.corte === "curto" || l.corte === "espetado" ? "nenhum" : l.corte, cabelo: cab, cabelo2: cab, barba1: cab,
    sobr: l.olhar, olhos: l.olhar, iris: ir, iris2: ir, boca: l.boca, roupa: tipo, roupa1: r1, roupa2: tipo === "armadura" ? "#8a92a2" : "#e0a844",
    chapeu: l.chapeu === "sem" ? "sem" : "kage", chapeu1: ({ vermelho: "#c02629", azul: "#2a5f9b", verde: "#4a7a35", ocre: "#c88a22", turquesa: "#1f8a80" } as Record<string, string>)[l.chapeu] ?? "#c02629" };
}
