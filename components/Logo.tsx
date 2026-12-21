// Marca do KageVillage: chapéu de Kage minimalista (copa vermelha, losango e véu) + nome.
export function KageHat({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden="true">
      <path d="M27,63 L93,63 L97,104 Q60,111 23,104 Z" fill="#e7e5e4" />
      <path d="M45,65 L43,106 M60,65 L60,108 M75,65 L77,106" stroke="#a8a29e" strokeWidth="1.6" fill="none" />
      <path d="M8,64 L60,20 L112,64 Q60,55 8,64 Z" fill="#fafaf9" />
      <path d="M35,41.2 L60,20 L85,41.2 Q60,36.5 35,41.2 Z" fill="#dc2626" />
      <path d="M60,43 L67.5,50.5 L60,58 L52.5,50.5 Z" fill="#dc2626" />
    </svg>
  );
}

export function Logo({ size = 28, text = "text-xl" }: { size?: number; text?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-black tracking-tight ${text}`}>
      <KageHat size={size} />
      <span>Kage<span className="text-red-500">Village</span></span>
    </span>
  );
}
