// The owner dashboard's quote conversion, average time to accept, settled job
// profit and margin by trade take their figures from the office.
//
//   node scripts/test-exact-quotes-profit.mjs
//
// Those four parts of the dashboard added up the page of records this device
// held, so a new phone showed a fraction of the profit, the quotes and the trade
// table, and nothing said so. The office adds them up now. This check puts 200
// settled jobs, 50 quotes and 1,200 more invoices in an office, signs in on a
// fresh browser, and reads the owner dashboard while the device holds a page.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3489;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-quotes-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactQuotes2026!';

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

/* 1,200 plain invoices, so the office holds more than one page of them. */
const filler = Array.from({ length: 1200 }, (unused, at) => ({
  id: `INV-${String(at + 1).padStart(4, '0')}`,
  customer: `Customer ${(at % 40) + 1}`,
  total: 500,
  status: 'open',
  amountPaid: 0,
  due: '2030-01-01',
}));

/* 200 settled jobs: 120 roofing and 80 siding. Each job's invoice bills the
   money before GST, so the trade table adds up that amount. */
const jobs = [];
const jobInvoices = [];
for (let at = 0; at < 200; at += 1) {
  const trade = at < 120 ? 'roofing' : 'siding';
  const id = `WO-${String(at + 1).padStart(4, '0')}`;
  jobs.push({
    id,
    trade,
    address: `${at + 1} Test Street`,
    city: 'Edmonton',
    customer: `Customer ${(at % 40) + 1}`,
    status: 'completed',
    estimate: trade === 'roofing' ? 4000 : 2500,
    jobProfit: trade === 'roofing' ? 500 : 300,
    contractorPaidAmount: trade === 'roofing' ? 2000 : 1000,
    contractorPaidAt: '2026-10-20',
    completedAt: '2026-10-19',
  });
  const amount = trade === 'roofing' ? 3000 : 2000;
  jobInvoices.push({
    id: `JINV-${String(at + 1).padStart(4, '0')}`,
    woId: id,
    customer: `Customer ${(at % 40) + 1}`,
    amount,
    total: Math.round(amount * 1.05 * 100) / 100,
    status: 'paid',
    amountPaid: Math.round(amount * 1.05 * 100) / 100,
    issued: '2026-10-01',
    paidAt: '2026-10-20',
  });
}

/* 1,200 quotes reached a customer, 480 were signed three days later. The other
   720 are the money still with customers: 720 × $100 plus 5% GST. The office
   holds more quotes than one page, so the dashboard must not add up the page. */
const estimates = Array.from({ length: 1200 }, (unused, at) => ({
  id: `EST-${String(at + 1).padStart(4, '0')}`,
  quoteId: `Q-${String(at + 1).padStart(4, '0')}`,
  customer: `Customer ${(at % 40) + 1}`,
  address: `${at + 1} Test Street`,
  estimate: 100,
  sentAt: '2026-11-01',
  createdAt: '2026-10-30',
  ...(at < 480 ? { signedAt: '2026-11-04' } : {}),
}));

