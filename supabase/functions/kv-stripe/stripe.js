// Leitura dos avisos do Stripe. Separado do servidor para poder ser testado (scripts/stripe/testa.mjs).
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
/** O aviso veio mesmo do Stripe? Confere a assinatura do texto cru e recusa aviso com mais de 5 minutos. */
export async function confere(cru, cabecalho, segredo, agora = Date.now()) {
  if (!segredo || !cabecalho) return false;
  const p = cabecalho.split(",").map((x) => x.trim().split("=")), t = p.find(([k]) => k === "t")?.[1], v = p.filter(([k]) => k === "v1").map(([, x]) => x ?? "");
  if (!t || !/^\d+$/.test(t) || !v.length || Math.abs(agora / 1000 - Number(t)) > 300) return false;
  const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), certo = hex(await crypto.subtle.sign("HMAC", k, e.encode(`${t}.${cru}`)));
  return v.some((x) => igual(x, certo));
}
const num = (x) => (typeof x === "string" ? x : x?.id ?? null), hora = (x) => (x ? new Date(x * 1000).toISOString() : null);
/** Transforma o aviso na chamada do banco, ou null quando não é assunto do jogo. Aceita o formato atual do Stripe e o de antes de 2025. */
export function pedido(ev) {
  const o = ev?.data?.object, real = ev?.livemode === true; if (!o) return null;
  switch (ev.type) {
    case "checkout.session.completed": case "checkout.session.async_payment_succeeded": {
      if (o.mode === "setup") return null;
      const c = o.currency_conversion;   // preço mostrado em outra moeda: vale o valor de origem
      return ["kv_pago", { p: { id: o.id, item: o.metadata?.jogo ?? null, ref: o.client_reference_id ?? null, centavos: c?.amount_total ?? o.amount_total ?? 0, moeda: c?.source_currency ?? o.currency ?? null, intent: num(o.payment_intent), fatura: num(o.invoice), assina: num(o.subscription), pago: o.payment_status === "paid", real } }];
    }
    case "invoice.paid": {   // a primeira fatura já entrou pela compra; aqui só as dos meses seguintes
      const assina = num(o.parent?.subscription_details?.subscription ?? o.subscription); if (!assina || o.billing_reason !== "subscription_cycle") return null;
      const mes = (o.lines?.data ?? []).map((l) => l.period).filter(Boolean).sort((a, b) => b.end - a.end)[0];
      return ["kv_renova", { p: { fatura: o.id, assina, centavos: o.total ?? 0, moeda: o.currency ?? null, intent: num(o.payment_intent), ini: hora(mes?.start), fim: hora(mes?.end), real } }];
    }
    case "invoice_payment.paid": return ["kv_fatura", { p: { fatura: num(o.invoice), intent: num(o.payment?.payment_intent) } }];
    case "customer.subscription.updated": case "customer.subscription.deleted":
      return ["kv_assina_muda", { p: { assina: o.id, situacao: ev.type.endsWith("deleted") ? "canceled" : o.status, cancela: !!(o.cancel_at_period_end || o.cancel_at), fim: hora(o.items?.data?.[0]?.current_period_end ?? o.current_period_end), quando: hora(ev.created) } }];
    case "charge.refunded": return o.refunded === true ? ["kv_estorno", { p: { intent: num(o.payment_intent) } }] : null;   // devolução parcial não fecha nada
    case "charge.dispute.created": return ["kv_estorno", { p: { intent: num(o.payment_intent) } }];
    default: return null;
  }
}
