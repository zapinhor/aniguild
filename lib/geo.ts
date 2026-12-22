// Geografia do mundo ninja (desenho próprio, inspirado no mapa do anime). viewBox 1200×706.
export type Land = {
  key: string; name: string; village: string; kanji: string; color: string; label: [number, number];
  shapes: string[]; playable: boolean; lore: string; clans: string[]; famous: string[]; spots: string[];
};

export const LANDS: Land[] = [
  { key: "terra", name: "País da Terra", village: "Iwagakure (Vila da Pedra)", kanji: "土", color: "#c9a68a", label: [190, 175], playable: true,
    shapes: ["M0,0 L338,0 L345,45 L372,95 L392,140 L428,165 L432,190 L408,212 L388,228 L384,262 L388,300 L372,322 L350,322 L320,330 L285,332 L245,345 L195,352 L155,332 L110,322 L60,325 L0,330 Z"],
    lore: "Montanhas e cânions. Ninjas resistentes, mestres da Liberação de Terra.", clans: ["Kamizuru"], famous: ["Onoki", "Deidara", "Kurotsuchi"],
    spots: ["Desfiladeiro das Pedras", "Minas de ferro"] },
  { key: "vento", name: "País do Vento", village: "Sunagakure (Vila da Areia)", kanji: "風", color: "#9fd09b", label: [130, 545], playable: true,
    shapes: ["M0,372 L55,345 L110,350 L160,362 L180,392 L182,410 L215,428 L285,436 L300,456 L338,468 L360,500 L378,535 L372,585 L382,640 L388,706 L0,706 Z"],
    lore: "Deserto sem fim. Marionetistas, venenos e tempestades de areia.", clans: ["Shirogane"], famous: ["Gaara", "Temari", "Kankuro", "Chiyo"],
    spots: ["Deserto Demoníaco", "Ruínas de Rōran"] },
  { key: "fogo", name: "País do Fogo", village: "Konohagakure (Vila da Folha)", kanji: "火", color: "#d68f8c", label: [590, 470], playable: true,
    shapes: ["M380,335 L470,338 L522,342 L560,350 L590,345 L640,355 L660,385 L705,420 L712,455 L730,500 L726,555 L710,600 L735,640 L720,706 L652,706 L642,662 L612,618 L560,600 L512,610 L480,632 L470,600 L470,560 L438,530 L410,495 L395,470 L388,445 L385,412 L395,342 Z"],
    lore: "Florestas imensas e a vila mais famosa do mundo ninja. Berço da Vontade do Fogo.",
    clans: ["Uchiha", "Senju", "Hyuuga", "Nara", "Akimichi", "Yamanaka", "Inuzuka", "Aburame", "Sarutobi", "Hatake", "Uzumaki", "Kagetsu", "Kohaku"], famous: ["Naruto", "Sasuke", "Kakashi", "Tsunade"],
    spots: ["Floresta da Morte", "Vale do Fim", "Monte dos Hokages", "Templo do Fogo"] },
  { key: "raio", name: "País do Raio", village: "Kumogakure (Vila da Nuvem)", kanji: "雷", color: "#dedd8c", label: [905, 135], playable: true,
    shapes: ["M850,0 L1050,0 L1010,70 L998,150 L1015,210 L960,245 L900,265 L860,300 L790,305 L716,305 L712,262 L700,245 L760,215 L800,190 L795,120 L830,60 Z"],
    lore: "Picos entre nuvens e tempestades. Ninjas rápidos e fortes, Liberação de Raio.", clans: ["Yotsuki"], famous: ["Killer Bee", "A (Raikage)", "Darui"],
    spots: ["Ilha Tartaruga", "Vale das Nuvens e Raios"] },
  { key: "agua", name: "País da Água", village: "Kirigakure (Vila da Névoa)", kanji: "水", color: "#a99ee0", label: [1018, 522], playable: true,
    shapes: ["M975,468 L1040,462 L1072,490 L1070,545 L1035,578 L985,572 L965,530 Z", "M928,452 L960,440 L970,470 L942,482 Z", "M905,525 L935,518 L940,550 L910,556 Z",
      "M1082,410 L1112,404 L1120,440 L1090,446 Z", "M1092,600 L1132,590 L1142,640 L1102,652 Z", "M962,640 L1002,630 L1008,672 L968,682 Z", "M890,600 L928,590 L934,630 L898,640 Z"],
    lore: "Arquipélago envolto em névoa. Espadachins lendários e kekkei genkai raras.", clans: ["Kaguya"], famous: ["Zabuza", "Haku", "Kisame", "Mei Terumi"],
    spots: ["Ilhas da Névoa", "Ilha Tartaruga do Sul"] },
  { key: "chuva", name: "País da Chuva", village: "Amegakure (Vila da Chuva)", kanji: "雨", color: "#a88a70", label: [338, 428], playable: true,
    shapes: ["M290,378 L325,372 L350,396 L385,412 L388,445 L360,462 L300,458 L288,436 Z"],
    lore: "Chove sem parar. Torres de metal e a sombra da Akatsuki.", clans: [], famous: ["Pain", "Konan", "Hanzo"], spots: ["Torre da Chuva", "Lago de Ame"] },
  { key: "grama", name: "País da Grama", village: "Kusagakure (Vila da Grama)", kanji: "草", color: "#b9dd99", label: [358, 365], playable: true,
    shapes: ["M322,348 L355,325 L388,318 L396,340 L390,380 L385,412 L350,396 L325,372 Z"],
    lore: "Campos verdes na fronteira entre grandes nações. Pontes famosas e prisões antigas.", clans: [], famous: ["Karin"], spots: ["Ponte Kannabi", "Castelo Hozuki"] },
  { key: "cachoeira", name: "País da Cachoeira", village: "Takigakure (Vila da Cachoeira)", kanji: "滝", color: "#9fd4d4", label: [430, 275], playable: true,
    shapes: ["M392,215 L470,212 L472,336 L398,334 L388,300 L392,262 Z"],
    lore: "Vila escondida atrás de uma cachoeira gigante e da Árvore Sagrada.", clans: [], famous: ["Fu", "Kakuzu"], spots: ["Árvore Sagrada", "Grande Cachoeira"] },
  { key: "ondas", name: "País das Ondas", village: "Vila das Ondas (sem ninjas)", kanji: "波", color: "#e0a5a2", label: [556, 652], playable: true,
    shapes: ["M500,650 L555,632 L600,645 L615,672 L585,698 L530,700 L496,682 Z"],
    lore: "Ilha de pescadores ligada ao continente pela Grande Ponte Naruto.", clans: [], famous: ["Tazuna", "Inari"], spots: ["Grande Ponte Naruto", "Porto"] },
  // países sem vilas de jogadores (só decoração)
  { key: "som", name: "País do Som", village: "Otogakure (vila de Orochimaru)", kanji: "音", color: "#cf98c6", label: [550, 315], playable: false,
    shapes: ["M520,272 L585,268 L588,345 L560,350 L522,342 Z"], lore: "Esconderijos secretos de Orochimaru.", clans: ["Shiin"], famous: ["Orochimaru", "Kabuto"], spots: [] },
  { key: "geada", name: "País da Geada", village: "Shimogakure", kanji: "霜", color: "#e8eef0", label: [660, 278], playable: false,
    shapes: ["M612,248 L690,240 L712,262 L716,305 L675,310 L640,295 L612,282 Z"], lore: "Terra gelada ao norte.", clans: [], famous: [], spots: [] },
  { key: "termas", name: "País das Termas", village: "Yugakure", kanji: "湯", color: "#b6cfd2", label: [670, 360], playable: false,
    shapes: ["M588,270 L612,282 L640,295 L675,310 L700,350 L735,380 L768,395 L762,440 L730,452 L705,420 L660,385 L640,355 L590,345 Z"], lore: "Fontes termais e turistas.", clans: ["Chinoike"], famous: ["Hidan"], spots: [] },
  { key: "rio", name: "País do Rio", village: "—", kanji: "川", color: "#9dbdd0", label: [420, 600], playable: false,
    shapes: ["M340,470 L388,445 L395,470 L410,495 L438,530 L470,560 L470,600 L480,632 L450,660 L404,692 L388,640 L378,585 L378,535 L360,500 Z"], lore: "Pequeno país entre Fogo e Vento.", clans: [], famous: [], spots: [] },
  { key: "passaro", name: "País dos Pássaros", village: "—", kanji: "鳥", color: "#bdbdbd", label: [232, 410], playable: false,
    shapes: ["M165,388 L205,374 L245,378 L290,378 L288,436 L250,432 L215,428 L182,410 Z"], lore: "Rota de comércio entre Terra e Vento.", clans: [], famous: [], spots: [] },
];

