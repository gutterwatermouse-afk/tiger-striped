// Probe: does a reload already add customer records on the live tb504 build,
// which stores the whole office in one copy and has no parts?
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page/?probe=reload-' + Date.now();
const office = {
  version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', role: 'admin', alerts: [],
  ownerEmail: 'owner@example.com', ownerName: 'Owner Account',
  auth: { onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' },
  profile: { email: 'owner@example.com', name: 'Owner Account' },
  customers: [1, 2, 3].map((n) => ({ id: `CUS-${n}`, name: `Customer ${n}`, email: `c${n}@example.com` })),
  invoices: [1, 2].map((n) => ({ id: `INV-${n}`, total: n * 100 })),
  roofing: { workOrders: [1, 2, 3].map((n) => ({ id: `JOB-${n}`, address: `${n} Pine St`, city: 'Edmonton', status: 'open' })) }
};
const read = (page) => page.evaluate(async () => {
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open('tsf-demo-store', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const db = await open();
  const get = (k) => new Promise((res) => { const q = db.transaction('kv', 'readonly').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  const state = await get('state');
  const customers = await get('part:customers');
  const jobs = await get('part:workOrders');
  return { rest: (state?.customers || []).length, jobsRest: (state?.roofing?.workOrders || []).length, parts: (customers || []).length, jobs: (jobs || []).length, emails: (customers || state?.customers || []).map((c) => String(c.email || '')) };
});

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.route(TARGET, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
  await page.goto(TARGET);
  await page.evaluate(async (office) => {
    localStorage.clear();
    const open = () => new Promise((res, rej) => { const r = indexedDB.open('tsf-demo-store', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const db = await open();
    await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(office, 'state'); t.oncomplete = () => res(1); t.onerror = () => rej(t.error); });
  }, office);
  await page.unroute(TARGET);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  console.log('first open:', JSON.stringify(await read(page)));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  console.log('after reload:', JSON.stringify(await read(page)));
} finally {
  await browser.close();
}
