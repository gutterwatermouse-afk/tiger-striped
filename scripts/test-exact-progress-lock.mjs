// The daily progress report is a real office-side lock, so two phones cannot
// log the same job for the same crew phone on the same day twice.
//
//   node scripts/test-exact-progress-lock.mjs
//
// The phone already keeps one daily progress report for one job, one crew phone
// and one day: saving the same day again corrects that report. Two phones each
// saw no report for the day, gave their copy a different report id (PR-...), and
// both saved, so the job's daily log showed the day twice and the customer saw
// it twice. The office now takes the lock inside the save that writes its own
// record: a new report with the same job, crew phone and day as one the office
// already holds under another id is refused, and the save answers with the
// report it kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's report, with
//      a different id for the same job, crew phone and day. The office refuses
//      the second copy. Another crew phone, another job, another day and a
//      report with no job, no crew or no day all stand. A change to the report
//      under the id the office already holds stands.
//   2. Two saves for one new day go to the office at the same moment. The
//      office keeps one report, and the other phone is told its copy was
//      refused.
//   2b. A correction that moves a report onto a job, crew phone and day the
//      office already holds is refused, and the office keeps its own copy.
//   3. A real browser adds a report through Admin edit, Other records. While
//      its save is on its way, another phone logs the same job, crew phone and
//      day. The office keeps one report, the browser drops its own report,
//      takes the office's report, and shows "Progress report saved on another
//      phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3520;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-progress-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactProgressLock26!';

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

const report = (id, woId, contractorId, at, extra = {}) => ({
  id,
  woId,
  contractorId,
  pct: 25,
  bundles: 4,
  photos: [],
  photosData: [],
  note: 'Exact lock progress report',
  photoDate: at ? String(at).slice(0, 10) : '',
  at,
  ...extra,
});
const nameOf = (woId, contractorId, at) =>
  `progress|${String(woId || '').trim()}|${String(contractorId || '').trim()}|${String(at || '').slice(0, 10)}`;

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
      transactions: [],
      audit: [],
      messenger: { threads: [], seeded: true },
      alerts: [],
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
const officeProgress = async () => {
  const state = await readState();
  const list = state && state.data && state.data.roofing && state.data.roofing.dailyProgress;
  return Array.isArray(list) ? list.filter((one) => one && one.id) : [];
};
const saveProgress = async (reports, baseRev, roofingBase) => {
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      data: { roofing: { ...(roofingBase || {}), dailyProgress: reports } },
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};
const addProgress = async (newReport) => {
  const state = await readState();
  const roofing = state && state.data && state.data.roofing ? state.data.roofing : {};
  const list = Array.isArray(roofing.dailyProgress) ? roofing.dailyProgress.filter((one) => one && one.id) : [];
  return saveProgress([newReport, ...list], Number(state.rev), roofing);
};

