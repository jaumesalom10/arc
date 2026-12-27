/* Arc: abre sin conexión y recibe los avisos. */
const V = 'c1227voz', SHELL = ['./', 'index.html', 'core.js?v=' + V, 'pages.js?v=' + V, 'panel.js?v=' + V, 'graf.js?v=' + V, 'cartera.js?v=' + V, 'entreno.js?v=' + V, 'plan.js?v=' + V, 'kms.js?v=' + V, 'analisis.js?v=' + V, 'forma.js?v=' + V, 'guia.js?v=' + V, 'app.js?v=' + V, 'nube.js?v=' + V, 'config.js?v=' + V, 'vendor/supabase-2.45.4.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('arc-' + V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^arc-(?!portadas|letras)/.test(x) && x !== 'arc-' + V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (q.mode === 'navigate') { e.respondWith(fetch(q, {signal: AbortSignal.timeout(4000)}).then(r => { if (r.ok) { const c = r.clone(); caches.open('arc-' + V).then(x => x.put('index.html', c)); } return r; }).catch(() => caches.match('index.html', {cacheName: 'arc-' + V}))); return; }
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), cover = /\/reading-arc\/covers\//.test(u.pathname) && u.origin === location.origin;
  if (font || cover) { const n = font ? 'arc-letras' : 'arc-portadas'; e.respondWith(caches.open(n).then(async c => { const h = await c.match(q); if (h) return h; const r = await fetch(q); if (r.ok) c.put(q, r.clone()); return r; })); return; }
  if (u.origin === location.origin && u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) e.respondWith(caches.match(q).then(h => h || fetch(q)));
});
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch (x) {} e.waitUntil(self.registration.showNotification(d.title || 'Arc', {body: d.body || 'Tu plan de mañana está listo.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'arc-plan', renotify: true, lang: 'es', data: {url: d.url || './#calendario'}})); });
self.addEventListener('notificationclick', e => { e.notification.close(); const to = new URL(e.notification.data?.url || './#calendario', self.registration.scope).href; e.waitUntil((async () => { const w = (await clients.matchAll({type: 'window', includeUncontrolled: true})).find(c => c.url.startsWith(self.registration.scope)); if (w) { await w.focus().catch(() => 0); w.postMessage({go: new URL(to).hash.slice(1)}); } else await clients.openWindow(to); })()); });
