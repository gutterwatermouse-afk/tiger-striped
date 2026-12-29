// The roofing quote is a real office-side lock, so two phones cannot save the
// same quote twice.
//
//   node scripts/test-exact-quote-lock.mjs
//
// An estimate carries one quote. Two phones that turned the same estimate into a
// quote each gave the quote its own number, so when the numbers differed the
// office kept two quote rows for one estimate and showed the estimate twice. The
// office now takes the lock inside the save that writes its own record: a quote
// whose estimate the office already holds a quote for under another id is
// refused, and the save answers with the quote it kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's quote, with a
//      different id for the same estimate. The office refuses the second copy.
//   2. Two saves for one new estimate go to the office at the same moment. The
//      office keeps one quote, and the other phone is told its copy was refused.
//   3. A real browser turns an estimate into a quote from the estimate portal.
//      While its save is on its way, another phone saves a quote for the same
//      estimate to the office. The office keeps one quote, and the browser drops
//      its own quote, takes the office's quote, points the estimate at the
//      office's quote, drops the draft work order it started, and shows
//      "Quote sent on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3502;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-quote-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactQuoteLock26!';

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

const estimate = (id, amount) => ({
  id,
  at: AT,
  mode: 'quick',
  trade: 'roofing',
  customer: `Exact Quote ${id}`,
  customerEmail: `quote-${id.toLowerCase()}@example.com`,
  address: `${id.replace(/\D/g, '')} Quote Street`,
  city: 'Calgary',
  title: `Roofing — Exact Quote ${id}`,
  product: '',
  colour: '',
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
  materialsTotal: 5000,
  estimate: amount,
  status: 'estimate',
  woId: '',
  requestId: '',
  sentAt: '',
  sentTo: '',
});
const quote = (id, estimateId, amount) => ({
  id,
  estimateId,
  createdAt: AT,
  sentAt: AT,
  customer: `Exact Quote ${estimateId}`,
  customerEmail: `quote-${estimateId.toLowerCase()}@example.com`,
  address: `${estimateId.replace(/\D/g, '')} Quote Street`,
  city: 'Calgary',
  trade: 'roofing',
  tradeLabel: 'Roofing',
  product: '',
  estimate: amount,
  procurement: 0,
  officeFee: 0,
  subtotal: amount,
  gst: round2(amount * 0.05),
  total: round2(amount * 1.05),
  status: 'sent',
  sentTo: `quote-${estimateId.toLowerCase()}@example.com`,
});
const nameOf = (estimateId) => `estimate:${estimateId}`;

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
      customers: [],
      roofing: {
        workOrders: [],
        contractors: [],
        estimates: [estimate('EST-1', 15000), estimate('EST-2', 16000), estimate('EST-3', 17000)],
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
const officeQuotes = async () => {
  const state = await readState();
  const roofing = (state && state.data && state.data.roofing) || {};
  return Array.isArray(roofing.quotes) ? roofing.quotes.filter((one) => one && one.id) : [];
};
const officeFor = async (estimateId) => (await officeQuotes()).filter((one) => one.estimateId === estimateId);
const saveQuote = async (row, baseRev, stateForRoofing) => {
  const roofingNow = (stateForRoofing && stateForRoofing.data && stateForRoofing.data.roofing) || { quotes: [] };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { roofingQuotes: { rows: [row], gone: [] } },
      data: { roofing: { ...roofingNow, quotes: [row] } },
      holding: ['roofingQuotes'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const quoteOne = quote('Q-0001', 'EST-1', 15000);
  const first = await saveQuote(quoteOne, Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedQuotes || []).length, 'the office refused the first phone\'s quote');
  let mine = await officeFor('EST-1');
  assert.equal(mine.length, 1, `the office holds ${mine.length} quotes for EST-1 after the first post, not 1`);

  /* Phone two turned the same estimate into a quote under a different number. */
  state = await readState();
  const quoteTwo = quote('Q-0100', 'EST-1', 15000);
  const late = await saveQuote(quoteTwo, Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedQuotes) ? late.body.lockedQuotes : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} quotes on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'Q-0100', `the office refused ${lockedOne[0].id}, not the second phone's quote`);
  assert.equal(lockedOne[0].name, nameOf('EST-1'), `the locked quote is named ${lockedOne[0].name}, not ${nameOf('EST-1')}`);
  assert.equal(lockedOne[0].heldId, 'Q-0001', `the office kept ${lockedOne[0].heldId}, not the first phone's quote`);
  assert.ok(lockedOne[0].quote && lockedOne[0].quote.id === 'Q-0001', 'the office did not answer with the quote it kept');
  mine = await officeFor('EST-1');
  assert.equal(mine.length, 1, `the office holds ${mine.length} quotes for EST-1 after the second phone's save, not 1: ${JSON.stringify(mine.map((one) => one.id))}`);
  assert.equal(mine[0].id, 'Q-0001', `the office kept ${mine[0].id}, not the first phone's quote`);
  console.log('the second phone\'s late quote is locked: the office keeps one quote for EST-1');

  /* ---------- Part 2: two saves for one new estimate at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = quote('Q-0020', 'EST-2', 16000);
  const phoneB = quote('Q-0021', 'EST-2', 16000);
  const answers = await Promise.all([
    saveQuote(phoneA, rev2, state).then((res) => ({ res, quote: phoneA })),
    saveQuote(phoneB, rev2, state).then((res) => ({ res, quote: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedQuotes || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedQuotes || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment quotes, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment quotes, not 1`);
  assert.notEqual(accepted[0].quote.id, refused[0].quote.id, 'the same phone both won and lost the quote');
  assert.equal(refused[0].res.body.lockedQuotes[0].id, refused[0].quote.id, 'the refused phone is not told which quote was refused');
  assert.equal(refused[0].res.body.lockedQuotes[0].heldId, accepted[0].quote.id, 'the refused phone is not told which quote the office kept');
  assert.equal(refused[0].res.body.lockedQuotes[0].name, nameOf('EST-2'), 'the refused quote does not name the estimate');
  const pair = await officeFor('EST-2');
  assert.equal(pair.length, 1, `the office holds ${pair.length} quotes for EST-2 after the same-moment saves, not 1: ${JSON.stringify(pair.map((one) => one.id))}`);
  assert.equal(pair[0].id, accepted[0].quote.id, `the office kept ${pair[0].id}, not the accepted quote`);
  console.log(`two same-moment quotes: the office keeps one quote for EST-2 (${accepted[0].quote.id})`);

  /* ---------- Part 3: a real browser turns an estimate into a quote while another phone saves the same estimate ---------- */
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
        if (data && Array.isArray(data.lockedQuotes) && data.lockedQuotes.length) browserLock = data.lockedQuotes;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.evaluate(() => { location.hash = '#/estimator'; });
    await page.waitForSelector('[data-est-load="EST-3"]', { timeout: 60_000 });
    await page.locator('[data-est-load="EST-3"]').first().click();
    await page.waitForFunction(() => {
      const input = document.querySelector('[data-est-field="customer"]');
      return Boolean(input) && /Exact Quote EST-3/.test(input.value || '');
    }, { timeout: 30_000 });
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser turns EST-3 into a quote and its save is on its way (the app
       waits a moment before it saves). The other phone saves a quote for the
       same estimate now, under its own number. */
    await page.locator('[data-est-send]').first().click();
    let sentSeen = false;
    for (let waited = 0; waited < 20_000; waited += 25) {
      if (/Quote sent & work order started/.test(await toastText())) { sentSeen = true; break; }
      await sleep(25);
    }
    assert.ok(sentSeen, `the browser did not create its quote before the other phone posted: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherPhone = quote('Q-0900', 'EST-3', 17000);
    const otherPost = await saveQuote(otherPhone, Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedQuotes || []).length, `the office refused the other phone's first quote: ${JSON.stringify(otherPost.body.lockedQuotes || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeFor('EST-3');
    assert.equal(beforeBrowserSave.length, 1, `the office holds ${beforeBrowserSave.length} quotes for EST-3 after the other phone posted, not 1`);
    /* The browser's save lands after the other phone's post. The office refuses
       its quote and the browser shows it was sent on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Quote sent on another phone/.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its quote was sent on another phone: ${JSON.stringify(lastToast)}`);
    assert.equal(browserLock.length, 1, `the office answered the browser with ${browserLock.length} locked quotes, not 1`);
    const refusedId = String(browserLock[0].id || '');
    assert.ok(refusedId && refusedId !== 'Q-0900', `the refused browser quote has no usable id: ${JSON.stringify(browserLock[0]).slice(0, 200)}`);
    assert.equal(browserLock[0].name, nameOf('EST-3'), `the browser's refused quote is named ${browserLock[0].name}, not ${nameOf('EST-3')}`);
    assert.equal(browserLock[0].heldId, 'Q-0900', `the office kept ${browserLock[0].heldId}, not the other phone's quote`);
    const held = await officeFor('EST-3');
    assert.equal(held.length, 1, `the office holds ${held.length} quotes for EST-3 after the browser's save, not 1: ${JSON.stringify(held.map((one) => one.id))}`);
    assert.equal(held[0].id, 'Q-0900', `the office kept ${held[0].id}, not the other phone's quote`);
    await sleep(4_000);
    const after = await officeFor('EST-3');
    assert.equal(after.length, 1, `a later save put ${after.length - 1} extra quote(s) for EST-3 in the office`);
    assert.equal(after[0].id, 'Q-0900', 'a later save put a second quote for the same estimate in the office');
    const all = await officeQuotes();
    assert.equal(all.length, 3, `the office holds ${all.length} quotes in all, not 3: ${JSON.stringify(all.map((one) => one.id))}`);
    const later = await readState();
    const roofing = (later.data && later.data.roofing) || {};
    const est3 = (roofing.estimates || []).find((one) => one && one.id === 'EST-3');
    assert.ok(est3, 'the office no longer holds EST-3');
    assert.equal(est3.quoteId, 'Q-0900', `the office's estimate points at quote ${est3.quoteId}, not the quote it kept`);
    assert.equal(String(est3.woId || ''), '', `the office's estimate still points at the dropped draft work order ${est3.woId}`);
    const draftJobs = (roofing.workOrders || []).filter((w) => w && (String(w.quoteId || '') === refusedId || String(w.quoteId || '') === 'Q-0900'));
    assert.equal(draftJobs.length, 0, `the office still holds a draft work order from the refused quote: ${JSON.stringify(draftJobs.map((w) => w.id))}`);
    /* The browser's estimate page shows the office's quote number and not its
       own refused one. */
    await page.evaluate(() => { location.hash = '#/estimator'; });
    await page.waitForSelector('[data-est-load="EST-3"]', { timeout: 30_000 });
    await sleep(500);
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(screen.includes('Q-0900'), `the browser's estimate portal does not show the office's quote Q-0900: ${JSON.stringify(screen.slice(-1200))}`);
    assert.ok(!screen.includes(refusedId), `the browser's estimate portal still shows its refused quote ${refusedId}`);
    console.log('the browser\'s late quote is locked: the office keeps one quote Q-0900 for EST-3, the estimate points at it, the dropped draft work order is gone, and the browser is told');
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact quote lock passed: the office refuses a quote the estimate already has, so two phones turn it into a quote once');
