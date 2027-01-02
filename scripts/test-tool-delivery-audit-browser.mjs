// Focused local browser check for tb936:
// access privacy, ownership checks, check-in gates, 20 s watchdog, phone layout.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';
import { localTarget } from './local-static-server.mjs';

const __srv = await localTarget();
const TARGET = __srv.target;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const PICK = { lat: 51.04575, lon: -114.06609 };
const DROP = { lat: 51.0865, lon: -114.022 };
const PICKUP = '200 8 Ave SW, Calgary, AB';
const DROPOFF = '2000 Airport Rd NE, Calgary, AB';

const browser = await firefox.launch({ headless: true });
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/server.arcgisonline.com/**', (r) => r.abort());
  await page.addInitScript(() => {
    window.__tdGeoLast = null;
    window.__tdGeoNow = null;
    window.__tdGeoWatchers = {};
    window.__tdGeoNext = 1;
    window.__tdIntervals = [];
    window.__tdCleared = [];
    window.__tdWatchdogCb = null;
    const realSetInterval = window.setInterval.bind(window);
    window.setInterval = (fn, ms, ...args) => {
      const id = realSetInterval(fn, ms, ...args);
      window.__tdIntervals.push({ id, ms, fn, args });
      if (Number(ms) === 20000) window.__tdWatchdogCb = () => fn(...args);
      return id;
    };
    const realClearInterval = window.clearInterval.bind(window);
    window.clearInterval = (id) => {
      window.__tdCleared.push(id);
      return realClearInterval(id);
    };
    window.__tdGeoFix = (lat, lon, accuracy = 8) => {
      window.__tdGeoLast = { lat, lon, accuracy };
    };
    const geo = {
      watchPosition(ok) {
        const id = window.__tdGeoNext++;
        window.__tdGeoWatchers[id] = ok;
        return id;
      },
      clearWatch(id) { delete window.__tdGeoWatchers[id]; },
      getCurrentPosition(ok) {
        const last = window.__tdGeoLast || { lat: 51.04575, lon: -114.06609, accuracy: 9 };
        const stamp = window.__tdGeoNow || Date.now();
        setTimeout(() => ok({ coords: { latitude: last.lat, longitude: last.lon, accuracy: last.accuracy || 9, speed: 0, heading: 90 }, timestamp: stamp }), 10);
      }
    };
    Object.defineProperty(navigator, 'geolocation', { configurable: true, get: () => geo });
  });
  const settle = (ms = 500) => page.waitForTimeout(ms);
  const stateOf = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const reqOf = async (id) => (await stateOf()).toolDelivery.requests.find((x) => x.id === id);
  const toastText = () => page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '));
  const closeModal = async () => {
    const close = page.locator('#modal-root [data-modal-close]').first();
    if (await close.count()) await close.click();
    await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 5000 }).catch(() => {});
  };
  const reloadAt = async (hash) => {
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/${hash}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell', { timeout: 15000 });
    await settle(800);
  };
  const setRole = async (role) => {
    await page.evaluate(({ k, role, owner }) => {
      const s2 = JSON.parse(localStorage.getItem(k) || '{}');
      s2.adminView = null;
      if (role === 'admin') {
        s2.role = 'admin'; s2.customerSession = ''; s2.staffSession = ''; s2.staffContractorId = null;
        s2.auth = { ...(s2.auth || {}), email: owner, signedOut: false, onboarded: true, loginDue: false };
        s2.profile = { ...(s2.profile || {}), email: owner, name: 'Owner Account' };
      } else if (role === 'driver') {
        s2.role = 'contractor'; s2.customerSession = ''; s2.staffSession = 'driver.rig@example.com'; s2.staffContractorId = 'C-D1';
        s2.auth = { ...(s2.auth || {}), email: 'driver.rig@example.com', signedOut: false, onboarded: true, loginDue: false };
        s2.profile = { ...(s2.profile || {}), email: 'driver.rig@example.com', name: 'Alex Rigrunner' };
      } else if (role === 'other-driver') {
        s2.role = 'contractor'; s2.customerSession = ''; s2.staffSession = 'other.rig@example.com'; s2.staffContractorId = 'C-D2';
        s2.auth = { ...(s2.auth || {}), email: 'other.rig@example.com', signedOut: false, onboarded: true, loginDue: false };
        s2.profile = { ...(s2.profile || {}), email: 'other.rig@example.com', name: 'Other Driver' };
      } else if (role === 'partner') {
        s2.role = 'contractor'; s2.customerSession = ''; s2.staffSession = 'partner@example.com'; s2.staffContractorId = 'C-P1';
        s2.auth = { ...(s2.auth || {}), email: 'partner@example.com', signedOut: false, onboarded: true, loginDue: false };
        s2.profile = { ...(s2.profile || {}), email: 'partner@example.com', name: 'Pat Partner' };
      } else if (role === 'customer') {
        s2.role = 'customer'; s2.customerSession = 'customer@example.com'; s2.staffSession = ''; s2.staffContractorId = null;
        s2.auth = { ...(s2.auth || {}), email: 'customer@example.com', signedOut: false, onboarded: true, loginDue: false };
        s2.profile = { ...(s2.profile || {}), email: 'customer@example.com', name: 'Casey Customer' };
      }
      localStorage.setItem(k, JSON.stringify(s2));
    }, { k: KEY, role, owner: OWNER });
    await reloadAt('tool-delivery');
  };

  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => new Promise((res) => { const r = indexedDB.deleteDatabase('tsf-demo-store'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));

  const st = baseOffice('admin', OWNER);
  st.role = 'admin';
  st.ownerEmail = OWNER;
  st.ownerName = 'Owner Account';
  st.sampleMode = false;
  st.staffSession = '';
  st.customerSession = '';
  st.staffContractorId = null;
  st.auth = { ...(st.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: OWNER };
  st.profile = { ...(st.profile || {}), email: OWNER, name: 'Owner Account' };
  const now = new Date().toISOString();
  const later = new Date(Date.now() - 20 * 60000).toISOString();
  const d1 = { id: 'D-1', name: 'Alex Rigrunner', company: 'Bow Valley Tool Runs', email: 'driver.rig@example.com', phone: '403-555-0188', city: 'calgary', status: 'Active', vehicle: '2021 Ford F-150', plate: 'BTR-4410', plateClass: 'Class 1' };
  const d2 = { id: 'D-2', name: 'Blair Other', company: 'Other Tool Runs', email: 'other.rig@example.com', phone: '403-555-0199', city: 'calgary', status: 'Active', vehicle: '2022 Ram 1500', plate: 'OTH-2201', plateClass: 'Class 1' };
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
  const pt = (lat, lon, at) => ({ lat, lon, at, accuracy: 7, speed: 5, heading: 90, source: 'gps' });
  const trip = {
    id: 'TRIP-TD-VIS', requestId: 'TD-VIS', driverId: 'D-1', driverName: 'Alex Rigrunner', vehicle: '2021 Ford F-150', plate: 'BTR-4410',
    status: 'ended', startedAt: later, endedAt: now, lastAt: now, updatedAt: now, kmDriven: 9.876, pointCount: 3,
    points: [pt(51.04575, -114.06609, later), pt(51.06, -114.048, later), pt(51.0865, -114.022, now)],
    stops: [{ id: 'STOP-1', startedAt: later, endedAt: now, lat: 51.04575, lon: -114.06609, minutes: 2.5, alerted: true, alertAt: now, near: 'at pickup' }],
    source: 'browser geolocation', createdOffline: false, lastOffline: false
  };
  const checkin = (kind, inside, distanceM) => ({ id: `CHK-${kind}-${inside}`, kind, at: now, by: 'Alex Rigrunner', lat: inside ? PICK.lat : 51.0005, lon: inside ? PICK.lon : -114.1555, accuracy: 8, distanceM, inside, radiusM: 150, center: { ...PICK, label: 'Saved route point', precision: 'route' }, offline: false });
  const baseReq = (id, extra = {}) => ({
    id, at: now, portal: 'Partner portal', requestedByRole: 'Partner',
    requestedByEmail: 'partner@example.com', requestedByName: 'Pat Partner', party: 'P1 Partner Ltd',
    contactEmail: 'partner@example.com', email: 'partner@example.com', phone: '403-555-0101', contractorId: 'C-P1',
    city: 'calgary', pickupAddress: PICKUP, dropoffAddress: DROPOFF,
    distanceKm: 12.4, kmRequested: 12.4, kmSource: 'route', kmRoute: 12.4, kmStatus: 'accepted', kmChanged: false, kmApprovedBy: 'Tiger Striped office', kmApprovedAt: now,
    when: now, tools: '2 cordless drills, 1 miter saw', toolCount: 3, notes: '', moveToNewJob: true, rate,
    driverId: 'D-1', driverName: 'Alex Rigrunner',
    buyerTerms: { signedName: 'Pat Partner', signedAt: now, accepted: true, role: 'contractor' },
    pickup: { buyerSignedAt: now, buyerSignedName: 'Pat Partner', driverSignedAt: now, driverSignedName: 'Alex Rigrunner' },
    dropoff: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '', driverNote: '', buyerCondition: '', buyerNote: '' },
    route, routeStatus: 'saved', status: 'In transit', payoutStatus: 'Pending', ...extra
  });
  const tdVis = baseReq('TD-VIS', { status: 'Completed', dropoff: { buyerSignedAt: now, buyerSignedName: 'Pat Partner', driverSignedAt: now, driverSignedName: 'Alex Rigrunner', driverNote: 'Delivered', buyerCondition: 'All tools received in good condition', buyerNote: '' }, trip, checkIns: [checkin('pickup', true, 12), checkin('dropoff', false, 900)] });
  const tdPick2 = baseReq('TD-PICK2', { status: 'Driver accepted - partner release needed', pickup: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: now, driverSignedName: 'Alex Rigrunner' }, trip: undefined, checkIns: [] });
  const tdDrop2 = baseReq('TD-DROP2', { status: 'In transit', trip: undefined, checkIns: [] });
  const tdWd = baseReq('TD-WD', { status: 'In transit', trip: undefined, checkIns: [] });
  st.toolDelivery = { applications: [d1, d2], requests: [tdVis, tdPick2, tdDrop2, tdWd], documents: [], counters: {}, driverViewId: 'D-1' };
  st.roofing = { ...(st.roofing || {}), workOrders: [] };
  st.alerts = [
    { id: 'AL-STOP', tone: 'warn', title: 'Tool delivery driver stopped · TD-VIS', body: 'Alex Rigrunner stopped 2 min at 51.04575, -114.06609 (at pickup). Plate BTR-4410.', at: now, read: false, icon: 'alert', link: '#/tool-delivery', roles: ['admin', 'sales'], driverId: 'D-1' },
    { id: 'AL-GEO', tone: 'warn', title: 'Tool delivery driver outside drop-off geofence · TD-VIS', body: 'Alex Rigrunner checked in 900 m from drop-off.', at: now, read: false, icon: 'alert', link: '#/tool-delivery', roles: ['admin', 'sales'], driverId: 'D-1' },
    { id: 'AL-GEN', tone: 'info', title: 'General shop notice', body: 'This notice is for everyone.', at: now, read: false, icon: 'bell', link: '#/today', roles: null, driverId: '' }
  ];
  st.audit = []; st.transactions = [];
  st.accounting = { ...(st.accounting || {}), journal: [], version: 16, seq: 0 };

  await page.evaluate(({ k, s, owner }) => {
    window.__owner = owner;
    localStorage.setItem(k, JSON.stringify(s));
    localStorage.removeItem('tsf-no-service-mode-v1');
    for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'partner']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
  }, { k: KEY, s: st, owner: OWNER });
  await reloadAt('tool-delivery');

  // ---- A. Partner (requester): redacted card, own route opens, trip open blocked ----
  await setRole('partner');
  assert.equal(await page.locator('[data-td-trip-history="TD-VIS"]').count(), 0, 'partner does not see trip history');
  assert.equal(await page.locator('[data-td-checkin-log-card="TD-VIS"]').count(), 0, 'partner does not see precise check-in log');
  assert.equal(await page.locator('[data-td-checkin-summary-card="TD-VIS"]').count(), 1, 'partner sees a plain check-in summary');
  const partnerCardText = await page.locator('[data-request-id="TD-VIS"]').innerText();
  assert.ok(!partnerCardText.includes('9.88 km driven') && !partnerCardText.includes('51.04575'), 'no trip points or km driven leak on partner card');
  assert.ok(!partnerCardText.includes('900 m') && !partnerCardText.includes('Inside geofence') && !partnerCardText.includes('Outside geofence'), 'no geofence distance or state leak on partner card');
  await page.locator('[data-td-saved-route="TD-VIS"] [data-action="td-route-open"]').click();
  await page.waitForSelector('#modal-root [data-td-route-modal="TD-VIS"]', { timeout: 8000 });
  await closeModal();
  // Inject a trip-open button as the partner. It must be refused.
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button id="evil-trip" data-action="td-trip-open" data-id="TD-VIS">x</button>'));
  await page.locator('#evil-trip').click();
  await settle(300);
  assert.equal(await page.locator('#modal-root [data-td-trip-modal]').count(), 0, 'partner cannot open trip history');
  assert.ok((await toastText()).includes('Office or assigned driver only'), 'partner gets access message: ' + await toastText());
  console.log('PASS partner sees no precise trip or check-in data, can open own route, cannot open trip history');

  // ---- B. Alerts visible to office and assigned driver only ----
  const bellTitles = async () => {
    await page.locator('[data-action="bell"]').first().click();
    await page.waitForSelector('#modal-root .modal', { timeout: 6000 });
    const text = await page.locator('#modal-root .modal').innerText();
    await closeModal();
    return text;
  };
  const partnerBell = await bellTitles();
  assert.ok(!partnerBell.includes('driver stopped') && !partnerBell.includes('outside drop-off geofence'), 'partner bell hides driver alerts');
  assert.ok(partnerBell.includes('General shop notice'), 'partner still sees general notice');
  await setRole('customer');
  const customerBell = await bellTitles();
  assert.ok(!customerBell.includes('driver stopped') && !customerBell.includes('outside drop-off geofence'), 'customer bell hides driver alerts');
  await setRole('other-driver');
  const otherBell = await bellTitles();
  assert.ok(!otherBell.includes('driver stopped') && !otherBell.includes('outside drop-off geofence'), 'other driver bell hides another driver alerts');
  await setRole('driver');
  const driverBell = await bellTitles();
  assert.ok(driverBell.includes('driver stopped') && driverBell.includes('outside drop-off geofence'), 'assigned driver sees own driver alerts');
  assert.equal(await page.locator('[data-td-trip-history="TD-VIS"]').count(), 0, 'driver request-cards are not used for precise data');
  // Assigned driver can open their trip history from the driver desk.
  const driverTripBtn = page.locator('[data-action="td-trip-open"][data-id="TD-VIS"]').first();
  await driverTripBtn.click();
  await page.waitForSelector('#modal-root [data-td-trip-modal="TD-VIS"]', { timeout: 8000 });
  await closeModal();
  // Assigned driver route open is allowed; inject since the route card is not on the driver desk.
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button id="drv-route" data-action="td-route-open" data-id="TD-VIS">r</button>'));
  await page.locator('#drv-route').click();
  await page.waitForSelector('#modal-root [data-td-route-modal="TD-VIS"]', { timeout: 8000 });
  await closeModal();
  console.log('PASS stop and geofence alerts are visible only to office and the assigned driver; assigned driver opens trip and route');

  // ---- C. Unrelated customer and other driver cannot open route ----
  await setRole('customer');
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button id="evil-route" data-action="td-route-open" data-id="TD-VIS">r</button>'));
  await page.locator('#evil-route').click();
  await settle(300);
  assert.equal(await page.locator('#modal-root [data-td-route-modal]').count(), 0, 'unrelated customer cannot open saved route');
  assert.ok((await toastText()).includes('Not your route'), 'unrelated customer gets access message: ' + await toastText());
  await setRole('other-driver');
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button id="evil-trip2" data-action="td-trip-open" data-id="TD-VIS">t</button><button id="evil-route2" data-action="td-route-open" data-id="TD-VIS">r</button>'));
  await page.locator('#evil-trip2').click();
  await settle(200);
  assert.equal(await page.locator('#modal-root [data-td-trip-modal]').count(), 0, 'other driver cannot open trip history');
  await page.locator('#evil-route2').click();
  await settle(200);
  assert.equal(await page.locator('#modal-root [data-td-route-modal]').count(), 0, 'other driver cannot open saved route');
  console.log('PASS ownership checks refuse unrelated customers and other drivers');

  // ---- D. Office override and check-in gates ----
  await setRole('admin');
  // Office can sign pickup release without a check-in (override).
  await page.locator('[data-action="td-buyer-pickup-open"][data-id="TD-PICK2"]').click();
  await page.waitForSelector('#modal-root form[data-modal-form]', { timeout: 6000 });
  await closeModal();
  // Partner without check-in is blocked.
  await setRole('partner');
  await page.locator('[data-action="td-buyer-pickup-open"][data-id="TD-PICK2"]').click();
  await settle(300);
  assert.equal(await page.locator('#modal-root form[data-modal-form]').count(), 0, 'partner pickup release blocked without check-in');
  assert.ok((await toastText()).includes('Pickup check-in needed'), 'toast explains pickup check-in: ' + await toastText());
  // Driver checks in inside pickup geofence, then partner can sign.
  await setRole('driver');
  await page.evaluate(({ lat, lon }) => window.__tdGeoFix(lat, lon, 6), PICK);
  await page.locator('[data-td-checkin-card="TD-PICK2"] [data-action="td-checkin"][data-kind="pickup"]').click();
  await page.waitForFunction(() => {
    const s2 = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const r = (s2.toolDelivery?.requests || []).find((x) => x.id === 'TD-PICK2');
    return Boolean(r && r.checkIns?.some((c) => c.kind === 'pickup'));
  }, null, { timeout: 8000 });
  const pickCheck = (await reqOf('TD-PICK2')).checkIns.at(-1);
  assert.equal(pickCheck.inside, true, 'pickup check-in inside 150 m');
  await setRole('partner');
  await page.locator('[data-action="td-buyer-pickup-open"][data-id="TD-PICK2"]').click();
  await page.waitForSelector('#modal-root form[data-modal-form]', { timeout: 6000 });
  await closeModal();
  // Outside drop-off check-in alerts with roles + driverId, then blocks non-office; inside check-in unblocks.
  await setRole('driver');
  await page.evaluate(() => window.__tdGeoFix(51.0005, -114.1555, 10));
  await page.locator('[data-td-checkin-card="TD-DROP2"] [data-action="td-checkin"][data-kind="dropoff"]').click();
  await page.waitForFunction(() => {
    const s2 = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const r = (s2.toolDelivery?.requests || []).find((x) => x.id === 'TD-DROP2');
    return Boolean(r && r.checkIns?.some((c) => c.kind === 'dropoff'));
  }, null, { timeout: 8000 });
  const outCheck = (await reqOf('TD-DROP2')).checkIns.at(-1);
  assert.equal(outCheck.inside, false, 'outside drop-off check-in saved');
  const outAlert = (await stateOf()).alerts.find((a) => /outside drop-off geofence · TD-DROP2/.test(a.title));
  assert.ok(outAlert && outAlert.roles?.includes('admin') && outAlert.roles?.includes('sales') && outAlert.driverId === 'D-1', 'outside alert targets office roles and assigned driver: ' + JSON.stringify(outAlert));
  await page.locator('[data-action="td-driver-dropoff-open"][data-id="TD-DROP2"]').click();
  await settle(300);
  assert.equal(await page.locator('#modal-root form[data-modal-form]').count(), 0, 'outside check-in blocks driver drop-off');
  assert.ok((await toastText()).includes('Outside drop-off geofence'), 'toast explains outside geofence: ' + await toastText());
  await page.evaluate(({ lat, lon }) => window.__tdGeoFix(lat, lon, 6), DROP);
  await page.locator('[data-td-checkin-card="TD-DROP2"] [data-action="td-checkin"][data-kind="dropoff"]').click();
  await page.waitForFunction(() => {
    const s2 = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const r = (s2.toolDelivery?.requests || []).find((x) => x.id === 'TD-DROP2');
    return Boolean(r && r.checkIns?.filter((c) => c.kind === 'dropoff').length >= 2 && r.checkIns.at(-1).inside === true);
  }, null, { timeout: 8000 });
  await page.locator('[data-action="td-driver-dropoff-open"][data-id="TD-DROP2"]').click();
  await page.waitForSelector('#modal-root form[data-modal-form]', { timeout: 6000 });
  await closeModal();
  console.log('PASS check-in rules: office override, pickup release gate, outside check-in alert + block, inside check-in unblocks');

  // ---- E. 20 second watchdog detects a stop on a still phone ----
  await setRole('admin');
  assert.equal(await page.locator('#td-driver-desk').count(), 1, 'admin views driver desk');
  await page.locator('[data-action="td-track-start"][data-id="TD-WD"]').click();
  await page.waitForSelector('[data-td-track-card="TD-WD"][data-track-status="active"]', { timeout: 6000 });
  await settle(300);
  const watchdog = await page.evaluate(() => {
    const item = window.__tdIntervals.find((x) => Number(x.ms) === 20000);
    return { ms: item ? item.ms : 0, cb: Boolean(window.__tdWatchdogCb), id: item ? item.id : null };
  });
  assert.ok(watchdog.ms >= 15000 && watchdog.ms <= 30000 && watchdog.cb, 'watchdog interval is on at 15-30 s: ' + JSON.stringify(watchdog));
  const t0 = Date.now() - 200000;
  const tick = async (atMs, lat, lon) => {
    await page.evaluate(({ atMs, lat, lon }) => {
      window.__tdGeoLast = { lat, lon, accuracy: 8 };
      window.__tdGeoNow = atMs;
      if (window.__tdWatchdogCb) window.__tdWatchdogCb();
    }, { atMs, lat, lon });
    await settle(300);
  };
  await tick(t0, PICK.lat, PICK.lon);
  await tick(t0 + 65000, PICK.lat, PICK.lon);
  await tick(t0 + 130000, PICK.lat, PICK.lon);
  await tick(t0 + 195000, PICK.lat, PICK.lon);
  let wReq = await reqOf('TD-WD');
  assert.ok(wReq.trip.points.length >= 4, 'watchdog saved heartbeat points: ' + wReq.trip.points.length);
  assert.ok(wReq.trip.points.some((p) => p.source === 'watchdog fix'), 'points record watchdog source');
  assert.ok(wReq.trip.stops.length >= 1 && wReq.trip.stops[0].alerted, 'still phone creates a stop and alert: ' + JSON.stringify(wReq.trip.stops));
  const wdAlert = (await stateOf()).alerts.find((a) => /driver stopped · TD-WD/.test(a.title));
  assert.ok(wdAlert && wdAlert.roles?.includes('admin') && wdAlert.roles?.includes('sales') && wdAlert.driverId === 'D-1', 'stop alert targets office and assigned driver: ' + JSON.stringify(wdAlert));
  assert.equal((await stateOf()).alerts.filter((a) => /driver stopped · TD-WD/.test(a.title)).length, 1, 'one stop alert only');
  await page.locator('[data-action="td-track-stop"][data-id="TD-WD"]').click();
  await page.waitForSelector('[data-td-track-card="TD-WD"][data-track-status="ended"]', { timeout: 5000 });
  const cleared = await page.evaluate((id) => window.__tdCleared.includes(id), watchdog.id);
  assert.equal(cleared, true, 'watchdog interval stops with End tracking');
  console.log('PASS 20 second watchdog saves points on a still phone, alerts once and stops with tracking:', { points: wReq.trip.points.length, stop: wReq.trip.stops[0].minutes + ' min' });

  // ---- F. Phone layout: request card has more room and no sideways scroll ----
  await setRole('admin');
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(700);
  const phone = await page.evaluate(() => {
    const card = document.querySelector('.td-request-card[data-request-id="TD-VIS"]');
    const outer = card?.closest('.col > .card');
    const receipt = card?.querySelector('.receipt');
    const r = card.getBoundingClientRect();
    const or = outer.getBoundingClientRect();
    const cs = getComputedStyle(card);
    return {
      docScroll: document.documentElement.scrollWidth, innerWidth: window.innerWidth,
      card: { l: r.left, r: r.right, w: r.width, o: card.scrollWidth - card.clientWidth, pad: cs.paddingLeft },
      outer: { l: or.left, r: or.right, w: or.width },
      receiptOverflow: receipt.scrollWidth - receipt.clientWidth,
      signCols: getComputedStyle(card.querySelector('.td-sign-grid')).gridTemplateColumns.split(' ').length
    };
  });
  assert.ok(phone.docScroll <= phone.innerWidth + 1, 'no sideways page scroll on phone: ' + JSON.stringify(phone));
  assert.ok(phone.card.l >= 0 && phone.card.r <= phone.innerWidth + 1 && phone.card.o <= 1, 'phone request card fits viewport: ' + JSON.stringify(phone));
  assert.ok(phone.card.w >= 300, 'phone request card is wider than 300 px: ' + JSON.stringify(phone));
  assert.ok(parseFloat(phone.card.pad) <= 12, 'phone request card padding is compact: ' + phone.card.pad);
  assert.ok(phone.receiptOverflow <= 1, 'receipt fits inside phone request card');
  assert.equal(phone.signCols, 1, 'signature slots stack in one column on phone');
  await page.locator('.td-request-card[data-request-id="TD-VIS"]').scrollIntoViewIfNeeded();
  await settle(500);
  await page.screenshot({ path: 'files/tb936-phone-request-card.png' });
  console.log('PASS phone request card layout:', { width: Math.round(phone.card.w), padding: phone.card.pad, outerWidth: Math.round(phone.outer.w), scroll: phone.docScroll });

  assert.deepEqual(errs, [], 'no page errors');
  console.log('ALL tb936 BROWSER CHECKS PASSED');
} finally {
  await browser.close();
  await __srv.stop();
}
