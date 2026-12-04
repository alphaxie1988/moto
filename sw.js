/* Service worker: lets the game install to the home screen and run offline.
   No hand-kept file list: it reads index.html and caches whatever local files it references
   (scripts and styles carry ?v= versions), so a release only needs the usual ?v= bump.
   - Page (navigation): network first, so a new release shows up as soon as you're online; cache when offline.
   - Versioned local files and Google Fonts: cache first (a new ?v= is a new URL).
   - Google Analytics and anything else: straight to the network, never cached. */
const CACHE = 'lr-cache-1';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const EXTRA = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];

// Local files referenced by index.html (src= / href=), resolved against the site root.
function assetsIn(html) {
  const urls = new Set();
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const u = new URL(m[1], self.registration.scope);
    if (u.origin === self.location.origin) urls.add(u.href);
  }
  return [...urls];
}

// Cache the page plus everything it needs, then drop old versions of local files.
async function refresh(html) {
  const cache = await caches.open(CACHE);
  const keep = new Set([...assetsIn(html), ...EXTRA.map((p) => new URL(p, self.registration.scope).href)]);
  await Promise.all([...keep].map(async (u) => {
    if (await cache.match(u)) return;
    try { const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch (e) { /* offline: try next time */ }
  }));
  for (const req of await cache.keys()) {
    const u = new URL(req.url);
    if (u.origin === self.location.origin && !keep.has(u.href)) await cache.delete(req);
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const r = await fetch('./', { cache: 'no-cache' });
    const html = await r.clone().text();
    await (await caches.open(CACHE)).put(new URL('./', self.registration.scope).href, r);
    await refresh(html);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    const home = new URL('./', self.registration.scope).href;
    e.respondWith((async () => {
      try {
        const r = await fetch(req, { cache: 'no-cache' });
        if (r.ok) {
          const html = await r.clone().text();
          await (await caches.open(CACHE)).put(home, r.clone());
          e.waitUntil(refresh(html));
        }
        return r;
      } catch (err) {
        return (await caches.match(home)) || Response.error();
      }
    })());
    return;
  }

  const local = url.origin === self.location.origin;
  if (!local && !FONT_HOSTS.includes(url.hostname)) return;   // analytics etc.: network only
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok || r.type === 'opaque') (await caches.open(CACHE)).put(req, r.clone());
    return r;
  })());
});
