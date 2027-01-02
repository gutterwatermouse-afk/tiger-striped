// The GST collected, the input tax credits and the amount owing come from the
// office.
//
//   node scripts/test-exact-gst.mjs
//
// The GST position, the GST & tax tab and the accounting portal worked out the
// tax from the entries on this device, so a new phone that had read 100 of 1,200
// invoices showed one twelfth of the tax and nothing on the screen said so. The
// office adds up the tax on every invoice and every job it holds. This check
// puts 1,200 invoices with 1,200 jobs in an office, signs in on a fresh browser,
// and reads the screens while the device holds 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3487;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-gst-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactGst2026!';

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

/* Every invoice bills $10,000 before GST on a job whose materials cost $3,000
   from takeoff quantities that already include waste, and whose crew is paid
   $4,000. The ledger charges 5% on the invoice and claims 5% on the material
   purchase, so the office must add up $500 of tax on each invoice and $150 of
   credits on each job. */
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

const TRUE_COLLECTED = COUNT * 500;
const TRUE_ITC = COUNT * 150;
const TRUE_NET = TRUE_COLLECTED - TRUE_ITC;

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

/* The office's own tax covers the whole office. */
const lean = await (await api('/state?lean=1')).json();
const books = lean.sums && lean.sums.books;
assert.ok(books && books.total, 'the office answered no books with the first page');
assert.equal(books.total.gstCollected, TRUE_COLLECTED, `the office adds up ${books.total.gstCollected} of GST collected, not ${TRUE_COLLECTED}`);
assert.equal(books.total.gstItc, TRUE_ITC, `the office adds up ${books.total.gstItc} of input tax credits, not ${TRUE_ITC}`);
assert.ok(books.months && books.months[month], `the office answered no books for ${month}`);
assert.equal(books.months[month].gstCollected, TRUE_COLLECTED, `the office adds up ${books.months[month].gstCollected} of GST this month, not ${TRUE_COLLECTED}`);
assert.equal(books.months[month].gstItc, TRUE_ITC, `the office adds up ${books.months[month].gstItc} of credits this month, not ${TRUE_ITC}`);
console.log(`the office adds up $${TRUE_COLLECTED.toLocaleString('en-CA')} of GST collected and $${TRUE_ITC.toLocaleString('en-CA')} of input tax credits`);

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
  const fullAfter = await (await api('/state')).json();
  const afterJobs = (((fullAfter.data || fullAfter.state || {}).roofing || {}).workOrders || []);
  const odd = afterJobs.filter((w) => Number((w.matQty || {}).shingles) !== 30 || Number((w.matCost || {}).shingles) !== 100);
  console.log('DEBUG JOBS', JSON.stringify({ count: afterJobs.length, odd: odd.length, sample: odd.slice(0, 3).map((w) => ({ id: w.id, qty: (w.matQty || {}).shingles, cost: (w.matCost || {}).shingles })), keys: Object.keys(fullAfter) }));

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

  /* The accounting portal shows the tax kept aside from the office. */
  const portal = await screen('#/accounting-portal', /The books right now|Bookkeeping got very easy/i);
  need(portal, new RegExp(`GST kept aside\\s*${money2(TRUE_NET)}`, 'i'), `$${fmt(TRUE_NET)} of GST kept aside`);
  console.log(`the accounting portal shows $${fmt(TRUE_NET)} of GST kept aside`);

  /* The GST position card shows the collected tax, the credits and the net. */
  const booksPage = await screen('#/accounting', /GST position/i);
  need(booksPage, new RegExp(`GST owing\\s*${money2(TRUE_NET)}`, 'i'), `$${fmt(TRUE_NET)} of GST owing on the books overview`);
  need(booksPage, new RegExp(`GST collected \\(5%\\)\\s*${money2(TRUE_COLLECTED)}`, 'i'), `$${fmt(TRUE_COLLECTED)} of GST collected`);
  need(booksPage, new RegExp(`Input tax credits\\s*${money2(TRUE_ITC)}`, 'i'), `$${fmt(TRUE_ITC)} of input tax credits`);
  need(booksPage, new RegExp(`Net remittance\\s*${money2(TRUE_NET)}`, 'i'), `$${fmt(TRUE_NET)} of net remittance`);
  assert.ok(booksPage.includes('5% of every invoice the office holds'), `the GST position does not say the figures are the office's: ${JSON.stringify(booksPage.slice(0, 700))}`);
  console.log(`the GST position shows $${fmt(TRUE_COLLECTED)} collected, $${fmt(TRUE_ITC)} of credits and $${fmt(TRUE_NET)} owing`);

  /* The GST & tax tab carries the same three figures. */
  await screen('#/accounting', new RegExp(`Input tax credits\\s*${money2(TRUE_ITC)}`, 'i'));
  const tab = page.locator('[data-action="acct-tab"][data-id="tax"]');
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  let onTab = false;
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('#app .card-head h3')).map((x) => x.innerText.trim()).join(' | '));
    if (/Procurement and office fees/i.test(heads)) {
      onTab = true;
      break;
    }
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(onTab, 'the GST and tax tab did not open');
  let taxText = '';
  const taxCollectedRe = new RegExp(`GST collected\\s*${money2(TRUE_COLLECTED)}`, 'i');
  const taxItcRe = new RegExp(`Input tax credits\\s*${money2(TRUE_ITC)}`, 'i');
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    taxText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (taxCollectedRe.test(taxText) && taxItcRe.test(taxText)) break;
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  need(taxText, taxCollectedRe, `$${fmt(TRUE_COLLECTED)} of GST collected on the tax tab`);
  need(taxText, taxItcRe, `$${fmt(TRUE_ITC)} of input tax credits on the tax tab`);
  need(taxText, new RegExp(`Net remittance\\s*${money2(TRUE_NET)}`, 'i'), `$${fmt(TRUE_NET)} of net remittance on the tax tab`);
  console.log(`the GST and tax tab shows $${fmt(TRUE_COLLECTED)} collected and $${fmt(TRUE_ITC)} of credits`);

  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`every figure read from ${held.size} of ${COUNT} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact GST passed: the GST collected, the credits and the amount owing come from the office');
