// Browser test for partner books and the Material Buy Back portal.
// Starts a local server with a seeded partner workspace and a fake Stripe API,
// signs in with real server cookies, then drives the screens in Firefox.
// Run with: source scripts/browser-env.sh && node scripts/test-partner-books-browser.mjs
import { firefox } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import http from 'node:http';
import fs from 'node:fs';

const PORT = 3200;
const STRIPE_PORT = 3300;
const DIR = `/tmp/partner-books-browser-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const BASE = `http://127.0.0.1:${PORT}`;
const API = `${BASE}/api`;

let stripeSeq = 0;
const stripeSrv = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/v1/transfers') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const form = Object.fromEntries(new URLSearchParams(body));
      stripeSeq += 1;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: `tr_browser_${String(stripeSeq).padStart(4, '0')}`, amount: Number(form.amount), currency: form.currency, destination: form.destination }));
    });
    return;
  }
  res.writeHead(404, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error: { message: 'Not found' } }));
});
await new Promise((resolve) => stripeSrv.listen(STRIPE_PORT, '127.0.0.1', resolve));

const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: `${DIR}/store.json`,
    TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com',
    TSF_OWNER_PASSWORD: 'TestOwnerPass123!',
    RESEND_API_KEY: '',
    STRIPE_SECRET_KEY: 'sk_test_browser',
    STRIPE_API_BASE: `http://127.0.0.1:${STRIPE_PORT}`,
  },
  stdio: 'ignore',
});
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { stripeSrv.close(); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${API}/health`)).ok) break; } catch {} await sleep(250); }

const jars = {};
const call = async (who, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (who && jars[who]) headers.cookie = jars[who];
  const res = await fetch(API + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (who && set.length) jars[who] = set.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };

const month = new Date().toISOString().slice(0, 7);
const today = new Date().toISOString().slice(0, 10);
const partner = (id, company, extra = {}) => ({
  id, name: company, company, email: `${id.toLowerCase()}@partner.test`, city: 'Calgary', crew: 3,
  rating: 4.8, reviews: 0, jobsDone: 0, bundlesDay: 0, bundlesWeek: 0, bundlesMonth: 0, revenueMonth: 0,
  onTime: 100, safety: 'A', bidFeesPaid: 0, walletBalance: 0, walletTxns: [], joined: today,
  subscription: 'active', seatPaidMonth: month, ...extra,
});
const matQty = { shingle: 30, starter: 2, ridgeCap: 2, underlayment: 6, iceWater: 2, drip: 4, sealant: 2 };
const matCost = { shingle: 44.5, starter: 42, ridgeCap: 46, underlayment: 118, iceWater: 125, drip: 18.5, sealant: 14 };
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'gutterwatermouse@gmail.com', ownerName: 'Owner',
  security: { requireTwoFactor: false },
  customers: [], invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  payroll: { employees: [], runs: [] }, accounting: { seq: 0, journal: [], expenses: [] },
  store: { funds: 0, owned: [] }, alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [] }, messenger: { threads: [] }, tradesbook: { posts: [] },
  staffAccounts: [
    { email: 'gutterwatermouse@gmail.com', role: 'admin', refId: '', name: 'Owner' },
    { email: 'crew@partner.test', role: 'contractor', refId: 'C-CREW', name: 'Crew Partner' },
    { email: 'solo@partner.test', role: 'contractor', refId: 'C-SOLO', name: 'Solo Partner' },
  ],
  roofing: {
    contractors: [
      partner('C-CREW', 'Crew Roofing', { plan: 'crew', email: 'crew@partner.test', stripeAccountId: 'acct_browser_crew' }),
      partner('C-SOLO', 'Solo Roofing', { plan: 'solo', email: 'solo@partner.test' }),
    ],
    salesStaff: [],
    workOrders: [
      { id: 'WO-1', address: '1 Main St', city: 'Calgary', customer: 'A. Homeowner', estimate: 10000, status: 'awarded', product: 'IKO · Dynasty', colour: 'Charcoal Grey', finish: 'charcoal', matQty, matCost, auction: { status: 'closed', winnerId: 'C-CREW', bids: [] } },
    ],
    documents: [], dailyProgress: [], safetySignoffs: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [],
    quotes: [], estimates: [], quoteRequests: [], subscriptions: { perSeat: 400, mrr: 800, seatPayments: [] },
    bidFee: 8.5, feeTiers: [], weatherCity: 'Calgary',
  },
};
let r = await call('owner', '/login', { body: { email: 'gutterwatermouse@gmail.com', password: 'TestOwnerPass123!' } });
check('owner login for seeding', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
check('seed workspace', r.status === 200 && r.data.ok, `${r.status}`);
for (const [email, name, role] of [['crew@partner.test', 'Crew Partner', 'contractor'], ['solo@partner.test', 'Solo Partner', 'contractor']]) {
  r = await call('owner', '/team/password', { body: { email, name, password: 'PartnerPass123!', role } });
  if (r.status !== 200) check(`create ${email}`, false, `${r.status} ${r.data?.error || ''}`);
  r = await call(email, '/login', { body: { email, password: 'PartnerPass123!' } });
  if (r.status !== 200) check(`login ${email}`, false, `${r.status} ${r.data?.error || ''}`);
}
const cookieFor = (who) => {
  const pair = String(jars[who] || '').split(';')[0];
  const at = pair.indexOf('=');
  return { name: pair.slice(0, at), value: pair.slice(at + 1) };
};
const seedBrowserState = (who) => {
  const isCrew = who === 'crew';
  const isSolo = who === 'solo';
  const isOwner = who === 'owner';
  const email = isOwner ? 'gutterwatermouse@gmail.com' : isCrew ? 'crew@partner.test' : 'solo@partner.test';
  const role = isOwner ? 'admin' : 'contractor';
  const base = JSON.parse(JSON.stringify(ws));
  return {
    ...base,
    role,
    staffContractorId: isCrew ? 'C-CREW' : isSolo ? 'C-SOLO' : '',
    auth: { onboarded: true, signedOut: false, loginDue: false, email },
    profile: { email, name: isOwner ? 'Owner' : isCrew ? 'Crew Partner' : 'Solo Partner' },
    ownerEmail: 'gutterwatermouse@gmail.com', ownerName: 'Owner', adminEpoch: '2026-11-16-owner-1',
    staffSession: isOwner ? '' : email,
    toolDelivery: { applications: [], requests: [], documents: [], counters: {}, driverViewId: '' },
    messages: [], sessions: [],
    accounting: { seq: 1, journal: [{ id: 'OFF-JE-1', key: 'seed:1', date: today, memo: 'Seed entry', ref: '', source: 'office', lines: [{ code: '1000', dr: 0, cr: 0 }], total: 0 }], expenses: [] },
    store: { funds: 1000, owned: [] },
    payroll: { employees: [], runs: [], employer: { name: 'Tiger Striped Roofing' } },
  };
};

const browser = await firefox.launch();
const openAs = async (who) => {
  const cookie = cookieFor(who === 'crew' ? 'crew@partner.test' : who === 'solo' ? 'solo@partner.test' : 'owner');
  const state = seedBrowserState(who);
  const tourRole = who === 'owner' ? 'admin' : 'contractor';
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [
      { name: 'tsf-viking-demo-v1', value: JSON.stringify(state) },
      { name: 'tsf-install-dismissed-at', value: String(Date.now()) },
      { name: `ts-tour-seen-${tourRole}`, value: '1' },
    ] }] },
  });
  await ctx.addCookies([{ ...cookie, url: BASE }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return { ctx, page, errors };
};
const settle = async (page, ms = 900) => { await page.waitForTimeout(ms); };

/* ---------- Partner book: crew plan ---------- */
const crew = await openAs('crew');
await crew.page.goto(`${BASE}/#/books`, { waitUntil: 'domcontentloaded' });
await crew.page.waitForSelector('#app .shell', { timeout: 20000 });
await crew.page.waitForFunction(() => /Income statement/i.test(document.body.innerText) && /Crew Roofing/i.test(document.body.innerText), null, { timeout: 20000 });
await settle(crew.page);
const booksInfo = await crew.page.evaluate(() => ({
  h1: document.querySelector('.page-head h1')?.textContent?.trim(),
  hasIs: /Income statement/i.test(document.body.innerText),
  hasBs: /Balance sheet/i.test(document.body.innerText),
  hasTb: /Trial balance/i.test(document.body.innerText),
  form: !!document.getElementById('books-entry-form'),
  debitOptions: document.querySelectorAll('#bk-debit option').length,
  creditOptions: document.querySelectorAll('#bk-credit option').length,
  cash: /Cash/.test(document.body.innerText),
  notice: /Opening your book/i.test(document.body.innerText)
}));
check('browser: partner book loads for a Crew partner', booksInfo.h1 === 'Books' && booksInfo.hasIs && booksInfo.hasBs && booksInfo.hasTb && booksInfo.form && booksInfo.debitOptions === 15 && booksInfo.creditOptions === 15 && !booksInfo.notice, JSON.stringify(booksInfo));

await crew.page.fill('#bk-date', today);
await crew.page.selectOption('#bk-debit', '1000');
await crew.page.selectOption('#bk-credit', '4000');
await crew.page.fill('#bk-amount', '250');
await crew.page.fill('#bk-memo', 'Browser sale test');
await crew.page.locator('#books-entry-form button[type="submit"]').click();
await crew.page.waitForFunction(() => /JE-000001/.test(document.body.innerText) && /Browser sale test/.test(document.body.innerText), null, { timeout: 15000 });
await settle(crew.page);
const posted = await crew.page.evaluate(() => {
  const txt = document.body.innerText;
  return {
    posted: /Entry JE-000001 posted/i.test(txt),
    cash: /\$250\.00/.test(txt),
    revenue: /total sales so far/i.test(txt),
    trial: /1000 · Cash/i.test(txt) && /4000 · Sales revenue/i.test(txt),
    journalRow: /Browser sale test/.test(txt),
    balanced: /Total debits \$250\.00 = Total credits \$250\.00/i.test(txt),
    hist: document.querySelector('#books-accounts')?.innerText || ''
  };
});
check('browser: manual journal entry posts and updates statements', posted.posted && posted.cash && posted.trial && posted.journalRow && posted.balanced && /2 of 15 accounts with activity/i.test(posted.hist), JSON.stringify(posted));
await crew.page.screenshot({ path: 'tmp/partner-books-browser.png', fullPage: true });

/* Report date filter in the browser. */
await crew.page.fill('#bk-pnl-from', today);
await crew.page.fill('#bk-pnl-to', today);
await crew.page.locator('#books-report-form button[type="submit"]').click();
await crew.page.waitForFunction((d) => document.body.innerText.toLowerCase().includes(`profit and loss · ${d} to ${d}`.toLowerCase()), today, { timeout: 15000 });
await settle(crew.page);
const filtered = await crew.page.evaluate((d) => ({
  range: document.body.innerText.toLowerCase().includes(`profit and loss · ${d} to ${d}`.toLowerCase()),
  revenue: /\$250\.00/.test(document.getElementById('books-is-table')?.innerText || ''),
  noErr: !/report date/i.test(document.querySelector('.note.warn')?.textContent || '')
}), today);
check('browser: report date filter applies without an error', filtered.range && filtered.revenue && filtered.noErr, JSON.stringify(filtered));
let csvName = '';
try {
  const [download] = await Promise.all([
    crew.page.waitForEvent('download', { timeout: 8000 }),
    crew.page.locator('[data-action="books-download"]').click()
  ]);
  csvName = download.suggestedFilename();
} catch (err) { csvName = ''; }
check('browser: Download CSV starts a partner-books CSV download', /^partner-books-crew-roofing-\d{4}-\d{2}-\d{2}\.csv$/.test(csvName), csvName);

/* ---------- Solo partner sees the plan message ---------- */
const solo = await openAs('solo');
await solo.page.goto(`${BASE}/#/books`, { waitUntil: 'domcontentloaded' });
await solo.page.waitForSelector('#app .shell', { timeout: 20000 });
await solo.page.waitForFunction(() => /Books need Crew or Multi-crew/i.test(document.body.innerText) || /Partner books are locked/i.test(document.body.innerText), null, { timeout: 20000 });
const soloInfo = await solo.page.evaluate(() => ({
  need: /Books need Crew or Multi-crew/i.test(document.body.innerText),
  plan: /Your plan is Solo/i.test(document.body.innerText),
  noForm: !document.getElementById('books-entry-form')
}));
check('browser: Solo partner sees the Crew or Multi-crew message and no entry form', soloInfo.need && soloInfo.plan && soloInfo.noForm, JSON.stringify(soloInfo));
await solo.ctx.close();

/* ---------- Material Buy Back: partner request ---------- */
await crew.page.goto(`${BASE}/#/material-buyback`, { waitUntil: 'domcontentloaded' });
await crew.page.waitForFunction(() => /Sell leftover roofing materials back/i.test(document.body.innerText) && !!document.querySelector('form[data-action="mbb-submit"]'), null, { timeout: 20000 });
await settle(crew.page);
const formInfo = await crew.page.evaluate(() => ({
  h1: document.querySelector('.page-head h1')?.textContent?.trim(),
  rows: document.querySelectorAll('form[data-action="mbb-submit"] [data-mbb-pick]').length,
  shingleBrand: document.querySelector('[data-mbb-brand="shingle"]')?.value,
  shingleColours: [...document.querySelectorAll('[data-mbb-colour="shingle"] option')].map((o) => o.value),
  ice: !!document.querySelector('[data-mbb-pick="iceWater"]'),
  under: !!document.querySelector('[data-mbb-pick="underlayment"]'),
  termsVersion: /MBB-2026-12-31-v2/i.test(document.body.innerText),
  termsSections: /Read the full terms and conditions \((\d+) sections\)/i.exec(document.body.innerText)?.[1] || '0',
  locations: document.querySelectorAll('[data-mbb-location] option').length
}));
check('browser: buy-back form lists all work-order roofing materials with brands and colours', formInfo.h1 === 'Material Buy Back' && formInfo.rows >= 17 && formInfo.shingleBrand === 'IKO' && formInfo.shingleColours.includes('Charcoal Grey') && formInfo.ice && formInfo.under && formInfo.locations >= 2, JSON.stringify(formInfo));
check('browser: buy-back terms card shows version and sections', formInfo.termsVersion && Number(formInfo.termsSections) >= 9, `sections=${formInfo.termsSections}`);

await crew.page.check('[data-mbb-pick="shingle"]');
await crew.page.fill('[data-mbb-qty="shingle"]', '3');
await crew.page.check('[data-mbb-pick="iceWater"]');
await crew.page.selectOption('[data-mbb-brand="iceWater"]', 'Grace');
await crew.page.fill('[data-mbb-qty="iceWater"]', '1');
await crew.page.check('[data-mbb-pick="underlayment"]');
await crew.page.selectOption('[data-mbb-brand="underlayment"]', 'Titanium');
await crew.page.fill('[data-mbb-qty="underlayment"]', '2');
await crew.page.selectOption('[data-mbb-location]', 'calgary-yard');
await crew.page.fill('[data-mbb-signature]', 'Crew Partner');
await crew.page.check('[data-mbb-selfdrive]');
await crew.page.check('[data-mbb-terms]');
await crew.page.setInputFiles('[data-mbb-photos]', { name: 'condition.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg==', 'base64') });
await crew.page.waitForTimeout(400);
await crew.page.fill('[data-mbb-box-length]', '8');
await crew.page.fill('[data-mbb-load-length]', '4');
await crew.page.fill('[data-mbb-width-m]', '2');
await crew.page.fill('[data-mbb-overhang-m]', '0');
await crew.page.fill('[data-mbb-capacity]', '1580');
await crew.page.check('[data-mbb-fits]');
await crew.page.check('[data-mbb-legal]');
await crew.page.check('[data-mbb-secured]');
await crew.page.locator('form[data-action="mbb-submit"] button[type="submit"]').click();
await crew.page.waitForTimeout(1800); await crew.page.waitForFunction(() => /Request MBB-0001 (saved|sent)/i.test(document.body.innerText), null, { timeout: 15000 });
await settle(crew.page);
const partnerReq = await crew.page.evaluate(() => {
  const txt = document.body.innerText;
  return {
    saved: /Request MBB-0001 (saved|sent)/i.test(txt),
    request: /MBB-0001/.test(document.getElementById('mbb-my-requests')?.innerText || ''),
    awaiting: /Waiting for Tiger Striped review/i.test(txt),
    payout: /\$259\.61/.test(txt),
    yard: /Tiger Striped Calgary yard/i.test(txt),
    termsSig: /Crew Partner/.test(txt),
    noFilingsYet: /0 filed/i.test(txt)
  };
});
check('browser: partner sends a buy-back request from the portal', partnerReq.saved && partnerReq.request && partnerReq.awaiting && partnerReq.payout && partnerReq.yard && partnerReq.noFilingsYet, JSON.stringify(partnerReq));
await crew.page.screenshot({ path: 'tmp/material-buyback-partner.png', fullPage: true });

