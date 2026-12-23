"use client";
// Ninjas em casa sem nada para fazer guardam a vila: ryō e experiência a cada hora, e ajuda na defesa.
import { fmt } from "@/lib/kv";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { Chave } from "./Chave";
import { useRpc } from "./useRpc";
import type { Guarda } from "./Protecao";

export function Patrulha() {
  const { state, act } = useGame(), { data: g, reload } = useRpc<Guarda>("kv_guard"), s = state!, c = s.config;
  if (!g || s.village.master) return null;
  const p = g.patrol, n = (x: number) => String(x).replace(".", ",");
  return (
    <section className="panel mb-4" data-patrulha>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Icon name="shield" size={24} className="text-sky-300" />
        <div className="min-w-0 flex-1 basis-60"><h2 className="font-bold">Patrulha da vila</h2>
          <p className="text-xs text-stone-400">{p.on ? p.n ? <><b className="text-stone-100">{p.n} ninja{p.n > 1 ? "s" : ""}</b> sem missão est{p.n > 1 ? "ão" : "á"} de guarda e rend{p.n > 1 ? "em" : "e"} <b className="text-amber-200">{fmt(p.day)} ryō por dia</b>. Quem sai em missão para de patrulhar e volta sozinho.</> : "Ninguém parado agora: todos estão em missão, descansando ou em outro trabalho." : "Desligada: os ninjas parados não rendem nada."}</p></div>
        <Chave on={p.on} label="Patrulha automática" onChange={(on) => act("kv_auto_set", { p_what: "patrulha", p_on: on }, on ? "Os ninjas parados saíram em patrulha." : "Patrulha desligada.").then(reload)} />
      </div>
      <p className="mt-2 text-[11px] text-stone-500">Por hora: genin {n(c.patrol_genin ?? 1.5)} ryō, chunin {n(c.patrol_chunin ?? 3)}, jounin {n(c.patrol_jounin ?? 5)}, e {c.patrol_xp ?? 2} de XP cada. Ninguém se machuca. Na defesa da vila, a patrulha soma {Math.round((c.patrol_def ?? 0.1) * 100)}% do poder dela.{p.total > 0 ? ` Já rendeu ${fmt(p.total)} ryō.` : ""}</p>
    </section>
  );
}
