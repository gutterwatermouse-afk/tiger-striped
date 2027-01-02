// The cash flow and the GST position are added up on the office from its own
// ledger, and no line of either paper depends on this device.
//
//   node scripts/test-exact-cash-gst.mjs
//
// The cash flow workpaper and the GST position used to add up the journal on
// this device. A new phone that had read 100 of 1,200 invoices showed a page of
// the money and a page of the tax, and nothing said so. The office now posts
// every line it holds — the bills, the trips, the overhead, the supplier
// payments, the sales desk, the receipts paid back, the credit notes, the
// statement feed and the opening cash line — and both papers read those lines.
// This check puts those records in an office, signs in on a fresh browser, and
// reads both papers while the device holds one page of invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3492;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-cash-gst-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactCashGst2026!';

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
   from takeoff quantities that already include waste, so the tax is $500 an
   invoice and the credit is $150 a job. One invoice in two is paid, so $10,500 reaches the bank. Every job pays
   its crew $3,600 and keeps $400 of holdback. Six small records sit beside the
   invoices: a bill the office paid from the bank, a trip, an overhead bill, a
   supplier payment, a statement feed, a sales commission and expense, a receipt
   paid back to a partner, a credit note, a GST remittance already filed, and the
   opening cash line the ledger posted when the books were opened. */
const today = new Date().toISOString().slice(0, 10);
const COUNT = 1200;
const PAID_EVERY = 2;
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
    contractorPaidCash: 3600,
    contractorHoldback: 400,
    contractorPaidAt: today,
    auction: { winnerId: '', bids: [] },
  });
  const paid = at % PAID_EVERY === 0;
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

const RECEIPTS = (COUNT / PAID_EVERY) * 10500;
const PAYOUTS = COUNT * 3600 + 1000;
const OPENING = 100000;
const REMITTED_NET = 950;
const REMITTED_COLLECTED = 1000;
const REMITTED_ITC = 50;
const CASH =
  OPENING + RECEIPTS + 500 - 210 - PAYOUTS - 1050 - 105 - 105 - 400 - 200 - 105 - REMITTED_NET;
