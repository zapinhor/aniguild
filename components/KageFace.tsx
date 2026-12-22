// O Kage montado: peças transparentes de public/arte/kage empilhadas. A escolha fica no morador (look) e o banco confere cada opção em kv_kage_look.
import type { KageLook } from "@/lib/kv";

const RAIZ = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/kage/`;
export function KageFace({ look: l }: { look: KageLook }) {
  const pecas = [`cabelo-tras-${l.corte}-${l.cabelo}`, `pele-${l.pele}`, `roupa-${l.roupa}`, `boca-${l.boca}`, `olhos-${l.olhar}-${l.iris}`, `cabelo-frente-${l.corte}-${l.cabelo}`, ...(l.chapeu === "sem" ? [] : [`chapeu-${l.chapeu}`])];
  return <span className="relative block h-full w-full overflow-hidden bg-[radial-gradient(circle_at_50%_30%,#6b4a3c,#2b1d1b)]">{pecas.map((p) => <img key={p.split("-").slice(0, p.startsWith("cabelo") ? 2 : 1).join("-")} src={`${RAIZ}${p}.webp`} alt="" draggable={false} className="absolute inset-0 h-full w-full" />)}</span>;
}
