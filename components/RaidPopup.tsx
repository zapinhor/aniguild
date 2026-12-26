"use client";
// Pop-up do primeiro raid: aparece uma vez quando ele está marcado e mais uma quando a sala de espera abre, se a vila ainda não entrou.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame, useNow } from "./Game";
import { Cena } from "./Cena";
import { Icon } from "./Icon";
import { Modal } from "./ui";
import { fotoChefe } from "@/lib/guerra";
import { hora } from "@/lib/exame";
import { until } from "@/lib/kv";

const visto = (k: string) => { try { return !!localStorage.getItem(k); } catch { return true; } }, marca = (k: string) => { try { localStorage.setItem(k, "1"); } catch { /* sem espaço: aparece de novo na próxima visita */ } };
export function RaidPopup() {
  const { state, volta, act } = useGame(), now = useNow(), path = usePathname() ?? "/", router = useRouter(), [fechado, setFechado] = useState(""), [pronto, setPronto] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPronto(true), 2500); return () => clearTimeout(t); }, []);
  const q = state?.raide; if (!pronto || !state || !q?.first || volta || path.startsWith("/raid")) return null;
  const at = new Date(q.at).getTime(), aberta = at - 3600000 <= now, k = `kv-raid-pop:${q.id}:${aberta ? "sala" : "marcado"}`, jounins = state.residents.some((x) => x.status === "morador" && x.role === "ninja" && x.rank >= 2 && !x.is_kage);
  if (new Date(q.end).getTime() < now || q.in || fechado === k || visto(k)) return null;
  const fecha = () => { marca(k); setFechado(k); }, vai = () => { fecha(); router.push("/raid/"); };
  return <Modal open onClose={fecha} title={q.on || at <= now ? "O primeiro raid está acontecendo agora!" : `O primeiro raid é ${hora(q.at, now)}!`}><div className="space-y-3" data-pop-raid>
    <Cena src={fotoChefe(q.c)} alt={q.boss}><div className="flex items-end justify-between gap-2"><b className="font-ninja text-2xl">{q.boss}</b><span className="text-right text-xs">{q.on || at <= now ? <>acaba em <b className="block text-base text-orange-300">{until(q.end, now)}</b></> : <>chega em <b className="block text-base text-orange-300">{until(q.at, now)}</b></>}</span></div></Cena>
    <ul className="space-y-1.5 text-sm text-stone-300"><li>Todas as vilas lutam juntas contra ele, ao vivo, por até 2 horas.</li><li>Mande até 15 ninjas, só jounin ou acima. Durante a luta, toque nos jutsus deles para bater mais forte.</li><li>Quanto mais dano a sua vila causar, melhores os prêmios.</li></ul>
    {!jounins ? <p className="text-sm text-amber-300">Sua vila ainda não tem jounins, mas dá para assistir ao vivo.</p> : null}
    {aberta || !jounins ? <button className="btn w-full" data-pop-ir onClick={vai}><Icon name="guerra" size={16} />{jounins ? "Montar meu time" : "Ver o raid"}</button>
      : <><p className="text-xs text-stone-400">{q.auto ? "Seu time já vai entrar sozinho. Se quiser escolher os ninjas, a sala de espera abre 1 hora antes." : "A sala de espera abre 1 hora antes. Se não for estar no jogo nessa hora, deixe seu time entrar sozinho."}</p>
        <div className="grid gap-2 sm:grid-cols-2">{!q.auto && <button className="btn" data-pop-auto onClick={async () => { fecha(); await act("kv_raid_auto", { p_stance: "firme" }, "Pronto! Seus jounins mais fortes vão entrar sozinhos em todo raid."); }}>Mandar meu time sozinho</button>}<button className={`${q.auto ? "btn sm:col-span-2" : "btn-ghost"}`} data-pop-ir onClick={vai}>Escolher os jutsus</button></div></>}
  </div></Modal>;
}
