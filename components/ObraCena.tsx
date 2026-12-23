// A obra do país sendo erguida: a parte pronta sobe de baixo para cima, o resto fica só no traço.
import { COUNTRIES, type Country } from "@/lib/kv";

const CEU: Record<string, [string, string, string]> = { fogo: ["#431407", "#c2410c", "#14532d"], agua: ["#082f49", "#0e7490", "#155e75"], vento: ["#451a03", "#d97706", "#92400e"], terra: ["#1c1917", "#78716c", "#44403c"], raio: ["#1e1b4b", "#6d28d9", "#312e81"] };

function Torre({ traco, cor }: { traco?: boolean; cor: string }) {
  const p = (d: string, f: string) => <path d={d} fill={traco ? "none" : f} stroke={traco ? "#e7e5e4" : "#1c1917"} strokeWidth={traco ? 1.2 : 1.5} strokeDasharray={traco ? "4 4" : undefined} opacity={traco ? 0.45 : 1} />;
  return <g>
    {p("M150 142h180v-12H150z", "#78716c")}{p("M172 130h136v-26H172z", "#e7e5e4")}{p("M152 106q18-2 26-16h124q8 14 26 16z", cor)}
    {p("M188 90h104V68H188z", "#e7e5e4")}{p("M170 70q16-2 24-15h92q8 13 24 15z", cor)}{p("M204 55h72V36h-72z", "#e7e5e4")}{p("M188 38q18-3 26-15h52q8 12 26 15z", cor)}{p("M236 23h8V8h-8z", "#fbbf24")}
    {p("M230 130h20v-18h-20z", "#7c2d12")}{[190, 280].map((x) => <g key={x}>{p(`M${x} 122h12v-10h-12z`, "#fde68a")}</g>)}{[206, 262].map((x) => <g key={x}>{p(`M${x} 84h12V74h-12z`, "#fde68a")}</g>)}{p("M234 51h12v-9h-12z", "#fde68a")}
  </g>;
}

export function ObraCena({ country, pct, className = "" }: { country: string; pct: number; className?: string }) {
  const [a, b, chao] = CEU[country] ?? CEU.fogo, cor = COUNTRIES[country as Country]?.color ?? "#f97316", topo = 142 - 134 * Math.min(1, Math.max(0, pct / 100));
  return (
    <svg viewBox="0 0 480 160" preserveAspectRatio="xMidYMax slice" aria-hidden className={`block w-full ${className}`}>
      <defs><linearGradient id="ob-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient><clipPath id="ob-pronto"><rect x="0" y={topo} width="480" height={160 - topo} /></clipPath></defs>
      <rect width="480" height="160" fill="url(#ob-ceu)" /><circle cx="392" cy="38" r="18" fill="#fde68a" opacity=".75" />
      <path d="M0 128l60-44 50 34 48-40 62 46 70-52 66 50 54-38 70 44v32H0z" fill={chao} opacity=".55" /><path d="M0 138q240-16 480 0v22H0z" fill={chao} />
      <Torre traco cor={cor} /><g clipPath="url(#ob-pronto)"><Torre cor={cor} /></g>
      {pct < 100 && <g stroke="#a16207" strokeWidth="2.5" fill="none"><path d="M140 142V34M340 142V34" />{[60, 88, 116].map((y) => <path key={y} d={`M134 ${y}h22M324 ${y}h22`} />)}</g>}
    </svg>
  );
}
