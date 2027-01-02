// The statement duplicate check comes from the office, so a second phone cannot
// post the same statement line again.
//
//   node scripts/test-exact-statement-dupes.mjs
//
// The duplicate check read the hashes this phone had saved in its own copy of
// the books, and the "already in the books" check skipped statement entries on
// purpose. A line another phone had posted was therefore new here, and a second
// phone could post it a second time: the office ended up with two entries for
// one bank line. The office now names every statement line it holds, by the day,
// the amount with its sign and the first 40 characters of the words, and a phone
// asks that list before it posts.
//
// This check puts one $500 statement line in an office the way a phone posted it
// before this build, with no saved hash beside it. It imports the same statement
// on one phone and posts a $250 line, then opens the same statement on a second
// fresh phone and reads both lines there.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3497;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-statement-dupes-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactStatement2026!';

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

/* One statement the office has already been posted: a $500 deposit. It is a
   statement entry with no saved hash, which is what an office written by an
   older build holds, or by two phones posting at the same moment. */
const today = new Date().toISOString().slice(0, 10);
const at = `${today}T00:00:00.000Z`;
const FUNDS = 10000;
const HELD = 500;
const NEW = 250;
const OLD_NAME = `${today}|${HELD}|Exact Statement Deposit`;
const NEW_NAME = `${today}|${NEW}|Exact New Coffee`;
const CASH_IN = HELD + NEW;
const CSV = `Date,Description,Amount\n${today},Exact Statement Deposit,${HELD}\n${today},Exact New Coffee,${NEW}\n`;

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
          { id: 'JE-0001', key: 'bankimp:BI-OLD', date: today, at, memo: 'Exact Statement Deposit', ref: 'BANK', source: 'import', lines: [{ code: '1000', dr: HELD, cr: 0 }, { code: '4300', dr: 0, cr: HELD }], total: HELD },
        ],
        bankPosted: {},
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

/* The office names the statement line it holds, though no phone wrote a name
   beside it: the name is the day, the cash and the words. */
const money2 = (value) => value.toLocaleString('en-CA');
const close = (got, want, what) => assert.equal(Math.round(Number(got) * 100) / 100, Math.round(want * 100) / 100, `the office adds up ${got} ${what}, not ${want}`);
const readFeed = async () => {
  const lean = await (await api('/state?lean=1')).json();
  return lean.sums || {};
};
let sums = await readFeed();
assert.ok(sums.feed && Array.isArray(sums.feed.names), `the office answers no statement feed with the first page: ${JSON.stringify(Object.keys(sums))}`);
assert.ok(sums.feed.names.includes(OLD_NAME), `the office does not name the statement line it holds: ${JSON.stringify(sums.feed.names)}`);
assert.equal(Number(sums.feed.lines), 1, `the office counts ${sums.feed.lines} statement lines, not 1`);
console.log(`the office names the $${money2(HELD)} statement line it already holds`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const signIn = async (page) => {
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
  assert.ok(await open(), 'the office did not open after signing in');
  await sleep(6_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 3000, { timeout: 60_000 }).catch(() => null);
};
/* The banking tab of the accounting book, with a statement opened on it. */
const bankWithStatement = async (page) => {
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const tab = page.locator('[data-action="acct-tab"][data-id="banking"]').first();
  await tab.waitFor({ timeout: 60_000 });
  let text = '';
  for (let waited = 0; waited < 45_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Import a bank statement/i.test(text)) break;
    await tab.click().catch(() => null);
    await sleep(1_000);
  }
  assert.match(text, /Import a bank statement/i, `the banking tab did not open: ${JSON.stringify(text.slice(0, 700))}`);
  await page.setInputFiles('#bank-file', { name: 'exact-statement.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
  /* The card head shows the file once the phone has read it. */
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/exact-statement\.csv/i.test(text) && /imported before/i.test(text)) break;
    await sleep(1_000);
  }
  return text;
};
/* The office's own statement entries, read back from the server. */
const officeStatementEntries = async () => {
  const state = await (await api('/state')).json();
  const journal = (state && state.data && state.data.accounting && state.data.accounting.journal) || [];
  return journal.filter((one) => String(one && one.key || '').startsWith('bankimp:'));
};
const waitForOfficeLines = async (count) => {
  for (let waited = 0; waited < 60_000; waited += 1_000) {
    const lines = await officeStatementEntries();
    if (lines.length >= count) return lines;
    await sleep(1_000);
  }
  return officeStatementEntries();
};

