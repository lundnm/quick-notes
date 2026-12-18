// Quick Notes offline shell (AC-10). After one online load the app opens and
// saves notes with no signal. Network first (a redeploy shows up on the next
// online launch), cache as the fallback, with a short timeout so a weak signal
// doesn't stall capture. Touches only this app's scope and caches: every app
// on lundnm.github.io shares one origin.

const PREFIX = 'example-quick-notes-';
// Bump on every deploy that changes a precached file; activation deletes only
// older example-quick-notes- caches.
const CACHE = `${PREFIX}v4`;
const SHELL = ['./', './style.css?v=4', './app.js?v=4', './status-line.css?v=1', './status-line.js?v=1', './favicon.png'];
const TIMEOUT_MS = 3000;
const scoped = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map(scoped)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith(networkFirst(event));
});

async function networkFirst(event) {
  const req = event.request;
  const isPage = req.mode === 'navigate';
  const key = isPage ? scoped('./') : req;
  try {
    const res = await withTimeout(fetch(req, isPage ? undefined : { cache: 'no-cache' }), TIMEOUT_MS);
    if (res && res.ok) {
      const copy = res.clone();
      event.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}));
    }
    return res;
  } catch {
    const cache = await caches.open(CACHE);
    const hit = (await cache.match(key)) || (await cache.match(key, { ignoreSearch: true }));
    return hit || Response.error();
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
