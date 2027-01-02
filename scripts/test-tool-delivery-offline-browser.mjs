// Tool Delivery offline map and route cache browser check (build tb939):
// active route card, route snapshot cache, Esri tile cache, wide map exact-size
// warming, and offline reload / route modal in the phone viewport (390x844) plus desktop.
//   node scripts/test-tool-delivery-offline-browser.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';
import { startStaticServer } from './local-static-server.mjs';

const staticSrv = await startStaticServer();
const PORT = staticSrv.port;
const LOCAL = staticSrv.target;
const newest = (readFileSync('src/js/views/whats-new.js', 'utf8').match(/id:\s*"(tb\d+)"/) || [])[1] || 'tb938';
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const PICK = { lat: 51.04575, lon: -114.06609 };
const DROP = { lat: 51.0865, lon: -114.022 };
const PICKUP = '200 8 Ave SW, Calgary, AB';
const DROPOFF = '2000 Airport Rd NE, Calgary, AB';
const TILE_CACHE = 'tiger-striped-route-tiles-v1';
const ROUTE_CACHE_KEY = 'tsf-td-route-offline-v1';
const ROUTE_ID = 'TD-OFF1';

const CERT = mkdtempSync(path.join(os.tmpdir(), 'tsf-offline-cert-'));
let proxy = null;
let proxyClosed = false;
const stop = async () => {
  try { await staticSrv.stop(); } catch {}
  try { if (!proxyClosed) proxy?.close(); } catch {}
  try { rmSync(CERT, { recursive: true, force: true }); } catch {}
};
process.on('exit', () => { try { rmSync(CERT, { recursive: true, force: true }); } catch {} });
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1', '-keyout', `${CERT}/key.pem`, '-out', `${CERT}/cert.pem`], { stdio: 'ignore' });
proxy = https.createServer({ key: readFileSync(`${CERT}/key.pem`), cert: readFileSync(`${CERT}/cert.pem`) }, (req, res) => {
  const up = http.request({ host: '127.0.0.1', port: PORT, path: req.url, method: req.method, headers: req.headers }, (answer) => {
    res.writeHead(answer.statusCode || 502, answer.headers);
    answer.pipe(res);
  });
  up.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(up);
});
await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
const TLS_PORT = proxy.address().port;
const SECURE = `https://127.0.0.1:${TLS_PORT}/`;

