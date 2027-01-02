// The thirteen-week cash forecast is worked out on the office from every
// invoice, job, bill, loan and GST period it holds, and no week of it depends on
// this device.
//
//   node scripts/test-exact-cash-forecast.mjs
//
// The forecast used to be built on each phone when the accounting screen opened,
// from the page of invoices and jobs that phone had read. A new phone that had
// read 100 of 300 invoices showed a page of the next thirteen weeks.
// This check puts 300 invoices and jobs, a supplier bill, a crew payout and a
// sales commission in an office, signs in on a fresh browser, and reads the
// forecast while the device holds one page of invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3494;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-cash-forecast-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactForecast2026!';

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

/* The office's own week: thirteen weeks from the Monday of this one. */
const DAY = 864e5;
const today = new Date().toISOString().slice(0, 10);
const start = new Date(`${today}T12:00:00.000Z`);
const monday = new Date(start.getTime() - ((start.getUTCDay() + 6) % 7) * DAY);
const iso = (at) => new Date(at).toISOString().slice(0, 10);
const plus = (day, days) => iso(new Date(`${day}T12:00:00.000Z`).getTime() + days * DAY);
const WEEKS = Array.from({ length: 13 }, (unused, i) => ({
  start: iso(monday.getTime() + i * 7 * DAY),
  end: iso(monday.getTime() + (i * 7 + 6) * DAY),
}));

/* Every invoice bills $10,000 before GST on a job whose materials cost $3,000
   from takeoff quantities that already include waste, so the tax is $500 an
   invoice and the credit is $150 a job. Every crew contract is $3,600 cash with $400 kept back. A third of the
   bills fall due in this week, a third in two weeks and a third in four, and
   every holdback releases 60 days after the job finished, which is this week. */
const COUNT = 300;
const jobs = [];
const invoices = [];
for (let at = 1; at <= COUNT; at += 1) {
  const id = `WO-${String(at).padStart(4, '0')}`;
  jobs.push({
    id,
    customer: `Customer ${(at % 60) + 1}`,
    address: `${100 + at} Forecast Street`,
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
    completedAt: plus(WEEKS[0].start, -60),
    auction: { winnerId: '', bids: [] },
  });
  invoices.push({
    id: `INV-${String(at).padStart(4, '0')}`,
    customer: `Customer ${(at % 60) + 1}`,
    woId: id,
    amount: 10000,
    status: 'open',
    amountPaid: 0,
    issued: today,
    due: [WEEKS[0].start, WEEKS[2].start, WEEKS[4].start][at % 3],
  });
}

const OPENING = 2000000;
const RECEIPTS = COUNT * 9500;
const HELD = COUNT * 1000;
const MATERIALS = COUNT * 3150; // $3,000 of materials plus 5% GST paid to the supplier
/* The crew contract is $4,000 a job: $3,600 in cash and $400 kept back. No job
   has paid its crew yet, so the whole contract is still owed. */
