// Tiger Striped Ads portal + store total and phone gift card checks.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { createPhotos } from '../shared/photos.js';

const PORT = 3551;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'ads-owner@tigermail.ca';
const PARTNER = 'partner@tigermail.ca';
const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const WEBM = fs.readFileSync('photos/cut-sale.webm');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-ad-portal-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
// Always stop the test server on exit, so a failed launch never leaves port 3551 held.
const stopServer = () => { try { server.kill('SIGKILL'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stopServer);
process.on('SIGINT', () => { stopServer(); process.exit(130); });
process.on('SIGTERM', () => { stopServer(); process.exit(143); });
let up = false;
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) { up = true; break; } } catch {} await sleep(250); }
if (!up) { stopServer(); throw new Error(`The ad test server did not start on port ${PORT}.`); }
const day = (offset = 0) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const keptFiles = new Map();
const photoStore = createPhotos({
  put: async (key, bytes) => { keptFiles.set(key, { bytes, type: key.endsWith('.webm') ? 'video/webm' : 'image/png' }); },
  get: async (key) => keptFiles.get(key) || null,
  size: async () => [...keptFiles.values()].reduce((sum, f) => sum + f.bytes.length, 0),
}, { quotaBytes: 10 * 1024 * 1024 });
const extractedWs = {
  image: `data:image/png;base64,${PNG_1X1}`,
  video: `data:video/webm;base64,${WEBM.toString('base64')}`,
  badImage: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+',
  badVideo: 'data:video/svg+xml;base64,PHN2Zz4=',
  badAudio: 'data:text/html;base64,PHNjcmlwdD4=',
};
const moved = await photoStore.extract(extractedWs);
assert.ok(moved.moved === 2 && extractedWs.video.startsWith('/api/photo/p-') && extractedWs.video.endsWith('.webm') && extractedWs.image.endsWith('.png') && extractedWs.badImage.startsWith('data:image/svg+xml') && extractedWs.badVideo.startsWith('data:video/svg+xml') && extractedWs.badAudio.startsWith('data:text/html'), `Photo/video store extraction wrong: ${JSON.stringify({ moved, ws: extractedWs })}`);
const storedVideo = await photoStore.get(extractedWs.video.split('/').pop());
assert.ok(storedVideo && storedVideo.type === 'video/webm' && storedVideo.bytes.length === WEBM.length, 'Stored partner video should keep its bytes and type.');
console.log('VIDEO_STORE_OK', JSON.stringify({ moved: moved.moved, bytes: moved.bytes }));
const browser = await firefox.launch({ headless: true });
try {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 980 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/api/email') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    if (u.pathname === '/api/store/payments/status') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"stripe":false,"paypal":false}' });
    if (u.pathname === '/api/ads/tier/etransfer') {
      const body = JSON.parse(r.request().postData() || '{}');
      const now = new Date().toISOString();
      const exp = new Date(Date.now() + 365 * 864e5).toISOString();
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, verified: true, session: { id: 'et_test_local', paymentId: 'ADPAY-ET-TEST', contractorId: body.contractorId, advertiserKind: body.advertiserKind || 'partner', businessName: body.businessName, advertiserEmail: 'dana@tigermail.ca', paidAt: now, expiresAt: exp, amountTotal: 2625, currency: 'cad', method: 'etransfer' } }) });
    }
    return r.continue();
  });
  /* A busy machine can miss one page open; give the local page a second try
     before treating the check as failed. */
  const openPage = async (url) => {
    let last = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        return;
      } catch (err) {
        last = err;
        await page.waitForTimeout(1200);
      }
    }
    throw last;
  };
  await openPage(TARGET);
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
  const open = async (hash) => {
    await page.goto('about:blank');
    await openPage(`${TARGET}${hash}`);
    await page.waitForSelector('#app .shell', { timeout: 20000 });
    await page.waitForTimeout(500);
  };
  const hideChrome = async () => { await page.addStyleTag({ content: '.topbar,.admin-view-banner,.mobile-tabs,.ts-store-fab,.toasts,.tour-invite,.install-banner,#tour-invite{display:none!important} *{animation:none!important;transition:none!important}' }).catch(() => {}); await page.waitForTimeout(150); };
  const shot = async (sel, file) => {
    for (let i = 0; i < 6; i += 1) {
      try {
        await page.waitForSelector(sel, { timeout: 30000 });
        const loc = page.locator(sel).first();
        await loc.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await page.locator(sel).first().screenshot({ path: file });
        return;
      } catch (err) {
        if (i === 5) throw err;
        await page.waitForTimeout(1200);
      }
    }
  };
  const setAdmin = async (orders) => page.evaluate(({ key, owner, orders }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin'; s.customerSession = ''; s.staffSession = ''; s.staffContractorId = null; s.ownerEmail = owner; s.ownerName = 'Owner Account';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { ...(s.profile || {}), email: owner, name: 'Owner Account' };
    s.alerts = []; s.staffAccounts = [];
    if (orders) s.tigerStore = { ...(s.tigerStore || {}), orders };
    ['admin', 'contractor', 'customer', 'sales'].forEach((r) => localStorage.setItem(`ts-tour-seen-${r}`, '1'));
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, owner: OWNER, orders: orders || null });
  const setPartner = async (extra) => page.evaluate(({ key, owner, partner, extra }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const now = new Date().toISOString();
    const exp = new Date(Date.now() + 364 * 864e5).toISOString();
    s.role = 'contractor'; s.customerSession = ''; s.staffSession = ''; s.staffContractorId = 'C-XP'; s.ownerEmail = owner; s.ownerName = 'Jo Partner';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: partner };
    s.profile = { ...(s.profile || {}), email: partner, name: 'Jo Partner' };
    s.alerts = []; s.staffAccounts = [];
    if (!s.roofing || !(s.roofing.contractors || []).some((c) => c.id === 'C-XP')) {
      s.roofing = { ...(s.roofing || {}), workOrders: [], crewLog: [], savedWorkOrders: [], xpSpend: [], contractors: [{ id: 'C-XP', name: 'Jo Partner', company: 'Exact XP Roofing', email: partner, phone: '403-555-0100', city: 'Calgary', rating: 4.8, subscription: 'active', mainPartner: { active: true, trade: 'roofing' }, adTier: { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: now, expiresAt: exp, periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-TEST' } }] };
    }
    if (!s.tigerStore || !(s.tigerStore.adPayments || []).length) {
      s.tigerStore = { ...(s.tigerStore || {}), ads: [], adPayments: [{ id: 'ADPAY-TEST', at: now, contractorId: 'C-XP', business: 'Exact XP Roofing', amount: 2625, monthly: 2500, gst: 125, method: 'card', periodDays: 365, expiresAt: exp }] };
    }
    if (extra) extra(s);
    ['admin', 'contractor', 'customer', 'sales'].forEach((r) => localStorage.setItem(`ts-tour-seen-${r}`, '1'));
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, owner: OWNER, partner: PARTNER, extra });
  const setCustomer = async () => page.evaluate(async ({ key, owner }) => {
    const email = 'dana@tigermail.ca';
    const record = await new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction('kv', 'readwrite');
            const os = tx.objectStore('kv');
            const get = os.get('part:customers');
            let found = null;
            get.onsuccess = () => {
              const list = Array.isArray(get.result) ? get.result : [];
              found = list.find((c) => c && String(c.email || '').toLowerCase() === email) || null;
              if (!found) {
                found = { id: 'CUST-9101', name: 'Dana Business', email, phone: '403-555-0199', address: '12 Prairie Way', city: 'Calgary', since: '2026' };
                list.push(found);
              }
              os.put(list, 'part:customers');
            };
            tx.oncomplete = () => resolve(found);
            tx.onerror = () => resolve(found);
            tx.onabort = () => resolve(found);
          } catch { resolve(found); }
        };
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'customer'; s.customerSession = email; s.staffSession = ''; s.staffContractorId = null; s.ownerEmail = owner; s.ownerName = 'Owner Account';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
    s.profile = { ...(s.profile || {}), email, name: 'Dana Business' };
    s.alerts = []; s.staffAccounts = [];
    s.customers = record ? [record] : [];
    ['admin', 'contractor', 'customer', 'sales'].forEach((r) => localStorage.setItem(`ts-tour-seen-${r}`, '1'));
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, owner: OWNER });
  const custRecord = async () => page.evaluate(async (key) => {
    const fromIdb = await new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('kv')) return resolve(null);
            const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:customers');
            get.onsuccess = () => resolve(get.result || null);
            get.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const list = Array.isArray(fromIdb) ? fromIdb : (s.customers || []);
    return { customer: list.find((c) => c && c.email === 'dana@tigermail.ca') || null, store: s.store || {}, ads: s.tigerStore?.ads || [], payments: s.tigerStore?.adPayments || [] };
  }, KEY);
  const readServerDoc = () => {
    try { return JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch { return { version: 15, rev: 0, workspace: {} }; }
  };
  const seedServerAd = async (adRow) => {
    const doc = readServerDoc();
    doc.version = doc.version || 15;
    doc.rev = Number(doc.rev) || 0;
    doc.workspace = doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : {};
    doc.workspace.tigerStore = doc.workspace.tigerStore && typeof doc.workspace.tigerStore === 'object' ? doc.workspace.tigerStore : {};
    const ads = Array.isArray(doc.workspace.tigerStore.ads) ? doc.workspace.tigerStore.ads : [];
    const clean = JSON.parse(JSON.stringify(adRow));
    const at = ads.findIndex((row) => row && row.id === clean.id);
    if (at >= 0) ads[at] = { ...ads[at], ...clean, metrics: ads[at].metrics || clean.metrics || {} };
    else ads.push(clean);
    doc.workspace.tigerStore.ads = ads;
    const tmp = `${DATA}.seed.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(doc));
    fs.renameSync(tmp, DATA);
  };
  const serverAd = (adId) => {
    const doc = readServerDoc();
    const list = doc.workspace && doc.workspace.tigerStore && Array.isArray(doc.workspace.tigerStore.ads) ? doc.workspace.tigerStore.ads : [];
    return list.find((row) => row && row.id === adId) || null;
  };
  const seedServerWorkspace = async (mutator) => {
    const doc = readServerDoc();
    doc.version = doc.version || 15;
    doc.rev = Number(doc.rev) || 0;
    doc.workspace = doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : {};
    mutator(doc.workspace);
    const tmp = `${DATA}.seed.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(doc));
    fs.renameSync(tmp, DATA);
  };
  const apiLogin = async (email, password) => {
    const res = await fetch(`${TARGET}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const body = await res.json().catch(() => ({}));
    const raw = res.headers.get('set-cookie') || '';
    return { status: res.status, body, cookie: raw.split(';')[0] || '' };
  };
  const apiGetState = async (cookie) => {
    const res = await fetch(`${TARGET}api/state`, { headers: { cookie } });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const apiPutState = async (cookie, baseRev, data) => {
    const res = await fetch(`${TARGET}api/state`, { method: 'PUT', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ baseRev, data }) });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const ad = async () => page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return (s.tigerStore?.ads || [])[0] || null;
  }, KEY);
  const goStep = async (step) => {
    await page.locator(`.ts-ad-step-tab[data-id="${step}"]`).click();
    await page.waitForFunction((st) => document.getElementById('advertising-builder')?.dataset.step === st, step, { timeout: 40000 });
  };
  const clickUntil = async (selector, fn, arg, timeout = 12000) => {
    const start = Date.now();
    let lastErr = null;
    while (Date.now() - start < timeout) {
      try {
        const loc = page.locator(selector).first();
        if (await loc.count()) await loc.click({ timeout: 2500 }).catch(() => {});
        await page.waitForFunction(fn, arg, { timeout: 1500 });
        return;
      } catch (err) {
        lastErr = err;
        await page.waitForTimeout(250);
      }
    }
    throw lastErr || new Error(`clickUntil timed out: ${selector}`);
  };

  /* ---------- 1. Store totals include store credit used, and phone gift popup ---------- */
  const nowIso = new Date().toISOString();
  await setAdmin([
    { id: 'TSO-CREDIT', at: nowIso, itemId: 'ts-keychain', itemName: 'Tiger Striped keychain', category: 'Accessories', gender: 'One size', size: 'One size', qty: 1, pay: 'cash', subtotal: 8, amountDue: 0, creditUsed: 8, status: 'To mail', buyerEmail: 'buyer@tigermail.ca', buyerName: 'Store Buyer' },
    { id: 'TSO-CASH', at: nowIso, itemId: 'ts-socks', itemName: 'Tiger striped socks', category: 'Clothing', gender: 'Male', size: 'L/XL', qty: 1, pay: 'cash', subtotal: 15, amountDue: 15, creditUsed: 0, status: 'To mail', buyerEmail: 'buyer@tigermail.ca', buyerName: 'Store Buyer' }
  ]);
  await open('#/tiger-store');
  await page.waitForSelector('#tiger-store-sales-summary', { timeout: 60000 });
  const totals = await page.evaluate(() => {
    const sum = document.getElementById('tiger-store-sales-summary');
    const books = document.getElementById('tiger-store-books');
    return { orders: sum?.dataset.orders, units: sum?.dataset.units, cash: sum?.dataset.cash, books: books?.dataset.storeSales, text: sum?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(totals.orders === '2' && totals.units === '2' && Number(totals.cash) === 23 && Number(totals.books) === 23, `Store totals should count the $8 credit order and $15 cash order: ${JSON.stringify(totals)}`);
  assert.ok(totals.text.includes('$23.00'), `Sales summary should show $23.00: ${totals.text}`);
  await hideChrome(); await shot('#tiger-store-sales-summary', 'files/store-totals-fixed.png');

  await page.setViewportSize({ width: 390, height: 844 });
  await open('#/tiger-store');
  await page.waitForSelector('#ts-gift-buy-25', { timeout: 60000 });
  await page.locator('#ts-gift-buy-25').scrollIntoViewIfNeeded();
  await page.locator('#ts-gift-buy-25').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 40000 });
  await page.waitForTimeout(250);
  const gift = await page.evaluate(() => {
    const m = document.querySelector('#modal-root .modal'); const r = m.getBoundingClientRect();
    const tour = document.querySelector('.tour-invite');
    const tourHidden = !tour || getComputedStyle(tour).display === 'none';
    const footBtn = m.querySelector('.modal-foot .btn.primary') || m.querySelector('.modal-foot .btn');
    const fr = footBtn?.getBoundingClientRect();
    return { tourHidden, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, vw: innerWidth, vh: innerHeight, over: Math.round(document.documentElement.scrollWidth - innerWidth), foot: fr ? { x: Math.round(fr.x), y: Math.round(fr.y), w: Math.round(fr.width), h: Math.round(fr.height) } : null, submit: footBtn?.textContent.trim() || '' };
  });
  console.log('PHONE_GIFT', JSON.stringify(gift));
  assert.ok(gift.tourHidden, 'Tour invite must be hidden while the gift card popup is open.');
  assert.ok(gift.rect.x >= 0 && gift.rect.x + gift.rect.w <= gift.vw + 1 && gift.rect.y >= 0 && gift.rect.y + gift.rect.h <= gift.vh + 1, `Gift popup must fit the phone screen: ${JSON.stringify(gift)}`);
  assert.ok(gift.over <= 1, `Gift popup should not allow sideways scroll: ${JSON.stringify(gift)}`);
  assert.ok(gift.submit.includes('Buy $25 gift card'), `Gift popup submit button is missing: ${gift.submit}`);
  await page.screenshot({ path: 'files/gift-popup-phone-fixed.png' });
  await page.setViewportSize({ width: 1440, height: 980 });

  /* ---------- 2. Partner guided builder, draft, review, approval, rejection ---------- */
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#advertising-builder', { timeout: 60000 });
  const start = await page.evaluate(() => ({
    step: document.getElementById('advertising-builder')?.dataset.step,
    progress: document.getElementById('advertising-builder')?.dataset.progress,
    tabs: document.querySelectorAll('.ts-ad-step-tab').length,
    dashTiles: document.querySelectorAll('#ad-portal-dashboard .ts-ad-dash-tile').length,
    billing: Boolean(document.getElementById('ad-billing-panel')),
    help: Boolean(document.getElementById('ad-help-examples')),
    helpSamples: document.querySelectorAll('#ad-help-examples .ts-ad-card').length,
    sizeRows: document.querySelectorAll('#ad-size-guide tbody tr').length,
    calendar: Boolean(document.getElementById('ad-content-calendar'))
  }));
  console.log('START', JSON.stringify(start));
  assert.ok(start.step === 'goal' && start.tabs === 5 && start.progress === '20' && start.dashTiles === 6 && start.billing && start.help && start.helpSamples === 4 && start.sizeRows === 6 && start.calendar, `Portal start state wrong: ${JSON.stringify(start)}`);

  await page.selectOption('#ad-goal', 'Bookings');
  await page.fill('#ad-offer', 'Free roof look this month');
  await page.locator('#ad-next-btn').click();
  await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'audience', null, { timeout: 40000 });
  await page.selectOption('#ad-audience', 'Local businesses');
  await page.fill('#ad-area', 'Calgary and Airdrie');
  await page.locator('#ad-next-btn').click();
  await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'creative', null, { timeout: 40000 });
  await page.fill('#ad-headline', 'Storm-ready roofs across Calgary');
  await page.fill('#ad-text', 'Exact XP Roofing fixes storm damage fast with a free roof look and honest local pricing.');
  await page.fill('#ad-cta', 'Book a free roof look');
  await page.selectOption('#ad-font', 'Georgia');
  for (const [id, value] of [['ad-bg', '#102030'], ['ad-ink', '#fefefe'], ['ad-accent', '#ffcc00']]) {
    await page.locator(`#${id}`).evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, value);
  }
  await page.setInputFiles('#ad-picture', { name: 'roof.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1X1, 'base64') });
  await page.waitForFunction(() => (document.getElementById('ad-picture-data')?.value || '').startsWith('data:image/'), null, { timeout: 40000 });
  await page.setInputFiles('#ad-video', { name: 'roof-ad.webm', mimeType: 'video/webm', buffer: WEBM });
  await page.waitForFunction(() => (document.getElementById('ad-video-data')?.value || '').startsWith('data:video/webm'), null, { timeout: 60000 });
  const uploadVideo = await page.evaluate(() => ({ len: (document.getElementById('ad-video-data')?.value || '').length, preview: Boolean(document.querySelector('#ad-video-preview video')), hint: document.querySelector('[data-ad-upload="video"] .tiny.dim')?.textContent || '' }));
  assert.ok(uploadVideo.len > 100000 && uploadVideo.preview && uploadVideo.hint.includes('6 MB') && uploadVideo.hint.includes('every card and placement'), `Partner video upload wrong: ${JSON.stringify(uploadVideo)}`);
  assert.ok(uploadVideo.hint.includes('5 minutes'), `Video hint should mention the 5 minute limit: ${JSON.stringify(uploadVideo)}`);
  // A video over five minutes is refused; a video within five minutes is accepted.
  await page.evaluate(() => {
    window.__origVideoDuration = Object.getOwnPropertyDescriptor(HTMLVideoElement.prototype, 'duration');
    Object.defineProperty(HTMLVideoElement.prototype, 'duration', { configurable: true, get() { return 301; } });
  });
  await page.setInputFiles('#ad-video', { name: 'too-long.webm', mimeType: 'video/webm', buffer: WEBM });
  await page.waitForFunction(() => (document.getElementById('toasts')?.textContent || '').includes('Video too long'), null, { timeout: 60000 });
  const tooLongVideo = await page.evaluate(() => ({ toast: document.getElementById('toasts')?.textContent.replace(/\s+/g, ' ').trim() || '', len: (document.getElementById('ad-video-data')?.value || '').length, hint: document.querySelector('[data-ad-upload="video"] .tiny.dim')?.textContent || '' }));
  assert.ok(tooLongVideo.toast.includes('5 minutes or less') && tooLongVideo.toast.includes('5:01') && tooLongVideo.len > 100000 && tooLongVideo.hint.includes('5 minutes'), `Overlong video should be refused while the earlier video stays: ${JSON.stringify({ toast: tooLongVideo.toast, len: tooLongVideo.len, hint: tooLongVideo.hint })}`);
  await page.evaluate(() => Object.defineProperty(HTMLVideoElement.prototype, 'duration', { configurable: true, get() { return 299; } }));
  await page.setInputFiles('#ad-video', { name: 'five-minute.webm', mimeType: 'video/webm', buffer: WEBM });
  await page.waitForFunction(() => (document.getElementById('toasts')?.textContent || '').includes('4:59'), null, { timeout: 60000 });
  const acceptedVideo = await page.evaluate(() => ({ toast: document.getElementById('toasts')?.textContent.replace(/\s+/g, ' ').trim() || '', len: (document.getElementById('ad-video-data')?.value || '').length, preview: Boolean(document.querySelector('#ad-video-preview video')), name: document.getElementById('ad-video-name')?.value || '' }));
  assert.ok(acceptedVideo.toast.includes('Video added') && acceptedVideo.toast.includes('4:59') && acceptedVideo.len > 100000 && acceptedVideo.preview && acceptedVideo.name === 'five-minute.webm', `Video within five minutes should be accepted: ${JSON.stringify(acceptedVideo)}`);
  await page.evaluate(() => { if (window.__origVideoDuration) Object.defineProperty(HTMLVideoElement.prototype, 'duration', window.__origVideoDuration); });
  await page.evaluate(() => { const el = document.getElementById('ad-video-name'); if (el && el.value === 'five-minute.webm') { /* keep the accepted video */ } });
  // Pick a frame from the uploaded video as its poster.
  await page.locator('#ad-video-poster-btn').scrollIntoViewIfNeeded();
  await page.locator('#ad-video-poster-btn').click();
  await page.waitForSelector('#modal-root .modal #ad-poster-grid', { timeout: 40000 });
  await page.waitForFunction(() => Number(document.getElementById('ad-poster-grid')?.dataset.count || 0) >= 1, null, { timeout: 12000 });
  const posterFrames = await page.evaluate(() => ({ count: Number(document.getElementById('ad-poster-grid')?.dataset.count || 0), skipped: Number(document.getElementById('ad-poster-grid')?.dataset.skipped || 0), brightness: [...document.querySelectorAll('#ad-poster-grid .ts-ad-poster-frame')].map((el) => Number(el.dataset.brightness || 0)), radios: document.querySelectorAll('#ad-poster-grid input[name="ad-poster-frame"]').length, imgs: document.querySelectorAll('#ad-poster-grid .ts-ad-poster-frame img').length, status: document.getElementById('ad-poster-status')?.textContent.trim() || '', first: (document.querySelector('#ad-poster-grid input[name="ad-poster-frame"]')?.value || '').slice(0, 30) }));
  assert.ok(posterFrames.count >= 1 && posterFrames.radios === posterFrames.count && posterFrames.imgs === posterFrames.count && posterFrames.first.startsWith('data:image/') && posterFrames.status.includes('Pick one of') && (posterFrames.brightness.every((n) => n >= 26) || posterFrames.skipped > 0), `Video poster picker should capture bright frames or fall back after skipping dark ones: ${JSON.stringify(posterFrames)}`);
  await page.locator('#ad-poster-grid input[name="ad-poster-frame"]').nth(posterFrames.count > 1 ? 1 : 0).check();
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal') && (document.getElementById('ad-video-poster-data')?.value || '').startsWith('data:image/'), null, { timeout: 40000 });
  await page.waitForTimeout(400);
  const posterPicked = await page.evaluate(() => ({ data: (document.getElementById('ad-video-poster-data')?.value || '').slice(0, 30), at: Number(document.getElementById('ad-video-poster-at')?.value || 0), preview: Boolean(document.querySelector('#ad-video-poster-preview img')), videoPoster: document.querySelector('#ad-video-preview video')?.getAttribute('poster') || '', clearBtn: Boolean(document.querySelector('#ad-video-poster-preview [data-ad-poster-clear="video"]')), note: document.querySelector('[data-ad-upload="video"]')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(posterPicked.data.startsWith('data:image/') && posterPicked.at > 0 && posterPicked.preview && posterPicked.videoPoster.startsWith('data:image/') && posterPicked.clearBtn && posterPicked.note.includes('Choose poster frame'), `Picked video poster should fill the form and video preview: ${JSON.stringify(posterPicked)}`);
  await page.setInputFiles('#ad-audio', { name: 'roof-ad.wav', mimeType: 'audio/wav', buffer: Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]) });
  await page.waitForFunction(() => (document.getElementById('ad-audio-data')?.value || '').startsWith('data:audio/'), null, { timeout: 40000 });
  await page.check('#ad-ab-enable');
  await page.waitForFunction(() => document.getElementById('ad-ab-fields')?.hidden === false, null, { timeout: 5000 });
  await page.fill('#ad-headline-b', 'Roof repair done right, first time');
  await page.setInputFiles('#ad-picture-b', { name: 'roof-b.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1X1, 'base64') });
  await page.waitForFunction(() => (document.getElementById('ad-picture-b-data')?.value || '').startsWith('data:image/'), null, { timeout: 40000 });
  await page.setInputFiles('#ad-video-b', { name: 'roof-b.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fake-mp4-b-video-bytes') });
  await page.waitForFunction(() => (document.getElementById('ad-video-b-data')?.value || '').startsWith('data:video/'), null, { timeout: 40000 });
  await page.locator('#ad-next-btn').click();
  await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'pages', null, { timeout: 40000 });
  await page.fill('#ad-start-date', day(0));
  await page.fill('#ad-end-date', day(364));
  await page.fill('#ad-quiet-start', '21:30');
  await page.fill('#ad-quiet-end', '06:30');
  const calInfo = await page.evaluate(() => ({
    start: document.getElementById('ad-content-calendar')?.dataset.start,
    end: document.getElementById('ad-content-calendar')?.dataset.end,
    days: document.getElementById('ad-content-calendar')?.dataset.scheduledDays,
    cells: document.querySelectorAll('#ad-content-calendar .ts-ad-cal-day').length,
    scheduled: document.querySelectorAll('#ad-content-calendar [data-cal-state="scheduled"]').length,
    pages: [...document.querySelectorAll('input[name="ad-page"]:checked')].length,
    formats: [...document.querySelectorAll('input[name="ad-format"]:checked')].length
  }));
  console.log('CALENDAR', JSON.stringify(calInfo));
  assert.ok(calInfo.pages === 5 && calInfo.formats === 6 && calInfo.cells >= 28 && calInfo.scheduled >= 1 && calInfo.days === '365' && calInfo.start === day(0) && calInfo.end === day(364), `Schedule and calendar wrong: ${JSON.stringify(calInfo)}`);
  await page.locator('#ad-next-btn').click();
  await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'review', null, { timeout: 40000 });
  const review = await page.evaluate(() => ({ summary: document.getElementById('ad-review-summary')?.textContent.replace(/\s+/g, ' ').trim() || '', draftBtn: Boolean(document.getElementById('ad-save-draft-btn')), reviewBtn: Boolean(document.getElementById('ad-submit-review-btn')), publishBtn: Boolean(document.getElementById('ad-save-btn')), ab: document.getElementById('ad-review-summary')?.textContent.includes('Roof repair done right') }));
  assert.ok(review.summary.includes('Bookings') && review.summary.includes('Local businesses') && review.summary.includes('Storm-ready roofs across Calgary') && review.summary.includes('5 / 5 pages') && review.summary.includes('21:30') && review.ab && review.draftBtn && review.reviewBtn && review.publishBtn, `Review step summary wrong: ${JSON.stringify(review)}`);

  // Save draft: hidden from store.
  await page.locator('#ad-save-draft-btn').click();
  await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.status === 'draft', KEY, { timeout: 40000 });
  let a = await ad();
  assert.ok(a.videoPoster?.startsWith('data:image/') && a.videoPosterAt > 0 && a.videoPoster === posterPicked.videoPoster, `Draft should keep the chosen video poster: ${JSON.stringify({ poster: (a.videoPoster || '').slice(0, 30), at: a.videoPosterAt })}`);
  assert.ok(a.status === 'draft' && a.active === false && a.version === 1 && a.goal.objective === 'Bookings' && a.audience.group === 'Local businesses' && a.schedule.quietStart === '21:30' && a.abTest.enabled === true && a.abTest.headlineB === 'Roof repair done right, first time' && a.abTest.imageB?.startsWith('data:image/') && a.abTest.videoB?.startsWith('data:video/'), `Draft ad fields wrong: ${JSON.stringify({ status: a.status, active: a.active, version: a.version, goal: a.goal, audience: a.audience, schedule: a.schedule, ab: a.abTest && { e: a.abTest.enabled, h: a.abTest.headlineB, img: Boolean(a.abTest.imageB), vid: Boolean(a.abTest.videoB) } })}`);
  await page.waitForSelector('#ad-portal-dashboard[data-status="draft"]', { timeout: 40000 });
  await open('#/tiger-store');
  assert.ok(await page.evaluate(() => !document.querySelector('#tiger-store-marketing .ts-ad-card')), 'A draft ad must stay hidden from the store.');
  await open('#/advertising');
  await page.waitForSelector('#advertising-builder', { timeout: 60000 });
  await shot('#ad-portal-dashboard', 'files/ads-dashboard-draft-desktop.png');

  // Send for office review.
  await goStep('review');
  await page.locator('#ad-submit-review-btn').click();
  await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.status === 'in review', KEY, { timeout: 40000 });
  a = await ad();
  assert.ok(a.status === 'in review' && a.active === false && a.submittedAt && a.version === 2, `Sent for review state wrong: ${JSON.stringify({ status: a.status, active: a.active, v: a.version })}`);

  // Admin rejects with a reason.
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals', { timeout: 60000 });
  const approvals = await page.evaluate(() => ({ count: document.getElementById('ad-approvals')?.dataset.count, rows: document.querySelectorAll('#ad-approvals .ts-ad-approval-row').length, text: document.getElementById('ad-approvals')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(approvals.count === '1' && approvals.rows === 1 && approvals.text.includes('Exact XP Roofing'), `Admin approvals list wrong: ${JSON.stringify(approvals)}`);
  await clickUntil('[data-action="advertising-review-reject"]', () => Boolean(document.querySelector('#modal-root .modal #ad-review-reason')));
  await page.waitForSelector('#ad-review-reason', { timeout: 40000 });
  await page.fill('#ad-review-reason', 'Please add the licence number to the ad text.');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.status === 'rejected', KEY, { timeout: 40000 });
  a = await ad();
  assert.ok(a.status === 'rejected' && a.active === false && a.rejectionReason === 'Please add the licence number to the ad text.', `Rejected state wrong: ${JSON.stringify({ s: a.status, r: a.rejectionReason })}`);
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="rejected"]', { timeout: 60000 });
  let flow = await page.evaluate(() => ({ status: document.getElementById('ad-approval-flow')?.dataset.flowStatus, steps: document.querySelectorAll('#ad-approval-flow [data-flow-step]').length, decision: document.querySelector('#ad-approval-flow [data-flow-step="decision"]')?.dataset.flowState, live: document.querySelector('#ad-approval-flow [data-flow-step="live"]')?.dataset.flowState, text: document.getElementById('ad-approval-flow')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(flow.status === 'rejected' && flow.steps === 4 && flow.decision === 'rejected' && flow.live === 'waiting' && flow.text.includes('Changes needed') && flow.text.includes('Please add the licence number'), `Rejected approval flow wrong: ${JSON.stringify(flow)}`);

  // Partner sees the reason, fixes the text, sends again.
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="rejected"]', { timeout: 60000 });
  const comment = await page.evaluate(() => document.getElementById('ad-review-comments')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(comment.includes('Please add the licence number to the ad text.'), `Partner should see the rejection reason: ${comment}`);
  await goStep('creative');
  await page.fill('#ad-text', 'Exact XP Roofing fixes storm damage fast. Licence #AB-4412. Free roof look and honest local pricing.');
  await goStep('review');
  await page.locator('#ad-submit-review-btn').click();
  await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.status === 'in review', KEY, { timeout: 40000 });

  // Admin approves.
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 60000 });
  await clickUntil('[data-action="advertising-review-approve"]', (key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.status === 'approved' && x.active === true; }, KEY);
  a = await ad();
  assert.ok(a.status === 'approved' && a.active === true && a.approvedAt && a.version === 3, `Approved ad wrong: ${JSON.stringify({ status: a.status, active: a.active, v: a.version })}`);
  await seedServerAd(a);
  // Initial live state: real tracking starts at zero; previews and admin cards do not count.
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="live"]', { timeout: 60000 });
  const approvedFlow = await page.evaluate(() => ({ status: document.getElementById('ad-approval-flow')?.dataset.flowStatus, live: document.getElementById('ad-approval-flow')?.dataset.flowLive, done: document.querySelectorAll('#ad-approval-flow [data-flow-state="done"]').length, text: document.getElementById('ad-approval-flow')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(approvedFlow.status === 'approved' && approvedFlow.live === '1' && approvedFlow.done === 4 && approvedFlow.text.includes('Approved & live') && approvedFlow.text.includes('by ads-owner@tigermail.ca'), `Approved flow wrong: ${JSON.stringify(approvedFlow)}`);
  const fresh = await page.evaluate(() => {
    const d = document.getElementById('ad-portal-dashboard');
    return { views: Number(d?.dataset.views || 0), clicks: Number(d?.dataset.clicks || 0), cta: Number(d?.dataset.ctaClicks || 0), videoPlays: Number(d?.dataset.videoPlays || 0), tracking: d?.dataset.tracking || '', ab: document.getElementById('ad-ab-results')?.textContent.replace(/\s+/g, ' ').trim() || '', previewCards: document.querySelectorAll('#advertising-preview .ts-ad-card[data-ad-page="preview"]').length };
  });
  assert.ok(fresh.views === 0 && fresh.clicks === 0 && fresh.cta === 0 && fresh.videoPlays === 0 && fresh.tracking === 'live' && fresh.previewCards === 4 && fresh.ab.includes('No views yet'), `Fresh campaign should start with zero real views: ${JSON.stringify(fresh)}`);
  await page.waitForTimeout(1400);
  let quiet = await ad();
  assert.ok(!quiet.metrics || (quiet.metrics.impressions === 0 && quiet.metrics.clicks === 0 && quiet.metrics.ctaClicks === 0 && quiet.metrics.videoPlays === 0), `Preview cards must not count as views: ${JSON.stringify(quiet.metrics)}`);
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#advertising-live-ads .ts-ad-card', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#advertising-live-ads')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1400);
  quiet = await ad();
  assert.ok(quiet.metrics.impressions === 0 && quiet.metrics.clicks === 0, `Admin live ad list must not count as views: ${JSON.stringify(quiet.metrics)}`);

  // Variant A: one real view, video play and CTA press.
  await setPartner();
  await open('#/advertising');
  await page.evaluate(({ id }) => sessionStorage.setItem(`tsf-ad-variant-${id}`, 'A'), { id: a.id });
  await open('#/tiger-store');
  await page.waitForSelector('#tiger-store-marketing .ts-ad-card', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#tiger-store-marketing .ts-ad-card')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1400);
  const storeA = await page.evaluate(async () => {
    const card = document.querySelector('#tiger-store-marketing .ts-ad-card');
    const video = card?.querySelector('video.ts-ad-video');
    let play = { ok: false };
    if (video) {
      try {
        await video.play();
        await new Promise((r) => setTimeout(r, 350));
        play = { ok: true, ready: video.readyState, duration: Number(video.duration) || 0, width: video.videoWidth, poster: video.getAttribute('poster') || '', src: (video.getAttribute('src') || '').slice(0, 24) };
      } catch (err) { play = { ok: false, err: String(err) }; }
    }
    return { variant: card?.dataset.adVariant || '', page: card?.dataset.adPage || '', headline: card?.querySelector('h3')?.textContent.trim() || '', play };
  });
  console.log('STORE_A', JSON.stringify(storeA));
  assert.ok(storeA.variant === 'A' && storeA.page === 'store' && storeA.headline === 'Storm-ready roofs across Calgary' && storeA.play.ok && storeA.play.ready >= 1 && storeA.play.duration > 0 && storeA.play.width > 0 && storeA.play.poster.startsWith('data:image/') && storeA.play.src.startsWith('data:video/webm'), `Live partner video ad should play in the store: ${JSON.stringify(storeA)}`);
  await page.waitForFunction((key) => { const m = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.metrics || {}; return (m.videoPlays || 0) >= 1 && (m.impressions || 0) === 1; }, KEY, { timeout: 5000 });
  let mA = await ad();
  assert.ok(mA.metrics.impressions === 1 && mA.metrics.clicks === 0 && mA.metrics.ctaClicks === 0 && mA.metrics.videoPlays === 1 && mA.metrics.byVariant.A.impressions === 1 && mA.metrics.byPage.store.impressions === 1, `Variant A view and video play tracking wrong: ${JSON.stringify(mA.metrics)}`);
  // Scrolling away and back on the same screen must not count a second view.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelector('#tiger-store-marketing .ts-ad-card')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1200);
  mA = await ad();
  assert.ok(mA.metrics.impressions === 1, `One screen load should count one view: ${JSON.stringify(mA.metrics)}`);
  await page.locator('#tiger-store-marketing .ts-ad-card .ts-ad-cta').click();
  await page.waitForFunction((key) => ((JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.metrics?.ctaClicks || 0) === 1, KEY, { timeout: 5000 });
  mA = await ad();
  assert.ok(mA.metrics.impressions === 1 && mA.metrics.clicks === 1 && mA.metrics.ctaClicks === 1 && mA.metrics.byVariant.A.clicks === 1 && mA.metrics.byVariant.A.ctaClicks === 1, `CTA press tracking wrong: ${JSON.stringify(mA.metrics)}`);

  // Variant B: its own headline and media render on the live card and track separately.
  await page.evaluate(({ id }) => sessionStorage.setItem(`tsf-ad-variant-${id}`, 'B'), { id: a.id });
  await open('#/tiger-store');
  await page.waitForSelector('#tiger-store-marketing .ts-ad-card', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#tiger-store-marketing .ts-ad-card')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1400);
  const storeB = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-marketing .ts-ad-card');
    const video = card?.querySelector('video.ts-ad-video');
    const pic = card?.querySelector('img.ts-ad-img');
    return { variant: card?.dataset.adVariant || '', headline: card?.querySelector('h3')?.textContent.trim() || '', video: (video?.getAttribute('src') || '').slice(0, 22), image: (pic?.getAttribute('src') || '').slice(0, 22) };
  });
  assert.ok(storeB.variant === 'B' && storeB.headline === 'Roof repair done right, first time' && storeB.video.startsWith('data:video/mp4') && storeB.image.startsWith('data:image/'), `Variant B should render its own headline and media: ${JSON.stringify(storeB)}`);
  await page.waitForFunction((key) => { const m = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.metrics || {}; return (m.byVariant?.B?.impressions || 0) === 1; }, KEY, { timeout: 5000 });
  await page.locator('#tiger-store-marketing .ts-ad-card h3').click();
  await page.waitForFunction((key) => ((JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.metrics?.byVariant?.B?.clicks || 0) === 1, KEY, { timeout: 5000 });
  const mB = await ad();
  assert.ok(mB.metrics.impressions === 2 && mB.metrics.clicks === 2 && mB.metrics.ctaClicks === 1 && mB.metrics.videoPlays === 1 && mB.metrics.byVariant.B.impressions === 1 && mB.metrics.byVariant.B.clicks === 1 && mB.metrics.byVariant.B.ctaClicks === 0 && Object.keys(mB.metrics.byPage).includes('store') && Object.keys(mB.metrics.daily).length === 1, `Real tracking totals wrong: ${JSON.stringify(mB.metrics)}`);

  /* ---------- 3. Dashboard, preview tabs, placements, A/B, billing, help ---------- */
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="live"]', { timeout: 60000 });
  await page.waitForFunction(() => {
    const d = document.getElementById('ad-portal-dashboard');
    const ab = document.getElementById('ad-ab-results');
    const rows = [...document.querySelectorAll('#ad-ab-results tbody tr')];
    const text = d?.textContent || '';
    const abText = ab?.textContent || '';
    return d?.dataset.status === 'live' && d.dataset.views === '2' && d.dataset.clicks === '2' && d.dataset.ctaClicks === '1' && d.dataset.videoPlays === '1' && d.dataset.tracking === 'live' && d.dataset.spend === '2625' && ab?.dataset.winner === 'A' && abText.includes('Variant A leads') && rows.length === 2 && rows[0].textContent.includes('Storm-ready roofs across Calgary') && rows[1].textContent.includes('Roof repair done right') && text.includes('Campaign dashboard') && text.includes('real ad views') && text.includes('Buttons pressed') && text.includes('1 video play') && text.includes('Clicks');
  }, null, { timeout: 60000 });
  const dash = await page.evaluate(() => {
    const d = document.getElementById('ad-portal-dashboard');
    const rows = [...document.querySelectorAll('#ad-ab-results tbody tr')].map((r) => ({ variant: r.dataset.abVariant || '', cells: [...r.querySelectorAll('td')].map((td) => td.textContent.trim()) }));
    return { status: d?.dataset.status, spend: d?.dataset.spend, days: Number(d?.dataset.daysLeft || 0), views: Number(d?.dataset.views || 0), clicks: Number(d?.dataset.clicks || 0), cta: Number(d?.dataset.ctaClicks || 0), videoPlays: Number(d?.dataset.videoPlays || 0), tracking: d?.dataset.tracking || '', text: d?.textContent.replace(/\s+/g, ' ').trim() || '', winner: document.getElementById('ad-ab-results')?.dataset.winner || '', abText: document.getElementById('ad-ab-results')?.textContent.replace(/\s+/g, ' ').trim() || '', abRows: rows };
  });
  console.log('DASH', JSON.stringify(dash));
  assert.ok(dash.status === 'live' && Number(dash.spend) === 2625 && dash.days > 300 && dash.views === 2 && dash.clicks === 2 && dash.cta === 1 && dash.videoPlays === 1 && dash.tracking === 'live' && dash.winner === 'A' && dash.abRows.length === 2 && dash.abRows[0].cells.slice(0, 2).join(' ').includes('Storm-ready roofs across Calgary') && dash.abRows[1].cells.slice(0, 2).join(' ').includes('Roof repair done right') && dash.abText.includes('Variant A leads') && dash.text.includes('Campaign dashboard') && dash.text.includes('real ad views') && dash.text.includes('1 video play') && dash.text.includes('Clicks') && dash.text.includes('Buttons pressed'), `Dashboard wrong: ${JSON.stringify(dash)}`);
  await hideChrome(); await shot('#ad-portal-dashboard', 'files/ads-dashboard-desktop.png');
  await hideChrome(); await shot('#advertising-builder .card-head', 'files/ads-ad-buttons-desktop.png');

  // Results dashboard: real numbers, page table, daily table, best page and CSV export.
  const resultsDash = await page.evaluate(() => {
    const r = document.getElementById('ad-results-dashboard');
    const pageRows = [...document.querySelectorAll('#ad-results-pages tbody tr')].map((tr) => ({ page: tr.dataset.resultPage || '', views: Number(tr.dataset.views || 0), clicks: Number(tr.dataset.clicks || 0), cta: Number(tr.dataset.ctaClicks || 0), off: tr.classList.contains('is-off') }));
    return {
      views: Number(r?.dataset.views || -1), clicks: Number(r?.dataset.clicks || -1), cta: Number(r?.dataset.ctaClicks || -1), videoPlays: Number(r?.dataset.videoPlays || -1), ctr: r?.dataset.ctr || '', buttonRate: r?.dataset.buttonRate || '', best: r?.dataset.bestPage || '', days: Number(r?.dataset.days || 0), selected: Number(r?.dataset.selectedPages || 0),
      tiles: r?.querySelectorAll('.ts-ad-result-tile').length || 0, pageRows, dailyRows: document.querySelectorAll('#ad-results-daily tbody tr').length, exportBtn: Boolean(document.getElementById('ad-export-results-btn')), funnel: document.querySelectorAll('.ts-ad-funnel-row').length, abLeader: document.getElementById('ad-results-ab-leader')?.textContent.replace(/\s+/g, ' ').trim() || '', text: r?.textContent.replace(/\s+/g, ' ').trim() || ''
    };
  });
  console.log('RESULTS_DASH', JSON.stringify({ ...resultsDash, text: resultsDash.text.slice(0, 180) }));
  assert.ok(resultsDash.views === 2 && resultsDash.clicks === 2 && resultsDash.cta === 1 && resultsDash.videoPlays === 1 && resultsDash.ctr === '100.0' && resultsDash.buttonRate === '50.0' && resultsDash.best === 'Tiger Striped Store' && resultsDash.days === 1 && resultsDash.selected === 5 && resultsDash.tiles === 4 && resultsDash.pageRows.length === 5 && resultsDash.pageRows.every((x) => x.off === false) && resultsDash.pageRows.find((x) => x.page === 'store')?.views === 2 && resultsDash.pageRows.find((x) => x.page === 'store')?.clicks === 2 && resultsDash.pageRows.find((x) => x.page === 'store')?.cta === 1 && resultsDash.dailyRows === 1 && resultsDash.exportBtn && resultsDash.funnel === 3 && resultsDash.abLeader.includes('Variant A leads') && resultsDash.text.includes('Ad results dashboard') && resultsDash.text.includes('Best page') && resultsDash.text.includes('Tiger Striped Store') && resultsDash.text.includes('Daily results') && resultsDash.text.includes('Customer path'), `Ad results dashboard wrong: ${JSON.stringify(resultsDash)}`);
  await hideChrome(); await shot('#ad-results-dashboard', 'files/ads-results-dashboard-desktop.png');
  await hideChrome(); await shot('#ad-approval-flow', 'files/ads-approval-flow-desktop.png');
  const [dlRes] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.locator('#ad-export-results-btn').click()]);
  const resultCsvName = dlRes.suggestedFilename();
  const resultCsv = fs.readFileSync(await dlRes.path(), 'utf8');
  assert.ok(/^tiger-striped-ad-results-\d{4}-\d{2}-\d{2}\.csv$/.test(resultCsvName) && resultCsv.includes('Tiger Striped Advertising results') && resultCsv.includes('Exact XP Roofing') && resultCsv.includes('Tiger Striped Store') && resultCsv.includes('Views,2') && resultCsv.includes('Clicks,2') && resultCsv.includes('Button presses,1') && resultCsv.includes('Video plays,1'), `Ad results CSV wrong: ${resultCsvName} / ${resultCsv.slice(0, 500)}`);

  const defaultPreview = await page.evaluate(() => ({ cards: document.querySelectorAll('#advertising-preview .ts-ad-card').length, platforms: [...document.querySelectorAll('#advertising-preview .ts-ad-card')].map((c) => c.dataset.adPlatform), tab: document.getElementById('advertising-preview')?.dataset.previewTab, videos: [...document.querySelectorAll('#advertising-preview .ts-ad-card')].map((c) => { const v = c.querySelector('video.ts-ad-video'); return { src: (v?.getAttribute('src') || '').slice(0, 22), poster: (v?.getAttribute('poster') || '').slice(0, 22), controls: v?.hasAttribute('controls') || false, page: c.dataset.adPage || '' }; }) }));
  assert.deepEqual(defaultPreview.platforms, ['facebook', 'instagram', 'tiktok', 'amazon'], `Combined preview should show four platforms: ${JSON.stringify(defaultPreview)}`);
  assert.ok(defaultPreview.videos.length === 4 && defaultPreview.videos.every((v) => v.src.startsWith('data:video/webm') && v.poster.startsWith('data:image/') && v.page === 'preview'), `Every platform preview should show the partner video: ${JSON.stringify(defaultPreview.videos)}`);
  for (const tab of ['facebook', 'instagram', 'tiktok', 'amazon']) {
    await page.locator(`[data-action="ad-preview-tab"][data-id="${tab}"]`).click();
    await page.waitForFunction((t) => document.getElementById('advertising-preview')?.dataset.previewTab === t && document.getElementById('advertising-preview')?.querySelectorAll('.ts-ad-card').length === 1, tab, { timeout: 40000 });
    const one = await page.evaluate(() => ({ n: document.querySelectorAll('#advertising-preview .ts-ad-card').length, plat: document.querySelector('#advertising-preview .ts-ad-card')?.dataset.adPlatform, single: Boolean(document.querySelector('#advertising-preview .ts-ad-platforms.is-single')) }));
    assert.ok(one.n === 1 && one.plat === tab && one.single, `Platform tab ${tab} should show one full preview: ${JSON.stringify(one)}`);
  }
  await page.locator('[data-action="ad-preview-tab"][data-id="combined"]').click();
  await page.waitForFunction(() => document.getElementById('advertising-preview')?.dataset.previewTab === 'combined' && document.querySelectorAll('#advertising-preview .ts-ad-card').length === 4, null, { timeout: 40000 });
  await hideChrome(); await shot('#advertising-preview', 'files/ads-platform-preview-desktop.png');

  for (const fmt of ['feed', 'story', 'short', 'search', 'banner', 'email']) {
    await page.locator(`[data-action="ad-placement-tab"][data-id="${fmt}"]`).click();
    await page.waitForFunction((f) => document.getElementById('advertising-placement-previews')?.dataset.placement === f, fmt, { timeout: 40000 });
    const placement = await page.evaluate(() => { const el = document.querySelector('[data-placement-preview]'); const v = el?.querySelector('video'); return { view: el?.dataset.placementPreview, text: el?.textContent.replace(/\s+/g, ' ').trim() || '', height: el ? Math.round(el.getBoundingClientRect().height) : 0, video: Boolean(v), src: (v?.getAttribute('src') || '').slice(0, 22), poster: (v?.getAttribute('poster') || '').slice(0, 22), auto: Boolean(v?.hasAttribute('autoplay')), controls: Boolean(v?.hasAttribute('controls')) }; });
    assert.ok(placement.view === fmt && placement.text.includes('Storm-ready roofs across Calgary') && placement.height > 60, `Placement preview ${fmt} wrong: ${JSON.stringify(placement)}`);
    if (fmt === 'search') assert.ok(!placement.video, `Search result should stay text-only: ${JSON.stringify(placement)}`);
    else assert.ok(placement.video && placement.src.startsWith('data:video/webm') && placement.poster.startsWith('data:image/') && (['story', 'short'].includes(fmt) ? placement.auto : placement.controls), `Placement ${fmt} should play the partner video: ${JSON.stringify(placement)}`);
  }
  await page.locator('[data-action="ad-placement-tab"][data-id="story"]').click();
  await page.waitForFunction(() => document.getElementById('advertising-placement-previews')?.dataset.placement === 'story', null, { timeout: 40000 });
  await hideChrome(); await shot('#advertising-placement-previews', 'files/ads-placement-story-desktop.png');

  // Billing and receipt download.
  await open('#/advertising');
  const billing = await page.evaluate(() => {
    const b = document.getElementById('ad-billing-panel');
    return { plan: b?.dataset.plan, gst: b?.dataset.gst, total: b?.dataset.total, payments: b?.dataset.payments, renewal: b?.dataset.renewal, rows: document.querySelectorAll('#ad-billing-payments tbody tr').length, text: b?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(billing.plan === '2500' && billing.gst === '125' && billing.total === '2625' && billing.payments === '1' && billing.rows === 1 && billing.text.includes('INV-ADPAY-TEST') && billing.text.includes('$2,500.00') && billing.text.includes('$125.00') && billing.text.includes('$2,625.00') && billing.text.includes('Renewal reminders'), `Billing panel wrong: ${JSON.stringify(billing)}`);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.locator('[data-action="advertising-receipt"]').click()]);
  const receiptName = dl.suggestedFilename();
  const receipt = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(receiptName === 'tiger-striped-ad-receipt-ADPAY-TEST.txt' && receipt.includes('Annual plan amount (365-day term): $2500.00') && receipt.includes('GST (5%): $125.00') && receipt.includes('Total paid: $2625.00') && receipt.includes('Renewal date:'), `Receipt download wrong: ${receiptName} / ${receipt}`);
  await hideChrome(); await shot('#ad-billing-panel', 'files/ads-billing-desktop.png');

  // Help and examples.
  const help = await page.evaluate(() => ({ tips: document.querySelectorAll('#ad-help-examples ul li').length, rows: document.querySelectorAll('#ad-size-guide tbody tr').length, samples: [...document.querySelectorAll('#ad-help-examples [data-sample-platform]')].map((el) => el.dataset.samplePlatform), sizes: [...document.querySelectorAll('#ad-size-guide tbody tr')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()) }));
  assert.ok(help.tips >= 5 && help.rows === 6 && help.samples.length === 4 && help.sizes.some((s) => s.includes('1200 × 628')) && help.sizes.some((s) => s.includes('1080 × 1920')) && help.sizes.some((s) => s.includes('600 × 200')), `Help and examples wrong: ${JSON.stringify(help)}`);
  await hideChrome(); await shot('#ad-help-examples', 'files/ads-help-desktop.png');

  /* ---------- 4. Revision history and restore ---------- */
  await goStep('creative');
  await page.fill('#ad-headline', 'Spring roof special across Calgary');
  await goStep('review');
  await page.locator('#ad-save-btn').click();
  await page.waitForFunction((key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.headline === 'Spring roof special across Calgary' && x.status === 'in review' && x.active === false && x.version > 3; }, KEY, { timeout: 40000 });
  a = await ad();
  assert.ok(a.status === 'in review' && a.active === false, `Editing an approved ad must send it back for approval: ${JSON.stringify({ s: a.status, a: a.active, v: a.version })}`);
  await page.waitForSelector('#ad-approval-flow[data-flow-status="in review"]', { timeout: 40000 });
  // Office approves the edited version.
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 60000 });
  await clickUntil('[data-action="advertising-review-approve"]', (key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.headline === 'Spring roof special across Calgary' && x.status === 'approved' && x.active === true; }, KEY);
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ts-ad-version-table [data-action="advertising-ad-restore"]', { timeout: 60000 });
  const versions = await page.evaluate(() => ({ rows: document.querySelectorAll('#ts-ad-version-table tbody tr').length, restoreBtns: [...document.querySelectorAll('#ts-ad-version-table [data-action="advertising-ad-restore"]')].map((b) => b.dataset.version) }));
  assert.ok(versions.rows >= 2 && versions.restoreBtns.includes('1'), `Version table should offer restore: ${JSON.stringify(versions)}`);
  await page.locator('#ts-ad-version-table [data-action="advertising-ad-restore"][data-version="1"]').click();
  await page.waitForFunction((key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.headline === 'Storm-ready roofs across Calgary' && x.status === 'in review' && x.active === false && x.version > 4; }, KEY, { timeout: 40000 });
  const restoredReview = await ad();
  assert.ok(restoredReview.status === 'in review' && restoredReview.active === false && restoredReview.approvedAt === '' && restoredReview.submittedAt, `Restored version must wait for office approval: ${JSON.stringify({ s: restoredReview.status, a: restoredReview.active, ap: restoredReview.approvedAt })}`);
  const restored = await page.evaluate((key) => { const s = JSON.parse(localStorage.getItem(key) || '{}'); return { action: (s.audit || []).some((x) => x.action === 'Advertising version restored for approval'), history: (s.tigerStore?.ads || [])[0]?.history?.length || 0 }; }, KEY);
  assert.ok(restored.action && restored.history >= 4, `Restore should be audited and keep history: ${JSON.stringify(restored)}`);
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 60000 });
  await clickUntil('[data-action="advertising-review-approve"]', (key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.headline === 'Storm-ready roofs across Calgary' && x.status === 'approved' && x.active === true; }, KEY);
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="live"]', { timeout: 60000 });
  a = await ad();
  assert.ok(a.headline === 'Storm-ready roofs across Calgary' && a.goal.objective === 'Bookings' && a.font === 'Georgia' && a.status === 'approved' && a.active === true, `Restored fields wrong: ${JSON.stringify({ h: a.headline, g: a.goal, f: a.font, s: a.status, a: a.active })}`);

  /* ---------- 5. Ads security checks: escaping, media validation, role checks ---------- */
  const preSecurityMetrics = JSON.stringify((await ad()).metrics || {});
  await goStep('creative');
  await page.fill('#ad-headline', '<img src=x onerror="window.__adXss=1">');
  await page.fill('#ad-text', '<script>window.__adXss=2</script>Roofing with a licence.');
  await page.evaluate(() => {
    document.getElementById('ad-picture-b-data').value = 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+';
    document.getElementById('ad-picture-b-name').value = 'evil.svg';
    document.getElementById('ad-video-b-data').value = 'data:video/svg+xml;base64,PHN2Zz4=';
    document.getElementById('ad-video-b-name').value = 'evil.svg';
    document.getElementById('ad-audio-data').value = 'data:text/html;base64,PHNjcmlwdD4=';
  });
  await goStep('review');
  await page.locator('#ad-save-draft-btn').click();
  await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.status === 'draft', KEY, { timeout: 40000 });
  let secAd = await ad();
  assert.ok(secAd.headline.includes('<img') && secAd.abTest.imageB === '' && secAd.abTest.videoB === '' && secAd.audio === '' && secAd.image.startsWith('data:image/') && secAd.video.startsWith('data:video/webm') && secAd.active === false, `Unsafe media must be dropped while safe media stays: ${JSON.stringify({ h: secAd.headline, ib: secAd.abTest?.imageB, vb: secAd.abTest?.videoB, a: secAd.audio, img: Boolean(secAd.image), vid: Boolean(secAd.video), active: secAd.active })}`);
  await open('#/tiger-store');
  assert.ok(await page.evaluate(() => !document.querySelector('#tiger-store-marketing .ts-ad-card')), 'A draft with unsafe media must not show in the store.');
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="draft"]', { timeout: 60000 });
  await page.waitForTimeout(1300);
  const xss = await page.evaluate(() => ({ xss: window.__adXss || 0, injected: document.querySelectorAll('#advertising-preview img[src="x"], #advertising-preview script').length, headline: document.querySelector('#advertising-preview .ts-ad-card h3')?.textContent || '', previews: document.querySelectorAll('#advertising-preview .ts-ad-card').length }));
  assert.ok(!xss.xss && xss.injected === 0 && xss.headline.includes('<img') && xss.previews === 4, `Ad text must render as text, not HTML: ${JSON.stringify(xss)}`);
  assert.ok(JSON.stringify((await ad()).metrics || {}) === preSecurityMetrics, 'Preview cards must not change real tracking counts.');
  const secPanel = await page.evaluate(() => {
    const p = document.getElementById('ad-security-checks');
    const rows = [...(p?.querySelectorAll('[data-security-check]') || [])].map((r) => ({ key: r.dataset.securityCheck, ok: r.dataset.ok === '1', text: r.textContent.replace(/\s+/g, ' ').trim() || '' }));
    return { passed: Number(p?.dataset.passed || 0), total: Number(p?.dataset.total || 0), secure: p?.dataset.secure || '', rows, text: p?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(secPanel.total === 7 && secPanel.passed === 6 && secPanel.secure === '0' && secPanel.rows.length === 7 && secPanel.rows.find((r) => r.key === 'copy')?.ok === false && secPanel.rows.find((r) => r.key === 'media')?.ok === true && secPanel.rows.find((r) => r.key === 'inputs')?.ok === true && secPanel.rows.find((r) => r.key === 'link')?.ok === true && secPanel.rows.find((r) => r.key === 'tracking')?.ok === true && secPanel.rows.find((r) => r.key === 'term')?.ok === true && secPanel.text.includes('Ad security checks') && secPanel.text.includes('Remove HTML tags'), `Security panel should flag unsafe copy only: ${JSON.stringify(secPanel)}`);
  await hideChrome(); await shot('#ad-security-checks', 'files/ads-security-checks-desktop.png');
  // Unsafe copy must block submitting for approval.
  await goStep('review');
  await page.locator('#ad-submit-review-btn').click();
  await page.waitForFunction(() => (document.getElementById('toasts')?.textContent || '').includes('Remove code from the ad'), null, { timeout: 40000 });
  let blockedSubmit = await ad();
  assert.ok(blockedSubmit.status === 'draft' && blockedSubmit.active === false, `Unsafe copy must not be submitted for review: ${JSON.stringify({ s: blockedSubmit.status, a: blockedSubmit.active })}`);
  await goStep('creative');
  await page.fill('#ad-headline', 'Storm-ready roofs across Calgary');
  await page.fill('#ad-text', 'Exact XP Roofing fixes storm damage fast. Licence #AB-4412. Free roof look and honest local pricing.');
  await goStep('review');
  await page.locator('#ad-submit-review-btn').click();
  await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0]?.status === 'in review', KEY, { timeout: 40000 });
  const partnerOffice = await page.evaluate(() => ({ approvals: Boolean(document.getElementById('ad-approvals')), adminAds: Boolean(document.getElementById('advertising-live-ads')), exportAudit: Boolean(document.getElementById('ad-export-audit')) }));
  assert.ok(!partnerOffice.approvals && !partnerOffice.adminAds && !partnerOffice.exportAudit, `Partners must not see office ad controls: ${JSON.stringify(partnerOffice)}`);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    const id = (s.tigerStore?.ads || [])[0]?.id || '';
    const b = document.createElement('button');
    b.id = 'sec-self-approve';
    b.dataset.action = 'advertising-review-approve';
    b.dataset.id = id;
    b.textContent = 'Self approve';
    /* Keep the fake button outside the redrawn view: a late render must not
       detach it while Playwright is about to press it. */
    document.body.appendChild(b);
  });
  await page.locator('#sec-self-approve').click();
  await page.waitForTimeout(500);
  let still = await ad();
  assert.ok(still.status === 'in review' && still.active === false, `Partner self-approval must be refused: ${JSON.stringify({ s: still.status, a: still.active })}`);
  await page.locator('#ad-save-btn').click();
  await page.waitForTimeout(500);
  still = await ad();
  assert.ok(still.status === 'in review' && still.active === false, `Publishing while in review must be blocked: ${JSON.stringify({ s: still.status, a: still.active })}`);
  // Admin approves through the real office controls, then partner restores the safe version.
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 60000 });
  await clickUntil('[data-action="advertising-review-approve"]', (key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.status === 'approved' && x.active === true; }, KEY);
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ts-ad-version-table [data-action="advertising-ad-restore"]', { timeout: 60000 });
  await page.locator('#ts-ad-version-table [data-action="advertising-ad-restore"][data-version="1"]').click();
  await page.waitForFunction((key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.headline === 'Storm-ready roofs across Calgary' && x.status === 'in review' && x.active === false; }, KEY, { timeout: 40000 });
  const restoredSec = await ad();
  assert.ok(restoredSec.status === 'in review' && restoredSec.active === false && restoredSec.approvedAt === '' && restoredSec.approvedBy === '' && restoredSec.image.startsWith('data:image/') && restoredSec.video.startsWith('data:video/webm') && restoredSec.audio === '', `Safe version should be restored to review with safe media: ${JSON.stringify({ s: restoredSec.status, a: restoredSec.active, img: Boolean(restoredSec.image), vid: Boolean(restoredSec.video), audio: restoredSec.audio, approvedBy: restoredSec.approvedBy })}`);
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 60000 });
  const secApproval = await page.evaluate(() => ({ rows: document.querySelectorAll('#ad-approvals .ts-ad-approval-row').length, sec: document.querySelector('#ad-approvals .ts-ad-approval-row')?.dataset.approvalSecurity || '', comp: document.querySelector('#ad-approvals .ts-ad-approval-row')?.dataset.approvalCompliance || '', text: document.getElementById('ad-approvals')?.textContent.replace(/\s+/g, ' ').trim() || '', disabled: Boolean(document.querySelector('[data-action="advertising-review-approve"]')?.disabled) }));
  assert.ok(secApproval.rows === 1 && secApproval.sec === '7/7' && Number(secApproval.comp) >= 80 && secApproval.text.includes('Security 7/7') && !secApproval.disabled, `Approval queue should show security and compliance: ${JSON.stringify(secApproval)}`);
  await clickUntil('[data-action="advertising-review-approve"]', (key) => { const x = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || [])[0] || {}; return x.status === 'approved' && x.active === true; }, KEY);
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="live"]', { timeout: 60000 });
  const safeAd = await ad();
  assert.ok(safeAd.status === 'approved' && safeAd.active === true && safeAd.image.startsWith('data:image/') && safeAd.video.startsWith('data:video/webm') && safeAd.audio === '' && safeAd.approvedBy !== 'partner@tigermail.ca', `Safe ad should be restored live after office approval: ${JSON.stringify({ s: safeAd.status, a: safeAd.active, img: Boolean(safeAd.image), vid: Boolean(safeAd.video), approvedBy: safeAd.approvedBy })}`);
  console.log('SECURITY_OK', JSON.stringify({ xss: xss.xss, mediaDropped: true, selfApprove: false, publishInReview: false, securityPanel: secPanel.passed + '/' + secPanel.total, unsafeSubmitBlocked: true, approveQueueSecurity: secApproval.sec, restoreNeedsApproval: true }));

  /* ---------- 5. Renewal reminders at 30, 14 and 3 days ---------- */
  for (const [days, stage] of [[25, '30-day'], [10, '14-day'], [2, '3-day']]) {
    await page.evaluate(({ key, days }) => {
      const s = JSON.parse(localStorage.getItem(key) || '{}');
      const c = (s.roofing.contractors || []).find((x) => x.id === 'C-XP');
      const iso = new Date(Date.now() + days * 864e5).toISOString();
      if (c) { c.adTier.expiresAt = iso; }
      const adRow = (s.tigerStore.ads || [])[0]; if (adRow) adRow.expiresAt = iso;
      localStorage.setItem(key, JSON.stringify(s));
    }, { key: KEY, days });
    await open('#/advertising');
    await page.waitForSelector('#ad-renewal-warning', { timeout: 60000 });
    const warn = await page.evaluate(() => ({ stage: document.getElementById('ad-renewal-warning')?.dataset.stage, days: document.getElementById('ad-renewal-warning')?.dataset.daysLeft, text: document.getElementById('ad-renewal-warning')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
    assert.ok(warn.stage === stage && Number(warn.days) === days && warn.text.toLowerCase().includes('renewal reminder'), `Renewal reminder ${days} days wrong: ${JSON.stringify(warn)}`);
  }
  await hideChrome(); await shot('#ad-renewal-warning', 'files/ads-renewal-warning-desktop.png');

  /* ---------- 7. Phone layout of the portal ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard', { timeout: 60000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForTimeout(500);
  const phone = await page.evaluate(() => {
    const next = document.getElementById('ad-next-btn')?.getBoundingClientRect();
    const dash = document.getElementById('ad-portal-dashboard');
    const tabs = document.querySelector('.ts-ad-step-tabs');
    const bar = document.getElementById('ad-phone-actions');
    const br = bar?.getBoundingClientRect();
    const mobileTabs = document.querySelector('.mobile-tabs')?.getBoundingClientRect();
    const btns = [...(bar?.querySelectorAll('button') || [])].map((b) => ({ id: b.id, text: b.textContent.replace(/\s+/g, ' ').trim(), h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width) }));
    return { over: Math.round(document.documentElement.scrollWidth - innerWidth), tabs: document.querySelectorAll('.ts-ad-step-tab').length, nextH: next ? Math.round(next.height) : 0, dashTiles: dash?.querySelectorAll('.ts-ad-dash-tile').length || 0, dashCols: dash ? getComputedStyle(dash.querySelector('.ts-ad-dash-grid')).gridTemplateColumns.split(' ').length : 0, tabsScroll: tabs ? tabs.scrollWidth > tabs.clientWidth : false, bar: Boolean(bar), barRole: bar?.dataset.role || '', barDisplay: bar ? getComputedStyle(bar).display : 'none', barOver: bar ? Math.round(bar.scrollWidth - bar.clientWidth) : 0, btns, barAboveTabs: br && mobileTabs ? Math.round(br.bottom) <= Math.round(mobileTabs.top) + 1 : false, barVisible: br ? br.height >= 44 && br.top < innerHeight && br.bottom > 0 : false };
  });
  console.log('PHONE_PORTAL', JSON.stringify(phone));
  assert.ok(phone.over <= 1 && phone.tabs === 5 && phone.nextH >= 44 && phone.dashTiles === 6 && phone.dashCols === 2, `Phone portal layout wrong: ${JSON.stringify(phone)}`);
  assert.ok(phone.bar && phone.barRole === 'partner' && phone.barDisplay !== 'none' && phone.barOver <= 1 && phone.barVisible && phone.barAboveTabs && phone.btns.length === 4 && phone.btns.every((b) => b.h >= 44 && b.w >= 44) && phone.btns.some((b) => b.text === 'Results') && phone.btns.some((b) => b.text === 'Build ad') && phone.btns.some((b) => b.text === 'Approval') && phone.btns.some((b) => b.text === 'Pause ad'), `Phone ad buttons wrong: ${JSON.stringify(phone)}`);
  // Phone buttons jump to the right panel and stay usable.
  await page.addStyleTag({ content: '.install-banner{display:none!important}' }).catch(() => {});
  await page.waitForTimeout(150);
  const phoneJump = async (buttonId, targetId) => {
    let rect = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await page.evaluate((id) => document.getElementById(id)?.click(), buttonId);
      for (let i = 0; i < 10; i += 1) {
        await page.waitForTimeout(150);
        rect = await page.evaluate((id) => {
          const el = document.getElementById(id);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { exists: true, top: Math.round(r.top), h: Math.round(r.height) };
        }, targetId);
        if (rect && rect.top < 700 && rect.top > -40) return rect;
      }
    }
    return rect || { exists: false, top: 9999, h: 0 };
  };
  const jumpApproval = await phoneJump('ad-phone-approval', 'ad-approval-flow');
  assert.ok(jumpApproval.exists && jumpApproval.h > 100 && jumpApproval.top < 744 && jumpApproval.top > -40, `Phone Approval button should jump to the approval flow: ${JSON.stringify(jumpApproval)}`);
  const jumpResults = await phoneJump('ad-phone-results', 'ad-results-dashboard');
  assert.ok(jumpResults.exists && jumpResults.h > 100 && jumpResults.top < 744 && jumpResults.top > -40, `Phone Results button should jump to the results dashboard: ${JSON.stringify(jumpResults)}`);
  const barAtTop = await page.evaluate(() => ({ over: Math.round(document.documentElement.scrollWidth - innerWidth), barOver: Math.round(document.getElementById('ad-phone-actions')?.scrollWidth - document.getElementById('ad-phone-actions')?.clientWidth) }));
  assert.ok(barAtTop.over <= 1 && barAtTop.barOver <= 1, `Phone bar must not cause sideways scrolling: ${JSON.stringify(barAtTop)}`);
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  await hideChrome();
  await page.screenshot({ path: 'files/ads-portal-phone-top.png' });
  await page.screenshot({ path: 'files/ads-phone-buttons-phone.png' });
  await shot('#ad-portal-dashboard', 'files/ads-dashboard-phone.png');
  await hideChrome(); await shot('#ad-results-dashboard', 'files/ads-results-dashboard-phone.png');
  await hideChrome(); await shot('#ad-approval-flow', 'files/ads-approval-flow-phone.png');
  await hideChrome(); await shot('#ad-security-checks', 'files/ads-security-checks-phone.png');
  await shot('#advertising-builder', 'files/ads-builder-phone.png');
  await goStep('creative');
  await page.waitForTimeout(300);
  const phoneCreative = await page.evaluate(() => ({ over: Math.round(document.documentElement.scrollWidth - innerWidth), uploads: document.querySelectorAll('#advertising-builder .ts-ad-upload').length, fileVisible: Boolean(document.getElementById('ad-picture')?.getBoundingClientRect().height >= 30) }));
  assert.ok(phoneCreative.over <= 1 && phoneCreative.uploads >= 5 && phoneCreative.fileVisible, `Phone creative step wrong: ${JSON.stringify(phoneCreative)}`);
  await shot('#advertising-builder', 'files/ads-builder-creative-phone.png');
  await page.locator('[data-action="ad-preview-tab"][data-id="facebook"]').scrollIntoViewIfNeeded();
  await page.locator('[data-action="ad-preview-tab"][data-id="facebook"]').click();
  await page.waitForFunction(() => document.getElementById('advertising-preview')?.dataset.previewTab === 'facebook', null, { timeout: 40000 });
  const phonePreview = await page.evaluate(() => ({ over: Math.round(document.documentElement.scrollWidth - innerWidth), cards: document.querySelectorAll('#advertising-preview .ts-ad-card').length, placementOver: Math.round(document.getElementById('advertising-placement-previews')?.scrollWidth - document.getElementById('advertising-placement-previews')?.clientWidth), videos: document.querySelectorAll('#advertising-preview video.ts-ad-video').length }));
  assert.ok(phonePreview.over <= 1 && phonePreview.cards === 1 && phonePreview.placementOver <= 1 && phonePreview.videos >= 1, `Phone preview wrong: ${JSON.stringify(phonePreview)}`);
  await hideChrome(); await shot('#advertising-preview', 'files/ads-preview-phone.png');
  await page.locator('[data-action="ad-placement-tab"][data-id="story"]').scrollIntoViewIfNeeded();
  await page.locator('[data-action="ad-placement-tab"][data-id="story"]').click();
  await page.waitForFunction(() => document.getElementById('advertising-placement-previews')?.dataset.placement === 'story', null, { timeout: 40000 });
  await page.waitForTimeout(250);
  const phoneStory = await page.evaluate(() => {
    const el = document.querySelector('[data-placement-preview]');
    const v = el?.querySelector('video');
    const vr = v?.getBoundingClientRect();
    const er = el?.getBoundingClientRect();
    return { over: Math.round(document.documentElement.scrollWidth - innerWidth), video: Boolean(v), vw: vr ? Math.round(vr.width) : 0, ew: er ? Math.round(er.width) : 0, src: (v?.getAttribute('src') || '').slice(0, 22) };
  });
  assert.ok(phoneStory.over <= 1 && phoneStory.video && phoneStory.src.startsWith('data:video/webm') && phoneStory.vw <= phoneStory.ew + 1 && phoneStory.vw > 200, `Phone story video layout wrong: ${JSON.stringify(phoneStory)}`);
  await hideChrome(); await shot('#advertising-placement-previews', 'files/ads-placement-story-phone.png');
  await open('#/tiger-store');
  await page.waitForSelector('#tiger-store-marketing .ts-ad-card', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#tiger-store-marketing .ts-ad-card')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  const phoneStore = await page.evaluate(() => {
    const card = document.querySelector('#tiger-store-marketing .ts-ad-card');
    const v = card?.querySelector('video.ts-ad-video');
    const vr = v?.getBoundingClientRect();
    return { over: Math.round(document.documentElement.scrollWidth - innerWidth), cards: document.querySelectorAll('#tiger-store-marketing .ts-ad-card').length, video: Boolean(v), vw: vr ? Math.round(vr.width) : 0, vh: vr ? Math.round(vr.height) : 0, controls: Boolean(v?.hasAttribute('controls')), playsinline: Boolean(v?.hasAttribute('playsinline')) };
  });
  assert.ok(phoneStore.over <= 1 && phoneStore.cards === 1 && phoneStore.video && phoneStore.controls && phoneStore.playsinline && phoneStore.vw > 200 && phoneStore.vw <= 390 && phoneStore.vh > 60, `Phone store video ad layout wrong: ${JSON.stringify(phoneStore)}`);
  await hideChrome(); await shot('#tiger-store-marketing', 'files/ads-store-video-phone.png');
  await page.setViewportSize({ width: 1440, height: 980 });
  // Let the phone store view's tracking request settle before switching role in local storage.
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(400);

  /* ---------- 8. Admin advertising view still healthy ---------- */
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#advertising-governance', { timeout: 60000 });
  const admin = await page.evaluate(() => ({ approvals: document.getElementById('ad-approvals')?.dataset.count, export: Boolean(document.getElementById('ad-export-audit')), live: document.querySelectorAll('#advertising-live-ads .ts-ad-card').length, rows: document.querySelectorAll('#ts-ad-campaigns-table tbody tr').length, status: document.querySelector('#ts-ad-campaigns-table tbody tr')?.dataset.adStatus || '', office: Boolean(document.getElementById('ad-office-results')), officeCampaigns: document.getElementById('ad-office-results')?.dataset.campaigns || '', officePages: document.querySelectorAll('#ad-office-results-pages tbody tr').length, officeRows: document.querySelectorAll('#ad-office-results-campaigns tbody tr').length }));
  assert.ok(admin.approvals === '0' && admin.export && admin.live === 1 && admin.rows === 1 && admin.status === 'Live' && admin.office && admin.officeCampaigns === '1' && admin.officePages === 5 && admin.officeRows === 1, `Admin advertising view wrong: ${JSON.stringify(admin)}`);
  const adminSecurity = await page.evaluate(() => { const p = document.getElementById('ad-security-checks'); return { passed: p?.dataset.passed || '', total: p?.dataset.total || '', secure: p?.dataset.secure || '', rows: p?.querySelectorAll('[data-security-check]').length || 0, hiddenPhoneBar: getComputedStyle(document.getElementById('ad-phone-actions')).display }; });
  assert.ok(adminSecurity.total === '7' && adminSecurity.secure === '1' && adminSecurity.rows === 7 && adminSecurity.hiddenPhoneBar === 'none', `Admin security panel or desktop phone bar wrong: ${JSON.stringify(adminSecurity)}`);
  await shot('#ad-office-results', 'files/ads-office-results-desktop.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const adminPhone = await page.evaluate(() => {
    const bar = document.getElementById('ad-phone-actions');
    const br = bar?.getBoundingClientRect();
    const mobileTabs = document.querySelector('.mobile-tabs')?.getBoundingClientRect();
    const btns = [...(bar?.querySelectorAll('button') || [])];
    return { role: bar?.dataset.role || '', over: Math.round(document.documentElement.scrollWidth - innerWidth), btns: btns.map((b) => ({ id: b.id, h: Math.round(b.getBoundingClientRect().height), text: b.textContent.replace(/\s+/g, ' ').trim() })), visible: br ? br.height >= 44 && br.top < innerHeight : false, aboveTabs: br && mobileTabs ? Math.round(br.bottom) <= Math.round(mobileTabs.top) + 1 : false };
  });
  assert.ok(adminPhone.role === 'office' && adminPhone.over <= 1 && adminPhone.visible && adminPhone.aboveTabs && adminPhone.btns.length === 3 && adminPhone.btns.every((b) => b.h >= 44) && adminPhone.btns.some((b) => b.id === 'ad-phone-approvals') && adminPhone.btns.some((b) => b.id === 'ad-phone-security'), `Admin phone ad buttons wrong: ${JSON.stringify(adminPhone)}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await hideChrome(); await page.screenshot({ path: 'files/ads-admin-phone-buttons.png' });
  await hideChrome(); await shot('#ad-office-results', 'files/ads-office-results-phone.png');
  await page.setViewportSize({ width: 1440, height: 980 });
  console.log('ADMIN_OK', JSON.stringify(admin));

  /* ---------- 9. Customer business advertising: pay $2,500/month, build, approve, go live ---------- */
  await setCustomer();
  await open('#/customer');
  await page.waitForSelector('#customer-advertise-link', { timeout: 60000 });
  const custLink = await page.evaluate(() => ({ href: document.getElementById('customer-advertise-link')?.getAttribute('href') || '', text: document.getElementById('customer-advertise-link')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(custLink.href === '#/advertising' && custLink.text.includes('Advertise your business'), `Customer portal should link to business advertising: ${JSON.stringify(custLink)}`);
  await open('#/advertising');
  await page.waitForSelector('#advertising-tier', { timeout: 60000 });
  const custStart = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return { hash: location.hash, nav: [...document.querySelectorAll('.sidebar a')].some((a) => a.getAttribute('href') === '#/advertising'), active: document.getElementById('advertising-tier')?.dataset.tierActive || '', price: document.getElementById('advertising-tier')?.dataset.tierPrice || '', choose: Boolean(document.getElementById('ad-choose-tier-btn')), builder: Boolean(document.getElementById('advertising-builder')), text: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '', funds: Number(s.store?.funds || 0) };
  }, KEY);
  assert.ok(custStart.hash === '#/advertising' && custStart.nav && custStart.active === '0' && custStart.price === '2500' && custStart.choose && !custStart.builder && custStart.text.includes('Business advertising') && custStart.text.includes('$2,500') && custStart.text.includes('5 pages') && custStart.text.includes('365 days'), `Customer should see the business advertising tier offer: ${JSON.stringify(custStart)}`);
  await page.waitForFunction(() => document.getElementById('ad-stripe-tier-check')?.dataset.stripeReady === '0', null, { timeout: 30000 });
  const tierStripeOffer = await page.evaluate(() => ({ ready: document.getElementById('ad-stripe-tier-check')?.dataset.stripeReady || '', text: document.getElementById('ad-stripe-tier-check')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(tierStripeOffer.ready === '0' && tierStripeOffer.text.includes('Stripe check') && tierStripeOffer.text.includes('not connected'), `Tier offer should show the Stripe check state: ${JSON.stringify(tierStripeOffer)}`);
  await page.locator('#ad-choose-tier-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 40000 });
  const custModal = await page.evaluate(() => ({ business: document.getElementById('ad-business-name')?.value || '', method: document.getElementById('ad-pay-method')?.value || '', text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '', submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(custModal.business === 'Dana Business' && custModal.method === 'card' && custModal.text.includes('$2,500') && custModal.text.includes('$2,625') && custModal.text.includes('365 days') && custModal.text.includes('Stripe check') && custModal.submit.includes('$2,625'), `Customer pay modal should ask for the business name and show the $2,500 tier: ${JSON.stringify(custModal)}`);
  await page.fill('#ad-business-name', 'Prairie Home Services');
  // Card payment is blocked when Stripe is not connected: no tier turns on.
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => (document.getElementById('toasts')?.textContent || '').includes('Stripe is not connected'), null, { timeout: 40000 });
  const stripeBlocked = await page.evaluate(() => ({ modal: Boolean(document.querySelector('#modal-root .modal')), active: document.getElementById('advertising-tier')?.dataset.tierActive || '', toast: document.getElementById('toasts')?.textContent.replace(/\s+/g, ' ').trim() || '', note: document.getElementById('ad-pay-stripe-check')?.textContent.replace(/\s+/g, ' ').trim() || '', ready: document.getElementById('ad-pay-stripe-check')?.dataset.stripeReady || '' }));
  assert.ok(stripeBlocked.modal && stripeBlocked.active === '0' && stripeBlocked.toast.includes('Stripe is not connected') && stripeBlocked.ready === '0' && stripeBlocked.note.includes('Stripe check'), `Card payment must be blocked when Stripe is not connected: ${JSON.stringify(stripeBlocked)}`);
  await page.selectOption('#ad-pay-method', 'etransfer');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 40000 });
  await page.waitForSelector('#advertising-builder', { timeout: 60000 });
  await page.waitForFunction(() => document.getElementById('advertising-tier')?.dataset.tierActive === '1', null, { timeout: 40000 });
  await page.waitForTimeout(500);
  const custRec = await custRecord();
  const custPaid = await page.evaluate(({ rec }) => {
    const c = rec.customer || {};
    return { adTier: c.adTier || null, kind: c.advertiserKind || '', businessName: c.businessName || '', mainPartner: c.mainPartner || null, payments: rec.payments || [], funds: Number(rec.store?.funds || 0), tierText: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '', builder: Boolean(document.getElementById('advertising-builder')) };
  }, { rec: custRec });
  assert.ok(custPaid.adTier && custPaid.adTier.active === true && custPaid.adTier.monthly === 2500 && custPaid.adTier.gst === 125 && custPaid.adTier.total === 2625 && custPaid.adTier.periodDays === 365 && custPaid.adTier.method === 'etransfer' && custPaid.kind === 'customer' && custPaid.businessName === 'Prairie Home Services' && !custPaid.mainPartner && custPaid.funds === custStart.funds + 2625 && custPaid.builder && custPaid.tierText.includes('Tier active') && custPaid.tierText.includes('Prairie Home Services') && custPaid.tierText.includes('Business advertising'), `Customer advertising payment wrong: ${JSON.stringify({ tier: custPaid.adTier, kind: custPaid.kind, businessName: custPaid.businessName, mainPartner: custPaid.mainPartner, funds: custPaid.funds, before: custStart.funds, builder: custPaid.builder, tierText: custPaid.tierText })}`);
  const custPay = custPaid.payments[custPaid.payments.length - 1] || {};
  assert.ok(custPay.contractorId === 'CUST-9101' && custPay.business === 'Prairie Home Services' && custPay.amount === 2625 && custPay.monthly === 2500 && custPay.gst === 125 && custPay.method === 'etransfer', `Customer advertising payment record wrong: ${JSON.stringify(custPay)}`);
  await hideChrome(); await shot('#advertising-tier', 'files/ads-customer-tier-paid-desktop.png');
  // Build the customer's ad and send it for office approval.
  await goStep('creative');
  await page.fill('#ad-headline', 'Prairie roofs done right');
  await page.fill('#ad-text', 'Prairie Home Services fixes roofs across Calgary. Free look, honest price.');
  await page.fill('#ad-cta', 'Book a roof look');
  await goStep('review');
  await page.locator('#ad-save-btn').click();
  await page.waitForFunction((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return ad.status === 'in review' && ad.active === false;
  }, KEY, { timeout: 40000 });
  const custAd = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ad = (s.tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return { id: ad.id || '', business: ad.business || '', kind: ad.advertiserKind || '', email: ad.advertiserEmail || '', status: ad.status || '', active: ad.active, headline: ad.headline || '' };
  }, KEY);
  assert.ok(custAd.id.startsWith('AD-') && custAd.business === 'Prairie Home Services' && custAd.kind === 'customer' && custAd.email === 'dana@tigermail.ca' && custAd.status === 'in review' && custAd.active === false && custAd.headline === 'Prairie roofs done right', `Customer ad should wait for office approval: ${JSON.stringify(custAd)}`);
  // A customer cannot approve their own ad.
  await page.evaluate((id) => {
    const b = document.createElement('button');
    b.id = 'cust-self-approve';
    b.dataset.action = 'advertising-review-approve';
    b.dataset.id = id;
    b.textContent = 'Self approve';
    /* Keep the fake button outside the redrawn view: a late render must not
       detach it while Playwright is about to press it. */
    document.body.appendChild(b);
  }, custAd.id);
  await page.locator('#cust-self-approve').click();
  await page.waitForTimeout(400);
  const custStill = await page.evaluate((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return { status: ad.status, active: ad.active };
  }, KEY);
  assert.ok(custStill.status === 'in review' && custStill.active === false, `Customer self-approval must be refused: ${JSON.stringify(custStill)}`);
  // Office approves the customer's ad.
  await setAdmin();
  await open('#/advertising');
  await page.waitForSelector('#ad-approvals[data-count="1"]', { timeout: 60000 });
  const custApproval = await page.evaluate(() => ({ text: document.getElementById('ad-approvals')?.textContent.replace(/\s+/g, ' ').trim() || '', sec: document.querySelector('#ad-approvals .ts-ad-approval-row')?.dataset.approvalSecurity || '' }));
  assert.ok(custApproval.text.includes('Prairie Home Services') && custApproval.sec === '7/7', `Office queue should show the customer ad with 7/7 security: ${JSON.stringify(custApproval)}`);
  await clickUntil('[data-action="advertising-review-approve"]', (key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return ad.status === 'approved' && ad.active === true;
  }, KEY);
  const custApproved = await page.evaluate((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return { approvedBy: ad.approvedBy || '', approvedAt: ad.approvedAt || '' };
  }, KEY);
  assert.ok(custApproved.approvedBy === OWNER && custApproved.approvedAt, `Customer ad should be approved by the office: ${JSON.stringify(custApproved)}`);
  // Customer sees the live dashboard, results, security checks and store card.
  await page.waitForTimeout(500);
  await setCustomer();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard[data-status="live"]', { timeout: 60000 });
  const custLive = await page.evaluate(() => ({ flow: document.getElementById('ad-approval-flow')?.dataset.flowStatus || '', results: Boolean(document.getElementById('ad-results-dashboard')), sec: document.getElementById('ad-security-checks')?.dataset.secure || '', secPassed: document.getElementById('ad-security-checks')?.dataset.passed || '', approvals: Boolean(document.getElementById('ad-approvals')), adminAds: Boolean(document.getElementById('advertising-live-ads')), exportAudit: Boolean(document.getElementById('ad-export-audit')), tierText: document.getElementById('advertising-tier')?.textContent.replace(/\s+/g, ' ').trim() || '', text: document.getElementById('ad-portal-dashboard')?.textContent.replace(/\s+/g, ' ').trim() || '' }));
  assert.ok(custLive.flow === 'approved' && custLive.results && custLive.sec === '1' && custLive.secPassed === '7' && !custLive.approvals && !custLive.adminAds && !custLive.exportAudit && custLive.tierText.includes('Prairie Home Services') && custLive.text.includes('Live'), `Customer live dashboard wrong: ${JSON.stringify(custLive)}`);
  await hideChrome(); await shot('#ad-portal-dashboard', 'files/ads-customer-dashboard-desktop.png');
  // Pause and resume as the customer.
  await page.locator('#ad-toggle-btn').click();
  await page.waitForFunction((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return ad.active === false;
  }, KEY, { timeout: 40000 });
  await page.locator('#ad-toggle-btn').click();
  await page.waitForFunction((key) => {
    const ad = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((a) => a && a.contractorId === 'CUST-9101') || {};
    return ad.active === true;
  }, KEY, { timeout: 40000 });
  // Customer receipt download.
  const [dlCust] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.locator('[data-action="advertising-receipt"]').click()]);
  const custReceiptName = dlCust.suggestedFilename();
  const custReceipt = fs.readFileSync(await dlCust.path(), 'utf8');
  assert.ok(custReceiptName.startsWith('tiger-striped-ad-receipt-') && custReceipt.includes('Prairie Home Services') && custReceipt.includes('Total paid: $2625.00') && custReceipt.includes('ETRANSFER'), `Customer receipt wrong: ${custReceiptName} / ${custReceipt.slice(0, 300)}`);
  // The customer's ad shows in the store with a safe link.
  await open('#/tiger-store');
  await page.waitForSelector('#tiger-store-marketing .ts-ad-card', { timeout: 60000 });
  const custStore = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#tiger-store-marketing .ts-ad-card')];
    const card = cards.find((c) => c.querySelector('h3')?.textContent.trim() === 'Prairie roofs done right');
    return { count: cards.length, found: Boolean(card), cta: card?.querySelector('.ts-ad-cta')?.getAttribute('href') || '', text: card?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.ok(custStore.found && custStore.cta === '#/tiger-store' && custStore.text.includes('Prairie Home Services'), `Customer ad should show in the store: ${JSON.stringify(custStore)}`);
  console.log('CUSTOMER_OK', JSON.stringify({ tier: custPaid.adTier.total, business: custPaid.businessName, ad: custAd.id, approvedBy: custApproved.approvedBy, storeCards: custStore.count }));

  /* ---------- 10. Server-side ad tracking: live cards use the endpoint, rate limits hold, local edits cannot inflate ---------- */
  const tierStatusRes = await fetch(`${TARGET}api/ads/tier/status`);
  const tierStatus = await tierStatusRes.json();
  assert.ok(tierStatusRes.ok && tierStatus.ok === true && tierStatus.stripe && tierStatus.stripe.configured === false && tierStatus.monthly === 2500 && tierStatus.gst === 125 && tierStatus.total === 2625, `Ad tier Stripe status should report not configured and the fixed price: ${JSON.stringify(tierStatus)}`);
  const unauthStart = await fetch(`${TARGET}api/ads/tier/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contractorId: 'C-XP', businessName: 'Exact XP Roofing' }) });
  assert.equal(unauthStart.status, 401, 'Starting a Stripe ad tier payment requires a signed-in advertiser.');
  const unauthVerify = await fetch(`${TARGET}api/ads/tier/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contractorId: 'C-XP', sessionId: 'cs_test_fake_session' }) });
  assert.equal(unauthVerify.status, 401, 'Verifying a Stripe ad tier payment requires a signed-in advertiser.');
  const canonicalBefore = serverAd(a.id)?.metrics || {};
  // Editing the local copy to a huge number is replaced by the server's real answer on the next live event.
  await page.evaluate(({ key, id }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ad = (s.tigerStore?.ads || []).find((row) => row && row.id === id);
    if (ad) ad.metrics = { impressions: 999999, clicks: 999999, ctaClicks: 999999, videoPlays: 999999, byPage: {}, byVariant: { A: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 }, B: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 } }, daily: {}, updatedAt: '' };
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, id: a.id });
  await setPartner();
  await open('#/tiger-store');
  await page.waitForSelector('#tiger-store-marketing .ts-ad-card', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#tiger-store-marketing .ts-ad-card')?.scrollIntoView({ block: 'center' }));
  await page.waitForFunction(({ key, id }) => {
    const m = (JSON.parse(localStorage.getItem(key) || '{}').tigerStore?.ads || []).find((row) => row && row.id === id)?.metrics || {};
    return (m.impressions || 0) < 999999 && (m.clicks || 0) < 999999 && (m.impressions || 0) >= 2;
  }, { key: KEY, id: a.id }, { timeout: 30000 });
  const canonicalAfter = serverAd(a.id)?.metrics || {};
  const localAfter = await ad();
  assert.ok(canonicalAfter.impressions === canonicalBefore.impressions + 0 && canonicalAfter.clicks === canonicalBefore.clicks && localAfter.metrics.impressions === canonicalAfter.impressions && localAfter.metrics.clicks === canonicalAfter.clicks && localAfter.metrics.impressions < 999999, `Local copy inflation must be corrected by the server: ${JSON.stringify({ canonicalBefore, canonicalAfter, local: localAfter.metrics })}`);
  // Server rejects bad events and unknown ads.
  const bad = await fetch(`${TARGET}api/ads/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ adId: a.id, type: 'fake', page: 'store', variant: 'A' }) });
  assert.equal(bad.status, 400, 'Server should reject an unknown ad event type.');
  const missing = await fetch(`${TARGET}api/ads/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ adId: 'AD-NOT-REAL', type: 'impression', page: 'store', variant: 'A' }) });
  assert.equal(missing.status, 404, 'Server should not count an ad it does not hold.');
  // The per-IP limit stops a burst from adding views or clicks.
  let limited = null;
  let attempts = 0;
  for (let i = 0; i < 50 && !limited; i += 1) {
    attempts += 1;
    const res = await fetch(`${TARGET}api/ads/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ adId: 'AD-BURST', type: 'click', page: 'store', variant: 'A' }) });
    if (res.status === 429) limited = { attempts, retry: res.headers.get('retry-after') || '', body: await res.json().catch(() => ({})) };
  }
  assert.ok(limited && Number(limited.retry) > 0 && limited.body && limited.body.ok === false, `Ad tracking must rate limit a burst: ${JSON.stringify(limited)}`);
  const canonicalFinal = serverAd(a.id)?.metrics || {};
  assert.ok(canonicalFinal.impressions === canonicalAfter.impressions && canonicalFinal.clicks === canonicalAfter.clicks, `A burst must not change the real ad counts: ${JSON.stringify({ canonicalAfter, canonicalFinal })}`);
  console.log('TRACK_SERVER_OK', JSON.stringify({ impressions: canonicalFinal.impressions, clicks: canonicalFinal.clicks, rateLimitedAt: limited.attempts, retry: limited.retry }));

  /* ---------- 11. Server-side ad checks ---------- */
  const guardNow = new Date().toISOString();
  const guardExp = new Date(Date.now() + 300 * 864e5).toISOString();
  await seedServerWorkspace((ws) => {
    ws.roofing = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
    ws.roofing.contractors = Array.isArray(ws.roofing.contractors) ? ws.roofing.contractors : [];
    if (!ws.roofing.contractors.some((c) => c && c.id === 'C-XP')) {
      ws.roofing.contractors.push({ id: 'C-XP', name: 'Jo Partner', company: 'Exact XP Roofing', email: PARTNER, role: 'contractor', mainPartner: { active: true, trade: 'roofing' }, adTier: { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: guardNow, expiresAt: guardExp, periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-TEST' } });
    }
    if (!ws.roofing.contractors.some((c) => c && c.id === 'C-OTHER')) {
      ws.roofing.contractors.push({ id: 'C-OTHER', name: 'Other Partner', company: 'Other Roofing', email: 'other@tigermail.ca', role: 'contractor', mainPartner: { active: true, trade: 'roofing' }, adTier: { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: guardNow, expiresAt: guardExp, periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-OTHER' } });
    }
  });
  const zeroMetrics = () => ({ impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0, byPage: {}, byVariant: { A: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 }, B: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 } }, daily: {}, updatedAt: '' });
  await seedServerAd({ id: 'AD-OTHER', contractorId: 'C-OTHER', advertiserKind: 'partner', business: 'Other Roofing', advertiserEmail: 'other@tigermail.ca', headline: 'Other partner ad', text: 'Safe other partner copy.', cta: 'Visit our partner page', font: 'Arial', bg: '#fff4e6', ink: '#23150c', accent: '#ff6b1a', image: '', video: '', videoPoster: '', audio: '', pages: ['store'], formats: ['feed'], status: 'approved', active: true, approvedAt: guardNow, approvedBy: OWNER, expiresAt: guardExp, metrics: zeroMetrics() });
  const adminLogin = await apiLogin(OWNER, 'TigerStoreTest26!');
  assert.ok(adminLogin.status === 200 && adminLogin.cookie, `Owner login for server ad checks failed: ${JSON.stringify(adminLogin)}`);
  const setPw = await fetch(`${TARGET}api/team/password`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: adminLogin.cookie }, body: JSON.stringify({ email: PARTNER, password: 'PartnerTest26!', role: 'contractor', name: 'Jo Partner' }) });
  assert.equal(setPw.status, 200, 'Admin should set the partner password for server ad checks.');
  const partnerLogin = await apiLogin(PARTNER, 'PartnerTest26!');
  assert.ok(partnerLogin.status === 200 && partnerLogin.cookie, `Partner login for server ad checks failed: ${JSON.stringify(partnerLogin)}`);
  const partnerState = await apiGetState(partnerLogin.cookie);
  assert.ok(partnerState.status === 200 && partnerState.body?.data, `Partner state read failed: ${JSON.stringify(partnerState)}`);
  const beforeMetrics = JSON.parse(JSON.stringify(serverAd(a.id)?.metrics || {}));
  const beforeOther = JSON.parse(JSON.stringify(serverAd('AD-OTHER') || {}));
  const partnerData = JSON.parse(JSON.stringify(partnerState.body.data));
  const mine = (partnerData.tigerStore.ads || []).find((row) => row && row.id === a.id);
  const other = (partnerData.tigerStore.ads || []).find((row) => row && row.id === 'AD-OTHER');
  assert.ok(mine && other, 'Server workspace should hold both test ads.');
  mine.headline = '<script>alert(1)</script>';
  mine.status = 'approved';
  mine.active = true;
  mine.approvedBy = PARTNER;
  mine.approvedAt = guardNow;
  mine.image = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';
  mine.pages = ['store', 'evil'];
  mine.metrics = { impressions: 999999, clicks: 999999, ctaClicks: 999999, videoPlays: 999999, byPage: {}, byVariant: { A: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 }, B: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 } }, daily: {}, updatedAt: '' };
  mine.expiresAt = '2099-01-01T00:00:00.000Z';
  other.headline = 'Hacked by another partner';
  const partnerPut = await apiPutState(partnerLogin.cookie, partnerState.body.rev, partnerData);
  assert.ok(partnerPut.status === 200 && partnerPut.body?.ok, `Partner save should succeed with cleaned ad: ${JSON.stringify(partnerPut)}`);
  const afterPartner = serverAd(a.id);
  const afterOther = serverAd('AD-OTHER');
  assert.ok(afterPartner.status === 'in review' && afterPartner.active === false && afterPartner.approvedBy === '' && afterPartner.image === '' && afterPartner.pages.join(',') === 'store' && afterPartner.metrics.impressions === beforeMetrics.impressions && afterPartner.metrics.clicks === beforeMetrics.clicks && afterPartner.expiresAt !== '2099-01-01T00:00:00.000Z', `Server should neutralise unsafe partner save: ${JSON.stringify({ status: afterPartner.status, active: afterPartner.active, approvedBy: afterPartner.approvedBy, image: afterPartner.image, pages: afterPartner.pages, metrics: afterPartner.metrics, expiresAt: afterPartner.expiresAt })}`);
  assert.ok(afterOther.headline === beforeOther.headline, `Partner must not change another advertiser's ad: ${JSON.stringify({ before: beforeOther.headline, after: afterOther.headline })}`);
  const partnerState2 = await apiGetState(partnerLogin.cookie);
  const partnerData2 = JSON.parse(JSON.stringify(partnerState2.body.data));
  const mine2 = (partnerData2.tigerStore.ads || []).find((row) => row && row.id === a.id);
  mine2.headline = 'Storm-ready roofs across Calgary';
  mine2.status = 'approved';
  mine2.active = true;
  mine2.approvedBy = PARTNER;
  mine2.approvedAt = guardNow;
  const partnerPut2 = await apiPutState(partnerLogin.cookie, partnerState2.body.rev, partnerData2);
  assert.ok(partnerPut2.status === 200, `Partner safe save should return 200: ${JSON.stringify(partnerPut2)}`);
  const afterPartner2 = serverAd(a.id);
  assert.ok(afterPartner2.status === 'in review' && afterPartner2.active === false && afterPartner2.approvedBy === '', `Partner self-approval must be refused by the server: ${JSON.stringify({ status: afterPartner2.status, active: afterPartner2.active, approvedBy: afterPartner2.approvedBy })}`);
  const adminState = await apiGetState(adminLogin.cookie);
  const adminData = JSON.parse(JSON.stringify(adminState.body.data));
  const mine3 = (adminData.tigerStore.ads || []).find((row) => row && row.id === a.id);
  mine3.status = 'approved';
  mine3.active = true;
  mine3.approvedBy = OWNER;
  mine3.approvedAt = guardNow;
  const adminPut = await apiPutState(adminLogin.cookie, adminState.body.rev, adminData);
  assert.ok(adminPut.status === 200, `Office approval save should return 200: ${JSON.stringify(adminPut)}`);
  const afterAdmin = serverAd(a.id);
  assert.ok(afterAdmin.status === 'approved' && afterAdmin.active === true && afterAdmin.approvedBy === OWNER, `Office approval should stick: ${JSON.stringify({ status: afterAdmin.status, active: afterAdmin.active, approvedBy: afterAdmin.approvedBy })}`);
  const adminState2 = await apiGetState(adminLogin.cookie);
  const adminData2 = JSON.parse(JSON.stringify(adminState2.body.data));
  const mine4 = (adminData2.tigerStore.ads || []).find((row) => row && row.id === a.id);
  mine4.headline = '<img src=x onerror=alert(1)>';
  mine4.status = 'approved';
  mine4.active = true;
  mine4.approvedBy = OWNER;
  const adminPut2 = await apiPutState(adminLogin.cookie, adminState2.body.rev, adminData2);
  assert.ok(adminPut2.status === 200, `Office unsafe save should return 200: ${JSON.stringify(adminPut2)}`);
  const afterAdmin2 = serverAd(a.id);
  assert.ok(afterAdmin2.status === 'in review' && afterAdmin2.active === false && afterAdmin2.approvedBy === '', `Server must block unsafe copy even from office: ${JSON.stringify({ status: afterAdmin2.status, active: afterAdmin2.active, approvedBy: afterAdmin2.approvedBy })}`);
  await seedServerAd({ id: 'AD-UNSAFE', contractorId: 'C-XP', advertiserKind: 'partner', business: 'Exact XP Roofing', advertiserEmail: PARTNER, headline: '<script>alert(1)</script>', text: 'Unsafe copy', cta: 'Visit', font: 'Arial', bg: '#fff4e6', ink: '#23150c', accent: '#ff6b1a', image: '', video: '', videoPoster: '', audio: '', pages: ['store'], formats: ['feed'], status: 'approved', active: true, approvedAt: guardNow, approvedBy: OWNER, expiresAt: guardExp, metrics: {} });
  const unsafeTrack = await fetch(`${TARGET}api/ads/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ adId: 'AD-UNSAFE', type: 'impression', page: 'store', variant: 'A' }) });
  assert.equal(unsafeTrack.status, 404, 'Server tracking must refuse an ad with unsafe copy.');
  console.log('SERVER_AD_CHECKS_OK', JSON.stringify({ partnerStatus: afterPartner2.status, officeStatus: afterAdmin.status, unsafeTrack: unsafeTrack.status }));

  /* ---------- 12. Office-wide ad results ---------- */
  await setAdmin();
  await page.evaluate(({ key, partner, owner }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.tigerStore = s.tigerStore || {};
    s.tigerStore.ads = Array.isArray(s.tigerStore.ads) ? s.tigerStore.ads : [];
    const base = { contractorId: 'C-XP', advertiserKind: 'partner', business: 'Exact XP Roofing', advertiserEmail: partner, headline: 'Office total test', text: 'Safe office results copy.', cta: 'Visit our partner page', font: 'Arial', bg: '#fff4e6', ink: '#23150c', accent: '#ff6b1a', image: '', video: '', videoPoster: '', audio: '', pages: ['store', 'welcome'], formats: ['feed'], status: 'approved', active: true, approvedAt: new Date().toISOString(), approvedBy: owner, expiresAt: new Date(Date.now() + 864e5).toISOString(), version: 1, history: [] };
    s.tigerStore.ads = s.tigerStore.ads.filter((row) => row && !['AD-OFF-1', 'AD-OFF-2'].includes(row.id));
    s.tigerStore.ads.push({ ...base, id: 'AD-OFF-1', headline: 'Office total one', metrics: { impressions: 10, clicks: 4, ctaClicks: 2, videoPlays: 1, byPage: { store: { impressions: 6, clicks: 3, ctaClicks: 2, videoPlays: 1 }, welcome: { impressions: 4, clicks: 1, ctaClicks: 0, videoPlays: 0 } }, byVariant: { A: { impressions: 10, clicks: 4, ctaClicks: 2, videoPlays: 1 }, B: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 } }, daily: { '2026-12-18': { impressions: 10, clicks: 4, ctaClicks: 2, videoPlays: 1 } }, updatedAt: new Date().toISOString() } });
    s.tigerStore.ads.push({ ...base, id: 'AD-OFF-2', headline: 'Office total two', pages: ['partners', 'auctions', 'customer'], metrics: { impressions: 5, clicks: 1, ctaClicks: 1, videoPlays: 0, byPage: { partners: { impressions: 2, clicks: 0, ctaClicks: 0, videoPlays: 0 }, auctions: { impressions: 2, clicks: 1, ctaClicks: 1, videoPlays: 0 }, customer: { impressions: 1, clicks: 0, ctaClicks: 0, videoPlays: 0 } }, byVariant: { A: { impressions: 5, clicks: 1, ctaClicks: 1, videoPlays: 0 }, B: { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 } }, daily: { '2026-12-18': { impressions: 5, clicks: 1, ctaClicks: 1, videoPlays: 0 } }, updatedAt: new Date().toISOString() } });
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, partner: PARTNER, owner: OWNER });
  await open('#/advertising');
  await page.waitForSelector('#ad-office-results', { timeout: 60000 });
  const office = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ads = (s.tigerStore?.ads || []).filter(Boolean);
    const sum = (k) => ads.reduce((n, row) => n + Number(row.metrics?.[k] || 0), 0);
    const d = document.getElementById('ad-office-results');
    const pageRows = [...document.querySelectorAll('#ad-office-results-pages tbody tr')].map((r) => ({ id: r.dataset.officePage, views: Number(r.dataset.views), clicks: Number(r.dataset.clicks), cta: Number(r.dataset.ctaClicks) }));
    return { campaigns: ads.length, views: sum('impressions'), clicks: sum('clicks'), cta: sum('ctaClicks'), video: sum('videoPlays'), dom: { campaigns: Number(d?.dataset.campaigns), views: Number(d?.dataset.views), clicks: Number(d?.dataset.clicks), cta: Number(d?.dataset.ctaClicks), video: Number(d?.dataset.videoPlays), ctr: d?.dataset.ctr, buttonRate: d?.dataset.buttonRate }, pageRows, campaignRows: document.querySelectorAll('#ad-office-results-campaigns tbody tr').length, dailyRows: document.querySelectorAll('#ad-office-results-daily tbody tr').length, exportBtn: Boolean(document.getElementById('ad-export-office-results-btn')), over: Math.round(document.documentElement.scrollWidth - innerWidth) };
  }, KEY);
  assert.ok(office.dom.campaigns === office.campaigns && office.dom.views === office.views && office.dom.clicks === office.clicks && office.dom.cta === office.cta && office.dom.video === office.video && office.pageRows.length === 5 && office.campaignRows === office.campaigns && office.exportBtn && office.over <= 1, `Office-wide results totals wrong: ${JSON.stringify(office)}`);
  const pageTotals = office.pageRows.reduce((acc, r) => ({ views: acc.views + r.views, clicks: acc.clicks + r.clicks, cta: acc.cta + r.cta }), { views: 0, clicks: 0, cta: 0 });
  assert.ok(pageTotals.views === office.views && pageTotals.clicks === office.clicks && pageTotals.cta === office.cta, `Office page totals should add up: ${JSON.stringify({ pageTotals, office })}`);
  const [dlOffice] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.locator('#ad-export-office-results-btn').click()]);
  const officeCsv = fs.readFileSync(await dlOffice.path(), 'utf8');
  assert.ok(dlOffice.suggestedFilename().startsWith('tiger-striped-office-ad-results-') && officeCsv.toLowerCase().includes('office-wide results') && officeCsv.includes('AD-OFF-1') && officeCsv.includes('AD-OFF-2'), `Office results CSV wrong: ${dlOffice.suggestedFilename()} / ${officeCsv.slice(0, 200)}`);
  await hideChrome(); await shot('#ad-office-results', 'files/ads-office-results-desktop.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const officePhone = await page.evaluate(() => ({ over: Math.round(document.documentElement.scrollWidth - innerWidth), pages: document.getElementById('ad-office-results-pages')?.classList.contains('stack'), campaigns: document.getElementById('ad-office-results-campaigns')?.classList.contains('stack'), daily: document.getElementById('ad-office-results-daily')?.classList.contains('stack'), tableOver: [...document.querySelectorAll('#ad-office-results table')].map((t) => Math.round(t.scrollWidth - (t.parentElement?.clientWidth || 0))) }));
  assert.ok(officePhone.over <= 1 && officePhone.pages && officePhone.campaigns && officePhone.daily && officePhone.tableOver.every((n) => n <= 2), `Office results phone layout wrong: ${JSON.stringify(officePhone)}`);
  await hideChrome(); await shot('#ad-office-results', 'files/ads-office-results-phone.png');
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.waitForTimeout(250);
  await page.evaluate((key) => { const s = JSON.parse(localStorage.getItem(key) || '{}'); s.role = 'sales'; localStorage.setItem(key, JSON.stringify(s)); }, KEY);
  await open('#/advertising');
  await page.waitForSelector('#ad-office-results', { timeout: 60000 });
  assert.ok(await page.evaluate(() => Boolean(document.getElementById('ad-office-results'))), 'Sales role should see office-wide results.');
  await setPartner();
  await open('#/advertising');
  await page.waitForSelector('#ad-portal-dashboard', { timeout: 60000 });
  assert.ok(await page.evaluate(() => !document.getElementById('ad-office-results')), 'Partner must not see office-wide results.');
  console.log('OFFICE_RESULTS_OK', JSON.stringify({ campaigns: office.campaigns, views: office.views, clicks: office.clicks, cta: office.cta, video: office.video }));

  /* ---------- 13. Ads render and track on all five pages (desktop and phone) ---------- */
  await sleep(61000);
  const allPagesAd = { id: 'AD-ALLPAGES', contractorId: 'C-XP', advertiserKind: 'partner', business: 'Exact XP Roofing', advertiserEmail: PARTNER, headline: 'All pages ad', text: 'Shown on all five Tiger Striped pages.', cta: 'Visit our partner page', font: 'Arial', bg: '#fff4e6', ink: '#23150c', accent: '#ff6b1a', image: '', video: '', videoPoster: '', audio: '', pages: ['store', 'welcome', 'partners', 'auctions', 'customer'], formats: ['feed'], status: 'approved', active: true, approvedAt: guardNow, approvedBy: OWNER, expiresAt: guardExp, version: 1, history: [], metrics: zeroMetrics() };
  await seedServerAd(allPagesAd);
  const injectAd = async (adRow) => page.evaluate(({ key, adRow }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.tigerStore = s.tigerStore || {};
    s.tigerStore.ads = Array.isArray(s.tigerStore.ads) ? s.tigerStore.ads : [];
    s.tigerStore.ads = [adRow, ...s.tigerStore.ads.filter((row) => row && row.id !== adRow.id)];
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, adRow });
  const waitTracked = async (adId, pageId, field, min) => {
    for (let i = 0; i < 40; i += 1) {
      const m = serverAd(adId)?.metrics?.byPage?.[pageId] || {};
      if (Number(m[field] || 0) >= min) return m;
      await sleep(250);
    }
    return serverAd(adId)?.metrics?.byPage?.[pageId] || {};
  };
  await setAdmin();
  await injectAd(allPagesAd);
  const desktopPages = [
    { id: 'store', hash: '#/tiger-store', sel: '#tiger-store-marketing .ts-ad-card[data-ad-id="AD-ALLPAGES"]' },
    { id: 'welcome', hash: '#/welcome', sel: '.ts-ad-shell[data-ad-shell-page="welcome"] .ts-ad-card[data-ad-id="AD-ALLPAGES"]' },
    { id: 'partners', hash: '#/partners', sel: '.ts-ad-shell[data-ad-shell-page="partners"] .ts-ad-card[data-ad-id="AD-ALLPAGES"]' },
    { id: 'auctions', hash: '#/auctions', sel: '.ts-ad-shell[data-ad-shell-page="auctions"] .ts-ad-card[data-ad-id="AD-ALLPAGES"]' },
  ];
  const allPagesResults = [];
  for (const item of desktopPages) {
    await open(item.hash);
    await page.waitForSelector(item.sel, { timeout: 60000 });
    await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), item.sel);
    const seen = await waitTracked('AD-ALLPAGES', item.id, 'impressions', 1);
    assert.ok(seen.impressions >= 1, `Ad should count a view on ${item.id}: ${JSON.stringify(seen)}`);
    const card = await page.evaluate((sel) => { const c = document.querySelector(sel); return { page: c?.dataset.adPage || '', headline: c?.querySelector('h3')?.textContent.trim() || '', over: Math.round(document.documentElement.scrollWidth - innerWidth) }; }, item.sel);
    assert.ok(card.page === item.id && card.headline === 'All pages ad' && card.over <= 1, `Ad card wrong on ${item.id}: ${JSON.stringify(card)}`);
    await page.locator(`${item.sel} h3`).click();
    const clicked = await waitTracked('AD-ALLPAGES', item.id, 'clicks', 1);
    assert.ok(clicked.clicks >= 1, `Ad should count a click on ${item.id}: ${JSON.stringify(clicked)}`);
    allPagesResults.push({ page: item.id, views: seen.impressions, clicks: clicked.clicks });
  }
  await setCustomer();
  await injectAd(allPagesAd);
  await open('#/customer');
  const customerSel = '.ts-ad-shell[data-ad-shell-page="customer"] .ts-ad-card[data-ad-id="AD-ALLPAGES"]';
  await page.waitForSelector(customerSel, { timeout: 60000 });
  await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), customerSel);
  const custSeen = await waitTracked('AD-ALLPAGES', 'customer', 'impressions', 1);
  assert.ok(custSeen.impressions >= 1, `Ad should count a view on customer: ${JSON.stringify(custSeen)}`);
  const custCard = await page.evaluate((sel) => { const c = document.querySelector(sel); return { page: c?.dataset.adPage || '', headline: c?.querySelector('h3')?.textContent.trim() || '', over: Math.round(document.documentElement.scrollWidth - innerWidth) }; }, customerSel);
  assert.ok(custCard.page === 'customer' && custCard.headline === 'All pages ad' && custCard.over <= 1, `Ad card wrong on customer: ${JSON.stringify(custCard)}`);
  await page.locator(`${customerSel} h3`).click();
  const custClicked = await waitTracked('AD-ALLPAGES', 'customer', 'clicks', 1);
  assert.ok(custClicked.clicks >= 1, `Ad should count a click on customer: ${JSON.stringify(custClicked)}`);
  allPagesResults.push({ page: 'customer', views: custSeen.impressions, clicks: custClicked.clicks });
  // Phone render check on all five pages with a separate ad id so tracking stays under the per-ad minute limit.
  const phoneAd = { ...allPagesAd, id: 'AD-ALLPAGES-PHONE', headline: 'All pages phone ad', metrics: zeroMetrics() };
  await seedServerAd(phoneAd);
  await page.setViewportSize({ width: 390, height: 844 });
  await setAdmin();
  await injectAd(phoneAd);
  const phonePages = [
    { id: 'store', hash: '#/tiger-store', sel: '#tiger-store-marketing .ts-ad-card[data-ad-id="AD-ALLPAGES-PHONE"]' },
    { id: 'welcome', hash: '#/welcome', sel: '.ts-ad-shell[data-ad-shell-page="welcome"] .ts-ad-card[data-ad-id="AD-ALLPAGES-PHONE"]' },
    { id: 'partners', hash: '#/partners', sel: '.ts-ad-shell[data-ad-shell-page="partners"] .ts-ad-card[data-ad-id="AD-ALLPAGES-PHONE"]' },
    { id: 'auctions', hash: '#/auctions', sel: '.ts-ad-shell[data-ad-shell-page="auctions"] .ts-ad-card[data-ad-id="AD-ALLPAGES-PHONE"]' },
  ];
  for (const item of phonePages) {
    await open(item.hash);
    await page.waitForSelector(item.sel, { timeout: 60000 });
    const card = await page.evaluate((sel) => { const c = document.querySelector(sel); const r = c?.getBoundingClientRect(); return { page: c?.dataset.adPage || '', headline: c?.querySelector('h3')?.textContent.trim() || '', w: r ? Math.round(r.width) : 0, over: Math.round(document.documentElement.scrollWidth - innerWidth) }; }, item.sel);
    assert.ok(card.page === item.id && card.headline === 'All pages phone ad' && card.w > 100 && card.over <= 1, `Phone ad card wrong on ${item.id}: ${JSON.stringify(card)}`);
  }
  await setCustomer();
  await injectAd(phoneAd);
  await open('#/customer');
  const phoneCustSel = '.ts-ad-shell[data-ad-shell-page="customer"] .ts-ad-card[data-ad-id="AD-ALLPAGES-PHONE"]';
  await page.waitForSelector(phoneCustSel, { timeout: 60000 });
  const phoneCust = await page.evaluate((sel) => { const c = document.querySelector(sel); const r = c?.getBoundingClientRect(); return { page: c?.dataset.adPage || '', headline: c?.querySelector('h3')?.textContent.trim() || '', w: r ? Math.round(r.width) : 0, over: Math.round(document.documentElement.scrollWidth - innerWidth) }; }, phoneCustSel);
  assert.ok(phoneCust.page === 'customer' && phoneCust.headline === 'All pages phone ad' && phoneCust.w > 100 && phoneCust.over <= 1, `Phone ad card wrong on customer: ${JSON.stringify(phoneCust)}`);
  await page.setViewportSize({ width: 1440, height: 980 });
  console.log('ALL_PAGES_OK', JSON.stringify({ desktop: allPagesResults, phone: ['store', 'welcome', 'partners', 'auctions', 'customer'] }));

  console.log('ERRORS', JSON.stringify(errors));
  if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  console.log('AD_PORTAL_OK');
} finally {
  await browser.close();
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
}
