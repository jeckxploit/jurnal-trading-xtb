/* Service worker ringan untuk Jurnal Trading XTB.
 * Versi cache: naikkan angka di bawah setiap kali aset inti berubah. */
const CACHE_VERSION = "v3";
const CACHE_NAME = `jurnal-xtb-${CACHE_VERSION}`;
const STATIC_CACHE = `${CACHE_NAME}-static`;

const PRECACHE = [
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("jurnal-xtb-") && key !== STATIC_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      try {
        await cache.put(request, response.clone());
      } catch (error) {
        console.warn("[sw] Gagal menyimpan aset ke cache:", error);
      }
    }
    return response;
  } catch (error) {
    const fallback = await cache.match(request);
    if (fallback) return fallback;
    throw error;
  }
}

async function networkNavigation(request) {
  try {
    const response = await fetch(request);
    // Jangan cache HTML navigasi: chunk Next.js berubah tiap deploy.
    return response;
  } catch {
    const cache = await caches.open(STATIC_CACHE);
    const offline = await cache.match("/offline.html");
    if (offline) return offline;
    return Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Jangan ganggu endpoint dinamis/aksi.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/evaluasi/export") ||
    url.pathname.startsWith("/_next/data/")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkNavigation(request));
    return;
  }

  // Biarkan chunk Next.js mengikuti URL dan cache immutable dari deployment.
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/offline.html"
  ) {
    event.respondWith(cacheFirst(request));
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
