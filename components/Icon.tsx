// Ícones de traço simples (24×24), no lugar de emojis.
const P: Record<string, React.ReactNode> = {
  academia: <><path d="M2.5 9L12 4.5 21.5 9 12 13.5z" /><path d="M6.5 11.2v4.6c1.6 1.6 3.4 2.4 5.5 2.4s3.9-.8 5.5-2.4v-4.6" /><path d="M21.5 9v5.5" /></>,
  aovivo: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9l5 3-5 3z" fill="currentColor" /></>,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>,
  convocar: <><path d="M5 5h12a2 2 0 012 2v10a2 2 0 01-2 2H5" /><path d="M5 5a2 2 0 00-2 2v10a2 2 0 002 2 2 2 0 002-2V7a2 2 0 00-2-2z" /><circle cx="13" cy="12" r="3" /><path d="M13 9v-1M13 16v-1M10 12H9M17 12h-1" /></>,
  codigo: <><path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z" /><path d="M10 6v12" strokeDasharray="2 2" /><path d="M13.5 10.5h4M13.5 13.5h3" /></>,
  convidar: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M18 8v6M15 11h6" /></>,
  shuriken: <><path d="M12 2l2 7 8-1-6 4 4 8-8-5-8 5 4-8-6-4 8 1z" /><circle cx="12" cy="12" r="1.6" /></>,
  kunai: <><path d="M12 2l3 8-3 4-3-4z" /><path d="M12 14v6" /><circle cx="12" cy="21" r="1.2" /></>,
  vila: <><path d="M3 8h18M5 5h14M7 8v12M17 8v12M4 20h16" /><path d="M10 13h4v7h-4z" /></>,
  moradores: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.2c2.8.3 5 2.7 5 5.8" /></>,
  casamentos: <><circle cx="9" cy="14" r="5" /><circle cx="15" cy="14" r="5" /><path d="M10 5l2-2 2 2-2 2z" /></>,
  construcoes: <><path d="M3 21h18M5 21V11l7-6 7 6v10" /><path d="M2 12l10-8 10 8" /><path d="M10 21v-5h4v5" /></>,
  missoes: <><path d="M14.5 3.5l6 6-9.5 9.5-6-6z" /><path d="M5 13l-2 8 8-2" /><path d="M9 9l6 6" /></>,
  ryo: <><circle cx="12" cy="12" r="8" /><rect x="10" y="10" width="4" height="4" /></>,
  food: <><path d="M12 3c-4 3-7 8-7 12a7 7 0 0014 0c0-4-3-9-7-12z" /><path d="M9 15h6" /></>,
  wood: <><ellipse cx="7" cy="12" rx="3" ry="5" /><path d="M7 7h12a3 5 0 010 10H7" /><circle cx="7" cy="12" r="1" /></>,
  stone: <><path d="M4 17l3-8 6-4 6 5 1 7-5 3H8z" /><path d="M7 9l5 3 7-2M12 12v8" /></>,
  pop: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" /></>,
  crown: <><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" /></>,
  sound: <><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" /></>,
  mute: <><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16 9l5 6M21 9l-5 6" /></>,
  logout: <><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></>,
  heart: <><path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z" /></>,
  sabio: <><circle cx="12" cy="7" r="3" /><path d="M4 19c2-1 4-1.5 5-4l-1-3c2-2 6-2 8 0l-1 3c1 2.5 3 3 5 4M4 19h16" /></>,
  besta: <><path d="M5 4l3 4h8l3-4v9c0 4-3 7-7 7s-7-3-7-7z" /><path d="M9 12.5h.01M15 12.5h.01M10 16.5l2 1 2-1" /></>,
  sword: <><path d="M14.5 3.5H20v5.5L9 20l-5-5z" /><path d="M7 13l4 4" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>,
  scroll: <><path d="M6 4h11a3 3 0 010 6H6" /><path d="M6 4a3 3 0 000 6v8a2 2 0 002 2h10V10" /></>,
  baby: <><circle cx="12" cy="9" r="5" /><path d="M7 20c1-3 3-4 5-4s4 1 5 4M10 9h.01M14 9h.01" /></>,
  traveler: <><circle cx="12" cy="5" r="2.2" /><path d="M10 21l2-7 3 3v4M9 11l3-3 3 3 3 1M12 8v6" /></>,
  mapa: <><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></>,
  expedicao: <><path d="M4 20l5-12 4 7 3-4 4 9z" /><circle cx="17" cy="6" r="2" /></>,
  mercado: <><path d="M3 9l2-5h14l2 5" /><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0" /><path d="M5 12v8h14v-8" /><path d="M10 20v-5h4v5" /></>,
  diplomacia: <><path d="M7 11l3-3 3 2 4-4 4 4" /><path d="M3 12l4-1 5 5c1 1 2.5 1 3 0l5-5" /><path d="M9 14l2 2M11 12l3 3" /></>,
  guerra: <><path d="M4 4l9 9M20 4l-9 9" /><path d="M7 15l-3 3 2 2 3-3M17 15l3 3-2 2-3-3" /></>,
  lendario: <><path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z" /></>,
  ranking: <><path d="M8 21V11h8v10M3 21v-6h5M16 21v-8h5v8M2 21h20" /><path d="M12 3l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 9l-2.4 1.2.5-2.6L8.2 5.8l2.6-.4z" /></>,
  conselho: <><circle cx="12" cy="6" r="2.5" /><circle cx="5" cy="10" r="2" /><circle cx="19" cy="10" r="2" /><path d="M3 20c0-3 2-5 4-5M21 20c0-3-2-5-4-5M7 20c0-3.3 2.2-6 5-6s5 2.7 5 6" /></>,
  feed: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  mais: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></>,
  bag: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 016 0v2" /></>,
  alert: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  fest: <><path d="M12 3v3M5 8l2 2M19 8l-2 2M4 21l6-10 5 5z" /><path d="M14 4l1 2M20 13l-2 .5" /></>,
};
export function Icon({ name, size = 18, className = "" }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`inline-block shrink-0 ${className}`} aria-hidden>
      {P[name]}
    </svg>
  );
}