const COLLECTED = COUNT * 500 - 5 - REMITTED_COLLECTED;
const ITC = COUNT * 150 + 50 + 5 + 5 - REMITTED_ITC;
const NET = COLLECTED - ITC;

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
        disputes: [{ id: 'D-1', customer: 'Customer 1', resolvedAt: today, resolution: { amount: 105, cashRefund: 105, method: 'cash', at: today } }],
        safetySignoffs: [],
        salesStaff: [],
        documents: [],
        weatherCity: 'Calgary',
        weather: { Calgary: { icon: "\u2600\uFE0F", temp: 2, condition: "Clear", city: "Calgary", wind: 5, gust: 0, forecast: [] } },
      },
      salesDesk: {
        payouts: [{ id: 'SD-1', date: today, amount: 300, name: 'Sam Sales' }],
        expenses: [{ id: 'SX-1', date: today, amount: 100, paidBy: 'Tiger', account: '6100', vendor: 'Signs' }],
      },
      receiptScans: [{ id: 'RS-1', paidAt: today, personKind: 'partner', personName: 'Pat Partner', vendor: 'Fuel', credited: 200 }],
      store: { funds: CASH, city: 'Calgary', owned: [], ledger: [] },
      accounting: {
        openedAt: '2026-01-01T00:00:00.000Z',
        journal: [
          { id: 'JE-0002', key: 'bankimp:BI-1', date: today, at: `${today}T00:00:00.000Z`, memo: 'Statement deposit', ref: 'BANK', source: 'import', lines: [{ code: '1000', dr: 500, cr: 0 }, { code: '4300', dr: 0, cr: 500 }], total: 500 },
          { id: 'JE-0003', key: 'bankimp:BI-2', date: today, at: `${today}T00:00:00.000Z`, memo: 'Statement software', ref: 'BANK', source: 'import', lines: [{ code: '6100', dr: 210, cr: 0 }, { code: '1000', dr: 0, cr: 210 }], total: 210 },
        ],
        expenses: [{ id: 'EX-1', at: today, amount: 1000, category: 'Software', gstAmount: 50, vendor: 'Tools Co' }],
        trips: [{ id: 'TR-1', at: today, fuel: 100, meals: 0, lodging: 0, other: 0 }],
        supplierPayments: [{ id: 'SP-1', at: today, amount: 1000, supplier: 'Roof Mart' }],
        overhead: {
          bills: [{ id: 'B1', amount: 105, code: '6100', gst: true, active: true }],
          months: { '2026-11': { at: '2026-11-30T00:00:00.000Z' } },
          salary: {},
          cra: {},
          gst: { '2026-P5': { amount: REMITTED_NET, collected: REMITTED_COLLECTED, itc: REMITTED_ITC, due: '2026-07-31' } },
        },
        loans: [],
      },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 300)}`);

/* The office's own ledger covers the whole office. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.cash && ledger.gst, 'the office answered no cash and no tax with the first page');
const cash = ledger.cash.bySource;
const money2 = (value) => value.toLocaleString('en-CA');
const close = (got, want, what) => assert.equal(Math.round(Number(got) * 100) / 100, Math.round(want * 100) / 100, `the office adds up ${got} ${what}, not ${want}`);
close(cash.receipt, RECEIPTS, 'of customer receipts');
close(cash.payout, -PAYOUTS, 'of crew and supplier payments');
close(cash.expense, -1050, 'of expenses');
close(cash.trip, -105, 'of trips');
close(cash.office, -105, 'of overhead bills');
close(cash.import, 290, 'in statement feed lines');
close(cash.sales, -400, 'of sales desk money');
close(cash.reimbursement, -200, 'of receipts paid back');
close(cash.dispute, -105, 'of customer credits');
close(cash['Tax account'], -REMITTED_NET, 'of GST remittances');
close(cash.opening, OPENING, 'of opening cash');
close(ledger.cash.total, CASH, 'of cash movement');
close(ledger.gst.collected, COLLECTED, 'of GST collected');
close(ledger.gst.itc, ITC, 'of input tax credits');
/* The cash the paper adds up is the cash account, so the two can never part. */
const cashAccount = ledger.accounts['1000'] || { dr: 0, cr: 0 };
close(cashAccount.dr - cashAccount.cr, CASH, 'in account 1000');
const gstAccount = ledger.accounts['2100'] || { dr: 0, cr: 0 };
close(gstAccount.cr - gstAccount.dr, COLLECTED, 'in the GST collected account');
const itcAccount = ledger.accounts['1200'] || { dr: 0, cr: 0 };
close(itcAccount.dr - itcAccount.cr, ITC, 'in the input tax credit account');
console.log(`the office adds up $${money2(CASH)} of cash by source, $${money2(COLLECTED)} of GST and $${money2(ITC)} of credits`);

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

  const money3 = (value) => `\\$${money2(value)}(?:\\.00)?`;
  const need = (text, pattern, what) => assert.match(text, pattern, `the sheet does not show ${what}: ${JSON.stringify(text.slice(0, 900))}`);

  /* The cash flow is a workpaper, opened from the sheets tab. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const tab = page.locator('[data-action="acct-tab"][data-id="sheets"]');
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  let onTab = false;
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('#app .card-head h3')).map((x) => x.innerText.trim()).join(' | '));
    if (/What is in the file/i.test(heads)) {
      onTab = true;
      break;
    }
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(onTab, 'the spreadsheets tab did not open');
  const paper = page.locator('[data-action="acct-sheet"][data-id="wp-cf"]');
  await paper.waitFor({ timeout: 30_000 });
  await paper.click();
  let sheetText = '';
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    sheetText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Cash flow/i.test(sheetText) && /Customer receipts/i.test(sheetText) && /Statement feed\s*\$290/i.test(sheetText)) break;
    await paper.click().catch(() => null);
    await sleep(1_000);
  }
  need(sheetText, new RegExp(`Customer receipts\\s*${money3(RECEIPTS)}`, 'i'), `$${money2(RECEIPTS)} of customer receipts`);
  need(sheetText, new RegExp(`Contractor payouts\\s*(?:\\(|[-\\u2212])?${money3(PAYOUTS)}\\)?`, 'i'), `$${money2(PAYOUTS)} of crew and supplier payments`);
  need(sheetText, new RegExp(`Statement feed\\s*${money3(290)}`, 'i'), `$290 of statement feed money`);
  need(sheetText, new RegExp(`Sales desk\\s*(?:\\(|[-\\u2212])?${money3(400)}\\)?`, 'i'), `$400 of sales desk money out`);
  need(sheetText, new RegExp(`Receipts paid back\\s*(?:\\(|[-\\u2212])?${money3(200)}\\)?`, 'i'), `$200 of receipts paid back`);
  need(sheetText, new RegExp(`Customer credits & refunds\\s*(?:\\(|[-\\u2212])?${money3(105)}\\)?`, 'i'), `$105 of customer credits`);
  need(sheetText, new RegExp(`Opening cash\\s*${money3(OPENING)}`, 'i'), `$${money2(OPENING)} of opening cash`);
  need(sheetText, new RegExp(`Closing cash\\s*${money3(CASH)}`, 'i'), `$${money2(CASH)} of closing cash`);
  assert.ok(!/Cash the office does not post yet\s*(?:\(|[-\u2212]?\$)/i.test(sheetText), `the cash flow carries a line for cash the office does not post: ${JSON.stringify(sheetText.slice(0, 900))}`);
  assert.ok(sheetText.includes('added up by the office over every invoice and job it holds'), `the cash flow does not say every line is the office's: ${JSON.stringify(sheetText.slice(0, 900))}`);
  console.log(`the cash flow shows $${money2(RECEIPTS)} of receipts, $${money2(PAYOUTS)} of payouts and $${money2(CASH)} of closing cash`);

  /* The GST position carries the tax from the same entries. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const overview = page.locator('[data-action="acct-tab"][data-id="overview"]');
  await overview.waitFor({ timeout: 60_000 });
  await overview.click().catch(() => null);
  let booksPage = '';
  for (let waited = 0; waited < 60_000; waited += 1_000) {
    booksPage = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/GST owing/i.test(booksPage)) break;
    await overview.click().catch(() => null);
    await sleep(1_000);
  }
  need(booksPage, new RegExp(`GST owing\\s*${money3(NET)}`, 'i'), `$${money2(NET)} of GST owing`);
  need(booksPage, new RegExp(`GST collected \\(5%\\)\\s*${money3(COLLECTED)}`, 'i'), `$${money2(COLLECTED)} of GST collected`);
  need(booksPage, new RegExp(`Input tax credits\\s*${money3(ITC)}`, 'i'), `$${money2(ITC)} of input tax credits`);
  need(booksPage, new RegExp(`Net remittance\\s*${money3(NET)}`, 'i'), `$${money2(NET)} of net remittance`);
  assert.ok(booksPage.includes('plus the tax on every bill, trip and expense the office holds'), `the GST position does not say the tax comes from every record: ${JSON.stringify(booksPage.slice(0, 700))}`);
  console.log(`the GST position shows $${money2(COLLECTED)} collected, $${money2(ITC)} of credits and $${money2(NET)} owing`);

  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`every figure read from ${held.size} of ${COUNT} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact cash and GST passed: every line of both papers comes from the office');
