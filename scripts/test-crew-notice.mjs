// The crew notice: an address change made in the office tells the crew assigned
// to the job, and no other crew or partner sees it. Runs a real browser against
// the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const EMAIL = `notice.${RUN}@example.com`;
const NAME = 'Nora Notice';
const OLD = '40 Notice Street';
const NEW = '212 Notice Ave';
const WO = `WO-NOTICE-${RUN}`;
const CREW = 'C-04';
const OTHER = 'C-05';

async function waitForApp(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app .shell, #app .auth-shell')), null, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(600);
}

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('tsf-demo-store');
      request.onsuccess = resolve;
      request.onerror = resolve;
      request.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);

  /* One customer with one live job, won by the crew the notice should reach. */
  await page.evaluate(({ key, email, name, address, wo }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [{
      id: 'CUS-NOTICE', name, email, address, city: 'Calgary', postal: 'T2P 2M5',
      phone: '(403) 555-0123', since: '2026'
    }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [{
      id: wo, customer: name, customerEmail: email, address, city: 'Calgary', postal: 'T2P 2M5',
      mapPin: { lat: 51.05, lon: -114.07, precision: 'manual' }, trade: 'roofing',
      product: 'Asphalt shingles', colour: 'Charcoal', bundles: 100, areaSqft: 5000,
      estimate: 20000, status: 'open', createdAt: new Date().toISOString(),
      materials: [], installed: {}, crewLog: [], crewPhotos: [], permits: [], safetySignoffs: [],
      auction: {
        status: 'open', manualPricing: true, pricingUnit: 'bundle',
        postedAt: new Date(Date.now() - 36e5).toISOString(),
        endsAt: new Date(Date.now() + 4 * 36e5).toISOString(),
        listedPerBundle: 100, reservePerBundle: 80, bids: [], winnerId: 'C-04', watchers: []
      }
    }];
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: EMAIL, name: NAME, address: OLD, wo: WO });

  /* The office moves the property on the customer file. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/sales-customer/CUS-NOTICE`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app [data-action="sales-customer-details-open"]', { timeout: 15_000 });
  await page.locator('#app [data-action="sales-customer-details-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.locator('#scd-address').fill(NEW);
  await page.locator('#scd-city').fill('Airdrie');
  await page.locator('form[data-action="sales-customer-details-save"] button[type="submit"]').click();
  await page.waitForTimeout(1200);

  const saved = await page.evaluate(async ({ key, wo }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const readPart = (partKey) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('kv')) return resolve(null);
          const got = db.transaction('kv', 'readonly').objectStore('kv').get(partKey);
          got.onsuccess = () => resolve(got.result || null);
          got.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      } catch (err) { resolve(null); }
    });
    const partsWork = await readPart('part:workOrders');
    const workOrders = Array.isArray(partsWork) && partsWork.length ? partsWork : (state.roofing?.workOrders || []);
    const alerts = state.alerts || [];
    const work = workOrders.find((w) => w && w.id === wo) || {};
    return {
      crew: alerts.find((a) => a && a.title === 'Job address changed') || null,
      office: alerts.find((a) => a && a.title === 'Office changed a customer address') || null,
      address: work.address || '',
      remeasure: Boolean(work.remeasure)
    };
  }, { key: KEY, wo: WO });

  assert.equal(saved.address, NEW, `The job kept ${saved.address}.`);
  assert.equal(saved.remeasure, true, 'The measurement was not flagged for a re-check.');
  assert.ok(saved.crew, 'The assigned crew was not told.');
  assert.deepEqual(saved.crew.roles, ['contractor'], `The crew notice went to ${JSON.stringify(saved.crew.roles)}.`);
  assert.equal(saved.crew.contractorId, CREW, `The crew notice names ${saved.crew.contractorId}.`);
  assert.ok(saved.crew.body.includes(NEW), `The crew notice does not carry the new address: ${saved.crew.body}`);
  assert.ok(/re-checked the measurement/i.test(saved.crew.body), `The crew notice does not hold the crew: ${saved.crew.body}`);
  assert.equal(saved.crew.link, `#/job/${WO}`, `The crew notice links ${saved.crew.link}.`);
  assert.ok(saved.office, 'The office was not told.');
  assert.deepEqual(saved.office.roles, ['sales', 'admin'], `The office notice went to ${JSON.stringify(saved.office.roles)}.`);
  console.log('the office change tells the assigned crew and writes the office notice down');

  /* Each crew sees only what is meant for it. */
  const crewView = async (id) => {
    await page.evaluate(({ key, id }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      state.role = 'contractor';
      state.customerSession = '';
      state.staffContractorId = id;
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'crew@example.com' };
      state.profile = { ...(state.profile || {}), email: 'crew@example.com', name: 'Crew Lead' };
      localStorage.setItem(key, JSON.stringify(state));
    }, { key: KEY, id });
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    return page.evaluate(() => document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || '');
  };
  const assigned = await crewView(CREW);
  assert.ok(assigned.includes('Job address changed'), 'The assigned crew does not see the notice.');
  assert.ok(assigned.includes(NEW), 'The assigned crew does not see the new address in the notice.');
  assert.ok(!assigned.includes('Office changed a customer address'), 'The assigned crew sees the office notice.');
  console.log('the assigned crew sees its own notice');
  const other = await crewView(OTHER);
  assert.ok(!other.includes('Job address changed'), 'Another crew sees a notice that is not theirs.');
  assert.ok(!other.includes('Office changed a customer address'), 'Another crew sees the office notice.');
  console.log('no other crew sees the notice');
  console.log(`Crew notice check passed on ${TARGET}`);
} finally {
  await browser.close();
}
