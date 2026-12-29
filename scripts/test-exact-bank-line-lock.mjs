// The typed bank line is a real office-side lock, so two phones cannot post
// the same typed bank line twice.
//
//   node scripts/test-exact-bank-line-lock.mjs
//
// A bank line typed on the Bank register is given a random key on the phone
// that typed it (manual-bank:BT-<random>). Two phones that typed the same line
// sent two keys, so the office kept both lines and the bank register and books
// counted the same money twice. The office now takes the lock inside the save
// that writes its own record: a typed bank line whose day, memo and lines the
// office already holds under another key is refused, and the save answers with
// the line it kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's line, with a
//      different key for the same day, memo and lines. The office refuses the
//      second copy. A different line still stands.
//   2. Two saves for one new bank line go to the office at the same moment. The
//      office keeps one line, and the other phone is told its copy was refused.
//   3. A real browser posts a bank line from the Bank register. While its save
//      is on its way, another phone posts the same line. The office keeps one
//      line, and the browser drops its own copy, keeps the office's line, and
//      shows "Bank line posted on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3509;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-bank-line-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactBankLineLock26!';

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
const AT = `${today}T09:00:00.000Z`;
const FUNDS = 10000;
const FUEL = 300;
const DEPOSIT = 120;
const ICE = 55;
const RACE = 85;
const clone = (value) => JSON.parse(JSON.stringify(value));
const bankLine = (id, key, amount, memo, account = '6200', direction = 'out') => {
  const lines = direction === 'out'
    ? [{ code: account, dr: amount, cr: 0 }, { code: '1000', dr: 0, cr: amount }]
    : [{ code: '1000', dr: amount, cr: 0 }, { code: account, dr: 0, cr: amount }];
  return { id, key, date: today, at: AT, memo, ref: 'BANK', source: 'manual', lines, total: amount };
};
const nameOf = (memo, amount, account = '6200', direction = 'out') => {
  const lines = direction === 'in'
    ? [`1000:${amount}:0`, `${account}:0:${amount}`]
    : [`1000:0:${amount}`, `${account}:${amount}:0`];
  return `bank-line|${today}|${memo.trim().replace(/\s+/g, ' ').toLowerCase()}|${lines.sort().join(';')}`;
};
const close = (got, want, what) => assert.equal(Math.round(Number(got) * 100) / 100, Math.round(want * 100) / 100, `the office adds up ${got} ${what}, not ${want}`);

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
        journal: [],
        seq: 0,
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
const officeBank = async () => {
  const state = await readState();
  const journal = (state && state.data && state.data.accounting && state.data.accounting.journal) || [];
  return journal.filter((one) => String((one && one.key) || '').startsWith('manual-bank:'));
};
const saveAccounting = async (accounting, baseRev) => {
  const res = await api('/state', { method: 'PUT', body: JSON.stringify({ partial: true, data: { accounting }, baseRev }) });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  const startState = await readState();
  const startRev = Number(startState.rev);
  const baseBooks = clone(startState.data.accounting);
  assert.equal(baseBooks.version, 16, `the seeded books are version ${baseBooks.version}, not 16`);

  /* Phone one posts the $300 fuel bank payment and saves. */
  const booksOne = clone(baseBooks);
  booksOne.seq = 1;
  booksOne.journal.unshift(bankLine('JE-0001', 'manual-bank:BT-FUEL-A', FUEL, 'Exact Bank Fuel'));
  const firstPost = await saveAccounting(booksOne, startRev);
  assert.equal(firstPost.status, 200, `the first phone's post answered ${firstPost.status}: ${JSON.stringify(firstPost.body).slice(0, 200)}`);
  assert.ok(!(firstPost.body.lockedBankLines || []).length, `the office refused the first phone's line: ${JSON.stringify(firstPost.body.lockedBankLines || []).slice(0, 300)}`);
  let entries = await officeBank();
  assert.equal(entries.length, 1, `the office holds ${entries.length} typed bank lines after the first post, not 1`);

  /* A different bank line still stands. */
  let state = await readState();
  const otherBooks = clone(state.data.accounting);
  otherBooks.seq = Number(otherBooks.seq) + 1;
  otherBooks.journal.unshift(bankLine('JE-0002', 'manual-bank:BT-DEPOSIT-A', DEPOSIT, 'Exact Bank Deposit', '4300', 'in'));
  const apart = await saveAccounting(otherBooks, Number(state.rev));
  assert.equal(apart.status, 200, `the deposit line's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedBankLines || []).length, `the office refused a different bank line: ${JSON.stringify(apart.body.lockedBankLines || []).slice(0, 300)}`);
  entries = await officeBank();
  assert.equal(entries.length, 2, `the office holds ${entries.length} typed bank lines after the deposit, not 2`);

  /* Phone two asked the office before phone one saved, so its copy holds its own
     fuel line for the same day, memo and lines, keyed differently. Its save is
     stale: the office answers 409 and the phone merges the office copy in, the
     way the app does. */
  const booksTwo = clone(baseBooks);
  booksTwo.seq = 7;
  booksTwo.journal.unshift(bankLine('JE-0007', 'manual-bank:BT-FUEL-B', FUEL, 'Exact Bank Fuel'));
  const staleSave = await saveAccounting(booksTwo, startRev);
  assert.equal(staleSave.status, 409, `the second phone's stale save answered ${staleSave.status}, not 409`);
  assert.ok(staleSave.body.data && staleSave.body.data.accounting, 'the 409 answer carries no office copy to merge');

  const mergedTwo = clone(staleSave.body.data.accounting);
  mergedTwo.seq = 8;
  mergedTwo.journal.unshift(bankLine('JE-0007', 'manual-bank:BT-FUEL-B', FUEL, 'Exact Bank Fuel'));
  const retrySave = await saveAccounting(mergedTwo, Number(staleSave.body.rev));
  assert.equal(retrySave.status, 200, `the second phone's retry answered ${retrySave.status}: ${JSON.stringify(retrySave.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(retrySave.body.lockedBankLines) ? retrySave.body.lockedBankLines : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} bank lines on the retry, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].key, 'manual-bank:BT-FUEL-B', `the office refused ${lockedOne[0].key}, not the second phone's line`);
  assert.equal(lockedOne[0].name, nameOf('Exact Bank Fuel', FUEL), `the locked line is named ${lockedOne[0].name}, not ${nameOf('Exact Bank Fuel', FUEL)}`);
  assert.equal(lockedOne[0].heldKey, 'manual-bank:BT-FUEL-A', `the office kept ${lockedOne[0].heldKey}, not the first phone's line`);
  assert.ok(lockedOne[0].entry && lockedOne[0].entry.key === 'manual-bank:BT-FUEL-A', 'the office did not answer with the line it kept');
  entries = await officeBank();
  assert.equal(entries.length, 2, `the office holds ${entries.length} typed bank lines after the second phone's retry, not 2: ${JSON.stringify(entries.map((one) => one.key))}`);
  assert.ok(!entries.some((one) => one.key === 'manual-bank:BT-FUEL-B'), 'the office kept the second phone\'s duplicate bank line');
  assert.equal(entries.filter((one) => one.memo === 'Exact Bank Fuel').length, 1, 'the office holds two lines for the fuel payment');
  let sums = await readFeed();
  close(sums.ledger.cash.bySource.manual, -(FUEL - DEPOSIT), 'of cash from typed bank lines after the second phone\'s retry');
  assert.equal(Number(sums.ledger.feedLines), 2, `the office counts ${sums.ledger.feedLines} typed bank lines, not 2`);
  console.log(`the second phone's late save is locked: the office keeps one $${FUEL} fuel line and $${FUEL - DEPOSIT} of net bank cash movement`);

  /* ---------- Part 2: two saves for a new bank line at the same moment ---------- */
  state = await readState();
  const raceBooks = clone(state.data.accounting);
  const phoneA = clone(raceBooks);
  phoneA.seq = 9;
  phoneA.journal.unshift(bankLine('JE-0003', 'manual-bank:BT-ICE-A', ICE, 'Exact Bank Ice'));
  const phoneB = clone(raceBooks);
  phoneB.seq = 10;
  phoneB.journal.unshift(bankLine('JE-0008', 'manual-bank:BT-ICE-B', ICE, 'Exact Bank Ice'));
  const [answerA, answerB] = await Promise.all([saveAccounting(phoneA, Number(state.rev)), saveAccounting(phoneB, Number(state.rev))]);
  const answers = [{ key: 'manual-bank:BT-ICE-A', entry: phoneA.journal[0], res: answerA }, { key: 'manual-bank:BT-ICE-B', entry: phoneB.journal[0], res: answerB }];
  for (const one of answers) {
    if (one.res.status === 409) {
      /* The phone the office sent back merges and saves again, as the app does. */
      const merged = clone(one.res.body.data.accounting);
      merged.seq = Number(merged.seq) + 1;
      merged.journal.unshift(one.entry);
      one.retry = await saveAccounting(merged, Number(one.res.body.rev));
    } else {
      assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
    }
  }
  const accepted = answers.filter((one) => one.res.status === 200 && !(Array.isArray(one.res.body.lockedBankLines) && one.res.body.lockedBankLines.length));
  const refused = answers.filter((one) => {
    const body = one.retry && one.retry.status === 200 ? one.retry.body : one.res.status === 200 ? one.res.body : {};
    return Array.isArray(body.lockedBankLines) && body.lockedBankLines.length === 1 && body.lockedBankLines[0].name === nameOf('Exact Bank Ice', ICE);
  });
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment saves, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment saves, not 1`);
  assert.notEqual(accepted[0].key, refused[0].key, 'the same phone both won and lost the ice bank line');
  const refusedBody = refused[0].retry && refused[0].retry.status === 200 ? refused[0].retry.body : refused[0].res.body;
  assert.equal(refusedBody.lockedBankLines[0].heldKey, accepted[0].key, 'the refused phone is not told which bank line the office kept');
  entries = await officeBank();
  assert.equal(entries.length, 3, `the office holds ${entries.length} typed bank lines after the same-moment saves, not 3: ${JSON.stringify(entries.map((one) => one.key))}`);
  assert.equal(entries.filter((one) => one.memo === 'Exact Bank Ice').length, 1, `the office holds ${entries.filter((one) => one.memo === 'Exact Bank Ice').length} ice lines, not 1`);
  sums = await readFeed();
  close(sums.ledger.cash.bySource.manual, -(FUEL - DEPOSIT + ICE), 'of net bank cash movement after the same-moment saves');
  assert.equal(Number(sums.ledger.feedLines), 3, `the office counts ${sums.ledger.feedLines} typed bank lines, not 3`);
  console.log(`two same-moment saves: the office keeps one $${ICE} ice line and $${FUEL - DEPOSIT + ICE} of net bank cash movement`);

  /* ---------- Part 3: a real browser posts a bank line while another phone posts too ---------- */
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
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(err.message));
    let browserLock = [];
    page.on('response', async (res) => {
      if (!/\/api\/state$/.test(res.url()) || res.request().method() !== 'PUT') return;
      try {
        const data = await res.json();
        if (data && Array.isArray(data.lockedBankLines) && data.lockedBankLines.length) browserLock = data.lockedBankLines;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await sleep(2_000);
    const bankTab = page.locator('[data-action="acct-tab"][data-id="banking"]').first();
    await bankTab.waitFor({ timeout: 60_000 });
    let text = '';
    for (let waited = 0; waited < 45_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (/Add transaction/i.test(text)) break;
      await bankTab.click().catch(() => null);
      await sleep(1_000);
    }
    assert.match(text, /Add transaction/i, `the banking tab did not open: ${JSON.stringify(text.slice(0, 600))}`);
    await page.locator('[data-action="acct-bank-open"]').first().click();
    await page.waitForSelector('#modal-root form[data-action="acct-bank-submit"]', { timeout: 15_000 });
    await page.fill('#bank-date', today);
    await page.selectOption('#bank-direction', 'out');
    await page.selectOption('#bank-account', '6200');
    await page.fill('#bank-amount', String(RACE));
    await page.fill('#bank-memo', 'Exact Bank Race');
    await page.locator('#modal-root form[data-action="acct-bank-submit"] button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The phone has posted the line locally and its save is on its way (the app
       waits a moment before it saves). The other phone posts the same line now. */
    let postedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 100) {
      if (/Bank transaction posted/i.test(await toastText())) { postedSeen = true; break; }
      await sleep(100);
    }
    assert.ok(postedSeen, 'the browser did not post the bank line before the other phone did');
    const otherState = await readState();
    const otherBooks = clone(otherState.data.accounting);
    otherBooks.seq = Number(otherBooks.seq) + 1;
    otherBooks.journal.unshift(bankLine('JE-9001', 'manual-bank:BT-RACE-O', RACE, 'Exact Bank Race'));
    const otherPost = await saveAccounting(otherBooks, Number(otherState.rev));
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedBankLines || []).length, `the office refused the other phone's first bank line: ${JSON.stringify(otherPost.body.lockedBankLines || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeBank();
    assert.equal(beforeBrowserSave.length, 4, `the office holds ${beforeBrowserSave.length} typed bank lines after the other phone posted, not 4`);
    /* The browser's save lands after the other phone's post. The office refuses
       its copy of the line and the browser says it was posted on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Bank line posted on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its bank line was posted on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('Exact Bank Race', RACE));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked bank lines for the race line, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].key || '');
    assert.ok(refusedKey && refusedKey !== 'manual-bank:BT-RACE-O', `the office refused ${refusedKey}, not the browser's own line`);
    assert.equal(refusedOne[0].heldKey, 'manual-bank:BT-RACE-O', `the office kept ${refusedOne[0].heldKey}, not the other phone's line`);
    assert.ok(refusedOne[0].entry && refusedOne[0].entry.key === 'manual-bank:BT-RACE-O', 'the office did not answer the browser with the line it kept');
    entries = await officeBank();
    assert.equal(entries.length, 4, `the office holds ${entries.length} typed bank lines after the browser's save, not 4: ${JSON.stringify(entries.map((one) => one.key))}`);
    const raceEntries = entries.filter((one) => one.memo === 'Exact Bank Race');
    assert.equal(raceEntries.length, 1, `the office holds ${raceEntries.length} race lines, not 1: ${JSON.stringify(raceEntries.map((one) => one.key))}`);
    assert.equal(raceEntries[0].key, 'manual-bank:BT-RACE-O', `the office kept ${raceEntries[0].key}, not the other phone's line`);
    await sleep(4_000);
    const after = await officeBank();
    assert.equal(after.length, 4, `a later save put ${after.length - 4} extra typed bank line(s) in the office`);
    assert.equal(after.filter((one) => one.memo === 'Exact Bank Race').length, 1, 'a later save put a second race bank line in the office');
    sums = await readFeed();
    close(sums.ledger.cash.bySource.manual, -(FUEL - DEPOSIT + ICE + RACE), 'of net bank cash movement after the browser posted');
    assert.equal(Number(sums.ledger.feedLines), 4, `the office counts ${sums.ledger.feedLines} typed bank lines, not 4`);
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /JE-9001/, 'the browser did not take the office\'s bank line after the lock');
    assert.match(screen, /Exact Bank Race/, 'the bank register did not stay open on the race line after the lock');
    console.log(`the browser's late save is locked: the office keeps one $${RACE} race line and $${FUEL - DEPOSIT + ICE + RACE} of net bank cash movement, and the browser takes the office's line and is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact bank line lock passed: the office refuses a typed bank line it already holds, so two phones post it once');
