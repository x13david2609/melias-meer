// Melias Meer – Offline-Speicher. Löscht nur eigene alte Versionen (beide Apps liegen unter derselben Adresse).
const P = 'melias-meer-', C = P + 'v14';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(['./', './index.html', './icon.png'].map(u => new Request(u, { cache: 'reload' }))).catch(() => c.add('./'))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(P) && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function fromCache(req) {
  return caches.open(C).then(c => c.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? c.match('./index.html').then(x => x || c.match('./')) : undefined)));
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  const sc = new URL(self.registration.scope).pathname;
  if (u.origin !== location.origin || !u.pathname.startsWith(sc)) return;
  // Garten, Wiese und Studio haben eigene Speicher – nicht anfassen
  const rest = u.pathname.slice(sc.length);
  if (/^(garten|wiese|shahan)(\/|$)/.test(rest) || rest.startsWith('studio')) return;
  // Netz zuerst, aber höchstens 3 s warten (Flughafen-/Bord-WLAN), dann aus dem Speicher.
  const net = fetch(req).then(r => { if (r && r.ok && !r.redirected) { const cp = r.clone(); caches.open(C).then(c => c.put(req, cp)); } return r; });
  e.respondWith(new Promise(resolve => {
    let done = false;
    const fin = r => { if (!done && r) { done = true; resolve(r); } };
    const fallback = () => fromCache(req).then(r => { if (r) fin(r); return r; });
    const t = setTimeout(fallback, 3000);
    net.then(r => { clearTimeout(t); if (r.ok && !r.redirected) fin(r); else fallback().then(x => { if (!x) fin(r); }); }).catch(() => { clearTimeout(t); fallback().then(r => { if (!r && !done) { done = true; resolve(Response.error()); } }); });
  }));
});
