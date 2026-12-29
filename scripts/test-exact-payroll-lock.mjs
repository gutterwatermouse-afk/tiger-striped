// The pay run is a real office-side lock, so two phones cannot save the same
// pay run twice.
//
//   node scripts/test-exact-payroll-lock.mjs
//
// A pay run pays the people on one pay period. Two phones that work out and
// save the same period each give the run its own random id, so the office kept
// both rows and the office ledger counted the wages twice. The office now takes
// the lock inside the save that writes its own record: a live pay run whose
// period the office already holds under another id is refused, and the save
// answers with the run the office kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's run, with a
//      different id for the same pay period. The office refuses the second copy.
//   2. Two saves for one new pay period go to the office at the same moment.
//      The office keeps one run, and the other phone is told its copy was
//      refused.
//   3. A real browser works out a pay run and saves it. While its save is on its
//      way, another phone saves a run for the same period to the office. The
//      office keeps one run, and the browser drops its own copy, takes the
//      office's run and shows "Pay run saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { payRun } from '../shared/payroll.js';

const PORT = 3500;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-payroll-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactPayRunLock26!';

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
const dayBefore = (iso, back) => new Date(new Date(`${iso}T00:00:00Z`).getTime() - back * 86400000).toISOString().slice(0, 10);
const ONE_DAY = dayBefore(today, 1);
const TWO_DAYS = dayBefore(today, 2);
const PERIODS = 24;
const round2 = (value) => Math.round(Number(value) * 100) / 100;
const money2 = (value) => value.toLocaleString('en-CA');
const close = (got, want, what) => assert.equal(round2(got), round2(want), `the office adds up ${got} ${what}, not ${want}`);
const PEOPLE = [{ id: 'PE-0', name: 'Person 0', active: true, payType: 'salary', salary: 78000, province: 'AB' }];
const runFor = (from, to, payDate) => payRun({ employees: PEOPLE, from, to, payDate, periods: PERIODS, priorRuns: [] });
const withId = (run, id) => ({ ...run, id });
const periodName = (from, to) => `run:${from}|${to}`;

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
        workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
      },
      payroll: { employees: PEOPLE, runs: [], employer: { name: 'Tiger Striped Roofing', address: 'Calgary, AB', programAccount: '123456789RP0001', albertaAccount: '', businessNumber: '' } },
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
const officeRuns = async () => {
  const state = await readState();
  const payroll = (state && state.data && state.data.payroll) || {};
  return Array.isArray(payroll.runs) ? payroll.runs.filter((run) => run && run.id) : [];
};
const officeFor = async (from, to) => (await officeRuns()).filter((run) => run.periodStart === from && run.periodEnd === to);
const saveRuns = async (rows, baseRev, stateForPayroll) => {
  const payrollNow = (stateForPayroll && stateForPayroll.data && stateForPayroll.data.payroll) || { employees: PEOPLE, runs: [], employer: {} };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { payrollRuns: { rows, gone: [] } },
      data: { payroll: { ...payrollNow, runs: rows } },
      holding: ['payrollRuns'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const runOne = withId(runFor(today, today, today), `PAY-${today.replace(/-/g, '')}-AA01`);
  const first = await saveRuns([runOne], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedRuns || []).length, 'the office refused the first phone\'s run');
  let mine = await officeFor(today, today);
  assert.equal(mine.length, 1, `the office holds ${mine.length} runs for ${today}, not 1`);

  /* Phone two worked out the same pay period on its own and gave its run a
     different id. The office used to keep both and count the wages twice. */
  state = await readState();
  const runTwo = withId(runFor(today, today, today), `PAY-${today.replace(/-/g, '')}-BB02`);
  assert.notEqual(runTwo.id, runOne.id, 'the two phones gave the run the same id');
  const late = await saveRuns([runTwo], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedRuns) ? late.body.lockedRuns : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} pay runs on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, runTwo.id, `the office refused ${lockedOne[0].id}, not the second phone's run`);
  assert.equal(lockedOne[0].name, periodName(today, today), `the locked run is named ${lockedOne[0].name}, not ${periodName(today, today)}`);
  assert.equal(lockedOne[0].heldId, runOne.id, `the office kept ${lockedOne[0].heldId}, not the first phone's run`);
  assert.ok(lockedOne[0].run && lockedOne[0].run.id === runOne.id, 'the office did not answer with the run it kept');
  assert.equal(lockedOne[0].oldRun, null, 'a brand new refused run came back with an older run under its id');
  mine = await officeFor(today, today);
  assert.equal(mine.length, 1, `the office holds ${mine.length} runs for ${today} after the second phone's save, not 1: ${JSON.stringify(mine.map((one) => one.id))}`);
  assert.equal(mine[0].id, runOne.id, `the office kept ${mine[0].id}, not the first phone's run`);
  let sums = await readFeed();
  assert.equal(Number(sums.payroll.liveRuns), 1, `the office counts ${sums.payroll.liveRuns} live pay runs, not 1`);
  close(sums.payroll.gross, runOne.totals.gross, 'of gross wages after the second phone\'s late save');
  assert.equal(Number(sums.ledger.payrollRuns), 1, `the office ledger posted ${sums.ledger.payrollRuns} pay runs, not 1`);
  close(sums.ledger.accounts['6020'].dr, runOne.totals.gross, 'of wages in the ledger after the second phone\'s late save');
  close(sums.ledger.accounts['1000'].cr, runOne.totals.net, 'of net pay in the ledger after the second phone\'s late save');
  console.log(`the second phone's late pay run is locked: the office keeps one $${money2(round2(runOne.totals.gross))} run for ${today}`);

  /* ---------- Part 2: two saves for one new pay period at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = withId(runFor(ONE_DAY, ONE_DAY, ONE_DAY), `PAY-${ONE_DAY.replace(/-/g, '')}-CC03`);
  const phoneB = withId(runFor(ONE_DAY, ONE_DAY, ONE_DAY), `PAY-${ONE_DAY.replace(/-/g, '')}-DD04`);
  const answers = await Promise.all([
    saveRuns([phoneA], rev2, state).then((res) => ({ res, run: phoneA })),
    saveRuns([phoneB], rev2, state).then((res) => ({ res, run: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedRuns || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedRuns || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment pay runs, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment pay runs, not 1`);
  assert.notEqual(accepted[0].run.id, refused[0].run.id, 'the same phone both won and lost the pay run');
  assert.equal(refused[0].res.body.lockedRuns[0].id, refused[0].run.id, 'the refused phone is not told which run was refused');
  assert.equal(refused[0].res.body.lockedRuns[0].heldId, accepted[0].run.id, 'the refused phone is not told which run the office kept');
  assert.equal(refused[0].res.body.lockedRuns[0].name, periodName(ONE_DAY, ONE_DAY), 'the refused run does not name the pay period');
  const pair = await officeFor(ONE_DAY, ONE_DAY);
  assert.equal(pair.length, 1, `the office holds ${pair.length} runs for ${ONE_DAY} after the same-moment saves, not 1: ${JSON.stringify(pair.map((one) => one.id))}`);
  assert.equal(pair[0].id, accepted[0].run.id, `the office kept ${pair[0].id}, not the accepted run`);
  sums = await readFeed();
  assert.equal(Number(sums.payroll.liveRuns), 2, `the office counts ${sums.payroll.liveRuns} live pay runs after the same-moment saves, not 2`);
  close(sums.payroll.gross, round2(runOne.totals.gross + accepted[0].run.totals.gross), 'of gross wages after the same-moment saves');
  assert.equal(Number(sums.ledger.payrollRuns), 2, `the office ledger posted ${sums.ledger.payrollRuns} pay runs after the same-moment saves, not 2`);
  close(sums.ledger.accounts['6020'].dr, round2(runOne.totals.gross + accepted[0].run.totals.gross), 'of wages in the ledger after the same-moment saves');
  console.log(`two same-moment pay runs: the office keeps one $${money2(round2(accepted[0].run.totals.gross))} run for ${ONE_DAY}`);

  /* ---------- Part 2b: a correction that moves a run onto a period the office already holds ---------- */
  state = await readState();
  const movedRun = { ...runOne, periodStart: ONE_DAY, periodEnd: ONE_DAY, payDate: ONE_DAY };
  const move = await saveRuns([movedRun], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedRuns) ? move.body.lockedRuns : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} pay runs on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, runOne.id, `the office refused ${movedLock[0].id}, not the corrected run`);
  assert.equal(movedLock[0].heldId, accepted[0].run.id, `the office held ${movedLock[0].heldId}, not the run already on that period`);
  assert.equal(movedLock[0].name, periodName(ONE_DAY, ONE_DAY), 'the refused correction does not name the period it moved to');
  assert.ok(movedLock[0].run && movedLock[0].run.id === accepted[0].run.id, 'the office did not answer with the run it kept on that period');
  assert.ok(movedLock[0].oldRun && movedLock[0].oldRun.id === runOne.id && movedLock[0].oldRun.periodStart === today, 'the office did not answer with its own copy of the corrected run');
  mine = await officeFor(today, today);
  assert.equal(mine.length, 1, `the office holds ${mine.length} runs for ${today} after the refused correction, not 1`);
  assert.equal(mine[0].id, runOne.id, `the office lost ${runOne.id} after the refused correction`);
  assert.equal(mine[0].periodStart, today, `the refused correction moved ${runOne.id} to ${mine[0].periodStart} in the office`);
  const afterMove = await readFeed();
  assert.equal(Number(afterMove.payroll.liveRuns), 2, `the office counts ${afterMove.payroll.liveRuns} live pay runs after the refused correction, not 2`);
  close(afterMove.payroll.gross, round2(runOne.totals.gross + accepted[0].run.totals.gross), 'of gross wages after the refused correction');
  console.log('a correction that moves a run onto a period the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser saves a pay run while another phone saves the same period ---------- */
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
    let browserRunId = '';
    page.on('response', async (res) => {
      if (!/\/api\/payroll$/.test(res.url()) || res.request().method() !== 'POST') return;
      try {
        const data = await res.json();
        if (data && data.run && data.run.id) browserRunId = String(data.run.id);
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.evaluate(() => { location.hash = '#/payroll'; });
    await page.waitForFunction(() => /Payroll/.test(document.querySelector('#app')?.innerText || '') && Boolean(document.querySelector('[data-action="pr-tab"][data-pr-tab="runs"]')), { timeout: 60_000 });
    await page.locator('[data-action="pr-tab"][data-pr-tab="runs"]').first().click();
    await page.waitForSelector('#pr-from', { timeout: 30_000 });
    await page.fill('#pr-from', TWO_DAYS);
    await page.fill('#pr-to', TWO_DAYS);
    await page.fill('#pr-pay', TWO_DAYS);
    await page.fill('#pr-periods', String(PERIODS));
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    await page.locator('[data-action="pr-run"]').first().click();
    await page.locator('[data-action="pr-run-save"]').first().waitFor({ timeout: 30_000 });
    assert.ok(browserRunId, 'the office worked out no pay run for the browser');
    /* The browser saves its run locally and its save is on its way (the app
       waits a moment before it saves). The other phone saves the same period
       now, under its own id. */
    await page.locator('[data-action="pr-run-save"]').first().click();
    let readySeen = false;
    for (let waited = 0; waited < 20_000; waited += 25) {
      if (/Pay run saved/.test(await toastText())) { readySeen = true; break; }
      await sleep(25);
    }
    assert.ok(readySeen, `the browser did not save the pay run before the other phone posted: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherPhone = withId(runFor(TWO_DAYS, TWO_DAYS, TWO_DAYS), `PAY-${TWO_DAYS.replace(/-/g, '')}-EE05`);
    assert.notEqual(otherPhone.id, browserRunId, 'the other phone used the browser\'s run id');
    const otherPost = await saveRuns([otherPhone], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedRuns || []).length, `the office refused the other phone's first run: ${JSON.stringify(otherPost.body.lockedRuns || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeFor(TWO_DAYS, TWO_DAYS);
    assert.equal(beforeBrowserSave.length, 1, `the office holds ${beforeBrowserSave.length} runs for ${TWO_DAYS} after the other phone saved, not 1`);
    /* The browser's save lands after the other phone's post. The office refuses
       its run and the browser shows it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Pay run saved on another phone/.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its pay run was saved on another phone: ${JSON.stringify(lastToast)}`);
    const held = await officeFor(TWO_DAYS, TWO_DAYS);
    assert.equal(held.length, 1, `the office holds ${held.length} runs for ${TWO_DAYS} after the browser's save, not 1: ${JSON.stringify(held.map((one) => one.id))}`);
    assert.equal(held[0].id, otherPhone.id, `the office kept ${held[0].id}, not the other phone's run`);
    await sleep(3_000);
    const after = await officeFor(TWO_DAYS, TWO_DAYS);
    assert.equal(after.length, 1, `a later save put ${after.length - 1} extra run(s) for ${TWO_DAYS} in the office`);
    assert.equal(after[0].id, otherPhone.id, 'a later save put a second run for the same period in the office');
    const totalGross = round2(runOne.totals.gross + accepted[0].run.totals.gross + otherPhone.totals.gross);
    const totalNet = round2(runOne.totals.net + accepted[0].run.totals.net + otherPhone.totals.net);
    sums = await readFeed();
    assert.equal(Number(sums.payroll.liveRuns), 3, `the office counts ${sums.payroll.liveRuns} live pay runs after the browser saved one, not 3`);
    close(sums.payroll.gross, totalGross, 'of gross wages after the browser saved its run');
    assert.equal(Number(sums.ledger.payrollRuns), 3, `the office ledger posted ${sums.ledger.payrollRuns} pay runs after the browser saved one, not 3`);
    close(sums.ledger.accounts['6020'].dr, totalGross, 'of wages in the ledger after the browser saved its run');
    close(sums.ledger.accounts['1000'].cr, totalNet, 'of net pay in the ledger after the browser saved its run');
    /* The browser dropped its own run and took the office's run: the runs page
       shows the office's run and not the browser's refused run. */
    const shownIds = await page.evaluate(() => [...document.querySelectorAll('#app [data-pr-id]')].map((el) => el.getAttribute('data-pr-id')));
    assert.ok(shownIds.includes(otherPhone.id), `the browser's payroll page does not show the office's run ${otherPhone.id}: ${JSON.stringify(shownIds)}`);
    assert.ok(!shownIds.includes(browserRunId), `the browser's payroll page still shows its refused run ${browserRunId}: ${JSON.stringify(shownIds)}`);
    console.log(`the browser's late pay run is locked: the office keeps one $${money2(round2(otherPhone.totals.gross))} run for ${TWO_DAYS}, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact payroll lock passed: the office refuses a pay run the same period already has, so two phones save it once');
