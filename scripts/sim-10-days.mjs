// Runs a 10-day simulation in the temporary simulation ecosystem through the
// real app screens: builds the simulation, advances the simulated calendar one
// day at a time, runs jobs from quote to final payout each day, and records the
// financial and accounting position before and after.
//
//   node scripts/sim-10-days.mjs
//   node scripts/sim-10-days.mjs --days=1 --jobs=1 --out=/tmp/sim-smoke.json
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? 'true']; }));
const PORT = Number(args.port || 3591);
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'sim.owner@tigerstriped.example';
const OUT = path.resolve(args.out || 'files/simulation-10-days-report.json');
const DAYS = Number(args.days || 10);
const JOBS_PER_DAY = Number(args.jobs || 2);
const START_DATE = args.start || '2026-12-10';
const START_FUNDS = Number(args.funds || 500000);
const DELAY = Number(args.delay || 140);
const logFile = args.log || '/tmp/tsf-sim-10-days.log';
const STATE_FILE = args.state ? path.resolve(args.state) : '/tmp/tsf-sim-state.json';
const PROGRESS_FILE = args.progress ? path.resolve(args.progress) : '/tmp/tsf-sim-progress.json';
const RESUME_MODE = args.resume === 'true' && fs.existsSync(STATE_FILE) && fs.existsSync(PROGRESS_FILE);
const savedState = RESUME_MODE ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : null;
const savedProgress = RESUME_MODE ? JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8')) : null;
fs.writeFileSync(logFile, '');
const log = (...a) => { const line = `[${new Date().toISOString().slice(11, 19)}] ${a.join(' ')}`; console.log(line); fs.appendFileSync(logFile, line + '\n'); };
const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const addIsoDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const simDates = Array.from({ length: DAYS }, (_, i) => addIsoDays(START_DATE, i));

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-sim-10-days-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => fs.appendFileSync(logFile, String(d)));
process.on('exit', () => { try { server.kill(); } catch {} });
for (let i = 0; i < 100; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }

const browser = await firefox.launch({ headless: true });
let page = null;
const errors = [];
const prepPage = async (p) => {
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => { errors.push(e.message); log('PAGEERR', e.message); });
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|NetworkError|API|AbortError|Cross-Origin|NS_ERROR/.test(m.text())) log('CONSOLE', m.text().slice(0, 200)); });
  // Simulated calendar: any app `new Date()` / `Date.now()` reads the current
  // simulated day from localStorage. Timers keep running in real time.
  await p.addInitScript(() => {
    window.addEventListener('unhandledrejection', (ev) => { try { console.error('UNHANDLED_REJECTION', String(ev.reason && ev.reason.stack || ev.reason)); } catch {} });
    const RealDate = Date;
    const nowIso = () => { try { return localStorage.getItem('__simNow') || ''; } catch { return ''; } };
    function SimDate(...args) {
      if (!new.target) return new RealDate(nowIso() || RealDate.now()).toString();
      if (args.length === 0) return new RealDate(nowIso() || RealDate.now());
      return new RealDate(...args);
    }
    SimDate.prototype = RealDate.prototype;
    SimDate.now = () => new RealDate(nowIso() || RealDate.now()).getTime();
    SimDate.UTC = RealDate.UTC;
    SimDate.parse = RealDate.parse;
    window.Date = SimDate;
  });
  await p.route('**/api/**', (r) => r.abort());
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  await p.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
  await p.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = '#tour-invite,#install-banner,#voice-drive-button,#toasts,.toasts,#celebration-cut,.qa-session{display:none!important} *{animation:none!important;transition:none!important}';
      document.head.appendChild(st);
    });
  });
};
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
page = await context.newPage();
await prepPage(page);
if (RESUME_MODE) {
  await page.goto(TARGET + 'styles.css', { waitUntil: 'domcontentloaded' });
  await writeState(savedState);
}
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

async function setSimDay(iso) {
  await page.evaluate((v) => localStorage.setItem('__simNow', `${v}T12:00:00.000Z`), iso);
}

async function readState() {
  await page.waitForTimeout(150);
  let last = {};
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const res = await page.evaluate(async ({ k, keys }) => {
      const get = (key) => new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains('kv')) return resolve(null);
              const g = db.transaction('kv', 'readonly').objectStore('kv').get(key);
              g.onsuccess = () => resolve(g.result ?? null); g.onerror = () => resolve(null);
            } catch { resolve(null); }
          };
          req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
          setTimeout(() => resolve(null), 4000);
        } catch { resolve(null); }
      });
      let s = {};
      try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch {}
      if (!s || !s.version) { const rest = await get('state'); if (rest) s = rest; }
      const [customers, workOrders, invoices, employees] = await Promise.all(keys.map(get));
      const ok = Array.isArray(customers) && Array.isArray(workOrders) && Array.isArray(invoices) && Array.isArray(employees);
      if (Array.isArray(customers)) s.customers = customers;
      if (Array.isArray(workOrders)) s.roofing = { ...(s.roofing || {}), workOrders };
      if (Array.isArray(invoices)) s.invoices = invoices;
      if (Array.isArray(employees)) s.payroll = { ...(s.payroll || {}), employees };
      return { s, ok };
    }, { k: KEY, keys: ['part:customers', 'part:workOrders', 'part:invoices', 'part:employees'] });
    last = res && res.s || {};
    if (res && res.ok) return last;
    await page.waitForTimeout(200);
  }
  return last;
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
    try { localStorage.setItem(k, JSON.stringify(rest)); } catch { try { localStorage.removeItem(k); } catch {} }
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
  await page.waitForTimeout(350);
  const full = await readState();
  const simNow = await page.evaluate(() => { try { return localStorage.getItem('__simNow') || ''; } catch { return ''; } }).catch(() => '');
  full.alerts = [];
  full.adminView = null;
  full.customerSession = '';
  full.staffSession = '';
  full.staffContractorId = null;
  full.auth = { ...(full.auth || {}), onboarded: true, signedOut: false, loginDue: false, lastLogin: simNow || new Date().toISOString(), sessionId: `S-SIM-${Math.random().toString(36).slice(2, 10)}` };
  full.version = 15;
  full.cleanSlate = true;
  if (role === 'admin') {
    full.role = 'admin'; full.auth.email = extra.owner || OWNER; full.profile = { ...(full.profile || {}), email: full.auth.email, name: 'Sunny Okafor' }; full.ownerEmail = full.auth.email; full.ownerName = 'Sunny Okafor';
  } else if (role === 'customer') {
    full.role = 'customer'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name }; full.customerSession = extra.email;
  } else if (role === 'contractor') {
    full.role = 'contractor'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name, company: extra.company }; full.staffSession = extra.email; full.staffContractorId = extra.id;
  } else if (role === 'worker') {
    full.role = 'worker'; full.auth.email = extra.email; full.profile = { ...(full.profile || {}), email: extra.email, name: extra.name, company: extra.company }; full.staffSession = extra.email; full.staffContractorId = extra.id;
  }
  /* Close the old app page BEFORE writing the next session. Its unload save
     then lands first, and the inert page that writes the new state cannot
     overwrite it with the old role. Load the app, read the role back, and
     retry if an old page write landed late. */
  const wantedEmail = String(extra.email || (role === 'admin' ? OWNER : '')).toLowerCase();
  let applied = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const oldPage = page;
    const side = await page.context().newPage({ viewport: { width: 1440, height: 900 } });
    await prepPage(side);
    await side.goto(TARGET + 'styles.css', { waitUntil: 'domcontentloaded' });
    page = side;
    await oldPage.close().catch(() => {});
    await writeState(full);
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 25000 });
    await page.waitForTimeout(200);
    applied = await readState();
    const sessionOk = role === 'customer' ? String(applied.customerSession || '').toLowerCase() === wantedEmail : role === 'contractor' || role === 'worker' ? String(applied.staffSession || '').toLowerCase() === wantedEmail : true;
    if (applied.role === role && sessionOk && String(applied.auth?.email || '').toLowerCase() === wantedEmail && !applied.auth?.signedOut) break;
    log('ROLE_RETRY', role, attempt + 1, JSON.stringify({ gotRole: applied.role, auth: applied.auth, session: applied.customerSession, staff: applied.staffSession }));
    await page.waitForTimeout(300);
    full.alerts = [];
    full.auth = { ...(full.auth || {}), email: extra.email || (role === 'admin' ? OWNER : ''), onboarded: true, signedOut: false, loginDue: false, lastLogin: simNow || new Date().toISOString(), sessionId: `S-SIM-${Math.random().toString(36).slice(2, 10)}` };
  }
  if (args.trace === 'true') {
    const t = applied || await readState();
    log('TRACE role', role, extra.email || '', 'wo', ((t.roofing || {}).workOrders || []).length, 'sample', ((t.roofing || {}).workOrders || []).filter((w) => w.sample).length, 'sampleMode', Boolean(t.sampleMode), 'customers', (t.customers || []).length, 'nowRole', t.role, 'session', t.customerSession, 'auth', JSON.stringify(t.auth || {}), 'hasCust', (t.customers || []).some((c) => String(c.email || '').toLowerCase() === String(extra.email || '').toLowerCase()));
  }
  if (!applied || applied.role !== role) throw new Error(`Role switch to ${role} failed: got ${applied && applied.role}`);
}

