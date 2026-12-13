const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {WorkerGlobalScope} */ (self));
const CACHE_VERSION = 'v8-single-app-shell';
const STATIC_CACHE = `character-counter-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `character-counter-runtime-${CACHE_VERSION}`;
const CORE_ASSETS = ['/', '/index.html'];
const MAX_RUNTIME_ITEMS = 160;

worker.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => undefined));
  worker.skipWaiting();
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key.startsWith('character-counter-') && ![STATIC_CACHE, RUNTIME_CACHE].includes(key))
        .map((key) => caches.delete(key)),
    )),
  );
  worker.clients.claim();
});

function isApiRequest(url) {
  return url.pathname.startsWith('/api/') || url.pathname === '/health' || url.pathname === '/ready';
}

function shouldRuntimeCache(request) {
  const url = new URL(request.url);
  if (request.method !== 'GET') return false;
  if (url.origin !== worker.location.origin) {
    return false;
  }
  if (isApiRequest(url)) return false;
  return ['image', 'font', 'style', 'script'].includes(request.destination)
    || /\.(png|jpe?g|webp|avif|svg|gif|woff2?|css|js)$/i.test(url.pathname);
}

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxItems) return;
  await Promise.all(keys.slice(0, keys.length - maxItems).map((key) => cache.delete(key)));
}

async function staleWhileRevalidate(request) {
  const cached = await caches.match(request);
  const networkFetch = fetch(request)
    .then(async (response) => {
      if (response && response.ok && response.type === 'basic') {
        const copy = response.clone();
        const cache = await caches.open(RUNTIME_CACHE);
        await cache.put(request, copy);
        await trimCache(RUNTIME_CACHE, MAX_RUNTIME_ITEMS);
      }
      return response;
    })
    .catch(() => cached);
  return cached || networkFetch;
}

async function networkFirstAsset(request) {
  const cached = await caches.match(request);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response && response.ok && response.type === 'basic') {
      const cache = await caches.open(RUNTIME_CACHE);
      await cache.put(request, response.clone());
      await trimCache(RUNTIME_CACHE, MAX_RUNTIME_ITEMS);
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

async function networkFirstNavigation(request) {
  const key = '/index.html';
  try {
    const response = await fetch(request);
    if (response?.ok) {
      const cache = await caches.open(STATIC_CACHE);
      await cache.put(key, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(key)) || Response.error();
  }
}

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (isApiRequest(url)) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }
  if (!shouldRuntimeCache(request)) return;
  if (request.destination === 'image' || /\.(png|jpe?g|webp|avif|svg|gif)$/i.test(url.pathname)) {
    event.respondWith(networkFirstAsset(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
