// Lutrish has no offline mode: study data is never cached. The worker keeps
// one static page, shown when the app is opened (or a page is loaded) with
// no connection, in place of the browser's own error page.

const OFFLINE_PAGE = "/mat-ket-noi.html";
// Bump the version whenever mat-ket-noi.html changes, or installed apps keep
// showing the old page.
const CACHE = "lutrish-mat-ket-noi-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE_PAGE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
      // Starts page loads while the worker boots, so it adds no delay online.
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  // Only page loads; everything else goes to the network untouched.
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) ?? (await fetch(event.request));
      } catch {
        return (await caches.match(OFFLINE_PAGE)) ?? Response.error();
      }
    })(),
  );
});
