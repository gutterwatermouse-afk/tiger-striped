// The review is a real office-side lock, so two phones cannot save the same
// review twice.
//
//   node scripts/test-exact-review-lock.mjs
//
// A customer review saved on two phones is given a different review number on
// each phone (REV-1001, REV-1007...). Two phones that reviewed the same job kept
// two review rows, so the same job was counted twice on the reviews page and the
// crew's rating. The office now takes the lock inside the save that writes its
// own record: a review for a job the office already holds a review of that kind
// for, under another number, is refused, and the save answers with the review
// it kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's review, with
//      a different number for the same job and kind. The office refuses the
//      second copy. A different job, an office review of the same job, and a
//      review with no job stand.
//   2. Two saves for one new customer review go to the office at the same
//      moment. The office keeps one review, and the other phone is told its copy
//      was refused.
//   2b. A correction that moves a review onto a job the office already holds a
//      customer review for is refused, and the office keeps its own copy.
//   3. A real browser adds a customer review through Admin edit, Other records.
//      While its save is on its way, another phone saves the same customer
//      review for the same job. The office keeps one record, and the browser
//      drops its own copy, keeps the office's review, and shows "Review saved on
//      another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3516;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-review-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactReviewLock26!';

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

const review = (id, woId, extra = {}) => ({
  id,
  at: '2026-12-16T10:00:00.000Z',
  stars: 5,
  title: `Exact ${id}`,
  body: 'Exact lock review body that is long enough for the record.',
  customer: 'Exact Lock Customer',
  city: 'Calgary',
  trade: 'roofing',
  woId,
  contractorId: 'C-01',
  contractorCompany: 'Exact Lock Roofing',
  reply: null,
  byCustomer: true,
  ...extra,
});
const nameOf = (woId, kind = 'customer') => `review|${String(woId || '').trim()}|${kind}`;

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
        workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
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
const officeReviews = async () => {
  const state = await readState();
  const list = state && state.data && state.data.roofing && state.data.roofing.reviews;
  return Array.isArray(list) ? list.filter((one) => one && one.id) : [];
};
const saveReviews = async (rows, baseRev, stateForReviews, gone = []) => {
  const currentRoofing = (stateForReviews && stateForReviews.data && stateForReviews.data.roofing) || {};
  const roofing = { ...currentRoofing, reviews: rows };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { roofingReviews: { rows, gone } },
      data: { roofing },
      holding: ['roofingReviews'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveReviews([review('REV-2001', 'WO-2001')], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedReviews || []).length, `the office refused the first phone's review: ${JSON.stringify(first.body.lockedReviews || []).slice(0, 300)}`);
  let reviews = await officeReviews();
  assert.equal(reviews.length, 1, `the office holds ${reviews.length} reviews after the first save, not 1`);

  /* A review for a different job stands. */
  state = await readState();
  const apart = await saveReviews([review('REV-2002', 'WO-2002')], Number(state.rev), state);
  assert.equal(apart.status, 200, `the different-job save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedReviews || []).length, `the office refused a review for a different job: ${JSON.stringify(apart.body.lockedReviews || []).slice(0, 300)}`);
  reviews = await officeReviews();
  assert.equal(reviews.length, 2, `the office holds ${reviews.length} reviews after the different job, not 2`);

  /* An office review of the same job stands beside the customer review. */
  state = await readState();
  const officeKind = await saveReviews([review('REV-2003', 'WO-2001', { byCustomer: false, title: 'Office review for WO-2001' })], Number(state.rev), state);
  assert.equal(officeKind.status, 200, `the office-kind save answered ${officeKind.status}: ${JSON.stringify(officeKind.body).slice(0, 200)}`);
  assert.ok(!(officeKind.body.lockedReviews || []).length, `the office refused an office review of the same job: ${JSON.stringify(officeKind.body.lockedReviews || []).slice(0, 300)}`);
  reviews = await officeReviews();
  assert.equal(reviews.length, 3, `the office holds ${reviews.length} reviews after the office-kind review, not 3`);

  /* Phone two saved the same customer review on its own, with a different
     number. */
  state = await readState();
  const late = await saveReviews([review('REV-9001', 'WO-2001', { title: 'Exact Lock Customer Copy' })], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedReviews) ? late.body.lockedReviews : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} reviews on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'REV-9001', `the office refused ${lockedOne[0].id}, not the second phone's review`);
  assert.equal(lockedOne[0].name, nameOf('WO-2001'), `the locked review is named ${lockedOne[0].name}, not ${nameOf('WO-2001')}`);
  assert.equal(lockedOne[0].heldId, 'REV-2001', `the office kept ${lockedOne[0].heldId}, not the first phone's review`);
  assert.ok(lockedOne[0].review && lockedOne[0].review.id === 'REV-2001', 'the office did not answer with the review it kept');
  assert.equal(lockedOne[0].oldReview, null, 'a brand new refused review came back with an older review under its number');
  reviews = await officeReviews();
  assert.equal(reviews.length, 3, `the office holds ${reviews.length} reviews after the second phone's save, not 3: ${JSON.stringify(reviews.map((one) => one.id))}`);
  assert.equal(reviews.filter((one) => one.woId === 'WO-2001' && one.byCustomer).length, 1, 'the office holds two customer reviews for WO-2001');
  let totals = await readTotals();
  assert.equal(Number(totals.roofingReviews), 3, `the office counts ${totals.roofingReviews} reviews, not 3`);

  /* A review with no job is not named and is never locked. */
  state = await readState();
  const noJobOne = await saveReviews([review('REV-2004', '')], Number(state.rev), state);
  assert.equal(noJobOne.status, 200, `the first no-job save answered ${noJobOne.status}: ${JSON.stringify(noJobOne.body).slice(0, 200)}`);
  assert.ok(!(noJobOne.body.lockedReviews || []).length, `the office refused a review with no job: ${JSON.stringify(noJobOne.body.lockedReviews || []).slice(0, 300)}`);
  state = await readState();
  const noJobTwo = await saveReviews([review('REV-2005', '   ')], Number(state.rev), state);
  assert.equal(noJobTwo.status, 200, `the second no-job save answered ${noJobTwo.status}: ${JSON.stringify(noJobTwo.body).slice(0, 200)}`);
  assert.ok(!(noJobTwo.body.lockedReviews || []).length, `the office refused a second review with no job: ${JSON.stringify(noJobTwo.body.lockedReviews || []).slice(0, 300)}`);
  reviews = await officeReviews();
  assert.equal(reviews.length, 5, `the office holds ${reviews.length} reviews after the no-job saves, not 5: ${JSON.stringify(reviews.map((one) => one.id))}`);
  totals = await readTotals();
  assert.equal(Number(totals.roofingReviews), 5, `the office counts ${totals.roofingReviews} reviews after the no-job saves, not 5`);
  console.log(`the second phone's late save is locked: the office keeps one exact review, and reviews with no job are not locked`);

  /* ---------- Part 2: two saves for one new customer review at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = review('REV-2006', 'WO-2003');
  const phoneB = review('REV-9004', 'WO-2003');
  const answers = await Promise.all([
    saveReviews([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveReviews([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedReviews || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedReviews || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment reviews, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment reviews, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the review');
  assert.equal(refused[0].res.body.lockedReviews[0].id, refused[0].row.id, 'the refused phone is not told which review was refused');
  assert.equal(refused[0].res.body.lockedReviews[0].heldId, accepted[0].row.id, 'the refused phone is not told which review the office kept');
  assert.equal(refused[0].res.body.lockedReviews[0].name, nameOf('WO-2003'), 'the refused review does not name the job and kind');
  reviews = await officeReviews();
  assert.equal(reviews.length, 6, `the office holds ${reviews.length} reviews after the same-moment saves, not 6: ${JSON.stringify(reviews.map((one) => one.id))}`);
  assert.equal(reviews.filter((one) => one.woId === 'WO-2003' && one.byCustomer).length, 1, 'the office holds two customer reviews for WO-2003');
  totals = await readTotals();
  assert.equal(Number(totals.roofingReviews), 6, `the office counts ${totals.roofingReviews} reviews after the same-moment saves, not 6`);
  console.log(`two same-moment saves: the office keeps one WO-2003 review (${accepted[0].row.id}), and counts 6 reviews`);

  /* ---------- Part 2b: a correction that moves a review onto a job the office already holds a customer review for ---------- */
  state = await readState();
  const heldNeighbour = reviews.find((one) => one.id === 'REV-2002');
  const movedNeighbour = { ...heldNeighbour, woId: 'WO-2001' };
  const move = await saveReviews([movedNeighbour], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedReviews) ? move.body.lockedReviews : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} reviews on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'REV-2002', `the office refused ${movedLock[0].id}, not the corrected review`);
  assert.equal(movedLock[0].heldId, 'REV-2001', `the office held ${movedLock[0].heldId}, not the review already on that job`);
  assert.equal(movedLock[0].name, nameOf('WO-2001'), 'the refused correction does not name the job it moved to');
  assert.ok(movedLock[0].review && movedLock[0].review.id === 'REV-2001', 'the office did not answer with the review it kept on that job');
  assert.ok(movedLock[0].oldReview && movedLock[0].oldReview.id === 'REV-2002' && movedLock[0].oldReview.woId === 'WO-2002', 'the office did not answer with its own copy of the corrected review');
  reviews = await officeReviews();
  assert.equal(reviews.length, 6, `the office holds ${reviews.length} reviews after the refused correction, not 6`);
  assert.equal(reviews.find((one) => one.id === 'REV-2002').woId, 'WO-2002', 'the refused correction changed the review in the office');
  totals = await readTotals();
  assert.equal(Number(totals.roofingReviews), 6, `the office counts ${totals.roofingReviews} reviews after the refused correction, not 6`);
  console.log('a correction that moves a review onto a job the office already holds a customer review for is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds a review while another phone saves the same review ---------- */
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
        if (data && Array.isArray(data.lockedReviews) && data.lockedReviews.length) browserLock = data.lockedReviews;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/records'; });
    await page.waitForSelector('[data-action="ae-add-record"][data-path="roofing.reviews"]', { timeout: 60_000 });
    await page.locator('[data-action="ae-add-record"][data-path="roofing.reviews"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-record-json', { timeout: 15_000 });
    const browserReview = review('REV-RACE-B', 'WO-RACE-1', { title: 'Exact Lock Race Browser', body: 'Browser saved this review for the race job.' });
    await page.fill('#ae-record-json', JSON.stringify(browserReview, null, 2));
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has saved the review locally and its save is on its way
       (the app waits a moment before it saves). The other phone saves the same
       customer review for the same job now, under its own number. */
    let savedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Record saved/i.test(await toastText())) { savedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(savedSeen, `the browser did not save the review before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherReview = review('REV-RACE-O', 'WO-RACE-1', { title: 'Exact Lock Race Other', body: 'Other phone saved this review for the race job.' });
    const otherPost = await saveReviews([otherReview], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedReviews || []).length, `the office refused the other phone's review: ${JSON.stringify(otherPost.body.lockedReviews || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeReviews();
    assert.equal(beforeBrowserSave.length, 7, `the office holds ${beforeBrowserSave.length} reviews after the other phone saved, not 7`);
    /* The browser's save lands after the other phone's. The office refuses its
       review and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Review saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its review was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('WO-RACE-1'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked reviews for the race job, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'REV-RACE-O', `the office refused ${refusedKey}, not the browser's own review`);
    assert.equal(refusedOne[0].heldId, 'REV-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's review`);
    assert.ok(refusedOne[0].review && refusedOne[0].review.id === 'REV-RACE-O', 'the office did not answer the browser with the review it kept');
    reviews = await officeReviews();
    assert.equal(reviews.length, 7, `the office holds ${reviews.length} reviews after the browser's save, not 7: ${JSON.stringify(reviews.map((one) => one.id))}`);
    const raceReviews = reviews.filter((one) => one.woId === 'WO-RACE-1' && one.byCustomer);
    assert.equal(raceReviews.length, 1, `the office holds ${raceReviews.length} customer reviews for WO-RACE-1, not 1: ${JSON.stringify(raceReviews.map((one) => one.id))}`);
    assert.equal(raceReviews[0].id, 'REV-RACE-O', `the office kept ${raceReviews[0].id}, not the other phone's review`);
    await sleep(4_000);
    const after = await officeReviews();
    assert.equal(after.length, 7, `a later save put ${after.length - 7} extra review(s) in the office`);
    assert.equal(after.filter((one) => one.woId === 'WO-RACE-1' && one.byCustomer).length, 1, 'a later save put a second customer review for WO-RACE-1 in the office');
    totals = await readTotals();
    assert.equal(Number(totals.roofingReviews), 7, `the office counts ${totals.roofingReviews} reviews after the browser added one, not 7`);
    /* The browser dropped its own review and took the office's review: its
       Customer reviews card and collection show the office's review and not its
       refused number. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /Exact Lock Race Other/, 'the Customer reviews card did not show the office review after the lock');
    assert.ok(!screen.includes('Exact Lock Race Browser'), 'the Customer reviews card still shows the refused browser review');
    await page.locator('#app .card', { hasText: 'Customer reviews' }).locator('[data-action="ae-browse"][data-path="roofing.reviews"]').first().click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    const modalText = (await page.evaluate(() => document.querySelector('#modal-root .modal')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(modalText.includes('REV-RACE-O'), `the reviews collection does not show the office review REV-RACE-O: ${JSON.stringify(modalText.slice(0, 600))}`);
    assert.ok(!modalText.includes(refusedKey), `the reviews collection still shows the refused review ${refusedKey}`);
    assert.match(modalText, /Exact Lock Race Other/, 'the reviews collection did not keep the office review after the lock');
    console.log(`the browser's late save is locked: the office keeps one WO-RACE-1 review REV-RACE-O, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact review lock passed: the office refuses a review it already holds for a job, so two phones save it once');
