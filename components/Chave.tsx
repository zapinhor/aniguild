/** Botão de ligar e desligar com o texto ao lado. */
export function Chave({ on, onChange, label, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={`relative h-6 w-10 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-emerald-600" : "bg-stone-700"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} /></button>
      <span className="min-w-0 leading-tight"><b className="text-sm">{label}</b>{hint && <span className="block text-[11px] text-stone-500">{hint}</span>}</span>
    </label>
  );
}
