// High-resolution gallery: builds the temporary simulation ecosystem through the
// admin page, runs one roofing job end to end through the roofing portal with
// simulated accounts, captures bookkeeping checkpoints after each money step,
// saves the real PDFs, and captures the accounting/bookkeeping files.
//   source scripts/browser-env.sh; node scripts/gallery-job.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3575;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gallery-owner@tigermail.ca';
const OUT = path.resolve('files/gallery');
const SHOTS = path.join(OUT, 'shots');
const PDFS = path.join(OUT, 'pdfs');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(PDFS, { recursive: true });
for (const f of fs.readdirSync(SHOTS)) fs.unlinkSync(path.join(SHOTS, f));
for (const f of fs.readdirSync(PDFS)) fs.unlinkSync(path.join(PDFS, f));

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-gallery-job-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => process.stderr.write(d));
for (let i = 0; i < 80; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }

const shots = [];
let shotIndex = 0;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 62);
let page;
async function cap(section, title, desc, opts = {}) {
  shotIndex += 1;
  const file = `s${String(shotIndex).padStart(3, '0')}-${slugify(title)}.jpg`;
  await page.waitForTimeout(opts.wait ?? 350);
  if (opts.waitSel) await page.waitForSelector(opts.waitSel, { timeout: 9000 }).catch(() => {});
  if (opts.scrollTo) { await page.locator(opts.scrollTo).first().scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(250); }
  let full = opts.fullPage === true;
  try {
    await page.screenshot({ path: path.join(SHOTS, file), type: 'jpeg', quality: 74, fullPage: full, animations: 'disabled' });
  } catch (err) {
    console.log('fullPage failed, viewport instead:', title, err.message);
    await page.screenshot({ path: path.join(SHOTS, file), type: 'jpeg', quality: 74, fullPage: false });
    full = false;
  }
  const route = await page.evaluate(() => location.hash).catch(() => '');
  shots.push({ index: shotIndex, section, title, desc, role: opts.role || '', route, file, fullPage: full, kind: opts.kind || 'page' });
  console.log(`SHOT ${shotIndex} [${section}] ${title}`);
}

const browser = await firefox.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|NetworkError|API/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 200)); });
await page.route('**/api/**', (r) => {
  const u = new URL(r.request().url());
  if (u.pathname === '/api/email') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"id":"msg_gallery"}' });
  return r.abort();
});
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await context.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '#tour-invite,#install-banner,#voice-drive-button,#toasts,.toasts,#celebration-cut,.qa-session{display:none!important} *{animation:none!important;transition:none!important}';
    document.head.appendChild(st);
  });
});
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

