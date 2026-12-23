// Aviso para o navegador (Web Push): mensagem cifrada para o aparelho (RFC 8291) e carimbo do remetente (VAPID, RFC 8292), só com WebCrypto.
const te = new TextEncoder();
export const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const junta = (...l) => { const o = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
const hmac = async (k, d) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), d));
const P256 = { name: "ECDH", namedCurve: "P-256" }, DSA = { name: "ECDSA", namedCurve: "P-256" };

export async function novasChaves() {
  const k = await crypto.subtle.generateKey(DSA, true, ["sign", "verify"]);
  return { pub: b64u(await crypto.subtle.exportKey("raw", k.publicKey)), priv: await crypto.subtle.exportKey("jwk", k.privateKey) };
}
export async function cifra(texto, p256dh, auth) {
  const deles = un64(p256dh), sal = crypto.getRandomValues(new Uint8Array(16)), eu = await crypto.subtle.generateKey(P256, true, ["deriveBits"]), minha = new Uint8Array(await crypto.subtle.exportKey("raw", eu.publicKey));
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", deles, P256, false, []) }, eu.privateKey, 256));
  const ikm = await hmac(await hmac(un64(auth), comum), junta(te.encode("WebPush: info\0"), deles, minha, new Uint8Array([1])));
  const prk = await hmac(sal, ikm), cek = (await hmac(prk, te.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16), nonce = (await hmac(prk, te.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);
  const corpo = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), junta(te.encode(texto), new Uint8Array([2]))));
  return junta(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, corpo);
}
export async function carimbo(endpoint, keys, site) {
  const parte = (o) => b64u(te.encode(JSON.stringify(o))), dados = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: site });
  const k = await crypto.subtle.importKey("jwk", { ...keys.priv, key_ops: ["sign"] }, DSA, false, ["sign"]);
  return `vapid t=${dados}.${b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, te.encode(dados)))}, k=${keys.pub}`;
}
export async function envia(sub, msg, keys, site) {
  const r = await fetch(sub.endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(10000), body: await cifra(JSON.stringify(msg), sub.p256dh, sub.auth),
    headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: msg.kind === "guerra" ? "high" : "normal", Authorization: await carimbo(sub.endpoint, keys, site) } });
  await r.body?.cancel(); return r.status;
}
