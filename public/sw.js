// Opens the app without a signal, and fast on a weak one. The page: the network for a moment, then the saved copy.
// Data files: the saved copy at once, refreshed for the next visit (the app adds the newest days itself).
// Build files have the content hash in their name, so a saved copy is always right. NASA requests are not touched
// (the app keeps the farmer's places itself, src/lib/power/saved.ts).
const CACHE = "ft-app-1";

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(["/", "/data/points.json", "/data/kostanay.json"]))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const fresh = fetch(request).then((r) => {
    if (r.ok) cache.put(key, r.clone());
    return r;
  });
  if (!saved) return fresh;
  const late = new Promise((resolve) => setTimeout(() => resolve(saved), 800));
  return Promise.race([fresh.catch(() => saved), late]);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const r = await fetch(request);
  if (r.ok) cache.put(request, r.clone());
  return r;
}

async function savedFirst(request, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const fresh = fetch(request).then((r) => {
    if (r.ok) cache.put(key, r.clone());
    return r;
  });
  if (!saved) return fresh;
  fresh.catch(() => undefined);
  return saved;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/_next/static/")) e.respondWith(cacheFirst(e.request));
  // Only the app itself is saved under "/"; other pages (/pitch) go to the network and never replace it.
  else if (e.request.mode === "navigate") {
    if (url.pathname === "/") e.respondWith(networkFirst(e.request, "/"));
  }
  else if (url.pathname.startsWith("/data/")) e.respondWith(savedFirst(e.request, url.pathname));
});
