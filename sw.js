/* Offline play (service worker). After the first visit the whole game, its fonts and icons come from
   this cache, so it runs with no connection.
   VERSION: change it to ship an update (tools/sw-version.sh sets it from the game files).
   Players then see "New version, tap to update"; the page never reloads during a fight. */
const VERSION = 'e4f7a898b2';
const CACHE = 'fath-al-sham-' + VERSION;
const FONT_CACHE = 'fath-al-sham-fonts-v1';   // fonts do not change with the game, so they keep their own cache
const CORE = ['./', 'index.html', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// every script and stylesheet named in index.html, so no file list has to be kept by hand
async function pageFiles() {
  const res = await fetch('index.html', { cache: 'no-cache' });
  const html = await res.text();
  const local = [], outside = [];
  for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    const u = m[1];
    if (/^https?:/.test(u)) { if (/fonts\.googleapis\.com\/css/.test(u)) outside.push(u); }
    else if (!/^(mailto|data):/.test(u)) local.push(u);
  }
  return { local, outside };
}
// a Google Fonts stylesheet and every font file it points to
async function cacheFonts(cssUrl) {
  const fc = await caches.open(FONT_CACHE);
  const res = await fetch(cssUrl, { mode: 'cors' }); if (!res.ok) return;
  await fc.put(cssUrl, res.clone());
  const css = await res.text();
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m => m[1]);
  await Promise.all(urls.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && fc.put(u, r)).catch(() => {})));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const { local, outside } = await pageFiles();
    await c.addAll([...new Set(CORE.concat(local))].map(u => new Request(u, { cache: 'no-cache' })));
    await Promise.all(outside.map(u => cacheFonts(u).catch(() => {})));
    // the first install takes over at once; an update waits until the player taps "update"
    if (!self.registration.active) self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== FONT_CACHE && k.startsWith('fath-al-sham-')) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); if (e.data === 'version' && e.source) e.source.postMessage({ version: VERSION }); });

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // fonts: from the cache, else the network (and keep a copy)
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(FONT_CACHE).then(async fc => {
      const hit = await fc.match(req, { ignoreVary: true }); if (hit) return hit;
      try { const r = await fetch(req); if (r.ok || r.type === 'opaque') fc.put(req, r.clone()); return r; } catch (_) { return new Response('', { status: 504 }); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // the game: from this version's cache (dev query strings ignored), else the network
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('index.html') : null);
    if (hit) return hit;
    try { const r = await fetch(req); if (r.ok && !url.pathname.includes('/audio/voice/')) c.put(req, r.clone()); return r; }
    catch (_) { return new Response('', { status: 504 }); }
  })());
});
