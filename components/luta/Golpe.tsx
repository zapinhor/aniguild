import type { Hit } from "@/components/Fight";
import { RANK_COR } from "@/lib/genes";
import { danoNum, especial, selo } from "@/lib/luta/vida";

// o que o golpe fez, na narração das lutas
export function Golpe({ h, max }: { h: Hit; max: number | null }) {
  if (h[6] === "esquiva") return <span className="text-sky-300">o alvo esquivou</span>;
  const e = especial(h), r = h[9];
  return <span className="text-red-300">{r && <b className="mr-1" style={{ color: RANK_COR[r] }}>rank {r}</b>}−{danoNum(h, max)}{max ? " HP" : ""}{selo(h) && <b style={{ color: e?.c ?? "#fde047" }}> · {selo(h)}</b>}</span>;
}
