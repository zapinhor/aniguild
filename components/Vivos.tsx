"use client";
// Bordas vivas e fundos vivos, só de quem apoia. As bordas são desenhadas aqui, em SVG; os fundos são cenas originais em camadas (scripts/fundos). Movimento só de posição, giro e transparência.
import { memo, useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";

const h = (n: number) => { const x = Math.sin(n * 78.23 + 4.7) * 43758.5453; return x - Math.floor(x); }, volta = (n: number, de = 0) => Array.from({ length: n }, (_, i) => de + (i * 360) / n);
const PETALA = "M0 -5 C1 -3.5 2.5 -6 4 -3 C5 1 2 5 0 6 C-2 5 -5 1 -4 -3 C-2.5 -6 -1 -3.5 0 -5Z", FOLHA = "M0 -7 C5 -5 6 2 0 8 C-6 2 -5 -5 0 -7Z";
// ponto no contorno de um quadrado de 88, para espalhar coisas pela borda
const beira = (t: number): [number, number] => { const p = ((t % 1) + 1) % 1 * 4, l = Math.floor(p), k = (p - l) * 88 - 44; return l === 0 ? [k, -44] : l === 1 ? [44, k] : l === 2 ? [-k, 44] : [-44, -k]; };
const raio = (n: number, len: number) => { let d = "M0 0"; for (let i = 1; i <= 6; i++) d += ` L${((len * i) / 6).toFixed(1)} ${i === 6 ? 0 : ((h(n * 7 + i) - 0.5) * 13).toFixed(1)}`; return d; };

const NOMES_ARTE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/arte/nomes`;
/* ---------- bordas vivas da foto ---------- */
export function BordaViva({ k }: { k: string }) {
  const id = useId().replace(/:/g, ""), R = (p: React.SVGProps<SVGRectElement>) => <rect x="-44" y="-44" width="88" height="88" rx="15" fill="none" {...p} />;
  const anel = (a: string, b: string, w = 6) => <><R stroke="#0c0a09" strokeWidth={w + 3} /><R stroke={a} strokeWidth={w} /><rect x={-44 + w / 2 - 1} y={-44 + w / 2 - 1} width={90 - w} height={90 - w} rx="12" fill="none" stroke={b} strokeWidth="1.2" /></>;
  const flor = (x: number, y: number, z: number, key: number) => <g key={key} transform={`translate(${x} ${y}) scale(${z})`}>{volta(5).map((a) => <path key={a} transform={`rotate(${a}) translate(0 -5)`} d={PETALA} fill="#fbcfe8" stroke="#be185d" strokeWidth=".8" />)}<circle r="2.4" fill="#f59e0b" /></g>;
  return <svg aria-hidden data-borda-viva={k} viewBox="-50 -50 100 100" className="kv-cx pointer-events-none absolute inset-0 h-full w-full overflow-visible">
    {k === "cerejeira" ? <>{anel("#7a4a34", "#c08a6a", 5)}<path d="M-46 30 C-52 0 -44 -30 -30 -46 C-14 -52 14 -46 30 -48" fill="none" stroke="#5b3424" strokeWidth="4" strokeLinecap="round" />{[[-46, 18, 1], [-47, -8, 1.25], [-38, -36, 1.5], [-14, -48, 1.2], [12, -46, 1], [31, -47, 1.35], [45, 34, 0.9], [36, 45, 1.1]].map(([x, y, z], i) => flor(x, y, z, i))}
        {Array.from({ length: 9 }, (_, i) => <g key={i} className="kv-ap-cai" style={{ animationDelay: `${-i * 0.7}s`, animationDuration: `${5 + h(i) * 3}s` }}><path transform={`translate(${-50 + h(i + 5) * 100} -40) rotate(${h(i) * 360})`} d={PETALA} fill="#f9a8d4" /></g>)}</>
      : k === "prisma" ? <g className="kv-cx-matiz"><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">{["#f87171", "#fbbf24", "#4ade80", "#38bdf8", "#a78bfa", "#f472b6"].map((c, i) => <stop key={c} offset={i / 5} stopColor={c} />)}</linearGradient><R stroke="#0c0a09" strokeWidth="10" /><R stroke={`url(#${id})`} strokeWidth="7" /><R stroke="#fff" strokeOpacity=".7" strokeWidth="1" />{volta(4, 45).map((a) => <path key={a} transform={`rotate(${a}) translate(0 -60) scale(1.1)`} d="M0 -8 L5 0 L0 8 L-5 0Z" fill={`url(#${id})`} stroke="#fff" strokeWidth="1" />)}</g>
      : k === "neon" ? <><R stroke="#0c0a09" strokeWidth="9" />{[["#22d3ee", 7, 0.28], ["#22d3ee", 3.4, 0.7], ["#ecfeff", 1.4, 1]].map(([c, w, o], i) => <R key={i} stroke={c as string} strokeWidth={w as number} strokeOpacity={o as number} className={i === 0 ? "kv-cx-pisca2" : ""} />)}<rect x="-38" y="-38" width="76" height="76" rx="10" fill="none" stroke="#e879f9" strokeWidth="1.8" strokeDasharray="60 16" className="kv-cx-anda" /></>
      : k === "raikiri" ? <>{anel("#1e3a8a", "#93c5fd", 6)}{[0, 1, 2].map((g) => <g key={g} className="kv-cx-pisca" style={{ animationDelay: `${-g * 0.47}s` }}>{volta(4).map((a, i) => <g key={a} transform={`rotate(${a}) translate(${-44 + h(g * 4 + i) * 26} -45)`}><path d={raio(g * 4 + i, 40)} fill="none" stroke="#38bdf8" strokeOpacity=".6" strokeWidth="5" /><path d={raio(g * 4 + i, 40)} fill="none" stroke="#f0f9ff" strokeWidth="1.7" /></g>)}</g>)}</>
      : k === "manda" ? <>{anel("#5b21b6", "#c4b5fd", 9)}<R stroke="#1e1033" strokeWidth="9" strokeDasharray="3 6" className="kv-cx-anda" strokeOpacity=".55" /><g transform="translate(36 -46) rotate(18)"><path d="M-17 -8 C-6 -17 14 -13 21 1 C14 11 -6 14 -17 8Z" fill="#6d28d9" stroke="#0c0a09" strokeWidth="2" /><path d="M-9 -11 L-13 -20 L-3 -13Z M3 -13 L4 -23 L11 -11Z" fill="#ddd6fe" stroke="#0c0a09" strokeWidth="1.2" /><ellipse cx="6" cy="-4" rx="3.8" ry="2.7" fill="#a3e635" stroke="#0c0a09" strokeWidth=".9" /><path d="M6 -6.4 V-1.6" stroke="#0c0a09" strokeWidth="1.3" /><path className="kv-cx-pisca2" d="M20 3 L28 6 L33 3 M28 6 L32 10" fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" /></g></>
      : k === "gelo" ? <>{anel("#7dd3fc", "#f0f9ff", 6)}{Array.from({ length: 22 }, (_, i) => { const [x, y] = beira(i / 22 + 0.02), a = (Math.atan2(y, x) * 180) / Math.PI + 90, t = 7 + h(i) * 9; return <path key={i} transform={`translate(${x} ${y}) rotate(${a})`} d={`M-4 2 L0 ${-t} L4 2Z`} fill={i % 3 ? "#bae6fd" : "#f0f9ff"} stroke="#0369a1" strokeWidth=".9" />; })}{[0, 1, 2, 3].map((i) => { const [x, y] = beira(i / 4 + 0.11); return <g key={i} transform={`translate(${x} ${y})`}><path className="kv-cx-pisca2" style={{ animationDelay: `${-i * 0.6}s` }} d="M0 -7 L1.5 -1.5 L7 0 L1.5 1.5 L0 7 L-1.5 1.5 L-7 0 L-1.5 -1.5Z" fill="#fff" /></g>; })}</>
      : k === "akatsuki" ? <>{anel("#0d0a12", "#b9161b", 10)}<R stroke="#b9161b" strokeWidth="1.4" className="kv-cx-pisca2" />{([[-36, -45, 36], [19, -48, 27], [47, -12, 30], [40, 38, 36], [-47, 22, 31], [-30, 49, 24]] as const).map(([x, y, w], i) => <g key={i} transform={`translate(${x} ${y})`}><g className={i % 2 ? "kv-ap-nuvem2" : "kv-ap-nuvem"} style={{ animationDelay: `${-i * 1.1}s` }}><image href={`${NOMES_ARTE}/nuvem.svg`} x={-w / 2} y={-w / 3} width={w} height={w * 0.661} /></g></g>)}
          <g transform="translate(5 47)"><circle r="9" fill="#7f1d1d" stroke="#0c0a09" strokeWidth="4.5" /><circle r="9" fill="#b91c1c" stroke="#fcd34d" strokeWidth="2.2" /><text y="4.200" textAnchor="middle" fontSize="11.500" fontWeight="700" fill="#fff7ed">朱</text></g></>
      : k === "jade" ? <>{anel("#047857", "#a7f3d0", 7)}<R stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="2 7" />{volta(4, 45).map((a) => <g key={a} transform={`rotate(${a}) translate(0 -60)`}><circle r="6.5" fill="#10b981" stroke="#064e3b" strokeWidth="1.5" /><circle r="2.4" fill="#0c0a09" /></g>)}<g transform="translate(0 46)"><g className="kv-cx-cauda"><path d="M0 0 V6" stroke="#fbbf24" strokeWidth="1.6" /><path d="M0 5 C6 5 9 10 6 15 C4 19 -4 19 -6 15 C-9 10 -6 5 0 5Z M0 10 a2 2 0 1 0 .1 0Z" fill="#34d399" stroke="#064e3b" strokeWidth="1.2" fillRule="evenodd" /><path d="M-2.500 18 L-3.500 27 M0 18 V28 M2.500 18 L3.500 27" stroke="#dc2626" strokeWidth="1.5" /></g></g></>
      : <>{anel("#6b4423", "#c99a5b", 8)}{Array.from({ length: 4 }, (_, i) => <path key={i} transform={`rotate(${i * 90})`} d="M-50 -40 C-30 -56 -12 -40 6 -50 C22 -58 36 -44 50 -48" fill="none" stroke={i % 2 ? "#7c5230" : "#5a3a1e"} strokeWidth="5" strokeLinecap="round" />)}{Array.from({ length: 16 }, (_, i) => { const [x, y] = beira(i / 16 + 0.03); return <g key={i} transform={`translate(${x} ${y})`}><g className="kv-cx-cauda" style={{ animationDelay: `${-i * 0.4}s` }}><path transform={`rotate(${h(i) * 360}) scale(${0.75 + h(i + 3) * 0.5})`} d={FOLHA} fill={["#4ade80", "#16a34a", "#fbbf24"][i % 3]} stroke="#14532d" strokeWidth=".9" /></g></g>; })}</>}
  </svg>;
}