async function readState() {
  await page.waitForTimeout(120);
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
            g.onsuccess = () => resolve(g.result || null); g.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1200);
      } catch { resolve(null); }
    });
    let s = JSON.parse(localStorage.getItem(k) || '{}');
    const has = () => (Array.isArray(s.customers) && s.customers.length > 0) || (Array.isArray(s.roofing && s.roofing.workOrders) && s.roofing.workOrders.length > 0) || (Array.isArray(s.invoices) && s.invoices.length > 0);
    if (has()) return s;
    const quickRest = () => {
      const q = JSON.parse(localStorage.getItem(k) || '{}');
      return { ...q, customers: [], invoices: [], roofing: { ...(q.roofing || {}), workOrders: [] }, payroll: { ...(q.payroll || {}), employees: [] } };
    };
    for (let i = 0; i < 30; i += 1) {
      const rest = await get('state');
      if (rest && JSON.stringify(rest) === JSON.stringify(quickRest())) break;
      await pause(100);
    }
    await pause(500);
    s = JSON.parse(localStorage.getItem(k) || '{}');
    const again = (Array.isArray(s.customers) && s.customers.length > 0) || (Array.isArray(s.roofing && s.roofing.workOrders) && s.roofing.workOrders.length > 0);
    if (again) return s;
    const [customers, workOrders, invoices] = await Promise.all([get('part:customers'), get('part:workOrders'), get('part:invoices')]);
    if (Array.isArray(customers) && customers.length) s.customers = customers;
    if (Array.isArray(workOrders)) s.roofing = { ...(s.roofing || {}), workOrders };
    if (Array.isArray(invoices)) s.invoices = invoices;
    return s;
  }, KEY);
}
let ROLE = { role: 'admin', owner: OWNER };
const ROLE_EXTRA = {};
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
    full.role = 'admin'; full.auth.email = extra.owner || OWNER; full.profile = { ...(full.profile || {}), email: full.auth.email, name: 'Sunny Okafor' }; full.ownerEmail = full.auth.email; full.ownerName = 'Sunny Okafor';
  } else if (role === 'customer') {
    full.role = 'customer'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name }; full.customerSession = extra.email;
  } else if (role === 'contractor' || role === 'worker') {
    full.role = role; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name, company: extra.company }; full.staffSession = extra.email; full.staffContractorId = extra.id;
  }
  await page.evaluate(({ k, full }) => { localStorage.setItem(k, JSON.stringify(full)); }, { k: KEY, full });
  ROLE = { role, ...extra };
  await page.waitForTimeout(120);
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
  await page.waitForTimeout(750);
  await page.evaluate(() => { document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open'); document.querySelectorAll('#toasts .toast').forEach((t) => t.remove()); }).catch(() => {});
}
async function closeModal() {
  const btn = page.locator('#modal-root .modal [data-modal-close], #modal-root .modal .modal-close').first();
  if (await btn.count()) await btn.click().catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(250);
}
const savePdfFile = (name, bufOrB64, isB64 = false) => {
  const safe = String(name || 'document.pdf').replace(/[^A-Za-z0-9._ -]+/g, '').replace(/\s+/g, '-');
  const file = safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
  fs.writeFileSync(path.join(PDFS, file), Buffer.from(bufOrB64, isB64 ? 'base64' : undefined));
  return file;
};

const stats = { pdfs: [], copies: {}, books: [] };
try {
  // ---------- START HERE: sign-in page, then the welcome page ----------
  await page.evaluate(async ({ k, owner }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    s.version = 15; s.cleanSlate = true; s.role = 'customer';
    s.auth = { onboarded: true, signedOut: true, loginDue: false, email: '' };
    s.profile = { email: '', name: '' };
    s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
    s.staffSession = ''; s.staffContractorId = null; s.customerSession = ''; s.adminView = null; s.roleName = '';
    s.alerts = []; s.audit = []; s.messages = []; s.staffAccounts = []; s.customers = [];
    s.invoices = []; s.escrows = []; s.purchaseOrders = []; s.paymentLinks = [];
    s.accounting = { ...(s.accounting || {}), journal: [], seq: 0, version: 10, supplierPayments: [] };
    s.store = { funds: 500000, city: 'Calgary', owned: [], ledger: [] };
    const r = s.roofing || {};
    Object.assign(r, {
      contractors: [], salesStaff: [], workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], receipts: [],
      safetySignoffs: [], dailyProgress: [], crewLog: [], savedWorkOrders: [], watchlist: [], passed: [], reviews: [], disputes: [],
      invoiceDrafts: [], purchaseOrders: [], workerSeats: 0, salesSeats: 0, outsideSeats: 0, outsidePartners: []
    });
    r.subscriptions = { ...(r.subscriptions || {}), mrr: 0, arr: 0, activeContractors: 0, activeSales: 0, activeOutsidePartners: 0, invoices: [], seatPayments: [], history: [], lastBillingRun: null };
    s.roofing = r;
    delete s.simulation;
    localStorage.setItem(k, JSON.stringify(s));
    await new Promise((resolve) => { const req = indexedDB.deleteDatabase('tsf-demo-store'); req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve; });
  }, { k: KEY, owner: OWNER });
  const OPEN = 'Start here — Sign-in and welcome';
  await go('/signin');
  await cap(OPEN, '01 — Sign-in page', 'The demo starts on the Tiger Striped sign-in page. One sign-in opens four doors — Customer, Sales associate, Partner and Administrator — and the account decides which portal opens.', { role: 'Public' });
  await go('/welcome');
  await cap(OPEN, '02 — Welcome page', 'Then the welcome page: the front door to Tiger Striped, its sixteen trades, the quote request, partner sign-up and every public page. The next chapters build a temporary test office and run one roofing job through it.', { role: 'Public' });

  // ---------- Seed a clean office, then build the simulation through the admin page ----------
  await page.evaluate(async ({ k, owner }) => {
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    s.version = 15; s.cleanSlate = true; s.role = 'admin';
    s.auth = { onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { email: owner, name: 'Sunny Okafor' };
    s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
    s.staffSession = ''; s.staffContractorId = null; s.customerSession = ''; s.adminView = null;
    s.alerts = []; s.audit = []; s.messages = [];
    s.staffAccounts = [];
    s.customers = [];
    s.invoices = []; s.escrows = []; s.purchaseOrders = []; s.paymentLinks = [];
    s.accounting = { ...(s.accounting || {}), journal: [], seq: 0, version: 10, supplierPayments: [] };
    s.store = { funds: 500000, city: 'Calgary', owned: [], ledger: [] };
    const r = s.roofing || {};
    Object.assign(r, {
      contractors: [], salesStaff: [], workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], receipts: [],
      safetySignoffs: [], dailyProgress: [], crewLog: [], savedWorkOrders: [], watchlist: [], passed: [], reviews: [], disputes: [],
      invoiceDrafts: [], purchaseOrders: [], workerSeats: 0, salesSeats: 0, outsideSeats: 0, outsidePartners: []
    });
    r.subscriptions = { ...(r.subscriptions || {}), mrr: 0, arr: 0, activeContractors: 0, activeSales: 0, activeOutsidePartners: 0, invoices: [], seatPayments: [], history: [], lastBillingRun: null };
    s.roofing = r;
    delete s.simulation;
    localStorage.setItem(k, JSON.stringify(s));
    await new Promise((resolve) => { const req = indexedDB.deleteDatabase('tsf-demo-store'); req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve; });
  }, { k: KEY, owner: OWNER });
  // ---------- Books BEFORE the job: clean office baseline ----------
  const B0 = 'Books before the job — clean office';
  await go('/accounting');
  await cap(B0, 'BEFORE — Accounting overview (clean office)', 'Before any job starts, the accounting portal shows the clean opening position: no revenue, no costs, no invoices and no escrow.', { role: 'Admin' });
  await go('/accounting/journal');
  await cap(B0, 'BEFORE — Journal entries (opening entry only)', 'The journal holds one opening entry for the $500,000 company funds. No job entries exist yet. Watch this same screen update instantly as the roofing job moves from quote to final receipt.', { role: 'Admin' });
  await go('/accounting/pl');
  await cap(B0, 'BEFORE — Profit and loss (no revenue or costs)', 'Profit and loss starts at zero: no revenue, no material cost, no labour and no net income.', { role: 'Admin' });
  await go('/accounting/balance');
  await cap(B0, 'BEFORE — Balance sheet (opening position)', 'The balance sheet starts balanced with company cash and owner equity only. This is the before picture for the after-job comparison.', { role: 'Admin' });
  await go('/accounting/jobs');
  await cap(B0, 'BEFORE — Job costing (no jobs yet)', 'Job costing is empty before the roofing job runs. The next chapters follow the quote request, the job, the money and the same books after completion.', { role: 'Admin' });

  await go('/simulation');
  await page.waitForSelector('[data-action="simulation-build"]', { timeout: 10000 });
  const beforeBuild = await readState();
  console.log('BEFORE_BUILD', JSON.stringify({ customers: (beforeBuild.customers || []).length, sales: (beforeBuild.roofing.salesStaff || []).length, partners: (beforeBuild.roofing.contractors || []).length }));
  await cap('Simulation ecosystem', 'Owner controls — Simulation page before building', 'The administrator opens Simulation from People & access. One click builds a temporary test office of 1 administrator, 50 sales staff, 50 partner contractors with single and multiple crews, a sign-in for every crew, and 50 customers. Nothing is real and everything is tagged for one-step deletion.', { role: 'Admin' });

  await page.locator('[data-action="simulation-build"]').click();
  await page.waitForTimeout(1500);
  const built = await readState();
  const simSalesList = (built.roofing.salesStaff || []).filter((x) => x.simulation === true);
  const simPartnerList = (built.roofing.contractors || []).filter((x) => x.simulation === true);
  const simCustomerList = (built.customers || []).filter((x) => x.simulation === true);
  const simStaff = (built.staffAccounts || []).filter((x) => x.simulation === true);
  console.log('SIM_BUILT', JSON.stringify({ sales: simSalesList.length, partners: simPartnerList.length, customers: simCustomerList.length, staff: simStaff.length, crews: simPartnerList.reduce((n, c) => n + (c.crews || []).length, 0), multi: simPartnerList.filter((c) => (c.crews || []).length > 1).length }));
  await cap('Simulation ecosystem', 'Simulation ecosystem created — 1 admin · 50 sales · 50 partners · 50 customers', 'The simulation is live: 1 administrator login, 50 sales staff, 50 partner contractors with 96 crews between them (33 partners have more than one crew, up to 4 crews), 96 crew logins and 50 customers. Every record is tagged temporary so the administrator can delete the whole ecosystem later.', { role: 'Admin' });

  const customer = simCustomerList.find((c) => c.id === 'SIM-CUS-01') || simCustomerList[0];
  const partner = simPartnerList.find((c) => (c.crews || []).length >= 3) || simPartnerList.find((c) => (c.crews || []).length > 1) || simPartnerList[0];
  const sales = simSalesList.find((x) => x.id === 'SIM-S-01') || simSalesList[0];
  const workerAcc = simStaff.find((a) => a.role === 'worker' && a.refId === partner.id) || simStaff.find((a) => a.role === 'worker');
  const worker = { id: workerAcc.refId, email: workerAcc.email, name: workerAcc.name, company: workerAcc.company, crew: workerAcc.crew || (partner.crews || ['Crew A'])[0] };
  console.log('CAST', JSON.stringify({ customer: customer.name, partner: partner.company + ' / ' + partner.name, crews: partner.crews, sales: sales.name, worker: worker.name + ' / ' + worker.crew }));
  stats.cast = { customer, partner: { id: partner.id, name: partner.name, company: partner.company, email: partner.email, city: partner.city, crews: partner.crews }, sales: { id: sales.id, name: sales.name, email: sales.email }, worker: { ...worker, accountId: workerAcc.id }, owner: OWNER };

  await go('/team');
  await cap('Simulation ecosystem', 'People & access shows the simulated staff', 'People & access lists the simulated administrator, sales associates, partner contractors and crew logins next to the real owner account. Each person has a role, sign-in and a record of saved work.', { role: 'Admin' });
  await go('/contractors');
  await cap('Simulation ecosystem', 'Partner cards — 50 simulated contractors and their crews', 'Partner cards shows the 50 simulated partner contractors, ratings, cities and crew counts. The first partner, ' + partner.company + ', runs ' + (partner.crews || []).length + ' crews.', { role: 'Admin' });
  await go('/sales-customers');
  await cap('Simulation ecosystem', 'Customer book — 50 simulated homeowners', 'The customer book holds the 50 simulated customers with their addresses, cities, phone numbers and lead stage, ready to be quoted and run through the roofing portal.', { role: 'Admin' });
  await go('/subscriptions');
  await cap('Simulation ecosystem', 'Subscription revenue counts the simulated seats', 'Subscription revenue updates as soon as the ecosystem is created: 50 sales seats and the partner seats (with extra crew seats) add to monthly recurring revenue, all temporary.');

  // ---------- ROOFING JOB WALKTHROUGH ----------
  const J = 'Roofing job walkthrough';
  // Step 1: customer requests a roofing quote
  await setRole('customer', { email: customer.email, name: customer.name });
  await go('/quote');
  await page.fill('#q-phone', customer.phone || '403-555-0142');
  await page.fill('#q-address', `${customer.address}, ${customer.city}`);
  await page.fill('#q-desc', 'Full roof replacement on our home. Tear off the old shingles, replace any soft sheathing, install new architectural shingles, ridge vent and flashing. Please measure the roof and send a quote.');
  const roofBox = page.locator('input[name="q-trade"][value="Roofing"]');
  if (await roofBox.count() && !(await roofBox.isChecked())) await roofBox.check();
  for (const t of ['Siding', 'Windows & doors', 'Masonry stone', 'Solar PV', 'Heating & cooling', 'Electrical', 'Plumbing', 'Steamfitting', 'Carpentry', 'Drywall', 'Welding', 'Eavestrough', 'Painting', 'Insulation & air sealing', 'Concrete flatwork', 'Renovation']) {
    const box = page.locator(`input[name="q-trade"][value="${t}"]`);
    if (await box.count() && await box.isChecked()) await box.uncheck();
  }
  await cap(J, 'Step 1 — Customer requests a roofing quote in the public quote portal', `${customer.name} (simulated customer ${customer.id}) opens the quote form at ${customer.address}, ${customer.city}, chooses Roofing only and describes the full tear-off and re-shingle.`, { role: 'Customer', fullPage: true });
  await page.locator('form[data-action="quote-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1000);
  await cap(J, 'Step 2 — Quote request submitted and confirmed', 'The customer sees a confirmation that the roofing quote request was received. The request lands in the office quote inbox for an estimator to price.', { role: 'Customer', fullPage: true });

  // Step 3: office quote inbox
  await setRole('admin', { owner: OWNER });
  await go('/quotes');
  let st = await readState();
  const reqs = (st.roofing.quoteRequests || []).filter((q) => String(q.customerEmail || '').toLowerCase() === customer.email.toLowerCase() || q.customer === customer.name);
  const req = reqs.sort((a, b) => String(b.id).localeCompare(String(a.id)))[0] || (st.roofing.quoteRequests || [])[0];
  console.log('REQ', req && req.id, req && req.trade);
  await cap(J, 'Step 3 — Office opens the quote inbox', `The office sees the new roofing request from ${customer.name} (${req?.id}) in the quote inbox, with the customer, address and a button to open the estimator.`, { role: 'Admin' });

  // Step 4: estimator prices the roofing quote
  await go('/quotes');
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (await page.locator('[data-est-field="address"]').isVisible().catch(() => false)) break;
    const visibleCta = page.locator(`[data-qr-estimate="${req.id}"]:visible`).first();
    if (await visibleCta.count()) {
      if (attempt < 2) await visibleCta.click({ timeout: 8000 }).catch(() => {});
      else await visibleCta.evaluate((el) => el.click()).catch(() => {});
    } else {
      const reqRow = page.locator(`tr:has-text("${req.id}") button, .card:has-text("${req.id}") button`).first();
      if (await reqRow.count()) await reqRow.click({ timeout: 6000 }).catch(() => {});
    }
    await page.waitForTimeout(1000);
  }
  await page.waitForSelector('[data-est-field="address"]', { timeout: 10000 });
  await page.fill('[data-est-field="address"]', customer.address);
  await page.fill('[data-est-field="city"]', customer.city);
  await page.fill('[data-est-field="postal"]', customer.postalCode || 'T1B 1A0');
  await page.fill('[data-est-field="areaSqft"]', '2600');
  await page.waitForTimeout(600);
  const quoted = await page.locator('[data-est-summary] .card .num').first().innerText().catch(() => '');
  stats.quoted = quoted.trim();
  console.log('QUOTED', stats.quoted);
  await cap(J, 'Step 4 — Estimator prices the roofing job', `The office opens the roofing request in the estimator, enters the measured area (2,600 sq ft) and the app prices the job from the rate book. Summary price ${stats.quoted}.`, { role: 'Admin' });
  await page.locator('[data-est-send]').click();
  await page.waitForTimeout(1200);
  st = await readState();
  const est = (st.roofing.estimates || []).filter((e) => e.customerEmail === customer.email || e.customer === customer.name).sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
  const quote = (st.roofing.quotes || []).filter((q) => q.customerEmail === customer.email || q.customer === customer.name).sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
  const job = (st.roofing.workOrders || []).filter((w) => (w.customerEmail === customer.email || w.customer === customer.name) && (!w.trade || w.trade === 'roofing')).sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
  stats.est = est; stats.quote = quote; stats.job = job;
  console.log('CREATED', JSON.stringify({ est: est && est.id, quote: quote && quote.id, job: job && job.id, estimate: job && job.estimate, bundles: job && (job.bundles || job.squares) }));
  await cap(J, 'Step 5 — Quote and draft work order are created', 'Sending the quote creates the numbered estimate, the customer quote and a draft work order for the roofing job, all linked together.', { role: 'Admin' });

  // Save the real quote PDF from the quote portal (Save PDF downloads the actual file).
  try {
    await go('/quote-portal');
    const pdfBtn = page.locator(`[data-quote-pdf="${quote.id}"]:visible`).first();
    if (await pdfBtn.count()) {
      await pdfBtn.scrollIntoViewIfNeeded().catch(() => {});
      await cap(J, 'Step 6 — Quote portal holds the sent quote and the real PDF', 'The quote portal lists the sent quote with its own buttons: open work order, view PDF, save PDF and email PDF. The saved PDF is included in the PDF library at the end of this gallery.', { role: 'Admin', scrollTo: `[data-quote-pdf="${quote.id}"]` });
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 12000 }),
        pdfBtn.click()
      ]);
      const qfile = savePdfFile(`quote-${quote.id}.pdf`, fs.readFileSync(await download.path()));
      stats.pdfs.push({ kind: 'Quote & estimate PDF', name: `Quote ${quote.id}`, file: qfile, desc: `Quote and estimate PDF for ${customer.name}, ${job.id} · ${stats.quoted} · screenshot of every page in the PDF library` });
      console.log('QUOTE_PDF', qfile);
      await page.waitForTimeout(600);
      await cap(J, 'Step 7 — Real quote PDF saved from the app', 'The quote PDF is generated by the app and saved as a real PDF file. Its pages are shown in the PDF library section of this gallery.', { role: 'Admin', fullPage: true });
    } else {
      console.log('QUOTE_PDF_BUTTON_NOT_FOUND');
    }
  } catch (err) {
    console.log('QUOTE_PDF_FAILED', err.message);
  }

  // Customer sees and accepts the quote
  await setRole('customer', { email: customer.email, name: customer.name });
  await go('/customer-estimates');
  await cap(J, 'Step 8 — Customer sees the roofing quote in the customer portal', `${customer.name} opens the customer estimate portal and sees the roofing quote with the price, scope and an Accept button.`, { role: 'Customer' });
  const estBtn = page.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${est.id}"]:visible`).first();
  await estBtn.waitFor({ timeout: 10000 });
  await estBtn.click();
  await page.waitForSelector('#cst-est-agree', { timeout: 10000 });
  await cap(J, 'Step 9 — Customer reviews the quote and signs acceptance', 'The quote detail opens inside a modal with the full scope and price. The customer ticks the agreement box and types their full name to sign electronically.', { role: 'Customer', fullPage: false, kind: 'modal' });
  await page.locator('#cst-est-agree').check();
  await page.locator('#cst-est-name').fill(customer.name);
  await cap(J, 'Step 10 — Customer signs the roofing quote electronically', `${customer.name} signs the quote. The signature is recorded on the estimate and the accepted job moves to the auction step.`, { role: 'Customer', fullPage: false, kind: 'modal' });
  await page.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
  await page.waitForTimeout(1000);
  await cap(J, 'Step 11 — Quote accepted; job page shows the next step', 'The quote is accepted and locked. The office opens the job and the exact-order card lists every step that must happen next, starting with the partner auction.', { role: 'Customer' });

  // Office posts the job to auction
  await setRole('admin', { owner: OWNER });
  await go(`/job/${job.id}`);
  await cap(J, 'Step 12 — Office reviews the accepted roofing job', `The office opens accepted job ${job.id} for ${customer.name}. The customer agreement is signed and the auction is the next step in the exact order.`, { role: 'Admin', scrollTo: '.next-step' });
  const post = page.locator('[data-action="wo-send-auction"]:visible').first();
  await post.waitFor({ timeout: 10000 });
  await post.click();
  await page.waitForTimeout(1000);
  await cap(J, 'Step 13 — Office posts the roofing job to the partner auction', `Tiger Striped posts ${job.id} to the partner auction with the listed price and reserve. Partners see the trade, address and rate, then bid for their crew.`, { role: 'Admin', scrollTo: '.next-step' });

  // Partner bids
  await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
  await go('/auction-portal');
  await cap(J, 'Step 14 — Partner sees the open roofing auction', `${partner.company} opens the partner auction portal and sees the roofing job open for bids.`, { role: 'Partner' });
  await go(`/job/${job.id}`);
  const bidBtn = page.locator('[data-action="bid-open"]:visible').first();
  await bidBtn.waitFor({ timeout: 10000 });
  await bidBtn.click();
  await page.waitForSelector('#bid-amount', { timeout: 10000 });
  st = await readState();
  const wA = (st.roofing.workOrders || []).find((w) => w.id === job.id) || job;
  const reserve = Number(wA.auction?.reservePerBundle) || 50;
  const listed = Number(wA.auction?.listedPerBundle) || reserve;
  const myBid = Math.max(reserve, Math.round((reserve + (listed - reserve) * 0.25) * 100) / 100);
  await page.fill('#bid-amount', String(myBid));
  if (await page.locator('#bid-crew').count()) await page.fill('#bid-crew', '6');
  if (await page.locator('#bid-crew-name').count()) {
    const sel = page.locator('#bid-crew-name');
    const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => e.value));
    const pick = (partner.crews || []).find((c) => opts.includes(c)) || opts[0];
    if (pick) await sel.selectOption(pick);
  }
  await cap(J, 'Step 15 — Partner places a bid and assigns a crew', `${partner.name} at ${partner.company} bids $${myBid} per bundle for ${job.id} and assigns ${partner.crews?.[0] || 'Crew A'} with 6 crew members. The bid fee is paid from the partner wallet.`, { role: 'Partner', fullPage: false, kind: 'modal' });
  stats.bid = myBid;
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1100);
  await cap(J, 'Step 16 — Bid is in on the roofing job', 'The bid is recorded on the job and the partner portal shows it as the leading bid, ready for the office to award the work.', { role: 'Partner' });

  // Office awards
  await setRole('admin', { owner: OWNER });
  await go(`/job/${job.id}`);
  const award = page.locator('[data-action="award-job"]:visible').first();
  await award.waitFor({ timeout: 10000 });
  await award.click();
  await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10000 });
  await cap(J, 'Step 17 — Office closes the auction and awards the job', `Tiger Striped closes the ${job.id} auction and awards the work to ${partner.company}, the winning partner at $${myBid} per bundle. The award receipt is filed automatically.`, { role: 'Admin', fullPage: false, kind: 'modal' });
  await page.locator('form[data-action="award-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1100);
  await cap(J, 'Step 18 — Job is awarded to the simulated partner', `${partner.company} has won the job. The next step in the exact order is the customer contract signature.`, { role: 'Admin', scrollTo: '.next-step' });

  // Customer signs contract
  await setRole('customer', { email: customer.email, name: customer.name });
  await go('/customer-contracts');
  await cap(J, 'Step 19 — Customer opens the roofing contract', `${customer.name} sees the roofing contract waiting for signature in the customer portal.`, { role: 'Customer' });
  const sign = page.locator(`[data-action="contract-sign-open"][data-id="${job.id}"]:visible`).first();
  await sign.waitFor({ timeout: 10000 });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (await page.locator('#ctr-agree').isVisible().catch(() => false)) break;
    await page.evaluate(() => { document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open'); }).catch(() => {});
    if (attempt === 0) await sign.click({ timeout: 5000 }).catch(() => {});
    else await sign.evaluate((el) => el.click()).catch(() => {});
    await page.waitForTimeout(700);
  }
  await page.waitForSelector('#ctr-agree', { timeout: 10000 });
  await page.locator('#ctr-agree').check();
  await page.locator('#ctr-name').fill(customer.name);
  await cap(J, 'Step 20 — Customer signs the roofing contract', `${customer.name} agrees to the contract terms, types their full name and signs. The signed contract is stored in Documents and locks the scope and price.`, { role: 'Customer', fullPage: false, kind: 'modal' });
  await page.locator('form[data-action="contract-sign"] button[type="submit"]').click();
  await page.waitForTimeout(1100);
  await cap(J, 'Step 21 — Contract signed and filed', 'The roofing contract is signed and filed on the job. The signed copy is available to the customer and the office as a PDF.', { role: 'Customer' });

  // Office material order + invoice
  await setRole('admin', { owner: OWNER });
  await go(`/job/${job.id}`);
  await cap(J, 'Step 22 — Office opens the job after contract signing', `Job ${job.id} now has an accepted quote, a winning partner and a signed customer contract. The office orders materials and raises the invoice next.`, { role: 'Admin', scrollTo: '.next-step' });
  const matBtn = page.locator('[data-action="job-material-order"]:visible').first();
  if (await matBtn.count()) { await matBtn.click(); await page.waitForTimeout(900); }
  await go(`/job/${job.id}`);
  const invBtn = page.locator('[data-action="job-invoice"]:visible').first();
  await invBtn.waitFor({ timeout: 10000 }).catch(() => {});
  if (await invBtn.count()) {
    await invBtn.click();
    await page.waitForTimeout(900);
    await cap(J, 'Step 23 — Office creates the customer invoice', `Tiger Striped raises the customer invoice for ${job.id}. The invoice PDF is generated by the app, filed in Documents and is ready for the customer to pay into escrow.`, { role: 'Admin', fullPage: false, kind: 'modal' });
    if (await page.locator('#modal-root .modal').count()) await closeModal();
  }
  st = await readState();
  const inv = (st.invoices || []).find((i) => i.woId === job.id);
  stats.invoice = inv;
  console.log('INVOICE', JSON.stringify(inv && { id: inv.id, amount: inv.amount, gst: inv.gst, total: inv.total, status: inv.status }));

  // Books checkpoint: invoice issued
  await go('/accounting/journal');
  await cap('Books updates after each step', 'Books after the invoice — revenue and GST are posted', `Issuing invoice ${inv?.id || ''} posts a balanced journal entry automatically: the customer receivable (with GST) is debited and roofing revenue plus GST collected are credited. Nothing is typed in twice.`, { role: 'Admin' });

  // Customer pays into escrow
  await go(`/job/${job.id}`);
  const payBtn = page.locator('[data-action="job-pay-customer"]:visible').first();
  await payBtn.waitFor({ timeout: 10000 }).catch(() => {});
  if (await payBtn.count()) {
    await payBtn.click();
    await page.waitForTimeout(800);
    await cap(J, 'Step 24 — Customer pays the invoice into Tiger Striped escrow', `${customer.name} pays the ${job.id} invoice into Tiger Striped escrow. The money is held for the job, not counted as company revenue yet, and a receipt PDF is filed.`, { role: 'Admin', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="job-pay-customer-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1100);
  }
  await go('/accounting/journal');
  await cap('Books updates after each step', 'Books after the escrow payment — cash and escrow liability', 'The customer payment posts to cash with a matching escrow liability. Customer money is held in trust and is never counted as revenue until the job is accepted and released.', { role: 'Admin' });
  await go('/escrow-register');
  await cap(J, 'Step 25 — Escrow register shows the customer money held', `The escrow register shows the customer money held for ${job.id}. Material money can leave escrow only after Tiger Striped pays the supplier invoice in full.`, { role: 'Admin' });

  // Supplier payment
  await go(`/job/${job.id}`);
  const supBtn = page.locator('[data-action="acct-supplier-open"]:visible').first();
  await supBtn.waitFor({ timeout: 10000 }).catch(() => {});
  if (await supBtn.count()) {
    await supBtn.click();
    await page.waitForSelector('form[data-action="acct-supplier-submit"]', { timeout: 10000 });
    await cap(J, 'Step 26 — Office pays the roofing supplier', `Tiger Striped pays the supplier invoice for ${job.id} from company funds. Paying the supplier unlocks the exact material cost for release from escrow.`, { role: 'Admin', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="acct-supplier-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1100);
  }
  await go('/accounting/journal');
  await cap('Books updates after each step', 'Books after the supplier payment — materials cost and payable', 'The supplier payment records the material cost of the job, clears the supplier payable and posts the GST paid on purchases. The job margin updates at the same time.', { role: 'Admin' });
  await go('/purchase-orders');
  await cap(J, 'Step 27 — Purchase order and supplier invoice are matched', 'Every material order, supplier invoice and payment is recorded automatically on the purchase order and linked to the job in the books.', { role: 'Admin' });

  // Material release
  await go(`/job/${job.id}`);
  const relBtn = page.locator('[data-action="job-release-material"]:visible').first();
  await relBtn.waitFor({ timeout: 10000 }).catch(() => {});
  if (await relBtn.count()) { await relBtn.click(); await page.waitForTimeout(1000); }
  await cap(J, 'Step 28 — Exact material cost releases from escrow', `Only the supplier invoice amount leaves escrow to reimburse Tiger Striped for ${job.id}. The rest of the customer money stays held until the work is finished and accepted.`, { role: 'Admin', scrollTo: '.next-step' });
  await go('/accounting/journal');
  await cap('Books updates after each step', 'Books after the material release — escrow released to company cash', 'Releasing the exact material cost moves that amount out of the escrow liability and reimburses company cash. The remaining customer money stays in escrow until completion is accepted.', { role: 'Admin' });

  // Partner signs the labour agreement
  await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
  await go(`/contractor-agreement/${job.id}`);
  const signForm = page.locator('form[data-action="contractor-contract-sign"]');
  const signBtn = page.locator('[data-action="contractor-sign-open"]:visible').first();
  await Promise.race([signForm.waitFor({ timeout: 10000 }).catch(() => {}), signBtn.waitFor({ timeout: 10000 }).catch(() => {})]);
  if (await signBtn.count()) { await signBtn.click(); await page.waitForSelector('#cctr-name', { timeout: 10000 }); }
  if (await page.locator('#cctr-name').count()) {
    await page.fill('#cctr-name', partner.name);
    await page.locator('#cctr-agree').check();
  }
  await cap(J, 'Step 29 — Partner signs the labour and installation agreement', `${partner.company} signs the roofing agreement for ${job.id}. The labour price is locked at the winning bid of $${myBid} per bundle and the signed agreement is filed.`, { role: 'Partner', fullPage: true });
  if (await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').count()) {
    await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').click();
    await page.waitForTimeout(1100);
  }

  // Worker safety sign-off
  await setRole('worker', { email: worker.email, name: worker.name, company: partner.company, id: partner.id });
  await go(`/job/${job.id}`);
  const safety = page.locator('[data-action="safety-open"]:visible').first();
  await safety.waitFor({ timeout: 10000 }).catch(() => {});
  if (await safety.count()) {
    await safety.click();
    await page.waitForSelector('#saf-foreman-ack', { timeout: 10000 });
    await page.locator('#saf-foreman-ack').check();
    const row = page.locator('#saf-crew-lines [data-crew-row]').first();
    const key = await row.getAttribute('data-key');
    await page.fill(`#saf-crew-${key}-name`, worker.name);
    await page.fill(`#saf-crew-${key}-sig`, worker.name);
    await page.locator(`#saf-crew-${key}-read`).check();
    await cap(J, 'Step 30 — Crew signs the daily safety papers', `${worker.name} signs the day's fall protection and site safety plan for ${job.id}. No work starts until the crew safety sign-off is signed.`, { role: 'Crew', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="safety-crew-sign"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }

  // Worker QR check-in
  await go(`/checkin/${job.id}`);
  await cap(J, 'Step 31 — Crew opens the QR check-in screen on site', `The check-in QR code opens ${job.id} for ${worker.name}'s crew. The crew taps once and the arrival time is stamped on the job for the office.`, { role: 'Crew' });
  const checkinForm = page.locator('form[data-action="site-checkin-submit"]');
  if (await checkinForm.count()) {
    if (await page.locator('#sc-name').count()) await page.fill('#sc-name', worker.name);
    if (await page.locator('#sc-crew').count()) await page.fill('#sc-crew', worker.crew || 'Crew A');
    if (await page.locator('#sc-note').count()) await page.fill('#sc-note', 'On site 7:10, materials on site');
    await checkinForm.locator('button[type="submit"]').click();
    await page.waitForTimeout(900);
    await cap(J, 'Step 32 — Crew checked in; arrival time stamped', 'The check-in is recorded on the job with the crew name, crew and time. The office sees the crew is on site.', { role: 'Crew' });
  }

  // Progress update
  await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
  await go(`/job/${job.id}`);
  const upd = page.locator('[data-action="job-customer-update-open"]:visible').first();
  await upd.waitFor({ timeout: 10000 }).catch(() => {});
  if (await upd.count()) {
    await upd.click();
    await page.waitForSelector('#cu-pct', { timeout: 10000 });
    await page.fill('#cu-pct', '60');
    await page.fill('#cu-note', 'Crew started today and finished the first section. More tomorrow.');
    await cap(J, 'Step 33 — Partner posts a 60% progress update', `${partner.name} posts a 60% progress update with a note for ${job.id}. The customer sees the update in the customer portal as the work runs.`, { role: 'Partner', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="job-customer-update-save"] button[type="submit"]').click();
    await page.waitForTimeout(1000);
  }

  // Crew completes job (the partner signs off completion for the crew)
  await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
  await go(`/job/${job.id}`);
  const comp = page.locator('[data-action="job-complete-open"]:visible').first();
  await comp.waitFor({ timeout: 10000 }).catch(() => {});
  if (await comp.count()) {
    await comp.click();
    await page.waitForSelector('#jc-work', { timeout: 10000 });
    await page.locator('#jc-work').check();
    await page.locator('#jc-clean').check();
    await page.locator('#jc-walk').check();
    if (await page.locator('#jc-warranty').count()) {
      await page.locator('#jc-warranty').check();
      if (await page.locator('#jc-warranty-number').count()) await page.fill('#jc-warranty-number', 'WR-2026-112');
    }
    await cap(J, 'Step 34 — Partner and crew sign the job complete', `${partner.name} at ${partner.company} confirms the work is done, the site is clean and the walk-through is finished for ${job.id}. The completion checklist and warranty are recorded.`, { role: 'Partner', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="job-complete"] button[type="submit"]').click();
    await page.waitForTimeout(1100);
  } else {
    console.log('COMPLETE_BUTTON_NOT_FOUND');
  }

  // Office accepts, customer accepts, releases payment and holdback
  await setRole('admin', { owner: OWNER });
  await go(`/job/${job.id}`);
  const off = page.locator('[data-action="escrow-office-accept-open"]:visible').first();
  await off.waitFor({ timeout: 10000 }).catch(() => {});
  if (await off.count()) {
    await off.click();
    await page.waitForSelector('#eo-work', { timeout: 10000 });
    await page.locator('#eo-work').check();
    await page.locator('#eo-defects').check();
    await cap(J, 'Step 35 — Tiger Striped accepts the finished roofing work', `The office inspects ${job.id}, confirms the work is complete and signs the Tiger Striped acceptance for the finished job.`, { role: 'Admin', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
    await page.waitForTimeout(1100);
  }
  await go(`/job/${job.id}`);
  const custAcc = page.locator('[data-action="escrow-customer-accept-open"]:visible').first();
  await custAcc.waitFor({ timeout: 10000 }).catch(() => {});
  if (await custAcc.count()) {
    await custAcc.click();
    await page.waitForSelector('#ec-agree', { timeout: 10000 });
    await page.fill('#ec-by', customer.name);
    await page.locator('#ec-agree').check();
    await cap(J, 'Step 36 — Customer accepts the finished roofing work', `${customer.name} accepts the finished ${job.id} work and signs the acceptance. Both sides have now accepted, so the completion balance can leave escrow.`, { role: 'Admin', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="escrow-customer-accept"] button[type="submit"]').click();
    await page.waitForTimeout(1100);
  }
  await go(`/job/${job.id}`);
  const pay = page.locator('[data-action="job-pay-contractor"]:visible').first();
  await pay.waitFor({ timeout: 10000 }).catch(() => {});
  if (await pay.count()) {
    await pay.click();
    await page.waitForSelector('form[data-action="job-pay-contractor-submit"]', { timeout: 10000 });
    await cap(J, 'Step 37 — Office pays the partner contractor from escrow', `Tiger Striped releases the completion money from escrow and pays ${partner.company} for ${job.id}. The customer final receipt and contractor payment receipt are filed.`, { role: 'Admin', fullPage: false, kind: 'modal' });
    await page.locator('form[data-action="job-pay-contractor-submit"] button[type="submit"]').click();
    await page.waitForTimeout(1300);
  }
  await go('/accounting/journal');
  await cap('Books updates after each step', 'Books after contractor payment — labour cost and holdback', 'Paying the partner records the labour cost of the job, pays out the partner earnings and keeps the holdback in the books until it is released.', { role: 'Admin' });
  await go(`/job/${job.id}`);
  const hb = page.locator('[data-action="job-holdback-release"]:visible').first();
  await hb.waitFor({ timeout: 10000 }).catch(() => {});
  if (await hb.count()) {
    await cap(J, 'Step 38 — Office releases the contractor holdback', `After the job is accepted and paid, the office releases the partner holdback held on ${job.id}. The release is posted to the books automatically.`, { role: 'Admin', scrollTo: '.next-step' });
    await hb.click();
    await page.waitForTimeout(1200);
    if (await page.locator('#modal-root .modal').count()) {
      const sub = page.locator('#modal-root .modal button[type="submit"]').first();
      if (await sub.count()) { await sub.click(); await page.waitForTimeout(1100); }
    }
    await cap(J, 'Step 39 — Holdback released; job is financially closed', 'The holdback release is posted automatically and the job page is closed out. The partner has been paid in full and all papers are on file.', { role: 'Admin', scrollTo: '.next-step' });
  } else {
    console.log('HOLDBACK_BUTTON_NOT_FOUND');
  }
  await go('/accounting/journal');
  await cap('Books updates after each step', 'Books after holdback release — final labour cost settled', 'The holdback release clears the last job-related liability and settles the final labour cost of the job. The books now hold every step from quote to final payment.', { role: 'Admin' });
  await go(`/job/${job.id}`);
  await cap(J, 'Step 40 — Roofing job closed and receipt filed', `Job ${job.id} is closed: quoted, accepted, auctioned, awarded, contracted, material ordered, invoiced, escrow funded, supplier paid, crew checked in and completed, accepted by both sides, contractor paid, holdback released and receipts filed.`, { role: 'Admin', scrollTo: '.next-step' });
  await go('/roofing-documents');
  await cap(J, 'Step 41 — Documents & invoices hold every signed paper and PDF', 'Every signed contract, agreement, invoice, receipt, award receipt, purchase order and payment record is filed automatically for the job.', { role: 'Admin' });

  // Customer documents
  await setRole('customer', { email: customer.email, name: customer.name });
  await go('/customer-documents');
  await cap(J, 'Step 42 — Customer sees the final documents and PDFs', `${customer.name} opens the customer documents page and can open or download the final invoice, receipts, signed contract and agreements for ${job.id}.`, { role: 'Customer' });

  // Save all real PDF documents generated for this job
  st = await readState();
  const docs = (st.roofing.documents || []).filter((d) => d && d.woId === job.id);
  console.log('DOCS', docs.map((d) => `${d.kind}:${d.name}:${String(d.dataUrl || '').slice(0, 30)}`).join(' | '));
  const seenPdf = new Set();
  for (const d of docs) {
    const url = String(d.dataUrl || '');
    if (!url.startsWith('data:application/pdf;base64,')) continue;
    const base = savePdfFile(d.fileName || d.name || `${d.kind}-${job.id}.pdf`, url.split(',')[1], true);
    if (seenPdf.has(base)) continue;
    seenPdf.add(base);
    const labelText = `${d.kind} ${d.name} ${d.fileName || ''}`;
    const kindLabel = /invoice/i.test(labelText) ? 'Invoice PDF' : /receipt/i.test(labelText) ? (/escrow/i.test(labelText) ? 'Escrow receipt PDF' : 'Receipt PDF') : /contract|agreement/i.test(labelText) ? 'Signed contract PDF' : /purchase|po/i.test(labelText) ? 'Purchase order PDF' : 'Job document PDF';
    stats.pdfs.push({ kind: kindLabel, name: d.name || base, file: base, desc: `${job.id} · ${d.kind || 'document'} · screenshot of every page in the PDF library` });
  }
  const invFound = (st.invoices || []).find((i) => i.woId === job.id);
  stats.jobSummary = { id: job.id, estimate: job.estimate, bid: myBid, quote: stats.quoted, invoice: invFound, total: invFound?.total, address: `${customer.address}, ${customer.city}`, customer: customer.name };
  console.log('PDFS', JSON.stringify(stats.pdfs.map((p) => `${p.kind}:${p.file}`)));

  // ---------- Books AFTER the job: the same pages, now updated by the completed roofing job ----------
  await setRole('admin', { owner: OWNER });
  const B1 = 'Books after the job — completed roofing job';
  const invNo = invFound?.id || stats.invoice?.id || '';
  await go('/accounting');
  await cap(B1, 'AFTER — Accounting overview (roofing job posted)', `After ${job.id} is paid, accepted, closed and the holdback released, the accounting portal shows the roofing job's revenue, material cost, labour cost, profit, GST and the receipts filed automatically. Compare with the clean BEFORE overview.`, { role: 'Admin' });
  await go('/accounting/pl');
  await cap(B1, 'AFTER — Profit and loss (revenue and costs posted)', `The profit and loss statement now carries the ${job.id} sale, material cost, labour cost, holdback settlement and net income. No figures were typed into the books; every line came from a job button.`, { role: 'Admin' });
  await go('/accounting/balance');
  await cap(B1, 'AFTER — Balance sheet (still balanced)', 'After the job the balance sheet shows cash received and released from escrow, GST collected and paid, any holdback payable and the job profit in equity. Assets still equal liabilities plus equity.', { role: 'Admin' });
  await go('/accounting/jobs');
  await cap(B1, 'AFTER — Job costing (the roofing job is costed)', `Job costing now shows ${job.id} with its own sale price, material cost, labour cost, fee and profit, separate from every other job.`, { role: 'Admin' });
  await go('/accounting/financials');
  await cap(B1, 'AFTER — Job financials (sold, material, labour, margin)', 'Job financials list the sold price, material invoice, winning labour bid, holdback, margin and every payment for the roofing job.', { role: 'Admin' });
  await go('/accounting/journal');
  await cap(B1, 'AFTER — Journal entries (invoice, escrow, materials, labour, holdback)', `The journal now lists every balanced entry posted by ${job.id}: invoice and GST, customer escrow payment, supplier payment, material release from escrow, contractor payment and holdback release. Compare with the opening-entry-only BEFORE journal.`, { role: 'Admin' });
  await go('/escrow-register');
  await cap(B1, 'AFTER — Escrow register (held, released, refunded)', 'The escrow register shows the customer money that was held, the material cost released to the company, the completion payment to the partner and the final refund or release, with nothing left owing.', { role: 'Admin' });

  // ---------- ACCOUNTING & BOOKKEEPING FILES ----------
  const BK = 'Accounting & bookkeeping';
  const acctPages = [
    ['overview', 'Accounting overview', 'Every customer escrow payment, supplier payment, material release, contractor payout and holdback release posts itself into double-entry accounting. The overview shows the live position after the roofing job.'],
    ['banking', 'Banking and reconciliation', 'Money in and money out is matched to the bank feed. Escrow is separated from company cash, so customer money is never counted as revenue.'],
    ['cashflow', 'Cash flow', 'The cash flow forecast updates from open invoices, supplier bills, escrow releases and upcoming payouts.'],
    ['chart', 'Chart of accounts', 'Tiger Striped uses a standard double-entry chart of accounts: cash, escrow, receivables, payables, inventory, revenue, cost of sales and GST.'],
    ['journal', 'Journal entries', 'Every business event created a balanced journal entry automatically: debit one account, credit another, with the job, invoice or payment linked. The roofing job entries are all listed here.'],
    ['budgets', 'Budgets', 'Budgets compare planned spending and job costs against what actually happened in the books.'],
    ['overhead', 'Overhead and tax', 'Monthly overhead bills, owner salary, CRA set-aside and GST are calculated from the ledger automatically.'],
    ['pl', 'Profit and loss', 'The profit and loss statement is built from the ledger: revenue is recognised when invoiced, and material, labour and overhead costs are matched to the job.'],
    ['balance', 'Balance sheet', 'Assets, liabilities and equity are in balance. Customer escrow money is a liability until it is earned or released.'],
    ['jobs', 'Job costing', 'The roofing job carries its own revenue, material cost, labour cost, supplier payments and profit, costed separately from everything else.'],
    ['financials', 'Job financials', 'Job financials show the sold price, material invoice, winning labour bid, holdback and margin for the job.'],
    ['close', 'Month-end close', 'Month-end checks the ledger, reconciles the bank, reviews holdbacks and closes the period.'],
    ['tax', 'GST and compliance', 'GST collected on the sale and GST paid on materials are tracked automatically, with the net remittance and filing dates.'],
    ['t5018', 'T5018 slips', 'Contractor payments are tracked by partner for T5018 reporting. The simulated partner payment is recorded automatically.'],
    ['statements', 'Customer statements', 'The customer statement is built from invoices, receipts and open balances for the simulated homeowner.'],
    ['exports', 'Export and email', 'Reports and spreadsheets export from the same ledger, ready for the accountant.'],
    ['loans', 'Loans and debt', 'Loan balances, payments, interest and principal are tracked as ledger accounts.'],
    ['spend', 'Trips and write-offs', 'Business expenses, trips and write-offs are captured with receipts and posted to the right accounts.'],
    ['sheets', 'Spreadsheets', 'Trade workbooks and accountant working papers are generated from the same ledger as the reports.'],
    ['meetings', 'Accountant meetings', 'The built-in accountant reviews the books, flags issues and keeps a record of each weekly review.']
  ];
  for (const [tab, label, exp] of acctPages) {
    await go(tab === 'overview' ? '/accounting' : `/accounting/${tab}`);
    await cap(BK, `Accounting files — ${label}`, exp, { role: 'Admin' });
  }
  const extraBooks = [
    ['accounting-portal', 'Accounting portal', 'The accounting portal shows the live bookkeeping dashboard: money in, money out, taxes, job margins and alerts, all updated automatically.'],
    ['receipts', 'Receipts register', 'Every receipt — customer payments, supplier invoices, contractor payments and other receipts — is stored and matched to its ledger entry.'],
    ['escrow-register', 'Escrow register', 'The escrow register shows customer money held, material released, completion balance and refunds for the job.'],
    ['purchase-orders', 'Purchase orders', 'Purchase orders are generated from the job takeoff, sent to suppliers and matched to supplier invoices and payments.'],
    ['partner-money', 'Partner money', 'Partner money shows bid fees, wallets, earnings and payouts. The contractor payout and holdback release are recorded automatically.'],
    ['partner-receipts', 'Partner receipts', 'Partner receipts keep the contractor payment receipts, including the simulated partner.']
  ];
  for (const [route, label, exp] of extraBooks) {
    await go(`/${route}`);
    await cap(BK, `Accounting files — ${label}`, exp, { role: 'Admin' });
  }
  await go('/receipts');
  await cap(BK, 'Receipts — open a stored receipt', 'The receipts register keeps every customer and supplier receipt with an open-file button. Each stored receipt is a real PDF generated by the app and included in the PDF library below.', { role: 'Admin' });

  // Save final state for the portal tour and cleanup scripts.
  const finalState = await readState();
  fs.writeFileSync(path.join(OUT, '.state.json'), JSON.stringify(finalState));
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ sections: [OPEN, 'Simulation ecosystem', B0, J, 'Books updates after each step', B1, BK], shots, stats, savedPdfs: stats.pdfs, cast: stats.cast, quote: stats.quote, est: stats.est, jobSummary: stats.jobSummary }, null, 1));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
  console.log('GALLERY_JOB_OK', shots.length, 'shots', stats.pdfs.length, 'pdfs');
} catch (err) {
  console.error('GALLERY_JOB_FAILED', err.message);
  console.error(err.stack);
  try { fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ sections: [OPEN, 'Simulation ecosystem', B0, J, 'Books updates after each step', B1, BK], shots, stats, savedPdfs: stats.pdfs, cast: stats.cast, quote: stats.quote, est: stats.est, jobSummary: stats.jobSummary }, null, 1)); } catch {}
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
