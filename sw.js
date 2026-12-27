/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v23.0 — ASTRYX AVIATION PWA SERVICE WORKER
 * Precaches same-origin AppShell, Astryx CSS, 44 Vietnamese+IPA .woff2 fonts,
 * and core scripts into tamn-pwa-v23.0 while ALWAYS preserving transformers-cache.
 * ========================================================================== */

const SW_VERSION = 'tamn-pwa-v23.0';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css?v=23.0',
  './manifest.json?v=23.0',
  './styles/fonts.css?v=23.0',
  './styles/astryx-reset.css?v=23.0',
  './styles/astryx-tokens.css?v=23.0',
  './styles/astryx-base.css?v=23.0',
  './styles/aviation-theme.css?v=25.2',
  './styles/aviation-motifs.css?v=25.2',
  './styles/fonts/inter-greek-400-normal.woff2',
  './styles/fonts/inter-greek-500-normal.woff2',
  './styles/fonts/inter-greek-600-normal.woff2',
  './styles/fonts/inter-greek-700-normal.woff2',
  './styles/fonts/inter-vietnamese-400-normal.woff2',
  './styles/fonts/inter-vietnamese-500-normal.woff2',
  './styles/fonts/inter-vietnamese-600-normal.woff2',
  './styles/fonts/inter-vietnamese-700-normal.woff2',
  './styles/fonts/inter-latin-ext-400-normal.woff2',
  './styles/fonts/inter-latin-ext-500-normal.woff2',
  './styles/fonts/inter-latin-ext-600-normal.woff2',
  './styles/fonts/inter-latin-ext-700-normal.woff2',
  './styles/fonts/inter-latin-400-normal.woff2',
  './styles/fonts/inter-latin-500-normal.woff2',
  './styles/fonts/inter-latin-600-normal.woff2',
  './styles/fonts/inter-latin-700-normal.woff2',
  './styles/fonts/montserrat-vietnamese-400-normal.woff2',
  './styles/fonts/montserrat-vietnamese-500-normal.woff2',
  './styles/fonts/montserrat-vietnamese-600-normal.woff2',
  './styles/fonts/montserrat-vietnamese-700-normal.woff2',
  './styles/fonts/montserrat-latin-ext-400-normal.woff2',
  './styles/fonts/montserrat-latin-ext-500-normal.woff2',
  './styles/fonts/montserrat-latin-ext-600-normal.woff2',
  './styles/fonts/montserrat-latin-ext-700-normal.woff2',
  './styles/fonts/montserrat-latin-400-normal.woff2',
  './styles/fonts/montserrat-latin-500-normal.woff2',
  './styles/fonts/montserrat-latin-600-normal.woff2',
  './styles/fonts/montserrat-latin-700-normal.woff2',
  './styles/fonts/jetbrains-mono-greek-400-normal.woff2',
  './styles/fonts/jetbrains-mono-greek-500-normal.woff2',
  './styles/fonts/jetbrains-mono-greek-600-normal.woff2',
  './styles/fonts/jetbrains-mono-greek-700-normal.woff2',
  './styles/fonts/jetbrains-mono-vietnamese-400-normal.woff2',
  './styles/fonts/jetbrains-mono-vietnamese-500-normal.woff2',
  './styles/fonts/jetbrains-mono-vietnamese-600-normal.woff2',
  './styles/fonts/jetbrains-mono-vietnamese-700-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-ext-400-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-ext-500-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-ext-600-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-ext-700-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-400-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-500-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-600-normal.woff2',
  './styles/fonts/jetbrains-mono-latin-700-normal.woff2',
  './config.js?v=23.0',
  './aviation_astryx_v23.js?v=25.2',
  './khophim_listening_v23.js?v=23.0',
  './app.js?v=25.2',
  './cloud_sync_v13.js?v=25.2',
  './ai_hydrogen_v13.js?v=23.0',
  './grammar_home_v13.js?v=25.2',
  './writing_v13.js?v=23.0',
  './reading_lnp_v13.js?v=25.2',
  './listening_admin_v14.js?v=25.2',
  './speaking_lnp_v17.js?v=23.0',
  './whisper_live_worker_v18.js',
  './exams_center_v21.js?v=23.0',
  './games_vocab_srs_v21.js?v=25.2',
  './games_arcade_v13.js?v=25.2',
  './three.min.js?v=25.2',
  './games_webgl_3d_v25.js?v=25.2',
  './games_3d_engine_v24.js?v=25.2',
  './lounge_video_v21.js?v=25.2',
  './courses_data_v24.js?v=25.2',
  './courses_studio_v24.js?v=25.2',
  './seasonal_themes_v24.js?v=25.2',
  './session_integrity_v20.js?v=23.0',
  './mascot-hippo-cow.webp?v=18.0',
  './favicon.ico',
  './favicon-48x48.png',
  './favicon-96x96.png',
  './favicon-144x144.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SW_VERSION);
      const validKeys = new Set(
        PRECACHE_ASSETS.map((u) => {
          const parsed = new URL(u, self.registration.scope);
          return parsed.pathname + parsed.search;
        })
      );
      const existingReqs = await cache.keys();
      await Promise.allSettled(
        existingReqs
          .filter((r) => {
            const parsed = new URL(r.url);
            return !validKeys.has(parsed.pathname + parsed.search);
          })
          .map((r) => cache.delete(r))
      );
      await Promise.allSettled(
        PRECACHE_ASSETS.map(async (assetUrl) => {
          const res = await fetch(assetUrl, { cache: 'no-cache' });
          if (res && res.ok) {
            await cache.put(assetUrl, res.clone());
          }
        })
      );
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== 'transformers-cache' && k !== SW_VERSION)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
      const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of allClients) {
        try {
          client.postMessage({ type: 'TAMN_SW_ACTIVATED', version: '23.0' });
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

  /* External APIs (media catalog, proxy, sync, AI) pass through untouched */
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(SW_VERSION).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      } catch (err) {
        const exact = await caches.match(req);
        if (exact) return exact;
        const loose = await caches.match(req, { ignoreSearch: true });
        if (loose) return loose;
        throw err;
      }
    })()
  );
});
