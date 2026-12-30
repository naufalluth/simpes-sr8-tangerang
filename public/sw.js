// SIMPES SR 8 True Offline-First PWA Service Worker (v2)
// Security Invariant: /api/*, non-GET, and cross-origin requests are STRICTLY NetworkOnly
const SHELL_CACHE = "simpes-sr8-shell-v2";
const STATIC_CACHE = "simpes-sr8-static-v2";
const ACTIVE_CACHES = [SHELL_CACHE, STATIC_CACHE];

const PRECACHE_URLS = [
  "/offline",
  "/scan",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          const response = await fetch(url, { cache: "reload" });
          if (response.ok && !response.redirected) {
            await cache.put(url, response.clone());
          }
        }),
      );
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.includes(key))
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (data.type === "CLEAR_APP_CACHES") {
    event.waitUntil(caches.delete(SHELL_CACHE));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept non-GET or cross-origin requests
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // SECURITY INVARIANT: All /api/* routes are strictly NetworkOnly
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request));
    return;
  }

  // Static immutable assets (_next/static/* and /icons/*): Cache-First
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      }),
    );
    return;
  }

  // HTML Navigation: Network-First with ignoreSearch shell fallback -> /offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (
            response.ok &&
            !response.redirected &&
            url.pathname !== "/login"
          ) {
            const cloned = response.clone();
            caches
              .open(SHELL_CACHE)
              .then((cache) => cache.put(url.pathname, cloned))
              .catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const matched = await caches.match(request, { ignoreSearch: true });
          if (matched) return matched;
          const byPath = await caches.match(url.pathname);
          if (byPath) return byPath;
          const offlineFallback = await caches.match("/offline");
          return offlineFallback ?? Response.error();
        }),
    );
    return;
  }

  // Other GET same-origin assets (manifest, etc.): Network-First with cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && !response.redirected) {
          const cloned = response.clone();
          caches
            .open(SHELL_CACHE)
            .then((cache) => cache.put(request, cloned))
            .catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
