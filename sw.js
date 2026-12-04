const CACHE = 'eon-games-portal-7a0ff8977312';
const scope = self.registration.scope;
const core = [
  "./index.html",
  "./styles.css",
  "./theme.js",
  "./app.js",
  "./detail.js",
  "./data/games.js",
  "./manifest.webmanifest",
  "./assets/portal-hero.webp",
  "./assets/favicon.png",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-192.png",
  "./assets/icon-maskable-512.png",
  "./games/battles.html",
  "./games/striker.html",
  "./games/skill.html",
  "./games/rejection-legion.html",
  "./games/claim-match.html",
  "./games/cafe-bara.html",
  "./games/cafe-bara-danaka.html",
  "./games/ink-fist.html",
  "./games/ashen-frontier.html",
  "./games/witch.html",
  "./games/chrono.html",
  "./games/spider.html",
  "./games/starlight.html",
  "./games/dutchman.html",
  "./games/witch-heal.html"
];
const optional = [
  "./assets/covers/battles.webp",
  "./assets/covers/striker.webp",
  "./assets/covers/skill.webp",
  "./assets/covers/rejection-legion.webp",
  "./assets/covers/claim-match.webp",
  "./assets/covers/cafe-bara.webp",
  "./assets/covers/cafe-bara-danaka.webp",
  "./assets/covers/ink-fist.webp",
  "./assets/covers/ashen-frontier.webp",
  "./assets/covers/witch.webp",
  "./assets/covers/chrono.webp",
  "./assets/covers/spider.webp",
  "./assets/covers/starlight.webp",
  "./assets/covers/dutchman.webp",
  "./assets/covers/witch-heal.webp",
  "./assets/thumbs/battles.webp",
  "./assets/thumbs/striker.webp",
  "./assets/thumbs/skill.webp",
  "./assets/thumbs/rejection-legion.webp",
  "./assets/thumbs/claim-match.webp",
  "./assets/thumbs/cafe-bara.webp",
  "./assets/thumbs/cafe-bara-danaka.webp",
  "./assets/thumbs/ink-fist.webp",
  "./assets/thumbs/ashen-frontier.webp",
  "./assets/thumbs/witch.webp",
  "./assets/thumbs/chrono.webp",
  "./assets/thumbs/spider.webp",
  "./assets/thumbs/starlight.webp",
  "./assets/thumbs/dutchman.webp",
  "./assets/thumbs/witch-heal.webp",
  "./assets/details/witch-heal-full.webp",
  "./assets/sprites/cabinet.webp",
  "./assets/sprites/coin.webp",
  "./assets/sprites/dice.webp",
  "./assets/sprites/frames.json",
  "./assets/sprites/gamepad.webp",
  "./assets/sprites/gem.webp",
  "./assets/sprites/ghost.webp",
  "./assets/sprites/heart.webp",
  "./assets/sprites/robot.webp",
  "./assets/sprites/ship.webp",
  "./assets/sprites/slime.webp",
  "./assets/ink-dojo/brush.webp",
  "./assets/ink-dojo/mountains.webp",
  "./minigame/ink-dojo/fighter.js",
  "./minigame/ink-dojo/input.js",
  "./minigame/ink-dojo/main.js",
  "./minigame/ink-dojo/renderer.js",
  "./minigame/ink-dojo/world.js",
  "./vendor/three.core.min.js",
  "./vendor/three.module.min.js"
];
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
