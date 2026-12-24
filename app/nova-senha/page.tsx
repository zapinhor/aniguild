"use client";
// Destino do link "esqueci minha senha": o jogador chega já identificado pelo link e escolhe a senha nova.
import { TrocaIdioma } from "@/components/Idioma";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGame } from "@/components/Game";
import { Logo } from "@/components/Logo";
import { authError } from "@/lib/authError";
import { supabase } from "@/lib/supabase";

const FLAG = "kv-nova-senha"; // guarda que o link era válido, para a tela sobreviver a um F5

export default function NovaSenha() {
  const { session, ready } = useGame(), router = useRouter();
  const [link, setLink] = useState<boolean | null>(null), [a, setA] = useState(""), [b, setB] = useState(""), [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [done, setDone] = useState(false);

  useEffect(() => {
    // roda antes de o cliente do Supabase ler e limpar o endereço
    const h = new URLSearchParams(window.location.hash.slice(1));
    if (h.get("type") === "recovery" && h.get("access_token")) sessionStorage.setItem(FLAG, "1");
    else if (h.get("error") || h.get("error_code")) sessionStorage.removeItem(FLAG);
    setLink(sessionStorage.getItem(FLAG) === "1");
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (a !== b) return setMsg("As duas senhas não são iguais.");
    setBusy(true); setMsg(null);
    const auth = supabase().auth, { error } = await auth.updateUser({ password: a });
    if (error) { setBusy(false); return setMsg(authError(error)); }
    sessionStorage.removeItem(FLAG); setDone(true);
    await auth.signOut({ scope: "others" }).catch(() => null); // quem estava na conta em outro aparelho precisa entrar de novo
    setBusy(false);
  }

  const type = show ? "text" : "password", wait = !ready || link === null;
  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,#451a1a_0%,#0c0a09_60%)] p-4">
      <div className="panel w-full max-w-sm space-y-4 bg-stone-950/80">
        <h1 className="text-center"><Logo size={52} text="text-4xl" /></h1>
        {wait ? <p className="text-center text-sm text-stone-400">Conferindo o link…</p>
          : done ? <>
            <p className="text-center text-sm text-emerald-300" role="status">Senha trocada! Os outros aparelhos vão precisar entrar de novo.</p>
            <button className="btn w-full" onClick={() => router.replace("/")}>Ir para a vila</button>
          </> : link && session ? <form onSubmit={save} className="space-y-4">
            <div className="text-center"><h2 className="font-bold">Escolha a senha nova</h2><p className="mt-1 break-all text-xs text-stone-400">{session.user.email}</p></div>
            <input type="email" autoComplete="username" value={session.user.email ?? ""} readOnly hidden />
            <input className="input" type={type} autoComplete="new-password" aria-label="Senha nova" placeholder="Senha nova (mín. 6)" minLength={6} value={a} onChange={(e) => setA(e.target.value)} required autoFocus />
            <input className="input" type={type} autoComplete="new-password" aria-label="Repita a senha nova" placeholder="Repita a senha nova" minLength={6} value={b} onChange={(e) => setB(e.target.value)} required />
            <label className="flex items-center gap-2 text-sm text-stone-300"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Mostrar senha</label>
            <button className="btn w-full" disabled={busy}>{busy ? "Salvando…" : "Salvar senha nova"}</button>
            {msg && <p className="text-center text-sm text-amber-300" role="alert">{msg}</p>}
          </form> : <>
            <p className="text-center text-sm text-amber-300" role="alert">Este link expirou ou já foi usado. Cada link funciona uma vez só.</p>
            {session ? <Link href="/" className="btn block w-full text-center">Voltar para a vila</Link> : <Link href="/login/?esqueci=1" className="btn block w-full text-center">Pedir outro link</Link>}
          </>}
        <TrocaIdioma className="mx-auto flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-200" />
      </div>
    </div>
  );
}
