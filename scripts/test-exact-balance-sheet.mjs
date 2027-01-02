// The balance sheet comes from the office.
//
//   node scripts/test-exact-balance-sheet.mjs
//
// This is stage six of moving the ledger to the office. The balance sheet added
// up the journal on the device, so it showed the bills, the jobs and the rest
// that page had read. A fresh phone therefore showed a sheet out of step with
// the trial balance. The sheet now reads the same office book as the trial
// balance: every account the office posts, plus the entries the device still
// keeps, and the current year earnings come from that same book so the sheet
// always ties. This check puts 300 bills, 300 jobs and 50 escrows in an office,
// signs in on a fresh browser, and reads the sheet while the device holds the
// first 100 bills.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3499;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-sheet-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactSheet2026!';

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
     1-100:   paid, $1,000 deposit on signing      -> cash and receivables
     101-200: paid in full                          -> cash and receivables
     201-250: not paid                              -> left in receivables
     251-300: paid from an escrow of $5,250          -> escrow in and out */
const invoices = [];
const escrows = [];
const workOrders = [];
const day = '2026-11-20';
for (let n = 1; n <= 300; n += 1) {
  const id = `INV-${String(n).padStart(4, '0')}`;
  const woId = `JOB-${String(n).padStart(4, '0')}`;
  workOrders.push({ id: woId, customer: `Customer ${(n % 40) + 1}`, address: `${n} Grove Meadow`, city: 'Calgary', trade: 'siding', status: 'awarded', estimate: 5000, contractorPaidAmount: 3960, createdAt: '2026-11-01T09:00:00.000Z' });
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

/* What the sheet must carry, worked out by hand. The 300 bills put $1,575,000
   in receivables; $1,312,500 has been collected, so $262,500 is still owing.
   The books earn $1,500,000 (the trade revenue plus the two fees) and owe $75,000
   of GST. The office also posts the 8% sales commission on every job from the
   office record, so $113,493 of commission is owing. The escrow clearing (1050)
   and the escrow held (2410) each carry $262,500 on both sides, so they net to
   zero. */
const round2 = (n) => Math.round(n * 100) / 100;
const bills = 300;
const commission = bills * round2((5000 - 200 - 71.1) * 0.08);
const labour = bills * 3960;
const total = 5250;
const trueAccounts = {
  '1100': { dr: bills * total, cr: 100 * 1000 + 100 * 4250 + 100 * total + 50 * total },
  '4010': { dr: 0, cr: bills * 4728.9 },
  '4250': { dr: 0, cr: bills * 200 },
  '4270': { dr: 0, cr: bills * 71.1 },
  '2100': { dr: 0, cr: bills * 250 },
  '1000': { dr: 100 * 1000 + 100 * 4250 + 100 * total + 50 * total, cr: 0 },
  '1050': { dr: 50 * total, cr: 50 * total },
  '2410': { dr: 50 * total, cr: 50 * total },
  '6000': { dr: commission, cr: 0 },
  '2300': { dr: 0, cr: commission },
  '5100': { dr: labour, cr: 0 },
  '2000': { dr: 0, cr: labour },
};
const assets = round2(trueAccounts['1000'].dr + trueAccounts['1100'].dr - trueAccounts['1100'].cr);
const liabilities = round2(trueAccounts['2100'].cr + trueAccounts['2300'].cr + trueAccounts['2000'].cr);
const earnings = round2(trueAccounts['4010'].cr + trueAccounts['4250'].cr + trueAccounts['4270'].cr - trueAccounts['6000'].dr - trueAccounts['5100'].dr);
assert.equal(round2(assets - (liabilities + earnings)), 0, `the hand figures do not tie: ${assets} against ${liabilities} + ${earnings}`);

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

/* The office's own ledger covers every bill, so the sheet has the whole book. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.accounts, 'the office answered no ledger with the first page');
assert.equal(ledger.count, bills, `the office posted ${ledger.count} bills, not ${bills}`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const got = ledger.accounts[code] || { dr: 0, cr: 0 };
  assert.equal(got.dr, round2(want.dr), `account ${code} carries a debit of $${got.dr}, not $${round2(want.dr)}`);
  assert.equal(got.cr, round2(want.cr), `account ${code} carries a credit of $${got.cr}, not $${round2(want.cr)}`);
}
console.log(`the office posts ${bills} bills: $${assets.toLocaleString('en-CA')} of assets, $${liabilities.toLocaleString('en-CA')} of GST and commission owing and $${earnings.toLocaleString('en-CA')} of earnings`);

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
    if (/Current year earnings/i.test(text)) break;
    await sleep(500);
  }

  /* The sheet's own rows and totals. Each figure only exists on the sheet, so a
     device that shows its own page of bills cannot pass these checks. */
  assert.match(text, new RegExp(`assets [^$]*?${money(assets)}`, 'i'), `the sheet does not show $${assets} of assets: ${JSON.stringify(text.slice(0, 400))}`);
  assert.match(text, new RegExp(`Total assets[^$]*?${money(assets)}`), 'the sheet does not total the office assets');
  assert.match(text, new RegExp(`1000 [^$]*?${money(trueAccounts['1000'].dr)}`), 'the sheet does not carry the office cash');
  assert.match(text, new RegExp(`1100 [^$]*?${money(trueAccounts['1100'].dr - trueAccounts['1100'].cr)}`), 'the sheet does not carry the office receivables');
  assert.match(text, new RegExp(`2100 [^$]*?${money(trueAccounts['2100'].cr)}`), 'the sheet does not carry the GST owing');
  assert.match(text, new RegExp(`2300 [^$]*?${money(commission)}`), 'the sheet does not carry the commission owing');
  assert.match(text, new RegExp(`Current year earnings[^$]*?${money(earnings)}`), 'the sheet does not carry the office earnings');
  assert.match(text, new RegExp(`Total liabilities & equity[^$]*?${money(assets)}`), 'the sheet does not tie the liabilities and equity to the assets');
  assert.match(text, /ties to assets/, 'the sheet does not say it ties');
  assert.match(text, /Every account the office posts is the office's own figure/i, 'the sheet does not say its figures are the office\'s');
  console.log(`the sheet shows $${assets.toLocaleString('en-CA')} of assets, $${trueAccounts['1000'].dr.toLocaleString('en-CA')} of cash, $${(trueAccounts['1100'].dr - trueAccounts['1100'].cr).toLocaleString('en-CA')} of receivables, $${liabilities.toLocaleString('en-CA')} of GST and commission owing and $${earnings.toLocaleString('en-CA')} of earnings from the office, and it ties`);

  assert.ok(held.size > 0 && held.size <= 100 && held.size < 300, `the device holds ${held.size} of 300 invoices, which is not a page`);
  console.log(`the sheet read ${held.size} of 300 invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  await context.close();
} finally {
  await browser.close();
}

stop();
console.log('exact balance sheet passed: the sheet comes from the office and ties');