/* ---------- fundos vivos ---------- */
// Cada cena é pintada em camadas transparentes de 1280x560 (scripts/fundos), da mais longe para a mais perto, e cada camada tem o seu movimento.
type Camada = [arquivo: string, mov?: string, dur?: number];
// foco: o que fica à vista quando a caixa é baixa (0 em cima, 1 embaixo). foto: arquivo de public/arte/fundos que entra no lugar das camadas, com zoom lento e as mesmas partículas por cima.
// mini: camadas pequenas para a miniatura também se mexer (sem isso, ela é uma imagem só).
const CENAS: Record<string, { foco: number; cor: string; camadas: Camada[]; foto?: string; mini?: Camada[] }> = {
  cerejas: { foco: 0.5, cor: "#6b2a62", camadas: [["ceu"], ["nuvens", "corre", 150], ["longe", "vai", 46], ["meio", "vai", 34], ["perto", "vai", 24], ["ramo", "galho", 9]] },
  neve: { foco: 0.5, cor: "#1f4a78", camadas: [["ceu"], ["longe", "vai", 50], ["vento", "corre", 60], ["meio", "vai", 34], ["perto", "vai", 22]] },
  lanternas: { foco: 0.5, cor: "#241a52", camadas: [["ceu"], ["longe", "vai", 50], ["rio", "brilha", 5], ["cidade", "vai", 38], ["varal", "varal", 8]] },
  floresta: { foco: 0.6, cor: "#1d6b55", camadas: [["ceu"], ["longe", "vai", 50], ["luz", "brilha", 9], ["nevoa", "corre", 90], ["meio", "vai", 34], ["perto", "vai", 22]] },
  chuva: { foco: 0.6, cor: "#27405c", camadas: [["ceu"], ["nuvens", "corre", 110], ["raio", "raio", 11], ["longe", "vai", 50], ["meio", "vai", 36], ["rua", "brilha", 4], ["beiral", "varal", 7]] },
  deserto: { foco: 0.66, cor: "#d9683a", camadas: [["ceu"], ["poeira", "corre", 48], ["longe", "vai", 50], ["meio"], ["viajantes", "marcha", 70], ["perto", "vai", 26], ["poeira", "corre", 13]] },
  lua: { foco: 0.36, cor: "#3d0a16", camadas: [["ceu"], ["nuvens", "corre", 120], ["longe", "vai", 50], ["bambu1", "bambu", 9], ["bambu2", "bambu", 6.5]] },
  mar: { foco: 0.62, cor: "#123a52", camadas: [["ceu"], ["nuvens", "corre", 100], ["raio", "raio", 9], ["rocha"], ["onda1", "corre", 46], ["barco", "barco", 7], ["onda2", "corre", 30], ["onda3", "corre", 19]] },
  ilusao: { foco: 0.36, cor: "#2a0d3f", camadas: [["ceu"], ["lua"], ["anel", "iris2", 40], ["iris", "iris", 10], ["longe", "vai", 50], ["lago", "brilha", 5], ["pedras", "boiam", 9], ["nuvens", "corre", 90]], mini: [["mini0"], ["mini1", "iris", 8], ["mini2"]] },
  akatsuki: { foco: 0.42, cor: "#3a090e", camadas: [["ceu"], ["nuvens1", "corre", 130], ["torres", "vai", 50], ["nuvens2", "corre", 70], ["nevoa", "corre", 48], ["capas", "bambu", 6], ["monte"]], mini: [["mini0"], ["mini1", "corre", 26], ["mini2"]] },
};
const ARTE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/arte/fundos`;
// a miniatura segura o lugar até todas as camadas chegarem; aí a cena inteira aparece de uma vez
function Palco({ k, mini }: { k: string; mini?: boolean }) {
  const c = CENAS[k], falta = c.camadas.filter(([, m]) => m !== "corre").length, [ok, setOk] = useState(0), [ja, setJa] = useState(false), veio = () => setOk((n) => n + 1);
  useEffect(() => { const t = setTimeout(() => setJa(true), 5000); return () => clearTimeout(t); }, []);
  const camada = ([n, mov, d]: Camada, i: number) => mov === "corre" ? <span key={i} className="kv-cx-corre" style={{ backgroundImage: `url(${ARTE}/${k}/${n}.webp)`, animationDuration: `${d}s` }} /> : <img key={i} src={`${ARTE}/${k}/${n}.webp`} alt="" loading={mini ? "lazy" : undefined} onLoad={mini ? undefined : (e) => { e.currentTarget.decode().then(veio, veio); }} onError={mini ? undefined : veio} className={mov ? `kv-cx-${mov}` : undefined} style={d ? { animationDuration: `${d}s` } : undefined} />;
  if (mini && c.mini) return <span className="kv-palco" data-mini-viva style={{ "--foco": c.foco } as CSSProperties}><span className="kv-palco-camadas">{c.mini.map(camada)}</span></span>;
  if (c.foto || mini) return <span className="kv-palco" style={{ "--foco": c.foco } as CSSProperties}><img src={`${ARTE}/${c.foto ?? `${k}/mini.webp`}`} alt="" loading="lazy" className={c.foto ? `object-cover ${mini ? "" : "kv-cx-zoom"}` : undefined} /></span>;
  return <span className="kv-palco" data-pronto={ja || ok >= falta || undefined} style={{ "--foco": c.foco, background: `url(${ARTE}/${k}/mini.webp) 0 0/100% 100%` } as CSSProperties}><span className="block transition-opacity duration-500" style={{ opacity: ja || ok >= falta ? 1 : 0 }}><span className="kv-palco-camadas">
    {c.camadas.map(camada)}
    {k === "akatsuki" && <img src={`${ARTE}/corvos.webp`} alt="" className="kv-cx-voa" />}
    {k === "lua" && <><img src={`${ARTE}/corvos.webp`} alt="" className="kv-cx-voa" /><img src={`${ARTE}/salto.webp`} alt="" className="kv-cx-salta" /></>}
  </span></span></span>;
}
/** Fundo que se mexe, atrás do conteúdo. Quem chama precisa ser relative e isolate. puro: sem o véu escuro do texto. mini: a cena numa imagem só, para as listas. */
export const FundoVivo = memo(function FundoVivo({ k, puro, mini }: { k?: string | null; puro?: boolean; mini?: boolean }) {
  const c = k ? CENAS[k] : null; if (!c) return null;
  const mil = (n: number, cl: string, dur: number, var_: number, filho: (i: number) => ReactNode, st?: (i: number) => CSSProperties) => Array.from({ length: mini ? Math.ceil(n / 3) : n }, (_, i) => <i key={cl + i} className={cl} style={{ left: `${h(i + 1) * 100}%`, animationDelay: `${-h(i + 70) * dur * 1.6}s`, animationDuration: `${dur + h(i + 12) * var_}s`, ...st?.(i) }}>{filho(i)}</i>);
  const p = (d: string, cor: string, z: number) => <svg viewBox="-8 -8 16 18" className="block" style={{ width: z, height: z }}><path d={d} fill={cor} /></svg>, gotas = (n: number) => mil(n, "kv-cx-gota", 0.55, 0.45, (i) => <b className="block rounded-full bg-sky-100" style={{ width: i % 3 ? 1 : 1.6, height: 14 + h(i + 5) * 22, opacity: i % 3 ? 0.35 : 0.6 }} />);
  return <span aria-hidden data-fundo-vivo={k} className="kv-cx-cena pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]" style={{ background: c.cor }}>
    <Palco key={k} k={k!} mini={mini} />
    {k === "cerejas" ? mil(22, "kv-cx-cai", 9, 7, (i) => p(PETALA, ["#fbcfe8", "#f9a8d4", "#fff1f2"][i % 3], 7 + h(i) * 9))
      : k === "neve" ? mil(34, "kv-cx-neve", 6, 8, (i) => <b className="block rounded-full bg-white" style={{ width: 1.5 + h(i) * 5, height: 1.5 + h(i) * 5, opacity: 0.5 + h(i + 3) * 0.5 }} />)
      : k === "lanternas" ? mil(10, "kv-cx-sobe", 15, 11, (i) => <svg viewBox="-20 -24 40 50" className="block" style={{ width: 13 + h(i + 8) * 15 }}><circle r="20" fill="#fb923c" fillOpacity=".25" /><path d="M-8 -11 Q0 -15 8 -11 L10 8 Q0 12 -10 8Z" fill="#fb923c" stroke="#7c2d12" strokeWidth="1.2" /><path d="M-4 -4 Q0 -8 4 -4 L5 7 Q0 9 -5 7Z" fill="#fef3c7" /></svg>)
      : k === "floresta" ? <>{mil(16, "kv-cx-vagalume", 7, 7, (i) => <b className="block rounded-full bg-lime-200 shadow-[0_0_8px_3px_#bef26499]" style={{ width: 2 + h(i) * 2.5, height: 2 + h(i) * 2.5 }} />, (i) => ({ top: `${28 + h(i + 40) * 62}%` }))}{mil(9, "kv-cx-olhos", 7, 6, (i) => <svg viewBox="0 0 26 8" className="block" style={{ width: 16 + h(i) * 14, filter: "drop-shadow(0 0 3px #facc15)" }}><path d="M1 4 Q5 0 10 4 Q5 7 1 4Z M16 4 Q21 0 25 4 Q21 7 16 4Z" fill="#fde047" /></svg>, (i) => ({ left: `${[6, 90, 27, 74, 47, 14, 82, 60, 36][i]}%`, top: `${[46, 38, 62, 58, 70, 78, 76, 44, 36][i]}%` }))}</>
      : k === "chuva" ? gotas(72) : k === "mar" ? gotas(30)
      : k === "ilusao" ? mil(18, "kv-cx-sobe", 12, 9, (i) => <b className="block rounded-full bg-fuchsia-300 shadow-[0_0_7px_2px_#d946ef88]" style={{ width: 1.5 + h(i) * 2.5, height: 1.5 + h(i) * 2.5 }} />)
      : k === "akatsuki" ? <>{mil(14, "kv-cx-sobe", 9, 8, (i) => <b className="block rounded-full bg-orange-400 shadow-[0_0_6px_2px_#f9731688]" style={{ width: 1.5 + h(i) * 2, height: 1.5 + h(i) * 2 }} />)}{mil(9, "kv-cx-cai", 11, 8, (i) => <b className="kv-cx-rola block bg-stone-100" style={{ width: 4 + h(i) * 4, height: 3 + h(i + 9) * 3, animationDuration: `${3 + h(i) * 3}s` }} />, (i) => ({ left: `${h(i + 21) * 110}%` }))}</>
      : k === "lua" ? mil(14, "kv-cx-sobe", 10, 8, (i) => <b className="block rounded-full bg-orange-400 shadow-[0_0_6px_2px_#f9731688]" style={{ width: 1.5 + h(i) * 2, height: 1.5 + h(i) * 2 }} />)
      : mil(44, "kv-cx-vento", 3, 4, (i) => <b className="block rounded-full bg-amber-100" style={{ width: 14 + h(i) * 44, height: 1.5, opacity: 0.3 + h(i + 6) * 0.4 }} />, (i) => ({ top: `${h(i + 30) * 92}%` }))}
    {!puro && <span className="absolute inset-0" style={{ background: "linear-gradient(90deg, #0c0a09b8, #0c0a0966 60%, #0c0a0926)" }} />}
  </span>;
});
/** Faixa no formato da cena (16:7), para o fundo vivo aparecer inteiro, com o conteúdo embaixo, como uma capa. Sem fundo vivo, é uma faixa comum. */
export function FaixaViva({ k, className = "", style, children, ...resto }: { k?: string | null; className?: string; style?: CSSProperties; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const tem = !!(k && CENAS[k]);
  return <section {...resto} className={`panel relative isolate overflow-hidden ${tem ? "grid grid-cols-[minmax(0,1fr)] !p-0 [text-shadow:0_1px_3px_#000,0_0_8px_#000a]" : ""} ${className}`} style={tem ? undefined : style}>
    {tem && <><FundoVivo k={k} puro /><span aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: "linear-gradient(transparent 30%, #0c0a09c7)" }} /><span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-stone-950/50 sm:hidden" /><span aria-hidden className="aspect-[16/7] w-full [grid-area:1/1]" /></>}
    <div className={tem ? "min-w-0 self-end p-4 [grid-area:1/1]" : ""}>{children}</div>
  </section>;
}
