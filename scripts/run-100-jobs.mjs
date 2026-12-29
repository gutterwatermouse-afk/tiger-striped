// Runs a batch of full real-UI jobs (quote -> estimate -> accept -> auction ->
// bid -> award -> contract -> materials -> invoice -> escrow -> supplier ->
// release -> agreement -> safety -> check-in -> progress -> complete -> both
// accept -> pay contractor) and writes a profit + accounting report.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? 'true']; }));
const PORT = Number(args.port || 3581);
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'demo-owner@tigermail.ca';
const OUT = path.resolve(args.out || 'files/100-jobs-results.json');
const COUNT = { roofing: Number(args.roofing || 80), siding: Number(args.siding || 10), stone: Number(args.stone || 5), windows: Number(args.windows || 5) };
const DELAY = Number(args.delay || 220);

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-100-jobs-'));
const DATA = path.join(DIR, 'state.json');
fs.writeFileSync('/tmp/tsf-100-jobs-datafile.txt', DATA);
const logFile = args.log || '/tmp/tsf-100-jobs.log';
fs.writeFileSync(logFile, '');
const log = (...a) => { const line = `[${new Date().toISOString().slice(11, 19)}] ${a.join(' ')}`; console.log(line); fs.appendFileSync(logFile, line + '\n'); };

const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => fs.appendFileSync(logFile, String(d)));
for (let i = 0; i < 100; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }

const today = new Date().toISOString().slice(0, 10);
const CUSTOMER = { id: 'CUS-TS100', name: 'Kendall Grettum', email: 'kendall.grettum@example.com', phone: '403-555-0142', address: '112 Shannon Drive SE', city: 'Medicine Hat', postal: 'T1B 4G1', stage: 'new', createdAt: today };
const PARTNER = { id: 'C-TS100', name: 'Tyler Sullivan', company: 'Copper Ridge Exteriors', email: 'tyler@copperridge.example', phone: '403-555-0188', city: 'Medicine Hat', crew: 12, rating: 4.9, reviews: 48, jobsDone: 120, crews: ['Crew A', 'Crew B'], crewTarget: 120, subscription: 'active', joined: '2024-03-02', trades: ['roofing', 'siding', 'stone', 'windows'], region: 'Medicine Hat', walletBalance: 5000000, insurance: '2027-06-01', wcb: '2027-06-01', safety: '2027-06-01', testAccount: true };
const CREW = { id: 'STAFF-TS100-MAYA', email: 'maya.chen@copperridge.example', name: 'Maya Chen', role: 'worker', refId: 'C-TS100', crew: 'Crew A', appointed: '2025-05-02', active: true };
const STREETS = ['Shannon Drive SE', 'Ross Glen Drive SE', 'Southview Drive SE', 'College Avenue SE', 'Dunmore Road SE', '12 Street SE', '23 Street SE', 'Kipling Street SE', 'Cameron Road SE', 'Yuma Court SE', 'Parkview Dr SE', 'Sunnyside Crescent SE', 'Maple Avenue SE', 'Birch Road SE', 'Spruce Way SE', 'Hillside Drive SE', 'Riverside Road SE', 'Prairie View SE', 'Greenbriar Bay SE', 'Cypress Court SE'];
const fmtTrade = { roofing: 'Roofing', siding: 'Siding', stone: 'Masonry stone', windows: 'Windows & doors' };
const KEY_TRADE = { 'Roofing': 'roofing', 'Siding': 'siding', 'Masonry stone': 'stone', 'Windows & doors': 'windows' };

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); log('PAGEERR', e.message); });
await page.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '.toasts{display:none!important} *{animation:none!important;transition:none!important}';
    document.head.appendChild(st);
  });
});
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

const IDB_KEY = (key) => `(() => new Promise((resolve) => {
  try {
    const req = indexedDB.open('tsf-demo-store', 1);
    req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
    req.onsuccess = () => { const db = req.result; try {
      if (!db.objectStoreNames.contains('kv')) return resolve(null);
      const g = db.transaction('kv', 'readonly').objectStore('kv').get(${JSON.stringify(key)});
      g.onsuccess = () => resolve(g.result ?? null); g.onerror = () => resolve(null);
    } catch { resolve(null); } };
    req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
    setTimeout(() => resolve(null), 1500);
  } catch { resolve(null); }
}))()`;

async function readState() {
  await page.waitForTimeout(100);
  return page.evaluate(async ({ k, keys }) => {
    const get = (key) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => { const db = req.result; try {
          if (!db.objectStoreNames.contains('kv')) return resolve(null);
          const g = db.transaction('kv', 'readonly').objectStore('kv').get(key);
          g.onsuccess = () => resolve(g.result ?? null); g.onerror = () => resolve(null);
        } catch { resolve(null); } };
        req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1500);
      } catch { resolve(null); }
    });
    let s = {};
    try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch {}
    if (!s || !s.version) { const rest = await get('state'); if (rest) s = rest; }
    const [customers, workOrders, invoices, employees] = await Promise.all(keys.map(get));
    if (Array.isArray(customers)) s.customers = customers;
    if (Array.isArray(workOrders)) s.roofing = { ...(s.roofing || {}), workOrders };
    if (Array.isArray(invoices)) s.invoices = invoices;
    if (Array.isArray(employees)) s.payroll = { ...(s.payroll || {}), employees };
    return s;
  }, { k: KEY, keys: ['part:customers', 'part:workOrders', 'part:invoices', 'part:employees'] });
}

