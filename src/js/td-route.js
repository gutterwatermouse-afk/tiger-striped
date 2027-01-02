  // files/js/td-route.js
  /* Tool Delivery route preview: an Esri World Street Map with the road route
     line, pickup and drop-off pins, distance in km, drive time and ETA from the
     requested pickup time. Map tiles, address lookup and road routing use Esri
     services through the app server. If the server has no Esri routing key,
     the road line falls back to the public OSRM driving route service. The
     request stores the route so it can be opened again from the request. */
  var TD_ROUTE_TILE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile";
  var TD_ROUTE_TILE_SAT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
  var TD_ROUTE_LAYER_KEY = "tsf-td-route-layer";
  var tdRouteLayer = () => {
    try { return typeof localStorage !== "undefined" && localStorage.getItem(TD_ROUTE_LAYER_KEY) === "satellite" ? "satellite" : "street"; } catch (err) { return "street"; }
  };
  var tdRouteLayerBase = (layer) => (layer || tdRouteLayer()) === "satellite" ? TD_ROUTE_TILE_SAT : TD_ROUTE_TILE;
  var TD_ROUTE_TILE_ATTR = "Map tiles © Esri · Route © OSRM";
  var TD_ROUTE_ESRI_PROXY = "/api/td-route";
  var TD_ROUTE_TILE_CACHE = "tiger-striped-route-tiles-v1";
  var TD_ROUTE_TILE_META = "tiger-striped-route-tiles-meta-v1";
  var TD_ROUTE_TILE_LIMIT = 320;
  var TD_ROUTE_TILE_TIMEOUT_MS = 15000;
  var TD_ROUTE_WARM_BUDGET_MS = 8000;
  var TD_ROUTE_IMG_TIMEOUT_MS = 10000;
  var TD_ROUTE_TILE_FALLBACK_LEVELS = 2;
  var tdRouteOfflineWarmGen = /* @__PURE__ */ new Map();
  var TD_ROUTE_OFFLINE_KEY = "tsf-td-route-offline-v1";
  var TD_ROUTE_OFFLINE_LIMIT = 8;
  var tdRouteEsriOff = false;
  var tdRouteState = { fp: "", status: "idle", route: null, error: "", token: 0, timer: 0 };
  var tdRouteCache = /* @__PURE__ */ new Map();
  var tdRouteInflight = /* @__PURE__ */ new Map();
  var tdRouteOfflineWarmJobs = /* @__PURE__ */ new Map();
  var tdRouteOfflineWarmSig = /* @__PURE__ */ new Map();
  var tdRouteWired = false;
  var tdRoutePaintRaf = 0;
  var tdRouteRound5 = (n) => Math.round((Number(n) || 0) * 1e5) / 1e5;
  var tdRouteClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  var tdRouteProject = (lon, lat, z) => {
    const size = 256 * 2 ** z;
    const s2 = Math.sin(tdRouteClamp(lat, -85, 85) * (Math.PI / 180));
    return {
      x: (lon + 180) / 360 * size,
      y: (0.5 - Math.log((1 + s2) / (1 - s2)) / (4 * Math.PI)) * size
    };
  };
  var tdRouteKmText = (km) => `${Number(km || 0).toFixed(1)} km`;
  var tdRouteDurationText = (seconds) => {
    const mins = Math.max(1, Math.round((Number(seconds) || 0) / 60));
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m ? `${h} h ${m} min` : `${h} h`;
    }
    return `${mins} min`;
  };
  var tdRouteEtaText = (iso) => iso ? fmtDateTime(iso) : "";
  var tdRouteSummaryText = (route) => route && route.distanceKm !== undefined ? `${tdRouteKmText(route.distanceKm)} · ${tdRouteDurationText(route.durationSeconds)} drive · ETA ${tdRouteEtaText(route.etaAt)}` : "";
  var tdRouteEtaLabel = (route) => route && route.etaBasis === "pickup time" ? "ETA from pickup time" : "ETA (leaving now)";
  var tdRouteFp = (data) => [data && data.pickup, data && data.dropoff, data && data.city, data && data.when].map((x) => String(x || "").trim().toLowerCase().replace(/\s+/g, " ")).join("|");
  var tdRouteCacheGet = (fp) => tdRouteCache.get(fp) || null;
  var tdRouteCachePut = (fp, route) => {
    if (tdRouteCache.size >= 16) tdRouteCache.delete(tdRouteCache.keys().next().value);
    tdRouteCache.set(fp, route);
  };
  var tdRouteOfflineNow = () => {
    try { return (typeof noServiceOn === "function" && noServiceOn()) || (typeof navigator !== "undefined" && navigator.onLine === false); } catch (err) { return false; }
  };
  var tdRouteTileCacheOpen = async () => {
    try {
      if (typeof caches === "undefined" || !caches.open) return null;
      return await caches.open(TD_ROUTE_TILE_CACHE);
    } catch (err) { return null; }
  };
  var tdRouteTilePlan = (coords, W, H, baseUrl) => {
    const pts = (Array.isArray(coords) ? coords : []).filter((pt) => Array.isArray(pt) && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1]))).map((pt) => [Number(pt[0]), Number(pt[1])]);
    if (pts.length < 1) return null;
    const tileBase = String(baseUrl || tdRouteLayerBase()).replace(/\/+$/, "");
    const width = Math.max(220, Math.round(W || 620));
    const height = Math.max(150, Math.round(H || 220));
    const lons = pts.map((pt) => pt[0]);
    const lats = pts.map((pt) => pt[1]);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    let z = 4;
    for (let tryZ = 18; tryZ >= 4; tryZ -= 1) {
      const tl = tdRouteProject(minLon, maxLat, tryZ);
      const br = tdRouteProject(maxLon, minLat, tryZ);
      if (br.x - tl.x <= width - 46 && br.y - tl.y <= height - 46) { z = tryZ; break; }
    }
    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const center = tdRouteProject(centerLon, centerLat, z);
    const left = center.x - width / 2;
    const top = center.y - height / 2;
    const n = 2 ** z;
    const x0 = Math.floor(left / 256);
    const x1 = Math.floor((left + width) / 256);
    const y0 = Math.floor(top / 256);
    const y1 = Math.floor((top + height) / 256);
    const tiles = [];
    for (let ty = y0; ty <= y1; ty += 1) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = (tx % n + n) % n;
        tiles.push({ url: `${tileBase}/${z}/${ty}/${wrapped}`, x: tx * 256 - left, y: ty * 256 - top });
      }
    }
    return { W: width, H: height, z, left, top, base: tileBase, tiles };
  };
  /* A saved lower-zoom parent tile covers the area of a missing tile, so a
     cache gap still shows map tiles instead of an empty box. */
  var tdRouteTileFallbackPlan = (url) => {
    const m = String(url || "").match(/^(.*\/tile\/)(\d+)\/(\d+)\/(\d+)$/);
    if (!m) return [];
    const base = m[1];
    /* URL path order is /tile/{z}/{row}/{col}. */
    const z = Number(m[2]), row = Number(m[3]), col = Number(m[4]);
    if (!Number.isFinite(z) || !Number.isFinite(row) || !Number.isFinite(col)) return [];
    const out = [];
    for (let dz = 1; dz <= TD_ROUTE_TILE_FALLBACK_LEVELS; dz += 1) {
      const pz = z - dz;
      if (pz < 0) break;
      const f = 2 ** dz;
      const n = 2 ** pz;
      const pRow = Math.floor(row / f);
      const pCol = ((Math.floor(col / f) % n) + n) % n;
      if (pRow < 0 || pRow >= n) continue;
      out.push({
        dz,
        url: `${base}${pz}/${pRow}/${pCol}`,
        sx: (col - Math.floor(col / f) * f) * (256 / f),
        sy: (row - Math.floor(row / f) * f) * (256 / f),
        sw: 256 / f,
        sh: 256 / f
      });
    }
    return out;
  };
  var tdRouteTileUrlsForRoute = (route, id = "") => {
    const coords = route && Array.isArray(route.geometry) ? route.geometry : [];
    const urls = new Set();
    [[1024, 220], [900, 220], [860, 220], [760, 220], [700, 220], [620, 220], [390, 190], [360, 175], [320, 175], [300, 175]].forEach(([w, h]) => {
      const plan = tdRouteTilePlan(coords, w, h);
      if (plan) plan.tiles.forEach((tile) => urls.add(tile.url));
    });
    /* Add the exact tiles of every map currently drawn for this route, so a
       wide card or rotated phone never shows Offline ready with missing tiles. */
    if (id) {
      try {
        document.querySelectorAll(`[data-td-driver-route="${id}"] [data-td-route-map], [data-td-route-modal="${id}"] [data-td-route-map]`).forEach((host) => {
          (Array.isArray(host.__tdRouteTileUrls) ? host.__tdRouteTileUrls : []).forEach((url) => urls.add(url));
        });
      } catch (err) {}
    }
    /* Warm a lower-zoom parent tile for each planned tile so a later missing
       tile can still draw its map area from the saved parent. */
    Array.from(urls).forEach((u) => tdRouteTileFallbackPlan(u).forEach((p) => urls.add(p.url)));
    return Array.from(urls);
  };
  var tdRouteTileUrlText = (key) => { try { return typeof key === "string" ? key : String(key && key.url || key || ""); } catch (err) { return ""; } };
  var tdRouteProtectedUrls = () => {
    const store = tdRouteOfflineRead();
    const urls = new Set();
    Object.keys(store).forEach((id) => {
      const entry = store[id];
      if (!entry) return;
      if (Array.isArray(entry.tileUrls)) entry.tileUrls.forEach((u) => urls.add(String(u)));
      if (entry.route) tdRouteTileUrlsForRoute(entry.route, "").forEach((u) => urls.add(u));
    });
    return urls;
  };
  var tdRouteProtectedWrite = async () => {
    try {
      if (typeof caches === "undefined" || !caches.open) return;
      const meta = await caches.open(TD_ROUTE_TILE_META);
      const urls = Array.from(tdRouteProtectedUrls());
      await meta.put("/__td-route-protected", new Response(JSON.stringify({ urls, at: new Date().toISOString() }), { headers: { "content-type": "application/json" } }));
    } catch (err) {}
  };
  var tdRouteOfflineMarkPartial = (id, dropped) => {
    try {
      const store = tdRouteOfflineRead();
      const entry = store[id];
      if (!entry || !dropped) return;
      const urls = Array.isArray(entry.tileUrls) ? entry.tileUrls : [];
      if (!urls.some((u) => dropped.has(String(u)))) return;
      entry.tileStatus = "partial";
      entry.tilesCached = Math.max(0, Math.min(Number(entry.tilesCached) || 0, Number(entry.tiles) || 0) - 1);
      store[id] = entry;
      tdRouteOfflineWrite(store);
      tdRouteOfflineStatusUpdate(id, "Offline map partial", "warn");
    } catch (err) {}
  };
  /* Per-route eviction: tiles used by any saved route snapshot are protected first.
     Only unprotected tiles are removed first. If the cache is still over the limit,
     the oldest saved route loses protection and its status changes so it no longer
     claims Offline ready. */
  var tdRouteTileTrim = async (cache, keepUrls = null) => {
    try {
      const keys = await cache.keys();
      if (keys.length <= TD_ROUTE_TILE_LIMIT) return;
      const protectedSet = tdRouteProtectedUrls();
      (keepUrls || []).forEach((u) => protectedSet.add(String(u)));
      let over = keys.length - TD_ROUTE_TILE_LIMIT;
      const unprotected = keys.filter((k) => !protectedSet.has(tdRouteTileUrlText(k)));
      const dropped = new Set();
      for (const key of unprotected) {
        if (over <= 0) break;
        await cache.delete(key);
        dropped.add(tdRouteTileUrlText(key));
        over -= 1;
      }
      if (over > 0) {
        const store = tdRouteOfflineRead();
        const oldest = tdRouteOfflineOldKeys(store);
        for (const oldId of oldest) {
          if (over <= 0) break;
          const entry = store[oldId];
          const urls = entry && Array.isArray(entry.tileUrls) ? entry.tileUrls.map(String) : [];
          for (const url of urls) {
            if (over <= 0) break;
            if (protectedSet.has(url)) {
              protectedSet.delete(url);
              const key = keys.find((k) => tdRouteTileUrlText(k) === url);
              if (key) { await cache.delete(key).catch(() => null); dropped.add(url); over -= 1; }
            }
          }
          tdRouteOfflineMarkPartial(oldId, new Set(urls));
        }
        /* Still over the limit: delete the oldest remaining keys. */
        if (over > 0) {
          const left = await cache.keys();
          for (const key of left.slice(0, over)) await cache.delete(key).catch(() => null);
        }
      }
      await tdRouteProtectedWrite();
    } catch (err) {}
  };
  /* A missing tile is covered when a saved lower-zoom parent tile is readable. */
  var tdRouteTileParentCovered = async (cache, url) => {
    if (!cache) return false;
    for (const plan of tdRouteTileFallbackPlan(url)) {
      const ph = await cache.match(plan.url).catch(() => null);
      if (ph && ph.type !== "opaque") return true;
    }
    return false;
  };
  /* True when every tile of a drawn map has a readable copy or a saved parent
     tile that can fill its gap. */
  var tdRouteTileUrlsReady = async (urls) => {
    const list = Array.isArray(urls) ? urls : [];
    if (!list.length) return false;
    const cache = await tdRouteTileCacheOpen();
    if (!cache) return false;
    for (const url of list) {
      const hit = await cache.match(url).catch(() => null);
      if (hit && hit.type !== "opaque") continue;
      if (await tdRouteTileParentCovered(cache, url)) continue;
      return false;
    }
    return true;
  };
  var tdRouteWarmTiles = async (route, id = "", opts = {}) => {
    const urls = Array.isArray(opts.urls) ? opts.urls.slice() : tdRouteTileUrlsForRoute(route, id);
    const result = { total: urls.length, cached: 0, fetched: 0, filled: 0, failed: 0, urls };
    if (!urls.length) return result;
    const cache = await tdRouteTileCacheOpen();
    if (!cache) { result.failed = urls.length; return result; }
    const force = opts.force === true;
    const until = Date.now() + TD_ROUTE_WARM_BUDGET_MS;
    const queue = urls.slice();
    /* Parent coverage is checked after every tile fetch: a parent tile queued
       later in the same warm must count for a tile that failed early. */
    const missing = new Set();
    const work = async () => {
      while (queue.length) {
        const url = queue.shift();
        let ctrl = null;
        let timer = 0;
        try {
          const hit = await cache.match(url).catch(() => null);
          /* An opaque response has no readable body for the page fallback; fetch a readable copy when online. */
          if (hit && hit.type !== "opaque" && (!force || tdRouteOfflineNow())) { result.cached += 1; continue; }
          if (tdRouteOfflineNow()) {
            /* Offline: a saved lower-zoom parent tile fills the gap. */
            missing.add(url);
            continue;
          }
          const left = until - Date.now();
          if (left <= 0) { missing.add(url); continue; }
          if (typeof AbortController === "function") {
            ctrl = new AbortController();
            timer = setTimeout(() => { try { ctrl.abort(); } catch (err) {} }, Math.max(1, Math.min(TD_ROUTE_TILE_TIMEOUT_MS, left)));
          }
          const res = await fetch(url, { mode: "cors", credentials: "omit", signal: ctrl ? ctrl.signal : undefined });
          if (res && (res.ok || res.type === "opaque")) {
            try {
              await cache.put(url, res.clone());
              result.fetched += 1;
            } catch (err) {
              /* The service worker may have cached the same readable tile at the same time. */
              const stored = await cache.match(url).catch(() => null);
              if (stored && stored.type !== "opaque") result.fetched += 1;
              else missing.add(url);
            }
          } else { missing.add(url); }
        } catch (err) { missing.add(url); }
        finally { if (timer) clearTimeout(timer); }
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    for (const url of missing) {
      /* A timed-out, failed or offline-with-no-copy tile still counts as covered by a saved parent tile. */
      if (await tdRouteTileParentCovered(cache, url)) { result.cached += 1; result.filled += 1; }
      else result.failed += 1;
    }
    await tdRouteTileTrim(cache, urls);
    return result;
  };
  var tdRouteOfflineRead = () => {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(TD_ROUTE_OFFLINE_KEY) : "";
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (err) { return {}; }
  };
  var tdRouteOfflineWrite = (store) => {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(TD_ROUTE_OFFLINE_KEY, JSON.stringify(store));
      return true;
    } catch (err) { return false; }
  };
  var tdRouteOfflineGet = (id) => {
    if (!id) return null;
    const entry = tdRouteOfflineRead()[id];
    return entry && entry.route ? entry.route : null;
  };
  var tdRouteOfflineInfo = (id) => {
    if (!id) return null;
    const entry = tdRouteOfflineRead()[id];
    if (!entry) return null;
    return { savedAt: entry.savedAt || "", cachedAt: entry.cachedAt || "", tiles: Number(entry.tiles) || 0, tilesCached: Number(entry.tilesCached) || 0, tileStatus: entry.tileStatus || "" };
  };
  var tdRouteOfflineLabel = (meta) => !meta || !meta.tileStatus ? "Saving map..." : meta.tileStatus === "ready" ? "Offline ready" : meta.tileStatus === "partial" ? "Offline map partial" : "Map not saved";
  var tdRouteOfflineTone = (meta) => meta && meta.tileStatus === "ready" ? "ok" : meta && meta.tileStatus === "partial" ? "warn" : "muted";
  var tdRouteOfflineStatusUpdate = (id, text, tone) => {
    try {
      document.querySelectorAll(`[data-td-route-offline-status="${id}"]`).forEach((el) => {
        el.textContent = text;
        el.className = `pill ${tone || "muted"}`;
      });
    } catch (err) {}
  };
  var tdRouteOfflineOldKeys = (store, skipId = "") => Object.keys(store)
    .filter((key) => key !== skipId)
    .sort((a, b) => String(store[a].cachedAt || "").localeCompare(String(store[b].cachedAt || "")));
  var tdRouteOfflineSave = (id, route, meta = {}) => {
    if (!id || !route || !Array.isArray(route.geometry) || route.geometry.length < 2) return null;
    const store = tdRouteOfflineRead();
    const prev = store[id] || {};
    const now = new Date().toISOString();
    store[id] = { ...prev, id, route, savedAt: now, cachedAt: now, ...meta };
    let keys = Object.keys(store);
    while (keys.length > TD_ROUTE_OFFLINE_LIMIT) {
      const oldest = tdRouteOfflineOldKeys(store, id).find((key) => key !== id);
      if (!oldest) break;
      delete store[oldest];
      keys = Object.keys(store);
    }
    let wrote = tdRouteOfflineWrite(store);
    /* If device storage is tight, drop the oldest other route snapshot and retry. */
    const others = tdRouteOfflineOldKeys(store, id);
    while (!wrote && others.length) {
      delete store[others.shift()];
      wrote = tdRouteOfflineWrite(store);
    }
    if (!wrote) return null;
    tdRouteProtectedWrite();
    return tdRouteOfflineInfo(id);
  };
  var tdRouteOfflineRemove = (id, opts = {}) => {
    if (!id) return false;
    try {
      const store = tdRouteOfflineRead();
      const entry = store[id];
      if (!entry) return false;
      const urls = Array.isArray(entry.tileUrls) ? entry.tileUrls.map(String) : [];
      delete store[id];
      tdRouteOfflineWrite(store);
      tdRouteProtectedWrite();
      if (opts.purgeTiles && urls.length) {
        tdRouteTileCacheOpen().then(async (cache) => {
          if (!cache) return;
          const keys = await cache.keys().catch(() => []);
          const keep = tdRouteProtectedUrls();
          for (const key of keys) {
            const url = tdRouteTileUrlText(key);
            if (urls.includes(url) && !keep.has(url)) await cache.delete(key).catch(() => null);
          }
        }).catch(() => {});
      }
      return true;
    } catch (err) { return false; }
  };
  var tdRouteResetAll = () => {
    try { tdRouteOfflineWarmGen.clear(); } catch (err) {}
    try { tdRouteOfflineWarmJobs.clear(); } catch (err) {}
    try { tdRouteOfflineWarmSig.clear(); } catch (err) {}
    try { tdRouteCache.clear(); } catch (err) {}
    try { tdRouteInflight.clear(); } catch (err) {}
    try { localStorage.removeItem(TD_ROUTE_OFFLINE_KEY); } catch (err) {}
    try {
      if (typeof caches !== "undefined" && caches.delete) {
        caches.delete(TD_ROUTE_TILE_CACHE).catch(() => {});
        caches.delete(TD_ROUTE_TILE_META).catch(() => {});
      }
    } catch (err) {}
  };
  var tdRoutePrepareOffline = (id, route, opts = {}) => {
    if (!id || !route || !Array.isArray(route.geometry) || route.geometry.length < 2) return Promise.resolve({ total: 0, cached: 0, fetched: 0, failed: 0, saved: false });
    /* Two renders of the same route must not start a second warm that waits behind the first.
       The signature includes every tile URL for the maps on screen, so a new modal map or a
       resized map starts a fresh warm for its own tiles. */
    const urls = tdRouteTileUrlsForRoute(route, id);
    const sig = `${opts.force === true ? "f" : "n"}:${JSON.stringify(route.geometry || [])}:${route.distanceKm ?? ""}:${route.savedAt || ""}:${urls.join("|")}`;
    if (opts.force !== true && opts.toast !== true && tdRouteOfflineWarmJobs.has(id) && tdRouteOfflineWarmSig.get(id) === sig) return tdRouteOfflineWarmJobs.get(id);
    tdRouteOfflineWarmSig.set(id, sig);
    const gen = (tdRouteOfflineWarmGen.get(id) || 0) + 1;
    tdRouteOfflineWarmGen.set(id, gen);
    /* Always verify the current map size before showing Offline ready. */
    tdRouteOfflineStatusUpdate(id, "Saving map...", "muted");
    tdRouteOfflineSave(id, route, { tileStatus: "saving" });
    const job = (async () => {
      /* A newer route size, modal map, force save or newer route starts its own 8 second
         warm at once instead of waiting a full budget behind the old job. The old job can
         still fill the tile cache, but its generation check stops it from overwriting the
         newer status or snapshot. */
      const current = tdRouteOfflineWarmGen.get(id) === gen;
      if (!current) return { total: 0, cached: 0, fetched: 0, failed: 0, saved: false, status: "superseded" };
      const res = await tdRouteWarmTiles(route, id, { ...opts, urls });
      if (tdRouteOfflineWarmGen.get(id) !== gen) return { ...res, saved: false, status: "superseded" };
      const got = res.cached + res.fetched;
      const tileStatus = res.total > 0 && res.failed === 0 ? "ready" : got > 0 ? "partial" : "none";
      const savedInfo = tdRouteOfflineSave(id, route, { tiles: res.total, tilesCached: got, tileStatus, tileUrls: res.urls || [], cachedAt: new Date().toISOString() });
      const status = savedInfo ? tileStatus : "none";
      const label = !savedInfo ? "Map not saved" : status === "ready" ? "Offline ready" : status === "partial" ? "Offline map partial" : "Map not saved";
      const tone = savedInfo && status === "ready" ? "ok" : savedInfo && status === "partial" ? "warn" : "muted";
      res.saved = Boolean(savedInfo);
      res.status = status;
      tdRouteOfflineStatusUpdate(id, label, tone);
      /* If tiles arrived after an earlier failed image, load them from the cache now. */
      if (status !== "none") tdRouteRepaintCached(id);
      if (opts.toast && typeof toast === "function") {
        if (!savedInfo) toast("Map not saved", `${id} · Device storage is full or blocked, so the route snapshot did not save. Free space and try again.`, "warn");
        else if (status === "ready") toast("Map saved for offline", `${id} · ${res.total} map tile${res.total === 1 ? "" : "s"} cached on this device. The route still opens without service.`, "ok");
        else if (status === "partial") toast("Map partly saved", `${id} · ${got} of ${res.total} map tiles cached. Try again when service is back.`, "warn");
        else toast("Map not saved", `${id} · No map tiles could be cached. Check service and try again.`, "warn");
      }
      return res;
    })();
    tdRouteOfflineWarmJobs.set(id, job);
    job.finally(() => {
      if (tdRouteOfflineWarmJobs.get(id) === job) { tdRouteOfflineWarmJobs.delete(id); if (tdRouteOfflineWarmSig.get(id) === sig) tdRouteOfflineWarmSig.delete(id); }
    }).catch(() => {});
    return job;
  };
  var tdRouteRepaintCached = (id) => {
    try {
      document.querySelectorAll(`[data-td-driver-route="${id}"] img[data-td-tile], [data-td-route-modal="${id}"] img[data-td-tile]`).forEach((img) => {
        if (img.dataset.tdRouteCached === "1") return;
        img.__tdRouteCacheJob = null;
        tdRouteTileFromCache(img).then((ok) => { if (ok && img.closest) tdRouteMapRefreshOffline(img.closest("[data-td-route-map]")); });
      });
    } catch (err) {}
  };
  var tdRouteTileSlowClear = (img) => {
    if (!img) return;
    if (img.__tdRouteSlowTimer) { clearTimeout(img.__tdRouteSlowTimer); img.__tdRouteSlowTimer = 0; }
  };
  /* Crop the part of a lower-zoom parent tile that matches the missing tile,
     so the fill sits in the normal 256 x 256 tile box with no seam. */
  var tdRouteCropParentTile = (blob, plan) => new Promise((resolve, reject) => {
    try {
      if (typeof document === "undefined" || !document.createElement || typeof Image !== "function") { reject(new Error("no canvas")); return; }
      const url = URL.createObjectURL(blob);
      const im = new Image();
      im.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 256;
          canvas.height = 256;
          const g = canvas.getContext("2d");
          if (!g) { try { URL.revokeObjectURL(url); } catch (err) {} reject(new Error("no canvas")); return; }
          g.drawImage(im, plan.sx, plan.sy, plan.sw, plan.sh, 0, 0, 256, 256);
          try { URL.revokeObjectURL(url); } catch (err) {}
          if (typeof canvas.toBlob === "function") canvas.toBlob((out) => resolve(out || blob), "image/jpeg", 0.9);
          else resolve(blob);
        } catch (err) { try { URL.revokeObjectURL(url); } catch (e) {} reject(err); }
      };
      im.onerror = () => { try { URL.revokeObjectURL(url); } catch (err) {} reject(new Error("parent tile image failed")); };
      im.src = url;
    } catch (err) { reject(err); }
  });
  /* One place decides the offline stripes: a map shows them only while a tile
     is missing, and clears them when every tile has a picture. */
  var tdRouteTileCovered = (img) => {
    if (!img || !img.dataset) return false;
    if (img.dataset.tdRouteMissing === "1") return false;
    /* A cached tile counts only after its picture has loaded, so the stripes
       stay while a saved picture is still decoding. */
    return Boolean(img.complete && img.naturalWidth > 0);
  };
  var tdRouteMapRefreshOffline = (host) => {
    if (!host || !host.querySelectorAll) return;
    const imgs = Array.from(host.querySelectorAll("img[data-td-tile]"));
    if (!imgs.length) return;
    if (imgs.every(tdRouteTileCovered)) host.classList.remove("td-rm-offline");
    else if (imgs.some((img) => img.dataset && img.dataset.tdRouteMissing === "1")) host.classList.add("td-rm-offline");
  };
  var tdRouteTileMarkMissing = (img) => {
    const host = img && img.closest ? img.closest("[data-td-route-map]") : null;
    if (img && img.dataset) img.dataset.tdRouteMissing = "1";
    if (host) host.classList.add("td-rm-offline");
    return host;
  };
  var tdRouteShowCachedTile = async (img, host, response, plan = null) => {
    if (!img || !response || response.type === "opaque") return false;
    try {
      const blob = await response.blob();
      if (!blob || !blob.size) return false;
      let shown = blob;
      if (plan && plan.dz > 0) {
        img.dataset.tdTileZoomFill = String(plan.dz);
        try {
          const cropped = await tdRouteCropParentTile(blob, plan);
          if (cropped && cropped.size) shown = cropped;
        } catch (err) {
          /* Without canvas, scale and shift the parent tile into the tile box. */
          if (img.style) {
            const scale = 2 ** plan.dz;
            const left = parseFloat(img.style.left) || 0;
            const top = parseFloat(img.style.top) || 0;
            img.style.width = `${256 * scale}px`;
            img.style.height = `${256 * scale}px`;
            img.style.maxWidth = "none";
            img.style.left = `${left - plan.sx * scale}px`;
            img.style.top = `${top - plan.sy * scale}px`;
          }
        }
      }
      const obj = URL.createObjectURL(shown);
      tdRouteTileSlowClear(img);
      img.dataset.tdRouteCached = "1";
      delete img.dataset.tdRouteMissing;
      img.addEventListener("load", () => { try { URL.revokeObjectURL(obj); } catch (err) {} if (host) tdRouteMapRefreshOffline(host); }, { once: true });
      img.addEventListener("error", () => {
        try { URL.revokeObjectURL(obj); } catch (err) {}
        img.dataset.tdRouteCached = "";
        tdRouteTileMarkMissing(img);
        if (host) tdRouteMapRefreshOffline(host);
      }, { once: true });
      img.src = obj;
      return true;
    } catch (err) { return false; }
  };
  var tdRouteTileFromCache = (img) => {
    if (!img) return Promise.resolve(false);
    if (img.__tdRouteCacheJob) return img.__tdRouteCacheJob;
    const job = (async () => {
      const host = img.closest ? img.closest("[data-td-route-map]") : null;
      const url = img.dataset ? img.dataset.tdTile : "";
      if (!url) return false;
      const cache = await tdRouteTileCacheOpen();
      if (!cache) return false;
      let hit = null;
      try { hit = await cache.match(url); } catch (err) { hit = null; }
      if (hit && hit.type !== "opaque") return tdRouteShowCachedTile(img, host, hit);
      /* Cache gap: fill the tile area from a saved lower-zoom parent tile. */
      for (const plan of tdRouteTileFallbackPlan(url)) {
        let parentHit = null;
        try { parentHit = await cache.match(plan.url); } catch (err) { parentHit = null; }
        if (parentHit && parentHit.type !== "opaque") return tdRouteShowCachedTile(img, host, parentHit, plan);
      }
      return false;
    })();
    img.__tdRouteCacheJob = job;
    /* A miss is not remembered, so a tile saved later can still be used. */
    job.then((ok) => { if (!ok && img.__tdRouteCacheJob === job) img.__tdRouteCacheJob = null; }).catch(() => { if (img.__tdRouteCacheJob === job) img.__tdRouteCacheJob = null; });
    return job;
  };
  /* A slow tile (still blank after 10 seconds) uses the saved copy first, then
     marks the map as offline fallback if it still has no picture. */
  var tdRouteTileSlowCheck = (img) => {
    if (!img || img.dataset.tdRouteCached === "1") return;
    if (img.complete && img.naturalWidth > 0) return;
    img.dataset.tdRouteSlow = "1";
    tdRouteTileFromCache(img).then((ok) => {
      if (ok || img.dataset.tdRouteCached === "1" || img.__tdRouteSlowTimer) return;
      img.__tdRouteSlowTimer = setTimeout(() => {
        img.__tdRouteSlowTimer = 0;
        if (img.dataset.tdRouteCached === "1") return;
        if (img.complete && img.naturalWidth > 0) return;
        tdRouteTileMarkMissing(img);
      }, TD_ROUTE_IMG_TIMEOUT_MS);
    }).catch(() => {});
  };
  var tdRouteTileWatch = (img) => {
    if (!img || img.dataset.tdRouteCached === "1" || img.__tdRouteSlowTimer || img.dataset.tdRouteSlow === "1") return;
    img.__tdRouteSlowTimer = setTimeout(() => {
      img.__tdRouteSlowTimer = 0;
      tdRouteTileSlowCheck(img);
    }, TD_ROUTE_IMG_TIMEOUT_MS);
  };
  var tdRouteTileFailed = (img) => {
    if (!img) return;
    tdRouteTileSlowClear(img);
    const host = img.closest ? img.closest("[data-td-route-map]") : null;
    if (img.dataset && img.dataset.tdRouteCached === "1") {
      img.dataset.tdRouteCached = "";
      tdRouteTileMarkMissing(img);
      return;
    }
    tdRouteTileFromCache(img).then((ok) => {
      if (ok) { if (host) tdRouteMapRefreshOffline(host); return; }
      /* A failed image is retried once after the cache fills, when service is on. */
      const holder = img.closest ? img.closest("[data-td-driver-route],[data-td-route-modal]") : null;
      const routeId = holder ? holder.getAttribute("data-td-driver-route") || holder.getAttribute("data-td-route-modal") || "" : "";
      if (routeId && img.dataset.tdRouteRetried !== "1" && !tdRouteOfflineNow() && typeof tdRouteOfflineGet === "function") {
        const savedRoute = tdRouteOfflineGet(routeId);
        if (savedRoute) {
          img.dataset.tdRouteRetried = "1";
          tdRoutePrepareOffline(routeId, savedRoute, { force: false }).then(() => {
            img.__tdRouteCacheJob = null;
            return tdRouteTileFromCache(img);
          }).then((got) => { if (!got) tdRouteTileMarkMissing(img); }).catch(() => { tdRouteTileMarkMissing(img); });
          return;
        }
      }
      tdRouteTileMarkMissing(img);
    });
  };
  /* Smooth the drawn line inside the road path so corners are rounded on a
     driver phone screen. Endpoints stay exact. Each pass cuts corners inside
     the original segments, so the line never leaves the road corridor. */
  var tdRouteSmoothPoints = (pts, passes) => {
    let cur = (Array.isArray(pts) ? pts : []).filter((pt) => Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1])).map((pt) => [pt[0], pt[1]]);
    if (cur.length < 3) return cur;
    const n = passes === undefined ? (cur.length <= 40 ? 2 : 1) : Math.max(0, Math.min(3, Number(passes) || 0));
    for (let k = 0; k < n; k += 1) {
      const next = [cur[0]];
      for (let i = 0; i < cur.length - 1; i += 1) {
        const a = cur[i], b = cur[i + 1];
        next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      next.push(cur[cur.length - 1]);
      cur = next;
    }
    return cur;
  };
  /* Pick a map corner for the Satellite / Street button that does not cover
     the road line or either pin. Top right is the default. */
  var tdRouteLayerCorner = (screen, W, H, a, b) => {
    const ctlW = 120, ctlH = 44, pad = 8, edge = 6;
    const pts = (Array.isArray(screen) ? screen : []).concat([a, b]).filter((pt) => pt && Number.isFinite(pt.x) && Number.isFinite(pt.y));
    const boxes = [
      { key: "tr", x: W - ctlW - edge, y: edge },
      { key: "tl", x: edge, y: edge },
      { key: "br", x: W - ctlW - edge, y: H - ctlH - 24 },
      { key: "bl", x: edge, y: H - ctlH - 24 }
    ];
    let best = boxes[0], bestHits = Infinity;
    boxes.forEach((box) => {
      let hits = 0;
      pts.forEach((pt) => {
        if (pt.x >= box.x - pad && pt.x <= box.x + ctlW + pad && pt.y >= box.y - pad && pt.y <= box.y + ctlH + pad) hits += 1;
      });
      if (hits < bestHits) { bestHits = hits; best = box; }
    });
    return best.key;
  };
  var tdRouteMapPayload = (route) => ({
    geometry: (route.geometry || []).map((pt) => [tdRouteRound5(pt[0]), tdRouteRound5(pt[1])]),
    pickup: { lat: tdRouteRound5(route.pickup && route.pickup.lat), lon: tdRouteRound5(route.pickup && route.pickup.lon) },
    dropoff: { lat: tdRouteRound5(route.dropoff && route.dropoff.lat), lon: tdRouteRound5(route.dropoff && route.dropoff.lon) },
    markers: (route.markers || []).filter((m) => m && Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lon))).map((m) => ({ lat: tdRouteRound5(m.lat), lon: tdRouteRound5(m.lon), label: String(m.label || "") })),
    attribution: String(route.attribution || TD_ROUTE_TILE_ATTR),
    distanceKm: Number(route.distanceKm) || 0,
    durationSeconds: Number(route.durationSeconds) || 0
  });
  var tdRouteMapHtml = (route) => {
    if (!route || !Array.isArray(route.geometry) || route.geometry.length < 2) return "";
    const payload = JSON.stringify(tdRouteMapPayload(route)).replace(/</g, "\\u003c");
    const label = `Route map from pickup to drop-off, ${tdRouteKmText(route.distanceKm)}, ${tdRouteDurationText(route.durationSeconds)} drive`;
    return `<div class="td-route-map" data-td-route-map="1" role="img" aria-label="${esc(label)}"><script type="application/json" data-td-route-json>${payload}</script></div>`;
  };
  var tdRoutePaintHost = (host) => {
    if (!host || host.dataset.tdRoutePainted === "1") return;
    const script = host.querySelector("[data-td-route-json]");
    let data = null;
    if (script) {
      try { data = JSON.parse(script.textContent); } catch { data = null; }
    }
    /* Painting replaces the map HTML, which also removes the JSON script.
       Keep the parsed route on the host so a later repaint (layer switch or
       resize) still draws the same tiles, road line and pins. */
    if (data) host.__tdRouteData = data;
    else if (host.__tdRouteData) data = host.__tdRouteData;
    if (!data) return;
    const coords = (data && Array.isArray(data.geometry) ? data.geometry : []).filter((pt) => Array.isArray(pt) && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1]))).map((pt) => [Number(pt[0]), Number(pt[1])]);
    if (coords.length < 1) return;
    const W = Math.max(220, Math.round(host.clientWidth || 620));
    const H = Math.max(150, Math.round(host.clientHeight || 220));
    const layer = tdRouteLayer();
    const plan = tdRouteTilePlan(coords, W, H, tdRouteLayerBase(layer));
    if (!plan) return;
    host.__tdRouteTileUrls = plan.tiles.map((tile) => tile.url);
    const z = plan.z, left = plan.left, top = plan.top;
    const tiles = plan.tiles.map((tile) => `<img src="${tile.url}" data-td-tile="${tile.url}" alt="" decoding="async" loading="eager" style="left:${tile.x.toFixed(1)}px;top:${tile.y.toFixed(1)}px">`).join("");
    const screen = coords.map((pt) => {
      const p = tdRouteProject(pt[0], pt[1], z);
      return { x: p.x - left, y: p.y - top };
    });
    const a = screen[0];
    const b = screen[screen.length - 1];
    const smooth = tdRouteSmoothPoints(screen.map((p) => [p.x, p.y]));
    const points = smooth.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const layerCorner = tdRouteLayerCorner(screen, W, H, a, b);
    const markers = (data && Array.isArray(data.markers) ? data.markers : []).map((m) => ({ lat: Number(m.lat), lon: Number(m.lon), label: String(m.label || "") })).filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lon));
    const dots = markers.map((m, i) => {
      const p = tdRouteProject(m.lon, m.lat, z);
      return `<span class="td-rm-dot" style="left:${(p.x - left).toFixed(1)}px;top:${(p.y - top).toFixed(1)}px" title="${esc(m.label || `Point ${i + 1}`)}"></span>`;
    }).join("");
    const attribution = data && data.attribution ? String(data.attribution) : TD_ROUTE_TILE_ATTR;
    const hostOn = host.closest(".modal-backdrop") ? "modal" : "page";
    host.dataset.tdRoutePainted = "1";
    host.dataset.tdRouteHost = hostOn;
    if (host.dataset) host.dataset.tdRouteLayer = layer;
    if (host.classList && host.classList.toggle) host.classList.toggle("td-rm-sat", layer === "satellite");
    host.innerHTML = `<div class="td-rm-tiles">${tiles}</div>
      <svg class="td-rm-line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <polyline class="td-rm-case" points="${points}" stroke-linejoin="round" stroke-linecap="round"></polyline>
        <polyline class="td-rm-path" points="${points}" stroke-linejoin="round" stroke-linecap="round" shape-rendering="geometricPrecision"></polyline>
      </svg>
      ${dots}
      <span class="td-rm-pin td-rm-a" style="left:${a.x.toFixed(1)}px;top:${a.y.toFixed(1)}px">A</span>
      <span class="td-rm-pin td-rm-b" style="left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px">B</span>
      <button type="button" class="td-rm-layer ${layerCorner}" data-td-layer-toggle="1" data-td-layer-corner="${layerCorner}" aria-label="Switch between street map and satellite imagery">${layer === "satellite" ? "Street map" : "Satellite"}</button>
      <span class="td-rm-attrib">${esc(layer === "satellite" ? attribution.replace(/Map tiles[^·]*/i, "Imagery © Esri ") : attribution)}</span>`;
    const layerBtn = host.querySelector ? host.querySelector("[data-td-layer-toggle]") : null;
    if (layerBtn) layerBtn.addEventListener("click", () => tdRouteLayerToggle());
    host.querySelectorAll("img[data-td-tile]").forEach((img) => {
      img.addEventListener("load", () => { tdRouteTileSlowClear(img); if (img.dataset) delete img.dataset.tdRouteMissing; tdRouteMapRefreshOffline(host); });
      img.addEventListener("error", () => { tdRouteTileSlowClear(img); tdRouteTileFailed(img); });
      tdRouteTileWatch(img);
      if (tdRouteOfflineNow()) tdRouteTileFromCache(img).then((ok) => { if (!ok) { img.dataset.tdRouteMissing = "1"; host.classList.add("td-rm-offline"); } });
    });
    /* Repaint after a resize or when a route modal opens: warm the exact new map size. */
    const holder = host.closest ? host.closest("[data-td-driver-route],[data-td-route-modal]") : null;
    const routeId = holder ? holder.getAttribute("data-td-driver-route") || holder.getAttribute("data-td-route-modal") || "" : "";
    if (routeId && typeof tdRoutePrepareOffline === "function") {
      const savedRoute = typeof tdRouteOfflineGet === "function" ? tdRouteOfflineGet(routeId) : null;
      if (savedRoute) {
        const hostUrls = Array.isArray(host.__tdRouteTileUrls) ? host.__tdRouteTileUrls.slice() : [];
        setTimeout(() => {
          /* A repaint of the same ready map must not cancel a save job or repeat
             the warm. A new size or a cache gap still starts a warm. */
          tdRouteTileUrlsReady(hostUrls).then((allReady) => {
            const info = typeof tdRouteOfflineInfo === "function" ? tdRouteOfflineInfo(routeId) : null;
            const busy = tdRouteOfflineWarmJobs.has(routeId);
            if (allReady && info && (info.tileStatus === "ready" || busy)) return;
            tdRoutePrepareOffline(routeId, savedRoute);
          }).catch(() => { tdRoutePrepareOffline(routeId, savedRoute); });
        }, 0);
      }
    }
  };
  var tdRoutePaintAll = () => {
    document.querySelectorAll("[data-td-route-map]").forEach((host) => tdRoutePaintHost(host));
  };
  /* Satellite imagery uses Esri World Imagery, which needs no API key. The
     choice is saved on this device and saved route maps warm the active layer. */
  var tdRouteLayerToggle = () => {
    const next = tdRouteLayer() === "satellite" ? "street" : "satellite";
    try { if (typeof localStorage !== "undefined") localStorage.setItem(TD_ROUTE_LAYER_KEY, next); } catch (err) {}
    if (typeof accountDataPut === "function") accountDataPut("map.routeLayer", next);
    try {
      document.querySelectorAll("[data-td-route-map]").forEach((host) => { delete host.dataset.tdRoutePainted; });
    } catch (err) {}
    tdRoutePaintAll();
    try {
      const store = tdRouteOfflineRead();
      Object.keys(store).forEach((id) => {
        const entry = store[id];
        if (entry && entry.route) tdRoutePrepareOffline(id, entry.route, { force: true }).catch(() => {});
      });
    } catch (err) {}
  };
  /* The route map layer follows the account to another device too. */
  var tdRouteApplyLayerValue = (value) => {
    const layer = value === "satellite" ? "satellite" : "street";
    try { if (typeof localStorage !== "undefined") localStorage.setItem(TD_ROUTE_LAYER_KEY, layer); } catch (err) {}
    try {
      document.querySelectorAll("[data-td-route-map]").forEach((host) => { delete host.dataset.tdRoutePainted; });
    } catch (err) {}
    tdRoutePaintAll();
  };
  if (typeof accountDataRegister === "function") {
    accountDataRegister("map.routeLayer", {
      apply: tdRouteApplyLayerValue,
      read: () => {
        try { return typeof localStorage !== "undefined" ? localStorage.getItem(TD_ROUTE_LAYER_KEY) : null; } catch (err) { return null; }
      },
    });
  }
  var tdRoutePaintSoon = () => {
    if (tdRoutePaintRaf) return;
    tdRoutePaintRaf = requestAnimationFrame(() => {
      tdRoutePaintRaf = 0;
      tdRoutePaintAll();
    });
  };
  var tdRouteWire = () => {
    if (tdRouteWired) return;
    if (!document.body) return;
    tdRouteWired = true;
    try {
      const obs = new MutationObserver(() => tdRoutePaintSoon());
      obs.observe(document.body, { childList: true, subtree: true });
    } catch (err) {
    }
    window.addEventListener("resize", () => {
      document.querySelectorAll("[data-td-route-map]").forEach((host) => { delete host.dataset.tdRoutePainted; });
      tdRoutePaintSoon();
    });
  };
  if (document.body) tdRouteWire();
  else document.addEventListener("DOMContentLoaded", tdRouteWire);

  var tdRouteGeocode = async (address, city) => {
    try {
      const hit = await geocodeAddress(address, city, "");
      if (!hit || !Number.isFinite(Number(hit.lat)) || !Number.isFinite(Number(hit.lon))) return null;
      return {
        lat: tdRouteRound5(hit.lat),
        lon: tdRouteRound5(hit.lon),
        label: String(hit.label || address),
        precision: String(hit.precision || ""),
        source: hit.source === "arcgis" ? "ArcGIS" : "OpenStreetMap"
      };
    } catch (err) {
      return null;
    }
  };
  var tdRouteRoadEsri = async (from, to) => {
    if (tdRouteEsriOff) throw Object.assign(new Error("Esri routing is not set up on this server."), { fallback: true });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 18000);
    try {
      const res = await fetch(TD_ROUTE_ESRI_PROXY, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "content-type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ from: { lat: from.lat, lon: from.lon }, to: { lat: to.lat, lon: to.lon } })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.ok === false) {
        if (res.status === 503 || (data && data.code === "esri_key_missing")) tdRouteEsriOff = true;
        throw Object.assign(new Error((data && data.error) || `Esri routing answered ${res.status}.`), { fallback: true });
      }
      const coordinates = (Array.isArray(data.coordinates) ? data.coordinates : [])
        .map((pt) => [tdRouteRound5(pt[0]), tdRouteRound5(pt[1])])
        .filter((pt) => Number.isFinite(pt[0]) && Number.isFinite(pt[1]));
      if (coordinates.length < 2) throw Object.assign(new Error("Esri routing did not return a route line."), { fallback: true });
      const distanceKm = Math.round((Number(data.distanceKm) || 0) * 10) / 10;
      if (!(distanceKm > 0)) throw Object.assign(new Error("Esri routing did not return a distance."), { fallback: true });
      return {
        distanceKm,
        durationSeconds: Math.max(1, Math.round(Number(data.durationSeconds) || 60)),
        coordinates,
        routingProvider: "Esri",
        provider: "Esri World Street Map tiles · Esri World Route",
        attribution: "Map tiles © Esri · Route © Esri World Route"
      };
    } catch (err) {
      if (err && err.name === "AbortError") throw Object.assign(new Error("Esri routing timed out."), { fallback: true });
      throw Object.assign(new Error(String(err && err.message ? err.message : "Esri routing is not available.")), { fallback: true });
    } finally {
      clearTimeout(timer);
    }
  };
  var tdRouteRoadOsrm = async (from, to) => {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lon.toFixed(6)},${from.lat.toFixed(6)};${to.lon.toFixed(6)},${to.lat.toFixed(6)}?overview=full&geometries=geojson&steps=false&alternatives=false`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`The road route service answered ${res.status}.`);
      const data = await res.json();
      const rt = data && data.code === "Ok" && data.routes && data.routes[0];
      if (!rt) throw new Error("No road route was found between these addresses.");
      const coords = (rt.geometry && rt.geometry.coordinates || [])
        .map((pt) => [tdRouteRound5(pt[0]), tdRouteRound5(pt[1])])
        .filter((pt) => Number.isFinite(pt[0]) && Number.isFinite(pt[1]));
      if (coords.length < 2) throw new Error("The road route service did not return a route line.");
      return {
        distanceKm: Math.round((Number(rt.distance) || 0) / 100) / 10,
        durationSeconds: Math.max(1, Math.round(Number(rt.duration) || 0)),
        coordinates: coords,
        routingProvider: "OSRM",
        provider: "Esri World Street Map tiles · OSRM driving route",
        attribution: TD_ROUTE_TILE_ATTR
      };
    } catch (err) {
      if (err && (err.name === "AbortError" || /aborted/i.test(String(err.message || "")))) throw new Error("The route preview timed out. Try again.");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };
  var tdRouteRoad = async (from, to) => {
    try {
      return await tdRouteRoadEsri(from, to);
    } catch (errEsri) {
      const road = await tdRouteRoadOsrm(from, to);
      road.fallbackReason = String(errEsri && errEsri.message ? errEsri.message : "");
      return road;
    }
  };
  var tdRouteLookup = async (data) => {
    const fp = tdRouteFp(data);
    const hit = tdRouteCacheGet(fp);
    if (hit) return hit;
    if (tdRouteInflight.has(fp)) return tdRouteInflight.get(fp);
    const job = (async () => {
      const cityName = typeof tdCity === "function" ? tdCity(data.city).name : String(data.city || "");
      const [from, to] = await Promise.all([
        tdRouteGeocode(data.pickup, cityName),
        tdRouteGeocode(data.dropoff, cityName)
      ]);
      if (!from) throw new Error("Pickup address not found. Add a street address and city.");
      if (!to) throw new Error("Drop-off address not found. Add a street address and city.");
      const road = await tdRouteRoad(from, to);
      const now = new Date();
      const whenRaw = String(data && data.when || "").trim();
      const whenDate = whenRaw ? new Date(whenRaw) : null;
      const fromPickup = whenDate && !Number.isNaN(whenDate.getTime()) && whenDate.getTime() > now.getTime() + 60000;
      const depart = fromPickup ? whenDate : now;
      const route = {
        provider: road.provider || "Esri World Street Map tiles · OSRM driving route",
        mapProvider: "Esri",
        routingProvider: road.routingProvider || "OSRM",
        attribution: road.attribution || TD_ROUTE_TILE_ATTR,
        status: "ready",
        pickup: from,
        dropoff: to,
        distanceKm: road.distanceKm,
        durationSeconds: road.durationSeconds,
        durationMinutes: Math.max(1, Math.round(road.durationSeconds / 60)),
        pickupTime: whenRaw,
        departAt: depart.toISOString(),
        etaAt: new Date(depart.getTime() + road.durationSeconds * 1000).toISOString(),
        etaBasis: fromPickup ? "pickup time" : "leaving now",
        geometry: road.coordinates,
        computedAt: now.toISOString()
      };
      tdRouteCachePut(fp, route);
      return route;
    })();
    tdRouteInflight.set(fp, job);
    try {
      return await job;
    } finally {
      tdRouteInflight.delete(fp);
    }
  };
  var tdRouteFormKm = (fallback) => {
    try {
      const data = tdRouteFormValues();
      if (tdRouteState.status === "ready" && tdRouteState.route && tdRouteState.fp === tdRouteFp(data) && Number(tdRouteState.route.distanceKm) > 0) return Number(tdRouteState.route.distanceKm);
    } catch (err) {
    }
    return Number(fallback) || 0;
  };
  var tdRouteSyncPricing = (route = null) => {
    const distEl = document.getElementById("td-req-distance");
    const box = document.getElementById("td-estimate");
    if (route && distEl) distEl.value = Number(route.distanceKm).toFixed(1);
    if (box && typeof tdEstimateHtml === "function" && typeof val === "function") {
      const km = route ? Number(route.distanceKm) : tdRouteFormKm(val("td-req-distance"));
      const cityKey = typeof tdCity === "function" ? tdCity(val("td-req-city")).key : "calgary";
      box.innerHTML = tdEstimateHtml(cityKey, km) + (route ? `<div class="tiny dim mt6" data-route-pricing-note="1">Route distance ${Number(route.distanceKm).toFixed(1)} km sets the price.</div>` : "");
      box.dataset.kmSource = route ? "route" : "typed";
      box.dataset.km = String(km);
    }
    if (typeof tdRefreshRequestContract === "function") tdRefreshRequestContract();
  };
  var tdRoutePreviewRender = () => {
    const box = document.getElementById("td-route-preview");
    if (!box) return;
    const st = tdRouteState.status;
    box.dataset.tdRouteStatus = st;
    const head = (badgeText, tone) => `<div class="td-route-preview-head"><div><b>Route preview</b><span class="tiny dim">Esri map · pickup to drop-off</span></div><span class="pill ${tone}">${esc(badgeText)}</span></div>`;
    if (st === "ready" && tdRouteState.route) {
      const r = tdRouteState.route;
      box.innerHTML = `${head("Route ready", "ok")}
        ${tdRouteMapHtml(r)}
        <div class="td-route-metrics">
          <div><span>Distance</span><b id="td-route-distance" data-route-distance>${esc(tdRouteKmText(r.distanceKm))}</b></div>
          <div><span>Drive time</span><b id="td-route-duration" data-route-duration>${esc(tdRouteDurationText(r.durationSeconds))}</b></div>
          <div><span>${esc(tdRouteEtaLabel(r))}</span><b id="td-route-eta" data-route-eta>${esc(tdRouteEtaText(r.etaAt))}</b></div>
        </div>
        <div class="tiny dim mt6">Pickup: ${esc(r.pickup?.label || "")} · Drop-off: ${esc(r.dropoff?.label || "")} · Routing: ${esc(r.routingProvider || "OSRM")}</div>`;
      tdRouteSyncPricing(r);
      tdRoutePaintSoon();
      return;
    }
    if (st === "loading") {
      box.innerHTML = `${head("Finding route", "warn")}<div class="td-route-pending">Looking up the pickup and drop-off addresses, then the road route…</div>`;
      return;
    }
    if (st === "error") {
      box.innerHTML = `${head("Check addresses", "warn")}<div class="note mt8">${esc(tdRouteState.error || "The route preview could not be loaded.")}</div>`;
      tdRouteSyncPricing(null);
      return;
    }
    box.innerHTML = `${head("Route preview", "muted")}<div class="td-route-pending">Enter the pickup and drop-off addresses to see the Esri map with distance in km, drive time and ETA from the pickup time.</div>`;
    tdRouteSyncPricing(null);
  };
  var tdRouteFormValues = () => ({
    pickup: typeof val === "function" ? val("td-req-pickup") : "",
    dropoff: typeof val === "function" ? val("td-req-dropoff") : "",
    city: typeof val === "function" ? val("td-req-city") : "",
    when: typeof val === "function" ? val("td-req-when") : ""
  });
  var tdRoutePreviewStart = async (data) => {
    const fp = tdRouteFp(data);
    const token = ++tdRouteState.token;
    tdRouteState.fp = fp;
    tdRouteState.status = "loading";
    tdRouteState.route = null;
    tdRouteState.error = "";
    tdRoutePreviewRender();
    try {
      const route = await tdRouteLookup(data);
      if (token !== tdRouteState.token) return route;
      tdRouteState.status = "ready";
      tdRouteState.route = route;
      tdRouteState.error = "";
      tdRoutePreviewRender();
      return route;
    } catch (err) {
      if (token !== tdRouteState.token) return null;
      tdRouteState.status = "error";
      tdRouteState.route = null;
      tdRouteState.error = String(err && err.message ? err.message : "The route preview could not be loaded.");
      tdRoutePreviewRender();
      return null;
    }
  };
  var tdRouteFormSchedule = (delay = 500) => {
    const box = document.getElementById("td-route-preview");
    if (!box) return;
    clearTimeout(tdRouteState.timer);
    const data = tdRouteFormValues();
    const fp = tdRouteFp(data);
    if (!data.pickup || !data.dropoff) {
      tdRouteState.token += 1;
      tdRouteState.fp = fp;
      tdRouteState.status = "idle";
      tdRouteState.route = null;
      tdRouteState.error = "";
      tdRoutePreviewRender();
      return;
    }
    if (tdRouteState.fp === fp && tdRouteState.status === "ready" && tdRouteState.route) {
      tdRoutePreviewRender();
      return;
    }
    const cached = tdRouteCacheGet(fp);
    if (cached) {
      tdRouteState.token += 1;
      tdRouteState.fp = fp;
      tdRouteState.status = "ready";
      tdRouteState.route = cached;
      tdRouteState.error = "";
      tdRoutePreviewRender();
      return;
    }
    tdRouteState.fp = fp;
    tdRouteState.status = "loading";
    tdRouteState.route = null;
    tdRouteState.error = "";
    tdRoutePreviewRender();
    tdRouteState.timer = setTimeout(() => tdRoutePreviewStart(data), delay);
  };
  var tdRouteForFormSave = async (data) => {
    const fp = tdRouteFp(data);
    if (tdRouteState.fp === fp && tdRouteState.status === "ready" && tdRouteState.route) return tdRouteState.route;
    const cached = tdRouteCacheGet(fp);
    if (cached) return cached;
    try {
      return await tdRouteLookup(data);
    } catch (err) {
      return null;
    }
  };
  var tdRouteMetricsHtml = (route) => `<div class="td-route-metrics">
        <div><span>Distance</span><b data-route-distance>${esc(tdRouteKmText(route.distanceKm))}</b></div>
        <div><span>Drive time</span><b data-route-duration>${esc(tdRouteDurationText(route.durationSeconds))}</b></div>
        <div><span>${esc(tdRouteEtaLabel(route))}</span><b data-route-eta>${esc(tdRouteEtaText(route.etaAt))}</b></div>
      </div>`;
  var tdRouteSavedHtml = (route, id = "") => {
    if (!route || !Array.isArray(route.geometry) || route.geometry.length < 2) return "";
    return `<div class="td-route-saved mt10" data-td-saved-route="${esc(id)}" data-route-provider="${esc(route.routingProvider || "")}" data-route-km="${esc(String(route.distanceKm ?? ""))}" data-route-eta-basis="${esc(route.etaBasis || "")}">
      <div class="td-route-preview-head"><div><b>Saved route preview</b><span class="tiny dim">Esri map · pickup to drop-off${route.routingProvider ? ` · ${esc(route.routingProvider)} routing` : ""}</span></div><span class="pill ok">Route saved</span></div>
      ${tdRouteMapHtml(route)}
      ${tdRouteMetricsHtml(route)}
      <div class="tiny dim mt6">Pickup: ${esc(route.pickup?.label || "")} · Drop-off: ${esc(route.dropoff?.label || "")} · Saved ${esc(fmtDateTime(route.savedAt || route.computedAt || ""))}</div>
      <div class="btn-row mt8"><button class="btn sm ghost" type="button" data-action="td-route-open" data-id="${esc(id)}">${icon("route")}Open saved route</button></div>
    </div>`;
  };
  var tdRouteModalHtml = (route, id = "") => {
    if (!route) return "";
    return `<div class="td-route-saved td-route-modal" data-td-route-modal="${esc(id)}" data-route-provider="${esc(route.routingProvider || "")}" data-route-km="${esc(String(route.distanceKm ?? ""))}">
      <div class="td-route-preview-head"><div><b>Saved delivery route</b><span class="tiny dim">Esri map · pickup to drop-off${route.routingProvider ? ` · ${esc(route.routingProvider)} routing` : ""}</span></div><span class="pill ok">${esc(tdRouteKmText(route.distanceKm))}</span></div>
      ${tdRouteMapHtml(route)}
      ${tdRouteMetricsHtml(route)}
      <div class="receipt mt10">
        ${kv("Pickup", esc(route.pickup?.label || ""))}
        ${kv("Drop-off", esc(route.dropoff?.label || ""))}
        ${kv("Requested pickup time", esc(route.pickupTime ? fmtDateTime(new Date(route.pickupTime).toISOString()) : "Leaving now"))}
        ${kv("Routing", esc(route.routingProvider || "OSRM") + (route.routingProvider === "Esri" ? " World Route" : " fallback"))}
        ${kv("Route saved", esc(fmtDateTime(route.savedAt || route.computedAt || "")))}
      </div>
      <div class="tiny dim mt6">${esc(route.attribution || TD_ROUTE_TILE_ATTR)}</div>
    </div>`;
  };
