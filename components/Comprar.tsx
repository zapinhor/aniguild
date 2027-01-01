"use client";
// Compra pelo Stripe: o botão abre a página de pagamento do Stripe em outra aba; quem entrega é o servidor, quando o Stripe confirma.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useGame } from "./Game";
import { useRpc } from "./useRpc";
import { EN } from "@/lib/idioma";
import { ago } from "@/lib/kv";

type Item = "apoio" | "passe" | "pacote" | "apoio_pix" | "mes_pix" | "pacote_pix";   // _pix: pagamento único, vale 1 mês
type Loja = { itens: Partial<Record<Item, { centavos: number; renova?: number; link: string; teste?: boolean }>>; assina?: { item: Item; centavos: number; status: "ativa" | "falhou" | "cancelada"; ate?: string; portal?: string }; pagos?: { item: Item; centavos: number; status: string; at: string }[]; revisar?: { id: string; item: Item; centavos: number; why: string; at: string; vila?: string }[] };
const real = (c: number) => (c / 100).toLocaleString(EN ? "en-US" : "pt-BR", { style: "currency", currency: "BRL" }), dia = (t: string) => new Date(t).toLocaleDateString(EN ? "en-US" : "pt-BR", { day: "numeric", month: "long" });
const NOME: Record<Item, string> = { apoio: "Apoio", passe: "Trilha paga do passe", pacote: "Pacote: apoio e trilha paga", apoio_pix: "1 mês de apoio no Pix", mes_pix: "1 mês de apoio no Pix", pacote_pix: "Pacote no Pix: apoio e trilha paga" }, SIT: Record<string, string> = { ok: "entregue", aguardando: "esperando o pagamento", revisar: "em análise", estornado: "devolvido" };

