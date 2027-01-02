// The customer's email shows on the job page, and the job says plainly when no
// address is on file instead of showing a made-up one. Runs a real browser
// against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const EMAIL = `job.email.${RUN}@example.com`;
const NAME = 'Wren Jobmail';
const WO = `WO-JOBMAIL-${RUN}`;
const now = Date.now();

const JOB = {
  id: WO,
  customer: NAME,
  address: '17 Mailbox Way',
  city: 'Calgary',
  postal: 'T2P 2M5',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 100,
  areaSqft: 5000,
  roofType: 'gable',
  wastePct: 5,
  estimate: 20000,
  status: 'open',
  createdAt: new Date(now - 36e5).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Customer email check. No real work or money.',
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  permits: [],
  safetySignoffs: [],
  auction: {
    status: 'open',
    manualPricing: true,
    pricingUnit: 'bundle',
    postedAt: new Date(now - 36e5).toISOString(),
    endsAt: new Date(now + 6 * 36e5).toISOString(),
    listedPerBundle: 100,
    reservePerBundle: 80,
    bids: [],
    winnerId: null,
    watchers: [],
  },
};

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
  /* Wait for the app to write its own starting state before patching it, so
     that starting write cannot land on top of the seeded job. */
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.version === 15 && Array.isArray(state.roofing?.workOrders);
  }, KEY, { timeout: 20_000 });

  /* One job whose customer has an account with an email on file. */
  await page.evaluate(({ key, name, email, job }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [{ id: 'CUS-JOBMAIL', name, email, address: '17 Mailbox Way', city: 'Calgary', postal: 'T2P 2M5', phone: '(403) 555-0123', since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.roofing.quoteRequests = [];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, name: NAME, email: EMAIL, job: JOB });

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .spec-grid', { timeout: 20_000 });
  const cell = page.locator('#app .spec-grid > div').filter({ hasText: NAME }).first();
  const shown = (await cell.innerText()).replace(/\s+/g, ' ');
  assert.ok(shown.includes(EMAIL), `The job does not show ${EMAIL}: ${shown}`);
  console.log('the job shows the customer email from their file');

  /* The same job after the office takes the email off the customer's file. */
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.customers = (state.customers || []).map((c) => ({ ...c, email: '' }));
    localStorage.setItem(key, JSON.stringify(state));
    /* The customers list lives in its own record on the device, so the email
       has to come off that copy too or the reload reads the old address back. */
    await new Promise((resolve) => {
      const request = indexedDB.open('tsf-demo-store', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('kv')) request.result.createObjectStore('kv');
      };
      request.onerror = resolve;
      request.onblocked = resolve;
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('kv')) return resolve();
        const tx = db.transaction('kv', 'readwrite');
        const store = tx.objectStore('kv');
        const get = store.get('part:customers');
        get.onsuccess = () => {
          const held = Array.isArray(get.result) ? get.result : [];
          const clean = held.map((c) => ({ ...c, email: '' }));
          store.put(clean, 'part:customers');
          if (Array.isArray(state.customers) && state.customers.length === 0) {
            state.customers = clean;
            localStorage.setItem(key, JSON.stringify(state));
          }
        };
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      };
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .spec-grid', { timeout: 20_000 });
  const blank = page.locator('#app .spec-grid > div').filter({ hasText: NAME }).first();
  const missing = (await blank.innerText()).replace(/\s+/g, ' ');
  assert.ok(missing.includes('No email on file'), `The job did not say the email is missing: ${missing}`);
  assert.ok(!/No email on file/.test(missing) || !/made\.up@/.test(missing), `The job invented an address: ${missing}`);
  console.log('a job with no email on file says so instead of inventing one');

  console.log(`Customer email on the job check passed on ${TARGET}`);
} finally {
  await browser.close();
}
