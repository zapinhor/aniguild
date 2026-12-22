"use client";
// Montar a aparência do Kage, em Meu Kage.
import { useState } from "react";
import { useGame } from "./Game";
import { KageFace } from "./KageFace";
import { Modal } from "./ui";
import { LAND } from "./VillageScene";
import type { KageLook, Resident } from "@/lib/kv";

const PELE: Record<string, [string, string]> = { clara: ["Clara", "#f6d3b0"], dourada: ["Dourada", "#e9b98e"], morena: ["Morena", "#c98d62"], castanha: ["Castanha", "#94603f"], escura: ["Escura", "#6f4630"] };
const CABELO: Record<string, [string, string]> = { nanquim: ["Preto", "#2a2236"], castanho: ["Castanho", "#6a3f28"], cobre: ["Cobre", "#b5532c"], prata: ["Prata", "#d8dde4"], azul: ["Azul", "#3d5fa0"], musgo: ["Verde", "#3f6a4a"] };
const IRIS: Record<string, [string, string]> = { castanho: ["Castanhos", "#7a4a2a"], ambar: ["Âmbar", "#d98a1e"], azul: ["Azuis", "#2f8fc8"], verde: ["Verdes", "#4f8a4a"], violeta: ["Violeta", "#8a5ac0"] };
const CHAPEU: Record<string, [string, string]> = { vermelho: ["Vermelho", "#c0262b"], azul: ["Azul", "#2b5f9c"], verde: ["Verde", "#4b7a35"], ocre: ["Ocre", "#c98a22"], turquesa: ["Turquesa", "#1f8a80"], sem: ["Sem chapéu", ""] };
const CORTE = { curto: "Curto", espetado: "Espetado", longo: "Longo", rabo: "Rabo de cavalo", chanel: "Chanel", cacheado: "Cacheado" };
const OLHAR = { firme: "Firme", calmo: "Calmo", vivo: "Vivo" }, BOCA = { serio: "Séria", "meio-sorriso": "Meio sorriso", sorriso: "Sorriso", grito: "Grito" };
const ROUPA: Record<string, [string, string[]]> = { manto: ["Manto", ["#b3262b", "#2f5f8c", "#4a6a3a", "#3a3348"]], armadura: ["Armadura", ["#b3262b", "#2f4a44", "#3a2f4c", "#6a4a2a"]], quimono: ["Quimono", ["#8c4a5a", "#33607c", "#e0a33c", "#3a3348"]] };
const DO_PAIS: Record<string, [string, string]> = { fogo: ["vermelho", "manto-1"], agua: ["azul", "manto-2"], vento: ["verde", "manto-3"], terra: ["ocre", "manto-4"], raio: ["turquesa", "manto-4"] };
const um = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

