// Tiger Striped Store checkout with Tool Delivery Driver — local temp server.
// Checks same-city refusal (Edmonton), then a Calgary Tool Delivery order:
// order fields, flat $105 fee, stock and cart, Tool Delivery job and source.
//
//   node scripts/test-store-tool-delivery.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3599;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'store-check@tigermail.ca';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-store-td-'));
const DATA = path.join(DIR, 'store.json');
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'StoreCheckTest26!', RESEND_API_KEY: '' },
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
  try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {}
  await sleep(250);
}

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  const emailCalls = [];
  const emailSubjects = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/**', async (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== `http://127.0.0.1:${PORT}`) return route.abort();
    if (u.pathname === '/api/td-route' || u.pathname === '/api/geocode') {
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'external route off in test' }) });
    }
    if (u.pathname === '/api/store/payments/status') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, stripe: { configured: false }, paypal: { configured: false }, delivery: { configured: true } }) });
    }
    if (u.pathname === '/api/email') {
      const body = JSON.parse(route.request().postData() || '{}');
      const subject = String(body.subject || '');
      emailSubjects.push(subject);
      if (/order confirmation/i.test(subject)) emailCalls.push(body);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: `msg_check_${emailCalls.length}` }) });
    }
    if (u.pathname === '/api/state' && route.request().method() === 'PUT') return route.abort();
    return route.continue();
  });
  const waitApp = async () => {
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
    await page.addStyleTag({ content: '#tour-invite{display:none!important}' }).catch(() => {});
    await page.locator('[data-action="tour-dismiss"]').filter({ hasText: /^Not now$/i }).first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(450);
  };
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, 'Local server did not answer 200.');
  await waitApp();
  await page.evaluate(async ({ key, owner }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = '';
    state.staffContractorId = null;
    state.ownerEmail = owner;
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
    state.profile = { ...(state.profile || {}), email: owner, name: 'Owner Account' };
    state.alerts = [];
    state.audit = [];
    state.staffAccounts = [];
    state.roofing = { ...(state.roofing || {}), contractors: [], workOrders: [], crewLog: [], savedWorkOrders: [], xpSpend: [] };
    state.tigerStore = {};
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, owner: OWNER });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/product/ts-watch-steel-rose`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#ts-add-cash-ts-watch-steel-rose', { timeout: 15_000 });
  await page.locator('#ts-add-cash-ts-watch-steel-rose').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 10_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal #ts-ship-method', { timeout: 10_000 });
  await page.waitForTimeout(250);
  await page.fill('#ts-ship-name', 'Store Check Test');
  await page.fill('#ts-ship-phone', '403-555-0100');
  await page.fill('#ts-ship-street', '123 Test Street SW');
  await page.fill('#ts-ship-city', 'Edmonton');
  await page.fill('#ts-ship-province', 'Alberta');
  await page.fill('#ts-ship-postal', 'T2P 2M5');
  await page.selectOption('#ts-ship-method', 'tool_delivery');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => /Same city only/i.test(document.querySelector('#toasts')?.innerText || ''), null, { timeout: 8000 });
  const refused = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const ts = s.tigerStore || {};
    return {
      toast: document.querySelector('#toasts')?.innerText.replace(/\s+/g, ' ').trim() || '',
      modalOpen: Boolean(document.querySelector('#modal-root .modal')),
      orders: (ts.orders || []).length,
      requests: (s.toolDelivery?.requests || []).length,
      stock: (ts.items || []).find((i) => i.id === 'ts-watch-steel-rose')?.stock,
    };
  });
  assert.ok(/Same city only/i.test(refused.toast) && /Calgary/.test(refused.toast), `Edmonton refusal toast is wrong: ${refused.toast}`);
  assert.equal(refused.modalOpen, true, 'Edmonton refusal closed the cart before the buyer fixed the city.');
  assert.equal(refused.orders, 0, 'Edmonton refusal created an order.');
  assert.equal(refused.requests, 0, 'Edmonton refusal created a Tool Delivery job.');
  assert.equal(String(refused.stock), '6', `Edmonton refusal changed stock to ${refused.stock}.`);

  await page.fill('#ts-ship-city', 'Calgary');
  await page.selectOption('#ts-ship-method', 'tool_delivery');
  const beforeSubmit = await page.evaluate(() => {
    const modal = document.querySelector('#modal-root .modal');
    const sel = modal?.querySelector('#ts-ship-method');
    return {
      city: modal?.querySelector('#ts-ship-city')?.value || '',
      method: sel?.value || '',
      option: sel?.selectedOptions?.[0]?.textContent || '',
      note: modal?.querySelector('.note')?.textContent.replace(/\s+/g, ' ').trim() || '',
      subtitle: modal?.querySelector('.modal-head p')?.textContent.replace(/\s+/g, ' ').trim() || '',
      submit: modal?.querySelector('button[type="submit"]')?.textContent.trim() || '',
    };
  });
  assert.equal(beforeSubmit.city, 'Calgary', 'City did not change to Calgary.');
  assert.equal(beforeSubmit.method, 'tool_delivery', 'Delivery method is not tool_delivery.');
  assert.ok(beforeSubmit.option.includes('flat $100 + GST $5 = $105') && beforeSubmit.option.includes('driver gets $80'), `Tool Delivery option text is wrong: ${beforeSubmit.option}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 15_000 });
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.orders || []).length === 1 && (s.toolDelivery?.requests || []).length === 1;
  }, null, { timeout: 10_000 });
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const ts = s.tigerStore || {};
    const order = (ts.orders || [])[0] || {};
    const req = (s.toolDelivery?.requests || [])[0] || {};
    return {
      order, req,
      stock: (ts.items || []).find((i) => i.id === 'ts-watch-steel-rose')?.stock,
      cart: ts.carts?.['store-check@tigermail.ca'] || [],
      cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
      orderCount: (ts.orders || []).length,
      requestCount: (s.toolDelivery?.requests || []).length,
    };
  });
  assert.equal(after.orderCount, 1, 'Calgary checkout did not create one order.');
  assert.equal(after.requestCount, 1, 'Calgary checkout did not create one Tool Delivery job.');
  assert.equal(after.order.delivery, 'Tool Delivery Driver', `Order delivery is ${after.order.delivery}.`);
  assert.equal(after.order.status, 'To deliver', `Order status is ${after.order.status}.`);
  assert.equal(after.order.deliveryFee, 105, `Order delivery fee is ${after.order.deliveryFee}.`);
  assert.equal(after.order.amountDue, 1290, `Order item total changed to ${after.order.amountDue}.`);
  assert.ok(after.order.tdRequestId && after.order.tdRequestId === after.req.id, 'Order is not linked to the Tool Delivery job.');
  assert.deepEqual(
    [after.order.tdRequest?.flatRate?.base, after.order.tdRequest?.flatRate?.gst, after.order.tdRequest?.flatRate?.total, after.order.tdRequest?.flatRate?.tigerStripedKeeps, after.order.tdRequest?.flatRate?.driverGets, after.order.tdRequest?.customerTotal, after.order.tdRequest?.driverPay, after.order.tdRequest?.tigerFee],
    [100, 5, 105, 20, 80, 105, 80, 20],
    `Order Tool Delivery split is wrong: ${JSON.stringify(after.order.tdRequest)}`
  );
  assert.equal(String(after.stock), '5', `Stock after checkout is ${after.stock}, not 5.`);
  assert.equal(after.cart.length, 0, 'Cart was not cleared after checkout.');
  assert.equal(after.cartCount, '0', `Top cart count is ${after.cartCount}.`);
  assert.equal(after.req.source, 'Tiger Store', `Job source is ${after.req.source}.`);
  assert.equal(after.req.sourceLabel, 'Tiger Store', `Job source label is ${after.req.sourceLabel}.`);
  assert.equal(after.req.sourceRef, after.order.groupId, `Job sourceRef ${after.req.sourceRef} is not the order group ${after.order.groupId}.`);
  assert.equal(after.req.pickupAddress, 'Bay 4, 4720 14 Street NE, Calgary, AB', `Pickup is ${after.req.pickupAddress}.`);
  assert.ok(String(after.req.dropoffAddress).includes('123 Test Street SW') && String(after.req.dropoffAddress).includes('Calgary'), `Dropoff is ${after.req.dropoffAddress}.`);
  assert.deepEqual(
    [after.req.flat, after.req.sameCity, after.req.status, after.req.routeStatus, after.req.rate?.baseFare, after.req.rate?.gst, after.req.rate?.customerTotal, after.req.rate?.tigerFee, after.req.rate?.driverPay, after.req.flatRate?.base, after.req.flatRate?.gst, after.req.flatRate?.total, after.req.flatRate?.tigerStripedKeeps, after.req.flatRate?.driverGets],
    [true, true, 'Open', 'pending', 100, 5, 105, 20, 80, 100, 5, 105, 20, 80],
    `Job rate is wrong: ${JSON.stringify({ rate: after.req.rate, flatRate: after.req.flatRate })}`
  );
  assert.equal(errors.length, 0, `Page errors: ${JSON.stringify(errors)}`);
  assert.equal(emailCalls.length, 1, `Checkout sent ${emailCalls.length} confirmation emails, not 1.`);
  assert.ok(emailCalls[0].text.includes('Tool Delivery Driver') && emailCalls[0].text.includes('123 Test Street SW'), 'Confirmation email does not show the Tool Delivery address.');
  console.log(JSON.stringify({
    ok: true,
    emailSubjects,
    refused,
    order: { id: after.order.id, delivery: after.order.delivery, status: after.order.status, amountDue: after.order.amountDue, deliveryFee: after.order.deliveryFee, tdRequestId: after.order.tdRequestId },
    job: { id: after.req.id, source: after.req.source, sourceRef: after.req.sourceRef, flatRate: after.req.flatRate, pickupAddress: after.req.pickupAddress, dropoffAddress: after.req.dropoffAddress },
    stockAfter: after.stock,
    cartAfter: after.cart.length,
    emails: emailCalls.length,
    errors,
  }, null, 2));
} catch (err) {
  console.error(String(err && err.stack || err));
  console.error('SERVER LOG TAIL', log.slice(-1200));
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  stop();
  process.exit(process.exitCode || 0);
}
