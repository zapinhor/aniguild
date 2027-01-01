// O Kage montado: cada peça de public/arte/kage é uma máscara por cor (.a e .b, pintadas com qualquer RGB) e, por cima, o contorno com a sombra. Feitas em scripts/arte-kage.
import { useId, type CSSProperties, type ReactNode } from "react";
import pecas from "@/lib/kage-pecas.json";
import { lookNovo, type KageLook } from "@/lib/kage";
import { olhoUrl } from "@/lib/passe";

const RAIZ = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/kage/`, TEM = pecas as Record<string, string>;
function Peca({ n, a, b, clip }: { n: string; a?: string; b?: string; clip?: string }) {
  const tem = TEM[n]; if (!tem) return null;
  const cor = (k: string, c?: string): CSSProperties => { const u = `url(${RAIZ}${n}.${k}.webp)`; return { background: c, maskImage: u, WebkitMaskImage: u, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", clipPath: clip }; };
  return <>{tem.includes("a") && <span className="absolute inset-0" style={cor("a", a)} />}{tem.includes("b") && <span className="absolute inset-0" style={cor("b", b)} />}{tem.includes("o") && <img src={`${RAIZ}${n}.webp`} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ clipPath: clip }} />}</>;
}
// olhos do guarda-roupa ("p-código"): uma imagem em cada íris, recortada pela pálpebra
const IRIS = [[212.6, 279.6, 13.4], [276.8, 279, 12.4]] as const, IRIS_MEIO: Record<string, readonly (readonly [number, number, number])[]> = { raposa: [[211.5, 281.6, 9], [277.5, 281.6, 9]], cansado: [[212, 283, 8.4], [277, 283, 7.8]] };
function OlhoPasse({ i, x, o }: { i: 0 | 1; x: string; o: string }) {
  const meio = IRIS_MEIO[o], [cx, cy, r] = (meio ?? IRIS)[i], pc = (n: number) => `${(n / 480) * 100}%`;
  return <>{meio && <span className="absolute inset-0 bg-white" style={{ clipPath: i ? "inset(0 0 0 51%)" : "inset(0 49% 0 0)" }} />}<img src={olhoUrl(x)} alt="" draggable={false} data-olho-passe={x} className="absolute" style={{ left: pc(cx - r), top: pc(cy - r), width: pc(r * 2), height: pc(r * 2), filter: "drop-shadow(0 0 1px #0006)" }} /></>;
}
// olhos meio fechados: o olho especial aparece só na abertura, e a pálpebra é desenhada de novo por cima
const ABERTO: Record<string, [string, ReactNode]> = {
  raposa: ["M188 272C200 268 222 272 234 285C218 292 200 288 188 272ZM301 272C289 268 267 272 255 285C271 292 289 288 301 272Z", <path key="p" d="M182 265C200 262 224 270 237 288C220 277 202 273 188 275ZM307 265C289 262 265 270 252 288C269 277 287 273 301 275Z" fill="#1c1024" stroke="#1c1024" strokeWidth="2" strokeLinejoin="round" />],
  cansado: ["M193 281C203 274 221 274 231 281C223 291 201 291 193 281ZM261 281C271 274 282 274 292 281C284 291 269 291 261 281Z", <path key="p" d="M189 281C201 272 223 272 235 280M257 281C269 272 284 272 296 280" fill="none" stroke="#1c1024" strokeWidth="6.500" strokeLinecap="round" />],
};
function Abertura({ o, children }: { o: string; children: ReactNode }) {
  const id = "a" + useId().replace(/[^\w-]/g, ""), a = ABERTO[o]; if (!a) return <>{children}</>;
  return <span data-abertura={o}><svg width="0" height="0" aria-hidden className="absolute"><clipPath id={id} clipPathUnits="objectBoundingBox"><path transform="scale(.00208333)" d={a[0]} /></clipPath></svg>
    <span className="absolute inset-0" style={{ clipPath: `url(#${id})` }}>{children}</span><svg viewBox="0 0 480 480" aria-hidden className="absolute inset-0 h-full w-full">{a[1]}</svg></span>;
}
export function KageFace({ look }: { look: Parameters<typeof lookNovo>[0] }) {
  const l: KageLook = lookNovo(look), alto = l.chapeu === "kage" || l.chapeu === "palha" || l.chapeu === "akatsuki", capuz = l.chapeu === "capuz", iris = `linear-gradient(90deg, ${l.iris} 50%, ${l.iris2} 50%)`, meio = !!ABERTO[l.olhos];
  const fundoIris = `linear-gradient(90deg, ${meio && l.padrao.startsWith("p-") ? "#fff" : l.iris} 50%, ${meio && (l.padrao2 || l.padrao).startsWith("p-") ? "#fff" : l.iris2} 50%)`;   // no olho meio fechado, a cor da íris não sobra em volta do olho especial
  const clip = alto ? "inset(45% 0 0 0)" : capuz ? "ellipse(15% 22% at 49.4% 58%)" : undefined;   // o cabelo não atravessa o chapéu
  return (
    <span className="relative block h-full w-full overflow-hidden" style={{ background: `radial-gradient(circle at 50% 30%, ${l.fundo}, color-mix(in srgb, ${l.fundo} 40%, #0c0708))` }}>
      <span className="absolute inset-0" style={{ transform: alto || l.frente === "moicano" && !capuz ? undefined : "scale(1.22)", transformOrigin: "50% 100%" }}>
        {capuz ? <Peca n="tras-capuz" /> : <Peca n={`tras-${l.tras}`} a={l.cabelo2} clip={clip} />}
        <Peca n="pele" a={l.pele} /><Peca n={`rosto-${l.rosto}`} a={l.rosto1} /><Peca n={`roupa-${l.roupa}`} a={l.roupa1} b={l.roupa2} /><Peca n={`barba-${l.barba}`} a={l.barba1} /><Peca n={`boca-${l.boca}`} />
        <Peca n={`sobr-${l.sobr}`} a={l.sobr1} /><Peca n={`olhos-${l.olhos}`} a={fundoIris} />{l.olhos !== "fechado" && (l.padrao !== "normal" || l.padrao2) && <Abertura o={l.olhos}>{([l.padrao, l.padrao2 || l.padrao] as const).map((p, i) => p.startsWith("p-") ? <OlhoPasse key={i} i={i as 0 | 1} x={p.slice(2)} o={l.olhos} />
          : <Peca key={i} n={`iris-${p}`} a={iris} clip={l.padrao2 ? (i ? "inset(0 0 0 51%)" : "inset(0 49% 0 0)") : i ? "inset(100%)" : undefined} />)}</Abertura>}
        {l.acess !== "raposa" && <Peca n={`acess-${l.acess}`} a={l.acess1} b={l.acess2} />}<Peca n={`brinco-${l.brinco}`} a={l.brinco1} />
        <Peca n={`frente-${l.frente}`} a={l.cabelo} clip={clip} /><Peca n={`chapeu-${l.chapeu}`} a={l.chapeu1} b={l.chapeu2} />{l.acess === "raposa" && !alto && !capuz && <Peca n="acess-raposa" a={l.acess1} b={l.acess2} />}
      </span>
    </span>
  );
}
