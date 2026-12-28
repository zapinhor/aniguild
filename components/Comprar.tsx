"use client";
// Compra pelo Stripe: o botão abre a página de pagamento do Stripe em outra aba; quem entrega é o servidor, quando o Stripe confirma.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useGame } from "./Game";
import { useRpc } from "./useRpc";
import { EN } from "@/lib/idioma";
import { ago } from "@/lib/kv";

type Item = "apoio" | "passe";
type Loja = { itens: Partial<Record<Item, { centavos: number; dias?: number; link: string; teste?: boolean }>>; pagos?: { item: Item; centavos: number; status: string; at: string }[]; revisar?: { id: string; item: Item; centavos: number; why: string; at: string; vila?: string }[] };
const real = (c: number) => (c / 100).toLocaleString(EN ? "en-US" : "pt-BR", { style: "currency", currency: "BRL" });
const NOME: Record<Item, string> = { apoio: "Apoio", passe: "Trilha paga do passe" }, SIT: Record<string, string> = { ok: "entregue", aguardando: "esperando o pagamento", revisar: "em análise", estornado: "devolvido" };

/** Uma leitura só para o botão e para a lista de compras. */
export const useLoja = () => useRpc<Loja>("kv_loja_tela");
type Ler = ReturnType<typeof useLoja>;
/** Botão de compra (ou o caminho do código, quando não há venda aberta). onMuda: a compra foi entregue. */
export function Comprar({ item, onMuda, on, loja: { data, reload } }: { item: Item; onMuda: () => void; on?: boolean; loja: Ler }) {
  const { toast } = useGame(), [espera, setEspera] = useState(0), antes = useRef<string | null>(null);
  const x = data?.itens[item], ultimo = data?.pagos?.find((p) => p.item === item && p.status === "ok")?.at ?? "";
  // depois de abrir o Stripe, confere a cada 10 s, com a aba à vista, por até 15 minutos
  useEffect(() => { if (!espera) return; const t = setInterval(() => { if (Date.now() - espera > 900000) return setEspera(0); if (document.visibilityState === "visible") reload(); }, 10000); return () => clearInterval(t); }, [espera, reload]);
  const muda = useRef(onMuda); muda.current = onMuda;
  useEffect(() => { if (!data) return; if (espera && antes.current !== null && ultimo > antes.current) { setEspera(0); toast("Pagamento recebido. Obrigado!"); muda.current(); } antes.current = ultimo; }, [data, ultimo, espera, toast]);
  if (!data) return null;
  if (!x) return on ? null : <Link href="/codigos/" className="btn max-sm:w-full">Usar um código</Link>;
  return <div data-comprar={item} className="flex flex-col gap-1.5 max-sm:w-full sm:items-end">
    <a href={x.link} target="_blank" rel="noopener noreferrer" className="btn text-center max-sm:w-full" onClick={() => setEspera(Date.now())}>{item === "passe" ? `Abrir a trilha paga por ${real(x.centavos)}` : on ? `Mais ${x.dias ?? 30} dias por ${real(x.centavos)}` : `Apoiar por ${real(x.centavos)}`}</a>
    <span className="text-xs text-stone-400">{espera ? "Esperando o Stripe confirmar o pagamento…" : item === "passe" ? "Pagamento único, vale até o fim desta temporada" : `Pagamento único, vale ${x.dias ?? 30} dias, sem renovar sozinho`}</span>
    {x.teste && <span className="rounded bg-sky-900 px-2 py-0.5 text-xs text-sky-100">Venda fechada: só a administração vê este botão</span>}
    {!on && <Link href="/codigos/" className="text-xs text-stone-300 underline">Tenho um código</Link>}
  </div>;
}
/** Compras de quem está vendo e, para a administração, o que precisa de atenção. */
export function MinhasCompras({ loja: { data } }: { loja: Ler }) {
  if (!data?.pagos?.length && !data?.revisar?.length) return null;
  return <section data-compras className="panel space-y-3">
    {!!data.pagos?.length && <div><h2 className="mb-2 font-semibold">Suas compras</h2><ul className="space-y-1 text-sm">{data.pagos.map((p, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4"><span>{NOME[p.item]} · {real(p.centavos)}</span><span className="text-stone-400">{SIT[p.status]} · {ago(p.at)}</span></li>)}</ul></div>}
    {!!data.revisar?.length && <div><h2 className="mb-2 font-semibold text-amber-200">Pagamentos para revisar</h2><p className="mb-2 text-xs text-stone-400">O dinheiro entrou, mas nada foi entregue. Procure o final do número no painel do Stripe e devolva o valor ou entregue por código.</p><ul className="space-y-1 text-sm">{data.revisar.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-4"><span>…{p.id} · {p.item ? NOME[p.item] : "Sem item"} · {real(p.centavos)}{p.vila && <> · <span translate="no">{p.vila}</span></>}</span><span className="text-stone-400">{p.why} · {ago(p.at)}</span></li>)}</ul></div>}
  </section>;
}
