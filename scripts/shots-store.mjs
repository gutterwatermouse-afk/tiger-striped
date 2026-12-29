// Tiger Striped Store screenshots for the chat and files/ folder.
// Starts a throwaway server, fills a demo store with orders, a return, low
// stock and a gift order, then saves fresh desktop and phone screenshots into
// files/ and rebuilds the product photo contact sheet.
//   source scripts/browser-env.sh; node scripts/shots-store.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3525;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-store-shots-'));
const DATA = path.join(DIR, 'store.json');
const OUT = 'files';
const OWNER = 'store-owner@tigermail.ca';
const PARTNER = 'c-xp@tigermail.ca';
const wavDataUrl = (() => {
  const sampleRate = 8000;
  const seconds = 0.35;
  const n = Math.floor(sampleRate * seconds);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 6000), 44 + i * 2);
  return `data:audio/wav;base64,${buf.toString('base64')}`;
})();

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stop = () => { try { server.kill('SIGKILL'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {} await sleep(250); }

const browser = await firefox.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 980 } });
  const page = await context.newPage();
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.route('**/api/**', async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/api/email') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'msg_shot' }) });
    if (u.pathname === '/api/store/payments/status') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, stripe: { configured: true }, paypal: { configured: true }, delivery: { configured: true } }) });
    return route.abort();
  });
  const waitApp = async () => {
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
    await page.addStyleTag({ content: '#tour-invite,#install-banner,#voice-drive-button{display:none!important} #modal-root .modal,#modal-root .modal-backdrop{animation:none!important;opacity:1!important}' }).catch(() => {});
    await page.waitForTimeout(400);
  };
  const loadImgs = async () => {
    await page.evaluate(async () => {
      document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
      await Promise.all([...document.images].map((img) => (img.complete ? 0 : new Promise((res) => { img.onload = img.onerror = res; setTimeout(res, 2500); }))));
    });
    await page.waitForTimeout(250);
  };
  const outName = (name) => (name.endsWith('.png') ? name : `${name}.png`);
  const clearToasts = async () => {
    await page.evaluate(() => document.querySelectorAll('#toasts .toast').forEach((t) => t.remove())).catch(() => {});
  };
  const shot = async (name, opts = {}) => {
    fs.mkdirSync(OUT, { recursive: true });
    await clearToasts();
    await page.screenshot({ path: `${OUT}/${outName(name)}`, ...opts });
    console.log('shot', outName(name));
  };
  const hideFixedBottom = async () => {
    await page.evaluate(() => {
      window.__tsHiddenFixed = [];
      document.querySelectorAll('body *').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'sticky') return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.height < 160 && r.bottom > window.innerHeight - 90) {
          window.__tsHiddenFixed.push([el, el.style.visibility]);
          el.style.visibility = 'hidden';
        }
      });
    });
    return async () => {
      await page.evaluate(() => { (window.__tsHiddenFixed || []).forEach(([el, v]) => { el.style.visibility = v; }); window.__tsHiddenFixed = []; });
    };
  };
  const elShot = async (locator, name, extraCss = '') => {
    fs.mkdirSync(OUT, { recursive: true });
    await loadImgs();
    await clearToasts();
    const hide = await page.addStyleTag({ content: '.topbar,.phone-nav{display:none!important}' + extraCss });
    const restore = await hideFixedBottom();
    await page.waitForTimeout(200);
    await locator.screenshot({ path: `${OUT}/${outName(name)}` });
    await restore();
    await hide.evaluate((el) => el.remove());
    console.log('shot', outName(name));
  };

  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.evaluate(({ key, owner, partner }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin';
    s.customerSession = '';
    s.staffSession = '';
    s.staffContractorId = null;
    s.ownerEmail = owner;
    s.ownerName = 'Owner Account';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { ...(s.profile || {}), email: owner, name: 'Owner Account' };
    s.alerts = [];
    s.staffAccounts = [];
    s.roofing = { ...(s.roofing || {}), workOrders: [], crewLog: [], savedWorkOrders: [], xpSpend: [], contractors: [{ id: 'C-XP', name: 'Jo Partner', company: 'Exact XP Roofing', email: partner, phone: '403-555-0100', city: 'Calgary', rating: 4.8, subscription: 'active' }] };
    s.tigerStore = { monthlyReportMonth: (() => { const d = new Date(); const y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); const m = d.getMonth() === 0 ? 12 : d.getMonth(); return `${y}-${String(m).padStart(2, '0')}`; })() };
    localStorage.setItem(key, JSON.stringify(s));
    return new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = req.onerror = req.onblocked = () => resolve(null);
    });
  }, { key: KEY, owner: OWNER, partner: PARTNER });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-admin', { timeout: 15_000 });

  /* Demo orders, a returned order, low stock and a gift order. */
  await page.evaluate(({ key, owner, partner, wavDataUrl }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const ts = s.tigerStore || {};
    const items = ts.items || [];
    const byId = (id) => items.find((i) => i.id === id);
    const setStock = (id, n) => { const it = byId(id); if (it) it.stock = n; };
    setStock('ts-shirt', 2);
    setStock('ts-hoodie', 1);
    setStock('ts-ear-plugs', 3);
    setStock('ts-mug-set', 0);
    setStock('ts-mug', 10);
    setStock('ts-power-bank', 8);
    const ear = byId('ts-ear-plugs');
    if (ear) {
      ear.reorderPoint = 6;
      ear.lowStockAt = 5;
    }
    const now = new Date().toISOString();
    const ago = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
    const ship = { name: 'Jo Partner', street: '42 Tiger Mail Road', city: 'Calgary', province: 'Alberta', postal: 'T2P 2M5', phone: '403-555-0199' };
    const base = { buyerName: 'Jo Partner', buyerEmail: partner, buyerRole: 'contractor', buyerKind: 'partner', partnerId: 'C-XP', crew: '', shipTo: ship, delivery: 'Mail', category: 'Clothing', gender: 'Female', size: 'XL (16–18)', qty: 1, gift: false, giftMessage: '' };
    ts.orders = [
      { ...base, id: 'TSO-DEMO-1', at: ago(2), itemId: 'ts-shirt', itemName: 'Tiger striped shirt', qty: 2, pay: 'cash', unitPrice: 25, subtotal: 50, creditUsed: 8, amountDue: 42, xpSpent: 0, paymentMethod: 'delivery', paymentStatus: 'Paid', payment: 'Pay on delivery (e-transfer or cash)', status: 'Mailed', mailedAt: ago(1), trackingNumber: '1Z999AA10123456784', confirmationEmailedAt: ago(2), confirmationEmailedTo: partner, paidAt: ago(1), paymentStatus: 'Paid', paidBy: 'delivery' },
      { ...base, id: 'TSO-DEMO-2', at: ago(30), itemId: 'ts-hoodie', itemName: 'Tiger striped pullover hoodie', gender: 'Male', size: 'L (42–44 in chest)', pay: 'cash', unitPrice: 85, subtotal: 85, amountDue: 85, xpSpent: 0, paymentMethod: 'delivery', paymentStatus: 'Due on delivery', payment: 'Pay on delivery (e-transfer or cash)', status: 'Returned', mailedAt: ago(28), returnedAt: ago(4), returnReason: 'Wrong size', returnNote: 'Too small for the buyer', restockedQty: 1, stockBeforeReturn: 0, stockAfterReturn: 1 },
      { ...base, id: 'TSO-DEMO-3', at: ago(6), itemId: 'ts-mug', itemName: 'Tiger Striped TS logo mug', gender: 'Male', size: 'One size (11 oz)', pay: 'cash', unitPrice: 18, subtotal: 18, amountDue: 18, xpSpent: 0, paymentMethod: 'stripe', paymentStatus: 'Payment started with Stripe card', payment: 'Stripe card', status: 'Mailed', mailedAt: ago(5), trackingNumber: '1Z999AA10123456003', gift: true, giftMessage: 'Happy holidays, Jo!', category: 'Mugs', confirmationEmailedAt: ago(6), confirmationEmailedTo: partner },
      { ...base, id: 'TSO-DEMO-4', at: ago(9), itemId: 'ts-earbuds', itemName: 'Tiger striped wireless earbuds', gender: 'Male', size: 'One size', pay: 'cash', unitPrice: 75, subtotal: 75, amountDue: 75, xpSpent: 0, paymentMethod: 'delivery', paymentStatus: 'Due on delivery', payment: 'Pay on delivery (e-transfer or cash)', status: 'To mail', category: 'Devices', confirmationEmailedAt: ago(9), confirmationEmailedTo: partner },
      { ...base, id: 'TSO-DEMO-5', at: ago(26), itemId: 'ts-travel-mug', itemName: 'Tiger Striped TS logo travel mug', gender: 'Male', size: 'One size (16 oz)', pay: 'cash', unitPrice: 28, subtotal: 28, amountDue: 28, xpSpent: 0, paymentMethod: 'delivery', paymentStatus: 'Due on delivery', payment: 'Pay on delivery (e-transfer or cash)', status: 'Mailed', mailedAt: ago(24), trackingNumber: '1Z999AA10123456005', category: 'Mugs', confirmationEmailedAt: ago(26), confirmationEmailedTo: partner },
      { ...base, id: 'TSO-DEMO-6', at: ago(8), itemId: 'ts-shirt', itemName: 'Tiger striped shirt', pay: 'xp', unitPrice: 25, xpCost: 5000, subtotal: 0, amountDue: 0, xpSpent: 5000, paymentMethod: 'xp', paymentStatus: 'Paid with XP', payment: 'XP', status: 'To mail', category: 'Clothing', confirmationEmailedAt: ago(8), confirmationEmailedTo: partner },
    ];
    for (const id of ['ts-shirt', 'ts-hoodie', 'ts-ear-plugs', 'ts-mug-set']) {
      const it = byId(id);
      if (!it) continue;
      it.lowStockEmailAt = now;
      it.lowStockEmailDay = now.slice(0, 10);
      it.lowStockEmailTo = owner;
      it.lowStockEmailId = 'msg_shot';
    }
    ts.lowStockEmailAt = now;
    ts.lowStockEmailDay = now.slice(0, 10);
    ts.lowStockEmailTo = owner;
    ts.lowStockEmailId = 'msg_shot';
    ts.lowStockEmailCount = 4;
    ts.lowStockSummaryAt = now;
    ts.lowStockSummaryTo = owner;
    ts.lowStockSummaryCount = 4;
    ts.lowStockSummaryId = 'msg_shot';
    ts.backInStock = [{ itemId: 'ts-mug-set', email: 'crew.hi@tigermail.ca', name: 'Crew Hi', role: 'crew', at: now }];
    ts.savedAddresses = [
      { id: 'TSA-DEMO-1', email: partner, label: 'Home', name: 'Jo Partner', street: '42 Tiger Mail Road', city: 'Calgary', province: 'Alberta', postal: 'T2P 2M5', phone: '403-555-0199', at: now },
      { id: 'TSA-DEMO-2', email: 'sales@tigermail.ca', label: 'Shop', name: 'Jo Partner', street: '42 Tiger Mail Road', city: 'Calgary', province: 'Alberta', postal: 'T2P 2M5', phone: '403-555-0199', at: now }
    ];
    const partnerRec = (s.roofing?.contractors || []).find((c) => c.id === 'C-XP');
    const adNow = new Date().toISOString();
    const adExpires = new Date(Date.now() + 365 * 864e5).toISOString();
    if (partnerRec) {
      partnerRec.mainPartner = { active: true, trade: 'roofing', headline: 'Exact XP Roofing \u00B7 Tiger Striped partner', story: '', serviceArea: 'Calgary and surrounding area', specialties: ['Roofing', 'Storm repair'], appointedAt: adNow, appointedBy: 'Exact XP Roofing (advertising tier)', updatedAt: adNow, revokedAt: null };
      partnerRec.adTier = { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: adNow, expiresAt: adExpires, periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-DEMO-1' };
    }
    ts.adPayments = [{ id: 'ADPAY-DEMO-1', at: adNow, contractorId: 'C-XP', business: 'Exact XP Roofing', amount: 2625, monthly: 2500, gst: 125, method: 'card', periodDays: 365, expiresAt: adExpires }];
    ts.ads = [{
      id: 'AD-DEMO-1', contractorId: 'C-XP', business: 'Exact XP Roofing', advertiserEmail: partner,
      headline: 'Storm-ready roofs, on time.', text: 'Free roof look, honest price and a local crew that cleans up. Serving Calgary and area all year.', cta: 'Book a free roof look',
      font: 'Georgia', bg: '#102030', ink: '#fefefe', accent: '#ffcc00',
      image: './photos/store-shirt.jpg', imageName: 'store-shirt.jpg',
      video: './photos/cut-auction.webm', videoName: 'cut-auction.webm',
      audio: wavDataUrl, audioName: 'partner-jingle.wav',
      pages: ['store', 'welcome', 'partners', 'auctions', 'customer'], active: true,
      createdAt: adNow, updatedAt: adNow, expiresAt: adExpires
    }];
    ts.discountCodes = [
      { id: 'TSD-CREW10', code: 'CREW10', kind: 'percent', value: 10, active: true, uses: 3, lastUsedAt: ago(2), createdAt: ago(100), updatedAt: ago(100) },
      { id: 'TSD-SAVE5', code: 'SAVE5', kind: 'cash', value: 5, active: true, uses: 1, lastUsedAt: ago(30), createdAt: ago(120), updatedAt: ago(120) },
      { id: 'TSD-OLD15', code: 'OLD15', kind: 'percent', value: 15, active: false, uses: 0, lastUsedAt: '', createdAt: ago(200), updatedAt: ago(60) },
    ];
    ts.cartCodes = {};
    ts.giftCards = [
      { id: 'TSG-DEMO-25AB-CD34-EF56', amount: 25, status: 'claimed', recipientEmail: 'friend@tigermail.ca', buyerEmail: owner, buyerName: 'Owner Account', createdAt: ago(12), updatedAt: ago(10), paymentMethod: 'card', paymentStatus: 'Paid', emailAt: ago(12), emailId: 'msg_shot', emailError: '', claimedByEmail: partner, claimedAt: ago(10) },
      { id: 'TSG-DEMO-50CD-EF78-GH90', amount: 50, status: 'pending', recipientEmail: 'crew.hi@tigermail.ca', buyerEmail: owner, buyerName: 'Owner Account', createdAt: ago(3), updatedAt: ago(3), paymentMethod: 'etransfer', paymentStatus: 'Paid', emailAt: ago(3), emailId: 'msg_shot', emailError: '', claimedByEmail: '', claimedAt: '' },
      { id: 'TSG-DEMO-100EF-GH12-IJ34', amount: 100, status: 'pending', recipientEmail: 'crew.hi@tigermail.ca', buyerEmail: owner, buyerName: 'Owner Account', createdAt: ago(2), updatedAt: ago(2), paymentMethod: 'card', paymentStatus: 'Paid', emailAt: ago(2), emailId: 'msg_shot', emailError: '', claimedByEmail: '', claimedAt: '' }
    ];
    ts.credits = [
      { id: 'TSC-DEMO-1', email: partner, name: 'Exact XP Roofing', balance: 17, totalAdded: 25, totalSpent: 8, createdAt: ago(10), updatedAt: ago(1) },
      { id: 'TSC-DEMO-2', email: owner, name: 'Owner Account', balance: 35, totalAdded: 35, totalSpent: 0, createdAt: ago(5), updatedAt: ago(5) }
    ];
    ts.creditLedger = [
      { id: 'TCL-DEMO-1', at: ago(10), email: partner, kind: 'gift-card', amount: 25, balanceAfter: 25, giftCardId: 'TSG-DEMO-25AB-CD34-EF56', orderId: '', note: 'Gift card TSG-DEMO-25AB-CD34-EF56 scanned', by: partner },
      { id: 'TCL-DEMO-2', at: ago(1), email: partner, kind: 'store-purchase', amount: -8, balanceAfter: 17, giftCardId: '', orderId: 'TSO-DEMO-1', note: 'Store order TSO-DEMO-1', by: partner },
      { id: 'TCL-DEMO-3', at: ago(5), email: owner, kind: 'admin-add', amount: 35, balanceAfter: 35, giftCardId: '', orderId: '', note: 'Owner credit', by: owner }
    ];
    const prevD = new Date(new Date().getFullYear(), new Date().getMonth(), 0, 12);
    ts.monthlyReportMonth = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, '0')}`;
    ts.monthlyReportAt = prevD.toISOString();
    ts.monthlyReportTo = owner;
    ts.monthlyReportId = 'msg_shot';
    ts.monthlyReportError = '';
    ts.monthlyReportOrders = 1;
    ts.monthlyReportCash = 15;
    ts.monthlyReportReturns = 0;
    ts.monthlyReportRestock = 4;
    ts.stockHistoryWeeks = 4;
    s.store = { ...(s.store || {}), city: 'Calgary', funds: 2842, ledger: [
      { at: adNow, amount: 2625, base: 2500, gst: 125, kind: 'ad-charge', note: 'Advertising tier \xB7 Exact XP Roofing \xB7 365 days' },
      { at: ago(1), amount: 42, base: 42, gst: 0, kind: 'store-ar', note: 'Store order payment \xB7 TSO-DEMO-1' },
      { at: ago(2), amount: 100, base: 100, gst: 0, kind: 'gift-card', note: 'Gift card sale \xB7 TSG-DEMO-100EF-GH12-IJ34 \xB7 crew.hi@tigermail.ca' },
      { at: ago(3), amount: 50, base: 50, gst: 0, kind: 'gift-card', note: 'Gift card sale \xB7 TSG-DEMO-50CD-EF78-GH90 \xB7 crew.hi@tigermail.ca' },
      { at: ago(12), amount: 25, base: 25, gst: 0, kind: 'gift-card', note: 'Gift card sale \xB7 TSG-DEMO-25AB-CD34-EF56 \xB7 friend@tigermail.ca' }
    ] };
    s.tigerStore = ts;
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, owner: OWNER, partner: PARTNER, wavDataUrl });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-admin', { timeout: 15_000 });
  await page.waitForTimeout(800);

  /* Desktop admin: page top and the stock tools. */
  await shot('store-portal-desktop-admin-store.png');
  await page.locator('#ts-gift-buy-25').click();
  await page.waitForSelector('#modal-root .modal.ts-store-modal', { timeout: 10_000 });
  await page.waitForTimeout(500);
  await shot('store-portal-desktop-gift-card-popup.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await page.waitForTimeout(250);
  await elShot(page.locator('#tiger-store-marketing'), 'store-portal-desktop-marketing.png');
  await elShot(page.locator('#tiger-store-today-deals'), 'store-portal-desktop-today-deals.png');
  await elShot(page.locator('#tiger-store-bestsellers'), 'store-portal-desktop-bestsellers.png');
  await elShot(page.locator('#tiger-store-gift-cards'), 'store-portal-desktop-gift-cards.png');
  await elShot(page.locator('#tiger-store-credit'), 'store-portal-desktop-credit-admin.png');
  await elShot(page.locator('#tiger-store-books'), 'store-portal-desktop-store-books.png');
  await elShot(page.locator('#tiger-store-credits'), 'store-portal-desktop-admin-credits.png');
  await elShot(page.locator('#tiger-store-low-stock'), 'store-portal-desktop-admin-low-stock.png');
  await page.locator('#tiger-store-admin tr[data-admin-item="ts-ear-plugs"] [data-action="tiger-store-item-edit"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.locator('#ts-item-low-level').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await shot('store-portal-desktop-admin-item-low-level.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await page.waitForTimeout(250);
  await elShot(page.locator('#tiger-store-sales-summary'), 'store-portal-desktop-admin-sales.png');
  await elShot(page.locator('#tiger-store-sales-customers'), 'store-portal-desktop-admin-customers.png');
  await elShot(page.locator('#tiger-store-discounts'), 'store-portal-desktop-admin-discounts.png');
  await elShot(page.locator('#tiger-store-monthly-report'), 'store-portal-desktop-admin-monthly-report.png');
  await elShot(page.locator('#tiger-store-export'), 'store-portal-desktop-admin-export.png');
  await page.setViewportSize({ width: 1920, height: 1150 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    document.querySelectorAll('#tiger-store-stock-history tbody tr').forEach((tr) => {
      const tds = tr.querySelectorAll('td');
      const sold = [...tds].slice(2, 7).some((td) => Number((td.textContent || '').trim()) > 0);
      const flag = /Now ·|Reorder set by office/.test(tr.textContent || '');
      tr.hidden = !(sold || flag);
    });
  });
  await page.waitForTimeout(200);
  await elShot(page.locator('#tiger-store-stock-history'), 'store-portal-desktop-admin-stock.png');
  await elShot(page.locator('#tiger-store-restock-list'), 'store-portal-desktop-admin-restock.png');
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#tiger-store-orders'), 'store-portal-desktop-admin-orders.png');

  /* Gift receipt for the mug order. */
  await page.setViewportSize({ width: 1440, height: 1280 });
  await page.waitForTimeout(300);
  await page.locator('#tiger-store-orders tr[data-order-id="TSO-DEMO-3"] [data-action="tiger-store-gift-receipt"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.waitForTimeout(400);
  await shot('store-portal-desktop-gift-receipt.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.waitForTimeout(300);

  /* Desktop accounting: overview card, store & ads tab, and the store order book detail. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#books-store-card', { timeout: 15_000 });
  await page.waitForTimeout(600);
  await elShot(page.locator('#books-store-card'), 'store-portal-desktop-accounting-overview-card.png');
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/accounting/store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#books-store-summary', { timeout: 15_000 });
  await page.waitForTimeout(700);
  await shot('store-portal-desktop-accounting-store.png');
  await elShot(page.locator('#books-store-summary'), 'store-portal-desktop-accounting-store-summary.png');
  await elShot(page.locator('#books-ads-summary'), 'store-portal-desktop-accounting-ads-summary.png');
  await elShot(page.locator('#books-store-orders'), 'store-portal-desktop-accounting-store-orders.png');

  /* Partner view: the sold-out mug set shows the back-in-stock button. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'contractor';
    s.customerSession = '';
    s.staffSession = 'c-xp@tigermail.ca';
    s.staffContractorId = 'C-XP';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'c-xp@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'c-xp@tigermail.ca', name: 'Jo Partner' };
    s.staffAccounts = [];
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-tools', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#tiger-store-credit'), 'store-portal-desktop-credit-partner.png');
  await page.locator('#ts-cat-btn-Mugs').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Mugs', null, { timeout: 10_000 });
  await page.waitForTimeout(450);
  await elShot(page.locator('[data-store-cat="Mugs"]'), 'store-portal-desktop-back-in-stock.png');
  await page.locator('#ts-store-clear').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'All', null, { timeout: 10_000 });
  await page.waitForTimeout(300);

  /* Partner scans a gift card QR link: claim page before and after adding credit. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/gift-card/TSG-DEMO-50CD-EF78-GH90`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#gift-card-claim', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#gift-card-claim'), 'store-portal-desktop-gift-claim.png');
  await page.locator('#ts-gift-claim-btn').click();
  await page.waitForFunction(() => document.getElementById('gift-card-claim')?.dataset.giftStatus === 'claimed', null, { timeout: 10_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#gift-card-claim'), 'store-portal-desktop-gift-claimed.png');

  /* Partner advertising page: active tier, builder with uploads, preview, and the ad on the Welcome page. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#advertising-builder', { timeout: 15_000 });
  await page.waitForTimeout(500);
  await shot('store-portal-desktop-advertising.png');
  await elShot(page.locator('#advertising-builder'), 'store-portal-desktop-advertising-builder.png');
  await elShot(page.locator('#advertising-preview'), 'store-portal-desktop-advertising-preview.png');
  for (const platform of ['facebook', 'instagram', 'tiktok', 'amazon']) {
    await elShot(page.locator(`#advertising-preview .ts-ad-platform[data-platform="${platform}"]`), `store-portal-desktop-ad-${platform}.png`);
  }
  await page.goto(`${TARGET}#/welcome`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('.ts-ad-shell[data-ad-shell-page="welcome"] .ts-ad-card', { timeout: 15_000 });
  await page.waitForTimeout(500);
  await elShot(page.locator('.ts-ad-shell[data-ad-shell-page="welcome"]'), 'store-portal-desktop-ad-welcome.png');
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin'; s.customerSession = ''; s.staffSession = ''; s.staffContractorId = null;
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'store-owner@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'store-owner@tigermail.ca', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#advertising-books', { timeout: 15_000 });
  await page.waitForTimeout(500);
  await elShot(page.locator('#advertising-books'), 'store-portal-desktop-advertising-books.png');

  /* Partner opens the tracking page from a mailed order link. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store-track/TSO-DEMO-1`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-track', { timeout: 15_000 });
  await page.waitForTimeout(500);
  await elShot(page.locator('#tiger-store-track'), 'store-portal-desktop-track-order.png');
  await page.goto(`${TARGET}#/tiger-store-track`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-track[data-lookup="1"]', { timeout: 15_000 });
  await page.fill('#ts-lookup-order', 'TSO-DEMO-4');
  await page.fill('#ts-lookup-email', 'c-xp@tigermail.ca');
  await page.waitForTimeout(350);
  await elShot(page.locator('#tiger-store-track'), 'store-portal-desktop-track-lookup.png');

  /* Sales desk storefront so the shop tools sit at the top. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'sales';
    s.customerSession = '';
    s.staffSession = 'sales@tigermail.ca';
    s.staffContractorId = null;
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sales@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'sales@tigermail.ca', name: 'Sales Associate' };
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-tools', { timeout: 15_000 });
  await page.waitForTimeout(700);
  await shot('store-portal-desktop-shop.png');

  for (const [cat, name] of [['Safety', 'store-portal-desktop-shop-safety.png'], ['Mugs', 'store-portal-desktop-shop-mugs.png'], ['Devices', 'store-portal-desktop-shop-devices.png']]) {
    await page.locator(`#ts-cat-btn-${cat}`).click();
    await page.waitForFunction((c) => document.querySelector('#tiger-store-tools')?.dataset.cat === c, cat, { timeout: 10_000 });
    await page.waitForTimeout(350);
    await elShot(page.locator(`[data-store-cat="${cat}"]`), name);
  }
  await page.locator('#ts-store-clear').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'All', null, { timeout: 10_000 });
  await page.waitForTimeout(300);

  /* Product zoom on the mug with the TS logo. */
  await page.locator('[data-store-item="ts-mug"] [data-action="tiger-store-photo-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.waitForTimeout(700);
  console.log('ZOOMDBG', JSON.stringify(await page.evaluate(() => { const m = document.querySelector('#modal-root .modal'); if (!m) return null; const r = m.getBoundingClientRect(); return { cls: m.className, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), op: getComputedStyle(m).opacity }; })));
  await shot('store-portal-desktop-product-zoom.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  /* Cart with a gift-ready mug order. */
  await page.setViewportSize({ width: 1440, height: 1700 });
  await page.waitForTimeout(400);
  await page.locator('#ts-add-cash-ts-mug').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 10_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.selectOption('#ts-saved-address', 'TSA-DEMO-2');
  await page.waitForFunction(() => document.getElementById('ts-ship-street')?.value === '42 Tiger Mail Road', null, { timeout: 5_000 });
  await page.locator('#ts-gift-tick').check();
  await page.fill('#ts-gift-message', 'Happy holidays from the crew!');
  await page.fill('#ts-discount-code', 'crew10');
  await page.locator('#ts-discount-apply').click();
  await page.waitForFunction(() => {
    const t = document.getElementById('ts-cart-totals');
    return t?.dataset.code === 'CREW10' && t?.dataset.codeOk === '1' && t?.dataset.total === '16.2';
  }, null, { timeout: 5_000 });
  await page.evaluate(() => {
    const root = document.getElementById('modal-root');
    if (root) root.querySelectorAll('*').forEach((el) => { if (el.scrollTop) el.scrollTop = 0; });
  });
  await page.waitForTimeout(400);
  await shot('store-portal-desktop-cart.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.waitForTimeout(500);

  /* Store walkthrough step 2. */
  await page.locator('#ts-walkthrough-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#ts-walk')?.dataset.step === '2', null, { timeout: 10_000 });
  await page.waitForTimeout(250);
  await shot('store-portal-desktop-walkthrough.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  /* Phone screenshots. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-tools', { timeout: 15_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await shot('store-portal-phone-shop-top.png');
  await elShot(page.locator('#tiger-store-marketing'), 'store-portal-phone-marketing.png');
  await elShot(page.locator('#tiger-store-today-deals'), 'store-portal-phone-today-deals.png');
  await elShot(page.locator('#tiger-store-bestsellers'), 'store-portal-phone-bestsellers.png');
  await page.locator('#ts-cat-btn-Mugs').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'Mugs', null, { timeout: 10_000 });
  await page.waitForTimeout(350);
  await elShot(page.locator('[data-store-cat="Mugs"]'), 'store-portal-phone-shop-mugs.png');
  await page.locator('#ts-store-clear').click();
  await page.waitForFunction(() => document.querySelector('#tiger-store-tools')?.dataset.cat === 'All', null, { timeout: 10_000 });
  if ((await page.locator('#ts-cart-count').textContent()).trim() === '0') {
    await page.locator('#ts-add-cash-ts-mug').click();
    await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 10_000 });
  }
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.selectOption('#ts-saved-address', 'TSA-DEMO-2');
  await page.waitForFunction(() => document.getElementById('ts-ship-street')?.value === '42 Tiger Mail Road', null, { timeout: 5_000 });
  await page.evaluate(() => {
    const root = document.getElementById('modal-root');
    if (root) root.querySelectorAll('*').forEach((el) => { if (el.scrollTop) el.scrollTop = 0; });
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => { const m = document.querySelector('#modal-root .modal'); if (m) m.scrollTop = 0; });
  await page.waitForTimeout(120);
  await shot('store-portal-phone-cart.png');
  await page.evaluate(() => {
    const box = document.getElementById('ts-saved-address-box');
    if (box) box.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(350);
  await shot('store-portal-phone-cart-saved-address.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await page.locator('#ts-walkthrough-btn').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.waitForTimeout(300);
  await shot('store-portal-phone-walkthrough.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  /* Phone admin stock cards. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin';
    s.staffSession = '';
    s.staffContractorId = null;
    s.ownerEmail = 'store-owner@tigermail.ca';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'store-owner@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'store-owner@tigermail.ca', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-admin', { timeout: 15_000 });
  await page.waitForTimeout(600);
  await elShot(page.locator('#tiger-store-gift-cards'), 'store-portal-phone-gift-cards.png');
  await elShot(page.locator('#tiger-store-credits'), 'store-portal-phone-admin-credits.png');
  await elShot(page.locator('#tiger-store-books'), 'store-portal-phone-store-books.png');
  await page.locator('#ts-gift-buy-25').click();
  await page.waitForSelector('#modal-root .modal.ts-store-modal', { timeout: 10_000 });
  await page.waitForTimeout(450);
  await shot('store-portal-phone-gift-card-popup.png');
  await page.locator('#modal-root .modal [data-modal-close]').first().click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/accounting/store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#books-store-summary', { timeout: 15_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await shot('store-portal-phone-accounting-store.png');
  await elShot(page.locator('#books-store-summary'), 'store-portal-phone-accounting-store-summary.png');
  await elShot(page.locator('#books-ads-summary'), 'store-portal-phone-accounting-ads-summary.png');
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#books-store-card', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#books-store-card'), 'store-portal-phone-accounting-overview-card.png');
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-admin', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#tiger-store-low-stock'), 'store-portal-phone-admin-low-stock.png');
  await elShot(page.locator('#tiger-store-sales-summary'), 'store-portal-phone-admin-sales.png');
  await elShot(page.locator('#tiger-store-sales-customers'), 'store-portal-phone-admin-customers.png');
  await elShot(page.locator('#tiger-store-discounts'), 'store-portal-phone-admin-discounts.png');
  await elShot(page.locator('#tiger-store-monthly-report'), 'store-portal-phone-admin-monthly-report.png');
  await elShot(page.locator('#tiger-store-export'), 'store-portal-phone-admin-export.png');
  await loadImgs();
  const restorePhoneStock = await hideFixedBottom();
  await page.evaluate(() => {
    const el = document.getElementById('tiger-store-stock-history');
    const bar = document.querySelector('.topbar');
    const off = (bar ? bar.getBoundingClientRect().height : 0) + 14;
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off);
  });
  await page.waitForTimeout(450);
  await shot('store-portal-phone-admin-stock.png');
  await restorePhoneStock();
  await elShot(page.locator('#tiger-store-restock-list'), 'store-portal-phone-admin-restock.png');

  /* Phone gift card claim page as the partner. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'contractor';
    s.customerSession = '';
    s.staffSession = 'c-xp@tigermail.ca';
    s.staffContractorId = 'C-XP';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'c-xp@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'c-xp@tigermail.ca', name: 'Jo Partner' };
    s.staffAccounts = [];
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/gift-card/TSG-DEMO-100EF-GH12-IJ34`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#gift-card-claim', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#gift-card-claim'), 'store-portal-phone-gift-claim.png');

  /* Phone tracking page for a mailed order. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tiger-store-track/TSO-DEMO-1`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-track', { timeout: 15_000 });
  await page.waitForTimeout(500);
  await elShot(page.locator('#tiger-store-track'), 'store-portal-phone-track-order.png');
  await page.goto(`${TARGET}#/tiger-store-track`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#tiger-store-track[data-lookup="1"]', { timeout: 15_000 });
  await page.fill('#ts-lookup-order', 'TSO-DEMO-4');
  await page.fill('#ts-lookup-email', 'c-xp@tigermail.ca');
  await page.waitForTimeout(350);
  await elShot(page.locator('#tiger-store-track'), 'store-portal-phone-track-lookup.png');

  /* Phone advertising page as the paid partner. */
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'contractor';
    s.customerSession = '';
    s.staffSession = 'c-xp@tigermail.ca';
    s.staffContractorId = 'C-XP';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'c-xp@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'c-xp@tigermail.ca', name: 'Jo Partner' };
    s.staffAccounts = [];
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#advertising-builder', { timeout: 15_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await shot('store-portal-phone-advertising.png');
  await elShot(page.locator('#advertising-builder'), 'store-portal-phone-advertising-builder.png');
  await elShot(page.locator('#advertising-preview'), 'store-portal-phone-advertising-preview.png');
  for (const platform of ['facebook', 'instagram', 'tiktok', 'amazon']) {
    await elShot(page.locator(`#advertising-preview .ts-ad-platform[data-platform="${platform}"]`), `store-portal-phone-ad-${platform}.png`);
  }
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin'; s.customerSession = ''; s.staffSession = ''; s.staffContractorId = null;
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'store-owner@tigermail.ca' };
    s.profile = { ...(s.profile || {}), email: 'store-owner@tigermail.ca', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitApp();
  await page.waitForSelector('#advertising-books', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await elShot(page.locator('#advertising-books'), 'store-portal-phone-advertising-books.png');

  /* Contact sheet of every store product photo, including the new mugs and devices. */
  const photoDir = 'photos';
  const names = fs.readdirSync(photoDir).filter((f) => /^store-[\w-]+\.jpg$/.test(f)).sort();
  const photos = names.map((f) => ({ name: f.replace(/^store-|\.jpg$/g, ''), src: `file://${path.resolve(photoDir, f)}` }));
  const htmlPath = path.join(DIR, 'contact.html');
  fs.writeFileSync(htmlPath, `<html><body style="margin:0;padding:22px;background:#f6efe4;font-family:Arial,sans-serif;color:#2a170d">
    <h2 style="margin:0 0 4px">Tiger Striped Store product photos</h2>
    <div style="font-size:13px;color:#6b5a4a;margin-bottom:14px">${photos.length} photos in ./photos · new TS logo mugs and devices included</div>
    <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:10px">
      ${photos.map((p) => `<figure style="margin:0;background:#fff;border:1px solid #e2d3bf;border-radius:10px;padding:6px"><img src="${p.src}" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:6px;display:block"><figcaption style="font-size:11px;text-align:center;margin-top:4px;font-weight:700">${p.name}</figcaption></figure>`).join('')}
    </div></body></html>`);
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto(`file://${htmlPath}`, { waitUntil: 'load', timeout: 30_000 });
  await page.waitForTimeout(800);
  await shot('store-photos-contact-sheet.png', { fullPage: true });
  console.log('done', photos.length, 'photos');
} finally {
  await browser.close();
  stop();
}
