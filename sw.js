/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v16.2 — ZERO-STALE-CACHE PWA SERVICE WORKER
 * Tự động xóa sạch mọi bộ nhớ đệm cũ (v15.9 / v16.0) ngay khi kích hoạt,
 * luôn tải trực tiếp HTML/JS/CSS mới nhất từ mạng (no-store) để không bao giờ
 * dính code cũ trên Cốc Cốc / Chrome / Safari Điện thoại & Máy tính!
 * ========================================================================== */

const SW_VERSION = 'tamn-pwa-v16.2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.clients.claim();
      const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of allClients) {
        try {
          client.postMessage({ type: 'TAMN_SW_ACTIVATED', version: '16.2' });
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

  // Không can thiệp các API đám mây / YouTube / WebRTC bên ngoài
  if (url.origin !== self.location.origin) return;

  // Luôn ưu tiên tải thẳng từ máy chủ với cache: 'no-store' để 100% không dính bản cũ!
  event.respondWith(
    fetch(req, { cache: 'no-store' }).catch(() => caches.match(req))
  );
});
