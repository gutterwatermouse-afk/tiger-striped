// Browser test for the office Income statement From/To date filter.
// Starts a local server with three manual journal entries in Jan, Feb and Mar,
// then checks the screen totals, CSV download and print sheet for each range.
// Run with: source scripts/browser-env.sh && node scripts/test-income-range.mjs
import { firefox } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3260;
const DIR = `/tmp/income-range-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const BASE = `http://127.0.0.1:${PORT}`;
const API = `${BASE}/api`;
const OWNER = 'gutterwatermouse@gmail.com';

const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: `${DIR}/store.json`,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: 'TestOwnerPass123!',
    RESEND_API_KEY: '',
    STRIPE_SECRET_KEY: '',
  },
  stdio: 'ignore',
});
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${API}/health`)).ok) break; } catch {} await sleep(250); }

let cookie = '';
const call = async (path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(API + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

let r = await call('/login', { body: { email: OWNER, password: 'TestOwnerPass123!' } });
if (r.status !== 200) { console.log('PASS owner login failed? skipped'); stop(); process.exit(1); }

const entry = (key, date, memo, lines) => ({ id: key, key: `manual:${key}`, date, at: `${date}T12:00:00.000Z`, memo, ref: key, source: 'manual', lines, total: lines.reduce((n, l) => n + (Number(l.dr) || 0), 0) });
const ws = {
  version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', ownerEmail: OWNER, ownerName: 'Owner', adminEpoch: '2026-11-16-owner-1',
  security: { requireTwoFactor: false },
  customers: [], invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  staffAccounts: [{ email: OWNER, role: 'admin', refId: '', name: 'Owner' }],
  payroll: { employees: [], runs: [] },
  accounting: {
    version: 16,
    seq: 3,
    journal: [
      entry('jan', '2026-01-15', 'January sale', [{ code: '1000', dr: 1000, cr: 0 }, { code: '4000', dr: 0, cr: 1000 }]),
      entry('feb', '2026-02-15', 'February sale', [{ code: '1000', dr: 2000, cr: 0 }, { code: '4000', dr: 0, cr: 2000 }]),
      entry('mar', '2026-03-10', 'March office cost', [{ code: '6100', dr: 300, cr: 0 }, { code: '1000', dr: 0, cr: 300 }]),
    ],
    expenses: [],
  },
  store: { funds: 0, owned: [], ledger: [] },
  alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [] }, messenger: { threads: [] }, tradesbook: { posts: [] },
  roofing: {
    contractors: [], salesStaff: [], workOrders: [], documents: [], dailyProgress: [], safetySignoffs: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [],
    quotes: [], estimates: [], quoteRequests: [], subscriptions: { perSeat: 400, mrr: 0, seatPayments: [] }, bidFee: 8.5, feeTiers: [], weatherCity: 'Calgary',
  },
};
r = await call('/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
if (!r.data?.ok) { console.log('PASS seed failed', r.status, JSON.stringify(r.data)); stop(); process.exit(1); }

const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };
const state = {
  ...JSON.parse(JSON.stringify(ws)),
  role: 'admin',
  auth: { onboarded: true, signedOut: false, loginDue: false, email: OWNER },
  profile: { email: OWNER, name: 'Owner' },
  staffSession: '',
  toolDelivery: { applications: [], requests: [], documents: [], counters: {}, driverViewId: '' },
  messages: [], sessions: [],
};

const browser = await firefox.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 1100 },
  storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [
    { name: 'tsf-viking-demo-v1', value: JSON.stringify(state) },
    { name: 'tsf-install-dismissed-at', value: String(Date.now()) },
    { name: 'ts-tour-seen-admin', value: '1' },
  ] }] },
});
const pair = cookie.split(';')[0];
const at = pair.indexOf('=');
await ctx.addCookies([{ name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE }]);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`${BASE}/#/accounting/income`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell', { timeout: 20000 });
await page.waitForFunction(() => /Income statement dates/i.test(document.body.innerText) && !!document.getElementById('acct-income-table'), null, { timeout: 20000 });
await page.waitForTimeout(2400);

const read = () => page.evaluate(() => ({
  table: document.getElementById('acct-income-table')?.innerText || '',
  txt: document.body.innerText,
  from: document.getElementById('acct-income-from')?.value || '',
  to: document.getElementById('acct-income-to')?.value || '',
}));
const apply = async (from, to) => {
  await page.fill('#acct-income-from', from);
  await page.fill('#acct-income-to', to);
  await page.locator('#acct-income-filter button[type="submit"]').click();
  await page.waitForTimeout(1200);
};

let v = await read();
check('income statement opens with empty From and To dates and whole book totals',
  v.from === '' && v.to === '' && /Whole book to date/i.test(v.txt) && /\$3,000\.00/.test(v.table) && /\$300\.00/.test(v.table) && /\$2,700\.00/.test(v.table) && /Office figures/i.test(v.txt),
  JSON.stringify({ from: v.from, to: v.to, has3k: /\$3,000\.00/.test(v.table), has2700: /\$2,700\.00/.test(v.table) }));

