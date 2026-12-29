// The job is a real office-side lock, so two phones cannot start or save the
// same job twice.
//
//   node scripts/test-exact-job-lock.mjs
//
// A job is started from a signed estimate, a quote request or a sale room, and
// the phone gives it its own number from its own counter (WO-2407, WO-2414...).
// Two phones that started the same job gave it different numbers, so the
// office kept both job rows and counted the job twice. The office now takes the
// lock inside the save that writes its own record: a job whose estimate, quote
// request or sale room the office already holds under another number is
// refused, and the save answers with the job it kept.
//
// This check runs five parts:
//   1. A second phone's late save arrives after the first phone's job, with a
//      different number for the same signed estimate. The office refuses the
//      second copy. Jobs from a quote request and from a sale room are locked
//      by those too, and a job with none of the three is not locked.
//   2. Two saves for one new job go to the office at the same moment. The
//      office keeps one job, and the other phone is told its copy was refused.
//   2b. A correction that moves a job onto an estimate the office already has a
//      job for is refused, and the office keeps its own copy.
//   3. A real browser starts a job from a signed estimate on the Work orders
//      page. While its save is on its way, another phone starts the same job.
//      The office keeps one job, and the browser drops its own, keeps the
//      office's job, points the estimate at it, and shows "Work order started
//      on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3511;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-job-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactJobLock26!';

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
const clone = (value) => JSON.parse(JSON.stringify(value));
const job = (id, extra = {}) => ({
  id,
  trade: 'roofing',
  title: 'Exact Lock Job',
  address: '1 Exact Lock Street',
  city: 'Calgary',
  postal: 'T2P 0A1',
  customer: 'Exact Lock Customer',
  product: 'GAF \u00B7 Timberline HDZ',
  colour: 'Charcoal',
  bundles: 100,
  pitch: 6,
  estimate: 24000,
  rate: 500,
  status: 'draft',
  installed: {},
  crewSize: 0,
  createdAt: '2026-12-16T09:00:00.000Z',
  auction: { status: 'draft', pricingUnit: 'bundle', listedPerBundle: 60, reservePerBundle: 50, bidFee: 25, bids: [], winnerId: null, awardedAt: null },
  ...extra,
});
const RACE_EST = {
  id: 'EST-RACE',
  at: '2026-12-16T09:00:00.000Z',
  mode: 'quick',
  trade: 'roofing',
  customer: 'Exact Lock Race Customer',
  customerEmail: 'racejob@example.com',
  address: '9 Exact Lock Road',
  city: 'Calgary',
  title: 'Roofing \u2014 Exact Lock Race Customer',
  product: 'GAF \u00B7 Timberline HDZ',
  colour: 'Charcoal',
  areaSqft: 2200,
  pitch: 6,
  roofType: 'gable',
  style: 'lap',
  notes: '',
  photos: [],
  lineEdits: {},
  lineChoice: {},
  customLines: [],
  equipment: [],
  roofPanels: [],
  roofRuns: {},
  sitePhotos: {},
  roofLookup: null,
  measure: {},
  rate: 500,
  units: 100,
  unitsLabel: 'bundles',
  squares: 22,
  wastePct: 10,
  estimate: 24000,
  quotePrice: '',
  salesRep: 'Office',
  createdBy: 'Office',
  materialsTotal: 5000,
  status: 'signed',
  woId: '',
  requestId: '',
  sentAt: '2026-12-16T09:00:00.000Z',
  sentTo: 'racejob@example.com',
  quoteId: 'Q-9001',
  quotedAt: '2026-12-16T09:00:00.000Z',
  signedAt: '2026-12-16T09:30:00.000Z',
  signedBy: 'Exact Lock Race Customer',
  signature: 'Exact Lock Race Customer',
  signedEmail: 'racejob@example.com',
};
const jobName = (kind, value) => `job|${kind}:${value}`;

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
      roofing: {
        workOrders: [], contractors: [], estimates: [RACE_EST], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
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
const readFeed = async () => ((await (await api('/state?lean=1')).json()).sums || {});
const officeJobs = async () => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return Array.isArray(roofing.workOrders) ? roofing.workOrders.filter((one) => one && one.id) : [];
};
const officeEstimate = async (id) => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return (Array.isArray(roofing.estimates) ? roofing.estimates : []).find((one) => one && one.id === id) || null;
};
const saveJobs = async (rows, baseRev, stateForRoofing) => {
  const roofingNow = (stateForRoofing && stateForRoofing.data && stateForRoofing.data.roofing) || { workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], reviews: [], weatherCity: 'Calgary' };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { workOrders: { rows, gone: [] } },
      data: { roofing: { ...roofingNow, workOrders: rows } },
      holding: ['workOrders'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveJobs([job('WO-1001', { estimateId: 'EST-0001' })], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedJobs || []).length, `the office refused the first phone's job: ${JSON.stringify(first.body.lockedJobs || []).slice(0, 300)}`);
  let jobs = await officeJobs();
  assert.equal(jobs.length, 1, `the office holds ${jobs.length} jobs after the first save, not 1`);

  /* A job for a different estimate still stands. */
  state = await readState();
  const apart = await saveJobs([job('WO-1002', { estimateId: 'EST-0002' })], Number(state.rev), state);
  assert.equal(apart.status, 200, `the second job's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedJobs || []).length, `the office refused a job for another estimate: ${JSON.stringify(apart.body.lockedJobs || []).slice(0, 300)}`);
  jobs = await officeJobs();
  assert.equal(jobs.length, 2, `the office holds ${jobs.length} jobs after the second estimate's job, not 2`);

  /* Phone two turned the same signed estimate into a job on its own, under a
     different job number. */
  state = await readState();
  const late = await saveJobs([job('WO-9001', { estimateId: 'EST-0001' })], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedJobs) ? late.body.lockedJobs : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} jobs on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'WO-9001', `the office refused ${lockedOne[0].id}, not the second phone's job`);
  assert.equal(lockedOne[0].name, jobName('estimate', 'EST-0001'), `the locked job is named ${lockedOne[0].name}, not ${jobName('estimate', 'EST-0001')}`);
  assert.equal(lockedOne[0].heldId, 'WO-1001', `the office kept ${lockedOne[0].heldId}, not the first phone's job`);
  assert.ok(lockedOne[0].job && lockedOne[0].job.id === 'WO-1001', 'the office did not answer with the job it kept');
  assert.equal(lockedOne[0].oldJob, null, 'a brand new refused job came back with an older job under its number');
  jobs = await officeJobs();
  assert.equal(jobs.length, 2, `the office holds ${jobs.length} jobs after the second phone's save, not 2: ${JSON.stringify(jobs.map((one) => one.id))}`);
  assert.equal(jobs.filter((one) => one.estimateId === 'EST-0001').length, 1, 'the office holds two jobs for EST-0001');

  /* A job launched from a quote request is locked by that request, and one
     written from a sale room is locked by that room. */
  state = await readState();
  const fromRequest = await saveJobs([job('WO-1003', { requestId: 'REQ-0001' })], Number(state.rev), state);
  assert.equal(fromRequest.status, 200, `the quote request job answered ${fromRequest.status}: ${JSON.stringify(fromRequest.body).slice(0, 200)}`);
  assert.ok(!(fromRequest.body.lockedJobs || []).length, `the office refused a job from a new quote request: ${JSON.stringify(fromRequest.body.lockedJobs || []).slice(0, 300)}`);
  state = await readState();
  const requestAgain = await saveJobs([job('WO-9002', { requestId: 'REQ-0001' })], Number(state.rev), state);
  const requestLock = Array.isArray(requestAgain.body.lockedJobs) ? requestAgain.body.lockedJobs : [];
  assert.equal(requestLock.length, 1, `the office locked ${requestLock.length} jobs for the quote request, not 1`);
  assert.equal(requestLock[0].name, jobName('request', 'REQ-0001'), `the request job is named ${requestLock[0].name}`);
  assert.equal(requestLock[0].heldId, 'WO-1003', `the office kept ${requestLock[0].heldId}, not the first request job`);
  state = await readState();
  const fromSale = await saveJobs([job('WO-1004', { saleId: 'SALE-0001' })], Number(state.rev), state);
  assert.equal(fromSale.status, 200, `the sale room job answered ${fromSale.status}: ${JSON.stringify(fromSale.body).slice(0, 200)}`);
  assert.ok(!(fromSale.body.lockedJobs || []).length, `the office refused a job from a new sale room: ${JSON.stringify(fromSale.body.lockedJobs || []).slice(0, 300)}`);
  state = await readState();
  const saleAgain = await saveJobs([job('WO-9003', { saleId: 'SALE-0001' })], Number(state.rev), state);
  const saleLock = Array.isArray(saleAgain.body.lockedJobs) ? saleAgain.body.lockedJobs : [];
  assert.equal(saleLock.length, 1, `the office locked ${saleLock.length} jobs for the sale room, not 1`);
  assert.equal(saleLock[0].name, jobName('sale', 'SALE-0001'), `the sale job is named ${saleLock[0].name}`);
  assert.equal(saleLock[0].heldId, 'WO-1004', `the office kept ${saleLock[0].heldId}, not the first sale job`);

  /* A job with no estimate, request or sale room has no name and is not
     locked: two admin jobs both stand. */
  state = await readState();
  const bareOne = await saveJobs([job('WO-1005')], Number(state.rev), state);
  assert.equal(bareOne.status, 200, `the first bare job answered ${bareOne.status}: ${JSON.stringify(bareOne.body).slice(0, 200)}`);
  assert.ok(!(bareOne.body.lockedJobs || []).length, 'the office refused a job with no source');
  state = await readState();
  const bareTwo = await saveJobs([job('WO-1006')], Number(state.rev), state);
  assert.equal(bareTwo.status, 200, `the second bare job answered ${bareTwo.status}: ${JSON.stringify(bareTwo.body).slice(0, 200)}`);
  assert.ok(!(bareTwo.body.lockedJobs || []).length, 'the office refused a second job with no source');
  jobs = await officeJobs();
  assert.equal(jobs.length, 6, `the office holds ${jobs.length} jobs after the source checks, not 6: ${JSON.stringify(jobs.map((one) => one.id))}`);
  let sums = await readFeed();
  assert.equal(Number(sums.jobs.count), 6, `the office counts ${sums.jobs.count} jobs, not 6`);
  console.log('the second phone\'s late save is locked: the office keeps one job per estimate, quote request and sale room, and bare jobs are not locked');

  /* ---------- Part 2: two saves for one new job at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = job('WO-1007', { estimateId: 'EST-0003' });
  const phoneB = job('WO-9004', { estimateId: 'EST-0003' });
  const answers = await Promise.all([
    saveJobs([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveJobs([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedJobs || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedJobs || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment jobs, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment jobs, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the job');
  assert.equal(refused[0].res.body.lockedJobs[0].id, refused[0].row.id, 'the refused phone is not told which job was refused');
  assert.equal(refused[0].res.body.lockedJobs[0].heldId, accepted[0].row.id, 'the refused phone is not told which job the office kept');
  assert.equal(refused[0].res.body.lockedJobs[0].name, jobName('estimate', 'EST-0003'), 'the refused job does not name the estimate');
  jobs = await officeJobs();
  assert.equal(jobs.length, 7, `the office holds ${jobs.length} jobs after the same-moment saves, not 7: ${JSON.stringify(jobs.map((one) => one.id))}`);
  assert.equal(jobs.filter((one) => one.estimateId === 'EST-0003').length, 1, 'the office holds two jobs for EST-0003');
  sums = await readFeed();
  assert.equal(Number(sums.jobs.count), 7, `the office counts ${sums.jobs.count} jobs after the same-moment saves, not 7`);
  console.log('two same-moment saves: the office keeps one job for the new estimate');

  /* ---------- Part 2b: a correction that moves a job onto an estimate the office already holds ---------- */
  state = await readState();
  const heldFirst = jobs.find((one) => one.id === 'WO-1001');
  const movedJob = { ...heldFirst, estimateId: 'EST-0002' };
  const move = await saveJobs([movedJob], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedJobs) ? move.body.lockedJobs : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} jobs on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'WO-1001', `the office refused ${movedLock[0].id}, not the corrected job`);
  assert.equal(movedLock[0].heldId, 'WO-1002', `the office held ${movedLock[0].heldId}, not the job already on EST-0002`);
  assert.equal(movedLock[0].name, jobName('estimate', 'EST-0002'), 'the refused correction does not name the estimate it moved to');
  assert.ok(movedLock[0].job && movedLock[0].job.id === 'WO-1002', 'the office did not answer with the job it kept on EST-0002');
  assert.ok(movedLock[0].oldJob && movedLock[0].oldJob.id === 'WO-1001' && movedLock[0].oldJob.estimateId === 'EST-0001', 'the office did not answer with its own copy of the corrected job');
  jobs = await officeJobs();
  assert.equal(jobs.length, 7, `the office holds ${jobs.length} jobs after the refused correction, not 7`);
  assert.equal(jobs.find((one) => one.id === 'WO-1001').estimateId, 'EST-0001', 'the refused correction moved WO-1001 to another estimate in the office');
  sums = await readFeed();
  assert.equal(Number(sums.jobs.count), 7, `the office counts ${sums.jobs.count} jobs after the refused correction, not 7`);
  console.log('a correction that moves a job onto an estimate the office already has a job for is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser starts a job while another phone starts the same job ---------- */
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
        if (data && Array.isArray(data.lockedJobs) && data.lockedJobs.length) browserLock = data.lockedJobs;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.goto(`${LOCAL}#/work-orders`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const fromEstimate = page.locator('[data-wo-from-estimate="EST-RACE"]').first();
    await fromEstimate.waitFor({ timeout: 60_000 });
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    await fromEstimate.click();
    /* The browser has started the draft job locally and its save is on its way
       (the app waits a moment before it saves). The other phone starts the same
       job now, under its own number. */
    let startedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Draft work order started/i.test(await toastText())) { startedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(startedSeen, `the browser did not start the job before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherJob = job('WO-9500', { estimateId: 'EST-RACE', customer: 'Exact Lock Race Customer', address: '9 Exact Lock Road' });
    const otherPost = await saveJobs([otherJob], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedJobs || []).length, `the office refused the other phone's job: ${JSON.stringify(otherPost.body.lockedJobs || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeJobs();
    assert.equal(beforeBrowserSave.length, 8, `the office holds ${beforeBrowserSave.length} jobs after the other phone saved, not 8`);
    /* The browser's save lands after the other phone's. The office refuses its
       job and the browser says the job was started on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Work order started on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its job was started on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === jobName('estimate', 'EST-RACE'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked jobs for the race job, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'WO-9500', `the office refused ${refusedKey}, not the browser's own job`);
    assert.equal(refusedOne[0].heldId, 'WO-9500', `the office kept ${refusedOne[0].heldId}, not the other phone's job`);
    assert.ok(refusedOne[0].job && refusedOne[0].job.id === 'WO-9500', 'the office did not answer the browser with the job it kept');
    jobs = await officeJobs();
    assert.equal(jobs.length, 8, `the office holds ${jobs.length} jobs after the browser's save, not 8: ${JSON.stringify(jobs.map((one) => one.id))}`);
    const raceJobs = jobs.filter((one) => one.estimateId === 'EST-RACE');
    assert.equal(raceJobs.length, 1, `the office holds ${raceJobs.length} jobs for EST-RACE, not 1: ${JSON.stringify(raceJobs.map((one) => one.id))}`);
    assert.equal(raceJobs[0].id, 'WO-9500', `the office kept ${raceJobs[0].id}, not the other phone's job`);
    await sleep(4_000);
    const after = await officeJobs();
    assert.equal(after.length, 8, `a later save put ${after.length - 8} extra job(s) in the office`);
    assert.equal(after.filter((one) => one.estimateId === 'EST-RACE').length, 1, 'a later save put a second race job in the office');
    sums = await readFeed();
    assert.equal(Number(sums.jobs.count), 8, `the office counts ${sums.jobs.count} jobs after the browser started one, not 8`);
    const raceEstimate = await officeEstimate('EST-RACE');
    assert.equal(String((raceEstimate && raceEstimate.woId) || ''), 'WO-9500', `the office estimate points at ${raceEstimate && raceEstimate.woId}, not WO-9500`);
    /* The browser dropped its own job and took the office's job: the screen is
       on the office's job, not the browser's refused one. */
    const hash = await page.evaluate(() => location.hash);
    assert.equal(hash, '#/job/WO-9500', `the browser is on ${hash}, not the office's job WO-9500`);
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /WO-9500/, 'the job screen did not show the office\'s job WO-9500 after the lock');
    assert.match(screen, /Exact Lock Race Customer/, 'the job screen did not stay on the race job after the lock');
    console.log(`the browser's late save is locked: the office keeps one race job WO-9500, the browser takes it and points the estimate at it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact job lock passed: the office refuses a job it already holds, so two phones start it once');
