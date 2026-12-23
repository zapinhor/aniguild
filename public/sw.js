// Só avisos do celular. Não guarda páginas: o jogo sempre abre a versão mais nova.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch { d = { title: "KageVillage", body: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    // com o jogo aberto na frente o aviso já aparece dentro dele (no iPhone o sistema exige mostrar sempre)
    const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (d.kind !== "teste" && !/iPhone|iPad|Macintosh.*Safari(?!.*Chrome)/.test(self.navigator.userAgent) && abertas.some((c) => c.visibilityState === "visible")) return;
    await self.registration.showNotification(d.title || "KageVillage", { body: d.body || "", tag: "kv-" + (d.kind || "geral"), renotify: true, icon: "icone-192.png", badge: "icone-mono.png", data: { url: d.url } });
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
