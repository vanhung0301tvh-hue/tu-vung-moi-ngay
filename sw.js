/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v18.0 — ZERO-STALE-CACHE PWA SERVICE WORKER
 * Xóa sạch mọi cache giao diện cũ (giữ nguyên transformers-cache để mô hình
 * nhận diện giọng nói AI mở tức thì <0.25s không cần tải lại!)
 * ========================================================================== */

const SW_VERSION = 'tamn-pwa-v19.0';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== 'transformers-cache').map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== 'transformers-cache').map((k) => caches.delete(k)));
      await self.clients.claim();
      const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of allClients) {
        try {
          client.postMessage({ type: 'TAMN_SW_ACTIVATED', version: '19.0' });
        } catch (e) {}
      }
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req, { cache: 'no-store' }).catch(() => caches.match(req))
  );
});
