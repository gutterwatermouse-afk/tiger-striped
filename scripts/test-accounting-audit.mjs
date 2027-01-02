// Accounting and related-page audit checks: T5018 copy and totals, portal
// holdback, customer statements, purchase-order takeoff, supplier prices,
// payroll Show all, and a desktop/phone sweep of 22 accounting routes.
//
//   node scripts/test-accounting-audit.mjs
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3199;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const DATA = `/tmp/tsf-accounting-audit-${process.pid}.json`;
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'AcctAudit2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => { try { server.kill('SIGTERM'); } catch {} try { rmSync(DATA, { force: true }); } catch {} };
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${TARGET}api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
if (!up) { console.error('the local test server did not start'); process.exit(1); }
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const failures = [];
const ok = (cond, msg) => { if (!cond) failures.push(msg); console.log((cond ? 'PASS ' : 'FAIL ') + msg); };

const state = baseOffice('admin', 'gutterwatermouse@gmail.com');
state.ownerEmail = OWNER;
state.ownerName = 'Owner Account';
state.sampleMode = false;
state.staffSession = '';
state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: OWNER };
state.profile = { ...(state.profile || {}), email: OWNER, name: 'Owner Account' };
const DAY = 864e5;
const iso = (d) => new Date(Date.now() - d * DAY).toISOString().slice(0, 10);
state.roofing = state.roofing || {};
state.roofing.workOrders = [
  { id: 'WO-A', customer: 'Alpha Customer', customerEmail: 'alpha@example.com', address: '1 Alpha St', city: 'Calgary', trade: 'roofing', status: 'complete', estimate: 20000, bundles: 80, createdAt: iso(120), completedAt: iso(100), auction: { winnerId: 'C-01', bids: [{ contractorId: 'C-01', status: 'won', perBundle: 100, amount: 8000 }] }, contractorPaidAt: iso(95), contractorPaidAmount: 8000, contractorPaidCash: 7200, contractorHoldback: 800, contractorHoldbackReleasedAt: null, matQty: { shingle: 80 }, matCost: { shingle: 100 } },
  { id: 'WO-B', customer: 'Beta Customer', customerEmail: 'beta@example.com', address: '2 Beta St', city: 'Calgary', trade: 'siding', status: 'in progress', estimate: 10000, bundles: 40, areaSqft: 1600, product: 'Mitten vinyl', createdAt: iso(40), matQty: {} },
];
state.roofing.contractors = [
  { id: 'C-01', name: 'Alpha Partner', company: 'Alpha Roofing', email: 'alpha@roofing.example', bn: '123456789RT0001' },
  { id: 'C-02', name: 'Small Partner', company: 'Small Siding', email: 'small@example.com', bn: '' },
];
state.roofing.payouts = [
  { id: 'PAY-1', contractorId: 'C-01', woId: 'WO-A', amount: 1000, at: `${new Date().getFullYear()}-03-01` },
  { id: 'PAY-2', contractorId: 'C-01', woId: 'WO-A', amount: 500, at: `${new Date().getFullYear()}-06-01` },
  { id: 'PAY-3', contractorId: 'C-02', woId: 'WO-B', amount: 300, at: `${new Date().getFullYear()}-05-01` },
];
state.roofing.safetySignoffs = [];
state.invoices = [
  { id: 'INV-A', woId: 'WO-A', customer: 'Alpha Customer', customerEmail: 'alpha@example.com', amount: 10000, total: 10500, status: 'escrow', amountPaid: 10500, escrowPaidAt: iso(90), issued: iso(99), due: iso(71) },
  { id: 'INV-B', woId: 'WO-B', customer: 'Beta Customer', customerEmail: 'beta@example.com', amount: 1000, total: 1050, status: 'unpaid', payments: [{ amount: 500, at: iso(10), method: 'card' }], issued: iso(30), due: iso(2) },
  { id: 'INV-C', woId: 'WO-B', customer: 'Beta Customer', customerEmail: 'beta@example.com', amount: 1000, total: 1050, status: 'unpaid', amountPaid: 250, depositPaidAt: iso(20), depositAmountPaid: 200, issued: iso(25), due: iso(1) },
];
state.store = {
  funds: 500000,
  owned: [{ id: 'AST-1', name: 'Test Truck', group: 'Vehicles', city: 'Calgary', qty: 1, at: '2025-05-01', price: 105000, base: 100000, gst: 5000 }],
};
state.supplierPrices = { roofing: { Roofmart: { shingle: 0 } }, siding: { 'Other suppliers': { sidingPanel: 999 } } };
state.payroll = {
  employees: [{ id: 'E-1', name: 'Pat Payroll', email: 'pat@example.com', trade: 'Roofing', type: 'hourly', rate: 40, active: true }],
  runs: Array.from({ length: 45 }, (_, i) => ({ id: `RUN-${i + 1}`, periodStart: '2026-01-01', periodEnd: '2026-01-15', payDate: '2026-01-20', lines: [{ employeeId: 'E-1', name: 'Pat Payroll' }], totals: { gross: 3000, cpp: 150, ei: 49, tax: 300, net: 2501 } })),
  employer: { name: 'Tiger Striped Roofing', programAccount: '123456789RP0001', albertaAccount: '1234567', businessNumber: '123456789' },
};
state.alerts = []; state.audit = [];

