// Família de efeito de cada golpe (desenho e som saem do nome dele) e como ele é gritado em japonês.
export type Fx = "fogo" | "raio" | "agua" | "vento" | "terra" | "arma" | "ilusao" | "corpo" | "olho" | "madeira" | "areia" | "rasengan" | "insetos" | "sombra";
export const FX_COLOR: Record<Fx, string> = { fogo: "#fb923c", raio: "#7dd3fc", agua: "#38bdf8", vento: "#a7f3d0", terra: "#a8713a", arma: "#e2e8f0", ilusao: "#c084fc", corpo: "#fde047", olho: "#ef4444", madeira: "#65a30d", areia: "#d6a75c", rasengan: "#60a5fa", insetos: "#a3a3a3", sombra: "#6366f1" };
// técnicas dos clãs criados pelos jogadores, pelo nome (lib/dote.ts preenche): desenho, cor, arma e manto de cada uma
export const PROPRIAS = new Map<string, { fx: Fx; cor: string; clan: number; arma?: string; manto?: string; mantoCor?: string; forma?: boolean }>();
export const corDoGolpe = (t: string) => PROPRIAS.get(t)?.cor ?? FX_COLOR[fxOf(t)];
export function fxOf(t: string): Fx {
  const minha = PROPRIAS.get(t); if (minha) return minha.fx;
  const s = t.toLowerCase();
  if (/^portão d|^selo byakugou/.test(s)) return "corpo";
  if (/sharingan|byakugan|rinnegan|tenseigan|tsukuyomi|kotoamatsukami|kamui|izanagi|limbo|susanoo|mangekyou|troca de dimensão/.test(s)) return "olho";
  if (/rasen|bijuu dama|esferas? da verdade|palma de vácuo|shinra|atração/.test(s)) return "rasengan";
  if (/raio|chidori|raikiri|relâmpago|kirin|trovão|lariat|liger|laser/.test(s)) return "raio";
  if (/fogo|amaterasu|explos|c4 |bomba|lava|chamas|brasa|cinzas|fênix|sol poente|argila|ardente|incinerante|portões|noite|tigre do meio/.test(s)) return "fogo";
  if (/areia|deserto/.test(s)) return "areia";
  if (/água|gelo|tubar|dilúvio|sangue|ácid|névoa|bolha|vapor|samehada/.test(s)) return "agua";
  if (/inseto|abelha|escamas/.test(s)) return "insetos";
  if (/sombra(?! )|possessão|costura da|estrangulamento da|agulhas da sombra|efêmera/.test(s) && !/clone|shuriken|serpente/.test(s)) return "sombra";
  if (/madeira|árvore|esporos/.test(s) && !/genjutsu/.test(s)) return "madeira";
  if (/vento|poeira|furacão|tornado|tufão|onda|corrente de ar|bashosen|vácuo|vendaval/.test(s)) return "vento";
  if (/pedra|terra|barro|pântano|meteoro|lama|montanha|continente|rocha|cristal|golem|rashomon|chão|chibaku/.test(s)) return "terra";
  if (/shuriken|kunai|fios|espada|lâmina|agulha|marionete|foice|papel|osso|flecha|corte|naginata|dardo|corrente|garra|faca|teia/.test(s)) return "arma";
  if (/genjutsu|clone|mente|ilus|substitu|selo|edo tensei|invoca|palma mística|cura|sexy|corvos|modo sábio|flauta|serpente|leitura|ritual/.test(s)) return "ilusao";
  return "corpo";
}
const JP: [RegExp, string][] = [
  [/^portão da abertura/, "開門、開"], [/^portão da cura/, "休門、開"], [/^portão da vida/, "生門、開"], [/^portão da dor/, "傷門、開"], [/^portão do limite/, "杜門、開"], [/^portão da visão/, "景門、開"], [/^portão da maravilha/, "驚門、開"], [/^portão da morte/, "死門、開"], [/^selo byakugou/, "忍法、創造再生、百豪の術"], [/elefante do entardecer/, "夕象"],
  [/rasenshuriken/, "螺旋手裏剣"], [/rasengan gigante/, "大玉螺旋丸"], [/rasengan/, "螺旋丸"], [/chidori/, "千鳥"], [/raikiri/, "雷切"], [/kirin/, "麒麟"], [/amaterasu/, "天照"], [/tsukuyomi/, "月読"], [/susanoo/, "須佐能乎"], [/kamui/, "神威"],
  [/kotoamatsukami/, "別天神"], [/izanagi/, "イザナギ"], [/sharingan/, "写輪眼"], [/byakugan/, "白眼"], [/rinnegan/, "輪廻眼"], [/shinra tensei/, "神羅天征"], [/chibaku tensei/, "地爆天星"], [/bijuu dama/, "尾獣玉"], [/clones? das? sombras?/, "影分身の術"],
  [/jutsu sexy/, "お色気の術"], [/bola de fogo/, "火遁、豪火球の術"], [/flor de fênix/, "火遁、鳳仙花の術"], [/dragão de fogo/, "火遁、火龍弾"], [/dragão de água/, "水遁、水龍弾の術"], [/prisão de água/, "水牢の術"], [/pistola de água/, "水鉄砲の術"], [/tubar/, "水遁、水鮫弾の術"],
  [/lâmina de vento/, "風遁、カマイタチの術"], [/rajada de vento/, "風遁、大突破"], [/muro de terra/, "土遁、土流壁"], [/dragão de terra/, "土遁、土龍弾"], [/possessão da sombra/, "影真似の術"], [/estrangulamento da sombra/, "影首縛りの術"], [/64 palmas/, "八卦六十四掌"],
  [/rotação celestial/, "回天"], [/punhos? suaves?/, "柔拳"], [/palma de vácuo/, "八卦空掌"], [/lótus reversa/, "裏蓮華"], [/lótus/, "表蓮華"], [/furacão da folha/, "木ノ葉旋風"], [/pavão da manhã/, "朝孔雀"], [/tigre do meio/, "昼虎"], [/guy da noite/, "夜ガイ"],
  [/presa sobre presa/, "牙通牙"], [/transferência de mente/, "心転身の術"], [/edo tensei/, "穢土転生"], [/trovão voador/, "飛雷神の術"], [/tanque de carne/, "肉弾戦車"], [/expansão/, "倍化の術"], [/caixão de areia/, "砂漠柩"], [/funeral do deserto/, "砂漠送葬"], [/invocação/, "口寄せの術"],
  [/substituição/, "変わり身の術"], [/mil anos de dor/, "千年殺し"], [/modo sábio/, "仙人モード"], [/shuriken/, "手裏剣の術"], [/genjutsu/, "幻術"], [/muro de insetos/, "蟲壁の術"], [/correntes de chakra/, "金剛封鎖"], [/lariat/, "雷犂熱刀"], [/palma mística/, "掌仙術"], [/madeira/, "木遁の術"],
];
export const jpOf = (t: string) => { const s = t.toLowerCase(); return JP.find(([r]) => r.test(s))?.[1] ?? null; };
export const ELEMENTS: Record<string, { k: string; c: string }> = { fogo: { k: "火", c: "#fb923c" }, água: { k: "水", c: "#38bdf8" }, vento: { k: "風", c: "#86efac" }, raio: { k: "雷", c: "#fde047" }, terra: { k: "土", c: "#c08457" }, yin: { k: "陰", c: "#a78bfa" }, yang: { k: "陽", c: "#fef3c7" }, madeira: { k: "木", c: "#84cc16" }, gelo: { k: "氷", c: "#bae6fd" }, lava: { k: "溶", c: "#ef4444" }, vapor: { k: "沸", c: "#e5e7eb" }, cristal: { k: "晶", c: "#f0abfc" }, tempestade: { k: "嵐", c: "#93c5fd" }, explosão: { k: "爆", c: "#f97316" }, calor: { k: "灼", c: "#fdba74" }, borracha: { k: "弾", c: "#d6d3d1" }, sangue: { k: "血", c: "#dc2626" },
  magnetismo: { k: "磁", c: "#cbd5e1" }, poeira: { k: "塵", c: "#e7e5e4" }, aço: { k: "鋼", c: "#94a3b8" }, escuridão: { k: "冥", c: "#8b5cf6" }, velocidade: { k: "迅", c: "#5eead4" }, tufão: { k: "颱", c: "#6ee7b7" } };
