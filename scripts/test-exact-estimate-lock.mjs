// The estimate is a real office-side lock, so two phones cannot price the
// same quote request into two estimates.
//
//   node scripts/test-exact-estimate-lock.mjs
//
// An estimate is started from a quote request ("Estimate this request" in the
// quote request inbox), and the phone gives it its own number from its own
// clock (EST-118402, EST-118409...). Two phones that priced the same request
// gave it different numbers, so the office kept both estimate rows and counted
// the same request twice. The office now takes the lock inside the save that
// writes its own record: an estimate whose quote request the office already
// holds under another number is refused, and the save answers with the
// estimate it kept. A new job or quote written for a refused estimate in the
// same save goes with it.
//
// This check runs five parts:
//   1. A second phone's late save arrives after the first phone's estimate,
//      with a different number for the same quote request. The office refuses
//      the second copy. An estimate from another request stands, and an
//      estimate with no request on it is not locked. A bundle of estimate,
//      quote and draft job sent for a request the office already priced leaves
//      no stray estimate, quote or job.
//   2. Two saves for one new request go to the office at the same moment. The
//      office keeps one estimate, and the other phone is told its copy was
//      refused.
//   2b. A correction that moves an estimate onto a request the office already
//      has an estimate for is refused, and the office keeps its own copy.
//   3. A real browser estimates a quote request from the quote request inbox.
//      While its save is on its way, another phone estimates the same request.
//      The office keeps one estimate, and the browser drops its own, keeps the
//      office's estimate, and shows "Estimate saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3512;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-estimate-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactEstimateLock26!';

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

