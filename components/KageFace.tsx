// O Kage montado: cada peça de public/arte/kage é uma máscara por cor (.a e .b, pintadas com qualquer RGB) e, por cima, o contorno com a sombra. Feitas em scripts/arte-kage.
import type { CSSProperties } from "react";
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
const IRIS = [[212.6, 279.6, 13.4], [276.8, 279, 12.4]] as const;
function OlhoPasse({ i, x }: { i: 0 | 1; x: string }) {
  const [cx, cy, r] = IRIS[i], pc = (n: number) => `${(n / 480) * 100}%`;
  return <img src={olhoUrl(x)} alt="" draggable={false} data-olho-passe={x} className="absolute" style={{ left: pc(cx - r), top: pc(cy - r), width: pc(r * 2), height: pc(r * 2), filter: "drop-shadow(0 0 1px #0006)" }} />;
}
export function KageFace({ look }: { look: Parameters<typeof lookNovo>[0] }) {
  const l: KageLook = lookNovo(look), alto = l.chapeu === "kage" || l.chapeu === "palha" || l.chapeu === "akatsuki", capuz = l.chapeu === "capuz", iris = `linear-gradient(90deg, ${l.iris} 50%, ${l.iris2} 50%)`;
  const clip = alto ? "inset(45% 0 0 0)" : capuz ? "ellipse(15% 22% at 49.4% 58%)" : undefined;   // o cabelo não atravessa o chapéu
  return (
    <span className="relative block h-full w-full overflow-hidden" style={{ background: `radial-gradient(circle at 50% 30%, ${l.fundo}, color-mix(in srgb, ${l.fundo} 40%, #0c0708))` }}>
      <span className="absolute inset-0" style={{ transform: alto || l.frente === "moicano" && !capuz ? undefined : "scale(1.22)", transformOrigin: "50% 100%" }}>
        {capuz ? <Peca n="tras-capuz" /> : <Peca n={`tras-${l.tras}`} a={l.cabelo2} clip={clip} />}
        <Peca n="pele" a={l.pele} /><Peca n={`rosto-${l.rosto}`} a={l.rosto1} /><Peca n={`roupa-${l.roupa}`} a={l.roupa1} b={l.roupa2} /><Peca n={`barba-${l.barba}`} a={l.barba1} /><Peca n={`boca-${l.boca}`} />
        <Peca n={`sobr-${l.sobr}`} a={l.sobr1} /><Peca n={`olhos-${l.olhos}`} a={iris} />{l.olhos !== "fechado" && l.olhos !== "cansado" && l.olhos !== "raposa" && ([l.padrao, l.padrao2 || l.padrao] as const).map((p, i) => p.startsWith("p-") ? <OlhoPasse key={i} i={i as 0 | 1} x={p.slice(2)} />
          : <Peca key={i} n={`iris-${p}`} a={iris} clip={l.padrao2 ? (i ? "inset(0 0 0 51%)" : "inset(0 49% 0 0)") : i ? "inset(100%)" : undefined} />)}
        {l.acess !== "raposa" && <Peca n={`acess-${l.acess}`} a={l.acess1} b={l.acess2} />}<Peca n={`brinco-${l.brinco}`} a={l.brinco1} />
        <Peca n={`frente-${l.frente}`} a={l.cabelo} clip={clip} /><Peca n={`chapeu-${l.chapeu}`} a={l.chapeu1} b={l.chapeu2} />{l.acess === "raposa" && !alto && !capuz && <Peca n="acess-raposa" a={l.acess1} b={l.acess2} />}
      </span>
    </span>
  );
}
