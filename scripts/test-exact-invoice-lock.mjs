// The invoice post is a real office-side lock, so two phones cannot post the
// same invoice twice.
//
//   node scripts/test-exact-invoice-lock.mjs
//
// A job carries one invoice, and each progress claim of a job one claim. Two
// phones can each raise an invoice for the same job while they hold stale
// copies, and when the invoice ids differ (a different year on the phone, or a
// second copy) the office kept both rows and the office ledger counted the
// job's revenue twice. The office now takes the lock inside the save that
// writes its own record: a new invoice whose job the office already has an
// invoice for is refused, and the save answers with the invoice it kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's post, with a
//      different id for the same job. The office refuses the second copy.
//   2. Two saves for one new job go to the office at the same moment. The office
//      keeps one invoice, and the other phone is told its copy was refused.
//   3. A real browser raises the invoice from the job page. While its save is on
//      its way, another phone posts an invoice for the same job to the office.
//      The office keeps one invoice, and the browser drops its own copy, takes
//      the office's invoice and shows "Raised on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3499;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-invoice-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactInvLock26!';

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
const YEAR = today.slice(0, 4);
const ONE = 10000;
const TWO = 6000;
const THREE = 8000;
const clone = (value) => JSON.parse(JSON.stringify(value));
const money2 = (value) => value.toLocaleString('en-CA');
const round2 = (value) => Math.round(Number(value) * 100) / 100;
const close = (got, want, what) => assert.equal(round2(got), round2(want), `the office adds up ${got} ${what}, not ${want}`);

