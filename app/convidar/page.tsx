"use client";
import Link from "next/link";
import { LOC, T } from "@/lib/idioma";
import { useEffect, useState } from "react";
import { useGame } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { sfx } from "@/lib/sfx";

type Inv = { code: string; invited: { village: string | null; username: string; at: string }[] };

export default function Convidar() {
  const { toast, state } = useGame(), dobro = !!state?.apoio?.on;
  const { data } = useRpc<Inv>("kv_my_invite");
  const [link, setLink] = useState("");
  useEffect(() => {
    if (data) setLink(`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/login/?convite=${data.code}`);
  }, [data]);

  async function copy(t: string, what: string) {
    try { await navigator.clipboard.writeText(t); sfx.ok(); toast(`${what} copiado!`, "ok"); } catch { toast("Não deu para copiar. Selecione e copie à mão.", "err"); }
  }
  async function share() {
    if (navigator.share) { try { await navigator.share({ title: "KageVillage", text: T(`Funda sua vila ninja comigo no KageVillage! Use meu código ${data?.code}.`), url: link }); } catch { /* cancelou */ } }
    else copy(link, "Link");
  }

  return (
    <div className="max-w-3xl">
      <h1 className="h1">Convidar amigos</h1>
      <p className="sub">Quando alguém funda a primeira vila com o seu código, vocês dois ganham.</p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel flex flex-col items-center gap-3 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400">Seu código</div>
          <div className="rounded-2xl border-2 border-dashed border-orange-600/70 bg-orange-950/30 px-6 py-3 font-mono text-4xl font-black tracking-[0.3em] text-orange-200">{data?.code ?? "······"}</div>
          <div className="flex w-full flex-wrap justify-center gap-2">
            <button className="btn" disabled={!data} onClick={share}><Icon name="convidar" />Compartilhar link</button>
            <button className="btn-ghost" disabled={!data} onClick={() => copy(data!.code, "Código")}>Copiar código</button>
          </div>
          {link && <input readOnly value={link} onFocus={(e) => e.target.select()} className="input text-center text-xs text-stone-400" />}
        </div>

        <div className="panel space-y-3 text-sm">
          <h2 className="font-bold">Recompensas</h2>
          <div className="rounded-xl bg-stone-950 p-3">
            <div className="mb-1 font-semibold text-orange-300">Você ganha, por amigo</div>
            <ul className="space-y-1 text-stone-300">
              <li>{dobro ? "3.000 ryō e 600 de comida, madeira e pedra" : "1.500 ryō e 300 de comida, madeira e pedra"}</li>
              <li>{dobro ? "4 Pergaminhos de convocação" : "2 Pergaminhos de convocação"}</li>
              <li><b className="text-amber-300">Um personagem conhecido do anime</b> vem morar na sua vila (não lendário)</li>
            </ul>
            {state?.apoio && <p className="mt-1.5 text-xs text-amber-200">{dobro ? "Você apoia o jogo: ryō, recursos e pergaminhos já estão em dobro." : <><Link href="/apoie/" className="underline">Apoiadores do jogo</Link> ganham o dobro de ryō, recursos e pergaminhos.</>}</p>}
          </div>
          <div className="rounded-xl bg-stone-950 p-3">
            <div className="mb-1 font-semibold text-emerald-300">Seu amigo ganha</div>
            <p className="text-stone-300">2 Pergaminhos de convocação e 500 ryō para começar.</p>
          </div>
          <p className="text-xs text-stone-500">Vale para a primeira vila de cada conta nova, até 30 amigos. Você precisa ter uma vila ativa para receber.</p>
        </div>
      </div>

      <div className="panel mt-4">
        <h2 className="mb-2 font-bold">Amigos que entraram ({data?.invited.length ?? 0})</h2>
        {!data?.invited.length ? <p className="text-sm text-stone-500">Ninguém ainda. Mande o link para quem gosta de Naruto.</p> : (
          <ul className="divide-y divide-stone-800 text-sm">
            {data.invited.map((f, i) => (
              <li key={i} className="flex items-center gap-3 py-2"><Icon name="vila" className="text-orange-400" /><b>{f.username}</b><span className="text-stone-400">{f.village ?? "—"}</span><span className="ml-auto text-xs text-stone-500">{new Date(f.at).toLocaleDateString(LOC)}</span></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
