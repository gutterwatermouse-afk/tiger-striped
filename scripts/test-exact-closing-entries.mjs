// The loans, bank lines, GST remittances and manual entries come from the office.
//
//   node scripts/test-exact-closing-entries.mjs
//
// This is stage five, the last stage of moving the ledger to the office. The
// ledger on a phone built these entries itself, when its own accounting screens
// were opened: every loan's advance, payments and payoff, every line of bank
// activity, the GST remittance of each period the owner filed, and each manual
// journal entry. A fresh office has no journal of its own, so those accounts
// showed nothing. The office posts the same lines from its own loan, bank, GST
// and journal records now. This check puts one loan with two payments, three bank
// lines, one GST remittance and one manual entry in an office, signs in on a
// fresh browser, and reads the trial balance and the profit and loss.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3498;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-closing-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactClosing2026!';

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

/* One $10,000 equipment loan at 12% over 10 months, paid twice: the advance
   credits 2400, the two payments debit 2400 for $900 and $909 and 6300 for $100
   and $91, and the bank takes $2,000. Three bank lines: a $5,000 partner top-up
   (money in, owing to the partner), a $105 subscription paid from partner funds
   with $5 of tax (revenue of $100), and a $120 customer refund out of the bank.
   One GST period remitted: $400 collected, $150 of credits, $250 net. One manual
   entry: $800 of tools bought with partner money. */
const loans = [{
  id: 'LOAN-1',
  name: 'Lift',
  lender: 'Bank',
  productId: 'equipment',
  principal: 10000,
  rate: 12,
  months: 10,
  payment: 1000,
  openedAt: '2026-01-15T12:00:00.000Z',
  paid: 2,
}];
const ledger = [
  { at: '2026-11-05', kind: 'deposit', amount: 5000, note: 'Partner funds top-up' },
  { at: '2026-11-06', amount: 105, gst: 5, base: 100, note: 'Partner subscription', cash: false, category: 'Other' },
  { at: '2026-11-07', amount: -120, note: 'Customer refund', category: 'Other' },
];
const overhead = { gst: { '2026-P5': { at: '2026-11-30T12:00:00.000Z', amount: 250, collected: 400, itc: 150, due: '2026-11-30' } } };
const journal = [{
  id: 'JE-0001',
  key: 'manual:MJE-1',
  date: '2026-11-09',
  at: '2026-11-09T12:00:00.000Z',
  memo: 'Opening tools',
  ref: 'MANUAL',
  source: 'manual',
  lines: [{ code: '1500', dr: 800, cr: 0 }, { code: '3100', dr: 0, cr: 800 }],
  total: 800,
}];