/* ---------- Material Buy Back: office confirms drop-off ---------- */
const owner = await openAs('owner');
await owner.page.goto(`${BASE}/#/material-buyback`, { waitUntil: 'domcontentloaded' });
await owner.page.waitForFunction(() => /Material Buy Back desk/i.test(document.body.innerText) && /MBB-0001/.test(document.body.innerText), null, { timeout: 20000 });
await settle(owner.page);
const officeBefore = await owner.page.evaluate(() => ({
  desk: /Material Buy Back desk/i.test(document.body.innerText),
  pending: /Drop-offs and payouts/i.test(document.body.innerText),
  confirm: !!document.querySelector('[data-action="mbb-review"][data-id="MBB-0001"][data-decision="accept"]'),
  emptyStock: /No stock yet/i.test(document.body.innerText),
  noFilings: /No filings yet/i.test(document.body.innerText),
  terms: /MBB-2026-12-31-v2/i.test(document.body.innerText)
}));
check('browser: office sees the open request with empty stock and filing registers', officeBefore.desk && officeBefore.pending && officeBefore.confirm && officeBefore.emptyStock && officeBefore.noFilings && officeBefore.terms, JSON.stringify(officeBefore));
await owner.page.locator('[data-action="mbb-review"][data-id="MBB-0001"][data-decision="accept"]').first().click();
await owner.page.waitForFunction(() => /Accepted · ready for delivery/i.test(document.body.innerText), null, { timeout: 20000 });
await settle(owner.page);
await owner.page.locator('[data-action="mbb-dropoff"][data-id="MBB-0001"]').first().click();
await owner.page.waitForFunction(() => /Drop-off confirmed and paid/i.test(document.body.innerText) && /FIL-MBB-0001/.test(document.body.innerText), null, { timeout: 20000 });
await settle(owner.page);
const officeAfter = await owner.page.evaluate(() => {
  const stock = document.getElementById('mbb-stock-table')?.innerText || '';
  const filings = document.getElementById('mbb-filings')?.innerText || '';
  const txt = document.body.innerText;
  return {
    paidNotice: /Drop-off confirmed and paid/i.test(txt),
    statusPaid: /Paid via Stripe/i.test(txt),
    transfer: /tr_browser_0001/.test(txt),
    stockTable: /IKO/.test(stock) && /Charcoal Grey/i.test(stock) && /Grace/i.test(stock) && /Titanium/i.test(stock),
    stockQty: /\b3\b/.test(stock) && /bundle/i.test(stock),
    buybackValue: /\$247\.25/.test(txt),
    stockValue: /\$247\.25/.test(stock),
    filing: /FIL-MBB-0001/.test(filings) && /BuyBack\/WO-1\/MBB-0001/i.test(filings),
    books: /Tiger JE-\d{4}/.test(txt) && /Partner JE-\d{6}/.test(txt),
    movements: /In · buy-back/i.test(document.getElementById('mbb-movements')?.innerText || '')
  };
});
check('browser: office confirms drop-off, Stripe pays, stock and filing are recorded', officeAfter.paidNotice && officeAfter.statusPaid && officeAfter.transfer && officeAfter.stockTable && officeAfter.stockQty && officeAfter.buybackValue && officeAfter.stockValue && officeAfter.filing && officeAfter.books && officeAfter.movements, JSON.stringify(officeAfter));
await owner.page.screenshot({ path: 'tmp/material-buyback-office.png', fullPage: true });