// massas de terra neutras (preenchem o continente entre os países)
export const BASE = [
  "M0,0 L338,0 L380,100 L430,170 L470,212 L520,175 L540,140 L585,118 L612,128 L615,205 L590,240 L600,262 L700,245 L716,305 L770,330 L775,395 L770,440 L740,470 L735,530 L712,600 L735,640 L720,706 L0,706 Z",
  "M1120,250 L1200,230 L1200,520 L1150,525 L1130,470 L1160,400 L1112,330 Z",
  "M1150,560 L1200,550 L1200,706 L1130,706 L1140,640 Z",
  "M740,498 l14,-6 l12,8 l-4,12 l-14,2 z",
];

export const LANDMARKS: { x: number; y: number; name: string }[] = [
  { x: 548, y: 352, name: "Vale do Fim" }, { x: 548, y: 688, name: "Ponte Naruto" }, { x: 750, y: 505, name: "Uzushio" },
  { x: 560, y: 175, name: "Cemitério das Montanhas" }, { x: 120, y: 640, name: "Deserto Demoníaco" }, { x: 820, y: 280, name: "Vale das Nuvens" },
  { x: 368, y: 352, name: "Ponte Kannabi" },
];

// posição do marcador da n-ésima vila de um país (espiral em volta do rótulo)
export function villageSpot(land: Land, n: number): [number, number] {
  const small = ["chuva", "grama", "cachoeira", "ondas"].includes(land.key);
  const step = small ? 9 : 16;
  const a = n * 2.4 + 0.6, rr = (small ? 16 : 34) + step * Math.sqrt(n);
  const [x, y] = land.label;
  return [x + Math.cos(a) * rr * (land.key === "agua" ? 0.7 : 1), y + Math.sin(a) * rr * (small ? 0.8 : 0.75)];
}
