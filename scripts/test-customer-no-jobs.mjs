// A customer with no jobs: the office file opens, the details form saves an
// address change, and the notice, the toast and the audit trail say that no job
// was on the old property instead of reporting "0 jobs".
// Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const EMAIL = `no.jobs.${RUN}@example.com`;
const NAME = 'Nora Nojob';
const OLD = '12 Quiet Crescent';
const OLD_CITY = 'Calgary';
const NEW = '94 Fresh Start Lane';
const NEW_CITY = 'Airdrie';
const ID = 'CUS-NOJOB';

async function state(page) {
  return page.evaluate(async ({ key, email }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    /* The app keeps customers, jobs and invoices in its own records, not in the
       small local copy, so read the customers record the same way the app does. */
    const part = (name) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('kv')) return resolve(null);
            const get = db.transaction('kv', 'readonly').objectStore('kv').get(name);
            get.onsuccess = () => resolve(get.result || null);
            get.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1200);
      } catch { resolve(null); }
    });
    const customers = await part('part:customers');
    const workOrders = await part('part:workOrders');
    if ((!Array.isArray(s.customers) || !s.customers.length) && Array.isArray(customers)) s.customers = customers;
    if (Array.isArray(workOrders)) s.roofing = { ...(s.roofing || {}), workOrders };
    const c = (s.customers || []).find((x) => x && String(x.email || '').toLowerCase() === email.toLowerCase()) || null;
    const alerts = s.alerts || [];
    const moved = alerts.find((a) => a && (a.title === 'Office changed a customer address' || a.title === 'Customer changed their address')) || null;
    const audit = (s.audit || []).find((a) => a && a.action === 'Office updated the customer details') || null;
    return {
      customer: c ? { address: c.address || '', city: c.city || '', history: Array.isArray(c.addressHistory) ? c.addressHistory : [] } : null,
      jobs: (s.roofing?.workOrders || []).length,
      documents: (s.roofing?.documents || []).length,
      emails: (s.roofing?.emails || []).length,
      notice: moved ? { body: moved.body || '', roles: moved.roles || [], link: moved.link || '' } : null,
      audit: audit ? { outcome: audit.outcome || '' } : null,
    };
  }, { key: KEY, email: EMAIL });
}

async function seed(page) {
  await page.evaluate(async ({ key, id, email, name, address, city }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin';
    s.customerSession = '';
    s.ownerEmail = 'owner@example.com';
    s.ownerName = 'Office Account';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    s.profile = { ...(s.profile || {}), email: 'owner@example.com', name: 'Office Account' };
    s.customers = [{ id, name, email, address, city, postal: 'T2P 2M5', phone: '(403) 555-0144', since: '2026', testAccount: true }];
    s.roofing = s.roofing || {};
    s.roofing.workOrders = [];
    s.roofing.estimates = [];
    s.roofing.quotes = [];
    s.roofing.documents = [];
    s.roofing.emails = [];
    s.alerts = [];
    s.audit = [];
    localStorage.setItem(key, JSON.stringify(s));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, id: ID, email: EMAIL, name: NAME, address: OLD, city: OLD_CITY });
}

