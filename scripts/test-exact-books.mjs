// The revenue, the net income and the gross margin come from the office.
//
//   node scripts/test-exact-books.mjs
//
// The accounting portal, the profit and loss tab and Owner's morning added up
// the invoices and jobs this device held, so a new phone showed a fraction of
// the revenue, the net income and the gross margin, and nothing said so. The
// office adds up the books it holds now. This check puts 1,200 invoices with
// 1,200 jobs in an office, signs in on a fresh browser, and reads the screens
// while the device holds 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3486;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-books-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactBooks2026!';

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

/* Every invoice bills $10,000 of roofing on a job whose materials cost $3,000
   from takeoff quantities that already include waste, and whose crew is paid
   $4,000. The ledger posts those figures, so the office books must add up to
   the same money: revenue $10,000, materials $3,000, crew labour $4,000 and
   the 8% commission, $800. */
const today = new Date().toISOString().slice(0, 10);
const month = today.slice(0, 7);
const COUNT = 1200;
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
    auction: { winnerId: '', bids: [] },
  });
  const paid = at % 4 === 0;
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

const TRUE_REVENUE = COUNT * 10000;
const TRUE_MATERIALS = COUNT * 3000;
const TRUE_LABOUR = COUNT * 4000;
const TRUE_COMMISSION = COUNT * 800;
const TRUE_GROSS = TRUE_REVENUE - TRUE_MATERIALS - TRUE_LABOUR;
const TRUE_NET = TRUE_GROSS - TRUE_COMMISSION;
const TRUE_SALARY = Math.round(TRUE_NET * 0.025 * 100) / 100;
const TRUE_NET_AFTER_SALARY = TRUE_NET - TRUE_SALARY;
const TRUE_GROSS_PCT = "30.0%";
const TRUE_NET_PCT = "22.0%";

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
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own books cover the whole office. */
const lean = await (await api('/state?lean=1')).json();
const books = lean.sums && lean.sums.books;
assert.ok(books && books.total, 'the office answered no books with the first page');
assert.equal(books.total.revenue, TRUE_REVENUE, `the office adds up ${books.total.revenue} revenue, not ${TRUE_REVENUE}`);
assert.equal(books.total.materials, TRUE_MATERIALS, `the office adds up ${books.total.materials} of materials, not ${TRUE_MATERIALS}`);
assert.equal(books.total.labour, TRUE_LABOUR, `the office adds up ${books.total.labour} of crew labour, not ${TRUE_LABOUR}`);
assert.equal(books.total.commission, TRUE_COMMISSION, `the office adds up ${books.total.commission} of commission, not ${TRUE_COMMISSION}`);
assert.ok(books.months && books.months[month], `the office answered no books for ${month}`);
assert.equal(books.months[month].revenue, TRUE_REVENUE, `the office adds up ${books.months[month].revenue} revenue this month, not ${TRUE_REVENUE}`);
console.log(`the office adds up $${TRUE_REVENUE.toLocaleString('en-CA')} revenue, $${TRUE_MATERIALS.toLocaleString('en-CA')} materials, $${TRUE_LABOUR.toLocaleString('en-CA')} crew labour and $${TRUE_COMMISSION.toLocaleString('en-CA')} commission`);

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
  /* Each screen is opened by a full load of its own address: the office is busy
     after a heavy screen, and a full load removes any race with its own routing. */
  const screen = async (hash, want) => {
    await page.goto(`${LOCAL}${hash}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await sleep(2_000);
    let text = '';
    for (let waited = 0; waited < 60_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (want.test(text)) break;
      const there = await page.evaluate((next) => location.hash === next, hash).catch(() => false);
      if (!there) await page.evaluate((next) => { location.hash = next; }, hash).catch(() => null);
      await sleep(1_000);
    }
    return text;
  };
  const need = (text, pattern, what) => assert.match(text, pattern, `the screen does not show ${what}: ${JSON.stringify(text.slice(0, 700))}`);

  /* The accounting portal shows the whole office's revenue, gross margin and net. */
  const portal = await screen('#/accounting-portal', /The books right now/i);
  need(portal, new RegExp(`Revenue\\s*${money2(TRUE_REVENUE)}\\s*${TRUE_GROSS_PCT} gross margin`, 'i'), `$${fmt(TRUE_REVENUE)} revenue at ${TRUE_GROSS_PCT} gross margin`);
  need(portal, new RegExp(`Net income\\s*${money2(TRUE_NET)}\\s*${TRUE_NET_PCT} after commission and office`, 'i'), `$${fmt(TRUE_NET)} net income at ${TRUE_NET_PCT}`);
  console.log(`the accounting portal shows $${fmt(TRUE_REVENUE)} revenue, ${TRUE_GROSS_PCT} gross margin and $${fmt(TRUE_NET)} net income`);

  /* Owner's morning shows the month from the office, and the net after the
     owner's salary. */
  const morning = await screen('#/morning', /Revenue this month/i);
  need(morning, new RegExp(`Revenue this month\\s*${money2(TRUE_REVENUE)}`, 'i'), `$${fmt(TRUE_REVENUE)} revenue this month`);
  need(morning, new RegExp(`Net this month\\s*${money2(TRUE_NET_AFTER_SALARY)}`, 'i'), `$${fmt(TRUE_NET_AFTER_SALARY)} net this month`);
  console.log(`Owner's morning shows $${fmt(TRUE_REVENUE)} revenue this month and $${fmt(TRUE_NET_AFTER_SALARY)} net`);

  /* The profit and loss tab carries the same figures. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const tab = page.locator('[data-action="acct-tab"][data-id="pl"]');
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  let booksText = '';
  let onTab = false;
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    /* The tab button also says Profit & loss, so the card's own heading is what
       says the tab has opened. */
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('#app .card-head h3')).map((x) => x.innerText.trim()).join(' | '));
    if (/Profit & loss/i.test(heads)) {
      onTab = true;
      break;
    }
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(onTab, 'the profit and loss tab did not open');
  booksText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
  need(booksText, new RegExp(`Revenue\\s*${money2(TRUE_REVENUE)}\\s*billed work`, 'i'), `$${fmt(TRUE_REVENUE)} revenue on the profit and loss`);
  need(booksText, new RegExp(`Gross profit\\s*${money2(TRUE_GROSS)}\\s*${TRUE_GROSS_PCT}`, 'i'), `$${fmt(TRUE_GROSS)} gross profit at ${TRUE_GROSS_PCT}`);
  need(booksText, new RegExp(`Net income\\s*${money2(TRUE_NET)}\\s*${TRUE_NET_PCT}`, 'i'), `$${fmt(TRUE_NET)} net income on the profit and loss`);
  assert.ok(booksText.includes('added up by the office over every invoice, job and pay run'), `the profit and loss does not say the figures are the office's: ${JSON.stringify(booksText.slice(0, 700))}`);
  console.log(`the profit and loss shows $${fmt(TRUE_GROSS)} gross profit and $${fmt(TRUE_NET)} net income`);

  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`every figure read from ${held.size} of ${COUNT} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact books passed: the revenue, net income and gross margin come from the office');