async function writeState(full) {
  await page.evaluate(async ({ k, full }) => {
    /* Keep the stored office lean: PDF bytes and photo data already filed in
       the document list do not need to travel in every quick copy, and the
       email outbox is only a recent log. All money records stay exact. */
    const prune = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { for (const it of o) prune(it); return; }
      for (const key of Object.keys(o)) {
        const v = o[key];
        if (key === 'dataUrl' && typeof v === 'string' && v.length > 200) o[key] = '';
        else if (v && typeof v === 'object') prune(v);
      }
    };
    const lean = JSON.parse(JSON.stringify(full));
    prune(lean);
    if (lean.roofing) {
      lean.roofing.emails = Array.isArray(lean.roofing.emails) ? lean.roofing.emails.slice(-6) : [];
      lean.roofing.texts = Array.isArray(lean.roofing.texts) ? lean.roofing.texts.slice(-10) : [];
      if (Array.isArray(lean.roofing.documents) && lean.roofing.documents.length > 700) lean.roofing.documents = lean.roofing.documents.slice(-700);
    }
    lean.audit = Array.isArray(lean.audit) ? lean.audit.slice(-300) : [];
    lean.alerts = Array.isArray(lean.alerts) ? lean.alerts.slice(-30) : [];
    full = lean;
    const rest = { ...full };
    const parts = {
      customers: Array.isArray(rest.customers) ? rest.customers : [],
      workOrders: Array.isArray(rest.roofing && rest.roofing.workOrders) ? rest.roofing.workOrders : [],
      invoices: Array.isArray(rest.invoices) ? rest.invoices : [],
      employees: Array.isArray(rest.payroll && rest.payroll.employees) ? rest.payroll.employees : []
    };
    rest.customers = [];
    rest.invoices = [];
    rest.roofing = { ...(rest.roofing || {}), workOrders: [] };
    rest.payroll = { ...(rest.payroll || {}), employees: [] };
    /* The quick copy carries the whole state so a reload keeps the lists and
       the session. If the filed PDFs push it past the local limit, the PDF
       bytes are dropped from the quick copy only; the records stay. */
    try {
      let jsonFull = JSON.stringify(full);
      const cap = 4.3 * 1024 * 1024;
      if (jsonFull.length > cap) {
        const slim = JSON.parse(jsonFull);
        if (slim.roofing && Array.isArray(slim.roofing.documents)) slim.roofing.documents = slim.roofing.documents.slice(-250);
        if (slim.roofing && Array.isArray(slim.roofing.emails)) slim.roofing.emails = slim.roofing.emails.slice(-2);
        jsonFull = JSON.stringify(slim);
      }
      if (jsonFull.length < 4.5 * 1024 * 1024) localStorage.setItem(k, jsonFull);
      else localStorage.removeItem(k);
    } catch { try { localStorage.removeItem(k); } catch {} }
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      const os = tx.objectStore('kv');
      os.put(rest, 'state');
      os.put(parts.customers, 'part:customers');
      os.put(parts.workOrders, 'part:workOrders');
      os.put(parts.invoices, 'part:invoices');
      os.put(parts.employees, 'part:employees');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }, { k: KEY, full });
}

async function setRole(role, extra = {}) {
  await page.waitForTimeout(900);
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
  await writeState(full);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 25000 });
  await page.waitForTimeout(550);
}

