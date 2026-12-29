// Probe: drive one quote request with three trades through the real UI.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3571;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'demo-owner@tigermail.ca';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-demo-probe-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => process.stderr.write(d));
for (let i = 0; i < 80; i += 1) {
  try { const r = await fetch(TARGET); if (r.ok) break; } catch {}
  await sleep(150);
}
const now = Date.now();
const CUSTOMER = { id: 'CUS-KG', name: 'Kendall Grettum', email: 'kendall.grettum@example.com', phone: '403-555-0142', address: '112 Shannon Drive SE', city: 'Medicine Hat', postal: 'T1B 4G1', stage: 'new', createdAt: '2026-12-19' };
const PARTNER = { id: 'C-KG', name: 'Tyler Sullivan', company: 'Copper Ridge Exteriors', email: 'tyler@copperridge.example', phone: '403-555-0188', city: 'Medicine Hat', crew: 6, rating: 4.9, reviews: 48, jobsDone: 120, crews: ['Crew A'], crewTarget: 120, subscription: 'active', joined: '2024-03-02', trades: ['roofing', 'siding', 'eavestrough'], region: 'Medicine Hat', walletBalance: 50000, insurance: '2027-06-01', wcb: '2027-06-01', safety: '2027-06-01', testAccount: true };
const CREW = { id: 'STAFF-KG-MAYA', email: 'maya.chen@copperridge.example', name: 'Maya Chen', role: 'worker', refId: 'C-KG', crew: 'Crew A', appointed: '2025-05-02', active: true };

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERR', e.message); });
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

async function readState() {
  await page.waitForTimeout(250);
  return page.evaluate(async (k) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    const get = (key) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('kv')) return resolve(null);
            const g = db.transaction('kv', 'readonly').objectStore('kv').get(key);
            g.onsuccess = () => resolve(g.result || null);
            g.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1200);
      } catch { resolve(null); }
    });
    const [customers, workOrders, invoices] = await Promise.all([get('part:customers'), get('part:workOrders'), get('part:invoices')]);
    if (Array.isArray(customers) && customers.length) s.customers = customers;
    if (Array.isArray(workOrders)) s.roofing = { ...(s.roofing || {}), workOrders };
    if (Array.isArray(invoices)) s.invoices = invoices;
    return s;
  }, KEY);
}
async function writeState(fn) {
  await page.evaluate(({ k, src }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    // eslint-disable-next-line no-new-func
    new Function('s', src)(s);
    localStorage.setItem(k, JSON.stringify(s));
  }, { k: KEY, src: `(${fn.toString()})(s)` });
}
async function setRole(role, extra = {}) {
  const full = await readState();
  full.alerts = [];
  full.adminView = null;
  full.customerSession = '';
  full.staffSession = '';
  full.staffContractorId = null;
  full.auth = { ...(full.auth || {}), onboarded: true, signedOut: false, loginDue: false };
  full.version = 15;
  full.cleanSlate = true;
  if (role === 'admin') {
    full.role = 'admin'; full.auth.email = extra.owner; full.profile = { ...(full.profile || {}), email: extra.owner, name: 'Sunny Okafor' }; full.ownerEmail = extra.owner; full.ownerName = 'Sunny Okafor';
  } else if (role === 'customer') {
    full.role = 'customer'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name }; full.customerSession = extra.email;
  } else if (role === 'contractor') {
    full.role = 'contractor'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name, company: extra.company }; full.staffSession = extra.email; full.staffContractorId = extra.id;
  } else if (role === 'worker') {
    full.role = 'worker'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name, company: extra.company }; full.staffSession = extra.email; full.staffContractorId = extra.id;
  }
  await page.evaluate(({ k, full }) => { localStorage.setItem(k, JSON.stringify(full)); }, { k: KEY, full });
}
async function go(route) {
  const full = await readState();
  full.version = 15;
  full.cleanSlate = true;
  await page.evaluate(({ k, full, r }) => { localStorage.setItem(k, JSON.stringify(full)); location.hash = `#${r}`; location.reload(); }, { k: KEY, full, r: route });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
  await page.waitForTimeout(600);
}
async function text() { return (await page.locator('#app').innerText()).replace(/\s+/g, ' '); }
async function clickAction(action, id = '') {
  const sel = id ? `[data-action="${action}"][data-id="${id}"]` : `[data-action="${action}"]`;
  await page.locator(sel).first().click();
  await page.waitForTimeout(500);
}
async function submitModal(action) {
  await page.locator(`form[data-action="${action}"] button[type="submit"]`).click();
  await page.waitForTimeout(700);
}

