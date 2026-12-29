// The message thread is a real office-side lock, so two phones cannot start the
// same conversation twice.
//
//   node scripts/test-exact-thread-lock.mjs
//
// A conversation started on two phones is given a different thread number on
// each phone (MSG-003, MSG-011...). Two phones that started the same
// conversation with the same person and subject kept two thread rows, so the
// person saw the same conversation twice. The office now takes the lock inside
// the save that writes its own record: a new thread whose person and subject the
// office already holds under another number is refused, and the save answers
// with the thread it kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's thread, with a
//      different number for the same person and subject. The office refuses the
//      second copy. A different subject and a different person stand, and a
//      thread with no subject is not locked.
//   2. Two saves for one new conversation go to the office at the same moment.
//      The office keeps one thread, and the other phone is told its copy was
//      refused.
//   2b. A correction that moves a thread onto a subject the office already holds
//      for that person is refused, and the office keeps its own copy.
//   3. A real browser starts a conversation. While its save is on its way,
//      another phone starts the same conversation with the same person. The
//      office keeps one record, and the browser drops its own thread, keeps the
//      office's thread, and shows "Conversation saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3515;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-thread-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactThreadLock26!';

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

const sales = (id, name, email) => ({
  id,
  name,
  email,
  region: 'Calgary',
  rating: 5,
  reviews: 0,
  dealsMonth: 0,
  revenueMonth: 0,
  bundlesSold: 0,
  subscription: 'active',
  last4: '',
  joined: '2026-01-01',
});
const thread = (id, subject, extra = {}) => ({
  id,
  partyType: 'sales',
  partyId: 'S-01',
  partyName: 'Exact Lock Sales',
  topic: 'Work order',
  subject,
  status: 'Open',
  createdAt: '2026-12-16T10:00:00.000Z',
  updatedAt: '2026-12-16T10:00:00.000Z',
  createdBy: 'Tiger Striped office',
  messages: [
    { id: `MM-${id}`, from: 'admin', at: '2026-12-16T10:00:00.000Z', body: `First message for ${id}`, author: 'Tiger Striped office', photo: '' },
  ],
  ...extra,
});
const nameOf = (subject) => `thread|sales|S-01|${String(subject || '').trim().toLowerCase().replace(/\s+/g, ' ')}`;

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
      customers: [],
      invoices: [],
      staffAccounts: [],
      contractorApplications: [],
      messenger: { threads: [], seeded: true },
      roofing: {
        workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [],
        salesStaff: [sales('S-01', 'Exact Lock Sales', 'sales1@example.com'), sales('S-02', 'Exact Lock Second', 'sales2@example.com')],
        documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
      },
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
const readTotals = async () => {
  const lean = await (await api('/state?lean=1')).json();
  return lean && lean.totals ? lean.totals : {};
};
const officeThreads = async () => {
  const state = await readState();
  const list = state && state.data && state.data.messenger && state.data.messenger.threads;
  return Array.isArray(list) ? list.filter((one) => one && one.id) : [];
};
const saveThreads = async (rows, baseRev, stateForThreads, gone = []) => {
  const currentMessenger = (stateForThreads && stateForThreads.data && stateForThreads.data.messenger) || { threads: [], seeded: true };
  const messenger = { ...currentMessenger, threads: rows, seeded: true };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { messengerThreads: { rows, gone } },
      data: { messenger },
      holding: ['messengerThreads'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveThreads([thread('MSG-2001', 'Exact Lock Conversation')], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedThreads || []).length, `the office refused the first phone's thread: ${JSON.stringify(first.body.lockedThreads || []).slice(0, 300)}`);
  let threads = await officeThreads();
  assert.equal(threads.length, 1, `the office holds ${threads.length} threads after the first save, not 1`);

  /* The same person with a different subject stands. */
  state = await readState();
  const apart = await saveThreads([thread('MSG-2002', 'Different Conversation')], Number(state.rev), state);
  assert.equal(apart.status, 200, `the different-subject save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedThreads || []).length, `the office refused a different subject: ${JSON.stringify(apart.body.lockedThreads || []).slice(0, 300)}`);
  threads = await officeThreads();
  assert.equal(threads.length, 2, `the office holds ${threads.length} threads after the different subject, not 2`);

  /* The same subject with a different person stands. */
  state = await readState();
  const otherPerson = await saveThreads([thread('MSG-2003', 'Exact Lock Conversation', { partyId: 'S-02', partyName: 'Exact Lock Second' })], Number(state.rev), state);
  assert.equal(otherPerson.status, 200, `the other-person save answered ${otherPerson.status}: ${JSON.stringify(otherPerson.body).slice(0, 200)}`);
  assert.ok(!(otherPerson.body.lockedThreads || []).length, `the office refused the same subject to another person: ${JSON.stringify(otherPerson.body.lockedThreads || []).slice(0, 300)}`);
  threads = await officeThreads();
  assert.equal(threads.length, 3, `the office holds ${threads.length} threads after the other person, not 3`);

  /* Phone two started the same conversation on its own, with a different number
     and the subject typed in other case with spaces around it and inside it. */
  state = await readState();
  const late = await saveThreads([thread('MSG-9001', '  EXACT   Lock Conversation ')], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedThreads) ? late.body.lockedThreads : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} threads on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'MSG-9001', `the office refused ${lockedOne[0].id}, not the second phone's thread`);
  assert.equal(lockedOne[0].name, nameOf('Exact Lock Conversation'), `the locked thread is named ${lockedOne[0].name}, not ${nameOf('Exact Lock Conversation')}`);
  assert.equal(lockedOne[0].heldId, 'MSG-2001', `the office kept ${lockedOne[0].heldId}, not the first phone's thread`);
  assert.ok(lockedOne[0].thread && lockedOne[0].thread.id === 'MSG-2001', 'the office did not answer with the thread it kept');
  assert.equal(lockedOne[0].oldThread, null, 'a brand new refused thread came back with an older thread under its number');
  threads = await officeThreads();
  assert.equal(threads.length, 3, `the office holds ${threads.length} threads after the second phone's save, not 3: ${JSON.stringify(threads.map((one) => one.id))}`);
  assert.equal(threads.filter((one) => one.partyId === 'S-01' && String(one.subject || '').trim().toLowerCase() === 'exact lock conversation').length, 1, 'the office holds two copies of the exact conversation');
  let totals = await readTotals();
  assert.equal(Number(totals.messengerThreads), 3, `the office counts ${totals.messengerThreads} threads, not 3`);

  /* A thread with no subject is not named and is never locked. */
  state = await readState();
  const noSubjectOne = await saveThreads([thread('MSG-2004', '')], Number(state.rev), state);
  assert.equal(noSubjectOne.status, 200, `the first no-subject save answered ${noSubjectOne.status}: ${JSON.stringify(noSubjectOne.body).slice(0, 200)}`);
  assert.ok(!(noSubjectOne.body.lockedThreads || []).length, `the office refused a thread with no subject: ${JSON.stringify(noSubjectOne.body.lockedThreads || []).slice(0, 300)}`);
  state = await readState();
  const noSubjectTwo = await saveThreads([thread('MSG-2005', '   ')], Number(state.rev), state);
  assert.equal(noSubjectTwo.status, 200, `the second no-subject save answered ${noSubjectTwo.status}: ${JSON.stringify(noSubjectTwo.body).slice(0, 200)}`);
  assert.ok(!(noSubjectTwo.body.lockedThreads || []).length, `the office refused a second thread with no subject: ${JSON.stringify(noSubjectTwo.body.lockedThreads || []).slice(0, 300)}`);
  threads = await officeThreads();
  assert.equal(threads.length, 5, `the office holds ${threads.length} threads after the no-subject saves, not 5: ${JSON.stringify(threads.map((one) => one.id))}`);
  totals = await readTotals();
  assert.equal(Number(totals.messengerThreads), 5, `the office counts ${totals.messengerThreads} threads after the no-subject saves, not 5`);
  console.log(`the second phone's late save is locked: the office keeps one exact conversation, and threads with no subject are not locked`);

  /* ---------- Part 2: two saves for one new conversation at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = thread('MSG-2006', 'Exact Lock Ice Chat');
  const phoneB = thread('MSG-9004', 'Exact Lock Ice Chat');
  const answers = await Promise.all([
    saveThreads([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveThreads([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedThreads || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedThreads || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment threads, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment threads, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the conversation');
  assert.equal(refused[0].res.body.lockedThreads[0].id, refused[0].row.id, 'the refused phone is not told which thread was refused');
  assert.equal(refused[0].res.body.lockedThreads[0].heldId, accepted[0].row.id, 'the refused phone is not told which thread the office kept');
  assert.equal(refused[0].res.body.lockedThreads[0].name, nameOf('Exact Lock Ice Chat'), 'the refused thread does not name the person and subject');
  threads = await officeThreads();
  assert.equal(threads.length, 6, `the office holds ${threads.length} threads after the same-moment saves, not 6: ${JSON.stringify(threads.map((one) => one.id))}`);
  assert.equal(threads.filter((one) => String(one.subject || '').trim().toLowerCase() === 'exact lock ice chat').length, 1, 'the office holds two ice conversations');
  totals = await readTotals();
  assert.equal(Number(totals.messengerThreads), 6, `the office counts ${totals.messengerThreads} threads after the same-moment saves, not 6`);
  console.log(`two same-moment saves: the office keeps one ice conversation (${accepted[0].row.id}), and counts 6 threads`);

  /* ---------- Part 2b: a correction that moves a thread onto a subject the office already holds for that person ---------- */
  state = await readState();
  const heldNeighbour = threads.find((one) => one.id === 'MSG-2002');
  const movedNeighbour = { ...heldNeighbour, subject: 'Exact Lock Conversation' };
  const move = await saveThreads([movedNeighbour], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedThreads) ? move.body.lockedThreads : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} threads on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'MSG-2002', `the office refused ${movedLock[0].id}, not the corrected thread`);
  assert.equal(movedLock[0].heldId, 'MSG-2001', `the office held ${movedLock[0].heldId}, not the thread already on that subject`);
  assert.equal(movedLock[0].name, nameOf('Exact Lock Conversation'), 'the refused correction does not name the subject it moved to');
  assert.ok(movedLock[0].thread && movedLock[0].thread.id === 'MSG-2001', 'the office did not answer with the thread it kept on that subject');
  assert.ok(movedLock[0].oldThread && movedLock[0].oldThread.id === 'MSG-2002' && movedLock[0].oldThread.subject === 'Different Conversation', 'the office did not answer with its own copy of the corrected thread');
  threads = await officeThreads();
  assert.equal(threads.length, 6, `the office holds ${threads.length} threads after the refused correction, not 6`);
  assert.equal(threads.find((one) => one.id === 'MSG-2002').subject, 'Different Conversation', 'the refused correction changed the neighbour in the office');
  totals = await readTotals();
  assert.equal(Number(totals.messengerThreads), 6, `the office counts ${totals.messengerThreads} threads after the refused correction, not 6`);
  console.log('a correction that moves a thread onto a subject the office already holds for that person is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser starts a conversation while another phone starts the same one ---------- */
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
        if (data && Array.isArray(data.lockedThreads) && data.lockedThreads.length) browserLock = data.lockedThreads;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/messenger/new'; });
    await page.waitForSelector('form[data-action="msg-start"]', { timeout: 60_000 });
    await page.selectOption('#msg-party', 'sales:S-01');
    await page.fill('#msg-subject', 'Exact Lock Race Chat');
    await page.fill('#msg-body', 'Browser started this conversation.');
    await page.locator('form[data-action="msg-start"] button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has started the conversation locally and its save is on its
       way (the app waits a moment before it saves). The other phone starts the
       same conversation now, under its own number. */
    let startedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Conversation started/i.test(await toastText())) { startedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(startedSeen, `the browser did not start the conversation before the other phone started it: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherThread = thread('MSG-RACE-O', 'Exact Lock Race Chat', {
      messages: [
        { id: 'MM-RACE-O', from: 'admin', at: '2026-12-16T10:05:00.000Z', body: 'Other phone started this conversation.', author: 'Tiger Striped office', photo: '' },
      ],
    });
    const otherPost = await saveThreads([otherThread], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedThreads || []).length, `the office refused the other phone's thread: ${JSON.stringify(otherPost.body.lockedThreads || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeThreads();
    assert.equal(beforeBrowserSave.length, 7, `the office holds ${beforeBrowserSave.length} threads after the other phone started one, not 7`);
    /* The browser's save lands after the other phone's. The office refuses its
       thread and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Conversation saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its conversation was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('Exact Lock Race Chat'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked threads for the race conversation, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'MSG-RACE-O', `the office refused ${refusedKey}, not the browser's own thread`);
    assert.equal(refusedOne[0].heldId, 'MSG-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's thread`);
    assert.ok(refusedOne[0].thread && refusedOne[0].thread.id === 'MSG-RACE-O', 'the office did not answer the browser with the thread it kept');
    threads = await officeThreads();
    assert.equal(threads.length, 7, `the office holds ${threads.length} threads after the browser's save, not 7: ${JSON.stringify(threads.map((one) => one.id))}`);
    const raceThreads = threads.filter((one) => one.partyId === 'S-01' && String(one.subject || '').trim().toLowerCase() === 'exact lock race chat');
    assert.equal(raceThreads.length, 1, `the office holds ${raceThreads.length} race conversations, not 1: ${JSON.stringify(raceThreads.map((one) => one.id))}`);
    assert.equal(raceThreads[0].id, 'MSG-RACE-O', `the office kept ${raceThreads[0].id}, not the other phone's thread`);
    await sleep(4_000);
    const after = await officeThreads();
    assert.equal(after.length, 7, `a later save put ${after.length - 7} extra thread(s) in the office`);
    assert.equal(after.filter((one) => one.partyId === 'S-01' && String(one.subject || '').trim().toLowerCase() === 'exact lock race chat').length, 1, 'a later save put a second race conversation in the office');
    totals = await readTotals();
    assert.equal(Number(totals.messengerThreads), 7, `the office counts ${totals.messengerThreads} threads after the browser started one, not 7`);
    /* The browser dropped its own thread and took the office's thread: its
       messenger shows the office's conversation and not its refused number. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    const links = await page.evaluate(() => [...document.querySelectorAll('#app a[href^="#/messenger/"]')].map((a) => a.getAttribute('href')));
    assert.ok(links.includes('#/messenger/MSG-RACE-O'), `the browser's messenger has no link to the office's thread MSG-RACE-O: ${JSON.stringify(links.slice(0, 12))}`);
    assert.ok(!links.includes(`#/messenger/${refusedKey}`), `the browser's messenger still links to its refused thread ${refusedKey}`);
    assert.match(screen, /Exact Lock Race Chat/, 'the messenger did not show the race conversation after the lock');
    assert.match(screen, /Other phone started this conversation\./, 'the messenger did not show the office thread message after the lock');
    assert.ok(!screen.includes('Browser started this conversation.'), 'the messenger still shows the refused browser message');
    console.log(`the browser's late save is locked: the office keeps one race conversation MSG-RACE-O, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact thread lock passed: the office refuses a conversation it already holds by person and subject, so two phones start it once');