try {
  /* Phone one: the statement it opens holds a line the office already has and a
     line that is genuinely new. It posts the new one. */
  const first = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const phoneOne = await first.newPage();
  phoneOne.setDefaultTimeout(60000);
  const errors = [];
  phoneOne.on('pageerror', (err) => errors.push(err.message));
  await signIn(phoneOne);
  let card = await bankWithStatement(phoneOne);
  assert.match(card, /1 new\s*·\s*0 in the books\s*·\s*1 imported before/i, `the first phone does not see the line the office holds as imported before: ${JSON.stringify(card.slice(0, 2600))}`);
  const post = phoneOne.locator('[data-action="acct-bank-import-post"]').first();
  await post.waitFor({ timeout: 30_000 });
  await post.click();
  const posted = await waitForOfficeLines(2);
  assert.equal(posted.length, 2, `the office holds ${posted.length} statement lines after one post, not 2: ${JSON.stringify(posted.map((one) => one.key))}`);
  const fresh = posted.find((one) => one.key !== 'bankimp:BI-OLD');
  assert.ok(fresh && /Exact New Coffee/i.test(String(fresh.memo)), `the office did not keep the new line: ${JSON.stringify(posted.map((one) => one.memo))}`);
  assert.equal(String(fresh.lineName || ''), NEW_NAME, `the office did not keep the name of the new line: ${JSON.stringify(fresh.lineName)}`);
  sums = await readFeed();
  assert.ok(sums.feed.names.includes(NEW_NAME), `the office does not name the line the first phone posted: ${JSON.stringify(sums.feed.names)}`);
  assert.equal(Number(sums.feed.lines), 2, `the office counts ${sums.feed.lines} statement lines, not 2`);
  close(sums.ledger.cash.bySource.import, CASH_IN, 'of statement feed money');
  console.log(`the first phone posts the $${money2(NEW)} line, and the office names $${money2(CASH_IN)} of statement money`);

  /* Phone two: a fresh browser that has never seen this statement. Both lines
     are the office's, so it shows both as imported before and posts nothing. */
  const second = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const phoneTwo = await second.newPage();
  phoneTwo.setDefaultTimeout(60000);
  phoneTwo.on('pageerror', (err) => errors.push(err.message));
  await signIn(phoneTwo);
  card = await bankWithStatement(phoneTwo);
  assert.match(card, /0 new\s*·\s*0 in the books\s*·\s*2 imported before/i, `the second phone does not see both lines as imported before: ${JSON.stringify(card.slice(0, 2600))}`);
  const button = phoneTwo.locator('[data-action="acct-bank-import-post"]').first();
  assert.ok(await button.isDisabled(), 'the second phone can still post lines the office already holds');
  const after = await officeStatementEntries();
  assert.equal(after.length, 2, `the second phone left ${after.length} statement lines in the office, not 2: ${JSON.stringify(after.map((one) => one.key))}`);
  sums = await readFeed();
  close(sums.ledger.cash.bySource.import, CASH_IN, 'of statement feed money after the second phone');
  assert.equal(Number(sums.feed.count), 2, `the office names ${sums.feed.count} statement lines, not 2`);
  console.log(`the second phone shows both lines as imported before and posts nothing: the office still holds $${money2(CASH_IN)} of statement money`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact statement duplicates passed: the office names the lines it holds, so a second phone posts nothing');
