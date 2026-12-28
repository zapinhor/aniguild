// Fotos que os jogadores escolhem para os moradores e moradores favoritos.
// Cada pessoa pode ter três fotos (criança, adolescente e adulto): o servidor diz qual vale agora.
// O índice (quem tem foto e qual a versão) é pequeno e vale para o mundo todo, então a foto aparece em qualquer tela que saiba o número da pessoa. A imagem só é baixada quando a pessoa aparece.
import { useSyncExternalStore } from "react";
import { rpc } from "./supabase";
import { logoStore } from "./logos";
import { skinUrl } from "./passe";
import type { Clan, GameState, KageLook, Resident } from "./kv";

const useImagem = logoStore("kv_resident_photos", 20), useGrande = logoStore("kv_resident_photos_big", 4), subs = new Set<() => void>(), ouvir = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
let indice: Record<string, string> = {}, versao = "", lendo = false;
const troca = (n: Record<string, string>) => { indice = n; subs.forEach((f) => f()); };

export async function lerFotos() {
  if (lendo) return; lendo = true;
  try { const r = await rpc<{ v: string; f?: Record<string, string> }>("kv_photo_index", { p_v: versao }); versao = r.v; if (r.f) troca(r.f); } catch { /* fica com o que já tem; a próxima leitura tenta de novo */ } finally { lendo = false; }
}
/** Depois de trocar ou tirar uma foto: vale na hora. Se a que passou a valer é a que acabou de ser enviada, nem precisa baixar. */
export function mudouFoto(id: number, ver: string | null, fase: number, img: string, grande = "") {
  const n = { ...indice }; if (ver) { n[id] = ver; if (img && ver.startsWith(`${fase}.`)) { useImagem.poe(id, ver, img); useGrande.poe(id, ver, grande || img); } } else delete n[id];
  versao = ""; troca(n);
}
// a pessoa muda de foto conforme a idade; as idades são as mesmas da academia (12) e da vida adulta (16)
export const FASES = [["Criança", "até 11 anos", 0], ["Adolescente", "12 a 15 anos", 12], ["Adulto", "16 anos em diante", 16]] as const;
export const faseDe = (idade: number) => (idade < 12 ? 0 : idade < 16 ? 1 : 2);
const useVersao = (id?: number | null) => useSyncExternalStore(ouvir, () => (id == null ? undefined : indice[id]), () => undefined);
// "s:código" é uma skin do passe: a imagem é do próprio site, sem nada para pedir ao servidor
const skinDe = (at?: string) => (at?.startsWith("s:") ? skinUrl(at.slice(2)) : null), pede = (at?: string) => (at && !at.startsWith("s:") ? at : null);
export const useTemFoto = (id?: number | null) => !!pede(useVersao(id));
export function useFoto(id?: number | null) { const at = useVersao(id), f = useImagem(id ?? 0, pede(at)); return skinDe(at) ?? f; }
/** A versão maior, para a foto aberta. Só é pedida quando alguém abre. */
export function useFotoGrande(id?: number | null) { const at = useVersao(id), f = useGrande(id ?? 0, pede(at)); return skinDe(at) ?? f; }
/** Depois de vestir ou tirar uma skin: lê o índice de novo. */
export function mudouSkin() { versao = ""; void lerFotos(); }
export const temFoto = (id: number) => !!indice[id];
/** Para o desenho das lutas, que roda a cada quadro: só olha o que já chegou, sem pedir nada. */
export function fotoJa(id: number) { const at = indice[id], url = at ? skinDe(at) ?? useImagem.ja(id, at) : null; return url ? { url, chave: `${id}.${at}` } : null; }

// foto aberta em tamanho grande: qualquer retrato pode abrir, e uma janela só (components/FotoGrande) mostra
export type Rostinho = Pick<Resident, "name" | "sex" | "is_kage"> & { id?: number; image?: string | null; look?: KageLook | null; is_legend?: boolean; age?: number; kekkei?: string | null; olho?: import("./olho").Olho | null; selo?: import("./poderes").SeloP | null; portao?: import("./poderes").PortaoP | null; dote?: import("./dote").Dote | null; role?: string; rank?: number; tier?: number };
export type Vista = { r: Rostinho; clan?: Clan | null; country?: string; ficha?: () => void };
let vista: Vista | null = null; const olhos = new Set<() => void>();
export const verFoto = (v: Vista | null) => { vista = v; olhos.forEach((f) => f()); };
export const useVista = () => useSyncExternalStore((f) => { olhos.add(f); return () => { olhos.delete(f); }; }, () => vista, () => null);

// favoritos: a marca guarda a vila, então quem foi embora deixa de ser destaque
export const isFav = (r: object) => { const x = r as Partial<Resident>; return !!x.fav_by && x.fav_by === x.village_id; };
const feitos = new WeakMap<GameState, Set<number>>();
export function favoritos(s: GameState | null): Set<number> {
  if (!s) return new Set(); let f = feitos.get(s);
  if (!f) feitos.set(s, f = new Set(s.residents.filter((r) => r.status === "morador" && isFav(r)).map((r) => r.id)));
  return f;
}
/** Favoritos na frente, sem mexer na ordem do resto. Só vale para pessoas (têm sexo e número): clãs, equipes e vilas usam os mesmos números. */
export function favPrimeiro<T>(l: T[], favs: Set<number>, get: (x: T) => unknown = (x) => x): T[] {
  if (!favs.size) return l;
  const e = (p: unknown) => { const x = p as { id?: number; sex?: string } | null; return !!x?.sex && favs.has(x.id!); }, f: T[] = [], r: T[] = [];
  for (const x of l) ([get(x)].flat().some(e) ? f : r).push(x);
  return f.length ? [...f, ...r] : l;
}
/** Quantos moradores comuns já têm foto escolhida e o limite da vila (5, ou 10 para quem apoia). O Kage e os personagens do anime não contam. */
export function limiteFotos(s: GameState) { return { n: s.residents.filter((r) => r.status === "morador" && !r.is_kage && r.char_id == null && indice[r.id]).length, max: (s.apoio?.on ? s.config.fotos_apoio : s.config.fotos_genericos) ?? 5 }; }
