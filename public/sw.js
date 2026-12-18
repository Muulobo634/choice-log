/* Choice Log Service Worker — ビルド連動キャッシュ管理とオフライン対応 */

const CACHE_PREFIX = 'choice-log-cache-';
// Vite ビルド時にコンテンツハッシュへ自動置換される（開発時フォールバックは 'dev'）
const CACHE_VERSION = '__SW_CACHE_VERSION__';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

// Vite ビルド時に出力された /assets/*.js と /assets/*.css が自動で埋め込まれる
const BUILT_ASSETS = /* __SW_BUILT_ASSETS__ */ [];

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/bisei-night-sky.webp',
  '/icons/icon-192.png',
  '/icons/apple-touch-icon.png',
  ...BUILT_ASSETS,
];

/**
 * Netlify の SPA フォールバック（存在しないパスに index.html を 200 で返す仕様）による
 * HTML の誤キャッシュを防ぐため、リクエスト種別と Content-Type の整合性を検証する。
 */
function isCacheableResponse(request, response) {
  if (!response || !response.ok || response.status !== 200) return false;
  if (response.type !== 'basic') return false;

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const pathname = new URL(request.url).pathname.toLowerCase();
  const isHtmlRequest =
    request.mode === 'navigate' ||
    pathname === '/' ||
    pathname.endsWith('.html');

  if (isHtmlRequest) {
    return contentType.includes('text/html');
  }

  // 非 HTML アセット要求に対して HTML（SPA フォールバック）が返った場合はキャッシュしない
  if (contentType.includes('text/html')) {
    return false;
  }

  if (
    request.destination === 'script' ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.mjs')
  ) {
    return contentType.includes('javascript');
  }

  if (request.destination === 'style' || pathname.endsWith('.css')) {
    return contentType.includes('text/css');
  }

  if (
    request.destination === 'image' ||
    /\.(webp|png|jpe?g|svg|ico|gif|avif)$/.test(pathname)
  ) {
    return contentType.includes('image/');
  }

  if (pathname.endsWith('.webmanifest') || pathname.endsWith('.json')) {
    return contentType.includes('json') || contentType.includes('manifest');
  }

  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  // 1. ページ遷移（HTML）：最新を優先し、オフライン時はキャッシュの /index.html を返す
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheableResponse(request, response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // 2. Vite ハッシュ付きビルド成果物（/assets/*）：内容不変のため Cache-First
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (isCacheableResponse(request, response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. その他の静的アセット（背景画像・アイコン・manifest 等）：Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (isCacheableResponse(request, response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
