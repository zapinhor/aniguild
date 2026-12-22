// Arte da vila (public/arte/vila): lugar de cada prédio no desenho de 1000 x 610, tamanho da imagem, o pé do prédio nela (ax, ay), a escala e a área de clique em volta do pé.
export const VILA = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/vila/`;
export type Predio = { x: number; y: number; w: number; h: number; ax: number; ay: number; e: number; hit: [number, number, number, number] };
export const PREDIO: Record<string, Predio> = {
  torre: { x: 500, y: 352, w: 788, h: 1235, ax: 394, ay: 1155, e: 0.2996, hit: [-43, -216, 86, 223] },
  templo: { x: 232, y: 296, w: 393, h: 374, ax: 178, ay: 309, e: 0.2396, hit: [-34, -57, 69, 63] },
  biblioteca: { x: 655, y: 306, w: 341, h: 387, ax: 161, ay: 333, e: 0.246, hit: [-35, -59, 71, 65] },
  hospital: { x: 345, y: 318, w: 346, h: 287, ax: 166, ay: 233, e: 0.2537, hit: [-36, -61, 73, 67] },
  banco: { x: 780, y: 318, w: 319, h: 299, ax: 146, ay: 247, e: 0.2537, hit: [-36, -61, 73, 67] },
  torre_vigia: { x: 912, y: 292, w: 202, h: 460, ax: 101, ay: 432, e: 0.237, hit: [-34, -100, 68, 105] },
  dojo: { x: 150, y: 372, w: 396, h: 306, ax: 185, ay: 242, e: 0.2885, hit: [-42, -69, 83, 76] },
  academia: { x: 318, y: 412, w: 429, h: 405, ax: 194, ay: 333, e: 0.3143, hit: [-45, -106, 90, 113] },
  delegacia: { x: 695, y: 392, w: 377, h: 291, ax: 197, ay: 237, e: 0.3014, hit: [-43, -72, 87, 80] },
  mercado: { x: 500, y: 462, w: 452, h: 260, ax: 192, ay: 194, e: 0.3465, hit: [-50, -83, 100, 92] },
  casa_cha: { x: 650, y: 474, w: 368, h: 275, ax: 154, ay: 223, e: 0.3543, hit: [-51, -85, 102, 94] },
  ferraria: { x: 820, y: 404, w: 376, h: 590, ax: 196, ay: 490, e: 0.3092, hit: [-44, -91, 89, 98] },
  fonte_termal: { x: 92, y: 456, w: 422, h: 305, ax: 197, ay: 236, e: 0.3427, hit: [-49, -82, 99, 90] },
  campo_treino: { x: 212, y: 486, w: 363, h: 236, ax: 181, ay: 181, e: 0.362, hit: [-52, -87, 104, 96] },
  celeiro: { x: 928, y: 440, w: 269, h: 292, ax: 123, ay: 252, e: 0.3324, hit: [-48, -86, 96, 94] },
  fazenda: { x: 842, y: 516, w: 469, h: 272, ax: 234, ay: 206, e: 0.3813, hit: [-55, -92, 110, 101] },
  serraria: { x: 68, y: 330, w: 335, h: 282, ax: 155, ay: 228, e: 0.2615, hit: [-38, -63, 75, 69] },
  pedreira: { x: 945, y: 356, w: 329, h: 282, ax: 149, ay: 228, e: 0.2782, hit: [-40, -67, 80, 73] },
};
export const CASA: [number, number, number, number][] = [[216, 238, 108, 208], [239, 256, 118, 221], [263, 354, 128, 315], [216, 238, 108, 208], [239, 256, 118, 221], [263, 272, 128, 233]];   // w, h, ax, ay
// lanternas de pedra do monte: uma se acende a cada patente da vila. Contorno do nicho e centro da luz.
export const NICHO: [string, number, number][] = [
  ["M234 260 V186 Q238 156 268 155 Q298 156 303 186 V260Z", 268, 220], ["M319 238 V142 Q325 107 361 106 Q398 107 404 142 V238Z", 361, 181],
  ["M596 238 V142 Q602 107 638 106 Q675 107 681 142 V238Z", 638, 181], ["M701 260 V186 Q706 156 737 155 Q768 156 774 186 V260Z", 739, 220],
];