async function go(route) {
  await page.evaluate((r) => {
    document.getElementById('celebration-cut')?.remove();
    document.body.classList.remove('cut-open');
    const h = '#' + (r.startsWith('/') ? r : '/' + r);
    if (location.hash !== h) location.hash = h;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    window.scrollTo(0, 0);
  }, route);
  await page.waitForTimeout(DELAY);
}
async function clearOverlay() {
  await page.evaluate(() => { document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open'); }).catch(() => {});
}
async function closeModal() {
  const btn = page.locator('#modal-root .modal [data-modal-close], #modal-root .modal .modal-close').first();
  if (await btn.count().catch(() => 0)) await btn.click().catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(100);
}
async function clickVisible(action, opts = {}) {
  const loc = page.locator(`[data-action="${action}"]:visible`).first();
  await loc.waitFor({ timeout: opts.timeout || 8000 });
  await loc.click();
}
async function fillIf(sel, value) {
  if (await page.locator(sel).count()) await page.fill(sel, String(value));
}
async function submitForm(action) {
  await page.locator(`form[data-action="${action}"] button[type="submit"]`).first().click();
}

// ---------- financial and accounting snapshot from the saved office ----------
function analyze(state) {
  const r = state.roofing || {};
  const wo = (r.workOrders || []).filter((w) => w && !w.sample);
  const invoices = state.invoices || [];
  const escrows = state.escrows || [];
  const purchaseOrders = state.purchaseOrders || [];
  const supplierPayments = state.accounting?.supplierPayments || [];
  const journal = state.accounting?.journal || [];
  const invByWo = new Map(invoices.map((i) => [i.woId, i]));
  const escByWo = new Map(escrows.map((e) => [e.woId, e]));
  const poByWo = new Map();
  const poSubByWo = new Map();
  const poGstByWo = new Map();
  purchaseOrders.forEach((p) => { if (!p || !p.woId) return; poByWo.set(p.woId, round2((poByWo.get(p.woId) || 0) + (Number(p.total) || 0))); poSubByWo.set(p.woId, round2((poSubByWo.get(p.woId) || 0) + (Number(p.subtotal) || 0))); poGstByWo.set(p.woId, round2((poGstByWo.get(p.woId) || 0) + (Number(p.gst) || 0))); });
  const supByWo = new Map();
  supplierPayments.forEach((p) => { if (!p || !p.woId) return; supByWo.set(p.woId, round2((supByWo.get(p.woId) || 0) + (Number(p.amount) || 0))); });

  const rows = wo.map((w) => {
    const inv = invByWo.get(w.id) || {};
    let materials = 0;
    for (const key of Object.keys(w.matQty || {})) materials += (Number(w.matQty[key]) || 0) * (Number((w.matCost || {})[key]) || 0);
    materials = round2(materials);
    const amount = round2(Number(inv.amount) || 0);
    const procurement = round2(Number(inv.procurement) || 0);
    const officeFee = round2(Number(inv.officeFee) || 0);
    const labour = round2(Number(w.contractorPaidAmount) || 0);
    const commission = round2((amount - procurement - officeFee) * 0.08);
    const profit = round2(amount - materials - labour - commission);
    const gst = round2(Number(inv.gst != null ? inv.gst : amount * 0.05) || 0);
    const total = round2(Number(inv.total != null ? inv.total : amount + gst) || 0);
    const bids = Array.isArray(w.auction?.bids) ? w.auction.bids : [];
    const feePaidBids = bids.filter((b) => Number(b.feePaid) > 0);
    const bidFeePaid = round2(feePaidBids.reduce((n, b) => n + (Number(b.feePaid) || 0), 0));
    const bidFeeBase = round2(feePaidBids.reduce((n, b) => n + (Number(b.feeBase) || 0), 0));
    const bidFeeGst = round2(feePaidBids.reduce((n, b) => n + (Number(b.feeGst) || 0), 0));
    const e = escByWo.get(w.id) || {};
    return {
      id: w.id, trade: w.trade || 'roofing', customer: w.customer || '', customerEmail: w.customerEmail || '',
      address: w.address || '', city: w.city || '', winnerId: w.auction?.winnerId || '', winner: w.winner || w.company || '',
      createdAt: w.createdAt || '', completedAt: w.completedAt || '', contractorPaidAt: w.contractorPaidAt || '',
      invoiceId: inv.id || '', invoiceAmount: amount, gst, invoiceTotal: total, procurement, officeFee,
      materials, poSubtotal: round2(poSubByWo.get(w.id) || 0), poGst: round2(poGstByWo.get(w.id) || 0), poTotal: round2(poByWo.get(w.id) || 0), labour, supplierPaid: round2(supByWo.get(w.id) || 0),
      commission, profit, marginPct: amount ? Math.round(profit / amount * 1e4) / 100 : 0,
      contractorHoldback: round2(Number(w.contractorHoldback) || 0),
      invoiceStatus: inv.status || '', escrowStatus: e.status || '',
      funded: round2(Number(e.funded != null ? e.funded : e.amount) || 0),
      materialReleased: round2(Number(e.materialReleased) || 0),
      released: round2(Number(e.releasedAmount) || 0),
      refunded: round2(Number(e.refundedAmount) || 0),
      contractSigned: Boolean(w.contract?.signedAt), agreementSigned: Boolean(w.contractorContract?.signedAt),
      paid: Boolean(w.contractorPaidAt), bidFeePaid, bidFeeBase, bidFeeGst, bidFees: feePaidBids.length,
      _w: w, _inv: inv, _e: e
    };
  });

  const total = (fn) => round2(rows.reduce((n, x) => n + (Number(fn(x)) || 0), 0));
  const byTrade = {};
  rows.forEach((x) => {
    const k = x.trade || 'roofing';
    byTrade[k] = byTrade[k] || { jobs: 0, invoiceAmount: 0, materials: 0, labour: 0, commission: 0, profit: 0, gst: 0 };
    byTrade[k].jobs += 1;
    for (const f of ['invoiceAmount', 'materials', 'labour', 'commission', 'profit', 'gst']) byTrade[k][f] = round2(byTrade[k][f] + (Number(x[f]) || 0));
  });

  // Ledger, account by account.
  const acc = {};
  let dr = 0, cr = 0;
  for (const j of journal) {
    for (const line of (j.lines || [])) {
      const code = String(line.code || '');
      if (!acc[code]) acc[code] = { dr: 0, cr: 0 };
      acc[code].dr = round2(acc[code].dr + (Number(line.dr) || 0));
      acc[code].cr = round2(acc[code].cr + (Number(line.cr) || 0));
      dr = round2(dr + (Number(line.dr) || 0));
      cr = round2(cr + (Number(line.cr) || 0));
    }
  }
  const bal = (code) => round2((acc[code]?.dr || 0) - (acc[code]?.cr || 0));
  const codeType = (code) => code[0] === '1' ? 'asset' : code[0] === '2' ? 'liability' : code[0] === '3' ? 'equity' : code[0] === '4' ? 'revenue' : code[0] === '5' ? 'cogs' : 'expense';
  let assets = 0, liabilities = 0, equityBase = 0, revenue = 0, cogs = 0, expenses = 0;
  for (const code of Object.keys(acc)) {
    const type = codeType(code);
    const b = bal(code);
    if (type === 'asset') assets = round2(assets + b);
    else if (type === 'liability') liabilities = round2(liabilities - b);
    else if (type === 'equity') equityBase = round2(equityBase - b);
    else if (type === 'revenue') revenue = round2(revenue - b);
    else if (type === 'cogs') cogs = round2(cogs + b);
    else if (type === 'expense') expenses = round2(expenses + b);
  }
  const gross = round2(revenue - cogs);
  const net = round2(gross - expenses);
  const earnings = net;
  const equity = round2(equityBase + earnings);
  const balanced = Math.abs(assets - (liabilities + equity)) < 0.01;
  const tradeRevenue = round2(
    -bal('4000') - bal('4010') - bal('4020') - bal('4030') - bal('4040') - bal('4050') - bal('4060') - bal('4070') -
    bal('4080') - bal('4090') - bal('4110') - bal('4120') - bal('4130') - bal('4140') - bal('4150') - bal('4160') -
    bal('4100') - bal('4250') - bal('4270') - bal('4300')
  );
  const bidFeeRevenue = round2(-bal('4200'));
  const expected = {
    jobs: rows.length,
    invoiceAmount: total((x) => x.invoiceAmount),
    gst: total((x) => x.gst),
    invoiceTotal: total((x) => x.invoiceTotal),
    materials: total((x) => x.materials),
    materialsLedger: total((x) => x.poSubtotal > 0 ? x.poSubtotal : x.materials),
    labour: total((x) => x.labour),
    commission: total((x) => x.commission),
    profit: total((x) => x.profit),
    funded: total((x) => x.funded),
    refund: total((x) => x.refunded),
    holdback: total((x) => x.contractorHoldback),
    bidFeeBase: total((x) => x.bidFeeBase),
    bidFeeGst: total((x) => x.bidFeeGst),
    bidFeePaid: total((x) => x.bidFeePaid)
  };
  const expectedItc = total((x) => x.poSubtotal > 0 ? x.poGst : round2(x.materials * 0.05));
  const ledger = {
    journalEntries: journal.length,
    totalDebits: dr, totalCredits: cr,
    trialBalanceBalanced: Math.abs(dr - cr) < 0.01,
    revenue, tradeRevenue, bidFeeRevenue, cogs, expenses, gross, net,
    assets, liabilities, equityBase, earnings, equity, balanceSheetBalanced: balanced,
    cash1000: bal('1000'), escrowCash1050: bal('1050'), escrowPayable2410: -bal('2410'),
    receivables1100: bal('1100'), itc1200: bal('1200'),
    gstPayable2100: round2(-bal('2100')), gstNetOwing: round2(-bal('2100') - bal('1200')),
    apContractors2000: round2(-bal('2000')), apMaterials2050: round2(-bal('2050')),
    holdbackPayable2200: round2(-bal('2200')), commissionPayable2300: round2(-bal('2300')),
    equity3100: round2(-bal('3100')),
    materials5000: bal('5000'), labour5100: bal('5100'), commission6000: bal('6000'),
    revenue4000: round2(-bal('4000')), revenue4010: round2(-bal('4010')), revenue4200: round2(-bal('4200')),
    storeFunds: round2(Number(state.store?.funds) || 0)
  };
  ledger.bankDifference = round2(ledger.storeFunds - ledger.cash1000);
  const checks = {
    everyJobHasInvoice: rows.every((x) => x.invoiceAmount > 0),
    everyInvoicePaid: rows.every((x) => x.invoiceStatus === 'paid'),
    everyEscrowReleased: rows.every((x) => x.escrowStatus === 'released'),
    everyContractorPaid: rows.every((x) => x.paid),
    everyContractSigned: rows.every((x) => x.contractSigned),
    everyAgreementSigned: rows.every((x) => x.agreementSigned),
    trialBalanceBalanced: ledger.trialBalanceBalanced,
    balanceSheetBalanced: ledger.balanceSheetBalanced,
    escrowCleared: Math.abs(ledger.escrowCash1050) < 0.01 && Math.abs(ledger.escrowPayable2410) < 0.01,
    bankMatchesBooks: Math.abs(ledger.bankDifference) < 0.01,
    revenueMatches: Math.abs(round2(ledger.tradeRevenue + ledger.bidFeeRevenue) - round2(expected.invoiceAmount + expected.bidFeeBase)) < 0.05,
    materialsMatch: Math.abs(ledger.materials5000 - expected.materialsLedger) < 0.05,
    labourMatches: Math.abs(ledger.labour5100 - expected.labour) < 0.05,
    commissionMatches: Math.abs(ledger.commission6000 - expected.commission) < 0.05,
    gstMatches: Math.abs(ledger.gstPayable2100 - round2(expected.gst + expected.bidFeeGst)) < 0.05 && Math.abs(ledger.itc1200 - expectedItc) < 0.05,
    holdbackMatches: Math.abs(ledger.holdbackPayable2200 - expected.holdback) < 0.05,
    commissionPayableMatches: Math.abs(ledger.commissionPayable2300 - expected.commission) < 0.05,
    apCleared: Math.abs(ledger.apContractors2000) < 0.01 && Math.abs(ledger.apMaterials2050) < 0.01,
    netIncomeMatches: Math.abs(ledger.net - round2(expected.invoiceAmount - expected.materialsLedger - expected.labour - expected.commission + expected.bidFeeBase)) < 0.05,
    everyEscrowBalanced: rows.every((x) => Math.abs(x.funded - (x.materialReleased + x.released + x.refunded)) < 0.02),
    everySupplierPaidMatchesPo: rows.every((x) => Math.abs(x.supplierPaid - x.poTotal) < 0.03),
    everyMaterialReleasedMatchesPoTotal: rows.every((x) => Math.abs(x.materialReleased - x.poTotal) < 0.03)
  };
  const simStaff = state.staffAccounts || [];
  const sim = {
    simulationFlag: Boolean(state.simulation),
    admin: simStaff.filter((a) => a.simulation && a.role === 'admin').length,
    sales: (r.salesStaff || []).filter((x) => x.simulation).length,
    partners: (r.contractors || []).filter((x) => x.simulation).length,
    workers: simStaff.filter((a) => a.simulation && a.role === 'worker').length,
    customers: (state.customers || []).filter((x) => x.simulation).length
  };
  const subscriptions = r.subscriptions || {};
  const counts = {
    quoteRequests: (r.quoteRequests || []).length,
    estimates: (r.estimates || []).length,
    quotes: (r.quotes || []).length,
    workOrders: wo.length,
    sampleWorkOrders: (r.workOrders || []).filter((w) => w && w.sample).length,
    completedJobs: rows.filter((x) => x.completedAt).length,
    invoices: invoices.length,
    paidInvoices: invoices.filter((i) => i.status === 'paid').length,
    escrows: escrows.length,
    releasedEscrows: escrows.filter((e) => e.status === 'released').length,
    purchaseOrders: purchaseOrders.length,
    supplierPayments: supplierPayments.length,
    documents: (r.documents || []).length,
    payouts: (r.payouts || []).length,
    journalEntries: journal.length,
    storeLedger: (state.store?.ledger || []).length,
    openReceivables: invoices.filter((i) => i.status !== 'paid').length
  };
  const screens = {};
  const out = {
    at: new Date().toISOString(),
    simDay: state.__simDay || '',
    sim, counts, subscriptions: {
      mrr: round2(Number(subscriptions.mrr) || 0),
      arr: round2(Number(subscriptions.arr) || 0),
      activeContractors: Number(subscriptions.activeContractors) || 0,
      activeSales: Number(subscriptions.activeSales) || 0,
      perSeat: Number(subscriptions.perSeat) || 0,
      perSalesSeat: Number(subscriptions.perSalesSeat) || 0
    },
    totals: expected, byTrade, ledger, checks
  };
  rows.forEach(({ _w, _inv, _e, ...rest }) => { _w; _inv; _e; return rest; });
  out.jobs = rows.map(({ _w, _inv, _e, ...rest }) => rest);
  return out;
}

// ---------- run ----------
let st;
let report = { generatedAt: new Date().toISOString(), days: DAYS, jobsPerDay: JOBS_PER_DAY, startDate: START_DATE, startFunds: START_FUNDS, dates: simDates, errors: [] };
if (RESUME_MODE) { report = { ...report, ...savedProgress, errors: [] }; report.jobs = report.jobs || []; report.daily = report.daily || []; }
try {
  await setRole('admin', { owner: OWNER });
  if (RESUME_MODE) {
    log('RESUMED', JSON.stringify({ jobs: report.jobs.length, daily: report.daily.length, simDay: report.afterResumeDay || '' }));
    st = await readState();
    if (!st.simulation) throw new Error('Resume state has no simulation ecosystem.');
  } else {
    // Seed one clean office and set the first simulated day.
    await setSimDay(simDates[0]);
    await page.evaluate(async ({ k, owner, funds }) => {
      const s = JSON.parse(localStorage.getItem(k) || '{}');
      s.version = 15; s.cleanSlate = true; s.role = 'admin';
      s.resetEpoch = '2026-11-21-zero-4'; s.sampleMode = false; delete s.sampleBackup;
      s.auth = { onboarded: true, signedOut: false, loginDue: false, email: owner };
      s.profile = { email: owner, name: 'Sunny Okafor' };
      s.ownerEmail = owner; s.ownerName = 'Sunny Okafor';
      s.staffSession = ''; s.staffContractorId = null; s.customerSession = ''; s.adminView = null;
      s.alerts = []; s.audit = []; s.messages = [];
      s.staffAccounts = []; s.customers = [];
      s.invoices = []; s.escrows = []; s.purchaseOrders = []; s.paymentLinks = [];
      s.accounting = { ...(s.accounting || {}), journal: [], seq: 0, supplierPayments: [], expenses: [] };
      s.store = { funds, city: 'Calgary', owned: [], ledger: [] };
      const r = s.roofing || {};
      Object.assign(r, {
        contractors: [], salesStaff: [], workOrders: [], estimates: [], quotes: [], quoteRequests: [], documents: [], receipts: [],
        safetySignoffs: [], dailyProgress: [], crewLog: [], savedWorkOrders: [], watchlist: [], passed: [], reviews: [], disputes: [],
        invoiceDrafts: [], purchaseOrders: [], payouts: [], workerSeats: 0, salesSeats: 0, outsideSeats: 0, outsidePartners: []
      });
      r.subscriptions = { ...(r.subscriptions || {}), mrr: 0, arr: 0, activeContractors: 0, activeSales: 0, activeOutsidePartners: 0, invoices: [], seatPayments: [], history: [], lastBillingRun: null };
      s.roofing = r;
      delete s.simulation;
      const rest = { ...s };
      const parts = { customers: [], workOrders: [], invoices: [], employees: [] };
      rest.customers = []; rest.invoices = []; rest.roofing.workOrders = []; rest.payroll = { ...(rest.payroll || {}), employees: [] };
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
    }, { k: KEY, owner: OWNER, funds: START_FUNDS });
    await setRole('admin');
    await go('/accounting/overview');
    await page.waitForTimeout(700);
    st = await readState();
    report.cleanOffice = analyze(st);
    log('CLEAN', JSON.stringify({ funds: report.cleanOffice.ledger.storeFunds, mrr: report.cleanOffice.subscriptions.mrr, journal: report.cleanOffice.counts.journalEntries }));

    // Build the simulation ecosystem through the owner page.
    await go('/simulation');
    await page.waitForSelector('[data-action="simulation-build"]', { timeout: 10000 });
    await page.locator('[data-action="simulation-build"]').click();
    await page.waitForTimeout(1400);
    st = await readState();
    if (!st.simulation) throw new Error('Simulation ecosystem was not built.');
    await go('/accounting/overview');
    await page.waitForTimeout(500);
    st = await readState();
    report.before = analyze(st);
    report.before.simDay = simDates[0];

  }
  const simCustomers = (st.customers || []).filter((c) => c.simulation === true).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const simPartners = ((st.roofing || {}).contractors || []).filter((c) => c.simulation === true).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const simWorkers = (st.staffAccounts || []).filter((a) => a.simulation && a.role === 'worker');
  const simSales = ((st.roofing || {}).salesStaff || []).filter((x) => x.simulation === true);
  if (simCustomers.length < JOBS_PER_DAY * DAYS || simPartners.length < JOBS_PER_DAY * DAYS) throw new Error(`Simulation roster too small: ${simCustomers.length} customers, ${simPartners.length} partners`);
  if (!simSales.length || !simWorkers.length) throw new Error('Simulation logins missing.');

  const tradeLabels = { roofing: 'Roofing', siding: 'Siding' };
  const allTradeLabels = ['Roofing', 'Siding', 'Windows & doors', 'Masonry stone', 'Solar PV', 'Heating & cooling', 'Electrical', 'Plumbing', 'Steamfitting', 'Carpentry', 'Drywall', 'Welding', 'Eavestrough', 'Painting', 'Insulation & air sealing', 'Concrete flatwork', 'Renovation'];
  function planFor(dayIdx, jIdx) {
    const n = dayIdx * JOBS_PER_DAY + jIdx + 1;
    let trade = 'roofing';
    if (JOBS_PER_DAY === 2 && dayIdx % 2 === 1 && jIdx === 1) trade = 'siding';
    const area = trade === 'roofing' ? 1900 + (n % 7) * 220 : 1400 + ((n * 3) % 6) * 180;
    return { n, day: dayIdx + 1, date: simDates[dayIdx], trade, area };
  }

  async function runJob(plan, customer, partner, workerAcc) {
    const woLog = { n: plan.n, day: plan.day, date: plan.date, trade: plan.trade, customer: customer.name, customerId: customer.id, partner: partner.company, partnerId: partner.id, worker: workerAcc.name, crew: workerAcc.crew || (partner.crews || ['Crew A'])[0] };
    const worker = { id: partner.id, email: workerAcc.email, name: workerAcc.name, company: partner.company, crew: workerAcc.crew || (partner.crews || ['Crew A'])[0] };

    // 1. Customer requests a quote.
    await setRole('customer', { email: customer.email, name: customer.name });
    await go('/quote');
    if (args.trace === 'true') {
      await page.waitForTimeout(250);
      const pt = await readState();
      log('TRACE quote', JSON.stringify({ hash: await page.evaluate(() => location.hash), role: pt.role, session: pt.customerSession, auth: pt.auth, hasForm: await page.locator('form[data-action="quote-submit"]').count(), hasCust: (pt.customers || []).some((c) => String(c.email || '').toLowerCase() === String(customer.email || '').toLowerCase()) }));
    }
    await page.waitForSelector('form[data-action="quote-submit"]', { timeout: 10000 });
    await fillIf('#q-name', customer.name);
    await fillIf('#q-email', customer.email);
    await page.fill('#q-phone', customer.phone || '403-555-0000');
    await page.fill('#q-address', `${customer.address}, ${customer.city}`);
    await page.fill('#q-desc', `${tradeLabels[plan.trade]} work at ${customer.address}, ${customer.city}. Please measure and quote the work.`);
    const label = tradeLabels[plan.trade];
    const box = page.locator(`input[name="q-trade"][value="${label}"]`);
    if (await box.count() && !(await box.isChecked())) await box.check();
    for (const t of allTradeLabels) {
      if (t === label) continue;
      const b = page.locator(`input[name="q-trade"][value="${t}"]`);
      if (await b.count() && await b.isChecked()) await b.uncheck();
    }
    await page.locator('form[data-action="quote-submit"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 250);
    st = await readState();
    const reqs = (st.roofing.quoteRequests || []).filter((q) => String(q.customerEmail || '').toLowerCase() === customer.email.toLowerCase() || q.customer === customer.name || (q.customerId && q.customerId === customer.id));
    const req = reqs.slice().sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
    if (!req) throw new Error(`No quote request for ${customer.name} (${customer.email})`);
    woLog.reqId = req.id;

    // 2. Office estimates the request.
    await setRole('admin', { owner: OWNER });
    await go('/quotes');
    const estBtn = page.locator(`#app button[data-qr-estimate="${req.id}"]:visible`).first();
    await estBtn.waitFor({ timeout: 10000 });
    await estBtn.click();
    await page.waitForSelector('[data-est-field="address"]', { timeout: 12000 });
    await page.fill('[data-est-field="address"]', customer.address);
    await page.fill('[data-est-field="city"]', customer.city);
    await page.fill('[data-est-field="postal"]', customer.postalCode || 'T1B 4G1');
    await page.fill('[data-est-field="areaSqft"]', String(plan.area));
    await page.waitForTimeout(450);
    const estFields = await page.evaluate(() => {
      const out = {};
      document.querySelectorAll('[data-est-field]').forEach((el) => { if (el.offsetParent !== null || el.tagName === 'SELECT' || el.tagName === 'INPUT') out[el.getAttribute('data-est-field')] = el.value; });
      return out;
    }).catch(() => ({}));
    await page.evaluate(() => { window.__estLog = []; document.addEventListener('click', (e) => { try { const b = e.target.closest && e.target.closest('[data-est-send]'); if (b) window.__estLog.push('click ' + b.outerHTML.slice(0, 80)); } catch {} }, true); });
    let est = null;
    let wo = null;
    let estToast = '';
    let estLog = [];
    for (let attempt = 0; attempt < 3 && !(est && wo); attempt += 1) {
      await page.locator('[data-est-send]').click().catch(async () => { await page.locator('[data-est-send]').evaluate((el) => el.click()).catch(() => {}); });
      for (let tries = 0; tries < 8; tries += 1) {
        await page.waitForTimeout(tries ? 250 : 600);
        st = await readState();
        est = (st.roofing.estimates || []).filter((e) => e.requestId === req.id || String(e.customerEmail || '').toLowerCase() === customer.email.toLowerCase() || e.customer === customer.name).sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
        wo = (st.roofing.workOrders || []).filter((w) => (est && w.estimateId === est.id) || String(w.customerEmail || '').toLowerCase() === customer.email.toLowerCase() || w.customer === customer.name).sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
        if (est && wo) break;
      }
      estToast = (await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 260);
      estLog = await page.evaluate(() => window.__estLog || []).catch(() => []);
      if (!(est && wo)) { log(' EST_RETRY', attempt + 1, JSON.stringify({ toast: estToast, log: estLog, hash: await page.evaluate(() => location.hash).catch(() => '') })); await page.waitForTimeout(300); }
    }
    if (args.trace === 'true') log('  TRACE_EST', JSON.stringify({ fields: estFields, toast: estToast, estLog, hash: await page.evaluate(() => location.hash).catch(() => '') }));
    if (!est || !wo) throw new Error(`No estimate/work order for ${customer.name}: est=${est && est.id} wo=${wo && wo.id} woCount=${(st.roofing.workOrders || []).length} toast=${estToast} fields=${JSON.stringify(estFields)} log=${JSON.stringify(estLog)}`);
    const woId = wo.id;
    woLog.estId = est.id; woLog.quoteId = est.quoteId || ''; woLog.woId = woId;

    // 3. Customer accepts the quote.
    await setRole('customer', { email: customer.email, name: customer.name });
    await go('/customer-estimates');
    const estOpen = page.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${est.id}"]:visible`).first();
    await estOpen.waitFor({ timeout: 10000 });
    await estOpen.click();
    await page.waitForSelector('#cst-est-agree', { timeout: 10000 });
    await page.locator('#cst-est-agree').check();
    await page.locator('#cst-est-name').fill(customer.name);
    await page.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 220);
    if (await page.locator('#modal-root .modal').count()) await closeModal();

    // 4. Office posts the job to auction.
    await setRole('admin', { owner: OWNER });
    await go(`/job/${woId}`);
    await clearOverlay();
    await clickVisible('wo-send-auction');
    await page.waitForTimeout(DELAY + 220);
    st = await readState();
    let job = (st.roofing.workOrders || []).find((w) => w.id === woId);
    if (!job) throw new Error(`Work order ${woId} missing after auction post`);
    const reserve = Number(job.auction?.reservePerBundle) || 50;
    const listed = Number(job.auction?.listedPerBundle) || reserve;
    const bid = Math.max(reserve, Math.round((reserve + Math.max(0, listed - reserve) * 0.35) * 100) / 100);
    woLog.listed = listed; woLog.reserve = reserve; woLog.bid = bid;

    // 5. Partner bids.
    await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
    await go(`/job/${woId}`);
    await clearOverlay();
    await clickVisible('bid-open');
    await page.waitForSelector('#bid-amount', { timeout: 10000 });
    await page.fill('#bid-amount', String(bid));
    if (await page.locator('#bid-crew').count()) await page.fill('#bid-crew', '10');
    if (await page.locator('#bid-crew-name').count()) {
      const sel = page.locator('#bid-crew-name');
      const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => e.value));
      const pick = (partner.crews || []).find((c) => opts.includes(c)) || opts[0];
      if (pick) await sel.selectOption(pick);
    }
    await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 220);
    if (await page.locator('#modal-root .modal').count()) await closeModal();

    // 6. Office awards.
    await setRole('admin', { owner: OWNER });
    await go(`/job/${woId}`);
    await clearOverlay();
    try {
      await clickVisible('award-job');
    } catch (e) {
      st = await readState();
      const wAw = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      throw new Error(`Award button missing for ${woId}: role=${st.role} status=${wAw.status} auction=${wAw.auction?.status} winner=${wAw.auction?.winnerId} bids=${(wAw.auction?.bids || []).length} hash=${await page.evaluate(() => location.hash).catch(() => '')} toast=${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 220)}`);
    }
    await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10000 });
    await submitForm('award-submit');
    await page.waitForTimeout(DELAY + 220);
    {
      st = await readState();
      const wAward = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (wAward.status === 'draft' || !wAward.auction?.winnerId) throw new Error(`Award did not save for ${woId}: status=${wAward.status} winner=${wAward.auction?.winnerId} toast=${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 220)}`);
    }
    if (await page.locator('#modal-root .modal').count()) await closeModal();

    // 7. Customer signs the contract.
    await setRole('customer', { email: customer.email, name: customer.name });
    await go(`/customer-contracts/${woId}`);
    const sign = page.locator(`[data-action="contract-sign-open"][data-id="${woId}"]:visible`).first();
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
    await page.locator('#ctr-name').fill(customer.name);
    await page.locator('form[data-action="contract-sign"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 200);
    {
      st = await readState();
      const wCon = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (!wCon.contract?.signedAt) throw new Error(`Customer contract not signed for ${woId}: ${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 220)}`);
    }
    await clearOverlay();

    // 8. Office orders materials, invoices, receives the customer payment into escrow, pays the supplier and releases materials.
    await setRole('admin', { owner: OWNER });
    await go(`/job/${woId}`);
    const matBtn = page.locator('[data-action="job-material-order"]:visible').first();
    await matBtn.waitFor({ timeout: 10000 });
    await matBtn.click();
    await page.waitForTimeout(DELAY + 180);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    {
      st = await readState();
      const wMat = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (!wMat.materialOrderAt) throw new Error(`Material order did not save for ${woId}: role=${st.role} status=${wMat.status} toast=${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 220)}`);
    }
    await go(`/job/${woId}`);
    await clearOverlay();
    const invBtn = page.locator('[data-action="job-invoice"]:visible').first();
    try {
      await invBtn.waitFor({ timeout: 10000 });
    } catch (e) {
      st = await readState();
      const wInv = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      throw new Error(`Invoice button missing for ${woId}: role=${st.role} status=${wInv.status} hash=${await page.evaluate(() => location.hash).catch(() => '')} toast=${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 220)}`);
    }
    await invBtn.click();
    await page.waitForTimeout(DELAY + 200);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await go(`/job/${woId}`);
    await clickVisible('job-pay-customer');
    await page.waitForSelector('form[data-action="job-pay-customer-submit"]', { timeout: 10000 });
    await submitForm('job-pay-customer-submit');
    await page.waitForTimeout(DELAY + 200);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await go(`/job/${woId}`);
    await clickVisible('acct-supplier-open');
    await page.waitForSelector('form[data-action="acct-supplier-submit"]', { timeout: 10000 });
    await submitForm('acct-supplier-submit');
    await page.waitForTimeout(DELAY + 200);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await go(`/job/${woId}`);
    const relBtn = page.locator('[data-action="job-release-material"]:visible').first();
    if (await relBtn.count().catch(() => 0)) { await relBtn.click(); await page.waitForTimeout(DELAY + 180); }
    {
      st = await readState();
      const wNow = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      const invNow = (st.invoices || []).find((i) => i.woId === woId) || {};
      const escNow = (st.escrows || []).find((e) => e.woId === woId) || {};
      const supNow = (st.accounting?.supplierPayments || []).filter((p) => p.woId === woId);
      const posNow = (st.purchaseOrders || []).filter((p) => p.woId === woId && ['sent', 'received'].includes(p.status));
      const poTotal = round2(posNow.reduce((n4, p) => n4 + (Number(p.total) || 0), 0));
      let matsNow = 0;
      for (const key of Object.keys(wNow.matQty || {})) matsNow += (Number(wNow.matQty[key]) || 0) * (Number((wNow.matCost || {})[key]) || 0);
      if (args.trace === 'true') log('  TRACE8', JSON.stringify({ inv: invNow.id || '', invStatus: invNow.status || '', funded: round2(escNow.funded), materialReleased: round2(escNow.materialReleased), supplierPaid: round2(supNow.reduce((n4, p) => n4 + (Number(p.amount) || 0), 0)), poCount: posNow.length, poTotal, materialOrderValue: round2(wNow.materialOrderValue), materials: round2(matsNow), relBtn: await relBtn.count().catch(() => 0), toast: (await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 220) }));
      if (!invNow.id) throw new Error(`No invoice created for ${woId}`);
      if (!(Number(escNow.funded) > 0)) throw new Error(`Escrow not funded for ${woId}: ${JSON.stringify({ invStatus: invNow.status, escrow: escNow.status })}`);
      if (!(Number(escNow.materialReleased) > 0)) throw new Error(`Material release missing for ${woId}: ${JSON.stringify({ funded: escNow.funded, materialReleased: escNow.materialReleased, supplierPaid: supNow.reduce((n4, p) => n4 + (Number(p.amount) || 0), 0) })}`);
    }

    // 9. Partner signs the labour agreement.
    await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
    await go(`/contractor-agreement/${woId}`);
    const signForm = page.locator('form[data-action="contractor-contract-sign"]');
    const signBtn = page.locator('[data-action="contractor-sign-open"]:visible').first();
    await Promise.race([signForm.waitFor({ timeout: 10000 }).catch(() => {}), signBtn.waitFor({ timeout: 10000 }).catch(() => {})]);
    if (await signBtn.count()) { await signBtn.click(); await page.waitForSelector('#cctr-name', { timeout: 10000 }); }
    if (await page.locator('#cctr-name').count()) {
      await page.fill('#cctr-name', partner.name);
      await page.locator('#cctr-agree').check();
    }
    if (await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').count()) {
      await page.locator('form[data-action="contractor-contract-sign"] button[type="submit"]').click();
      await page.waitForTimeout(DELAY + 200);
    }
    await clearOverlay();
    {
      st = await readState();
      const wNow = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (args.trace === 'true') log('  TRACE9', JSON.stringify({ signed: Boolean(wNow.contractorContract?.signedAt), role: st.role, staffContractorId: st.staffContractorId, winner: wNow.auction?.winnerId, cctrName: await page.locator('#cctr-name').count().catch(() => 0), signForm: await page.locator('form[data-action="contractor-contract-sign"]').count().catch(() => 0), toast: (await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 200) }));
      if (!wNow.contractorContract?.signedAt) throw new Error(`Partner agreement not signed for ${woId}: ${JSON.stringify({ role: st.role, staffContractorId: st.staffContractorId, winner: wNow.auction?.winnerId, signForm: await page.locator('form[data-action="contractor-contract-sign"]').count().catch(() => 0), signBtn: await page.locator('[data-action="contractor-sign-open"]').count().catch(() => 0), toast: (await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 200) })}`);
    }

    // 10. Crew signs safety papers and checks in.
    await setRole('worker', { email: worker.email, name: worker.name, company: partner.company, id: partner.id });
    await go(`/job/${woId}`);
    await clearOverlay();
    const safety = page.locator('[data-action="safety-open"]:visible').first();
    await safety.waitFor({ timeout: 10000 });
    await safety.click();
    try {
      await page.waitForSelector('#saf-foreman-ack', { timeout: 8000 });
    } catch (e) {
      throw new Error(`Safety modal did not open for ${woId}: ${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 200)}`);
    }
    await page.fill('#saf-foreman', worker.name);
    await page.locator('#saf-foreman-ack').check();
    const row = page.locator('#saf-crew-lines [data-crew-row]').first();
    const key = await row.getAttribute('data-key');
    await page.fill(`#saf-crew-${key}-name`, worker.name);
    await page.fill(`#saf-crew-${key}-sig`, worker.name);
    await page.locator(`#saf-crew-${key}-read`).check();
    await page.locator('form[data-action="safety-crew-sign"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 180);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await go(`/checkin/${woId}`);
    const checkinForm = page.locator('form[data-action="site-checkin-submit"]');
    await checkinForm.waitFor({ timeout: 10000 });
    await fillIf('#sc-name', worker.name);
    await fillIf('#sc-crew', worker.crew || 'Crew A');
    await fillIf('#sc-note', 'On site 7:10, materials on site');
    await checkinForm.locator('button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 150);

    // 11. Partner posts progress and completes.
    await setRole('contractor', { email: partner.email, name: partner.name, company: partner.company, id: partner.id });
    await go(`/job/${woId}`);
    await clearOverlay();
    const upd = page.locator('[data-action="job-customer-update-open"]:visible').first();
    if (await upd.count().catch(() => 0)) {
      await upd.click();
      await page.waitForSelector('#cu-pct', { timeout: 10000 });
      await page.fill('#cu-pct', '60');
      await page.fill('#cu-note', 'Crew started today and finished the first section. More tomorrow.');
      await page.locator('form[data-action="job-customer-update-save"] button[type="submit"]').click();
      await page.waitForTimeout(DELAY + 150);
      if (await page.locator('#modal-root .modal').count()) await closeModal();
    }
    await go(`/job/${woId}`);
    await clearOverlay();
    const comp = page.locator('[data-action="job-complete-open"]:visible').first();
    await comp.waitFor({ timeout: 10000 });
    await comp.click();
    await page.waitForSelector('#jc-work', { timeout: 10000 });
    await page.locator('#jc-work').check();
    await page.locator('#jc-clean').check();
    await page.locator('#jc-walk').check();
    if (await page.locator('#jc-warranty').count()) {
      await page.locator('#jc-warranty').check();
      await fillIf('#jc-warranty-brand', 'GAF Timberline HDZ');
      await fillIf('#jc-warranty-number', `WR-2026-${String(plan.n).padStart(3, '0')}`);
      await fillIf('#jc-warranty-date', plan.date);
    }
    await page.locator('form[data-action="job-complete"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 200);
    {
      st = await readState();
      const wDone = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (wDone.status !== 'completed') {
        const modalText = await page.locator('#modal-root .modal').innerText().catch(() => '');
        throw new Error(`Job sign-off did not save for ${woId}: ${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 240)} ${modalText.replace(/\s+/g, ' ').slice(0, 120)}`);
      }
    }
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await clearOverlay();

    // 12. Office accepts, customer accepts, office pays the contractor.
    await setRole('admin', { owner: OWNER });
    await go(`/job/${woId}`);
    await clearOverlay();
    const off = page.locator('[data-action="escrow-office-accept-open"]:visible').first();
    await off.waitFor({ timeout: 10000 });
    await off.click();
    await page.waitForSelector('#eo-work', { timeout: 10000 });
    await page.locator('#eo-work').check();
    await page.locator('#eo-defects').check();
    await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 200);
    {
      st = await readState();
      const wOff = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (!wOff.completionAcceptance?.officeAt) throw new Error(`Office acceptance did not save for ${woId}: ${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 240)}`);
    }
    await go(`/job/${woId}`);
    await clearOverlay();
    const cust = page.locator('[data-action="escrow-customer-accept-open"]:visible').first();
    await cust.waitFor({ timeout: 10000 });
    await cust.click();
    await page.waitForSelector('#ec-agree', { timeout: 10000 });
    await page.fill('#ec-by', customer.name);
    await page.locator('#ec-agree').check();
    await page.locator('form[data-action="escrow-customer-accept"] button[type="submit"]').click();
    await page.waitForTimeout(DELAY + 200);
    {
      st = await readState();
      const wCus = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
      if (!wCus.completionAcceptance?.customerAt) throw new Error(`Customer acceptance did not save for ${woId}: ${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 240)}`);
    }
    await go(`/job/${woId}`);
    await clearOverlay();
    const pay = page.locator('[data-action="job-pay-contractor"]:visible').first();
    await pay.waitFor({ timeout: 10000 });
    await pay.click();
    await page.waitForSelector('form[data-action="job-pay-contractor-submit"]', { timeout: 10000 });
    await submitForm('job-pay-contractor-submit');
    await page.waitForTimeout(DELAY + 220);
    if (await page.locator('#modal-root .modal').count()) await closeModal();
    await clearOverlay();

    st = await readState();
    const inv = (st.invoices || []).find((i) => i.woId === woId) || {};
    const esc = (st.escrows || []).find((e) => e.woId === woId) || {};
    const w2 = (st.roofing.workOrders || []).find((w) => w.id === woId) || {};
    woLog.invoiceId = inv.id || ''; woLog.invoiceAmount = round2(inv.amount); woLog.invoiceTotal = round2(inv.total); woLog.gst = round2(inv.gst);
    woLog.paid = inv.status || ''; woLog.escrow = esc.status || ''; woLog.contractorPaid = Boolean(w2.contractorPaidAt);
    if (args.trace === 'true') log('  TRACE12', JSON.stringify({ paid: Boolean(w2.contractorPaidAt), escrow: esc.status || '', inv: inv.status || '', toast: (await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 260), payBtn: await page.locator('[data-action="job-pay-contractor"]').count().catch(() => 0), modal: await page.locator('#modal-root .modal').count().catch(() => 0) }));
    if (!inv.id) throw new Error(`No invoice found for ${woId}`);
    if (!w2.contractorPaidAt) throw new Error(`Contractor not paid for ${woId}: ${(await page.locator('#toasts').textContent().catch(() => '') || '').slice(0, 240)}`);
    return woLog;
  }

  if (!RESUME_MODE) { report.jobs = []; report.daily = []; }
  let paused = false;
  const saveCheckpoint = async () => {
    await page.waitForTimeout(200);
    fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
    fs.writeFileSync(PROGRESS_FILE, JSON.stringify(report));
    const fullState = await readState();
    fs.writeFileSync(STATE_FILE, JSON.stringify(fullState));
  };
  for (let d = 0; d < DAYS; d += 1) {
    const date = simDates[d];
    if ((report.daily || []).some((x) => x.day === d + 1)) continue;
    await setSimDay(date);
    log(`DAY ${d + 1}/${DAYS} ${date}`);
    for (let j = 0; j < JOBS_PER_DAY; j += 1) {
      const n = d * JOBS_PER_DAY + j + 1;
      if (args.only && n !== Number(args.only)) continue;
      if ((report.jobs || []).some((x) => x.n === n)) { log(` SKIP job ${n} already saved`); continue; }
      const plan = planFor(d, j);
      const customer = simCustomers[(n - 1) % simCustomers.length];
      const partner = simPartners[(n - 1) % simPartners.length];
      const workerAcc = simWorkers.find((w) => w.refId === partner.id) || simWorkers[0];
      if (!workerAcc) throw new Error(`No crew login for partner ${partner.id}`);
      log(` JOB ${n}/${DAYS * JOBS_PER_DAY} day ${d + 1} ${plan.trade} ${customer.id} ${partner.id} ${workerAcc.email}`);
      try {
        const res = await runJob(plan, customer, partner, workerAcc);
        report.jobs.push(res);
        log(`  OK ${res.woId} invoice ${res.invoiceAmount} profit? ${JSON.stringify({ inv: res.invoiceAmount, total: res.invoiceTotal, paid: res.paid, escrow: res.escrow, contractor: res.contractorPaid })}`);
        await saveCheckpoint();
        if (args.pauseafter && report.jobs.length >= Number(args.pauseafter)) throw Object.assign(new Error('PAUSE'), { pause: true });
      } catch (err) {
        if (err && err.pause) { paused = true; log('PAUSED', `after ${report.jobs.length} jobs`); break; }
        else {
          const errInfo = { n, date, message: err && err.message || String(err), hash: await page.evaluate(() => location.hash).catch(() => ''), text: await page.locator('#app').innerText().catch(() => '').then((t) => t.replace(/\s+/g, ' ').slice(0, 500)) };
          report.errors.push(errInfo);
          log('  FAIL', JSON.stringify(errInfo));
          throw err;
        }
      }
    }
    if (paused) break;
    // Snapshot at the end of the day (books are reconciled as accounting pages read the ledger).
    await setRole('admin', { owner: OWNER });
    await go('/accounting/overview');
    await page.waitForTimeout(500);
    st = await readState();
    const snap = analyze(st);
    report.daily.push({
      day: d + 1, date, jobsToday: (report.jobs || []).filter((x) => x.day === d + 1).length,
      totals: snap.totals,
      counts: snap.counts,
      ledger: {
        revenue: snap.ledger.revenue, cogs: snap.ledger.cogs, expenses: snap.ledger.expenses, net: snap.ledger.net,
        cash: snap.ledger.cash1000, storeFunds: snap.ledger.storeFunds, gstOwing: snap.ledger.gstNetOwing,
        receivables: snap.ledger.receivables1100, holdbackPayable: snap.ledger.holdbackPayable2200,
        commissionPayable: snap.ledger.commissionPayable2300, balanced: snap.ledger.trialBalanceBalanced, sheetBalanced: snap.ledger.balanceSheetBalanced
      }
    });
    log(' DAY_END', JSON.stringify({ day: d + 1, jobs: snap.counts.workOrders, revenue: snap.ledger.revenue, net: snap.ledger.net, cash: snap.ledger.cash1000, balanced: snap.ledger.trialBalanceBalanced && snap.ledger.balanceSheetBalanced }));
    await saveCheckpoint();
  }

  if (paused) {
    log('RESUME_READY', JSON.stringify({ jobs: report.jobs.length, daily: report.daily.length }));
  } else {
    // Final position: read the money screens once and record the displayed labels.
    await setRole('admin', { owner: OWNER });
    const routes = ['/accounting-portal', '/morning', '/owner-dashboard', '/accounting/overview', '/accounting/pl', '/accounting/balance-sheet', '/accounting/trial-balance', '/accounting/gst', '/accounting/jobs', '/accounting/cashflow', '/accounting/banking', '/subscriptions'];
    report.screens = {};
    for (const r of routes) {
      await go(r);
      await page.waitForTimeout(650);
      report.screens[r] = (await page.evaluate(() => {
        const main = document.querySelector('#app .main, #app main, .main, #app .content');
        return main ? main.innerText : (document.getElementById('app')?.innerText || '');
      }).catch(() => '')).replace(/\s+/g, ' ').slice(0, 6000);
    }
    await go('/accounting/overview');
    await page.waitForTimeout(500);
    st = await readState();
    report.after = analyze(st);
    report.after.simDay = simDates[simDates.length - 1];
    fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
    log('AFTER', JSON.stringify({ jobs: report.after.counts.workOrders, revenue: report.after.ledger.revenue, gross: report.after.ledger.gross, net: report.after.ledger.net, cash: report.after.ledger.cash1000, assets: report.after.ledger.assets, liabilities: report.after.ledger.liabilities, equity: report.after.ledger.equity, balanced: report.after.ledger.trialBalanceBalanced, sheet: report.after.ledger.balanceSheetBalanced, failedChecks: Object.entries(report.after.checks).filter(([, v]) => v === false).map(([k]) => k) }));

    // Optional cleanup check: delete the simulation through the owner page and
    // make sure no simulated records and no simulated bookkeeping entries remain.
    if (args.cleanup !== 'false') {
      await go('/simulation');
      await page.waitForSelector('[data-action="simulation-clear-open"]', { timeout: 10000 });
      await page.locator('[data-action="simulation-clear-open"]').click();
      await page.waitForSelector('form[data-action="simulation-clear"]', { timeout: 10000 });
      await page.locator('form[data-action="simulation-clear"] button[type="submit"]').click();
      await page.waitForTimeout(1800);
      await go('/accounting/overview');
      await page.waitForTimeout(500);
      const cleared = await readState();
      const ca = analyze(cleared);
      const remainingSim = {
        simulationFlag: Boolean(cleared.simulation),
        simCustomers: (cleared.customers || []).filter((c) => c.simulation).length,
        simStaff: (cleared.staffAccounts || []).filter((a) => a.simulation).length,
        simSales: ((cleared.roofing || {}).salesStaff || []).filter((x) => x.simulation).length,
        simPartners: ((cleared.roofing || {}).contractors || []).filter((x) => x.simulation).length,
        workOrders: ((cleared.roofing || {}).workOrders || []).filter((w) => w && !w.sample).length,
        sampleWorkOrders: ((cleared.roofing || {}).workOrders || []).filter((w) => w && w.sample).length,
        invoices: (cleared.invoices || []).length,
        escrows: (cleared.escrows || []).length,
        quoteRequests: ((cleared.roofing || {}).quoteRequests || []).length,
        estimates: ((cleared.roofing || {}).estimates || []).length,
        quotes: ((cleared.roofing || {}).quotes || []).length,
        documents: ((cleared.roofing || {}).documents || []).length,
        payouts: ((cleared.roofing || {}).payouts || []).length,
        supplierPayments: (cleared.accounting?.supplierPayments || []).length,
        expenses: (cleared.accounting?.expenses || []).length,
        journalEntries: (cleared.accounting?.journal || []).length,
        storeLedger: (cleared.store?.ledger || []).length
      };
      const baseline = report.cleanOffice;
      report.cleanup = {
        remaining: remainingSim,
        cleared: {
          funds: ca.ledger.storeFunds, journalEntries: ca.counts.journalEntries, revenue: ca.ledger.revenue, net: ca.ledger.net,
          cash: ca.ledger.cash1000, balanced: ca.ledger.trialBalanceBalanced,
          // any money or bookkeeping left behind after deleting the simulation
          leftoverRevenue: round2(ca.ledger.revenue - baseline.ledger.revenue),
          leftoverNet: round2(ca.ledger.net - baseline.ledger.net),
          leftoverCash: round2(ca.ledger.cash1000 - baseline.ledger.cash1000),
          leftoverStoreFunds: round2(ca.ledger.storeFunds - baseline.ledger.storeFunds),
          leftoverJournalEntries: ca.counts.journalEntries - baseline.counts.journalEntries,
          leftoverStoreLedger: (cleared.store?.ledger || []).length - (baseline.counts.storeLedger || 0),
          bankDifferenceAfter: ca.ledger.bankDifference,
          storeLedgerAfter: (cleared.store?.ledger || []).length
        }
      };
      log('CLEANUP', JSON.stringify(report.cleanup));
      fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
    }
    try { fs.unlinkSync(STATE_FILE); fs.unlinkSync(PROGRESS_FILE); } catch {}
    log('DONE', 'errors', JSON.stringify(errors.slice(0, 10)));
  }

} catch (err) {
  report.errors.push({ fatal: err && err.stack || String(err) });
  log('ERROR', err && err.stack || String(err));
  try { fs.writeFileSync(OUT, JSON.stringify(report, null, 1)); } catch {}
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  server.kill();
}
