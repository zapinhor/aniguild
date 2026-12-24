// Rosto ninja gerado para moradores sem foto do anime: cabelo do clã, bandana do país, olhos de kekkei genkai, chapéu de Kage.
// Determinístico pelo id, então o mesmo morador sempre tem o mesmo rosto.
type P = { id: number; sex: "M" | "F"; age?: number; clan?: string | null; kekkei?: string | null; olho?: number; iris?: string; role?: string; rank?: number; is_kage?: boolean; country?: string };

const SKIN = ["#f6d7b8", "#efc9a4", "#e8b98f", "#d9a47a", "#c68c63", "#f3dcc7"];
const HAIR_RANDOM = ["#1f1b24", "#3b2a20", "#5a3a24", "#8a5a2b", "#e6c35c", "#d98aa8", "#2b3a67", "#c2552d", "#3f4a3a", "#6b4c8a"];
const CLAN_HAIR: Record<string, string> = {
  Uchiha: "#1c2033", Hyuuga: "#2a2433", Nara: "#211d1d", Akimichi: "#7a3b1f", Yamanaka: "#f0d06a", Inuzuka: "#4e3322",
  Aburame: "#2f2a20", Uzumaki: "#c0392b", Senju: "#4a3020", Sarutobi: "#1d1a18", Hatake: "#d9dde3", Kaguya: "#f1f1f1",
};
const SHIRT_CIVIL = ["#7c6f64", "#4b6584", "#9c6644", "#6a994e", "#a26769", "#577590", "#b08968"];
const HAT: Record<string, string> = { fogo: "#dc2626", vento: "#0d9488", agua: "#2563eb", terra: "#65a30d", raio: "#ca8a04" };

function rnd(seed: number) { let x = Math.sin(seed * 9301 + 49297) * 233280; return () => { x = Math.sin(x) * 10000; return x - Math.floor(x); }; }

function Symbol({ c }: { c?: string }) {
  const s = { stroke: "#475569", strokeWidth: 1.3, fill: "none", strokeLinecap: "round" as const };
  switch (c) {
    case "fogo": return <path d="M46,32 q4,-4 7,0 q2,3 -2,4 q-4,0 -3,-3 M53,29 l3,-2" {...s} />;
    case "vento": return <path d="M46,29 h8 M47,29 l6,6 M53,29 l-6,6 M46,35 h8" {...s} />;
    case "agua": return <path d="M45,30 q2,2 0,4 M48,29 q2,3 0,6 M51,29 q2,3 0,6 M54,30 q2,2 0,4" {...s} />;
    case "terra": return <path d="M45,35 l3,-5 h3 l2,5 z M51,35 l2,-3 h2 l1,3" {...s} />;
    case "raio": return <path d="M45,31 h5 M47,33 h7 M49,35 h5" {...s} />;
    case "chuva": return <path d="M47,29 v6 M50,29 v6 M53,29 v6" {...s} />;
    case "grama": return <path d="M46,35 l2,-5 l2,5 l2,-5 l2,5" {...s} />;
    case "cachoeira": return <path d="M50,29 q-4,3 0,6 q4,-3 0,-6" {...s} />;
    default: return <path d="M45,32 q5,-4 10,0 q-5,4 -10,0" {...s} />;
  }
}

