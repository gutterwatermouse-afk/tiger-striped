// The contractor is a real office-side lock, so two phones cannot save the same
// contractor twice.
//
//   node scripts/test-exact-contractor-lock.mjs
//
// A contractor added on two phones is given a different contractor number on
// each phone (C-06, C-12...). Two phones that added the same contractor by
// email kept two contractor rows, so the office counted the same crew twice.
// The office now takes the lock inside the save that writes its own record: a
// contractor whose email address the office already holds under another number
// is refused, and the save answers with the contractor it kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's contractor,
//      with a different number for the same email address. The office refuses
//      the second copy. A different contractor stands, and a contractor with no
//      email is not locked.
//   2. Two saves for one new contractor go to the office at the same moment.
//      The office keeps one contractor, and the other phone is told its copy
//      was refused.
//   2b. A correction that moves a contractor onto an email address the office
//      already holds is refused, and the office keeps its own copy.
//   3. A real browser adds a contractor. While its save is on its way, another
//      phone adds the same contractor by email. The office keeps one record,
//      and the browser drops its own copy, keeps the office's contractor, and
//      shows "Contractor saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3514;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-contractor-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactContractorLock26!';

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

const contractor = (id, name, company, email, extra = {}) => ({
  id,
  name,
  company,
  email,
  phone: '403-555-0100',
  city: 'Calgary',
  crew: 4,
  rating: 5,
  reviews: 0,
  jobsDone: 0,
  subscription: 'active',
  seatPaidMonth: '2026-12',
  last4: '',
  joined: '2026-12-16',
  ...extra,
});
const nameOf = (email) => `contractor|${String(email || '').trim().toLowerCase()}`;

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
const readCounts = async () => {
  const lean = await (await api('/state?lean=1')).json();
  return { ...((lean && lean.counts) || {}), ...((lean && lean.totals) || {}), contractorSum: Number(lean && lean.sums && lean.sums.contractors && lean.sums.contractors.total) || 0 };
};
const officeContractors = async () => {
  const state = await readState();
  const list = state && state.data && state.data.roofing && state.data.roofing.contractors;
  return Array.isArray(list) ? list.filter((one) => one && one.id) : [];
};
const saveContractors = async (rows, baseRev, stateForContractors, gone = []) => {
  const currentRoofing = (stateForContractors && stateForContractors.data && stateForContractors.data.roofing) || {};
  const roofing = { ...currentRoofing, contractors: rows };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { roofingContractors: { rows, gone } },
      data: { roofing },
      holding: ['roofingContractors'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveContractors([contractor('C-2001', 'Exact Lock Crew', 'Exact Lock Roofing', 'exact.contractor@example.com')], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedContractors || []).length, `the office refused the first phone's contractor: ${JSON.stringify(first.body.lockedContractors || []).slice(0, 300)}`);
  let contractors = await officeContractors();
  assert.equal(contractors.length, 1, `the office holds ${contractors.length} contractors after the first save, not 1`);

  /* A different contractor still stands. */
  state = await readState();
  const apart = await saveContractors([contractor('C-2002', 'Exact Lock Neighbour', 'Neighbour Roofing', 'neighbour@example.com')], Number(state.rev), state);
  assert.equal(apart.status, 200, `the neighbour's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedContractors || []).length, `the office refused a different contractor: ${JSON.stringify(apart.body.lockedContractors || []).slice(0, 300)}`);
  contractors = await officeContractors();
  assert.equal(contractors.length, 2, `the office holds ${contractors.length} contractors after the neighbour, not 2`);

  /* Phone two added the same contractor on its own, with a different number and
     the email typed in other case with spaces around it. */
  state = await readState();
  const late = await saveContractors([contractor('C-9001', 'Exact Lock Crew Copy', 'Exact Lock Roofing', '  EXACT.Contractor@Example.com ')], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedContractors) ? late.body.lockedContractors : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} contractors on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'C-9001', `the office refused ${lockedOne[0].id}, not the second phone's contractor`);
  assert.equal(lockedOne[0].name, nameOf('exact.contractor@example.com'), `the locked contractor is named ${lockedOne[0].name}, not ${nameOf('exact.contractor@example.com')}`);
  assert.equal(lockedOne[0].heldId, 'C-2001', `the office kept ${lockedOne[0].heldId}, not the first phone's contractor`);
  assert.ok(lockedOne[0].contractor && lockedOne[0].contractor.id === 'C-2001', 'the office did not answer with the contractor it kept');
  assert.equal(lockedOne[0].oldContractor, null, 'a brand new refused contractor came back with an older contractor under its number');
  contractors = await officeContractors();
  assert.equal(contractors.length, 2, `the office holds ${contractors.length} contractors after the second phone's save, not 2: ${JSON.stringify(contractors.map((one) => one.id))}`);
  assert.equal(contractors.filter((one) => String(one.email || '').trim().toLowerCase() === 'exact.contractor@example.com').length, 1, 'the office holds two copies of the exact contractor');
  let counts = await readCounts();
  assert.equal(Number(counts.roofingContractors), 2, `the office counts ${counts.roofingContractors} contractors, not 2`);
  assert.equal(Number(counts.contractorSum), 2, `the office's contractor sum says ${counts.contractorSum} contractors, not 2`);

  /* A contractor with no email is not named and is never locked. */
  state = await readState();
  const noMailOne = await saveContractors([contractor('C-2003', 'Exact Lock No Email', 'No Email Roofing', '')], Number(state.rev), state);
  assert.equal(noMailOne.status, 200, `the first no-email save answered ${noMailOne.status}: ${JSON.stringify(noMailOne.body).slice(0, 200)}`);
  assert.ok(!(noMailOne.body.lockedContractors || []).length, `the office refused a contractor with no email: ${JSON.stringify(noMailOne.body.lockedContractors || []).slice(0, 300)}`);
  state = await readState();
  const noMailTwo = await saveContractors([contractor('C-2004', 'Another No Email', 'Another No Email Roofing', '   ')], Number(state.rev), state);
  assert.equal(noMailTwo.status, 200, `the second no-email save answered ${noMailTwo.status}: ${JSON.stringify(noMailTwo.body).slice(0, 200)}`);
  assert.ok(!(noMailTwo.body.lockedContractors || []).length, `the office refused a second contractor with no email: ${JSON.stringify(noMailTwo.body.lockedContractors || []).slice(0, 300)}`);
  contractors = await officeContractors();
  assert.equal(contractors.length, 4, `the office holds ${contractors.length} contractors after the no-email saves, not 4: ${JSON.stringify(contractors.map((one) => one.id))}`);
  counts = await readCounts();
  assert.equal(Number(counts.roofingContractors), 4, `the office counts ${counts.roofingContractors} contractors after the no-email saves, not 4`);
  console.log(`the second phone's late save is locked: the office keeps one exact contractor, and contractors with no email are not locked`);

  /* ---------- Part 2: two saves for one new contractor at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = contractor('C-2005', 'Exact Lock Ice', 'Ice Roofing', 'ice.contractor@example.com');
  const phoneB = contractor('C-9004', 'Exact Lock Ice', 'Ice Roofing', 'ice.contractor@example.com');
  const answers = await Promise.all([
    saveContractors([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveContractors([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedContractors || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedContractors || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment contractors, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment contractors, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the contractor');
  assert.equal(refused[0].res.body.lockedContractors[0].id, refused[0].row.id, 'the refused phone is not told which contractor was refused');
  assert.equal(refused[0].res.body.lockedContractors[0].heldId, accepted[0].row.id, 'the refused phone is not told which contractor the office kept');
  assert.equal(refused[0].res.body.lockedContractors[0].name, nameOf('ice.contractor@example.com'), 'the refused contractor does not name the email address');
  contractors = await officeContractors();
  assert.equal(contractors.length, 5, `the office holds ${contractors.length} contractors after the same-moment saves, not 5: ${JSON.stringify(contractors.map((one) => one.id))}`);
  assert.equal(contractors.filter((one) => one.email === 'ice.contractor@example.com').length, 1, 'the office holds two ice contractors');
  counts = await readCounts();
  assert.equal(Number(counts.roofingContractors), 5, `the office counts ${counts.roofingContractors} contractors after the same-moment saves, not 5`);
  assert.equal(Number(counts.contractorSum), 5, `the office's contractor sum says ${counts.contractorSum} contractors after the same-moment saves, not 5`);
  console.log(`two same-moment saves: the office keeps one ice contractor (${accepted[0].row.id}), and counts 5 contractors`);

  /* ---------- Part 2b: a correction that moves a contractor onto an email the office already holds ---------- */
  state = await readState();
  const heldNeighbour = contractors.find((one) => one.id === 'C-2002');
  const movedNeighbour = { ...heldNeighbour, email: 'exact.contractor@example.com' };
  const move = await saveContractors([movedNeighbour], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedContractors) ? move.body.lockedContractors : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} contractors on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'C-2002', `the office refused ${movedLock[0].id}, not the corrected contractor`);
  assert.equal(movedLock[0].heldId, 'C-2001', `the office held ${movedLock[0].heldId}, not the contractor already on that email`);
  assert.equal(movedLock[0].name, nameOf('exact.contractor@example.com'), 'the refused correction does not name the email it moved to');
  assert.ok(movedLock[0].contractor && movedLock[0].contractor.id === 'C-2001', 'the office did not answer with the contractor it kept on that email');
  assert.ok(movedLock[0].oldContractor && movedLock[0].oldContractor.id === 'C-2002' && movedLock[0].oldContractor.email === 'neighbour@example.com', 'the office did not answer with its own copy of the corrected contractor');
  contractors = await officeContractors();
  assert.equal(contractors.length, 5, `the office holds ${contractors.length} contractors after the refused correction, not 5`);
  assert.equal(contractors.find((one) => one.id === 'C-2002').email, 'neighbour@example.com', 'the refused correction changed the neighbour in the office');
  counts = await readCounts();
  assert.equal(Number(counts.roofingContractors), 5, `the office counts ${counts.roofingContractors} contractors after the refused correction, not 5`);
  console.log('a correction that moves a contractor onto an email the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds a contractor while another phone adds the same contractor ---------- */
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
        if (data && Array.isArray(data.lockedContractors) && data.lockedContractors.length) browserLock = data.lockedContractors;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/contractors'; });
    await page.waitForSelector('[data-action="ae-add"][data-kind="contractor"]', { timeout: 60_000 });
    await page.locator('[data-action="ae-add"][data-kind="contractor"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-c-id', { timeout: 15_000 });
    await page.fill('#ae-c-name', 'Exact Lock Race Crew');
    await page.fill('#ae-c-company', 'Exact Lock Roofing');
    await page.fill('#ae-c-email', 'racecrew@example.com');
    await page.fill('#ae-c-phone', '403-555-0188');
    await page.fill('#ae-c-city', 'Calgary');
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has added the contractor locally and its save is on its way
       (the app waits a moment before it saves). The other phone adds the same
       contractor now, under its own number. */
    let savedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/The company record has been updated and audited/i.test(await toastText())) { savedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(savedSeen, `the browser did not save the contractor before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherPost = await saveContractors([contractor('C-RACE-O', 'Exact Lock Race Other', 'Other Roofing', 'racecrew@example.com')], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedContractors || []).length, `the office refused the other phone's contractor: ${JSON.stringify(otherPost.body.lockedContractors || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeContractors();
    assert.equal(beforeBrowserSave.length, 6, `the office holds ${beforeBrowserSave.length} contractors after the other phone saved, not 6`);
    /* The browser's save lands after the other phone's. The office refuses its
       contractor and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Contractor saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its contractor was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('racecrew@example.com'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked contractors for the race contractor, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'C-RACE-O', `the office refused ${refusedKey}, not the browser's own contractor`);
    assert.equal(refusedOne[0].heldId, 'C-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's contractor`);
    assert.ok(refusedOne[0].contractor && refusedOne[0].contractor.id === 'C-RACE-O', 'the office did not answer the browser with the contractor it kept');
    contractors = await officeContractors();
    assert.equal(contractors.length, 6, `the office holds ${contractors.length} contractors after the browser's save, not 6: ${JSON.stringify(contractors.map((one) => one.id))}`);
    const raceContractors = contractors.filter((one) => String(one.email || '').trim().toLowerCase() === 'racecrew@example.com');
    assert.equal(raceContractors.length, 1, `the office holds ${raceContractors.length} race contractors, not 1: ${JSON.stringify(raceContractors.map((one) => one.id))}`);
    assert.equal(raceContractors[0].id, 'C-RACE-O', `the office kept ${raceContractors[0].id}, not the other phone's contractor`);
    await sleep(4_000);
    const after = await officeContractors();
    assert.equal(after.length, 6, `a later save put ${after.length - 6} extra contractor(s) in the office`);
    assert.equal(after.filter((one) => String(one.email || '').trim().toLowerCase() === 'racecrew@example.com').length, 1, 'a later save put a second race contractor in the office');
    counts = await readCounts();
    assert.equal(Number(counts.roofingContractors), 6, `the office counts ${counts.roofingContractors} contractors after the browser added one, not 6`);
  assert.equal(Number(counts.contractorSum), 6, `the office's contractor sum says ${counts.contractorSum} contractors after the browser added one, not 6`);
    /* The browser dropped its own contractor and took the office's contractor: the
       contractors table shows the office's number and not the browser's refused number. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(screen.includes('C-RACE-O'), `the browser's contractors table does not show the office's contractor C-RACE-O: ${JSON.stringify(screen.slice(-1200))}`);
    assert.ok(!screen.includes(refusedKey), `the browser's contractors table still shows its refused contractor ${refusedKey}`);
    assert.match(screen, /Exact Lock Race Other/, 'the contractors table did not keep the race contractor after the lock');
    console.log(`the browser's late save is locked: the office keeps one race contractor C-RACE-O, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact contractor lock passed: the office refuses a contractor it already holds by email, so two phones save them once');
