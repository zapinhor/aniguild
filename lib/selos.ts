// Selo de apoiador ao lado do nome da vila, em qualquer texto da tela. O selo é um caractere de uma fonte própria (app/globals.css),
// então entra em lista, exame, ranking, raid, mapa, conversa e notícia sem mexer em cada tela.
import { useSyncExternalStore } from "react";
import { rpc } from "./supabase";

export const SELO = "\uE900";
export type Selado = { i: string; n: string; e?: string };
let lista: Selado[] = [], porId = new Map<string, Selado>(), versao = "", re: RegExp | null = null, olho: MutationObserver | null = null, comuns: Set<string> | null = null;
const ouvintes = new Set<() => void>();
const FORA = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT|OPTION|TITLE)$/;

function texto(n: Text) {
  const t = n.nodeValue; if (!re || !t || t.length < 3) return;
  re.lastIndex = 0; if (!re.test(t)) return; re.lastIndex = 0;
  const e = n.parentElement; if (!e || FORA.test(e.tagName) || e.closest("[data-selo],[contenteditable=true]")) return;
  n.nodeValue = t.replace(re, (_, a: string, nome: string) => a + nome + SELO);
}
function tudo(r: Node) {
  if (r.nodeType === 3) return texto(r as Text); if (r.nodeType !== 1) return;
  const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), l: Text[] = []; while (w.nextNode()) l.push(w.currentNode as Text); l.forEach(texto);
}
const limpa = () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (n.nodeValue!.includes(SELO) && !n.parentElement?.closest("[data-selo]")) n.nodeValue = n.nodeValue!.replaceAll(SELO, ""); } };
function liga() {
  olho?.disconnect(); olho = null; limpa(); re = null;
  const nomes = lista.map((x) => x.n).filter((n) => /\s/.test(n) || (n.length > 3 && comuns && !comuns.has(n))).sort((a, b) => b.length - a.length);
  if (!nomes.length) return;
  re = new RegExp(`(^|[^\\p{L}\\p{N}])(${nomes.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}${SELO}])`, "gu");
  tudo(document.body);
  olho = new MutationObserver((l) => { for (const m of l) if (m.type === "characterData") texto(m.target as Text); else m.addedNodes.forEach(tudo); });
  olho.observe(document.body, { childList: true, subtree: true, characterData: true });
}
/** O estado do jogo diz qual é a versão da lista; só lê de novo quando ela muda. */
export async function lerSelos(v?: string) {
  if (!v || v === versao) return; versao = v;
  try {
    const l = await rpc<Selado[]>("kv_selos"); if (versao !== v) return;
    if (!comuns && l.some((x) => !/\s/.test(x.n))) comuns = new Set(await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/i18n/palavras.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []) as string[]);
    lista = l; porId = new Map(l.map((x) => [x.i, x])); liga(); ouvintes.forEach((f) => f());
  } catch { versao = ""; }
}
export const useSelado = (id?: string | null) => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => (id ? porId.get(id) : undefined), () => undefined);
