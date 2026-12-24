"use client";
// Moradores favoritos: o botão de coração e a faixa deles na tela da vila.
import dynamic from "next/dynamic";
import { useState } from "react";
import { useGame, useNow } from "./Game";
import { Avatar, Coracao } from "./ui";
import { Icon } from "./Icon";
import { favoritos, isFav } from "@/lib/fotos";
import { age, roleLabel, statusOf, trainOf, type Resident } from "@/lib/kv";

const Ficha = dynamic(() => import("./Ficha").then((m) => m.Ficha), { ssr: false });

export function BotaoFav({ r, texto }: { r: Resident; texto?: boolean }) {
  const { act } = useGame(), on = isFav(r), [busy, setBusy] = useState(false);
  const vai = async () => { setBusy(true); await act("kv_fav_set", { p_id: r.id, p_on: !on }, on ? `${r.name} saiu dos favoritos.` : `${r.name} entrou nos favoritos.`); setBusy(false); };
  const nome = on ? `Tirar ${r.name} dos favoritos` : `Favoritar ${r.name}`;
  return texto ? <button data-favoritar aria-pressed={on} disabled={busy} onClick={vai} className={`btn-ghost btn-sm ${on ? "!border-rose-500/70 !text-rose-200" : ""}`}>{on ? <Coracao size={16} /> : <Icon name="heart" size={16} />}{on ? "Favorito" : "Favoritar"}</button>
    : <button data-favoritar aria-pressed={on} aria-label={nome} title={nome} disabled={busy} onClick={vai} className={`grid h-9 w-8 shrink-0 place-items-center rounded-lg hover:bg-stone-800 ${on ? "" : "text-stone-600 hover:text-rose-300"}`}>{on ? <Coracao size={18} /> : <Icon name="heart" size={18} />}</button>;
}

export function FaixaFavoritos() {
  const { state } = useGame(), now = useNow(), s = state!, favs = favoritos(s), [ver, setVer] = useState<number | null>(null);
  if (!favs.size) return null;
  const l = s.residents.filter((r) => favs.has(r.id)).sort((a, b) => Number(b.is_kage) - Number(a.is_kage) || b.power - a.power);
  return (
    <section className="panel" data-favoritos>
      <h2 className="mb-2 flex items-center gap-2 font-bold"><Coracao size={18} />Favoritos <span className="text-xs font-normal text-stone-500">{l.length}</span></h2>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 pt-1.5 [scrollbar-width:thin]">
        {l.map((r) => { const st = statusOf(r, now), t = trainOf(s, r); return (
          <button key={r.id} onClick={() => setVer(r.id)} className="flex w-[92px] shrink-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-center leading-tight hover:bg-stone-800/70" title={`${r.name}, ${Math.floor(age(r))} anos`}>
            <Avatar r={r} clan={s.clans.find((c) => c.id === r.clan_id)} size={54} />
            <b className="mt-1 w-full truncate text-xs">{r.name}</b>
            <span className={`w-full truncate text-[11px] ${st ? "text-amber-300" : "text-stone-400"}`}>{st || roleLabel(r)}</span>
            <span className="text-[11px] tabular-nums text-stone-500">{t ? `treino ${Math.floor(t.form)}%` : `poder ${r.power}`}</span>
          </button>); })}
      </div>
      {ver !== null && <Ficha id={ver} onClose={() => setVer(null)} onOpen={setVer} />}
    </section>
  );
}
