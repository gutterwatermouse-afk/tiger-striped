// Store and email-settings audit regression checks: stock is not inflated by a
// legacy return, counted returns restock, checkout records stock flags, and the
// email outbox sign-in failure is shown plainly.
//
//   node scripts/test-store-audit.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3198;
const TARGET = `http://127.0.0.1:${PORT}/`;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-store-audit-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'StoreAudit2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => { try { server.kill('SIGTERM'); } catch {} try { rmSync(DATA, { force: true }); } catch {} };
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${TARGET}api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const baseState = (role, email) => {
  const s = baseOffice(role, email);
  s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
  return s;
};
async function makeContext(state) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    storageState: { cookies: [], origins: [{ origin: ORIGIN, localStorage: [
      { name: KEY, value: JSON.stringify(state) },
      { name: 'tsf-install-dismissed-at', value: String(Date.now()) },
      { name: 'ts-tour-seen-admin', value: '1' }
    ] }] }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  return { ctx, page, errs };
}
const waitApp = async (page) => { await page.waitForSelector('#app .brand, #app .shell', { timeout: 30000 }); await page.waitForTimeout(500); };
const ok = (m) => console.log('PASS', m);

/* ---------------- Store returns and checkout stock flag ---------------- */
{
  const state = baseState('admin', OWNER);
  const item = {
    id: 'ts-test-mug', name: 'Test Mug', category: 'Mugs', description: 'Test mug', price: 18, xp: 3600,
    stock: 5, lowStockAt: 3, photo: '', sizeGroups: { Male: ['One size'], Female: ['One size'] }, active: true
  };
  const baseOrder = {
    at: '2026-12-20T12:00:00.000Z', itemId: 'ts-test-mug', itemName: 'Test Mug', category: 'Mugs', gender: 'Male', size: 'One size', qty: 1,
    pay: 'cash', unitPrice: 18, subtotal: 18, amountDue: 18, creditUsed: 0, paymentMethod: 'delivery', paymentStatus: 'Due on delivery',
    delivery: 'Mail', status: 'To mail', buyerName: 'Sunny Okafor', buyerEmail: OWNER, buyerRole: 'admin',
    shipTo: { name: 'Sunny Okafor', street: '1 Test Way', city: 'Calgary', province: 'Alberta', postal: 'T2P 1A1', phone: '' }
  };
  state.tigerStore = {
    seedVersion: 2,
    items: [item],
    orders: [
      { ...baseOrder, id: 'TSO-LEGACY', groupId: 'TSO-LEGACY' },
      { ...baseOrder, id: 'TSO-FLAGGED', groupId: 'TSO-FLAGGED', qty: 2, subtotal: 36, amountDue: 36, stockCountedAtSale: true, stockBeforeSale: 7 }
    ],
    carts: {}
  };
  const { ctx, page, errs } = await makeContext(state);
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (u.pathname === '/api/store/payments/status') return json(200, { ok: true, stripe: { configured: false }, paypal: { configured: false } });
    if (u.pathname === '/api/email' && req.method() === 'POST') return json(200, { ok: true, id: 'msg_store', mode: 'postbox' });
    return route.abort();
  });
  await page.goto(TARGET + '#/tiger-store', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitApp(page);
  await page.waitForSelector('tr[data-order-id="TSO-LEGACY"]', { timeout: 20000 });
  const readStore = () => page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    return { item: (ts.items || []).find((i) => i.id === 'ts-test-mug'), orders: ts.orders || [] };
  }, KEY);

  await page.locator('tr[data-order-id="TSO-LEGACY"] [data-action="tiger-store-order-return-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 5000 });
  assert.match(await page.locator('#modal-root .modal').innerText(), /Stock was not counted when this order was placed/i);
  await page.selectOption('#ts-return-reason', { index: 1 });
  await page.locator('#modal-root .modal button[type=submit]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 5000 });
  await page.waitForTimeout(300);
  let cur = await readStore();
  assert.equal(cur.item.stock, 5, 'Legacy returned order inflated stock');
  assert.equal(cur.orders.find((o) => o.id === 'TSO-LEGACY').status, 'Returned');
  assert.equal(cur.orders.find((o) => o.id === 'TSO-LEGACY').restockedQty, 0);
  ok('Returning order with no stock record from sale does not inflate stock');

  await page.locator('tr[data-order-id="TSO-FLAGGED"] [data-action="tiger-store-order-return-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 5000 });
  assert.match(await page.locator('#modal-root .modal').innerText(), /back on the store shelf/i);
  await page.selectOption('#ts-return-reason', { index: 1 });
  await page.locator('#modal-root .modal button[type=submit]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 5000 });
  await page.waitForTimeout(300);
  cur = await readStore();
  assert.equal(cur.item.stock, 7, 'Flagged returned order did not restock 2 units');
  assert.equal(cur.orders.find((o) => o.id === 'TSO-FLAGGED').restockedQty, 2);
  ok('Returning order counted at sale restores its units');

  await page.locator('#ts-add-cash-ts-test-mug').click();
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 5000 });
  await page.fill('#ts-ship-name', 'Sunny Okafor');
  await page.fill('#ts-ship-street', '1 Test Way');
  await page.fill('#ts-ship-city', 'Calgary');
  await page.fill('#ts-ship-postal', 'T2P 1A1');
  await page.locator('#modal-root .modal button[type=submit]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 8000 });
  await page.waitForTimeout(500);
  cur = await readStore();
  const newOrder = cur.orders.find((o) => o.itemId === 'ts-test-mug' && o.id !== 'TSO-LEGACY' && o.id !== 'TSO-FLAGGED');
  assert.ok(newOrder, 'New store order not saved');
  assert.equal(newOrder.stockCountedAtSale, true, 'New order did not record stockCountedAtSale');
  assert.equal(newOrder.stockBeforeSale, 7, 'New order did not record stockBeforeSale');
  assert.equal(cur.item.stock, 6, 'New order did not decrement stock by 1');
  ok('Checkout records stockCountedAtSale/stockBeforeSale and decrements stock');
  assert.ok(!errs.length, 'Store page errors: ' + errs.join('; '));
  await ctx.close();
}

/* ---------------- Email settings outbox auth failure ---------------- */
{
  const state = baseState('admin', OWNER);
  state.featureEmailLog = [{ id: 'tb694', to: OWNER, at: '2026-12-21T02:00:00.000Z', mode: 'postbox' }];
  const { ctx, page, errs } = await makeContext(state);
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (u.pathname === '/api/email/status') return json(200, { ok: true, configured: true, provider: 'postbox', mode: 'postbox', address: 'Tiger Striped <office@postbox.local>', domain: 'postbox.local', domainVerified: true, testSender: false, smtp: false });
    if (u.pathname === '/api/email/outbox') return json(401, { ok: false, error: 'Office sign-in required.' });
    return route.abort();
  });
  await page.goto(TARGET + '#/email-settings', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#email-settings-activity', { timeout: 15000 });
  await page.waitForTimeout(800);
  await page.click('[data-action="email-settings-refresh"]');
  await page.waitForTimeout(600);
  const toasts = await page.evaluate(() => [...document.querySelectorAll('.toast, .growl, [class*="toast"]')].map((n) => n.innerText).join(' '));
  assert.match(toasts, /Mail check needs attention/i, 'Refresh failure toast missing: ' + toasts);
  assert.match(await page.locator('#email-settings-activity').innerText(), /Not read|Sign in/i);
  assert.ok(!errs.length, 'Email settings page errors: ' + errs.join('; '));
  ok('Email settings outbox auth failure is shown plainly');
  await ctx.close();
}

await browser.close();
stop();
console.log('ALL STORE/EMAIL AUDIT CHECKS PASSED');