/* ---------- Partner book shows the buy-back transaction ---------- */
await crew.page.goto(`${BASE}/#/books`, { waitUntil: 'domcontentloaded' });
await crew.page.waitForFunction(() => /Income statement/i.test(document.body.innerText) && /Crew Roofing/i.test(document.body.innerText), null, { timeout: 20000 });
await crew.page.locator('[data-action="books-refresh"]').first().click();
await crew.page.waitForFunction(() => /Material buy-back MBB-0001/i.test(document.body.innerText), null, { timeout: 20000 });
await settle(crew.page);
const afterBuy = await crew.page.evaluate(() => {
  const txt = document.body.innerText;
  const recent = document.body.innerText;
  return {
    entry: /Material buy-back MBB-0001/i.test(recent),
    memo: /Charcoal Grey/i.test(recent),
    revenue: /\$497\.25/.test(txt),
    cash: /\$509\.61/.test(txt),
    gst: /GST collected \$12\.36/i.test(txt),
    count: /2 journal entries/i.test(txt),
    balanced: /Total debits \$509\.61 = Total credits \$509\.61/.test(txt) || /Debits \$509\.61 = Credits \$509\.61/.test(txt)
  };
});
check('browser: partner book picks up the buy-back sale and cash from Stripe', afterBuy.entry && afterBuy.memo && afterBuy.revenue && afterBuy.cash && afterBuy.gst && afterBuy.count && afterBuy.balanced, JSON.stringify(afterBuy));
await crew.page.screenshot({ path: 'tmp/partner-books-after-buyback.png', fullPage: true });

