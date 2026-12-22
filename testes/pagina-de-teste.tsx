"use client";
// Página só para conferir a luta: copie para app/luta-teste/page.tsx, rode `npm run dev`, abra /luta-teste/ e APAGUE antes do commit.
// /luta-teste/            lutas rodando (1x1, 3x3, fera, passeio)      /luta-teste/?folha=1x1  ou  ?folha=3x3   cada família de golpe quadro a quadro
import { useEffect, useMemo, useRef, useState } from "react";
import type { Fighter, Hit } from "@/components/Fight";
import { LutaAnimada } from "@/components/luta/LutaAnimada";
import { atualiza, nova, placar } from "@/lib/luta/agenda";
import { carregaArte, type Lugar } from "@/lib/luta/arte";
import { desenha } from "@/lib/luta/cena";
import { elenco } from "@/lib/luta/elenco";
import { GOLPES, gente, rounds } from "./simula";

const semClan = () => null;
function Viva({ titulo, a, b, h, secs, place, win, fera, consulta = 0 }: { titulo: string; a: Fighter[]; b: Fighter[]; h: Hit[]; secs: number; place: Lugar; win: 1 | 2; fera?: string; consulta?: number }) {
  const [de, setDe] = useState(0), [agora, setAgora] = useState(0);
  useEffect(() => { setDe(Date.now()); setAgora(Date.now()); const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const t = (agora - de) / 1000, lido = consulta ? Math.floor(t / consulta) * consulta : 999, lista = useMemo(() => (consulta ? h.filter((x) => x[0] <= lido) : h), [h, lido, consulta]);
  return <section data-luta={titulo} className="w-full max-w-3xl"><h2 className="mb-1 text-sm font-bold">{titulo} · {t.toFixed(0)} s <button className="btn-ghost btn-sm ml-2" onClick={() => { setDe(Date.now()); setAgora(Date.now()); }}>De novo</button></h2>
    <LutaAnimada a={a} b={b} h={lista} t={t} win={t >= secs && lido >= secs ? win : null} end={secs} clanOf={semClan} place={place} beast={fera} onPick={(f) => { document.title = f.name; }} /></section>;
}
function Folha({ tres }: { tres: boolean }) {
  const ref = useRef<HTMLDivElement>(null), us = [0.3, 0.62, 0.92, 1.06, 1.3, 1.6];
  useEffect(() => { (async () => {
    const lugar: Lugar = tres ? "mata" : "arena", a = gente(tres ? 3 : 1, 2), b = gente(tres ? 3 : 1, 11), corpos = elenco([...a, ...b]), arte = await carregaArte(lugar, corpos);
    [...Object.entries(GOLPES), ["fera", ["Garras ferozes"]] as const].forEach(([fx, nomes], j) => us.forEach((u, i) => {
      const el = ref.current!.children[j * us.length + i] as HTMLCanvasElement, c = el.getContext("2d")!, fera = fx === "fera", s = fera || j % 2 ? 2 : 1, h: Hit[] = [[tres ? 3 + (j % 3) : 4, s as 1 | 2, 14 + j * 2, 80, 80, nomes[0]]], T = h[0][0] + (u < 1 ? u : u + 0.08) * (1.9 / 1.98), ag = atualiza(atualiza(nova(), h, 0, null, 30), h, T, null, 30);
      c.setTransform(el.width / 1600, 0, 0, el.width / 1600, 0, 0); desenha(c, { arte, lugar, a, b: fera ? [] : b, corpos, fera, passeio: false, agenda: ag, placar: placar(ag, T, null), T, relogio: T, calmo: false });
    }));
    document.body.dataset.pronto = "1";
  })(); }, []); // eslint-disable-line
  return <div ref={ref} className="grid grid-cols-6 gap-0.5 bg-black">{Array.from({ length: 15 * us.length }, (_, i) => <canvas key={i} width={420} height={220} className="w-full" />)}</div>;
}
export default function Teste() {
  const [folha, setFolha] = useState<string | null | undefined>(undefined);
  useEffect(() => setFolha(new URLSearchParams(location.search).get("folha")), []);
  if (folha === undefined) return null;
  if (folha) return <Folha tres={folha === "3x3"} />;
  const h3 = rounds(false, 0.6, 40, 11).map((x, i, t): Hit => [x[0] + 0.3, x[1], x[2], Math.max(14, x[3]), Math.max(14, x[4]), t[i][5]]);
  return <main className="flex flex-wrap gap-4 p-3">
    <Viva titulo="1x1 replay" a={gente(1, 2)} b={gente(1, 11)} h={rounds(true, 0.7, 22, 5)} secs={22} place="arena" win={1} />
    <Viva titulo="1x1 ao vivo" a={gente(1, 3, 24)} b={gente(1, 8, 30)} h={rounds(false, 0.4, 30, 8)} secs={30} place="patio" win={2} consulta={3} />
    <Viva titulo="3x3" a={gente(3, 2)} b={gente(3, 11)} h={h3} secs={40} place="mata" win={2} />
    <Viva titulo="fera" a={gente(3, 4, 12)} b={[]} h={rounds(true, 0.5, 30, 4, ["Garras ferozes", "Bola de Fogo", "Chute giratório"]).map((x): Hit => [x[0], x[1], x[2], Math.max(14, x[3]), Math.max(14, x[4]), x[1] === 2 ? "Garras ferozes" : x[5]])} secs={30} place="mata" win={1} fera="Feras gigantes" />
    <section className="w-full max-w-3xl" data-luta="passeio"><LutaAnimada a={gente(3, 5, 12)} b={[]} h={[]} t={0} win={null} end={99} clanOf={semClan} place="mata" quiet="Ren pula de galho em galho, sem fazer barulho." /></section>
  </main>;
}
