"use client";
// Luta animada: recebe EXATAMENTE as mesmas props da FightScene (components/Fight.tsx) e mostra o que o servidor já decidiu.
// Se a arte não carregar ou o canvas falhar, a cena antiga aparece no lugar: a luta nunca some da tela.
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Eye, FightScene, type Fighter } from "@/components/Fight";
import { Avatar } from "@/components/ui";
import { FX_COLOR, fxOf } from "@/lib/jutsu";
import { atualiza, daVez, dentro, lanceEm, nova, placar } from "@/lib/luta/agenda";
import { carregaArte, type Arte } from "@/lib/luta/arte";
import { desenha } from "@/lib/luta/cena";
import { elenco } from "@/lib/luta/elenco";
import { L } from "@/lib/luta/pincel";

type Props = ComponentProps<typeof FightScene>;
type Tela = { vida: [number, number]; lance: number | null; golpe: string; quem: [number, number, number] | null };   // quem: [lado que bate, índice de quem bate, índice de quem apanha]
const VAZIA: Tela = { vida: [100, 100], lance: null, golpe: "", quem: null };

export function LutaAnimada(props: Props) {
  const { a, b, t, clanOf, place, onPick, beast, quiet } = props;
  const quadro = useRef<HTMLCanvasElement>(null), agora = useRef(props), relogio = useRef({ t, em: 0 });
  const [arte, setArte] = useState<{ chave: string; arte: Arte; corpos: string[] } | null>(null), [falhou, setFalhou] = useState(""), [demora, setDemora] = useState(false), [tela, setTela] = useState<Tela>(VAZIA);
  const chave = `${place}|${a.map((f) => f.id).join()}|${b.map((f) => f.id).join()}`, pronta = arte?.chave === chave;

  useLayoutEffect(() => { agora.current = props; });
  useLayoutEffect(() => { relogio.current = { t, em: performance.now() }; }, [t]);

  useEffect(() => {
    let vivo = true; setDemora(false);
    const corpos = elenco([...agora.current.a, ...agora.current.b]), espera = setTimeout(() => vivo && setDemora(true), 1500);
    carregaArte(place, corpos).then((x) => { if (vivo) setArte({ chave, arte: x, corpos }); }).catch((e) => { console.warn("Luta animada indisponível, usando a cena simples:", e); if (vivo) setFalhou(chave); }).finally(() => clearTimeout(espera));
    return () => { vivo = false; clearTimeout(espera); };
  }, [chave, place]);

  useEffect(() => {
    const el = quadro.current; if (!pronta || !el || !arte) return;
    const c = el.getContext("2d"); if (!c) { setFalhou(chave); return; }
    const calmo = matchMedia("(prefers-reduced-motion: reduce)");
    let agenda = nova(), id = 0, ultimo = -Infinity, antes = "", desenhado = 0;
    const mede = () => { const w = Math.min(L, Math.max(320, Math.round(el.clientWidth * Math.min(2, devicePixelRatio || 1)))); if (el.width !== w) { el.width = w; el.height = Math.round((w * 840) / L); desenhado = 0; } };
    const olho = new ResizeObserver(mede); olho.observe(el); mede();
    const passo = (ms: number) => {
      id = requestAnimationFrame(passo);
      const p = agora.current, r = relogio.current;
      let T = r.t + Math.min(2.5, Math.max(0, (ms - r.em) / 1000));      // a tela atualiza t 1 vez por segundo; aqui ele anda liso
      if (T < ultimo && ultimo - T < 1) T = ultimo;
      ultimo = T;
      try {
        agenda = atualiza(agenda, p.quiet ? [] : p.h, T, p.win, p.end);
        const l = lanceEm(agenda, T), v = placar(agenda, T, p.win), espera = l || p.quiet ? 0 : 80;   // parado, 12 quadros por segundo bastam
        if (ms - desenhado >= (calmo.matches ? 250 : espera)) {
          desenhado = ms; c.setTransform(el.width / L, 0, 0, el.width / L, 0, 0); c.globalAlpha = 1; c.imageSmoothingQuality = "high";
          desenha(c, { arte: arte.arte, lugar: p.place, a: p.a, b: p.b, corpos: arte.corpos, fera: !p.b.length && !!p.beast, passeio: !!p.quiet, agenda, placar: v, T, relogio: ms / 1000, calmo: calmo.matches });
        }
        const quem: Tela["quem"] = l && dentro(l, T) < 1.7 ? [l.hit[1] - 1, daVez(l.hit, (l.hit[1] === 1 ? p.a : p.b).length), daVez(l.hit, (l.hit[1] === 1 ? p.b : p.a).length)] : null, k = `${v.vida}|${l?.i}|${quem}`;
        if (k !== antes) { antes = k; setTela({ vida: v.vida, lance: l ? l.i : null, golpe: l?.hit[5] ?? "", quem }); }
      } catch (e) { cancelAnimationFrame(id); console.warn("Luta animada parou, usando a cena simples:", e); setFalhou(chave); }
    };
    id = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(id); olho.disconnect(); };
  }, [pronta, arte, chave]);

  if (falhou === chave || (!pronta && demora)) return <FightScene {...props} />;
  const cor = FX_COLOR[fxOf(tela.golpe)], olhos = tela.golpe && fxOf(tela.golpe) === "olho";
  const rosto = (f: Fighter, lado: 0 | 1, k: number) => {
    const bate = tela.quem?.[0] === lado && tela.quem[1] === k, sofre = tela.quem?.[0] === 1 - lado && tela.quem[2] === k;
    return <button key={f.id} type="button" aria-label={`Ver ${f.name}`} onClick={onPick ? () => onPick(f) : undefined} className={`rounded-full ring-2 transition ${bate ? "scale-110 ring-amber-300" : sofre ? "ring-red-500" : "ring-black/60"}`}>
      <Avatar r={{ id: f.id, name: f.name, sex: f.sex, image: f.image, is_kage: false, tier: f.tier, age: f.age ?? 16, kekkei: f.kekkei, role: "ninja", rank: f.rank ?? 0 }} clan={clanOf(f.clan_id)} size={a.length + b.length > 2 ? 28 : 38} country={f.country} /></button>;
  };
  return (
    <div className="relative aspect-[1600/840] w-full overflow-hidden rounded-xl border border-stone-700 bg-stone-900" style={{ containerType: "inline-size" }}>
      <canvas ref={quadro} role="img" aria-label={quiet ? "Equipe na mata" : `Luta: ${a.map((f) => f.name).join(", ")} contra ${b.length ? b.map((f) => f.name).join(", ") : beast ?? "ninguém"}`} className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${pronta ? "" : "opacity-0"}`} />
      {!pronta && <p className="kv-pulse absolute inset-0 grid place-items-center text-xs text-stone-400">Preparando a luta…</p>}
      {quiet ? <p key={quiet} className="kv-pop absolute inset-x-[6%] top-[7%] mx-auto w-fit rounded-lg bg-black/70 px-3 py-1.5 text-center text-xs text-stone-100 sm:text-sm">{quiet}</p>
        : <div className="absolute inset-x-[3%] top-[4%] flex items-start gap-4">{([0, 1] as const).map((i) => <div key={i} className={`min-w-0 flex-1 ${i ? "text-right" : ""}`}>
          <div className={`flex items-center gap-2 ${i ? "flex-row-reverse" : ""}`}><div className={`h-3 flex-1 overflow-hidden rounded-full border border-black/60 bg-stone-900/90 ${i ? "flex justify-end" : ""}`}><div className="h-full transition-all duration-300" style={{ width: `${tela.vida[i]}%`, background: tela.vida[i] > 50 ? "#4ade80" : tela.vida[i] > 22 ? "#facc15" : "#ef4444" }} /></div><b className="w-8 rounded bg-black/60 text-center text-[11px] tabular-nums text-white">{Math.round(tela.vida[i])}</b></div>
          <div className={`mt-1 flex gap-1.5 ${i ? "flex-row-reverse" : ""}`}>{(i ? b : a).map((f, k) => rosto(f, i, k))}{i === 1 && !b.length && beast && <span className="rounded bg-black/60 px-1.5 text-[11px] font-bold text-stone-200">{beast}</span>}</div></div>)}</div>}
      {tela.lance !== null && !quiet && <div key={tela.lance} className="kv-move pointer-events-none absolute inset-x-0 bottom-[3%] text-center"><span className="font-ninja inline-block border-y px-5 py-0.5 text-sm text-white sm:text-xl" style={{ background: `linear-gradient(90deg, transparent, ${cor}aa, #000c, ${cor}aa, transparent)`, borderColor: cor }}>{tela.golpe}!</span></div>}
      {tela.lance !== null && olhos && !quiet && <div key={`o${tela.lance}`} className="kv-move pointer-events-none absolute inset-x-0 top-[24%]"><Eye move={tela.golpe} className="mx-auto w-[clamp(70px,16cqw,130px)]" /></div>}
    </div>
  );
}
