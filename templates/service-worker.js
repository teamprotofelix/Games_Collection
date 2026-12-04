const CACHE = 'eon-games-portal-$revision';
const scope = self.registration.scope;
const core = $core;
const optional = $optional;
const files = new Set([...core, ...optional].map(path => new URL(path, scope).href));
const home = new URL('index.html', scope).href;
const request = url => new Request(new URL(url, scope), { cache: 'reload' });

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(core.map(request));
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Optional downloads cannot prevent the shell from installing or taking control.
    const queue = [...optional];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const path = queue.shift();
        try { await cache.add(request(path)); }
        catch { /* Runtime requests retry missing assets. */ }
      }
    }));
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE &&
      /^(eon|moip)-games-portal-/.test(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request: incoming } = event;
  const url = new URL(incoming.url);
  if (incoming.method !== 'GET' || !url.href.startsWith(scope)) return;
  const key = url.pathname === new URL(scope).pathname ? home : url.origin + url.pathname;
  if (!files.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
    const response = await fetch(incoming);
    if (response.ok) {
      try { await cache.put(key, response.clone()); }
      catch { /* Storage quotas must not block online use. */ }
    }
    return response;
  })());
});
