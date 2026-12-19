const STATIC_CACHE = 'portfolio-static-v1';
const PAGE_CACHE = 'portfolio-pages-v1';
const ATLAS_CACHE = 'portfolio-sticker-atlas-v1';
const STATIC_PREFIXES = ['/_astro/', '/fonts/', '/logos/', '/projects/'];
const STATIC_PATHS = new Set(['/favicon.svg', '/favicon.ico']);

function isStaticAsset(pathname) {
  return (
    STATIC_PATHS.has(pathname) || STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    throw error;
  }
}

async function cacheUrls(urls) {
  const staticCache = await caches.open(STATIC_CACHE);
  const pageCache = await caches.open(PAGE_CACHE);

  await Promise.all(
    urls.map(async (rawUrl) => {
      let url;
      try {
        url = new URL(rawUrl, self.location.origin);
      } catch {
        return;
      }

      if (url.origin !== self.location.origin || url.pathname === '/sw.js') {
        return;
      }

      const request = new Request(url.href, { credentials: 'same-origin' });
      const isStatic = isStaticAsset(url.pathname);
      const cache = isStatic ? staticCache : pageCache;
      const existing = await cache.match(request);
      if (existing) {
        return;
      }

      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response.clone());
        }
      } catch {
        // Warm-up is best effort; the page already has these resources.
      }
    }),
  );
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const currentCaches = new Set([STATIC_CACHE, PAGE_CACHE, ATLAS_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('portfolio-') && !currentCaches.has(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_URLS' || !Array.isArray(data.urls)) {
    return;
  }

  const urls = data.urls.filter((url) => typeof url === 'string');
  event.waitUntil(cacheUrls(urls));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
