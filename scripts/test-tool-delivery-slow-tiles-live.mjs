// Live test for Tool Delivery route map tiles: slow tiles and failed tiles.
// Runs against the deployed site with a phone viewport (390x844, Firefox).
// The tile service worker is stubbed out for the page-level cases so the test
// can delay or fail exact tile responses. The service worker 8 second timeout
// is covered by scripts/test-tool-delivery-units.mjs.
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const TARGET = (process.env.TD_LIVE_URL || 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page/').replace(/\/?$/, '/');
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const ROUTE_ID = 'TD-OFF1';
const TILE_MATCH = (u) => u.href.includes('arcgisonline');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const makeState = () => {
  const st = baseOffice('contractor', 'driver.rig@example.com');
  st.role = 'contractor'; st.ownerEmail = OWNER; st.ownerName = 'Owner Account'; st.sampleMode = false;
  st.staffSession = 'driver.rig@example.com'; st.customerSession = ''; st.staffContractorId = 'C-D1';
  st.auth = { ...(st.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'driver.rig@example.com' };
  st.profile = { ...(st.profile || {}), email: 'driver.rig@example.com', name: 'Alex Rigrunner' };
  const now = new Date().toISOString();
  const geometry = [[-114.06609, 51.04575], [-114.052, 51.056], [-114.04, 51.07], [-114.022, 51.0865]];
  const route = {
    provider: 'Esri World Street Map tiles · Esri World Route', mapProvider: 'Esri', routingProvider: 'Esri',
    attribution: 'Map tiles © Esri · Route © Esri World Route', status: 'ready',
    pickup: { lat: 51.04575, lon: -114.06609, label: '200 8th Ave SW, Calgary, Alberta', source: 'ArcGIS', precision: 'exact' },
    dropoff: { lat: 51.0865, lon: -114.022, label: '2000 Airport Rd NE, Calgary, Alberta', source: 'ArcGIS', precision: 'exact' },
    distanceKm: 12.4, durationSeconds: 1080, durationMinutes: 18, pickupTime: now,
    departAt: now, etaAt: new Date(Date.now() - 20 * 60000).toISOString(), etaBasis: 'pickup time', geometry, computedAt: now, savedAt: now
  };
  const rate = { cityKey: 'calgary', cityName: 'Calgary', ratePerKm: 1.91, distanceKm: 12.4, distanceCharge: 23.68, pickupFee: 35, dropoffFee: 35, driverFees: 70, tigerDistanceFee: 5.92, tigerLabourFee: 10.5, tigerFeeFull: 16.42, premiumDiscount: 0, premium: false, tigerFee: 16.42, driverPay: 93.68, customerTotal: 110.1 };
  const activeReq = {
    id: ROUTE_ID, at: now, portal: 'Partner portal', requestedByRole: 'Partner', requestedByEmail: 'partner@example.com', requestedByName: 'Pat Partner', party: 'P1 Partner Ltd',
    contactEmail: 'partner@example.com', email: 'partner@example.com', phone: '403-555-0101', contractorId: 'C-P1', city: 'calgary', pickupAddress: '200 8 Ave SW, Calgary, AB', dropoffAddress: '2000 Airport Rd NE, Calgary, AB',
    distanceKm: 12.4, kmRequested: 12.4, kmSource: 'route', kmRoute: 12.4, kmStatus: 'accepted', kmChanged: false, kmApprovedBy: 'Tiger Striped office', kmApprovedAt: now,
    when: now, tools: '2 cordless drills, 1 miter saw', toolCount: 3, notes: '', moveToNewJob: true, rate, driverId: 'D-1', driverName: 'Alex Rigrunner',
    buyerTerms: { signedName: 'Pat Partner', signedAt: now, accepted: true, role: 'contractor' },
    pickup: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: now, driverSignedName: 'Alex Rigrunner' },
    dropoff: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '', driverNote: '', buyerCondition: '', buyerNote: '' },
    route, routeStatus: 'saved', status: 'Driver accepted - partner release needed', payoutStatus: 'Pending', trip: undefined, checkIns: []
  };
  const d1 = { id: 'D-1', name: 'Alex Rigrunner', company: 'Bow Valley Tool Runs', email: 'driver.rig@example.com', phone: '403-555-0188', city: 'calgary', status: 'Active', vehicle: '2021 Ford F-150', plate: 'BTR-4410', plateClass: 'Class 1' };
  st.toolDelivery = { applications: [d1], requests: [activeReq], documents: [], counters: {}, driverViewId: 'D-1' };
  st.roofing = { ...(st.roofing || {}), workOrders: [] };
  st.alerts = []; st.audit = []; st.transactions = [];
  st.accounting = { ...(st.accounting || {}), journal: [], version: 16, seq: 0 };
  return st;
};

