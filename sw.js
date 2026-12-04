/* SAKINAT ALRAHMAN — network-first service worker
   Build: qibla-glow-20261204-2
   Network-first for HTML/JS/CSS so the app cannot stay stuck on an old Quran script. */
const CACHE_NAME = 'sakinat-alrahman-v10-20261204';
const APP_SHELL = [
  './',
  './index.html',
  './style.css?v=20261204-qibla-glow-2',
  './script.js?v=20261204-qibla-glow-2',
  './audio/islam-sobhi.mp3',
  './manifest.json',
  './logo.webp',
  './icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try { await cache.addAll(APP_SHELL); } catch (error) { console.warn('App shell cache incomplete:', error); }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('sakinat-alrahman-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request) || (fallbackUrl ? await cache.match(fallbackUrl) : null);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  const isNavigation = request.mode === 'navigate';
  const isAppCode = /\.(?:html|js|css)$/i.test(path);
  if (isNavigation) {
    event.respondWith(networkFirst(request, './index.html'));
  } else if (isAppCode) {
    event.respondWith(networkFirst(request));
  } else if (/\.(?:png|jpe?g|webp|svg|ico|json|mp3)$/i.test(path)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      return networkFirst(request);
    })());
  }
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (_) { payload = { body: event.data ? event.data.text() : '' }; }
  const title = payload.title || 'سكينة الرحمن';
  const options = {
    body: payload.body || payload.message || 'حان وقت الذكر والصلاة.',
    icon: './logo.webp',
    badge: './icon.svg',
    data: { url: payload.url || './' },
    dir: 'rtl',
    lang: 'ar'
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) { await client.focus(); if ('navigate' in client) await client.navigate(target); return; }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});


self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "APP_VISIBILITY" && data.state === "hidden") {
    // إشعار عامل الخدمة بحالة إخفاء الصفحة أو انطفاء الشاشة
  }
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow("./");
    })
  );
});
