// O servidor manda golpes, resultado e próximos pares alguns segundos antes, para a conexão lenta não cortar a luta. Aqui cada coisa só aparece na hora marcada.
import type { Duel, Exam } from "@/components/ExamLive";

const ms = (x: string) => new Date(x).getTime();
export const ESPERA = 15000;   // quanto o resultado fica na tela depois do fim da luta

// quem venceu: o que o servidor disse ou, se a resposta ainda não chegou, quem ficou de pé depois do último golpe
export function vencedor(d: Duel): number | undefined {
  if (d.w !== undefined) return d.w;
  const u = d.h[d.h.length - 1];
  return u && u[3] <= 0 ? d.b : u && u[4] <= 0 ? d.a : undefined;
}
// 0 = par ainda secreto, 1 = luta conhecida, 2 = luta encerrada
export const situacao = (d: Duel, todas: Duel[], clock: number) => (clock >= ms(d.e) ? 2
  : d.known && clock < ms(d.known) && todas.some((o) => o.p === d.p && ms(o.s) < ms(d.known!) && clock < ms(o.e)) ? 0 : 1);
export function naHora(x: Exam, clock: number): Exam {
  if (!x.live) return x;
  return { ...x, duels: x.duels.flatMap((d) => { const s = situacao(d, x.duels, clock); return s === 0 ? [] : [s === 2 ? { ...d, w: vencedor(d) } : { ...d, w: undefined, f: undefined }]; }) };
}
// até quando a luta fica na tela: o resultado aparece por 15 s ou até a próxima luta começar
export function sai(d: Duel, lista: Duel[]) {
  const prox = Math.min(...lista.filter((o) => ms(o.s) >= ms(d.e)).map((o) => ms(o.s)));
  return Math.max(ms(d.e) + 4000, Math.min(ms(d.e) + ESPERA, prox - 1000));
}
