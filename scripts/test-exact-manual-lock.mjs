// The manual journal entry is a real office-side lock, so two phones cannot
// post the same typed entry twice.
//
//   node scripts/test-exact-manual-lock.mjs
//
// A manual journal entry is typed by hand and given a random key on the phone
// that typed it (manual:MJE-<random>). Two phones that typed the same entry
// sent two keys, so the office kept both entries and the ledger counted the
// same adjustment twice. The office now takes the lock inside the save that
// writes its own record: a manual entry whose day, memo and lines the office
// already holds under another key is refused, and the save answers with the
// entry it kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's entry, with a
//      different key for the same day, memo and lines. The office refuses the
//      second copy. A different entry still stands.
//   2. Two saves for one new entry go to the office at the same moment. The
//      office keeps one entry, and the other phone is told its copy was refused.
//   3. A real browser posts a manual journal entry from the journal tab. While
//      its save is on its way, another phone posts the same entry. The office
//      keeps one entry, and the browser drops its own copy, keeps the office's
//      entry, and shows "Entry posted on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3508;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-manual-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactManualLock26!';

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
const TOOLS = 500;
const FUEL = 75;
const ICE = 40;
const RACE = 65;
const clone = (value) => JSON.parse(JSON.stringify(value));
const manual = (id, key, amount, memo, account = '6200') => ({
  id,
  key,
  date: today,
  at: AT,
  memo,
  ref: 'MANUAL',
  source: 'manual',
  lines: [{ code: account, dr: amount, cr: 0 }, { code: '1000', dr: 0, cr: amount }],
  total: amount,
});
const nameOf = (memo, amount, account) => {
  const lines = [`1000:0:${amount}`, `${account}:${amount}:0`].sort().join(';');
  return `manual|${today}|${memo.trim().replace(/\s+/g, ' ').toLowerCase()}|${lines}`;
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
const officeManual = async () => {
  const state = await readState();
  const journal = (state && state.data && state.data.accounting && state.data.accounting.journal) || [];
  return journal.filter((one) => String((one && one.key) || '').startsWith('manual:'));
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

  /* Phone one posts the $500 tools entry and saves. */
  const booksOne = clone(baseBooks);
  booksOne.seq = 1;
  booksOne.journal.unshift(manual('JE-0001', 'manual:MJE-TOOLS-A', TOOLS, 'Exact Lock Tools', '6100'));
  const firstPost = await saveAccounting(booksOne, startRev);
  assert.equal(firstPost.status, 200, `the first phone's post answered ${firstPost.status}: ${JSON.stringify(firstPost.body).slice(0, 200)}`);
  assert.ok(!(firstPost.body.lockedJournal || []).length, `the office refused the first phone's entry: ${JSON.stringify(firstPost.body.lockedJournal || []).slice(0, 300)}`);
  let entries = await officeManual();
  assert.equal(entries.length, 1, `the office holds ${entries.length} manual entries after the first post, not 1`);

  /* A different entry still stands. */
  let state = await readState();
  const otherBooks = clone(state.data.accounting);
  otherBooks.seq = Number(otherBooks.seq) + 1;
  otherBooks.journal.unshift(manual('JE-0002', 'manual:MJE-FUEL-A', FUEL, 'Exact Lock Fuel'));
  const apart = await saveAccounting(otherBooks, Number(state.rev));
  assert.equal(apart.status, 200, `the fuel entry's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedJournal || []).length, `the office refused a different entry: ${JSON.stringify(apart.body.lockedJournal || []).slice(0, 300)}`);
  entries = await officeManual();
  assert.equal(entries.length, 2, `the office holds ${entries.length} manual entries after the fuel post, not 2`);

  /* Phone two asked the office before phone one saved, so its copy holds its own
     entry for the same day, memo and lines, keyed differently. Its save is
     stale: the office answers 409 and the phone merges the office copy in, the
     way the app does. */
  const booksTwo = clone(baseBooks);
  booksTwo.seq = 7;
  booksTwo.journal.unshift(manual('JE-0007', 'manual:MJE-TOOLS-B', TOOLS, 'Exact Lock Tools', '6100'));
  const staleSave = await saveAccounting(booksTwo, startRev);
  assert.equal(staleSave.status, 409, `the second phone's stale save answered ${staleSave.status}, not 409`);
  assert.ok(staleSave.body.data && staleSave.body.data.accounting, 'the 409 answer carries no office copy to merge');

  const mergedTwo = clone(staleSave.body.data.accounting);
  mergedTwo.seq = 8;
  mergedTwo.journal.unshift(manual('JE-0007', 'manual:MJE-TOOLS-B', TOOLS, 'Exact Lock Tools', '6100'));
  const retrySave = await saveAccounting(mergedTwo, Number(staleSave.body.rev));
  assert.equal(retrySave.status, 200, `the second phone's retry answered ${retrySave.status}: ${JSON.stringify(retrySave.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(retrySave.body.lockedJournal) ? retrySave.body.lockedJournal : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} journal entries on the retry, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].key, 'manual:MJE-TOOLS-B', `the office refused ${lockedOne[0].key}, not the second phone's entry`);
  assert.equal(lockedOne[0].name, nameOf('Exact Lock Tools', TOOLS, '6100'), `the locked entry is named ${lockedOne[0].name}, not ${nameOf('Exact Lock Tools', TOOLS, '6100')}`);
  assert.equal(lockedOne[0].heldKey, 'manual:MJE-TOOLS-A', `the office kept ${lockedOne[0].heldKey}, not the first phone's entry`);
  assert.ok(lockedOne[0].entry && lockedOne[0].entry.key === 'manual:MJE-TOOLS-A', 'the office did not answer with the entry it kept');
  entries = await officeManual();
  assert.equal(entries.length, 2, `the office holds ${entries.length} manual entries after the second phone's retry, not 2: ${JSON.stringify(entries.map((one) => one.key))}`);
  assert.ok(!entries.some((one) => one.key === 'manual:MJE-TOOLS-B'), 'the office kept the second phone\'s duplicate entry');
  assert.equal(entries.filter((one) => one.memo === 'Exact Lock Tools').length, 1, 'the office holds two entries for the tools adjustment');
  let sums = await readFeed();
  close(sums.ledger.cash.bySource.manual, -(TOOLS + FUEL), 'of cash from manual entries after the second phone\'s retry');
  assert.equal(Number(sums.ledger.manual), 2, `the office counts ${sums.ledger.manual} manual entries, not 2`);
  console.log(`the second phone's late save is locked: the office keeps one $${TOOLS} tools entry and $${TOOLS + FUEL} of manual cash movement`);

  /* ---------- Part 2: two saves for a new entry at the same moment ---------- */
  state = await readState();
  const raceBooks = clone(state.data.accounting);
  const phoneA = clone(raceBooks);
  phoneA.seq = 9;
  phoneA.journal.unshift(manual('JE-0003', 'manual:MJE-ICE-A', ICE, 'Exact Lock Ice'));
  const phoneB = clone(raceBooks);
  phoneB.seq = 10;
  phoneB.journal.unshift(manual('JE-0008', 'manual:MJE-ICE-B', ICE, 'Exact Lock Ice'));
  const [answerA, answerB] = await Promise.all([saveAccounting(phoneA, Number(state.rev)), saveAccounting(phoneB, Number(state.rev))]);
  const answers = [{ key: 'manual:MJE-ICE-A', entry: phoneA.journal[0], res: answerA }, { key: 'manual:MJE-ICE-B', entry: phoneB.journal[0], res: answerB }];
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
  const accepted = answers.filter((one) => one.res.status === 200 && !(Array.isArray(one.res.body.lockedJournal) && one.res.body.lockedJournal.length));
  const refused = answers.filter((one) => {
    const body = one.retry && one.retry.status === 200 ? one.retry.body : one.res.status === 200 ? one.res.body : {};
    return Array.isArray(body.lockedJournal) && body.lockedJournal.length === 1 && body.lockedJournal[0].name === nameOf('Exact Lock Ice', ICE, '6200');
  });
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment saves, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment saves, not 1`);
  assert.notEqual(accepted[0].key, refused[0].key, 'the same phone both won and lost the ice entry');
  const refusedBody = refused[0].retry && refused[0].retry.status === 200 ? refused[0].retry.body : refused[0].res.body;
  assert.equal(refusedBody.lockedJournal[0].heldKey, accepted[0].key, 'the refused phone is not told which entry the office kept');
  entries = await officeManual();
  assert.equal(entries.length, 3, `the office holds ${entries.length} manual entries after the same-moment saves, not 3: ${JSON.stringify(entries.map((one) => one.key))}`);
  assert.equal(entries.filter((one) => one.memo === 'Exact Lock Ice').length, 1, `the office holds ${entries.filter((one) => one.memo === 'Exact Lock Ice').length} ice entries, not 1`);
  sums = await readFeed();
  close(sums.ledger.cash.bySource.manual, -(TOOLS + FUEL + ICE), 'of manual cash movement after the same-moment saves');
  assert.equal(Number(sums.ledger.manual), 3, `the office counts ${sums.ledger.manual} manual entries, not 3`);
  console.log(`two same-moment saves: the office keeps one $${ICE} ice entry and $${TOOLS + FUEL + ICE} of manual cash movement`);

  /* ---------- Part 3: a real browser posts an entry while another phone posts too ---------- */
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
        if (data && Array.isArray(data.lockedJournal) && data.lockedJournal.length) browserLock = data.lockedJournal;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await sleep(2_000);
    const journalTab = page.locator('[data-action="acct-tab"][data-id="journal"]').first();
    await journalTab.waitFor({ timeout: 60_000 });
    let text = '';
    for (let waited = 0; waited < 45_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (/New journal entry/i.test(text)) break;
      await journalTab.click().catch(() => null);
      await sleep(1_000);
    }
    assert.match(text, /New journal entry/i, `the journal tab did not open: ${JSON.stringify(text.slice(0, 600))}`);
    await page.locator('[data-action="acct-journal-open"]').first().click();
    await page.waitForSelector('#modal-root form[data-action="acct-journal-submit"]', { timeout: 15_000 });
    await page.fill('#je-date', today);
    await page.fill('#je-memo', 'Exact Lock Race');
    await page.selectOption('#je-account-1', '6200');
    await page.fill('#je-dr-1', String(RACE));
    await page.selectOption('#je-account-2', '1000');
    await page.fill('#je-cr-2', String(RACE));
    await page.locator('#modal-root form[data-action="acct-journal-submit"] button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The phone has posted the entry locally and its save is on its way (the app
       waits a moment before it saves). The other phone posts the same entry now. */
    let postedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 100) {
      if (/Journal entry posted/i.test(await toastText())) { postedSeen = true; break; }
      await sleep(100);
    }
    assert.ok(postedSeen, 'the browser did not post the entry before the other phone did');
    const otherState = await readState();
    const otherBooks = clone(otherState.data.accounting);
    otherBooks.seq = Number(otherBooks.seq) + 1;
    otherBooks.journal.unshift(manual('JE-9001', 'manual:MJE-RACE-O', RACE, 'Exact Lock Race'));
    const otherPost = await saveAccounting(otherBooks, Number(otherState.rev));
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedJournal || []).length, `the office refused the other phone's first entry: ${JSON.stringify(otherPost.body.lockedJournal || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeManual();
    assert.equal(beforeBrowserSave.length, 4, `the office holds ${beforeBrowserSave.length} manual entries after the other phone posted, not 4`);
    /* The browser's save lands after the other phone's post. The office refuses
       its copy of the entry and the browser says it was posted on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Entry posted on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its entry was posted on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('Exact Lock Race', RACE, '6200'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked journal entries for the race entry, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].key || '');
    assert.ok(refusedKey && refusedKey !== 'manual:MJE-RACE-O', `the office refused ${refusedKey}, not the browser's own entry`);
    assert.equal(refusedOne[0].heldKey, 'manual:MJE-RACE-O', `the office kept ${refusedOne[0].heldKey}, not the other phone's entry`);
    assert.ok(refusedOne[0].entry && refusedOne[0].entry.key === 'manual:MJE-RACE-O', 'the office did not answer the browser with the entry it kept');
    entries = await officeManual();
    assert.equal(entries.length, 4, `the office holds ${entries.length} manual entries after the browser's save, not 4: ${JSON.stringify(entries.map((one) => one.key))}`);
    const raceEntries = entries.filter((one) => one.memo === 'Exact Lock Race');
    assert.equal(raceEntries.length, 1, `the office holds ${raceEntries.length} race entries, not 1: ${JSON.stringify(raceEntries.map((one) => one.key))}`);
    assert.equal(raceEntries[0].key, 'manual:MJE-RACE-O', `the office kept ${raceEntries[0].key}, not the other phone's entry`);
    await sleep(4_000);
    const after = await officeManual();
    assert.equal(after.length, 4, `a later save put ${after.length - 4} extra manual entry(s) in the office`);
    assert.equal(after.filter((one) => one.memo === 'Exact Lock Race').length, 1, 'a later save put a second race entry in the office');
    sums = await readFeed();
    close(sums.ledger.cash.bySource.manual, -(TOOLS + FUEL + ICE + RACE), 'of manual cash movement after the browser posted');
    assert.equal(Number(sums.ledger.manual), 4, `the office counts ${sums.ledger.manual} manual entries, not 4`);
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /JE-9001/, 'the browser did not take the office\'s entry after the lock');
    assert.match(screen, /Exact Lock Race/, 'the journal screen did not stay open on the race entry after the lock');
    console.log(`the browser's late save is locked: the office keeps one $${RACE} race entry and $${TOOLS + FUEL + ICE + RACE} of manual cash movement, and the browser takes the office's entry and is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact manual lock passed: the office refuses a manual journal entry it already holds, so two phones post it once');
