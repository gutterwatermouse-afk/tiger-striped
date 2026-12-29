// The escrow record is a real office-side lock, so two phones cannot open
// escrow for the same invoice twice.
//
//   node scripts/test-exact-escrow-lock.mjs
//
// An invoice carries one live escrow. Two phones that opened escrow for the
// same invoice gave the record their own id, so the office kept both rows. The
// office now takes the lock inside the save that writes its own record: a live
// escrow whose invoice the office already holds a live escrow for under another
// id is refused, and the save answers with the record it kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's escrow record, with
//      a different id for the same invoice. The office refuses the second copy.
//      An escrow for another invoice still stands, and releasing an escrow
//      frees its invoice for a new live record.
//   2. Two saves for one new invoice go to the office at the same moment. The
//      office keeps one record, and the other phone is told its copy was refused.
//   3. A real browser funds the escrow from the job page. While its save is on
//      its way, another phone opens escrow for the same invoice. The office
//      keeps one record, and the browser drops its own record, takes the
//      office's record, points the invoice at it, and shows "Escrow opened on
//      another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3506;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-escrow-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactEscrowLock26!';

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
const round2 = (value) => Math.round(Number(value) * 100) / 100;

const job = (id, status = 'open') => ({
  id,
  trade: 'roofing',
  title: `Exact Escrow ${id}`,
  address: `${id.replace(/\D/g, '')} Escrow Street`,
  city: 'Calgary',
  postal: 'T2P 0A1',
  customer: `Exact Escrow Customer ${id}`,
  customerEmail: `escrow-${id.toLowerCase()}@example.com`,
  product: 'GAF · Timberline HDZ',
  colour: 'Charcoal',
  bundles: 100,
  areaSqft: 2400,
  pitch: 6,
  status,
  estimate: 12000,
  rate: 600,
  createdAt: AT,
  matQty: { shingle: 10, starter: 5 },
  matCost: { shingle: 40, starter: 12 },
  contract: { signedAt: AT, signedBy: `Exact Escrow Customer ${id}` },
  auction: { status: 'awarded', pricingUnit: 'bundle', listedPerBundle: 60, reservePerBundle: 50, winnerId: '', bids: [] },
});
const invoice = (id, woId) => ({
  id,
  woId,
  customer: `Exact Escrow Customer ${woId}`,
  address: `${woId.replace(/\D/g, '')} Escrow Street`,
  city: 'Calgary',
  description: 'Exact Escrow work',
  amount: 12000,
  procurement: 0,
  officeFee: 0,
  gst: 600,
  total: 12600,
  issued: today,
  due: today,
  status: 'unpaid',
  escrowRequired: true,
});
const escrowRow = (id, invoiceId, woId, status = 'holding') => ({
  id,
  invoiceId,
  woId,
  customer: `Exact Escrow Customer ${woId}`,
  address: `${woId.replace(/\D/g, '')} Escrow Street, Calgary`,
  amount: 12600,
  funded: 12600,
  topUp: 0,
  changeOrders: [],
  materialInvoice: 0,
  materialReleased: 0,
  held: 12600,
  events: [{ kind: 'funded', at: AT, amount: 12600, by: 'Exact Escrow Test' }],
  status,
  createdAt: AT,
  fundedAt: AT,
  materialReleasedAt: null,
  releasedAt: status === 'released' ? AT : null,
});
const nameOf = (invoiceId) => `invoice:${invoiceId}`;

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
      invoices: [invoice('INV-2026-501', 'WO-ESC-1'), invoice('INV-2026-502', 'WO-ESC-2'), invoice('INV-2026-503', 'WO-ESC-3'), invoice('INV-2026-504', 'WO-ESC-4')],
      escrows: [],
      customers: [],
      purchaseOrders: [],
      roofing: {
        workOrders: [job('WO-ESC-1'), job('WO-ESC-2'), job('WO-ESC-3'), job('WO-ESC-4')],
        contractors: [],
        estimates: [],
        quoteSeq: 0,
        quotes: [],
        quoteRequests: [],
        disputes: [],
        safetySignoffs: [],
        salesStaff: [],
        documents: [],
        watchlist: [],
        dailyProgress: [],
        receipts: [],
        emails: [],
        reviews: [],
        weatherCity: 'Calgary',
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
const officeEscrows = async () => {
  const state = await readState();
  return Array.isArray(state && state.data && state.data.escrows) ? state.data.escrows.filter((one) => one && one.id) : [];
};
const officeFor = async (invoiceId) => (await officeEscrows()).filter((one) => one.invoiceId === invoiceId);
const saveEscrow = async (row, baseRev) => {
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { escrows: { rows: [row], gone: [] } },
      data: { escrows: [row] },
      holding: ['escrows'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const firstRow = escrowRow('ESC-2026-0001', 'INV-2026-501', 'WO-ESC-1');
  const first = await saveEscrow(firstRow, Number(state.rev));
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedEscrows || []).length, `the office refused the first phone's escrow: ${JSON.stringify(first.body.lockedEscrows || []).slice(0, 300)}`);
  let mine = await officeFor('INV-2026-501');
  assert.equal(mine.length, 1, `the office holds ${mine.length} escrows for INV-2026-501 after the first post, not 1`);

  /* Another invoice is a different record and still stands. */
  state = await readState();
  const apart = await saveEscrow(escrowRow('ESC-2026-0002', 'INV-2026-502', 'WO-ESC-2'), Number(state.rev));
  assert.equal(apart.status, 200, `the other invoice's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedEscrows || []).length, `the office refused an escrow for another invoice: ${JSON.stringify(apart.body.lockedEscrows || []).slice(0, 300)}`);

  /* Releasing an escrow frees its invoice for a new live record. */
  state = await readState();
  const release = await saveEscrow(escrowRow('ESC-2026-0002', 'INV-2026-502', 'WO-ESC-2', 'released'), Number(state.rev));
  assert.equal(release.status, 200, `the released escrow's save answered ${release.status}: ${JSON.stringify(release.body).slice(0, 200)}`);
  assert.ok(!(release.body.lockedEscrows || []).length, `the office refused releasing the escrow: ${JSON.stringify(release.body.lockedEscrows || []).slice(0, 300)}`);
  state = await readState();
  const again = await saveEscrow(escrowRow('ESC-2026-0003', 'INV-2026-502', 'WO-ESC-2'), Number(state.rev));
  assert.equal(again.status, 200, `the new escrow after a release answered ${again.status}: ${JSON.stringify(again.body).slice(0, 200)}`);
  assert.ok(!(again.body.lockedEscrows || []).length, `the office refused a new escrow after the old one was released: ${JSON.stringify(again.body.lockedEscrows || []).slice(0, 300)}`);
  const liveTwo = (await officeFor('INV-2026-502')).filter((one) => one.status !== 'released');
  assert.equal(liveTwo.length, 1, `the office holds ${liveTwo.length} live escrows for INV-2026-502 after the release and the new record, not 1`);
  assert.equal(liveTwo[0].id, 'ESC-2026-0003', `the office kept ${liveTwo[0].id}, not the new escrow for INV-2026-502`);

  /* Phone two opened escrow for INV-2026-501 under a different id. */
  state = await readState();
  const lateRow = escrowRow('ESC-2026-0100', 'INV-2026-501', 'WO-ESC-1');
  const late = await saveEscrow(lateRow, Number(state.rev));
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedEscrows) ? late.body.lockedEscrows : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} escrow records on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'ESC-2026-0100', `the office refused ${lockedOne[0].id}, not the second phone's escrow`);
  assert.equal(lockedOne[0].name, nameOf('INV-2026-501'), `the locked escrow is named ${lockedOne[0].name}, not ${nameOf('INV-2026-501')}`);
  assert.equal(lockedOne[0].heldId, 'ESC-2026-0001', `the office kept ${lockedOne[0].heldId}, not the first phone's escrow`);
  assert.ok(lockedOne[0].escrow && lockedOne[0].escrow.id === 'ESC-2026-0001', 'the office did not answer with the escrow it kept');
  mine = await officeFor('INV-2026-501');
  const liveOne = mine.filter((one) => one.status !== 'released');
  assert.equal(liveOne.length, 1, `the office holds ${liveOne.length} live escrows for INV-2026-501 after the second phone's save, not 1: ${JSON.stringify(mine.map((one) => one.id))}`);
  assert.equal(liveOne[0].id, 'ESC-2026-0001', `the office kept ${liveOne[0].id}, not the first phone's escrow`);
  console.log('the second phone\'s late escrow is locked: the office keeps one escrow for INV-2026-501');

  /* ---------- Part 2: two saves for one new invoice at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = escrowRow('ESC-2026-0020', 'INV-2026-503', 'WO-ESC-3');
  const phoneB = escrowRow('ESC-2026-0021', 'INV-2026-503', 'WO-ESC-3');
  const answers = await Promise.all([
    saveEscrow(phoneA, rev2).then((res) => ({ res, row: phoneA })),
    saveEscrow(phoneB, rev2).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedEscrows || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedEscrows || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment escrows, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment escrows, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the escrow');
  assert.equal(refused[0].res.body.lockedEscrows[0].id, refused[0].row.id, 'the refused phone is not told which escrow was refused');
  assert.equal(refused[0].res.body.lockedEscrows[0].heldId, accepted[0].row.id, 'the refused phone is not told which escrow the office kept');
  assert.equal(refused[0].res.body.lockedEscrows[0].name, nameOf('INV-2026-503'), 'the refused escrow does not name the invoice');
  const pair = await officeFor('INV-2026-503');
  assert.equal(pair.length, 1, `the office holds ${pair.length} escrows for INV-2026-503 after the same-moment saves, not 1: ${JSON.stringify(pair.map((one) => one.id))}`);
  assert.equal(pair[0].id, accepted[0].row.id, `the office kept ${pair[0].id}, not the accepted escrow`);
  console.log(`two same-moment escrows: the office keeps one escrow for INV-2026-503 (${accepted[0].row.id})`);

  /* ---------- Part 3: a real browser funds escrow while another phone opens the same escrow ---------- */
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
        if (data && Array.isArray(data.lockedEscrows) && data.lockedEscrows.length) browserLock = data.lockedEscrows;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.evaluate(() => { location.hash = '#/job/WO-ESC-4'; });
    const payButton = page.locator('#app [data-action="job-pay-customer"]').first();
    await payButton.waitFor({ state: 'visible', timeout: 30_000 });
    await payButton.click();
    await page.waitForSelector('#modal-root form[data-action="job-pay-customer-submit"]', { timeout: 15_000 });
    /* Read the office's revision now, press the button, and let the other phone
       open escrow for the same invoice before the browser's save goes out. */
    state = await readState();
    await page.locator('#modal-root form[data-action="job-pay-customer-submit"] button[type="submit"]').click();
    const otherRow = escrowRow('ESC-2026-0900', 'INV-2026-504', 'WO-ESC-4');
    const otherPost = await saveEscrow(otherRow, Number(state.rev));
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedEscrows || []).length, `the office refused the other phone's first escrow: ${JSON.stringify(otherPost.body.lockedEscrows || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeFor('INV-2026-504');
    assert.equal(beforeBrowserSave.length, 1, `the office holds ${beforeBrowserSave.length} escrows for INV-2026-504 after the other phone posted, not 1`);
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Escrow opened on another phone/.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its escrow was opened on another phone: ${JSON.stringify(lastToast)}`);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('INV-2026-504'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked escrows for INV-2026-504, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedId = String(refusedOne[0].id || '');
    assert.ok(refusedId && refusedId !== 'ESC-2026-0900', `the office refused ${refusedId}, not the browser's own escrow`);
    assert.equal(refusedOne[0].heldId, 'ESC-2026-0900', `the office kept ${refusedOne[0].heldId}, not the other phone's escrow`);
    assert.ok(refusedOne[0].escrow && refusedOne[0].escrow.id === 'ESC-2026-0900', 'the office did not answer the browser with the escrow it kept');
    const held = await officeFor('INV-2026-504');
    assert.equal(held.length, 1, `the office holds ${held.length} escrows for INV-2026-504 after the browser's save, not 1: ${JSON.stringify(held.map((one) => one.id))}`);
    assert.equal(held[0].id, 'ESC-2026-0900', `the office kept ${held[0].id}, not the other phone's escrow`);
    await sleep(4_000);
    const after = await officeFor('INV-2026-504');
    assert.equal(after.length, 1, `a later save put ${after.length - 1} extra escrow(s) for INV-2026-504 in the office`);
    assert.equal(after[0].id, 'ESC-2026-0900', 'a later save put a second escrow for the same invoice in the office');
    const all = await officeEscrows();
    assert.equal(all.filter((one) => one.invoiceId === 'INV-2026-504').length, 1, 'the office holds more than one escrow for INV-2026-504 in the full register');
    /* The browser's next save carries the invoice pointed at the office's
       escrow, so the office's own invoice now names the record it kept. */
    state = await readState();
    const officeInv = (Array.isArray(state.data && state.data.invoices) ? state.data.invoices : []).find((one) => one && one.id === 'INV-2026-504');
    assert.ok(officeInv, 'the office holds no invoice INV-2026-504 after the escrow lock');
    assert.equal(officeInv.escrowId, 'ESC-2026-0900', `the office's invoice points at ${officeInv.escrowId}, not the escrow it kept ESC-2026-0900`);
    console.log(`the browser's late escrow is locked: the office keeps one escrow ESC-2026-0900 for INV-2026-504, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact escrow lock passed: the office refuses a second escrow for the invoice, so two phones open escrow once');
