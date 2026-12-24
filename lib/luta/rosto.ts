// Foto por cima da cabeça: quem veio do anime continua com o rosto da foto, como na cena antiga, em cima de um dos corpos desenhados.
// Os 12 corpos têm o mesmo esqueleto, então uma tabela só serve para todos: [x, y, giro em graus] do meio da cabeça em cada quadro, medido na folha a partir da âncora (o chão, entre os pés).
import type { Mov } from "./arte";

export const CABECA: Record<Mov, [number, number, number][]> = {
  parado: [[35, -212, 0], [35, -211, -2], [37, -210, 2], [37, -208, 0], [38, -208, 2], [37, -208, 0], [37, -210, 2], [35, -211, -2]],
  corrida: [[69, -184, -2], [69, -189, -2], [69, -189, -2], [69, -184, -2], [69, -189, -2], [69, -189, -2]],
  salto: [[59, -160, 10], [44, -199, 2], [39, -212, 0], [53, -182, 2], [62, -163, 2], [64, -156, 0], [43, -198, 0], [35, -212, 0]],
  soco: [[35, -212, 0], [9, -217, -6], [0, -217, -8], [63, -195, 4], [84, -184, 10], [78, -186, 8], [77, -187, 8]],
  chute: [[35, -212, 0], [21, -211, -6], [17, -211, -6], [-13, -211, -4], [-22, -208, -4], [-20, -208, -6], [-20, -208, -6]],
  selo: [[21, -205, 0], [21, -204, 0], [21, -204, 0], [21, -204, 0]],
  preparo: [[21, -205, 0], [-12, -210, -10], [20, -208, -4], [39, -205, 2], [45, -203, 4]],
  jutsu: [[45, -203, 4], [43, -201, 4], [44, -203, 2], [42, -203, 4]],
  arremesso: [[35, -212, 0], [-4, -212, -4], [-17, -209, -4], [36, -204, 2], [67, -195, 8], [76, -189, 8], [70, -193, 8], [67, -194, 6]],
  planta: [[35, -212, 0], [1, -220, -10], [-10, -221, -12], [45, -187, -8], [73, -154, -10], [81, -142, -8], [81, -140, -8], [81, -142, -8]],
  atingido: [[35, -212, 0], [-70, -204, -44], [-53, -207, -32], [-48, -207, -30]],
  queda: [[35, -212, 0], [-79, -191, -50], [-104, -146, -54], [-113, -116, -54], [-117, -105, -56], [-119, -76, -50], [-120, -59, -48], [-120, -53, -48], [-120, -49, -48], [-120, -48, -46]],
  vitoria: [[35, -212, 0], [26, -222, -4], [22, -227, -4], [21, -229, -4], [15, -234, -8], [13, -236, -12], [12, -238, -12], [11, -238, -12], [11, -237, -14], [12, -237, -12], [12, -237, -12], [11, -237, -14], [12, -238, -12], [12, -237, -14], [12, -238, -12]],
};
export const TAMANHO = 100, SOBE = 7, LADO = 256;   // na escala da folha: diâmetro da foto e quanto ela sobe para não tapar o peito; LADO = resolução guardada

const fotos = new Map<string, HTMLCanvasElement | null>();   // null = ainda carregando ou falhou: fica a cabeça desenhada
// A foto recortada em círculo, com o mesmo enquadramento do retrato (ui.tsx: cover, 50% 18%). Nunca trava a luta: aparece quando chegar.
export function foto(url: string, cor: string, nome = url): HTMLCanvasElement | null {
  const chave = `${nome}|${cor}`, ja = fotos.get(chave);
  if (ja !== undefined) return ja;
  if (fotos.size >= 24) fotos.delete(fotos.keys().next().value!);
  fotos.set(chave, null);
  const i = new Image();
  i.onload = () => {
    const q = document.createElement("canvas"); q.width = q.height = LADO; const c = q.getContext("2d"); if (!c) return;
    const s = Math.min(i.naturalWidth, i.naturalHeight), m = LADO / 2;
    c.fillStyle = "#1d1226"; c.beginPath(); c.arc(m, m, m, 0, 7); c.fill();
    c.fillStyle = cor; c.beginPath(); c.arc(m, m, m - 7, 0, 7); c.fill();
    c.beginPath(); c.arc(m, m, m - 15, 0, 7); c.clip(); c.imageSmoothingQuality = "high";
    c.drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) * 0.18, s, s, 15, 15, LADO - 30, LADO - 30);
    fotos.set(chave, q);
  };
  i.src = url;
  return null;
}
