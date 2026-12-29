// SIMPES SR 8 PWA Service Worker
// Security Invariant: /api/* is STRICTLY NetworkOnly (never cached in Cache Storage)
const STATIC_CACHE = "simpes-sr8-shell-v1";
const APP_SHELL_URLS = ["/", "/scan", "/students", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL_URLS)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept non-GET or cross-origin requests
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // SECURITY RULE: All /api/* routes MUST be NetworkOnly — zero API caching in Cache Storage
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request));
    return;
  }

  // Network-first with static shell fallback for navigation & static assets
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (url.pathname.startsWith("/_next/static/") || APP_SHELL_URLS.includes(url.pathname))) {
          const cloned = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, cloned)).catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
