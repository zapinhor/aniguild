"use client";
import { useEffect, useState } from "react";
import { EN, trocar } from "@/lib/idioma";
import { Icon } from "./Icon";

/** Liga a tradução depois que a página fica pronta e conta o idioma para os avisos do celular (public/sw.js). */
export function Idioma() {
  useEffect(() => {
    if (EN) { if (window.kvLigar) window.kvLigar(); else { const t = setInterval(() => { if (window.kvLigar) { clearInterval(t); window.kvLigar(); } }, 30); setTimeout(() => clearInterval(t), 8000); } }
    if ("caches" in window) caches.open("kv-idioma").then((c) => c.put(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/idioma`, new Response(EN ? "en" : "pt"))).catch(() => {});
  }, []);
  return null;
}

/** Botão que troca o idioma. Mostra o nome do outro idioma, escrito nele. */
export function TrocaIdioma({ className = "", icone = 16 }: { className?: string; icone?: number }) {
  const [en, setEn] = useState(false); useEffect(() => setEn(EN), []);
  return <button type="button" data-idioma translate="no" lang={en ? "pt-BR" : "en"} title={en ? "Mudar para português" : "Switch to English"} onClick={() => trocar(en ? "pt" : "en")} className={className}><Icon name="globo" size={icone} />{en ? "Português" : "English"}</button>;
}