const est = (id, extra = {}) => ({
  id,
  at: '2026-12-16T09:00:00.000Z',
  mode: 'deep',
  trade: 'roofing',
  customer: 'Exact Lock Customer',
  customerEmail: 'exactlock@example.com',
  address: '1 Exact Lock Street',
  city: 'Calgary',
  title: 'Roofing \u2014 Exact Lock Customer',
  product: 'GAF \u00B7 Timberline HDZ',
  colour: 'Charcoal',
  areaSqft: 2400,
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
  squares: 24,
  wastePct: 10,
  estimate: 26000,
  quotePrice: '',
  salesRep: 'Office',
  createdBy: 'Office',
  materialsTotal: 5000,
  status: 'estimate',
  woId: '',
  requestId: '',
  sentAt: '',
  sentTo: '',
  ...extra,
});
const quote = (id, estimateId) => ({ id, estimateId, status: 'sent', customer: 'Exact Lock Customer', sentAt: '2026-12-16T09:00:00.000Z' });
const job = (id, estimateId) => ({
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
  estimate: 26000,
  rate: 500,
  status: 'draft',
  installed: {},
  crewSize: 0,
  createdAt: '2026-12-16T09:00:00.000Z',
  estimateId,
  auction: { status: 'draft', pricingUnit: 'bundle', listedPerBundle: 60, reservePerBundle: 50, bidFee: 25, bids: [], winnerId: null, awardedAt: null },
});
const RACE_REQUEST = {
  id: 'QR-9001',
  name: 'Exact Lock Race Customer',
  phone: '403-555-0199',
  email: 'raceest@example.com',
  address: '7 Exact Lock Avenue',
  city: 'Calgary',
  trade: 'Roofing',
  areaSqft: 2400,
  description: 'Replace the roof shingles and fix the flashing around the chimney.',
  at: '2026-12-16T09:00:00.000Z',
  status: 'New',
  source: 'Customer portal',
};
const estName = (requestId) => `estimate|request:${requestId}`;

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
        workOrders: [], contractors: [], estimates: [], quoteRequests: [RACE_REQUEST], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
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
const officeEstimates = async () => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return Array.isArray(roofing.estimates) ? roofing.estimates.filter((one) => one && one.id) : [];
};
const officeQuotes = async () => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return Array.isArray(roofing.quotes) ? roofing.quotes.filter((one) => one && one.id) : [];
};
const officeJobs = async () => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return Array.isArray(roofing.workOrders) ? roofing.workOrders.filter((one) => one && one.id) : [];
};
const officeRequest = async (id) => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return (Array.isArray(roofing.quoteRequests) ? roofing.quoteRequests : []).find((one) => one && one.id === id) || null;
};
const saveRoofing = async (parts, baseRev, stateForRoofing) => {
  const roofingNow = (stateForRoofing && stateForRoofing.data && stateForRoofing.data.roofing) || { workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], reviews: [], quotes: [], weatherCity: 'Calgary' };
  const changedRows = {};
  const roofing = { ...roofingNow };
  const holding = [];
  if (parts.estimates) {
    changedRows.roofingEstimates = { rows: parts.estimates, gone: [] };
    roofing.estimates = parts.estimates;
    holding.push('roofingEstimates');
  }
  if (parts.quotes) {
    changedRows.roofingQuotes = { rows: parts.quotes, gone: [] };
    roofing.quotes = parts.quotes;
    holding.push('roofingQuotes');
  }
  if (parts.jobs) {
    changedRows.workOrders = { rows: parts.jobs, gone: [] };
    roofing.workOrders = parts.jobs;
    holding.push('workOrders');
  }
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({ partial: true, changedRows, data: { roofing }, holding, baseRev }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveRoofing({ estimates: [est('EST-1001', { requestId: 'QR-0001' })] }, Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedEstimates || []).length, `the office refused the first phone's estimate: ${JSON.stringify(first.body.lockedEstimates || []).slice(0, 300)}`);
  let estimates = await officeEstimates();
  assert.equal(estimates.length, 1, `the office holds ${estimates.length} estimates after the first save, not 1`);

  /* An estimate for a different quote request still stands. */
  state = await readState();
  const apart = await saveRoofing({ estimates: [est('EST-1002', { requestId: 'QR-0002' })] }, Number(state.rev), state);
  assert.equal(apart.status, 200, `the second estimate's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedEstimates || []).length, `the office refused an estimate for another request: ${JSON.stringify(apart.body.lockedEstimates || []).slice(0, 300)}`);
  estimates = await officeEstimates();
  assert.equal(estimates.length, 2, `the office holds ${estimates.length} estimates after the second request's estimate, not 2`);

  /* Phone two priced the same quote request on its own, under its own number. */
  state = await readState();
  const late = await saveRoofing({ estimates: [est('EST-9001', { requestId: 'QR-0001' })] }, Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedEstimates) ? late.body.lockedEstimates : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} estimates on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'EST-9001', `the office refused ${lockedOne[0].id}, not the second phone's estimate`);
  assert.equal(lockedOne[0].name, estName('QR-0001'), `the locked estimate is named ${lockedOne[0].name}, not ${estName('QR-0001')}`);
  assert.equal(lockedOne[0].heldId, 'EST-1001', `the office kept ${lockedOne[0].heldId}, not the first phone's estimate`);
  assert.ok(lockedOne[0].estimate && lockedOne[0].estimate.id === 'EST-1001', 'the office did not answer with the estimate it kept');
  assert.equal(lockedOne[0].oldEstimate, null, 'a brand new refused estimate came back with an older estimate under its number');
  estimates = await officeEstimates();
  assert.equal(estimates.length, 2, `the office holds ${estimates.length} estimates after the second phone's save, not 2: ${JSON.stringify(estimates.map((one) => one.id))}`);
  assert.equal(estimates.filter((one) => one.requestId === 'QR-0001').length, 1, 'the office holds two estimates for QR-0001');

  /* An estimate with no quote request on it has no name and is not locked. */
  state = await readState();
  const bareOne = await saveRoofing({ estimates: [est('EST-1003')] }, Number(state.rev), state);
  assert.equal(bareOne.status, 200, `the first bare estimate answered ${bareOne.status}: ${JSON.stringify(bareOne.body).slice(0, 200)}`);
  assert.ok(!(bareOne.body.lockedEstimates || []).length, 'the office refused an estimate with no request');
  state = await readState();
  const bareTwo = await saveRoofing({ estimates: [est('EST-1004')] }, Number(state.rev), state);
  assert.equal(bareTwo.status, 200, `the second bare estimate answered ${bareTwo.status}: ${JSON.stringify(bareTwo.body).slice(0, 200)}`);
  assert.ok(!(bareTwo.body.lockedEstimates || []).length, 'the office refused a second estimate with no request');
  estimates = await officeEstimates();
  assert.equal(estimates.length, 4, `the office holds ${estimates.length} estimates after the bare estimates, not 4: ${JSON.stringify(estimates.map((one) => one.id))}`);
  let sums = await readFeed();
  assert.equal(Number(sums.estimates.count), 4, `the office counts ${sums.estimates.count} estimates, not 4`);
  console.log('the second phone\'s late save is locked: the office keeps one estimate per quote request, and estimates with no request are not locked');

  /* A bundle from a phone that sent its estimate: the estimate, its quote and
     its draft job. The first bundle stands. A second phone's bundle for the same
     request has its estimate refused, and its quote and job go with it. */
  state = await readState();
  const bundleOne = await saveRoofing({ estimates: [est('EST-9002', { requestId: 'QR-0003' })], quotes: [quote('Q-9101', 'EST-9002')], jobs: [job('WO-9101', 'EST-9002')] }, Number(state.rev), state);
  assert.equal(bundleOne.status, 200, `the first bundle answered ${bundleOne.status}: ${JSON.stringify(bundleOne.body).slice(0, 200)}`);
  assert.ok(!(bundleOne.body.lockedEstimates || []).length && !(bundleOne.body.lockedQuotes || []).length && !(bundleOne.body.lockedJobs || []).length, `the office refused part of the first bundle: ${JSON.stringify({ est: bundleOne.body.lockedEstimates, quote: bundleOne.body.lockedQuotes, job: bundleOne.body.lockedJobs }).slice(0, 300)}`);
  estimates = await officeEstimates();
  assert.equal(estimates.length, 5, `the office holds ${estimates.length} estimates after the first bundle, not 5`);
  state = await readState();
  const bundleTwo = await saveRoofing({ estimates: [est('EST-9003', { requestId: 'QR-0003' })], quotes: [quote('Q-9102', 'EST-9003')], jobs: [job('WO-9102', 'EST-9003')] }, Number(state.rev), state);
  assert.equal(bundleTwo.status, 200, `the second bundle answered ${bundleTwo.status}: ${JSON.stringify(bundleTwo.body).slice(0, 200)}`);
  const bundleLock = Array.isArray(bundleTwo.body.lockedEstimates) ? bundleTwo.body.lockedEstimates : [];
  assert.equal(bundleLock.length, 1, `the office locked ${bundleLock.length} estimates on the second bundle, not 1`);
  assert.equal(bundleLock[0].id, 'EST-9003', `the office refused ${bundleLock[0].id}, not the second bundle's estimate`);
  assert.equal(bundleLock[0].heldId, 'EST-9002', `the office kept ${bundleLock[0].heldId}, not the first bundle's estimate`);
  assert.equal(bundleLock[0].name, estName('QR-0003'), `the locked bundle estimate is named ${bundleLock[0].name}`);
  estimates = await officeEstimates();
  assert.equal(estimates.length, 5, `the office holds ${estimates.length} estimates after the second bundle, not 5: ${JSON.stringify(estimates.map((one) => one.id))}`);
  assert.equal(estimates.filter((one) => one.requestId === 'QR-0003').length, 1, 'the office holds two estimates for QR-0003');
  const quoteRows = await officeQuotes();
  assert.equal(quoteRows.length, 1, `the office holds ${quoteRows.length} quotes after the second bundle, not 1: ${JSON.stringify(quoteRows.map((one) => one.id))}`);
  assert.equal(quoteRows[0].id, 'Q-9101', `the office holds quote ${quoteRows[0].id}, not the first bundle's Q-9101`);
  const jobRows = await officeJobs();
  assert.equal(jobRows.length, 1, `the office holds ${jobRows.length} jobs after the second bundle, not 1: ${JSON.stringify(jobRows.map((one) => one.id))}`);
  assert.equal(jobRows[0].id, 'WO-9101', `the office holds job ${jobRows[0].id}, not the first bundle's WO-9101`);
  sums = await readFeed();
  assert.equal(Number(sums.estimates.count), 5, `the office counts ${sums.estimates.count} estimates after the second bundle, not 5`);
  assert.equal(Number(sums.jobs.count), 1, `the office counts ${sums.jobs.count} jobs after the second bundle, not 1`);
  console.log('a second phone\'s bundle for the same request leaves no stray estimate, quote or job: the office keeps the first bundle');

  /* ---------- Part 2: two saves for one new request at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = est('EST-1005', { requestId: 'QR-0004' });
  const phoneB = est('EST-9004', { requestId: 'QR-0004' });
  const answers = await Promise.all([
    saveRoofing({ estimates: [phoneA] }, rev2, state).then((res) => ({ res, row: phoneA })),
    saveRoofing({ estimates: [phoneB] }, rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedEstimates || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedEstimates || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment estimates, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment estimates, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the estimate');
  assert.equal(refused[0].res.body.lockedEstimates[0].id, refused[0].row.id, 'the refused phone is not told which estimate was refused');
  assert.equal(refused[0].res.body.lockedEstimates[0].heldId, accepted[0].row.id, 'the refused phone is not told which estimate the office kept');
  assert.equal(refused[0].res.body.lockedEstimates[0].name, estName('QR-0004'), 'the refused estimate does not name the request');
  estimates = await officeEstimates();
  assert.equal(estimates.length, 6, `the office holds ${estimates.length} estimates after the same-moment saves, not 6: ${JSON.stringify(estimates.map((one) => one.id))}`);
  assert.equal(estimates.filter((one) => one.requestId === 'QR-0004').length, 1, 'the office holds two estimates for QR-0004');
  sums = await readFeed();
  assert.equal(Number(sums.estimates.count), 6, `the office counts ${sums.estimates.count} estimates after the same-moment saves, not 6`);
  console.log('two same-moment saves: the office keeps one estimate for the new request');

  /* ---------- Part 2b: a correction that moves an estimate onto a request the office already holds ---------- */
  state = await readState();
  const heldFirst = estimates.find((one) => one.id === 'EST-1001');
  const movedEstimate = { ...heldFirst, requestId: 'QR-0002' };
  const move = await saveRoofing({ estimates: [movedEstimate] }, Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedEstimates) ? move.body.lockedEstimates : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} estimates on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'EST-1001', `the office refused ${movedLock[0].id}, not the corrected estimate`);
  assert.equal(movedLock[0].heldId, 'EST-1002', `the office held ${movedLock[0].heldId}, not the estimate already on QR-0002`);
  assert.equal(movedLock[0].name, estName('QR-0002'), 'the refused correction does not name the request it moved to');
  assert.ok(movedLock[0].estimate && movedLock[0].estimate.id === 'EST-1002', 'the office did not answer with the estimate it kept on QR-0002');
  assert.ok(movedLock[0].oldEstimate && movedLock[0].oldEstimate.id === 'EST-1001' && movedLock[0].oldEstimate.requestId === 'QR-0001', 'the office did not answer with its own copy of the corrected estimate');
  estimates = await officeEstimates();
  assert.equal(estimates.length, 6, `the office holds ${estimates.length} estimates after the refused correction, not 6`);
  assert.equal(estimates.find((one) => one.id === 'EST-1001').requestId, 'QR-0001', 'the refused correction moved EST-1001 to another request in the office');
  sums = await readFeed();
  assert.equal(Number(sums.estimates.count), 6, `the office counts ${sums.estimates.count} estimates after the refused correction, not 6`);
  console.log('a correction that moves an estimate onto a request the office already priced is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser estimates a quote request while another phone estimates the same request ---------- */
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
        if (data && Array.isArray(data.lockedEstimates) && data.lockedEstimates.length) browserLock = data.lockedEstimates;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/quotes'; });
    const estimateBtn = page.locator('button[data-qr-estimate="QR-9001"]:visible').first();
    await estimateBtn.waitFor({ timeout: 60_000 });
    await estimateBtn.click();
    await page.waitForSelector('[data-est-portal]', { timeout: 60_000 });
    await sleep(800);
    await page.locator('[data-est-save]:visible').first().click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has saved the estimate locally and its save is on its way (the
       app waits a moment before it saves). The other phone estimates the same
       request now, under its own number. */
    let savedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Estimate saved/i.test(await toastText())) { savedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(savedSeen, `the browser did not save the estimate before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherEstimate = est('EST-9000', { requestId: 'QR-9001', customer: 'Exact Lock Race Customer', address: '7 Exact Lock Avenue' });
    const otherPost = await saveRoofing({ estimates: [otherEstimate] }, Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedEstimates || []).length, `the office refused the other phone's estimate: ${JSON.stringify(otherPost.body.lockedEstimates || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeEstimates();
    assert.equal(beforeBrowserSave.length, 7, `the office holds ${beforeBrowserSave.length} estimates after the other phone saved, not 7`);
    /* The browser's save lands after the other phone's. The office refuses its
       estimate and the browser says the estimate was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Estimate saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its estimate was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === estName('QR-9001'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked estimates for the race request, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'EST-9000', `the office refused ${refusedKey}, not the browser's own estimate`);
    assert.equal(refusedOne[0].heldId, 'EST-9000', `the office kept ${refusedOne[0].heldId}, not the other phone's estimate`);
    assert.ok(refusedOne[0].estimate && refusedOne[0].estimate.id === 'EST-9000', 'the office did not answer the browser with the estimate it kept');
    estimates = await officeEstimates();
    assert.equal(estimates.length, 7, `the office holds ${estimates.length} estimates after the browser's save, not 7: ${JSON.stringify(estimates.map((one) => one.id))}`);
    const raceEstimates = estimates.filter((one) => one.requestId === 'QR-9001');
    assert.equal(raceEstimates.length, 1, `the office holds ${raceEstimates.length} estimates for QR-9001, not 1: ${JSON.stringify(raceEstimates.map((one) => one.id))}`);
    assert.equal(raceEstimates[0].id, 'EST-9000', `the office kept ${raceEstimates[0].id}, not the other phone's estimate`);
    await sleep(4_000);
    const after = await officeEstimates();
    assert.equal(after.length, 7, `a later save put ${after.length - 7} extra estimate(s) in the office`);
    assert.equal(after.filter((one) => one.requestId === 'QR-9001').length, 1, 'a later save put a second race estimate in the office');
    sums = await readFeed();
    assert.equal(Number(sums.estimates.count), 7, `the office counts ${sums.estimates.count} estimates after the browser saved one, not 7`);
    /* The browser only saved a draft, so the quote request keeps no estimate
       link (the app sets that when an estimate is sent). It never points at the
       refused estimate. */
    const request = await officeRequest('QR-9001');
    assert.notEqual(String((request && request.estimateId) || ''), refusedKey, 'the office quote request points at the browser\'s refused estimate');
    assert.equal(String((request && request.estimateId) || ''), '', `the office quote request points at ${request && request.estimateId}, not nothing after a draft save`);
    /* The browser dropped its own estimate and took the office's estimate: the
       screen shows the office's id and not the browser's refused one. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /EST-9000/, 'the estimator screen did not show the office\'s estimate EST-9000 after the lock');
    assert.ok(!screen.includes(refusedKey), `the estimator screen still shows the browser's refused estimate ${refusedKey}`);
    console.log(`the browser's late save is locked: the office keeps one race estimate EST-9000, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact estimate lock passed: the office refuses an estimate it already holds, so two phones price a request once');
