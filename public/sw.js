// Opens the site without internet. Registered only when the student turns it on in Settings (src/offline.ts fills the cache).
// The page and its pictures always come from the network first, so a saved copy never hides an update.
// Only /assets/ is read from the copy first: those names change whenever their content does.
const CACHE = "medquest.offline.v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname === "/offline.json") return;
  const page = request.mode === "navigate";
  const saved = () => caches.open(CACHE).then((c) => c.match(page ? "/index.html" : url.pathname, { ignoreVary: true }));
  e.respondWith(
    url.pathname.startsWith("/assets/")
      ? saved().then((r) => r || fetch(request))
      : fetch(request).catch(async (error) => { const r = await saved(); if (r) return r; throw error; }),
  );
});
