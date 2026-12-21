"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useGame } from "./Game";
import { Found } from "./Found";
import { Res } from "./ui";
import { Icon } from "./Icon";
import { isMuted, onMuteChange, setMuted } from "@/lib/sfx";
import { COUNTRIES, KAGE_TITLES, happyColor } from "@/lib/kv";

const NAV = [
  { href: "/", label: "Vila", icon: "vila" },
  { href: "/moradores/", label: "Moradores", icon: "moradores" },
  { href: "/casamentos/", label: "Casamentos", icon: "casamentos" },
  { href: "/construcoes/", label: "Construções", icon: "construcoes" },
  { href: "/missoes/", label: "Missões", icon: "missoes" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { session, ready, state, fallen, loaded } = useGame();
  const path = usePathname();
  const router = useRouter();
  const [muted, setM] = useState(false);
  useEffect(() => { setM(isMuted()); return onMuteChange(() => setM(isMuted())); }, []);
  const onLogin = path?.startsWith("/login");

  useEffect(() => { if (ready && !session && !onLogin) router.replace("/login/"); }, [ready, session, onLogin, router]);

  if (onLogin) return <>{children}</>;
  if (!ready || !session || !loaded) return <div className="grid min-h-screen place-items-center text-stone-500">Carregando a vila…</div>;
  if (!state) return <Found fallen={fallen} />;

  const v = state.village;
  const torre = state.buildings.torre?.level ?? 1;
  const pop = state.residents.filter((r) => r.status === "morador").length;
  const cap = (state.buildings.casa?.level ?? 0) * (state.config.house_capacity ?? 10);
  const active = (href: string) => (href === "/" ? path === "/" : path?.startsWith(href.replace(/\/$/, "")));

  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-56">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col gap-1 border-r border-stone-800 bg-stone-950 p-3 md:flex">
        <Link href="/" className="mb-3 px-2 pt-2 text-xl font-black tracking-tight">Kage<span className="text-red-500">Village</span></Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${active(n.href) ? "bg-red-950/60 text-red-100" : "text-stone-400 hover:bg-stone-900"}`}>
            <Icon name={n.icon} />{n.label}
          </Link>
        ))}
        <div className="mt-auto space-y-1">
          <button onClick={() => setMuted(!muted)} className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name={muted ? "mute" : "sound"} className="mr-2" />{muted ? "Som desligado" : "Som ligado"}</button>
          <button onClick={() => supabase().auth.signOut()} className="w-full rounded-lg px-3 py-2 text-left text-sm text-stone-500 hover:bg-stone-900"><Icon name="logout" className="mr-2" />Sair</button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-stone-800 bg-stone-950/90 px-3 py-2 backdrop-blur md:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="min-w-0">
            <div className="truncate font-bold leading-tight">{v.name}</div>
            <div className="text-[11px] text-stone-500"><span style={{ color: COUNTRIES[v.country].color }}>●</span> {COUNTRIES[v.country].name} · {KAGE_TITLES[torre] ?? "Vila"}</div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Res k="ryo" v={v.ryo} /><Res k="food" v={v.food} /><Res k="wood" v={v.wood} /><Res k="stone" v={v.stone} />
            <span title="População / capacidade das casas" className={`flex items-center gap-1 ${pop > cap ? "text-red-400" : "text-stone-300"}`}><Icon name="pop" size={15} />{pop}/{cap}</span>
            <span title="Aprovação do Kage" className="flex items-center gap-1 font-semibold" style={{ color: happyColor(v.approval) }}><Icon name="crown" size={15} />{Math.round(v.approval)}%</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-3 md:p-6">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-800 bg-stone-950/95 backdrop-blur md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${active(n.href) ? "text-red-400" : "text-stone-500"}`}>
            <Icon name={n.icon} size={20} />{n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
