// The owner dashboard's fees by month card takes its figures from the office.
//
//   node scripts/test-exact-fees.mjs
//
// The fee card and the fees by month table added up the invoices this device
// held, so a new phone that had read one month showed that month as the year and
// nothing said so. The office adds up the fees now. This check puts 1,500 invoices
// across 2026 in an office, signs in on a fresh browser, and reads the fee card
// while the device holds the first 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3490;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-fees-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactFees2026!';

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

/* 1,400 invoices across the current year. Each bills $500 with a $40
   procurement fee and a $10 office fee. The current month has 300 bills, 200
   paid; the other eleven months have 100 bills, 50 paid. The current month is
   the one the office card shows, so the check stays true across New Year. */
const now = new Date();
const YEAR = String(now.getFullYear());
const BIG = now.getMonth() + 1;
const BIG_KEY = `${YEAR}-${String(BIG).padStart(2, '0')}`;
const SMALL = BIG === 1 ? 2 : 1;
const SMALL_KEY = `${YEAR}-${String(SMALL).padStart(2, '0')}`;
const BIG_LABEL = new Date(`${BIG_KEY}-02T12:00:00`).toLocaleString('en-CA', { month: 'long' });
const BIG_SHORT = new Date(`${BIG_KEY}-02T12:00:00`).toLocaleString('en-CA', { month: 'short' });
const SMALL_SHORT = new Date(`${SMALL_KEY}-02T12:00:00`).toLocaleString('en-CA', { month: 'short' });
const invoices = [];
for (let month = 1; month <= 12; month += 1) {
  const key = `${YEAR}-${String(month).padStart(2, '0')}`;
  const count = month === BIG ? 300 : 100;
  for (let at = 0; at < count; at += 1) {
    const paid = month === BIG ? at < 200 : at < 50;
    invoices.push({
      id: `INV-${key.replace('-', '')}-${String(at + 1).padStart(3, '0')}`,
      customer: `Customer ${(at % 40) + 1}`,
      amount: 500,
      procurement: 40,
      officeFee: 10,
      total: 525,
      status: paid ? 'paid' : 'open',
      amountPaid: paid ? 525 : 0,
      issued: `${key}-05`,
      ...(paid ? { paidAt: `${key}-20` } : {}),
      due: `${key}-28`,
    });
  }
}

const trueYearRaised = 11 * 5000 + 15000;
const trueCollected = 8000;
const trueBilled = 12000;
const trueToCollect = 4000;
const trueYearCollected = 30000;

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
      customers: Array.from({ length: 40 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com` })),
      invoices,
      roofing: { workOrders: [], contractors: [], estimates: [], quotes: [], outsidePartners: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own figures cover every invoice in the year. */
const lean = await (await api('/state?lean=1')).json();
const fees = lean.sums && lean.sums.fees;
assert.ok(fees, 'the office answered no fee figures with the first page');
assert.equal(fees.month, BIG_KEY, `the office says this month is ${fees.month}, not ${BIG_KEY}`);
const big = (fees.months && fees.months[BIG_KEY]) || {};
assert.equal(big.procurement, trueBilled, `the office bills $${big.procurement} of procurement fee in ${BIG_LABEL}, not $${trueBilled}`);
assert.equal(big.office, 3000, `the office bills $${big.office} of office fee in ${BIG_LABEL}, not $3000`);
assert.equal(big.total, 15000, `the office bills $${big.total} of fees in ${BIG_LABEL}, not $15000`);
assert.equal(big.jobs, 300, `the office counts ${big.jobs} billed jobs in ${BIG_LABEL}, not 300`);
assert.equal(big.unpaid, trueToCollect, `the office owes $${big.unpaid} of fee in ${BIG_LABEL}, not $${trueToCollect}`);
assert.equal(big.collected, trueCollected, `the office collected $${big.collected} of fee in ${BIG_LABEL}, not $${trueCollected}`);
const small = (fees.months && fees.months[SMALL_KEY]) || {};
assert.equal(small.total, 5000, `the office bills $${small.total} of fees in ${SMALL_KEY}, not $5000`);
assert.equal(small.collected, 2000, `the office collected $${small.collected} of fee in ${SMALL_KEY}, not $2000`);
console.log(`the office bills $${trueYearRaised.toLocaleString('en-CA')} of fees across ${YEAR}, $${trueBilled.toLocaleString('en-CA')} of it in ${BIG_LABEL}, with $${trueCollected.toLocaleString('en-CA')} collected and $${trueToCollect.toLocaleString('en-CA')} still owed that month`);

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

  const dash = await screen('#/owner-dashboard', /Procurement fees/i);
  const near = dash.slice(Math.max(0, dash.toLowerCase().indexOf('procurement fees') - 20), dash.toLowerCase().indexOf('procurement fees') + 260);
  assert.match(dash, new RegExp(`Procurement fees \\u00B7 ${BIG_LABEL}\\s*\\$${trueCollected.toLocaleString('en-CA')}(\\.00)?`, 'i'), `the fee card does not show $${trueCollected} collected in ${BIG_LABEL}: ${JSON.stringify(near)}`);
  assert.match(dash, new RegExp(`\\$${trueBilled.toLocaleString('en-CA')}\\.00 billed on 300 jobs`, 'i'), 'the fee card does not show $12,000 billed on 300 jobs');
  assert.match(dash, new RegExp(`\\$${trueToCollect.toLocaleString('en-CA')}\\.00 still to collect`, 'i'), 'the fee card does not show $4,000 to collect');
  assert.match(dash, new RegExp(`\\$${trueYearCollected.toLocaleString('en-CA')}\\.00 collected this year`, 'i'), 'the fee card does not show $30,000 collected this year');
  assert.match(dash, new RegExp(`\\$${trueYearRaised.toLocaleString('en-CA')}\\.00 raised this year`, 'i'), 'the fees by month table does not show $70,000 raised this year');
  assert.match(dash, new RegExp(`${BIG_SHORT}\\s*300\\s*\\$12,000\\.00\\s*\\$3,000\\.00\\s*\\$15,000\\.00`, 'i'), `the ${BIG_SHORT} row of the fee table is not the office's: ${JSON.stringify(dash.slice(Math.max(0, dash.toLowerCase().indexOf('fees by month')), dash.toLowerCase().indexOf('fees by month') + 900))}`);
  assert.match(dash, new RegExp(`${SMALL_SHORT}\\s*100\\s*\\$4,000\\.00\\s*\\$1,000\\.00\\s*\\$5,000\\.00`, 'i'), `the ${SMALL_SHORT} row of the fee table is not the office's: ${JSON.stringify(dash.slice(Math.max(0, dash.toLowerCase().indexOf('fees by month')), dash.toLowerCase().indexOf('fees by month') + 900))}`);
  console.log(`the dashboard shows $${trueCollected.toLocaleString('en-CA')} collected in ${BIG_LABEL}, $${trueYearRaised.toLocaleString('en-CA')} raised across ${YEAR} and both the ${BIG_SHORT} and ${SMALL_SHORT} rows`);

  assert.ok(held.size > 0 && held.size < 1500, `the device holds ${held.size} of 1500 invoices, which is not a page`);
  console.log(`the fee card read ${held.size} of 1500 invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact fees passed: the fees by month card takes its figures from the office');
