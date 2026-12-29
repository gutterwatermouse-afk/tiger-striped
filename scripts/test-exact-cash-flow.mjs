// The customer receipts and the crew payouts in the cash flow come from the
// office.
//
//   node scripts/test-exact-cash-flow.mjs
//
// The cash flow workpaper (W5) added up the journal entries on this device, so a
// new phone that had read 100 of 1,200 invoices showed one twelfth of the money
// that came in and went out, and nothing on the sheet said so. The office adds
// up what every customer paid and what every crew was paid. This check puts
// 1,200 invoices with 1,200 paid jobs in an office, signs in on a fresh browser,
// and reads the workpaper while the device holds 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3488;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-cash-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactCash2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

/* Every invoice bills $10,000 before GST, so a paid one brings $10,500 through
   the bank. One invoice in four is paid. Every job pays its crew $4,000 with a
   $400 holdback, so $3,600 leaves the bank on the payout day. */
const today = new Date().toISOString().slice(0, 10);
const month = today.slice(0, 7);
const COUNT = 1200;
const PAID_EVERY = 4;
const FUNDS = 250000;
const jobs = [];
const invoices = [];
for (let at = 1; at <= COUNT; at += 1) {
  const id = `WO-${String(at).padStart(4, '0')}`;
  jobs.push({
    id,
    customer: `Customer ${(at % 60) + 1}`,
    address: `${100 + at} Test Street`,
    city: 'Calgary',
    status: 'completed',
    trade: 'roofing',
    estimate: 9000,
    bundles: 30,
    areaSqft: 900,
    matQty: { shingles: 30 },
    matCost: { shingles: 100 },
    contractorPaidAmount: 4000,
    contractorPaidCash: 3600,
    contractorHoldback: 400,
    contractorPaidAt: today,
    auction: { winnerId: '', bids: [] },
  });
  const paid = at % PAID_EVERY === 0;
  invoices.push({
    id: `INV-${String(at).padStart(4, '0')}`,
    customer: `Customer ${(at % 60) + 1}`,
    woId: id,
    amount: 10000,
    status: paid ? 'paid' : 'open',
    amountPaid: paid ? 10500 : 0,
    issued: today,
    due: today,
    paidAt: paid ? today : '',
  });
}

const PAID_COUNT = Math.floor(COUNT / PAID_EVERY);
const TRUE_RECEIPTS = PAID_COUNT * 10500;
const TRUE_PAYOUTS = COUNT * 3600;

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}: ${log.slice(-200)}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const before = await (await api('/state')).json();
const seeded = await api('/state', {
  method: 'PUT',
  body: JSON.stringify({
    data: {
      cleanSlate: true,
      resetEpoch: '2026-11-21-zero-4',
      customers: Array.from({ length: 60 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com` })),
      invoices,
      roofing: {
        workOrders: jobs,
        contractors: [],
        estimates: [],
        quoteRequests: [],
        disputes: [],
        safetySignoffs: [],
        salesStaff: [],
        documents: [],
        weatherCity: 'Calgary',
        weather: { Calgary: { icon: "\u2600\uFE0F", temp: 2, condition: "Clear", city: "Calgary", wind: 5, gust: 0, forecast: [] } },
      },
      store: { funds: FUNDS, city: 'Calgary', owned: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own cash covers the whole office. */
const lean = await (await api('/state?lean=1')).json();
const books = lean.sums && lean.sums.books;
assert.ok(books && books.total, 'the office answered no books with the first page');
assert.equal(books.total.cashIn, TRUE_RECEIPTS, `the office adds up ${books.total.cashIn} of customer receipts, not ${TRUE_RECEIPTS}`);
assert.equal(books.total.cashOut, TRUE_PAYOUTS, `the office adds up ${books.total.cashOut} of crew payouts, not ${TRUE_PAYOUTS}`);
assert.ok(books.months && books.months[month], `the office answered no cash for ${month}`);
assert.equal(books.months[month].cashIn, TRUE_RECEIPTS, `the office adds up ${books.months[month].cashIn} of receipts this month, not ${TRUE_RECEIPTS}`);
console.log(`the office adds up $${TRUE_RECEIPTS.toLocaleString('en-CA')} of customer receipts and $${TRUE_PAYOUTS.toLocaleString('en-CA')} of crew payouts`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const held = new Set();
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try {
      const data = JSON.parse(await res.text());
      const rows = (data && data.lists && data.lists.invoices && data.lists.invoices.rows) || [];
      for (const row of rows) if (row && row.id) held.add(row.id);
    } catch (err) {
      /* an answer without a body is not counted */
    }
  });

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
  assert.ok(await open(), 'the office did not open after signing in');
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 4000, { timeout: 60_000 }).catch(() => null);

  const fmt = (value) => value.toLocaleString('en-CA');
  const money2 = (value) => `\\$${fmt(value)}(?:\\.00)?`;
  const need = (text, pattern, what) => assert.match(text, pattern, `the sheet does not show ${what}: ${JSON.stringify(text.slice(0, 900))}`);

  /* The cash flow is a workpaper, opened from the sheets tab. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const tab = page.locator('[data-action="acct-tab"][data-id="sheets"]');
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  let onTab = false;
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('#app .card-head h3')).map((x) => x.innerText.trim()).join(' | '));
    if (/What is in the file/i.test(heads)) {
      onTab = true;
      break;
    }
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(onTab, 'the spreadsheets tab did not open');
  const paper = page.locator('[data-action="acct-sheet"][data-id="wp-cf"]');
  await paper.waitFor({ timeout: 30_000 });
  await paper.click();
  let sheetText = '';
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    sheetText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Cash flow/i.test(sheetText) && /Customer receipts/i.test(sheetText)) break;
    await paper.click().catch(() => null);
    await sleep(1_000);
  }
  need(sheetText, new RegExp(`Customer receipts\\s*${money2(TRUE_RECEIPTS)}`, 'i'), `$${fmt(TRUE_RECEIPTS)} of customer receipts`);
  need(sheetText, new RegExp(`Contractor payouts\\s*(?:\\(|[-\u2212])?${money2(TRUE_PAYOUTS)}\\)?`, 'i'), `$${fmt(TRUE_PAYOUTS)} of contractor payouts`);
  need(sheetText, new RegExp(`Closing cash\\s*${money2(FUNDS)}`, 'i'), `$${fmt(FUNDS)} of closing cash, the money in the bank`);
  assert.ok(sheetText.includes('added up by the office over every invoice and job it holds'), `the cash flow does not say the two lines are the office's: ${JSON.stringify(sheetText.slice(0, 900))}`);
  console.log(`the cash flow shows $${fmt(TRUE_RECEIPTS)} of receipts, $${fmt(TRUE_PAYOUTS)} of payouts and $${fmt(FUNDS)} of closing cash`);

  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`every figure read from ${held.size} of ${COUNT} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact cash flow passed: the customer receipts and crew payouts come from the office');