async function go(route) {
  await page.evaluate((r) => {
    document.getElementById('celebration-cut')?.remove();
    document.body.classList.remove('cut-open');
    const h = '#' + (r.startsWith('/') ? r : '/' + r);
    if (location.hash !== h) location.hash = h;
    window.scrollTo(0, 0);
  }, route);
  await page.waitForTimeout(DELAY);
}
async function clearOverlay() {
  await page.evaluate(() => { document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open'); }).catch(() => {});
}
async function closeModal() {
  const btn = page.locator('#modal-root .modal [data-modal-close], #modal-root .modal .modal-close').first();
  if (await btn.count()) await btn.click().catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(120);
}
async function clickVisible(action, opts = {}) {
  const loc = page.locator(`[data-action="${action}"]:visible`).first();
  await loc.waitFor({ timeout: opts.timeout || 8000 });
  await loc.click();
}
async function fillIf(sel, value) {
  if (await page.locator(sel).count()) await page.fill(sel, String(value));
}
async function checkIf(sel) {
  if (await page.locator(sel).count()) await page.locator(sel).check().catch(() => {});
}
async function submitForm(action) {
  await page.locator(`form[data-action="${action}"] button[type="submit"]`).first().click();
}

// ---------- build the job list ----------
const plan = [];
const add = (trade, n) => { for (let i = 0; i < n; i += 1) plan.push(trade); };
add('roofing', COUNT.roofing); add('siding', COUNT.siding); add('stone', COUNT.stone); add('windows', COUNT.windows);
// interleave trades so every stage touches them evenly; keep deterministic order
const order = [];
const queues = { roofing: plan.filter((t) => t === 'roofing'), siding: plan.filter((t) => t === 'siding'), stone: plan.filter((t) => t === 'stone'), windows: plan.filter((t) => t === 'windows') };
while (order.length < plan.length) {
  for (const t of ['roofing', 'siding', 'roofing', 'stone', 'roofing', 'windows', 'roofing', 'siding', 'roofing', 'stone', 'roofing', 'windows', 'roofing', 'siding', 'roofing', 'stone', 'roofing', 'windows', 'roofing', 'siding', 'roofing', 'stone', 'roofing', 'windows']) {
    if (queues[t].length) order.push(queues[t].shift());
  }
}
const jobsPlan = order.map((trade, i) => {
  const area = trade === 'roofing' ? 1900 + (i % 7) * 220 : trade === 'siding' ? 1400 + ((i * 3) % 6) * 180 : trade === 'stone' ? 320 + ((i * 5) % 5) * 90 : 6 + (i % 8);
  return { n: i + 1, trade, address: `${100 + i} ${STREETS[i % STREETS.length]}`, city: 'Medicine Hat', postal: 'T1B 4G1', area };
});
log(`PLAN ${jobsPlan.length} jobs: ${jobsPlan.filter((j) => j.trade === 'roofing').length} roofing, ${jobsPlan.filter((j) => j.trade === 'siding').length} siding, ${jobsPlan.filter((j) => j.trade === 'stone').length} stone, ${jobsPlan.filter((j) => j.trade === 'windows').length} windows`);

let st;
try {
  // ---------- seed ----------
  await page.evaluate(async ({ k, owner, customer, partner, crew, now }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    s.version = 15; s.cleanSlate = true; s.role = 'admin';
    s.auth = { onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { email: owner, name: 'Sunny Okafor' };
    s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
    s.staffSession = ''; s.staffContractorId = null; s.customerSession = '';
    s.customers = [customer];
    s.roofing = { ...(s.roofing || {}), workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], emails: [], safetySignoffs: [], dailyProgress: [], contractors: [partner], salesStaff: [{ id: 'S-01', name: 'Test Sales 1', email: 'test.sales1@tigerstriped.ca', phone: '780-555-0101', region: 'Medicine Hat', active: true }], payouts: [], xpSpend: [], xpEarn: [
      { id: 'XPE-P', kind: 'partner', partnerId: partner.id, crew: '', crewKey: '', area: 'store', action: 'buy', refId: 'prior', name: 'Prior store purchase', amount: 200000, xp: 4000000, at: new Date(now).toISOString() },
      { id: 'XPE-C', kind: 'crew', partnerId: partner.id, crew: 'Crew A', crewKey: 'crew a', area: 'store', action: 'buy', refId: 'prior', name: 'Prior store purchase', amount: 200000, xp: 4000000, at: new Date(now).toISOString() }
    ], reviews: [], watchlist: [] };
    s.staffAccounts = [crew];
    s.invoices = []; s.escrows = []; s.purchaseOrders = [];
    s.accounting = { ...(s.accounting || {}), supplierPayments: [] };
    s.store = { funds: 50000000, city: 'Medicine Hat', owned: [] };
    s.alerts = []; s.audit = [];
    const rest = { ...s };
    const parts = { customers: rest.customers, workOrders: [], invoices: [], employees: [] };
    rest.customers = []; rest.roofing.workOrders = []; rest.payroll = { ...(rest.payroll || {}), employees: [] };
    localStorage.setItem(k, JSON.stringify(rest));
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('kv', 'readwrite'); const os = tx.objectStore('kv');
        os.put(rest, 'state'); os.put(parts.customers, 'part:customers'); os.put(parts.workOrders, 'part:workOrders'); os.put(parts.invoices, 'part:invoices'); os.put(parts.employees, 'part:employees');
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, { k: KEY, owner: OWNER, customer: CUSTOMER, partner: PARTNER, crew: CREW, now: Date.now() });
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });

  // ---------- Stage A: 100 quote requests ----------
  for (const job of jobsPlan) {
    await go('/quote');
    await page.waitForSelector('form[data-action="quote-submit"]', { timeout: 12000 });
    await fillIf('#q-name', CUSTOMER.name);
    await fillIf('#q-email', CUSTOMER.email);
    await page.fill('#q-phone', CUSTOMER.phone);
    await page.fill('#q-address', `${job.address}, ${job.city}`);
    await page.fill('#q-desc', `${fmtTrade[job.trade]} quote at ${job.address}. Please measure and quote the work.`);
    const label = fmtTrade[job.trade];
    const box = page.locator(`input[name="q-trade"][value="${label}"]`);
    if (!(await box.isChecked())) await box.check();
    for (const t of ['Roofing', 'Siding', 'Windows & doors', 'Masonry stone', 'Solar PV', 'Heating & cooling', 'Electrical', 'Plumbing', 'Steamfitting', 'Carpentry', 'Drywall', 'Welding', 'Eavestrough', 'Painting', 'Insulation & air sealing', 'Concrete flatwork']) {
      if (t === label) continue;
      const b = page.locator(`input[name="q-trade"][value="${t}"]`);
      if (await b.isChecked()) await b.uncheck();
    }
    await page.locator('form[data-action="quote-submit"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 40);
    if (job.n % 10 === 0) log(`quotes requested ${job.n}/${jobsPlan.length}`);
  }
  st = await readState();
  const reqs = (st.roofing.quoteRequests || []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
  log(`quote requests created: ${reqs.length}`);
  if (reqs.length !== jobsPlan.length) throw new Error(`expected ${jobsPlan.length} requests, got ${reqs.length}`);
  const reqByAddr = new Map(jobsPlan.map((j) => [j.address, j]));
  for (const r of reqs) {
    const a = String(r.address || '').split(',')[0].trim();
    const job = reqByAddr.get(a);
    if (!job) throw new Error(`request address not matched: ${r.address}`);
    if (r.trade !== fmtTrade[job.trade]) throw new Error(`trade mismatch for ${a}: ${r.trade} vs ${fmtTrade[job.trade]}`);
    job.reqId = r.id;
  }

  // ---------- Stage B: office estimates each request ----------
  await setRole('admin', { owner: OWNER });
  await go('/quotes');
  const signedPrice = {};
  for (const job of jobsPlan) {
    await go('/quotes');
    const deckCta = page.locator(`.deck-card[data-qr-estimate="${job.reqId}"] .deck-cta`).first();
    const estBtn = page.locator(`button[data-qr-estimate="${job.reqId}"]`).first();
    await page.locator(`[data-qr-estimate="${job.reqId}"]`).first().waitFor({ timeout: 10000 });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (await page.locator('[data-est-field="address"]').isVisible().catch(() => false)) break;
      if (attempt === 0 && await deckCta.count()) await deckCta.click({ timeout: 5000 }).catch(() => {});
      else if (attempt < 3 && await estBtn.count()) await estBtn.evaluate((el) => el.click()).catch(() => {});
      else if (await estBtn.count()) await estBtn.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(650);
      if (attempt === 4) log('EST DEBUG', job.reqId, 'hash', await page.evaluate(() => location.hash), 'btn', await estBtn.count(), 'deck', await deckCta.count());
    }
    await page.waitForSelector('[data-est-field="address"]', { timeout: 12000 });
    await page.fill('[data-est-field="address"]', job.address);
    await page.fill('[data-est-field="city"]', job.city);
    await page.fill('[data-est-field="postal"]', job.postal);
    await page.fill('[data-est-field="areaSqft"]', String(job.area));
    await page.waitForTimeout(DELAY + 120);
    await page.locator('[data-est-send]').click();
    await page.waitForTimeout(DELAY + 60);
    if (job.n % 20 === 0 || jobsPlan.length <= 10) log(`estimated ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(500);
  st = await readState();
  const ests = (st.roofing.estimates || []).slice();
  log(`estimates created: ${ests.length}`);
  const estByReq = new Map(ests.map((e) => [e.requestId, e]));
  const woByEst = new Map((st.roofing.workOrders || []).map((w) => [w.estimateId, w]));
  for (const job of jobsPlan) {
    const e = estByReq.get(job.reqId);
    if (!e) throw new Error(`no estimate for ${job.reqId} (${job.address})`);
    const w = woByEst.get(e.id);
    if (!w) throw new Error(`no work order for estimate ${e.id}`);
    job.estId = e.id; job.quoteId = e.quoteId; job.woId = w.id; job.signedPrice = Number(e.estimate) || 0;
  }
  log(`work orders created: ${jobsPlan.length}; sample ${JSON.stringify(jobsPlan[0])}`);

  // ---------- Stage C: customer accepts every quote ----------
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  await go('/customer-estimates');
  st = await readState();
  log('CUST DBG', JSON.stringify({ customers: (st.customers || []).map((c) => c.email), session: st.customerSession, est0: (st.roofing.estimates || [])[0] && { id: st.roofing.estimates[0].id, sentAt: st.roofing.estimates[0].sentAt, customerEmail: st.roofing.estimates[0].customerEmail, email: st.roofing.estimates[0].email, customer: st.roofing.estimates[0].customer, name: st.roofing.estimates[0].name, phone: st.roofing.estimates[0].phone }, view: (await page.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 220) }));
  for (const job of jobsPlan) {
    const btn = page.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${job.estId}"]:visible`).first();
    await btn.waitFor({ timeout: 10000 });
    await btn.click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
    await page.locator('#cst-est-agree').check();
    await page.locator('#cst-est-name').fill(CUSTOMER.name);
    await page.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 40);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`quotes accepted ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(500);
  st = await readState();
  const acceptedCount = jobsPlan.filter((j) => (st.roofing.workOrders || []).find((w) => w.id === j.woId)).length;
  log(`customer accepted quotes; work orders present: ${acceptedCount}`);

  // ---------- Stage D: office posts each job to auction ----------
  await setRole('admin', { owner: OWNER });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    await clickVisible('wo-send-auction');
    await page.waitForTimeout(DELAY + 60);
    if (job.n % 20 === 0 || jobsPlan.length <= 10) log(`auction posted ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(400);
  st = await readState();
  const woById = new Map(st.roofing.workOrders.map((w) => [w.id, w]));
  for (const job of jobsPlan) {
    const w = woById.get(job.woId);
    job.reserve = Number(w?.auction?.reservePerBundle) || 0;
    job.listed = Number(w?.auction?.listedPerBundle) || job.reserve;
    if (!(job.reserve > 0)) throw new Error(`no auction reserve for ${job.woId}: ${JSON.stringify(w?.auction)}`);
  }

  // ---------- Stage E: partner bids on every job ----------
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    await clickVisible('bid-open');
    await page.waitForSelector('#bid-amount', { timeout: 10000 });
    const bid = Math.max(job.reserve, Math.round((job.reserve + Math.max(0, job.listed - job.reserve) * 0.35) * 100) / 100);
    await page.fill('#bid-amount', String(bid));
    if (await page.locator('#bid-crew').count()) await page.fill('#bid-crew', '10');
    if (await page.locator('#bid-crew-name').count()) {
      const sel = page.locator('#bid-crew-name');
      const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => e.value));
      if (opts.includes('Crew A')) await sel.selectOption('Crew A'); else if (opts.length) await sel.selectOption(opts[0]);
    }
    await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 60);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 20 === 0 || jobsPlan.length <= 10) log(`bid placed ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(400);
  st = await readState();
  const woBid = new Map(st.roofing.workOrders.map((w) => [w.id, w]));
  const noBid = jobsPlan.filter((j) => !(woBid.get(j.woId)?.auction?.bids || []).length);
  log(`bids placed; jobs without a bid: ${noBid.length}`);

  // ---------- Stage F: office awards each job ----------
  await setRole('admin', { owner: OWNER });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    await clearOverlay();
    await clickVisible('award-job');
    await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10000 });
    await submitForm('award-submit');
    await page.waitForTimeout(DELAY + 80);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 20 === 0 || jobsPlan.length <= 10) log(`awarded ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(500);
  st = await readState();
  const woAward = new Map(st.roofing.workOrders.map((w) => [w.id, w]));
  const notAwarded = jobsPlan.filter((j) => !woAward.get(j.woId)?.auction?.winnerId);
  log(`awarded; jobs without a winner: ${notAwarded.length}`);

  // ---------- Stage G: customer signs each contract ----------
  await setRole('customer', { email: CUSTOMER.email, name: CUSTOMER.name });
  for (const job of jobsPlan) {
    await go(`/customer-contracts/${job.woId}`);
    const sign = page.locator(`[data-action="contract-sign-open"][data-id="${job.woId}"]:visible`).first();
    await sign.waitFor({ timeout: 10000 });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (await page.locator('#ctr-agree').isVisible().catch(() => false)) break;
      await clearOverlay();
      if (attempt === 0) await sign.click({ timeout: 5000 }).catch(() => {});
      else await sign.evaluate((el) => el.click()).catch(() => {});
      await page.waitForTimeout(250);
    }
    await page.waitForSelector('#ctr-agree', { timeout: 10000 });
    await page.locator('#ctr-agree').check();
    await page.locator('#ctr-name').fill(CUSTOMER.name);
    await page.locator('form[data-action="contract-sign"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 60);
    await clearOverlay();
    if (job.n % 20 === 0 || jobsPlan.length <= 10) log(`contracts signed ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(400);

  // ---------- Stage H: material orders ----------
  await setRole('admin', { owner: OWNER });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const btn = page.locator('[data-action="job-material-order"]:visible').first();
    if (await btn.count()) { await btn.click(); await page.waitForTimeout(DELAY + 40); if (await page.locator('#modal-root .modal').count()) await closeModal(); }
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`material orders ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage I: invoices ----------
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const btn = page.locator('[data-action="job-invoice"]:visible').first();
    await btn.waitFor({ timeout: 8000 });
    await btn.click();
    await page.waitForTimeout(DELAY + 60);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`invoices issued ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(500);
  st = await readState();
  const invByWo = new Map((st.invoices || []).map((i) => [i.woId, i]));
  const noInv = jobsPlan.filter((j) => !invByWo.get(j.woId));
  log(`invoices issued: ${jobsPlan.length - noInv.length}; missing ${noInv.length}`);
  if (noInv.length) throw new Error(`jobs with no invoice: ${noInv.map((j) => j.woId).slice(0, 5).join(',')}`);

  // ---------- Stage J: customer pays into escrow ----------
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    await clickVisible('job-pay-customer');
    await page.waitForSelector('form[data-action="job-pay-customer-submit"]', { timeout: 10000 });
    await submitForm('job-pay-customer-submit');
    await page.waitForTimeout(DELAY + 60);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`escrow funded ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage K: office pays suppliers ----------
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const btn = page.locator('[data-action="acct-supplier-open"]:visible').first();
    await btn.waitFor({ timeout: 8000 });
    await btn.click();
    await page.waitForSelector('form[data-action="acct-supplier-submit"]', { timeout: 10000 });
    await submitForm('acct-supplier-submit');
    await page.waitForTimeout(DELAY + 60);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`suppliers paid ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage L: material releases ----------
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const btn = page.locator('[data-action="job-release-material"]:visible').first();
    if (await btn.count()) { await btn.click(); await page.waitForTimeout(DELAY + 50); }
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`material released ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(500);

  // ---------- Stage M: partner signs labour agreement ----------
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  for (const job of jobsPlan) {
    await go(`/contractor-agreement/${job.woId}`);
    const signForm = page.locator('form[data-action="contractor-contract-sign"]');
    const signBtn = page.locator('[data-action="contractor-sign-open"]:visible').first();
    await Promise.race([signForm.waitFor({ timeout: 10000 }).catch(() => {}), signBtn.waitFor({ timeout: 10000 }).catch(() => {})]);
    if (await signBtn.count()) { await signBtn.click(); await page.waitForSelector('#cctr-name', { timeout: 10000 }); }
    if (await page.locator('#cctr-name').count()) {
      await page.fill('#cctr-name', PARTNER.name);
      await page.locator('#cctr-agree').check();
    }
    if (await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').count()) {
      await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').click();
      await page.waitForTimeout(DELAY + 70);
    }
    await clearOverlay();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`agreements signed ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage N: worker safety sign-off ----------
  await setRole('worker', { email: CREW.email, name: CREW.name, company: PARTNER.company, id: PARTNER.id });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const safety = page.locator('[data-action="safety-open"]:visible').first();
    await safety.waitFor({ timeout: 8000 });
    await safety.click();
    await page.waitForSelector('#saf-foreman-ack', { timeout: 10000 });
    await page.locator('#saf-foreman-ack').check();
    const row = page.locator('#saf-crew-lines [data-crew-row]').first();
    const key = await row.getAttribute('data-key');
    await page.fill(`#saf-crew-${key}-name`, CREW.name);
    await page.fill(`#saf-crew-${key}-sig`, CREW.name);
    await page.locator(`#saf-crew-${key}-read`).check();
    await page.locator('form[data-action="safety-crew-sign"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 60);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`safety signed ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage O: crew check-in ----------
  for (const job of jobsPlan) {
    await go(`/checkin/${job.woId}`);
    const form = page.locator('form[data-action="site-checkin-submit"]');
    await form.waitFor({ timeout: 8000 });
    await fillIf('#sc-name', CREW.name);
    await fillIf('#sc-crew', 'Crew A');
    await fillIf('#sc-note', 'On site 7:10, materials on site');
    await form.locator('button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 40);
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`checked in ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage P: progress updates + completion by partner/crew ----------
  await setRole('contractor', { email: PARTNER.email, name: PARTNER.name, company: PARTNER.company, id: PARTNER.id });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const upd = page.locator('[data-action="job-customer-update-open"]:visible').first();
    if (await upd.count()) {
      await upd.click();
      await page.waitForSelector('#cu-pct', { timeout: 10000 });
      await page.fill('#cu-pct', '60');
      await page.fill('#cu-note', 'Crew started today and finished the first section. More tomorrow.');
      await page.locator('form[data-action="job-customer-update-save"] button[type="submit"]').click();
      await page.waitForTimeout(DELAY + 40);
      if (await page.locator('#modal-root .modal').count()) await closeModal();
    }
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`progress updates ${job.n}/${jobsPlan.length}`);
  }
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    const comp = page.locator('[data-action="job-complete-open"]:visible').first();
    await comp.waitFor({ timeout: 8000 });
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
    await page.waitForTimeout(DELAY + 70);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    if (job.n % 25 === 0 || jobsPlan.length <= 10) log(`completed ${job.n}/${jobsPlan.length}`);
  }

  // ---------- Stage Q: office accepts, customer accepts, pay contractor ----------
  await setRole('admin', { owner: OWNER });
  for (const job of jobsPlan) {
    await go(`/job/${job.woId}`);
    await clearOverlay();
    const off = page.locator('[data-action="escrow-office-accept-open"]:visible').first();
    await off.waitFor({ timeout: 8000 });
    await off.click();
    await page.waitForSelector('#eo-work', { timeout: 10000 });
    await page.locator('#eo-work').check();
    await page.locator('#eo-defects').check();
    await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 60);
    const cust = page.locator('[data-action="escrow-customer-accept-open"]:visible').first();
    await cust.waitFor({ timeout: 8000 });
    await cust.click();
    await page.waitForSelector('#ec-agree', { timeout: 10000 });
    await page.fill('#ec-by', CUSTOMER.name);
    await page.locator('#ec-agree').check();
    await page.locator('form[data-action="escrow-customer-accept"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 60);
    const pay = page.locator('[data-action="job-pay-contractor"]:visible').first();
    await pay.waitFor({ timeout: 10000 });
    await pay.click();
    await page.waitForSelector('form[data-action="job-pay-contractor-submit"]', { timeout: 10000 });
    await submitForm('job-pay-contractor-submit');
    await page.waitForTimeout(DELAY + 100);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await clearOverlay();
    if (job.n % 20 === 0 || jobsPlan.length <= 10) log(`closed and paid ${job.n}/${jobsPlan.length}`);
  }
  await page.waitForTimeout(700);
  st = await readState();
  log(`workflow finished: workOrders=${st.roofing.workOrders.length} invoices=${st.invoices.length} escrows=${st.escrows.length} supplierPayments=${(st.accounting?.supplierPayments || []).length}`);

  // ---------- open accounting pages to run the ledger reconciliation ----------
  await setRole('admin', { owner: OWNER });
  for (const r of ['/accounting/overview', '/accounting/journal', '/accounting/pl', '/accounting/trial-balance', '/accounting/balance-sheet', '/accounting/gst', '/accounting/escrow', '/accounting/banking']) {
    await go(r);
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(800);
  st = await readState();

  // ---------- build result ----------
  const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const sum = (arr, fn) => round2(arr.reduce((n, x) => n + (Number(fn(x)) || 0), 0));
  const woMap = new Map(st.roofing.workOrders.map((w) => [w.id, w]));
  const invMap = new Map(st.invoices.map((i) => [i.woId, i]));
  const escMap = new Map((st.escrows || []).map((e) => [e.woId, e]));
  const estMap = new Map((st.roofing.estimates || []).map((e) => [e.id, e]));
  const supPay = st.accounting?.supplierPayments || [];
  const GST = 0.05, COMM = 0.08;
  const rows = jobsPlan.map((job) => {
    const w = woMap.get(job.woId) || {};
    const inv = invMap.get(job.woId) || {};
    const e = escMap.get(job.woId) || {};
    const est = estMap.get(job.estId) || {};
    let base = 0;
    for (const key of Object.keys(w.matQty || {})) base += (Number(w.matQty[key]) || 0) * (Number((w.matCost || {})[key]) || 0);
    base = round2(base);
    /* The takeoff quantities already include the waste allowance, so base is the
       purchase-order subtotal. The ledger must use that exact figure, not add 5%
       a second time. */
    const materials = base;
    const poTotal = sum((st.purchaseOrders || []).filter((p) => p && p.woId === job.woId), (p) => p.total);
    const labour = round2(Number(w.contractorPaidAmount) || 0);
    const amount = round2(Number(inv.amount) || 0);
    const procurement = round2(Number(inv.procurement) || 0);
    const officeFee = round2(Number(inv.officeFee) || 0);
    const commission = round2((amount - procurement - officeFee) * COMM);
    const profit = round2(amount - materials - labour - commission);
    const gst = round2(amount * GST);
    const invTotal = round2(amount + gst);
    const funded = round2(Number(e.funded != null ? e.funded : e.amount) || 0);
    const materialReleased = round2(Number(e.materialReleased) || 0);
    const released = round2(Number(e.releasedAmount) || 0);
    const refund = round2(Number(e.refundedAmount) || 0);
    const supplierPaid = sum(supPay.filter((p) => p && p.woId === job.woId), (p) => p.amount);
    const bids = Array.isArray(w.auction?.bids) ? w.auction.bids : [];
    const bidFeePaid = sum(bids.filter((b) => b && b.feePaid > 5e-3), (b) => b.feePaid);
    const bidFeeBase = sum(bids.filter((b) => b && b.feePaid > 5e-3), (b) => b.feeBase);
    const bidFeeGst = sum(bids.filter((b) => b && b.feePaid > 5e-3), (b) => b.feeGst);
    const bidFeesCharged = bids.filter((b) => b && b.feePaid > 5e-3).length;
    return {
      n: job.n, wo: job.woId, trade: job.trade, address: `${job.address}, ${job.city}`, area: job.area,
      signedPrice: round2(job.signedPrice), invoiceAmount: amount, gst, invoiceTotal: invTotal,
      materials, poTotal, labour, procurement, officeFee, commission, profit,
      funded, materialReleased, released, supplierPaid, refund,
      auctionSaving: round2(Number(w.auction?.customerSaving) || 0),
      rateReturn: round2(Number(inv.rateReturn) || 0), profitShare: round2(Number(inv.profitShare) || 0),
      bidFeePaid, bidFeeBase, bidFeeGst, bidFeesCharged,
      status: w.status || '', invStatus: inv.status || '', escrowStatus: e.status || '',
      paid: Boolean(w.contractorPaidAt),
      escrowCheck: {
        balanced: Math.abs(funded - (materialReleased + released + refund)) < 0.02,
        fundedMatchesTarget: Math.abs(round2(funded - invTotal - refund)) < 0.02,
        refundZeroOrPositive: refund >= 0
      },
      accounting: {
        jobProfit: round2(profit),
        checkProfit: Math.abs(round2(amount - materials - labour - commission) - profit) < 0.01
      },
      _w: w, _inv: inv, _e: e, _est: est, _job: job
    };
  });

  // accounting ledger checks
  const journal = (st.accounting && st.accounting.journal) || [];
  const acc = {};
  let totalDr = 0, totalCr = 0;
  for (const j of journal) {
    for (const line of (j.lines || [])) {
      const code = String(line.code || '');
      if (!acc[code]) acc[code] = { dr: 0, cr: 0 };
      acc[code].dr = round2(acc[code].dr + (Number(line.dr) || 0));
      acc[code].cr = round2(acc[code].cr + (Number(line.cr) || 0));
      totalDr = round2(totalDr + (Number(line.dr) || 0));
      totalCr = round2(totalCr + (Number(line.cr) || 0));
    }
  }
  const bal = (code) => round2((acc[code]?.dr || 0) - (acc[code]?.cr || 0));
  const ledgerChecks = {
    journalEntries: journal.length,
    totalDebits: totalDr,
    totalCredits: totalCr,
    trialBalanceBalanced: Math.abs(totalDr - totalCr) < 0.05,
    escrowCash1050: bal('1050'),
    escrowPayable2410: bal('2410'),
    escrowCleared: Math.abs(bal('1050')) < 0.05 && Math.abs(bal('2410')) < 0.05,
    gstCollected2100: round2(-bal('2100')),
    bidFeeGstExpected: sum(rows, (r) => r.bidFeeGst),
    bidFeeRevenue4200: round2(-bal('4200')),
    bidFeeBaseExpected: sum(rows, (r) => r.bidFeeBase),
    bidFeeGstPostingRows: ((st.store && st.store.ledger) || []).filter((x) => x && /bid fee/i.test(String(x.note || ''))).length,
    bidFeesCharged: rows.reduce((n2, r) => n2 + r.bidFeesCharged, 0),
    expectedGstCollected: round2(sum(rows, (r) => r.gst) + sum(rows, (r) => r.bidFeeGst)),
    itc1200: bal('1200'),
    expectedItc: sum(rows, (r) => round2(r.materials * GST)),
    gstNetOwing: round2(-bal('2100') - bal('1200')),
    revenueTotal: round2(-bal('4000') - bal('4010') - bal('4020') - bal('4120') - bal('4250') - bal('4270')),
    expectedRevenue: sum(rows, (r) => r.invoiceAmount),
    materials5000: bal('5000'),
    expectedMaterials: sum(rows, (r) => r.materials),
    labour5100: bal('5100'),
    expectedLabour: sum(rows, (r) => r.labour),
    commission6000: bal('6000'),
    expectedCommission: sum(rows, (r) => r.commission),
    netIncome: round2(-bal('4000') - bal('4010') - bal('4020') - bal('4120') - bal('4250') - bal('4270') - bal('5000') - bal('5100') - bal('6000')),
    expectedNetIncome: sum(rows, (r) => r.profit),
    payable2300: round2(-bal('2300')),
    bank1000: bal('1000'),
    storeFunds: round2(Number(st.store?.funds) || 0)
  };
  // bank 1000 vs store funds: store funds starts at 50,000,000 and moves by supplier payments and completion releases
  ledgerChecks.bankMatchesStoreFunds = Math.abs(round2((ledgerChecks.bank1000 - 50000000)) - round2((ledgerChecks.storeFunds - 50000000))) < 0.05;

  const checks = {
    everyJobHasInvoice: rows.every((r) => r.invoiceAmount > 0),
    everyInvoicePaid: rows.every((r) => r.invStatus === 'paid'),
    everyEscrowReleased: rows.every((r) => r.escrowStatus === 'released'),
    everyContractorPaid: rows.every((r) => r.paid),
    everyEscrowBalanced: rows.every((r) => r.escrowCheck.balanced && r.escrowCheck.fundedMatchesTarget),
    everySupplierPaidMatchesPo: rows.every((r) => Math.abs(round2(r.supplierPaid - r.poTotal)) < 0.03),
    everyMaterialReleasedMatchesPo: rows.every((r) => Math.abs(round2(r.materialReleased - r.poTotal)) < 0.03),
    everyRefundRecorded: rows.every((r) => r.refund >= 0),
    totalRefunds: sum(rows, (r) => r.refund),
    totalCustomerRefundsInState: typeof st === 'object' ? sum(rows, (r) => r.refund) : 0,
    trialBalanceBalanced: ledgerChecks.trialBalanceBalanced,
    escrowCleared: ledgerChecks.escrowCleared,
    gstMatches: Math.abs(ledgerChecks.gstCollected2100 - ledgerChecks.expectedGstCollected) < 0.05 && Math.abs(ledgerChecks.itc1200 - ledgerChecks.expectedItc) < 0.05,
    revenueMatches: Math.abs(ledgerChecks.revenueTotal - ledgerChecks.expectedRevenue) < 0.05,
    materialsMatch: Math.abs(ledgerChecks.materials5000 - ledgerChecks.expectedMaterials) < 0.05,
    labourMatches: Math.abs(ledgerChecks.labour5100 - ledgerChecks.expectedLabour) < 0.05,
    commissionMatches: Math.abs(ledgerChecks.commission6000 - ledgerChecks.expectedCommission) < 0.05,
    bidFeeRevenueMatches: Math.abs(ledgerChecks.bidFeeRevenue4200 - ledgerChecks.bidFeeBaseExpected) < 0.05,
    bidFeePostedOncePerBid: ledgerChecks.bidFeeGstPostingRows === ledgerChecks.bidFeesCharged,
    bidFeeGstMatches: Math.abs(round2(-bal('2100') - sum(rows, (r) => r.gst) - ledgerChecks.bidFeeGstExpected)) < 0.05,
    netIncomeMatchesJobProfit: Math.abs(ledgerChecks.netIncome - ledgerChecks.expectedNetIncome) < 0.05,
    bankMatchesStoreFunds: ledgerChecks.bankMatchesStoreFunds,
    storeFundsMoveMatchesCash: Math.abs(round2(ledgerChecks.storeFunds - 50000000) - (ledgerChecks.bank1000 - 50000000)) < 0.05
  };
  const totals = {
    jobs: rows.length,
    roofing: rows.filter((r) => r.trade === 'roofing').length,
    siding: rows.filter((r) => r.trade === 'siding').length,
    stone: rows.filter((r) => r.trade === 'stone').length,
    windows: rows.filter((r) => r.trade === 'windows').length,
    signedPrice: sum(rows, (r) => r.signedPrice),
    invoiceAmount: sum(rows, (r) => r.invoiceAmount),
    invoiceTotal: sum(rows, (r) => r.invoiceTotal),
    materials: sum(rows, (r) => r.materials),
    labour: sum(rows, (r) => r.labour),
    commission: sum(rows, (r) => r.commission),
    profit: sum(rows, (r) => r.profit),
    funded: sum(rows, (r) => r.funded),
    refund: sum(rows, (r) => r.refund),
    gst: sum(rows, (r) => r.gst),
    byTrade: {}
  };
  for (const t of ['roofing', 'siding', 'stone', 'windows']) {
    const list = rows.filter((r) => r.trade === t);
    totals.byTrade[t] = { jobs: list.length, invoiceAmount: sum(list, (r) => r.invoiceAmount), profit: sum(list, (r) => r.profit), materials: sum(list, (r) => r.materials), labour: sum(list, (r) => r.labour), commission: sum(list, (r) => r.commission), refund: sum(list, (r) => r.refund) };
  }
  const cleanRows = rows.map(({ _w, _inv, _e, _est, _job, ...rest }) => rest);
  const result = { generatedAt: new Date().toISOString(), counts: COUNT, totals, checks, ledgerChecks, accounts: acc, rows: cleanRows, errors };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
  log('RESULT', JSON.stringify({ totals, checks, ledgerChecks, errors: errors.slice(0, 10) }));
  const failed = Object.entries(checks).filter(([k, v]) => v === false && typeof v === 'boolean').map(([k]) => k);
  log(failed.length ? `FAILED CHECKS: ${failed.join(', ')}` : 'ALL CHECKS PASS');
  // keep a copy of the full state (without PDF bytes) for review
  try {
    const stateCopy = JSON.parse(JSON.stringify(st));
    for (const d of stateCopy.roofing?.documents || []) { if (d && d.dataUrl) d.dataUrl = ''; }
    fs.writeFileSync(OUT.replace(/\.json$/, '-state.json'), JSON.stringify(stateCopy));
  } catch (e) { log('state copy skipped', e.message); }
} catch (err) {
  log('ERROR', err && err.stack || String(err));
  try { fs.writeFileSync(OUT.replace(/\.json$/, '-error.txt'), String(err && err.stack || err) + '\n' + errors.join('\n')); } catch {}
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  server.kill();
}