/** Uma leitura só para os botões, a assinatura e a lista de compras. onMuda: uma compra foi entregue. */
export function useLoja(onMuda: () => void) {
  const { data, reload } = useRpc<Loja>("kv_loja_tela"), { toast } = useGame(), [espera, setEspera] = useState(0), antes = useRef<string | null>(null);
  const ultimo = data?.pagos?.find((p) => p.status === "ok")?.at ?? "";
  // depois de abrir o Stripe, confere a cada 10 s, com a aba à vista, por até 15 minutos
  useEffect(() => { if (!espera) return; const t = setInterval(() => { if (Date.now() - espera > 900000) return setEspera(0); if (document.visibilityState === "visible") reload(); }, 10000); return () => clearInterval(t); }, [espera, reload]);
  const muda = useRef(onMuda); muda.current = onMuda;
  useEffect(() => { if (!data) return; if (espera && antes.current !== null && ultimo > antes.current) { setEspera(0); toast("Pagamento recebido. Obrigado!"); muda.current(); } antes.current = ultimo; }, [data, ultimo, espera, toast]);
  return { data, espera: espera > 0, abre: () => setEspera(Date.now()) };
}
type Ler = ReturnType<typeof useLoja>;
function Pagar({ item, loja: { data, espera, abre }, txt, nota, fraco }: { item: Item; loja: Ler; txt: string; nota: string; fraco?: boolean }) {
  const x = data!.itens[item]!;
  return <div data-comprar={item} className="flex flex-col gap-1.5 max-sm:w-full sm:max-w-80 sm:items-end sm:text-right">
    <a href={x.link} target="_blank" rel="noopener noreferrer" className={`${fraco ? "btn-ghost" : "btn"} text-center max-sm:w-full`} onClick={abre}>{txt}</a>
    <span className="text-xs text-stone-400">{espera ? "Esperando o Stripe confirmar o pagamento…" : nota}</span>
    {x.teste && <span className="rounded bg-sky-900 px-2 py-0.5 text-xs text-sky-100">Venda fechada: só a administração vê este botão</span>}
  </div>;
}
/** Botões de compra, ou o caminho do código quando não há venda aberta. O apoio tem o cartão, que renova sozinho, e o Pix, de mês em mês. */
export function Comprar({ item, on, loja }: { item: "apoio" | "passe"; on?: boolean; loja: Ler }) {
  const i = loja.data?.itens; if (!i) return null;
  const pix = i.mes_pix ? "mes_pix" : "apoio_pix", x = i[item], m = item === "apoio" ? i[pix] : undefined;
  if (!x && !m) return on ? null : <div data-venda-fechada className="flex flex-col gap-1.5 max-sm:w-full sm:max-w-72 sm:items-end sm:text-right"><Link href="/codigos/" className="btn text-center max-sm:w-full">Usar um código</Link><span className="text-xs text-stone-400">A venda ainda não abriu. Por enquanto, só com código.</span></div>;
  const botaoPix = m && <Pagar key="pix" item={pix} loja={loja} fraco={!!x && pix === "apoio_pix"} txt={on ? `Mais 1 mês no Pix por ${real(m.centavos)}` : `1 mês no Pix por ${real(m.centavos)}`} nota={pix === "mes_pix" ? "Preço do pacote, para quem paga antes de o apoio acabar." : "Não renova sozinho. O jogo avisa quando estiver acabando."} />;
  const botao = x && (item === "passe" ? <Pagar key="passe" item={item} loja={loja} txt={`Abrir a trilha paga por ${real(x.centavos)}`} nota="Pagamento único, vale até o fim desta temporada. Cartão ou Pix." /> : <Pagar key="cartao" item={item} loja={loja} fraco={pix === "mes_pix"} txt={`Apoiar por ${real(x.centavos)} por mês`} nota={on ? "Cobrado todo mês no cartão, até você cancelar. Os dias que você já tem continuam valendo." : "Cobrado todo mês no cartão, até você cancelar."} />);
  return <div className="flex flex-col gap-3 max-sm:w-full sm:items-end">
    {pix === "mes_pix" ? [botaoPix, botao] : [botao, botaoPix]}
    {!on && <Link href="/codigos/" className="text-xs text-stone-300 underline">Tenho um código</Link>}
  </div>;
}
/** Apoio e trilha paga juntos. Só aparece para quem ainda não tem a trilha paga nem uma assinatura ativa. */
export function Pacote({ loja }: { loja: Ler }) {
  const i = loja.data?.itens, c = i?.pacote, p = i?.pacote_pix, x = c ?? p, um = i?.apoio ?? i?.apoio_pix; if (!i || !x?.renova) return null;
  const lanca = x.centavos === x.renova && !!um && x.centavos < um.centavos;   // preço de lançamento: o pacote já começa no valor mensal, menor que o do apoio sozinho. Some quando o preço em kv_loja muda
  return <section data-pacote className="panel flex flex-wrap items-center gap-4 border-orange-700/70">
    <div className="min-w-0 flex-1 basis-60 space-y-1"><h2 className="font-semibold">Apoio e trilha paga do passe juntos</h2>
      {lanca && <p data-lancamento className="inline-block rounded bg-orange-700 px-2.5 py-1 text-sm font-semibold text-white">{`${real(x.centavos)} para os primeiros apoiadores`}</p>}
      <p className="text-sm text-stone-200">{lanca ? `${real(x.centavos)} por mês, com a trilha paga desta temporada já incluída.` : `${real(x.centavos)} hoje. Do mês que vem em diante, ${real(x.renova)} por mês para continuar como apoiador. A trilha paga é a desta temporada.`}</p>
      {um && i.passe && <p className="text-xs text-stone-400">{`Separados, são ${real(um.centavos + i.passe.centavos)} hoje e ${real(um.centavos)} por mês.`}</p>}</div>
    <div className="flex flex-col gap-3 max-sm:w-full sm:items-end">
      {c && <Pagar item="pacote" loja={loja} txt={`Levar os dois por ${real(c.centavos)}`} nota="No cartão. Renova todo mês, até você cancelar." />}
      {p?.renova && <Pagar item="pacote_pix" loja={loja} fraco={!!c} txt={`Levar os dois no Pix por ${real(p.centavos)}`} nota={`Não renova sozinho. O próximo Pix sai por ${real(p.renova)} se você pagar antes de o apoio acabar.`} />}
    </div>
  </section>;
}
/** Assinatura de quem está vendo: próxima cobrança, cartão recusado ou cancelada, e o caminho para cancelar. */
export function Assinatura({ loja: { data } }: { loja: Ler }) {
  const a = data?.assina; if (!a) return null;
  const ate = a.ate ? dia(a.ate) : "";
  return <section data-assina={a.status} className={`panel flex flex-wrap items-center gap-4 ${a.status === "falhou" ? "border-red-700" : ""}`}>
    <div className="min-w-0 flex-1 basis-60 space-y-1"><h2 className="font-semibold">Sua assinatura</h2><p className="text-sm text-stone-200">{a.status === "falhou" ? "O cartão foi recusado. Troque o cartão para não perder as vantagens de apoiador." : a.status === "cancelada" ? `Cancelada. Nada mais será cobrado, e o apoio vale até ${ate}.` : `${real(a.centavos)} por mês. A próxima cobrança é em ${ate}.`}</p>
      {a.portal && <p className="text-xs text-stone-400">O Stripe manda um link de acesso para o e-mail que você usou no pagamento.</p>}</div>
    {a.portal && <a href={a.portal} target="_blank" rel="noopener noreferrer" className={`${a.status === "falhou" ? "btn" : "btn-ghost"} text-center max-sm:w-full`}>{a.status === "cancelada" ? "Ver a assinatura" : "Trocar o cartão ou cancelar"}</a>}
  </section>;
}
/** Compras de quem está vendo e, para a administração, o que precisa de atenção. */
export function MinhasCompras({ loja: { data } }: { loja: Ler }) {
  if (!data?.pagos?.length && !data?.revisar?.length) return null;
  return <section data-compras className="panel space-y-3">
    {!!data.pagos?.length && <div><h2 className="mb-2 font-semibold">Suas compras</h2><ul className="space-y-1 text-sm">{data.pagos.map((p, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4"><span>{NOME[p.item]} · {real(p.centavos)}</span><span className="text-stone-400">{SIT[p.status]} · {ago(p.at)}</span></li>)}</ul></div>}
    {!!data.revisar?.length && <div><h2 className="mb-2 font-semibold text-amber-200">Pagamentos para revisar</h2><p className="mb-2 text-xs text-stone-400">O dinheiro entrou, mas nada foi entregue. Procure o final do número no painel do Stripe e devolva o valor ou entregue por código. Se for assinatura, cancele também, para não cobrar de novo.</p><ul className="space-y-1 text-sm">{data.revisar.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-4"><span>…{p.id} · {p.item ? NOME[p.item] : "Sem item"} · {real(p.centavos)}{p.vila && <> · <span translate="no">{p.vila}</span></>}</span><span className="text-stone-400">{p.why} · {ago(p.at)}</span></li>)}</ul></div>}
  </section>;
}
