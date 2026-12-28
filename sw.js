/* Offline support: the app shell is fetched fresh when online (so updates arrive
   by themselves) and served from the cache when offline. Supabase calls are never cached. */
const C = 'takomaru-v10';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  if (u.origin === location.origin) {
    // network first (with a short timeout), cache as fallback
    e.respondWith((async () => {
      const c = await caches.open(C);
      try {
        const net = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000))]);
        if (net && net.ok) c.put(r.mode === 'navigate' ? './index.html' : r, net.clone());
        return net;
      } catch (err) {
        return (await c.match(r.mode === 'navigate' ? './index.html' : r)) || (await c.match('./')) || Response.error();
      }
    })());
  } else if (u.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(n => { caches.open(C).then(c => c.put(r, n.clone())); return n; })));
  }
});
