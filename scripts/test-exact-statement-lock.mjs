// The statement post is a real office-side lock, so two phones pressing Post in
// the same second cannot post the same line twice.
//
//   node scripts/test-exact-statement-lock.mjs
//
// The duplicate check a phone makes before posting reads the office's list, but
// it is not a lock: two phones that ask at the same moment both hear "new".
// The office now takes the lock inside the save that writes its own record: a
// new statement entry whose line name the office already holds is dropped, and
// the save answers with the lines it refused and the entry it kept. A line
// another phone saved while this save was on its way is put back, so no save
// can wipe a line another phone just posted.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's post, the way the
//      app retries after a conflict. The office refuses the second copy.
//   2. Two saves for a new line go to the office at the same moment. The office
//      keeps one line, and the other phone is told its copy was refused.
//   3. A real browser presses Post on the $40 line. While its save is on its way,
//      another phone posts the same line to the office. The office keeps one
//      entry, and the browser drops its own copy and shows "Posted on another
//      phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3498;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-statement-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactLock2026!';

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

const today = new Date().toISOString().slice(0, 10);
const at = `${today}T00:00:00.000Z`;
const FUNDS = 10000;
const HELD = 500;
const ONE = 250;
const TEA = 75;
const RACE = 40;
const SEED_NAME = `${today}|${HELD}|Exact Lock Deposit`;
const COFFEE_NAME = `${today}|${ONE}|Exact Lock Coffee`;
const TEA_NAME = `${today}|${TEA}|Exact Lock Tea`;
const RACE_NAME = `${today}|${RACE}|Exact Lock Race`;
const CSV = `Date,Description,Amount\n${today},Exact Lock Race,${RACE}\n`;
const clone = (value) => JSON.parse(JSON.stringify(value));
const statement = (id, key, amount, words, name) => ({
  id, key, date: today, at, memo: words, ref: 'BANK', source: 'import',
  lines: [{ code: '1000', dr: amount, cr: 0 }, { code: '4300', dr: 0, cr: amount }], total: amount, lineName: name,
});
const close = (got, want, what) => assert.equal(Math.round(Number(got) * 100) / 100, Math.round(want * 100) / 100, `the office adds up ${got} ${what}, not ${want}`);
const money2 = (value) => value.toLocaleString('en-CA');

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
          { id: 'JE-0001', key: 'bankimp:BI-OLD', date: today, at, memo: 'Exact Lock Deposit', ref: 'BANK', source: 'import', lines: [{ code: '1000', dr: HELD, cr: 0 }, { code: '4300', dr: 0, cr: HELD }], total: HELD },
        ],
        seq: 1,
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

