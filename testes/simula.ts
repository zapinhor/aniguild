// Lutas de mentira no formato REAL do banco (kv_exam_rounds, migration 0017 + 0024): só para testar a tela. Nunca usar no jogo.
import type { Fighter, Hit } from "@/components/Fight";
export const GOLPES: Record<string, string[]> = {
  corpo: ["Rajada de socos", "Chute giratório"], fogo: ["Bola de Fogo", "Dragão de Fogo"], agua: ["Dragão de Água", "Pistola de Água"], raio: ["Choque de Raio", "Fera de Raio"], vento: ["Lâmina de Vento", "Grande Rajada de Vento"], terra: ["Punho de Pedra", "Muro de Terra"],
  arma: ["Chuva de shurikens", "Armadilha de fios"], ilusao: ["Genjutsu", "Clones ilusórios"], olho: ["Genjutsu Sharingan"], madeira: ["Muralha de Madeira"], areia: ["Caixão de Areia"], rasengan: ["Rasengan"], insetos: ["Muro de Insetos"], sombra: ["Possessão da Sombra"],
};
export const sorteio = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
// mesma conta do servidor: n golpes, o vencedor zera a vida do outro no último
export function rounds(venceA: boolean, ratio: number, secs: number, semente = 7, golpes = Object.values(GOLPES).flat()): Hit[] {
  const r = sorteio(semente), n = 6 + Math.floor(r() * 4), out: Hit[] = [], keep = Math.max(6, Math.round(90 - 78 * ratio)); let hx = 100, hy = 100, wl = Math.ceil(n * 0.55), ll = n - wl;
  for (let i = 1; i <= n; i++) {
    const vence = i === n || ll === 0 ? true : wl <= 1 ? false : r() < wl / (wl + ll); let d: number;
    if (vence) { const o = venceA ? hy : hx; d = wl === 1 ? o : Math.round((o / wl) * (0.7 + r() * 0.5)); wl--; if (venceA) hy = Math.max(0, hy - d); else hx = Math.max(0, hx - d); }
    else { const o = (venceA ? hx : hy) - keep; d = Math.max(1, ll === 1 ? o : Math.round((o / ll) * (0.7 + r() * 0.5))); ll--; if (venceA) hx -= d; else hy -= d; }
    out.push([Math.round((0.1 + (0.86 * i) / n) * secs), vence === venceA ? 1 : 2, Math.round(d), Math.round(hx), Math.round(hy), golpes[Math.floor(r() * golpes.length)]]);
  }
  return out;
}
export const gente = (n: number, de: number, idade = 15): Fighter[] => Array.from({ length: n }, (_, i) => ({ id: de + i * 7, name: ["Aoki", "Ren", "Mio", "Taro", "Yuna", "Kai"][(de + i) % 6], sex: (de + i) % 2 ? "F" : "M", image: null, clan_id: null, tier: 0, age: idade + i, country: "fogo" }));