export function NinjaFace({ p }: { p: P }) {
  const r = rnd(p.id);
  const age = p.age ?? 25;
  const old = age >= 55, kid = age < 12;
  const skin = SKIN[Math.floor(r() * SKIN.length)];
  let hair = (p.clan && CLAN_HAIR[p.clan]) || HAIR_RANDOM[Math.floor(r() * HAIR_RANDOM.length)];
  if (old) hair = "#c8c8c8";
  const style = Math.floor(r() * 4);
  const ninja = p.role === "ninja" && age >= 12 && (p.rank ?? 0) >= 0; // estudante ainda não tem bandana
  const shirt = ninja ? (p.rank && p.rank >= 1 ? "#55703f" : "#283453") : SHIRT_CIVIL[Math.floor(r() * SHIRT_CIVIL.length)];
  const k = p.kekkei ?? "";
  const nivel = p.olho ?? (k.includes("Sharingan") ? 2 : 0), sharingan = nivel >= 1 && nivel <= 5, byakugan = k.includes("Byakugan");
  const iris = p.iris ?? (sharingan ? "#d61f1f" : nivel === 6 || k.includes("Rinnegan") ? "#a78bfa" : k.includes("Tenseigan") ? "#38bdf8" : byakugan ? "#e9e4f5" : ["#2b2118", "#3d2b1f", "#1e3a5f", "#2f4f2f"][Math.floor(r() * 4)]);
  const shades = p.clan === "Aburame" && age >= 10;
  const fy = kid ? 52 : 48, rx = kid ? 21 : 22, ry = kid ? 22 : 25;
  const nara = p.clan === "Nara" && p.sex === "M";

  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
      {/* cabelo de trás (longo) */}
      {p.sex === "F" && style !== 1 && <path d={style === 2 ? "M24,48 Q22,18 50,17 Q78,18 76,48 L76,64 L64,64 L64,44 L36,44 L36,64 L24,64 Z" : "M24,48 Q22,18 50,17 Q78,18 76,48 L80,88 L66,82 L64,52 L36,52 L34,82 L20,88 Z"} fill={hair} />}
      {/* ombros e roupa */}
      <path d="M12,100 Q16,78 50,75 Q84,78 88,100 Z" fill={shirt} />
      {ninja && p.rank !== undefined && p.rank >= 1 && <path d="M36,78 L44,100 M64,78 L56,100" stroke="#3c5230" strokeWidth={3} />}
      <rect x={44} y={fy + 14} width={12} height={14} fill={skin} />
      {/* rosto */}
      <ellipse cx={50} cy={fy} rx={rx} ry={ry} fill={skin} />
      <ellipse cx={28} cy={fy + 2} rx={3} ry={5} fill={skin} /><ellipse cx={72} cy={fy + 2} rx={3} ry={5} fill={skin} />
      {/* marcas de clã */}
      {p.clan === "Inuzuka" && <path d={`M35,${fy + 5} l3,7 l2,-7 M65,${fy + 5} l-3,7 l-2,-7`} fill="#c0392b" />}
      {p.clan === "Akimichi" && <><path d={`M34,${fy + 8} a3,3 0 1 1 5,2`} stroke="#d9707f" strokeWidth={1.6} fill="none" /><path d={`M66,${fy + 8} a3,3 0 1 0 -5,2`} stroke="#d9707f" strokeWidth={1.6} fill="none" /></>}
      {old && <path d={`M37,${fy + 12} q4,2 8,0 M55,${fy + 12} q4,2 8,0`} stroke="#9c7b62" strokeWidth={0.9} fill="none" />}
      {/* olhos */}
      {shades ? <rect x={33} y={fy - 1} width={34} height={8} rx={3} fill="#111" /> : (
        <g>
          <ellipse cx={41} cy={fy + 2} rx={kid ? 5 : 4.5} ry={kid ? 4.4 : 3.4} fill="#fff" /><ellipse cx={59} cy={fy + 2} rx={kid ? 5 : 4.5} ry={kid ? 4.4 : 3.4} fill="#fff" />
          {p.iris && [41.5, 58.5].map((x) => <circle key={x} cx={x} cy={fy + 2} r={4} fill={iris} opacity=".35" />)}<circle cx={41.5} cy={fy + 2} r={kid ? 3.2 : 2.6} fill={iris} /><circle cx={58.5} cy={fy + 2} r={kid ? 3.2 : 2.6} fill={iris} />
          {!byakugan && <><circle cx={41.5} cy={fy + 2} r={1} fill="#111" /><circle cx={58.5} cy={fy + 2} r={1} fill="#111" /></>}
          {sharingan && [41.5, 58.5].map((x) => nivel >= 4 ? <path key={x} transform={`translate(${x} ${fy + 2})`} d="M0,-2.5 L0.8,-0.6 L2.2,1.3 L0,0.8 L-2.2,1.3 L-0.8,-0.6 Z" fill="#111" /> : <g key={x}>{(nivel === 1 ? [0] : nivel === 2 ? [0, 180] : [0, 120, 240]).map((a) => <circle key={a} cx={x + 1.8 * Math.sin((a * Math.PI) / 180)} cy={fy + 2 - 1.8 * Math.cos((a * Math.PI) / 180)} r={0.6} fill="#111" />)}</g>)}
          {nivel === 6 && [41.5, 58.5].map((x) => <circle key={x} cx={x} cy={fy + 2} r={1.8} fill="none" stroke="#3b0764" strokeWidth={0.5} />)}
          {byakugan && <path d={`M33,${fy} l-3,-2 M67,${fy} l3,-2`} stroke="#b8a9cf" strokeWidth={1} />}
          <circle cx={42.5} cy={fy + 1} r={0.8} fill="#fff" /><circle cx={59.5} cy={fy + 1} r={0.8} fill="#fff" />
        </g>
      )}
      <path d={`M35,${fy - 5} q6,-3 11,0 M54,${fy - 5} q5,-3 11,0`} stroke={old ? "#999" : "#2a1f1a"} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <path d={`M46,${fy + 13} q4,${p.sex === "F" ? 3 : 2} 8,0`} stroke="#7a4a3a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      {p.sex === "F" && <><ellipse cx={36} cy={fy + 9} rx={3} ry={1.5} fill="#f2a0a0" opacity={0.5} /><ellipse cx={64} cy={fy + 9} rx={3} ry={1.5} fill="#f2a0a0" opacity={0.5} /></>}
      {/* cabelo da frente */}
      {p.sex === "M" ? (
        style === 0 || nara ? <path d="M26,46 L23,31 L30,34 L30,20 L38,28 L41,14 L48,25 L54,12 L58,25 L66,15 L67,29 L75,23 L73,36 L76,46 Q72,28 50,27 Q28,28 26,46 Z" fill={hair} />
          : style === 1 ? <path d="M27,44 Q26,21 50,19 Q74,21 73,44 Q70,31 60,29 Q50,33 40,29 Q30,31 27,44 Z" fill={hair} />
          : <path d="M27,46 Q25,19 50,18 Q75,19 73,46 L68,33 L62,40 L58,30 L50,38 L44,30 L38,40 L33,33 Z" fill={hair} />
      ) : (
        <path d="M27,44 Q27,21 50,20 Q73,21 73,44 Q66,29 50,31 Q34,29 27,44 Z" fill={hair} />
      )}
      {nara && <path d="M43,21 L50,4 L57,21 Z" fill={hair} />}
      {p.sex === "F" && style === 1 && <><circle cx={29} cy={22} r={8} fill={hair} /><circle cx={71} cy={22} r={8} fill={hair} /></>}
      {p.sex === "F" && style === 3 && <path d="M68,26 Q92,36 84,74 Q78,50 64,36 Z" fill={hair} />}
      {/* bandana ou chapéu de Kage */}
      {p.is_kage ? (
        <g><path d="M14,34 L50,4 L86,34 Q50,28 14,34 Z" fill="#f5f5f4" stroke="#a8a29e" strokeWidth={1} />
          <path d="M34,20 L50,6 L66,20 Q50,17 34,20 Z" fill={HAT[p.country ?? ""] ?? "#dc2626"} />
          <text x={50} y={29} fontSize={9} textAnchor="middle" fill={HAT[p.country ?? ""] ?? "#dc2626"} fontWeight={900}>影</text></g>
      ) : ninja && (
        <g><path d="M26,35 Q50,27 74,35 L74,40 Q50,33 26,40 Z" fill="#1f2a44" />
          <rect x={40} y={27.5} width={20} height={9.5} rx={2} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.8} />
          <Symbol c={p.country} /></g>
      )}
    </svg>
  );
}
