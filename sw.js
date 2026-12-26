// Service Worker: hält die App offline verfügbar.
// Bei jeder neuen Version der App die Nummer hier erhöhen.
const CACHE = 'spieltisch-v18';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

// Holt eine Datei frisch vom Server: der Zeitstempel umgeht den Zwischenspeicher
// von GitHub Pages (bis zu 10 Minuten) und den des Browsers.
const fresh = url => {
  const u = new URL(url, location.href);
  u.searchParams.set('t', Date.now());
  return fetch(u.href, { cache: 'no-store' });
};

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fresh(f).then(r => { if (!r.ok) throw new Error(f); return c.put(f, r); })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || req.url.endsWith('.html') || req.url.endsWith('/');
  if (isPage) {
    // Seite: immer zuerst aus dem Netz (neueste Version), offline aus dem Speicher.
    e.respondWith(
      fresh('./index.html')
        .then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); } return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Bilder usw.: aus dem Speicher, im Hintergrund aktualisieren.
  e.respondWith(
    caches.open(CACHE).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fresh(req.url).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })
  );
});