await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => new Promise((res) => { const r = indexedDB.deleteDatabase('tsf-demo-store'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
await page.evaluate(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key: KEY, state });
await page.goto('about:blank');
await page.goto(`${TARGET}#/accounting`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => Boolean(document.querySelector('#app .shell')), null, { timeout: 15000 });
await page.waitForTimeout(500);

// Accounting T5018 UI
await page.goto(`${TARGET}#/accounting/t5018`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 10000 });
await page.waitForTimeout(400);
const t5018Text = await page.locator('#app').innerText();
ok(/Box 22 payments/i.test(t5018Text) && /recorded payouts/i.test(t5018Text) && !/app adds/i.test(t5018Text) && t5018Text.includes('30 June') && !t5018Text.includes('31 January') && !t5018Text.includes('There is no minimum') && !t5018Text.includes('$25 a day, minimum $100, maximum $2,500'), 'T5018 page copy is current and has no stale claims');
ok(t5018Text.includes('Alpha Roofing') && t5018Text.includes('$1,500.00') && t5018Text.includes('$1,500.00 + $0.00 GST') && !t5018Text.includes('Small Siding'), 'T5018 table shows recorded Box 22 payouts without invented GST and excludes under-$500 partner');
const t5018Overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok(t5018Overflow <= 1, 'T5018 page has no sideways scroll on desktop');

// Accounting portal holdback must match completed jobs only
await page.goto('about:blank');
await page.goto(`${TARGET}#/accounting-portal`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 10000 });
await page.waitForTimeout(400);
const portalText = await page.locator('#app').innerText();
if (!portalText.includes('$1,000.00')) console.log('PORTAL_DBG', JSON.stringify(portalText.slice(portalText.indexOf('Estimated customer holdback')-100, portalText.indexOf('Estimated customer holdback')+300)));
ok(portalText.includes('Estimated customer holdback on completed jobs: $1,000.00'), 'accounting portal holdback uses completed jobs only (1000)');


// Customer statements: legacy payments[] and partial amountPaid reduce the balance
await page.goto('about:blank');
await page.goto(`${TARGET}#/accounting/statements`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 10000 });
await page.waitForTimeout(500);
const stSelect = page.locator('#statement-cust');
if (await stSelect.count()) {
  const opts = await stSelect.locator('option').allInnerTexts();
  const beta = opts.find((o) => o.includes('Beta Customer'));
  if (beta) await stSelect.selectOption({ label: beta });
  await page.waitForTimeout(400);
}
const allPeriod = page.locator('[data-action="acct-statement-period"][data-id="all"]');
if (await allPeriod.count()) { await allPeriod.click(); await page.waitForTimeout(300); }
const stText = await page.locator('#app').innerText();
ok(/Beta Customer/i.test(stText) && stText.includes('$1,400.00'), 'customer statement shows $1,400.00 closing after legacy and partial payments');
ok(stText.includes('$500.00') && stText.includes('$200.00'), 'customer statement lists the $500 and $200 payments');