const openPage = async (browser, tileHandler) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); });
  await page.route('**/api/**', (r) => r.abort());
  /* Stub the service worker so Playwright can delay or fail exact tile responses. */
  await context.addInitScript(() => {
    try {
      const stub = { register: () => Promise.reject(new Error('slow-tile-test')), getRegistrations: () => Promise.resolve([]), ready: new Promise(() => {}), addEventListener: () => {}, removeEventListener: () => {} };
      Object.defineProperty(Navigator.prototype, 'serviceWorker', { get: () => stub, configurable: true });
    } catch (err) {}
  });
  if (tileHandler) await page.route(TILE_MATCH, (r) => tileHandler(r));
  const st = makeState();
  await page.addInitScript(({ k, s, origin }) => {
    try {
      if (location.origin === origin && !sessionStorage.getItem('tsf-probe-seeded')) {
        localStorage.setItem(k, JSON.stringify(s));
        localStorage.removeItem('tsf-no-service-mode-v1');
        localStorage.removeItem('tsf-td-route-offline-v1');
        for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'partner']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
        sessionStorage.setItem('tsf-probe-seeded', '1');
      }
    } catch (err) {}
  }, { k: KEY, s: st, origin: new URL(TARGET).origin });
  return { context, page, errs };
};

const goTool = async (page) => {
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tool-delivery`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#app .shell', { timeout: 30000 });
  await page.waitForTimeout(400);
};
const waitMap = (page) => page.waitForFunction((id) => {
  const card = document.querySelector(`[data-td-driver-route="${id}"]`);
  return card && card.querySelectorAll('[data-td-route-map] img').length > 0;
}, ROUTE_ID, { timeout: 20000 });
const waitReady = (page, timeout = 30000) => page.waitForFunction((id) => {
  const el = document.querySelector(`[data-td-route-offline-status="${id}"]`);
  return el && el.textContent.trim() === 'Offline ready';
}, ROUTE_ID, { timeout });
const stats = (page) => page.evaluate((id) => {
  const card = document.querySelector(`[data-td-driver-route="${id}"]`);
  const imgs = [...(card?.querySelectorAll('[data-td-route-map] img') || [])];
  const host = card?.querySelector('[data-td-route-map]');
  const snap = JSON.parse(localStorage.getItem('tsf-td-route-offline-v1') || '{}')[id] || null;
  const srcs = imgs.map((i) => String(i.currentSrc || i.src || '').slice(0, 12));
  return {
    status: document.querySelector(`[data-td-route-offline-status="${id}"]`)?.textContent || '',
    snapStatus: snap?.tileStatus || '', snapCached: snap ? `${snap.tilesCached ?? ''}/${snap.tiles ?? ''}` : '',
    tiles: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
    cachedAttr: imgs.filter((i) => i.dataset.tdRouteCached === '1').length,
    blobSrc: srcs.filter((s) => s.startsWith('blob:')).length,
    zoomFill: imgs.filter((i) => i.dataset.tdTileZoomFill).length,
    retried: imgs.filter((i) => i.dataset.tdRouteRetried === '1').length,
    missing: imgs.filter((i) => i.dataset.tdRouteMissing === '1').length,
    offlineClass: Boolean(host?.classList.contains('td-rm-offline')),
    lines: card?.querySelectorAll('.td-rm-line').length || 0,
    pins: card?.querySelectorAll('.td-rm-pin').length || 0,
  };
}, ROUTE_ID);

const only = process.env.ONLY || '';
const run = (name) => !only || only.split(',').includes(name);
const results = {};
const browser = await firefox.launch({ headless: true });
try {
  if (run('1')) {
    // S1: all tiles slow 23 s, no saved copy. Stripes show at ~20 s, then clear when tiles arrive.
    let seen = 0;
    const { context, page, errs } = await openPage(browser, async (route) => {
      seen += 1; await sleep(23000);
      try { await route.continue(); } catch {}
    });
    await goTool(page);
    await waitMap(page);
    await sleep(10500);
    const at10 = await stats(page);
    assert.ok(at10.status !== 'Saving map...', 'all slow tiles: save status leaves Saving map by 10 s: ' + at10.status);
    await sleep(10500);
    const at21 = await stats(page);
    assert.equal(at21.offlineClass, true, 'all slow tiles: fallback stripes show after the second wait');
    assert.equal(at21.loaded, 0, 'all slow tiles: no tile loaded yet');
    await sleep(4000);
    const at25 = await stats(page);
    assert.equal(at25.loaded, at25.tiles, 'all slow tiles: late tiles load');
    assert.equal(at25.offlineClass, false, 'all slow tiles: stripes clear when every tile loads');
    assert.equal(at25.lines, 1);
    assert.equal(at25.pins, 2);
    assert.deepEqual(errs, []);
    await page.locator(`[data-td-driver-route="${ROUTE_ID}"]`).scrollIntoViewIfNeeded();
    await sleep(300);
    await page.screenshot({ path: 'files/tb939-live-slow-late-load.png' });
    results.s1_all_slow_no_cache = { requests: seen, at10, at21, at25 };
    console.log('PASS live slow tiles: all tiles slow 23 s show stripes at 20 s and clear at 23 s; save status ends by 10 s');
    await context.close();
  }
  if (run('2')) {
    // S2: one tile slow 13 s, other tiles and parent tiles normal, no saved copy.
    let targetUrl = '';
    const { context, page, errs } = await openPage(browser, async (route) => {
      const url = route.request().url();
      if (!targetUrl) targetUrl = url;
      if (url === targetUrl) { await sleep(13000); try { await route.continue(); } catch {} return; }
      try { await route.continue(); } catch {}
    });
    await goTool(page);
    await waitMap(page);
    await sleep(11500);
    const at11 = await stats(page);
    assert.equal(at11.loaded, at11.tiles, 'one slow tile: map draws all tiles');
    assert.ok(at11.zoomFill >= 1, 'one slow tile: the slow tile fills from a saved parent tile');
    assert.equal(at11.offlineClass, false, 'one slow tile: no stripes when a saved parent covers the tile');
    assert.equal(at11.status, 'Offline ready', 'one slow tile: save status is Offline ready: ' + at11.status);
    assert.equal(at11.snapStatus, 'ready');
    assert.equal(at11.lines, 1);
    assert.equal(at11.pins, 2);
    assert.deepEqual(errs, []);
    results.s2_one_slow_no_cache = { targetUrl, at11 };
    console.log('PASS live slow tiles: one slow tile fills from a saved parent tile and stays Offline ready');
    await context.close();
  }
  if (run('3')) {
    // S3: one tile fails (HTTP 500), other tiles normal, no saved copy.
    let targetUrl = '';
    let seen = 0;
    const { context, page, errs } = await openPage(browser, async (route) => {
      seen += 1;
      const url = route.request().url();
      if (!targetUrl) targetUrl = url;
      if (url === targetUrl) { try { await route.fulfill({ status: 500, body: 'fail' }); } catch {} return; }
      try { await route.continue(); } catch {}
    });
    await goTool(page);
    await waitMap(page);
    await sleep(5000);
    const at5 = await stats(page);
    assert.equal(at5.loaded, at5.tiles, 'one failed tile: map draws all tiles');
    assert.ok(at5.zoomFill >= 1, 'one failed tile: the failed tile fills from a saved parent tile');
    assert.equal(at5.offlineClass, false, 'one failed tile: no stripes when a saved parent covers the tile');
    assert.equal(at5.status, 'Offline ready', 'one failed tile: save status is Offline ready: ' + at5.status);
    assert.ok(at5.retried <= 1, 'one failed tile: image retries at most once: ' + at5.retried);
    assert.equal(at5.lines, 1);
    assert.equal(at5.pins, 2);
    assert.deepEqual(errs, []);
    results.s3_one_failed_no_cache = { targetUrl, requests: seen, at5 };
    console.log('PASS live slow tiles: one failed tile fills from a saved parent tile and stays Offline ready');
    await context.close();
  }
  if (run('4')) {
    // S4: all tiles fail (HTTP 500), no saved copy.
    let seen = 0;
    const { context, page, errs } = await openPage(browser, async (route) => {
      seen += 1; try { await route.fulfill({ status: 500, body: 'fail' }); } catch {}
    });
    await goTool(page);
    await waitMap(page);
    await sleep(6000);
    const at6 = await stats(page);
    await sleep(6000);
    const at12 = await stats(page);
    assert.equal(at6.loaded, 0, 'all failed tiles: no tile loads');
    assert.equal(at6.offlineClass, true, 'all failed tiles: fallback stripes show');
    assert.equal(at6.missing, at6.tiles, 'all failed tiles: every tile is marked missing');
    assert.equal(at6.status, 'Map not saved', 'all failed tiles: status says Map not saved: ' + at6.status);
    assert.equal(at6.lines, 1, 'all failed tiles: route line still draws');
    assert.equal(at6.pins, 2, 'all failed tiles: pins still draw');
    assert.equal(at12.offlineClass, true, 'all failed tiles: stripes stay');
    assert.ok(seen <= 40, 'all failed tiles: retries stay bounded: ' + seen);
    assert.deepEqual(errs, []);
    await page.locator(`[data-td-driver-route="${ROUTE_ID}"]`).scrollIntoViewIfNeeded();
    await sleep(300);
    await page.screenshot({ path: 'files/tb939-live-slow-all-failed.png' });
    results.s4_all_failed_no_cache = { requests: seen, at6, at12 };
    console.log('PASS live slow tiles: all tiles failed show stripes, keep line and pins, and retries stay bounded (' + seen + ' requests)');
    await context.close();
  }
  if (run('5')) {
    // S5: saved copy + all tiles slow 13 s on reload.
    let slow = false; let seen = 0;
    const { context, page, errs } = await openPage(browser, async (route) => {
      seen += 1;
      if (slow) await sleep(13000);
      try { await route.continue(); } catch {}
    });
    await goTool(page);
    await waitMap(page);
    await waitReady(page);
    const warm = await stats(page);
    seen = 0; slow = true;
    const t0 = Date.now();
    await goTool(page);
    await waitMap(page);
    await page.waitForFunction((id) => {
      const card = document.querySelector(`[data-td-driver-route="${id}"]`);
      const imgs = [...(card?.querySelectorAll('[data-td-route-map] img') || [])];
      return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0) && imgs.every((i) => i.dataset.tdRouteCached === '1');
    }, ROUTE_ID, { timeout: 8000 });
    const ms = Date.now() - t0;
    const done = await stats(page);
    assert.equal(done.cachedAttr, done.tiles, 'saved copy slow tiles: every tile uses the saved copy');
    assert.equal(done.blobSrc, done.tiles, 'saved copy slow tiles: every tile uses a cache blob');
    assert.equal(done.offlineClass, false, 'saved copy slow tiles: no stripes');
    assert.equal(done.status, 'Offline ready');
    assert.ok(ms < 8000, 'saved copy slow tiles: saved tiles draw without waiting for the slow network: ' + ms + ' ms');
    assert.deepEqual(errs, []);
    results.s5_saved_copy_slow = { warm, ms, requests: seen, done };
    console.log('PASS live slow tiles: saved route draws from saved copies in ' + ms + ' ms while tiles are slow');
    await context.close();
  }
  if (run('6')) {
    // S6: saved copy + one tile fails (HTTP 500) on reload.
    let targetUrl = ''; let seen = 0; let mode = false;
    const { context, page, errs } = await openPage(browser, async (route) => {
      seen += 1;
      const url = route.request().url();
      if (!targetUrl) targetUrl = url;
      if (mode && url === targetUrl) { try { await route.fulfill({ status: 500, body: 'fail' }); } catch {} return; }
      try { await route.continue(); } catch {}
    });
    await goTool(page);
    await waitMap(page);
    await waitReady(page);
    seen = 0; mode = true;
    const t0 = Date.now();
    await goTool(page);
    await waitMap(page);
    await page.waitForFunction((id) => {
      const card = document.querySelector(`[data-td-driver-route="${id}"]`);
      const imgs = [...(card?.querySelectorAll('[data-td-route-map] img') || [])];
      return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0) && imgs.every((i) => i.dataset.tdRouteCached === '1');
    }, ROUTE_ID, { timeout: 8000 });
    const ms = Date.now() - t0;
    await sleep(1000);
    const done = await stats(page);
    assert.equal(done.cachedAttr, done.tiles, 'saved copy failed tile: every tile uses the saved copy');
    assert.equal(done.blobSrc, done.tiles, 'saved copy failed tile: every tile uses a cache blob');
    assert.equal(done.offlineClass, false, 'saved copy failed tile: no stripes');
    assert.equal(done.status, 'Offline ready');
    assert.deepEqual(errs, []);
    results.s6_saved_copy_failed = { targetUrl, ms, requests: seen, done };
    console.log('PASS live slow tiles: saved route draws from saved copies in ' + ms + ' ms when one tile fails');
    await context.close();
  }
  writeFileSync('files/tb939-live-slow-tiles-result.json', JSON.stringify({ build: 'tb939', target: TARGET, checkedAt: new Date().toISOString(), results }, null, 2));
  console.log('ALL tb939 LIVE SLOW TILE CHECKS PASSED');
} finally {
  await browser.close();
}
