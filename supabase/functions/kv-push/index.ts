// Envia os avisos do celular que estão na fila. Não recebe nada de quem chama: só esvazia a fila que o banco montou.
// @ts-ignore arquivo JavaScript puro
import { envia, novasChaves } from "./webpush.js";
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, SITE = "https://kagevillage.com/"; // contato pedido pelos serviços de aviso; o link do aviso é relativo e abre no endereço em que o jogador ligou os avisos
async function rpc(fn: string, args: unknown) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const TITULO: Record<string, string> = { guerra: "Notícias da guerra", missao: "Seus ninjas voltaram", exame: "Exame Chunin", pais: "Ameaças e raids", negocio: "Negócios e leilões", teste: "Avisos ligados" };
const LINK: Record<string, string> = { guerra: "guerra/", missao: "missoes/", exame: "exame/", pais: "obra/", negocio: "negocios/", teste: "perfil/" };
// o aviso abre a tela certa quando todos os textos falam da mesma coisa
const TELAS: [RegExp, string][] = [[/Grande Guerra/, "grande-guerra/"], [/raid/i, "raid/"], [/Terra conquistada|Terra perdida|terras? raras?|\bposto\b|\bcarga\b|Derrota em/i, "terras/"], [/^Saiu da forja/, "forja/"]];
const destino = (k: string, t: string[]) => TELAS.find(([r]) => t.length > 0 && t.every((x) => r.test(x)))?.[1] ?? LINK[k] ?? "./";
type Item = { endpoint: string; p256dh: string; auth: string; kind: string; n: number; village: string; texts: string[] };

Deno.serve(async () => {
  try {
    let { keys, items } = await rpc("kv_push_take", {}) as { keys: { pub: string | null; priv: unknown }; items: Item[] };
    if (!keys.pub) { const k = await novasChaves(); keys = await rpc("kv_push_keys_init", { p_pub: k.pub, p_priv: k.priv }); }
    const mortos: string[] = [];
    await Promise.all(items.map(async (x) => {
      const vira = x.texts.some((t) => t.includes("Temporada 1"));   // o recomeço vai na mesma chave dos exames, com título próprio
      const mais = x.n > x.texts.length ? `\ne mais ${x.n - x.texts.length}` : "";
      try { const s = await envia(x, { kind: x.kind, title: `${vira ? "Temporada 1" : TITULO[x.kind] ?? "KageVillage"} · ${x.village}`, body: x.texts.join("\n") + mais, url: vira ? "./" : destino(x.kind, x.texts) }, keys, SITE); if (s === 404 || s === 410) mortos.push(x.endpoint); else if (s >= 400) console.warn("aviso recusado", s); }
      catch (e) { console.warn("aviso falhou", (e as Error).message); }
    }));
    if (mortos.length) await rpc("kv_push_drop", { p_endpoints: mortos });
    return new Response("ok");
  } catch (e) { console.error((e as Error).message); return new Response("erro", { status: 500 }); }
});