// Purchase orders: non-roofing job with missing matQty gets a real takeoff
await page.goto('about:blank');
await page.goto(`${TARGET}#/purchase-orders`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 10000 });
await page.waitForTimeout(400);
const gen = page.locator('[data-action="po-generate"]').first();
if (await gen.count()) await gen.click();
await page.waitForTimeout(600);
const savedPOs = await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k) || '{}'); return s.purchaseOrders || []; }, KEY);
const sidingPOs = savedPOs.filter((p) => p.woId === 'WO-B');
ok(sidingPOs.length > 0 && sidingPOs.some((p) => (p.lines || []).reduce((n, l) => n + (Number(l.qty) || 0), 0) > 0), 'non-roofing WO-B purchase order has takeoff quantities');
const allLines = sidingPOs.flatMap((p) => p.lines || []);
ok(allLines.every((l) => l.cost !== 999), 'hidden Other-suppliers override does not alter PO cost');

// Supplier prices page: $0 saved price visible, hidden Other override not shown
await page.goto('about:blank');
await page.goto(`${TARGET}#/supplier-prices`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 10000 });
await page.waitForTimeout(400);
const spSel = page.locator('#sp-trade');
if (await spSel.count()) { await spSel.selectOption('siding'); await page.waitForTimeout(350); }
const hiddenVal = await page.locator('[data-sp-mat="sidingPanel"]').first().inputValue().catch(() => 'missing');
ok(hiddenVal === '', 'supplier prices page does not hide an Other-suppliers override');
if (await spSel.count()) { await spSel.selectOption('roofing'); await page.waitForTimeout(350); }
const zeroVal = await page.locator('[data-sp-mat="shingle"]').first().inputValue().catch(() => 'missing');
ok(zeroVal === '0', 'saved $0 supplier price shows as 0');

// Payroll: 45 runs, show all
await page.goto('about:blank');
await page.goto(`${TARGET}#/payroll`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 10000 });
await page.locator('[data-action="pr-tab"][data-pr-tab="runs"]').click();
await page.waitForTimeout(400);
let rows = await page.locator('#app table.stack tbody tr').count();
ok(rows === 40, 'payroll runs table shows 40 rows by default');
const allBtn = page.locator('[data-action="pr-runs-all"]');
ok(await allBtn.count() === 1, 'payroll runs table shows Show all button when over 40');
await allBtn.click();
await page.waitForTimeout(300);
rows = await page.locator('#app table.stack tbody tr').count();
ok(rows === 45, 'payroll Show all reveals all 45 runs');

// Route and phone visual checks
const routes = ['accounting', 'accounting/banking', 'accounting/cashflow', 'accounting/journal', 'accounting/pl', 'accounting/balance', 'accounting/jobs', 'accounting/close', 'accounting/tax', 'accounting/t5018', 'accounting/statements', 'accounting/sheets', 'accounting-portal', 'payroll', 'owner-dashboard', 'morning', 'insights', 'purchase-orders', 'supplier-prices', 'catalogue', 'assets', 'sales-den'];
const routeReport = [];
for (const [label, w, h] of [['desktop', 1440, 1000], ['phone', 390, 844]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/accounting`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 10000 });
  const before = errs.length;
  for (const r of routes) {
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/${r}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(750);
    const info = await page.evaluate(() => {
      const app = document.getElementById('app');
      const h1 = app?.querySelector('h1');
      const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      const errCard = /something went wrong|could not load|error card/i.test(app?.innerText || '');
      const textLen = (app?.innerText || '').length;
      return { h1: h1 ? h1.textContent.trim() : '', overflow, errCard, textLen };
    });
    routeReport.push({ label, route: r, ...info });
    if (['accounting','accounting/t5018','accounting/statements','accounting/sheets','accounting/banking','accounting-portal','payroll','owner-dashboard','morning','insights','purchase-orders','supplier-prices','assets','sales-den'].includes(r)) {
      await page.screenshot({ path: `tmp/audit-acct-${label}-${r.replace(/\//g, '-')}.png` });
    }
  }
  await page.screenshot({ path: `tmp/audit-acct-${label}-last.png` });
}
ok(errs.length === 0, 'no page errors during accounting route sweep' + (errs.length ? ': ' + errs.join(' | ') : ''));
const badRoutes = routeReport.filter((r) => !r.h1 || r.overflow > 1 || r.errCard || r.textLen < 30);
ok(badRoutes.length === 0, 'all accounting routes have heading, content and no sideways scroll' + (badRoutes.length ? ': ' + JSON.stringify(badRoutes.slice(0, 5)) : ''));
console.log('ROUTES', routeReport.length, 'bad', badRoutes.length);
console.log('FAILURES', failures.length);
console.log(failures.join('\n'));
await browser.close();
stop();
process.exit(failures.length ? 1 : 0);
