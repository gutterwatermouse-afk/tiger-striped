// Checks that the admin can build and delete the simulation ecosystem without losing real records.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3574;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'owner@test.example';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-sim-test-'));
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: path.join(DIR, 'state.json') }, stdio: 'ignore' });
for (let i = 0; i < 80; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }
const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0,300)); });
await page.route('**/api/**', (r) => r.abort());
const readState = () => page.evaluate(async (k) => {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const get = (key) => new Promise((resolve) => {
    try {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) return resolve(null);
        const g = db.transaction('kv', 'readonly').objectStore('kv').get(key);
        g.onsuccess = () => resolve(g.result || null); g.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
      setTimeout(() => resolve(null), 1200);
    } catch { resolve(null); }
  });
  let s = JSON.parse(localStorage.getItem(k) || '{}');
  const has = () => (Array.isArray(s.customers) && s.customers.length) || (Array.isArray(s.roofing?.workOrders) && s.roofing.workOrders.length);
  if (has()) return s;
  for (let i = 0; i < 30; i += 1) { const rest = await get('state'); if (rest) break; await pause(100); }
  await pause(500);
  s = JSON.parse(localStorage.getItem(k) || '{}');
  if (has()) return s;
  const [c, w] = await Promise.all([get('part:customers'), get('part:workOrders')]);
  if (Array.isArray(c)) s.customers = c;
  if (Array.isArray(w)) s.roofing = { ...(s.roofing || {}), workOrders: w };
  return s;
}, KEY);

try {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
  await page.evaluate(async ({ k, owner }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    s.role = 'admin'; s.auth = { onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { email: owner, name: 'Sunny Okafor' }; s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
    s.staffSession = ''; s.staffContractorId = null; s.customerSession = ''; s.adminView = null;
    s.cleanSlate = true; s.version = 15; s.alerts = [];
    s.staffAccounts = [{ id: 'REAL-ST', email: 'real.staff@example.com', name: 'Real Staff', role: 'sales', refId: 'S-REAL', active: true }];
    s.customers = [{ id: 'CUS-REAL', name: 'Real Customer', email: 'real@example.com', phone: '403-555-0000', address: '1 Real St', city: 'Calgary', stage: 'new' }];
    s.roofing = { ...(s.roofing || {}), salesStaff: [{ id: 'S-REAL', name: 'Real Sales', email: 'real.staff@example.com', region: 'Calgary', active: true }], contractors: [], workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], invoices: [], escrows: [], purchaseOrders: [] };
    s.invoices = []; s.escrows = []; s.purchaseOrders = []; s.simulation = null;
    delete s.simulation;
    localStorage.setItem(k, JSON.stringify(s));
    await new Promise((resolve) => { const req = indexedDB.deleteDatabase('tsf-demo-store'); req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve; });
  }, { k: KEY, owner: OWNER });
  await page.goto(`${TARGET}#/simulation`, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20000 });
  await page.waitForTimeout(1500);
  console.log('DEBUG hash', await page.evaluate(() => location.hash), 'navlinks', await page.locator('a[href="#/simulation"]').count(), 'app', (await page.locator('#app').innerText()).replace(/\s+/g,' ').slice(0,600));
  await page.waitForSelector('[data-action="simulation-build"]', { timeout: 10000 });
  const before = await readState();
  console.log('BEFORE customers', before.customers.map((c) => c.id), 'sales', (before.roofing.salesStaff || []).map((x) => x.id));
  await page.locator('[data-action="simulation-build"]').click();
  await page.waitForTimeout(1500);
  const built = await readState();
  const sim = built.simulation || {};
  const multi = (built.roofing.contractors || []).filter((c) => c.simulation && (c.crews || []).length > 1);
  console.log('BUILD', JSON.stringify({
    built: Boolean(built.simulation),
    sales: (built.roofing.salesStaff || []).filter((x) => x.simulation).length,
    partners: (built.roofing.contractors || []).filter((x) => x.simulation).length,
    crews: (built.roofing.contractors || []).filter((x) => x.simulation).reduce((n, c) => n + (c.crews || []).length, 0),
    multiCrewPartners: multi.length,
    maxCrews: Math.max(...multi.map((c) => c.crews.length)),
    customers: (built.customers || []).filter((x) => x.simulation).length,
    staffAccounts: (built.staffAccounts || []).filter((x) => x.simulation).length,
    simAdmin: (built.staffAccounts || []).filter((x) => x.simulation && x.role === 'admin').length,
    realStill: (built.customers || []).some((c) => c.id === 'CUS-REAL') && (built.roofing.salesStaff || []).some((x) => x.id === 'S-REAL') && (built.staffAccounts || []).some((x) => x.email === 'real.staff@example.com'),
    accounts: sim.accounts
  }));
  await page.screenshot({ path: 'files/sim-page-built.png', fullPage: false });
  await page.locator('[data-action="simulation-clear-open"]').click();
  await page.waitForSelector('form[data-action="simulation-clear"]', { timeout: 8000 });
  await page.locator('form[data-action="simulation-clear"] button[type="submit"]').click();
  await page.waitForTimeout(1500);
  const cleared = await readState();
  console.log('CLEAR', JSON.stringify({
    sim: Boolean(cleared.simulation),
    remainingSim: ['customers', 'staffAccounts'].reduce((n, k) => n + (cleared[k] || []).filter((x) => x.simulation).length, 0) + (cleared.roofing.roofing || []).length,
    simSales: (cleared.roofing.salesStaff || []).filter((x) => x.simulation).length,
    simPartners: (cleared.roofing.contractors || []).filter((x) => x.simulation).length,
    customers: (cleared.customers || []).map((c) => c.id),
    sales: (cleared.roofing.salesStaff || []).map((x) => x.id),
    staff: (cleared.staffAccounts || []).map((x) => x.email),
    workerSeats: cleared.roofing.workerSeats, salesSeats: cleared.roofing.salesSeats
  }));
  await page.screenshot({ path: 'files/sim-page-cleared.png', fullPage: false });
  console.log('ERRORS', JSON.stringify(errors.slice(0, 5)));
  console.log('DONE');
} finally {
  await browser.close();
  server.kill();
}
