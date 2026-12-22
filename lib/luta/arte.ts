// Arte da luta: carrega as folhas de quadros de public/arte/luta uma vez e guarda em memória (no máximo 6 ninjas ao mesmo tempo).
export type Quadro = [number, number, number, number, number, number];   // x, y, largura e altura na folha; âncora x, y (o chão, entre os pés)
export type Mov = "parado" | "corrida" | "salto" | "soco" | "chute" | "selo" | "preparo" | "jutsu" | "arremesso" | "planta" | "atingido" | "queda" | "vitoria";
export type Lugar = "arena" | "mata" | "patio";
export type Mapa = { escalaNinja: number; escalaGolpe: number; ninjas: Record<string, { sexo: "M" | "F"; mov: Record<Mov, Quadro[]> }>; golpes: Record<string, Quadro[]> };
export type Arte = { mapa: Mapa; fundo: HTMLImageElement; frente: HTMLImageElement | null; golpes: HTMLImageElement; ninjas: Record<string, HTMLImageElement> };

const RAIZ = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/luta/`;   // o site mora em /aniguild no GitHub Pages
const LIMITE = 6;
let mapa: Promise<Mapa> | null = null;
const imagens = new Map<string, Promise<HTMLImageElement>>();

export function carregaMapa() {
  mapa ??= fetch(`${RAIZ}luta.json`).then((r) => { if (!r.ok) throw new Error(`luta.json: ${r.status}`); return r.json() as Promise<Mapa>; }).catch((e) => { mapa = null; throw e; });
  return mapa;
}
function imagem(nome: string) {
  const ja = imagens.get(nome);
  if (ja) { imagens.delete(nome); imagens.set(nome, ja); return ja; }   // vai para o fim da fila: usada por último
  const nova = new Promise<HTMLImageElement>((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error(`imagem ${nome}`)); i.src = `${RAIZ}${nome}.webp`; })
    .catch((e) => { imagens.delete(nome); throw e; });
  imagens.set(nome, nova);
  return nova;
}
export async function carregaArte(lugar: Lugar, nomes: string[]): Promise<Arte> {
  const m = await carregaMapa(), unicos = [...new Set(nomes)];
  const [fundo, frente, golpes, ...ns] = await Promise.all([imagem(lugar), lugar === "mata" ? imagem("mata-frente") : null, imagem("golpes"), ...unicos.map(imagem)]);
  const guardados = [...imagens.keys()].filter((k) => k in m.ninjas);
  guardados.slice(0, Math.max(0, guardados.length - LIMITE)).filter((k) => !unicos.includes(k)).forEach((k) => imagens.delete(k));
  return { mapa: m, fundo, frente, golpes, ninjas: Object.fromEntries(unicos.map((n, i) => [n, ns[i]])) };
}