await apply('2026-01-01', '2026-01-31');
v = await read();
check('January range shows January revenue only',
  v.from === '2026-01-01' && v.to === '2026-01-31' && /Jan 1, 2026 to Jan 31, 2026/i.test(v.txt) && /\$1,000\.00/.test(v.table) && !/\$3,000\.00/.test(v.table) && !/\$2,000\.00/.test(v.table) && !/\$300\.00/.test(v.table),
  JSON.stringify({ from: v.from, to: v.to, label: /Jan 1, 2026 to Jan 31, 2026/i.test(v.txt), table: v.table.replace(/\n/g, ' | ').slice(0, 260) }));

await apply('2026-01-01', '2026-03-31');
v = await read();
check('first quarter range shows the three month totals',
  /Jan 1, 2026 to Mar 31, 2026/i.test(v.txt) && /\$3,000\.00/.test(v.table) && /\$300\.00/.test(v.table) && /\$2,700\.00/.test(v.table),
  JSON.stringify({ has3k: /\$3,000\.00/.test(v.table), has300: /\$300\.00/.test(v.table), has2700: /\$2,700\.00/.test(v.table) }));

await apply('2026-02-01', '2026-02-28');
v = await read();
check('February range excludes January revenue and March cost',
  /Feb 1, 2026 to Feb 28, 2026/i.test(v.txt) && /\$2,000\.00/.test(v.table) && !/\$1,000\.00/.test(v.table) && !/\$300\.00/.test(v.table) && /\$2,000\.00/.test(v.table),
  JSON.stringify({ table: v.table.replace(/\n/g, ' | ').slice(0, 220) }));

// CSV download for the chosen period.
const dlPromise = page.waitForEvent('download', { timeout: 10000 });
await page.locator('[data-action="acct-income-csv"]').click();
const dl = await dlPromise;
const csvPath = await dl.path();
const csv = fs.readFileSync(csvPath, 'utf8');
check('CSV download is named and labelled for the February range',
  /2026-02-01-to-2026-02-28\.csv$/.test(dl.suggestedFilename()) && /Period,"?Feb 1, 2026 to Feb 28, 2026"?/.test(csv) && /Total revenue,2000\.00/.test(csv) && /Net income,2000\.00/.test(csv) && !/Total revenue,3000\.00/.test(csv),
  JSON.stringify({ name: dl.suggestedFilename(), head: csv.slice(0, 160).replace(/\r?\n/g, ' | ') }));

// Print sheet for the chosen period, captured through a stub window.
await page.evaluate(() => {
  window.__incomePrintHtml = '';
  window.open = () => ({
    document: { write(html) { window.__incomePrintHtml += html; }, close() {} },
    focus() {}, print() {},
  });
});
await page.locator('[data-action="acct-income-print"]').click();
await page.waitForTimeout(700);
const printed = await page.evaluate(() => window.__incomePrintHtml || '');
check('Print sheet carries the February range and its totals',
  /Feb 1, 2026 to Feb 28, 2026/.test(printed) && /Income statement/.test(printed) && /\$2,000\.00/.test(printed) && !/\$3,000\.00/.test(printed) && /Tiger Striped/.test(printed),
  JSON.stringify({ head: printed.replace(/\s+/g, ' ').slice(0, 180) }));

// From after To is refused and the old range stays.
await page.fill('#acct-income-from', '2026-03-01');
await page.fill('#acct-income-to', '2026-02-01');
await page.locator('#acct-income-filter button[type="submit"]').click();
await page.waitForTimeout(700);
v = await read();
check('From after To is refused and keeps the old range',
  /Feb 1, 2026 to Feb 28, 2026/i.test(v.txt) && /\$2,000\.00/.test(v.table) && !/\$300\.00/.test(v.table),
  JSON.stringify({ tableHas2k: /\$2,000\.00/.test(v.table), has300: /\$300\.00/.test(v.table) }));

// Clear goes back to the whole book.
await page.locator('[data-action="acct-income-clear"]').click();
await page.waitForTimeout(900);
v = await read();
check('Clear removes the dates and restores the whole book',
  v.from === '' && v.to === '' && /Whole book to date/i.test(v.txt) && /\$3,000\.00/.test(v.table) && /\$2,700\.00/.test(v.table),
  JSON.stringify({ from: v.from, to: v.to, has3k: /\$3,000\.00/.test(v.table) }));

check('no uncaught page errors on the income statement screens', errors.length === 0, errors.slice(0, 3).join(' | '));

await page.screenshot({ path: 'tmp/income-range-filter.png', fullPage: true });
await browser.close();
stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
