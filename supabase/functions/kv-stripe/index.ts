// Recebe os avisos de pagamento do Stripe e chama o banco. Só aceita aviso assinado; quem chama não escolhe nada.
// Segredos (painel do Supabase, nunca no repositório): STRIPE_WEBHOOK_SECRET e, só durante os testes, STRIPE_WEBHOOK_SECRET_TESTE.
// @ts-ignore arquivo JavaScript puro
import { confere, pedido } from "./stripe.js";
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const cru = await req.text(), sig = req.headers.get("stripe-signature");
  if (cru.length > 300_000) return new Response("grande demais", { status: 413 });
  const real = await confere(cru, sig, Deno.env.get("STRIPE_WEBHOOK_SECRET")), teste = !real && await confere(cru, sig, Deno.env.get("STRIPE_WEBHOOK_SECRET_TESTE"));
  if (!real && !teste) return new Response("assinatura inválida", { status: 400 });
  try {
    const ev = JSON.parse(cru); if ((ev.livemode === true) !== real) return new Response("modo trocado", { status: 400 });
    const x = pedido(ev); if (!x) return new Response("ignorado");
    const r = await fetch(`${URL_}/rest/v1/rpc/${x[0]}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(x[1]) });
    if (!r.ok) throw new Error(`${x[0]}: ${r.status}`);   // o Stripe tenta de novo sozinho
    return new Response(await r.text());
  } catch (e) { console.error((e as Error).message); return new Response("erro", { status: 500 }); }
});
