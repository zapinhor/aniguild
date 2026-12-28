"use client";
// Editor do logo e da cor da vila.
import { NomeVila } from "@/components/Selo";
import { useState } from "react";
import { shrink } from "./Crest";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { VBuilt, VCOLORS, VFRAMES, VKANJI, VPATTERNS, VPRESETS, VSHAPES, VillageCrest, autoCrest, flagColor } from "./VillageCrest";
import type { VCrest, Village } from "@/lib/kv";

const FUNDO: Record<string, string> = { liso: "Liso", metade: "Metade", faixa: "Faixa", diagonal: "Diagonal", listras: "Listras", raios: "Raios", ondas: "Ondas", xadrez: "Xadrez", anel: "Anel", centro: "Centro", escamas: "Escamas", petalas: "Pétalas" };
const pick = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const hsl = (h: number, s: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12, a = (s * Math.min(l, 1 - l)); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };

export function VillageCrestEditor({ v }: { v: Village }) {
  const { act, toast } = useGame();
  const [cr, setCr] = useState<VCrest>(v.crest ?? autoCrest(v)), [color, setColor] = useState(flagColor(v)), [logo, setLogo] = useState<string | null>(null);
  const [tab, setTab] = useState<"presets" | "desenho" | "kanji" | "letras">("presets"), [dirty, setDirty] = useState(false), [touched, setTouched] = useState(false), [busy, setBusy] = useState(false);
  const foto = logo ?? (v.art_at && !touched ? "atual" : "");
  const mark = (x: Partial<VCrest>) => { setCr((c) => ({ ...c, ...x })); setDirty(true); setTouched(true); if (logo) setLogo(null); };
  const sorteia = () => { const h = Math.random() * 360, g = (h + pick([30, 150, 180, 210])) % 360; mark({ s: pick(VSHAPES), t: undefined, f: pick(VFRAMES), p: pick(VPATTERNS), a: hsl(h, 0.6, 0.18), d: hsl(h, 0.55, 0.28), b: hsl(g, 0.85, 0.6), c: hsl(g, 0.9, 0.88), z: 1 }); setColor(hsl(g, 0.8, 0.56)); };
  const envia = async (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { setLogo(await shrink(f, 192, 192, 45000, false)); setDirty(true); } catch (x) { toast((x as Error).message || "Não consegui abrir essa imagem.", "err"); } };
  const save = async () => {
    setBusy(true);
    // montar um logo novo tira a imagem enviada antes
    const r = await act("kv_village_crest_set", { p_crest: touched ? cr : null, p_color: color, p_logo: logo ?? (touched && v.art_at ? "" : null) }, "Logo e cor da vila salvos.");
    setBusy(false); if (r !== null) { setDirty(false); setTouched(false); setLogo(null); }
  };
  // funções comuns, não componentes: componente criado aqui dentro nasce de novo a cada mudança, e o navegador fecha o seletor de cor aberto
  const previa = ({ size }: { size: number }) => foto === "atual" ? <VillageCrest flag={v} size={size} /> : foto ? <img src={foto} alt="" style={{ width: size, height: size }} className="object-contain" /> : <svg viewBox="0 0 100 100" width={size} height={size} aria-label="Prévia do logo"><VBuilt c={cr} /></svg>;
  const seletor = ({ k, l }: { k: "a" | "b" | "c" | "d"; l: string }) => <label className="flex items-center gap-1.5 text-xs text-stone-400"><input type="color" aria-label={l} value={cr[k]} onChange={(e) => mark({ [k]: e.target.value })} className="h-8 w-9 cursor-pointer rounded border border-stone-700 bg-transparent" />{l}</label>;
  const cel = (on: boolean) => `rounded-lg border p-1 ${on ? "border-orange-400 bg-orange-950/60" : "border-stone-800 hover:border-stone-500"}`;
  return (
    <section id="logo" data-logo-vila className="panel mb-4 scroll-mt-28 space-y-4">
      <div><h2 className="flex items-center gap-2 font-bold"><Icon name="shield" size={16} className="text-orange-300" />Logo e cor da vila</h2>
        <p className="text-xs text-stone-500">Todos veem sua marca no Exame Chunin, nas missões do Ao vivo, no mapa e no ranking.</p></div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-32 w-32 shrink-0 place-items-center rounded-2xl border-2 bg-stone-950" style={{ borderColor: color, boxShadow: `0 0 26px ${color}44` }}>{previa({ size: 104 })}</div>
        <div className="min-w-0 flex-1 basis-56 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Como aparece no jogo</div>
          <div className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/70 p-2 text-sm"><span className="h-9 w-9 shrink-0 rounded-full bg-stone-800" style={{ boxShadow: `0 0 0 2px #0c0a09, 0 0 0 4px ${color}` }} /><div className="min-w-0"><b className="block truncate">Seu ninja</b><span className="flex items-center gap-1 text-xs" style={{ color }}>{previa({ size: 15 })}<NomeVila name={v.name} cos={v.cos} /></span></div></div>
          <div className="flex flex-wrap gap-2"><button type="button" className="btn-ghost btn-sm" onClick={sorteia}>Sortear uma ideia</button><label className="btn-ghost btn-sm cursor-pointer">Enviar imagem<input type="file" accept="image/*" className="hidden" onChange={envia} /></label></div>
        </div>
      </div>
      <div><div className="mb-1.5 text-xs font-semibold text-stone-300">Cor de destaque</div>
        <div className="flex flex-wrap items-center gap-1.5">{VCOLORS.map((c) => <button key={c} type="button" aria-label={`Cor ${c}`} aria-pressed={color === c} onClick={() => { setColor(c); setDirty(true); }} className={`h-8 w-8 rounded-full border-2 ${color === c ? "border-white" : "border-transparent"}`} style={{ background: c }} />)}
          <label className="flex items-center gap-1.5 text-xs text-stone-400"><input type="color" aria-label="Outra cor de destaque" value={color} onChange={(e) => { setColor(e.target.value); setDirty(true); }} className="h-8 w-9 cursor-pointer rounded border border-stone-700 bg-transparent" />outra</label></div></div>
      <div>
        <div className="mb-2 flex flex-wrap gap-1.5">{([["presets", "Prontos"], ["desenho", "Desenhos"], ["kanji", "Kanji"], ["letras", "Letras"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`chip ${tab === k ? "chip-on" : ""}`}>{l}</button>)}</div>
        {tab === "letras" ? <label className="block text-xs text-stone-400">Até 3 letras ou números<input value={cr.t ?? ""} maxLength={3} onChange={(e) => mark({ t: e.target.value.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase() || undefined })} className="input mt-1 max-w-40 text-lg font-black" /></label>
          : <div className="grid max-h-52 grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5 overflow-y-auto rounded-xl border border-stone-800 p-2">
            {tab === "presets" && VPRESETS.map(([n, c]) => <button key={n} type="button" title={n} aria-label={n} onClick={() => mark({ ...c, t: undefined })} className={`grid place-items-center ${cel(cr.s === c.s && cr.f === c.f && cr.a === c.a && !cr.t)}`}><svg viewBox="0 0 100 100" width={42} height={42}><VBuilt c={c} /></svg></button>)}
            {(tab === "desenho" ? VSHAPES : tab === "kanji" ? VKANJI.map((_, i) => `k${i}`) : []).map((x) => <button key={x} type="button" aria-label={tab === "kanji" ? VKANJI[+x.slice(1)] : x} onClick={() => mark({ s: x, t: undefined })} className={`grid place-items-center ${cel(cr.s === x && !cr.t)}`}><svg viewBox="0 0 100 100" width={38} height={38}><VBuilt c={{ ...cr, s: x, t: undefined, z: 1 }} /></svg></button>)}
          </div>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><div className="mb-1.5 text-xs font-semibold text-stone-300">Moldura</div><div className="flex flex-wrap gap-1">{VFRAMES.map((f) => <button key={f} type="button" aria-label={`Moldura ${f}`} onClick={() => mark({ f })} className={cel(cr.f === f)}><svg viewBox="0 0 100 100" width={30} height={30}><VBuilt c={{ ...cr, f }} /></svg></button>)}</div></div>
        <div><div className="mb-1.5 text-xs font-semibold text-stone-300">Fundo</div><div className="flex flex-wrap gap-1">{VPATTERNS.map((x) => <button key={x} type="button" title={FUNDO[x]} aria-label={`Fundo ${FUNDO[x]}`} onClick={() => mark({ p: x })} className={cel((cr.p ?? "liso") === x)}><svg viewBox="0 0 100 100" width={30} height={30}><VBuilt c={{ ...cr, p: x }} /></svg></button>)}</div></div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{seletor({ k: "a", l: "Fundo" })}{seletor({ k: "d", l: "Detalhe do fundo" })}{seletor({ k: "c", l: "Desenho" })}{seletor({ k: "b", l: "Borda" })}
        <label className="flex min-w-40 flex-1 items-center gap-2 text-xs text-stone-400">Tamanho<input type="range" min={0.6} max={1.3} step={0.05} value={cr.z ?? 1} onChange={(e) => mark({ z: +e.target.value })} className="flex-1 accent-orange-500" /></label></div>
      <button className="btn w-full" disabled={!dirty || busy} onClick={save}>{busy ? "Salvando…" : dirty ? "Salvar logo e cor" : "Salvo"}</button>
      <p className="text-[11px] text-stone-500">Todos os jogadores veem o que você enviar. Use só imagens que possam aparecer para qualquer pessoa.</p>
    </section>
  );
}
