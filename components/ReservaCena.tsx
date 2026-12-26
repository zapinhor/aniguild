// Reserva natural de cada país: nome, descrição e a cena do anime que mostra o lugar (public/arte/reserva).
export const RESERVA: Record<string, { n: string; d: string }> = {
  agua: { n: "Fontes de Sal", d: "Tanques naturais onde o mar deixa o sal secar ao sol." }, fogo: { n: "Bosque das Ervas", d: "Mata antiga em que as ervas medicinais crescem sozinhas." },
  vento: { n: "Salitreiras do Deserto", d: "Rochas de salitre sob a areia, a base da pólvora." }, terra: { n: "Veios de Ferro", d: "Montanhas cortadas por veios de ferro à mostra." },
  raio: { n: "Picos do Trovão", d: "Cumes em que os raios criam o metal condutor de chakra." },
};
export type CenaReserva = "estrada" | "escolta" | "bandidos" | "guardas";
/** Paisagem do país; `mini` é a versão de 420 px. As cenas da estrada só têm um tamanho. */
export const fotoReserva = (c: string, mini = false) => `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/arte/reserva/${c}${mini ? "-p" : ""}.webp`;
const FOCO: Record<string, string> = { fogo: "50% 32%", raio: "50% 40%", terra: "50% 45%", vento: "50% 60%", agua: "50% 45%" };

/** Foto que cobre a caixa, com o texto por cima. O escuro embaixo garante a leitura em qualquer cena. */
export function ReservaCena({ c, mini, className = "", children, topo, apagada }: { c: string; mini?: boolean; className?: string; children?: React.ReactNode; topo?: React.ReactNode; apagada?: boolean }) {
  return (
    <div data-cena={c} className={`relative isolate overflow-hidden bg-stone-950 ${className}`}>
      <img src={fotoReserva(c, mini)} alt="" loading="lazy" className={`absolute inset-0 -z-10 h-full w-full object-cover ${apagada ? "opacity-50 grayscale" : ""}`} style={{ objectPosition: FOCO[c] }} />
      {topo && <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/60 to-transparent p-3 pb-8">{topo}</div>}
      {children && <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent ${mini ? "p-2.5 pt-7" : "p-3 pt-12"}`}>{children}</div>}
    </div>
  );
}

/** Cena da estrada inteira à direita, sumindo no fundo, com o texto à esquerda. */
export function ReservaFaixa({ c, className = "", children, apagada }: { c: CenaReserva; className?: string; children: React.ReactNode; apagada?: boolean }) {
  return (
    <div data-cena={c} className={`relative isolate flex overflow-hidden bg-stone-950 ${className}`}>
      <img src={fotoReserva(c)} alt="" loading="lazy" className={`absolute inset-y-0 right-0 -z-10 h-full w-3/5 object-cover [mask-image:linear-gradient(to_right,transparent,#000_45%)] ${apagada ? "opacity-40 grayscale" : ""}`} style={{ objectPosition: c === "escolta" ? "50% 22%" : c === "guardas" ? "50% 30%" : "50% 55%" }} />
      <div className="flex min-w-0 max-w-[72%] flex-1 flex-col justify-center p-3 [text-shadow:0_1px_4px_#000,0_0_12px_#000]">{children}</div>
    </div>
  );
}