const trueRevenue = 120 * 3000 + 80 * 2000;
const trueProfit = 120 * 500 + 80 * 300;
const trueLabour = 120 * 2000 + 80 * 1000;
const trueMargin = Math.round(trueProfit / trueRevenue * 100);
const truePipeline = 720 * 100 * 1.05;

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
      invoices: [...filler, ...jobInvoices],
      roofing: { workOrders: jobs, contractors: [], estimates, quotes: [], outsidePartners: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own figures cover every job and every quote it holds. */
const lean = await (await api('/state?lean=1')).json();
const sums = lean.sums || {};
const settled = sums.jobs && sums.jobs.settled;
assert.ok(settled, 'the office answered no settled job figures with the first page');
assert.equal(settled.count, 200, `the office counts ${settled.count} settled jobs, not 200`);
assert.equal(settled.revenue, trueRevenue, `the office adds up $${settled.revenue} of job revenue, not $${trueRevenue}`);
assert.equal(settled.labour, trueLabour, `the office adds up $${settled.labour} of labour paid, not $${trueLabour}`);
assert.equal(settled.profit, trueProfit, `the office adds up $${settled.profit} of profit, not $${trueProfit}`);
assert.ok(settled.byTrade && settled.byTrade.roofing && settled.byTrade.siding, 'the office answered no profit by trade');
assert.equal(settled.byTrade.roofing.jobs, 120, `the office counts ${settled.byTrade.roofing.jobs} roofing jobs, not 120`);
assert.equal(settled.byTrade.roofing.profit, 60000, `the office adds up $${settled.byTrade.roofing.profit} of roofing profit, not $60000`);
assert.equal(settled.byTrade.siding.jobs, 80, `the office counts ${settled.byTrade.siding.jobs} siding jobs, not 80`);
assert.equal(settled.byTrade.siding.revenue, 160000, `the office adds up $${settled.byTrade.siding.revenue} of siding revenue, not $160000`);
assert.equal(settled.byTrade.siding.labour, 80000, `the office adds up $${settled.byTrade.siding.labour} of siding labour, not $80000`);
assert.equal(settled.byTrade.siding.profit, 24000, `the office adds up $${settled.byTrade.siding.profit} of siding profit, not $24000`);
const quotes = sums.estimates || {};
assert.equal(quotes.quoted, 1200, `the office counts ${quotes.quoted} quotes reached a customer, not 1200`);
assert.equal(quotes.signed, 480, `the office counts ${quotes.signed} signed quotes, not 480`);
assert.equal(quotes.pipelineSigning, truePipeline, `the office adds up $${quotes.pipelineSigning} with customers, not $${truePipeline}`);
assert.equal(quotes.acceptDays, 1440, `the office adds up ${quotes.acceptDays} days to accept, not 1440`);
console.log(`the office adds up $${trueProfit.toLocaleString('en-CA')} of profit over 200 settled jobs, $${trueRevenue.toLocaleString('en-CA')} of revenue, and $${truePipeline.toLocaleString('en-CA')} of quotes with customers from 1200 quotes`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const held = { workOrders: new Set(), invoices: new Set(), roofingEstimates: new Set() };
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try {
      const data = JSON.parse(await res.text());
      const lists = (data && data.lists) || {};
      for (const name of Object.keys(held)) {
        const rows = (lists[name] && lists[name].rows) || [];
        for (const row of rows) if (row && row.id) held[name].add(row.id);
      }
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

  const dash = await screen('#/owner-dashboard', /Settled job profit/i);
  const profitNear = dash.slice(Math.max(0, dash.toLowerCase().indexOf('settled job profit') - 40), dash.toLowerCase().indexOf('settled job profit') + 140);
  assert.match(dash, new RegExp(`Settled job profit\\s*\\$${trueProfit.toLocaleString('en-CA')}(\\.00)?`, 'i'), `the dashboard does not show $${trueProfit} of settled profit: ${JSON.stringify(profitNear)}`);
  assert.match(dash, new RegExp(`\\b${settled.count} settled jobs?\\b`, 'i'), 'the dashboard does not show 200 settled jobs');
  assert.match(dash, new RegExp(`\\b${trueMargin}% of job revenue\\b`, 'i'), `the dashboard does not show ${trueMargin}% of job revenue`);
  assert.match(dash, new RegExp(`Quotes with customers\\s*\\$${truePipeline.toLocaleString('en-CA')}(\\.00)?`, 'i'), `the dashboard does not show $${truePipeline} with customers`);
  assert.match(dash, /\b720 open quotes\b/i, 'the dashboard does not show 720 open quotes');
  assert.match(dash, /\b480 of 1200 accepted\b/i, 'the dashboard does not show 480 of 1200 quotes accepted');
  assert.match(dash, /\b40% accepted\b/i, 'the dashboard does not show 40% accepted');
  assert.match(dash, /Average time to accept\s*3 days\b/i, 'the dashboard does not show 3 days to accept');
  assert.match(dash, /Siding \(vinyl\)\s*80\s*\$160,000\.00\s*\$80,000\.00\s*\$24,000\.00\s*15%/i, 'the siding row of the trade table is not the office\'s');
  assert.match(dash, /Roofing\s*120\s*\$360,000\.00\s*\$240,000\.00\s*\$60,000\.00\s*17%/i, 'the roofing row of the trade table is not the office\'s');
  console.log(`the owner dashboard shows $${trueProfit.toLocaleString('en-CA')} of profit over 200 settled jobs at ${trueMargin}%, $${truePipeline.toLocaleString('en-CA')} of quotes with customers from 1200 quotes, and both trade rows`);

  assert.ok(held.workOrders.size > 0 && held.workOrders.size < 200, `the device holds ${held.workOrders.size} of 200 jobs, which is not a page`);
  assert.ok(held.invoices.size > 0 && held.invoices.size < 1300, `the device holds ${held.invoices.size} of 1400 invoices, which is not a page`);
  assert.ok(held.roofingEstimates.size > 0 && held.roofingEstimates.size < 1200, `the device holds ${held.roofingEstimates.size} of 1200 quotes, which is not a page`);
  console.log(`the dashboard read ${held.workOrders.size} of 200 jobs, ${held.invoices.size} of 1400 invoices and ${held.roofingEstimates.size} of 1200 quotes on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact quotes and profit passed: the owner dashboard takes the quotes, the profit and the trade table from the office');
