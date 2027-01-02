// Live production review for the newest build (tb972): What’s New card, PCI answer page, estimate material/figure Edit buttons, editable support tiers, support request form, override office name, driver route maps,
// What's New card, office check-in override log, exact-size offline map warm,
// tile cache and offline reload / route modal at 390x844.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { firefox } from 'playwright';
import { baseOffice } from '../scripts/fixture-phone.mjs';

const TARGET = 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page/';
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const PICK = { lat: 51.04575, lon: -114.06609 };
const DROP = { lat: 51.0865, lon: -114.022 };
const PICKUP = '200 8 Ave SW, Calgary, AB';
const DROPOFF = '2000 Airport Rd NE, Calgary, AB';
const TILE_CACHE = 'tiger-striped-route-tiles-v1';
const ROUTE_CACHE_KEY = 'tsf-td-route-offline-v1';
const ROUTE_ID = 'TD-OFF1';
const OVR_ID = 'TD-OVR';

const browser = await firefox.launch({ headless: true });
const errs = [];
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
  await page.route('**/api/**', (r) => /\/api\/(dependencies|dependencies\.txt|pci|pci\.txt|gdpr|gdpr\.txt|policies|policies\.txt|encryption|encryption\.txt|audit\/retention|audit\/retention\.txt)(\?|$)/.test(r.request().url()) ? r.continue() : r.abort());

  const settle = (ms = 500) => page.waitForTimeout(ms);
  const stateOf = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const toastText = () => page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '));
  const closeModal = async () => {
    const close = page.locator('#modal-root [data-modal-close]').first();
    if (await close.count()) await close.click();
    await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 5000 }).catch(() => {});
  };
  const waitShell = async () => {
    await page.waitForSelector('#app .shell', { timeout: 30000 });
    await settle(800);
  };
  const reloadAt = async (hash) => {
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/${hash}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitShell();
  };
  const noOverflow = async () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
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
  const waitRouteReady = async () => {
    await page.waitForSelector(`[data-td-driver-route="${ROUTE_ID}"]`, { timeout: 20000 });
    await page.waitForFunction((id) => {
      const el = document.querySelector(`[data-td-route-offline-status="${id}"]`);
      return el && el.textContent.trim() === 'Offline ready';
    }, ROUTE_ID, { timeout: 45000 });
  };

  // Start clean on the live origin: clear SW, caches, IndexedDB and storage.
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(async () => {
    await new Promise((res) => {
      const r = indexedDB.deleteDatabase('tsf-demo-store');
      r.onsuccess = r.onerror = r.onblocked = () => res();
    });
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const reg of regs) await reg.unregister();
    for (const key of await caches.keys()) await caches.delete(key);
    localStorage.clear();
  });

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
  st.sessions = [{ id: 'S-LIVE-OTHER', device: 'iPhone · Safari', at: new Date(Date.now() - 2 * 864e5).toISOString(), seen: new Date(Date.now() - 60 * 60 * 1000).toISOString(), email: OWNER, role: 'admin' }];
  st.sessionRevoked = [];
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
  const baseReq = (id) => ({
    id, at: now, portal: 'Partner portal', requestedByRole: 'Partner',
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
  });
  st.toolDelivery = { applications: [d1], requests: [baseReq(ROUTE_ID), baseReq(OVR_ID)], documents: [], counters: {}, driverViewId: 'D-1' };
  st.roofing = { ...(st.roofing || {}), workOrders: [] };
  st.alerts = [];
  st.supportRequests = [{ id: 'SR-0001', at: now, byName: 'Pat Partner', byEmail: 'partner@example.com', byRole: 'contractor', topic: 'Work order or job', priority: 'Normal', details: 'Live review support request for resolve controls.', status: 'Open' }];
  st.audit = []; st.transactions = [];
  st.accounting = { ...(st.accounting || {}), journal: [], version: 16, seq: 0 };

  await page.evaluate(({ k, s, owner }) => {
    localStorage.setItem(k, JSON.stringify(s));
    localStorage.removeItem('tsf-no-service-mode-v1');
    localStorage.removeItem('tsf-td-route-offline-v1');
    for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'partner']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
  }, { k: KEY, s: st, owner: OWNER });
  await reloadAt('tool-delivery');

  // Wait for the live service worker to install, then reload under its control.
  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, script: 'no-service-worker' };
    const ready = await Promise.race([
      navigator.serviceWorker.ready.then((reg) => ({ ok: true, script: reg.active?.scriptURL || '' })),
      new Promise((resolve) => setTimeout(() => resolve({ ok: false, script: '' }), 20000)),
    ]);
    return ready;
  });
  assert.equal(swReady.ok, true, 'live service worker did not become ready');
  assert.ok(String(swReady.script || '').includes('sw.tb972.js'), 'live service worker should be sw.tb972.js: ' + swReady.script);
  await reloadAt('tool-delivery');
  assert.ok(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'live service worker should control the page');

  // ---- A. Live What's New shows the tb972 cards ----
  await reloadAt('whats-new');
  const whatsNewText = await page.locator('#app').innerText();
  assert.ok(/ACCESSIBILITY STATEMENT AND FIRST WCAG 2\.2 AA PASS: SKIP LINK, FOCUS RING AND KEYBOARD SWITCHES/i.test(whatsNewText) && whatsNewText.includes('tb972'), 'live What\'s New shows tb972 card: ' + JSON.stringify(whatsNewText.slice(0, 900)));
  assert.ok(/DEVICES SCREEN, EVERY LOCAL CHECK IN THE GATE, AND TWO-FACTOR SEALING TURNED ON/i.test(whatsNewText) && whatsNewText.includes('tb971'), 'live What\'s New keeps the tb971 devices card');
  assert.ok(/ENCRYPTION STATEMENT: WHAT IS ENCRYPTED, BY WHOM AND WITH WHAT, AND WHAT IS NOT ENCRYPTED YET/i.test(whatsNewText) && whatsNewText.includes('tb970'), 'live What\'s New keeps the tb970 encryption statement card');
  assert.ok(/EVEN HEX BOLTS AND HEX HEADS THAT STAY TURNED AFTER THE RATCHET/i.test(whatsNewText) && whatsNewText.includes('tb969'), 'live What\'s New keeps the tb969 hex bolt card');
  assert.ok(/WRITTEN POLICIES AND THE HIPAA DECISION: SIX SIGNED POLICIES AND A RECORDED DECISION/i.test(whatsNewText) && whatsNewText.includes('tb968'), 'live What\'s New keeps the tb968 signed policies card');
  const whatsNewCards = await page.locator('#app .wn-build').evaluateAll((els) => els.map((el) => (el.querySelector('.eyebrow')?.textContent || '').trim()));
  assert.equal(whatsNewCards.length, 5, `live What\'s New should list 5 builds, got ${whatsNewCards.length}`);
  assert.deepEqual(whatsNewCards.map((t) => (t.match(/tb\d+/) || [''])[0]), ['tb972', 'tb971', 'tb970', 'tb969', 'tb968'], `live What\'s New should list the last five builds: ${JSON.stringify(whatsNewCards)}`);
  assert.ok(await noOverflow(), 'phone What\'s New should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-whats-new.png' });
  console.log('PASS live What\'s New shows tb972, tb971, tb970, tb969 and tb968');

  await reloadAt('change-log');
  await page.waitForSelector('#change-log-list [data-change]', { timeout: 20000 });
  const changeFirst = await page.locator('#change-log-list [data-change]').first().getAttribute('data-change');
  const changeTotal = await page.locator('#change-log-list [data-change]').count();
  assert.equal(changeFirst, 'tb972', 'live Change log should start with tb972');
  assert.ok(changeTotal >= 500, `live Change log should list every built card, got ${changeTotal}`);
  assert.ok(await page.locator('#cl-search').count(), 'live Change log needs a search box');
  await page.fill('#cl-search', 'backup');
  const changeShown = await page.locator('#change-log-list [data-change]').evaluateAll((els) => els.filter((el) => el.style.display !== 'none').length);
  assert.ok(changeShown > 0 && changeShown < changeTotal, `live Change log search should narrow the list, got ${changeShown} of ${changeTotal}`);
  assert.ok(await page.locator('[data-action="change-log-download"]').count() >= 1, 'live Change log needs a download button');
  assert.ok(await noOverflow(), 'phone Change log should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-change-log-phone.png' });
  console.log('PASS live Change log lists every build, searches and downloads');

  await reloadAt('dependencies');
  await page.waitForSelector('#dependencies-list [data-library="worker-mailer"]', { timeout: 20000 });
  assert.equal(await page.locator('#dependencies-list [data-library]').count(), 5, 'live Software and patch watch should list five direct libraries');
  assert.equal(await page.locator('#dependencies-plan [data-plan]').count(), 4, 'live Software and patch watch should show four patch plan rows');
  assert.ok(await page.locator('#dependencies-download').count(), 'live Software and patch watch needs a download button');
  assert.ok(/worker-mailer 1\.3\.1/i.test(await page.locator('#dependencies-list').innerText()), 'live Software and patch watch should name worker-mailer 1.3.1');
  assert.ok(/Runtime packages/i.test(await page.locator('#app').innerText()), 'live Software and patch watch should show the build audit');
  assert.ok(await noOverflow(), 'phone Software and patch watch should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-dependencies-phone.png' });
  console.log('PASS live Software and patch watch lists the libraries, patch plan and build audit');

  await reloadAt('pci');
  await page.waitForSelector('#pci-requirements [data-requirement="12"]', { timeout: 20000 });
  assert.equal(await page.locator('#pci-requirements [data-requirement]').count(), 12, 'live PCI answer should show twelve requirements');
  assert.equal(await page.locator('#pci-scope [data-scope]').count(), 7, 'live PCI answer should show seven scope answers');
  assert.ok(/does not take, see, hold or store a card number/i.test(await page.locator('#pci-short-answer').innerText()), 'live PCI answer should state the short answer');
  assert.ok(await page.locator('#pci-download').count(), 'live PCI answer needs a download button');
  assert.ok(await page.locator('#pci-sign-card').count(), 'live PCI answer should show the yearly sign card to the office administrator');
  assert.ok(await noOverflow(), 'phone PCI answer should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-pci-phone.png' });
  console.log('PASS live PCI answer shows the short answer, scope and twelve requirements');

  await reloadAt('gdpr');
  await page.waitForSelector('#gdpr-records [data-processing="staff"]', { timeout: 20000 });
  assert.ok(await page.locator('#gdpr-notice [data-notice]').count() >= 9, 'live GDPR and PIPEDA pack should show the privacy notice');
  assert.equal(await page.locator('#gdpr-records [data-processing]').count(), 8, 'live GDPR and PIPEDA pack should show eight records of processing');
  assert.ok(await page.locator('#gdpr-breach [data-breach-step]').count() >= 6, 'live GDPR and PIPEDA pack should show the breach plan');
  assert.ok(/not legal advice/i.test(await page.locator('#gdpr-note').innerText()), 'live GDPR and PIPEDA pack should say it is not legal advice');
  assert.ok(await page.locator('#gdpr-download').count(), 'live GDPR and PIPEDA pack needs a download button');
  assert.ok(await page.locator('#gdpr-sign-card').count(), 'live GDPR and PIPEDA pack should show the yearly review sign card to the office administrator');
  assert.ok(await noOverflow(), 'phone GDPR and PIPEDA pack should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-gdpr-phone.png' });
  console.log('PASS live GDPR and PIPEDA pack shows the notice, breach plan, records of processing and sign card');

  await reloadAt('policies');
  await page.waitForSelector('#policies-list [data-policy="security"]', { timeout: 20000 });
  assert.equal(await page.locator('#policies-list [data-policy]').count(), 6, 'live Written policies should show six policies');
  assert.ok(await page.locator('#hipaa-decision').count(), 'live Written policies should show the HIPAA decision card');
  assert.ok(/no health information/i.test(await page.locator('#hipaa-decision').innerText()), 'live HIPAA decision should say the office holds no health information');
  assert.ok(await page.locator('#policies-download').count(), 'live Written policies needs a download button');
  assert.ok(await page.locator('#policy-sign-card').count(), 'live Written policies should show the sign card to the office administrator');
  assert.ok(await page.locator('#hipaa-record-card').count(), 'live Written policies should show the HIPAA decision form to the office administrator');
  assert.ok(await noOverflow(), 'phone Written policies should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-policies-phone.png' });
  console.log('PASS live Written policies shows six policies, the HIPAA decision and the sign forms');

  await reloadAt('accessibility');
  await page.waitForSelector('#accessibility-page', { timeout: 20000 });
  const a11yText = (await page.locator('#accessibility-page').innerText()).replace(/\s+/g, ' ');
  assert.ok(/WCAG 2\.2 AA/i.test(a11yText), 'live Accessibility statement should name WCAG 2.2 AA');
  assert.ok(/not an independent audit certificate/i.test(a11yText) && /no outside accessibility audit has been done/i.test(a11yText), 'live Accessibility statement should say no outside audit has been done');
  const a11yWorks = await page.locator('#accessibility-works [data-a11y-works]').count();
  const a11yGaps = await page.locator('#accessibility-gaps [data-a11y-gap]').count();
  assert.ok(a11yWorks >= 6 && a11yGaps >= 7, `live Accessibility statement should list its works and gaps, got ${a11yWorks} and ${a11yGaps}`);
  assert.ok(await page.locator('#accessibility-gaps [data-a11y-gap="audit"]').count(), 'live Accessibility statement should name the missing audit');
  assert.ok(!/WCAG 2\.2 AA certified|fully compliant|conformance report is available/i.test(a11yText), 'live Accessibility statement should make no certification claim');
  assert.ok(await page.locator('#accessibility-print-btn').count(), 'live Accessibility statement needs a Print button');
  assert.equal(await page.locator('#accessibility-settings-link').getAttribute('href'), '#/support', 'live Accessibility statement should link the accessibility settings on Support');
  assert.ok(await page.locator('#ts-skip-link').count(), 'live app pages need the skip link');
  assert.ok(await noOverflow(), 'phone Accessibility statement should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-accessibility-phone.png' });
  console.log('PASS live Accessibility statement shows WCAG target, works, gaps, print and Support link');

  await reloadAt('devices');
  await page.waitForSelector('#devices-list [data-device-id]', { timeout: 20000 });
  const liveDeviceRows = await page.locator('#devices-list .setup-row').count();
  assert.ok(liveDeviceRows >= 2, `live Devices screen should list this device and the seeded other device, got ${liveDeviceRows}`);
  assert.equal(await page.locator('#devices-list [data-device-current="yes"]').count(), 1, 'live Devices screen should mark exactly one device as this device');
  assert.ok(/iPhone/.test(await page.locator('#devices-list').innerText()), 'live Devices screen should name the other device');
  assert.ok(await page.locator('#devices-access-review').count(), 'live Devices screen should show the Access review link to the administrator');
  assert.ok(await page.locator('a[href="#/encryption"]').count() && await page.locator('a[href="#/privacy"]').count(), 'live Devices screen should link Encryption statement and Privacy');
  assert.ok(await noOverflow(), 'phone Devices screen should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-devices-phone.png' });
  console.log('PASS live Devices screen lists this account devices, marks this device and links Privacy, Security and Access review');

  await reloadAt('encryption');
  await page.waitForSelector('#encryption-sections [data-encryption-section="twofactor"]', { timeout: 20000 });
  const encSections = await page.locator('#encryption-sections [data-encryption-section]').count();
  assert.ok(encSections >= 7, `live Encryption statement should list seven areas, got ${encSections}`);
  assert.ok(await page.locator('#encryption-live [data-encryption-status="twofactor"]').count(), 'live Encryption statement needs the two-factor live check');
  const encSealText = await page.locator('#encryption-live [data-encryption-status="twofactor"]').innerText();
  assert.ok(/sealed with AES-GCM/i.test(encSealText) && !/not sealed/i.test(encSealText), 'live Encryption statement should report two-factor secrets sealed: ' + encSealText.slice(0, 200));
  assert.ok(/\bSealed\b/.test(await page.locator('#encryption-summary').innerText()), 'live Encryption statement summary should say Sealed');
  const encGaps = await page.locator('#encryption-gaps [data-encryption-gap]').count();
  assert.ok(encGaps >= 6, `live Encryption statement should name its gaps, got ${encGaps}`);
  assert.equal(await page.locator('#encryption-download').getAttribute('href'), '/api/encryption.txt', 'live Encryption statement download link is wrong');
  assert.ok(await page.locator('a[href="#/security"]').count(), 'live Encryption statement should link the Security page');
  assert.ok(await noOverflow(), 'phone Encryption statement should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-encryption-phone.png' });
  console.log('PASS live Encryption statement shows seven areas, sealed live state, gaps and download');

  await reloadAt('audit');
  await page.waitForSelector('#audit-retention [data-policy-fact]', { timeout: 20000 });
  assert.ok(await page.locator('#audit-clock').count(), 'live Audit trail should show the office clock card');
  const standupFacts = await page.locator('#audit-retention [data-policy-fact]').count();
  assert.ok(standupFacts >= 7, `live Audit trail written rule should list every promise, got ${standupFacts}`);
  assert.equal(await page.locator('#audit-retention-download').getAttribute('href'), '/api/audit/retention.txt', 'live Audit trail rule download link is wrong');
  const standupText = await page.locator('#audit-retention').innerText();
  assert.ok(/24 months/i.test(standupText) && /archive/i.test(standupText) && /last 200 reads/i.test(standupText), 'live Audit trail rule should state keep, archive and read log');
  assert.ok(await noOverflow(), 'phone Audit trail standup cards should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-audit-standup-phone.png' });
  console.log('PASS live Audit trail shows the office clock card and the written retention rule');

  // ---- A1. Estimate portal has Edit buttons on material lines and figures ----
  await reloadAt('estimator');
  await page.waitForSelector('[data-est-mode="deep"]', { timeout: 20000 });
  await page.locator('[data-est-mode="deep"]').first().click();
  await page.waitForSelector('table.est-mats [data-est-edit-line="shingle"]', { timeout: 20000 });
  assert.equal(await page.locator('table.est-mats [data-est-edit-line]').count(), 17, 'live estimate should show an Edit button on every material line');
  assert.ok(await page.locator('[data-est-summary] [data-est-edit-figure="quotePrice"]').count() >= 1, 'live estimate quote price should have an Edit button');
  assert.ok(await page.locator('[data-roof-takeoff] [data-est-edit-figure]').count() >= 7, 'live roof takeoff facts should have Edit buttons');
  assert.ok(await page.locator('[data-est-ai-refresh]').count() >= 1, 'live estimate should show an AI math refresh button');
  await page.locator('table.est-mats [data-est-edit-line="shingle"]').click();
  await page.waitForSelector('#modal-root #est-fig-cost', { timeout: 8000 });
  await closeModal();
  assert.ok(await noOverflow(), 'phone Estimate portal should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-estimate-phone.png' });
  console.log('PASS live Estimate portal has Edit buttons on material lines and figures');

  // ---- A2. Support screen shows editable tiers and the support request form ----
  await reloadAt('support');
  await page.waitForSelector('#support-tiers [data-support-tier]', { timeout: 20000 });
  assert.equal(await page.locator('#support-tiers [data-support-tier]').count(), 3, 'live Support should show three tiers');
  assert.ok(await page.locator('#support-request form[data-action="support-request-submit"]').count(), 'live Support should show the support request form');
  assert.ok(await page.locator('#sr-details').count(), 'live Support request form should have a details box');
  assert.ok(await page.locator('[data-action="support-tier-edit"][data-id="priority"]').count(), 'live Support should show an edit button for the priority tier');
  assert.ok(await page.locator('[data-action="support-tier-new"]').count(), 'live Support should show an add tier button');
  assert.equal(await page.locator('[data-action="support-tier-delete-open"]').count(), 3, 'live Support should show a delete button on each tier');
  assert.ok(await page.locator('[data-action="support-request-resolve"]').count() >= 1, 'live Support should show resolve controls on the office inbox');
  assert.ok(await page.locator('#support-b2').count(), 'live Support should show the B2 backup status card');
  assert.ok(/Backblaze B2 off-site backup/i.test(await page.locator('#support-b2').innerText()), 'live Support B2 card should name Backblaze B2');
  await page.locator('[data-action="support-tier-edit"][data-id="priority"]').evaluate((b) => b.click());
  await page.waitForSelector('#modal-root #st-price', { timeout: 8000 });
  assert.equal(await page.inputValue('#st-price'), '$149 CAD per company / month', 'live edit tier modal should open with the current price');
  await closeModal();
  assert.ok(await noOverflow(), 'phone Support should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-support-phone.png' });
  console.log('PASS live Support shows editable tiers, request resolve controls and B2 backup status card');

  // ---- A3. Work order builder has Edit buttons, immediate AI math and AI math refresh ----
  await reloadAt('work-orders');
  await page.waitForSelector('[data-wo-edit-mat]', { timeout: 20000 });
  assert.equal(await page.locator('[data-wo-edit-mat]').count(), await page.locator('.mat-row').count(), 'live work order should show an Edit button on every material line');
  for (const kind of ['materials', 'rate', 'takeoff', 'sold', 'listed', 'reserve']) {
    assert.ok(await page.locator(`[data-wo-edit-figure="${kind}"]`).count() >= 1, `live work order figure ${kind} should have an Edit button`);
  }
  assert.ok(await page.locator('[data-wo-ai-refresh]').count() >= 1, 'live work order should show an AI math refresh button');
  assert.ok(await page.locator('[data-wo-auto-math]').count() >= 1, 'live work order should show the AI math note');
  await page.locator('[data-wo-edit-mat]').first().click();
  await page.waitForSelector('#modal-root #wo-fig-cost', { timeout: 8000 });
  await closeModal();
  assert.ok(await noOverflow(), 'phone work orders should not scroll sideways');
  await page.screenshot({ path: 'files/tb972-live-work-orders-phone.png' });
  console.log('PASS live work order builder has material and figure Edit buttons and AI math refresh');

  // ---- B. Office pickup check-in override log ----
  await reloadAt('tool-delivery');
  await page.locator(`[data-action="td-buyer-pickup-open"][data-id="${OVR_ID}"]`).click();
  await page.waitForSelector('#modal-root form[data-modal-form]', { timeout: 6000 });
  await page.fill('#td-sign-name', 'Pat Partner');
  await page.check('#td-sign-agree');
  await page.locator('#modal-root form[data-modal-form] button[type="submit"]').click();
  await page.waitForFunction((id) => {
    const s2 = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const r = (s2.toolDelivery?.requests || []).find((x) => x.id === id);
    return Boolean(r?.pickup?.buyerSignedAt);
  }, OVR_ID, { timeout: 8000 });
  const ovrState = await stateOf();
  const ovrReq = ovrState.toolDelivery.requests.find((x) => x.id === OVR_ID);
  const ovrAudit = (ovrState.audit || []).find((a) => a && a.action === 'Tool delivery office pickup check-in override' && a.subject === OVR_ID);
  assert.ok(ovrAudit, 'office pickup override audit entry exists');
  assert.ok(ovrAudit.outcome.includes('no driver check-in on file') && ovrAudit.outcome.includes('Owner Account') && ovrAudit.outcome.includes('signed as Pat Partner'), 'override audit names the office account and typed signature: ' + ovrAudit.outcome);
  assert.ok(Array.isArray(ovrReq.checkinOverrides) && ovrReq.checkinOverrides.length === 1, 'override log entry saved on request');
  assert.equal(ovrReq.checkinOverrides[0].kind, 'pickup');
  assert.equal(ovrReq.checkinOverrides[0].by, 'Owner Account', 'override log entry names the signed-in office account');
  assert.equal(ovrReq.checkinOverrides[0].signedName, 'Pat Partner', 'override log entry keeps the typed signature name');
  assert.ok(ovrReq.checkinOverrides[0].note.includes('no driver check-in on file'), 'override log note has check-in detail');
  await page.waitForSelector(`[data-request-id="${OVR_ID}"] [data-td-checkin-override="pickup"]`, { timeout: 8000 });
  const ovrLogText = await page.locator(`[data-request-id="${OVR_ID}"] [data-td-checkin-override="pickup"]`).innerText();
  assert.ok(ovrLogText.includes('Pickup override') && ovrLogText.includes('no driver check-in on file') && ovrLogText.includes('Owner Account'), 'request check-in log shows override with check-in detail and office account name: ' + ovrLogText);
  assert.ok(!ovrLogText.includes('Pat Partner'), 'request check-in log does not show the typed partner name as the office: ' + ovrLogText);
  assert.ok(await noOverflow(), 'phone override request log should not scroll sideways');
  await page.locator(`[data-request-id="${OVR_ID}"] [data-td-checkin-override="pickup"]`).scrollIntoViewIfNeeded();
  await settle(400);
  await page.screenshot({ path: 'files/tb972-live-phone-override-log.png' });
  console.log('PASS live office pickup check-in override writes audit and request override log with the office account name');

  // ---- C. Driver active route warms the live offline cache ----
  await page.evaluate(({ k }) => {
    const s2 = JSON.parse(localStorage.getItem(k) || '{}');
    s2.adminView = null;
    s2.role = 'contractor'; s2.customerSession = ''; s2.staffSession = 'driver.rig@example.com'; s2.staffContractorId = 'C-D1';
    s2.auth = { ...(s2.auth || {}), email: 'driver.rig@example.com', signedOut: false, onboarded: true, loginDue: false };
    s2.profile = { ...(s2.profile || {}), email: 'driver.rig@example.com', name: 'Alex Rigrunner' };
    localStorage.setItem(k, JSON.stringify(s2));
  }, { k: KEY });
  await reloadAt('tool-delivery');
  await waitRouteReady();
  assert.ok((await page.locator(`[data-td-driver-route="${ROUTE_ID}"] [data-td-layer-toggle]`).count()) >= 1, 'active route map shows the Satellite / Street map switch');
  const phoneCardText = await page.locator(`[data-td-driver-route="${ROUTE_ID}"]`).innerText();
  assert.ok(phoneCardText.includes('Active route') && phoneCardText.includes('12.4 km') && phoneCardText.includes('Offline ready'), 'live phone active route card warmed: ' + JSON.stringify(phoneCardText.slice(0, 260)));
  const phoneSnap = await page.evaluate(({ rc, id }) => {
    const snap = JSON.parse(localStorage.getItem(rc) || '{}')[id] || null;
    return snap ? { tileStatus: snap.tileStatus, tiles: snap.tiles, tilesCached: snap.tilesCached, note: snap.note || '' } : null;
  }, { rc: ROUTE_CACHE_KEY, id: ROUTE_ID });
  const phoneCache = await page.evaluate(async ({ tc, id }) => {
    const card = document.querySelector(`[data-td-driver-route="${id}"]`);
    const cardTiles = [...(card?.querySelectorAll('[data-td-route-map] img') || [])].map((i) => i.dataset.tdTile).filter(Boolean);
    const cache = await caches.open(tc);
    const keys = (await cache.keys()).map((r) => r.url);
    let cached = 0;
    for (const url of cardTiles) if (await cache.match(url)) cached += 1;
    return { cardTiles: cardTiles.length, cached, keys: keys.length, esriKeys: keys.filter((u) => /server\.arcgisonline\.com\/.*\/tile\//.test(u)).length };
  }, { tc: TILE_CACHE, id: ROUTE_ID });
  console.log('LIVE PHONE ACTIVE ROUTE', { snapshot: phoneSnap, cache: phoneCache });
  assert.ok(phoneSnap && phoneSnap.tileStatus === 'ready' && phoneSnap.tilesCached > 0, 'live route snapshot is ready: ' + JSON.stringify(phoneSnap));
  assert.ok(phoneCache.cardTiles > 0 && phoneCache.cached === phoneCache.cardTiles, 'every live phone rendered tile is cached: ' + JSON.stringify(phoneCache));
  assert.ok(phoneCache.esriKeys >= phoneCache.cardTiles, 'live tile cache holds Esri tiles');
  assert.ok(await noOverflow(), 'phone active route card should not scroll sideways');
  await page.locator(`[data-td-driver-route="${ROUTE_ID}"]`).scrollIntoViewIfNeeded();
  await settle(400);
  await page.screenshot({ path: 'files/tb972-live-phone-active-route.png' });

  // ---- D. Wide desktop map warms its exact rendered size ----
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await waitRouteReady();
  const wideCache = await page.evaluate(async ({ tc, id }) => {
    const card = document.querySelector(`[data-td-driver-route="${id}"]`);
    const urls = [...(card?.querySelectorAll('[data-td-route-map] img') || [])].map((img) => img.dataset.tdTile).filter(Boolean);
    const cache = await caches.open(tc);
    let cached = 0;
    for (const url of urls) if (await cache.match(url)) cached += 1;
    return { tiles: urls.length, cached, keys: (await cache.keys()).length, loaded: [...(card?.querySelectorAll('[data-td-route-map] img') || [])].filter((i) => i.complete && i.naturalWidth > 0).length };
  }, { tc: TILE_CACHE, id: ROUTE_ID });
  console.log('LIVE WIDE EXACT-SIZE TILES', wideCache);
  assert.ok(wideCache.tiles > phoneCache.cardTiles, 'wide desktop map should render more tiles than phone: ' + JSON.stringify({ wide: wideCache, phone: phoneCache }));
  assert.ok(wideCache.tiles > 0 && wideCache.cached === wideCache.tiles && wideCache.loaded === wideCache.tiles, 'every live desktop rendered tile is cached before Offline ready: ' + JSON.stringify(wideCache));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await waitRouteReady();

  // ---- D2. Saved route window repaints when the map layer switch is pressed ----
  await page.locator(`[data-td-driver-route="${ROUTE_ID}"] [data-action="td-route-open"]`).click();
  await page.waitForSelector(`#modal-root [data-td-route-modal="${ROUTE_ID}"] [data-td-layer-toggle]`, { timeout: 10000 });
  const modalMap = page.locator(`#modal-root [data-td-route-modal="${ROUTE_ID}"] [data-td-route-map]`);
  await page.waitForFunction(() => {
    const map = document.querySelector('#modal-root [data-td-route-modal] [data-td-route-map]');
    const imgs = [...(map?.querySelectorAll('img[data-td-tile]') || [])];
    return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, null, { timeout: 25000 });
  const beforeLinePoints = await modalMap.locator('.td-rm-path').getAttribute('points');
  await page.locator(`#modal-root [data-td-route-modal="${ROUTE_ID}"] [data-td-layer-toggle]`).evaluate((b) => b.click());
  await page.waitForFunction(() => {
    const map = document.querySelector('#modal-root [data-td-route-modal] [data-td-route-map]');
    const imgs = [...(map?.querySelectorAll('img[data-td-tile]') || [])];
    return map?.dataset.tdRouteLayer === 'satellite' && imgs.length > 0 && imgs.every((i) => String(i.dataset.tdTile || '').includes('/World_Imagery/')) && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, null, { timeout: 25000 });
  const satSnap = await page.evaluate(() => {
    const modal = document.querySelector('#modal-root [data-td-route-modal]');
    const map = modal.querySelector('[data-td-route-map]');
    const imgs = [...map.querySelectorAll('img[data-td-tile]')];
    const mr = map.getBoundingClientRect();
    const br = modal.querySelector('[data-td-layer-toggle]')?.getBoundingClientRect();
    const pinRects = [...modal.querySelectorAll('.td-rm-pin')].map((p) => p.getBoundingClientRect());
    const overlap = Boolean(br) && pinRects.some((pr) => !(br.right <= pr.left || br.left >= pr.right || br.bottom <= pr.top || br.top >= pr.bottom));
    return { layer: map.dataset.tdRouteLayer, tiles: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, imagery: imgs.filter((i) => String(i.dataset.tdTile || '').includes('/World_Imagery/')).length, btn: modal.querySelector('[data-td-layer-toggle]')?.textContent || '', corner: modal.querySelector('[data-td-layer-toggle]')?.dataset.tdLayerCorner || '', overlap, points: modal.querySelector('.td-rm-path')?.getAttribute('points') || '', line: modal.querySelectorAll('.td-rm-line').length, pins: modal.querySelectorAll('.td-rm-pin').length };
  });
  console.log('LIVE MODAL SATELLITE SWITCH', satSnap);
  assert.equal(satSnap.layer, 'satellite', 'saved route window switches to satellite');
  assert.equal(satSnap.imagery, satSnap.tiles, 'every satellite tile uses World Imagery');
  assert.equal(satSnap.loaded, satSnap.tiles, 'every satellite tile loads without an API key');
  assert.equal(satSnap.btn, 'Street map', 'layer button label changes to Street map');
  assert.ok(satSnap.line >= 1 && satSnap.pins >= 2 && satSnap.points === beforeLinePoints, 'route line and pins stay after the satellite repaint');
  assert.equal(satSnap.overlap, false, 'Satellite / Street button does not cover the pickup or drop-off pin: ' + JSON.stringify({ corner: satSnap.corner }));
  assert.ok(satSnap.points.trim().split(/\s+/).length >= 5, 'route line is smoothed with rounded corners: ' + satSnap.points.trim().split(/\s+/).length + ' points');
  await page.screenshot({ path: 'files/tb972-live-phone-route-modal-satellite.png' });
  await page.locator(`#modal-root [data-td-route-modal="${ROUTE_ID}"] [data-td-layer-toggle]`).evaluate((b) => b.click());
  await page.waitForFunction(() => {
    const map = document.querySelector('#modal-root [data-td-route-modal] [data-td-route-map]');
    const imgs = [...(map?.querySelectorAll('img[data-td-tile]') || [])];
    return map?.dataset.tdRouteLayer === 'street' && imgs.length > 0 && imgs.every((i) => String(i.dataset.tdTile || '').includes('/World_Street_Map/')) && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, null, { timeout: 25000 });
  const backSnap = await page.evaluate(() => {
    const modal = document.querySelector('#modal-root [data-td-route-modal]');
    const map = modal.querySelector('[data-td-route-map]');
    const imgs = [...map.querySelectorAll('img[data-td-tile]')];
    return { layer: map.dataset.tdRouteLayer, tiles: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, street: imgs.filter((i) => String(i.dataset.tdTile || '').includes('/World_Street_Map/')).length, btn: modal.querySelector('[data-td-layer-toggle]')?.textContent || '', points: modal.querySelector('.td-rm-path')?.getAttribute('points') || '' };
  });
  assert.equal(backSnap.layer, 'street', 'saved route window switches back to street');
  assert.equal(backSnap.street, backSnap.tiles, 'every street tile uses World Street Map');
  assert.equal(backSnap.loaded, backSnap.tiles, 'street tiles load after switching back');
  assert.equal(backSnap.btn, 'Satellite', 'layer button label changes back to Satellite');
  assert.ok(backSnap.points === beforeLinePoints, 'route line stays after switching back');
  await closeModal();
  await waitRouteReady();

  // ---- E. Offline reload with req.route removed; saved snapshot and tiles carry the route ----
  await page.evaluate(({ k, id }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    const req = (s.toolDelivery?.requests || []).find((r) => r.id === id);
    if (req) delete req.route;
    localStorage.setItem(k, JSON.stringify(s));
  }, { k: KEY, id: ROUTE_ID });
  await context.setOffline(true);
  await page.goto(page.url(), { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitShell();
  await waitRouteReady();
  const card = page.locator(`[data-td-driver-route="${ROUTE_ID}"]`);
  await page.waitForFunction((id) => {
    const el = document.querySelector(`[data-td-driver-route="${id}"]`);
    if (!el) return false;
    const imgs = [...el.querySelectorAll('[data-td-route-map] img')];
    return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, ROUTE_ID, { timeout: 25000 });
  const offlineCardText = await card.innerText();
  assert.ok(offlineCardText.includes('Active route') && offlineCardText.includes('12.4 km') && offlineCardText.includes('Offline ready'), 'live offline active route card comes from saved snapshot: ' + JSON.stringify(offlineCardText.slice(0, 240)));
  const offlineTiles = await tileStats(`[data-td-driver-route="${ROUTE_ID}"] [data-td-route-map] img`);
  console.log('LIVE PHONE OFFLINE ACTIVE ROUTE TILES', offlineTiles);
  assert.ok(offlineTiles.count > 0 && offlineTiles.loaded === offlineTiles.count, 'all live offline active route tiles render');
  assert.equal(offlineTiles.cachedAttr, offlineTiles.count, 'every live offline active route tile comes from the saved cache copy');
  assert.equal(offlineTiles.blobSrc, offlineTiles.count, 'every live offline active route tile uses a cache blob URL');
  assert.equal(offlineTiles.remoteSrc, 0, 'live offline active route does not fetch remote tiles');
  assert.equal(offlineTiles.offlineMaps, 0, 'live offline active route map has no fallback stripes');
  assert.ok(offlineTiles.lines >= 1 && offlineTiles.pins >= 2, 'live offline active route line and pins draw');
  assert.ok(await noOverflow(), 'live phone offline active route should not scroll sideways');
  await card.scrollIntoViewIfNeeded();
  await settle(400);
  await page.screenshot({ path: 'files/tb972-live-phone-offline-active-route.png' });
  await card.screenshot({ path: 'files/tb972-live-phone-offline-active-card.png' });

  await page.locator(`[data-td-driver-route="${ROUTE_ID}"] [data-action="td-route-open"]`).click();
  await page.waitForSelector(`#modal-root [data-td-route-modal="${ROUTE_ID}"]`, { timeout: 10000 });
  await page.waitForFunction((id) => {
    const modal = document.querySelector(`#modal-root [data-td-route-modal="${id}"]`);
    if (!modal) return false;
    const imgs = [...modal.querySelectorAll('[data-td-route-map] img')];
    return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, ROUTE_ID, { timeout: 20000 });
  const modalTiles = await tileStats(`#modal-root [data-td-route-modal="${ROUTE_ID}"] [data-td-route-map] img`);
  console.log('LIVE PHONE OFFLINE MODAL TILES', modalTiles);
  assert.ok(modalTiles.count > 0 && modalTiles.loaded === modalTiles.count, 'live offline route modal tiles render');
  assert.equal(modalTiles.cachedAttr, modalTiles.count, 'every live offline modal tile comes from the saved cache copy');
  assert.equal(modalTiles.blobSrc, modalTiles.count, 'every live offline modal tile uses a cache blob URL');
  assert.equal(modalTiles.remoteSrc, 0, 'live offline modal does not fetch remote tiles');
  assert.equal(modalTiles.offlineMaps, 0, 'live offline route modal has no fallback stripes');
  assert.ok(modalTiles.lines >= 1 && modalTiles.pins >= 2, 'live offline route modal line and pins draw');
  const modalText = await page.locator(`#modal-root [data-td-route-modal="${ROUTE_ID}"]`).innerText();
  assert.ok(modalText.includes('12.4') && modalText.includes('Map tiles'), 'live offline route modal keeps metrics and attribution');
  assert.ok(await noOverflow(), 'live phone offline route modal should not scroll sideways');
  await settle(500);
  await page.screenshot({ path: 'files/tb972-live-phone-offline-route-modal.png' });
  await closeModal();
  console.log('PASS live phone offline reload opens active route and modal with cached tiles, line, pins and no sideways scroll');

  assert.deepEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  fs.writeFileSync('files/tb972-live-review-result.json', JSON.stringify({
    build: 'tb972',
    target: TARGET,
    checkedAt: new Date().toISOString(),
    pageErrors: errs.length,
    results: {
      whatsNew: true,
      changeLog: true,
      dependencies: true,
      pciAnswer: true,
      gdprPack: true,
      policies: true,
      accessibility: true,
      devices: true,
      encryption: true,
      auditStandup: true,
      estimateEditButtons: true,
      workOrderEditButtons: true,
      workOrderAiRefresh: true,
      supportForm: true,
      tierEdit: true,
      tierDelete: true,
      requestResolve: true,
      b2Card: true,
      overrideAudit: true,
      overrideLog: true,
      snapshot: phoneSnap,
      phoneCache,
      wideCache,
      offlineTiles,
      modalTiles,
      modalOverflow: false,
    },
    screenshots: [
      'files/tb972-live-whats-new.png',
      'files/tb972-live-change-log-phone.png',
      'files/tb972-live-dependencies-phone.png',
      'files/tb972-live-pci-phone.png',
      'files/tb972-live-gdpr-phone.png',
      'files/tb972-live-policies-phone.png',
      'files/tb972-live-accessibility-phone.png',
      'files/tb972-live-devices-phone.png',
      'files/tb972-live-encryption-phone.png',
      'files/tb972-live-audit-standup-phone.png',
      'files/tb972-live-estimate-phone.png',
      'files/tb972-live-work-orders-phone.png',
      'files/tb972-live-support-phone.png',
      'files/tb972-live-phone-override-log.png',
      'files/tb972-live-phone-active-route.png',
      'files/tb972-live-phone-offline-active-route.png',
      'files/tb972-live-phone-offline-active-card.png',
      'files/tb972-live-phone-offline-route-modal.png',
      'files/tb972-live-phone-route-modal-satellite.png',
    ],
  }, null, 2));
  console.log('ALL tb972 LIVE CHECKS PASSED');
} finally {
  await browser.close();
}