const round2 = (n) => Math.round(n * 100) / 100;
const trueAccounts = {
  '1000': { dr: 15000, cr: 2370 },
  '2400': { dr: 1809, cr: 10000 },
  '6300': { dr: 191, cr: 0 },
  '2150': { dr: 105, cr: 5000 },
  '5200': { dr: 120, cr: 0 },
  '4100': { dr: 0, cr: 100 },
  '2100': { dr: 400, cr: 5 },
  '1010': { dr: 250, cr: 250 },
  '1200': { dr: 0, cr: 150 },
  '1500': { dr: 800, cr: 0 },
  '3100': { dr: 0, cr: 800 },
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
      resetEpoch: '2026-11-21-zero-4',
      customers: Array.from({ length: 5 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at}`, email: `customer${at}@example.com` })),
      invoices: [],
      roofing: { workOrders: [], contractors: [], estimates: [], quotes: [], outsidePartners: [] },
      payroll: { employees: [], runs: [] },
      store: { funds: 0, city: 'Calgary', owned: [], ledger },
      accounting: { loans, overhead, journal },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own ledger carries all four kinds of entry, and the books carry
   the same money by account so the profit and loss agrees with the trial balance. */
const lean = await (await api('/state?lean=1')).json();
const got = lean.sums && lean.sums.ledger;
assert.ok(got && got.accounts, 'the office answered no ledger with the first page');
assert.equal(got.closing, true, 'the office did not say it posts the loan, bank, GST and manual lines');
assert.equal(got.loans, 1, `the office posted ${got.loans} loans, not 1`);
assert.equal(got.bankLines, 3, `the office posted ${got.bankLines} bank lines, not 3`);
assert.equal(got.gstPeriods, 1, `the office posted ${got.gstPeriods} GST periods, not 1`);
assert.equal(got.manual, 1, `the office posted ${got.manual} manual entries, not 1`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const one = got.accounts[code] || { dr: 0, cr: 0 };
  assert.equal(one.dr, round2(want.dr), `account ${code} carries a debit of $${one.dr}, not $${round2(want.dr)}`);
  assert.equal(one.cr, round2(want.cr), `account ${code} carries a credit of $${one.cr}, not $${round2(want.cr)}`);
}
assert.equal(trueDr, trueCr, `the expected debits $${trueDr} and credits $${trueCr} do not agree`);
const leanBooks = lean.sums && lean.sums.books;
assert.ok(leanBooks && leanBooks.total, 'the office answered no books with the first page');
assert.equal(leanBooks.closing, true, 'the books did not say they carry the closing entries');
assert.equal(leanBooks.total.byAccount['6300'], trueAccounts['6300'].dr, `the books put $${leanBooks.total.byAccount['6300']} of interest in 6300, not $${trueAccounts['6300'].dr}`);
assert.equal(leanBooks.total.byAccount['5200'], trueAccounts['5200'].dr, `the books put $${leanBooks.total.byAccount['5200']} of refunds in 5200, not $${trueAccounts['5200'].dr}`);
assert.equal(leanBooks.total.byAccount['4100'], -trueAccounts['4100'].cr, `the books put $${leanBooks.total.byAccount['4100']} of subscription revenue in 4100, not -$${trueAccounts['4100'].cr}`);
assert.equal(leanBooks.total.byAccount['1500'], trueAccounts['1500'].dr, `the books put $${leanBooks.total.byAccount['1500']} of tools in 1500, not $${trueAccounts['1500'].dr}`);
console.log(`the office posts one loan with two payments, three bank lines, one GST remittance and one manual entry: $${trueAccounts['1000'].dr.toLocaleString('en-CA')} in and $${trueAccounts['1000'].cr.toLocaleString('en-CA')} out of the bank, $${trueAccounts['6300'].dr} of interest, $${trueAccounts['5200'].dr} of refunds and $${trueAccounts['1500'].dr} of tools`);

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
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/posted from the office's own loan, bank, GST and journal records/i.test(text)) break;
    await page.locator('[data-action="acct-tab"][data-id="balance"]').first().click().catch(() => null);
    await sleep(1_000);
  }
  const at = text.search(/Trial balance/i);
  const card = at >= 0 ? text.slice(at) : text;
  assert.ok(at >= 0, `the accounting screen shows no trial balance: ${JSON.stringify(text.slice(0, 300))}`);
  for (const code of ['2400', '6300', '2150', '5200', '4100', '2100', '1010', '1200', '1500', '3100']) {
    const want = trueAccounts[code];
    const side = want.dr ? money(want.dr) : money(want.cr);
    assert.match(card, new RegExp(`${code} [^$]+? ${side}`), `the trial balance does not carry the office figure for ${code}`);
  }
  assert.match(card, new RegExp(`1000 [^$]+? ${money(trueAccounts['1000'].dr)} ${money(trueAccounts['1000'].cr)}`), 'the trial balance does not carry the office money in and out of the bank');
  assert.match(card, /posted from the office's own loan, bank, GST and journal records/i, 'the trial balance does not say the four kinds of entry are the office\'s');
  console.log(`the trial balance shows $${trueAccounts['1000'].dr.toLocaleString('en-CA')} in and $${trueAccounts['1000'].cr.toLocaleString('en-CA')} out of the bank, $${trueAccounts['6300'].dr} of interest, $${trueAccounts['5200'].dr} of refunds, $${trueAccounts['4100'].cr} of subscription revenue and $${trueAccounts['1500'].dr} of tools from the office`);

  /* The profit and loss reads the same entries, so a bank line and a manual
     entry land on the same revenue and cost accounts. */
  await page.locator('[data-action="acct-tab"][data-id="pl"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Gross profit/.test(text) && /6300/.test(text)) break;
    await sleep(500);
  }
  const plAt = text.search(/Gross profit/);
  assert.ok(plAt >= 0, 'the accounting screen shows no profit and loss');
  const pl = text.slice(plAt);
  assert.match(text, new RegExp(`5200[^$]*?\\(${money(trueAccounts['5200'].dr)}\\)`), 'the profit and loss does not carry the refunds');
  assert.match(text, new RegExp(`6300[^$]*?\\(${money(trueAccounts['6300'].dr)}\\)`), 'the profit and loss does not carry the loan interest');
  assert.match(text, new RegExp(`4100[^$]*?${money(trueAccounts['4100'].cr)}`), 'the profit and loss does not carry the subscription revenue');
  const net = round2(trueAccounts['4100'].cr - trueAccounts['5200'].dr - trueAccounts['6300'].dr);
  assert.ok(pl.includes(`-$${Math.abs(net).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`), `the net income does not carry the entries: ${JSON.stringify(pl.slice(0, 400))}`);
  console.log('the profit and loss carries the same revenue, refunds and interest, so the net income includes them');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
}

stop();
console.log('exact closing entries passed: the loan, bank, GST and manual side of the trial balance comes from the office');
