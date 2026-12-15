/* MOMENTUM service worker: offline support for the installed app.
   App files: network first (so every release shows up straight away), cached copy when offline.
   Google Fonts: cached after first use. The MOMO chat API is never cached. */
const CACHE = 'momentum-v10';
const CORE = ['./index.html', './css/app.css', './css/momo.css', './css/glass.css', './manifest.webmanifest', './icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.pathname.includes('/api/')) return;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;
  // Fonts: cache first (they never change). App files: network first, so updates arrive at once; cache when offline.
  e.respondWith(caches.open(CACHE).then(async c => {
    if (fonts) { const hit = await c.match(req); return hit || fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }); }
    try {
      const r = await fetch(req, { cache: 'no-cache' });
      if (r && r.ok) c.put(req, r.clone());
      return r;
    } catch (err) {
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
      if (hit) return hit;
      throw err;
    }
  }));
});
// Phone notifications sent by the momentum-push function (dose and task reminders, streak nudge, announcements)
// and "MOMENTUM support replied" (tag support-<ticket>).
// Every push always shows a notification: iPhone switches push off for a site after a few silent ones.
// If that chat is already open in front of the person, the app closes the notification straight away.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (err) { m = { title: 'MOMENTUM', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const tag = String(m.tag || '');
    // buttons such as "✓ Taken" (Android and computers; iPhone shows the notification without them)
    const acts = Array.isArray(m.actions) ? m.actions.filter(a => a && a.action && a.title).slice(0, 2) : [];
    await self.registration.showNotification(m.title || 'MOMENTUM', { body: m.body || '', tag: tag || undefined, renotify: tag.startsWith('support-'), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      actions: acts.map(a => ({ action: a.action, title: a.title })), data: { url: m.url || './index.html#today', actions: Object.fromEntries(acts.map(a => [a.action, a.url])) } });
    if (tag.startsWith('support-')) {
      const ws = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      ws.forEach(w => w.postMessage({ type: 'support-reply', url: m.url, tag }));
    }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  const url = (e.action && data.actions && data.actions[e.action]) || data.url || './index.html#today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    // an open app goes to the right place (e.g. the support chat); otherwise open one there
    if (ws.length) { ws[0].postMessage({ type: 'open', url }); return ws[0].focus(); }
    return self.clients.openWindow(url);
  }));
});
