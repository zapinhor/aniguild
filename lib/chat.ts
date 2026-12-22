"use client";
import { useSyncExternalStore } from "react";
// Estado do chat entre vilas, compartilhado entre o botão do topo, o cartão da vila no mapa e a janela.
export type ChatUi = { open: boolean; who: string | null; unread: number };
let st: ChatUi = { open: false, who: null, unread: 0 };
const subs = new Set<() => void>();
export const chatUi = () => st;
export function setChat(p: Partial<ChatUi>) { st = { ...st, ...p }; subs.forEach((f) => f()); }
export const openChat = (who: string | null = null) => setChat({ open: true, who });
export const useChat = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, chatUi, chatUi);
