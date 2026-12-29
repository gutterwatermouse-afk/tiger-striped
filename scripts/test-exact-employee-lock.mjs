// The payroll person is a real office-side lock, so two phones cannot save the
// same payroll person twice.
//
//   node scripts/test-exact-employee-lock.mjs
//
// A person added on the payroll is given an id from the phone's own clock
// (EMP-<time>). Two phones that added the same person gave it different ids,
// so the office kept both rows and the payroll counted the same person twice.
// The office now takes the lock inside the save that writes its own record: a
// payroll person whose name and email the office already holds under another
// id is refused, and the save answers with the person it kept.
//
// This check runs five parts:
//   1. A second phone's late save arrives after the first phone's person, with
//      a different id for the same name and email. The office refuses the
//      second copy. A different person still stands, and a stopped person
//      still holds their name.
//   2. Two saves for one new person go to the office at the same moment. The
//      office keeps one person, and the other phone is told its copy was
//      refused.
//   2b. A correction that changes a person onto a name and email the office
//      already holds is refused, and the office keeps its own copy.
//   3. A real browser adds a person to the payroll. While its save is on its
//      way, another phone adds the same person. The office keeps one record,
//      and the browser drops its own copy, keeps the office's person, and
//      shows "Employee saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3510;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-employee-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactEmployeeLock26!';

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
const person = (id, name, email, extra = {}) => ({
  id,
  name,
  email,
  trade: 'Roofing',
  payType: 'hourly',
  rate: 32,
  salary: 0,
  hoursPerPeriod: 80,
  startDate: today,
  cppExempt: false,
  eiExempt: false,
  province: 'AB',
  active: true,
  ...extra,
});
const nameOf = (name, email) => `person|${name.trim().replace(/\s+/g, ' ').toLowerCase()}|${String(email || '').trim().toLowerCase()}`;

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
      payroll: { employees: [], runs: [], employer: { name: 'Tiger Striped Roofing', address: 'Calgary, AB', programAccount: '123456789RP0001', albertaAccount: '', businessNumber: '' } },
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
const officeEmployees = async () => {
  const state = await readState();
  const payroll = (state && state.data && state.data.payroll) || {};
  return Array.isArray(payroll.employees) ? payroll.employees.filter((one) => one && one.id) : [];
};
const savePeople = async (rows, baseRev, stateForPayroll) => {
  const payrollNow = (stateForPayroll && stateForPayroll.data && stateForPayroll.data.payroll) || { employees: [], runs: [], employer: {} };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { payrollEmployees: { rows, gone: [] } },
      data: { payroll: { ...payrollNow, employees: rows } },
      holding: ['payrollEmployees'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const welder = person('EMP-0001', 'Exact Lock Welder', 'welder@example.com');
  const first = await savePeople([welder], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedEmployees || []).length, `the office refused the first phone's person: ${JSON.stringify(first.body.lockedEmployees || []).slice(0, 300)}`);
  let people = await officeEmployees();
  assert.equal(people.length, 1, `the office holds ${people.length} payroll people after the first save, not 1`);

  /* A different person still stands. */
  state = await readState();
  const helper = person('EMP-0002', 'Exact Lock Helper', 'helper@example.com');
  const apart = await savePeople([helper], Number(state.rev), state);
  assert.equal(apart.status, 200, `the helper's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedEmployees || []).length, `the office refused a different person: ${JSON.stringify(apart.body.lockedEmployees || []).slice(0, 300)}`);
  people = await officeEmployees();
  assert.equal(people.length, 2, `the office holds ${people.length} payroll people after the helper, not 2`);

  /* Phone two added the same welder on its own, with a different id and the
     name typed in another case with extra spaces, and the email in caps. */
  state = await readState();
  const welderAgain = person('EMP-0007', ' exact  lock WELDER ', 'Welder@Example.com');
  const late = await savePeople([welderAgain], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedEmployees) ? late.body.lockedEmployees : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} payroll people on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'EMP-0007', `the office refused ${lockedOne[0].id}, not the second phone's person`);
  assert.equal(lockedOne[0].name, nameOf('Exact Lock Welder', 'welder@example.com'), `the locked person is named ${lockedOne[0].name}, not ${nameOf('Exact Lock Welder', 'welder@example.com')}`);
  assert.equal(lockedOne[0].heldId, 'EMP-0001', `the office kept ${lockedOne[0].heldId}, not the first phone's person`);
  assert.ok(lockedOne[0].employee && lockedOne[0].employee.id === 'EMP-0001', 'the office did not answer with the person it kept');
  assert.equal(lockedOne[0].oldEmployee, null, 'a brand new refused person came back with an older person under its id');
  people = await officeEmployees();
  assert.equal(people.length, 2, `the office holds ${people.length} payroll people after the second phone's save, not 2: ${JSON.stringify(people.map((one) => one.id))}`);
  assert.equal(people.filter((one) => one.email === 'welder@example.com').length, 1, `the office holds ${people.filter((one) => one.email === 'welder@example.com').length} welders, not 1`);
  let sums = await readFeed();
  assert.equal(Number(sums.payroll.employees), 2, `the office counts ${sums.payroll.employees} payroll people, not 2`);
  assert.equal(Number(sums.payroll.activeEmployees), 2, `the office counts ${sums.payroll.activeEmployees} people on the payroll, not 2`);

  /* A stopped person still holds their name: another phone cannot add them as
     a second record. */
  state = await readState();
  const heldWelder = people.find((one) => one.id === 'EMP-0001');
  const stopped = await savePeople([{ ...heldWelder, active: false }], Number(state.rev), state);
  assert.equal(stopped.status, 200, `stopping the welder answered ${stopped.status}: ${JSON.stringify(stopped.body).slice(0, 200)}`);
  assert.ok(!(stopped.body.lockedEmployees || []).length, `the office refused stopping the welder: ${JSON.stringify(stopped.body.lockedEmployees || []).slice(0, 300)}`);
  state = await readState();
  const welderThird = person('EMP-0008', 'Exact Lock Welder', 'welder@example.com');
  const afterStop = await savePeople([welderThird], Number(state.rev), state);
  assert.equal(afterStop.status, 200, `the save after the stop answered ${afterStop.status}: ${JSON.stringify(afterStop.body).slice(0, 200)}`);
  const stoppedLock = Array.isArray(afterStop.body.lockedEmployees) ? afterStop.body.lockedEmployees : [];
  assert.equal(stoppedLock.length, 1, `the office locked ${stoppedLock.length} payroll people after the stop, not 1 (locked: ${JSON.stringify(stoppedLock).slice(0, 300)})`);
  assert.equal(stoppedLock[0].id, 'EMP-0008', `the office refused ${stoppedLock[0].id}, not the late person`);
  assert.equal(stoppedLock[0].heldId, 'EMP-0001', `the office kept ${stoppedLock[0].heldId}, not the stopped welder`);
  assert.ok(stoppedLock[0].employee && stoppedLock[0].employee.id === 'EMP-0001' && stoppedLock[0].employee.active === false, 'the office did not answer with the stopped person it kept');
  people = await officeEmployees();
  assert.equal(people.length, 2, `the office holds ${people.length} payroll people after the stopped person's late save, not 2`);
  sums = await readFeed();
  assert.equal(Number(sums.payroll.employees), 2, `the office counts ${sums.payroll.employees} payroll people after the stop, not 2`);
  assert.equal(Number(sums.payroll.activeEmployees), 1, `the office counts ${sums.payroll.activeEmployees} people on the payroll after the stop, not 1`);
  console.log(`the second phone's late save is locked: the office keeps one welder, and a stopped welder still holds the name`);

  /* ---------- Part 2: two saves for one new person at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = person('EMP-0003', 'Exact Lock Ice', 'ice@example.com');
  const phoneB = person('EMP-0009', 'Exact Lock Ice', 'ice@example.com');
  const answers = await Promise.all([
    savePeople([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    savePeople([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedEmployees || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedEmployees || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment people, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment people, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the person');
  assert.equal(refused[0].res.body.lockedEmployees[0].id, refused[0].row.id, 'the refused phone is not told which person was refused');
  assert.equal(refused[0].res.body.lockedEmployees[0].heldId, accepted[0].row.id, 'the refused phone is not told which person the office kept');
  assert.equal(refused[0].res.body.lockedEmployees[0].name, nameOf('Exact Lock Ice', 'ice@example.com'), 'the refused person does not name the person');
  people = await officeEmployees();
  assert.equal(people.length, 3, `the office holds ${people.length} payroll people after the same-moment saves, not 3: ${JSON.stringify(people.map((one) => one.id))}`);
  assert.equal(people.filter((one) => one.email === 'ice@example.com').length, 1, `the office holds ${people.filter((one) => one.email === 'ice@example.com').length} ice people, not 1`);
  sums = await readFeed();
  assert.equal(Number(sums.payroll.employees), 3, `the office counts ${sums.payroll.employees} payroll people after the same-moment saves, not 3`);
  assert.equal(Number(sums.payroll.activeEmployees), 2, `the office counts ${sums.payroll.activeEmployees} people on the payroll after the same-moment saves, not 2`);
  console.log(`two same-moment saves: the office keeps one ice person, and counts 3 people on file and 2 on the payroll`);

  /* ---------- Part 2b: a correction that moves a person onto a name the office already holds ---------- */
  state = await readState();
  const heldHelper = people.find((one) => one.id === 'EMP-0002');
  const movedHelper = { ...heldHelper, name: 'Exact Lock Welder', email: 'welder@example.com' };
  const move = await savePeople([movedHelper], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedEmployees) ? move.body.lockedEmployees : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} payroll people on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'EMP-0002', `the office refused ${movedLock[0].id}, not the corrected person`);
  assert.equal(movedLock[0].heldId, 'EMP-0001', `the office held ${movedLock[0].heldId}, not the welder already on payroll`);
  assert.equal(movedLock[0].name, nameOf('Exact Lock Welder', 'welder@example.com'), 'the refused correction does not name the person it moved to');
  assert.ok(movedLock[0].employee && movedLock[0].employee.id === 'EMP-0001', 'the office did not answer with the welder it kept');
  assert.ok(movedLock[0].oldEmployee && movedLock[0].oldEmployee.id === 'EMP-0002' && movedLock[0].oldEmployee.name === 'Exact Lock Helper', 'the office did not answer with its own copy of the corrected person');
  people = await officeEmployees();
  assert.equal(people.length, 3, `the office holds ${people.length} payroll people after the refused correction, not 3`);
  assert.equal(people.find((one) => one.id === 'EMP-0002').name, 'Exact Lock Helper', 'the refused correction changed the helper in the office');
  sums = await readFeed();
  assert.equal(Number(sums.payroll.employees), 3, `the office counts ${sums.payroll.employees} payroll people after the refused correction, not 3`);
  assert.equal(Number(sums.payroll.activeEmployees), 2, `the office counts ${sums.payroll.activeEmployees} people on the payroll after the refused correction, not 2`);
  console.log('a correction that moves a person onto a name the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds a person while another phone adds the same person ---------- */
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
        if (data && Array.isArray(data.lockedEmployees) && data.lockedEmployees.length) browserLock = data.lockedEmployees;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/payroll'; });
    await page.waitForSelector('#pe-name', { timeout: 60_000 });
    await page.fill('#pe-name', 'Exact Lock Race');
    await page.fill('#pe-email', 'racepay@example.com');
    await page.fill('#pe-trade', 'Roofing');
    await page.fill('#pe-rate', '35');
    await page.locator('[data-action="pr-employee-save"]').first().click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has added the person locally and its save is on its way (the
       app waits a moment before it saves). The other phone adds the same person
       now, under its own id. */
    let addedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Added to the payroll/i.test(await toastText())) { addedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(addedSeen, `the browser did not add the person before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherPerson = person('EMP-RACE-O', 'Exact Lock Race', 'racepay@example.com', { rate: 35 });
    const otherPost = await savePeople([otherPerson], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedEmployees || []).length, `the office refused the other phone's person: ${JSON.stringify(otherPost.body.lockedEmployees || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeEmployees();
    assert.equal(beforeBrowserSave.length, 4, `the office holds ${beforeBrowserSave.length} payroll people after the other phone saved, not 4`);
    /* The browser's save lands after the other phone's. The office refuses its
       person and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Employee saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its person was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('Exact Lock Race', 'racepay@example.com'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked people for the race person, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'EMP-RACE-O', `the office refused ${refusedKey}, not the browser's own person`);
    assert.equal(refusedOne[0].heldId, 'EMP-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's person`);
    assert.ok(refusedOne[0].employee && refusedOne[0].employee.id === 'EMP-RACE-O', 'the office did not answer the browser with the person it kept');
    people = await officeEmployees();
    assert.equal(people.length, 4, `the office holds ${people.length} payroll people after the browser's save, not 4: ${JSON.stringify(people.map((one) => one.id))}`);
    const racePeople = people.filter((one) => one.email === 'racepay@example.com');
    assert.equal(racePeople.length, 1, `the office holds ${racePeople.length} race people, not 1: ${JSON.stringify(racePeople.map((one) => one.id))}`);
    assert.equal(racePeople[0].id, 'EMP-RACE-O', `the office kept ${racePeople[0].id}, not the other phone's person`);
    await sleep(4_000);
    const after = await officeEmployees();
    assert.equal(after.length, 4, `a later save put ${after.length - 4} extra payroll person(s) in the office`);
    assert.equal(after.filter((one) => one.email === 'racepay@example.com').length, 1, 'a later save put a second race person in the office');
    sums = await readFeed();
    assert.equal(Number(sums.payroll.employees), 4, `the office counts ${sums.payroll.employees} payroll people after the browser added one, not 4`);
    assert.equal(Number(sums.payroll.activeEmployees), 3, `the office counts ${sums.payroll.activeEmployees} people on the payroll after the browser added one, not 3`);
    /* The browser dropped its own person and took the office's person: the
       employees table shows the office's id and not the browser's refused id. */
    const shownIds = await page.evaluate(() => [...document.querySelectorAll('#app [data-action="pr-employee-edit"]')].map((el) => el.getAttribute('data-pr-id')));
    assert.ok(shownIds.includes('EMP-RACE-O'), `the browser's payroll page does not show the office's person EMP-RACE-O: ${JSON.stringify(shownIds)}`);
    assert.ok(!shownIds.includes(refusedKey), `the browser's payroll page still shows its refused person ${refusedKey}: ${JSON.stringify(shownIds)}`);
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, /Exact Lock Race/, 'the payroll page did not keep the race person after the lock');
    console.log(`the browser's late save is locked: the office keeps one race person, the browser takes EMP-RACE-O, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact employee lock passed: the office refuses a payroll person it already holds, so two phones add them once');
