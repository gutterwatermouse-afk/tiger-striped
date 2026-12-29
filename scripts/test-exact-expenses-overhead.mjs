// The expenses, trips and overhead of the trial balance come from the office.
//
//   node scripts/test-exact-expenses-overhead.mjs
//
// This is stage four of moving the ledger to the office. The ledger on a phone
// built these entries itself, when its own screens were opened: the expenses and
// trips it held, the overhead bills of each month the owner had closed, the owner
// salary and the 11% income tax set-aside. A fresh office has no journal of its
// own, so those accounts showed nothing. The office posts the same lines from every
// expense, trip and closed month it holds now. This check puts 60 expenses, 20
// trips and one closed month in an office, signs in on a fresh browser, and reads
// the trial balance and the profit and loss.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3497;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-expenses-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactExpenses2026!';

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

/* 60 software expenses of $200 with the 5% tax on each, paid from the company
   card: $12,000 to 6100, $600 of tax and $12,600 out of the bank. 20 trips with
   $100 of fuel and $40 of meals: $120 written off to 6400, $21 to 6900 because
   the meals credit is half, $6 of tax and $147 out of the bank. One closed month
   with two bills, $1,000 of owner salary and $500 of income tax set aside. */
const expenses = Array.from({ length: 60 }, (unused, at) => ({
  id: `EXP-${String(at).padStart(3, '0')}`,
  at: '2026-11-10T09:00:00.000Z',
  vendor: `Vendor ${at}`,
  category: 'Software',
  amount: 200,
  gst: true,
  deductible: true,
}));
const trips = Array.from({ length: 20 }, (unused, at) => ({
  id: `TRIP-${String(at).padStart(3, '0')}`,
  at: '2026-11-12T09:00:00.000Z',
  from: 'Calgary',
  to: 'Red Deer',
  fuel: 100,
  meals: 40,
  lodging: 0,
  other: 0,
  deductible: true,
}));
const overhead = {
  bills: [
    { id: 'hosting', label: 'Website hosting', vendor: 'Cloud host', amount: 105, code: '6100', active: true },
    { id: 'power', label: 'Electricity', vendor: 'ENMAX', amount: 50, code: '6450', gst: false, active: true },
  ],
  months: { '2026-11': { at: '2026-12-01T00:00:00.000Z', total: 155, itc: 5, count: 2 } },
  salary: { '2026-11': { at: '2026-12-01T00:00:00.000Z', amount: 1000, net: 40000 } },
  cra: { '2026-11': { at: '2026-12-01T00:00:00.000Z', amount: 500, net: 39000 } },
};

