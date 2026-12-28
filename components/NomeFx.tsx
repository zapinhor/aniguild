"use client";
// Elementos que se mexem atrás do nome da vila de quem apoia. Os desenhos estão em public/arte/nomes (scripts/nomes/pinta.mjs); aqui fica só o que cada estilo usa e como anda.
// Tudo em em, para acompanhar o tamanho do nome, e só posição, giro e transparência se movem, para pesar pouco em listas longas.
import { memo, useEffect, useRef, type CSSProperties } from "react";

const BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/arte`;
type Capa = {
  a: string;                 // desenho
  w: number; h: number;      // tamanho do azulejo, em em
  x?: number; y?: number;    // quantos azulejos anda por volta (negativo: esquerda ou para cima)
  d?: number;                // segundos por volta
  o?: number;                // transparência
  p?: "baixo" | "cai";       // faixa única: presa embaixo, ou saindo das letras
  m?: "pisca" | "cintila" | "escorre"; t?: number;   // movimento no lugar e o atraso dele
  f?: 1;                     // passa na frente das letras
};
type Roda = { olho: string; z: number; em: number[]; d: number; m?: "onda" };
const FX: Record<string, { luz?: string; roda?: Roda; capas: Capa[] }> = {
  katon: { luz: "#ea580c55", capas: [{ a: "fogo1", w: 8, h: 1.75, x: 1, d: 5, p: "baixo" }, { a: "fogo2", w: 7, h: 1.25, x: -1, d: 3.4, p: "baixo" }, { a: "brasas", w: 8, h: 5, y: -1, d: 3.6 }, { a: "brasas", w: 13, h: 8, y: -1, d: 4.4, f: 1 }] },
  suiton: { capas: [{ a: "bolhas-agua", w: 7, h: 4.4, y: -1, d: 7 }, { a: "onda1", w: 8, h: 1.3, x: 1, d: 6, p: "baixo" }, { a: "onda2", w: 6, h: 0.95, x: -1, d: 4.2, p: "baixo" }] },
  raiton: { luz: "#0ea5e955", capas: [{ a: "raio1", w: 13, h: 2.8, m: "pisca" }, { a: "raio2", w: 11, h: 2.6, m: "pisca", t: 0.55 }, { a: "raio3", w: 15, h: 3, m: "pisca", t: 1.05, f: 1, o: 0.8 }] },
  futon: { capas: [{ a: "vento", w: 12, h: 2.6, x: 1, d: 5 }, { a: "vento", w: 8, h: 1.75, x: 1, d: 2.6, o: 0.6 }, { a: "folhas", w: 13, h: 6.5, x: 1, y: 1, d: 6, o: 0.9 }] },
  hyoton: { luz: "#0ea5e933", capas: [{ a: "gelo", w: 8, h: 1.25, p: "baixo" }, { a: "neve", w: 8, h: 5, x: -1, y: 1, d: 9 }, { a: "brilhos1", w: 12, h: 2.6, m: "cintila", f: 1, o: 0.9 }] },
  sakura: { capas: [{ a: "petalas", w: 10, h: 5, x: -1, y: 1, d: 8 }, { a: "petalas", w: 6.6, h: 3.3, x: -1, y: 1, d: 6.5, o: 0.75 }, { a: "petalas", w: 13, h: 6.5, x: -1, y: 1, d: 7.5, f: 1, o: 0.85 }] },
  kurama: { luz: "#dc262655", capas: [{ a: "manto1", w: 8, h: 2, x: 1, d: 6, p: "baixo" }, { a: "bolhas-chakra", w: 7, h: 4.4, y: -1, d: 4.2 }, { a: "bolhas-chakra", w: 12, h: 7.5, y: -1, d: 5, f: 1, o: 0.7 }] },
  rinnegan: { luz: "#7c3aed44", roda: { olho: "nomes/aneis.svg", z: 5.5, em: [50, 50, 50], d: 4.5, m: "onda" }, capas: [{ a: "cinzas", w: 8, h: 5, y: -1, d: 7 }] },
  kamui: { luz: "#64748b44", roda: { olho: "nomes/espiral.svg", z: 3.6, em: [50], d: 4 }, capas: [{ a: "vento", w: 9, h: 2, x: -1, d: 3, o: 0.35 }] },
  ouro: { luz: "#ca8a0444", capas: [{ a: "brilhos1", w: 10, h: 2.6, m: "cintila" }, { a: "brilhos2", w: 9, h: 2.4, m: "cintila", t: 1.3 }, { a: "brilhos2", w: 14, h: 3, m: "cintila", t: 0.6, f: 1 }] },
  veneno: { luz: "#86198f55", capas: [{ a: "nevoa", w: 12, h: 2.6, x: 1, d: 12, o: 0.5 }, { a: "bolhas-verdes", w: 7, h: 4.4, y: -1, d: 5 }, { a: "bolhas-verdes", w: 13, h: 8, y: -1, d: 6, f: 1, o: 0.8 }] },
  seis: { luz: "#fbbf2433", capas: [{ a: "brilhos1", w: 10, h: 2.6, m: "cintila" }, { a: "esferas", w: 11, h: 2.4, x: -1, d: 14 }] },
  sharingan: { luz: "#b91c1c77", roda: { olho: "olhos/tomoe3.webp", z: 1.9, em: [10, 50, 90], d: 4.5 }, capas: [{ a: "brasas", w: 9, h: 5.6, y: -1, d: 5, o: 0.7 }] },
  itachi: { luz: "#7f1d1d99", roda: { olho: "olhos/itachi.webp", z: 2.5, em: [50], d: 8 }, capas: [{ a: "corvos1", w: 14, h: 2.6, x: 1, d: 8 }] },
  amaterasu: { luz: "#4c0519aa", capas: [{ a: "negra1", w: 8, h: 2.1, x: 1, d: 5.5, p: "baixo" }, { a: "negra2", w: 7, h: 1.6, x: -1, d: 3.8, p: "baixo" }, { a: "cinzas", w: 8, h: 5, y: -1, d: 4 }] },
  raionegro: { luz: "#86198f55", capas: [{ a: "negro1", w: 13, h: 2.8, m: "pisca" }, { a: "negro2", w: 11, h: 2.6, m: "pisca", t: 0.55 }, { a: "negro3", w: 15, h: 3, m: "pisca", t: 1.05, f: 1, o: 0.85 }] },
  sangue: { capas: [{ a: "mancha", w: 10, h: 2.6, o: 0.8 }, { a: "sangue", w: 6.5, h: 1.3, p: "cai", m: "escorre" }, { a: "pingos", w: 8, h: 4, y: 1, d: 2.6 }] },
  chuva: { capas: [{ a: "chuva", w: 2, h: 6, x: -1, y: 1, d: 0.95 }, { a: "chuva", w: 1.4, h: 4.2, x: -1, y: 1, d: 0.9, o: 0.55 }, { a: "respingo1", w: 8, h: 1, p: "baixo", m: "cintila" }, { a: "respingo2", w: 8, h: 1, p: "baixo", m: "cintila", t: 1.3 }] },
  areia: { luz: "#b4530944", capas: [{ a: "areia", w: 12, h: 2.6, x: 1, d: 2.8 }, { a: "areia", w: 8, h: 1.75, x: 1, d: 1.5, o: 0.6 }, { a: "areia", w: 18, h: 3.9, x: 1, d: 3.2, f: 1, o: 0.55 }] },
  nevoa: { capas: [{ a: "nevoa", w: 12, h: 2.6, x: 1, d: 13, o: 0.55 }, { a: "nevoa", w: 9, h: 2, x: -1, d: 11, o: 0.35 }, { a: "nevoa", w: 17, h: 3.6, x: -1, d: 16, f: 1, o: 0.4 }] },
  folhas: { capas: [{ a: "folhas", w: 10, h: 5, x: 1, y: 1, d: 7 }, { a: "folhas", w: 6.6, h: 3.3, x: 1, y: 1, d: 6, o: 0.75 }, { a: "folhas", w: 13, h: 6.5, x: 1, y: 1, d: 7, f: 1, o: 0.85 }] },
  akatsuki: { luz: "#0b0509e6", capas: [{ a: "nuvens2", w: 13, h: 2.6, x: 1, d: 17, o: 0.55 }, { a: "nuvens1", w: 13, h: 2.6, x: 1, d: 10 }] },
  corvos: { luz: "#dc2626aa", capas: [{ a: "corvos1", w: 17, h: 3.2, x: 1, d: 9 }, { a: "corvos2", w: 13, h: 2.4, x: 1, d: 6 }, { a: "corvos2", w: 18, h: 3.4, x: 1, d: 7, f: 1 }] },
};
const Faixa = ({ c }: { c: Capa }) => {
  const { x = 0, y = 0, w, h, p, m, d = 6 } = c, lado = `${-Math.abs(x) * w}em`, anda = x || y;
  const st = { left: lado, right: lado, opacity: m === "escorre" || !m ? c.o : undefined, "--o": c.o ?? 1, backgroundImage: `url(${BASE}/nomes/${c.a}.svg)`, backgroundSize: `${w}em ${h}em`, "--x": `${x * w}em`, "--y": `${y * h}em`,
    ...(p === "baixo" ? { bottom: 0, height: `${h}em`, backgroundRepeat: "repeat-x" } : p === "cai" ? { bottom: "-.2em", height: `${h}em`, backgroundRepeat: "repeat-x" } : y ? { top: `${-Math.abs(y) * h}em`, bottom: `${-Math.abs(y) * h}em` } : { top: 0, bottom: 0, backgroundPosition: "0 50%" }),
    animationDuration: anda ? `${d}s` : undefined, animationDelay: c.t ? `${-c.t}s` : undefined } as unknown as CSSProperties;
  return <span className={`kv-nf-capa ${anda ? "kv-nf-anda" : ""} ${m ? `kv-nf-${m}` : ""}`} style={st} />;
};
// numa lista longa, só os primeiros nomes à vista se mexem; os outros (e os fora da tela) mostram o efeito parado. As amostras (data-livre) não contam: à vista, todas se mexem
const MAX = 8, vistos = new Set<Element>(); let olheiro: IntersectionObserver | null = null;
const reparte = () => { let n = 0; for (const e of vistos) e.toggleAttribute("data-anda", e.hasAttribute("data-livre") || n++ < MAX); };
const vigia = (e: Element) => {
  olheiro ??= new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) vistos.add(x.target); else { vistos.delete(x.target); x.target.removeAttribute("data-anda"); } reparte(); });
  olheiro.observe(e); return () => { olheiro!.unobserve(e); vistos.delete(e); reparte(); };
};
/** Tudo o que vai com o nome: quem chama é o próprio nome, relative e isolate. */
export function useNomeVivo() { const r = useRef<HTMLSpanElement>(null); useEffect(() => (r.current ? vigia(r.current) : undefined), []); return r; }
/** Atrás (e, com frente, na frente) das letras. */
export const NomeFx = memo(function NomeFx({ e, frente }: { e: string; frente?: boolean }) {
  const f = FX[e], l = f?.capas.filter((c) => !!c.f === !!frente) ?? []; if (!f || (frente && !l.length)) return null;
  return <span aria-hidden data-nome-fx={frente ? undefined : e} className={`kv-nf-caixa ${frente ? "kv-nf-frente" : ""}`}>
    {!frente && f.luz && <span className="absolute inset-0" style={{ background: `radial-gradient(ellipse 60% 70% at 50% 55%, ${f.luz}, transparent)` }} />}
    {!frente && f.roda?.em.map((x, i) => <img key={i} src={`${BASE}/${f.roda!.olho}`} alt="" className={f.roda!.m === "onda" ? "kv-nf-onda" : "kv-nf-gira"} style={{ left: `${x}%`, width: `${f.roda!.z}em`, height: `${f.roda!.z}em`, margin: `${-f.roda!.z / 2}em`, animationDuration: `${f.roda!.d}s`, animationDelay: f.roda!.m === "onda" ? `${(-i * f.roda!.d) / f.roda!.em.length}s` : undefined }} />)}
    {l.map((c, i) => <Faixa key={i} c={c} />)}
  </span>;
});
