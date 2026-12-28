const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {WorkerGlobalScope} */ (self));
const CACHE_VERSION = 'v10-offline';
const STATIC_CACHE = `character-counter-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `character-counter-runtime-${CACHE_VERSION}`;
const CORE_ASSETS = ['/'];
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
  return /^\/(?:api|health|ready|status)(?:\/|$)/i.test(url.pathname);
}

function isPublicAsset(url) {
  if (url.search) return false;
  return /^\/(?:(?:assets|backgrounds|demo|fonts|obs-art)\/[^?]+|[^/]+)\.(?:png|jpe?g|webp|avif|svg|gif|woff2?|css|js)$/i.test(url.pathname)
    && url.pathname !== '/sw.js';
}

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxItems) return;
  await Promise.all(keys.slice(0, keys.length - maxItems).map((key) => cache.delete(key)));
}

const immutablePath = /^\/assets\/(?:[\w-]+\/)*[\w.-]+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2?)$/i;

function pageKey(url) {
  const isPublic = /^\/(?:genshin-impact|honkai-star-rail|zenless-zone-zero|wuthering-waves|about|guides\/(?:obs-overlay|custom-counters)|tools\/50-50-calculator|showcase|terms|privacy|takedown)?$/.test(url.pathname);
  const language = url.searchParams.get('lang');
  const key = url.pathname + (language === 'en' ? '?lang=en' : '');
  return isPublic && (!language || language === 'vi' || language === 'en') ? key : null;
}

async function save(cacheName, key, response) {
  if (!response.ok || response.redirected || response.status === 206 ||
      /no-store|private/i.test(response.headers.get('Cache-Control') || '')) return;
  const copy = response.clone();
  const cache = await caches.open(cacheName);
  await cache.put(key, copy);
  if (cacheName === RUNTIME_CACHE) await trimCache(cacheName, MAX_RUNTIME_ITEMS);
}

function lookup(key) {
  return caches.match(key).catch(() => undefined);
}

async function primeFirstVisit(clientUrl, assets) {
  const url = new URL(clientUrl);
  if (url.origin !== worker.location.origin) return;
  const key = pageKey(url);
  const paths = assets.filter(path => typeof path === 'string' && immutablePath.test(path)).slice(0, 80);
  await Promise.allSettled(paths.map(async path => {
    if (await lookup(path)) return;
    const response = await fetch(path, { cache: 'force-cache' });
    if (response.type === 'basic') await save(RUNTIME_CACHE, path, response);
  }));
  if (key && !(await lookup(key))) {
    const response = await fetch(key);
    if (response.headers.get('content-type')?.includes('text/html')) await save(STATIC_CACHE, key, response);
  }
}

worker.addEventListener('message', event => {
  const { source, data } = event;
  if (source && 'url' in source && data?.type === 'first-visit' && Array.isArray(data.assets)) {
    event.waitUntil(primeFirstVisit(source.url, data.assets).catch(() => undefined));
  }
});

async function asset(event, immutable) {
  const { request } = event;
  const cached = await lookup(request);
  if (cached && immutable) return cached;
  const network = fetch(request).then(response => {
    if (response.type === 'basic') {
      event.waitUntil(save(RUNTIME_CACHE, request, response).catch(() => undefined));
    }
    return response;
  }).catch(() => cached || Response.error());
  if (cached && request.destination !== 'image') {
    event.waitUntil(network);
    return cached;
  }
  return network;
}

async function navigation(event, url) {
  const key = pageKey(url);
  try {
    const response = await fetch(event.request);
    if (key && url.pathname + url.search === key) {
      event.waitUntil(save(STATIC_CACHE, key, response).catch(() => undefined));
    }
    return response;
  } catch {
    const page = key ? await lookup(key) : undefined;
    return page || (await lookup('/')) || Response.error();
  }
}

worker.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (isApiRequest(url) || request.method !== 'GET' || url.origin !== worker.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(navigation(event, url));
  } else if (isPublicAsset(url)) {
    event.respondWith(asset(event, immutablePath.test(url.pathname)));
  }
});