const browser = await firefox.launch({ headless: true });
const errs = [];
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
  await page.route('**/api/**', (r) => r.abort());
  const settle = (ms = 500) => page.waitForTimeout(ms);
  const stateOf = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const toastText = () => page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '));
  const closeModal = async () => {
    const close = page.locator('#modal-root [data-modal-close]').first();
    if (await close.count()) await close.click();
    await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 5000 }).catch(() => {});
  };
  const waitShell = async () => {
    await page.waitForSelector('#app .shell', { timeout: 20000 });
    await settle(600);
  };
  const reloadAt = async (hash) => {
    await page.goto('about:blank');
    await page.goto(`${SECURE}#/${hash}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitShell();
  };
  const tileStats = async (selector) => page.evaluate((sel) => {
    const imgs = [...document.querySelectorAll(sel)];
    const maps = [...document.querySelectorAll('[data-td-route-map]')];
    return {
      count: imgs.length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      cachedAttr: imgs.filter((i) => i.dataset.tdRouteCached === '1').length,
      blobSrc: imgs.filter((i) => String(i.src || '').startsWith('blob:')).length,
      remoteSrc: imgs.filter((i) => String(i.src || '').startsWith('https://server.arcgisonline.com/')).length,
      offlineMaps: maps.filter((m) => m.classList.contains('td-rm-offline')).length,
      lines: document.querySelectorAll('[data-td-route-map] .td-rm-line').length,
      pins: document.querySelectorAll('[data-td-route-map] .td-rm-pin').length,
    };
  }, selector);
  const noOverflow = async () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  await page.goto(SECURE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(() => new Promise((res) => { const r = indexedDB.deleteDatabase('tsf-demo-store'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));

  const st = baseOffice('admin', OWNER);
  st.role = 'contractor';
  st.ownerEmail = OWNER;
  st.ownerName = 'Owner Account';
  st.sampleMode = false;
  st.staffSession = 'driver.rig@example.com';
  st.customerSession = '';
  st.staffContractorId = 'C-D1';
  st.auth = { ...(st.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'driver.rig@example.com' };
  st.profile = { ...(st.profile || {}), email: 'driver.rig@example.com', name: 'Alex Rigrunner' };
  const now = new Date().toISOString();
  const later = new Date(Date.now() - 20 * 60000).toISOString();
  const d1 = { id: 'D-1', name: 'Alex Rigrunner', company: 'Bow Valley Tool Runs', email: 'driver.rig@example.com', phone: '403-555-0188', city: 'calgary', status: 'Active', vehicle: '2021 Ford F-150', plate: 'BTR-4410', plateClass: 'Class 1' };
  const rate = {
    cityKey: 'calgary', cityName: 'Calgary', ratePerKm: 1.91, distanceKm: 12.4, distanceCharge: 23.68,
    pickupFee: 35, dropoffFee: 35, driverFees: 70, tigerDistanceFee: 5.92, tigerLabourFee: 10.5,
    tigerFeeFull: 16.42, premiumDiscount: 0, premium: false, tigerFee: 16.42, driverPay: 93.68, customerTotal: 110.1
  };
  const geometry = [[-114.06609, 51.04575], [-114.052, 51.056], [-114.04, 51.07], [-114.022, 51.0865]];
  const route = {
    provider: 'Esri World Street Map tiles · Esri World Route', mapProvider: 'Esri', routingProvider: 'Esri',
    attribution: 'Map tiles © Esri · Route © Esri World Route', status: 'ready',
    pickup: { lat: PICK.lat, lon: PICK.lon, label: '200 8th Ave SW, Calgary, Alberta', source: 'ArcGIS', precision: 'exact' },
    dropoff: { lat: DROP.lat, lon: DROP.lon, label: '2000 Airport Rd NE, Calgary, Alberta', source: 'ArcGIS', precision: 'exact' },
    distanceKm: 12.4, durationSeconds: 1080, durationMinutes: 18, pickupTime: now,
    departAt: now, etaAt: later, etaBasis: 'pickup time', geometry, computedAt: now, savedAt: now
  };
  const activeReq = {
    id: ROUTE_ID, at: now, portal: 'Partner portal', requestedByRole: 'Partner',
    requestedByEmail: 'partner@example.com', requestedByName: 'Pat Partner', party: 'P1 Partner Ltd',
    contactEmail: 'partner@example.com', email: 'partner@example.com', phone: '403-555-0101', contractorId: 'C-P1',
    city: 'calgary', pickupAddress: PICKUP, dropoffAddress: DROPOFF,
    distanceKm: 12.4, kmRequested: 12.4, kmSource: 'route', kmRoute: 12.4, kmStatus: 'accepted', kmChanged: false, kmApprovedBy: 'Tiger Striped office', kmApprovedAt: now,
    when: now, tools: '2 cordless drills, 1 miter saw', toolCount: 3, notes: '', moveToNewJob: true, rate,
    driverId: 'D-1', driverName: 'Alex Rigrunner',
    buyerTerms: { signedName: 'Pat Partner', signedAt: now, accepted: true, role: 'contractor' },
    pickup: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: now, driverSignedName: 'Alex Rigrunner' },
    dropoff: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '', driverNote: '', buyerCondition: '', buyerNote: '' },
    route, routeStatus: 'saved', status: 'Driver accepted - partner release needed', payoutStatus: 'Pending', trip: undefined, checkIns: []
  };
  st.toolDelivery = { applications: [d1], requests: [activeReq], documents: [], counters: {}, driverViewId: 'D-1' };
  st.roofing = { ...(st.roofing || {}), workOrders: [] };
  st.alerts = [];
  st.audit = []; st.transactions = [];
  st.accounting = { ...(st.accounting || {}), journal: [], version: 16, seq: 0 };

  await page.evaluate(({ k, s, owner }) => {
    localStorage.setItem(k, JSON.stringify(s));
    localStorage.removeItem('tsf-no-service-mode-v1');
    localStorage.removeItem('tsf-td-route-offline-v1');
    for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'partner']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
  }, { k: KEY, s: st, owner: OWNER });
  await reloadAt('tool-delivery');

  // Wait for the service worker to install and take charge.
  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'no-service-worker';
    const ready = await Promise.race([
      navigator.serviceWorker.ready.then((reg) => ({ ok: true, script: reg.active?.scriptURL || '' })),
      new Promise((resolve) => setTimeout(() => resolve({ ok: false }), 20000)),
    ]);
    return ready;
  });
  assert.equal(swReady.ok, true, 'service worker did not become ready');
  assert.ok(String(swReady.script || '').includes(`sw.${newest}.js`), `service worker should be sw.${newest}.js: ` + swReady.script);
  await reloadAt('tool-delivery');
  assert.ok(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'service worker should control the page');

  // Active route card on the driver desk.
  await page.waitForSelector(`[data-td-driver-route="${ROUTE_ID}"]`, { timeout: 15000 });
  try {
    await page.waitForFunction((id) => {
      const el = document.querySelector(`[data-td-route-offline-status="${id}"]`);
      return el && el.textContent.trim() === 'Offline ready';
    }, ROUTE_ID, { timeout: 45000 });
  } catch (e) {
    throw e;
  }
  const card = page.locator(`[data-td-driver-route="${ROUTE_ID}"]`);
  const cardText = await card.innerText();
  assert.ok(cardText.includes('Active route'), 'active route card title');
  assert.ok(cardText.toLowerCase().includes('open active route') && cardText.toLowerCase().includes('save map for offline'), 'active route controls');
  assert.ok(cardText.includes('12.4 km') || cardText.includes('12.4'), 'route distance shown on active route card');
  const onlineTiles = await tileStats(`[data-td-driver-route="${ROUTE_ID}"] [data-td-route-map] img`);
  assert.ok(onlineTiles.count > 0, 'phone active route map should have tiles');
  assert.ok(onlineTiles.loaded > 0, 'phone active route map tiles should load online');
  assert.equal(onlineTiles.offlineMaps, 0, 'online map should not be in offline fallback');
  assert.ok(onlineTiles.lines >= 1 && onlineTiles.pins >= 2, 'active route line and pins draw');
  assert.ok(await noOverflow(), 'phone active route card should not scroll sideways');

  const cached = await page.evaluate(async ({ tc, rc, id }) => {
    const cache = await caches.open(tc);
    const keys = await cache.keys();
    const urls = keys.map((k) => k.url);
    const snap = JSON.parse(localStorage.getItem(rc) || '{}');
    return {
      tileCount: urls.length,
      firstTile: urls[0] || '',
      esri: urls.filter((u) => u.includes('server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/')).length,
      snapshot: snap[id] || null,
      snapshotGeometry: snap[id]?.route?.geometry?.length || 0,
      snapshotStatus: snap[id]?.tileStatus || '',
      tilesCached: snap[id]?.tilesCached || 0,
    };
  }, { tc: TILE_CACHE, rc: ROUTE_CACHE_KEY, id: ROUTE_ID });
  assert.ok(cached.tileCount > 0 && cached.esri === cached.tileCount, 'Esri route tiles should be in Cache Storage');
  assert.equal(cached.snapshot.id, ROUTE_ID, 'route snapshot saved in localStorage');
  assert.equal(cached.snapshotGeometry, geometry.length, 'route snapshot keeps geometry');
  assert.equal(cached.snapshotStatus, 'ready', 'route snapshot status should be offline ready');
  assert.equal(cached.tilesCached, cached.tileCount, 'route snapshot records cached tile count');

  // Save button repeats the offline save and shows the toast.
  await card.locator('[data-action="td-route-offline-save"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll('#toasts *')].some((el) => el.textContent.includes('Map saved for offline')), null, { timeout: 30000 });
  console.log('PASS phone active route card warmed map tiles and route snapshot; Save map for offline toast shown');

  // Wide desktop map: warm the exact rendered tile URLs and confirm Offline ready matches them.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await page.waitForSelector(`[data-td-driver-route="${ROUTE_ID}"]`, { timeout: 20000 });
  try {
    await page.waitForFunction((id) => {
      const el = document.querySelector(`[data-td-route-offline-status="${id}"]`);
      return el && el.textContent.trim() === 'Offline ready';
    }, ROUTE_ID, { timeout: 25000 });
  } catch (e) {
    throw e;
  }
  const wideReady = await page.evaluate(async ({ id, tc }) => {
    const card = document.querySelector(`[data-td-driver-route="${id}"]`);
    const urls = [...(card?.querySelectorAll('[data-td-route-map] img') || [])].map((img) => img.dataset.tdTile).filter(Boolean);
    const cache = await caches.open(tc);
    let cached = 0;
    for (const url of urls) if (await cache.match(url)) cached += 1;
    return { tiles: urls.length, cached, keys: (await cache.keys()).length, loaded: [...(card?.querySelectorAll('[data-td-route-map] img') || [])].filter((i) => i.complete && i.naturalWidth > 0).length };
  }, { id: ROUTE_ID, tc: TILE_CACHE });
  assert.ok(wideReady.tiles > 0 && wideReady.cached === wideReady.tiles, 'every rendered desktop tile is cached before Offline ready: ' + JSON.stringify(wideReady));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await page.waitForSelector(`[data-td-driver-route="${ROUTE_ID}"]`, { timeout: 20000 });
  await page.waitForFunction((id) => {
    const el = document.querySelector(`[data-td-route-offline-status="${id}"]`);
    return el && el.textContent.trim() === 'Offline ready';
  }, ROUTE_ID, { timeout: 45000 });

  // Remove req.route and reload WITHOUT service. The route snapshot and cached tiles must carry the active route.
  await page.unroute('**/api/**');
  try { proxy?.close(); proxyClosed = true; } catch {}
  proxy = null;
  await sleep(400);
  await page.evaluate(({ k, id }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    const req = (s.toolDelivery?.requests || []).find((r) => r.id === id);
    if (req) delete req.route;
    localStorage.setItem(k, JSON.stringify(s));
  }, { k: KEY, id: ROUTE_ID });
  await context.setOffline(true);
  // Remove one exact rendered phone tile so the offline check covers the parent tile gap fill.
  const gapUrl = await page.evaluate(async ({ tc, id }) => {
    const card = document.querySelector(`[data-td-driver-route="${id}"]`);
    const url = card?.querySelector('[data-td-route-map] img[data-td-tile]')?.dataset.tdTile || '';
    if (url) { const cache = await caches.open(tc); await cache.delete(url); }
    return url;
  }, { tc: TILE_CACHE, id: ROUTE_ID });
  assert.ok(gapUrl, 'phone map tile URL found for the cache gap check');
  const gapParts = gapUrl.match(/\/tile\/(\d+)\/(\d+)\/(\d+)$/);
  assert.ok(gapParts, 'tile URL has zoom, row and column: ' + gapUrl);
  const gapZ = Number(gapParts[1]), gapRow = Number(gapParts[2]), gapCol = Number(gapParts[3]);
  const gapParents = [1, 2].map((dz) => {
    const f = 2 ** dz;
    return gapUrl.replace(/\/tile\/\d+\/\d+\/\d+$/, `/tile/${gapZ - dz}/${Math.floor(gapRow / f)}/${Math.floor(gapCol / f)}`);
  });
  const gapParentsSaved = await page.evaluate(async ({ tc, urls }) => {
    const cache = await caches.open(tc);
    let n = 0;
    for (const u of urls) if (await cache.match(u)) n += 1;
    return n;
  }, { tc: TILE_CACHE, urls: gapParents });
  assert.ok(gapParentsSaved >= 1, 'a saved parent tile is on the device for the gap fill: ' + JSON.stringify(gapParents));
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await page.waitForSelector(`[data-td-driver-route="${ROUTE_ID}"]`, { timeout: 20000 });
  await page.waitForFunction((id) => {
    const card = document.querySelector(`[data-td-driver-route="${id}"]`);
    if (!card) return false;
    const imgs = [...card.querySelectorAll('[data-td-route-map] img')];
    return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, ROUTE_ID, { timeout: 25000 });
  await page.waitForFunction((id) => {
    const el = document.querySelector(`[data-td-route-offline-status="${id}"]`);
    return el && el.textContent.trim() === 'Offline ready';
  }, ROUTE_ID, { timeout: 30000 });
  const offlineCardText = await card.innerText();
  const offlineSnapInfo = await page.evaluate(({ k, rc, id, tc }) => {
    const snap = JSON.parse(localStorage.getItem(rc) || '{}')[id] || null;
    return { role: JSON.parse(localStorage.getItem(k) || '{}').role, snap: snap ? { tileStatus: snap.tileStatus, tiles: snap.tiles, tilesCached: snap.tilesCached, note: snap.note || '' } : null };
  }, { k: KEY, rc: ROUTE_CACHE_KEY, id: ROUTE_ID, tc: TILE_CACHE });
  assert.ok(offlineCardText.includes('Active route') && offlineCardText.includes('12.4 km'), 'active route card comes from cached route snapshot with no req.route');
  assert.ok(offlineCardText.includes('Offline ready'), 'offline route status pill stays Offline ready: ' + JSON.stringify(offlineCardText.slice(0, 200)));
  const offlineTiles = await tileStats(`[data-td-driver-route="${ROUTE_ID}"] [data-td-route-map] img`);
  assert.ok(offlineTiles.count > 0 && offlineTiles.loaded === offlineTiles.count, 'all offline active route tiles should render');
  assert.equal(offlineTiles.cachedAttr, offlineTiles.count, 'every offline active route tile comes from the saved cache copy');
  assert.equal(offlineTiles.blobSrc, offlineTiles.count, 'every offline active route tile uses a cache blob URL');
  assert.equal(offlineTiles.offlineMaps, 0, 'offline active route map should not show fallback stripes');
  const gapFills = await page.evaluate((id) => [...document.querySelectorAll(`[data-td-driver-route="${id}"] [data-td-route-map] img`)].filter((i) => i.dataset.tdTileZoomFill === '1' || i.dataset.tdTileZoomFill === '2').length, ROUTE_ID);
  assert.ok(gapFills >= 1, 'one removed exact tile is filled from a saved parent tile offline');
  assert.ok(offlineTiles.lines >= 1 && offlineTiles.pins >= 2, 'offline active route line and pins draw');
  assert.ok(await noOverflow(), 'phone offline active route card should not scroll sideways');
  await card.scrollIntoViewIfNeeded();
  await settle(400);
  await page.screenshot({ path: 'files/tb939-phone-offline-active-route.png' });
  await card.screenshot({ path: 'files/tb939-phone-offline-active-card.png' });

  // Open the active route modal offline from the cached route snapshot.
  await page.locator(`[data-td-driver-route="${ROUTE_ID}"] [data-action="td-route-open"]`).click();
  await page.waitForSelector(`#modal-root [data-td-route-modal="${ROUTE_ID}"]`, { timeout: 10000 });
  await page.waitForFunction((id) => {
    const modal = document.querySelector(`#modal-root [data-td-route-modal="${id}"]`);
    if (!modal) return false;
    const imgs = [...modal.querySelectorAll('[data-td-route-map] img')];
    return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, ROUTE_ID, { timeout: 20000 });
  const modalTiles = await tileStats(`#modal-root [data-td-route-modal="${ROUTE_ID}"] [data-td-route-map] img`);
  assert.ok(modalTiles.count > 0 && modalTiles.loaded === modalTiles.count, 'offline route modal tiles render');
  assert.equal(modalTiles.cachedAttr, modalTiles.count, 'every offline modal tile comes from the saved cache copy');
  assert.equal(modalTiles.blobSrc, modalTiles.count, 'every offline modal tile uses a cache blob URL');
  assert.equal(modalTiles.offlineMaps, 0, 'offline route modal map has no fallback stripes');
  assert.ok(modalTiles.lines >= 1 && modalTiles.pins >= 2, 'offline route modal line and pins draw');
  const modalText = await page.locator(`#modal-root [data-td-route-modal="${ROUTE_ID}"]`).innerText();
  assert.ok(modalText.includes('12.4') && modalText.includes('Map tiles'), 'offline route modal keeps route metrics and attribution');
  assert.ok(await noOverflow(), 'phone offline route modal should not scroll sideways');
  await settle(500);
  await page.screenshot({ path: 'files/tb939-phone-offline-route-modal.png' });
  await closeModal();
  console.log('PASS phone offline reload opens active route and modal with cached tiles, line, pins and no sideways scroll');

  // Desktop local check with no service, using the saved route snapshot.
  await page.evaluate(({ k, id, rc }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    const req = (s.toolDelivery?.requests || []).find((r) => r.id === id);
    const snap = JSON.parse(localStorage.getItem(rc) || '{}')[id];
    if (req && snap?.route) req.route = snap.route;
    localStorage.setItem(k, JSON.stringify(s));
  }, { k: KEY, id: ROUTE_ID, rc: ROUTE_CACHE_KEY });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await page.waitForSelector(`[data-td-driver-route="${ROUTE_ID}"]`, { timeout: 20000 });
  await page.waitForFunction((id) => {
    const card = document.querySelector(`[data-td-driver-route="${id}"]`);
    if (!card) return false;
    const imgs = [...card.querySelectorAll('[data-td-route-map] img')];
    return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, ROUTE_ID, { timeout: 25000 });
  const desktopTiles = await tileStats(`[data-td-driver-route="${ROUTE_ID}"] [data-td-route-map] img`);
  assert.ok(desktopTiles.count > 0 && desktopTiles.loaded === desktopTiles.count, 'desktop offline active route tiles render');
  assert.equal(desktopTiles.cachedAttr, desktopTiles.count, 'every desktop offline tile comes from the saved cache copy');
  assert.equal(desktopTiles.blobSrc, desktopTiles.count, 'every desktop offline tile uses a cache blob URL');
  assert.equal(desktopTiles.offlineMaps, 0, 'desktop offline map has no fallback stripes');
  await page.locator(`[data-td-driver-route="${ROUTE_ID}"]`).scrollIntoViewIfNeeded();
  await settle(400);
  await page.screenshot({ path: 'files/tb939-desktop-offline-active-route.png' });
  assert.equal(errs.length, 0, 'no page errors: ' + errs.join(' | '));
  console.log('PASS desktop local offline active route renders cached tiles');
} finally {
  await browser.close();
  await stop();
}
