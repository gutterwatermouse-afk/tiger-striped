/* Tiger Striped — installable app shell.
   The app is already local-first; this makes the shell open without a network.
   API responses are never cached because they contain company records. */
const VERSION = 'tradesbook-900';
const CACHE = `tiger-striped-${VERSION}`;
const CORE = [
  './',
  `./styles.tb900.css`,
  `./js/app.tb900.bundle.js`,
  './manifest.webmanifest',
  './js/jsqr.min.js',
  './icons/logo-192.png?v=ts3',
  './icons/logo-256.png?v=ts3',
  './icons/logo-512.png?v=ts3',
  './icons/logo-maskable-512.png?v=ts3',
  './icons/apple-touch-icon-logo.png?v=ts3',
  './icons/favicon-64.png?v=ts3',
];

/* Each shell file is cached on its own, so one awkward response (a redirect or a
   slow asset) can never fail the whole install and cost the app its install offer. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(CORE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

/* Tapping a notification opens the thread or appointment book that asked for
   attention. A push event is handled too, ready for a hosted push service. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const existing = windows.find((client) => client.url.startsWith(self.location.origin));
      if (existing) {
        existing.navigate(target).catch(() => {});
        return existing.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'Tiger Striped', {
    body: data.body || 'You have an update.',
    icon: './icons/logo-192.png?v=ts3',
    badge: './icons/logo-192.png?v=ts3',
    tag: data.tag || 'tsf-push',
    data: { url: data.url || './' },
  }));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  /* A page load goes to the network so a new build is picked up. If the phone
     is offline, the cached shell opens instead of the browser error page. */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  /* The shell files come from the network first, so a new build is never hidden
     behind an old cached copy. The cache is the fallback for an offline phone. */
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        }
        return caches.match(request).then((cached) => cached || response);
      })
      .catch(() => caches.match(request))
  );
});
