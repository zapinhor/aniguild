"use client";
import { TrocaIdioma } from "@/components/Idioma";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { useRouter } from "next/navigation";
import { authError } from "@/lib/authError";
import { supabase } from "@/lib/supabase";
import { useGame } from "@/components/Game";

export default function Login() {
  const [mode, setMode] = useState<"entrar" | "criar" | "esqueci">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [invite, setInvite] = useState<string | null>(null);
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("convite") ?? localStorage.getItem("kv-invite");
    if (c) { localStorage.setItem("kv-invite", c.toUpperCase().slice(0, 8)); setInvite(c.toUpperCase().slice(0, 8)); setMode("criar"); }
    if (new URLSearchParams(window.location.search).has("esqueci")) setMode("esqueci");
  }, []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // depois de enviar, o botão espera 60 s (o servidor recusa pedidos mais rápidos que isso)
  const [wait, setWait] = useState(0);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const go = (m: typeof mode) => { setMode(m); setMsg(null); };
  const { session } = useGame();
  const router = useRouter();

  useEffect(() => { if (session) router.replace("/"); }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const auth = supabase().auth, home = window.location.origin + (process.env.NEXT_PUBLIC_BASE_PATH || "");
    if (mode === "esqueci") {
      const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: home + "/nova-senha/" });
      setBusy(false);
      if (error) return setMsg(authError(error));
      setWait(60);
      // a mesma resposta para qualquer e-mail: não revela quem tem conta
      return setMsg("Se existir uma conta com esse e-mail, o link chega em alguns minutos. Olhe também a caixa de spam.");
    }
    const { data, error } = mode === "entrar"
      ? await auth.signInWithPassword({ email, password })
      : await auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: home + "/" } });
    setBusy(false);
    if (error) return setMsg(authError(error));
    if (mode === "criar" && !data.session) setMsg("Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.");
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,#451a1a_0%,#0c0a09_60%)] p-4">
      <form onSubmit={submit} className="panel w-full max-w-sm space-y-4 bg-stone-950/80">
        <div className="text-center">
          <h1><Logo size={52} text="text-4xl" /></h1>
          <p className="mt-1 text-sm text-stone-400">Funde uma vila ninja, case seus moradores e passe a linhagem adiante. O povo decide se você continua Kage.</p>
        </div>
        {invite && <div className="rounded-xl border border-orange-700/60 bg-orange-950/40 px-3 py-2 text-center text-sm text-orange-100">Você foi convidado! Código <b className="tracking-widest">{invite}</b>: ganha 2 pergaminhos e 500 ryō ao fundar a vila.</div>}
        {mode === "esqueci" ? <div className="text-center"><h2 className="font-bold">Esqueci minha senha</h2><p className="mt-1 text-sm text-stone-400">Digite o e-mail da sua conta. Você recebe um link para escolher uma senha nova.</p></div> : <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-900 p-1 text-sm">
          {(["entrar", "criar"] as const).map((m) => (
            <button key={m} type="button" onClick={() => go(m)}
              className={`rounded-lg py-2 ${mode === m ? "bg-red-700" : "text-stone-400"}`}>
              {m === "entrar" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>}
        {mode === "criar" && (
          <input className="input" placeholder="Nome de jogador (3 a 20, letras/números/_)" value={username}
            onChange={(e) => setUsername(e.target.value)} pattern="[A-Za-z0-9_]{3,20}" required />
        )}
        <input className="input" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {mode !== "esqueci" && <input className="input" type="password" placeholder="Senha (mín. 6)" minLength={6} value={password}
          onChange={(e) => setPassword(e.target.value)} required />}
        <button className="btn w-full" disabled={busy || (mode === "esqueci" && wait > 0)}>{busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : wait ? `Enviar de novo em ${wait} s` : "Enviar link"}</button>
        {msg && <p className="text-center text-sm text-amber-300" role="status">{msg}</p>}
        {mode !== "criar" && <button type="button" className="block w-full text-center text-sm text-stone-400 underline-offset-2 hover:text-stone-200 hover:underline" onClick={() => go(mode === "entrar" ? "esqueci" : "entrar")}>{mode === "entrar" ? "Esqueci minha senha" : "Voltar para entrar"}</button>}
        <p className="text-center text-[11px] text-stone-500">Fan game sem fins lucrativos, inspirado em animes ninja.</p>
        <TrocaIdioma className="mx-auto flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-200" />
      </form>
    </div>
  );
}
