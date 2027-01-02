/* Tiger Striped — installable app shell.
   The app is already local-first; this makes the shell open without a network.
   API responses are never cached because they contain company records.
   Tool Delivery route map tiles have their own bounded cache so saved routes
   still draw with no service. */
const VERSION = 'tradesbook-972';
const CACHE = `tiger-striped-${VERSION}`;
const MAP_TILE_CACHE = 'tiger-striped-route-tiles-v1';
const MAP_TILE_META_CACHE = 'tiger-striped-route-tiles-meta-v1';
const MAP_TILE_LIMIT = 320;
const MAP_TILE_TIMEOUT_MS = 8000;
const MAP_TILE_HOST = 'server.arcgisonline.com';
const MAP_TILE_PATHS = [
  '/ArcGIS/rest/services/World_Street_Map/MapServer/tile/',
  '/ArcGIS/rest/services/World_Imagery/MapServer/tile/',
];
const isRouteTile = (url) => url && url.hostname === MAP_TILE_HOST && MAP_TILE_PATHS.some((path) => url.pathname.startsWith(path));
const keyUrl = (key) => { try { return typeof key === 'string' ? key : String(key && key.url || key || ''); } catch { return ''; } };
const protectedTileUrls = async () => {
  try {
    const meta = await caches.open(MAP_TILE_META_CACHE);
    const hit = await meta.match('/__td-route-protected');
    if (!hit) return new Set();
    const data = await hit.json();
    return new Set(Array.isArray(data && data.urls) ? data.urls.map(String) : []);
  } catch { return new Set(); }
};
/* Protect tiles used by saved routes first, so the worker never evicts another
   route that still shows Offline ready while the page is working on one route. */
const trimRouteTileCache = async (cache) => {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAP_TILE_LIMIT) return;
    const protect = await protectedTileUrls();
    let over = keys.length - MAP_TILE_LIMIT;
    for (const key of keys) {
      if (over <= 0) break;
      const url = keyUrl(key);
      if (!protect.has(url)) { await cache.delete(key).catch(() => null); over -= 1; }
    }
    if (over > 0) {
      const left = await cache.keys();
      for (const key of left.slice(0, over)) await cache.delete(key).catch(() => null);
    }
  } catch {}
};
/* Route map tiles are cached first so the active route map opens with no
   network. A missing tile is fetched and stored; a failed fetch returns an
   error so the page can fall back to its saved copy. */
const routeTileResponse = async (request) => {
  /* Cache storage errors never block an online map tile. */
  let cache = null;
  try {
    cache = await caches.open(MAP_TILE_CACHE);
    let cached = null;
    try {
      cached = cache && (await cache.match(request) || await cache.match(request.url) || await cache.match(request, { ignoreVary: true }));
    } catch {}
    /* Only a readable tile goes back to the page fallback; refresh an old opaque copy. */
    if (cached && cached.type !== 'opaque') return cached;
  } catch {
    cache = null;
  }
  /* A slow tile network request stops after 8 seconds, so the page can fall
     back to the saved tile copy at once. */
  let response = null;
  let ctrl = null;
  let timer = 0;
  try {
    const init = { mode: 'cors', credentials: 'omit', cache: 'no-store' };
    if (typeof AbortController === 'function') {
      ctrl = new AbortController();
      init.signal = ctrl.signal;
      timer = setTimeout(() => { try { ctrl.abort(); } catch {} }, MAP_TILE_TIMEOUT_MS);
    }
    const fetched = await fetch(new Request(request.url, init));
    /* Read the whole tile while the timeout is armed, so a tile that sends
       headers and then stalls its body also stops after 8 seconds. */
    if (fetched && fetched.ok && fetched.type !== 'opaque') {
      const body = await fetched.arrayBuffer();
      response = new Response(body, { status: fetched.status, statusText: fetched.statusText, headers: fetched.headers });
    } else {
      response = fetched;
    }
  } catch {
    return Response.error();
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (response && response.ok && response.type !== 'opaque' && cache) {
    try {
      await cache.put(request.url, response.clone());
      await trimRouteTileCache(cache);
    } catch {}
  }
  return response;
};
const CORE = [
  './',
  `./styles.tb972.css`,
  `./js/app.tb972.bundle.js`,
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
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== MAP_TILE_CACHE && key !== MAP_TILE_META_CACHE).map((key) => caches.delete(key))))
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
  if (isRouteTile(url)) {
    event.respondWith(routeTileResponse(request));
    return;
  }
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

  /* Photos, icons and the build-stamped script and stylesheet keep the same
     address. Show the cached copy straight away and refresh it in the
     background, so pictures appear at once on a return visit. */
  const staticAsset = /^\/(photos|icons)\//.test(url.pathname) || /^\/js\/[^/]+\.js$/.test(url.pathname) || /^\/styles(\.tb\d+)?\.css$/.test(url.pathname);
  if (staticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fresh = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        if (cached) {
          event.waitUntil(fresh.catch(() => null));
          return cached;
        }
        return fresh;
      })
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
