// The manual reversals and the keys of a saved bank statement are posted by the
// office, like the rest of the ledger, and no paper depends on this device.
//
//   node scripts/test-exact-manual-reversals.mjs
//
// A manual journal entry was posted by the office, but its reversal was not: the
// office read only keys that start "manual:" and a reversal is saved as
// "manual-rev:". The reversal therefore lived on the phone that typed it. The
// cash flow and the GST position added up the office ledger and left the
// reversal out, so the cash flow grew a line for cash the office did not post.
// The statement feed and the typed bank lines were already the office's; this
// check holds them there too.
//
// This check puts a $1,000 manual entry, its reversal, a $500 statement line and
// a $200 typed bank line in an office, signs in on a fresh browser, and reads
// the cash flow and the profit and loss.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3496;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-manual-reversals-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactReversal2026!';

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

/* One month of the books: $10,000 in the bank, a $1,000 tools bill typed as a
   manual entry, the reversal of it, $500 in from a saved statement and $200 out
   as a typed bank line. Every entry has already been saved by the office. */
const today = new Date().toISOString().slice(0, 10);
const at = `${today}T00:00:00.000Z`;
const FUNDS = 10000;
const TOOLS = 1000;
const DEPOSIT = 500;
const FUEL = 200;
const OPENING = FUNDS - (DEPOSIT - TOOLS + TOOLS - FUEL);
const CASH = FUNDS;
const REVENUE = DEPOSIT;
const EXPENSE = FUEL;
const NET = REVENUE - EXPENSE;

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
      invoices: [],
      roofing: { workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], weatherCity: 'Calgary' },
      store: { funds: FUNDS, city: 'Calgary', owned: [], ledger: [] },
      accounting: {
        version: 16,
        openedAt: '2026-01-01T00:00:00.000Z',
        journal: [
          { id: 'JE-0001', key: 'manual:MJE-1', date: today, at, memo: 'Tools for the crew', ref: 'MANUAL', source: 'manual', lines: [{ code: '6100', dr: TOOLS, cr: 0 }, { code: '1000', dr: 0, cr: TOOLS }], total: TOOLS },
          { id: 'JE-0002', key: 'manual-rev:JE-0001', date: today, at, memo: 'Reversal of JE-0001 \\u2014 Tools for the crew', ref: 'JE-0001', source: 'manual-reversal', lines: [{ code: '6100', dr: 0, cr: TOOLS }, { code: '1000', dr: TOOLS, cr: 0 }], total: TOOLS },
          { id: 'JE-0003', key: 'bankimp:BI-1', date: today, at, memo: 'Statement deposit', ref: 'BANK', source: 'import', lines: [{ code: '1000', dr: DEPOSIT, cr: 0 }, { code: '4300', dr: 0, cr: DEPOSIT }], total: DEPOSIT },
          { id: 'JE-0004', key: 'manual-bank:BT-1', date: today, at, memo: 'Typed fuel payment', ref: 'BANK', source: 'manual', lines: [{ code: '6200', dr: FUEL, cr: 0 }, { code: '1000', dr: 0, cr: FUEL }], total: FUEL },
        ],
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

/* The office posts the reversal, so its ledger carries it by name. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.cash, 'the office answered no cash with the first page');
const money2 = (value) => value.toLocaleString('en-CA');
const close = (got, want, what) => assert.equal(Math.round(Number(got) * 100) / 100, Math.round(want * 100) / 100, `the office adds up ${got} ${what}, not ${want}`);
const cash = ledger.cash.bySource;
close(cash['manual-reversal'], TOOLS, 'of manual reversals');
close(cash.import, DEPOSIT, 'of statement feed money');
close(cash.manual, -(TOOLS + FUEL), 'of typed journal entries and typed bank lines');
close(cash.opening, OPENING, 'of opening cash');
close(ledger.cash.total, CASH, 'of cash movement');
const tools = ledger.accounts['6100'] || { dr: 0, cr: 0 };
close(tools.dr - tools.cr, 0, 'in the tools account');
const fuel = ledger.accounts['6200'] || { dr: 0, cr: 0 };
close(fuel.dr - fuel.cr, EXPENSE, 'in the fuel account');
const other = ledger.accounts['4300'] || { dr: 0, cr: 0 };
close(other.cr - other.dr, REVENUE, 'in other revenue');
assert.equal(Number(ledger.reversals), 1, 'the office does not count the reversal it posted');
assert.ok(Array.isArray(ledger.posted) && ledger.posted.includes('manual-rev:JE-0001'), 'the office does not name the reversal key it posted');
assert.ok(ledger.posted.includes('bankimp:BI-1') && ledger.posted.includes('manual-bank:BT-1'), 'the office does not name the statement keys it posted');
console.log(`the office posts $${money2(TOOLS)} of reversals, $${money2(DEPOSIT)} of statement feed and $${money2(OPENING)} of opening cash`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
  assert.ok(await open(), 'the office did not open after signing in');
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 3000, { timeout: 60_000 }).catch(() => null);

  const money3 = (value) => `\\$${money2(Math.abs(value))}(?:\\.00)?`;
  const openTab = async (id, ready) => {
    await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await sleep(2_000);
    const tab = page.locator(`[data-action="acct-tab"][data-id="${id}"]`).first();
    await tab.waitFor({ timeout: 60_000 });
    let text = '';
    for (let waited = 0; waited < 45_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (ready.test(text)) return text;
      await tab.click().catch(() => null);
      await sleep(1_000);
    }
    return text;
  };

  /* The cash flow workpaper prints the reversal as its own line. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const sheets = page.locator('[data-action="acct-tab"][data-id="sheets"]').first();
  await sheets.waitFor({ timeout: 60_000 });
  let onTab = false;
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('#app .card-head h3')).map((x) => x.innerText.trim()).join(' | '));
    if (/What is in the file/i.test(heads)) { onTab = true; break; }
    await sheets.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(onTab, `the spreadsheets tab did not open: ${JSON.stringify((await page.evaluate(() => document.querySelector('#app')?.innerText || '')).slice(0, 700))} | ${errors.join(' | ')}`);
  const paper = page.locator('[data-action="acct-sheet"][data-id="wp-cf"]');
  await paper.waitFor({ timeout: 30_000 });
  let sheetText = '';
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    sheetText = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (new RegExp(`Manual reversals\\s*${money3(TOOLS)}`, 'i').test(sheetText) && new RegExp(`Closing cash\\s*${money3(CASH)}`, 'i').test(sheetText)) break;
    await paper.click().catch(() => null);
    await sleep(1_000);
  }
  assert.match(sheetText, new RegExp(`Manual reversals\\s*${money3(TOOLS)}`, 'i'), `the cash flow does not print the reversal: ${JSON.stringify(sheetText.slice(0, 900))}`);
  assert.match(sheetText, new RegExp(`Statement feed\\s*${money3(DEPOSIT)}`, 'i'), `the cash flow does not print the statement feed: ${JSON.stringify(sheetText.slice(0, 900))}`);
  assert.match(sheetText, new RegExp(`Typed journal entries\\s*(?:\\(|[-\\u2212])${money3(TOOLS + FUEL)}\\)?`, 'i'), `the cash flow does not print the typed entries: ${JSON.stringify(sheetText.slice(0, 900))}`);
  assert.match(sheetText, new RegExp(`Opening cash\\s*${money3(OPENING)}`, 'i'), `the cash flow does not print the opening cash: ${JSON.stringify(sheetText.slice(0, 900))}`);
  assert.match(sheetText, new RegExp(`Closing cash\\s*${money3(CASH)}`, 'i'), `the cash flow does not print the closing cash: ${JSON.stringify(sheetText.slice(0, 900))}`);
  assert.ok(!/Cash the office does not post yet\s*(?:\(|[-\u2212]?\$)/i.test(sheetText), `the cash flow still carries cash the office does not post: ${JSON.stringify(sheetText.slice(0, 900))}`);
  console.log(`the cash flow shows $${money2(TOOLS)} of reversals, $${money2(DEPOSIT)} of statement feed and $${money2(CASH)} of closing cash`);

  /* The reversal cancels the tools bill, so the profit and loss is the $500
     deposit less the $200 of fuel. */
  const plText = await openTab('pl', new RegExp(`Net income\\s*${money3(NET)}`, 'i'));
  assert.match(plText, new RegExp(`Net income\\s*${money3(NET)}`, 'i'), `the profit and loss does not net the reversal: ${JSON.stringify(plText.slice(0, 900))}`);
  assert.ok(!/6100 \\xB7 Software, tools & office/i.test(plText), `the profit and loss still carries the tools bill the reversal cancelled: ${JSON.stringify(plText.slice(0, 900))}`);
  console.log(`the profit and loss shows $${money2(NET)} of net income with the reversal in it`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact manual reversals passed: the reversals and the statement keys come from the office');