/* Office accounting screen shows the buy-back journal entry. */
await owner.page.goto(`${BASE}/#/accounting`, { waitUntil: 'domcontentloaded' });
await owner.page.waitForSelector('#app .shell', { timeout: 20000 });
await settle(owner.page, 1800);
const acct = await owner.page.evaluate(async () => {
  const txt = document.body.innerText;
  const st = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
  const me = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json().catch(() => ({})));
  return { txt, role: st.role, hash: location.hash, closedAdmin: /closed to everyone but the administrator/i.test(txt), title: document.querySelector('.page-head h1')?.textContent?.trim() || '', stEmail: st.auth?.email, ownerEmail: st.ownerEmail, adminEpoch: st.adminEpoch, meRole: me.person?.role, meEmail: me.person?.email };
});
check('browser: Tiger Striped accounting screen opens after the buy-back', /Accounting/i.test(acct.txt) && !acct.closedAdmin && acct.title === 'Accounting & bookkeeping', JSON.stringify({ role: acct.role, hash: acct.hash, title: acct.title, closedAdmin: acct.closedAdmin, stEmail: acct.stEmail, ownerEmail: acct.ownerEmail, adminEpoch: acct.adminEpoch, meRole: acct.meRole, meEmail: acct.meEmail }));

const pageErrors = [...crew.errors, ...owner.errors, ...solo.errors].filter((e) => !/ResizeObserver|Script error/.test(e));
check('browser: no uncaught page errors on the partner book or buy-back screens', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

await browser.close();
stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
