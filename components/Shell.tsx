"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useGame } from "./GameProvider";
import { fmt } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { Icon, Stat, type IconName } from "./Icon";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Início", icon: "inicio" },
  { href: "/invocar", label: "Invocar", icon: "invocar" },
  { href: "/colecao", label: "Coleção", icon: "colecao" },
  { href: "/time", label: "Time", icon: "time" },
  { href: "/arcos", label: "Arcos", icon: "arcos" },
  { href: "/amigos", label: "Amigos", icon: "amigos" },
  { href: "/guilda", label: "Guilda", icon: "guilda" },
  { href: "/ranking", label: "Ranking", icon: "ranking" },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { state, session } = useGame();
  if (path === "/login" || !session) return <>{children}</>;

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl">
      <aside className="sticky top-0 hidden h-screen w-52 shrink-0 flex-col gap-1 border-r border-zinc-800 p-4 md:flex">
        <Link href="/" className="mb-4 text-xl font-black tracking-tight">
          Ani<span className="text-fuchsia-400">Guild</span>
        </Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${path === n.href ? "bg-fuchsia-600/30 text-white" : "text-zinc-400 hover:bg-zinc-800"}`}>
            <Icon name={n.icon} />{n.label}
          </Link>
        ))}
        <button onClick={() => supabase().auth.signOut()} className="mt-auto flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-500 hover:bg-zinc-800">
          <Icon name="sair" />Sair
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-zinc-800 bg-zinc-950/90 px-4 py-3 backdrop-blur">
          <span className="font-black md:hidden">Ani<span className="text-fuchsia-400">Guild</span></span>
          <span className="ml-auto text-sm text-zinc-400">{state?.username}</span>
          <Stat icon="moeda" className="rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold text-amber-300">{fmt(state?.coins ?? 0)}</Stat>
          <Stat icon="poder" className="rounded-full bg-fuchsia-500/15 px-3 py-1 text-sm font-semibold text-fuchsia-300">{fmt(state?.team_power ?? 0)}</Stat>
        </header>
        <main className="flex-1 p-4 pb-24 md:p-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-8 border-t border-zinc-800 bg-zinc-950 md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center py-2 text-[10px] ${path === n.href ? "text-fuchsia-300" : "text-zinc-500"}`}>
            <Icon name={n.icon} size={20} className="mb-0.5" />{n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