const job = (id, estimate) => ({
  id,
  customer: `Exact Lock ${id}`,
  address: `${id.replace(/\D/g, '')} Lock Street`,
  city: 'Calgary',
  status: 'completed',
  trade: 'roofing',
  estimate,
  bundles: 30,
  areaSqft: 900,
  matQty: { shingles: 30 },
  matCost: { shingles: 100 },
  contractorPaidAmount: 4000,
  contract: { signedAt: `${today}T09:00:00.000Z`, signedBy: 'Exact Lock Customer' },
  auction: { winnerId: '', bids: [] },
});
const invoice = (id, woId, amount) => ({
  id, woId,
  customer: `Exact Lock ${woId}`,
  address: `${woId.replace(/\D/g, '')} Lock Street`,
  city: 'Calgary',
  description: 'Exact Lock work',
  amount,
  procurement: 0,
  officeFee: 0,
  gst: round2(amount * 0.05),
  total: round2(amount * 1.05),
  issued: today,
  due: today,
  status: 'unpaid',
});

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
        workOrders: [job('WO-2430', ONE), job('WO-2440', TWO), job('WO-2450', THREE)],
        contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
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
const officeInvoices = async () => {
  const state = await readState();
  return (state && state.data && state.data.invoices) || [];
};
const officeFor = async (woId) => (await officeInvoices()).filter((one) => one && one.woId === woId);
const saveRow = async (rows, baseRev) => {
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({ partial: true, changedRows: { invoices: { rows, gone: [] } }, data: { invoices: rows }, holding: ['invoices'], baseRev }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveRow([invoice(`INV-${YEAR}-2430`, 'WO-2430', ONE)], Number(state.rev));
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedInvoices || []).length, 'the office refused the first phone\'s invoice');
  let mine = await officeFor('WO-2430');
  assert.equal(mine.length, 1, `the office holds ${mine.length} invoices for WO-2430 after the first post, not 1`);

  /* Phone two read the office before phone one saved. Its clock says last year,
     so its id for the same job is different, and the office used to keep both. */
  state = await readState();
  const late = await saveRow([invoice(`INV-${Number(YEAR) - 1}-2430`, 'WO-2430', ONE)], Number(state.rev));
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedInvoices) ? late.body.lockedInvoices : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} invoices on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, `INV-${Number(YEAR) - 1}-2430`, `the office refused ${lockedOne[0].id}, not the second phone's invoice`);
  assert.equal(lockedOne[0].name, 'job:WO-2430', `the locked invoice is named ${lockedOne[0].name}, not job:WO-2430`);
  assert.equal(lockedOne[0].heldId, `INV-${YEAR}-2430`, `the office kept ${lockedOne[0].heldId}, not the first phone's invoice`);
  assert.ok(lockedOne[0].invoice && lockedOne[0].invoice.id === `INV-${YEAR}-2430`, 'the office did not answer with the invoice it kept');
  mine = await officeFor('WO-2430');
  assert.equal(mine.length, 1, `the office holds ${mine.length} invoices for WO-2430 after the second phone's save, not 1: ${JSON.stringify(mine.map((one) => one.id))}`);
  assert.equal(mine[0].id, `INV-${YEAR}-2430`, `the office kept ${mine[0].id}, not the first phone's invoice`);
  let sums = await readFeed();
  assert.equal(Number(sums.invoices.count), 1, `the office counts ${sums.invoices.count} invoices, not 1`);
  close(sums.invoices.outstanding, round2(ONE * 1.05), 'of money owed after the second phone\'s late save');
  close(sums.ledger.accounts['4000'].cr, ONE, 'of roofing revenue after the second phone\'s late save');
  console.log(`the second phone's late invoice is locked: the office keeps one $${money2(ONE)} invoice for WO-2430`);

  /* ---------- Part 2: two saves for one new job at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = invoice(`INV-${YEAR}-2440`, 'WO-2440', TWO);
  const phoneB = invoice(`INV-${YEAR}-2440-B`, 'WO-2440', TWO);
  const answers = await Promise.all([
    saveRow([phoneA], rev2).then((res) => ({ res, invoice: phoneA })),
    saveRow([phoneB], rev2).then((res) => ({ res, invoice: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedInvoices || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedInvoices || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment invoices, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment invoices, not 1`);
  assert.notEqual(accepted[0].invoice.id, refused[0].invoice.id, 'the same phone both won and lost the invoice');
  assert.equal(refused[0].res.body.lockedInvoices[0].id, refused[0].invoice.id, 'the refused phone is not told which invoice was refused');
  assert.equal(refused[0].res.body.lockedInvoices[0].heldId, accepted[0].invoice.id, 'the refused phone is not told which invoice the office kept');
  assert.equal(refused[0].res.body.lockedInvoices[0].name, 'job:WO-2440', 'the refused invoice does not name the job');
  const pair = await officeFor('WO-2440');
  assert.equal(pair.length, 1, `the office holds ${pair.length} invoices for WO-2440 after the same-moment saves, not 1: ${JSON.stringify(pair.map((one) => one.id))}`);
  assert.equal(pair[0].id, accepted[0].invoice.id, `the office kept ${pair[0].id}, not the accepted invoice`);
  sums = await readFeed();
  assert.equal(Number(sums.invoices.count), 2, `the office counts ${sums.invoices.count} invoices after the same-moment saves, not 2`);
  close(sums.invoices.outstanding, round2((ONE + TWO) * 1.05), 'of money owed after the same-moment saves');
  close(sums.ledger.accounts['4000'].cr, ONE + TWO, 'of roofing revenue after the same-moment saves');
  console.log(`two same-moment invoices: the office keeps one $${money2(TWO)} invoice for WO-2440`);

  /* ---------- Part 3: a real browser raises the invoice while another phone posts too ---------- */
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
    await signIn(page);
    await page.goto(`${LOCAL}#/job/WO-2450`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForFunction(() => /WO-2450/.test(document.querySelector('#app')?.innerText || ''), { timeout: 60_000 }).catch(() => null);
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    const raise = page.locator('[data-action="job-invoice"]').first();
    await raise.waitFor({ timeout: 60_000 });
    await raise.click();
    /* The phone has raised the invoice locally and its save is on its way (the
       app waits a moment before it saves). The other phone posts the same job's
       invoice now, under an id from last year. */
    let readySeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Invoice ready/i.test(await toastText())) { readySeen = true; break; }
      await sleep(50);
    }
    assert.ok(readySeen, `the browser did not raise the invoice before the other phone posted: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const other = invoice(`INV-${Number(YEAR) - 1}-2450`, 'WO-2450', THREE);
    const otherPost = await saveRow([other], Number(state.rev));
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedInvoices || []).length, 'the office refused the other phone\'s first invoice');
    const beforeBrowserSave = await officeFor('WO-2450');
    assert.equal(beforeBrowserSave.length, 1, `the office holds ${beforeBrowserSave.length} invoices for WO-2450 after the other phone posted, not 1`);
    /* The browser's save lands after the other phone's post. The office refuses
       its invoice and the browser shows it was raised on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Raised on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its invoice was raised on another phone: ${JSON.stringify(lastToast)}`);
    const held = await officeFor('WO-2450');
    assert.equal(held.length, 1, `the office holds ${held.length} invoices for WO-2450 after the browser's save, not 1: ${JSON.stringify(held.map((one) => one.id))}`);
    assert.equal(held[0].id, other.id, `the office kept ${held[0].id}, not the first phone's invoice`);
    await sleep(3_000);
    const after = await officeFor('WO-2450');
    assert.equal(after.length, 1, `a later save put ${after.length - 1} extra invoice(s) for WO-2450 in the office`);
    assert.equal(after[0].id, other.id, 'a later save put a second invoice for WO-2450 in the office');
    sums = await readFeed();
    assert.equal(Number(sums.invoices.count), 3, `the office counts ${sums.invoices.count} invoices after the browser raised one, not 3`);
    close(sums.invoices.outstanding, round2((ONE + TWO + THREE) * 1.05), 'of money owed after the browser raised its invoice');
    close(sums.ledger.accounts['4000'].cr, ONE + TWO + THREE, 'of roofing revenue after the browser raised its invoice');
    /* The browser dropped its own invoice and its filed copy, and took the
       office's invoice: the job page shows the office's invoice id, and the
       office no longer holds the document filed for the refused invoice. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.match(screen, new RegExp(`invoice ${other.id}`, 'i'), `the browser's job page does not show the office's invoice ${other.id}: ${JSON.stringify(screen.slice(-1400))}`);
    assert.ok(!screen.includes(`INV-${YEAR}-2450`), `the browser's job page still shows its refused invoice: ${JSON.stringify(screen.slice(0, 500))}`);
    const docsHeld = (((await readState()).data.roofing || {}).documents || []).map((one) => one.id);
    assert.ok(!docsHeld.includes(`INVOICE-INV-${YEAR}-2450`), `the browser's filed copy of its refused invoice is still in the office: ${JSON.stringify(docsHeld)}`);
    console.log(`the browser's late invoice is locked: the office keeps one $${money2(THREE)} invoice for WO-2450, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact invoice lock passed: the office refuses an invoice the job already has, so two phones post it once');
