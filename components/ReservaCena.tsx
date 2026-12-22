// Paisagem da reserva natural de cada país, com as estações já montadas (nível 0 = só o terreno).
export const RESERVA: Record<string, { n: string; d: string }> = {
  agua: { n: "Fontes de Sal", d: "Tanques naturais onde o mar deixa o sal secar ao sol." }, fogo: { n: "Bosque das Ervas", d: "Mata antiga em que as ervas medicinais crescem sozinhas." },
  vento: { n: "Salitreiras do Deserto", d: "Rochas de salitre sob a areia, a base da pólvora." }, terra: { n: "Veios de Ferro", d: "Montanhas cortadas por veios de ferro à mostra." },
  raio: { n: "Picos do Trovão", d: "Cumes em que os raios criam o metal condutor de chakra." },
};
const SKY: Record<string, [string, string, string, string]> = { agua: ["#0c4a6e", "#38bdf8", "#0e7490", "#e0f2fe"], fogo: ["#1c3a1f", "#a3b04a", "#14532d", "#166534"], vento: ["#7c2d12", "#fbbf24", "#b45309", "#d97706"], terra: ["#292524", "#a8713a", "#57534e", "#44403c"], raio: ["#1e1b4b", "#6d5bd0", "#312e81", "#4c1d95"] };
const XS = [70, 150, 230, 310, 390];

function Land({ c }: { c: string }) {
  if (c === "agua") return <><path d="M0 74q60-10 120 0t120 0 120 0 120 0v76H0z" fill="#0891b2" /><path d="M0 96h480v54H0z" fill="#d6d3d1" />{[20, 118, 216, 314, 412].map((x) => <g key={x}><rect x={x} y={104} width={78} height={14} rx={3} fill="#67e8f9" opacity=".75" /><rect x={x - 12} y={124} width={82} height={16} rx={3} fill="#a5f3fc" opacity=".8" /></g>)}{[52, 148, 262, 352, 446].map((x) => <path key={x} d={`M${x} 124l9-14 9 14z`} fill="#fafaf9" stroke="#a8a29e" strokeWidth=".8" />)}</>;
  if (c === "fogo") return <><path d="M0 92q120-26 240-8t240-6v72H0z" fill="#14532d" />{[14, 44, 102, 126, 186, 206, 268, 286, 344, 366, 428, 456].map((x, i) => <g key={x} transform={`translate(${x} ${82 + (i % 3) * 5}) scale(${1 + (i % 2) * 0.25})`}><path d="M-2 0h4v14h-4z" fill="#44260f" /><circle cy={-6} r={12} fill={i % 2 ? "#166534" : "#15803d"} /><circle cx={-6} cy={-1} r={8} fill="#22863f" /></g>)}{[30, 90, 170, 250, 330, 410, 466].map((x, i) => <g key={x} stroke="#a3e635" strokeWidth="2" strokeLinecap="round" transform={`translate(${x} ${132 + (i % 2) * 6})`}><path d="M0 0v-9M0-3l-5-4M0-3l5-4" /><circle cy={-10} r={1.8} fill="#f9a8d4" stroke="none" /></g>)}</>;
  if (c === "vento") return <><circle cx={400} cy={32} r={15} fill="#fef3c7" opacity=".9" /><path d="M0 100q90-44 190-10t290-24v84H0z" fill="#d97706" /><path d="M0 120q130-26 250-6t230-10v46H0z" fill="#b45309" />{[40, 118, 196, 282, 356, 440].map((x, i) => <g key={x} transform={`translate(${x} ${128 + (i % 2) * 8})`}><path d="M-12 6l5-13 7 4 6-7 7 16z" fill="#78350f" /><path d="M-4 1l4-6 4 5z" fill="#fef9c3" /></g>)}</>;
  if (c === "terra") return <><path d="M0 104l70-66 46 40 58-60 66 70 54-48 60 54 58-42 68 52v46H0z" fill="#57534e" /><path d="M0 116q240-18 480 0v34H0z" fill="#44403c" />{[[40, 84], [102, 90], [176, 62], [214, 92], [296, 78], [388, 86], [446, 92]].map(([x, y]) => <path key={x} d={`M${x} ${y}l10 8 4 12 12 6`} fill="none" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />)}</>;
  return <><path d="M0 112l56-84 34 50 48-70 44 76 50-58 52 66 48-74 50 78 40-46 58 62v38H0z" fill="#312e81" /><path d="M56 28l-12 18 12-4 10 6zM138 8l-14 20 14-5 12 7zM334 18l-13 20 13-5 11 7z" fill="#e0e7ff" /><path d="M0 118q240-16 480 0v32H0z" fill="#1e1b4b" /><g className="kv-pulse" fill="none" stroke="#fde047" strokeWidth="2.6" strokeLinejoin="round"><path d="M206 0l-9 18h11l-8 20" /><path d="M420 0l-8 15h10l-8 17" /></g>{[34, 110, 190, 270, 346, 432].map((x) => <path key={x} d={`M${x} 136l5-14 6 14z`} fill="#c4b5fd" />)}</>;
}
function Post({ x, level, color, mine }: { x: number; level: number; color: string; mine: boolean }) {
  return <g transform={`translate(${x} 128)`}>
    {level === 0 ? <><path d="M-16 0v-12M16 0v-12M-18-10h36" stroke="#a8a29e" strokeWidth="2.4" fill="none" /><rect x={-9} y={-24} width={18} height={11} rx={2} fill="#292524" stroke={mine ? "#fb923c" : "#78716c"} /></> : <>
      <rect x={-17} y={-18} width={34} height={18} fill="#7c4a21" stroke="#291507" /><path d="M-22-17L0-32 22-17z" fill="#7f1d1d" stroke="#291507" /><rect x={-5} y={-11} width={10} height={11} fill="#1c1917" /><path d="M0-32v-13" stroke="#d6d3d1" strokeWidth="1.6" /><path d="M0-45h12l-4 4 4 4H0z" fill={color} />
      {level > 1 && <g><rect x={20} y={-26} width={9} height={26} fill="#57534e" stroke="#1c1917" /><circle cx={24.5} cy={-31} r={3.4} fill="#d6d3d1" opacity=".7" /></g>}{level > 2 && <g stroke="#1c1917"><circle cx={-27} cy={-9} r={9} fill="#92400e" /><path d="M-27-18v18M-36-9h18" /></g>}</>}
    {mine && <circle cy={5} r={3} fill="#fb923c" />}
  </g>;
}
export function ReservaCena({ country, posts, className = "" }: { country: string; posts: { level: number; color: string; mine?: boolean }[]; className?: string }) {
  const c = SKY[country] ? country : "agua", [a, b] = SKY[c], id = `rs-${c}`;
  return (
    <svg viewBox="0 0 480 150" preserveAspectRatio="xMidYMax slice" aria-hidden className={`block w-full ${className}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="480" height="150" fill={`url(#${id})`} /><Land c={c} />
      {posts.slice(0, 5).map((p, i) => <Post key={i} x={XS[i]} level={p.level} color={p.color} mine={!!p.mine} />)}
    </svg>
  );
}
