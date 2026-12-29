// The customer is a real office-side lock, so two phones cannot save the same
// customer twice.
//
//   node scripts/test-exact-customer-lock.mjs
//
// A customer added on two phones is given a different customer number on each
// phone (CUST-1001, CUST-1007...). Two phones that added the same customer by
// email kept two customer rows, so the office counted the same person twice.
// The office now takes the lock inside the save that writes its own record: a
// customer whose email address the office already holds under another number
// is refused, and the save answers with the customer it kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's customer,
//      with a different number for the same email address. The office refuses
//      the second copy. A different customer stands, and a customer with no
//      email is not locked.
//   2. Two saves for one new customer go to the office at the same moment. The
//      office keeps one customer, and the other phone is told its copy was
//      refused.
//   2b. A correction that moves a customer onto an email address the office
//      already holds is refused, and the office keeps its own copy.
//   3. A real browser adds a customer. While its save is on its way, another
//      phone adds the same customer by email. The office keeps one record, and
//      the browser drops its own copy, keeps the office's customer, and shows
//      "Customer saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3513;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-customer-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactCustomerLock26!';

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

const customer = (id, name, email, extra = {}) => ({
  id,
  name,
  email,
  phone: '403-555-0100',
  address: '1 Exact Lock Street',
  city: 'Calgary',
  since: '2026',
  ...extra,
});
const nameOf = (email) => `customer|${String(email || '').trim().toLowerCase()}`;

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
  return lean && lean.counts ? lean.counts : {};
};
const officeCustomers = async () => {
  const state = await readState();
  return Array.isArray(state && state.data && state.data.customers) ? state.data.customers.filter((one) => one && one.id) : [];
};
const saveCustomers = async (rows, baseRev, stateForCustomers, gone = []) => {
  const data = { customers: rows };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { customers: { rows, gone } },
      data,
      holding: ['customers'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveCustomers([customer('CUST-2001', 'Exact Lock Customer', 'exact.customer@example.com')], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedCustomers || []).length, `the office refused the first phone's customer: ${JSON.stringify(first.body.lockedCustomers || []).slice(0, 300)}`);
  let customers = await officeCustomers();
  assert.equal(customers.length, 1, `the office holds ${customers.length} customers after the first save, not 1`);

  /* A different customer still stands. */
  state = await readState();
  const apart = await saveCustomers([customer('CUST-2002', 'Exact Lock Neighbour', 'neighbour@example.com')], Number(state.rev), state);
  assert.equal(apart.status, 200, `the neighbour's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedCustomers || []).length, `the office refused a different customer: ${JSON.stringify(apart.body.lockedCustomers || []).slice(0, 300)}`);
  customers = await officeCustomers();
  assert.equal(customers.length, 2, `the office holds ${customers.length} customers after the neighbour, not 2`);

  /* Phone two added the same customer on its own, with a different number and
     the email typed in other case with spaces around it. */
  state = await readState();
  const late = await saveCustomers([customer('CUST-9001', 'Exact Lock Customer Copy', '  EXACT.Customer@Example.com ')], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedCustomers) ? late.body.lockedCustomers : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} customers on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'CUST-9001', `the office refused ${lockedOne[0].id}, not the second phone's customer`);
  assert.equal(lockedOne[0].name, nameOf('exact.customer@example.com'), `the locked customer is named ${lockedOne[0].name}, not ${nameOf('exact.customer@example.com')}`);
  assert.equal(lockedOne[0].heldId, 'CUST-2001', `the office kept ${lockedOne[0].heldId}, not the first phone's customer`);
  assert.ok(lockedOne[0].customer && lockedOne[0].customer.id === 'CUST-2001', 'the office did not answer with the customer it kept');
  assert.equal(lockedOne[0].oldCustomer, null, 'a brand new refused customer came back with an older customer under its number');
  customers = await officeCustomers();
  assert.equal(customers.length, 2, `the office holds ${customers.length} customers after the second phone's save, not 2: ${JSON.stringify(customers.map((one) => one.id))}`);
  assert.equal(customers.filter((one) => String(one.email || '').trim().toLowerCase() === 'exact.customer@example.com').length, 1, 'the office holds two copies of the exact customer');
  let counts = await readCounts();
  assert.equal(Number(counts.customers), 2, `the office counts ${counts.customers} customers, not 2`);

  /* A customer with no email is not named and is never locked. */
  state = await readState();
  const noMailOne = await saveCustomers([customer('CUST-2003', 'Exact Lock No Email', '')], Number(state.rev), state);
  assert.equal(noMailOne.status, 200, `the first no-email save answered ${noMailOne.status}: ${JSON.stringify(noMailOne.body).slice(0, 200)}`);
  assert.ok(!(noMailOne.body.lockedCustomers || []).length, `the office refused a customer with no email: ${JSON.stringify(noMailOne.body.lockedCustomers || []).slice(0, 300)}`);
  state = await readState();
  const noMailTwo = await saveCustomers([customer('CUST-2004', 'Another No Email', '   ')], Number(state.rev), state);
  assert.equal(noMailTwo.status, 200, `the second no-email save answered ${noMailTwo.status}: ${JSON.stringify(noMailTwo.body).slice(0, 200)}`);
  assert.ok(!(noMailTwo.body.lockedCustomers || []).length, `the office refused a second customer with no email: ${JSON.stringify(noMailTwo.body.lockedCustomers || []).slice(0, 300)}`);
  customers = await officeCustomers();
  assert.equal(customers.length, 4, `the office holds ${customers.length} customers after the no-email saves, not 4: ${JSON.stringify(customers.map((one) => one.id))}`);
  counts = await readCounts();
  assert.equal(Number(counts.customers), 4, `the office counts ${counts.customers} customers after the no-email saves, not 4`);
  console.log(`the second phone's late save is locked: the office keeps one exact customer, and customers with no email are not locked`);

  /* ---------- Part 2: two saves for one new customer at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = customer('CUST-2005', 'Exact Lock Ice', 'ice.customer@example.com');
  const phoneB = customer('CUST-9004', 'Exact Lock Ice', 'ice.customer@example.com');
  const answers = await Promise.all([
    saveCustomers([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveCustomers([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedCustomers || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedCustomers || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment customers, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment customers, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the customer');
  assert.equal(refused[0].res.body.lockedCustomers[0].id, refused[0].row.id, 'the refused phone is not told which customer was refused');
  assert.equal(refused[0].res.body.lockedCustomers[0].heldId, accepted[0].row.id, 'the refused phone is not told which customer the office kept');
  assert.equal(refused[0].res.body.lockedCustomers[0].name, nameOf('ice.customer@example.com'), 'the refused customer does not name the email address');
  customers = await officeCustomers();
  assert.equal(customers.length, 5, `the office holds ${customers.length} customers after the same-moment saves, not 5: ${JSON.stringify(customers.map((one) => one.id))}`);
  assert.equal(customers.filter((one) => one.email === 'ice.customer@example.com').length, 1, 'the office holds two ice customers');
  counts = await readCounts();
  assert.equal(Number(counts.customers), 5, `the office counts ${counts.customers} customers after the same-moment saves, not 5`);
  console.log(`two same-moment saves: the office keeps one ice customer (${accepted[0].row.id}), and counts 5 customers`);

  /* ---------- Part 2b: a correction that moves a customer onto an email the office already holds ---------- */
  state = await readState();
  const heldNeighbour = customers.find((one) => one.id === 'CUST-2002');
  const movedNeighbour = { ...heldNeighbour, email: 'exact.customer@example.com' };
  const move = await saveCustomers([movedNeighbour], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedCustomers) ? move.body.lockedCustomers : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} customers on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'CUST-2002', `the office refused ${movedLock[0].id}, not the corrected customer`);
  assert.equal(movedLock[0].heldId, 'CUST-2001', `the office held ${movedLock[0].heldId}, not the customer already on that email`);
  assert.equal(movedLock[0].name, nameOf('exact.customer@example.com'), 'the refused correction does not name the email it moved to');
  assert.ok(movedLock[0].customer && movedLock[0].customer.id === 'CUST-2001', 'the office did not answer with the customer it kept on that email');
  assert.ok(movedLock[0].oldCustomer && movedLock[0].oldCustomer.id === 'CUST-2002' && movedLock[0].oldCustomer.email === 'neighbour@example.com', 'the office did not answer with its own copy of the corrected customer');
  customers = await officeCustomers();
  assert.equal(customers.length, 5, `the office holds ${customers.length} customers after the refused correction, not 5`);
  assert.equal(customers.find((one) => one.id === 'CUST-2002').email, 'neighbour@example.com', 'the refused correction changed the neighbour in the office');
  counts = await readCounts();
  assert.equal(Number(counts.customers), 5, `the office counts ${counts.customers} customers after the refused correction, not 5`);
  console.log('a correction that moves a customer onto an email the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds a customer while another phone adds the same customer ---------- */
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
        if (data && Array.isArray(data.lockedCustomers) && data.lockedCustomers.length) browserLock = data.lockedCustomers;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/customers'; });
    await page.waitForSelector('[data-action="ae-add"][data-kind="customer"]', { timeout: 60_000 });
    await page.locator('[data-action="ae-add"][data-kind="customer"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-cu-id', { timeout: 15_000 });
    await page.fill('#ae-cu-name', 'Exact Lock Race');
    await page.fill('#ae-cu-email', 'racecustomer@example.com');
    await page.fill('#ae-cu-phone', '403-555-0188');
    await page.fill('#ae-cu-address', '8 Race Road');
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has added the customer locally and its save is on its way
       (the app waits a moment before it saves). The other phone adds the same
       customer now, under its own number. */
    let savedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/The company record has been updated and audited/i.test(await toastText())) { savedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(savedSeen, `the browser did not save the customer before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherPost = await saveCustomers([customer('CUST-RACE-O', 'Exact Lock Race Other', 'racecustomer@example.com')], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedCustomers || []).length, `the office refused the other phone's customer: ${JSON.stringify(otherPost.body.lockedCustomers || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeCustomers();
    assert.equal(beforeBrowserSave.length, 6, `the office holds ${beforeBrowserSave.length} customers after the other phone saved, not 6`);
    /* The browser's save lands after the other phone's. The office refuses its
       customer and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Customer saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its customer was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('racecustomer@example.com'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked customers for the race customer, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'CUST-RACE-O', `the office refused ${refusedKey}, not the browser's own customer`);
    assert.equal(refusedOne[0].heldId, 'CUST-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's customer`);
    assert.ok(refusedOne[0].customer && refusedOne[0].customer.id === 'CUST-RACE-O', 'the office did not answer the browser with the customer it kept');
    customers = await officeCustomers();
    assert.equal(customers.length, 6, `the office holds ${customers.length} customers after the browser's save, not 6: ${JSON.stringify(customers.map((one) => one.id))}`);
    const raceCustomers = customers.filter((one) => String(one.email || '').trim().toLowerCase() === 'racecustomer@example.com');
    assert.equal(raceCustomers.length, 1, `the office holds ${raceCustomers.length} race customers, not 1: ${JSON.stringify(raceCustomers.map((one) => one.id))}`);
    assert.equal(raceCustomers[0].id, 'CUST-RACE-O', `the office kept ${raceCustomers[0].id}, not the other phone's customer`);
    await sleep(4_000);
    const after = await officeCustomers();
    assert.equal(after.length, 6, `a later save put ${after.length - 6} extra customer(s) in the office`);
    assert.equal(after.filter((one) => String(one.email || '').trim().toLowerCase() === 'racecustomer@example.com').length, 1, 'a later save put a second race customer in the office');
    counts = await readCounts();
    assert.equal(Number(counts.customers), 6, `the office counts ${counts.customers} customers after the browser added one, not 6`);
    /* The browser dropped its own customer and took the office's customer: the
       customers table shows the office's number and not the browser's refused number. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(screen.includes('CUST-RACE-O'), `the browser's customers table does not show the office's customer CUST-RACE-O: ${JSON.stringify(screen.slice(-1200))}`);
    assert.ok(!screen.includes(refusedKey), `the browser's customers table still shows its refused customer ${refusedKey}`);
    assert.match(screen, /Exact Lock Race Other/, 'the customers table did not keep the race customer after the lock');
    console.log(`the browser's late save is locked: the office keeps one race customer CUST-RACE-O, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact customer lock passed: the office refuses a customer it already holds by email, so two phones save them once');
