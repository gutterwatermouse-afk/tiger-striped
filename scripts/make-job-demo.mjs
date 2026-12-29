// Full phone demo: 3 jobs for Kendall Grettum at 112 Shannon Drive SE, Medicine Hat.
// Drives the real UI, saves raw phone screenshots + metadata for the Python annotator.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import sharp from 'sharp';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3572;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'demo-owner@tigermail.ca';
const OUT = path.resolve('files/demo');
const RAW = path.join(OUT, 'raw');
fs.mkdirSync(RAW, { recursive: true });
for (const f of fs.readdirSync(RAW)) if (f.endsWith('.png')) fs.unlinkSync(path.join(RAW, f));
fs.mkdirSync(path.join(OUT, 'pdfs'), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, 'pdfs'))) fs.unlinkSync(path.join(OUT, 'pdfs', f));

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-job-demo-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => process.stderr.write(d));
for (let i = 0; i < 80; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }

const now = Date.now();
const CUSTOMER = { id: 'CUS-KG', name: 'Kendall Grettum', email: 'kendall.grettum@example.com', phone: '403-555-0142', address: '112 Shannon Drive SE', city: 'Medicine Hat', postal: 'T1B 4G1', stage: 'new', createdAt: '2026-12-19' };
const PARTNER = { id: 'C-KG', name: 'Tyler Sullivan', company: 'Copper Ridge Exteriors', email: 'tyler@copperridge.example', phone: '403-555-0188', city: 'Medicine Hat', crew: 6, rating: 4.9, reviews: 48, jobsDone: 120, crews: ['Crew A'], crewTarget: 120, subscription: 'active', joined: '2024-03-02', trades: ['roofing', 'siding', 'windows'], region: 'Medicine Hat', walletBalance: 50000, insurance: '2027-06-01', wcb: '2027-06-01', safety: '2027-06-01', testAccount: true };
const CREW = { id: 'STAFF-KG-MAYA', email: 'maya.chen@copperridge.example', name: 'Maya Chen', role: 'worker', refId: 'C-KG', crew: 'Crew A', appointed: '2025-05-02', active: true };
const TRADES = ['Roofing', 'Siding', 'Windows & doors'];
const AREAS = { Roofing: 2400, Siding: 1800, 'Windows & doors': 8 };
const TRADE_KEY = { Roofing: 'roofing', Siding: 'siding', 'Windows & doors': 'windows' };
const TRADE_LABEL = { roofing: 'Roofing', siding: 'Siding', windows: 'Windows & doors' };
const STAGE_NO = (n) => `Stage ${n}`;

const DPR = 2;
const shots = [];
let shotIndex = 0;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 58);
async function screenshotFull(outPath, full) {
  if (!full) { await page.screenshot({ path: outPath, fullPage: false }); return; }
  const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, document.documentElement.offsetHeight, document.body.offsetHeight));
  const maxCss = Math.floor(32600 / DPR);
  if (h <= maxCss) { await page.screenshot({ path: outPath, fullPage: true }); return; }
  const parts = [];
  const chunk = 12000;
  let y = 0;
  while (y < h) {
    const sh = Math.min(chunk, h - y);
    const buf = await page.screenshot({ fullPage: true, clip: { x: 0, y, width: 390, height: sh } });
    const meta = await sharp(buf).metadata();
    const w = meta.width || 390 * DPR;
    const ph = meta.height || sh * DPR;
    parts.push({ buf, w, h: ph, top: parts.reduce((sum, p) => sum + p.h, 0) });
    y += sh;
  }
  const width = parts[0]?.w || 390 * DPR;
  const height = parts.reduce((sum, p) => sum + p.h, 0);
  await sharp({ create: { width, height, channels: 3, background: '#000000' } })
    .composite(parts.map((p) => ({ input: p.buf, left: 0, top: p.top })))
    .png({ compressionLevel: 6 })
    .toFile(outPath);
}
async function cap(stage, title, desc, opts = {}) {
  shotIndex += 1;
  const file = `s${String(stage).padStart(3, '0')}-${String(shotIndex).padStart(3, '0')}-${slugify(title)}.png`;
  await page.waitForTimeout(opts.wait ?? 320);
  if (opts.waitSel) await page.waitForSelector(opts.waitSel, { timeout: 8000 }).catch(() => {});
  if (opts.scrollTo) { await page.locator(opts.scrollTo).first().scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(250); }
  let full = opts.fullPage !== false;
  try {
    await screenshotFull(path.join(RAW, file), full);
  } catch (err) {
    console.log('fullPage screenshot failed, using phone viewport:', title, err.message);
    await page.screenshot({ path: path.join(RAW, file), fullPage: false });
    full = false;
  }
  const route = await page.evaluate(() => location.hash).catch(() => '');
  shots.push({ stage, index: shotIndex, file, title, desc, overlay: opts.overlay || '', section: opts.section || 'Job walkthrough', role: opts.role || '', route });
  console.log(`SHOT ${shotIndex} [stage ${stage}] ${title}`);
}

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERR', e.message); });
await page.route('**/api/**', (r) => {
  const u = new URL(r.request().url());
  if (u.pathname === '/api/ads/tier/etransfer') {
    const body = JSON.parse(r.request().postData() || '{}');
    const at = new Date().toISOString();
    const exp = new Date(Date.now() + 365 * 864e5).toISOString();
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, verified: true, session: { id: 'et_demo_local', paymentId: 'ADPAY-ET-DEMO', contractorId: body.contractorId, advertiserKind: body.advertiserKind || 'partner', businessName: body.businessName || PARTNER.company, advertiserEmail: body.email || PARTNER.email, paidAt: at, expiresAt: exp, amountTotal: 2625, currency: 'cad', method: 'etransfer' } }) });
  }
  if (u.pathname === '/api/email') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"id":"msg_demo"}' });
  return r.abort();
});
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

