// The job cost side of the trial balance comes from the office.
//
//   node scripts/test-exact-job-costs.mjs
//
// This is stage two of moving the ledger to the office. The ledger on a phone
// posts each job's materials bill, the crew's contract, the crew payout, the
// holdback release and the sales commission. That work only covered the jobs the
// phone had read, so a new phone showed a fraction of the materials, the crew
// cost and the commission. The office posts the same lines from every invoice
// and every job it holds now. This check puts 300 bills and 300 paid jobs in an
// office, signs in on a fresh browser, and reads the trial balance while the
// device holds the first 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3495;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-jobcosts-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactJobCosts2026!';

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
   device reads is the first 100. */
const invoices = [];
const escrows = [];
const workOrders = [];
const day = '2026-11-20';
for (let n = 1; n <= 300; n += 1) {
  const id = `INV-${String(n).padStart(4, '0')}`;
  const woId = `JOB-${String(n).padStart(4, '0')}`;
  workOrders.push({
    id: woId,
    customer: `Customer ${(n % 40) + 1}`,
    address: `${n} Grove Meadow`,
    city: 'Calgary',
    trade: 'roofing',
    status: 'completed',
    estimate: 5000,
    bundles: 10,
    createdAt: '2026-11-01T09:00:00.000Z',
    /* The taken-off quantities already include waste: 10 bundles at $42.50 and
       one box of nails at $89.00, so the materials bill is $514.00. */
    matQty: { shingle: 10, nails: 1 },
    matCost: { shingle: 42.5, nails: 89 },
    /* The crew was paid $3,000 on the job, $300 was held back, and the holdback
       was released the next day. */
    contractorPaidAt: '2026-12-05',
    contractorPaidAmount: 3000,
    contractorPaidCash: 2700,
    contractorHoldback: 300,
    contractorHoldbackReleasedAt: '2026-12-06',
  });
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

/* What the ledger must carry, worked out by hand. */
const bills = 300;
const total = 5250;
const tradeRevenue = 4728.9;
const materials = 514;         // 300 × (10 × 42.50 + 1 × 89.00) = 154,200.00
const payable = 539.7;         // the bill plus the 5% tax on it = 161,910.00
const commission = 378.31;     // 8% of 4,728.90 = 113,493.00
const crew = 3000;             // the contract on each job = 900,000.00
const retained = 300;          // the holdback on each job = 90,000.00
const trueAccounts = {
  '1100': { dr: bills * total, cr: 100 * 1000 + 100 * 4250 + 100 * total + 50 * total },
  '4000': { dr: 0, cr: bills * tradeRevenue },
  '4250': { dr: 0, cr: bills * 200 },
  '4270': { dr: 0, cr: bills * 71.1 },
  '2100': { dr: 0, cr: bills * 250 },
  '1000': { dr: 250 * total, cr: bills * crew },
  '1050': { dr: 50 * total, cr: 50 * total },
  '2410': { dr: 50 * total, cr: 50 * total },
  '1200': { dr: bills * 25.7, cr: 0 },
  '5000': { dr: bills * materials, cr: 0 },
  '2050': { dr: 0, cr: bills * payable },
  '5100': { dr: bills * crew, cr: 0 },
  '2000': { dr: bills * crew, cr: bills * crew },
  '2200': { dr: bills * retained, cr: bills * retained },
  '6000': { dr: bills * commission, cr: 0 },
  '2300': { dr: 0, cr: bills * commission },
};
const round2 = (n) => Math.round(n * 100) / 100;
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

/* The office's own ledger covers every bill and every job. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.accounts, 'the office answered no ledger with the first page');
assert.equal(ledger.count, bills, `the office posted ${ledger.count} bills, not ${bills}`);
assert.equal(ledger.jobCosts, true, 'the office did not say it posts the job cost lines');
assert.equal(ledger.costed, bills, `the office costed ${ledger.costed} jobs, not ${bills}`);
assert.equal(ledger.uncosted, 0, `the office left ${ledger.uncosted} jobs uncosted, and none should be`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const got = ledger.accounts[code] || { dr: 0, cr: 0 };
  const wantDr = round2(want.dr);
  const wantCr = round2(want.cr);
  assert.equal(got.dr, wantDr, `account ${code} carries a debit of $${got.dr}, not $${wantDr}`);
  assert.equal(got.cr, wantCr, `account ${code} carries a credit of $${got.cr}, not $${wantCr}`);
}
assert.equal(round2(trueDr), round2(trueCr), `the expected debits $${trueDr} and credits $${trueCr} do not agree`);
console.log(`the office posts $${trueDr.toLocaleString('en-CA')} of debits and the same of credits: $${trueAccounts['5000'].dr.toLocaleString('en-CA')} of materials, $${trueAccounts['5100'].dr.toLocaleString('en-CA')} of crew contracts, $${trueAccounts['2000'].dr.toLocaleString('en-CA')} paid out and $${trueAccounts['6000'].dr.toLocaleString('en-CA')} of commission`);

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
  /* Open the screen again, so the ledger on this device is built from the rows it
     has read: the merge then has a page of job entries to leave out. */
  await page.evaluate(() => { location.hash = '#/welcome'; });
  await sleep(2_000);
  await page.evaluate(() => { location.hash = '#/accounting'; });
  await sleep(6_000);
  await page.locator('[data-action="acct-tab"][data-id="balance"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Trial balance/i.test(text)) break;
    await sleep(500);
  }
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/posted by the office from every job it holds/i.test(text)) break;
    await page.locator('[data-action="acct-tab"][data-id="balance"]').first().click().catch(() => null);
    await sleep(1_000);
  }
  const at = text.search(/Trial balance/i);
  const card = at >= 0 ? text.slice(at) : text;
  assert.ok(at >= 0, `the accounting screen shows no trial balance: ${JSON.stringify(text.slice(0, 300))}`);
  assert.match(card, new RegExp(`1100 [^$]+? ${money(trueAccounts['1100'].dr)}`), `the trial balance does not carry the office's receivables: ${JSON.stringify(card.slice(0, 300))}`);
  assert.match(card, new RegExp(`5000 [^$]+? ${money(trueAccounts['5000'].dr)}`), 'the trial balance does not carry the office materials bill for every job');
  assert.match(card, new RegExp(`2050 [^$]+? ${money(trueAccounts['2050'].cr)}`), 'the trial balance does not carry the office materials payable for every job');
  assert.match(card, new RegExp(`5100 [^$]+? ${money(trueAccounts['5100'].dr)}`), 'the trial balance does not carry the office crew contract for every job');
  assert.match(card, new RegExp(`2000 [^$]+? ${money(trueAccounts['2000'].dr)} ${money(trueAccounts['2000'].cr)}`), 'the trial balance does not carry the office crew payouts for every job');
  assert.match(card, new RegExp(`2200 [^$]+? ${money(trueAccounts['2200'].dr)} ${money(trueAccounts['2200'].cr)}`), 'the trial balance does not carry the office holdback for every job');
  assert.match(card, new RegExp(`6000 [^$]+? ${money(trueAccounts['6000'].dr)}`), 'the trial balance does not carry the office commission for every bill');
  assert.match(card, /posted by the office from every job it holds/i, 'the trial balance does not say the job costs are the office\'s');
  assert.doesNotMatch(card, /no measured materials/, 'the trial balance warns about jobs it should have costed');
  console.log(`the trial balance shows $${trueAccounts['5000'].dr.toLocaleString('en-CA')} of materials, $${trueAccounts['5100'].dr.toLocaleString('en-CA')} of crew contracts, $${trueAccounts['2000'].dr.toLocaleString('en-CA')} paid to crews and $${trueAccounts['6000'].dr.toLocaleString('en-CA')} of commission from the office`);
  console.log(`accounts on the card: ${(card.match(/\b\d{4}\b/g) || []).join(' ')}`);

  assert.ok(held.size > 0 && held.size <= 100 && held.size < 300, `the device holds ${held.size} of 300 invoices, which is not a page`);
  console.log(`the trial balance read ${held.size} of 300 invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
}

/* A roofing job with no measured quantity takes its quantities from a takeoff
   that runs on the device. The office says which jobs those are, so the screen
   can say that their cost stays on the device instead of hiding the gap. */
const plain = await (await api('/state')).json();
const moreJobs = Array.from({ length: 10 }, (unused, at) => ({
  id: `JOB-${String(301 + at).padStart(4, '0')}`,
  customer: `Customer ${at + 1}`,
  address: `${301 + at} Grove Meadow`,
  city: 'Calgary',
  trade: 'roofing',
  status: 'awarded',
  estimate: 5000,
  bundles: 10,
  createdAt: '2026-11-02T09:00:00.000Z',
}));
const moreInvoices = moreJobs.map((job, at) => ({
  id: `INV-${String(301 + at).padStart(4, '0')}`,
  woId: job.id,
  amount: 5000,
  total: 5250,
  procurement: 200,
  officeFee: 71.1,
  issued: day,
  due: '2026-12-20',
  status: 'open',
}));
const added = await api('/state', {
  method: 'PUT',
  body: JSON.stringify({
    data: { invoices: [...invoices, ...moreInvoices], roofing: { workOrders: [...workOrders, ...moreJobs], contractors: [], estimates: [], quotes: [], outsidePartners: [] } },
    baseRev: plain.rev,
  }),
});
assert.equal(added.status, 200, `the second office save answered ${added.status}`);
const after = await (await api('/state?lean=1')).json();
const second = after.sums && after.sums.ledger;
assert.ok(second && second.jobCosts, 'the office answered no job cost ledger after the second save');
assert.equal(second.uncosted, 10, `the office named ${second.uncosted} jobs with no measured materials, not 10`);
assert.equal(second.costed, bills, `the office costed ${second.costed} jobs, not ${bills}`);
console.log('the office names the 10 jobs with no measured materials, so their cost stays on the device');
stop();
console.log('exact job costs passed: the job cost side of the trial balance comes from the office');