const round2 = (n) => Math.round(n * 100) / 100;
const trueAccounts = {
  '6100': { dr: round2(60 * 200 + 100), cr: 0 },
  '6450': { dr: 50, cr: 0 },
  '6400': { dr: round2(20 * 120), cr: 0 },
  '6900': { dr: round2(20 * 21), cr: 0 },
  '6010': { dr: 1000, cr: 0 },
  '6910': { dr: 500, cr: 0 },
  '1200': { dr: round2(60 * 10 + 20 * 6 + 5), cr: 0 },
  '1010': { dr: 500, cr: 500 },
  '2220': { dr: 500, cr: 500 },
  '1000': { dr: 0, cr: round2(60 * 210 + 20 * 147 + 155 + 1000 + 500) },
};
const trueDr = round2(Object.values(trueAccounts).reduce((n, one) => n + one.dr, 0));
const trueCr = round2(Object.values(trueAccounts).reduce((n, one) => n + one.cr, 0));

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
      resetEpoch: '2026-11-21-zero-8',
      customers: Array.from({ length: 5 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at}`, email: `customer${at}@example.com` })),
      invoices: [],
      roofing: { workOrders: [], contractors: [], estimates: [], quotes: [], outsidePartners: [] },
      payroll: { employees: [], runs: [] },
      accounting: { expenses, trips, overhead },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own ledger carries the three kinds of entry, and the books carry
   the same money by account so the profit and loss agrees with the trial balance. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.accounts, 'the office answered no ledger with the first page');
assert.equal(ledger.costs, true, 'the office did not say it posts the expense, trip and overhead lines');
assert.equal(ledger.expenses, expenses.length, `the office posted ${ledger.expenses} expenses, not ${expenses.length}`);
assert.equal(ledger.trips, trips.length, `the office posted ${ledger.trips} trips, not ${trips.length}`);
assert.equal(ledger.overheadMonths, 1, `the office posted ${ledger.overheadMonths} overhead months, not 1`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const got = ledger.accounts[code] || { dr: 0, cr: 0 };
  assert.equal(got.dr, round2(want.dr), `account ${code} carries a debit of $${got.dr}, not $${round2(want.dr)}`);
  assert.equal(got.cr, round2(want.cr), `account ${code} carries a credit of $${got.cr}, not $${round2(want.cr)}`);
}
assert.equal(trueDr, trueCr, `the expected debits $${trueDr} and credits $${trueCr} do not agree`);
const books = lean.sums && lean.sums.books;
assert.ok(books && books.total, 'the office answered no books with the first page');
assert.equal(books.costs, true, 'the books did not say they carry the expense figures');
assert.equal(books.total.byAccount['6100'], trueAccounts['6100'].dr, `the books put $${books.total.byAccount['6100']} in 6100, not $${trueAccounts['6100'].dr}`);
assert.equal(books.total.byAccount['6400'], trueAccounts['6400'].dr, `the books put $${books.total.byAccount['6400']} in 6400, not $${trueAccounts['6400'].dr}`);
assert.equal(books.total.byAccount['6900'], trueAccounts['6900'].dr, `the books put $${books.total.byAccount['6900']} in 6900, not $${trueAccounts['6900'].dr}`);
const month = books.months['2026-11'];
assert.ok(month, 'the office answered no November books');
assert.equal(month.byAccount['6100'], trueAccounts['6100'].dr, `the office puts $${month.byAccount['6100']} in November 6100, not $${trueAccounts['6100'].dr}`);
console.log(`the office posts ${expenses.length} expenses, ${trips.length} trips and one closed month: $${trueAccounts['6100'].dr.toLocaleString('en-CA')} of software and hosting, $${trueAccounts['6400'].dr.toLocaleString('en-CA')} of trips, $${trueAccounts['6900'].dr.toLocaleString('en-CA')} not deductible and $${trueAccounts['1000'].cr.toLocaleString('en-CA')} out of the bank`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 120_000 && !(await open()); waited += 1_000) await sleep(1_000);
  if (!(await open())) {
    const shown = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ').slice(0, 600);
    console.log(`the browser shows: ${shown}`);
    console.log(`errors: ${errors.join(' | ')}`);
  }
  assert.ok(await open(), 'the office did not open after signing in');
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 4000, { timeout: 60_000 }).catch(() => null);

  const money = (n) => `\\$${n.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  await page.evaluate(() => { location.hash = '#/accounting'; });
  let text = '';
  for (let waited = 0; waited < 60_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Accounting & bookkeeping|The accounting portal/i.test(text)) break;
    await sleep(1_000);
  }
  await page.locator('[data-action="acct-tab"][data-id="balance"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Trial balance/i.test(text)) break;
    await sleep(500);
  }
  const at = text.search(/Trial balance/i);
  const card = at >= 0 ? text.slice(at) : text;
  assert.ok(at >= 0, `the accounting screen shows no trial balance: ${JSON.stringify(text.slice(0, 300))}`);
  for (const code of ['6100', '6450', '6400', '6900', '6010', '6910', '1200']) {
    assert.match(card, new RegExp(`${code} [^$]+? ${money(trueAccounts[code].dr)}`), `the trial balance does not carry the office figure for ${code}`);
  }
  assert.match(card, new RegExp(`1000 [^$]+? ${money(trueAccounts['1000'].cr)}`), 'the trial balance does not carry the office cash out');
  assert.match(card, /posted by the office from every record it holds too/i, 'the trial balance does not say the expenses, trips and overhead are the office\'s');
  console.log(`the trial balance shows $${trueAccounts['6100'].dr.toLocaleString('en-CA')} of expenses and hosting, $${trueAccounts['6400'].dr.toLocaleString('en-CA')} of trips, $${trueAccounts['6900'].dr.toLocaleString('en-CA')} not deductible and $${trueAccounts['1000'].cr.toLocaleString('en-CA')} out of the bank from the office`);

  /* The profit and loss reads the same expenses, so the net income carries them. */
  await page.locator('[data-action="acct-tab"][data-id="pl"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Gross profit/.test(text) && /6100/.test(text)) break;
    await sleep(500);
  }
  const plAt = text.search(/Gross profit/);
  const pl = plAt >= 0 ? text.slice(plAt) : text;
  for (const code of ['6100', '6450', '6400', '6900', '6010', '6910']) {
    assert.match(pl, new RegExp(`${code}[^$]*?\\(${money(trueAccounts[code].dr)}\\)`), `the profit and loss does not carry the office figure for ${code}`);
  }
  const net = round2(-(trueAccounts['6100'].dr + trueAccounts['6450'].dr + trueAccounts['6400'].dr + trueAccounts['6900'].dr + trueAccounts['6010'].dr + trueAccounts['6910'].dr));
  assert.ok(pl.includes(`-$${Math.abs(net).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`), `the net income does not carry the expenses: ${JSON.stringify(pl.slice(0, 400))}`);
  console.log('the profit and loss carries the same expenses, so the net income includes them');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
}

stop();
console.log('exact expenses and overhead passed: the expense, trip and overhead side of the trial balance comes from the office');