export function KageEditor({ r, country, onClose }: { r: Resident; country: string; onClose: () => void }) {
  const { act } = useGame();
  const [chapeu, manto] = DO_PAIS[country] ?? DO_PAIS.fogo;
  const [l, setL] = useState<KageLook>(() => r.look ?? { pele: "clara", corte: r.sex === "F" ? "longo" : "curto", cabelo: "nanquim", roupa: manto, olhar: "firme", iris: "castanho", boca: "serio", chapeu });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof KageLook, v: string) => setL((o) => ({ ...o, [k]: v }));
  const save = async (v: KageLook | null) => { setBusy(true); const ok = await act("kv_kage_look", { p_look: v }, v ? "Aparência do Kage salva." : "O Kage voltou à aparência original."); setBusy(false); if (ok !== null || !v) onClose(); };
  const [tipo, cor] = l.roupa.split("-");
  const Cor = ({ k, o }: { k: "pele" | "cabelo" | "iris" | "chapeu"; o: Record<string, [string, string]> }) => <div className="flex flex-wrap gap-2">{Object.entries(o).map(([v, [n, c]]) =>
    <button key={v} type="button" title={n} aria-label={n} aria-pressed={l[k] === v} onClick={() => set(k, v)} className={`grid h-9 w-9 place-items-center rounded-full border-2 text-sm ${l[k] === v ? "border-orange-400 ring-2 ring-orange-500/50" : "border-stone-700 hover:border-stone-500"}`} style={{ background: c || "#1c1917" }}>{c ? "" : "✕"}</button>)}</div>;
  const Tipo = ({ k, o }: { k: "corte" | "olhar" | "boca"; o: Record<string, string> }) => <div className="flex flex-wrap gap-1.5">{Object.entries(o).map(([v, n]) => <button key={v} type="button" aria-pressed={l[k] === v} onClick={() => set(k, v)} className={`chip ${l[k] === v ? "chip-on" : ""}`}>{n}</button>)}</div>;
  const Linha = ({ t, children }: { t: string; children: React.ReactNode }) => <div><div className="mb-1.5 text-xs font-bold text-stone-400">{t}</div>{children}</div>;
  return (
    <Modal open wide onClose={onClose} title="Aparência do Kage">
      <div className="grid gap-4 sm:grid-cols-[240px_minmax(0,1fr)]">
        <div className="space-y-2 sm:sticky sm:top-0 sm:self-start">
          <div data-kage-previa className="mx-auto aspect-square w-44 overflow-hidden rounded-2xl border-2 sm:w-full" style={{ borderColor: (LAND[country] ?? LAND.fogo).accent }}><KageFace look={l} /></div>
          <button type="button" className="btn-ghost btn-sm w-full" onClick={() => setL({ pele: um(Object.keys(PELE)), corte: um(Object.keys(CORTE)), cabelo: um(Object.keys(CABELO)), roupa: `${um(Object.keys(ROUPA))}-${um([1, 2, 3, 4])}`, olhar: um(Object.keys(OLHAR)), iris: um(Object.keys(IRIS)), boca: um(Object.keys(BOCA)), chapeu: um(Object.keys(CHAPEU)) })}>Sortear</button>
        </div>
        <div className="space-y-3">
          {Linha({ t: "Pele", children: Cor({ k: "pele", o: PELE }) })}
          {Linha({ t: "Cabelo", children: <div className="space-y-2">{Tipo({ k: "corte", o: CORTE })}{Cor({ k: "cabelo", o: CABELO })}</div> })}
          {Linha({ t: "Olhos", children: <div className="space-y-2">{Tipo({ k: "olhar", o: OLHAR })}{Cor({ k: "iris", o: IRIS })}</div> })}
          {Linha({ t: "Boca", children: Tipo({ k: "boca", o: BOCA }) })}
          {Linha({ t: "Roupa", children: <div className="space-y-2"><div className="flex flex-wrap gap-1.5">{Object.entries(ROUPA).map(([v, [n]]) => <button key={v} type="button" aria-pressed={tipo === v} onClick={() => set("roupa", `${v}-${cor}`)} className={`chip ${tipo === v ? "chip-on" : ""}`}>{n}</button>)}</div>
            <div className="flex flex-wrap gap-2">{ROUPA[tipo][1].map((c, i) => <button key={c} type="button" aria-label={`Cor ${i + 1} da roupa`} aria-pressed={cor === String(i + 1)} onClick={() => set("roupa", `${tipo}-${i + 1}`)} className={`h-9 w-9 rounded-full border-2 ${cor === String(i + 1) ? "border-orange-400 ring-2 ring-orange-500/50" : "border-stone-700 hover:border-stone-500"}`} style={{ background: c }} />)}</div></div> })}
          {Linha({ t: "Chapéu de Kage", children: Cor({ k: "chapeu", o: CHAPEU }) })}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-stone-800 pt-3">
        {r.look && <button className="btn-ghost btn-sm mr-auto" disabled={busy} onClick={() => save(null)}>{r.image ? "Voltar para a foto do anime" : "Voltar ao desenho original"}</button>}
        <button className="btn-ghost btn-sm" onClick={onClose}>Cancelar</button><button className="btn btn-sm" disabled={busy} onClick={() => save(l)}>Salvar aparência</button>
      </div>
    </Modal>
  );
}
