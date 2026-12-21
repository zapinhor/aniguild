"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useGame } from "./GameProvider";
import { fmt } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { isMuted, onMuteChange, setMuted, sfx } from "@/lib/sfx";
import { Icon, Stat, type IconName } from "./Icon";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Início", icon: "inicio" },
  { href: "/invocar", label: "Multiverso", icon: "fenda" },
  { href: "/colecao", label: "Coleção", icon: "colecao" },
  { href: "/time", label: "Time", icon: "time" },
  { href: "/arcos", label: "Arcos", icon: "arcos" },
  { href: "/trocas", label: "Trocas", icon: "troca" },
  { href: "/amigos", label: "Amigos", icon: "amigos" },
  { href: "/guilda", label: "Guilda", icon: "guilda" },
  { href: "/ranking", label: "Ranking", icon: "ranking" },
];

function ago(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`;
}

function SoundToggle() {
  const [muted, setM] = useState(false);
  useEffect(() => { setM(isMuted()); return onMuteChange(() => setM(isMuted())); }, []);
  return (
    <button type="button" onClick={() => { setMuted(!muted); if (muted) sfx.click(); }}
      className="grid size-9 place-items-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white"
      aria-label={muted ? "Ligar sons" : "Desligar sons"} title={muted ? "Ligar sons" : "Desligar sons"}>
      <Icon name={muted ? "mudo" : "som"} size={19} />
    </button>
  );
}

function Bell() {
  const { state, notes, markRead, noteTick } = useGame();
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState<string>("default");
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const unread = state?.unread ?? 0;

  useEffect(() => { if (typeof Notification !== "undefined") setPerm(Notification.permission); }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => { setOpen((o) => !o); if (!open) markRead(); }}
        className="relative grid size-9 place-items-center rounded-full text-zinc-300 hover:bg-zinc-800"
        aria-label={unread ? `Avisos: ${unread} novos` : "Avisos"} aria-expanded={open}>
        <span key={noteTick} className={noteTick ? "ag-ring" : ""}><Icon name="sino" size={19} /></span>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-40 w-[min(88vw,340px)] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
            <span className="font-semibold">Avisos</span>
            {perm === "default" && typeof Notification !== "undefined" && (
              <button className="text-xs text-fuchsia-300 hover:underline" onClick={() => Notification.requestPermission().then(setPerm)}>
                Avisar no navegador
              </button>
            )}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {notes.length === 0 && <li className="px-4 py-6 text-center text-sm text-zinc-500">Nada por aqui ainda.</li>}
            {notes.map((n) => (
              <li key={n.id}>
                <button type="button" className={`block w-full px-4 py-2.5 text-left text-sm hover:bg-zinc-900 ${n.read_at ? "" : "bg-fuchsia-950/30"}`}
                  onClick={() => { setOpen(false); if (n.link) router.push(n.link); }}>
                  <span className="flex items-baseline gap-2"><span className="flex-1 font-medium">{n.title}</span><span className="shrink-0 text-xs text-zinc-500">{ago(n.created_at)}</span></span>
                  {n.body && <span className="block text-xs text-zinc-400">{n.body}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { state, session } = useGame();
  if (path === "/login" || !session) return <>{children}</>;
  const rifts = Object.values(state?.rifts ?? {}).reduce((s, n) => s + n, 0);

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
            {n.href === "/invocar" && rifts > 0 && <span className="ml-auto rounded-full bg-fuchsia-500/25 px-1.5 text-[11px] font-bold text-fuchsia-200">{rifts}</span>}
          </Link>
        ))}
        <button onClick={() => supabase().auth.signOut()} className="mt-auto flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-500 hover:bg-zinc-800">
          <Icon name="sair" />Sair
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-1.5 border-b border-zinc-800 bg-zinc-950/90 px-3 py-2.5 backdrop-blur sm:gap-2 sm:px-4">
          <span className="font-black md:hidden">Ani<span className="text-fuchsia-400">Guild</span></span>
          <span className="ml-auto hidden text-sm text-zinc-400 sm:inline">{state?.username}</span>
          <Stat icon="moeda" className="rounded-full bg-amber-500/15 px-2.5 py-1 text-sm font-semibold text-amber-300">{fmt(state?.coins ?? 0)}</Stat>
          <Stat icon="poder" className="hidden rounded-full bg-fuchsia-500/15 px-2.5 py-1 text-sm font-semibold text-fuchsia-300 sm:inline-flex">{fmt(state?.team_power ?? 0)}</Stat>
          <span className="ml-auto sm:ml-0" />
          <SoundToggle />
          <Bell />
        </header>
        <main className="flex-1 p-4 pb-24 md:p-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-9 border-t border-zinc-800 bg-zinc-950 md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center py-2 text-[9px] ${path === n.href ? "text-fuchsia-300" : "text-zinc-500"}`}>
            <Icon name={n.icon} size={19} className="mb-0.5" />{n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
