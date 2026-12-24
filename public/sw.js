// Só avisos do celular. Não guarda páginas: o jogo sempre abre a versão mais nova.
importScripts("i18n/motor.js");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// o banco manda o aviso em português; se o jogo está em inglês neste aparelho, traduz antes de mostrar
async function noIdioma(textos) {
  try {
    const l = await (await caches.open("kv-idioma")).match(new URL("idioma", self.registration.scope).href); if (!l || (await l.text()) !== "en") return textos;
    const r = await fetch("i18n/en.json"); if (!r.ok) return textos;
    return textos.map(self.kvMotor.criar(await r.json()));
  } catch { return textos; }
}
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch { d = { title: "KageVillage", body: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    // com o jogo aberto na frente o aviso já aparece dentro dele (no iPhone o sistema exige mostrar sempre)
    const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (d.kind !== "teste" && !/iPhone|iPad|Macintosh.*Safari(?!.*Chrome)/.test(self.navigator.userAgent) && abertas.some((c) => c.visibilityState === "visible")) return;
    const [title, body] = await noIdioma([d.title || "KageVillage", d.body || ""]);
    await self.registration.showNotification(title, { body, tag: "kv-" + (d.kind || "geral"), renotify: true, icon: "icone-192.png", badge: "icone-mono.png", data: { url: d.url } });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: "window", includeUncontrolled: true }), c = l.find((x) => x.url.startsWith(self.registration.scope));
    if (c) { await c.focus(); if ("navigate" in c) await c.navigate(url).catch(() => {}); } else await self.clients.openWindow(url);
  })());
});
