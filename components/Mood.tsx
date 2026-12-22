"use client";
import type { Emotion } from "@/lib/mood";

// rostinho da emoção: 0 revoltado … 4 radiante, com variações para tristeza, dor, cansaço e ansiedade
export function MoodFace({ e, size = 22 }: { e: Pick<Emotion, "key" | "color" | "level" | "label">; size?: number }) {
  const mouth = e.key === "cansado" ? "M8.5 16.2h7" : ["M8 17.2q4-4.6 8 0", "M8.5 16.6q3.5-2.6 7 0", "M8.5 15.8h7", "M8 14.8q4 3.8 8 0", "M7.4 14h9.2q-1 5-4.6 5t-4.6-5z"][e.level];
  const shut = e.key === "cansado" || e.key === "dor";
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={e.label} className="shrink-0">
      <circle cx="12" cy="12" r="10.5" fill={e.color} fillOpacity=".18" stroke={e.color} strokeWidth="1.5" />
      <g stroke={e.color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {shut ? <path d={e.key === "dor" ? "M7.2 8.6l2.4 1.4-2.4 1.4M16.8 8.6l-2.4 1.4 2.4 1.4" : "M7 10.2q1.3 1.2 2.6 0M14.4 10.2q1.3 1.2 2.6 0"} />
          : <><circle cx="8.6" cy="10.2" r=".9" fill={e.color} /><circle cx="15.4" cy="10.2" r=".9" fill={e.color} /></>}
        {e.level === 0 && <path d="M6.4 6.8l3.6 1.6M17.6 6.8l-3.6 1.6" />}
        {e.key === "triste" && <path d="M16.6 12.4v2.4" stroke="#60a5fa" strokeWidth="2.2" />}
        <path d={mouth} fill={e.level === 4 ? e.color : "none"} />
      </g>
    </svg>
  );
}
