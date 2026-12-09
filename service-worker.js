"use strict";

const CACHE = "app-palestra-v68";
const CORE = [
  "./",
  "./index.html",
  "./styles.css?v=68",
  "./liquid-glass.css?v=68",
  "./app.js?v=68",
  "./scheda-iniziale.json",
  "./manifest.webmanifest",
];
const OPTIONAL = [
  "./assets/illustrazioni/catalogo.json",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/fonts/space-grotesk-latin-wght-normal.woff2",
  "./assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const fresh = (urls) => Promise.all(urls.map((url) => cache.add(new Request(url, { cache: "reload" }))));
    // Solo i file essenziali bloccano l'installazione; il resto è best-effort (un file mancante online non deve rompere l'app).
    await fresh(CORE);
    await Promise.allSettled(OPTIONAL.map((url) => cache.add(new Request(url, { cache: "reload" }))));
    try {
      const catalogUrl = new URL("./assets/illustrazioni/catalogo.json", self.registration.scope).href;
      const response = await cache.match(catalogUrl);
      const catalog = response ? await response.json() : [];
      if (Array.isArray(catalog) && catalog.every((item) =>
        item && typeof item.src === "string" &&
        /^\.\/assets\/illustrazioni\/[a-z0-9-]+\.svg$/.test(item.src) &&
        (item.thumb === undefined || /^\.\/assets\/illustrazioni\/[a-z0-9-]+\.svg$/.test(item.thumb))
      )) {
        await Promise.allSettled(catalog.flatMap((item) => (item.thumb ? [item.src, item.thumb] : [item.src]))
          .map((url) => cache.add(new Request(url, { cache: "reload" }))));
      }
    } catch (error) { /* catalogo non disponibile: le immagini si caricano dalla rete */ }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("app-palestra-") && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope)) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(new URL("./index.html", self.registration.scope).href)
      )
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
