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
const num = (x) => (typeof x === "string" ? x : x?.id ?? null);
/** Transforma o aviso na chamada do banco, ou null quando não é assunto do jogo. */
export function pedido(ev) {
  const o = ev?.data?.object; if (!o) return null;
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    if (o.mode && o.mode !== "payment") return null;
    const c = o.currency_conversion;   // preço mostrado em outra moeda: vale o valor de origem
    return ["kv_pago", { p: { id: o.id, ref: o.client_reference_id ?? null, centavos: c?.amount_total ?? o.amount_total ?? 0, moeda: c?.source_currency ?? o.currency ?? null, intent: num(o.payment_intent), pago: o.payment_status === "paid", real: ev.livemode === true } }];
  }
  if (ev.type === "charge.refunded" && o.refunded === true) return ["kv_estorno", { p_intent: num(o.payment_intent) ?? "" }];
  if (ev.type === "charge.dispute.created") return ["kv_estorno", { p_intent: num(o.payment_intent) ?? "" }];
  return null;
}
