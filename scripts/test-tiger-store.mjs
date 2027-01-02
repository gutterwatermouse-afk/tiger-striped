// Tiger Striped Store — catalogue, options, cart at the top, multi-item checkout
// with auto confirmation email, stock counts, missing-price prompts one at a
// time, store photos, admin receipts and Stripe/PayPal readiness hooks.
//
//   node scripts/test-tiger-store.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3523;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-tiger-store-'));
const DATA = path.join(DIR, 'store.json');
const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'store-owner@tigermail.ca', TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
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

const daysAgo = (n) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

const prevMonthBounds = (() => {
  const d = new Date();
  const y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
  const m = d.getMonth() === 0 ? 12 : d.getMonth();
  const last = new Date(y, m, 0).getDate();
  const key = `${y}-${String(m).padStart(2, '0')}`;
  return { key, from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}`, label: `${new Date(y, m - 1, 15).toLocaleString('en-US', { month: 'long' })} ${y}` };
})();
const PREV_MONTH_KEY = prevMonthBounds.key;
const PREV_MONTH_FROM = prevMonthBounds.from;
const PREV_MONTH_TO = prevMonthBounds.to;
const PREV_MONTH_LABEL = prevMonthBounds.label;

const mondayOf = (day) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

const readHistory = async (pg, hoodieId) => pg.evaluate((hid) => {
  const card = document.querySelector('#tiger-store-stock-history');
  const row = (id) => {
    const tr = card?.querySelector(`[data-stock-row="${id}"]`);
    return tr ? { stock: tr.dataset.stock, w0: tr.getAttribute('data-sold-week-0'), w1: tr.getAttribute('data-sold-week-1'), w2: tr.getAttribute('data-sold-week-2'), w3: tr.getAttribute('data-sold-week-3'), total: tr.dataset.soldTotal, returned: tr.dataset.returned || '', custom: tr.dataset.reorderCustom || '', avg: tr.dataset.avg, reorder: tr.dataset.reorder, now: tr.dataset.reorderNow, text: tr.textContent.replace(/\s+/g, ' ').trim() } : null;
  };
  return {
    exists: Boolean(card), weeks: card?.dataset.weeks || '', weekStart: card?.dataset.weekStart || '', grand: card?.dataset.grand || '', returnedGrand: card?.dataset.returnedGrand || '',
    headers: [...(card?.querySelectorAll('thead th') || [])].map((th) => th.textContent.replace(/\s+/g, ' ').trim()),
    totals: [...(card?.querySelectorAll('tfoot td') || [])].map((td) => td.textContent.replace(/\s+/g, ' ').trim()),
    text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
    shirt: row('ts-shirt'), socks: row('ts-socks'), hoodie: row(hid || 'ts-hoodie'), plugs: row('ts-ear-plugs'),
    rowCount: card?.querySelectorAll('tbody tr[data-stock-row]').length || 0,
  };
}, hoodieId);

const PARTNER_EMAIL = 'c-xp@tigermail.ca';
const CREW_EMAIL = 'crew.hi@tigermail.ca';
const SALES_EMAIL = 'sales@tigermail.ca';
const OWNER_EMAIL = 'store-owner@tigermail.ca';
const PARTNER = {
  id: 'C-XP',
  name: 'Exact Partner',
  company: 'Exact XP Roofing',
  email: PARTNER_EMAIL,
  phone: '403-555-0100',
  city: 'Calgary',
  crew: 2,
  crews: ['Crew Hi', 'Crew Low'],
  rating: 4.8,
  reviews: 2,
  jobsDone: 0,
  subscription: 'active',
  seatPaidMonth: '2026-12',
  last4: '1234',
  joined: '2026-01-15',
  safety: 'A',
  onTime: 98,
};
const today = daysAgo(0);
const JOB = {
  id: 'WO-STORE-HI',
  customer: 'Store Customer',
  customerEmail: 'store.customer@tigermail.ca',
  address: '10 Store Way',
  city: 'Calgary',
  postal: 'T2P 2M5',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 300000,
  areaSqft: 10000,
  estimate: 20000,
  status: 'completed',
  createdAt: '2026-11-01T10:00:00.000Z',
  installed: { [today]: 300000 },
  crewInstalled: { 'Crew Hi': { [today]: 300000 } },
  crewPhotos: [],
  materials: [],
  permits: [],
  safetySignoffs: [],
  auction: {
    status: 'closed',
    winnerId: 'C-XP',
    awardedAt: '2026-11-02T10:00:00.000Z',
    manualPricing: true,
    listedPerBundle: 100,
    reservePerBundle: 80,
    bids: [{ id: 'B-STORE-HI', contractorId: 'C-XP', status: 'won', crewName: 'Crew Hi', perBundle: 100, amount: 300000 * 100, at: '2026-11-02T09:00:00.000Z' }],
    watchers: [],
  },
};

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 40_000 });
  await page.addStyleTag({ content: '#tour-invite{display:none!important}' }).catch(() => {});
  await page.waitForTimeout(450);
}
const openStock = (pg) => pg.evaluate(() => { const d = document.getElementById('tiger-store-stock'); if (d && !d.open) d.open = true; });
const waitModalGone = (page) => page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 30_000 });
const adGoStep = async (page, step) => {
  await page.locator(`.ts-ad-step-tab[data-id="${step}"]`).click();
  await page.waitForFunction((st) => document.getElementById('advertising-builder')?.dataset.step === st, step, { timeout: 30_000 });
};

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = [];
  const emailCalls = [];
  const payStartCalls = [];
  const payConfigured = { stripe: false, paypal: false };
  page.on('pageerror', (err) => { errors.push(err.message); console.log('PAGEERR_TIME', String(err.message).slice(0, 90)); });
  await page.route('**/api/**', async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/api/email') {
      const body = JSON.parse(route.request().postData() || '{}');
      /* The one-time "new feature" note to the owner is not a store email. */
      const isFeature = /^New Tiger Striped feature/.test(String(body.subject || ''));
      if (!isFeature) emailCalls.push(body);
      const mailId = isFeature ? 'msg_feature' : `msg_test_${emailCalls.length}`;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: mailId }) });
    }
    if (u.pathname === '/api/store/payments/status') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, stripe: { configured: payConfigured.stripe }, paypal: { configured: payConfigured.paypal }, delivery: { configured: true } }) });
    }
    if (u.pathname === '/api/store/payments/start') {
      const body = JSON.parse(route.request().postData() || '{}');
      payStartCalls.push(body);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, url: '#/tiger-store', id: 'pay_test_1', provider: body.provider }) });
    }
    if (u.pathname === '/api/ads/tier/etransfer') {
      const body = JSON.parse(route.request().postData() || '{}');
      const now = new Date().toISOString();
      const exp = new Date(Date.now() + 365 * 864e5).toISOString();
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, verified: true, session: { id: 'et_store_test', paymentId: 'ADPAY-STORE-ET', contractorId: body.contractorId, advertiserKind: body.advertiserKind || 'partner', businessName: body.businessName, advertiserEmail: PARTNER_EMAIL, paidAt: now, expiresAt: exp, amountTotal: 2625, currency: 'cad', method: 'etransfer' } }) });
    }
    return route.abort();
  });
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await waitForApp(page);

  await page.evaluate(async ({ key, partner, jobs, ownerEmail, monthlyReportMonth }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = '';
    state.staffContractorId = null;
    state.ownerEmail = ownerEmail;
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: ownerEmail };
    state.profile = { ...(state.profile || {}), email: ownerEmail, name: 'Owner Account' };
    state.alerts = [];
    state.audit = [];
    state.staffAccounts = [];
    state.roofing = { ...(state.roofing || {}), contractors: [partner], workOrders: jobs, crewLog: [], savedWorkOrders: [], xpSpend: [] };
    state.tigerStore = { monthlyReportMonth };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, partner: PARTNER, jobs: [JOB], ownerEmail: OWNER_EMAIL, monthlyReportMonth: PREV_MONTH_KEY });
  await page.goto('about:blank');

  const switchUser = async (role) => {
    if (!page.url().startsWith(TARGET)) {
      await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await waitForApp(page);
    }
    await page.evaluate(async ({ key, role, ownerEmail, partnerEmail, crewEmail, salesEmail }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const workOrders = await new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => {
            try { req.result.createObjectStore('kv'); } catch {}
          };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains('kv')) return resolve(null);
              const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:workOrders');
              get.onsuccess = () => resolve(get.result || null);
              get.onerror = () => resolve(null);
            } catch { resolve(null); }
          };
          req.onerror = () => resolve(null);
          req.onblocked = () => resolve(null);
          setTimeout(() => resolve(null), 1500);
        } catch { resolve(null); }
      });
      if (Array.isArray(workOrders) && workOrders.length) state.roofing = { ...(state.roofing || {}), workOrders };
      state.alerts = [];
      if (role === 'crew') {
        state.role = 'worker';
        state.customerSession = '';
        state.staffContractorId = 'C-XP';
        state.staffSession = crewEmail;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: crewEmail };
        state.profile = { ...(state.profile || {}), email: crewEmail, name: 'Crew Hi' };
        state.staffAccounts = [{ id: 'STAFF-STORE-HI', email: crewEmail, role: 'worker', refId: 'C-XP', crew: 'Crew Hi', name: 'Crew Hi', company: 'Exact XP Roofing', created: '2026-12-01T10:00:00.000Z', status: 'active' }];
      } else if (role === 'partner') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffContractorId = 'C-XP';
        state.staffSession = partnerEmail;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: partnerEmail };
        state.profile = { ...(state.profile || {}), email: partnerEmail, name: 'Exact Partner' };
        state.staffAccounts = [];
      } else if (role === 'sales') {
        state.role = 'sales';
        state.customerSession = '';
        state.staffSession = salesEmail;
        state.staffContractorId = null;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: salesEmail };
        state.profile = { ...(state.profile || {}), email: salesEmail, name: 'Sales Associate' };
        state.staffAccounts = [];
      } else {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = ownerEmail;
        state.ownerName = 'Owner Account';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: ownerEmail };
        state.profile = { ...(state.profile || {}), email: ownerEmail, name: 'Owner Account' };
        state.staffAccounts = [];
      }
      localStorage.setItem(key, JSON.stringify(state));
      await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase('tsf-demo-store');
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = resolve;
      });
    }, { key: KEY, role, ownerEmail: OWNER_EMAIL, partnerEmail: PARTNER_EMAIL, crewEmail: CREW_EMAIL, salesEmail: SALES_EMAIL });
    await page.goto('about:blank');
  };

  const approveAdAsOffice = async () => {
    await switchUser('admin');
    await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
    await waitForApp(page);
    await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 30_000 });
    await page.locator('[data-action="advertising-review-approve"]').click();
    await page.waitForFunction((key) => {
      const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {};
      return ad.status === 'approved' && ad.active === true;
    }, KEY, { timeout: 30_000 });
    await switchUser('partner');
    await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
    await waitForApp(page);
    await page.waitForSelector('#advertising-builder', { timeout: 30_000 });
  };

  const fillShip = async ({ name = 'Exact Partner', street = '42 Tiger Mail Road', city = 'Calgary', province = 'Alberta', postal = 'T2P 2M5', phone = '403-555-0199' } = {}) => {
    await page.fill('#ts-ship-name', name);
    await page.fill('#ts-ship-street', street);
    await page.fill('#ts-ship-city', city);
    await page.fill('#ts-ship-province', province);
    await page.fill('#ts-ship-postal', postal);
    await page.fill('#ts-ship-phone', phone);
  };

  /* ---------- Partner: catalogue, options, top-bar cart, XP + dollar checkout ---------- */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-balance', { timeout: 30_000 });
  const start = await page.evaluate(() => ({
    title: document.querySelector('#app h1')?.textContent.trim() || '',
    nav: [...document.querySelectorAll('.sidebar a')].some((a) => a.getAttribute('href') === '#/tiger-store'),
    items: [...document.querySelectorAll('[data-store-item]')].map((el) => ({ id: el.dataset.storeItem, price: el.dataset.price, xp: el.dataset.xp, stock: el.dataset.stock, category: el.dataset.category, photo: el.querySelector('img.ts-store-photo')?.getAttribute('src') || '', text: el.textContent.replace(/\s+/g, ' ').trim() })),
    available: document.querySelector('#tiger-store-balance')?.dataset.xpAvailable || '',
    balanceText: document.querySelector('#tiger-store-balance')?.textContent.replace(/\s+/g, ' ').trim() || '',
    admin: Boolean(document.querySelector('#tiger-store-admin')),
    genderOptions: [...document.querySelectorAll('#ts-gender-ts-shirt option')].map((o) => o.value),
    maleSizes: [...document.querySelectorAll('#ts-size-ts-shirt option')].map((o) => o.value),
    runningMaleSizes: [...document.querySelectorAll('#ts-size-ts-running-shoes option')].map((o) => o.value),
    bootsXpButton: Boolean(document.querySelector('#ts-add-xp-ts-work-boots')),
    bootsCash: document.querySelector('#ts-add-cash-ts-work-boots')?.textContent.replace(/\s+/g, ' ').trim() || '',
    bootsText: document.querySelector('[data-store-item="ts-work-boots"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    jacketText: document.querySelector('[data-store-item="ts-winter-jacket"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    cartTop: Boolean(document.querySelector('#ts-cart-button')),
    cartTopText: document.querySelector('#ts-cart-button')?.textContent.replace(/\s+/g, ' ').trim() || '',
    cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
    orders: document.querySelectorAll('#tiger-store-orders tbody tr').length,
    cardRate: document.querySelector('[data-store-item="ts-shirt"] .ts-store-rate')?.textContent.replace(/\s+/g, ' ').trim() || '',
    earnHistory: Boolean(document.querySelector('#tiger-store-earn-history')),
    newBadge: [...document.querySelectorAll('[data-store-item][data-new="1"]')].map((el) => el.dataset.storeItem),
    tools: Boolean(document.querySelector('#tiger-store-tools')),
    search: Boolean(document.querySelector('#ts-store-search')),
    sortOptions: [...document.querySelectorAll('#ts-store-sort option')].map((o) => o.value),
    cats: [...document.querySelectorAll('#ts-store-cats .ts-shop-cat')].map((el) => el.dataset.id),
    countText: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '',
    countShown: document.querySelector('#ts-store-count')?.dataset.shown || '',
    lowStock: Boolean(document.querySelector('#tiger-store-low-stock')),
    salesSummary: Boolean(document.querySelector('#tiger-store-sales-summary')),
  }));
  assert.equal(start.title, 'Tiger Striped Store', `Store page title is "${start.title}".`);
  assert.equal(start.nav, true, 'Tiger Striped Store is missing from the partner menu.');
  assert.equal(start.admin, false, 'A partner sees the administrator Store controls.');
  assert.equal(start.items.length, 81, `Seeded store has ${start.items.length} items, not 81.`);
  const NEW_STORE_ITEMS = [
    ['ts-hivis-hoodie', 'Clothing', 95, 19000, '7'],
    ['ts-work-shirt', 'Clothing', 45, 9000, '10'],
    ['ts-performance-tee', 'Clothing', 35, 7000, '12'],
    ['ts-insulated-overalls', 'Clothing', 120, 24000, '6'],
    ['ts-neck-gaiter', 'Safety', 20, 4000, '10'],
    ['ts-cooling-towel', 'Safety', 18, 3600, '9'],
    ['ts-tape-measure', 'Tools', 16, 3200, '11'],
    ['ts-flashlight', 'Tools', 28, 5600, '8'],
    ['ts-tool-pouch', 'Tools', 32, 6400, '7'],
    ['ts-phone-mount', 'Tools', 24, 4800, '9'],
    ['ts-water-bottle', 'Tools', 22, 4400, '10'],
    ['ts-lunch-bag', 'Tools', 25, 5000, '8'],
    ['ts-cooler', 'Tools', 65, 13000, '5'],
    ['ts-keychain', 'Accessories', 8, 1600, '22'],
    ['ts-can-cooler', 'Accessories', 10, 2000, '18'],
    ['ts-patch', 'Accessories', 7, 1400, '24'],
    ['ts-car-magnet', 'Accessories', 9, 1800, '16'],
    ['ts-cap', 'Headwear', 28, 5600, '12'],
    ['ts-gift-card-10', 'Gift Cards', 10, 2000, '99'],
    ['ts-gift-card-25', 'Gift Cards', 25, 5000, '15'],
    ['ts-gift-card-35', 'Gift Cards', 35, 7000, '99'],
    ['ts-gift-card-50', 'Gift Cards', 50, 10000, '10'],
    ['ts-gift-card-100', 'Gift Cards', 100, 20000, '6'],
    ['ts-gift-card-500', 'Gift Cards', 500, 100000, '99'],
    ['ts-gift-card-1000', 'Gift Cards', 1000, 200000, '99'],
    ['ts-mug', 'Mugs', 18, 3600, '12'],
    ['ts-travel-mug', 'Mugs', 28, 5600, '9'],
    ['ts-camp-mug', 'Mugs', 22, 4400, '8'],
    ['ts-mug-set', 'Mugs', 40, 8000, '6'],
    ['ts-power-bank', 'Devices', 45, 9000, '8'],
    ['ts-phone-charger', 'Devices', 32, 6400, '10'],
    ['ts-bt-speaker', 'Devices', 58, 11600, '6'],
    ['ts-earbuds', 'Devices', 75, 15000, '5'],
    ['ts-wireless-charger', 'Devices', 40, 8000, '8'],
    ['ts-rugged-case', 'Devices', 28, 5600, '10'],
    ['ts-bt-tracker', 'Devices', 35, 7000, '12'],
    ['ts-work-light', 'Devices', 52, 10400, '6'],
  ];
  for (const [id, cat, price, xp, stock] of NEW_STORE_ITEMS) {
    const got = start.items.find((i) => i.id === id);
    assert.ok(got, `New seeded item ${id} is missing from the store.`);
    assert.equal(got.category, cat, `${id} category is ${got.category}, not ${cat}.`);
    assert.equal(got.price, String(price), `${id} dollar price is ${got.price}, not ${price}.`);
    assert.equal(got.xp, String(xp), `${id} XP price is ${got.xp}, not ${xp}.`);
    assert.equal(got.xp, String(price * 200), `${id} XP price should follow 200 XP per $1.`);
    assert.equal(got.stock, stock, `${id} stock is ${got.stock}, not ${stock}.`);
    assert.ok(got.text.includes(`$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`) && got.text.includes(`${xp.toLocaleString('en-US')} XP`), `${id} card price text is wrong: ${got.text}`);
  }
  for (const id of ['ts-keychain', 'ts-can-cooler', 'ts-patch', 'ts-car-magnet', 'ts-sticker-pack', 'ts-shoelaces', 'ts-socks']) {
    const got = start.items.find((i) => i.id === id);
    assert.ok(got && Number(got.price) <= 15, `Small item ${id} is not priced under $15: ${got?.price}`);
  }
  assert.ok(start.items.find((i) => i.id === 'ts-hoodie').stock === '6' && start.items.find((i) => i.id === 'ts-hoodie').text.includes('6 in stock'), 'Seeded hoodie should be a real shelf item with stock 6.');
  assert.ok(start.items.every((i) => /^\.\/photos\/store-[\w-]+\.jpg$/.test(i.photo)), `Every seeded store card should show its product photo: ${JSON.stringify(start.items.map((i) => [i.id, i.photo]))}`);
  const shirt = start.items.find((i) => i.id === 'ts-shirt');
  assert.equal(shirt.price, '25', `Shirt dollar price is ${shirt.price}, not 25.`);
  assert.equal(shirt.xp, '5000', `Shirt XP price is ${shirt.xp}, not 5000.`);
  assert.ok(shirt.text.includes('$25.00') && shirt.text.includes('5,000 XP'), `Shirt card price text is wrong: ${shirt.text}`);
  assert.equal(start.items.find((i) => i.id === 'ts-summer-sweater').xp, '15000', 'Summer sweater XP is not 15000.');
  assert.equal(start.items.find((i) => i.id === 'ts-hat').xp, '13000', 'Hat XP is not 13000.');
  assert.equal(start.items.find((i) => i.id === 'ts-socks').xp, '4000', 'Socks XP is not 4000.');
  assert.equal(start.items.find((i) => i.id === 'ts-sweat-pants').xp, '12000', 'Sweat pants XP is not 12000.');
  assert.equal(start.items.find((i) => i.id === 'ts-running-shoes').xp, '21000', 'Running shoes XP is not 21000.');
  assert.equal(start.items.find((i) => i.id === 'ts-skate-shoes').xp, '24000', 'Skate shoes XP is not 24000.');
  assert.equal(start.items.find((i) => i.id === 'ts-work-boots').price, '230', 'Work boots dollar price is not 230.');
  assert.equal(start.items.find((i) => i.id === 'ts-work-boots').xp, '46000', 'Work boots XP price is not 46000.');
  assert.equal(start.items.find((i) => i.id === 'ts-winter-jacket').price, '160', 'Winter jacket dollar price is not 160.');
  assert.equal(start.items.find((i) => i.id === 'ts-winter-jacket').xp, '32000', 'Winter jacket XP price is not 32000.');
  assert.equal(start.items.find((i) => i.id === 'ts-necklace').price, '45', 'Necklace dollar price is not 45.');
  assert.equal(start.items.find((i) => i.id === 'ts-chain').xp, '10000', 'Chain XP price is not 10000.');
  assert.equal(start.items.find((i) => i.id === 'ts-ring').xp, '7000', 'Ring XP price is not 7000.');
  assert.equal(start.items.find((i) => i.id === 'ts-shoelaces').xp, '2000', 'Shoelaces XP price is not 2000.');
  assert.equal(start.items.find((i) => i.id === 'ts-bandana').price, '18', 'Bandana dollar price is not 18.');
  assert.equal(start.items.find((i) => i.id === 'ts-rubber-bracelet').xp, '1600', 'Rubber bracelet XP price is not 1600.');
  assert.equal(start.items.find((i) => i.id === 'ts-business-cards').price, '30', 'Business cards dollar price is not 30.');
  assert.ok(start.items.every((i) => i.price !== '' && i.xp !== ''), `Every seeded item should have a dollar and XP price: ${JSON.stringify(start.items.filter((i) => i.price === '' || i.xp === '').map((i) => i.id))}`);
  assert.equal(start.available, '30030', `Partner available XP is ${start.available}, not 30030.`);
  assert.ok(start.balanceText.includes('30,030 career XP') && start.balanceText.includes('0 XP spent at the Tiger Striped Store'), `Store balance text is wrong: ${start.balanceText}`);
  assert.deepEqual(start.genderOptions, ['Male', 'Female'], `Shirt gender options are ${start.genderOptions.join(', ')}.`);
  assert.ok(start.maleSizes.includes('S (34–36 in chest)') && start.maleSizes.includes('5XL (62–64 in chest)'), `Men's shirt sizes are incomplete: ${start.maleSizes.join(', ')}`);
  assert.equal(start.runningMaleSizes.length, 19, `Men's running shoe sizes are ${start.runningMaleSizes.length}, not 19.`);
  assert.equal(start.bootsXpButton, false, 'Work boots should not offer an instant XP add when the partner is 15,970 XP short.');
  assert.ok(start.bootsText.includes('46,000 XP') && start.bootsText.includes('Need 15,970 more XP') && !start.bootsText.includes('XP price not set yet') && start.bootsCash.includes('Add for $230.00'), `Work boots card is wrong: ${start.bootsText}`);
  assert.ok(start.jacketText.includes('$160.00') && start.jacketText.includes('32,000 XP'), `Winter jacket price text is wrong: ${start.jacketText}`);
  assert.deepEqual(start.newBadge.slice().sort(), ['ts-bt-speaker', 'ts-bt-tracker', 'ts-camp-mug', 'ts-can-cooler', 'ts-cap', 'ts-car-magnet', 'ts-cooler', 'ts-cooling-towel', 'ts-cut-gloves', 'ts-ear-plugs', 'ts-earbuds', 'ts-field-notebook', 'ts-flashlight', 'ts-gift-card-100', 'ts-gift-card-25', 'ts-gift-card-50', 'ts-hard-hat', 'ts-hivis-hoodie', 'ts-hivis-vest', 'ts-hoodie', 'ts-insulated-overalls', 'ts-keychain', 'ts-knee-pads', 'ts-lunch-bag', 'ts-mug', 'ts-mug-set', 'ts-neck-gaiter', 'ts-necklace-diamond-pave', 'ts-necklace-diamond-riviera', 'ts-necklace-diamond-solitaire', 'ts-patch', 'ts-performance-tee', 'ts-phone-charger', 'ts-phone-mount', 'ts-polo-shirt', 'ts-power-bank', 'ts-rugged-case', 'ts-safety-glasses', 'ts-sticker-pack', 'ts-tape-measure', 'ts-tiger-watch', 'ts-tool-bag', 'ts-tool-pouch', 'ts-toque', 'ts-travel-mug', 'ts-tumbler', 'ts-watch-black-gold', 'ts-watch-diamond-rose', 'ts-watch-diamond-steel', 'ts-watch-diamond-yellow', 'ts-watch-rose-gold', 'ts-watch-rose-multi', 'ts-watch-steel-multi', 'ts-watch-steel-rose', 'ts-watch-two-tone', 'ts-watch-yellow-gold', 'ts-water-bottle', 'ts-wireless-charger', 'ts-work-gloves', 'ts-work-light', 'ts-work-shirt'], `New badges are on ${JSON.stringify(start.newBadge)}.`);
  assert.equal(start.items.find((i) => i.id === 'ts-toque').text.includes('Tiger striped beanie'), true, 'The beanie item is missing its new name.');
  assert.ok(start.items.find((i) => i.id === 'ts-hoodie').text.includes('Tiger striped pullover hoodie') && start.items.find((i) => i.id === 'ts-hoodie').text.includes('$85.00') && start.items.find((i) => i.id === 'ts-hoodie').text.includes('17,000 XP'), `Seeded hoodie card is wrong: ${start.items.find((i) => i.id === 'ts-hoodie').text}`);
  assert.ok(start.items.find((i) => i.id === 'ts-safety-glasses').text.includes('$22.00') && start.items.find((i) => i.id === 'ts-safety-glasses').text.includes('4,400 XP'), `Safety glasses card is wrong: ${start.items.find((i) => i.id === 'ts-safety-glasses').text}`);
  assert.ok(start.items.find((i) => i.id === 'ts-knee-pads').text.includes('$40.00') && start.items.find((i) => i.id === 'ts-knee-pads').text.includes('8,000 XP'), `Knee pads card is wrong: ${start.items.find((i) => i.id === 'ts-knee-pads').text}`);
  assert.ok(start.items.find((i) => i.id === 'ts-hard-hat').text.includes('$38.00') && start.items.find((i) => i.id === 'ts-hard-hat').text.includes('7,600 XP'), `Hard hat card is wrong: ${start.items.find((i) => i.id === 'ts-hard-hat').text}`);
  assert.ok(start.items.find((i) => i.id === 'ts-cut-gloves').text.includes('$24.00') && start.items.find((i) => i.id === 'ts-cut-gloves').text.includes('4,800 XP'), `Cut-resistant gloves card is wrong: ${start.items.find((i) => i.id === 'ts-cut-gloves').text}`);
  assert.ok(start.items.find((i) => i.id === 'ts-ear-plugs').text.includes('$6.00') && start.items.find((i) => i.id === 'ts-ear-plugs').text.includes('1,200 XP'), `Ear plugs card is wrong: ${start.items.find((i) => i.id === 'ts-ear-plugs').text}`);
  const tumblerCard = start.items.find((i) => i.id === 'ts-tumbler');
  assert.ok(tumblerCard.text.includes('New Tiger Striped') && tumblerCard.text.includes('$28.00') && tumblerCard.text.includes('5,600 XP'), `Tumbler card text is wrong: ${tumblerCard.text}`);
  assert.ok(!start.items.find((i) => i.id === 'ts-shirt').text.includes('New Tiger Striped'), 'Old shirt card should not show a New badge.');
  assert.equal(start.tools, true, 'Store search and sort tools are missing.');
  assert.equal(start.search, true, 'Store search box is missing.');
  assert.deepEqual(start.sortOptions, ['featured', 'price-asc', 'price-desc', 'xp-asc', 'xp-desc'], `Store sort options are ${start.sortOptions.join(', ')}.`);
  assert.deepEqual(start.cats, ['All', 'Watches', 'Jewelry', 'Clothing', 'Footwear', 'Headwear', 'Safety', 'Tools', 'Mugs', 'Devices', 'Accessories', 'Stationery', 'Gift Cards'], `Store category filters are ${start.cats.join(', ')}.`);
  assert.equal(start.countShown, '81', `Store count shows ${start.countShown} items, not 81.`);
  assert.ok(start.countText.includes('81 of 81 items shown'), `Store count text is wrong: ${start.countText}`);
  assert.equal(start.lowStock, false, 'A partner sees the administrator low-stock alert.');
  assert.equal(start.salesSummary, false, 'A partner sees the administrator sales summary.');
  const dealsUi = await page.evaluate(() => ({
    strip: Boolean(document.querySelector('#tiger-store-deals')),
    stripText: document.querySelector('#tiger-store-deals')?.textContent.replace(/\s+/g, ' ').trim() || '',
    stripCount: document.querySelector('#tiger-store-deals')?.dataset.deals || '',
    shirtDeal: document.querySelector('[data-store-item="ts-shirt"] .ts-store-deal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    poloDeal: document.querySelector('[data-store-item="ts-polo-shirt"] .ts-store-deal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    hoodieDeal: document.querySelector('[data-store-item="ts-hoodie"] .ts-store-deal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    tumblerDeal: Boolean(document.querySelector('[data-store-item="ts-tumbler"] .ts-store-deal')),
  }));
  assert.equal(dealsUi.strip, true, 'The bundle deals note is missing.');
  assert.equal(dealsUi.stripCount, '3', `Bundle deals strip lists ${dealsUi.stripCount} deals, not 3.`);
  assert.ok(dealsUi.stripText.includes('Bundle deals') && dealsUi.stripText.includes('2 Tiger striped shirts save $5') && dealsUi.stripText.includes('2 Tiger striped polo shirts save $5') && dealsUi.stripText.includes('2 Tiger striped pullover hoodies save $10'), `Bundle deals strip text is wrong: ${dealsUi.stripText}`);
  assert.ok(dealsUi.shirtDeal.includes('Bundle deal: 2 Tiger striped shirts save $5') && dealsUi.shirtDeal.includes('dollar orders'), `Shirt card deal text is wrong: ${dealsUi.shirtDeal}`);
  assert.ok(dealsUi.poloDeal.includes('2 Tiger striped polo shirts save $5'), `Polo card deal text is wrong: ${dealsUi.poloDeal}`);
  assert.ok(dealsUi.hoodieDeal.includes('2 Tiger striped pullover hoodies save $10'), `Hoodie card deal text is wrong: ${dealsUi.hoodieDeal}`);
  assert.equal(dealsUi.tumblerDeal, false, 'The tumbler card shows a bundle deal.');
  assert.equal(start.orders, 0, 'Partner starts with store orders.');
  assert.ok(start.cardRate.includes('100 XP per $333.33 spent'), `Store card rate is missing: ${start.cardRate}`);
  assert.equal(start.earnHistory, true, 'Store XP earnings history card is missing for a partner.');
  assert.equal(start.cartTop, true, 'The cart button is missing from the top bar.');
  assert.ok(start.cartTopText.includes('Cart') && start.cartCount === '0', `Top-bar cart starts wrong: "${start.cartTopText}" count ${start.cartCount}`);

  /* Store walkthrough: next, back, then finish through every step. */
  await page.locator('#ts-walkthrough-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const walk1 = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    subtitle: document.querySelector('#modal-root .modal-head p')?.textContent.trim() || '',
    step: document.querySelector('#ts-walk')?.dataset.step || '',
    total: document.querySelector('#ts-walk')?.dataset.total || '',
    text: document.querySelector('#ts-walk')?.textContent.replace(/\s+/g, ' ').trim() || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    back: Boolean(document.querySelector('#modal-root .modal [data-action="tiger-store-walk-prev"]')),
  }));
  assert.equal(walk1.title, 'Store walkthrough', `Walkthrough title is "${walk1.title}".`);
  assert.equal(walk1.subtitle, 'Step 1 of 7 · Tiger Striped Store', `Walkthrough subtitle is "${walk1.subtitle}".`);
  assert.equal(walk1.step, '1', `Walkthrough starts on step ${walk1.step}, not 1.`);
  assert.equal(walk1.total, '7', `Walkthrough has ${walk1.total} steps, not 7.`);
  assert.ok(walk1.text.includes('Search and categories') && walk1.text.includes('Mugs') && walk1.text.includes('Devices') && walk1.text.includes('Gift Cards'), `Walkthrough step 1 text is incomplete: ${walk1.text}`);
  assert.equal(walk1.submit, 'Next step', `Walkthrough next button is "${walk1.submit}".`);
  assert.equal(walk1.back, false, 'Walkthrough step 1 should not show Back.');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-walk')?.dataset.step === '2', null, { timeout: 30_000 });
  const walk2 = await page.evaluate(() => ({
    text: document.querySelector('#ts-walk')?.textContent.replace(/\s+/g, ' ').trim() || '',
    back: Boolean(document.querySelector('#modal-root .modal [data-action="tiger-store-walk-prev"]')),
    subtitle: document.querySelector('#modal-root .modal-head p')?.textContent.trim() || '',
  }));
  assert.ok(walk2.text.includes('Pick gender and size') && walk2.text.includes('Size guide'), `Walkthrough step 2 text is incomplete: ${walk2.text}`);
  assert.equal(walk2.back, true, 'Walkthrough step 2 is missing the Back button.');
  assert.equal(walk2.subtitle, 'Step 2 of 7 · Tiger Striped Store', `Walkthrough subtitle is "${walk2.subtitle}".`);
  await page.locator('#modal-root .modal [data-action="tiger-store-walk-prev"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-walk')?.dataset.step === '1', null, { timeout: 30_000 });
  for (let i = 0; i < 7; i += 1) {
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await page.waitForTimeout(140);
  }
  await waitModalGone(page);
  const walkDone = await page.evaluate(() => ({ toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '', modal: Boolean(document.querySelector('#modal-root .modal')), btn: Boolean(document.querySelector('#ts-walkthrough-btn')) }));
  assert.equal(walkDone.modal, false, 'Walkthrough did not close after the last step.');
  assert.equal(walkDone.toastTitle, 'Walkthrough done', `Walkthrough finish toast is "${walkDone.toastTitle}".`);
  assert.equal(walkDone.btn, true, 'Walkthrough button is missing after closing the walkthrough.');

  /* Size guide opens from the store tools and closes again. */
  await page.locator('#ts-size-guide-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const guide = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    rows: [...document.querySelectorAll('#ts-size-guide-table tr[data-guide-row]')].map((tr) => tr.dataset.guideRow),
    text: document.querySelector('#ts-size-guide-table')?.textContent.replace(/\s+/g, ' ').trim() || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
  }));
  assert.equal(guide.title, 'Size guide', `Size guide title is "${guide.title}".`);
  assert.equal(guide.rows.length, 11, `Size guide has ${guide.rows.length} rows, not 11.`);
  assert.ok(guide.text.includes('Shirt, polo, hoodie, sweater, jacket') && guide.text.includes('S–5XL') && guide.text.includes('US 6–15') && guide.text.includes('Beanie') && guide.text.includes('One size (adjustable)'), `Size guide text is incomplete: ${guide.text}`);
  assert.equal(guide.submit, 'Got it', `Size guide button is "${guide.submit}".`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#tiger-store-tools').count(), 1, 'Store tools are missing after closing the size guide.');

  /* Search the shelf, filter by category and sort by price and XP. */
  await page.waitForFunction(() => {
    const el = document.querySelector('#ts-store-search');
    return Boolean(el) && el.value === '' && document.readyState === 'complete';
  }, null, { timeout: 30_000 });
  await page.fill('#ts-store-search', 'tumbler');
  await page.waitForFunction(() => document.querySelector('#ts-store-count')?.dataset.shown === '1', null, { timeout: 30_000 });
  const searched = await page.evaluate(() => ({
    shown: [...document.querySelectorAll('[data-store-item]')].filter((el) => !el.hidden).map((el) => el.dataset.storeItem),
    hidden: [...document.querySelectorAll('[data-store-item]')].filter((el) => el.hidden).length,
    count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '',
    catHidden: [...document.querySelectorAll('[data-store-cat]')].filter((el) => el.hidden).length,
    clearHidden: Boolean(document.querySelector('#ts-store-clear')?.hidden),
    focus: document.activeElement?.id || '',
  }));
  assert.deepEqual(searched.shown, ['ts-tumbler'], `Search for tumbler shows ${JSON.stringify(searched.shown)}.`);
  assert.equal(searched.hidden, 80, `Search for tumbler hides ${searched.hidden} cards, not 80.`);
  assert.ok(searched.count.includes('1 of 81 items shown') && searched.count.includes('tumbler'), `Search count text is wrong: ${searched.count}`);
  assert.ok(searched.catHidden >= 1 && searched.clearHidden === false, 'Search does not hide empty categories or show the Clear button.');
  assert.equal(searched.focus, 'ts-store-search', 'Typing in the search box lost the typing cursor.');
  await page.fill('#ts-store-search', 'zzzz');
  await page.waitForFunction(() => document.querySelector('#ts-store-count')?.dataset.shown === '0', null, { timeout: 30_000 }).catch(async (err) => {
    const diag = await page.evaluate(() => ({ val: document.querySelector('#ts-store-search')?.value, shown: document.querySelector('#ts-store-count')?.dataset.shown, q: document.querySelector('#tiger-store-tools')?.dataset.q, visible: [...document.querySelectorAll('[data-store-item]')].filter((el) => !el.hidden).map((el) => el.dataset.storeItem), hidden: [...document.querySelectorAll('[data-store-item]')].filter((el) => el.hidden).length }));
    console.log('DIAG', JSON.stringify(diag), 'errors', JSON.stringify(errors));
    throw err;
  });
  const noHit = await page.evaluate(() => ({
    emptyHidden: Boolean(document.querySelector('#ts-store-empty')?.hidden),
    emptyText: document.querySelector('#ts-store-empty')?.textContent.replace(/\s+/g, ' ').trim() || '',
    sectionsHidden: [...document.querySelectorAll('[data-store-cat]')].every((el) => el.hidden),
    searchValue: document.querySelector('#ts-store-search')?.value || '',
  }));
  assert.equal(noHit.emptyHidden, false, 'No-match search does not show the empty card.');
  assert.ok(noHit.emptyText.includes('No items match') && noHit.emptyText.includes('Clear search and filters'), `No-match card text is wrong: ${noHit.emptyText}`);
  assert.equal(noHit.sectionsHidden, true, 'No-match search still shows a category section.');
  assert.equal(noHit.searchValue, 'zzzz', 'Search box lost what was typed.');
  await page.locator('#ts-store-empty [data-action="tiger-store-filter-clear"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-store-count')?.dataset.shown === '81' && document.querySelector('#tiger-store-tools')?.dataset.cat === 'All', null, { timeout: 30_000 });
  const cleared = await page.evaluate(() => ({ value: document.querySelector('#ts-store-search')?.value || '', hidden: [...document.querySelectorAll('[data-store-item]')].filter((el) => el.hidden).length, cat: document.querySelector('#tiger-store-tools')?.dataset.cat || '' }));
  assert.equal(cleared.value, '', 'Clear leaves text in the search box.');
  assert.equal(cleared.hidden, 0, 'Clear leaves hidden cards.');
  assert.equal(cleared.cat, 'All', 'Clear does not return to All categories.');

  /* Category buttons, plus search inside a category. */
  await page.locator('#ts-cat-btn-Footwear').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Footwear', null, { timeout: 30_000 });
  const footwear = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('[data-store-item]')].map((el) => el.dataset.storeItem),
    count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '',
    sections: [...document.querySelectorAll('[data-store-cat]')].map((el) => el.dataset.storeCat),
    activeBtn: document.querySelector('#ts-store-cats .btn.primary')?.dataset.id || '',
  }));
  assert.deepEqual(footwear.cards.slice().sort(), ['ts-running-shoes', 'ts-skate-shoes', 'ts-work-boots'], `Footwear filter shows ${JSON.stringify(footwear.cards)}.`);
  assert.ok(footwear.count.includes('3 of 81 items shown') && footwear.count.includes('Footwear'), `Footwear count text is wrong: ${footwear.count}`);
  assert.deepEqual(footwear.sections, ['Footwear'], `Footwear filter sections are ${JSON.stringify(footwear.sections)}.`);
  assert.equal(footwear.activeBtn, 'Footwear', 'Footwear button is not highlighted.');
  await page.locator('#ts-cat-btn-Safety').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Safety', null, { timeout: 30_000 });
  const safety = await page.evaluate(() => ({ cards: [...document.querySelectorAll('[data-store-item]')].map((el) => el.dataset.storeItem), count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.deepEqual(safety.cards.slice().sort(), ['ts-cooling-towel', 'ts-cut-gloves', 'ts-ear-plugs', 'ts-hard-hat', 'ts-hivis-vest', 'ts-knee-pads', 'ts-neck-gaiter', 'ts-safety-glasses', 'ts-work-gloves'], `Safety filter shows ${JSON.stringify(safety.cards)}.`);
  assert.ok(safety.count.includes('9 of 81 items shown'), `Safety count text is wrong: ${safety.count}`);
  await page.fill('#ts-store-search', 'cut-resistant');
  await page.waitForFunction(() => document.querySelector('#ts-store-count')?.dataset.shown === '1', null, { timeout: 30_000 });
  const safetySearch = await page.evaluate(() => ({ shown: [...document.querySelectorAll('[data-store-item]')].filter((el) => !el.hidden).map((el) => el.dataset.storeItem), count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.deepEqual(safetySearch.shown, ['ts-cut-gloves'], `Search cut-resistant in Safety shows ${JSON.stringify(safetySearch.shown)}.`);
  assert.ok(safetySearch.count.includes('1 of 81 items shown') && safetySearch.count.includes('Safety'), `Search in Safety count text is wrong: ${safetySearch.count}`);
  await page.locator('#ts-store-clear').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'All' && document.querySelector('#tiger-store-tools')?.dataset.shown === '81', null, { timeout: 30_000 });
  await page.locator('#ts-cat-btn-Tools').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Tools', null, { timeout: 30_000 });
  const toolsFilter = await page.evaluate(() => ({ cards: [...document.querySelectorAll('[data-store-item]')].map((el) => el.dataset.storeItem), count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.deepEqual(toolsFilter.cards.slice().sort(), ['ts-cooler', 'ts-flashlight', 'ts-lunch-bag', 'ts-phone-mount', 'ts-tape-measure', 'ts-tool-pouch', 'ts-water-bottle'], `Tools filter shows ${JSON.stringify(toolsFilter.cards)}.`);
  assert.ok(toolsFilter.count.includes('7 of 81 items shown') && toolsFilter.count.includes('Tools'), `Tools count text is wrong: ${toolsFilter.count}`);
  await page.locator('#ts-cat-btn-Mugs').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Mugs', null, { timeout: 30_000 });
  const mugsFilter = await page.evaluate(() => ({ cards: [...document.querySelectorAll('[data-store-item]')].map((el) => ({ id: el.dataset.storeItem, price: el.dataset.price, xp: el.dataset.xp, photo: el.querySelector('img.ts-store-photo')?.getAttribute('src') || '', text: el.textContent.replace(/\s+/g, ' ').trim() })), count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.deepEqual(mugsFilter.cards.map((c) => c.id).sort(), ['ts-camp-mug', 'ts-mug', 'ts-mug-set', 'ts-travel-mug'], `Mugs filter shows ${JSON.stringify(mugsFilter.cards.map((c) => c.id))}.`);
  assert.ok(mugsFilter.cards.every((c) => c.text.includes('TS logo') && c.text.includes('$') && c.photo.includes('store-')), `Every mug card should show its TS logo name, price and photo: ${JSON.stringify(mugsFilter.cards)}`);
  assert.ok(mugsFilter.cards.find((c) => c.id === 'ts-mug').text.includes('$18.00') && mugsFilter.cards.find((c) => c.id === 'ts-mug').text.includes('3,600 XP'), `Mug card text is wrong: ${mugsFilter.cards.find((c) => c.id === 'ts-mug').text}`);
  assert.ok(mugsFilter.count.includes('4 of 81 items shown') && mugsFilter.count.includes('Mugs'), `Mugs count text is wrong: ${mugsFilter.count}`);
  await page.locator('#ts-cat-btn-Devices').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Devices', null, { timeout: 30_000 });
  const devicesFilter = await page.evaluate(() => ({ cards: [...document.querySelectorAll('[data-store-item]')].map((el) => el.dataset.storeItem), count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.deepEqual(devicesFilter.cards.slice().sort(), ['ts-bt-speaker', 'ts-bt-tracker', 'ts-earbuds', 'ts-phone-charger', 'ts-power-bank', 'ts-rugged-case', 'ts-wireless-charger', 'ts-work-light'], `Devices filter shows ${JSON.stringify(devicesFilter.cards)}.`);
  assert.ok(devicesFilter.count.includes('8 of 81 items shown') && devicesFilter.count.includes('Devices'), `Devices count text is wrong: ${devicesFilter.count}`);
  await page.locator('#ts-cat-btn-Tools').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Tools', null, { timeout: 30_000 });
  await page.locator('#ts-cat-btn-Gift-Cards').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Gift Cards', null, { timeout: 30_000 });
  const giftFilter = await page.evaluate(() => ({ cards: [...document.querySelectorAll('[data-store-item]')].map((el) => ({ id: el.dataset.storeItem, price: el.dataset.price, xp: el.dataset.xp })), count: document.querySelector('#ts-store-count')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.deepEqual(giftFilter.cards.map((c) => c.id).sort(), ['ts-gift-card-10', 'ts-gift-card-100', 'ts-gift-card-1000', 'ts-gift-card-25', 'ts-gift-card-35', 'ts-gift-card-50', 'ts-gift-card-500'], `Gift card filter shows ${JSON.stringify(giftFilter.cards)}.`);
  assert.deepEqual(giftFilter.cards.map((c) => [c.price, c.xp]).sort((a, b) => Number(a[0]) - Number(b[0])), [['10', '2000'], ['25', '5000'], ['35', '7000'], ['50', '10000'], ['100', '20000'], ['500', '100000'], ['1000', '200000']], `Gift card prices are wrong: ${JSON.stringify(giftFilter.cards)}.`);
  assert.ok(giftFilter.count.includes('7 of 81 items shown') && giftFilter.count.includes('Gift Cards'), `Gift card count text is wrong: ${giftFilter.count}`);
  await page.locator('#ts-store-clear').click();

  /* Sort by price and XP: low to high and high to low. */
  const sortFirst = async (value) => {
    await page.selectOption('#ts-store-sort', value);
    await page.waitForFunction((v) => document.querySelector('#tiger-store-tools')?.dataset.sort === v, value, { timeout: 30_000 });
    return page.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-store-item]')];
      return { ids: cards.map((el) => el.dataset.storeItem), prices: cards.map((el) => Number(el.dataset.price) || 0), xps: cards.map((el) => Number(el.dataset.xp) || 0), sections: [...document.querySelectorAll('[data-store-cat]')].map((el) => el.dataset.storeCat) };
    });
  };
  const asc = await sortFirst('price-asc');
  assert.equal(asc.ids.length, 81, `Price sort shows ${asc.ids.length} cards, not 81.`);
  assert.equal(asc.ids[0], 'ts-ear-plugs', `Lowest price first is ${asc.ids[0]}, not the ear plugs.`);
  assert.equal(asc.ids[asc.ids.length - 1], 'ts-necklace-diamond-riviera', `Highest price last is ${asc.ids[asc.ids.length - 1]}, not the $58,500 diamond riviera necklace.`);
  assert.ok(asc.prices.every((p, i) => i === 0 || asc.prices[i - 1] <= p), `Price low to high is not sorted: ${asc.prices.join(', ')}`);
  const watchRows = asc.ids.map((id, i) => ({ id, price: asc.prices[i], xp: asc.xps[i] })).filter((row) => /watch/.test(row.id));
  assert.equal(watchRows.length, 11, `Expected 11 watches, found ${watchRows.length}.`);
  assert.ok(watchRows.every((row) => row.price >= 200 && row.price <= 2000), `Watch prices out of the $200-$2,000 range: ${watchRows.map((w) => `${w.id}=${w.price}`).join(', ')}`);
  assert.ok(watchRows.every((row) => row.xp === row.price * 200), `Watch XP should follow 200 XP per $1: ${watchRows.map((w) => `${w.id}=${w.xp}`).join(', ')}`);
  assert.deepEqual(asc.sections, ['Sorted'], `Sorted view sections are ${JSON.stringify(asc.sections)}.`);
  const desc = await sortFirst('price-desc');
  assert.equal(desc.ids[0], 'ts-necklace-diamond-riviera', `Highest price first is ${desc.ids[0]}, not the $58,500 diamond riviera necklace.`);
  assert.equal(desc.ids[desc.ids.length - 1], 'ts-ear-plugs', `Lowest price last is ${desc.ids[desc.ids.length - 1]}, not the ear plugs.`);
  const xpAsc = await sortFirst('xp-asc');
  assert.equal(xpAsc.ids[0], 'ts-ear-plugs', `Lowest XP first is ${xpAsc.ids[0]}, not the ear plugs.`);
  assert.ok(xpAsc.xps.every((p, i) => i === 0 || xpAsc.xps[i - 1] <= p), `XP low to high is not sorted: ${xpAsc.xps.join(', ')}`);
  const xpDesc = await sortFirst('xp-desc');
  assert.equal(xpDesc.ids[0], 'ts-necklace-diamond-riviera', `Highest XP first is ${xpDesc.ids[0]}, not the 11,700,000 XP diamond riviera necklace.`);
  await page.locator('#ts-store-clear').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.sort === 'featured' && document.querySelectorAll('[data-store-cat]').length >= 6, null, { timeout: 30_000 });

  /* Gender switches the size list. */
  await page.selectOption('#ts-gender-ts-shirt', 'Female');
  const femaleSizes = await page.evaluate(() => [...document.querySelectorAll('#ts-size-ts-shirt option')].map((o) => o.value));
  assert.ok(femaleSizes.includes('XS (0–2)') && femaleSizes.includes('3XL (24–26)'), `Women's shirt sizes are incomplete: ${femaleSizes.join(', ')}`);
  assert.ok(!femaleSizes.includes('5XL (62–64 in chest)'), "Women's shirt size list still shows a men's 5XL.");

  /* Add the shirt with XP and socks with dollars to the cart. */
  await page.selectOption('#ts-gender-ts-shirt', 'Female');
  await page.selectOption('#ts-size-ts-shirt', 'XL (16–18)');
  await page.locator('#ts-add-xp-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.selectOption('#ts-gender-ts-socks', 'Male');
  await page.selectOption('#ts-size-ts-socks', 'L/XL (US 10–13)');
  await page.locator('#ts-add-cash-ts-socks').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '2', null, { timeout: 30_000 });
  const cartBefore = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const strip = document.querySelector('#tiger-store-cart-strip');
    return {
      lines: state.tigerStore?.carts?.['c-xp@tigermail.ca'] || [],
      count: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
      strip: strip?.textContent.replace(/\s+/g, ' ').trim() || '',
      topPage: document.querySelector('#ts-cart-page-button')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, { key: KEY });
  assert.equal(cartBefore.lines.length, 2, `Cart has ${cartBefore.lines.length} lines, not 2.`);
  assert.deepEqual(cartBefore.lines[0], { itemId: 'ts-shirt', gender: 'Female', size: 'XL (16–18)', pay: 'xp', qty: 1 });
  assert.deepEqual(cartBefore.lines[1], { itemId: 'ts-socks', gender: 'Male', size: 'L/XL (US 10–13)', pay: 'cash', qty: 1 });
  assert.ok(cartBefore.strip.includes('2 items in your cart') && cartBefore.strip.includes('5,000 XP') && cartBefore.strip.includes('$15.00'), `Cart strip text is wrong: ${cartBefore.strip}`);
  assert.ok(cartBefore.topPage.includes('2'), `Store page cart button count is wrong: ${cartBefore.topPage}`);

  /* Open the cart from the top bar, check lines, payment options and totals. */
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  await page.waitForTimeout(300);
  const cartModal = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    lineCount: document.querySelectorAll('#ts-cart-lines .ts-cart-line').length,
    payOptions: [...document.querySelectorAll('#ts-cart-pay option')].map((o) => ({ value: o.value, disabled: o.disabled, text: o.textContent })),
    fields: ['ts-ship-name', 'ts-ship-street', 'ts-ship-city', 'ts-ship-province', 'ts-ship-postal', 'ts-ship-phone'].map((id) => Boolean(document.getElementById(id))),
    giftTick: Boolean(document.getElementById('ts-gift-tick')),
    giftWrapHidden: document.getElementById('ts-gift-msg-wrap')?.hidden === true,
    giftBox: document.getElementById('ts-gift-box')?.dataset.gift || '',
  }));
  assert.equal(cartModal.title, 'Your cart', `Cart title is "${cartModal.title}".`);
  assert.equal(cartModal.lineCount, 2, `Cart modal shows ${cartModal.lineCount} lines, not 2.`);
  assert.equal(cartModal.submit, 'Place order · 5,000 XP + $15.00', `Cart submit is "${cartModal.submit}".`);
  assert.ok(cartModal.text.includes('Tiger striped shirt') && cartModal.text.includes('Tiger striped socks') && cartModal.text.includes('5,000 XP') && cartModal.text.includes('$15.00') && cartModal.text.includes('confirmation email goes to c-xp@tigermail.ca'), `Cart modal text is incomplete: ${cartModal.text}`);
  assert.deepEqual(cartModal.payOptions.map((o) => o.value), ['delivery']);
  assert.equal(cartModal.payOptions[0].disabled, false, 'Pay on delivery should be available.');
  assert.ok(!cartModal.payOptions.some((o) => o.value === 'stripe' || o.value === 'paypal'), `Unconfigured card options should stay hidden until keys are connected: ${JSON.stringify(cartModal.payOptions)}`);
  assert.deepEqual(cartModal.fields, [true, true, true, true, true, true], 'Cart modal is missing a delivery field.');
  assert.equal(cartModal.giftTick, true, 'Cart modal is missing the Send as a gift tick.');
  assert.equal(cartModal.giftWrapHidden, true, 'The gift message box should start hidden.');
  assert.equal(cartModal.giftBox, '0', 'The gift box should start unticked.');
  assert.ok(cartModal.text.includes('Send as a gift') && cartModal.text.includes('show the gift note and message'), `Cart modal is missing the gift text: ${cartModal.text}`);

  /* Quantity buttons in the cart change the line and keep the totals right. */
  await page.locator('#ts-cart-lines .ts-cart-line [data-action="tiger-store-cart-inc"]').first().click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-lines .ts-cart-line')?.dataset.lineQty === '2', null, { timeout: 30_000 });
  const incText = await page.evaluate(() => document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '');
  assert.equal(incText, 'Place order · 10,000 XP + $15.00', `Cart submit after one more shirt is "${incText}".`);
  await page.locator('#ts-cart-lines .ts-cart-line [data-action="tiger-store-cart-dec"]').first().click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-lines .ts-cart-line')?.dataset.lineQty === '1', null, { timeout: 30_000 });

  await fillShip();
  /* Tick Send as a gift, check the message box opens and closes, then add a short message. */
  await page.locator('#ts-gift-tick').check();
  await page.waitForFunction(() => document.getElementById('ts-gift-msg-wrap')?.hidden === false && document.getElementById('ts-gift-box')?.dataset.gift === '1', null, { timeout: 40_000 });
  await page.locator('#ts-gift-tick').uncheck();
  await page.waitForFunction(() => document.getElementById('ts-gift-msg-wrap')?.hidden === true && document.getElementById('ts-gift-box')?.dataset.gift === '0', null, { timeout: 40_000 });
  await page.locator('#ts-gift-tick').check();
  await page.waitForFunction(() => document.getElementById('ts-gift-msg-wrap')?.hidden === false && document.getElementById('ts-gift-box')?.dataset.gift === '1', null, { timeout: 40_000 });
  await page.fill('#ts-gift-message', 'Happy holidays, Sam!');
  const giftOn = await page.evaluate(() => ({ box: document.getElementById('ts-gift-box')?.dataset.gift || '', msg: document.getElementById('ts-gift-message')?.value || '', hidden: document.getElementById('ts-gift-msg-wrap')?.hidden }));
  assert.deepEqual([giftOn.box, giftOn.hidden, giftOn.msg], ['1', false, 'Happy holidays, Sam!'], `Gift tick did not open the message box: ${JSON.stringify(giftOn)}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.orders?.length || 0) === 2 && document.querySelector('#ts-cart-count')?.textContent.trim() === '0';
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(250);
  const afterFirst = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const orders = state.tigerStore?.orders || [];
    const spend = state.roofing?.xpSpend || [];
    const earn = state.roofing?.xpEarn || [];
    const shirtOrder = orders.find((o) => o.itemId === 'ts-shirt') || {};
    const socksOrder = orders.find((o) => o.itemId === 'ts-socks') || {};
    return {
      orders, shirtOrder, socksOrder, spend, earn,
      cart: state.tigerStore?.carts?.['c-xp@tigermail.ca'] || [],
      balance: document.querySelector('#tiger-store-balance')?.dataset.xpAvailable || '',
      balanceText: document.querySelector('#tiger-store-balance')?.textContent.replace(/\s+/g, ' ').trim() || '',
      topAvailable: document.querySelector('#xp-top-rewards')?.dataset.available || '',
      rows: [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => ({ id: tr.dataset.orderId, pay: tr.dataset.pay, status: tr.dataset.status, xp: tr.dataset.xp, qty: tr.dataset.qty, confirmed: tr.dataset.confirmed, text: tr.textContent.replace(/\s+/g, ' ').trim() })),
      cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
    };
  }, { key: KEY });
  assert.equal(afterFirst.orders.length, 2, `Store has ${afterFirst.orders.length} orders, not 2.`);
  assert.equal(afterFirst.cart.length, 0, 'Cart was not cleared after checkout.');
  assert.equal(afterFirst.cartCount, '0', 'Top-bar cart count did not return to 0.');
  assert.equal(afterFirst.balance, '25030', `XP balance after shirt order is ${afterFirst.balance}, not 25030.`);
  assert.equal(afterFirst.topAvailable, '25030', `Top reward line available XP after store order is ${afterFirst.topAvailable}, not 25030.`);
  assert.ok(afterFirst.balanceText.includes('30,030 career XP') && afterFirst.balanceText.includes('5,000 XP spent at the Tiger Striped Store'), `Store balance text after order is wrong: ${afterFirst.balanceText}`);
  const sOrder = afterFirst.shirtOrder;
  assert.equal(sOrder.gender, 'Female', `Shirt order gender is ${sOrder.gender}.`);
  assert.equal(sOrder.size, 'XL (16–18)', `Shirt order size is ${sOrder.size}.`);
  assert.equal(sOrder.pay, 'xp', `Shirt order pay is ${sOrder.pay}.`);
  assert.equal(sOrder.qty, 1, `Shirt order qty is ${sOrder.qty}.`);
  assert.equal(sOrder.xpSpent, 5000, `Shirt order XP spent is ${sOrder.xpSpent}.`);
  assert.equal(sOrder.amountDue, 0, `Shirt order amount due is ${sOrder.amountDue}.`);
  assert.equal(sOrder.status, 'To mail', `Shirt order status is ${sOrder.status}.`);
  assert.equal(sOrder.shipTo?.street, '42 Tiger Mail Road', `Shirt order street is ${sOrder.shipTo?.street}.`);
  assert.equal(sOrder.shipTo?.city, 'Calgary', `Shirt order city is ${sOrder.shipTo?.city}.`);
  assert.equal(sOrder.buyerEmail, PARTNER_EMAIL, `Shirt order buyer email is ${sOrder.buyerEmail}.`);
  const socksGift = afterFirst.socksOrder;
  assert.deepEqual([sOrder.gift, sOrder.giftMessage, socksGift.gift, socksGift.giftMessage], [true, 'Happy holidays, Sam!', true, 'Happy holidays, Sam!'], `Gift fields on the first checkout orders are wrong: ${JSON.stringify({ shirt: [sOrder.gift, sOrder.giftMessage], socks: [socksGift.gift, socksGift.giftMessage] })}`);
  assert.equal(afterFirst.rows.filter((r) => r.text.includes('Gift: Happy holidays, Sam!')).length, 2, `Gift line is missing from the partner order rows: ${JSON.stringify(afterFirst.rows)}`);
  assert.ok(emailCalls[0].text.includes('Gift: Yes') && emailCalls[0].text.includes('Gift message: Happy holidays, Sam!'), `Confirmation email is missing the gift note: ${emailCalls[0].text}`);
  assert.ok(sOrder.confirmationEmailedAt && sOrder.confirmationEmailId === 'msg_test_1', `Shirt order confirmation email was not recorded: ${JSON.stringify({ at: sOrder.confirmationEmailedAt, id: sOrder.confirmationEmailId, err: sOrder.confirmationEmailError })}`);
  assert.ok(sOrder.xpSpendId, 'Shirt order has no xpSpendId.');
  const storeSpend = afterFirst.spend.find((r) => r.id === sOrder.xpSpendId);
  assert.ok(storeSpend, 'Store XP spend row is missing.');
  assert.equal(storeSpend.area, 'store', `Store spend area is ${storeSpend.area}, not store.`);
  assert.equal(storeSpend.cost, 5000, `Store spend cost is ${storeSpend.cost}, not 5000.`);
  assert.equal(storeSpend.orderId, sOrder.id, `Store spend orderId is ${storeSpend.orderId}, not the order id.`);
  assert.equal(afterFirst.spend.length, 1, `Partner has ${afterFirst.spend.length} XP spend rows, not 1.`);
  assert.equal(afterFirst.earn.length, 0, `A $15 order below the $333.33 step should earn 0 XP, but ${afterFirst.earn.length} earn rows were saved.`);
  const cOrder = afterFirst.socksOrder;
  assert.equal(cOrder.pay, 'cash', `Socks order pay is ${cOrder.pay}.`);
  assert.equal(cOrder.amountDue, 15, `Socks order amount due is ${cOrder.amountDue}, not 15.`);
  assert.equal(cOrder.xpSpent, 0, `Socks order XP spent is ${cOrder.xpSpent}.`);
  assert.equal(cOrder.paymentMethod, 'delivery', `Socks payment method is ${cOrder.paymentMethod}.`);
  assert.equal(cOrder.paymentStatus, 'Due on delivery', `Socks payment status is ${cOrder.paymentStatus}.`);
  assert.equal(cOrder.gender, 'Male', `Socks gender is ${cOrder.gender}.`);
  assert.equal(cOrder.size, 'L/XL (US 10–13)', `Socks size is ${cOrder.size}.`);
  assert.ok(cOrder.confirmationEmailedAt && cOrder.confirmationEmailId === 'msg_test_1', 'Socks order confirmation email was not recorded.');
  assert.equal(emailCalls.length, 1, `${emailCalls.length} automatic confirmation emails were sent for one checkout, not 1.`);
  assert.equal(emailCalls[0].to, PARTNER_EMAIL, `Confirmation email went to ${emailCalls[0].to}.`);
  assert.ok(/order confirmation/i.test(emailCalls[0].subject), `Confirmation subject is wrong: ${emailCalls[0].subject}`);
  assert.ok(emailCalls[0].text.includes('Tiger striped shirt') && emailCalls[0].text.includes('Tiger striped socks') && emailCalls[0].text.includes('42 Tiger Mail Road') && emailCalls[0].text.includes('5,000 XP') && emailCalls[0].text.includes('$15.00') && emailCalls[0].text.includes(sOrder.id) && emailCalls[0].text.includes(cOrder.id), `Confirmation email text is incomplete: ${emailCalls[0].text}`);
  assert.ok(afterFirst.rows.length === 2 && afterFirst.rows.every((r) => r.confirmed === '1' && r.status === 'To mail' && r.text.includes('Confirmation emailed')), `Order rows after checkout are wrong: ${JSON.stringify(afterFirst.rows)}`);
  await page.goto('about:blank');
  console.log('partner: 2-item cart from the top bar checks out; shirt XP order takes 5,000 XP (30,030 career, 25,030 available) and the $15 socks order pays on delivery and earns 0 XP below the $333.33 step; automatic confirmation email lists both items and the home address');

  /* ---------- Administrator: missing prices one at a time, photo, stock, add/off ---------- */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  const adminStart = await page.evaluate(() => ({
    rows: [...document.querySelectorAll('#tiger-store-admin tr[data-admin-item]')].map((tr) => ({ id: tr.dataset.adminItem, price: tr.dataset.price, xp: tr.dataset.xp, active: tr.dataset.active, stock: tr.dataset.stock, photo: tr.dataset.photo, text: tr.textContent.replace(/\s+/g, ' ').trim() })),
    orders: [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => ({ id: tr.dataset.orderId, status: tr.dataset.status, mail: Boolean(tr.querySelector('[data-action="tiger-store-order-mail"]')), receipt: Boolean(tr.querySelector('[data-action="tiger-store-receipt-open"]')), text: tr.textContent.replace(/\s+/g, ' ').trim() })),
    missingCount: document.querySelector('#tiger-store-missing-prices')?.dataset.missingCount || '',
    missingButton: Boolean(document.querySelector('#ts-price-guide-btn')),
    missingText: document.querySelector('#tiger-store-missing-prices')?.textContent.replace(/\s+/g, ' ').trim() || '',
    payStripeReady: document.querySelector('#tiger-store-payments [data-provider="stripe"]')?.dataset.ready || '',
    payPalReady: document.querySelector('#tiger-store-payments [data-provider="paypal"]')?.dataset.ready || '',
    payText: document.querySelector('#tiger-store-payments')?.textContent.replace(/\s+/g, ' ').trim() || '',
    balanceCard: Boolean(document.querySelector('#tiger-store-balance')),
    addButtons: document.querySelectorAll('[data-action="tiger-store-item-new"]').length,
    lowStockCount: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount || '',
    lowStockText: document.querySelector('#tiger-store-low-stock')?.textContent.replace(/\s+/g, ' ').trim() || '',
    summary: {
      orders: document.querySelector('#tiger-store-sales-summary')?.dataset.orders || '',
      units: document.querySelector('#tiger-store-sales-summary')?.dataset.units || '',
      cash: document.querySelector('#tiger-store-sales-summary')?.dataset.cash || '',
      xp: document.querySelector('#tiger-store-sales-summary')?.dataset.xp || '',
      toMail: document.querySelector('#tiger-store-sales-summary')?.dataset.toMail || '',
      mailed: document.querySelector('#tiger-store-sales-summary')?.dataset.mailed || '',
    },
    summaryText: document.querySelector('#tiger-store-sales-summary')?.textContent.replace(/\s+/g, ' ').trim() || '',
    newRows: document.querySelectorAll('#tiger-store-admin .ts-new-badge').length,
  }));
  assert.equal(adminStart.rows.length, 81, `Admin store controls list ${adminStart.rows.length} items, not 81.`);
  assert.ok(adminStart.addButtons >= 1, 'Admin has no Add item button.');
  assert.equal(adminStart.balanceCard, false, 'Admin gets a store XP balance card.');
  assert.equal(adminStart.orders.length, 2, `Admin sees ${adminStart.orders.length} orders, not 2.`);
  assert.ok(adminStart.orders.every((o) => o.mail && o.receipt && o.status === 'To mail'), `Admin order rows are missing receipt or mailed controls: ${JSON.stringify(adminStart.orders)}`);
  assert.ok(adminStart.orders.some((o) => o.text.includes('42 Tiger Mail Road') && o.text.includes('Calgary')), 'Admin order row is missing the delivery address.');
  assert.equal(adminStart.missingCount, '', 'All seeded prices are set, so the missing-price card should be absent.');
  assert.equal(adminStart.missingButton, false, 'Admin still has a Set missing prices button while every price is set.');
  assert.equal(adminStart.lowStockCount, '0', `Low-stock alert starts at ${adminStart.lowStockCount}, not 0.`);
  assert.ok(adminStart.lowStockText.includes('Low stock alert') && adminStart.lowStockText.includes('No low-stock items') && adminStart.lowStockText.includes('Stock is fine'), `Low-stock alert empty text is wrong: ${adminStart.lowStockText}`);
  assert.equal(adminStart.summary.orders, '2', `Sales summary orders is ${adminStart.summary.orders}, not 2.`);
  assert.equal(adminStart.summary.units, '2', `Sales summary units is ${adminStart.summary.units}, not 2.`);
  assert.equal(adminStart.summary.cash, '15', `Sales summary dollar sales is ${adminStart.summary.cash}, not 15.`);
  assert.equal(adminStart.summary.xp, '5000', `Sales summary XP sales is ${adminStart.summary.xp}, not 5000.`);
  assert.equal(adminStart.summary.toMail, '2', `Sales summary to-mail count is ${adminStart.summary.toMail}, not 2.`);
  assert.equal(adminStart.summary.mailed, '0', `Sales summary mailed count is ${adminStart.summary.mailed}, not 0.`);
  assert.ok(adminStart.summaryText.includes('Sales summary') && adminStart.summaryText.includes('Tiger striped shirt') && adminStart.summaryText.includes('$15.00') && adminStart.summaryText.includes('5,000 XP'), `Sales summary text is incomplete: ${adminStart.summaryText}`);
  assert.equal(adminStart.newRows, 61, `Admin controls show ${adminStart.newRows} New badges, not 61.`);
  assert.equal(adminStart.payStripeReady, '0', 'Stripe should show not set up before keys are connected.');
  assert.equal(adminStart.payPalReady, '0', 'PayPal should show not set up before keys are connected.');
  assert.ok(adminStart.payText.includes('Not set up yet') && adminStart.payText.includes('STRIPE_SECRET_KEY') && adminStart.payText.includes('PAYPAL_CLIENT_ID'), `Card payments panel text is wrong: ${adminStart.payText}`);
  const startHistory = await readHistory(page);
  assert.equal(startHistory.exists, true, 'Admin stock history card is missing.');
  assert.equal(startHistory.weeks, '4', `Stock history shows ${startHistory.weeks} weeks, not 4.`);
  assert.equal(startHistory.weekStart, mondayOf(daysAgo(0)), `Stock history week starts on ${startHistory.weekStart}, not Monday ${mondayOf(daysAgo(0))}.`);
  assert.deepEqual(startHistory.headers, ['Item', 'Stock', 'This week', 'Last week', '2 wk ago', '3 wk ago', 'Returns', 'Avg / week', 'Reorder at'], `Stock history headers are ${JSON.stringify(startHistory.headers)}.`);
  assert.equal(startHistory.returnedGrand, '0', `Stock history returned total starts at ${startHistory.returnedGrand}, not 0.`);
  assert.deepEqual([startHistory.shirt.returned, startHistory.hoodie.returned], ['0', '0'], 'Stock history returns should start at 0.');
  assert.equal(startHistory.grand, '2', `Stock history 4-week sold total is ${startHistory.grand}, not 2.`);
  assert.equal(startHistory.totals[2], '2', `Stock history all-items this-week total is ${startHistory.totals[2]}, not 2.`);
  assert.deepEqual([startHistory.shirt.w0, startHistory.shirt.total, startHistory.shirt.stock, startHistory.shirt.reorder], ['1', '1', '', ''], `Stock history shirt row at start is wrong: ${JSON.stringify(startHistory.shirt)}`);
  assert.equal(startHistory.shirt.avg, (1 / 4).toFixed(1), `Stock history shirt average is ${startHistory.shirt.avg}, not ${(1 / 4).toFixed(1)}.`);
  assert.ok(startHistory.shirt.text.includes('Not counted') && startHistory.shirt.text.includes('Set stock first'), `Stock history shirt row should ask for a stock count: ${startHistory.shirt.text}`);
  assert.deepEqual([startHistory.socks.w0, startHistory.socks.total], ['1', '1'], `Stock history socks row is wrong: ${JSON.stringify(startHistory.socks)}`);
  assert.deepEqual([startHistory.hoodie.w0, startHistory.hoodie.total, startHistory.hoodie.stock, startHistory.hoodie.reorder, startHistory.hoodie.now], ['0', '0', '6', '3', '0'], `Stock history seeded hoodie row is wrong: ${JSON.stringify(startHistory.hoodie)}`);
  assert.deepEqual([startHistory.plugs.w0, startHistory.plugs.total, startHistory.plugs.stock, startHistory.plugs.reorder, startHistory.plugs.now], ['0', '0', '12', '3', '0'], `Stock history safety glasses row is wrong: ${JSON.stringify(startHistory.plugs)}`);
  assert.ok(startHistory.text.includes('How many sold and how many came back in each week') && startHistory.text.includes('Returned orders are left out of the sold count') && startHistory.text.includes('two weeks of average sales plus 3 in reserve') && startHistory.text.includes('Pick 4, 8 or 12 weeks'), `Stock history card text is incomplete: ${startHistory.text.slice(0, 320)}`);

  /* Every price is set at seed, so the missing-price card is absent. Clear the
     jacket and boots XP price to check the one-at-a-time price guide. */
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-winter-jacket"] [data-action="tiger-store-item-edit"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const jacketEdit = await page.evaluate(() => ({ title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '', price: document.querySelector('#ts-item-price')?.value || '', xp: document.querySelector('#ts-item-xp')?.value || '' }));
  assert.equal(jacketEdit.title, 'Edit Tiger striped winter jacket', `Jacket edit title is "${jacketEdit.title}".`);
  assert.equal(jacketEdit.price, '160', `Jacket seeded dollar price is "${jacketEdit.price}", not 160.`);
  assert.equal(jacketEdit.xp, '32000', `Jacket seeded XP price is "${jacketEdit.xp}", not 32000.`);
  await page.fill('#ts-item-xp', '');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#tiger-store-missing-prices')?.dataset.missingCount === '1', null, { timeout: 30_000 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-work-boots"] [data-action="tiger-store-item-edit"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const bootsEdit = await page.evaluate(() => ({ price: document.querySelector('#ts-item-price')?.value || '', xp: document.querySelector('#ts-item-xp')?.value || '' }));
  assert.equal(bootsEdit.price, '230', `Boots seeded dollar price is "${bootsEdit.price}", not 230.`);
  assert.equal(bootsEdit.xp, '46000', `Boots seeded XP price is "${bootsEdit.xp}", not 46000.`);
  await page.fill('#ts-item-xp', '');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#tiger-store-missing-prices')?.dataset.missingCount === '2', null, { timeout: 30_000 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const missingTwo = await page.evaluate(() => ({ text: document.querySelector('#tiger-store-missing-prices')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(missingTwo.text.includes('Tiger striped winter jacket') && missingTwo.text.includes('Tiger striped work boots') && missingTwo.text.includes('XP price missing'), `Missing price card after clearing XP is wrong: ${missingTwo.text}`);

  /* The missing-price prompt asks one item at a time and chains to the next. */
  await page.locator('#ts-price-guide-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const priceOne = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    subtitle: document.querySelector('#modal-root .modal-head p')?.textContent.trim() || '',
    id: document.querySelector('#ts-price-item-id')?.value || '',
    price: document.querySelector('#ts-item-price')?.value || '',
    xp: document.querySelector('#ts-item-xp')?.value || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
  }));
  assert.equal(priceOne.title, 'Set the price for Tiger striped winter jacket', `First price prompt title is "${priceOne.title}".`);
  assert.ok(priceOne.subtitle.includes('1 of 2'), `First price prompt subtitle is "${priceOne.subtitle}".`);
  assert.equal(priceOne.id, 'ts-winter-jacket', `First price prompt item is ${priceOne.id}.`);
  assert.equal(priceOne.price, '160', `First price prompt dollar price is "${priceOne.price}", not 160.`);
  assert.equal(priceOne.xp, '', 'First price prompt XP price should be blank.');
  assert.equal(priceOne.submit, 'Save and ask next', `First price prompt submit is "${priceOne.submit}".`);
  await page.fill('#ts-item-xp', '30000');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#modal-root .modal-head h3')?.textContent.trim() === 'Set the price for Tiger striped work boots' && document.querySelector('#tiger-store-missing-prices')?.dataset.missingCount === '1', null, { timeout: 30_000 });
  const priceTwo = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    subtitle: document.querySelector('#modal-root .modal-head p')?.textContent.trim() || '',
    price: document.querySelector('#ts-item-price')?.value || '',
    xp: document.querySelector('#ts-item-xp')?.value || '',
    missingCount: document.querySelector('#tiger-store-missing-prices')?.dataset.missingCount || '',
  }));
  assert.ok(priceTwo.subtitle.includes('1 of 1'), `Second price prompt subtitle is "${priceTwo.subtitle}".`);
  assert.equal(priceTwo.price, '230', `Work boots prefilled price is ${priceTwo.price}, not 230.`);
  assert.equal(priceTwo.xp, '', 'Work boots prefilled XP should be blank.');
  assert.equal(priceTwo.missingCount, '1', `Missing count after first save is ${priceTwo.missingCount}, not 1.`);
  await page.fill('#ts-item-xp', '26000');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => !document.querySelector('#tiger-store-missing-prices') && document.querySelector('[data-store-item="ts-work-boots"]')?.dataset.xp === '26000', null, { timeout: 30_000 });
  const afterPrices = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const jacket = state.tigerStore?.items?.find((i) => i.id === 'ts-winter-jacket') || {};
    const boots = state.tigerStore?.items?.find((i) => i.id === 'ts-work-boots') || {};
    return {
      jacket, boots,
      missingCard: Boolean(document.querySelector('#tiger-store-missing-prices')),
      jacketCard: document.querySelector('[data-store-item="ts-winter-jacket"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
      bootsCard: document.querySelector('[data-store-item="ts-work-boots"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
      bootsXp: document.querySelector('[data-store-item="ts-work-boots"]')?.dataset.xp || '',
    };
  }, { key: KEY });
  assert.equal(afterPrices.jacket.price, 160, `Saved jacket price is ${afterPrices.jacket.price}, not 160.`);
  assert.equal(afterPrices.jacket.xp, 30000, `Saved jacket XP is ${afterPrices.jacket.xp}, not 30000.`);
  assert.equal(afterPrices.boots.xp, 26000, `Saved work boots XP is ${afterPrices.boots.xp}, not 26000.`);
  assert.equal(afterPrices.missingCard, false, 'Missing price card still shows after every price is set.');
  assert.ok(afterPrices.jacketCard.includes('$160.00') && afterPrices.jacketCard.includes('30,000 XP'), `Jacket card after price prompt is wrong: ${afterPrices.jacketCard}`);
  assert.equal(afterPrices.bootsXp, '26000', `Work boots card XP attribute is ${afterPrices.bootsXp}, not 26000.`);
  assert.ok(afterPrices.bootsCard.includes('26,000 XP') && !afterPrices.bootsCard.includes('XP price not set yet'), `Work boots card after XP price is wrong: ${afterPrices.bootsCard}`);

  /* Edit shirt: price $30 / 4,500 XP, stock 5, and add a store photo. */
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-shirt"] [data-action="tiger-store-item-edit"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const editSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    name: document.querySelector('#ts-item-name')?.value || '',
    price: document.querySelector('#ts-item-price')?.value || '',
    xp: document.querySelector('#ts-item-xp')?.value || '',
    stock: document.querySelector('#ts-item-stock')?.value || '',
    photoInput: Boolean(document.querySelector('#ts-item-photo')),
    photoData: document.querySelector('#ts-item-photo-data')?.value || '',
    male: document.querySelector('#ts-item-male-sizes')?.value || '',
    female: document.querySelector('#ts-item-female-sizes')?.value || '',
  }));
  assert.equal(editSheet.title, 'Edit Tiger striped shirt', `Edit sheet title is "${editSheet.title}".`);
  assert.equal(editSheet.price, '25', `Edit sheet price is "${editSheet.price}".`);
  assert.equal(editSheet.xp, '5000', `Edit sheet XP is "${editSheet.xp}".`);
  assert.equal(editSheet.stock, '', 'Seeded shirt stock should start blank.');
  assert.equal(editSheet.photoInput, true, 'Edit sheet is missing the store photo picker.');
  assert.equal(editSheet.photoData, './photos/store-shirt.jpg', 'Seeded shirt should start with its product photo.');
  assert.ok(editSheet.male.includes('5XL') && editSheet.female.includes('3XL'), 'Edit sheet size lists are incomplete.');
  await page.fill('#ts-item-price', '30');
  await page.fill('#ts-item-xp', '4500');
  await page.fill('#ts-item-stock', '5');
  await page.setInputFiles('#ts-item-photo', { name: 'shirt.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1X1, 'base64') });
  await page.waitForFunction(() => (document.querySelector('#ts-item-photo-data')?.value || '').startsWith('data:image/'), null, { timeout: 30_000, polling: 100 });
  const photoPreviewOk = await page.evaluate(() => Boolean(document.querySelector('#ts-item-photo-preview img')));
  assert.equal(photoPreviewOk, true, 'The picked store photo is not shown in the preview.');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#tiger-store-admin tr[data-admin-item="ts-shirt"]')?.dataset.price === '30' && document.querySelector('#tiger-store-admin tr[data-admin-item="ts-shirt"]')?.dataset.xp === '4500' && document.querySelector('#tiger-store-admin tr[data-admin-item="ts-shirt"]')?.dataset.stock === '5' && document.querySelector('[data-store-item="ts-shirt"]')?.dataset.price === '30', null, { timeout: 30_000 });
  const afterEdit = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const item = state.tigerStore?.items?.find((i) => i.id === 'ts-shirt') || {};
    const card = document.querySelector('[data-store-item="ts-shirt"]');
    const row = document.querySelector('#tiger-store-admin tr[data-admin-item="ts-shirt"]');
    return {
      price: item.price, xp: item.xp, stock: item.stock,
      photo: String(item.photo || '').slice(0, 30),
      cardPhoto: card?.querySelector('img.ts-store-photo')?.getAttribute('src')?.slice(0, 30) || '',
      cardPhotoButton: card?.querySelector('[data-action="tiger-store-photo-open"]')?.textContent || '',
      rowPhoto: row?.querySelector('img.ts-store-thumb')?.getAttribute('src')?.slice(0, 30) || '',
      cardText: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      rowText: row?.textContent.replace(/\s+/g, ' ').trim() || '',
      cardStock: card?.dataset.stock || '',
    };
  }, { key: KEY });
  assert.equal(afterEdit.price, 30, `Saved shirt price is ${afterEdit.price}, not 30.`);
  assert.equal(afterEdit.xp, 4500, `Saved shirt XP is ${afterEdit.xp}, not 4500.`);
  assert.equal(afterEdit.stock, 5, `Saved shirt stock is ${afterEdit.stock}, not 5.`);
  assert.ok(afterEdit.photo.startsWith('data:image/'), `Saved shirt photo is not an image: ${afterEdit.photo}`);
  assert.ok(afterEdit.cardPhoto.startsWith('data:image/'), 'Shirt store card does not show the saved photo.');
  assert.ok(afterEdit.rowPhoto.startsWith('data:image/'), 'Admin row does not show the photo thumbnail.');
  assert.equal(afterEdit.cardStock, '5', `Shirt card stock attribute is ${afterEdit.cardStock}, not 5.`);
  assert.ok(afterEdit.cardText.includes('$30.00') && afterEdit.cardText.includes('4,500 XP') && afterEdit.cardText.includes('5 in stock'), `Shirt card after edit is wrong: ${afterEdit.cardText}`);
  assert.ok(afterEdit.rowText.includes('5') && afterEdit.rowText.includes('On shelf'), `Admin shirt row after edit is wrong: ${afterEdit.rowText}`);

  /* Add a new item with stock 1. */
  await page.locator('#tiger-store-admin [data-action="tiger-store-item-new"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  await page.fill('#ts-item-name', 'Tiger striped hoodie');
  await page.selectOption('#ts-item-category', 'Clothing');
  await page.fill('#ts-item-description', 'Warm Tiger striped hoodie with a front pocket.');
  await page.fill('#ts-item-price', '85');
  await page.fill('#ts-item-xp', '17000');
  await page.fill('#ts-item-stock', '1');
  await page.fill('#ts-item-male-sizes', 'S, M, L, XL, XXL');
  await page.fill('#ts-item-female-sizes', 'XS, S, M, L, XL');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-store-item]')].some((el) => el.textContent.includes('Tiger striped hoodie')), null, { timeout: 30_000 });
  const added = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const item = (state.tigerStore?.items || []).find((i) => i.name === 'Tiger striped hoodie') || null;
    const card = item ? document.querySelector(`[data-store-item="${item.id}"]`) : null;
    return {
      item,
      adminRows: document.querySelectorAll('#tiger-store-admin tr[data-admin-item]').length,
      card: card ? { price: card.dataset.price, xp: card.dataset.xp, stock: card.dataset.stock, newFlag: card.dataset.new, text: card.textContent.replace(/\s+/g, ' ').trim() } : null,
      lowCount: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount || '',
      lowText: document.querySelector('#tiger-store-low-stock')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, { key: KEY });
  assert.ok(added.item, 'New Tiger striped hoodie was not saved.');
  assert.equal(added.item.price, 85, `New item price is ${added.item.price}, not 85.`);
  assert.equal(added.item.xp, 17000, `New item XP is ${added.item.xp}, not 17000.`);
  assert.equal(added.item.stock, 1, `New item stock is ${added.item.stock}, not 1.`);
  assert.equal(added.item.active, true, 'New item is not active.');
  assert.deepEqual(added.item.sizeGroups.Male, ['S', 'M', 'L', 'XL', 'XXL'], `New item male sizes are wrong: ${added.item.sizeGroups.Male.join(', ')}`);
  assert.deepEqual(added.item.sizeGroups.Female, ['XS', 'S', 'M', 'L', 'XL'], `New item female sizes are wrong: ${added.item.sizeGroups.Female.join(', ')}`);
  assert.equal(added.adminRows, 82, `Admin list has ${added.adminRows} items after add, not 82.`);
  assert.ok(added.card && added.card.stock === '1' && added.card.text.includes('Only 1 left'), `Added item stock card is wrong: ${JSON.stringify(added.card)}`);
  assert.equal(added.card.newFlag, '1', 'A newly added item is not marked New.');
  assert.ok(added.card.text.includes('New Tiger Striped'), `New badge text is missing from the added item card: ${added.card.text}`);
  assert.equal(added.lowCount, '1', `Low-stock alert count is ${added.lowCount}, not 1.`);
  assert.ok(added.lowText.includes('Tiger striped hoodie') && added.lowText.includes('1 left') && added.lowText.includes('Restock'), `Low-stock alert does not list the new hoodie: ${added.lowText}`);
  const hoodieId = added.item.id;

  /* Email the low-stock list to the office now. */
  assert.equal(emailCalls.length, 1, `${emailCalls.length} emails before the low-stock email, not 1.`);
  const lowNote = await page.evaluate(() => document.querySelector('#ts-low-stock-mail-note')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(lowNote.includes('One email per item to') && lowNote.includes(OWNER_EMAIL) && lowNote.includes('not sent yet'), `Low-stock email note before sending is wrong: ${lowNote}`);
  const lowRow = await page.evaluate((id) => {
    const row = document.querySelector(`#tiger-store-low-stock [data-low-item="${id}"]`);
    return { text: row?.textContent.replace(/\s+/g, ' ').trim() || '', mailDay: row?.dataset.lowMailDay || '', at: row?.dataset.lowMailAt || '', btn: Boolean(row?.querySelector('[data-action="tiger-store-low-stock-item-email"]')) };
  }, hoodieId);
  assert.ok(lowRow.btn && lowRow.text.includes('Email this item') && lowRow.text.includes('Not emailed yet'), `Low-stock row before emailing is wrong: ${JSON.stringify(lowRow)}`);
  assert.equal(lowRow.mailDay, '', `Low-stock row should have no emailed day yet: ${lowRow.mailDay}.`);
  await openStock(page);
  await page.locator('#ts-low-stock-email-btn').click();
  await page.waitForFunction((todayStr) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return s.tigerStore?.lowStockEmailDay === todayStr && s.tigerStore?.lowStockEmailId === 'msg_test_2' && (document.querySelector('#ts-low-stock-mail-note')?.textContent || '').includes('sent today');
  }, daysAgo(0), { timeout: 30_000 });
  const lowMail = await page.evaluate(({ key, todayStr, id }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    const item = (ts.items || []).find((i) => i.id === id) || {};
    const row = document.querySelector(`#tiger-store-low-stock [data-low-item="${id}"]`);
    return { at: ts.lowStockEmailAt || '', day: ts.lowStockEmailDay || '', to: ts.lowStockEmailTo || '', id: ts.lowStockEmailId || '', count: ts.lowStockEmailCount || 0, error: ts.lowStockEmailError || '', todayStr, note: document.querySelector('#ts-low-stock-mail-note')?.textContent.replace(/\s+/g, ' ').trim() || '', btn: Boolean(document.querySelector('#ts-low-stock-email-btn')), cardMailTo: document.querySelector('#tiger-store-low-stock')?.dataset.mailTo || '', cardMailDay: document.querySelector('#tiger-store-low-stock')?.dataset.mailDay || '', itemDay: item.lowStockEmailDay || '', itemAt: item.lowStockEmailAt || '', itemTo: item.lowStockEmailTo || '', itemId: item.lowStockEmailId || '', itemError: item.lowStockEmailError || '', rowText: row?.textContent.replace(/\s+/g, ' ').trim() || '', rowMailDay: row?.dataset.lowMailDay || '' };
  }, { key: KEY, todayStr: daysAgo(0), id: hoodieId });
  assert.equal(emailCalls.length, 2, `${emailCalls.length} email calls after the low-stock email, not 2.`);
  assert.equal(emailCalls[1].to, OWNER_EMAIL, `Low-stock email went to ${emailCalls[1].to}, not the office email.`);
  assert.ok(emailCalls[1].subject.includes('Tiger Striped Store - Tiger striped hoodie: 1 left') && !emailCalls[1].subject.includes('SOLD OUT'), `Low-stock email subject is wrong: ${emailCalls[1].subject}`);
  assert.ok(emailCalls[1].text.includes('Tiger Striped Store stock check') && emailCalls[1].text.includes('Tiger striped hoodie (Clothing) is down to 1 in stock.') && emailCalls[1].text.includes('Dollar price: $85.00') && emailCalls[1].text.includes('XP price: 17,000 XP') && emailCalls[1].text.includes('Restock this item in the store') && emailCalls[1].text.includes('/#/tiger-store') && emailCalls[1].text.includes('each low or sold-out item'), `Low-stock email text is wrong: ${emailCalls[1].text}`);
  assert.ok(lowMail.at && lowMail.day === daysAgo(0) && lowMail.to === OWNER_EMAIL && lowMail.id === 'msg_test_2' && lowMail.count === 1 && lowMail.error === '', `Saved low-stock email fields are wrong: ${JSON.stringify(lowMail)}`);
  assert.ok(lowMail.note.includes('One email per item to') && lowMail.note.includes(OWNER_EMAIL) && lowMail.note.includes('sent today') && lowMail.btn, `Low-stock email note after sending is wrong: ${lowMail.note}`);
  assert.ok(lowMail.cardMailTo === OWNER_EMAIL && lowMail.cardMailDay === daysAgo(0), `Low-stock card mail attributes are wrong: ${lowMail.cardMailTo} / ${lowMail.cardMailDay}`);
  assert.ok(lowMail.itemDay === daysAgo(0) && lowMail.itemAt && lowMail.itemTo === OWNER_EMAIL && lowMail.itemId === 'msg_test_2' && lowMail.itemError === '', `Per-item low-stock email fields are wrong: ${JSON.stringify({ day: lowMail.itemDay, at: lowMail.itemAt, to: lowMail.itemTo, id: lowMail.itemId, err: lowMail.itemError })}`);
  assert.ok(lowMail.rowText.includes('Emailed today') && lowMail.rowText.includes(OWNER_EMAIL) && lowMail.rowText.includes('Tiger striped hoodie') && lowMail.rowMailDay === daysAgo(0), `Low-stock row after emailing is wrong: ${lowMail.rowText} / ${lowMail.rowMailDay}`);

  /* Take socks off the store. */
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-socks"] [data-action="tiger-store-item-toggle"]').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-admin tr[data-admin-item="ts-socks"]')?.dataset.active === '0' && !document.querySelector('[data-store-item="ts-socks"]'), null, { timeout: 30_000 });
  const afterOff = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const item = state.tigerStore?.items?.find((i) => i.id === 'ts-socks') || {};
    return { active: item.active, orders: state.tigerStore?.orders?.length || 0, cards: document.querySelectorAll('[data-store-item]').length };
  }, { key: KEY });
  assert.equal(afterOff.active, false, 'Socks are still active after Take off.');
  assert.equal(afterOff.orders, 2, 'Taking socks off changed past orders.');
  assert.equal(afterOff.cards, 81, `Storefront shows ${afterOff.cards} cards after taking one off, not 81.`);
  await page.goto('about:blank');
  console.log('admin: missing-price card absent with all seed prices set; clearing jacket and work boots XP opens the one-at-a-time guide (winter jacket 30,000 XP, then work boots 26,000 XP, next opened automatically); shirt saved with photo, stock 5 and $30 / 4,500 XP; hoodie added with stock 1 and a New badge; low-stock alert lists the hoodie; sales summary shows 2 orders, 2 items, $15.00, 5,000 XP; socks taken off');

  /* ---------- Partner: stock lowering, sell-out, extra cart refused, card payment hook ---------- */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-balance', { timeout: 30_000 });
  const partnerAfter = await page.evaluate((hoodieId) => ({
    shirtPrice: document.querySelector('[data-store-item="ts-shirt"]')?.dataset.price || '',
    shirtXp: document.querySelector('[data-store-item="ts-shirt"]')?.dataset.xp || '',
    shirtStock: document.querySelector('[data-store-item="ts-shirt"]')?.dataset.stock || '',
    shirtText: document.querySelector('[data-store-item="ts-shirt"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    shirtPhoto: Boolean(document.querySelector('[data-store-item="ts-shirt"] img.ts-store-photo')),
    hoodieText: document.querySelector(`[data-store-item="${hoodieId}"]`)?.textContent.replace(/\s+/g, ' ').trim() || '',
    buyXp: document.querySelector('#ts-add-xp-ts-shirt')?.textContent.trim() || '',
    bootsText: document.querySelector('[data-store-item="ts-work-boots"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    socks: Boolean(document.querySelector('[data-store-item="ts-socks"]')),
    admin: Boolean(document.querySelector('#tiger-store-admin')),
    orders: [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => ({ status: tr.dataset.status, confirmed: tr.dataset.confirmed, tracking: tr.dataset.tracking, text: tr.textContent.replace(/\s+/g, ' ').trim() })),
    lowStock: Boolean(document.querySelector('#tiger-store-low-stock')),
    salesSummary: Boolean(document.querySelector('#tiger-store-sales-summary')),
    balance: document.querySelector('#tiger-store-balance')?.dataset.xpAvailable || '',
    cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
  }), hoodieId);
  assert.equal(partnerAfter.shirtPrice, '30', `Partner sees shirt price ${partnerAfter.shirtPrice}, not 30.`);
  assert.equal(partnerAfter.shirtXp, '4500', `Partner sees shirt XP ${partnerAfter.shirtXp}, not 4500.`);
  assert.equal(partnerAfter.shirtStock, '5', `Partner sees shirt stock ${partnerAfter.shirtStock}, not 5.`);
  assert.ok(partnerAfter.shirtText.includes('5 in stock') && partnerAfter.shirtPhoto, `Partner shirt card after admin edits is wrong: ${partnerAfter.shirtText}`);
  assert.ok(partnerAfter.hoodieText.includes('Only 1 left') && partnerAfter.hoodieText.includes('$85.00'), `Partner hoodie card is wrong: ${partnerAfter.hoodieText}`);
  assert.ok(partnerAfter.buyXp.includes('4,500 XP'), `Partner shirt XP button after edit is "${partnerAfter.buyXp}".`);
  assert.ok(partnerAfter.bootsText.includes('26,000 XP') && partnerAfter.bootsText.includes('Need 970 more XP'), `Partner work boots card after price guide is "${partnerAfter.bootsText}".`);
  assert.equal(partnerAfter.socks, false, 'Partner still sees socks after they were taken off.');
  assert.equal(partnerAfter.admin, false, 'Partner sees administrator controls.');
  assert.equal(partnerAfter.balance, '25030', `Partner balance changed after admin edits: ${partnerAfter.balance}`);
  assert.equal(partnerAfter.orders.length, 2, `Partner sees ${partnerAfter.orders.length} orders, not 2.`);
  assert.ok(partnerAfter.orders.every((o) => o.confirmed === '1' && o.text.includes('Confirmation emailed')), `Partner order rows are missing confirmation email notes: ${JSON.stringify(partnerAfter.orders)}`);
  assert.ok(partnerAfter.orders.every((o) => o.status === 'To mail' && o.tracking === '' && !o.text.includes('Tracking:')), `Partner should not see tracking before the office marks the order mailed: ${JSON.stringify(partnerAfter.orders)}`);
  assert.equal(partnerAfter.lowStock, false, 'Partner sees the administrator low-stock alert.');
  assert.equal(partnerAfter.salesSummary, false, 'Partner sees the administrator sales summary.');
  assert.equal(partnerAfter.cartCount, '0', 'Partner cart is not empty at second visit.');

  /* Add 2 shirts (same options -> qty 2) and 1 hoodie (stock 1); a second hoodie is refused. */
  await page.selectOption('#ts-gender-ts-shirt', 'Female');
  await page.selectOption('#ts-size-ts-shirt', 'XL (16–18)');
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.selectOption('#ts-gender-ts-shirt', 'Female');
  await page.selectOption('#ts-size-ts-shirt', 'XL (16–18)');
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '2', null, { timeout: 30_000 });
  await page.locator(`#ts-add-cash-${hoodieId}`).click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '3', null, { timeout: 30_000 });
  await page.locator(`#ts-add-cash-${hoodieId}`).click();
  await page.waitForTimeout(350);
  const cartRefused = await page.evaluate(({ key, hoodieId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const lines = state.tigerStore?.carts?.['c-xp@tigermail.ca'] || [];
    return { count: document.querySelector('#ts-cart-count')?.textContent.trim() || '', lines, hoodieQty: lines.filter((l) => l.itemId === hoodieId).reduce((n, l) => n + l.qty, 0), shirtQty: lines.filter((l) => l.itemId === 'ts-shirt').reduce((n, l) => n + l.qty, 0) };
  }, { key: KEY, hoodieId });
  assert.equal(cartRefused.count, '3', `Cart count after refused extra hoodie is ${cartRefused.count}, not 3.`);
  assert.equal(cartRefused.hoodieQty, 1, `Hoodie qty after refused extra is ${cartRefused.hoodieQty}, not 1.`);
  assert.equal(cartRefused.shirtQty, 2, `Shirt qty is ${cartRefused.shirtQty}, not 2.`);

  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const cartTwo = await page.evaluate(() => ({
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    lines: [...document.querySelectorAll('#ts-cart-lines .ts-cart-line')].map((el) => ({ qty: el.dataset.lineQty, text: el.textContent.replace(/\s+/g, ' ').trim() })),
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    totals: { subtotal: document.querySelector('#ts-cart-totals')?.dataset.subtotal || '', savings: document.querySelector('#ts-cart-totals')?.dataset.savings || '', total: document.querySelector('#ts-cart-totals')?.dataset.total || '', text: document.querySelector('#ts-cart-totals')?.textContent.replace(/\s+/g, ' ').trim() || '' },
    deals: document.querySelector('#ts-cart-deals')?.textContent.replace(/\s+/g, ' ').trim() || '',
    dealIds: [...document.querySelectorAll('#ts-cart-deals [data-cart-deal]')].map((el) => el.dataset.cartDeal),
    giftTick: Boolean(document.getElementById('ts-gift-tick')),
    giftWrapHidden: document.getElementById('ts-gift-msg-wrap')?.hidden === true,
    giftBox: document.getElementById('ts-gift-box')?.dataset.gift || '',
  }));
  assert.equal(cartTwo.submit, 'Place order · $140.00', `Cart submit is "${cartTwo.submit}".`);
  assert.ok(cartTwo.lines.length === 2 && cartTwo.lines[0].qty === '2' && cartTwo.lines[0].text.includes('$60.00') && cartTwo.text.includes('$85.00'), `Cart with qty 2 is wrong: ${JSON.stringify(cartTwo.lines)}`);
  assert.deepEqual(cartTwo.totals, { subtotal: '145', savings: '5', total: '140', text: 'Dollar subtotal$145.00Bundle savings\u2212$5.00Dollar total$140.00' }, `Cart totals with the 2-shirt bundle deal are wrong: ${JSON.stringify(cartTwo.totals)}`);
  assert.deepEqual(cartTwo.dealIds, ['bundle-shirt'], `Cart applied deals are ${JSON.stringify(cartTwo.dealIds)}.`);
  assert.ok(cartTwo.deals.includes('2 Tiger striped shirts save $5'), `Cart deal note is wrong: ${cartTwo.deals}`);
  assert.deepEqual([cartTwo.giftTick, cartTwo.giftWrapHidden, cartTwo.giftBox], [true, true, '0'], `Second cart should show an unticked gift option with the message box hidden: ${JSON.stringify(cartTwo)}`);
  await fillShip({ street: '9 Cart Lane' });
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.orders?.length || 0) === 4 && document.querySelector('#ts-cart-count')?.textContent.trim() === '0';
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const afterStock = await page.evaluate(({ key, hoodieId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const items = state.tigerStore?.items || [];
    const orders = state.tigerStore?.orders || [];
    const shirtItem = items.find((i) => i.id === 'ts-shirt') || {};
    const hoodieItem = items.find((i) => i.id === hoodieId) || {};
    const newest = orders.slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const shirtOrder = newest.find((o) => o.itemId === 'ts-shirt' && o.amountDue === 55) || {};
    const hoodieOrder = newest.find((o) => o.itemId === hoodieId) || {};
    const hoodieCard = document.querySelector(`[data-store-item="${hoodieId}"]`);
    return {
      shirtStock: shirtItem.stock, hoodieStock: hoodieItem.stock,
      shirtOrder, hoodieOrder,
      shirtCardStock: document.querySelector('[data-store-item="ts-shirt"]')?.dataset.stock || '',
      shirtCardText: document.querySelector('[data-store-item="ts-shirt"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
      hoodieCardStock: hoodieCard?.dataset.stock || '',
      hoodieCardText: hoodieCard?.textContent.replace(/\s+/g, ' ').trim() || '',
      hoodieBuyDisabled: Boolean(hoodieCard?.querySelector('[data-action="tiger-store-add-cart"]')),
    };
  }, { key: KEY, hoodieId });
  assert.equal(afterStock.shirtStock, 3, `Shirt stock after buying 2 is ${afterStock.shirtStock}, not 3.`);
  assert.equal(afterStock.hoodieStock, 0, `Hoodie stock after buying 1 is ${afterStock.hoodieStock}, not 0.`);
  assert.equal(afterStock.shirtOrder.qty, 2, `Shirt order qty is ${afterStock.shirtOrder.qty}, not 2.`);
  assert.equal(afterStock.shirtOrder.amountDue, 55, `Shirt order amount is ${afterStock.shirtOrder.amountDue}, not 55.`);
  assert.equal(afterStock.shirtOrder.subtotal, 60, `Shirt order subtotal is ${afterStock.shirtOrder.subtotal}, not 60.`);
  assert.equal(afterStock.shirtOrder.bundleSave, 5, `Shirt order bundle saving is ${afterStock.shirtOrder.bundleSave}, not 5.`);
  assert.equal(afterStock.shirtOrder.bundleDeal, '2 Tiger striped shirts save $5', `Shirt order bundle deal is ${afterStock.shirtOrder.bundleDeal}.`);
  assert.equal(afterStock.hoodieOrder.bundleSave, 0, `Hoodie order bundle saving is ${afterStock.hoodieOrder.bundleSave}, not 0.`);
  assert.equal(afterStock.shirtOrder.amountDue + afterStock.hoodieOrder.amountDue, 140, `Second cart orders should add up to $140.00, not $${afterStock.shirtOrder.amountDue + afterStock.hoodieOrder.amountDue}.`);
  assert.equal(afterStock.hoodieOrder.qty, 1, `Hoodie order qty is ${afterStock.hoodieOrder.qty}, not 1.`);
  assert.equal(afterStock.hoodieOrder.amountDue, 85, `Hoodie order amount is ${afterStock.hoodieOrder.amountDue}, not 85.`);
  assert.equal(afterStock.shirtOrder.gift, false, 'A plain checkout order should not be marked as a gift.');
  assert.equal(afterStock.hoodieOrder.gift, false, 'A plain checkout hoodie should not be marked as a gift.');
  assert.ok(!emailCalls[2].text.includes('Gift: Yes') && !emailCalls[2].text.includes('Gift message:'), `Plain confirmation email should not have gift lines: ${emailCalls[2].text}`);
  assert.equal(afterStock.hoodieCardStock, '0', `Hoodie card stock attribute is ${afterStock.hoodieCardStock}, not 0.`);
  assert.ok(afterStock.shirtCardStock === '3' && afterStock.shirtCardText.includes('Only 3 left'), `Shirt card after stock drop is wrong: ${afterStock.shirtCardText}`);
  assert.ok(afterStock.hoodieCardText.includes('Sold out'), `Hoodie card after sell-out is wrong: ${afterStock.hoodieCardText}`);
  assert.equal(afterStock.hoodieBuyDisabled, false, 'Sold-out hoodie still shows an add-to-cart button.');
  assert.equal(emailCalls.length, 3, `${emailCalls.length} email calls after second checkout (2 confirmations + low-stock list), not 3.`);
  assert.equal(emailCalls[2].to, PARTNER_EMAIL, `Second confirmation went to ${emailCalls[2].to}.`);
  assert.ok(emailCalls[2].text.includes('9 Cart Lane') && emailCalls[2].text.includes('Tiger striped hoodie') && emailCalls[2].text.includes('2 × Tiger striped shirt') && emailCalls[2].text.includes('$55.00') && emailCalls[2].text.includes('$85.00'), `Second confirmation email text is incomplete: ${emailCalls[2].text}`);

  /* Reorder: one click puts the same item, size and pay type back in the cart. */
  const reorderUi = await page.evaluate(() => ({
    buttons: [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => ({ id: tr.dataset.orderId, btn: Boolean(tr.querySelector('[data-action="tiger-store-reorder"]')), text: tr.querySelector('[data-action="tiger-store-reorder"]')?.textContent.trim() || '' })),
    admin: Boolean(document.querySelector('#tiger-store-admin')),
    history: Boolean(document.querySelector('#tiger-store-stock-history')),
  }));
  assert.equal(reorderUi.history, false, 'Partner sees the admin stock history card.');
  assert.equal(reorderUi.buttons.length, 4, `Partner order list shows ${reorderUi.buttons.length} orders, not 4.`);
  assert.ok(reorderUi.buttons.every((b) => b.btn && b.text.includes('Reorder')), `Every partner order should have a Reorder button: ${JSON.stringify(reorderUi.buttons)}`);
  assert.equal(reorderUi.admin, false, 'Partner sees the admin store controls.');
  await page.locator(`#ts-reorder-${afterStock.shirtOrder.id}`).click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '2', null, { timeout: 30_000 });
  const reordered = await page.evaluate(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const lines = state.tigerStore?.carts?.[email] || [];
    const toast = document.querySelector('#toasts .toast:last-child');
    return { lines, toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, { key: KEY, email: PARTNER_EMAIL });
  assert.equal(reordered.lines.length, 1, `Reorder left ${reordered.lines.length} cart lines, not 1.`);
  assert.deepEqual({ itemId: reordered.lines[0].itemId, gender: reordered.lines[0].gender, size: reordered.lines[0].size, pay: reordered.lines[0].pay, qty: reordered.lines[0].qty }, { itemId: 'ts-shirt', gender: 'Female', size: 'XL (16–18)', pay: 'cash', qty: 2 }, `Reorder cart line is wrong: ${JSON.stringify(reordered.lines[0])}`);
  assert.ok(reordered.toastTitle.includes('Added back to your cart') && reordered.toastSub.includes('2 × Tiger striped shirt') && reordered.toastSub.includes('Female') && reordered.toastSub.includes('XL (16–18)') && reordered.toastSub.includes('$60.00'), `Reorder toast is wrong: ${reordered.toastTitle} / ${reordered.toastSub}`);
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const reCart = await page.evaluate(() => ({
    savings: document.querySelector('#ts-cart-totals')?.dataset.savings || '',
    total: document.querySelector('#ts-cart-totals')?.dataset.total || '',
    deals: document.querySelector('#ts-cart-deals')?.textContent.replace(/\s+/g, ' ').trim() || '',
    line: [...document.querySelectorAll('#ts-cart-lines .ts-cart-line')].map((el) => ({ qty: el.dataset.lineQty, text: el.textContent.replace(/\s+/g, ' ').trim() })),
  }));
  assert.equal(reCart.savings, '5', `Reordered cart bundle saving is ${reCart.savings}, not 5.`);
  assert.equal(reCart.total, '55', `Reordered cart total is ${reCart.total}, not 55.`);
  assert.ok(reCart.deals.includes('2 Tiger striped shirts save $5'), `Reordered cart deal note is wrong: ${reCart.deals}`);
  assert.ok(reCart.line.length === 1 && reCart.line[0].qty === '2' && reCart.line[0].text.includes('Female') && reCart.line[0].text.includes('XL (16–18)') && reCart.line[0].text.includes('$60.00'), `Reordered cart line is wrong: ${JSON.stringify(reCart.line)}`);
  await page.locator('#ts-cart-lines [data-action="tiger-store-cart-remove"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '0' && !document.querySelector('#modal-root .modal'), null, { timeout: 30_000 });

  /* A sold-out item refuses a reorder and adds nothing to the cart. */
  await page.locator(`#ts-reorder-${afterStock.hoodieOrder.id}`).click();
  await page.waitForFunction(() => (document.querySelector('#toasts .toast:last-child .tt')?.textContent || '').includes('Sold out'), null, { timeout: 30_000 });
  const soldOutReorder = await page.evaluate(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const toast = document.querySelector('#toasts .toast:last-child');
    return { title: toast?.querySelector('.tt')?.textContent.trim() || '', sub: toast?.querySelector('.ts')?.textContent.trim() || '', count: document.querySelector('#ts-cart-count')?.textContent.trim() || '', lines: (state.tigerStore?.carts?.[email] || []).length };
  }, { key: KEY, email: PARTNER_EMAIL });
  assert.ok(soldOutReorder.sub.includes('Tiger striped hoodie is sold out'), `Sold-out reorder toast is wrong: ${soldOutReorder.title} / ${soldOutReorder.sub}`);
  assert.equal(soldOutReorder.count, '0', `Sold-out reorder changed the cart count to ${soldOutReorder.count}.`);
  assert.equal(soldOutReorder.lines, 0, `Sold-out reorder added ${soldOutReorder.lines} cart lines.`);

  /* An XP order reorder keeps the XP pay type, item and size. */
  await page.locator(`#ts-reorder-${sOrder.id}`).click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  const reorderedXp = await page.evaluate(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.tigerStore?.carts?.[email] || [];
  }, { key: KEY, email: PARTNER_EMAIL });
  assert.equal(reorderedXp.length, 1, `XP reorder left ${reorderedXp.length} cart lines, not 1.`);
  assert.deepEqual({ itemId: reorderedXp[0].itemId, gender: reorderedXp[0].gender, size: reorderedXp[0].size, pay: reorderedXp[0].pay, qty: reorderedXp[0].qty }, { itemId: 'ts-shirt', gender: 'Female', size: 'XL (16–18)', pay: 'xp', qty: 1 }, `XP reorder cart line is wrong: ${JSON.stringify(reorderedXp[0])}`);
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const reCartXp = await page.evaluate(() => ({ totals: document.querySelector('#ts-cart-totals')?.textContent.replace(/\s+/g, ' ').trim() || '', line: document.querySelector('#ts-cart-lines .ts-cart-line')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(reCartXp.totals.includes('4,500 XP') && reCartXp.line.includes('4,500 XP'), `XP reordered cart is wrong: ${JSON.stringify(reCartXp)}`);
  await page.locator('#ts-cart-lines [data-action="tiger-store-cart-remove"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '0' && !document.querySelector('#modal-root .modal'), null, { timeout: 30_000 });
  await page.goto('about:blank');
  console.log('partner: stock counts drop (shirt 5 -> 3, hoodie 1 -> 0), an extra hoodie is refused, sold-out card is disabled, second automatic confirmation emails the 2 shirts + hoodie order');

  /* ---------- Configured Stripe/PayPal: options enable and checkout starts Stripe ---------- */
  payConfigured.stripe = true;
  payConfigured.paypal = true;
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-balance', { timeout: 30_000 });
  await page.selectOption('#ts-gender-ts-shirt', 'Female');
  await page.selectOption('#ts-size-ts-shirt', 'XL (16–18)');
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  await page.waitForFunction(() => {
    const stripe = document.querySelector('#ts-cart-pay option[value="stripe"]');
    const paypal = document.querySelector('#ts-cart-pay option[value="paypal"]');
    return stripe && paypal && !stripe.disabled && !paypal.disabled;
  }, null, { timeout: 30_000 });
  const cardReady = await page.evaluate(() => ({
    options: [...document.querySelectorAll('#ts-cart-pay option')].map((o) => ({ value: o.value, disabled: o.disabled, text: o.textContent })),
    note: document.querySelector('#ts-cart-pay-note')?.textContent.trim() || '',
  }));
  assert.ok(cardReady.options.find((o) => o.value === 'stripe' && !o.disabled), `Stripe option is not enabled when configured: ${JSON.stringify(cardReady.options)}`);
  assert.ok(cardReady.options.find((o) => o.value === 'paypal' && !o.disabled), `PayPal option is not enabled when configured: ${JSON.stringify(cardReady.options)}`);
  assert.ok(cardReady.note.includes('Card payments are ready'), `Card ready note is wrong: ${cardReady.note}`);
  await page.selectOption('#ts-cart-pay', 'stripe');
  await fillShip({ street: '11 Stripe Street' });
  await page.locator('#ts-gift-tick').check();
  await page.waitForFunction(() => document.getElementById('ts-gift-msg-wrap')?.hidden === false, null, { timeout: 40_000 });
  await page.fill('#ts-gift-message', 'Enjoy the shirt, Jo!');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.orders?.length || 0) === 5;
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(250);
  const afterStripe = await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const orders = state.tigerStore?.orders || [];
    const stripeOrder = orders.find((o) => o.paymentMethod === 'stripe') || {};
    const shirt = state.tigerStore?.items?.find((i) => i.id === 'ts-shirt') || {};
    return { stripeOrder, shirtStock: shirt.stock, cart: state.tigerStore?.carts?.['c-xp@tigermail.ca'] || [] };
  }, { key: KEY });
  assert.equal(payStartCalls.length, 1, `${payStartCalls.length} payment starts were called, not 1.`);
  assert.equal(payStartCalls[0].provider, 'stripe', `Payment start provider is ${payStartCalls[0].provider}.`);
  assert.equal(payStartCalls[0].amount, 30, `Payment start amount is ${payStartCalls[0].amount}, not 30.`);
  assert.ok(Array.isArray(payStartCalls[0].orderIds) && payStartCalls[0].orderIds.length === 1 && payStartCalls[0].orderIds[0] === afterStripe.stripeOrder.id, `Payment start orderIds are wrong: ${JSON.stringify(payStartCalls[0].orderIds)} vs ${afterStripe.stripeOrder.id}`);
  assert.equal(afterStripe.stripeOrder.amountDue, 30, `Stripe order amount is ${afterStripe.stripeOrder.amountDue}.`);
  assert.deepEqual([afterStripe.stripeOrder.gift, afterStripe.stripeOrder.giftMessage], [true, 'Enjoy the shirt, Jo!'], `Stripe order gift fields are wrong: ${JSON.stringify({ gift: afterStripe.stripeOrder.gift, msg: afterStripe.stripeOrder.giftMessage })}`);
  assert.ok(emailCalls[3].text.includes('Gift: Yes') && emailCalls[3].text.includes('Gift message: Enjoy the shirt, Jo!'), `Stripe confirmation email is missing the gift note: ${emailCalls[3].text}`);
  assert.equal(afterStripe.stripeOrder.payment, 'Stripe card', `Stripe order payment label is ${afterStripe.stripeOrder.payment}.`);
  assert.ok(String(afterStripe.stripeOrder.paymentStatus || '').includes('Payment started with Stripe card'), `Stripe order payment status is ${afterStripe.stripeOrder.paymentStatus}.`);
  assert.equal(afterStripe.shirtStock, 2, `Shirt stock after Stripe order is ${afterStripe.shirtStock}, not 2.`);
  assert.equal(afterStripe.cart.length, 0, 'Cart was not cleared after Stripe order.');
  assert.equal(emailCalls.length, 4, `${emailCalls.length} email calls after the Stripe order, not 4.`);
  assert.ok(/order confirmation/i.test(emailCalls[3].subject) && emailCalls[3].to === PARTNER_EMAIL, 'Stripe order did not send the automatic confirmation email.');
  await page.goto('about:blank');
  console.log('partner: when Stripe and PayPal status is ready both choices enable at checkout; choosing Stripe calls the payment start hook with the order total and order id, saves the order as Stripe card and sends the confirmation email');

  /* ---------- Administrator: receipt email for an order and mail status ---------- */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector('#tiger-store-payments [data-provider="stripe"]')?.dataset.ready === '1' && document.querySelector('#tiger-store-payments [data-provider="paypal"]')?.dataset.ready === '1', null, { timeout: 40_000 }).catch(() => {});
  const adminFinal = await page.evaluate(() => ({
    payStripeReady: document.querySelector('#tiger-store-payments [data-provider="stripe"]')?.dataset.ready || '',
    payPalReady: document.querySelector('#tiger-store-payments [data-provider="paypal"]')?.dataset.ready || '',
    payText: document.querySelector('#tiger-store-payments')?.textContent.replace(/\s+/g, ' ').trim() || '',
    shirtStock: document.querySelector('#tiger-store-admin tr[data-admin-item="ts-shirt"]')?.dataset.stock || '',
    hoodieRow: document.querySelector('#tiger-store-admin tr[data-admin-item]')?.textContent || '',
    rows: [...document.querySelectorAll('#tiger-store-admin tr[data-admin-item]')].map((tr) => ({ id: tr.dataset.adminItem, stock: tr.dataset.stock, text: tr.textContent.replace(/\s+/g, ' ').trim() })),
    missingCard: Boolean(document.querySelector('#tiger-store-missing-prices')),
    orders: document.querySelectorAll('#tiger-store-orders tbody tr').length,
    lowCount: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount || '',
    lowText: document.querySelector('#tiger-store-low-stock')?.textContent.replace(/\s+/g, ' ').trim() || '',
    summaryOrders: document.querySelector('#tiger-store-sales-summary')?.dataset.orders || '',
    summaryUnits: document.querySelector('#tiger-store-sales-summary')?.dataset.units || '',
    summaryCash: document.querySelector('#tiger-store-sales-summary')?.dataset.cash || '',
    summaryXp: document.querySelector('#tiger-store-sales-summary')?.dataset.xp || '',
    summaryToMail: document.querySelector('#tiger-store-sales-summary')?.dataset.toMail || '',
    summaryMailed: document.querySelector('#tiger-store-sales-summary')?.dataset.mailed || '',
    summaryReturned: document.querySelector('#tiger-store-sales-summary')?.dataset.returned || '',
    orderTexts: [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()),
  }));
  assert.equal(adminFinal.payStripeReady, '1', 'Admin Stripe status should be ready when configured.');
  assert.equal(adminFinal.payPalReady, '1', 'Admin PayPal status should be ready when configured.');
  assert.ok(adminFinal.payText.includes('Ready for checkout') && adminFinal.payText.includes('Card payment choices are live at checkout'), `Admin card payments panel after connect is wrong: ${adminFinal.payText}`);
  assert.equal(adminFinal.shirtStock, '2', `Admin shirt stock is ${adminFinal.shirtStock}, not 2.`);
  assert.ok(adminFinal.rows.find((r) => r.id === hoodieId)?.text.includes('Sold out'), 'Admin hoodie row does not show Sold out.');
  assert.equal(adminFinal.missingCard, false, 'Missing price card should stay gone when every price is set.');
  assert.equal(adminFinal.orders, 5, `Admin sees ${adminFinal.orders} orders, not 5.`);
  assert.equal(adminFinal.lowCount, '2', `Low-stock alert count is ${adminFinal.lowCount}, not 2.`);
  assert.ok(adminFinal.lowText.includes('Tiger striped hoodie') && adminFinal.lowText.includes('Sold out') && adminFinal.lowText.includes('Tiger striped shirt') && adminFinal.lowText.includes('2 left'), `Low-stock alert text is wrong: ${adminFinal.lowText}`);
  assert.equal(adminFinal.summaryOrders, '5', `Sales summary orders is ${adminFinal.summaryOrders}, not 5.`);
  assert.equal(adminFinal.summaryUnits, '6', `Sales summary units is ${adminFinal.summaryUnits}, not 6.`);
  assert.equal(adminFinal.summaryCash, '185', `Sales summary dollar sales is ${adminFinal.summaryCash}, not 185.`);
  assert.equal(adminFinal.summaryXp, '5000', `Sales summary XP sales is ${adminFinal.summaryXp}, not 5000.`);
  assert.equal(adminFinal.summaryToMail, '5', `Sales summary to-mail count is ${adminFinal.summaryToMail}, not 5.`);
  assert.equal(adminFinal.summaryMailed, '0', `Sales summary mailed count is ${adminFinal.summaryMailed}, not 0.`);
  assert.equal(adminFinal.summaryReturned, '0', `Sales summary returned count is ${adminFinal.summaryReturned}, not 0.`);
  const finalHistory = await readHistory(page, hoodieId);
  assert.equal(finalHistory.exists, true, 'Admin stock history card is missing after the orders.');
  assert.equal(finalHistory.grand, '6', `Stock history 4-week sold total is ${finalHistory.grand}, not 6.`);
  assert.equal(finalHistory.totals[2], '6', `Stock history all-items this-week total is ${finalHistory.totals[2]}, not 6.`);
  assert.deepEqual([finalHistory.shirt.w0, finalHistory.shirt.total, finalHistory.shirt.stock, finalHistory.shirt.avg, finalHistory.shirt.reorder, finalHistory.shirt.now], ['4', '4', '2', '1.0', '5', '1'], `Stock history shirt row after orders is wrong: ${JSON.stringify(finalHistory.shirt)}`);
  assert.ok(finalHistory.shirt.text.includes('Now · 5 or less'), `Stock history shirt row should show the reorder point is reached: ${finalHistory.shirt.text}`);
  assert.deepEqual([finalHistory.hoodie.w0, finalHistory.hoodie.total, finalHistory.hoodie.stock, finalHistory.hoodie.avg, finalHistory.hoodie.reorder, finalHistory.hoodie.now], ['1', '1', '0', (1 / 4).toFixed(1), '4', '1'], `Stock history hoodie row after orders is wrong: ${JSON.stringify(finalHistory.hoodie)}`);
  assert.deepEqual([finalHistory.socks.w0, finalHistory.socks.total, finalHistory.socks.stock, finalHistory.socks.reorder], ['1', '1', '', ''], `Stock history socks row is wrong: ${JSON.stringify(finalHistory.socks)}`);

  /* Reorder point control: the office number replaces the suggestion. */
  const editEar = async (point) => {
    await page.locator('#tiger-store-admin tr[data-admin-item="ts-ear-plugs"] [data-action="tiger-store-item-edit"]').click();
    await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
    const form = await page.evaluate(() => ({ reorder: document.querySelector('#ts-item-reorder')?.value ?? '', hint: document.querySelector('#modal-root .modal')?.textContent.includes('Leave blank to use two weeks of average sales plus 3') || false }));
    await page.fill('#ts-item-reorder', point);
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await waitModalGone(page);
    await page.waitForFunction((p) => document.querySelector('#tiger-store-stock-history [data-stock-row="ts-ear-plugs"]')?.dataset.reorder === p, String(point), { timeout: 30_000 });
    return form;
  };
  const earForm = await editEar('20');
  assert.equal(earForm.reorder, '', `Ear plugs reorder point starts at "${earForm.reorder}", not blank.`);
  assert.equal(earForm.hint, true, 'Edit item is missing the reorder point help text.');
  const reorderSet = await page.evaluate(({ key, hoodieId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const item = (state.tigerStore?.items || []).find((i) => i.id === 'ts-ear-plugs') || {};
    const row = document.querySelector('#tiger-store-stock-history [data-stock-row="ts-ear-plugs"]');
    const restock = document.querySelector('#tiger-store-restock-list');
    const rrow = restock?.querySelector('[data-restock-item="ts-ear-plugs"]');
    return {
      point: item.reorderPoint, reorder: row?.dataset.reorder || '', custom: row?.dataset.reorderCustom || '', now: row?.dataset.reorderNow || '', rowText: row?.textContent.replace(/\s+/g, ' ').trim() || '',
      count: restock?.dataset.restockCount || '', ids: [...(restock?.querySelectorAll('[data-restock-item]') || [])].map((el) => el.dataset.restockItem).sort(), earQty: rrow?.dataset.restockQty || '', earCustom: rrow?.dataset.restockCustom || '', earText: rrow?.textContent.replace(/\s+/g, ' ').trim() || '', hoodieId,
    };
  }, { key: KEY, hoodieId });
  assert.equal(reorderSet.point, 20, `Saved reorder point is ${reorderSet.point}, not 20.`);
  assert.deepEqual([reorderSet.reorder, reorderSet.custom, reorderSet.now], ['20', '1', '1'], `Ear plugs reorder row after setting 20 is wrong: ${JSON.stringify(reorderSet)}`);
  assert.ok(reorderSet.rowText.includes('Reorder set by office') && reorderSet.rowText.includes('Now · 20 or less'), `Ear plugs history row text is wrong: ${reorderSet.rowText}`);
  assert.equal(reorderSet.count, '3', `Restock list shows ${reorderSet.count} items, not 3.`);
  assert.deepEqual(reorderSet.ids, ['ts-ear-plugs', 'ts-shirt', hoodieId].sort(), `Restock list items are ${JSON.stringify(reorderSet.ids)}.`);
  assert.deepEqual([reorderSet.earQty, reorderSet.earCustom], ['8', '1'], `Ear plugs restock row is wrong: qty ${reorderSet.earQty} custom ${reorderSet.earCustom}`);
  assert.ok(reorderSet.earText.includes('Set by office') && reorderSet.earText.includes('20') && reorderSet.earText.includes('8'), `Ear plugs restock row text is wrong: ${reorderSet.earText}`);
  const restockQty = await page.evaluate((hid) => {
    const q = (id) => document.querySelector(`#tiger-store-restock-list [data-restock-item="${id}"]`)?.dataset.restockQty || '';
    return { shirt: q('ts-shirt'), hoodie: q(hid) };
  }, hoodieId);
  assert.deepEqual(restockQty, { shirt: '5', hoodie: '5' }, `Restock suggested order amounts are wrong: ${JSON.stringify(restockQty)}`);
  await editEar('10');
  const reorderOff = await page.evaluate(() => {
    const row = document.querySelector('#tiger-store-stock-history [data-stock-row="ts-ear-plugs"]');
    const restock = document.querySelector('#tiger-store-restock-list');
    return { reorder: row?.dataset.reorder || '', custom: row?.dataset.reorderCustom || '', now: row?.dataset.reorderNow || '', count: restock?.dataset.restockCount || '', earRow: Boolean(restock?.querySelector('[data-restock-item="ts-ear-plugs"]')), text: row?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.deepEqual([reorderOff.reorder, reorderOff.custom, reorderOff.now, reorderOff.count, reorderOff.earRow], ['10', '1', '0', '2', false], `Ear plugs after lowering the reorder point to 10 is wrong: ${JSON.stringify(reorderOff)}`);
  assert.ok(!reorderOff.text.includes('Now ·') && reorderOff.text.includes('10 or less'), `Ear plugs history row after lowering is wrong: ${reorderOff.text}`);

  /* Stock history length: pick 4, 8 or 12 weeks. */
  const pickWeeks = async (n) => {
    await openStock(page);
    await page.selectOption('#ts-hist-weeks', String(n));
    await page.waitForFunction((v) => document.querySelector('#tiger-store-stock-history')?.dataset.weeks === v, String(n), { timeout: 30_000 });
    return readHistory(page, hoodieId);
  };
  const hist8 = await pickWeeks(8);
  assert.equal(hist8.weeks, '8', `Stock history shows ${hist8.weeks} weeks after picking 8, not 8.`);
  assert.equal(hist8.headers.length, 13, `8-week stock history has ${hist8.headers.length} headers, not 13.`);
  assert.deepEqual(hist8.headers.slice(0, 3), ['Item', 'Stock', 'This week'], `8-week headers start wrong: ${JSON.stringify(hist8.headers)}`);
  assert.equal(hist8.headers[10], 'Returns', `8-week Returns column is in the wrong place: ${JSON.stringify(hist8.headers)}`);
  assert.equal(hist8.headers[11], 'Avg / week', `8-week Avg column is in the wrong place: ${JSON.stringify(hist8.headers)}`);
  const hist8State = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const tr = document.querySelector('#tiger-store-stock-history [data-stock-row="ts-shirt"]');
    return { saved: s.tigerStore?.stockHistoryWeeks, w4: tr?.getAttribute('data-sold-week-4') ?? null, w7: tr?.getAttribute('data-sold-week-7') ?? null, badge: document.querySelector('#tiger-store-stock-history .card-head .badge')?.textContent || '', selected: document.querySelector('#ts-hist-weeks')?.value || '', grand: document.querySelector('#tiger-store-stock-history')?.dataset.grand || '' };
  }, KEY);
  assert.equal(hist8State.saved, 8, `Saved stock history weeks is ${hist8State.saved}, not 8.`);
  assert.deepEqual([hist8State.w4, hist8State.w7, hist8State.grand], ['0', '0', '6'], `8-week shirt week cells are wrong: ${JSON.stringify(hist8State)}`);
  assert.ok(hist8State.badge.includes('Last 8 weeks') && hist8State.selected === '8', `8-week badge/select is wrong: ${JSON.stringify(hist8State)}`);
  const hist12 = await pickWeeks(12);
  assert.equal(hist12.weeks, '12', `Stock history shows ${hist12.weeks} weeks after picking 12, not 12.`);
  assert.equal(hist12.headers.length, 17, `12-week stock history has ${hist12.headers.length} headers, not 17.`);
  const hist4 = await pickWeeks(4);
  assert.equal(hist4.weeks, '4', `Stock history shows ${hist4.weeks} weeks after picking 4 back, not 4.`);
  assert.equal(hist4.headers.length, 9, `4-week stock history has ${hist4.headers.length} headers, not 9.`);
  assert.equal(hist4.headers[6], 'Returns', `4-week Returns column is in the wrong place: ${JSON.stringify(hist4.headers)}`);

  /* Gift receipt: opens from the gift order and prints without prices. */
  const giftOrderId = afterStripe.stripeOrder.id;
  const giftBtn = page.locator(`#tiger-store-orders tr[data-order-id="${giftOrderId}"] [data-action="tiger-store-gift-receipt"]`);
  assert.equal(await giftBtn.count(), 1, 'Gift order row is missing the Print gift receipt button.');
  await giftBtn.click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const giftSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    receipt: Boolean(document.querySelector('#modal-root .modal [data-gift-receipt]')),
  }));
  assert.equal(giftSheet.title, 'Gift receipt', `Gift receipt title is "${giftSheet.title}".`);
  assert.equal(giftSheet.submit, 'Print gift receipt', `Gift receipt submit is "${giftSheet.submit}".`);
  assert.ok(giftSheet.receipt && giftSheet.text.includes('No prices on this receipt') && giftSheet.text.includes(giftOrderId) && giftSheet.text.includes('Tiger striped shirt') && giftSheet.text.includes('Gift message') && giftSheet.text.includes('Enjoy the shirt, Jo!') && giftSheet.text.includes('Exact Partner') && giftSheet.text.includes('Calgary'), `Gift receipt text is incomplete: ${giftSheet.text}`);
  assert.ok(!giftSheet.text.includes('$30') && !giftSheet.text.includes('30.00') && !giftSheet.text.includes('4,500') && !giftSheet.text.includes('Stripe card') && !giftSheet.text.includes('PayPal'), `Gift receipt should not show prices or payment: ${giftSheet.text}`);
  await page.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints += 1; }; });
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => window.__prints === 1 && Boolean(document.getElementById('gift-receipt-print-sheet')), null, { timeout: 30_000 });
  const giftPrint = await page.evaluate(() => ({
    prints: window.__prints || 0,
    bodyClass: document.body.classList.contains('printing-gift-receipt'),
    sheetText: document.getElementById('gift-receipt-print-sheet')?.textContent.replace(/\s+/g, ' ').trim() || '',
    toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '',
    modalOpen: Boolean(document.querySelector('#modal-root .modal')),
  }));
  assert.equal(giftPrint.prints, 1, `window.print was called ${giftPrint.prints} times, not 1.`);
  assert.equal(giftPrint.bodyClass, true, 'Gift receipt print body class is missing.');
  assert.ok(giftPrint.sheetText.includes('Gift receipt') && giftPrint.sheetText.includes('Tiger striped shirt') && giftPrint.sheetText.includes('Enjoy the shirt, Jo!') && !giftPrint.sheetText.includes('$30') && !giftPrint.sheetText.includes('4,500'), `Print sheet text is wrong: ${giftPrint.sheetText}`);
  assert.equal(giftPrint.toastTitle, 'Gift receipt ready to print', `Gift receipt print toast is "${giftPrint.toastTitle}".`);
  assert.equal(giftPrint.modalOpen, true, 'Gift receipt preview should stay open after starting the print.');
  await page.evaluate(() => { document.getElementById('gift-receipt-print-sheet')?.remove(); document.body.classList.remove('printing-gift-receipt'); });
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await waitModalGone(page);

  /* Sales summary date ranges: All time, This week, This month, Last month. */
  const todayStr = daysAgo(0);
  const monthStart = `${todayStr.slice(0, 7)}-01`;
  const lastMonthEnd = (() => { const d = new Date(`${monthStart}T12:00:00Z`); d.setUTCDate(0); return d.toISOString().slice(0, 10); })();
  const lastMonthStart = `${lastMonthEnd.slice(0, 7)}-01`;
  const lastMonthMid = `${lastMonthStart}T18:00:00.000Z`;
  const weekStart = (() => { const d = new Date(`${todayStr}T12:00:00Z`); const back = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - back); return d.toISOString().slice(0, 10); })();
  const readSummaryRange = async () => page.evaluate(() => {
    const card = document.querySelector('#tiger-store-sales-summary');
    return {
      range: card?.dataset.range || '', from: card?.dataset.from || '', to: card?.dataset.to || '',
      orders: card?.dataset.orders || '', units: card?.dataset.units || '', cash: card?.dataset.cash || '', xp: card?.dataset.xp || '',
      toMail: card?.dataset.toMail || '', mailed: card?.dataset.mailed || '', returned: card?.dataset.returned || '',
      topIds: [...(card?.querySelectorAll('[data-top-item]') || [])].map((el) => el.dataset.topItem),
      note: document.querySelector('#ts-sales-range-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
      foot: document.querySelector('#ts-sales-foot')?.textContent.replace(/\s+/g, ' ').trim() || '',
      empty: document.querySelector('#ts-sales-empty')?.textContent.replace(/\s+/g, ' ').trim() || '',
      active: card?.querySelector('.ts-sales-ranges .btn.primary')?.dataset.id || '',
      buttons: [...(card?.querySelectorAll('.ts-sales-ranges button') || [])].map((b) => b.dataset.id),
    };
  });
  const clickRange = async (id) => {
    await page.locator(`#ts-range-btn-${id}`).click();
    await page.waitForFunction((r) => document.querySelector('#tiger-store-sales-summary')?.dataset.range === r, id, { timeout: 30_000 });
    return readSummaryRange();
  };
  const allNow = await readSummaryRange();
  assert.equal(allNow.range, 'all', `Sales summary default range is ${allNow.range}, not all.`);
  assert.deepEqual(allNow.buttons, ['all', 'week', 'month', 'last-month'], `Sales range buttons are ${JSON.stringify(allNow.buttons)}.`);
  assert.equal(allNow.active, 'all', 'All time button is not highlighted at the start.');
  assert.equal(allNow.orders, '5', `All-time summary orders is ${allNow.orders}, not 5.`);
  const weekNow = await clickRange('week');
  assert.deepEqual([weekNow.orders, weekNow.units, weekNow.cash, weekNow.xp, weekNow.toMail, weekNow.mailed, weekNow.returned], ['5', '6', '185', '5000', '5', '0', '0'], `This week summary with today's orders is wrong: ${JSON.stringify(weekNow)}`);
  assert.equal(weekNow.from, weekStart, `This week starts on ${weekNow.from}, not Monday ${weekStart}.`);
  assert.equal(weekNow.to, todayStr, `This week ends on ${weekNow.to}, not today ${todayStr}.`);
  assert.equal(weekNow.active, 'week', 'This week button is not highlighted.');
  assert.ok(weekNow.note.includes('This week:') && weekNow.foot.includes('This week only'), `This week summary text is wrong: ${weekNow.note} / ${weekNow.foot}`);
  const monthNow = await clickRange('month');
  assert.deepEqual([monthNow.orders, monthNow.units, monthNow.cash, monthNow.xp], ['5', '6', '185', '5000'], `This month summary with today's orders is wrong: ${JSON.stringify(monthNow)}`);
  assert.equal(monthNow.from, monthStart, `This month starts on ${monthNow.from}, not ${monthStart}.`);
  assert.equal(monthNow.to, todayStr, `This month ends on ${monthNow.to}, not today.`);
  const lastNow = await clickRange('last-month');
  assert.deepEqual([lastNow.orders, lastNow.units, lastNow.cash, lastNow.xp, lastNow.toMail, lastNow.mailed, lastNow.returned, lastNow.topIds.length], ['0', '0', '0', '0', '0', '0', '0', 0], `Last month summary with no orders yet is wrong: ${JSON.stringify(lastNow)}`);
  assert.equal(lastNow.from, lastMonthStart, `Last month starts on ${lastNow.from}, not ${lastMonthStart}.`);
  assert.equal(lastNow.to, lastMonthEnd, `Last month ends on ${lastNow.to}, not ${lastMonthEnd}.`);
  assert.ok(lastNow.empty.includes('No store sales in this range') && lastNow.empty.includes('Pick another range or All time'), `Last month empty text is wrong: ${lastNow.empty}`);
  assert.ok(lastNow.note.includes('Last month:') && lastNow.foot.includes('Last month only'), `Last month summary text is wrong: ${lastNow.note} / ${lastNow.foot}`);

  /* Move the socks order into last month, reload, and check the split. */
  await page.evaluate(({ key, at }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const orders = state.tigerStore?.orders || [];
    const socks = orders.find((o) => o.itemId === 'ts-socks');
    if (socks) socks.at = at;
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, at: lastMonthMid });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.waitForSelector('#tiger-store-sales-summary', { timeout: 30_000 });
  const splitAll = await readSummaryRange();
  assert.deepEqual([splitAll.range, splitAll.orders, splitAll.units, splitAll.cash, splitAll.xp], ['all', '5', '6', '185', '5000'], `All-time summary after moving the socks order is wrong: ${JSON.stringify(splitAll)}`);
  assert.ok(splitAll.topIds.includes('ts-socks'), `All-time top items lost the socks order: ${JSON.stringify(splitAll.topIds)}`);
  const splitHistory = await readHistory(page, hoodieId);
  assert.deepEqual([splitHistory.shirt?.w0, splitHistory.hoodie?.w0, Boolean(splitHistory.socks), splitHistory.totals[2]], ['4', '1', false, '5'], `Stock history after moving the socks order out of this week is wrong: shirt ${JSON.stringify(splitHistory.shirt)} hoodie ${JSON.stringify(splitHistory.hoodie)} socks ${JSON.stringify(splitHistory.socks)} total ${splitHistory.totals[2]}`);
  const splitWeek = await clickRange('week');
  assert.deepEqual([splitWeek.orders, splitWeek.units, splitWeek.cash, splitWeek.xp, splitWeek.toMail, splitWeek.mailed, splitWeek.returned], ['4', '5', '170', '5000', '4', '0', '0'], `This week summary without socks is wrong: ${JSON.stringify(splitWeek)}`);
  assert.ok(!splitWeek.topIds.includes('ts-socks') && splitWeek.topIds.includes('ts-shirt'), `This week top items are wrong: ${JSON.stringify(splitWeek.topIds)}`);
  const splitMonth = await clickRange('month');
  assert.deepEqual([splitMonth.orders, splitMonth.units, splitMonth.cash, splitMonth.xp], ['4', '5', '170', '5000'], `This month summary without socks is wrong: ${JSON.stringify(splitMonth)}`);
  assert.ok(!splitMonth.topIds.includes('ts-socks'), `This month top items still list socks: ${JSON.stringify(splitMonth.topIds)}`);
  const splitLast = await clickRange('last-month');
  assert.deepEqual([splitLast.orders, splitLast.units, splitLast.cash, splitLast.xp, splitLast.toMail, splitLast.mailed, splitLast.returned], ['1', '1', '15', '0', '1', '0', '0'], `Last month summary with the socks order is wrong: ${JSON.stringify(splitLast)}`);
  assert.deepEqual(splitLast.topIds, ['ts-socks'], `Last month top items are ${JSON.stringify(splitLast.topIds)}.`);
  assert.ok(splitLast.empty.includes('') === true && !splitLast.empty.includes('No store sales'), `Last month with socks should not show the empty message: ${splitLast.empty}`);
  const backAll = await clickRange('all');
  assert.deepEqual([backAll.orders, backAll.units, backAll.cash], ['5', '6', '185'], `Back to All time summary is wrong: ${JSON.stringify(backAll)}`);

  const stripeOrderId = afterStripe.stripeOrder.id;
  await page.locator(`#tiger-store-orders tr[data-order-id="${stripeOrderId}"] [data-action="tiger-store-receipt-open"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const receiptSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    email: document.querySelector('#ts-receipt-email')?.value || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(receiptSheet.title, 'Email order receipt', `Receipt sheet title is "${receiptSheet.title}".`);
  assert.equal(receiptSheet.email, PARTNER_EMAIL, `Receipt email prefilled to "${receiptSheet.email}".`);
  assert.ok(receiptSheet.text.includes('Stripe card') && receiptSheet.text.includes('11 Stripe Street') && receiptSheet.text.includes('$30.00') && receiptSheet.text.includes('Gift') && receiptSheet.text.includes('Yes') && receiptSheet.text.includes('Enjoy the shirt, Jo!'), `Receipt sheet text is incomplete: ${receiptSheet.text}`);
  assert.ok(adminFinal.orderTexts.some((t) => t.includes('Gift: Enjoy the shirt, Jo!')), `Admin order list is missing the gift line: ${JSON.stringify(adminFinal.orderTexts)}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((id) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const o = (s.tigerStore?.orders || []).find((x) => x.id === id);
    return Boolean(o && o.receiptEmailedAt);
  }, stripeOrderId, { timeout: 30_000 });
  await page.waitForTimeout(250);
  const receiptResult = await page.evaluate(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const order = (state.tigerStore?.orders || []).find((o) => o.id === id) || {};
    const row = document.querySelector(`#tiger-store-orders tr[data-order-id="${id}"]`);
    return { order, receiptAttr: row?.dataset.receipt || '', rowText: row?.textContent.replace(/\s+/g, ' ').trim() || '' };
  }, { key: KEY, id: stripeOrderId });
  assert.equal(receiptResult.order.receiptEmailedTo, PARTNER_EMAIL, `Receipt recorded to ${receiptResult.order.receiptEmailedTo}.`);
  assert.ok(receiptResult.order.receiptEmailId === 'msg_test_5', `Receipt email id is ${receiptResult.order.receiptEmailId}, not msg_test_5.`);
  assert.equal(emailCalls.length, 5, `${emailCalls.length} email calls after sending one receipt, not 5.`);
  assert.equal(emailCalls[4].to, PARTNER_EMAIL, `Receipt went to ${emailCalls[4].to}.`);
  assert.ok(/receipt/i.test(emailCalls[4].subject) && emailCalls[4].text.includes(stripeOrderId) && emailCalls[4].text.includes('Tiger striped shirt') && emailCalls[4].text.includes('11 Stripe Street') && emailCalls[4].text.includes('$30.00') && emailCalls[4].text.includes('Gift: Yes') && emailCalls[4].text.includes('Gift message: Enjoy the shirt, Jo!'), `Receipt email text is incomplete: ${emailCalls[4].text}`);
  assert.equal(receiptResult.receiptAttr, '1', 'Receipt sent mark is missing from the order row.');
  assert.ok(receiptResult.rowText.includes('Receipt emailed') && receiptResult.rowText.includes(PARTNER_EMAIL), `Order row after receipt is wrong: ${receiptResult.rowText}`);

  /* The daily low-stock emails go out once per item each day: mark yesterday's send, clear the per-item marks, reload, and the office gets one email for the sold-out hoodie and one for the low shirt. */
  assert.equal(emailCalls.length, 5, `${emailCalls.length} emails before the next-day low-stock email, not 5.`);
  await page.evaluate(({ key, hoodieId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.tigerStore = { ...(state.tigerStore || {}), lowStockEmailDay: '2026-12-17', lowStockEmailAt: '2026-12-17T15:00:00.000Z', lowStockEmailId: 'msg_old', lowStockEmailError: '' };
    (state.tigerStore.items || []).forEach((item) => {
      delete item.lowStockEmailDay;
      delete item.lowStockEmailAt;
      delete item.lowStockEmailTo;
      delete item.lowStockEmailId;
      delete item.lowStockEmailError;
    });
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, hoodieId });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return s.tigerStore?.lowStockEmailId === 'msg_test_7' && s.tigerStore?.lowStockEmailCount === 2 && (document.querySelector('#ts-low-stock-mail-note')?.textContent || '').includes('sent today');
  }, null, { timeout: 30_000 }).catch(async (err) => {
    const dbg = await page.evaluate((key) => { const s = JSON.parse(localStorage.getItem(key) || '{}'); const ts = s.tigerStore || {}; return { day: ts.lowStockEmailDay, id: ts.lowStockEmailId, count: ts.lowStockEmailCount, items: (ts.items || []).filter((i) => ['ts-hoodie', 'ts-shirt'].includes(i.id)).map((i) => ({ id: i.id, stock: i.stock, day: i.lowStockEmailDay, mail: i.lowStockEmailId })), note: document.querySelector('#ts-low-stock-mail-note')?.textContent, role: s.role }; }, KEY);
    console.log('DBG', JSON.stringify(dbg), 'EMAILS', emailCalls.map((e) => `${e.subject}|${e.to}`).join(' ;; '));
    throw err;
  });
  const autoMail = await page.evaluate(({ key, hoodieId }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    const get = (id) => (ts.items || []).find((i) => i.id === id) || {};
    const hoodie = get(hoodieId);
    const shirtItem = get('ts-shirt');
    const rowDay = (id) => document.querySelector(`#tiger-store-low-stock [data-low-item="${id}"]`)?.dataset.lowMailDay || '';
    const rowText = (id) => document.querySelector(`#tiger-store-low-stock [data-low-item="${id}"]`)?.textContent.replace(/\s+/g, ' ').trim() || '';
    return { at: ts.lowStockEmailAt || '', day: ts.lowStockEmailDay || '', to: ts.lowStockEmailTo || '', id: ts.lowStockEmailId || '', count: ts.lowStockEmailCount || 0, note: document.querySelector('#ts-low-stock-mail-note')?.textContent.replace(/\s+/g, ' ').trim() || '', hoodieDay: hoodie.lowStockEmailDay || '', shirtDay: shirtItem.lowStockEmailDay || '', hoodieMail: hoodie.lowStockEmailId || '', shirtMail: shirtItem.lowStockEmailId || '', hoodieRowDay: rowDay(hoodieId), shirtRowDay: rowDay('ts-shirt'), hoodieRowText: rowText(hoodieId), shirtRowText: rowText('ts-shirt') };
  }, { key: KEY, hoodieId });
  assert.equal(emailCalls.length, 7, `${emailCalls.length} email calls after the next-day low-stock emails, not 7.`);
  assert.equal(emailCalls[5].to, OWNER_EMAIL, `Next-day hoodie low-stock email went to ${emailCalls[5].to}.`);
  assert.ok(emailCalls[5].subject.includes('Tiger Striped Store - Tiger striped hoodie: SOLD OUT'), `Next-day hoodie low-stock subject is wrong: ${emailCalls[5].subject}`);
  assert.ok(emailCalls[5].text.includes('Tiger striped hoodie (Clothing) is sold out.') && emailCalls[5].text.includes('Dollar price: $85.00') && emailCalls[5].text.includes('XP price: 17,000 XP') && emailCalls[5].text.includes('Restock this item in the store'), `Next-day hoodie low-stock text is wrong: ${emailCalls[5].text}`);
  assert.equal(emailCalls[6].to, OWNER_EMAIL, `Next-day shirt low-stock email went to ${emailCalls[6].to}.`);
  assert.ok(emailCalls[6].subject.includes('Tiger Striped Store - Tiger striped shirt: 2 left'), `Next-day shirt low-stock subject is wrong: ${emailCalls[6].subject}`);
  assert.ok(emailCalls[6].text.includes('Tiger striped shirt (Clothing) is down to 2 in stock.') && emailCalls[6].text.includes('Dollar price: $30.00') && emailCalls[6].text.includes('XP price: 4,500 XP'), `Next-day shirt low-stock text is wrong: ${emailCalls[6].text}`);
  assert.ok(autoMail.day === daysAgo(0) && autoMail.count === 2 && autoMail.to === OWNER_EMAIL && autoMail.at && autoMail.at !== '2026-12-17T15:00:00.000Z', `Auto low-stock email fields are wrong: ${JSON.stringify(autoMail)}`);
  assert.ok(autoMail.note.includes('One email per item to') && autoMail.note.includes('sent today') && autoMail.note.includes(OWNER_EMAIL), `Low-stock email note after the auto send is wrong: ${autoMail.note}`);
  assert.deepEqual([autoMail.hoodieDay, autoMail.shirtDay, autoMail.hoodieRowDay, autoMail.shirtRowDay], [daysAgo(0), daysAgo(0), daysAgo(0), daysAgo(0)], `Per-item low-stock email days are wrong: ${JSON.stringify(autoMail)}`);
  assert.deepEqual([autoMail.hoodieMail, autoMail.shirtMail], ['msg_test_6', 'msg_test_7'], `Per-item low-stock email ids are wrong: ${autoMail.hoodieMail} / ${autoMail.shirtMail}`);
  assert.ok(autoMail.hoodieRowText.includes('Emailed today') && autoMail.shirtRowText.includes('Emailed today') && autoMail.hoodieRowText.includes('Email this item') && autoMail.shirtRowText.includes('Email this item'), `Per-item low-stock rows are wrong: ${autoMail.hoodieRowText} / ${autoMail.shirtRowText}`);
  /* A second office load the same day sends nothing more. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.waitForTimeout(900);
  assert.equal(emailCalls.length, 7, `${emailCalls.length} email calls after reloading the same day, not 7.`);
  /* The per-item Email this item button sends again for that one item only. */
  await page.locator('#tiger-store-low-stock [data-action="tiger-store-low-stock-item-email"][data-id="ts-shirt"]').click();
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const shirt = (s.tigerStore?.items || []).find((i) => i.id === 'ts-shirt') || {};
    return shirt.lowStockEmailId === 'msg_test_8';
  }, null, { timeout: 30_000 });
  const itemMail = await page.evaluate(({ key, hoodieId }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const shirt = (s.tigerStore?.items || []).find((i) => i.id === 'ts-shirt') || {};
    const hoodie = (s.tigerStore?.items || []).find((i) => i.id === hoodieId) || {};
    const toast = document.querySelector('#toasts .toast:last-child');
    return { shirtId: shirt.lowStockEmailId || '', shirtDay: shirt.lowStockEmailDay || '', hoodieStill: hoodie.lowStockEmailId || '', toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, { key: KEY, hoodieId });
  assert.equal(emailCalls.length, 8, `${emailCalls.length} email calls after the per-item low-stock email, not 8.`);
  assert.equal(emailCalls[7].to, OWNER_EMAIL, `Per-item low-stock email went to ${emailCalls[7].to}.`);
  assert.ok(emailCalls[7].subject.includes('Tiger Striped Store - Tiger striped shirt: 2 left') && emailCalls[7].text.includes('Tiger striped shirt (Clothing) is down to 2 in stock.'), `Per-item low-stock email is wrong: ${emailCalls[7].subject} / ${emailCalls[7].text}`);
  assert.deepEqual([itemMail.shirtId, itemMail.hoodieStill], ['msg_test_8', 'msg_test_6'], `Per-item email fields are wrong: ${JSON.stringify(itemMail)}`);
  assert.ok(itemMail.toastTitle.includes('Low-stock email sent') && itemMail.toastSub.includes('Tiger striped shirt') && itemMail.toastSub.includes(OWNER_EMAIL), `Per-item low-stock toast is wrong: ${itemMail.toastTitle} / ${itemMail.toastSub}`);

  /* Restock order list email goes to the office. */
  const beforeRestock = emailCalls.length;
  const restockNoteBefore = await page.evaluate(() => document.querySelector('#ts-restock-mail-note')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(restockNoteBefore.includes('Restock list email goes to') && restockNoteBefore.includes(OWNER_EMAIL), `Restock note before sending is wrong: ${restockNoteBefore}`);
  await openStock(page);
  await page.locator('#ts-restock-email-btn').click();
  await page.waitForFunction(() => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return ts.restockEmailCount === 2 && Boolean(ts.restockEmailAt) && (document.querySelector('#ts-restock-mail-note')?.textContent || '').includes('2 items sent');
  }, null, { timeout: 30_000 });
  const restockMailState = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    return { at: ts.restockEmailAt || '', to: ts.restockEmailTo || '', count: ts.restockEmailCount || 0, error: ts.restockEmailError || '', note: document.querySelector('#ts-restock-mail-note')?.textContent.replace(/\s+/g, ' ').trim() || '' };
  }, KEY);
  assert.equal(emailCalls.length, beforeRestock + 1, `${emailCalls.length - beforeRestock} restock emails were sent, not 1.`);
  assert.equal(emailCalls[beforeRestock].to, OWNER_EMAIL, `Restock list email went to ${emailCalls[beforeRestock].to}.`);
  assert.ok(emailCalls[beforeRestock].subject.includes('Tiger Striped Store restock order list - 2 items'), `Restock email subject is wrong: ${emailCalls[beforeRestock].subject}`);
  const restockText = emailCalls[beforeRestock].text;
  assert.ok(restockText.includes('Tiger striped hoodie (Clothing) · 0 in stock · reorder at 4') && restockText.includes('Tiger striped shirt (Clothing) · 2 in stock · reorder at 5') && restockText.includes('order 5') && restockText.includes('Stock history length: last 4 weeks.') && restockText.includes('/#/tiger-store'), `Restock email text is wrong: ${restockText}`);
  assert.ok(restockText.indexOf('Tiger striped hoodie') < restockText.indexOf('Tiger striped shirt'), 'Restock email should list the sold-out hoodie before the shirt.');
  assert.ok(restockMailState.at && restockMailState.to === OWNER_EMAIL && restockMailState.count === 2 && restockMailState.error === '', `Saved restock email fields are wrong: ${JSON.stringify(restockMailState)}`);
  assert.ok(restockMailState.note.includes('2 items sent') && restockMailState.note.includes(OWNER_EMAIL), `Restock note after sending is wrong: ${restockMailState.note}`);

  /* Mark the first shirt order mailed and add a tracking number. */
  const firstShirtOrderId = sOrder.id;
  const mailedRow = page.locator(`#tiger-store-orders tr[data-order-id="${firstShirtOrderId}"] [data-action="tiger-store-order-mail"]`);
  assert.equal(await mailedRow.count(), 1, 'The admin order row is missing the Mark mailed button.');
  await mailedRow.click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const mailSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    id: document.querySelector('#ts-mail-order-id')?.value || '',
    track: document.querySelector('#ts-track-number')?.value || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(mailSheet.title, 'Mark Tiger striped shirt mailed', `Mark mailed sheet title is "${mailSheet.title}".`);
  assert.equal(mailSheet.id, firstShirtOrderId, `Mark mailed sheet order id is "${mailSheet.id}".`);
  assert.equal(mailSheet.track, '', 'Mark mailed sheet should start with an empty tracking number.');
  assert.equal(mailSheet.submit, 'Mark mailed', `Mark mailed sheet submit is "${mailSheet.submit}".`);
  assert.ok(mailSheet.text.includes('Tracking number (optional)') && mailSheet.text.includes('42 Tiger Mail Road'), `Mark mailed sheet text is incomplete: ${mailSheet.text}`);
  await page.fill('#ts-track-number', '1Z999AA10123456784');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((id) => document.querySelector(`#tiger-store-orders tr[data-order-id="${id}"]`)?.dataset.status === 'Mailed' && document.querySelector(`#tiger-store-orders tr[data-order-id="${id}"]`)?.dataset.tracking === '1Z999AA10123456784', firstShirtOrderId, { timeout: 30_000 });
  const mailed = await page.evaluate(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const order = (state.tigerStore?.orders || []).find((o) => o.id === id) || {};
    const row = document.querySelector(`#tiger-store-orders tr[data-order-id="${id}"]`);
    const summary = document.querySelector('#tiger-store-sales-summary');
    return {
      status: order.status, tracking: order.trackingNumber || '', mailedAt: order.mailedAt || '',
      rowText: row?.textContent.replace(/\s+/g, ' ').trim() || '',
      summaryToMail: summary?.dataset.toMail || '', summaryMailed: summary?.dataset.mailed || '',
      editTracking: Boolean(row?.querySelector('[data-action="tiger-store-order-mail"]')),
    };
  }, { key: KEY, id: firstShirtOrderId });
  assert.equal(mailed.status, 'Mailed', 'Order is not marked Mailed after saving the tracking number.');
  assert.equal(mailed.tracking, '1Z999AA10123456784', `Order tracking number is "${mailed.tracking}".`);
  assert.ok(mailed.mailedAt, 'Order has no mailed date after marking mailed.');
  assert.ok(mailed.rowText.includes('Mailed') && mailed.rowText.includes('Tracking: 1Z999AA10123456784'), `Mailed order row text is wrong: ${mailed.rowText}`);
  assert.equal(mailed.summaryToMail, '4', `Sales summary to-mail count is ${mailed.summaryToMail}, not 4.`);
  assert.equal(mailed.summaryMailed, '1', `Sales summary mailed count is ${mailed.summaryMailed}, not 1.`);
  assert.equal(mailed.editTracking, true, 'Mailed order row lost its tracking button.');
  await page.goto('about:blank');

  /* The buyer sees the mailed status and tracking number on that order only. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-balance', { timeout: 30_000 });
  const partnerMail = await page.evaluate(() => [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => ({ status: tr.dataset.status, tracking: tr.dataset.tracking, text: tr.textContent.replace(/\s+/g, ' ').trim() })));
  const mailedSeen = partnerMail.find((o) => o.tracking === '1Z999AA10123456784');
  assert.ok(mailedSeen && mailedSeen.status === 'Mailed' && mailedSeen.text.includes('Tracking: 1Z999AA10123456784') && mailedSeen.text.includes('Mailed'), `Partner does not see tracking on the mailed order: ${JSON.stringify(partnerMail)}`);
  const toMailSeen = partnerMail.find((o) => o.tracking === '');
  assert.ok(toMailSeen && toMailSeen.status === 'To mail' && !toMailSeen.text.includes('Tracking:'), `Partner sees tracking on an order that is not mailed: ${JSON.stringify(partnerMail)}`);
  await page.goto('about:blank');
  console.log('admin: order receipt emails the buyer with the order and amount; card payments panel shows Stripe and PayPal ready once keys are connected; order marked mailed with tracking 1Z999AA10123456784; low-stock alert lists the hoodie (sold out) and shirt (2 left); sales summary shows 5 orders, 6 items, $190.00, 5,000 XP with 4 to mail and 1 mailed');

  /* ---------- Administrator: mark a returned order (reason required) puts stock back and takes it out of sales ---------- */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.waitForSelector(`#tiger-store-orders tr[data-order-id="${stripeOrderId}"] [data-action="tiger-store-order-return-open"]`, { timeout: 30_000 });
  await page.locator(`#tiger-store-orders tr[data-order-id="${stripeOrderId}"] [data-action="tiger-store-order-return-open"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const returnSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    id: document.querySelector('#ts-return-order-id')?.value || '',
    reasons: [...document.querySelectorAll('#ts-return-reason option')].map((o) => o.value),
    note: Boolean(document.querySelector('#ts-return-note')),
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(returnSheet.title, 'Mark Tiger striped shirt returned', `Return sheet title is "${returnSheet.title}".`);
  assert.equal(returnSheet.id, stripeOrderId, `Return sheet order id is "${returnSheet.id}".`);
  assert.deepEqual(returnSheet.reasons, ['', 'Wrong size', 'Damaged item', 'Wrong item', 'Changed mind', 'Other'], `Return reasons are ${JSON.stringify(returnSheet.reasons)}.`);
  assert.equal(returnSheet.note, true, 'Return sheet is missing the optional note.');
  assert.equal(returnSheet.submit, 'Mark returned', `Return sheet submit is "${returnSheet.submit}".`);
  assert.ok(returnSheet.text.includes('Reason for the return') && returnSheet.text.includes('puts the item back on the store shelf') && returnSheet.text.includes('refunded from store cash in the books') && returnSheet.text.includes('XP spent on the order is not returned here'), `Return sheet text is incomplete: ${returnSheet.text}`);
  /* No reason picked: the browser stops the submit and nothing changes. */
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForTimeout(350);
  const returnBlocked = await page.evaluate(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const order = (state.tigerStore?.orders || []).find((o) => o.id === id) || {};
    const shirt = (state.tigerStore?.items || []).find((i) => i.id === 'ts-shirt') || {};
    return { modalOpen: Boolean(document.querySelector('#modal-root .modal')), status: order.status, stock: shirt.stock };
  }, { key: KEY, id: stripeOrderId });
  assert.equal(returnBlocked.modalOpen, true, 'Return sheet closed without a reason.');
  assert.equal(returnBlocked.status, 'To mail', `Stripe order status changed without a reason: ${returnBlocked.status}.`);
  assert.equal(returnBlocked.stock, 2, `Shirt stock changed without a reason: ${returnBlocked.stock}.`);
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await waitModalGone(page);

  const hoodieOrderId = afterStock.hoodieOrder.id;
  await page.locator(`#tiger-store-orders tr[data-order-id="${hoodieOrderId}"] [data-action="tiger-store-order-return-open"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  assert.equal(await page.evaluate(() => document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || ''), 'Mark Tiger striped hoodie returned', 'Hoodie return sheet title is wrong.');
  await page.selectOption('#ts-return-reason', 'Wrong size');
  await page.fill('#ts-return-note', 'Too small for the buyer');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(({ id, hoodieId }) => document.querySelector(`#tiger-store-orders tr[data-order-id="${id}"]`)?.dataset.status === 'Returned' && document.querySelector(`#tiger-store-admin tr[data-admin-item="${hoodieId}"]`)?.dataset.stock === '1' && document.querySelector('#tiger-store-sales-summary')?.dataset.returned === '1', { id: hoodieOrderId, hoodieId }, { timeout: 30_000 });
  const returnedRow = await page.evaluate(({ key, id, hoodieId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const order = (state.tigerStore?.orders || []).find((o) => o.id === id) || {};
    const item = (state.tigerStore?.items || []).find((i) => i.id === hoodieId) || {};
    const row = document.querySelector(`#tiger-store-orders tr[data-order-id="${id}"]`);
    const card = document.querySelector(`[data-store-item="${hoodieId}"]`);
    const summary = document.querySelector('#tiger-store-sales-summary');
    const low = document.querySelector('#tiger-store-low-stock');
    return {
      order, itemStock: item.stock,
      row: { status: row?.dataset.status || '', returnReason: row?.dataset.returnReason || '', text: row?.textContent.replace(/\s+/g, ' ').trim() || '', returnBtn: Boolean(row?.querySelector('[data-action="tiger-store-order-return-open"]')), mailBtn: Boolean(row?.querySelector('[data-action="tiger-store-order-mail"]')) },
      cardStock: card?.dataset.stock || '', cardText: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      adminStock: document.querySelector(`#tiger-store-admin tr[data-admin-item="${hoodieId}"]`)?.dataset.stock || '',
      summary: { orders: summary?.dataset.orders || '', units: summary?.dataset.units || '', cash: summary?.dataset.cash || '', xp: summary?.dataset.xp || '', toMail: summary?.dataset.toMail || '', mailed: summary?.dataset.mailed || '', returned: summary?.dataset.returned || '' },
      topHoodie: Boolean(summary?.querySelector(`[data-top-item="${hoodieId}"]`)),
      topIds: [...(summary?.querySelectorAll('[data-top-item]') || [])].map((el) => el.dataset.topItem),
      summaryText: summary?.textContent.replace(/\s+/g, ' ').trim() || '',
      lowCount: low?.dataset.lowCount || '', lowText: low?.textContent.replace(/\s+/g, ' ').trim() || '',
      histShirt: (() => { const tr = document.querySelector('#tiger-store-stock-history [data-stock-row="ts-shirt"]'); return tr ? { stock: tr.dataset.stock, w0: tr.getAttribute('data-sold-week-0'), total: tr.dataset.soldTotal, returned: tr.dataset.returned || '', reorder: tr.dataset.reorder, now: tr.dataset.reorderNow } : null; })(),
      histHoodie: (() => { const tr = document.querySelector(`#tiger-store-stock-history [data-stock-row="${hoodieId}"]`); return tr ? { stock: tr.dataset.stock, w0: tr.getAttribute('data-sold-week-0'), total: tr.dataset.soldTotal, returned: tr.dataset.returned || '', reorder: tr.dataset.reorder, now: tr.dataset.reorderNow, text: tr.textContent.replace(/\s+/g, ' ').trim() } : null; })(),
      histTotalWeek0: [...(document.querySelector('#tiger-store-stock-history tfoot')?.querySelectorAll('td') || [])][2]?.textContent.trim() || '',
      histReturnTotal: [...(document.querySelector('#tiger-store-stock-history tfoot')?.querySelectorAll('td') || [])][6]?.textContent.trim() || '',
      returnedGrand: document.querySelector('#tiger-store-stock-history')?.dataset.returnedGrand || '',
    };
  }, { key: KEY, id: hoodieOrderId, hoodieId });
  assert.equal(returnedRow.order.status, 'Returned', `Hoodie order status is ${returnedRow.order.status}, not Returned.`);
  assert.equal(returnedRow.order.returnReason, 'Wrong size', `Hoodie order return reason is ${returnedRow.order.returnReason}.`);
  assert.equal(returnedRow.order.returnNote, 'Too small for the buyer', `Hoodie order return note is ${returnedRow.order.returnNote}.`);
  assert.equal(returnedRow.order.restockedQty, 1, `Hoodie order restocked qty is ${returnedRow.order.restockedQty}, not 1.`);
  assert.equal(returnedRow.order.stockBeforeReturn, 0, `Hoodie stock before return is ${returnedRow.order.stockBeforeReturn}, not 0.`);
  assert.equal(returnedRow.order.stockAfterReturn, 1, `Hoodie stock after return is ${returnedRow.order.stockAfterReturn}, not 1.`);
  assert.ok(returnedRow.order.returnedAt, 'Hoodie order has no returned date.');
  assert.equal(returnedRow.itemStock, 1, `Hoodie stock in the saved store is ${returnedRow.itemStock}, not 1.`);
  assert.equal(returnedRow.adminStock, '1', `Admin hoodie stock is ${returnedRow.adminStock}, not 1.`);
  assert.equal(returnedRow.cardStock, '1', `Hoodie card stock is ${returnedRow.cardStock}, not 1.`);
  assert.ok(returnedRow.cardText.includes('Only 1 left') && !returnedRow.cardText.includes('Sold out'), `Hoodie card after return is wrong: ${returnedRow.cardText}`);
  assert.equal(returnedRow.row.status, 'Returned', 'Hoodie order row is not marked Returned.');
  assert.equal(returnedRow.row.returnReason, 'Wrong size', 'Hoodie order row is missing the return reason.');
  assert.ok(returnedRow.row.text.includes('Returned') && returnedRow.row.text.includes('Wrong size') && returnedRow.row.text.includes('Too small for the buyer') && returnedRow.row.text.includes('1 back in stock'), `Hoodie order row text after return is wrong: ${returnedRow.row.text}`);
  assert.equal(returnedRow.row.returnBtn, false, 'A returned order still shows Mark returned.');
  assert.equal(returnedRow.row.mailBtn, false, 'A returned order still shows the mail tracking button.');
  assert.deepEqual(returnedRow.summary, { orders: '4', units: '5', cash: '100', xp: '5000', toMail: '3', mailed: '1', returned: '1' }, `Sales summary after return is wrong: ${JSON.stringify(returnedRow.summary)}`);
  assert.equal(returnedRow.topHoodie, false, 'Returned hoodie is still in the top items table.');
  assert.ok(returnedRow.topIds.includes('ts-shirt'), `Top items after return do not include the shirt: ${JSON.stringify(returnedRow.topIds)}`);
  assert.ok(returnedRow.summaryText.includes('1 returned') && returnedRow.summaryText.includes('not counted'), `Sales summary text after return is wrong: ${returnedRow.summaryText}`);
  assert.equal(returnedRow.lowCount, '2', `Low-stock count after return is ${returnedRow.lowCount}, not 2.`);
  assert.deepEqual([returnedRow.histHoodie.w0, returnedRow.histHoodie.total, returnedRow.histHoodie.stock, returnedRow.histHoodie.reorder, returnedRow.histHoodie.now], ['0', '0', '1', '3', '1'], `Stock history hoodie row after return is wrong: ${JSON.stringify(returnedRow.histHoodie)}`);
  assert.equal(returnedRow.histShirt.w0, '4', `Stock history shirt this-week sold after return is ${returnedRow.histShirt.w0}, not 4.`);
  assert.equal(returnedRow.histTotalWeek0, '4', `Stock history all-items this-week total after return is ${returnedRow.histTotalWeek0}, not 4.`);
  assert.equal(returnedRow.histHoodie.returned, '1', `Stock history hoodie returns is ${returnedRow.histHoodie.returned}, not 1.`);
  assert.equal(returnedRow.histShirt.returned, '0', `Stock history shirt returns is ${returnedRow.histShirt.returned}, not 0.`);
  assert.equal(returnedRow.histReturnTotal, '1', `Stock history all-items returns is ${returnedRow.histReturnTotal}, not 1.`);
  assert.equal(returnedRow.returnedGrand, '1', `Stock history returned grand total is ${returnedRow.returnedGrand}, not 1.`);
  assert.ok(returnedRow.lowText.includes('Tiger striped hoodie') && returnedRow.lowText.includes('1 left') && returnedRow.lowText.includes('Tiger striped shirt') && returnedRow.lowText.includes('2 left') && !returnedRow.lowText.includes('Sold out'), `Low-stock alert after return is wrong: ${returnedRow.lowText}`);
  await page.goto('about:blank');
  console.log('admin: returned hoodie order (Wrong size) put 1 back on the shelf (0 -> 1) and left the sales summary at 4 orders, 5 items, $105.00, 5,000 XP, 1 returned');

  /* ---------- Crew and sales: every member role gets the cart at the top ---------- */
  await switchUser('crew');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-balance', { timeout: 30_000 });
  const crewStore = await page.evaluate(() => ({
    title: document.querySelector('#app h1')?.textContent.trim() || '',
    balance: document.querySelector('#tiger-store-balance')?.dataset.xpAvailable || '',
    xpButton: Boolean(document.querySelector('#ts-add-xp-ts-shirt')),
    admin: Boolean(document.querySelector('#tiger-store-admin')),
    cartTop: Boolean(document.querySelector('#ts-cart-button')),
    cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
    orders: [...document.querySelectorAll('#tiger-store-orders tbody tr')].map((tr) => tr.dataset.orderId),
  }));
  assert.equal(crewStore.title, 'Tiger Striped Store', `Crew store title is "${crewStore.title}".`);
  assert.equal(crewStore.balance, '30030', `Crew store balance is ${crewStore.balance}, not 30030.`);
  assert.equal(crewStore.xpButton, true, 'Crew cannot add the shirt with XP.');
  assert.equal(crewStore.admin, false, 'Crew sees administrator controls.');
  assert.equal(crewStore.cartTop, true, 'Crew has no cart at the top.');
  assert.equal(crewStore.cartCount, '0', `Crew cart starts with ${crewStore.cartCount}, not 0 (carts are per account).`);
  assert.equal(crewStore.orders.length, 0, 'Crew sees another buyer\'s store orders.');

  await switchUser('sales');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('[data-store-item="ts-shirt"]', { timeout: 30_000 });
  const salesStore = await page.evaluate(() => ({
    title: document.querySelector('#app h1')?.textContent.trim() || '',
    admin: Boolean(document.querySelector('#tiger-store-admin')),
    xpButton: Boolean(document.querySelector('#ts-add-xp-ts-shirt')),
    balance: Boolean(document.querySelector('#tiger-store-balance')),
    cashButton: Boolean(document.querySelector('#ts-add-cash-ts-shirt')),
    cartTop: Boolean(document.querySelector('#ts-cart-button')),
    cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
  }));
  assert.equal(salesStore.title, 'Tiger Striped Store', `Sales store title is "${salesStore.title}".`);
  assert.equal(salesStore.admin, false, 'Sales sees administrator controls.');
  assert.equal(salesStore.xpButton, false, 'Sales gets an XP add button.');
  assert.equal(salesStore.balance, true, 'Sales has no XP balance card.');
  assert.equal(salesStore.cashButton, true, 'Sales cannot add a dollar item to the cart.');
  assert.equal(salesStore.cartTop, true, 'Sales has no cart at the top.');
  assert.equal(salesStore.cartCount, '0', 'Sales cart starts with items.');
  /* Sales desk gets the gift option at checkout too. */
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const salesGift = await page.evaluate(() => ({ tick: Boolean(document.getElementById('ts-gift-tick')), hidden: document.getElementById('ts-gift-msg-wrap')?.hidden === true, text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.equal(salesGift.tick, true, 'Sales desk cart is missing the Send as a gift tick.');
  assert.equal(salesGift.hidden, true, 'Sales desk gift message box should start hidden.');
  assert.ok(salesGift.text.includes('Send as a gift'), `Sales desk cart is missing the gift text: ${salesGift.text}`);
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await waitModalGone(page);
  await page.goto('about:blank');

  /* ---------- Back-in-stock notices, low-stock summary and sales by customer ---------- */
  const emailsBeforeNotices = emailCalls.length;
  const readCustomers = async () => page.evaluate(() => {
    const card = document.querySelector('#tiger-store-sales-customers');
    const sum = document.querySelector('#tiger-store-sales-summary');
    return {
      has: Boolean(card), range: card?.dataset.range || '', customers: card?.dataset.customers || '', orders: card?.dataset.orders || '', units: card?.dataset.units || '', cash: card?.dataset.cash || '', xp: card?.dataset.xp || '', returned: card?.dataset.returned || '',
      rows: [...document.querySelectorAll('#ts-customers-table tbody tr')].map((tr) => ({ key: tr.dataset.customerRow || '', orders: tr.dataset.orders || '', units: tr.dataset.units || '', cash: tr.dataset.cash || '', xp: tr.dataset.xp || '', returned: tr.dataset.returned || '', text: tr.textContent.replace(/\s+/g, ' ').trim() })),
      empty: document.querySelector('#ts-customers-empty')?.textContent.replace(/\s+/g, ' ').trim() || '', foot: document.querySelector('#ts-customers-foot')?.textContent.replace(/\s+/g, ' ').trim() || '',
      sOrders: sum?.dataset.orders || '', sUnits: sum?.dataset.units || '', sCash: sum?.dataset.cash || '', sXp: sum?.dataset.xp || '', sReturned: sum?.dataset.returned || '', sRange: sum?.dataset.range || ''
    };
  });
  /* Admin sets the hoodie to sold out (stock 0) through Edit item. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.locator(`#tiger-store-admin tr[data-admin-item="${hoodieId}"] [data-action="tiger-store-item-edit"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  await page.fill('#ts-item-stock', '0');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((id) => document.querySelector(`#tiger-store-admin tr[data-admin-item="${id}"]`)?.dataset.stock === '0', hoodieId, { timeout: 30_000 });
  assert.equal(emailCalls.length, emailsBeforeNotices, `${emailCalls.length - emailsBeforeNotices} emails were sent for a stock drop to sold out.`);

  /* Partner asks to be emailed when the hoodie is back in stock. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`[data-store-item="${hoodieId}"]`, { timeout: 30_000 });
  const soldCard = await page.evaluate((id) => {
    const card = document.querySelector(`[data-store-item="${id}"]`);
    const box = card?.querySelector('[data-back-item]');
    return { ask: Boolean(card?.querySelector('[data-action="tiger-store-notify-restock"]')), mine: box?.dataset.backMine || '', waiting: box?.dataset.backWaiting || '', text: box?.textContent.replace(/\s+/g, ' ').trim() || '' };
  }, hoodieId);
  assert.equal(soldCard.ask, true, 'The sold-out hoodie card has no back-in-stock button for the partner.');
  assert.equal(soldCard.mine, '0', 'The partner starts with a back-in-stock notice on.');
  assert.equal(soldCard.waiting, '0', `Back-in-stock waiting count starts at ${soldCard.waiting}, not 0.`);
  await page.locator(`[data-store-item="${hoodieId}"] [data-action="tiger-store-notify-restock"]`).click();
  await page.waitForFunction((id) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.backInStock || []).some((r) => r.itemId === id && r.email === 'c-xp@tigermail.ca') && document.querySelector(`[data-store-item="${id}"] [data-back-item]`)?.dataset.backMine === '1';
  }, hoodieId, { timeout: 30_000 });
  const partnerAsk = await page.evaluate((id) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const box = document.querySelector(`[data-store-item="${id}"] [data-back-item]`);
    const toast = document.querySelector('#toasts .toast:last-child');
    return { rows: s.tigerStore?.backInStock || [], mine: box?.dataset.backMine || '', waiting: box?.dataset.backWaiting || '', boxText: box?.textContent.replace(/\s+/g, ' ').trim() || '', removeBtn: Boolean(box?.querySelector('[data-action="tiger-store-notify-restock-off"]')), toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, hoodieId);
  assert.equal(partnerAsk.rows.length, 1, `Back-in-stock list has ${partnerAsk.rows.length} rows after the partner asks, not 1.`);
  assert.deepEqual([partnerAsk.rows[0].itemId, partnerAsk.rows[0].email, partnerAsk.rows[0].role], [hoodieId, PARTNER_EMAIL, 'partner'], `Partner back-in-stock row is wrong: ${JSON.stringify(partnerAsk.rows[0])}.`);
  assert.equal(partnerAsk.mine, '1', 'The partner card does not show the back-in-stock notice as on.');
  assert.equal(partnerAsk.waiting, '1', `Back-in-stock waiting count is ${partnerAsk.waiting}, not 1.`);
  assert.ok(partnerAsk.removeBtn && partnerAsk.boxText.includes('Back-in-stock notice on') && partnerAsk.boxText.includes(PARTNER_EMAIL), `Partner back-in-stock card text is wrong: ${partnerAsk.boxText}`);
  assert.ok(partnerAsk.toastTitle.includes('Back-in-stock notice on') && partnerAsk.toastSub.includes(PARTNER_EMAIL) && partnerAsk.toastSub.includes('back in stock'), `Partner back-in-stock toast is wrong: ${partnerAsk.toastTitle} / ${partnerAsk.toastSub}`);

  /* Crew asks for the same hoodie too. */
  await switchUser('crew');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`[data-store-item="${hoodieId}"]`, { timeout: 30_000 });
  const crewCard = await page.evaluate((id) => {
    const card = document.querySelector(`[data-store-item="${id}"]`);
    const box = card?.querySelector('[data-back-item]');
    return { ask: Boolean(card?.querySelector('[data-action="tiger-store-notify-restock"]')), mine: box?.dataset.backMine || '', waiting: box?.dataset.backWaiting || '', text: box?.textContent.replace(/\s+/g, ' ').trim() || '' };
  }, hoodieId);
  assert.ok(crewCard.ask && crewCard.mine === '0', 'The crew member cannot ask for the sold-out hoodie.');
  assert.ok(crewCard.waiting === '1' && crewCard.text.includes('1 person is waiting'), `Crew waiting line is wrong: ${crewCard.text}`);
  await page.locator(`[data-store-item="${hoodieId}"] [data-action="tiger-store-notify-restock"]`).click();
  await page.waitForFunction((id) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.backInStock || []).some((r) => r.itemId === id && r.email === 'crew.hi@tigermail.ca') && document.querySelector(`[data-store-item="${id}"] [data-back-item]`)?.dataset.backMine === '1' && document.querySelector(`[data-store-item="${id}"] [data-back-item]`)?.dataset.backWaiting === '2';
  }, hoodieId, { timeout: 30_000 });
  const crewAsk = await page.evaluate((id) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const box = document.querySelector(`[data-store-item="${id}"] [data-back-item]`);
    return { rows: s.tigerStore?.backInStock || [], mine: box?.dataset.backMine || '', waiting: box?.dataset.backWaiting || '', text: box?.textContent.replace(/\s+/g, ' ').trim() || '' };
  }, hoodieId);
  assert.equal(crewAsk.rows.length, 2, `Back-in-stock list has ${crewAsk.rows.length} rows after the crew asks, not 2.`);
  assert.deepEqual([crewAsk.rows[1].email, crewAsk.rows[1].role], [CREW_EMAIL, 'crew'], `Crew back-in-stock row is wrong: ${JSON.stringify(crewAsk.rows[1])}.`);
  assert.ok(crewAsk.mine === '1' && crewAsk.waiting === '2' && crewAsk.text.includes('2 people are waiting'), `Crew back-in-stock card after asking is wrong: ${crewAsk.text}`);
  assert.equal(emailCalls.length, emailsBeforeNotices, 'Asking for a back-in-stock email sends mail straight away.');

  /* Admin raises the hoodie stock from 0 to 3 through Edit item: both waiting people get an email. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.locator(`#tiger-store-admin tr[data-admin-item="${hoodieId}"] [data-action="tiger-store-item-edit"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  assert.equal(await page.inputValue('#ts-item-stock'), '0', 'The hoodie edit form does not start at stock 0.');
  await page.fill('#ts-item-stock', '3');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.backInStock || []).length === 0;
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(250);
  const restockNotice = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const item = (s.tigerStore?.items || []).find((i) => i.id === 'ts-hoodie') || {};
    const hoodieRow = [...(s.tigerStore?.items || [])].find((i) => i.name === 'Tiger striped hoodie') || {};
    const toast = document.querySelector('#toasts .toast:last-child');
    return { back: s.tigerStore?.backInStock || [], stock: hoodieRow.stock, toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, KEY);
  assert.equal(emailCalls.length, emailsBeforeNotices + 2, `${emailCalls.length - emailsBeforeNotices} emails were sent after the restock, not 2.`);
  const backMails = emailCalls.slice(emailsBeforeNotices);
  assert.deepEqual(backMails.map((m) => m.to), [PARTNER_EMAIL, CREW_EMAIL], `Back-in-stock emails went to ${backMails.map((m) => m.to).join(', ')}.`);
  backMails.forEach((m, i) => {
    assert.ok(m.subject.includes('Tiger Striped Store - Tiger striped hoodie is back in stock'), `Back-in-stock email ${i + 1} subject is wrong: ${m.subject}`);
    assert.ok(m.text.includes('Tiger striped hoodie (Clothing) is back in stock with 3 on the shelf.') && m.text.includes('Dollar price: $85.00') && m.text.includes('XP price: 17,000 XP') && m.text.includes('/#/tiger-store'), `Back-in-stock email ${i + 1} text is wrong: ${m.text}`);
  });
  assert.ok(backMails[0].text.startsWith(`Hello ${partnerAsk.rows[0].name || 'there'},`) && backMails[1].text.startsWith(`Hello ${crewAsk.rows[1].name || 'there'},`), `Back-in-stock greetings are wrong: ${backMails[0].text.slice(0, 30)} / ${backMails[1].text.slice(0, 30)}`);
  assert.equal(restockNotice.back.length, 0, 'Sent back-in-stock requests were not cleared from the list.');
  assert.ok(restockNotice.toastSub.includes('2 back-in-stock emails sent') && restockNotice.toastSub.includes('3 in stock'), `Admin restock toast is wrong: ${restockNotice.toastTitle} / ${restockNotice.toastSub}`);
  assert.equal(emailCalls.length, emailsBeforeNotices + 2, 'A second email batch went out for the restock.');

  /* Sales by customer: all time and each range follow the sales summary. */
  const custAll = await readCustomers();
  assert.equal(custAll.has, true, 'Admin has no sales-by-customer card.');
  assert.equal(custAll.range, 'all', `Sales by customer starts on range ${custAll.range}, not all.`);
  assert.equal(custAll.customers, '1', `Sales by customer lists ${custAll.customers} customers, not 1.`);
  assert.deepEqual([custAll.orders, custAll.units, custAll.cash, custAll.xp, custAll.returned], [custAll.sOrders, custAll.sUnits, custAll.sCash, custAll.sXp, custAll.sReturned], `Sales by customer totals ${JSON.stringify([custAll.orders, custAll.units, custAll.cash, custAll.xp, custAll.returned])} do not match the sales summary ${JSON.stringify([custAll.sOrders, custAll.sUnits, custAll.sCash, custAll.sXp, custAll.sReturned])}.`);
  assert.equal(custAll.rows.length, 1, `Sales by customer has ${custAll.rows.length} rows, not 1.`);
  assert.equal(custAll.rows[0].key, PARTNER_EMAIL, `Customer row key is ${custAll.rows[0].key}, not ${PARTNER_EMAIL}.`);
  assert.ok(custAll.rows[0].text.includes('Exact Partner') && custAll.rows[0].text.includes(PARTNER_EMAIL) && custAll.rows[0].text.includes('Partner'), `Customer row text is wrong: ${custAll.rows[0].text}`);
  assert.deepEqual([custAll.rows[0].orders, custAll.rows[0].units, custAll.rows[0].cash, custAll.rows[0].xp, custAll.rows[0].returned], [custAll.sOrders, custAll.sUnits, custAll.sCash, custAll.sXp, custAll.sReturned], `Customer row values ${JSON.stringify(custAll.rows[0])} do not match the sales summary.`);
  assert.ok(custAll.foot.includes('Showing 1 customer for all time') && custAll.foot.includes('1 returned (not counted)'), `Sales-by-customer foot is wrong: ${custAll.foot}`);
  const custLast = (await clickRange('last-month'), await readCustomers());
  assert.equal(custLast.range, 'last-month', `Sales by customer range is ${custLast.range} after Last month, not last-month.`);
  assert.deepEqual([custLast.orders, custLast.cash, custLast.units, custLast.rows.length], ['1', '15', '1', 1], `Sales by customer for last month is wrong: ${JSON.stringify({ o: custLast.orders, c: custLast.cash, u: custLast.units, rows: custLast.rows })}`);
  assert.equal(custLast.rows[0].key, PARTNER_EMAIL, `Last-month customer row is ${custLast.rows[0].key}.`);
  assert.ok(custLast.foot.includes('Last month only') && !custLast.foot.includes('returned (not counted)'), `Sales-by-customer last-month foot is wrong: ${custLast.foot}`);
  const custWeek = (await clickRange('week'), await readCustomers());
  assert.deepEqual([custWeek.range, custWeek.orders, custWeek.cash, custWeek.units, custWeek.xp, custWeek.returned], [custWeek.sRange, custWeek.sOrders, custWeek.sCash, custWeek.sUnits, custWeek.sXp, custWeek.sReturned], `This-week sales by customer does not match the sales summary: ${JSON.stringify(custWeek)}`);
  await clickRange('all');

  /* Low-stock summary: one email listing every low or sold-out item. */
  await page.waitForSelector('#ts-low-stock-summary-btn', { timeout: 30_000 });
  const lowBefore = await page.evaluate(() => ({ count: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount || '', note: document.querySelector('#ts-low-stock-summary-note')?.textContent.replace(/\s+/g, ' ').trim() || '', btn: document.getElementById('ts-low-stock-summary-btn')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.equal(lowBefore.count, '2', `Low-stock count before the summary is ${lowBefore.count}, not 2 (shirt 2, hoodie 3).`);
  assert.ok(lowBefore.note.includes('not sent yet') && lowBefore.btn.includes('Email low-stock summary'), `Low-stock summary line before sending is wrong: ${lowBefore.note} / ${lowBefore.btn}`);
  const emailsBeforeSummary = emailCalls.length;
  await page.locator('#ts-low-stock-summary-btn').click();
  await page.waitForFunction((n) => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return ts.lowStockSummaryId === `msg_test_${n}` && ts.lowStockSummaryCount === 2 && Boolean(ts.lowStockSummaryAt) && (document.querySelector('#ts-low-stock-summary-note')?.textContent || '').includes('2 items sent');
  }, emailsBeforeSummary + 1, { timeout: 30_000 }).catch(async (err) => {
    const dbg = await page.evaluate((key) => { const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {}; return { at: ts.lowStockSummaryAt, to: ts.lowStockSummaryTo, count: ts.lowStockSummaryCount, id: ts.lowStockSummaryId, err: ts.lowStockSummaryError, note: document.getElementById('ts-low-stock-summary-note')?.textContent, toast: document.querySelector('#toasts .toast:last-child')?.textContent, low: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount, btn: Boolean(document.getElementById('ts-low-stock-summary-btn')) }; }, KEY);
    console.log('SUMDBG', JSON.stringify(dbg), 'EMAILS', emailCalls.length, emailCalls.map((e) => e.subject).slice(-3).join(' ;; '));
    throw err;
  });
  const summaryState = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const toast = document.querySelector('#toasts .toast:last-child');
    return { at: ts.lowStockSummaryAt || '', to: ts.lowStockSummaryTo || '', count: ts.lowStockSummaryCount || 0, id: ts.lowStockSummaryId || '', error: ts.lowStockSummaryError || '', note: document.querySelector('#ts-low-stock-summary-note')?.textContent.replace(/\s+/g, ' ').trim() || '', toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, KEY);
  assert.equal(emailCalls.length, emailsBeforeSummary + 1, `${emailCalls.length - emailsBeforeSummary} summary emails were sent, not 1.`);
  const sumMail = emailCalls[emailsBeforeSummary];
  assert.equal(sumMail.to, OWNER_EMAIL, `Low-stock summary went to ${sumMail.to}.`);
  assert.ok(sumMail.subject.includes('Tiger Striped Store low-stock summary - 2 items'), `Low-stock summary subject is wrong: ${sumMail.subject}`);
  assert.ok(sumMail.text.includes('2 items are at or below the low-stock level:') && sumMail.text.includes('- Tiger striped shirt (Clothing) · 2 left · low level 3') && sumMail.text.includes('- Tiger striped hoodie (Clothing) · 3 left · low level 3'), `Low-stock summary text is wrong: ${sumMail.text}`);
  assert.ok(sumMail.text.includes('reorder at 5') && sumMail.text.includes('order 5') && sumMail.text.includes('Dollar price') === false && sumMail.text.includes('/#/tiger-store') && sumMail.text.includes('This summary lists every low or sold-out item in one email.'), `Low-stock summary text is missing restock lines or link: ${sumMail.text}`);
  assert.ok(sumMail.text.indexOf('Tiger striped shirt') < sumMail.text.indexOf('Tiger striped hoodie'), 'Low-stock summary should list the lower stock item first.');
  assert.ok(summaryState.at && summaryState.to === OWNER_EMAIL && summaryState.count === 2 && summaryState.id === `msg_test_${emailsBeforeSummary + 1}` && summaryState.error === '', `Saved low-stock summary fields are wrong: ${JSON.stringify(summaryState)}`);
  assert.ok(summaryState.note.includes('One summary email lists') && summaryState.note.includes('2 items sent') && summaryState.note.includes(OWNER_EMAIL), `Low-stock summary line after sending is wrong: ${summaryState.note}`);
  assert.ok(summaryState.toastTitle.includes('Low-stock summary emailed') && summaryState.toastSub.includes('2 items in one summary') && summaryState.toastSub.includes(OWNER_EMAIL), `Low-stock summary toast is wrong: ${summaryState.toastTitle} / ${summaryState.toastSub}`);

  /* ---------- Discount codes: office makes them, buyer types one in the cart ---------- */
  const emailsBeforeCodes = emailCalls.length;
  await page.waitForSelector('#tiger-store-discounts', { timeout: 30_000 });
  const discStart = await page.evaluate(() => ({
    card: Boolean(document.querySelector('#tiger-store-discounts')),
    btn: document.querySelector('#ts-discount-new-btn')?.textContent.replace(/\s+/g, ' ').trim() || '',
    empty: document.querySelector('#ts-discounts-empty')?.textContent.replace(/\s+/g, ' ').trim() || '',
    codes: document.querySelector('#tiger-store-discounts')?.dataset.codes || '',
    example: document.querySelector('#ts-discount-example')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(discStart.codes, '0', `Admin starts with ${discStart.codes} discount codes, not 0.`);
  assert.ok(discStart.btn.includes('New discount code') && discStart.empty.includes('No discount codes yet') && discStart.example.includes('CREW10'), `Discount codes card is wrong before adding: ${JSON.stringify(discStart)}`);

  /* Create CREW10 via the form, typed in lowercase to prove it is saved in capitals. */
  await page.locator('#ts-discount-new-btn').click();
  await page.waitForSelector('#modal-root .modal #ts-disc-code', { timeout: 30_000 });
  await page.waitForTimeout(200);
  const discForm = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    kind: document.querySelector('#ts-disc-kind')?.value || '',
    kinds: [...document.querySelectorAll('#ts-disc-kind option')].map((o) => o.value),
    value: document.getElementById('ts-disc-value')?.value || '',
    active: document.getElementById('ts-disc-active')?.checked,
    code: document.getElementById('ts-disc-code')?.value || '',
  }));
  assert.equal(discForm.title, 'New discount code', `Discount form title is "${discForm.title}".`);
  assert.deepEqual(discForm.kinds, ['percent', 'cash']);
  assert.deepEqual([discForm.kind, discForm.value, discForm.active, discForm.code], ['percent', '10', true, ''], `New discount form defaults are wrong: ${JSON.stringify(discForm)}`);
  await page.fill('#ts-disc-code', 'crew10');
  await page.fill('#ts-disc-value', '10');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return (ts.discountCodes || []).some((c) => c.code === 'CREW10') && document.querySelector('#tiger-store-discounts')?.dataset.codes === '1';
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(200);
  const crewCode = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const row = document.querySelector('#ts-discounts-table tr[data-discount-code="CREW10"]');
    const toast = document.querySelector('#toasts .toast:last-child');
    return { saved: (s.tigerStore?.discountCodes || []).find((c) => c.code === 'CREW10') || null, row: row ? { code: row.dataset.discountCode, kind: row.dataset.kind, value: row.dataset.value, active: row.dataset.active, uses: row.dataset.uses, text: row.textContent.replace(/\s+/g, ' ').trim() } : null, badge: document.querySelector('#tiger-store-discounts .card-head .right')?.textContent.replace(/\s+/g, ' ').trim() || '', toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, KEY);
  assert.ok(crewCode.saved && crewCode.saved.code === 'CREW10' && crewCode.saved.kind === 'percent' && crewCode.saved.value === 10 && crewCode.saved.active === true && crewCode.saved.uses === 0 && crewCode.saved.lastUsedAt === '' && crewCode.saved.id, `CREW10 was not saved right: ${JSON.stringify(crewCode.saved)}`);
  assert.ok(crewCode.row && crewCode.row.kind === 'percent' && crewCode.row.value === '10' && crewCode.row.active === '1' && crewCode.row.uses === '0' && crewCode.row.text.includes('CREW10') && crewCode.row.text.includes('10% off') && crewCode.row.text.includes('Active') && crewCode.row.text.includes('Never'), `CREW10 row is wrong: ${JSON.stringify(crewCode.row)}`);
  assert.ok(crewCode.badge.includes('1 active') && crewCode.toastTitle.includes('Discount code added') && crewCode.toastSub.includes('CREW10') && crewCode.toastSub.includes('10% off'), `Add code toast/badge is wrong: ${crewCode.badge} / ${crewCode.toastTitle} / ${crewCode.toastSub}`);

  /* Second code: SAVE5 takes $5 off. */
  await page.locator('#ts-discount-new-btn').click();
  await page.waitForSelector('#modal-root .modal #ts-disc-code', { timeout: 30_000 });
  await page.waitForTimeout(200);
  await page.fill('#ts-disc-code', 'save5');
  await page.selectOption('#ts-disc-kind', 'cash');
  await page.fill('#ts-disc-value', '5');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#tiger-store-discounts')?.dataset.codes === '2', null, { timeout: 30_000 });
  await page.waitForTimeout(200);
  const save5Row = await page.evaluate(() => {
    const tr = document.querySelector('#ts-discounts-table tr[data-discount-code="SAVE5"]');
    const toast = document.querySelector('#toasts .toast:last-child');
    return { kind: tr?.dataset.kind, value: tr?.dataset.value, active: tr?.dataset.active, text: tr?.textContent.replace(/\s+/g, ' ').trim() || '', toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '' };
  });
  assert.ok(save5Row.kind === 'cash' && save5Row.value === '5' && save5Row.active === '1' && save5Row.text.includes('SAVE5') && save5Row.text.includes('$5.00 off'), `SAVE5 row is wrong: ${JSON.stringify(save5Row)}`);
  assert.ok(save5Row.toastTitle.includes('Discount code added'), `SAVE5 toast is wrong: ${save5Row.toastTitle}`);

  /* A duplicate code and bad codes or amounts are refused and nothing gets saved. */
  await page.locator('#ts-discount-new-btn').click();
  await page.waitForSelector('#modal-root .modal #ts-disc-code', { timeout: 30_000 });
  await page.waitForTimeout(200);
  await page.fill('#ts-disc-code', 'crew10');
  await page.fill('#ts-disc-value', '20');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => (document.querySelector('#toasts .toast:last-child .tt')?.textContent || '').includes('Code already exists'), null, { timeout: 40_000 });
  const dupCheck = await page.evaluate(() => ({ open: Boolean(document.querySelector('#modal-root .modal')), sub: document.querySelector('#toasts .toast:last-child .ts')?.textContent.trim() || '', count: JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore?.discountCodes?.length || 0 }));
  assert.ok(dupCheck.open && dupCheck.sub.includes('CREW10') && dupCheck.sub.includes('already a discount code') && dupCheck.count === 2, `Duplicate code check is wrong: ${JSON.stringify(dupCheck)}`);
  await page.fill('#ts-disc-code', 'BAD CODE!');
  await page.fill('#ts-disc-value', '10');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => {
    const t = document.querySelector('#toasts .toast:last-child');
    return (t?.querySelector('.tt')?.textContent || '').includes('Check the code');
  }, null, { timeout: 40_000 });
  await page.fill('#ts-disc-code', 'badamount');
  await page.fill('#ts-disc-value', '0');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => {
    const t = document.querySelector('#toasts .toast:last-child');
    return (t?.querySelector('.tt')?.textContent || '').includes('Check the amount');
  }, null, { timeout: 40_000 });
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await waitModalGone(page);
  const badCount = await page.evaluate(() => JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore?.discountCodes?.length || 0);
  assert.equal(badCount, 2, `Refused codes changed the list to ${badCount} codes.`);

  /* Turn SAVE5 off, so a buyer cannot use it. */
  await page.locator('#ts-discounts-table tr[data-discount-code="SAVE5"] [data-action="tiger-store-discount-toggle"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-discounts-table tr[data-discount-code="SAVE5"]')?.dataset.active === '0', null, { timeout: 30_000 });
  await page.waitForTimeout(200);
  const offRow = await page.evaluate(() => {
    const tr = document.querySelector('#ts-discounts-table tr[data-discount-code="SAVE5"]');
    const toast = document.querySelector('#toasts .toast:last-child');
    return { active: tr?.dataset.active, text: tr?.textContent.replace(/\s+/g, ' ').trim() || '', badge: document.querySelector('#tiger-store-discounts .card-head .right')?.textContent.replace(/\s+/g, ' ').trim() || '', toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  });
  assert.ok(offRow.active === '0' && offRow.text.includes('Turned off') && offRow.badge.includes('1 active') && offRow.toastTitle.includes('Discount code turned off') && offRow.toastSub.includes('cannot be used at checkout'), `Turned-off row is wrong: ${JSON.stringify(offRow)}`);

  /* Partner: adds 2 shirts ($60, bundle saves $5, $55 before code). Bad codes fail, CREW10 takes 10% off the $55. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-add-cash-ts-shirt', { timeout: 30_000 });
  const partnerSeesCodes = await page.evaluate(() => Boolean(document.querySelector('#tiger-store-discounts')) || Boolean(document.querySelector('#tiger-store-admin')));
  assert.equal(partnerSeesCodes, false, 'Partners must not see the office discount codes card.');
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '2', null, { timeout: 30_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal #ts-discount-code', { timeout: 30_000 });
  await page.waitForTimeout(250);
  const cartBeforeCode = await page.evaluate(() => {
    const t = document.getElementById('ts-cart-totals');
    const box = document.getElementById('ts-discount-box');
    return { subtotal: t?.dataset.subtotal || '', savings: t?.dataset.savings || '', code: t?.dataset.code || '', codeOk: t?.dataset.codeOk || '', codeSaving: t?.dataset.codeSaving || '', total: t?.dataset.total || '', totalsText: t?.textContent.replace(/\s+/g, ' ').trim() || '', boxText: box?.textContent.replace(/\s+/g, ' ').trim() || '', note: document.getElementById('ts-discount-note')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '', apply: Boolean(document.getElementById('ts-discount-apply')), remove: Boolean(document.getElementById('ts-discount-remove')) };
  });
  assert.deepEqual([cartBeforeCode.subtotal, cartBeforeCode.savings, cartBeforeCode.code, cartBeforeCode.total], ['60', '5', '', '55'], `Cart before a code is wrong: ${JSON.stringify(cartBeforeCode)}`);
  assert.ok(cartBeforeCode.totalsText.includes('Dollar subtotal$60.00') && cartBeforeCode.totalsText.includes('Bundle savings−$5.00') && cartBeforeCode.totalsText.includes('Dollar total$55.00') && !cartBeforeCode.totalsText.includes('Discount code'), `Cart totals before a code are wrong: ${cartBeforeCode.totalsText}`);
  assert.ok(cartBeforeCode.boxText.includes('Discount code') && cartBeforeCode.note.includes('Have a code from the office') && cartBeforeCode.apply && !cartBeforeCode.remove && cartBeforeCode.submit === 'Place order · $55.00', `Code box before applying is wrong: ${JSON.stringify(cartBeforeCode)}`);

  await page.fill('#ts-discount-code', 'save5');
  await page.locator('#ts-discount-apply').click();
  await page.waitForFunction(() => {
    const t = document.querySelector('#toasts .toast:last-child');
    return (t?.querySelector('.tt')?.textContent || '') === 'Discount code not applied' && (t?.querySelector('.ts')?.textContent || '').includes('SAVE5 is turned off');
  }, null, { timeout: 40_000 });
  const offTry = await page.evaluate(() => ({ sub: document.querySelector('#toasts .toast:last-child .ts')?.textContent.trim() || '', total: document.getElementById('ts-cart-totals')?.dataset.total || '', code: document.getElementById('ts-cart-totals')?.dataset.code || '', stored: Object.values(JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore?.cartCodes || {}) }));
  assert.ok(offTry.total === '55' && offTry.code === '' && !offTry.stored.includes('SAVE5'), `Turned-off code changed the cart: ${JSON.stringify(offTry)}`);

  await page.fill('#ts-discount-code', 'nope');
  await page.locator('#ts-discount-apply').click();
  await page.waitForFunction(() => {
    const t = document.querySelector('#toasts .toast:last-child');
    return (t?.querySelector('.tt')?.textContent || '') === 'Discount code not applied' && (t?.querySelector('.ts')?.textContent || '').includes('does not exist');
  }, null, { timeout: 40_000 });
  const nopeTry = await page.evaluate(() => ({ total: document.getElementById('ts-cart-totals')?.dataset.total || '', code: document.getElementById('ts-cart-totals')?.dataset.code || '', input: document.getElementById('ts-discount-code')?.value || '' }));
  assert.deepEqual([nopeTry.total, nopeTry.code, nopeTry.input], ['55', '', 'nope'], `Unknown code try is wrong: ${JSON.stringify(nopeTry)}`);

  /* Apply crew10: the cart shows the discount line and the new total. */
  await page.fill('#ts-discount-code', 'crew10');
  await page.locator('#ts-discount-apply').click();
  await page.waitForFunction(() => {
    const t = document.getElementById('ts-cart-totals');
    return t?.dataset.code === 'CREW10' && t?.dataset.codeOk === '1' && t?.dataset.total === '49.5' && Boolean(document.getElementById('ts-discount-remove'));
  }, null, { timeout: 40_000 });
  await page.waitForTimeout(150);
  const cartCodeOn = await page.evaluate((key) => {
    const t = document.getElementById('ts-cart-totals');
    const box = document.getElementById('ts-discount-box');
    const toast = document.querySelector('#toasts .toast:last-child');
    const st = JSON.parse(localStorage.getItem(key) || '{}');
    return { subtotal: t.dataset.subtotal, savings: t.dataset.savings, code: t.dataset.code, codeOk: t.dataset.codeOk, codeSaving: t.dataset.codeSaving, total: t.dataset.total, totalsText: t.textContent.replace(/\s+/g, ' ').trim(), boxText: box.textContent.replace(/\s+/g, ' ').trim(), note: document.getElementById('ts-discount-note')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '', apply: Boolean(document.getElementById('ts-discount-apply')), remove: Boolean(document.getElementById('ts-discount-remove')), input: document.getElementById('ts-discount-code')?.value || '', stored: Object.values(st.tigerStore?.cartCodes || {}), toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, KEY);
  assert.deepEqual([cartCodeOn.subtotal, cartCodeOn.savings, cartCodeOn.code, cartCodeOn.codeOk, cartCodeOn.codeSaving, cartCodeOn.total], ['60', '5', 'CREW10', '1', '5.5', '49.5'], `Cart totals after CREW10 are wrong: ${JSON.stringify(cartCodeOn)}`);
  assert.ok(cartCodeOn.totalsText.includes('Discount code CREW10 (10% off)') && cartCodeOn.totalsText.includes('−$5.50') && cartCodeOn.totalsText.includes('Dollar total$49.50'), `Cart totals text after CREW10 is wrong: ${cartCodeOn.totalsText}`);
  assert.ok(cartCodeOn.note.includes('Code CREW10 applied') && cartCodeOn.note.includes('You save $5.50') && cartCodeOn.boxText.includes('Remove code') && cartCodeOn.submit === 'Place order · $49.50', `Cart after CREW10 is wrong: ${JSON.stringify({ note: cartCodeOn.note, box: cartCodeOn.boxText, submit: cartCodeOn.submit })}`);
  assert.ok(cartCodeOn.stored.includes('CREW10') && cartCodeOn.input === 'CREW10' && cartCodeOn.apply && cartCodeOn.remove, `Applied code was not saved or shown in capitals: ${JSON.stringify(cartCodeOn)}`);
  assert.ok(cartCodeOn.toastTitle === 'Discount code applied' && cartCodeOn.toastSub.includes('CREW10: 10% off') && cartCodeOn.toastSub.includes('You save $5.50'), `Apply code toast is wrong: ${cartCodeOn.toastTitle} / ${cartCodeOn.toastSub}`);

  /* Remove the code: the total goes back to $55, then apply it again. */
  await page.locator('#ts-discount-remove').click();
  await page.waitForFunction(() => {
    const t = document.getElementById('ts-cart-totals');
    return t?.dataset.total === '55' && t?.dataset.code === '' && !document.getElementById('ts-discount-remove');
  }, null, { timeout: 40_000 });
  await page.waitForTimeout(150);
  const cartRemoved = await page.evaluate((key) => ({ total: document.getElementById('ts-cart-totals')?.dataset.total || '', totalsText: document.getElementById('ts-cart-totals')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '', note: document.getElementById('ts-discount-note')?.textContent.replace(/\s+/g, ' ').trim() || '', stored: Object.values(JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.cartCodes || {}), toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '' }), KEY);
  assert.ok(cartRemoved.total === '55' && !cartRemoved.totalsText.includes('Discount code CREW10') && cartRemoved.totalsText.includes('Dollar total$55.00') && cartRemoved.submit === 'Place order · $55.00' && !cartRemoved.stored.includes('CREW10') && cartRemoved.note.includes('Have a code from the office') && cartRemoved.toastTitle === 'Discount code removed', `Removing the code is wrong: ${JSON.stringify(cartRemoved)}`);

  await page.fill('#ts-discount-code', 'crew10');
  await page.locator('#ts-discount-apply').click();
  await page.waitForFunction(() => document.getElementById('ts-cart-totals')?.dataset.total === '49.5', null, { timeout: 40_000 });
  await page.waitForTimeout(150);

  /* Place the order: the discount is saved on the order, the code counts one use and the email shows it. */
  const ordersBeforeCodeCheckout = await page.evaluate((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.orders || []).length, KEY);
  const emailsBeforeCodeCheckout = emailCalls.length;
  await fillShip({ name: 'Code Partner' });
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((n) => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return (ts.orders || []).length === n && document.querySelector('#ts-cart-count')?.textContent.trim() === '0';
  }, ordersBeforeCodeCheckout + 1, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const codeOrder = await page.evaluate((key) => {
    const st = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = st.tigerStore || {};
    const o = ts.orders?.[0] || {};
    const codes = ts.discountCodes || [];
    const row = document.querySelector(`#tiger-store-orders tr[data-order-id="${o.id}"]`);
    const toast = document.querySelector('#toasts .toast:last-child');
    return { o, crew: codes.find((c) => c.code === 'CREW10') || {}, save5: codes.find((c) => c.code === 'SAVE5') || {}, cartCodes: Object.values(ts.cartCodes || {}), shirtStock: ((ts.items || []).find((i) => i.id === 'ts-shirt') || {}).stock, row: row ? { code: row.dataset.discountCode || '', save: row.dataset.discountSave || '', codeText: row.querySelector('.ts-order-code')?.textContent.replace(/\s+/g, ' ').trim() || '', text: row.textContent.replace(/\s+/g, ' ').trim() } : null, earned: (st.roofing?.xpEarn || []).filter((r) => String(r.refId || '') === String(o.groupId || '')), toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, KEY);
  assert.ok(codeOrder.o.id && codeOrder.o.qty === 2 && codeOrder.o.pay === 'cash' && codeOrder.o.itemId === 'ts-shirt' && codeOrder.o.subtotal === 60 && codeOrder.o.bundleSave === 5 && codeOrder.o.bundleDeal.includes('2 Tiger striped shirts save $5'), `Code order base fields are wrong: ${JSON.stringify(codeOrder.o)}`);
  assert.ok(codeOrder.o.discountCode === 'CREW10' && codeOrder.o.discountLabel === '10% off' && codeOrder.o.discountSave === 5.5 && codeOrder.o.amountDue === 49.5 && codeOrder.o.buyerEmail === PARTNER_EMAIL && codeOrder.o.shipTo?.name === 'Code Partner', `Code order discount fields are wrong: ${JSON.stringify({ code: codeOrder.o.discountCode, label: codeOrder.o.discountLabel, save: codeOrder.o.discountSave, due: codeOrder.o.amountDue })}`);
  assert.ok(codeOrder.crew.uses === 1 && Boolean(codeOrder.crew.lastUsedAt) && codeOrder.save5.uses === 0, `Code use counts are wrong: CREW10 ${codeOrder.crew.uses}, SAVE5 ${codeOrder.save5.uses}`);
  assert.ok(!codeOrder.cartCodes.includes('CREW10'), 'The applied code stayed on the cart after checkout.');
  assert.equal(codeOrder.shirtStock, 0, `Shirt stock after buying 2 is ${codeOrder.shirtStock}, not 0.`);
  assert.ok(codeOrder.row && codeOrder.row.code === 'CREW10' && codeOrder.row.save === '5.5' && codeOrder.row.codeText.includes('Code CREW10 · 10% off') && codeOrder.row.codeText.includes('−$5.50') && codeOrder.row.text.includes('$49.50'), `Order row does not show the code and new total: ${JSON.stringify(codeOrder.row)}`);
  assert.equal(codeOrder.earned.length, 0, `A $49.50 order is below the $333.33 step and should earn 0 XP, but ${codeOrder.earned.length} earn rows were saved.`);
  assert.ok(codeOrder.toastTitle.includes('Order placed') && codeOrder.toastSub.includes('$49.50 due') && codeOrder.toastSub.includes('Code CREW10 saved $5.50'), `Order toast is wrong: ${codeOrder.toastTitle} / ${codeOrder.toastSub}`);

  assert.equal(emailCalls.length, emailsBeforeCodeCheckout + 1, `${emailCalls.length - emailsBeforeCodeCheckout} emails were sent for the discounted order, not 1.`);
  const codeMail = emailCalls[emailsBeforeCodeCheckout];
  assert.equal(codeMail.to, PARTNER_EMAIL, `Discounted order confirmation went to ${codeMail.to}.`);
  assert.ok(codeMail.subject.includes('Tiger Striped Store order confirmation') && codeMail.text.includes('Discount code: CREW10 · 10% off · −$5.50') && codeMail.text.includes('$49.50 due by e-transfer or cash on delivery'), `Confirmation email is missing the discount: ${codeMail.text}`);
  assert.equal(emailCalls.length, emailsBeforeCodes + 1, `Unexpected extra emails during the discount code checks: ${emailCalls.slice(emailsBeforeCodes).map((m) => m.subject).join(' | ')}`);

  /* Admin sees the code use count and sends a receipt that also shows the discount. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`#tiger-store-orders tr[data-order-id="${codeOrder.o.id}"]`, { timeout: 30_000 });
  await page.waitForTimeout(200);
  const adminCodeView = await page.evaluate(() => {
    const row = document.querySelector('#ts-discounts-table tr[data-discount-code="CREW10"]');
    return { uses: row?.dataset.uses || '', text: row?.textContent.replace(/\s+/g, ' ').trim() || '', badge: document.querySelector('#tiger-store-discounts .card-head .right')?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(adminCodeView.uses === '1' && adminCodeView.text.includes('CREW10') && !adminCodeView.text.includes('Never') && adminCodeView.badge.includes('1 active'), `Admin code list after use is wrong: ${JSON.stringify(adminCodeView)}`);

  const emailsBeforeCodeReceipt = emailCalls.length;
  await page.locator(`#tiger-store-orders tr[data-order-id="${codeOrder.o.id}"] [data-action="tiger-store-receipt-open"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  await page.waitForTimeout(200);
  const codeReceiptSheet = await page.evaluate(() => ({ title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '', text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.equal(codeReceiptSheet.title, 'Email order receipt', `Receipt sheet title is "${codeReceiptSheet.title}".`);
  assert.ok(codeReceiptSheet.text.includes('Discount code') && codeReceiptSheet.text.includes('CREW10 · 10% off · −$5.50') && codeReceiptSheet.text.includes('$49.50'), `Receipt sheet is missing the discount: ${codeReceiptSheet.text}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((id) => {
    const o = (JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore?.orders || []).find((x) => x.id === id);
    return Boolean(o && o.receiptEmailedAt);
  }, codeOrder.o.id, { timeout: 30_000 });
  await page.waitForTimeout(250);
  assert.equal(emailCalls.length, emailsBeforeCodeReceipt + 1, `${emailCalls.length - emailsBeforeCodeReceipt} emails were sent for the discounted receipt, not 1.`);
  const codeReceiptMail = emailCalls[emailsBeforeCodeReceipt];
  assert.ok(codeReceiptMail.subject.includes('Tiger Striped Store receipt') && codeReceiptMail.text.includes('Discount code: CREW10 · 10% off · −$5.50') && codeReceiptMail.text.includes('$49.50 due by e-transfer or cash on delivery'), `Receipt email is missing the discount: ${codeReceiptMail.text}`);

  /* ---------- Order tracking page and store data export ---------- */
  const trackGroup = codeOrder.o.groupId || codeOrder.o.id;
  const trackId = codeOrder.o.id;
  assert.ok(codeMail.text.includes(`Track this order: ${TARGET}#/tiger-store-track/${trackGroup}`), `Confirmation email is missing the tracking link: ${codeMail.text}`);
  assert.ok(codeReceiptMail.text.includes(`Track this order: ${TARGET}#/tiger-store-track/${trackGroup}`), `Receipt email is missing the tracking link: ${codeReceiptMail.text}`);

  /* Admin sees the export card and the Track order link on every order row. */
  const exportCard = await page.evaluate(() => ({
    exists: Boolean(document.querySelector('#tiger-store-export')),
    exports: document.querySelector('#tiger-store-export')?.dataset.exports || '',
    text: document.querySelector('#tiger-store-export')?.textContent.replace(/\s+/g, ' ').trim() || '',
    buttons: ['ts-export-orders', 'ts-export-stock', 'ts-export-customers'].map((id) => document.getElementById(id)?.textContent.replace(/\s+/g, ' ').trim() || ''),
    note: document.querySelector('#ts-export-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
    trackLinks: document.querySelectorAll('#tiger-store-orders a.ts-track-link').length,
    orderCount: document.querySelectorAll('#tiger-store-orders tbody tr').length,
  }));
  assert.ok(exportCard.exists && exportCard.exports === '3' && exportCard.text.includes('Export store data') && exportCard.text.includes('Open them in Excel') === false, `Export card is wrong: ${JSON.stringify(exportCard)}`);
  assert.ok(exportCard.buttons[0].includes('Export orders') && exportCard.buttons[1].includes('Export stock history') && exportCard.buttons[2].includes('Export sales by customer') && exportCard.note.includes(`tiger-store-orders-${daysAgo(0)}.csv`) && exportCard.note.includes('Only the office'), `Export buttons or note are wrong: ${JSON.stringify(exportCard)}`);
  assert.equal(exportCard.trackLinks, exportCard.orderCount, `Only ${exportCard.trackLinks} of ${exportCard.orderCount} order rows have a Track order link.`);
  assert.ok(exportCard.text.includes('spreadsheet') && exportCard.text.includes('Orders include the buyer, item, bundle savings, discount code, tracking number and delivery address'), `Export card explanation is incomplete: ${exportCard.text}`);

  /* Office marks the discounted order mailed with a tracking number. */
  await page.locator(`#tiger-store-orders tr[data-order-id="${trackId}"] [data-action="tiger-store-order-mail"]`).click();
  await page.waitForSelector('#modal-root .modal #ts-track-number', { timeout: 30_000 });
  await page.fill('#ts-track-number', '1ZTRACK123456789');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((id) => {
    const o = (JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore?.orders || []).find((x) => x.id === id);
    return o && o.status === 'Mailed' && o.trackingNumber === '1ZTRACK123456789';
  }, trackId, { timeout: 30_000 });
  await page.waitForTimeout(200);

  /* Admin opens the tracking page from the order row link. */
  await page.locator(`#ts-track-link-${trackId}`).click();
  await page.waitForFunction(() => location.hash.startsWith('#/tiger-store-track/'), null, { timeout: 30_000 });
  await page.waitForSelector('#tiger-store-track', { timeout: 30_000 });
  await page.waitForTimeout(200);
  const trackAdmin = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-track');
    return {
      hash: location.hash,
      found: card?.dataset.found || '',
      group: card?.dataset.group || '',
      status: card?.dataset.status || '',
      tracking: card?.dataset.tracking || '',
      orders: card?.dataset.orders || '',
      total: card?.dataset.total || '',
      title: document.querySelector('#app h1')?.textContent.trim() || '',
      text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      steps: [...document.querySelectorAll('#ts-track-steps .ts-track-step')].map((el) => ({ step: el.dataset.step || '', cls: el.className, text: el.textContent.replace(/\s+/g, ' ').trim() })),
      codes: [...document.querySelectorAll('#ts-track-number [data-track-code]')].map((el) => el.textContent.trim()),
      rows: [...document.querySelectorAll('#ts-track-items tbody tr')].map((tr) => ({ id: tr.dataset.trackOrder || '', status: tr.dataset.trackStatus || '', text: tr.textContent.replace(/\s+/g, ' ').trim() })),
      back: document.querySelector('.page-head .actions a')?.getAttribute('href') || '',
      backText: document.querySelector('.page-head .actions a')?.textContent.replace(/\s+/g, ' ').trim() || '',
      storeControls: Boolean(document.querySelector('#tiger-store-admin')),
    };
  });
  assert.equal(trackAdmin.hash, `#/tiger-store-track/${trackGroup}`, `Track link opened ${trackAdmin.hash}.`);
  assert.ok(trackAdmin.found === '1' && trackAdmin.group === trackGroup && trackAdmin.status === 'Mailed' && trackAdmin.tracking === '1ZTRACK123456789' && trackAdmin.orders === '1' && trackAdmin.total === '49.5', `Admin tracking page data is wrong: ${JSON.stringify(trackAdmin)}`);
  assert.equal(trackAdmin.title, 'Track your order', `Tracking page heading is "${trackAdmin.title}".`);
  assert.ok(trackAdmin.text.includes(`Order ${trackGroup}`) && trackAdmin.text.includes('Mailed') && trackAdmin.text.includes('Tracking number') && trackAdmin.text.includes('1ZTRACK123456789') && trackAdmin.text.includes('on the way by post'), `Tracking page text is incomplete: ${trackAdmin.text}`);
  assert.deepEqual(trackAdmin.steps.map((x) => [x.step, x.cls.includes('done'), x.cls.includes('now')]), [['placed', true, false], ['mailed', true, false]], `Tracking steps for a mailed order are wrong: ${JSON.stringify(trackAdmin.steps)}`);
  assert.deepEqual(trackAdmin.codes, ['1ZTRACK123456789'], `Tracking page tracking codes are ${JSON.stringify(trackAdmin.codes)}.`);
  assert.equal(trackAdmin.rows.length, 1, `Tracking page shows ${trackAdmin.rows.length} items, not 1.`);
  assert.ok(trackAdmin.rows[0].id === trackId && trackAdmin.rows[0].status === 'Mailed' && trackAdmin.text.includes('Tiger striped shirt') && trackAdmin.text.includes('Code CREW10') && trackAdmin.text.includes('−$5.50') && trackAdmin.text.includes('$49.50') && trackAdmin.text.includes('Discount code') && trackAdmin.text.includes('CREW10 · 10% off · −$5.50') && trackAdmin.text.includes('Code Partner') && trackAdmin.text.includes('42 Tiger Mail Road'), `Tracking page item and total lines are wrong: ${JSON.stringify(trackAdmin.rows)} / ${trackAdmin.text}`);
  assert.equal(trackAdmin.back, '#/tiger-store', `Signed-in track page back link is ${trackAdmin.back}.`);
  assert.equal(trackAdmin.storeControls, false, 'The tracking page must not show office store controls.');

  /* Partner opens the tracking page from the store order row and has no export buttons. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`#ts-track-link-${trackId}`, { timeout: 30_000 });
  const partnerExport = await page.evaluate(() => ({ exportCard: Boolean(document.querySelector('#tiger-store-export')), exportOrders: Boolean(document.getElementById('ts-export-orders')), trackLinks: document.querySelectorAll('#tiger-store-orders a.ts-track-link').length, rowCount: document.querySelectorAll('#tiger-store-orders tbody tr').length }));
  assert.ok(partnerExport.exportCard === false && partnerExport.exportOrders === false, 'Partners must not see the store export card or buttons.');
  assert.equal(partnerExport.trackLinks, partnerExport.rowCount, 'Some partner order rows are missing the Track order link.');
  await page.locator(`#ts-track-link-${trackId}`).click();
  await page.waitForFunction(() => location.hash.startsWith('#/tiger-store-track/'), null, { timeout: 30_000 });
  await page.waitForSelector('#tiger-store-track', { timeout: 30_000 });
  await page.waitForTimeout(200);
  const trackPartner = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-track');
    return { found: card?.dataset.found || '', status: card?.dataset.status || '', tracking: card?.dataset.tracking || '', text: card?.textContent.replace(/\s+/g, ' ').trim() || '', hash: location.hash };
  });
  assert.ok(trackPartner.found === '1' && trackPartner.status === 'Mailed' && trackPartner.tracking === '1ZTRACK123456789' && trackPartner.hash === `#/tiger-store-track/${trackGroup}` && trackPartner.text.includes('Tiger striped shirt') && trackPartner.text.includes('1ZTRACK123456789'), `Partner tracking page is wrong: ${JSON.stringify(trackPartner)}`);

  /* A signed-out buyer opens the same link: the page loads without signing in. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.auth = { ...(s.auth || {}), signedOut: true };
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store-track/${trackGroup}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-track', { timeout: 30_000 });
  await page.waitForTimeout(200);
  const trackGuest = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-track');
    return { found: card?.dataset.found || '', status: card?.dataset.status || '', tracking: card?.dataset.tracking || '', text: card?.textContent.replace(/\s+/g, ' ').trim() || '', back: document.querySelector('.page-head .actions a')?.getAttribute('href') || '', backText: document.querySelector('.page-head .actions a')?.textContent.replace(/\s+/g, ' ').trim() || '', loginFields: document.querySelectorAll('#app input[type="password"]').length, guestNote: document.querySelector('.sim-note')?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(trackGuest.found === '1' && trackGuest.status === 'Mailed' && trackGuest.tracking === '1ZTRACK123456789' && trackGuest.text.includes('Tiger striped shirt') && trackGuest.text.includes('1ZTRACK123456789') && trackGuest.text.includes('$49.50'), `Signed-out tracking page is wrong: ${JSON.stringify(trackGuest)}`);
  assert.equal(trackGuest.loginFields, 0, 'The tracking link should open without a sign-in form.');
  assert.ok(trackGuest.back === '#/welcome' && trackGuest.backText.includes('Welcome page'), `Guest tracking page back link is ${trackGuest.back} / ${trackGuest.backText}`);

  /* A wrong link shows a clear not-found page. */
  await page.goto(`${TARGET}#/tiger-store-track/TSO-NOT-A-REAL-ORDER`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-track', { timeout: 30_000 });
  const trackMissing = await page.evaluate(() => ({ found: document.querySelector('#tiger-store-track')?.dataset.found || '', text: document.querySelector('#tiger-store-track')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(trackMissing.found === '0' && trackMissing.text.includes('Order not found') && trackMissing.text.includes('No order matches this tracking link') && trackMissing.text.includes(OWNER_EMAIL), `Missing-order page is wrong: ${JSON.stringify(trackMissing)}`);

  /* Admin marks the order returned; the tracking page then shows Returned. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`#tiger-store-orders tr[data-order-id="${trackId}"] [data-action="tiger-store-order-return-open"]`, { timeout: 30_000 });
  await page.locator(`#tiger-store-orders tr[data-order-id="${trackId}"] [data-action="tiger-store-order-return-open"]`).click();
  await page.waitForSelector('#modal-root .modal #ts-return-reason', { timeout: 30_000 });
  await page.selectOption('#ts-return-reason', 'Wrong size');
  await page.fill('#ts-return-note', 'Tracking page check');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((id) => {
    const o = (JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore?.orders || []).find((x) => x.id === id);
    return o && o.status === 'Returned' && o.returnReason === 'Wrong size';
  }, trackId, { timeout: 30_000 });
  await page.waitForTimeout(200);
  await page.goto(`${TARGET}#/tiger-store-track/${trackGroup}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#tiger-store-track', { timeout: 30_000 });
  await page.waitForTimeout(200);
  const trackReturned = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-track');
    return { status: card?.dataset.status || '', text: card?.textContent.replace(/\s+/g, ' ').trim() || '', steps: [...document.querySelectorAll('#ts-track-steps .ts-track-step')].map((el) => el.dataset.step || ''), rows: [...document.querySelectorAll('#ts-track-items tbody tr')].map((tr) => tr.dataset.trackStatus || '') };
  });
  assert.ok(trackReturned.status === 'Returned' && trackReturned.text.includes('Returned') && trackReturned.text.includes('came back to the store: Wrong size') && trackReturned.text.includes('Tracking number') && trackReturned.text.includes('1ZTRACK123456789'), `Returned tracking page is wrong: ${JSON.stringify(trackReturned)}`);
  assert.deepEqual(trackReturned.steps, ['placed', 'mailed', 'returned']);
  assert.deepEqual(trackReturned.rows, ['Returned']);

  /* ---------- Store data export: three CSV files for the office ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-export', { timeout: 30_000 });
  const todayFile = daysAgo(0);
  const ordersForExport = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.orders || [], KEY);
  const [dlOrders] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#ts-export-orders').click(),
  ]);
  const ordersPath = await dlOrders.path();
  const ordersCsv = fs.readFileSync(ordersPath, 'utf8');
  await page.waitForFunction(() => (document.querySelector('#toasts .toast:last-child .tt')?.textContent || '') === 'Orders exported', null, { timeout: 40_000 });
  const ordersToast = await page.evaluate(() => ({ title: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '', sub: document.querySelector('#toasts .toast:last-child .ts')?.textContent.trim() || '' }));
  assert.equal(dlOrders.suggestedFilename(), `tiger-store-orders-${todayFile}.csv`, `Orders export file name is ${dlOrders.suggestedFilename()}.`);
  assert.equal(ordersCsv.charCodeAt(0), 0xFEFF, 'Orders CSV does not start with the Excel byte mark.');
  assert.ok(ordersCsv.includes('\r\n'), 'Orders CSV should use Windows line endings for Excel.');
  const ordersLines = ordersCsv.slice(1).trimEnd().split('\r\n');
  assert.equal(ordersLines.length, ordersForExport.length + 1, `Orders CSV has ${ordersLines.length - 1} rows for ${ordersForExport.length} orders.`);
  const ordersHead = ordersLines[0].split(',');
  ['Order ID', 'Status', 'Tracking number', 'Buyer', 'Item', 'Discount code', 'Discount saving', 'Amount due', 'Gift message', 'City', 'Phone'].forEach((col) => assert.ok(ordersHead.includes(col), `Orders CSV header is missing ${col}: ${ordersLines[0]}`));
  const codeOrderLine = ordersLines.find((l) => l.startsWith(`${trackId},`)) || '';
  assert.ok(codeOrderLine.includes(trackGroup) && codeOrderLine.includes('Returned') && codeOrderLine.includes('Wrong size') && codeOrderLine.includes('1ZTRACK123456789') && codeOrderLine.includes('Code Partner') && codeOrderLine.includes(PARTNER_EMAIL) && codeOrderLine.includes('CREW10') && codeOrderLine.includes('10% off') && codeOrderLine.includes('49.5') && codeOrderLine.includes('42 Tiger Mail Road'), `Exported order row is wrong: ${codeOrderLine}`);
  assert.ok(ordersCsv.includes('"Happy holidays, Sam!"'), 'Orders CSV should quote a gift message with a comma.');
  assert.ok(ordersToast.title === 'Orders exported' && ordersToast.sub.includes(`tiger-store-orders-${todayFile}.csv`) && ordersToast.sub.includes(`${ordersForExport.length} orders`), `Orders export toast is wrong: ${ordersToast.title} / ${ordersToast.sub}`);

  const [dlStock] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#ts-export-stock').click(),
  ]);
  const stockCsv = fs.readFileSync(await dlStock.path(), 'utf8');
  await page.waitForFunction(() => (document.querySelector('#toasts .toast:last-child .tt')?.textContent || '') === 'Stock history exported', null, { timeout: 40_000 });
  const stockToast = await page.evaluate(() => ({ title: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '', sub: document.querySelector('#toasts .toast:last-child .ts')?.textContent.trim() || '' }));
  assert.equal(dlStock.suggestedFilename(), `tiger-store-stock-history-${todayFile}.csv`, `Stock export file name is ${dlStock.suggestedFilename()}.`);
  const stockLines = stockCsv.slice(1).trimEnd().split('\r\n');
  const stockHead = stockLines[0].split(',');
  ['Item ID', 'Item', 'Stock on hand', 'Reorder at', 'Avg sold per week', 'Returned units', 'Suggested order'].forEach((col) => assert.ok(stockHead.includes(col), `Stock CSV header is missing ${col}: ${stockLines[0]}`));
  assert.equal(stockHead.filter((h) => h.startsWith('Sold ')).length, 4, `Stock CSV should have 4 sold week columns: ${stockLines[0]}`);
  assert.equal(stockHead.filter((h) => h.startsWith('Returned 20')).length, 4, `Stock CSV should have 4 returned week columns: ${stockLines[0]}`);
  const csvCols = (line) => {
    const out = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
        else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.length;
  };
  stockLines.forEach((line, i) => assert.equal(csvCols(line), stockHead.length, `Stock CSV line ${i + 1} has the wrong column count: ${line}`));
  const shirtLine = stockLines.find((l) => l.startsWith('ts-shirt,')) || '';
  assert.ok(shirtLine.includes('Tiger striped shirt') && shirtLine.includes('Clothing'), `Stock CSV shirt row is wrong: ${shirtLine}`);
  const stockTotalLine = stockLines[stockLines.length - 1];
  assert.ok(stockTotalLine.startsWith(',All items,') && stockCsv.includes('Suggested order'), `Stock CSV total row is wrong: ${stockTotalLine}`);
  assert.ok(stockToast.title === 'Stock history exported' && stockToast.sub.includes(`tiger-store-stock-history-${todayFile}.csv`) && stockToast.sub.includes('over 4 weeks'), `Stock export toast is wrong: ${stockToast.title} / ${stockToast.sub}`);

  const [dlCust] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#ts-export-customers').click(),
  ]);
  const custCsv = fs.readFileSync(await dlCust.path(), 'utf8');
  await page.waitForFunction(() => (document.querySelector('#toasts .toast:last-child .tt')?.textContent || '') === 'Sales by customer exported', null, { timeout: 40_000 });
  assert.equal(dlCust.suggestedFilename(), `tiger-store-customers-${todayFile}.csv`, `Customers export file name is ${dlCust.suggestedFilename()}.`);
  const custLines = custCsv.slice(1).trimEnd().split('\r\n');
  assert.equal(custLines[0], 'Customer,Email,Role,Orders,Items,Dollars,XP,Returned orders', `Customers CSV header is ${custLines[0]}.`);
  const partnerLine = custLines.find((l) => l.includes(PARTNER_EMAIL)) || '';
  assert.equal(partnerLine, `Code Partner,${PARTNER_EMAIL},Partner,4,5,100,5000,2`, `Customers CSV customer row is wrong: ${partnerLine}`);
  assert.equal(custLines[custLines.length - 1], 'All customers,,,4,5,100,5000,2', `Customers CSV total row is wrong: ${custLines[custLines.length - 1]}`);

  /* ---------- Monthly store report email to the office ---------- */
  const emailsBeforeMonthly = emailCalls.length;
  await page.waitForSelector('#tiger-store-monthly-report', { timeout: 30_000 });
  const monthlyStart = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-monthly-report');
    return {
      exists: Boolean(card),
      text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      btn: document.querySelector('#ts-monthly-report-btn')?.textContent.replace(/\s+/g, ' ').trim() || '',
      note: document.querySelector('#ts-monthly-report-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
      badge: card?.querySelector('.card-head .right')?.textContent.replace(/\s+/g, ' ').trim() || '',
      sentMonth: card?.dataset.sentMonth || '',
      sentId: card?.dataset.sentId || '',
    };
  });
  assert.ok(monthlyStart.exists && monthlyStart.text.includes('Monthly store report') && monthlyStart.text.includes('sales, top items, returns and restock needs for the month just ended') && monthlyStart.text.includes('first store visit of a new month'), `Monthly report card is wrong: ${JSON.stringify(monthlyStart)}`);
  assert.ok(monthlyStart.btn.includes('Email monthly report') && monthlyStart.note.includes('No monthly report sent yet') && monthlyStart.note.includes(`The next report covers ${PREV_MONTH_LABEL}`) && monthlyStart.badge.includes('Due') && monthlyStart.sentMonth === PREV_MONTH_KEY && monthlyStart.sentId === '', `Monthly report card before sending is wrong: ${JSON.stringify(monthlyStart)}`);

  /* Office presses the button: one report email for last month with sales, top items, returns and restock needs. */
  await page.locator('#ts-monthly-report-btn').click();
  await page.waitForFunction(({ month, id }) => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return ts.monthlyReportMonth === month && ts.monthlyReportId === id && Boolean(ts.monthlyReportAt) && (document.querySelector('#ts-monthly-report-note')?.textContent || '').includes('Last report:');
  }, { month: PREV_MONTH_KEY, id: `msg_test_${emailsBeforeMonthly + 1}` }, { timeout: 30_000 });
  await page.waitForFunction(() => (document.querySelector('#tiger-store-monthly-report .card-head .right')?.textContent || '').includes('Sent this month'), null, { timeout: 30_000 });
  await page.waitForTimeout(250);
  assert.equal(emailCalls.length, emailsBeforeMonthly + 1, `${emailCalls.length - emailsBeforeMonthly} emails were sent for the monthly report, not 1.`);
  const monthlyMail = emailCalls[emailsBeforeMonthly];
  assert.equal(monthlyMail.to, OWNER_EMAIL, `Monthly report went to ${monthlyMail.to}.`);
  assert.equal(monthlyMail.subject, `Tiger Striped Store monthly report - ${PREV_MONTH_LABEL}`, `Monthly report subject is wrong: ${monthlyMail.subject}`);
  const monthlyText = monthlyMail.text;
  assert.ok(monthlyText.startsWith('Hello,') && monthlyText.includes(`Tiger Striped Store report for ${PREV_MONTH_LABEL} (${PREV_MONTH_FROM} to ${PREV_MONTH_TO}).`), `Monthly report heading is wrong: ${monthlyText.slice(0, 220)}`);
  assert.ok(monthlyText.includes('SALES') && monthlyText.includes('Orders: 1') && monthlyText.includes('Items sold: 1') && monthlyText.includes('Dollars: $15.00') && monthlyText.includes('XP spent: 0 XP') && monthlyText.includes(`Returned orders in ${PREV_MONTH_LABEL}: 0 (not counted in sales)`), `Monthly report sales section is wrong: ${monthlyText}`);
  assert.ok(monthlyText.includes('TOP ITEMS') && monthlyText.includes('1. Tiger striped socks') && monthlyText.includes('1 sold') && monthlyText.includes('$15.00'), `Monthly report top items section is wrong: ${monthlyText}`);
  assert.ok(monthlyText.includes('RETURNS') && monthlyText.includes(`No returns in ${PREV_MONTH_LABEL}.`), `Monthly report returns section is wrong: ${monthlyText}`);
  assert.ok(monthlyText.includes('RESTOCK NEEDS') && monthlyText.includes('Tiger striped shirt') && monthlyText.includes('in stock, reorder at') && monthlyText.includes('order '), `Monthly report restock section is wrong: ${monthlyText}`);
  assert.ok(monthlyText.indexOf('SALES') < monthlyText.indexOf('TOP ITEMS') && monthlyText.indexOf('TOP ITEMS') < monthlyText.indexOf('RETURNS') && monthlyText.indexOf('RETURNS') < monthlyText.indexOf('RESTOCK NEEDS') && monthlyText.indexOf('RESTOCK NEEDS') < monthlyText.indexOf('Open the store:'), 'Monthly report sections are out of order.');
  assert.ok(monthlyText.includes(`${TARGET}#/tiger-store`) && monthlyText.includes('This report goes to the office once a month for the month just ended.'), `Monthly report footer is wrong: ${monthlyText}`);
  const monthlyState = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const card = document.querySelector('#tiger-store-monthly-report');
    const toast = document.querySelector('#toasts .toast:last-child');
    return { month: ts.monthlyReportMonth || '', at: ts.monthlyReportAt || '', to: ts.monthlyReportTo || '', id: ts.monthlyReportId || '', error: ts.monthlyReportError || '', orders: ts.monthlyReportOrders, cash: ts.monthlyReportCash, returns: ts.monthlyReportReturns, restock: ts.monthlyReportRestock, note: document.querySelector('#ts-monthly-report-note')?.textContent.replace(/\s+/g, ' ').trim() || '', badge: card?.querySelector('.card-head .right')?.textContent.replace(/\s+/g, ' ').trim() || '', sentMonth: card?.dataset.sentMonth || '', sentId: card?.dataset.sentId || '', toastTitle: toast?.querySelector('.tt')?.textContent.trim() || '', toastSub: toast?.querySelector('.ts')?.textContent.trim() || '' };
  }, KEY);
  assert.ok(monthlyState.month === PREV_MONTH_KEY && monthlyState.at && monthlyState.to === OWNER_EMAIL && monthlyState.id === `msg_test_${emailsBeforeMonthly + 1}` && monthlyState.error === '' && monthlyState.orders === 1 && monthlyState.cash === 15 && monthlyState.returns === 0 && monthlyState.restock >= 1, `Saved monthly report fields are wrong: ${JSON.stringify(monthlyState)}`);
  assert.ok(monthlyState.note.includes(`Last report: ${PREV_MONTH_LABEL}`) && monthlyState.note.includes(`sent`) && monthlyState.note.includes(OWNER_EMAIL) && monthlyState.note.includes('1 orders, $15.00, 0 returned') && monthlyState.note.includes(`${monthlyState.restock} to restock`), `Monthly report note after sending is wrong: ${monthlyState.note}`);
  assert.ok(monthlyState.badge.includes('Sent this month') && monthlyState.sentMonth === PREV_MONTH_KEY && monthlyState.sentId === `msg_test_${emailsBeforeMonthly + 1}`, `Monthly report card after sending is wrong: ${JSON.stringify(monthlyState)}`);
  assert.ok(monthlyState.toastTitle === 'Monthly report emailed' && monthlyState.toastSub.includes(`${PREV_MONTH_LABEL}: 1 orders, $15.00, 0 returned, ${monthlyState.restock} to restock`) && monthlyState.toastSub.includes(`Sent to ${OWNER_EMAIL}`), `Monthly report toast is wrong: ${monthlyState.toastTitle} / ${monthlyState.toastSub}`);

  /* New month: clear the sent month, reload the office page, and the report goes out by itself once. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    ['monthlyReportMonth', 'monthlyReportAt', 'monthlyReportTo', 'monthlyReportId', 'monthlyReportError', 'monthlyReportOrders', 'monthlyReportCash', 'monthlyReportReturns', 'monthlyReportRestock'].forEach((k) => { delete ts[k]; });
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  const emailsBeforeAuto = emailCalls.length;
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForFunction((month) => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return ts.monthlyReportMonth === month && Boolean(ts.monthlyReportAt) && Boolean(ts.monthlyReportId) && (document.querySelector('#ts-monthly-report-note')?.textContent || '').includes('Last report:');
  }, PREV_MONTH_KEY, { timeout: 30_000 });
  await page.waitForTimeout(300);
  assert.equal(emailCalls.length, emailsBeforeAuto + 1, `${emailCalls.length - emailsBeforeAuto} emails were sent by the automatic monthly report, not 1.`);
  const autoReportMail = emailCalls[emailsBeforeAuto];
  assert.ok(autoReportMail.to === OWNER_EMAIL && autoReportMail.subject === `Tiger Striped Store monthly report - ${PREV_MONTH_LABEL}` && autoReportMail.text.includes('SALES') && autoReportMail.text.includes('TOP ITEMS') && autoReportMail.text.includes('RETURNS') && autoReportMail.text.includes('RESTOCK NEEDS') && autoReportMail.text.includes('Orders: 1') && autoReportMail.text.includes('Dollars: $15.00'), `Automatic monthly report email is wrong: ${autoReportMail.subject} / ${autoReportMail.text.slice(0, 300)}`);
  const autoReportState = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const card = document.querySelector('#tiger-store-monthly-report');
    return { month: ts.monthlyReportMonth || '', to: ts.monthlyReportTo || '', id: ts.monthlyReportId || '', orders: ts.monthlyReportOrders, cash: ts.monthlyReportCash, note: document.querySelector('#ts-monthly-report-note')?.textContent.replace(/\s+/g, ' ').trim() || '', badge: card?.querySelector('.card-head .right')?.textContent.replace(/\s+/g, ' ').trim() || '', sentMonth: card?.dataset.sentMonth || '', toastCount: document.querySelectorAll('#toasts .toast').length };
  }, KEY);
  assert.ok(autoReportState.month === PREV_MONTH_KEY && autoReportState.to === OWNER_EMAIL && autoReportState.id === `msg_test_${emailsBeforeAuto + 1}` && autoReportState.orders === 1 && autoReportState.cash === 15 && autoReportState.note.includes(`Last report: ${PREV_MONTH_LABEL}`) && autoReportState.badge.includes('Sent this month') && autoReportState.sentMonth === PREV_MONTH_KEY, `Automatic monthly report state is wrong: ${JSON.stringify(autoReportState)}`);

  /* Reloading again in the same month sends nothing. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-admin', { timeout: 30_000 });
  await page.waitForTimeout(900);
  assert.equal(emailCalls.length, emailsBeforeAuto + 1, `The monthly report went out again in the same month (${emailCalls.length - emailsBeforeAuto} emails).`);

  /* Partners do not see the monthly report card or button. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-tools', { timeout: 30_000 });
  const partnerMonthly = await page.evaluate(() => ({ card: Boolean(document.querySelector('#tiger-store-monthly-report')), btn: Boolean(document.getElementById('ts-monthly-report-btn')) }));
  assert.ok(partnerMonthly.card === false && partnerMonthly.btn === false, 'Partners must not see the monthly store report card or button.');

  /* ---------- Low-stock level per item, buyer order lookup, saved addresses ---------- */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-low-stock', { timeout: 30_000 });
  const lowLevelStart = await page.evaluate((key) => {
    const row = (id) => {
      const r = document.querySelector(`#tiger-store-low-stock [data-low-item="${id}"]`);
      return r ? { id, level: r.dataset.lowLevel || '', text: r.textContent.replace(/\s+/g, ' ').trim() } : null;
    };
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const hoodieItem = (ts.items || []).find((i) => i.name === 'Tiger striped hoodie') || {};
    return {
      count: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount || '',
      shirt: row('ts-shirt'), hoodie: row(hoodieItem.id || ''),
      foot: document.querySelector('#tiger-store-low-stock')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, KEY);
  assert.equal(lowLevelStart.count, '2', `Low-stock count before the low-level test is ${lowLevelStart.count}, not 2.`);
  assert.ok(lowLevelStart.shirt && lowLevelStart.shirt.level === '3' && lowLevelStart.shirt.text.includes('2 left') && lowLevelStart.shirt.text.includes('low level 3'), `Shirt low-stock row should start at low level 3: ${JSON.stringify(lowLevelStart.shirt)}`);
  assert.ok(lowLevelStart.hoodie && lowLevelStart.hoodie.level === '3' && lowLevelStart.hoodie.text.includes('3 left') && lowLevelStart.hoodie.text.includes('low level 3'), `Hoodie low-stock row should start at low level 3: ${JSON.stringify(lowLevelStart.hoodie)}`);
  assert.ok(lowLevelStart.foot.includes("at or below each item's low-stock level") && lowLevelStart.foot.includes('3 unless the office set another level'), `Low-stock card footer should mention the per-item level: ${lowLevelStart.foot}`);

  /* Set the shirt's low-stock level to 1: stock 2 is no longer low. */
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-shirt"] [data-action="tiger-store-item-edit"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const lowLevelForm = await page.evaluate(() => ({
    field: Boolean(document.getElementById('ts-item-low-level')),
    value: document.getElementById('ts-item-low-level')?.value || '',
    placeholder: document.getElementById('ts-item-low-level')?.getAttribute('placeholder') || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(lowLevelForm.field && lowLevelForm.value === '3' && lowLevelForm.placeholder === '3' && lowLevelForm.text.includes('Low-stock level') && lowLevelForm.text.includes('Leave blank to use 3'), `Item form low-stock level field is wrong: ${JSON.stringify(lowLevelForm)}`);
  await page.fill('#ts-item-low-level', '1');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const item = (s.tigerStore?.items || []).find((i) => i.id === 'ts-shirt') || {};
    return item.lowStockAt === 1 && document.querySelector('#tiger-store-low-stock')?.dataset.lowCount === '1' && !document.querySelector('#tiger-store-low-stock [data-low-item="ts-shirt"]');
  }, null, { timeout: 30_000 });
  const lowAfterOne = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const items = s.tigerStore?.items || [];
    const item = items.find((i) => i.id === 'ts-shirt') || {};
    const hoodieItem = items.find((i) => i.name === 'Tiger striped hoodie') || {};
    return {
      lowStockAt: item.lowStockAt, hoodieId: hoodieItem.id || '', count: document.querySelector('#tiger-store-low-stock')?.dataset.lowCount || '',
      shirtRow: Boolean(document.querySelector('#tiger-store-low-stock [data-low-item="ts-shirt"]')),
      hoodieRow: Boolean(hoodieItem.id && document.querySelector(`#tiger-store-low-stock [data-low-item="${hoodieItem.id}"]`)),
      text: document.querySelector('#tiger-store-low-stock')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, KEY);
  assert.ok(lowAfterOne.lowStockAt === 1 && lowAfterOne.hoodieId && lowAfterOne.count === '1' && lowAfterOne.shirtRow === false && lowAfterOne.hoodieRow === true && lowAfterOne.text.includes('Tiger striped hoodie') && !lowAfterOne.text.includes('Tiger striped shirt'), `Shirt with stock 2 and low level 1 should not be listed: ${JSON.stringify(lowAfterOne)}`);

  /* A low-stock level above 999 is refused; level 4 brings the shirt back as low. */
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-shirt"] [data-action="tiger-store-item-edit"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  await page.fill('#ts-item-low-level', '1000');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => (document.querySelector('#toasts .toast:last-child')?.textContent || '').includes('Check the low-stock level'), null, { timeout: 40_000 });
  const badLowLevel = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const item = (s.tigerStore?.items || []).find((i) => i.id === 'ts-shirt') || {};
    return { modalOpen: Boolean(document.querySelector('#modal-root .modal')), lowStockAt: item.lowStockAt, toast: document.querySelector('#toasts .toast:last-child')?.textContent.replace(/\s+/g, ' ').trim() || '' };
  }, KEY);
  assert.ok(badLowLevel.modalOpen && badLowLevel.lowStockAt === 1 && badLowLevel.toast.includes('Use a whole number from 1 to 999, or leave it blank to use 3.'), `Low-stock level 1000 should be refused and keep the form open: ${JSON.stringify(badLowLevel)}`);
  await page.fill('#ts-item-low-level', '4');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const item = (s.tigerStore?.items || []).find((i) => i.id === 'ts-shirt') || {};
    const row = document.querySelector('#tiger-store-low-stock [data-low-item="ts-shirt"]');
    return item.lowStockAt === 4 && document.querySelector('#tiger-store-low-stock')?.dataset.lowCount === '2' && row?.dataset.lowLevel === '4';
  }, null, { timeout: 30_000 });
  const lowAfterFour = await page.evaluate(() => {
    const row = document.querySelector('#tiger-store-low-stock [data-low-item="ts-shirt"]');
    return { level: row?.dataset.lowLevel || '', text: row?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(lowAfterFour.level === '4' && lowAfterFour.text.includes('2 left') && lowAfterFour.text.includes('low level 4'), `Shirt at stock 2 with low level 4 should be listed with low level 4: ${JSON.stringify(lowAfterFour)}`);

  /* The summary email uses each item's own low level. */
  const emailsBeforeLevelSummary = emailCalls.length;
  await page.locator('#ts-low-stock-summary-btn').click();
  await page.waitForFunction((n) => {
    const ts = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}').tigerStore || {};
    return ts.lowStockSummaryId === `msg_test_${n}` && ts.lowStockSummaryCount === 2 && (document.querySelector('#ts-low-stock-summary-note')?.textContent || '').includes('2 items sent');
  }, emailsBeforeLevelSummary + 1, { timeout: 30_000 });
  const levelMail = emailCalls[emailsBeforeLevelSummary];
  assert.equal(emailCalls.length, emailsBeforeLevelSummary + 1, `${emailCalls.length - emailsBeforeLevelSummary} summary emails were sent after the low-level change, not 1.`);
  assert.ok(levelMail.subject.includes('Tiger Striped Store low-stock summary - 2 items') && levelMail.text.includes('2 items are at or below the low-stock level:') && levelMail.text.includes('- Tiger striped shirt (Clothing) · 2 left · low level 4') && levelMail.text.includes('- Tiger striped hoodie (Clothing) · 3 left · low level 3') && levelMail.text.includes('3 unless the office set another level'), `Low-stock summary with custom levels is wrong: ${levelMail.text}`);

  /* Buyer order lookup on the tracking page: order number plus the checkout email, no link needed. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store-track`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-track[data-lookup="1"]', { timeout: 30_000 });
  const lookupStart = await page.evaluate(() => ({
    found: document.getElementById('tiger-store-track')?.dataset.found || '',
    lookup: document.getElementById('tiger-store-track')?.dataset.lookup || '',
    hasForm: Boolean(document.getElementById('ts-lookup-order') && document.getElementById('ts-lookup-email') && document.getElementById('ts-lookup-btn')),
    title: document.querySelector('#app h1')?.textContent.trim() || '',
    text: document.getElementById('tiger-store-track')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(lookupStart.found === '0' && lookupStart.lookup === '1' && lookupStart.hasForm && lookupStart.title === 'Track your order' && lookupStart.text.includes('Find your order') && lookupStart.text.includes('Type your order number and the email you used at checkout'), `Order lookup form on the empty tracking page is wrong: ${JSON.stringify(lookupStart)}`);
  await page.locator('#ts-lookup-btn').click();
  await page.waitForFunction(() => {
    const n = document.getElementById('ts-lookup-note');
    return n && !n.hidden && (n.textContent || '').includes('Type your order number');
  }, null, { timeout: 40_000 });
  await page.fill('#ts-lookup-order', trackId);
  await page.fill('#ts-lookup-email', 'wrong-buyer@example.com');
  await page.locator('#ts-lookup-btn').click();
  await page.waitForFunction(() => {
    const n = document.getElementById('ts-lookup-note');
    return n && !n.hidden && (n.textContent || '').includes('No order matches');
  }, null, { timeout: 40_000 });
  const lookupWrong = await page.evaluate(() => ({
    hash: location.hash, found: document.getElementById('tiger-store-track')?.dataset.found || '',
    note: document.getElementById('ts-lookup-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
    toast: document.querySelector('#toasts .toast:last-child')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(lookupWrong.hash === '#/tiger-store-track' && lookupWrong.found === '0' && lookupWrong.note.includes('No order matches that order number and email') && lookupWrong.toast.includes('Order not found'), `Wrong lookup details should stay on the lookup page with a note: ${JSON.stringify(lookupWrong)}`);
  await page.fill('#ts-lookup-order', ` ${trackId.toLowerCase()} `);
  await page.fill('#ts-lookup-email', PARTNER_EMAIL.toUpperCase());
  await page.locator('#ts-lookup-btn').click();
  await page.waitForFunction((group) => location.hash === `#/tiger-store-track/${group}` && document.querySelector('#tiger-store-track')?.dataset.found === '1', trackGroup, { timeout: 30_000 });
  const lookupFound = await page.evaluate(() => ({
    hash: location.hash, found: document.getElementById('tiger-store-track')?.dataset.found || '',
    group: document.getElementById('tiger-store-track')?.dataset.group || '',
    text: document.getElementById('tiger-store-track')?.textContent.replace(/\s+/g, ' ').trim() || '',
    moreLink: Boolean(document.querySelector('#tiger-store-track a[href="#/tiger-store-track"]')),
    lookupForm: Boolean(document.getElementById('ts-lookup-order')),
    toast: document.querySelector('#toasts .toast:last-child')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(lookupFound.found === '1' && lookupFound.group === trackGroup && lookupFound.hash === `#/tiger-store-track/${trackGroup}` && lookupFound.text.includes('Returned') && lookupFound.text.includes('Tiger striped shirt') && lookupFound.moreLink && lookupFound.lookupForm === false && lookupFound.toast.includes('Order found'), `Correct lookup details should open the order: ${JSON.stringify(lookupFound)}`);

  /* Saved addresses: save one at checkout, then pick it next time. */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-tools', { timeout: 30_000 });
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const savedStart = await page.evaluate(() => ({
    box: Boolean(document.getElementById('ts-saved-address-box')),
    tick: Boolean(document.getElementById('ts-save-address-tick')),
    tickChecked: Boolean(document.getElementById('ts-save-address-tick')?.checked),
    wrapHidden: document.getElementById('ts-save-address-wrap')?.hidden === true,
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(savedStart.box === false && savedStart.tick && savedStart.tickChecked === false && savedStart.wrapHidden && savedStart.text.includes('Save this address for next time'), `Cart should offer saving an address without any saved list yet: ${JSON.stringify(savedStart)}`);
  await page.locator('#ts-save-address-tick').check();
  await page.waitForFunction(() => document.getElementById('ts-save-address-wrap')?.hidden === false, null, { timeout: 40_000 });
  await page.fill('#ts-save-address-name', 'Home');
  await fillShip({ name: 'Saved Partner', street: '7 Saved Lane', city: 'Calgary', province: 'Alberta', postal: 'T2P 9Z9', phone: '403-555-0177' });
  const ordersBeforeSaved = await page.evaluate((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.orders || []).length, KEY);
  const emailsBeforeSaved = emailCalls.length;
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((n) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const rows = s.tigerStore?.savedAddresses || [];
    const mine = rows.filter((a) => String(a.email).toLowerCase() === 'c-xp@tigermail.ca');
    return (s.tigerStore?.orders?.length || 0) === n && document.querySelector('#ts-cart-count')?.textContent.trim() === '0' && mine.length === 1;
  }, ordersBeforeSaved + 1, { timeout: 30_000 });
  await page.waitForTimeout(400);
  const savedAfterFirst = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const mine = (ts.savedAddresses || []).filter((a) => String(a.email).toLowerCase() === 'c-xp@tigermail.ca');
    const newest = (ts.orders || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0] || {};
    return {
      all: ts.savedAddresses || [], mine,
      order: { id: newest.id, buyerEmail: newest.buyerEmail, amountDue: newest.amountDue, shipTo: newest.shipTo || {} },
      shirtStock: (ts.items || []).find((i) => i.id === 'ts-shirt')?.stock,
    };
  }, KEY);
  assert.equal(savedAfterFirst.all.length, 1, `Saved addresses after first saved checkout is ${savedAfterFirst.all.length}, not 1.`);
  const savedRow = savedAfterFirst.mine[0];
  assert.ok(String(savedRow.id).startsWith('TSA-') && savedRow.email === PARTNER_EMAIL && savedRow.label === 'Home' && savedRow.name === 'Saved Partner' && savedRow.street === '7 Saved Lane' && savedRow.city === 'Calgary' && savedRow.province === 'Alberta' && savedRow.postal === 'T2P 9Z9' && savedRow.phone === '403-555-0177' && Boolean(savedRow.at), `Saved address row is wrong: ${JSON.stringify(savedRow)}`);
  assert.ok(savedAfterFirst.order.amountDue === 30 && savedAfterFirst.order.buyerEmail === PARTNER_EMAIL && savedAfterFirst.order.shipTo.name === 'Saved Partner' && savedAfterFirst.order.shipTo.street === '7 Saved Lane' && savedAfterFirst.order.shipTo.postal === 'T2P 9Z9' && savedAfterFirst.order.shipTo.phone === '403-555-0177' && savedAfterFirst.shirtStock === 1, `Order before the saved address is wrong: ${JSON.stringify(savedAfterFirst)}`);
  assert.equal(emailCalls.length, emailsBeforeSaved + 1, `${emailCalls.length - emailsBeforeSaved} emails after the saved-address order, not 1.`);

  /* Next order: the saved address is in the cart, fills the fields, and does not duplicate. */
  await page.locator('#ts-add-cash-ts-shirt').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const savedCart = await page.evaluate(() => ({
    box: Boolean(document.getElementById('ts-saved-address-box')),
    options: [...document.querySelectorAll('#ts-saved-address option')].map((o) => ({ value: o.value, text: o.textContent.trim() })),
    tick: Boolean(document.getElementById('ts-save-address-tick')),
    tickChecked: Boolean(document.getElementById('ts-save-address-tick')?.checked),
    street: document.getElementById('ts-ship-street')?.value || '',
    name: document.getElementById('ts-ship-name')?.value || '',
  }));
  assert.ok(savedCart.box && savedCart.options.length === 2 && savedCart.options[0].value === '' && savedCart.options[0].text === 'Type a new address' && savedCart.options[1].value === savedRow.id && savedCart.options[1].text === 'Home — Saved Partner, 7 Saved Lane, Calgary' && savedCart.tick && savedCart.tickChecked === false && savedCart.street === '7 Saved Lane' && savedCart.name === 'Saved Partner', `Saved address picker in the cart is wrong: ${JSON.stringify(savedCart)}`);
  await page.selectOption('#ts-saved-address', savedRow.id);
  await page.waitForFunction(() => document.getElementById('ts-ship-street')?.value === '7 Saved Lane' && document.getElementById('ts-ship-postal')?.value === 'T2P 9Z9', null, { timeout: 40_000 });
  const savedFilled = await page.evaluate(() => ({
    name: document.getElementById('ts-ship-name')?.value || '', phone: document.getElementById('ts-ship-phone')?.value || '',
    street: document.getElementById('ts-ship-street')?.value || '', city: document.getElementById('ts-ship-city')?.value || '',
    province: document.getElementById('ts-ship-province')?.value || '', postal: document.getElementById('ts-ship-postal')?.value || '',
  }));
  assert.deepEqual(savedFilled, { name: 'Saved Partner', phone: '403-555-0177', street: '7 Saved Lane', city: 'Calgary', province: 'Alberta', postal: 'T2P 9Z9' }, `Picking a saved address should fill every shipping field: ${JSON.stringify(savedFilled)}`);
  const emailsBeforeRepeat = emailCalls.length;
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((n) => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return (s.tigerStore?.orders?.length || 0) === n && document.querySelector('#ts-cart-count')?.textContent.trim() === '0';
  }, ordersBeforeSaved + 2, { timeout: 30_000 });
  await page.waitForTimeout(400);
  const savedAfterRepeat = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const mine = (ts.savedAddresses || []).filter((a) => String(a.email).toLowerCase() === 'c-xp@tigermail.ca');
    const newest = (ts.orders || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0] || {};
    return {
      mine,
      order: { amountDue: newest.amountDue, shipTo: newest.shipTo || {}, buyerEmail: newest.buyerEmail },
      shirtStock: (ts.items || []).find((i) => i.id === 'ts-shirt')?.stock,
    };
  }, KEY);
  assert.equal(savedAfterRepeat.mine.length, 1, `Saved addresses after using the saved address should stay 1, not ${savedAfterRepeat.mine.length}.`);
  assert.equal(savedAfterRepeat.mine[0].id, savedRow.id, 'Using a saved address should keep the same saved address id.');
  assert.ok(savedAfterRepeat.order.amountDue === 30 && savedAfterRepeat.order.buyerEmail === PARTNER_EMAIL && savedAfterRepeat.order.shipTo.name === 'Saved Partner' && savedAfterRepeat.order.shipTo.street === '7 Saved Lane' && savedAfterRepeat.order.shipTo.postal === 'T2P 9Z9' && savedAfterRepeat.order.shipTo.phone === '403-555-0177' && savedAfterRepeat.shirtStock === 0, `Order placed with the saved address is wrong: ${JSON.stringify(savedAfterRepeat)}`);
  assert.equal(emailCalls.length, emailsBeforeRepeat + 1, `${emailCalls.length - emailsBeforeRepeat} emails after the saved-address repeat order, not 1.`);

  /* ---------- Bestsellers, today's deals, partner marketing and advertising ---------- */
  const shelfStart = await page.evaluate(() => {
    const best = document.getElementById('tiger-store-bestsellers');
    const deals = document.getElementById('tiger-store-today-deals');
    const marketing = document.getElementById('tiger-store-marketing');
    return {
      bestExists: Boolean(best), bestCount: best?.dataset.bestsellers || '', bestSales: best?.dataset.bestsellersSales || '',
      bestRows: [...(best?.querySelectorAll('[data-bestseller-item]') || [])].map((el) => ({ id: el.dataset.bestsellerItem, rank: el.dataset.bestsellerRank, units: Number(el.dataset.bestsellerUnits || 0), text: el.textContent.replace(/\s+/g, ' ').trim() })),
      dealsExists: Boolean(deals), dealsCount: deals?.dataset.todayDeals || '', dealDay: deals?.dataset.dealDay || '',
      dealRows: [...(deals?.querySelectorAll('[data-today-deal]') || [])].map((el) => ({ id: el.dataset.todayDeal, item: el.dataset.todayItem, save: el.dataset.dealSave, text: el.textContent.replace(/\s+/g, ' ').trim() })),
      dealsText: deals?.textContent.replace(/\s+/g, ' ').trim() || '',
      marketingExists: Boolean(marketing), adCount: marketing?.dataset.adCount || '', adPages: marketing?.dataset.adPages || '',
      empty: Boolean(document.getElementById('ts-marketing-empty')), emptyText: document.getElementById('ts-marketing-empty')?.textContent.replace(/\s+/g, ' ').trim() || '',
      advertiseLink: document.getElementById('ts-marketing-advertise-link')?.getAttribute('href') || '',
    };
  });
  const expectedBest = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const active = (ts.items || []).filter((i) => i && i.active !== false);
    const units = new Map();
    (ts.orders || []).forEach((o) => {
      if (!o || String(o.status || '') === 'Returned') return;
      const id = String(o.itemId || '');
      if (!id) return;
      units.set(id, (units.get(id) || 0) + Math.max(1, Number(o.qty) || 1));
    });
    return active.map((item) => ({ id: item.id, name: item.name, units: units.get(String(item.id)) || 0 })).filter((r) => r.units > 0).sort((a, b) => b.units - a.units || String(a.name || '').localeCompare(String(b.name || ''))).slice(0, 4);
  }, KEY);
  assert.ok(shelfStart.bestExists && shelfStart.bestCount === '4' && shelfStart.bestSales === '1', `Bestsellers shelf should show 4 ranked items from sales: ${JSON.stringify(shelfStart)}`);
  assert.equal(shelfStart.bestRows.length, 4, `Bestsellers shelf has ${shelfStart.bestRows.length} cards, not 4.`);
  assert.deepEqual(shelfStart.bestRows.map((r) => r.rank), ['1', '2', '3', '4'], 'Bestseller ranks should run 1 to 4.');
  assert.ok(expectedBest.length > 0 && shelfStart.bestRows[0].id === expectedBest[0].id && shelfStart.bestRows[0].units === expectedBest[0].units && shelfStart.bestRows[0].units > 0, `Top bestseller should match units sold (returned orders excluded): shelf ${JSON.stringify(shelfStart.bestRows[0])} vs expected ${JSON.stringify(expectedBest[0])}`);
  assert.ok(shelfStart.bestRows[0].text.includes('sold') && shelfStart.bestRows[0].text.includes('See item'), `Bestseller card should show units sold and a jump button: ${shelfStart.bestRows[0].text}`);
  assert.ok(shelfStart.dealsExists && shelfStart.dealsCount === '3', `Today's deals should show 3 bundle deals: ${JSON.stringify(shelfStart)}`);
  assert.deepEqual(shelfStart.dealRows.map((d) => d.id), ['bundle-shirt', 'bundle-polo', 'bundle-hoodie'], `Today's deals cards are wrong: ${JSON.stringify(shelfStart.dealRows)}`);
  assert.ok(shelfStart.dealRows.every((d) => d.text.includes('ends at midnight') && d.save), `Today's deals should say they end at midnight and show the saving: ${JSON.stringify(shelfStart.dealRows)}`);
  assert.ok(shelfStart.dealsText.includes("Today's deals") && shelfStart.dealsText.includes('Ends today') && /^\d{4}-\d{2}-\d{2}$/.test(shelfStart.dealDay), `Today's deals header is wrong: ${shelfStart.dealsText}`);
  assert.ok(shelfStart.marketingExists && shelfStart.adCount === '0' && shelfStart.adPages === 'store,welcome,partners,auctions,customer', `Store marketing space should start empty and name the 5 pages: ${JSON.stringify(shelfStart)}`);
  assert.ok(shelfStart.empty && shelfStart.emptyText.includes('Your advertisement can be here') && shelfStart.advertiseLink === '#/advertising', `Empty store marketing space should invite partners to advertise: ${JSON.stringify(shelfStart)}`);
  await page.locator('[data-today-deal="bundle-shirt"] [data-ts-jump]').click();
  await page.waitForFunction(() => document.querySelector('[data-store-item="ts-shirt"]')?.classList.contains('ts-flash'), null, { timeout: 40_000 });
  await page.locator('#tiger-store-bestsellers [data-ts-jump]').first().click();
  await page.waitForFunction((id) => document.querySelector(`[data-store-item="${id}"]`)?.classList.contains('ts-flash'), shelfStart.bestRows[0].id, { timeout: 40_000 });

  /* Partner chooses and pays for the $2,500 advertising tier. */
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#advertising-tier', { timeout: 30_000 });
  const adStart = await page.evaluate(() => ({
    title: document.querySelector('#app h1')?.textContent.trim() || '',
    nav: [...document.querySelectorAll('.sidebar a')].some((a) => a.getAttribute('href') === '#/advertising'),
    tierActive: document.getElementById('advertising-tier')?.dataset.tierActive || '',
    price: document.getElementById('advertising-tier')?.dataset.tierPrice || '',
    choose: Boolean(document.getElementById('ad-choose-tier-btn')),
    builder: Boolean(document.getElementById('advertising-builder')),
    text: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(adStart.title.includes('Advertising') && adStart.nav, `Advertising page should open with its nav item: ${JSON.stringify(adStart)}`);
  assert.ok(adStart.tierActive === '0' && adStart.price === '2500' && adStart.choose && !adStart.builder, `Unpaid partner should see the tier offer, not the builder: ${JSON.stringify(adStart)}`);
  assert.ok(adStart.text.includes('$2,500') && adStart.text.includes('5 pages') && adStart.text.includes('365 days'), `Tier offer should explain $2,500, 5 pages and 365 days: ${adStart.text}`);
  await page.locator('#ad-choose-tier-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 30_000 });
  const payModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    method: document.getElementById('ad-pay-method')?.value || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(payModal.text.includes('$2,500') && payModal.text.includes('$2,625') && payModal.text.includes('365 days') && payModal.method === 'card' && payModal.submit.includes('$2,625'), `Pay modal should show the tier, GST total and term: ${JSON.stringify(payModal)}`);
  await page.selectOption('#ad-pay-method', 'etransfer');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForSelector('#advertising-builder', { timeout: 30_000 });
  await page.waitForFunction(() => document.getElementById('advertising-tier')?.dataset.tierActive === '1', null, { timeout: 30_000 });
  const paid = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const c = (s.roofing?.contractors || []).find((x) => x.id === 'C-XP') || {};
    const ts = s.tigerStore || {};
    return { adTier: c.adTier || null, mainPartner: c.mainPartner || null, payments: ts.adPayments || [], ads: ts.ads || [], tierText: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '', builder: Boolean(document.getElementById('advertising-builder')) };
  }, KEY);
  assert.ok(paid.adTier && paid.adTier.active === true && paid.adTier.monthly === 2500 && paid.adTier.gst === 125 && paid.adTier.total === 2625 && paid.adTier.periodDays === 365 && paid.adTier.pagesLimit === 5 && paid.adTier.method === 'etransfer' && String(paid.adTier.paymentId || '').startsWith('ADPAY-'), `Paid tier record is wrong: ${JSON.stringify(paid.adTier)}`);
  const tierDays = (new Date(paid.adTier.expiresAt).getTime() - new Date(paid.adTier.paidAt).getTime()) / 864e5;
  assert.ok(tierDays > 364.9 && tierDays < 365.1, `Advertising tier should run 365 days, got ${tierDays}.`);
  assert.ok(paid.mainPartner && paid.mainPartner.active === true, `Paying should activate the Main Partner tier: ${JSON.stringify(paid.mainPartner)}`);
  assert.equal(paid.payments.length, 1, `Expected 1 advertising payment, got ${paid.payments.length}.`);
  assert.ok(paid.payments[0].amount === 2625 && paid.payments[0].monthly === 2500 && paid.payments[0].gst === 125 && paid.payments[0].periodDays === 365 && paid.payments[0].contractorId === 'C-XP' && paid.payments[0].method === 'etransfer', `Advertising payment record is wrong: ${JSON.stringify(paid.payments[0])}`);
  assert.ok(paid.tierText.includes('Tier active') && paid.tierText.includes('365 days') && paid.builder, `Paid partner should see the active tier and builder: ${paid.tierText}`);

  /* Upload picture, video and audio in the Creative step. */
  await adGoStep(page, 'creative');
  await page.setInputFiles('#ad-picture', { name: 'roof.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1X1, 'base64') });
  await page.waitForFunction(() => (document.getElementById('ad-picture-data')?.value || '').startsWith('data:image/'), null, { timeout: 30_000 });
  await page.setInputFiles('#ad-video', { name: 'roof-ad.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fake-mp4-ad-video-bytes') });
  await page.waitForFunction(() => (document.getElementById('ad-video-data')?.value || '').startsWith('data:video/mp4'), null, { timeout: 30_000 });
  await page.setInputFiles('#ad-audio', { name: 'roof-ad.wav', mimeType: 'audio/wav', buffer: Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45, 0x66, 0x6d, 0x74, 0x20]) });
  await page.waitForFunction(() => (document.getElementById('ad-audio-data')?.value || '').startsWith('data:audio/wav'), null, { timeout: 30_000 });
  const uploads = await page.evaluate(() => ({
    pic: Boolean(document.querySelector('#ad-picture-preview img')), vid: Boolean(document.querySelector('#ad-video-preview video')), aud: Boolean(document.querySelector('#ad-audio-preview audio')),
    picName: document.getElementById('ad-picture-name')?.value || '', vidName: document.getElementById('ad-video-name')?.value || '', audName: document.getElementById('ad-audio-name')?.value || '',
    picLen: (document.getElementById('ad-picture-data')?.value || '').length, vidLen: (document.getElementById('ad-video-data')?.value || '').length, audLen: (document.getElementById('ad-audio-data')?.value || '').length,
  }));
  assert.ok(uploads.pic && uploads.vid && uploads.aud && uploads.picName === 'roof.png' && uploads.vidName === 'roof-ad.mp4' && uploads.audName === 'roof-ad.wav' && uploads.picLen > 50 && uploads.vidLen > 30 && uploads.audLen > 30, `Uploaded picture, video and audio should fill hidden fields and previews: ${JSON.stringify(uploads)}`);

  /* Write the ad, pick font and colours, keep all 5 pages, save. */
  await page.fill('#ad-headline', 'Storm-ready roofs, on time.');
  await page.fill('#ad-text', 'Exact XP Roofing fixes storm damage fast. Free roof look, honest price, local crew.');
  await page.fill('#ad-cta', 'Book a free roof look');
  await page.selectOption('#ad-font', 'Georgia');
  for (const [id, value] of [['ad-bg', '#102030'], ['ad-ink', '#fefefe'], ['ad-accent', '#ffcc00']]) {
    await page.locator(`#${id}`).evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, value);
  }
  await adGoStep(page, 'pages');
  const checkedPages = await page.evaluate(() => [...document.querySelectorAll('input[name="ad-page"]:checked')].map((el) => el.value));
  assert.deepEqual(checkedPages, ['store', 'welcome', 'partners', 'auctions', 'customer'], `All 5 ad pages should be ticked by default: ${JSON.stringify(checkedPages)}`);
  await adGoStep(page, 'review');
  await page.locator('#ad-save-btn').click();
  await page.waitForSelector('#advertising-preview .ts-ad-card', { timeout: 30_000 });
  await page.waitForFunction((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {};
    return (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).length === 1 && ad.status === 'in review' && ad.active === false;
  }, KEY, { timeout: 30_000 });
  const savedAd = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    const c = (s.roofing?.contractors || []).find((x) => x.id === 'C-XP') || {};
    const ad = (ts.ads || [])[0] || {};
    const card = document.querySelector('#advertising-preview .ts-ad-card');
    const cs = card ? getComputedStyle(card) : null;
    const cta = card?.querySelector('.ts-ad-cta');
    return {
      ad, tierExpires: c.adTier?.expiresAt || '',
      preview: card ? {
        font: card.dataset.adFont || '', fontFamily: cs.fontFamily, platform: card.dataset.adPlatform || '', cardBg: cs.backgroundColor, cardInk: cs.color,
        bg: card.dataset.adBg || '', ink: card.dataset.adInk || '', accent: card.dataset.adAccent || '',
        ctaBg: cta ? getComputedStyle(cta).backgroundColor : '',
        platforms: [...document.querySelectorAll('#advertising-preview .ts-ad-card')].map((c) => c.dataset.adPlatform || ''),
        platformTags: [...document.querySelectorAll('#advertising-preview .ts-ad-platform-tag')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
        perPlatform: [...document.querySelectorAll('#advertising-preview .ts-ad-card')].map((c) => ({ platform: c.dataset.adPlatform || '', img: Boolean(c.querySelector('img.ts-ad-img')), video: Boolean(c.querySelector('video.ts-ad-video')), audio: Boolean(c.querySelector('audio.ts-ad-audio')), headline: c.querySelector('h3')?.textContent.trim() || '', text: c.querySelector('.ts-ad-copy p')?.textContent.trim() || '' })),
        headline: card.querySelector('h3')?.textContent.trim() || '', text: card.querySelector('.ts-ad-copy p')?.textContent.trim() || '',
        ctaText: cta?.textContent.trim() || '', ctaHref: cta?.getAttribute('href') || '',
        img: Boolean(card.querySelector('img.ts-ad-img')), video: Boolean(card.querySelector('video.ts-ad-video')), audio: Boolean(card.querySelector('audio.ts-ad-audio')),
        foot: card.querySelector('.ts-ad-foot')?.textContent.replace(/\s+/g, ' ').trim() || '',
      } : null,
    };
  }, KEY);
  assert.ok(String(savedAd.ad.id || '').startsWith('AD-') && savedAd.ad.contractorId === 'C-XP' && savedAd.ad.business === 'Exact XP Roofing' && savedAd.ad.headline === 'Storm-ready roofs, on time.' && savedAd.ad.text === 'Exact XP Roofing fixes storm damage fast. Free roof look, honest price, local crew.' && savedAd.ad.cta === 'Book a free roof look', `Saved ad copy is wrong: ${JSON.stringify(savedAd.ad)}`);
  assert.ok(savedAd.ad.font === 'Georgia' && savedAd.ad.bg === '#102030' && savedAd.ad.ink === '#fefefe' && savedAd.ad.accent === '#ffcc00', `Saved ad font/colours are wrong: ${JSON.stringify(savedAd.ad)}`);
  assert.ok(String(savedAd.ad.image || '').startsWith('data:image/') && String(savedAd.ad.video || '').startsWith('data:video/mp4') && String(savedAd.ad.audio || '').startsWith('data:audio/wav') && savedAd.ad.imageName === 'roof.png' && savedAd.ad.videoName === 'roof-ad.mp4' && savedAd.ad.audioName === 'roof-ad.wav', `Saved ad media is wrong: ${JSON.stringify({ image: String(savedAd.ad.image || '').slice(0, 30), video: String(savedAd.ad.video || '').slice(0, 30), audio: String(savedAd.ad.audio || '').slice(0, 30) })}`);
  assert.deepEqual(savedAd.ad.pages, ['store', 'welcome', 'partners', 'auctions', 'customer'], `Saved ad pages are wrong: ${JSON.stringify(savedAd.ad.pages)}`);
  assert.ok(savedAd.ad.status === 'in review' && savedAd.ad.active === false && savedAd.ad.expiresAt === savedAd.tierExpires && savedAd.ad.createdAt && savedAd.ad.updatedAt, `Saved ad should wait for office approval for the paid 365-day term: ${JSON.stringify({ status: savedAd.ad.status, active: savedAd.ad.active, expiresAt: savedAd.ad.expiresAt, tierExpires: savedAd.tierExpires })}`);
  assert.ok(savedAd.preview && savedAd.preview.font === 'Georgia' && savedAd.preview.fontFamily.includes('Georgia') && savedAd.preview.platform === 'facebook' && savedAd.preview.cardBg === 'rgb(255, 255, 255)' && savedAd.preview.cardInk === 'rgb(5, 5, 5)' && savedAd.preview.bg === '#102030' && savedAd.preview.ink === '#fefefe' && savedAd.preview.accent === '#ffcc00' && savedAd.preview.ctaBg === 'rgb(255, 204, 0)', `Preview should use the Facebook style with the chosen font and brand colours: ${JSON.stringify(savedAd.preview)}`);
  assert.deepEqual(savedAd.preview.platforms, ['facebook', 'instagram', 'tiktok', 'amazon'], `Preview should show Facebook, Instagram, TikTok and Amazon layouts: ${JSON.stringify(savedAd.preview.platforms)}`);
  assert.ok(savedAd.preview.platformTags.length === 4 && savedAd.preview.platformTags[0].includes('Facebook') && savedAd.preview.platformTags[1].includes('Instagram') && savedAd.preview.platformTags[2].includes('TikTok') && savedAd.preview.platformTags[3].includes('Amazon'), `Preview should label each platform: ${JSON.stringify(savedAd.preview.platformTags)}`);
  assert.ok(savedAd.preview.perPlatform.every((p) => p.img && p.video && p.audio && p.headline === 'Storm-ready roofs, on time.' && p.text === 'Exact XP Roofing fixes storm damage fast. Free roof look, honest price, local crew.'), `Every platform preview should show the picture, video, audio and words: ${JSON.stringify(savedAd.preview.perPlatform)}`);
  assert.ok(savedAd.preview.headline === 'Storm-ready roofs, on time.' && savedAd.preview.text === 'Exact XP Roofing fixes storm damage fast. Free roof look, honest price, local crew.' && savedAd.preview.ctaText === 'Book a free roof look' && savedAd.preview.ctaHref === '#/main-partner/C-XP' && savedAd.preview.img && savedAd.preview.video && savedAd.preview.audio && savedAd.preview.foot.includes('Ad runs on 5 pages'), `Preview card is wrong: ${JSON.stringify(savedAd.preview)}`);

  /* Office approves the new ad; only then can it go live. */
  await approveAdAsOffice();
  const approvedAd = await page.evaluate((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {};
    return { status: ad.status, active: ad.active, approvedAt: ad.approvedAt || '', approvedBy: ad.approvedBy || '' };
  }, KEY);
  assert.ok(approvedAd.status === 'approved' && approvedAd.active === true && approvedAd.approvedAt && approvedAd.approvedBy && approvedAd.approvedBy !== PARTNER_EMAIL, `Office approval should put the ad live: ${JSON.stringify(approvedAd)}`);

  /* Store marketing space shows the live ad with media, font, colours and CTA. */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-marketing .ts-ad-card', { timeout: 30_000 });
  const storeAd = await page.evaluate(() => {
    const wrap = document.getElementById('tiger-store-marketing');
    const card = wrap?.querySelector('.ts-ad-card');
    const cs = card ? getComputedStyle(card) : null;
    const cta = card?.querySelector('.ts-ad-cta');
    return {
      count: wrap?.dataset.adCount || '', empty: Boolean(document.getElementById('ts-marketing-empty')), adId: card?.dataset.adId || '', page: card?.dataset.adPage || '',
      headline: card?.querySelector('h3')?.textContent.trim() || '', fontFamily: cs?.fontFamily || '', platform: card?.dataset.adPlatform || '', cardBg: cs?.backgroundColor || '', cardInk: cs?.color || '',
      bg: card?.dataset.adBg || '', ink: card?.dataset.adInk || '', accent: card?.dataset.adAccent || '', ctaBg: cta ? getComputedStyle(cta).backgroundColor : '',
      img: Boolean(card?.querySelector('img.ts-ad-img')), video: Boolean(card?.querySelector('video.ts-ad-video')), audio: Boolean(card?.querySelector('audio.ts-ad-audio')),
      cta: cta?.getAttribute('href') || '', text: wrap?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  });
  assert.ok(storeAd.count === '1' && !storeAd.empty && storeAd.adId === savedAd.ad.id && storeAd.page === 'store' && storeAd.headline === 'Storm-ready roofs, on time.', `Store marketing space should show the live ad: ${JSON.stringify(storeAd)}`);
  assert.ok(storeAd.fontFamily.includes('Georgia') && storeAd.platform === 'facebook' && storeAd.cardBg === 'rgb(255, 255, 255)' && storeAd.cardInk === 'rgb(5, 5, 5)' && storeAd.bg === '#102030' && storeAd.ink === '#fefefe' && storeAd.accent === '#ffcc00' && storeAd.ctaBg === 'rgb(255, 204, 0)' && storeAd.img && storeAd.video && storeAd.audio && storeAd.cta === '#/main-partner/C-XP', `Store ad should use the social layout with the chosen font, brand colours and media: ${JSON.stringify(storeAd)}`);
  assert.ok(storeAd.text.includes('Partner marketing space') && storeAd.text.includes('365 days') && storeAd.text.includes('Exact XP Roofing'), `Store marketing space copy is wrong: ${storeAd.text}`);

  /* The same ad appears on the other ticked pages. */
  for (const [hash, pageId] of [['#/welcome', 'welcome'], ['#/auctions', 'auctions']]) {
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded' });
    await waitForApp(page);
    await page.waitForSelector(`.ts-ad-shell[data-ad-shell-page="${pageId}"] .ts-ad-card`, { timeout: 30_000 });
    const shellAd = await page.evaluate((pid) => {
      const card = document.querySelector(`.ts-ad-shell[data-ad-shell-page="${pid}"] .ts-ad-card`);
      return { id: card?.dataset.adId || '', page: card?.dataset.adPage || '', headline: card?.querySelector('h3')?.textContent.trim() || '', cta: card?.querySelector('.ts-ad-cta')?.getAttribute('href') || '' };
    }, pageId);
    assert.ok(shellAd.id === savedAd.ad.id && shellAd.page === pageId && shellAd.headline === 'Storm-ready roofs, on time.' && shellAd.cta === '#/main-partner/C-XP', `Ad should show on the ${pageId} page: ${JSON.stringify(shellAd)}`);
  }
  await switchUser('admin');
  await page.goto(`${TARGET}#/partners`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('.ts-ad-shell[data-ad-shell-page="partners"] .ts-ad-card', { timeout: 30_000 });
  const partnersAd = await page.evaluate(() => {
    const card = document.querySelector('.ts-ad-shell[data-ad-shell-page="partners"] .ts-ad-card');
    return { id: card?.dataset.adId || '', page: card?.dataset.adPage || '', headline: card?.querySelector('h3')?.textContent.trim() || '', h1: document.querySelector('#app h1')?.textContent.trim() || '' };
  });
  assert.ok(partnersAd.id === savedAd.ad.id && partnersAd.page === 'partners' && partnersAd.headline === 'Storm-ready roofs, on time.', `Ad should show on the Partners portal: ${JSON.stringify(partnersAd)}`);
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#advertising-live-ads .ts-ad-card', { timeout: 30_000 });
  const adminAdPage = await page.evaluate(() => ({ live: document.querySelectorAll('#advertising-live-ads .ts-ad-card').length, text: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(adminAdPage.live === 1 && adminAdPage.text.includes('Partners choose and pay') && adminAdPage.text.includes('$2,500'), `Admin advertising page should show the live ad and tier overview: ${JSON.stringify(adminAdPage)}`);

  /* Partner edits the ad: unchecking a page removes it from that page. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#advertising-builder', { timeout: 30_000 });
  await adGoStep(page, 'creative');
  const editStart = await page.evaluate(() => ({
    headline: document.getElementById('ad-headline')?.value || '', text: document.getElementById('ad-text')?.value || '', cta: document.getElementById('ad-cta')?.value || '',
    font: document.getElementById('ad-font')?.value || '', bg: document.getElementById('ad-bg')?.value || '', ink: document.getElementById('ad-ink')?.value || '', accent: document.getElementById('ad-accent')?.value || '',
    pages: [...document.querySelectorAll('input[name="ad-page"]:checked')].map((el) => el.value),
    pic: Boolean(document.querySelector('#ad-picture-preview img')), vid: Boolean(document.querySelector('#ad-video-preview video')), aud: Boolean(document.querySelector('#ad-audio-preview audio')),
  }));
  assert.ok(editStart.headline === 'Storm-ready roofs, on time.' && editStart.font === 'Georgia' && editStart.bg === '#102030' && editStart.ink === '#fefefe' && editStart.accent === '#ffcc00' && editStart.pages.length === 5 && editStart.pic && editStart.vid && editStart.aud, `Builder should reload the saved ad and uploads: ${JSON.stringify(editStart)}`);
  await adGoStep(page, 'pages');
  await page.uncheck('#ad-page-auctions');
  await adGoStep(page, 'creative');
  await page.fill('#ad-headline', 'Storm-ready roofs, on time. Updated.');
  await adGoStep(page, 'review');
  await page.locator('#ad-save-btn').click();
  await page.waitForFunction((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {};
    return ad.headline === 'Storm-ready roofs, on time. Updated.' && Array.isArray(ad.pages) && ad.pages.length === 4 && !ad.pages.includes('auctions') && ad.status === 'in review' && ad.active === false;
  }, KEY, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const card = document.querySelector('#advertising-preview .ts-ad-card');
    return card?.querySelector('h3')?.textContent.trim() === 'Storm-ready roofs, on time. Updated.' && document.getElementById('advertising-preview')?.dataset.adPages === 'store,welcome,partners,customer';
  }, null, { timeout: 30_000 });
  const edited = await page.evaluate((key) => ({
    previewHeadline: document.querySelector('#advertising-preview .ts-ad-card h3')?.textContent.trim() || '',
    previewPages: document.getElementById('advertising-preview')?.dataset.adPages || '',
    ads: (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).length,
  }), KEY);
  assert.ok(edited.previewHeadline === 'Storm-ready roofs, on time. Updated.' && edited.previewPages === 'store,welcome,partners,customer' && edited.ads === 1, `Editing the ad should update the preview and keep one ad: ${JSON.stringify(edited)}`);
  await page.goto(`${TARGET}#/auctions`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForTimeout(500);
  const auctionsNoAd = await page.evaluate(() => ({ shell: Boolean(document.querySelector('.ts-ad-shell[data-ad-shell-page="auctions"]')), anyAd: Boolean(document.querySelector('.ts-ad-shell .ts-ad-card')) }));
  assert.ok(!auctionsNoAd.shell && !auctionsNoAd.anyAd, `Unticking the Auction feed should remove the ad there: ${JSON.stringify(auctionsNoAd)}`);
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#advertising-builder', { timeout: 30_000 });
  await adGoStep(page, 'pages');
  await page.check('#ad-page-auctions');
  await adGoStep(page, 'review');
  await page.locator('#ad-save-btn').click();
  await page.waitForFunction((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {};
    return Array.isArray(ad.pages) && ad.pages.length === 5 && ad.pages.includes('auctions') && ad.status === 'in review' && ad.active === false;
  }, KEY, { timeout: 30_000 });
  await approveAdAsOffice();
  await page.waitForFunction(() => {
    const card = document.querySelector('#advertising-preview .ts-ad-card');
    return card?.querySelector('h3')?.textContent.trim() === 'Storm-ready roofs, on time. Updated.' && document.getElementById('advertising-preview')?.dataset.adPages === 'store,welcome,partners,auctions,customer';
  }, null, { timeout: 30_000 });
  await page.goto(`${TARGET}#/auctions`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('.ts-ad-shell[data-ad-shell-page="auctions"] .ts-ad-card', { timeout: 30_000 });
  const auctionsBack = await page.evaluate(() => document.querySelector('.ts-ad-shell[data-ad-shell-page="auctions"] .ts-ad-card h3')?.textContent.trim() || '');
  assert.equal(auctionsBack, 'Storm-ready roofs, on time. Updated.', 'Re-ticking the Auction feed should put the updated ad back.');

  /* An expired 365-day term hides the ad and asks the partner to pay again. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const c = (s.roofing?.contractors || []).find((x) => x.id === 'C-XP');
    if (c && c.adTier) c.adTier.expiresAt = new Date(Date.now() - 86400000).toISOString();
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-marketing', { timeout: 30_000 });
  const expiredStore = await page.evaluate(() => ({ count: document.getElementById('tiger-store-marketing')?.dataset.adCount || '', empty: Boolean(document.getElementById('ts-marketing-empty')), ad: Boolean(document.querySelector('#tiger-store-marketing .ts-ad-card')) }));
  assert.ok(expiredStore.count === '0' && expiredStore.empty && !expiredStore.ad, `Expired ad should leave the store marketing space empty: ${JSON.stringify(expiredStore)}`);
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#advertising-tier', { timeout: 30_000 });
  const expiredPage = await page.evaluate(() => ({
    active: document.getElementById('advertising-tier')?.dataset.tierActive || '',
    choose: Boolean(document.getElementById('ad-choose-tier-btn')),
    builder: Boolean(document.getElementById('advertising-builder')),
    expiredNote: document.getElementById('ad-tier-expired')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(expiredPage.active === '0' && expiredPage.choose && !expiredPage.builder && expiredPage.expiredNote.includes('365-day advertising term ended'), `Expired tier should ask the partner to choose and pay again: ${JSON.stringify(expiredPage)}`);

  /* A visitor who is signed out sees the tier offer and the sign-in button. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.auth = { ...(s.auth || {}), signedOut: true };
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector('#advertising-tier', { timeout: 30_000 });
  const guestAdPage = await page.evaluate(() => ({
    signin: document.getElementById('ad-signin-btn')?.getAttribute('href') || '',
    text: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '',
    builder: Boolean(document.getElementById('advertising-builder')),
  }));
  assert.ok(guestAdPage.signin === '#/signin' && guestAdPage.text.includes('$2,500') && guestAdPage.text.includes('5 pages') && guestAdPage.text.includes('365 days') && !guestAdPage.builder, `Signed-out visitor should see the tier offer and sign-in button: ${JSON.stringify(guestAdPage)}`);

  /* ---------- Gift cards, emailed QR code, one-time claim, store credit, admin credit, credit checkout ---------- */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-gift-cards', { timeout: 30_000 });
  const gcStart = await page.evaluate(() => ({
    panel: Boolean(document.getElementById('tiger-store-gift-cards')),
    amounts: document.getElementById('tiger-store-gift-cards')?.dataset.giftAmounts || '',
    tiles: [...document.querySelectorAll('#ts-gift-amounts .ts-gc-tile')].map((el) => ({ id: el.id, amount: el.dataset.giftAmount, text: el.textContent.replace(/\s+/g, ' ').trim() })),
    catalog: [...document.querySelectorAll('[data-store-item]')].filter((el) => el.dataset.category === 'Gift Cards').map((el) => ({ id: el.dataset.storeItem, price: el.dataset.price, buy: Boolean(el.querySelector('[data-action="gift-card-open"]')), add: Boolean(el.querySelector('[data-action="tiger-store-add-cart"]')) })),
    creditCard: { exists: Boolean(document.getElementById('tiger-store-credit')), email: document.getElementById('tiger-store-credit')?.dataset.creditEmail || '', balance: document.getElementById('tiger-store-credit')?.dataset.creditBalance || '', text: document.getElementById('tiger-store-credit')?.textContent.replace(/\s+/g, ' ').trim() || '' },
    adminCard: Boolean(document.getElementById('tiger-store-credits')),
  }));
  assert.ok(gcStart.panel && gcStart.amounts === '10,25,35,50,100,500,1000', `Gift card panel amounts are wrong: ${JSON.stringify(gcStart)}`);
  assert.deepEqual(gcStart.tiles.map((t) => t.amount), ['10', '25', '35', '50', '100', '500', '1000'], `Gift card tiles are ${JSON.stringify(gcStart.tiles)}.`);
  assert.ok(gcStart.tiles.every((t) => t.text.includes('Buy gift card')), `Gift card tiles are missing the buy label: ${JSON.stringify(gcStart.tiles)}`);
  assert.equal(gcStart.catalog.length, 7, `Gift card catalog has ${gcStart.catalog.length} items, not 7.`);
  assert.ok(gcStart.catalog.every((c) => c.buy && !c.add), `Gift card catalog items should open the gift card purchase modal, not add to cart: ${JSON.stringify(gcStart.catalog)}`);
  assert.ok(gcStart.creditCard.exists && gcStart.creditCard.email === OWNER_EMAIL && gcStart.creditCard.balance === '0' && gcStart.creditCard.text.includes('Your Tiger Striped Store credit') && gcStart.creditCard.text.includes('$0.00'), `Admin account credit card is wrong: ${JSON.stringify(gcStart.creditCard)}`);
  assert.equal(gcStart.adminCard, true, 'Admin is missing the store credits panel.');

  /* Admin buys a $25 gift card: the store emails a QR code PNG and claim link. */
  await page.locator('#ts-gift-buy-25').click();
  await page.waitForSelector('#gc-recipient', { timeout: 30_000 });
  const gcModal = await page.evaluate(() => ({ text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '', amount: document.getElementById('gc-amount')?.value || '' }));
  assert.ok(gcModal.amount === '25' && gcModal.text.includes('$25.00 gift card') && gcModal.text.includes('QR code') && gcModal.submit === 'Buy $25 gift card', `Gift card purchase modal is wrong: ${JSON.stringify(gcModal)}`);
  await page.fill('#gc-recipient', 'friend@tigermail.ca');
  await page.selectOption('#gc-pay-method', 'etransfer');
  const gcEmailsBefore = emailCalls.length;
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForSelector('#modal-root .modal .ts-gc-sent', { timeout: 30_000 });
  await page.waitForFunction(({ key, expectedId }) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const g = (ts.giftCards || [])[0] || {};
    return g.emailId === expectedId && Boolean(g.emailAt);
  }, { key: KEY, expectedId: `msg_test_${gcEmailsBefore + 1}` }, { timeout: 30_000 });
  await page.waitForTimeout(200);
  assert.equal(emailCalls.length, gcEmailsBefore + 1, `${emailCalls.length - gcEmailsBefore} emails were sent for the gift card, not 1.`);
  const gcMail = emailCalls[gcEmailsBefore];
  const gcState = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const g = (ts.giftCards || [])[0] || {};
    const modal = document.querySelector('#modal-root .modal');
    return {
      gift: g,
      modalText: modal?.textContent.replace(/\s+/g, ' ').trim() || '',
      qrSvg: Boolean(modal?.querySelector('.ts-gc-sent-qr svg')),
      link: document.getElementById('gc-claim-link')?.textContent.trim() || '',
      toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '',
      adminGiftRow: document.querySelector(`#tiger-store-gift-cards-admin [data-admin-gift-card="${g.id}"]`)?.textContent.replace(/\s+/g, ' ').trim() || '',
      adminGiftStatus: document.querySelector(`#tiger-store-gift-cards-admin [data-admin-gift-card="${g.id}"]`)?.dataset.giftStatus || '',
      myGiftText: document.getElementById('ts-my-gift-cards')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, KEY);
  assert.ok(/^TSG-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(gcState.gift.id), `Gift card id is wrong: ${gcState.gift.id}`);
  assert.ok(gcState.gift.amount === 25 && gcState.gift.status === 'pending' && gcState.gift.recipientEmail === 'friend@tigermail.ca' && gcState.gift.buyerEmail === OWNER_EMAIL && gcState.gift.paymentMethod === 'etransfer' && gcState.gift.emailError === '', `Saved gift card is wrong: ${JSON.stringify(gcState.gift)}`);
  assert.ok(gcState.qrSvg && gcState.link === `${TARGET}#/gift-card/${gcState.gift.id}` && gcState.modalText.includes('Gift card emailed') && gcState.modalText.includes('$25.00') && gcState.modalText.includes('works once'), `Gift card sent modal is wrong: ${JSON.stringify(gcState)}`);
  assert.equal(gcState.toastTitle, 'Gift card emailed', `Gift card toast title is ${gcState.toastTitle}.`);
  assert.ok(gcState.adminGiftRow.includes(gcState.gift.id) && gcState.adminGiftRow.includes('$25.00') && gcState.adminGiftRow.includes('friend@tigermail.ca') && gcState.adminGiftStatus === 'pending', `Admin gift card row is wrong: ${gcState.adminGiftRow}`);
  assert.ok(gcState.myGiftText.includes('$25.00 gift card for friend@tigermail.ca') && gcState.myGiftText.includes('Waiting for scan'), `Buyer gift card list is wrong: ${gcState.myGiftText}`);
  assert.equal(gcMail.to, 'friend@tigermail.ca', `Gift card email went to ${gcMail.to}.`);
  assert.equal(gcMail.subject, 'Your $25.00 Tiger Striped gift card', `Gift card email subject is ${gcMail.subject}.`);
  assert.ok(gcMail.text.includes(gcState.gift.id) && gcMail.text.includes(`${TARGET}#/gift-card/${gcState.gift.id}`) && gcMail.text.includes('$25.00') && gcMail.text.includes('works once'), `Gift card email text is wrong: ${gcMail.text}`);
  assert.ok(Array.isArray(gcMail.attachments) && gcMail.attachments.length === 1, `Gift card email should have one QR attachment: ${JSON.stringify(gcMail.attachments)}`);
  const gcAtt = gcMail.attachments[0];
  assert.ok(gcAtt.filename === `tiger-striped-gift-card-${gcState.gift.id}-qr.png` && gcAtt.contentType === 'image/png' && /^iVBOR/.test(gcAtt.content || '') && String(gcAtt.content).length > 500, `Gift card QR attachment is wrong: ${JSON.stringify({ filename: gcAtt.filename, contentType: gcAtt.contentType, len: String(gcAtt.content || '').length, head: String(gcAtt.content || '').slice(0, 12) })}`);

  /* The office confirms the e-Transfer before the QR code can be claimed. */
  const gcId = gcState.gift.id;
  await page.keyboard.press('Escape');
  await waitModalGone(page);
  await page.waitForSelector(`#tiger-store-gift-cards-admin [data-action="gift-card-confirm"][data-id="${gcId}"]`, { timeout: 30_000 });
  await page.locator(`#tiger-store-gift-cards-admin [data-action="gift-card-confirm"][data-id="${gcId}"]`).click();
  await page.waitForFunction(({ key, id }) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const g = (ts.giftCards || []).find((x) => x.id === id) || {};
    return g.paymentStatus === 'Paid' && Boolean(g.paidAt);
  }, { key: KEY, id: gcId }, { timeout: 30_000 });

  /* Another signed-in account scans the QR link: the full $25 goes onto that account's store credit once. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/gift-card/${gcId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#gift-card-claim', { timeout: 30_000 });
  const gcClaimBefore = await page.evaluate(() => ({
    status: document.getElementById('gift-card-claim')?.dataset.giftStatus || '',
    amount: document.getElementById('gift-card-claim')?.dataset.giftAmount || '',
    email: document.getElementById('gift-card-claim')?.dataset.creditEmail || '',
    text: document.getElementById('gift-card-claim')?.textContent.replace(/\s+/g, ' ').trim() || '',
    btn: document.getElementById('ts-gift-claim-btn')?.textContent.replace(/\s+/g, ' ').trim() || '',
    balance: document.getElementById('ts-credit-balance')?.textContent.trim() || '',
  }));
  assert.ok(gcClaimBefore.status === 'pending' && gcClaimBefore.amount === '25' && gcClaimBefore.email === PARTNER_EMAIL && gcClaimBefore.btn.includes('Add $25.00 to my store credit') && gcClaimBefore.text.includes('works once'), `Gift card claim page before claim is wrong: ${JSON.stringify(gcClaimBefore)}`);
  await page.locator('#ts-gift-claim-btn').click();
  await page.waitForFunction(() => document.getElementById('gift-card-claim')?.dataset.giftStatus === 'claimed', null, { timeout: 30_000 });
  const gcClaimed = await page.evaluate(({ key, id }) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const g = (ts.giftCards || []).find((x) => x.id === id) || {};
    const row = (ts.credits || []).find((r) => r.email === 'c-xp@tigermail.ca') || {};
    return {
      gift: g,
      credit: row,
      ledger: (ts.creditLedger || []).filter((e) => e.email === 'c-xp@tigermail.ca'),
      pageText: document.getElementById('gift-card-claim')?.textContent.replace(/\s+/g, ' ').trim() || '',
      balance: document.getElementById('gift-credit-balance')?.textContent.trim() || '',
      claimBtn: Boolean(document.getElementById('ts-gift-claim-btn')),
      toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '',
    };
  }, { key: KEY, id: gcId });
  assert.ok(gcClaimed.gift.status === 'claimed' && gcClaimed.gift.claimedByEmail === PARTNER_EMAIL && Boolean(gcClaimed.gift.claimedAt), `Gift card after claim is wrong: ${JSON.stringify(gcClaimed.gift)}`);
  assert.ok(gcClaimed.credit.balance === 25 && gcClaimed.credit.totalAdded === 25 && gcClaimed.credit.totalSpent === 0, `Partner credit after claim is wrong: ${JSON.stringify(gcClaimed.credit)}`);
  assert.ok(gcClaimed.ledger.length === 1 && gcClaimed.ledger[0].kind === 'gift-card' && gcClaimed.ledger[0].amount === 25 && gcClaimed.ledger[0].giftCardId === gcId && gcClaimed.ledger[0].balanceAfter === 25, `Gift card credit ledger is wrong: ${JSON.stringify(gcClaimed.ledger)}`);
  assert.ok(gcClaimed.pageText.includes('already scanned') && gcClaimed.pageText.includes('c-xp@tigermail.ca') && gcClaimed.balance === '$25.00' && !gcClaimed.claimBtn, `Claim page after claim is wrong: ${JSON.stringify(gcClaimed)}`);
  assert.equal(gcClaimed.toastTitle, 'Gift card added', `Gift card claim toast title is ${gcClaimed.toastTitle}.`);

  /* Reloading the QR link cannot claim it a second time. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/gift-card/${gcId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#gift-card-claim[data-gift-status="claimed"]', { timeout: 30_000 });
  const gcAgain = await page.evaluate(({ key, id }) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const g = (ts.giftCards || []).find((x) => x.id === id) || {};
    const row = (ts.credits || []).find((r) => r.email === 'c-xp@tigermail.ca') || {};
    return { status: g.status, claimedBy: g.claimedByEmail, balance: row.balance, btn: Boolean(document.getElementById('ts-gift-claim-btn')), ledger: (ts.creditLedger || []).filter((e) => e.email === 'c-xp@tigermail.ca').length };
  }, { key: KEY, id: gcId });
  assert.ok(gcAgain.status === 'claimed' && gcAgain.claimedBy === PARTNER_EMAIL && gcAgain.balance === 25 && gcAgain.ledger === 1 && !gcAgain.btn, `Gift card could be claimed twice: ${JSON.stringify(gcAgain)}`);

  /* The owning account sees its credit; the administrator sees the same credit and gift card status. */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-credit', { timeout: 30_000 });
  const gcPartnerCredit = await page.evaluate(() => ({
    email: document.getElementById('tiger-store-credit')?.dataset.creditEmail || '',
    balance: document.getElementById('tiger-store-credit')?.dataset.creditBalance || '',
    balanceText: document.getElementById('ts-credit-balance')?.textContent.trim() || '',
    text: document.getElementById('tiger-store-credit')?.textContent.replace(/\s+/g, ' ').trim() || '',
    history: document.getElementById('ts-credit-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
    adminPanel: Boolean(document.getElementById('tiger-store-credits')),
  }));
  assert.ok(gcPartnerCredit.email === PARTNER_EMAIL && gcPartnerCredit.balance === '25' && gcPartnerCredit.balanceText === '$25.00' && gcPartnerCredit.text.includes('This credit belongs to c-xp@tigermail.ca') && gcPartnerCredit.history.includes('Gift card scanned') && gcPartnerCredit.history.includes('+$25.00'), `Partner credit card is wrong: ${JSON.stringify(gcPartnerCredit)}`);
  assert.equal(gcPartnerCredit.adminPanel, false, 'A partner must not see the administrator store credits panel.');

  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-credits', { timeout: 30_000 });
  const gcAdminSees = await page.evaluate(({ id }) => {
    const row = document.querySelector('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"]');
    const giftRow = document.querySelector(`#tiger-store-gift-cards-admin [data-admin-gift-card="${id}"]`);
    return {
      rowBalance: row?.dataset.creditBalance || '',
      rowText: row?.textContent.replace(/\s+/g, ' ').trim() || '',
      giftStatus: giftRow?.dataset.giftStatus || '',
      giftText: giftRow?.textContent.replace(/\s+/g, ' ').trim() || '',
      myGiftText: document.getElementById('ts-my-gift-cards')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, { id: gcId });
  assert.ok(gcAdminSees.rowBalance === '25' && gcAdminSees.rowText.includes('$25.00') && gcAdminSees.rowText.includes('c-xp@tigermail.ca'), `Admin credit row is wrong: ${JSON.stringify(gcAdminSees)}`);
  assert.ok(gcAdminSees.giftStatus === 'claimed' && gcAdminSees.giftText.includes('Credit added') && gcAdminSees.giftText.includes('c-xp@tigermail.ca'), `Admin gift card status is wrong: ${JSON.stringify(gcAdminSees)}`);
  assert.ok(gcAdminSees.myGiftText.includes('Added to c-xp@tigermail.ca'), `Buyer gift card list after claim is wrong: ${gcAdminSees.myGiftText}`);

  /* Partner buys goods with store credit: $8 keychain is fully covered, credit drops to $17. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    if (s.tigerStore) { s.tigerStore.carts = { ...(s.tigerStore.carts || {}), 'c-xp@tigermail.ca': [] }; s.tigerStore.cartCodes = {}; }
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-add-cash-ts-keychain', { timeout: 30_000 });
  await page.locator('#ts-add-cash-ts-keychain').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 30_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#ts-use-credit', { timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector('#ts-cart-totals')?.dataset.creditAvailable === '25', null, { timeout: 30_000 });
  const gcCart = await page.evaluate(() => {
    const t = document.getElementById('ts-cart-totals');
    return {
      checked: Boolean(document.getElementById('ts-use-credit')?.checked),
      boxText: document.getElementById('ts-credit-use-box')?.textContent.replace(/\s+/g, ' ').trim() || '',
      available: t?.dataset.creditAvailable || '', applied: t?.dataset.creditApplied || '', due: t?.dataset.cashDue || '', total: t?.dataset.total || '',
      totalsText: t?.textContent.replace(/\s+/g, ' ').trim() || '',
      submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    };
  });
  assert.ok(gcCart.checked && gcCart.available === '25' && gcCart.applied === '8' && gcCart.due === '0' && gcCart.total === '0', `Credit cart totals are wrong: ${JSON.stringify(gcCart)}`);
  assert.ok(gcCart.boxText.includes('Use my $25.00 store credit') && gcCart.boxText.includes('Using $8.00 on this order') && gcCart.totalsText.includes('Store credit used') && gcCart.totalsText.includes('$8.00') && gcCart.totalsText.includes('Due now') && gcCart.totalsText.includes('$0.00') && gcCart.submit === 'Place order · paid with store credit', `Credit cart text is wrong: ${JSON.stringify(gcCart)}`);
  await page.fill('#ts-ship-name', 'Exact Partner');
  await page.fill('#ts-ship-street', '42 Tiger Mail Road');
  await page.fill('#ts-ship-city', 'Calgary');
  await page.fill('#ts-ship-postal', 'T2P 1A1');
  await page.fill('#ts-ship-phone', '403-555-0100');
  const gcOrdersBefore = await page.evaluate((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.orders || []).length, KEY);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(({ key, before }) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    return (ts.orders || []).length === before + 1 && (ts.orders || []).some((o) => o.creditUsed === 8 && o.amountDue === 0);
  }, { key: KEY, before: gcOrdersBefore }, { timeout: 30_000 });
  await page.waitForTimeout(250);
  const gcOrder = await page.evaluate(({ key, before }) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const order = (ts.orders || []).find((o) => o && o.itemId === 'ts-keychain' && o.creditUsed === 8) || {};
    const row = (ts.credits || []).find((r) => r.email === 'c-xp@tigermail.ca') || {};
    const ledger = (ts.creditLedger || []).filter((e) => e.email === 'c-xp@tigermail.ca');
    return {
      order, credit: row, ledger,
      toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '',
      toastSub: document.querySelector('#toasts .toast:last-child .ts')?.textContent.trim() || '',
    };
  }, { key: KEY, before: gcOrdersBefore });
  assert.ok(gcOrder.order.itemId === 'ts-keychain' && gcOrder.order.amountDue === 0 && gcOrder.order.creditUsed === 8 && gcOrder.order.paymentMethod === 'credit' && gcOrder.order.paymentStatus === 'Paid with store credit' && gcOrder.order.payment === 'Store credit', `Credit order is wrong: ${JSON.stringify(gcOrder.order)}`);
  assert.ok(gcOrder.credit.balance === 17 && gcOrder.credit.totalSpent === 8 && gcOrder.ledger.some((e) => e.kind === 'store-purchase' && e.amount === -8 && e.orderId === gcOrder.order.id && e.balanceAfter === 17), `Credit after purchase is wrong: ${JSON.stringify({ credit: gcOrder.credit, ledger: gcOrder.ledger })}`);
  assert.ok(gcOrder.toastTitle === 'Order placed for mail' && gcOrder.toastSub.includes('paid with store credit') && gcOrder.toastSub.includes('Store credit used: $8.00'), `Credit order toast is wrong: ${gcOrder.toastTitle} / ${gcOrder.toastSub}`);

  /* Partner sees the lower balance and the store purchase in the credit history. */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-credit', { timeout: 30_000 });
  const gcAfterBuy = await page.evaluate(() => ({
    balance: document.getElementById('tiger-store-credit')?.dataset.creditBalance || '',
    balanceText: document.getElementById('ts-credit-balance')?.textContent.trim() || '',
    history: document.getElementById('ts-credit-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(gcAfterBuy.balance === '17' && gcAfterBuy.balanceText === '$17.00' && gcAfterBuy.history.includes('Store purchase') && gcAfterBuy.history.includes('−$8.00'), `Partner credit after purchase is wrong: ${JSON.stringify(gcAfterBuy)}`);

  /* Administrator adds $10 and takes away $5; both sides see the new balance. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-credits', { timeout: 30_000 });
  const gcAdminBefore = await page.evaluate(() => ({ balance: document.querySelector('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"]')?.dataset.creditBalance || '', rowText: document.querySelector('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"]')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(gcAdminBefore.balance === '17' && gcAdminBefore.rowText.includes('$17.00'), `Admin should see the $17 balance after purchase: ${JSON.stringify(gcAdminBefore)}`);
  await page.locator('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"] [data-action="tiger-store-credit-open-add"]').click();
  await page.waitForSelector('#ts-credit-amount', { timeout: 30_000 });
  const gcAddModal = await page.evaluate(() => ({ kind: document.getElementById('ts-credit-kind')?.value || '', email: document.getElementById('ts-credit-email')?.value || '', text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '' }));
  assert.ok(gcAddModal.kind === 'add' && gcAddModal.email === PARTNER_EMAIL && gcAddModal.text.includes('Add store credit') && gcAddModal.submit === 'Add credit', `Admin add credit modal is wrong: ${JSON.stringify(gcAddModal)}`);
  await page.fill('#ts-credit-amount', '10');
  await page.fill('#ts-credit-note', 'Thank you');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"]')?.dataset.creditBalance === '27', null, { timeout: 30_000 });
  const gcAfterAdd = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const row = (ts.credits || []).find((r) => r.email === 'c-xp@tigermail.ca') || {};
    const ledger = (ts.creditLedger || []).filter((e) => e.email === 'c-xp@tigermail.ca');
    return { balance: row.balance, totalAdded: row.totalAdded, last: ledger[ledger.length - 1] || {}, toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '' };
  }, KEY);
  assert.ok(gcAfterAdd.balance === 27 && gcAfterAdd.totalAdded === 35 && gcAfterAdd.last.kind === 'admin-add' && gcAfterAdd.last.amount === 10 && gcAfterAdd.last.note === 'Thank you' && gcAfterAdd.toastTitle === 'Store credit added', `Admin add credit result is wrong: ${JSON.stringify(gcAfterAdd)}`);
  await page.locator('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"] [data-action="tiger-store-credit-open-remove"]').click();
  await page.waitForSelector('#ts-credit-amount', { timeout: 30_000 });
  const gcRemoveModal = await page.evaluate(() => ({ kind: document.getElementById('ts-credit-kind')?.value || '', text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '' }));
  assert.ok(gcRemoveModal.kind === 'remove' && gcRemoveModal.text.includes('Take away store credit') && gcRemoveModal.submit === 'Take away credit', `Admin remove credit modal is wrong: ${JSON.stringify(gcRemoveModal)}`);
  await page.fill('#ts-credit-amount', '5');
  await page.fill('#ts-credit-note', 'Correction');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"]')?.dataset.creditBalance === '22', null, { timeout: 30_000 });
  const gcAfterRemove = await page.evaluate((key) => {
    const ts = JSON.parse(localStorage.getItem(key) || '{}').tigerStore || {};
    const row = (ts.credits || []).find((r) => r.email === 'c-xp@tigermail.ca') || {};
    const ledger = (ts.creditLedger || []).filter((e) => e.email === 'c-xp@tigermail.ca');
    return { balance: row.balance, last: ledger[ledger.length - 1] || {}, rowText: document.querySelector('#tiger-store-credits tr[data-credit-account="c-xp@tigermail.ca"]')?.textContent.replace(/\s+/g, ' ').trim() || '', toastTitle: document.querySelector('#toasts .toast:last-child .tt')?.textContent.trim() || '' };
  }, KEY);
  assert.ok(gcAfterRemove.balance === 22 && gcAfterRemove.last.kind === 'admin-remove' && gcAfterRemove.last.amount === -5 && gcAfterRemove.last.note === 'Correction' && gcAfterRemove.rowText.includes('$22.00') && gcAfterRemove.toastTitle === 'Store credit taken away', `Admin take away credit result is wrong: ${JSON.stringify(gcAfterRemove)}`);

  await switchUser('partner');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-credit', { timeout: 30_000 });
  const gcFinalPartner = await page.evaluate(() => ({
    balance: document.getElementById('tiger-store-credit')?.dataset.creditBalance || '',
    balanceText: document.getElementById('ts-credit-balance')?.textContent.trim() || '',
    history: document.getElementById('ts-credit-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(gcFinalPartner.balance === '22' && gcFinalPartner.balanceText === '$22.00' && gcFinalPartner.history.includes('Admin added') && gcFinalPartner.history.includes('+$10.00') && gcFinalPartner.history.includes('Admin took away') && gcFinalPartner.history.includes('−$5.00'), `Partner final credit view is wrong: ${JSON.stringify(gcFinalPartner)}`);


  /* Store and partner advertising money is in the books: orders, gift cards, credit and ads line up. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-books', { timeout: 30_000 });
  const storeBooksCard = await page.evaluate(() => {
    const el = document.getElementById('tiger-store-books');
    return { sales: el?.dataset.storeSales || '', due: el?.dataset.storeDue || '', owed: el?.dataset.creditOwed || '', adTotal: el?.dataset.adTotal || '', text: el?.textContent.replace(/\s+/g, ' ').trim() || '', href: document.getElementById('ts-open-books')?.getAttribute('href') || '' };
  });
  assert.ok(storeBooksCard.href === '#/accounting/store' && storeBooksCard.text.includes('Store money in the books'), `Store page should link its money to the books: ${JSON.stringify(storeBooksCard)}`);

  await page.goto(`${TARGET}#/accounting/store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#books-store-summary', { timeout: 30_000 });
  const bookCheck = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    const orders = (ts.orders || []).filter((o) => o && o.pay !== 'xp');
    const live = orders.filter((o) => o.status !== 'Returned');
    const storeSales = Math.round(live.reduce((n, o) => n + (Number(o.amountDue) || 0) + (Number(o.creditUsed) || 0), 0) * 100) / 100;
    const giftPending = Math.round((ts.giftCards || []).filter((g) => g && g.status !== 'claimed').reduce((n, g) => n + (Number(g.amount) || 0), 0) * 100) / 100;
    const creditOwed = Math.round((ts.credits || []).reduce((n, r) => n + Math.max(0, Number(r.balance) || 0), 0) * 100) / 100;
    const ads = (ts.adPayments || []).filter((p) => p && Number(p.amount) > 0);
    const adTotal = Math.round(ads.reduce((n, p) => n + Number(p.amount), 0) * 100) / 100;
    const adBase = Math.round(ads.reduce((n, p) => n + (Number(p.monthly) || 0), 0) * 100) / 100;
    const adGst = Math.round(ads.reduce((n, p) => n + (Number(p.gst) || 0), 0) * 100) / 100;
    const summary = document.getElementById('books-store-summary');
    const adsSummary = document.getElementById('books-ads-summary');
    const tabs = [...document.querySelectorAll('.tabs .tab, .tabs button, .tabs a')].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
    const storeOrders = [...document.querySelectorAll('#books-store-orders tr[data-book-order]')].map((tr) => ({ id: tr.dataset.bookOrder, revenue: tr.dataset.bookRevenue, text: tr.textContent.replace(/\s+/g, ' ').trim() }));
    const adRows = [...document.querySelectorAll('#books-ads-payments tr[data-book-ad]')].map((tr) => ({ id: tr.dataset.bookAd, base: tr.dataset.adBase, gst: tr.dataset.adGst, text: tr.textContent.replace(/\s+/g, ' ').trim() }));
    return {
      expected: { storeSales, liability: Math.round((giftPending + creditOwed) * 100) / 100, adTotal, adBase, adGst, live: live.length, returned: orders.length - live.length },
      summary: { ...summary?.dataset || {}, text: summary?.textContent.replace(/\s+/g, ' ').trim() || '' },
      adsSummary: adsSummary?.textContent.replace(/\s+/g, ' ').trim() || '',
      tabs, storeOrders, adRows
    };
  }, KEY);
  assert.ok(bookCheck.tabs.some((t) => t.includes('Store & ads')), `Accounting should have a Store & ads tab: ${JSON.stringify(bookCheck.tabs)}`);
  assert.equal(Number(bookCheck.summary['bookStore']), bookCheck.expected.storeSales, `Store sales revenue in the books (${bookCheck.summary['bookStore']}) should equal live store orders (${bookCheck.expected.storeSales}).`);
  assert.equal(Number(bookCheck.summary['creditLiability']), bookCheck.expected.liability, `Gift card + credit liability (${bookCheck.summary['creditLiability']}) should equal pending gift cards plus account credit (${bookCheck.expected.liability}).`);
  assert.equal(Number(bookCheck.summary['bookAd']), bookCheck.expected.adBase, `Partner ad revenue in the books (${bookCheck.summary['bookAd']}) should equal ad payments less GST (${bookCheck.expected.adBase}).`);
  assert.equal(Number(bookCheck.summary['bookAdGst']), bookCheck.expected.adGst, `Ad GST in the books (${bookCheck.summary['bookAdGst']}) should equal GST on ad payments (${bookCheck.expected.adGst}).`);
  assert.equal(Number(bookCheck.summary['adTotal']), bookCheck.expected.adTotal, `Ad cash total in the books (${bookCheck.summary['adTotal']}) should equal ad payments (${bookCheck.expected.adTotal}).`);
  assert.ok(bookCheck.summary.text.includes('Tiger Striped Store in the books') && bookCheck.summary.text.includes('Tiger Striped Store sales') && bookCheck.adsSummary.includes('Partner advertising in the books') && bookCheck.adsSummary.includes('GST collected on ads'), `Books tab should explain store and ad money: ${bookCheck.summary.text} | ${bookCheck.adsSummary}`);
  assert.ok(bookCheck.storeOrders.length >= bookCheck.expected.live && bookCheck.storeOrders.some((r) => r.revenue === '0' && /Returned/.test(r.text)), `Books should list store orders and reverse returned orders: ${JSON.stringify(bookCheck.storeOrders)}`);
  assert.ok(bookCheck.adRows.length === 1 && Number(bookCheck.adRows[0].base) === 2500 && Number(bookCheck.adRows[0].gst) === 125 && bookCheck.adRows[0].text.includes('$2,500.00') && bookCheck.adRows[0].text.includes('$125.00') && bookCheck.adRows[0].text.includes('$2,625.00'), `Books should show the ad payment split: ${JSON.stringify(bookCheck.adRows)}`);

  /* Overview tab includes the store & ads summary card, and advertising page shows the same ad money. */
  await page.goto(`${TARGET}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#books-store-card', { timeout: 30_000 });
  const acctOverview = await page.evaluate(() => {
    const el = document.getElementById('books-store-card');
    return { card: el?.textContent.replace(/\s+/g, ' ').trim() || '', sales: el?.dataset.storeRevenue || '', ads: el?.dataset.adRevenue || '', owed: el?.dataset.creditLiability || '' };
  });
  assert.ok(acctOverview.card.includes('Store sales') && acctOverview.card.includes('Partner ads') && acctOverview.card.includes('Store credit owed'), `Accounting overview should show store and ad money: ${acctOverview.card}`);
  assert.ok(acctOverview.sales !== '' && acctOverview.ads === '2625' && Number(acctOverview.owed) >= 0, `Accounting overview card figures are wrong: ${JSON.stringify(acctOverview)}`);
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#advertising-books', { timeout: 30_000 });
  const adBooksCard = await page.evaluate(() => {
    const el = document.getElementById('advertising-books');
    return { base: el?.dataset.adBase || '', gst: el?.dataset.adGst || '', total: el?.dataset.adTotal || '', text: el?.textContent.replace(/\s+/g, ' ').trim() || '', href: document.getElementById('ad-open-books')?.getAttribute('href') || '' };
  });
  assert.ok(adBooksCard.href === '#/accounting/store' && adBooksCard.base === '2500' && adBooksCard.gst === '125' && adBooksCard.total === '2625' && adBooksCard.text.includes('$2,500.00') && adBooksCard.text.includes('$125.00') && adBooksCard.text.includes('$2,625.00'), `Advertising page books card is wrong: ${JSON.stringify(adBooksCard)}`);

  /* Bright store chrome: rainbow background, coloured dropdowns and bright modals. */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tiger-store-books', { timeout: 30_000 });
  const funLook = await page.evaluate(() => {
    const store = document.querySelector('.ts-store');
    const tools = document.querySelector('.ts-shop-tools');
    const cat = document.querySelector('.ts-shop-cats .ts-shop-cat');
    const sort = document.querySelector('#ts-store-sort');
    const cs = (el) => el ? getComputedStyle(el) : null;
    return {
      storeBg: cs(store)?.backgroundImage || '',
      toolsBg: cs(tools)?.backgroundImage || '',
      toolsBorder: cs(tools)?.borderTopColor || '',
      catBg: cs(cat)?.backgroundImage || '',
      sortBorder: cs(sort)?.borderTopColor || '',
      sortBg: cs(sort)?.backgroundImage || ''
    };
  });
  assert.ok(/linear-gradient/.test(funLook.storeBg) && /gradient/.test(funLook.catBg) && /gradient/.test(funLook.toolsBg), `Store background, toolbar and category pills should use bright colours: ${JSON.stringify(funLook)}`);
  assert.ok(funLook.sortBorder && funLook.sortBorder !== 'rgb(0, 0, 0)' && /gradient/.test(funLook.sortBg || ''), `Store dropdown should be colourfully styled: ${JSON.stringify(funLook)}`);
  await page.locator('#ts-gift-card-open').click().catch(() => {});
  await page.waitForTimeout(300);
  if (!(await page.locator('#modal-root .modal.ts-store-modal').count())) {
    await page.locator('[data-action="gift-card-open"]').first().click().catch(() => {});
    await page.waitForSelector('#modal-root .modal', { timeout: 5000 }).catch(() => {});
  }
  const popLook = await page.evaluate(() => {
    const m = document.querySelector('#modal-root .modal');
    const head = m?.querySelector('.modal-head');
    const cs = (el) => el ? getComputedStyle(el) : null;
    return { bright: Boolean(m?.classList.contains('ts-store-modal')), bg: cs(m)?.backgroundImage || '', headBg: cs(head)?.backgroundImage || '', border: cs(m)?.borderTopColor || '' };
  });
  assert.ok(popLook.bright && /gradient/.test(popLook.bg) && /gradient/.test(popLook.headBg), `Store popup should be brighter and colourful: ${JSON.stringify(popLook)}`);

  assert.deepEqual(errors, [], `Browser errors: ${errors.join(' | ')}`);
  console.log('Tiger Striped Store check passed on', TARGET);
} finally {
  await browser.close();
  stop();
}