async function openFile(page) {
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/sales-customer/${ID}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  try {
    await page.waitForSelector('#app [data-action="sales-customer-details-open"]', { timeout: 15_000 });
  } catch (err) {
    /* A late write from the demo book can land over the seed; seed once more and
       open the file again before giving up. */
    await seed(page);
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/sales-customer/${ID}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('#app [data-action="sales-customer-details-open"]', { timeout: 20_000 });
  }
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await seed(page);
  await openFile(page);
  const file = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(file.includes('No quote or job yet'), `The empty customer file does not say there is no quote or job: ${file.slice(0, 240)}`);
  assert.ok(/0 jobs/i.test(file), `The customer file does not show zero jobs: ${file.slice(0, 240)}`);
  assert.ok(/No activity has been filed yet\./i.test(file), 'The latest update card does not show the empty state.');
  console.log('a customer with no jobs opens cleanly and says so');

  const savedAddress = async () => page.evaluate(async ({ key, email, address }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    let list = Array.isArray(s.customers) ? s.customers : [];
    if (!list.length) {
      list = await new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains('kv')) return resolve([]);
              const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:customers');
              get.onsuccess = () => resolve(Array.isArray(get.result) ? get.result : []);
              get.onerror = () => resolve([]);
            } catch { resolve([]); }
          };
          req.onerror = () => resolve([]);
          req.onblocked = () => resolve([]);
          setTimeout(() => resolve([]), 1200);
        } catch { resolve([]); }
      });
    }
    return list.some((c) => c && String(c.email || '').toLowerCase() === email.toLowerCase() && c.address === address);
  }, { key: KEY, email: EMAIL, address: NEW });
  const moveOnce = async () => {
    await page.locator('#app [data-action="sales-customer-details-open"]').click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    assert.equal(await page.locator('#scd-address').inputValue(), OLD, 'The details form does not open on the address on file.');
    await page.locator('#scd-address').fill(NEW);
    await page.locator('#scd-city').fill(NEW_CITY);
    await page.locator('form[data-action="sales-customer-details-save"] button[type="submit"]').click();
    for (let i = 0; i < 60; i += 1) {
      if (await savedAddress()) return true;
      await page.waitForTimeout(250);
    }
    return false;
  };
  let moved = await moveOnce();
  if (!moved) {
    /* The demo book's own write can land over the seed between it and the click;
       seed again and make the same edit once more. */
    console.log('the first save did not land, seeding again and retrying');
    await seed(page);
    await page.waitForTimeout(400);
    await seed(page);
    await openFile(page);
    moved = await moveOnce();
  }
  assert.ok(moved, `The office edit did not save on a customer with no jobs. Page errors: ${pageErrors.join(' | ') || 'none'}`);
  await page.waitForTimeout(600);
  const toastText = (await page.evaluate(() => (document.getElementById('toasts')?.innerText || '').replace(/\s+/g, ' ')));
  console.log('the office saves the address on a customer with no jobs');

  const saved = await state(page);
  assert.equal(saved.jobs, 0, `A job appeared from nowhere: ${saved.jobs}.`);
  assert.deepEqual({ address: saved.customer.address, city: saved.customer.city }, { address: NEW, city: NEW_CITY }, `The customer file kept ${JSON.stringify(saved.customer)}.`);
  assert.equal(saved.customer.history.length, 1, 'The address change is not on the history.');
  assert.deepEqual(saved.customer.history[0].jobs || [], [], `The history says jobs moved: ${JSON.stringify(saved.customer.history[0].jobs)}.`);
  assert.equal(saved.documents, 0, 'An acceptance record was created for a customer with no jobs.');
  assert.equal(saved.emails, 0, 'A sales email was sent for a customer with no jobs.');
  console.log('the address is on the file and nothing was invented for a missing job');

  assert.ok(saved.notice, 'The office was not told about the address change.');
  assert.deepEqual(saved.notice.roles, ['sales', 'admin'], `The notice went to ${JSON.stringify(saved.notice.roles)}.`);
  assert.ok(!/0 jobs/i.test(saved.notice.body), `The notice reports zero jobs: ${saved.notice.body}`);
  assert.ok(/no job/i.test(saved.notice.body), `The notice does not say there is no job on the old property: ${saved.notice.body}`);
  assert.ok(saved.notice.body.includes(NEW), `The notice does not name the new address: ${saved.notice.body}`);
  console.log('the notice says there was no job on the old property');

  assert.ok(saved.audit, 'The change is not in the audit trail.');
  assert.ok(!/0 jobs/i.test(saved.audit.outcome), `The audit reports zero jobs: ${saved.audit.outcome}`);
  assert.ok(/no job/i.test(saved.audit.outcome), `The audit does not say there was no job: ${saved.audit.outcome}`);
  assert.ok(!/0 jobs/i.test(toastText), `The toast reports zero jobs: ${toastText}`);
  assert.ok(/address/i.test(toastText), `The toast does not mention the address: ${toastText}`);
  console.log('the audit and the toast say the address changed without a job');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/sales-customer/${ID}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app [data-action="sales-customer-details-open"]', { timeout: 20_000 });
  const after = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(after.includes(NEW), 'The new address is not on the reloaded file.');
  assert.ok(after.includes(OLD), 'The address history does not keep where the customer came from.');
  assert.deepEqual(pageErrors, [], `The page threw: ${pageErrors.join(' | ')}`);
  console.log('the file reloads with the new address and its history');

  console.log(`Customer with no jobs check passed on ${TARGET}`);
} finally {
  await browser.close();
}
