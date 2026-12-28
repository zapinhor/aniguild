"use client";
// Avisos do celular (e do computador) mesmo com o jogo fechado.
import { PREVIA } from "./supabase";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const TIPOS: [string, string, string][] = [["guerra", "Ataques", "alguém está vindo atacar a sua vila"], ["missao", "Missões, expedições e Sharingan", "uma equipe voltou ou um olho despertou"], ["exame", "Exame Chunin e temporada", "30 minutos antes, o resultado e a virada de temporada"], ["pais", "Ameaça do país", "apareceu, seus ninjas voltaram ou foi vencida"], ["negocio", "Negócios e leilões", "ofertas, lances cobertos e arremates"]];
export const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const instalado = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
export const temPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export async function inscricao() { if (PREVIA || !temPush()) return null;   // a prévia fica no mesmo endereço: não mexe nos avisos de verdade
  const r = await navigator.serviceWorker.getRegistration(`${base}/`); return (await r?.pushManager.getSubscription()) ?? null; }
const chave = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export async function inscrever(pub: string): Promise<PushSubscription> {
  if (PREVIA) throw new Error("Isto é só uma prévia: nada muda na sua vila. Para jogar, saia da prévia.");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Os avisos estão bloqueados para este site. Libere nas permissões do navegador e tente de novo.");
  await navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` });
  const r = await navigator.serviceWorker.ready, k = chave(pub), velha = await r.pushManager.getSubscription();
  if (velha) { const a = velha.options.applicationServerKey; if (a && String(new Uint8Array(a)) === String(k)) return velha; await velha.unsubscribe(); }
  return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
}