const CREW = COUNT * 4000;
const COMMISSION = COUNT * 800;
const THIS_WEEK_IN = COUNT / 3 * 9500 + HELD;
const THIS_WEEK_OUT = MATERIALS + CREW + COMMISSION;
const LOW = OPENING + THIS_WEEK_IN - THIS_WEEK_OUT;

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
        weather: { Calgary: { icon: "\u2600\uFE0F", temp: 2, condition: 'Clear', city: 'Calgary', wind: 5, gust: 0, forecast: [] } },
      },
      store: { funds: OPENING, city: 'Calgary', owned: [], ledger: [] },
      accounting: {
        openedAt: '2026-01-01T00:00:00.000Z',
        journal: [],
        expenses: [],
        trips: [],
        supplierPayments: [],
        overhead: { bills: [], months: {}, salary: {}, cra: {}, gst: {} },
        loans: [],
      },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 300)}`);

/* The office works out the whole thirteen weeks, not a page of them. */
const lean = await (await api('/state?lean=1')).json();
const forecast = lean.sums && lean.sums.forecast;
assert.ok(forecast && Array.isArray(forecast.weeks) && forecast.weeks.length === 13, `the office answered no thirteen-week forecast with the first page: ${log.slice(-1500)}`);
const money2 = (value) => value.toLocaleString('en-CA');
const close = (got, want, what) => assert.equal(Math.round(Number(got) * 100) / 100, Math.round(want * 100) / 100, `the office adds up ${got} ${what}, not ${want}`);
close(forecast.opening, OPENING, 'of opening cash');
close(forecast.inflow, RECEIPTS + HELD, 'of money in');
close(forecast.weeks[0].inflow, THIS_WEEK_IN, 'of money in this week');
close(forecast.weeks[0].outflow, THIS_WEEK_OUT, 'of money out this week');
close(forecast.low.closing, LOW, 'of lowest closing cash');
assert.equal(forecast.weeks[0].items.filter((one) => one.label.startsWith('Invoice ')).length, COUNT / 3, 'the office does not place every invoice bill of the week');
assert.equal(forecast.weeks[0].items.filter((one) => one.label.startsWith('Holdback')).length, COUNT, 'the office does not release every holdback of the week');
console.log(`the office works out $${money2(RECEIPTS + HELD)} in and $${money2(MATERIALS + CREW + COMMISSION)} out this week over ${COUNT} bills`);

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

  /* The forecast is a tab of the accounting book. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const tab = page.locator('[data-action="acct-tab"][data-id="cashflow"]').first();
  await tab.waitFor({ timeout: 60_000 });
  let onTab = false;
  let sheetText = '';
  for (let waited = 0; waited < 60_000; waited += 1_000) {
    sheetText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Thirteen-week rolling forecast/i.test(sheetText)) {
      onTab = true;
      break;
    }
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(onTab, `the forecast tab did not open: ${JSON.stringify(sheetText.slice(0, 600))}`);

  const money3 = (value) => `\\$${money2(value)}(?:\\.00)?`;
  const need = (pattern, what) => assert.match(sheetText, pattern, `the forecast does not show ${what}: ${JSON.stringify(sheetText.slice(0, 1200))}`);
  const lowRe = new RegExp(`Lowest balance\\s*${money3(LOW)}`, 'i');
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    sheetText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (lowRe.test(sheetText) && sheetText.includes('The office works out this forecast from every invoice, bill, loan and GST period it holds')) break;
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  need(new RegExp(`Cash today\\s*${money3(OPENING)}`, 'i'), `$${money2(OPENING)} of cash today`);
  need(new RegExp(`Lowest balance\\s*${money3(LOW)}`, 'i'), `$${money2(LOW)} as the lowest balance`);
  need(new RegExp(`Customers\\s*${money3(RECEIPTS + HELD)} in`, 'i'), `$${money2(RECEIPTS + HELD)} in from customers`);
  need(new RegExp(`Suppliers\\s*${money3(MATERIALS)} out`, 'i'), `$${money2(MATERIALS)} out to suppliers`);
  need(new RegExp(`Contractors\\s*${money3(CREW)} out`, 'i'), `$${money2(CREW)} out to crews`);
  need(new RegExp(`Sales desk\\s*${money3(COMMISSION)} out`, 'i'), `$${money2(COMMISSION)} out to the sales desk`);
  assert.ok(sheetText.includes('The office works out this forecast from every invoice, bill, loan and GST period it holds'), `the forecast does not say the office works it out: ${JSON.stringify(sheetText.slice(0, 900))}`);
  console.log(`the forecast shows $${money2(OPENING)} today, $${money2(THIS_WEEK_IN)} in and $${money2(THIS_WEEK_OUT)} out this week, lowest $${money2(LOW)}`);

  assert.ok(held.size > 0 && held.size < COUNT, `the device holds ${held.size} invoices, which is not a page of ${COUNT}`);
  console.log(`every week read from ${held.size} of ${COUNT} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact cash forecast passed: every week of the forecast comes from the office');
