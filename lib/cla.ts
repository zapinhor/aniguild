// Ficha de clã aberta por cima de qualquer tela: quem abre é o nome do clã (components/NomeCla) e quem mostra é components/JanelaCla.
import { useSyncExternalStore } from "react";
import { verFoto } from "./fotos";

const VAZIA: number[] = [], subs = new Set<() => void>();
let pilha = VAZIA;   // clãs abertos em sequência, para voltar de um clã de origem ao clã criado
const poe = (l: number[]) => { pilha = l; subs.forEach((f) => f()); };
export const verCla = (id: number | null) => { if (id === null) { if (pilha.length) poe(VAZIA); } else if (pilha[pilha.length - 1] !== id) { verFoto(null); poe([...pilha, id]); } };
export const voltaCla = () => poe(pilha.slice(0, -1));
export const useClaAberto = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => pilha, () => VAZIA);
