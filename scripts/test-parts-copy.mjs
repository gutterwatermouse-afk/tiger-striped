// A real phone already holds the whole office in its own store. This seeds that
// old whole copy into the store (not the quick copy), opens the app, and checks
// that it is split into parts: the rest in the quick copy and the big lists in
// their own records, and that a reload brings the jobs back from the parts.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

const office = {
  version: 15,
  cleanSlate: true,
  resetEpoch: '2026-11-21-zero-4',
  role: 'admin',
  alerts: [],
  ownerEmail: 'owner@example.com',
  ownerName: 'Owner Account',
  auth: { onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' },
  profile: { email: 'owner@example.com', name: 'Owner Account' },
  customers: [1, 2, 3].map((n) => ({ id: `CUS-${n}`, name: `Customer ${n}`, email: `c${n}@example.com` })),
  invoices: [1, 2].map((n) => ({ id: `INV-${n}`, total: n * 100 })),
  roofing: { workOrders: [1, 2, 3].map((n) => ({ id: `JOB-${n}`, address: `${n} Pine St`, city: 'Edmonton', status: 'open' })) }
};

const idbRead = async (page, key) =>
  page.evaluate(async (key) => {
    const open = () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    const db = await open();
    return new Promise((resolve) => {
      const req = db.transaction('kv', 'readonly').objectStore('kv').get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }, key);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));

  /* A stand-in page at the same address, so the old copy can be put in the
     phone's own store without the app reading or overwriting it first. */
  await page.route(TARGET, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>seed</title>' })
  );
  const seeded = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(seeded.status(), 200, 'The seeding page did not open.');
  await page.evaluate(
    async ({ key, office }) => {
      localStorage.removeItem(key);
      const open = () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      const db = await open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(office, 'state');
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    },
    { key: KEY, office }
  );
  await page.unroute(TARGET);
  console.log('an old whole copy is put in the phone\'s own store');

  const app = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(app.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1800);

  const rest = await idbRead(page, 'state');
  assert.ok(rest, 'The rest of the office is not in the store.');
  assert.equal((rest.customers || []).length, 0, 'The store still carries the customers in the rest.');
  assert.equal((rest.roofing?.workOrders || []).length, 0, 'The store still carries the jobs in the rest.');
  assert.equal((rest.invoices || []).length, 0, 'The store still carries the invoices in the rest.');
  console.log('opening splits the old copy: the rest alone is kept as the rest');

  const parts = {
    customers: (await idbRead(page, 'part:customers')) || [],
    jobs: (await idbRead(page, 'part:workOrders')) || [],
    invoices: (await idbRead(page, 'part:invoices')) || []
  };
  assert.deepEqual(
    { customers: parts.customers.length, jobs: parts.jobs.length, invoices: parts.invoices.length },
    { customers: 3, jobs: 3, invoices: 2 },
    `The parts are ${parts.jobs.length} jobs, ${parts.customers.length} customers, ${parts.invoices.length} invoices.`
  );
  const copy = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), KEY);
  assert.equal((copy.customers || []).length, 0, 'The quick copy still carries the customers.');
  assert.equal((copy.roofing?.workOrders || []).length, 0, 'The quick copy still carries the jobs.');
  console.log('the customers, jobs and invoices are kept in their own records');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    location.hash = '#/sales-customers';
  });
  await page.waitForTimeout(900);
  const text = await page.locator('#app').innerText();
  assert.ok(text.includes('Customer 1') || text.includes('CUS-1'), 'The customers did not come back from their own records.');
  console.log('a reload brings the customers back from their own records');

  const after = {
    customers: (await idbRead(page, 'part:customers')) || [],
    jobs: ((await idbRead(page, 'part:workOrders')) || []).length,
    invoices: ((await idbRead(page, 'part:invoices')) || []).length
  };
  assert.equal(after.jobs, 3, `After a reload there are ${after.jobs} jobs.`);
  assert.equal(after.invoices, 2, `After a reload there are ${after.invoices} invoices.`);
  /* Opening the office also makes a record for each staff login, the same as
     before the split. What must not happen is the same customer twice, or the
     three seeded customers going missing. */
  assert.ok(after.customers.length >= 3, `After a reload there are ${after.customers.length} customers.`);
  const emails = after.customers.map((c) => String(c.email || '').toLowerCase());
  /* A customer with no email is still a customer: the office also keeps
     records for staff logins. Only named customers must appear once. */
  const named = emails.filter(Boolean);
  assert.equal(new Set(named).size, named.length, 'A customer appears twice after a reload.');
  for (const n of [1, 2, 3]) {
    assert.ok(emails.includes(`c${n}@example.com`), `Customer ${n} did not come back.`);
  }
  console.log('a reload does not lose a part');

  console.log(`Parts copy check passed on ${TARGET}`);
} finally {
  await browser.close();
}
