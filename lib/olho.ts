// Sharingan: nível do olho de cada Uchiha, do adormecido ao Rinnegan (mesmas contas de kv_0098_sharingan.sql).
export type Olho = { s: number; x: number; b: number; at?: string; c?: string; h?: { s: number; at: string; w: string }[] };
export const OLHOS = [
  { nome: "Sharingan adormecido", curto: "olho adormecido", cor: "#a8a29e" }, { nome: "Sharingan de 1 tomoe", curto: "Sharingan 1 tomoe", cor: "#f87171" }, { nome: "Sharingan de 2 tomoe", curto: "Sharingan 2 tomoe", cor: "#f87171" },
  { nome: "Sharingan de 3 tomoe", curto: "Sharingan 3 tomoe", cor: "#ef4444" }, { nome: "Mangekyō Sharingan", curto: "Mangekyō", cor: "#fb7185" }, { nome: "Mangekyō Sharingan Eterno", curto: "Mangekyō Eterno", cor: "#fda4af" }, { nome: "Rinnegan", curto: "Rinnegan", cor: "#c4b5fd" }];
export const OLHO_TREINO = [0, 2, 3, 5, 12, 10, 25], OLHO_EV = [0, 5, 10, 15, 25, 35, 50], OLHO_GENES = [0, 8, 10, 15, 26, 26, 56];
const PRECISA = [30, 60, 110, 160];
/** Quanto a pessoa já viveu desde o último nível, de 0 a 100%. null quando o próximo nível não vem da experiência. */
export const olhoVivido = (o: Olho) => (o.s <= 3 ? Math.min(100, Math.round((o.x / PRECISA[o.s]) * 100)) : null);
/** Quem carrega o sangue: os do anime sem sangue Uchiha têm o olho fixo. */
export const evolui = (o: Olho) => o.b !== 0 && o.s < 6;
/** Chamado de quem tem o olho aberto no lugar certo do nome da linhagem. */
export const olhoRotulo = (kk: string | null | undefined, o?: Olho | null) => (o && o.s > 0 && (kk === "Sharingan" || kk === "Rinnegan") ? OLHOS[o.s].curto : kk);
