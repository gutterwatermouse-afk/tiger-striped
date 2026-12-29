// The invoice side of the trial balance comes from the office.
//
//   node scripts/test-exact-trial-balance.mjs
//
// This is stage one of moving the ledger to the office. The ledger on a phone
// posts each invoice's revenue, fees and GST, the customer's deposit and payment,
// and the escrow movements. That work only covered the page of bills the phone
// had read, so a new phone showed a fraction of the receivables, the revenue and
// the tax. The office posts the same lines from every invoice it holds now. This
// check puts 300 invoices, 300 jobs and 50 escrows in an office, signs in on a
// fresh browser, and reads the trial balance while the device holds the first 100
// invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3494;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-tb-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactTb2026!';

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

/* 300 bills of $5,000 each, with a $200 procurement fee and a $71.10 office fee,
   so each bill is $5,250 with GST. The ids sort by number, so the page this
   device reads is the first 100.
     1-100:   paid, $1,000 deposit on signing      -> receivables and cash
     101-200: paid in full                          -> receivables and cash
     201-250: not paid                              -> left in receivables
     251-300: paid from an escrow of $5,250          -> escrow in, $2,000 for
              materials and $3,250 on completion out */
const invoices = [];
const escrows = [];
const workOrders = [];
const day = '2026-11-20';
for (let n = 1; n <= 300; n += 1) {
  const id = `INV-${String(n).padStart(4, '0')}`;
  const woId = `JOB-${String(n).padStart(4, '0')}`;
  workOrders.push({ id: woId, customer: `Customer ${(n % 40) + 1}`, address: `${n} Grove Meadow`, city: 'Calgary', trade: 'roofing', status: 'awarded', estimate: 5000, createdAt: '2026-11-01T09:00:00.000Z' });
  const base = { id, woId, customer: `Customer ${(n % 40) + 1}`, address: `${n} Grove Meadow`, amount: 5000, total: 5250, procurement: 200, officeFee: 71.1, issued: day, due: '2026-12-20' };
  if (n <= 100) {
    invoices.push({ ...base, status: 'paid', depositPaidAt: '2026-11-20T10:00:00.000Z', depositAmountPaid: 1000, paidAt: '2026-12-01T10:00:00.000Z' });
  } else if (n <= 200) {
    invoices.push({ ...base, status: 'paid', paidAt: '2026-12-02T10:00:00.000Z' });
  } else if (n <= 250) {
    invoices.push({ ...base, status: 'open' });
  } else {
    invoices.push({ ...base, status: 'paid', paidAt: '2026-12-03T10:00:00.000Z' });
    escrows.push({ id: `ESC-${String(n).padStart(4, '0')}`, invoiceId: id, woId, amount: 5250, funded: 5250, fundedAt: '2026-11-20T11:00:00.000Z', materialReleased: 2000, materialReleasedAt: '2026-11-25T11:00:00.000Z', releasedAmount: 3250, releasedAt: '2026-12-03T11:00:00.000Z', status: 'released' });
  }
}

/* What the invoice side of the ledger must carry, worked out by hand. */
const bills = 300;
const total = 5250;
const tradeRevenue = 4728.9;
const trueAccounts = {
  '1100': { dr: bills * total, cr: 100 * 1000 + 100 * 4250 + 100 * total + 50 * total },
  '4000': { dr: 0, cr: bills * tradeRevenue },
  '4250': { dr: 0, cr: bills * 200 },
  '4270': { dr: 0, cr: bills * 71.1 },
  '2100': { dr: 0, cr: bills * 250 },
  '1000': { dr: 100 * 1000 + 100 * 4250 + 100 * total + 50 * total, cr: 0 },
  '1050': { dr: 50 * total, cr: 50 * total },
  '2410': { dr: 50 * total, cr: 50 * total },
};
const round2 = (n) => Math.round(n * 100) / 100;
const trueDr = round2(Object.values(trueAccounts).reduce((n, one) => n + one.dr, 0));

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
      escrows,
      roofing: { workOrders, contractors: [], estimates: [], quotes: [], outsidePartners: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own ledger covers every bill. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.accounts, 'the office answered no ledger with the first page');
assert.equal(ledger.count, bills, `the office posted ${ledger.count} bills, not ${bills}`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const got = ledger.accounts[code] || { dr: 0, cr: 0 };
  assert.equal(got.dr, want.dr, `account ${code} carries a debit of $${got.dr}, not $${want.dr}`);
  assert.equal(got.cr, want.cr, `account ${code} carries a credit of $${got.cr}, not $${want.cr}`);
}
console.log(`the office posts $${trueDr.toLocaleString('en-CA')} of debits and the same of credits over 300 bills, with $${trueAccounts['1100'].cr.toLocaleString('en-CA')} collected and $${(trueAccounts['1100'].dr - trueAccounts['1100'].cr).toLocaleString('en-CA')} left owing`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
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
  assert.match(card, new RegExp(`1100 [^$]+? ${money(trueAccounts['1100'].dr)} ${money(trueAccounts['1100'].cr)}`), `the trial balance does not carry the office's receivables: ${JSON.stringify(card.slice(0, 300))}`);
  assert.match(card, new RegExp(`4000 [^$]+? ${money(trueAccounts['4000'].cr)}`), 'the trial balance does not carry the office\'s trade revenue');
  assert.match(card, new RegExp(`4250 [^$]+? ${money(trueAccounts['4250'].cr)}`), 'the trial balance does not carry the office\'s procurement fee');
  assert.match(card, new RegExp(`2100 [^$]+? ${money(trueAccounts['2100'].cr)}`), 'the trial balance does not carry the office\'s GST charged');
  assert.match(card, /posted by the office from every invoice it holds/i, 'the trial balance does not say the invoice side is the office\'s');
  console.log(`the trial balance shows $${trueAccounts['1100'].cr.toLocaleString('en-CA')} of receivables, $${trueAccounts['4000'].cr.toLocaleString('en-CA')} of revenue, the fees and the GST from the office`);

  assert.ok(held.size > 0 && held.size <= 100 && held.size < 300, `the device holds ${held.size} of 300 invoices, which is not a page`);
  console.log(`the trial balance read ${held.size} of 300 invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact trial balance passed: the invoice side of the trial balance comes from the office');