async function readState() {
  await page.waitForTimeout(140);
  return page.evaluate(async (k) => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
    let s = JSON.parse(localStorage.getItem(k) || '{}');
    const hasLists = (Array.isArray(s.customers) && s.customers.length > 0)
      || (Array.isArray(s.roofing && s.roofing.workOrders) && s.roofing.workOrders.length > 0)
      || (Array.isArray(s.invoices) && s.invoices.length > 0);
    if (hasLists) return s;
    const quickRest = () => {
      const q = JSON.parse(localStorage.getItem(k) || '{}');
      return { ...q, customers: [], invoices: [], roofing: { ...(q.roofing || {}), workOrders: [] }, payroll: { ...(q.payroll || {}), employees: [] } };
    };
    for (let i = 0; i < 40; i += 1) {
      const rest = await get('state');
      if (rest && JSON.stringify(rest) === JSON.stringify(quickRest())) break;
      await pause(100);
    }
    await pause(600);
    s = JSON.parse(localStorage.getItem(k) || '{}');
    const again = (Array.isArray(s.customers) && s.customers.length > 0)
      || (Array.isArray(s.roofing && s.roofing.workOrders) && s.roofing.workOrders.length > 0);
    if (again) return s;
    const [customers, workOrders, invoices] = await Promise.all([get('part:customers'), get('part:workOrders'), get('part:invoices')]);
    if (Array.isArray(customers) && customers.length) s.customers = customers;
    if (Array.isArray(workOrders)) s.roofing = { ...(s.roofing || {}), workOrders };
    if (Array.isArray(invoices)) s.invoices = invoices;
    return s;
  }, KEY);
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
  } else if (role === 'public') {
    full.role = 'customer'; full.auth.signedOut = true; full.auth.email = ''; full.profile = { ...(full.profile || {}), email: '', name: '' };
  }
  await page.evaluate(({ k, full }) => { localStorage.setItem(k, JSON.stringify(full)); }, { k: KEY, full });
}
async function go(route) {
  const full = await readState();
  full.version = 15;
  full.cleanSlate = true;
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }),
    page.evaluate(({ k, full, r }) => { localStorage.setItem(k, JSON.stringify(full)); location.hash = `#${r}`; location.reload(); }, { k: KEY, full, r: route }),
  ]);
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => { document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open'); }).catch(() => {});
}
const text = async () => (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
const myJobs = (st) => st.roofing.workOrders.filter((x) => x.customerEmail === CUSTOMER.email || x.customer === CUSTOMER.name);
async function closeModal() {
  const btn = page.locator('#modal-root .modal [data-modal-close], #modal-root .modal .modal-close').first();
  if (await btn.count()) await btn.click().catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(250);
}

try {
  // ---------- Seed clean office + customer + partner + crew + XP ----------
  await page.evaluate(async ({ k, owner, customer, partner, crew, now }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    s.version = 15; s.cleanSlate = true; s.role = 'admin';
    s.auth = { onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { email: owner, name: 'Sunny Okafor' };
    s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
    s.staffSession = ''; s.staffContractorId = null; s.customerSession = '';
    s.customers = [customer];
    s.roofing = { ...(s.roofing || {}), workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], emails: [], safetySignoffs: [], dailyProgress: [], contractors: [partner], salesStaff: [{ id: 'S-01', name: 'Test Sales 1', email: 'test.sales1@tigerstriped.ca', phone: '780-555-0101', region: 'Medicine Hat', active: true }], payouts: [], xpSpend: [], xpEarn: [
      { id: 'XPE-P', kind: 'partner', partnerId: partner.id, crew: '', crewKey: '', area: 'store', action: 'buy', refId: 'prior', name: 'Prior store purchase', amount: 50000, xp: 120000, at: new Date(now).toISOString() },
      { id: 'XPE-C', kind: 'crew', partnerId: partner.id, crew: 'Crew A', crewKey: 'crew a', area: 'store', action: 'buy', refId: 'prior', name: 'Prior store purchase', amount: 50000, xp: 120000, at: new Date(now).toISOString() }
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
  await page.addStyleTag({ content: '.toasts{display:none!important} *{animation:none!important;transition:none!important}' }).catch(() => {});

  // ---------- STAGE 1: customer fills quote request ----------
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  await go('/quote');
  await page.fill('#q-phone', CUSTOMER.phone);
  await page.fill('#q-address', `${CUSTOMER.address}, ${CUSTOMER.city}`);
  await page.fill('#q-desc', 'Roof replacement, new siding and window replacement on the house. Please measure and quote all three.');
  for (const t of TRADES) {
    const box = page.locator(`input[name="q-trade"][value="${t}"]`);
    if (!(await box.isChecked())) await box.check();
  }
  for (const t of ['Masonry stone', 'Solar PV', 'Heating & cooling', 'Electrical', 'Plumbing', 'Steamfitting', 'Carpentry', 'Drywall', 'Welding', 'Eavestrough', 'Painting', 'Insulation & air sealing', 'Concrete flatwork']) {
    const box = page.locator(`input[name="q-trade"][value="${t}"]`);
    if (await box.isChecked()) await box.uncheck();
  }
  await cap(1, 'Stage 1: Customer requests a quote', 'Kendall Grettum opens the customer quote portal and asks Tiger Striped for three quotes at 112 Shannon Drive SE, Medicine Hat, Alberta: Roofing, Siding and Windows & doors.');
  await page.locator('form[data-action="quote-submit"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  let st = await readState();
  await cap(2, 'Stage 2: Three quote requests are created', 'One request splits into three separate quote requests. The customer sees a confirmation, and the office receives Q-2026-001 Roofing, Q-2026-002 Siding and Q-2026-003 Windows & doors.');

  // ---------- STAGE 3: office quote inbox ----------
  await setRole('admin', { owner: OWNER });
  await go('/quotes');
  await cap(3, 'Stage 3: Office opens the quote inbox', 'The office sees all three requests from Kendall Grettum in one inbox, each with a button to open the estimator.');
  const reqs = st.roofing.quoteRequests.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));

  // ---------- STAGES 4-6: office prices each request ----------
  const ests = [];
  let estStage = 4;
  for (const req of reqs) {
    const tradeLabel = TRADE_LABEL[req.trade] || req.trade;
    await go('/quotes');
    const deckCta = page.locator(`.deck-card[data-qr-estimate="${req.id}"] .deck-cta`).first();
    await deckCta.waitFor({ timeout: 10000 });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (await page.locator('[data-est-field="address"]').isVisible().catch(() => false)) break;
      if (attempt === 0) await deckCta.click({ timeout: 8000 }).catch(() => {});
      else await page.locator(`.deck-card[data-qr-estimate="${req.id}"] .deck-cta, button[data-qr-estimate="${req.id}"]`).first().evaluate((el) => el.click()).catch(() => {});
      await page.waitForTimeout(1000);
      console.log('EST OPEN', req.id, attempt + 1, 'hash=', await page.evaluate(() => location.hash).catch(() => ''), 'field=', await page.locator('[data-est-field="address"]').count().catch(() => 0));
    }
    await page.waitForSelector('[data-est-field="address"]', { timeout: 10000 });
    await page.fill('[data-est-field="address"]', CUSTOMER.address);
    await page.fill('[data-est-field="city"]', CUSTOMER.city);
    await page.fill('[data-est-field="postal"]', CUSTOMER.postal);
    await page.fill('[data-est-field="areaSqft"]', String(AREAS[tradeLabel]));
    await page.waitForTimeout(450);
    const quoted = (await page.locator('[data-est-summary] .card .num').first().innerText()).trim();
    await cap(estStage, `Stage ${estStage}: Office prices the ${tradeLabel} quote`, `The office measures the ${AREAS[tradeLabel]} ${tradeLabel === 'Windows & doors' ? 'windows' : 'sq ft'} at 112 Shannon Drive SE. The estimator prices the ${tradeLabel} quote at ${quoted} from the Medicine Hat rate and takeoff, then builds the quote and a draft work order.`);
    estStage += 1;
    await page.locator('[data-est-send]').click();
    await page.waitForTimeout(1000);
    st = await readState();
    const est = st.roofing.estimates.find((e) => e.requestId === req.id);
    ests.push(est);
  }
  st = await readState();
  const jobs = myJobs(st);
  console.log('created jobs', jobs.map((w) => `${w.id}:${w.trade}:${w.estimate}`).join(' | '));

  // ---------- STAGE 7: customer sees three quotes ----------
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  await go('/customer-estimates');
  await cap(7, 'Stage 7: Customer receives three quotes', 'Kendall Grettum sees three separate quotes in the customer portal: Roofing, Siding and Windows & doors. Each one shows the price and has an Accept button.');
  let custStage = 8;
  for (const est of ests) {
    await go('/customer-estimates');
    const btn = await page.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${est.id}"]:visible`).first();
    await btn.waitFor({ timeout: 10000 });
    await btn.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    await page.locator('#cst-est-agree').check();
    await page.locator('#cst-est-name').fill(CUSTOMER.name);
    await cap(custStage, `Stage ${custStage}: Customer accepts the ${TRADE_LABEL[est.trade]} quote`, `Kendall reads the ${TRADE_LABEL[est.trade]} quote, ticks that they agree, types their full name and signs electronically.`);
    custStage += 1;
    await page.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
    await page.waitForTimeout(900);
  }
  st = await readState();
  await cap(11, 'Stage 11: All three quotes accepted', 'All three quotes are signed. Tiger Striped now has three accepted jobs for Kendall Grettum at 112 Shannon Drive SE, ready for the auction.');

  // ---------- STAGE 12-15: office posts each job to auction ----------
  await setRole('admin', { owner: OWNER });
  await go(`/job/${jobs[0].id}`);
  await cap(12, 'Stage 12: Office reviews the signed job', 'The office opens the first signed job. The exact-order card shows every step that must happen next, starting with the auction.', { scrollTo: '.next-step' });
  let postStage = 13;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const post = page.locator('[data-action="wo-send-auction"]:visible').first();
    await post.waitFor({ timeout: 10000 });
    await post.click();
    await page.waitForTimeout(900);
    await cap(postStage, `Stage ${postStage}: Office posts the ${TRADE_LABEL[w.trade]} job to auction`, `Tiger Striped posts ${w.id} to the partner auction. Partners see the trade, address and listed rate, then place a bid for their crew.`, { scrollTo: '.next-step' });
    postStage += 1;
  }
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  await go('/auction-portal');
  await cap(16, 'Stage 16: Partner sees the open auctions', 'Copper Ridge Exteriors opens the partner auction portal and sees all three Kendall Grettum jobs open for bids: Roofing, Siding and Windows & doors.');
  let bidStage = 17;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const bidBtn = page.locator('[data-action="bid-open"]:visible').first();
    await bidBtn.waitFor({ timeout: 10000 });
    await bidBtn.click();
    await page.waitForSelector('#bid-amount', { timeout: 10000 });
    const reserve = Number(w.auction?.reservePerBundle) || 50;
    const listed = Number(w.auction?.listedPerBundle) || reserve;
    const bid = Math.max(reserve, Math.round((reserve + (listed - reserve) * 0.25) * 100) / 100);
    await page.fill('#bid-amount', String(bid));
    if (await page.locator('#bid-crew').count()) await page.fill('#bid-crew', '6');
    if (await page.locator('#bid-crew-name').count()) {
      const sel = page.locator('#bid-crew-name');
      const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => e.value));
      if (opts.includes('Crew A')) await sel.selectOption('Crew A'); else if (opts.length) await sel.selectOption(opts[0]);
    }
    await cap(bidStage, `Stage ${bidStage}: Partner bids on the ${TRADE_LABEL[w.trade]} job`, `Tyler Sullivan at Copper Ridge Exteriors enters a bid of $${bid} per unit for ${w.id} and assigns Crew A. The partner pays the bid fee from their wallet.`);
    bidStage += 1;
    await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }
  await go('/auction-portal');
  await cap(20, 'Stage 20: Bids are in on all three jobs', 'All three jobs now show Copper Ridge Exteriors as the leading bidder. The office can now close each auction and award the work.');
  // Office awards each job
  await setRole('admin', { owner: OWNER });
  let awardStage = 21;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const award = page.locator('[data-action="award-job"]:visible').first();
    await award.waitFor({ timeout: 10000 });
    await award.click();
    await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10000 });
    await cap(awardStage, `Stage ${awardStage}: Office awards the ${TRADE_LABEL[w.trade]} job`, `Tiger Striped closes the ${w.id} auction and awards the work to Copper Ridge Exteriors, the winning partner. The award receipt is filed automatically.`);
    awardStage += 1;
    await page.locator('form[data-action="award-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }
  st = await readState();
  // Customer signs contracts
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  let ctrStage = 24;
  for (const w of jobs) {
    await go('/customer-contracts');
    await page.waitForTimeout(400);
    const sign = page.locator(`[data-action="contract-sign-open"][data-id="${w.id}"]:visible`).first();
    await sign.waitFor({ timeout: 10000 });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (await page.locator('#ctr-agree').isVisible().catch(() => false)) break;
      await page.evaluate(() => { document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open'); }).catch(() => {});
      if (attempt === 0) await sign.click({ timeout: 5000 }).catch(() => {});
      else await sign.evaluate((el) => el.click()).catch(() => {});
      await page.waitForTimeout(700);
      console.log('CONTRACT OPEN', w.id, attempt + 1, 'form=', await page.locator('#ctr-agree').isVisible().catch(() => false), 'ctr=', await page.locator('#ctr-agree').count().catch(() => 0), 'modal=', await page.locator('#modal-root .modal').count().catch(() => 0), 'cut=', await page.locator('#celebration-cut').count().catch(() => 0), 'toast=', (await page.locator('.toasts').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120));
    }
    await page.waitForSelector('#ctr-agree', { timeout: 10000 });
    await page.locator('#ctr-agree').check();
    await page.locator('#ctr-name').fill(CUSTOMER.name);
    await cap(ctrStage, `Stage ${ctrStage}: Customer signs the ${TRADE_LABEL[w.trade]} contract`, `Kendall Grettum signs the customer agreement for ${w.id}. The signed contract is stored in Documents and locks the scope and price.`);
    ctrStage += 1;
    await page.locator('form[data-action="contract-sign"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }
  st = await readState();

  // ---------- STAGE 27-29: QR codes on the job ----------
  await setRole('admin', { owner: OWNER });
  await go(`/job/${jobs[0].id}`);
  await cap(27, 'Stage 27: Office opens the job page and its QR codes', 'Every job has QR codes for the job file, crew check-in, customer review and neighbour referrals. Partners and crews scan the code on their own signed-in phone.', { scrollTo: '.qr-row' });
  const qrJob = page.locator('[data-action="qr-job"]:visible').first();
  await qrJob.scrollIntoViewIfNeeded().catch(() => {});
  if (await qrJob.count()) {
    await qrJob.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    await cap(28, 'Stage 28: Job QR code card', 'Scanning the job QR code opens this job on the partner or crew phone: progress, photos, safety papers and documents.', { fullPage: false });
    await closeModal();
  }
  const qrCheck = page.locator('[data-action="qr-checkin"]:visible').first();
  if (await qrCheck.count()) {
    await qrCheck.scrollIntoViewIfNeeded().catch(() => {});
    await qrCheck.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    await cap(29, 'Stage 29: Crew check-in QR code card', 'The crew scans this check-in QR code at 112 Shannon Drive SE, taps "I\'m on site" once, and the arrival time is stamped on the job for the office.', { fullPage: false });
    await closeModal();
  }

  // ---------- STAGES 30-42: material orders, invoices, escrow, supplier, release ----------
  let matStage = 30;
  // Issue material orders first for each job (so supplier invoice exists).
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const matBtn = page.locator('[data-action="job-material-order"]:visible').first();
    if (await matBtn.count()) { await matBtn.click(); await page.waitForTimeout(900); }
  }
  let invStage = 31;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const invBtn = page.locator('[data-action="job-invoice"]:visible').first();
    await invBtn.waitFor({ timeout: 10000 }).catch(() => {});
    if (!(await invBtn.count())) continue;
    await invBtn.click();
    await page.waitForTimeout(800);
    await cap(invStage, `Stage ${invStage}: Office issues the ${TRADE_LABEL[w.trade]} invoice`, `Tiger Striped raises the customer invoice for ${w.id}. The invoice PDF is filed automatically in Documents and is ready for the customer to pay into escrow.`, { fullPage: false });
    invStage += 1;
    if (await page.locator('#modal-root .modal').count()) await closeModal();
  }
  let payStage = 34;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const payBtn = page.locator('[data-action="job-pay-customer"]:visible').first();
    await payBtn.waitFor({ timeout: 10000 }).catch(() => {});
    if (!(await payBtn.count())) continue;
    await payBtn.click();
    await page.waitForTimeout(800);
    await cap(payStage, `Stage ${payStage}: Customer pays the ${TRADE_LABEL[w.trade]} invoice into escrow`, `Kendall Grettum pays the ${w.id} invoice into Tiger Striped escrow. The money is held for the job, not paid to Tiger Striped yet, and a receipt PDF is filed.`, { fullPage: false });
    payStage += 1;
    await page.locator('form[data-action="job-pay-customer-submit"] button[type="submit"]').click();
    await page.waitForTimeout(900);
  }
  await go('/escrow-register');
  await cap(37, 'Stage 37: Escrow register holds all three payments', 'The office escrow register shows the customer money held for all three jobs. Material money can leave escrow only after Tiger Striped pays the supplier invoice in full.');
  let supStage = 38;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const supBtn = page.locator('[data-action="acct-supplier-open"]:visible').first();
    await supBtn.waitFor({ timeout: 10000 }).catch(() => {});
    if (!(await supBtn.count())) continue;
    await supBtn.click();
    await page.waitForSelector('form[data-action="acct-supplier-submit"]', { timeout: 10000 });
    await cap(supStage, `Stage ${supStage}: Office pays the ${TRADE_LABEL[w.trade]} supplier`, `Tiger Striped pays the supplier invoice for ${w.id} from company funds. This unlocks the exact material cost from escrow.`, { fullPage: false });
    supStage += 1;
    await page.locator('form[data-action="acct-supplier-submit"] button[type="submit"]').click();
    await page.waitForTimeout(900);
  }
  let relStage = 41;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const relBtn = page.locator('[data-action="job-release-material"]:visible').first();
    await relBtn.waitFor({ timeout: 10000 }).catch(() => {});
    if (await relBtn.count()) { await relBtn.click(); await page.waitForTimeout(900); }
    await cap(relStage, `Stage ${relStage}: Exact material cost releases from escrow`, `Only the supplier invoice amount for ${w.id} leaves escrow to reimburse Tiger Striped. The rest of the customer money stays held until the job is finished and accepted.`, { scrollTo: '.next-step' });
    relStage += 1;
  }
  await go('/purchase-orders');
  await cap(44, 'Stage 44: Purchase orders and supplier invoices on file', 'Every material order, supplier invoice and payment is recorded automatically in the accounting books, linked to its job and purchase order.');

  // ---------- STAGES 45-47: partner signs agreement ----------
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  let agrStage = 45;
  for (const w of jobs) {
    await go(`/contractor-agreement/${w.id}`);
    const signForm = page.locator('form[data-action="contractor-contract-sign"]');
    const signBtn = page.locator('[data-action="contractor-sign-open"]:visible').first();
    await Promise.race([signForm.waitFor({ timeout: 10000 }).catch(() => {}), signBtn.waitFor({ timeout: 10000 }).catch(() => {})]);
    if (await signBtn.count()) { await signBtn.click(); await page.waitForSelector('#cctr-name', { timeout: 10000 }); }
    if (await page.locator('#cctr-name').count()) {
      await page.fill('#cctr-name', PARTNER.name);
      await page.locator('#cctr-agree').check();
    }
    await cap(agrStage, `Stage ${agrStage}: Partner signs the ${TRADE_LABEL[w.trade]} agreement`, `Copper Ridge Exteriors signs the labour and installation agreement for ${w.id}. The labour price is locked at the winning bid and the signed agreement is filed.`, { fullPage: false });
    agrStage += 1;
    if (await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').count()) {
      await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').click();
      await page.waitForTimeout(1000);
    }
  }
  st = await readState();

  // ---------- Worker: safety sign-off, QR check-in, progress, complete ----------
  await setRole('worker', { email: CREW.email, name: CREW.name, company: PARTNER.company, id: PARTNER.id });
  let safStage = 48;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const safety = page.locator('[data-action="safety-open"]:visible').first();
    await safety.waitFor({ timeout: 10000 }).catch(() => {});
    if (!(await safety.count())) continue;
    await safety.click();
    await page.waitForSelector('#saf-foreman-ack', { timeout: 10000 });
    await page.locator('#saf-foreman-ack').check();
    const row = page.locator('#saf-crew-lines [data-crew-row]').first();
    const key = await row.getAttribute('data-key');
    await page.fill(`#saf-crew-${key}-name`, CREW.name);
    await page.fill(`#saf-crew-${key}-sig`, CREW.name);
    await page.locator(`#saf-crew-${key}-read`).check();
    await cap(safStage, `Stage ${safStage}: Crew signs the ${TRADE_LABEL[w.trade]} safety papers`, `Maya Chen signs the day's fall protection and site safety plan for ${w.id}. No work starts until the crew safety sign-off is signed.`, { fullPage: false });
    safStage += 1;
    await page.locator('form[data-action="safety-crew-sign"] button[type="submit"]').click();
    await page.waitForTimeout(900);
  }
  let chkStage = 51;
  for (const w of jobs) {
    await go(`/checkin/${w.id}`);
    await cap(chkStage, `Stage ${chkStage}: Crew checks in on site with the QR code`, `The check-in QR code opens ${w.id} on Maya Chen's phone. The crew taps once and the arrival time is stamped on the job for the office.`, { wait: 500 });
    const form = page.locator('form[data-action="site-checkin-submit"]');
    if (await form.count()) {
      if (await page.locator('#sc-name').count()) await page.fill('#sc-name', CREW.name);
      if (await page.locator('#sc-crew').count()) await page.fill('#sc-crew', 'Crew A');
      if (await page.locator('#sc-note').count()) await page.fill('#sc-note', 'On site 7:10, materials on site');
      await form.locator('button[type="submit"]').click();
      await page.waitForTimeout(800);
    }
    chkStage += 1;
  }
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  let updStage = 54;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const upd = page.locator('[data-action="job-customer-update-open"]:visible').first();
    await upd.waitFor({ timeout: 10000 }).catch(() => {});
    if (!(await upd.count())) continue;
    await upd.click();
    await page.waitForSelector('#cu-pct', { timeout: 10000 });
    await page.fill('#cu-pct', '60');
    await page.fill('#cu-note', 'Crew started today and finished the first section. More tomorrow.');
    await cap(updStage, `Stage ${updStage}: Crew sends the ${TRADE_LABEL[w.trade]} progress update`, `Maya Chen posts a 60% progress update with a note for ${w.id}. Kendall sees the update in the customer portal as the work runs.`, { fullPage: false });
    updStage += 1;
    await page.locator('form[data-action="job-customer-update-save"] button[type="submit"]').click();
    await page.waitForTimeout(900);
  }
  let compStage = 57;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const comp = page.locator('[data-action="job-complete-open"]:visible').first();
    await comp.waitFor({ timeout: 10000 }).catch(() => {});
    if (!(await comp.count())) continue;
    await comp.click();
    await page.waitForSelector('#jc-work', { timeout: 10000 });
    await page.locator('#jc-work').check();
    await page.locator('#jc-clean').check();
    await page.locator('#jc-walk').check();
    if (await page.locator('#jc-warranty').count()) {
      await page.locator('#jc-warranty').check();
      await page.fill('#jc-warranty-number', 'WR-2026-112');
    }
    await cap(compStage, `Stage ${compStage}: Crew signs the ${TRADE_LABEL[w.trade]} job complete`, `Maya Chen confirms the work is done, the site is clean and the walk-through is finished for ${w.id}. The completion checklists and warranty are recorded.`);
    compStage += 1;
    await page.locator('form[data-action="job-complete"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }
  st = await readState();

  // ---------- Office accepts for Tiger Striped, customer accepts, pays contractor ----------
  await setRole('admin', { owner: OWNER });
  let offStage = 60;
  let custAccStage = 63;
  let payContractorStage = 66;
  for (const w of jobs) {
    await go(`/job/${w.id}`);
    const off = page.locator('[data-action="escrow-office-accept-open"]:visible').first();
    await off.waitFor({ timeout: 10000 }).catch(() => {});
    if (await off.count()) {
      await off.click();
      await page.waitForSelector('#eo-work', { timeout: 10000 });
      await page.locator('#eo-work').check();
      await page.locator('#eo-defects').check();
      await cap(offStage, `Stage ${offStage}: Tiger Striped accepts the ${TRADE_LABEL[w.trade]} work`, `The office inspects ${w.id}, confirms the work is complete and signs the Tiger Striped acceptance for the finished job.`);
      offStage += 1;
      await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
      await page.waitForTimeout(1000);
    }
    const cust = page.locator('[data-action="escrow-customer-accept-open"]:visible').first();
    await cust.waitFor({ timeout: 10000 }).catch(() => {});
    if (await cust.count()) {
      await cust.click();
      await page.waitForSelector('#ec-agree', { timeout: 10000 });
      await page.fill('#ec-by', CUSTOMER.name);
      await page.locator('#ec-agree').check();
      await cap(custAccStage, `Stage ${custAccStage}: Customer accepts the finished ${TRADE_LABEL[w.trade]} work`, `Kendall Grettum accepts the finished ${w.id} work in the customer portal. Both sides have now accepted, so the completion balance can leave escrow.`);
      custAccStage += 1;
      await page.locator('form[data-action="escrow-customer-accept"] button[type="submit"]').click();
      await page.waitForTimeout(1000);
    }
    const pay = page.locator('[data-action="job-pay-contractor"]:visible').first();
    await pay.waitFor({ timeout: 10000 }).catch(() => {});
    if (await pay.count()) {
      await pay.click();
      await page.waitForSelector('form[data-action="job-pay-contractor-submit"]', { timeout: 10000 });
      await cap(payContractorStage, `Stage ${payContractorStage}: Office pays the ${TRADE_LABEL[w.trade]} contractor`, `Tiger Striped releases the completion money from escrow and pays Copper Ridge Exteriors for ${w.id}. The customer's final receipt and the contractor payment receipt are filed.`);
      payContractorStage += 1;
      await page.locator('form[data-action="job-pay-contractor-submit"] button[type="submit"]').click();
      await page.waitForTimeout(1200);
    }
  }
  st = await readState();
  console.log('FINAL:', myJobs(st).map((w) => `${w.id}:status=${w.status}:paid=${Boolean(w.contractorPaidAt)}:inv=${st.invoices.find((i) => i.woId === w.id)?.status}:esc=${st.escrows.find((e) => e.woId === w.id)?.status}`).join(' | '));

  // ---------- STAGE 69: final job page + documents ----------
  await go(`/job/${jobs[0].id}`);
  await cap(69, 'Stage 69: Job closed and receipt filed', 'The first job is closed: completed, accepted by both sides, paid, and the final receipt is filed in Documents & invoices. The same happened for all three jobs.', { fullPage: false, scrollTo: '.next-step' });
  await go('/roofing-documents');
  await cap(70, 'Stage 70: Documents & invoices', 'Every signed contract, invoice, receipt, award receipt, purchase order and payment record is filed automatically for each job.', { fullPage: false });
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  await go('/customer-documents');
  await cap(71, 'Stage 71: Customer sees all final documents', 'Kendall Grettum opens the customer documents page and can download the final invoice and final receipt PDFs for all three jobs.', { fullPage: false });
  // Save all PDF docs for our jobs from state.
  st = await readState();
  const jobIds = new Set(jobs.map((w) => w.id));
  const savedPdfs = [];
  for (const d of st.roofing.documents || []) {
    if (!d || !jobIds.has(d.woId)) continue;
    const url = String(d.dataUrl || '');
    if (!url.startsWith('data:application/pdf;base64,')) continue;
    const name = String(d.name || d.fileName || 'document').replace(/[^A-Za-z0-9._ -]+/g, '').replace(/\s+/g, '-');
    const file = `${name}${name.toLowerCase().endsWith('.pdf') ? '' : '.pdf'}`;
    fs.writeFileSync(path.join(OUT, 'pdfs', file), Buffer.from(url.split(',')[1], 'base64'));
    savedPdfs.push({ job: d.woId, name: d.name, file, fileName: d.fileName || '', kind: d.kind || '' });
  }
  console.log('SAVED_PDFS', JSON.stringify(savedPdfs));

  // ---------- ACCOUNTING & BOOKS ----------
  await setRole('admin', { owner: OWNER });
  const acctPages = [
    ['overview', 'Accounting overview', 'Every customer escrow payment, supplier payment, material release, contractor payout, store order and ad payment posts itself into double-entry accounting. Nothing is typed in twice.'],
    ['store', 'Store & ads books', 'Store orders, gift cards, advertising tier payments and partner ad money post automatically to the same books as the jobs.'],
    ['banking', 'Banking and reconciliation', 'Money in and money out is matched to the bank feed. Escrow is separated from company cash, so customer money is never counted as revenue.'],
    ['cashflow', 'Cash flow', 'The cash flow forecast updates from open invoices, supplier bills, escrow releases and upcoming payouts.'],
    ['chart', 'Chart of accounts', 'Tiger Striped uses a standard double-entry chart of accounts: cash, escrow, receivables, payables, inventory, revenue, cost of sales and GST.'],
    ['journal', 'Journal entries', 'Every business event creates a balanced journal entry automatically: debit one account, credit another, with the job, invoice or payment linked.'],
    ['budgets', 'Budgets', 'Budgets compare planned spending and job costs against what actually happened in the books.'],
    ['overhead', 'Overhead and tax', 'Monthly overhead bills, owner salary, CRA set-aside and GST are calculated from the ledger automatically.'],
    ['pl', 'Profit and loss', 'The profit and loss statement is built from the ledger: revenue is recognised when invoiced, and material, labour and overhead costs are matched to the jobs.'],
    ['balance', 'Balance sheet', 'Assets, liabilities and equity are always in balance. Customer escrow money is a liability until it is earned or released.'],
    ['jobs', 'Job costing', 'Each job carries its own revenue, material cost, labour cost, supplier payments and profit. The three Kendall Grettum jobs are costed separately.'],
    ['financials', 'Job financials', 'Job financials show the sold price, material invoice, winning labour bid, holdback and margin for every job.'],
    ['close', 'Month-end close', 'Month-end checks the ledger, reconciles the bank, reviews holdbacks and closes the period.'],
    ['tax', 'GST and compliance', 'GST collected on sales and GST paid on purchases are tracked automatically, with the net remittance and filing dates.'],
    ['t5018', 'T5018 slips', 'Contractor payments are tracked by partner for T5018 reporting. Copper Ridge Exteriors payments are recorded automatically.'],
    ['statements', 'Customer statements', 'Each customer statement is built from invoices, receipts and open balances, including Kendall Grettum.'],
    ['exports', 'Export and email', 'Reports and spreadsheets export from the same ledger, ready for the accountant.'],
    ['loans', 'Loans and debt', 'Loan balances, payments, interest and principal are tracked as ledger accounts.'],
    ['spend', 'Trips and write-offs', 'Business expenses, trips and write-offs are captured with receipts and posted to the right accounts.'],
    ['sheets', 'Spreadsheets', 'Trade workbooks and accountant working papers are generated from the same ledger as the reports.'],
    ['meetings', 'Accountant meetings', 'The built-in accountant reviews the books, flags issues and keeps a record of each weekly review.'],
  ];
  let acctStage = 72;
  for (const [tab, label, exp] of acctPages) {
    await go(tab === 'overview' ? '/accounting' : `/accounting/${tab}`);
    await cap(acctStage, `Stage ${acctStage}: Books - ${label}`, exp, { section: 'Accounting & books', overlay: exp });
    acctStage += 1;
  }
  const extraBooks = [
    ['#/accounting-portal', 'Accounting portal', 'The accounting portal shows the live bookkeeping dashboard: money in, money out, taxes, job margins and alerts, all updated automatically.'],
    ['#/receipts', 'Receipts register', 'Every receipt - customer payments, supplier invoices, contractor payments, store orders and ad payments - is stored and matched to its ledger entry.'],
    ['#/escrow-register', 'Escrow register', 'The escrow register shows customer money held, material released, completion balance and refunds for every job.'],
    ['#/purchase-orders', 'Purchase orders', 'Purchase orders are generated from each job takeoff, sent to suppliers and matched to supplier invoices and payments.'],
    ['#/partner-money', 'Partner money', 'Partner money shows bid fees, wallets, earnings and payouts. Contractor payouts are posted automatically.'],
    ['#/partner-receipts', 'Partner receipts', 'Partner receipts keep the contractor payment receipts for every job, including Copper Ridge Exteriors.'],
  ];
  for (const [route, label, exp] of extraBooks) {
    await go(route.replace('#', ''));
    await cap(acctStage, `Stage ${acctStage}: Books - ${label}`, exp, { section: 'Accounting & books', overlay: exp });
    acctStage += 1;
  }

  // ---------- TIGER STRIPED STORE (crew XP, receipt, gift card QR, claim) ----------
  await setRole('worker', { email: CREW.email, name: CREW.name, company: PARTNER.company, id: PARTNER.id });
  await go('/tiger-store');
  await cap(acctStage, `Stage ${acctStage}: Tiger Striped Store for a crew member`, 'Maya Chen opens the Tiger Striped Store as a crew member. Her XP balance is shown at the top; she can buy items with XP or dollars.', { section: 'Tiger Striped Store', role: 'Maya Chen - Crew A' });
  let storeStage = acctStage + 1;
  // Select shirt with XP
  await page.selectOption('#ts-gender-ts-shirt', 'Female');
  await page.selectOption('#ts-size-ts-shirt', 'XL (16–18)');
  const addXp = page.locator('#ts-add-xp-ts-shirt');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if ((await page.locator('#ts-cart-count').innerText().catch(() => '')).trim() === '1') break;
    await addXp.scrollIntoViewIfNeeded().catch(() => {});
    if (attempt === 0) await addXp.click().catch(() => {});
    else await addXp.evaluate((el) => el.click()).catch(() => {});
    await page.waitForTimeout(600);
    console.log('STORE ADD', attempt + 1, 'cart=', (await page.locator('#ts-cart-count').innerText().catch(() => '')).trim(), 'toast=', (await page.locator('.toasts').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 180));
  }
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 10000 });
  await cap(storeStage, `Stage ${storeStage}: Crew adds an item with XP`, 'Maya Chen picks a Tiger striped shirt, chooses her size and adds it to the cart paying with XP. XP is earned from work and store purchases; spending it never lowers career XP.', { section: 'Tiger Striped Store', role: 'Maya Chen - Crew A' });
  storeStage += 1;
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.waitForTimeout(300);
  const ship = { '#ts-ship-name': 'Maya Chen', '#ts-ship-street': '112 Shannon Drive SE', '#ts-ship-city': 'Medicine Hat', '#ts-ship-province': 'AB', '#ts-ship-postal': 'T1B 4G1', '#ts-ship-phone': CUSTOMER.phone };
  for (const [sel, val] of Object.entries(ship)) if (await page.locator(sel).count()) await page.fill(sel, val);
  await cap(storeStage, `Stage ${storeStage}: Crew reviews the XP checkout`, 'The cart shows the shirt, the XP total and the delivery address. Placing the order spends the XP and creates the store order, stock record and receipt.', { section: 'Tiger Striped Store', fullPage: false, role: 'Maya Chen - Crew A' });
  storeStage += 1;
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(700);
  await cap(storeStage, `Stage ${storeStage}: Store order placed`, 'The XP order is placed. The office sees the order, the buyer sees the order row and the receipt is recorded automatically in the store books.', { section: 'Tiger Striped Store', role: 'Maya Chen - Crew A' });
  storeStage += 1;
  st = await readState();
  const storeOrders = st.tigerStore?.orders || [];
  const shirtOrder = storeOrders.find((o) => o.itemId === 'ts-shirt') || storeOrders[0];
  if (shirtOrder) {
    await go(`/tiger-store-track/${encodeURIComponent(shirtOrder.groupId || shirtOrder.id)}`);
    await cap(storeStage, `Stage ${storeStage}: Store order receipt and tracking`, `Order ${shirtOrder.id} shows the item, XP paid, delivery address and order status. The buyer can keep this receipt link and come back to check it.`, { section: 'Tiger Striped Store', role: 'Maya Chen - Crew A' });
    storeStage += 1;
  }
  await go('/tiger-store');
  const giftBtn = page.locator('#ts-gift-buy-25');
  await giftBtn.scrollIntoViewIfNeeded().catch(() => {});
  if (await giftBtn.count()) {
    await giftBtn.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    if (await page.locator('#gc-recipient').count()) await page.fill('#gc-recipient', 'kendall.grettum@tigermail.ca');
    if (await page.locator('#gc-pay-method').count()) await page.selectOption('#gc-pay-method', 'etransfer');
    await cap(storeStage, `Stage ${storeStage}: Crew buys a Tiger Striped gift card`, 'Maya Chen buys a $25 Tiger Striped gift card for a friend. Tiger Striped emails a one-time QR code to the recipient. The gift card is a store credit liability until it is scanned.', { section: 'Tiger Striped Store', fullPage: false, role: 'Maya Chen - Crew A' });
    storeStage += 1;
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await page.waitForSelector('.ts-gc-sent-qr svg', { timeout: 12000 });
    await page.waitForTimeout(500);
    const claim = await page.locator('#gc-claim-link').innerText().catch(() => '');
    let giftId = '';
    const m = /#\/gift-card\/([^#\s]+)/.exec(claim);
    if (m) giftId = decodeURIComponent(m[1]);
    if (!giftId) { st = await readState(); giftId = st.tigerStore?.giftCards?.[0]?.id || ''; }
    await cap(storeStage, `Stage ${storeStage}: Gift card QR code is issued`, 'The gift card QR code and one-time claim link are shown. Another signed-in device scans the QR code and the full $25 goes onto that account as Tiger Striped Store credit. The QR code works once.', { section: 'Tiger Striped Store', fullPage: false, role: 'Maya Chen - Crew A' });
    storeStage += 1;
    await closeModal();
    await page.waitForTimeout(300);
    await cap(storeStage, `Stage ${storeStage}: Gift card waiting for scan`, 'The crew member\'s gift card list shows the $25 gift card waiting for scan until another account claims it. The sale is already posted to store credit liability in the books.', { section: 'Tiger Striped Store', role: 'Maya Chen - Crew A' });
    storeStage += 1;
    // Claim as customer on another signed-in device.
    await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
    if (giftId) {
      await go(`/gift-card/${encodeURIComponent(giftId)}`);
      await cap(storeStage, `Stage ${storeStage}: Customer opens the gift card claim page`, 'Kendall Grettum opens the one-time gift card link on her signed-in phone. She sees the $25 amount and a button to add it to her store credit.', { section: 'Tiger Striped Store', role: 'Kendall Grettum - Customer' });
      storeStage += 1;
      const claimBtn = page.locator('#ts-gift-claim-btn');
      if (await claimBtn.count()) {
        await claimBtn.click();
        await page.waitForTimeout(900);
        await cap(storeStage, `Stage ${storeStage}: Gift card credit added`, 'Kendall claims the gift card. The full $25 becomes store credit on her account, the gift card is marked claimed, and the store liability moves to the customer credit balance automatically.', { section: 'Tiger Striped Store', role: 'Kendall Grettum - Customer' });
        storeStage += 1;
      }
    }
    await go('/tiger-store');
    await cap(storeStage, `Stage ${storeStage}: Customer store credit in the Tiger Striped Store`, 'The customer\'s Tiger Striped Store page now shows the store credit from the scanned gift card, ready to spend at checkout.', { section: 'Tiger Striped Store', role: 'Kendall Grettum - Customer' });
    storeStage += 1;
  }

  // ---------- ADVERTISING ----------
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  await go('/advertising');
  await cap(storeStage, `Stage ${storeStage}: Partner opens the advertising portal`, 'Copper Ridge Exteriors opens the advertising portal to promote their business to local homeowners. A partner can choose an ad tier, pay and build a campaign.', { section: 'Advertising' });
  let adStage = storeStage + 1;
  const choose = page.locator('[data-action="advertising-tier-choose"]:visible').first();
  if (await choose.count()) {
    await choose.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    if (await page.locator('#ad-pay-method').count()) await page.selectOption('#ad-pay-method', 'etransfer');
    await cap(adStage, `Stage ${adStage}: Partner chooses an ad tier and pays`, 'Copper Ridge Exteriors chooses the advertising tier and pays by e-Transfer. The payment posts to the advertising books automatically.', { section: 'Advertising', fullPage: false });
    adStage += 1;
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await page.waitForSelector('#advertising-builder', { timeout: 15000 });
    await page.waitForTimeout(600);
    await cap(adStage, `Stage ${adStage}: Ad builder - goal and offer`, 'The guided ad builder starts with the goal and the offer: what the partner wants the ad to do and what special or service to promote.', { section: 'Advertising' });
    adStage += 1;
    await page.selectOption('#ad-goal', 'Bookings');
    await page.fill('#ad-offer', 'Free roof look this month');
    await page.locator('#ad-next-btn').click();
    await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'audience', null, { timeout: 10000 });
    await page.selectOption('#ad-audience', 'Local businesses');
    await page.fill('#ad-area', 'Medicine Hat and Redcliff');
    await page.locator('#ad-next-btn').click();
    await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'creative', null, { timeout: 10000 });
    await page.fill('#ad-headline', 'Storm-ready roofs across Medicine Hat');
    await page.fill('#ad-text', 'Copper Ridge Exteriors fixes storm damage fast with a free roof look and honest local pricing.');
    await page.fill('#ad-cta', 'Book a free roof look');
    await cap(adStage, `Stage ${adStage}: Ad builder - audience and creative`, 'The partner sets the audience and area, then writes the headline, text and call to action and sees the live ad preview.', { section: 'Advertising' });
    adStage += 1;
    await page.locator('#ad-next-btn').click();
    await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'pages', null, { timeout: 10000 });
    if (await page.locator('#ad-start-date').count()) await page.fill('#ad-start-date', new Date().toISOString().slice(0, 10));
    if (await page.locator('#ad-end-date').count()) await page.fill('#ad-end-date', new Date(Date.now() + 364 * 864e5).toISOString().slice(0, 10));
    if (await page.locator('#ad-quiet-start').count()) await page.fill('#ad-quiet-start', '21:30');
    if (await page.locator('#ad-quiet-end').count()) await page.fill('#ad-quiet-end', '06:30');
    await page.locator('#ad-next-btn').click();
    await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'review', null, { timeout: 10000 }).catch(() => {});
    await cap(adStage, `Stage ${adStage}: Ad builder - review and submit`, 'The review step shows the full campaign summary. The partner submits the ad for Tiger Striped office approval before it goes live.', { section: 'Advertising' });
    adStage += 1;
    const submitReview = page.locator('#ad-submit-review-btn');
    if (await submitReview.count()) { await submitReview.click(); await page.waitForTimeout(1200); }
    await cap(adStage, `Stage ${adStage}: Ad submitted for office review`, 'The ad is now in review and not live yet. The office sees it in the approval queue, checks it and approves or rejects it.', { section: 'Advertising' });
    adStage += 1;
  }
  // Admin approves the ad.
  await setRole('admin', { owner: OWNER });
  await go('/advertising');
  await page.waitForTimeout(900);
  await cap(adStage, `Stage ${adStage}: Office reviews and approves the ad`, 'The Tiger Striped office opens the advertising approvals queue, checks the partner ad and approves it. The ad goes live and the approval is recorded.', { section: 'Advertising' });
  adStage += 1;
  const approve = page.locator('[data-action="advertising-review-approve"]:visible').first();
  if (await approve.count()) {
    await approve.click();
    await page.waitForTimeout(1400);
  }
  await go('/advertising');
  await cap(adStage, `Stage ${adStage}: Approved ad is live`, 'The approved Copper Ridge Exteriors ad is now live in the advertising dashboard, with results and security checks tracked automatically.', { section: 'Advertising' });
  adStage += 1;

  // ---------- TRADES PAGES ----------
  await setRole('public');
  const tradePages = [
    ['roofing', 'Roofing'], ['rhino', 'Rhino Roofing'], ['honeybadger', 'Honey Badger Roofing'], ['solar', 'Solar PV'],
    ['hvac', 'Heating & cooling'], ['electrical', 'Electrical'], ['plumbing', 'Plumbing'], ['steam', 'Steamfitting'],
    ['carpentry', 'Carpentry'], ['drywall', 'Drywall'], ['welding', 'Welding'], ['windows', 'Windows & doors'],
    ['eavestrough', 'Eavestrough'], ['painting', 'Painting'], ['insulation', 'Insulation & air sealing'],
    ['concrete', 'Concrete flatwork'], ['reno', 'Renovation'],
  ];
  let tradeStage = adStage;
  for (const [route, label] of tradePages) {
    await go(`/${route}`);
    await cap(tradeStage, `Stage ${tradeStage}: ${label} trade page`, `The public ${label} trade page explains the service, the quote process, the auction, escrow payment and the customer portal to homeowners.`, { section: 'Trades pages' });
    tradeStage += 1;
  }
  for (const [route, label, desc] of [
    ['tradesbook', 'TradeSbook', 'TradeSbook is the trades social feed inside Tiger Striped where partners and crews share work and updates.'],
    ['market', 'Tiger Market', 'Tiger Market is the marketplace where partners buy and sell tools, materials and equipment.'],
    ['auctions', 'Auctions', 'The public auctions page shows the live partner auction board and how bidding works.'],
  ]) {
    await go(`/${route}`);
    await cap(tradeStage, `Stage ${tradeStage}: ${label} page`, desc, { section: 'Trades pages' });
    tradeStage += 1;
  }
  console.log('total shots', shots.length);

  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ shots, savedPdfs, jobs: jobs.map((w) => ({ id: w.id, trade: w.trade, estimate: w.estimate, address: `${w.address}, ${w.city}` })) }, null, 2));
  console.log('errors:', errors);
} finally {
  await browser.close();
  server.kill();
}
