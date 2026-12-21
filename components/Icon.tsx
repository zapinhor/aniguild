// Ícones do AniGuild (desenhados no canvas "AniGuild — ícones e abertura de pacotes").
// Grade de 24 px, traço de 1,75 px; a cor vem de currentColor.
export const ICON_PATHS = {
  inicio: "M3 5.5c6 1.4 12 1.4 18 0 M4.5 9h15 M6.5 6.4V21 M17.5 6.4V21 M12 6.8V9",
  invocar: "M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  colecao: "M9 3.5h9a2 2 0 0 1 2 2v11 M4 8.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M10 11l1.2 2.3 2.3.4-1.7 1.6.4 2.3-2.2-1.2-2.2 1.2.4-2.3-1.7-1.6 2.3-.4z",
  time: "M4 4h3l9 9 M4 4v3l9 9 M12 18l6-6 M17 17l3.5 3.5 M20 4h-3l-9 9 M20 4v3l-9 9 M6 12l6 6 M7 17l-3.5 3.5",
  arcos: "M9 4.5L3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2z M9 4.5v13 M15 6.5v13",
  amigos: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5 M15.5 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.8c1.8.8 3 2.6 3.5 5.2",
  guilda: "M5.5 3.5h13v13l-6.5 4-6.5-4z M12 7.5l1.3 2.7 2.7.4-2 1.9.5 2.7-2.5-1.3-2.5 1.3.5-2.7-2-1.9 2.7-.4z",
  ranking: "M7.5 4h9v5a4.5 4.5 0 0 1-9 0z M7.5 6H4.5a3 3 0 0 0 3.2 4 M16.5 6h3a3 3 0 0 1-3.2 4 M12 13.5V18 M8 20.5h8",
  moeda: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 9.5v5",
  poder: "M13.5 2.5L5 13.5h6.5l-1 8 8.5-11h-6.5z",
  fragmento: "M12 2.5l6.5 7-6.5 12-6.5-12z M5.5 9.5h13 M9.5 9.5L12 2.5l2.5 7L12 21.5z",
  tempo: "M12 21a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z M12 8.5v4.5l3 2 M10 2.5h4",
  vida: "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z",
  chefe: "M5 3.5l3.5 4h7l3.5-4v8a7 7 0 0 1-14 0z M9 12.5l1.5 1 M15 12.5l-1.5 1 M10 17h4",
  medalha: "M8 2.5l2.5 6 M16 2.5l-2.5 6 M12 21.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 13v4.5",
  feed: "M4.5 11a8.5 8.5 0 0 1 8.5 8.5 M4.5 4.5a15 15 0 0 1 15 15 M5.5 19.5h.01",
  pacote: "M6 3.5h12l1 2.5-1 15H6L5 6z M5 6h14 M12 9.5l2.5 2.5-2.5 3.5-2.5-3.5z",
  sinergia: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  subir: "M7 12.5l5-5 5 5 M7 18.5l5-5 5 5",
  vitrine: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z",
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4",
  adicionar: "M12 5v14 M5 12h14",
  sair: "M9.5 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3.5 M15 16l4-4-4-4 M19 12H9.5",
  coroa: "M3.5 8l4.5 4 4-6.5 4 6.5 4.5-4-2 11h-13z",
  forca: "M7.5 11V7.5a1.5 1.5 0 0 1 3 0V10 M10.5 10V6a1.5 1.5 0 0 1 3 0v4 M13.5 10V7a1.5 1.5 0 0 1 3 0v3.5 M16.5 10.5a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 5.5 14v-1.5A1.5 1.5 0 0 1 7 11h3a1.5 1.5 0 0 1 0 3H8.5",
  magia: "M12 21.5c-3.9 0-6.5-2.6-6.5-6 0-3.6 2.6-5.6 3.5-8.7 1.5 1.4 2.1 3 2.1 4.5 1.1-1 2-3.1 2-5.8 2.7 2 5.4 5.7 5.4 10 0 3.4-2.6 6-6.5 6z M12 21.5c-1.7 0-3-1.2-3-2.9 0-1.6 1.1-2.6 1.8-4 .7.7 1.1 1.4 1.2 2.2.6-.4 1.2-1.2 1.4-2.2 1.2 1 2.6 2.4 2.6 4 0 1.7-1.3 2.9-3 2.9z",
  intel: "M9.5 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 1.6 5 3 3 0 0 0 4.9 2V5.6A1.6 1.6 0 0 0 9.5 4z M14.5 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-1.6 5 3 3 0 0 1-4.9 2V5.6A1.6 1.6 0 0 1 14.5 4z M11 10H8.5 M13 13.5h2.5 M11 15.5H9",
  resist: "M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z M12 7.5v9.5 M8.5 11h7",
  // Fendas do Multiverso, trocas e avisos
  fenda: "M12 2.5l7.5 6-3 13h-9l-3-13z M4.5 8.5L12 11l7.5-2.5 M12 11v10.5 M9 6l3 5 3-5",
  nexo: "M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8 M18.4 5.6L5.6 18.4 M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  castelo: "M4 20V9l3-2 3 2V5l2-1.5L14 5v4l3-2 3 2v11z M10 20v-4h4v4",
  fantasma: "M12 3a7 7 0 0 0-7 7v10l2.3-1.6L9.6 20 12 18.4l2.4 1.6 2.3-1.6L19 20V10a7 7 0 0 0-7-7z M9.5 10.5h.01 M14.5 10.5h.01",
  cubo: "M12 3l7.5 4.3v9.4L12 21l-7.5-4.3V7.3z M12 12l7.5-4.7 M12 12v9 M12 12L4.5 7.3",
  troca: "M4 8h13l-3.5-3.5 M20 16H7l3.5 3.5",
  fundir: "M6 3.5v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-5 M12 14.5V21 M8.5 18l3.5 3 3.5-3 M6 3.5l2.5 2.5 M18 3.5L15.5 6",
  sino: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z M10 21h4",
  som: "M4 9.5h3.5L12 5.5v13l-4.5-4H4z M15.5 9a4 4 0 0 1 0 6 M18 6.5a7.5 7.5 0 0 1 0 11",
  mudo: "M4 9.5h3.5L12 5.5v13l-4.5-4H4z M16 9.5l5 5 M21 9.5l-5 5",
  vender: "M3.5 12.5l8-8h7v7l-8 8z M15 8.5h.01 M7 20.5l-3.5-3.5",
} as const;

export type IconName = keyof typeof ICON_PATHS;

type Props = { name: IconName; size?: number; className?: string; strokeWidth?: number; label?: string };

export function Icon({ name, size = 18, className, strokeWidth = 1.75, label }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={`inline-block shrink-0 ${className ?? ""}`}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/** Valor com ícone na frente (moedas, poder, fragmentos…), alinhado ao texto. */
export function Stat({ icon, children, className }: { icon: IconName; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 align-[-0.15em] ${className ?? ""}`}>
      <Icon name={icon} size={14} strokeWidth={2} className="h-[1em] w-[1em]" />
      {children}
    </span>
  );
}
