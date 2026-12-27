// Lets BBM be installed and open quickly, even on a bad connection.
// Only the page's own files are kept here. Orders, khata and logins are never stored by this file.
const CACHE = 'bbm-page';
const keep = /^\/(assets\/|icon-|manifest\.webmanifest)/;
const files = html => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);

// Saves the page. When a new version has been deployed, the old version's files are thrown away.
async function savePage(res) {
  const c = await caches.open(CACHE), old = await c.match('/'), html = await res.clone().text();
  if (old && await old.text() === html) return;
  for (const r of await c.keys()) if (new URL(r.url).pathname.startsWith('/assets/')) await c.delete(r);
  await c.put('/', res.clone());
  await Promise.all(files(html).map(f => c.add(f).catch(() => {})));
}
async function page(e) {
  try {
    const res = await fetch(e.request);
    if (res.ok) e.waitUntil(savePage(res.clone()));
    return res;
  } catch (err) { return (await (await caches.open(CACHE)).match('/')) || Response.error(); }
}
async function file(e) {
  const c = await caches.open(CACHE), hit = await c.match(e.request); if (hit) return hit;
  const res = await fetch(e.request); if (res.ok) e.waitUntil(c.put(e.request, res.clone())); return res;
}
// config.js holds the server address, so it always comes fresh and the kept copy is only for no internet.
async function config(e) {
  const c = await caches.open(CACHE);
  try { const res = await fetch(e.request); if (res.ok) e.waitUntil(c.put(e.request, res.clone())); return res; }
  catch (err) { return (await c.match(e.request)) || Response.error(); }
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(fetch('/', { cache: 'no-cache' }).then(r => r.ok ? savePage(r) : null).then(() => caches.open(CACHE)).then(c => c.add('/config.js')).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Supabase is never touched
  if (e.request.mode === 'navigate') { if (u.pathname === '/') e.respondWith(page(e)); }
  else if (keep.test(u.pathname)) e.respondWith(file(e));
  else if (u.pathname === '/config.js') e.respondWith(config(e));
});
