// The owner dashboard, accounting, insights and partner screens take their
// headline totals from the office.
//
//   node scripts/test-exact-dashboards.mjs
//
// Those screens added up the page of records this device held, so a new phone
// showed a fraction of the owed money, the open bills and the partners, and
// nothing said so. The office adds them up now. This check puts 1,200 invoices
// and 300 partners in an office, signs in on a fresh browser, and reads the four
// screens while the device holds 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3483;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-dash-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactDash2026!';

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

/* 1,200 invoices: 400 old and open, 300 paid, 500 open and not due. */
const invoices = [];
for (let at = 0; at < 400; at += 1) invoices.push({ id: `INV-${String(at + 1).padStart(4, '0')}`, customer: `Customer ${(at % 40) + 1}`, total: 1000, status: 'open', amountPaid: 0, due: '2026-09-01' });
for (let at = 400; at < 700; at += 1) invoices.push({ id: `INV-${String(at + 1).padStart(4, '0')}`, customer: `Customer ${(at % 40) + 1}`, total: 2000, status: 'paid', amountPaid: 2000, due: '2026-10-01' });
for (let at = 700; at < 1200; at += 1) invoices.push({ id: `INV-${String(at + 1).padStart(4, '0')}`, customer: `Customer ${(at % 40) + 1}`, total: 1500, status: 'open', amountPaid: 0, due: '2030-01-01' });

/* 300 partners: 150 main, 150 listed. Plus 12 outside partners. */
const contractors = Array.from({ length: 300 }, (unused, at) => ({
  id: `C-${String(at + 1).padStart(3, '0')}`,
  name: `Partner ${at + 1}`,
  company: `Partner ${at + 1} Ltd`,
  trade: 'roofing',
  rating: 4.5,
  ...(at < 150 ? { mainPartner: { active: true, trade: 'roofing' } } : {}),
}));
const outsidePartners = Array.from({ length: 12 }, (unused, at) => ({ id: `OP-${at + 1}`, business: `Outside ${at + 1}`, active: true }));

const trueOutstanding = 400 * 1000 + 500 * 1500;
const trueUnpaid = 900;
const trueOver30 = 400 * 1000;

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
      roofing: { workOrders: [], contractors, estimates: [], quotes: [], outsidePartners },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own totals cover the whole office. */
const lean = await (await api('/state?lean=1')).json();
const sums = lean.sums && lean.sums.invoices;
assert.ok(sums, 'the office answered no figures with the first page');
assert.equal(sums.outstanding, trueOutstanding, `the office adds up ${sums.outstanding} owed, not ${trueOutstanding}`);
assert.equal(sums.unpaidCount, trueUnpaid, `the office counts ${sums.unpaidCount} open bills, not ${trueUnpaid}`);
assert.equal(sums.count, invoices.length, `the office counts ${sums.count} invoices, not ${invoices.length}`);
assert.equal(sums.paidCount, 300, `the office counts ${sums.paidCount} paid bills, not 300`);
assert.equal(sums.over30, trueOver30, `the office adds up ${sums.over30} over 30 days, not ${trueOver30}`);
assert.ok(lean.sums.contractors, 'the office answered no partner counts');
assert.equal(lean.sums.contractors.main, 150, `the office counts ${lean.sums.contractors.main} main partners, not 150`);
assert.equal(lean.sums.contractors.listed, 150, `the office counts ${lean.sums.contractors.listed} listed partners, not 150`);
console.log(`the office adds up $${trueOutstanding.toLocaleString('en-CA')} owed over ${trueUnpaid} bills, $${trueOver30.toLocaleString('en-CA')} of it over 30 days, and 150 main of 300 partners`);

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
  /* Let the office finish opening and drawing its first screen. */
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 4000, { timeout: 60_000 }).catch(() => null);

  const owed = trueOutstanding.toLocaleString('en-CA');
  const old = trueOver30.toLocaleString('en-CA');
  /* Each screen is opened by a full load of its own address: the office is busy
     after a heavy screen, and a full load removes any race with its own routing. */
  const screen = async (hash, want) => {
    await page.goto(`${LOCAL}${hash}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await sleep(2_000);
    let text = '';
    for (let waited = 0; waited < 60_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (want.test(text)) break;
      /* The office can put the screen back to where it was while it loads: keep
         asking for the page until it stays. */
      const there = await page.evaluate((next) => location.hash === next, hash).catch(() => false);
      if (!there) await page.evaluate((next) => { location.hash = next; }, hash).catch(() => null);
      await sleep(1_000);
    }
    return text;
  };

  /* The owner dashboard and insights are the same screen; it shows the
     outstanding money and the unpaid count. */
  const ownerText = await screen('#/owner-dashboard', /Outstanding invoices/i);
  const nearOutstanding = ownerText.slice(Math.max(0, ownerText.toLowerCase().indexOf('outstanding') - 40), ownerText.toLowerCase().indexOf('outstanding') + 120);
  assert.match(ownerText, new RegExp(`Outstanding invoices\\s*\\$${owed}(\\.00)?`, 'i'), `the owner dashboard does not show $${owed} outstanding: ${JSON.stringify(nearOutstanding)}`);
  assert.match(ownerText, new RegExp(`\\b${trueUnpaid} unpaid\\b`, 'i'), `the owner dashboard does not show ${trueUnpaid} unpaid bills`);
  assert.match(ownerText, new RegExp(`Receivables aging\\s*\\$${owed}(\\.00)?`, 'i'), `the receivables aging badge does not show $${owed}`);
  console.log(`the owner dashboard and insights show $${owed} outstanding over ${trueUnpaid} unpaid bills`);

  const booksText = await screen('#/accounting-portal', /Receivables/i);
  const booksAt = booksText.toLowerCase().indexOf('books right now');
  assert.match(booksText, new RegExp(`Receivables\\s*\\$${owed}(\\.00)?`, 'i'), `the accounting portal does not show $${owed} receivables: ${JSON.stringify(booksText.slice(Math.max(0, booksAt), booksAt + 300))} len ${booksText.length}`);
  assert.match(booksText, new RegExp(`\\b${trueUnpaid} open invoices?\\b`, 'i'), `the accounting portal does not show ${trueUnpaid} open bills`);
  assert.match(booksText, new RegExp(`Invoices issued\\s*${invoices.length}\\b`, 'i'), `the accounting portal does not show ${invoices.length} invoices issued`);
  console.log(`the accounting portal shows $${owed} receivables, ${trueUnpaid} open bills and ${invoices.length} invoices issued`);

  const partnerText = await screen('#/partners', /Main partners/i);
  assert.match(partnerText, new RegExp(`Main partners\\s*150\\b`, 'i'), `the partners screen does not show 150 main partners: ${partnerText.slice(0, 200)}`);
  assert.match(partnerText, new RegExp(`Listed partners\\s*150\\b`, 'i'), `the partners screen does not show 150 listed partners`);
  console.log('the partners screen shows 150 main and 150 listed partners');

  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`all four screens read from ${held.size} of ${invoices.length} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact dashboards passed: the office totals show on the owner, books, insights and partner screens');
