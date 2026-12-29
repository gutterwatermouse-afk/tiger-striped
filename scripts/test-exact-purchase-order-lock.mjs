// The purchase order is a real office-side lock, so two phones cannot raise the
// same supplier order twice.
//
//   node scripts/test-exact-purchase-order-lock.mjs
//
// A job carries one supplier order per supplier. Two phones that raised the same
// order each gave it their own order number, so when the numbers differed the
// office kept two order rows for one job and supplier and counted the materials
// twice. The office now takes the lock inside the save that writes its own
// record: an order whose job and supplier the office already holds under another
// id is refused, and the save answers with the order it kept.
//
// This check runs three parts:
//   1. A second phone's save arrives after the first phone's order, with a
//      different id for the same job and supplier. The office refuses the second
//      copy. An order for the same job from another supplier still stands.
//   2. Two saves for one new job and supplier go to the office at the same
//      moment. The office keeps one order, and the other phone is told its copy
//      was refused.
//   3. A real browser adds a job and raises its purchase order from the purchase
//      orders screen. While its save is on its way, another phone saves an order
//      for the same job and supplier. The office keeps one order, and the
//      browser drops its own order, takes the office's order, and shows
//      "Purchase order raised on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3504;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-po-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactPoLock26!';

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

const job = (id, status = 'draft') => ({
  id,
  trade: 'roofing',
  title: `Exact Order ${id}`,
  address: `${id.replace(/\D/g, '')} Order Street`,
  city: 'Calgary',
  postal: 'T2P 0A1',
  customer: `Exact Order Customer ${id}`,
  customerEmail: `order-${id.toLowerCase()}@example.com`,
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
  auction: { status: 'open', pricingUnit: 'bundle', listedPerBundle: 60, reservePerBundle: 50, bids: [] },
});
const order = (id, woId, supplier, city = 'Calgary') => ({
  id,
  woId,
  trade: 'roofing',
  supplier,
  supplierCity: city,
  phone: '(403) 555-0142',
  account: 'TSR-1042',
  shipTo: `${woId} site, Calgary, AB`,
  orderedBy: 'Exact Order Test',
  salesId: '',
  salesName: 'Unassigned',
  salesEmail: '',
  status: 'draft',
  createdAt: AT,
  neededBy: today,
  lines: [{ id: 'shingle', label: 'Shingles', unit: 'bundle', qty: 10, cost: 40, amount: 400 }],
  subtotal: 400,
  gst: 20,
  total: 420,
  note: 'Exact order lock test',
});
const nameOf = (woId, supplier, city = 'Calgary') => `job:${woId}|supplier:${supplier.toLowerCase()}|${city.toLowerCase()}`;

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
      purchaseOrders: [],
      roofing: {
        workOrders: [job('WO-1', 'draft'), job('WO-2', 'draft')],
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
const officeOrders = async () => {
  const state = await readState();
  return Array.isArray(state && state.data && state.data.purchaseOrders) ? state.data.purchaseOrders.filter((one) => one && one.id) : [];
};
const officeFor = async (woId) => (await officeOrders()).filter((one) => one.woId === woId);
const saveOrder = async (row, baseRev) => {
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { purchaseOrders: { rows: [row], gone: [] } },
      data: { purchaseOrders: [row] },
      holding: ['purchaseOrders'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const firstRow = order('PO-2026-8001', 'WO-1', 'Roofmart');
  const first = await saveOrder(firstRow, Number(state.rev));
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedPurchaseOrders || []).length, 'the office refused the first phone\'s order');
  let mine = await officeFor('WO-1');
  assert.equal(mine.length, 1, `the office holds ${mine.length} orders for WO-1 after the first post, not 1`);
  /* Another supplier for the same job is a different order and still stands. */
  state = await readState();
  const otherSupplier = order('PO-2026-8002', 'WO-1', 'Beacon Building Products');
  const apart = await saveOrder(otherSupplier, Number(state.rev));
  assert.equal(apart.status, 200, `the other supplier's save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedPurchaseOrders || []).length, `the office refused an order to another supplier for WO-1: ${JSON.stringify(apart.body.lockedPurchaseOrders || []).slice(0, 300)}`);
  mine = await officeFor('WO-1');
  assert.equal(mine.length, 2, `the office holds ${mine.length} orders for WO-1 after two suppliers, not 2`);

  /* Phone two raised the same supplier order for the same job under a different number. */
  state = await readState();
  const lateRow = order('PO-2026-8100', 'WO-1', 'Roofmart');
  const late = await saveOrder(lateRow, Number(state.rev));
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedPurchaseOrders) ? late.body.lockedPurchaseOrders : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} orders on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'PO-2026-8100', `the office refused ${lockedOne[0].id}, not the second phone's order`);
  assert.equal(lockedOne[0].name, nameOf('WO-1', 'Roofmart'), `the locked order is named ${lockedOne[0].name}, not ${nameOf('WO-1', 'Roofmart')}`);
  assert.equal(lockedOne[0].heldId, 'PO-2026-8001', `the office kept ${lockedOne[0].heldId}, not the first phone's order`);
  assert.ok(lockedOne[0].po && lockedOne[0].po.id === 'PO-2026-8001', 'the office did not answer with the order it kept');
  mine = await officeFor('WO-1');
  const roofmart = mine.filter((one) => one.supplier === 'Roofmart');
  assert.equal(roofmart.length, 1, `the office holds ${roofmart.length} Roofmart orders for WO-1 after the second phone's save, not 1: ${JSON.stringify(mine.map((one) => one.id))}`);
  assert.equal(roofmart[0].id, 'PO-2026-8001', `the office kept ${roofmart[0].id}, not the first phone's order`);
  console.log('the second phone\'s late order is locked: the office keeps one Roofmart order for WO-1');

  /* ---------- Part 2: two saves for one new job and supplier at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = order('PO-2026-8020', 'WO-2', 'Roofmart');
  const phoneB = order('PO-2026-8021', 'WO-2', 'Roofmart');
  const answers = await Promise.all([
    saveOrder(phoneA, rev2).then((res) => ({ res, row: phoneA })),
    saveOrder(phoneB, rev2).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedPurchaseOrders || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedPurchaseOrders || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment orders, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment orders, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the order');
  assert.equal(refused[0].res.body.lockedPurchaseOrders[0].id, refused[0].row.id, 'the refused phone is not told which order was refused');
  assert.equal(refused[0].res.body.lockedPurchaseOrders[0].heldId, accepted[0].row.id, 'the refused phone is not told which order the office kept');
  assert.equal(refused[0].res.body.lockedPurchaseOrders[0].name, nameOf('WO-2', 'Roofmart'), 'the refused order does not name the job and supplier');
  const pair = await officeFor('WO-2');
  assert.equal(pair.length, 1, `the office holds ${pair.length} orders for WO-2 after the same-moment saves, not 1: ${JSON.stringify(pair.map((one) => one.id))}`);
  assert.equal(pair[0].id, accepted[0].row.id, `the office kept ${pair[0].id}, not the accepted order`);
  console.log(`two same-moment orders: the office keeps one order for WO-2 (${accepted[0].row.id})`);

  /* ---------- Part 3: a real browser adds a job and raises its order while another phone raises the same order ---------- */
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
        if (data && Array.isArray(data.lockedPurchaseOrders) && data.lockedPurchaseOrders.length) browserLock = data.lockedPurchaseOrders;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    const existed = new Set((await officeOrders()).map((one) => String(one.id)));
    await page.evaluate(() => { location.hash = '#/admin-edit/work-orders'; });
    await page.waitForSelector('[data-action="ae-add"][data-kind="wo"]', { timeout: 30_000 });
    await page.locator('[data-action="ae-add"][data-kind="wo"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-wo-id', { timeout: 15_000 });
    await page.fill('#ae-wo-id', 'WO-ORDER-3');
    await page.fill('#ae-wo-title', 'Exact Order Job 3');
    await page.fill('#ae-wo-address', '3 Order Street');
    await page.fill('#ae-wo-customer', 'Exact Order Customer Three');
    await page.locator('#modal-root .modal button[type="submit"]').click();
    /* The purchase orders screen raises the order for the new job, and the app
       saves it a moment later. The other phone saves its own order for the same
       job and supplier now, under its own number. */
    await page.evaluate(() => { location.hash = '#/purchase-orders'; });
    await page.waitForSelector('#app [data-action="po-generate"]', { timeout: 15_000 });
    const newIds = async () => {
      const ids = await page.evaluate(() => [...document.querySelectorAll('#app [data-action="po-view"]')].map((b) => b.getAttribute('data-id') || ''));
      return ids.filter((id) => id && !existed.has(id));
    };
    let localIds = await newIds();
    if (!localIds.length) {
      /* Ask the screen to raise any missing order for the new job. The save
         waits a moment, so the other phone's order can still land first. */
      await page.locator('#app [data-action="po-generate"]').first().click();
      for (let waited = 0; waited < 6_000 && !localIds.length; waited += 20) {
        localIds = await newIds();
        if (!localIds.length) await sleep(20);
      }
    }
    if (!localIds.length) {
      const where = await page.evaluate(() => ({ hash: location.hash, text: (document.querySelector('#app')?.innerText || '').slice(0, 600) }));
      assert.fail(`the browser did not raise a purchase order for the new job (known orders: ${JSON.stringify([...existed])}; at ${where.hash}: ${JSON.stringify(where.text)})`);
    }
    state = await readState();
    const otherRow = order('PO-2026-0900', 'WO-ORDER-3', 'Roofmart');
    const otherPost = await saveOrder(otherRow, Number(state.rev));
    assert.equal(otherPost.status, 200, `the other phone's post answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedPurchaseOrders || []).length, `the office refused the other phone's first order: ${JSON.stringify(otherPost.body.lockedPurchaseOrders || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeFor('WO-ORDER-3');
    assert.equal(beforeBrowserSave.length, 1, `the office holds ${beforeBrowserSave.length} orders for WO-ORDER-3 after the other phone posted, not 1`);
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Purchase order raised on another phone/.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its order was raised on another phone: ${JSON.stringify(lastToast)}`);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('WO-ORDER-3', 'Roofmart'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked Roofmart orders for WO-ORDER-3, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedId = String(refusedOne[0].id || '');
    assert.ok(localIds.includes(refusedId), `the office refused ${refusedId}, not one of the browser's orders ${JSON.stringify(localIds)}`);
    assert.equal(refusedOne[0].heldId, 'PO-2026-0900', `the office kept ${refusedOne[0].heldId}, not the other phone's order`);
    assert.ok(refusedOne[0].po && refusedOne[0].po.id === 'PO-2026-0900', 'the office did not answer the browser with the order it kept');
    const held = (await officeFor('WO-ORDER-3')).filter((one) => one.supplier === 'Roofmart');
    assert.equal(held.length, 1, `the office holds ${held.length} Roofmart orders for WO-ORDER-3 after the browser's save, not 1: ${JSON.stringify(held.map((one) => one.id))}`);
    assert.equal(held[0].id, 'PO-2026-0900', `the office kept ${held[0].id}, not the other phone's order`);
    await sleep(4_000);
    const after = (await officeFor('WO-ORDER-3')).filter((one) => one.supplier === 'Roofmart');
    assert.equal(after.length, 1, `a later save put ${after.length - 1} extra Roofmart order(s) for WO-ORDER-3 in the office`);
    assert.equal(after[0].id, 'PO-2026-0900', 'a later save put a second order for the same job and supplier in the office');
    const all = await officeOrders();
    const expectedAll = existed.size + 1 + (localIds.length - 1);
    assert.equal(all.length, expectedAll, `the office holds ${all.length} purchase orders in all, not ${expectedAll}: ${JSON.stringify(all.map((one) => one.id))}`);
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(screen.includes('PO-2026-0900'), `the browser's purchase orders screen does not show the office's order PO-2026-0900: ${JSON.stringify(screen.slice(-1200))}`);
    assert.ok(!screen.includes(refusedId), `the browser's purchase orders screen still shows its refused order ${refusedId}`);
    console.log(`the browser's late order is locked: the office keeps one order PO-2026-0900 for WO-ORDER-3, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact purchase order lock passed: the office refuses a second order for the job and supplier, so two phones raise the order once');