const readState = async () => (await api('/state')).json();
const readFeed = async () => ((await (await api('/state?lean=1')).json()).sums || {});
const officeLines = async () => {
  const state = await readState();
  const journal = (state && state.data && state.data.accounting && state.data.accounting.journal) || [];
  return journal.filter((one) => String((one && one.key) || '').startsWith('bankimp:'));
};
const saveAccounting = async (accounting, baseRev) => {
  const res = await api('/state', { method: 'PUT', body: JSON.stringify({ partial: true, data: { accounting }, baseRev }) });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's save arrives after the first post ---------- */
  const startState = await readState();
  const startRev = Number(startState.rev);
  const baseBooks = clone(startState.data.accounting);
  assert.equal(baseBooks.version, 16, `the seeded books are version ${baseBooks.version}, not 16`);

  /* Phone one posts the $250 line and saves. */
  const booksOne = clone(baseBooks);
  booksOne.seq = 2;
  booksOne.journal.unshift(statement('JE-0002', 'bankimp:BI-ONE', ONE, 'Exact Lock Coffee', COFFEE_NAME));
  booksOne.bankPosted = { [COFFEE_NAME]: true };
  booksOne.bank = { ...(booksOne.bank || {}), cleared: { 'JE-0002': true } };
  const firstPost = await saveAccounting(booksOne, startRev);
  assert.equal(firstPost.status, 200, `the first phone's post answered ${firstPost.status}: ${JSON.stringify(firstPost.body).slice(0, 200)}`);
  assert.ok(!firstPost.body.locked || !firstPost.body.locked.length, 'the office refused the first phone\'s line');
  let lines = await officeLines();
  assert.equal(lines.length, 2, `the office holds ${lines.length} statement lines after the first post, not 2`);

  /* Phone two asked the office before phone one saved, so its copy holds its own
     entry for the same line, numbered differently. Its save is stale: the office
     answers 409 and the phone merges the office copy in, the way the app does. */
  const booksTwo = clone(baseBooks);
  booksTwo.seq = 7;
  booksTwo.journal.unshift(statement('JE-0007', 'bankimp:BI-TWO', ONE, 'Exact Lock Coffee', COFFEE_NAME));
  booksTwo.bankPosted = { [COFFEE_NAME]: true };
  booksTwo.bank = { ...(booksTwo.bank || {}), cleared: { 'JE-0007': true } };
  const staleSave = await saveAccounting(booksTwo, startRev);
  assert.equal(staleSave.status, 409, `the second phone's stale save answered ${staleSave.status}, not 409`);
  assert.ok(staleSave.body.data && staleSave.body.data.accounting, 'the 409 answer carries no office copy to merge');

  const mergedTwo = clone(staleSave.body.data.accounting);
  mergedTwo.seq = 8;
  mergedTwo.journal.unshift(statement('JE-0007', 'bankimp:BI-TWO', ONE, 'Exact Lock Coffee', COFFEE_NAME));
  mergedTwo.bankPosted = { ...(mergedTwo.bankPosted || {}), [COFFEE_NAME]: true };
  mergedTwo.bank = { ...(mergedTwo.bank || {}), cleared: { ...((mergedTwo.bank && mergedTwo.bank.cleared) || {}), 'JE-0007': true } };
  const retrySave = await saveAccounting(mergedTwo, Number(staleSave.body.rev));
  assert.equal(retrySave.status, 200, `the second phone's retry answered ${retrySave.status}: ${JSON.stringify(retrySave.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(retrySave.body.locked) ? retrySave.body.locked : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} lines on the retry, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].key, 'bankimp:BI-TWO', `the office refused ${lockedOne[0].key}, not the second phone's entry`);
  assert.equal(lockedOne[0].name, COFFEE_NAME, `the locked line names ${lockedOne[0].name}, not ${COFFEE_NAME}`);
  assert.equal(lockedOne[0].heldKey, 'bankimp:BI-ONE', `the office kept ${lockedOne[0].heldKey}, not the first phone's entry`);
  assert.ok(lockedOne[0].entry && lockedOne[0].entry.key === 'bankimp:BI-ONE', 'the office did not answer with the entry it kept');
  lines = await officeLines();
  assert.equal(lines.length, 2, `the office holds ${lines.length} statement lines after the second phone's retry, not 2: ${JSON.stringify(lines.map((one) => one.key))}`);
  assert.ok(!lines.some((one) => one.key === 'bankimp:BI-TWO'), 'the office kept the second phone\'s duplicate entry');
  assert.equal(lines.filter((one) => one.lineName === COFFEE_NAME).length, 1, 'the office holds two entries for the coffee line');
  let sums = await readFeed();
  close(sums.ledger.cash.bySource.import, HELD + ONE, 'of statement money after the second phone\'s retry');
  assert.equal(Number(sums.feed.lines), 2, `the office counts ${sums.feed.lines} statement lines, not 2`);
  console.log(`the second phone's late save is locked: the office keeps one $${money2(ONE)} coffee line and $${money2(HELD + ONE)} of statement money`);

  /* ---------- Part 2: two saves for a new line at the same moment ---------- */
  const raceState = await readState();
  const raceBooks = clone(raceState.data.accounting);
  const phoneA = clone(raceBooks);
  phoneA.seq = 9;
  phoneA.journal.unshift(statement('JE-0003', 'bankimp:BI-TEA-A', TEA, 'Exact Lock Tea', TEA_NAME));
  phoneA.bankPosted = { ...(phoneA.bankPosted || {}), [TEA_NAME]: true };
  const phoneB = clone(raceBooks);
  phoneB.seq = 10;
  phoneB.journal.unshift(statement('JE-0008', 'bankimp:BI-TEA-B', TEA, 'Exact Lock Tea', TEA_NAME));
  phoneB.bankPosted = { ...(phoneB.bankPosted || {}), [TEA_NAME]: true };
  const [answerA, answerB] = await Promise.all([saveAccounting(phoneA, Number(raceState.rev)), saveAccounting(phoneB, Number(raceState.rev))]);
  const answers = [{ key: 'bankimp:BI-TEA-A', books: phoneA, res: answerA }, { key: 'bankimp:BI-TEA-B', books: phoneB, res: answerB }];
  for (const one of answers) {
    if (one.res.status === 409) {
      /* The phone the office sent back merges and saves again, as the app does. */
      const merged = clone(one.res.body.data.accounting);
      merged.seq = Number(merged.seq) + 1;
      merged.journal.unshift(one.books.journal[0]);
      merged.bankPosted = { ...(merged.bankPosted || {}), [TEA_NAME]: true };
      one.retry = await saveAccounting(merged, Number(one.res.body.rev));
    }
  }
  const accepted = answers.filter((one) => one.res.status === 200 && !(Array.isArray(one.res.body.locked) && one.res.body.locked.length));
  const refused = answers.filter((one) => {
    const body = one.retry && one.retry.status === 200 ? one.retry.body : one.res.status === 200 ? one.res.body : {};
    return Array.isArray(body.locked) && body.locked.length === 1 && body.locked[0].name === TEA_NAME;
  });
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment saves, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment saves, not 1`);
  assert.notEqual(accepted[0].key, refused[0].key, 'the same phone both won and lost the tea line');
  assert.equal(refused[0].retry ? refused[0].retry.body.locked[0].heldKey : refused[0].res.body.locked[0].heldKey, accepted[0].key, 'the refused phone is not told which entry the office kept');
  lines = await officeLines();
  assert.equal(lines.length, 3, `the office holds ${lines.length} statement lines after the same-moment saves, not 3: ${JSON.stringify(lines.map((one) => one.key))}`);
  assert.equal(lines.filter((one) => one.lineName === TEA_NAME).length, 1, `the office holds ${lines.filter((one) => one.lineName === TEA_NAME).length} tea entries, not 1`);
  sums = await readFeed();
  close(sums.ledger.cash.bySource.import, HELD + ONE + TEA, 'of statement money after the same-moment saves');
  console.log(`two same-moment saves: the office keeps one $${money2(TEA)} tea line and $${money2(HELD + ONE + TEA)} of statement money`);

  /* ---------- Part 3: a real browser presses Post while another phone posts too ---------- */
  const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const errors = [];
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
    assert.match(text, /Import a bank statement/i, `the banking tab did not open: ${JSON.stringify(text.slice(0, 600))}`);
    await page.waitForLoadState('networkidle').catch(() => null);
    await page.setInputFiles('#bank-file', { name: 'exact-lock.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
    for (let waited = 0; waited < 30_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (/exact-lock\.csv/i.test(text) && /1 new\s*·\s*0 in the books\s*·\s*0 imported before/i.test(text)) break;
      await sleep(1_000);
    }
    assert.match(text, /1 new\s*·\s*0 in the books\s*·\s*0 imported before/i, `the statement did not open as one new line: ${JSON.stringify(text.slice(0, 900))}`);
    return text;
  };
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(err.message));
    await signIn(page);
    await bankWithStatement(page);
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    await page.locator('[data-action="acct-bank-import-post"]').first().click();
    /* The phone has posted the line locally and its save is on its way (the app
       waits a moment before it saves). The other phone posts the same line now. */
    let postedSeen = false;
    for (let waited = 0; waited < 60_000; waited += 100) {
      if (/Statement imported/i.test(await toastText())) { postedSeen = true; break; }
      await sleep(100);
    }
    assert.ok(postedSeen, 'the browser did not post the line before the other phone did');
    const otherState = await readState();
    const otherBooks = clone(otherState.data.accounting);
    otherBooks.journal.unshift(statement('JE-9001', 'bankimp:BI-FIRST', RACE, 'Exact Lock Race', RACE_NAME));
    otherBooks.bankPosted = { ...(otherBooks.bankPosted || {}), [RACE_NAME]: true };
    otherBooks.bank = { ...(otherBooks.bank || {}), cleared: { ...((otherBooks.bank && otherBooks.bank.cleared) || {}), 'JE-9001': true } };
    const otherPost = await saveAccounting(otherBooks, Number(otherState.rev));
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.locked || []).length, 'the office refused the other phone\'s first post');
    const beforeBrowserSave = await officeLines();
    assert.equal(beforeBrowserSave.length, 4, `the office holds ${beforeBrowserSave.length} statement lines after the other phone posted, not 4`);
    /* The browser's save lands after the other phone's post. The office refuses
       its copy of the line and the browser shows it was posted on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 60_000; waited += 200) {
      lastToast = await toastText();
      if (/Posted on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its line was posted on another phone: ${JSON.stringify(lastToast)}`);
    lines = await officeLines();
    assert.equal(lines.length, 4, `the office holds ${lines.length} statement lines after the browser's save, not 4: ${JSON.stringify(lines.map((one) => one.key))}`);
    const raceLines = lines.filter((one) => one.lineName === RACE_NAME);
    assert.equal(raceLines.length, 1, `the office holds ${raceLines.length} race entries, not 1: ${JSON.stringify(raceLines.map((one) => one.key))}`);
    assert.equal(raceLines[0].key, 'bankimp:BI-FIRST', `the office kept ${raceLines[0].key}, not the first phone's entry`);
    await sleep(3_000);
    const after = await officeLines();
    assert.equal(after.length, 4, `a later save put ${after.length - 4} extra statement line(s) in the office`);
    assert.equal(after.filter((one) => one.lineName === RACE_NAME).length, 1, 'a later save put a second race entry in the office');
    sums = await readFeed();
    close(sums.ledger.cash.bySource.import, HELD + ONE + TEA + RACE, 'of statement money after the browser posted');
    assert.equal(Number(sums.feed.lines), 4, `the office counts ${sums.feed.lines} statement lines, not 4`);
    assert.equal(new Set(lines.map((one) => one.lineName)).size, lines.length, 'two statement lines share a name');
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /OPERATING CASH/i, 'the accounting screen did not stay open after the lock');
    console.log(`the browser's late save is locked: the office keeps one $${money2(RACE)} race line and $${money2(HELD + ONE + TEA + RACE)} of statement money, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact statement lock passed: the office refuses a statement line it already holds, so two phones post it once');