try {
  const baseCount = (await officeProgress()).length;

  /* ---------- Part 1: a second phone's late save ---------- */
  const acceptedOnes = [
    report('PR-PROG-1001-aaaa', 'WO-PROG-1', 'C-PROG-1', '2026-12-17T08:00:00.000Z'),
    report('PR-PROG-1001-bbbb', 'WO-PROG-1', 'C-PROG-2', '2026-12-17T08:05:00.000Z'),
    report('PR-PROG-1002-cccc', 'WO-PROG-2', 'C-PROG-1', '2026-12-17T08:10:00.000Z'),
    report('PR-PROG-1003-dddd', 'WO-PROG-1', 'C-PROG-1', '2026-12-18T08:00:00.000Z'),
    report('PR-PROG-BLANK-1', '', 'C-PROG-1', '2026-12-17T08:15:00.000Z'),
    report('PR-PROG-BLANK-2', 'WO-PROG-1', '', '2026-12-17T08:20:00.000Z'),
    report('PR-PROG-BLANK-3', 'WO-PROG-1', 'C-PROG-1', ''),
  ];
  for (const one of acceptedOnes) {
    const saved = await addProgress(one);
    assert.equal(saved.status, 200, `the save for ${one.id} answered ${saved.status}: ${JSON.stringify(saved.body).slice(0, 200)}`);
    assert.ok(!(saved.body.lockedProgress || []).length, `the office refused ${one.id}: ${JSON.stringify(saved.body.lockedProgress || []).slice(0, 300)}`);
  }
  let list = await officeProgress();
  assert.equal(list.length, baseCount + acceptedOnes.length, `the office holds ${list.length} progress reports after seven different saves, not ${baseCount + acceptedOnes.length}`);

  /* Phone two logged the same job for the same crew phone on the same day on
     its own, under its own report id and a later moment that day. */
  const lateReport = report('PR-PROG-9001-eeee', 'WO-PROG-1', 'C-PROG-1', '2026-12-17T15:00:00.000Z', {
    pct: 80,
    bundles: 11,
    note: 'Late second phone report',
  });
  const late = await addProgress(lateReport);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedProgress) ? late.body.lockedProgress : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} progress reports on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'PR-PROG-9001-eeee', `the office refused ${lockedOne[0].id}, not the second phone's report`);
  assert.equal(lockedOne[0].name, nameOf('WO-PROG-1', 'C-PROG-1', '2026-12-17T08:00:00.000Z'), 'the refused report does not name its job, crew phone and day');
  assert.equal(lockedOne[0].heldId, 'PR-PROG-1001-aaaa', `the office kept ${lockedOne[0].heldId}, not the first report for that job, crew phone and day`);
  assert.ok(lockedOne[0].report && lockedOne[0].report.id === 'PR-PROG-1001-aaaa', 'the office did not answer with the report it kept');
  assert.equal(lockedOne[0].oldReport, null, 'the office answered with an older report for a refused new report');
  list = await officeProgress();
  assert.equal(list.length, baseCount + acceptedOnes.length, `the office holds ${list.length} progress reports after the refused late save, not ${baseCount + acceptedOnes.length}`);
  assert.equal(list.filter((one) => nameOf(one.woId, one.contractorId, one.at) === nameOf('WO-PROG-1', 'C-PROG-1', '2026-12-17T08:00:00.000Z')).length, 1, 'the office holds two reports for WO-PROG-1, C-PROG-1, 2026-12-17');
  assert.ok(!list.some((one) => one.id === 'PR-PROG-9001-eeee'), 'the refused report is in the office list');
  console.log('the second phone\'s late save is locked: the office keeps one report per job, crew phone and day, and reports with a blank field are not locked');

  /* A change to the report under the id the office already holds is a change,
     not a second copy. */
  const stateForEdit = await readState();
  const roofingForEdit = stateForEdit.data.roofing;
  const edited = (roofingForEdit.dailyProgress || []).map((one) => (one && one.id === 'PR-PROG-1001-aaaa' ? { ...one, pct: 33 } : one));
  const change = await saveProgress(edited, Number(stateForEdit.rev), roofingForEdit);
  assert.equal(change.status, 200, `the change save answered ${change.status}: ${JSON.stringify(change.body).slice(0, 200)}`);
  assert.ok(!(change.body.lockedProgress || []).length, `the office refused a change to its own report: ${JSON.stringify(change.body.lockedProgress || []).slice(0, 300)}`);
  list = await officeProgress();
  assert.equal(list.find((one) => one.id === 'PR-PROG-1001-aaaa').pct, 33, 'the change to the report under its own id was not saved');

  /* ---------- Part 2: two saves at the same moment ---------- */
  const state = await readState();
  const roofingBase = state.data.roofing;
  const existing = (roofingBase.dailyProgress || []).filter((one) => one && one.id);
  const phoneA = report('PR-PROG-2001-ffff', 'WO-PROG-2', 'C-PROG-2', '2026-12-19T09:00:00.000Z', { pct: 40, note: 'Exact lock progress ice A' });
  const phoneB = report('PR-PROG-9002-gggg', 'WO-PROG-2', 'C-PROG-2', '2026-12-19T11:30:00.000Z', { pct: 65, note: 'Exact lock progress ice B' });
  const rawAnswers = await Promise.all([
    saveProgress([phoneA, ...existing], Number(state.rev), roofingBase),
    saveProgress([phoneB, ...existing], Number(state.rev), roofingBase),
  ]);
  const settleIce = async (answer, row) => {
    if (answer.status !== 409) return answer;
    const fresh = await readState();
    const freshRoof = fresh && fresh.data && fresh.data.roofing ? fresh.data.roofing : {};
    const freshList = Array.isArray(freshRoof.dailyProgress) ? freshRoof.dailyProgress.filter((one) => one && one.id) : [];
    return saveProgress([row, ...freshList], Number(fresh.rev), freshRoof);
  };
  const answers = [
    await settleIce(rawAnswers[0], phoneA),
    await settleIce(rawAnswers[1], phoneB),
  ];
  for (const one of answers) assert.equal(one.status, 200, `a same-moment save answered ${one.status}: ${JSON.stringify(one.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.body.lockedProgress || []).length);
  const refused = answers.filter((one) => (one.body.lockedProgress || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment reports, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment reports, not 1`);
  const acceptedId = accepted[0] === answers[0] ? phoneA.id : phoneB.id;
  const refusedId = accepted[0] === answers[0] ? phoneB.id : phoneA.id;
  assert.notEqual(acceptedId, refusedId, 'the same phone both won and lost the report');
  const iceLock = refused[0].body.lockedProgress[0];
  assert.equal(iceLock.id, refusedId, `the office refused ${iceLock.id}, not ${refusedId}`);
  assert.equal(iceLock.heldId, acceptedId, `the office kept ${iceLock.heldId}, not ${acceptedId}`);
  assert.equal(iceLock.name, nameOf('WO-PROG-2', 'C-PROG-2', '2026-12-19T09:00:00.000Z'), 'the refused same-moment report does not name its job, crew phone and day');
  assert.ok(iceLock.report && iceLock.report.id === acceptedId, 'the refused phone is not told which report the office kept');
  list = await officeProgress();
  assert.equal(list.length, baseCount + acceptedOnes.length + 1, `the office holds ${list.length} progress reports after the same-moment saves, not ${baseCount + acceptedOnes.length + 1}: ${JSON.stringify(list.map((one) => one.id))}`);
  assert.equal(list.filter((one) => nameOf(one.woId, one.contractorId, one.at) === nameOf('WO-PROG-2', 'C-PROG-2', '2026-12-19T09:00:00.000Z')).length, 1, 'the office holds two reports for WO-PROG-2, C-PROG-2, 2026-12-19');
  console.log(`two same-moment saves: the office keeps one report for WO-PROG-2, C-PROG-2, 2026-12-19 (${acceptedId}), and counts ${baseCount + acceptedOnes.length + 1} progress reports`);

  /* ---------- Part 2b: a correction that moves a report onto a job, crew phone and day the office already holds ---------- */
  const stateMove = await readState();
  const roofingMove = stateMove.data.roofing;
  const moved = (roofingMove.dailyProgress || []).map((one) => (one && one.id === 'PR-PROG-1003-dddd'
    ? { ...one, woId: 'WO-PROG-1', contractorId: 'C-PROG-1', at: '2026-12-17T12:00:00.000Z', photoDate: '2026-12-17' }
    : one));
  const move = await saveProgress(moved, Number(stateMove.rev), roofingMove);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedProgress) ? move.body.lockedProgress : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} progress reports on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'PR-PROG-1003-dddd', `the office refused ${movedLock[0].id}, not the corrected report`);
  assert.equal(movedLock[0].heldId, 'PR-PROG-1001-aaaa', `the office held ${movedLock[0].heldId}, not the report already on that job, crew phone and day`);
  assert.equal(movedLock[0].name, nameOf('WO-PROG-1', 'C-PROG-1', '2026-12-17T08:00:00.000Z'), 'the refused correction does not name the job, crew phone and day it moved to');
  assert.ok(movedLock[0].report && movedLock[0].report.id === 'PR-PROG-1001-aaaa', 'the office did not answer with the report it kept on that job, crew phone and day');
  assert.ok(movedLock[0].oldReport && movedLock[0].oldReport.id === 'PR-PROG-1003-dddd' && movedLock[0].oldReport.woId === 'WO-PROG-1' && String(movedLock[0].oldReport.at || '').slice(0, 10) === '2026-12-18', 'the office did not answer with its own copy of the corrected report');
  list = await officeProgress();
  assert.equal(list.length, baseCount + acceptedOnes.length + 1, `the office holds ${list.length} progress reports after the refused correction, not ${baseCount + acceptedOnes.length + 1}`);
  assert.equal(String(list.find((one) => one.id === 'PR-PROG-1003-dddd').at || '').slice(0, 10), '2026-12-18', 'the refused correction changed the report in the office');
  assert.equal(list.filter((one) => nameOf(one.woId, one.contractorId, one.at) === nameOf('WO-PROG-1', 'C-PROG-1', '2026-12-17T08:00:00.000Z')).length, 1, 'the refused correction added a second report to WO-PROG-1, C-PROG-1, 2026-12-17');
  console.log('a correction that moves a report onto a job, crew phone and day the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds a report while another phone logs the same job, crew phone and day ---------- */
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
        if (data && Array.isArray(data.lockedProgress) && data.lockedProgress.length) browserLock = data.lockedProgress;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/records'; });
    await page.waitForSelector('[data-action="ae-add-record"][data-path="roofing.dailyProgress"]', { timeout: 60_000 });
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');

    /* Hold the browser's save once it is on its way, so the other phone can
       log the same job, crew phone and day first. */
    let capturedPost = '';
    let releaseSave = null;
    let sawSave;
    const saveSeen = new Promise((resolve) => { sawSave = resolve; });
    await page.route('**/api/state', async (route) => {
      const post = route.request().postData() || '';
      if (route.request().method() !== 'PUT' || !post.includes('WO-RACE-PROGRESS')) return route.continue();
      if (capturedPost) return route.continue();
      capturedPost = post;
      sawSave();
      await new Promise((resolve) => { releaseSave = resolve; });
      await route.continue();
    });
    await page.locator('[data-action="ae-add-record"][data-path="roofing.dailyProgress"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-record-json', { timeout: 15_000 });
    const browserReport = {
      id: 'PR-RACE-B',
      woId: 'WO-RACE-PROGRESS',
      contractorId: 'C-RACE',
      pct: 41,
      bundles: 3,
      photos: [],
      photosData: [],
      note: 'Exact Lock Progress Race',
      photoDate: '2026-12-20',
      at: '2026-12-20T09:00:00.000Z',
    };
    await page.fill('#ae-record-json', JSON.stringify(browserReport, null, 2));
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const captured = await Promise.race([saveSeen.then(() => true), sleep(20_000).then(() => false)]);
    assert.ok(captured, `the browser did not send the progress save: ${JSON.stringify(await toastText())}`);
    let sent = null;
    try { sent = JSON.parse(capturedPost); } catch (err) { sent = null; }
    const sentProgress = sent && sent.data && sent.data.roofing && Array.isArray(sent.data.roofing.dailyProgress) ? sent.data.roofing.dailyProgress : [];
    const raceReport = sentProgress.find((one) => one && one.id === 'PR-RACE-B');
    assert.ok(raceReport, `the browser's save carried no PR-RACE-B report: ${JSON.stringify(sentProgress.slice(0, 2)).slice(0, 600)}`);
    console.log(`the browser's report is ${raceReport.id} for ${raceReport.woId} on ${String(raceReport.at || '').slice(0, 10)}`);

    const stateRace = await readState();
    const officeListBeforeRace = (stateRace.data.roofing.dailyProgress || []).filter((one) => one && one.id);
    const beforeRace = officeListBeforeRace.length;
    const otherRace = {
      ...raceReport,
      id: `PR-RACE-O-${Date.now().toString(36).slice(-5)}`,
      pct: 55,
      note: 'Exact Lock Progress Office',
      at: '2026-12-20T11:00:00.000Z',
    };
    const otherPost = await saveProgress([otherRace, ...officeListBeforeRace], Number(stateRace.rev), stateRace.data.roofing);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedProgress || []).length, `the office refused the other phone's report: ${JSON.stringify(otherPost.body.lockedProgress || []).slice(0, 300)}`);
    const afterOther = await officeProgress();
    assert.equal(afterOther.length, beforeRace + 1, `the office holds ${afterOther.length} progress reports after the other phone saved, not ${beforeRace + 1}`);

    /* The browser's save lands after the other phone's. The office refuses its
       report and the browser says the progress report was saved on another phone. */
    releaseSave();
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Progress report saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its progress report was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 8_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('WO-RACE-PROGRESS', 'C-RACE', '2026-12-20T09:00:00.000Z'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked progress reports for the race report, not 1: ${JSON.stringify(browserLock).slice(0, 500)}`);
    assert.equal(refusedOne[0].id, raceReport.id, `the office refused ${refusedOne[0].id}, not the browser's own report ${raceReport.id}`);
    assert.equal(refusedOne[0].heldId, otherRace.id, `the office kept ${refusedOne[0].heldId}, not the other phone's report ${otherRace.id}`);
    assert.ok(refusedOne[0].report && refusedOne[0].report.id === otherRace.id, 'the office did not answer the browser with the report it kept');
    list = await officeProgress();
    assert.equal(list.length, beforeRace + 1, `the office holds ${list.length} progress reports after the browser's save, not ${beforeRace + 1}: ${JSON.stringify(list.map((one) => one.id))}`);
    const raceOnOffice = list.filter((one) => one && one.woId === 'WO-RACE-PROGRESS' && one.contractorId === 'C-RACE' && String(one.at || '').slice(0, 10) === '2026-12-20');
    assert.equal(raceOnOffice.length, 1, `the office holds ${raceOnOffice.length} reports for WO-RACE-PROGRESS, C-RACE, 2026-12-20, not 1`);
    assert.equal(raceOnOffice[0].id, otherRace.id, `the office kept ${raceOnOffice[0].id}, not the other phone's report`);

    /* The browser dropped its own report and took the office's report. */
    let tookOfficeReport = false;
    for (let waited = 0; waited < 10_000; waited += 200) {
      const local = await page.evaluate(() => {
        try {
          const held = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
          return held && held.roofing && Array.isArray(held.roofing.dailyProgress) ? held.roofing.dailyProgress : [];
        } catch (err) {
          return [];
        }
      });
      if (local.some((one) => one && one.id === otherRace.id) && !local.some((one) => one && one.id === raceReport.id)) { tookOfficeReport = true; break; }
      await sleep(200);
    }
    assert.ok(tookOfficeReport, 'the browser did not drop its own progress report and take the office report');
    await page.evaluate(() => { location.hash = '#/admin-edit/records'; });
    await page.waitForSelector('#app .card', { hasText: 'Daily progress reports', timeout: 30_000 });
    const progressCard = page.locator('#app .card', { hasText: 'Daily progress reports' }).first();
    await progressCard.locator('[data-action="ae-browse"][data-path="roofing.dailyProgress"]').first().click();
    await page.waitForSelector('#modal-root .modal', { timeout: 15_000 });
    const modalText = (await page.evaluate(() => document.querySelector('#modal-root .modal')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(modalText.includes(otherRace.id), `the progress collection does not show the office report ${otherRace.id}: ${JSON.stringify(modalText.slice(0, 600))}`);
    assert.ok(!modalText.includes(raceReport.id), `the progress collection still shows the refused browser report ${raceReport.id}`);
    await sleep(4_000);
    const after = await officeProgress();
    assert.equal(after.length, beforeRace + 1, `a later save put ${after.length - (beforeRace + 1)} extra progress report(s) in the office`);
    assert.equal(after.filter((one) => one && one.woId === 'WO-RACE-PROGRESS' && one.contractorId === 'C-RACE' && String(one.at || '').slice(0, 10) === '2026-12-20').length, 1, 'a later save put a second report for WO-RACE-PROGRESS, C-RACE, 2026-12-20 in the office');
    console.log(`the browser's late save is locked: the office keeps one report ${otherRace.id}, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact progress lock passed: the office refuses a daily progress report it already holds for the same job, crew phone and day, so two phones save it once');