try {
  // Seed clean office.
  await page.evaluate(async ({ k, owner, customer, partner, crew, now }) => {
    const base = JSON.parse(localStorage.getItem(k) || '{}');
    const s = base;
    s.version = 15; s.cleanSlate = true; s.role = 'admin';
    s.auth = { onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { email: owner, name: 'Sunny Okafor' };
    s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
    s.staffSession = ''; s.staffContractorId = null; s.customerSession = '';
    s.customers = [customer];
    s.roofing = { ...(s.roofing || {}), workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], emails: [], safetySignoffs: [], dailyProgress: [], contractors: [partner], salesStaff: [{ id: 'S-01', name: 'Test Sales 1', email: 'test.sales1@tigerstriped.ca', phone: '780-555-0101', region: 'Medicine Hat', active: true }], payouts: [], xpSpend: [], xpEarn: [
      { id: 'XPE-P', kind: 'partner', partnerId: partner.id, crew: '', crewKey: '', area: 'store', action: 'buy', refId: 'prior', name: 'Prior store purchase', amount: 20000, xp: 6000, at: new Date(now).toISOString() },
      { id: 'XPE-C', kind: 'crew', partnerId: partner.id, crew: 'Crew A', crewKey: 'crew a', area: 'store', action: 'buy', refId: 'prior', name: 'Prior store purchase', amount: 20000, xp: 6000, at: new Date(now).toISOString() }
    ], reviews: [], watchlist: [] };
    s.staffAccounts = [crew];
    s.invoices = []; s.escrows = []; s.purchaseOrders = [];
    s.accounting = { ...(s.accounting || {}), supplierPayments: [] };
    s.store = { funds: 500000, city: 'Medicine Hat', owned: [] };
    s.alerts = []; s.audit = [];
    localStorage.setItem(k, JSON.stringify(s));
    await new Promise((resolve) => { const req = indexedDB.deleteDatabase('tsf-demo-store'); req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve; });
  }, { k: KEY, owner: OWNER, customer: CUSTOMER, partner: PARTNER, crew: CREW, now });
  await go('/customer');
  console.log('customer page:', (await text()).slice(0, 200));

  // Customer requests quote with 3 trades.
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  await go('/quote');
  await page.fill('#q-phone', CUSTOMER.phone);
  await page.fill('#q-address', `${CUSTOMER.address}, ${CUSTOMER.city}`);
  await page.fill('#q-desc', 'Roof replacement, new siding and eavestrough on the house. Please measure and quote all three.');
  for (const t of ['Roofing', 'Siding', 'Windows & doors']) {
    const box = page.locator(`input[name="q-trade"][value="${t}"]`);
    if (!(await box.isChecked())) await box.check();
  }
  for (const t of ['Masonry stone', 'Solar PV', 'Heating & cooling', 'Electrical', 'Plumbing', 'Steamfitting', 'Carpentry', 'Drywall', 'Welding', 'Eavestrough', 'Painting', 'Insulation & air sealing', 'Concrete flatwork']) {
    const box = page.locator(`input[name="q-trade"][value="${t}"]`);
    if (await box.isChecked()) await box.uncheck();
  }
  await page.locator('form[data-action="quote-submit"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  let st = await readState();
  console.log('requests:', st.roofing.quoteRequests.map((q) => `${q.id}:${q.trade}:${q.status}`).join(' | '));
  console.log('after request text:', (await text()).slice(0, 300));

  // Office estimates each request.
  await setRole('admin', { owner: OWNER });
  const prices = { Roofing: 28500, Siding: 16400, 'Windows & doors': 6900 };
  const areas = { Roofing: 2400, Siding: 1800, 'Windows & doors': 8 };
  for (const req of st.roofing.quoteRequests) {
    await go('/quotes');
    console.log('quotes page has request?', (await text()).includes(req.id));
    const deckCta = page.locator(`.deck-card[data-qr-estimate="${req.id}"] .deck-cta`).first();
    if (await deckCta.count()) await deckCta.click();
    else await page.locator(`button[data-qr-estimate="${req.id}"]`).first().evaluate((el) => el.click());
    await page.waitForTimeout(1000);
    console.log('estimator opened for', req.trade, 'url', page.url());
    await page.fill('[data-est-field="address"]', CUSTOMER.address);
    await page.fill('[data-est-field="city"]', CUSTOMER.city);
    await page.fill('[data-est-field="postal"]', CUSTOMER.postal);
    await page.fill('[data-est-field="areaSqft"]', String(areas[req.trade]));
    await page.waitForTimeout(200);
    const priceInput = page.locator('[data-est-quote-price]');
    await priceInput.fill(String(prices[req.trade]));
    await priceInput.blur();
    await page.waitForTimeout(300);
    console.log('price shown:', (await page.locator('[data-est-summary] .num').first().innerText().catch(() => '?')));
    await page.locator('[data-est-send]').click();
    await page.waitForTimeout(1000);
    st = await readState();
    const est = st.roofing.estimates.find((e) => e.requestId === req.id);
    const wo = st.roofing.workOrders.find((w) => w.estimateId === est?.id);
    console.log('sent', req.trade, 'est', est?.id, 'quote', est?.quoteId, 'wo', wo?.id, 'price', est?.estimate, 'status', wo?.status);
  }
  st = await readState();
  console.log('estimates:', st.roofing.estimates.map((e) => `${e.id}:${e.trade}:${e.estimate}:${e.quoteId}:${e.woId}`).join(' | '));
  console.log('workOrders:', st.roofing.workOrders.map((w) => `${w.id}:${w.trade}:${w.status}:${w.estimate}`).join(' | '));

  // Customer accepts each quote.
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  console.log('after setRole local:', await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k) || '{}'); return { role: s.role, version: s.version, email: s.auth?.email, cust: s.customerSession }; }, KEY));
  for (const est of st.roofing.estimates) {
    await go('/customer-estimates');
    console.log('after go local:', await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k) || '{}'); return { role: s.role, version: s.version, email: s.auth?.email, cust: s.customerSession }; }, KEY));
    console.log('cust estimates page:', est.id, est.customerEmail, (await text()).slice(0, 500));
    const btn = page.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${est.id}"]`).first();
    await btn.waitFor({ timeout: 10000 });
    await btn.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    await page.locator('#cst-est-agree').check();
    await page.locator('#cst-est-name').fill(CUSTOMER.name);
    await page.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
    await page.waitForTimeout(900);
    console.log('accepted', est.trade);
  }
  st = await readState();
  console.log('after accept:', st.roofing.workOrders.map((w) => `${w.id}:${w.status}:accepted=${Boolean(w.quoteAcceptedAt)}`).join(' | '));

  // Office posts each job to auction.
  await setRole('admin', { owner: OWNER });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go(`/job/${w.id}`);
    const post = page.locator('[data-action="wo-send-auction"]:visible').first();
    console.log('post button for', w.id, await post.count());
    await post.click();
    await page.waitForTimeout(900);
  }
  st = await readState();
  console.log('after post:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:${w.status}:auction=${w.auction?.status}:listed=${w.auction?.listedPerBundle}:reserve=${w.auction?.reservePerBundle}`).join(' | '));

  // Partner bids each job.
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go(`/job/${w.id}`);
    const bidBtn = page.locator('[data-action="bid-open"]:visible').first();
    console.log('bid button for', w.id, await bidBtn.count());
    await bidBtn.click();
    await page.waitForSelector('#bid-amount', { timeout: 10000 });
    const reserve = Number(w.auction?.reservePerBundle) || 50;
    const listed = Number(w.auction?.listedPerBundle) || reserve;
    const bid = Math.max(reserve, Math.round((reserve + (listed - reserve) * 0.25) * 100) / 100);
    await page.fill('#bid-amount', String(bid));
    if (await page.locator('#bid-crew').count()) await page.fill('#bid-crew', '6');
    if (await page.locator('#bid-crew-name').count()) { const sel = page.locator('#bid-crew-name'); const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => e.value)); if (opts.includes('Crew A')) await sel.selectOption('Crew A'); else if (opts.length) await sel.selectOption(opts[0]); }
    await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
    console.log('bid', w.id, bid);
  }
  st = await readState();
  console.log('after bids:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:bids=${w.auction?.bids?.length}:winner=${w.auction?.winnerId}`).join(' | '));

  // Office awards each job.
  await setRole('admin', { owner: OWNER });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go(`/job/${w.id}`);
    const award = page.locator('[data-action="award-job"]:visible').first();
    await award.waitFor({ timeout: 10000 }).catch(() => {});
    console.log('award button for', w.id, await award.count());
    await award.click();
    await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10000 });
    await page.locator('form[data-action="award-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }
  st = await readState();
  console.log('after award:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:${w.status}:winner=${w.auction?.winnerId}`).join(' | '));

  // Customer signs each contract.
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go('/customer-contracts');
    const sign = page.locator(`[data-action="contract-sign-open"][data-id="${w.id}"]`).first();
    console.log('contract sign button for', w.id, await sign.count());
    await sign.click();
    await page.waitForSelector('#ctr-agree', { timeout: 10000 });
    await page.locator('#ctr-agree').check();
    await page.locator('#ctr-name').fill(CUSTOMER.name);
    await page.locator('form[data-action="contract-sign"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
    console.log('signed contract', w.id);
  }
  st = await readState();
  console.log('after contract:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:contract=${Boolean(w.contract?.signedAt)}`).join(' | '));

  // Office issues invoice and funds escrow, pays supplier, releases material.
  await setRole('admin', { owner: OWNER });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go(`/job/${w.id}`);
    const matBtn = page.locator('[data-action="job-material-order"]:visible').first();
    if (await matBtn.count()) { await matBtn.click(); await page.waitForTimeout(900); }
    const invBtn = page.locator('[data-action="job-invoice"]:visible').first();
    await invBtn.waitFor({ timeout: 10000 }).catch(() => {});
    console.log('invoice button for', w.id, await invBtn.count());
    await invBtn.click();
    await page.waitForTimeout(700);
    // close invoice modal if open
    if (await page.locator('#modal-root .modal').count()) await page.locator('#modal-root .modal [data-modal-close], #modal-root .modal .modal-close').first().click().catch(() => {});
    await page.waitForTimeout(300);
    const payBtn = page.locator('[data-action="job-pay-customer"]:visible').first();
    console.log('pay escrow button for', w.id, await payBtn.count());
    await payBtn.click();
    await page.waitForTimeout(800);
    if (await page.locator('form[data-action="job-pay-customer-submit"]').count()) {
      await submitModal('job-pay-customer-submit');
    } else {
      console.log('no pay modal; modal text:', (await page.locator('#modal-root .modal').innerText().catch(() => '')).slice(0, 200));
    }
    await page.waitForTimeout(700);
    const supBtn = page.locator('[data-action="acct-supplier-open"]:visible').first();
    console.log('supplier button for', w.id, await supBtn.count());
    if (await supBtn.count()) {
      await supBtn.click();
      await page.waitForSelector('form[data-action="acct-supplier-submit"]', { timeout: 10000 });
      await submitModal('acct-supplier-submit');
    }
    await page.waitForTimeout(700);
    const relBtn = page.locator('[data-action="job-release-material"]:visible').first();
    console.log('release material button for', w.id, await relBtn.count());
    if (await relBtn.count()) { await relBtn.click(); await page.waitForTimeout(900); }
  }
  st = await readState();
  console.log('after money:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:inv=${st.invoices.find((i) => i.woId === w.id)?.status}:esc=${st.escrows.find((e) => e.woId === w.id)?.status}:matRel=${st.escrows.find((e) => e.woId === w.id)?.materialReleased}:matInv=${st.escrows.find((e) => e.woId === w.id)?.materialInvoice}`).join(' | '));
  console.log('supplierPayments:', (st.accounting?.supplierPayments || []).map((p) => `${p.woId}:${p.amount}`).join(' | '));
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    console.log('job material', w.id, 'materials', JSON.stringify(w.materials), 'matCost', JSON.stringify(w.matCost), 'estimate', w.estimate, 'POs', JSON.stringify((st.purchaseOrders || []).filter((p) => p.woId === w.id)));
    await go(`/job/${w.id}`);
    const pg = await text();
    const at = pg.indexOf('Only material');
    console.log('job text', w.id, pg.slice(Math.max(0, at - 100), at + 500));
  }

  // Partner signs agreement, safety, progress, complete.
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go(`/contractor-agreement/${w.id}`);
    const signForm = page.locator('form[data-action="contractor-contract-sign"]');
    const signBtn = page.locator('[data-action="contractor-sign-open"]:visible').first();
    await Promise.race([signForm.waitFor({ timeout: 10000 }).catch(() => {}), signBtn.waitFor({ timeout: 10000 }).catch(() => {})]);
    console.log('partner sign for', w.id, 'inline', await signForm.count(), 'button', await signBtn.count());
    if (await signBtn.count()) {
      await signBtn.click();
      await page.waitForSelector('#cctr-name', { timeout: 10000 });
    }
    if (await page.locator('#cctr-name').count()) {
      await page.fill('#cctr-name', PARTNER.name);
      await page.locator('#cctr-agree').check();
      await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').click();
      await page.waitForTimeout(900);
    }
    await go(`/job/${w.id}`);
    const safety = page.locator('[data-action="safety-open"]:visible').first();
    await safety.waitFor({ timeout: 10000 }).catch(() => {});
    console.log('safety button for', w.id, await safety.count());
    if (await safety.count()) {
      await safety.click();
      await page.waitForSelector('#saf-foreman-ack', { timeout: 10000 });
      await page.locator('#saf-foreman-ack').check();
      const row = page.locator('#saf-crew-lines [data-crew-row]').first();
      const key = await row.getAttribute('data-key');
      await page.fill(`#saf-crew-${key}-name`, 'Maya Chen');
      await page.fill(`#saf-crew-${key}-sig`, 'Maya Chen');
      await page.locator(`#saf-crew-${key}-read`).check();
      await page.locator('form[data-action="safety-crew-sign"] button[type="submit"]').click();
      await page.waitForTimeout(900);
    }
    const upd = page.locator('[data-action="job-customer-update-open"]:visible').first();
    console.log('update button for', w.id, await upd.count());
    if (await upd.count()) {
      await upd.click();
      await page.waitForSelector('#cu-pct', { timeout: 10000 });
      await page.fill('#cu-pct', '60');
      await page.fill('#cu-note', 'Crew started today and finished the first section. More tomorrow.');
      await page.locator('form[data-action="job-customer-update-save"] button[type="submit"]').click();
      await page.waitForTimeout(900);
    }
    const comp = page.locator('[data-action="job-complete-open"]:visible').first();
    console.log('complete button for', w.id, await comp.count());
    if (await comp.count()) {
      await comp.click();
      await page.waitForSelector('#jc-work', { timeout: 10000 });
      await page.locator('#jc-work').check();
      await page.locator('#jc-clean').check();
      await page.locator('#jc-walk').check();
      if (await page.locator('#jc-warranty').count()) {
        await page.locator('#jc-warranty').check();
        await page.fill('#jc-warranty-number', 'WR-2026-112');
      }
      await page.locator('form[data-action="job-complete"] button[type="submit"]').click();
      await page.waitForTimeout(1000);
    }
  }
  st = await readState();
  console.log('after crew:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:status=${w.status}:contractorContract=${Boolean(w.contractorContract?.signedAt)}:reported=${Boolean(w.reportedAt)}:complete=${Boolean(w.completionAcceptance)}`).join(' | '));

  // Office accepts for Tiger Striped, accepts for the customer, pays contractor.
  await setRole('admin', { owner: OWNER });
  for (const w of st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name)) {
    await go(`/job/${w.id}`);
    const off = page.locator('[data-action="escrow-office-accept-open"]:visible').first();
    await off.waitFor({ timeout: 8000 }).catch(() => {});
    console.log('office accept button for', w.id, await off.count());
    if (await off.count()) {
      await off.click();
      await page.waitForSelector('#eo-work', { timeout: 10000 });
      await page.locator('#eo-work').check();
      await page.locator('#eo-defects').check();
      await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
      await page.waitForTimeout(1000);
    }
    const cust = page.locator('[data-action="escrow-customer-accept-open"]:visible').first();
    await cust.waitFor({ timeout: 8000 }).catch(() => {});
    console.log('cust accept button for', w.id, await cust.count());
    if (await cust.count()) {
      await cust.click();
      await page.waitForSelector('#ec-agree', { timeout: 10000 });
      await page.fill('#ec-by', CUSTOMER.name);
      await page.locator('#ec-agree').check();
      await page.locator('form[data-action="escrow-customer-accept"] button[type="submit"]').click();
      await page.waitForTimeout(1000);
    }
    const pay = page.locator('[data-action="job-pay-contractor"]:visible').first();
    await pay.waitFor({ timeout: 8000 }).catch(() => {});
    console.log('pay contractor button for', w.id, await pay.count());
    if (await pay.count()) {
      await pay.click();
      await page.waitForSelector('form[data-action="job-pay-contractor-submit"]', { timeout: 10000 });
      await page.locator('form[data-action="job-pay-contractor-submit"] button[type="submit"]').click();
      await page.waitForTimeout(1200);
    }
  }
  st = await readState();
  console.log('FINAL:', st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name).map((w) => `${w.id}:status=${w.status}:paid=${Boolean(w.contractorPaidAt)}:inv=${st.invoices.find((i) => i.woId === w.id)?.status}:esc=${st.escrows.find((e) => e.woId === w.id)?.status}`).join(' | '));
  console.log('docs:', (st.roofing.documents || []).map((d) => `${d.woId}:${d.kind}:${d.name}`).join(' | ').slice(0, 1000));
  console.log('errors:', errors);
} finally {
  await browser.close();
  server.kill();
}
