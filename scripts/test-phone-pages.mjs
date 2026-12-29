// Every page in the app, opened on a phone. The workspace is seeded with a
// real little book — a running job, a finished job, an open auction, invoices,
// escrow, a quote, a customer and a partner — then each role opens every page
// it is allowed to see at 390 and 360 wide and the page is measured for
// sideways overflow. Runs a real browser against the local or deployed app.
//
//   node scripts/test-phone-pages.mjs                 all three roles
//   node scripts/test-phone-pages.mjs --role=admin    one role (keeps a run short)
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv.slice(2).find((a) => /^https?:\/\//.test(a)) || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const now = Date.now();
const HOUR = 36e5;
const EMAIL = `phone.sweep.${RUN}@example.com`;
const CREW_EMAIL = `crew.sweep.${RUN}@tigerstriped.ca`;
const NAME = 'Paula Phonesweep';
const PARTNER = 'C-TEST-01';
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const EST = `EST-PHONE-${RUN}`;
const QUOTE = `Q-PHONE-${RUN}`;
const WO_A = `WO-PHONE-A-${RUN}`;
const WO_DONE = `WO-PHONE-D-${RUN}`;
const WO_OPEN = `WO-PHONE-O-${RUN}`;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());

const base = (id, over = {}) => Object.assign({
  id,
  customer: NAME,
  customerEmail: EMAIL,
  address: '1180 Phone Sweep Trail',
  city: 'Calgary',
  postal: 'T2P 5A1',
  trade: 'roofing',
  product: 'BP · Mystique 42 · Class 3',
  colour: 'Charcoal',
  bundles: 90,
  areaSqft: 4500,
  roofType: 'gable',
  pitch: 6,
  wastePct: 5,
  estimate: 24000,
  status: 'awarded',
  createdAt: new Date(now - 72 * HOUR).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Phone layout sweep. No real work or money.',
  materials: [{ sku: 'SH-M42', label: 'Mystique 42 bundles', qty: 90, cost: 100 }],
  installed: {},
  crewLog: [],
  photos: [],
  crewPhotos: [],
  crewChat: [],
  permits: [],
  safetySignoffs: [],
  siteCheckins: [],
  contract: { signedAt: new Date(now - 60 * HOUR).toISOString(), signedBy: NAME },
  contractorContract: { signedAt: new Date(now - 58 * HOUR).toISOString(), signedBy: 'Test Contractor 1', contractorId: PARTNER },
  auction: {
    status: 'closed', manualPricing: true, pricingUnit: 'bundle',
    postedAt: new Date(now - 70 * HOUR).toISOString(),
    endsAt: new Date(now - 55 * HOUR).toISOString(),
    awardedAt: new Date(now - 55 * HOUR).toISOString(),
    listedPerBundle: 110, reservePerBundle: 90, winnerId: PARTNER, watchers: [],
    bids: [{ contractorId: PARTNER, company: 'Test Roofing', perBundle: 95, amount: 8550, status: 'won', feePaid: 195, crew: 6, crewName: 'Crew A', at: new Date(now - 56 * HOUR).toISOString() }],
  },
}, over);

const JOB_A = base(WO_A, {
  quoteId: QUOTE,
  status: 'progress',
  installed: { 'SH-M42': 30 },
  reportedPct: 33,
  crewChat: [
    { from: 'customer', author: NAME, body: 'Is the crew on site tomorrow?', at: new Date(now - 8 * HOUR).toISOString() },
    { from: 'crew', author: 'Test Contractor 1', body: 'Yes, 7 a.m. start.', at: new Date(now - 7 * HOUR).toISOString() },
  ],
  crewPhotos: [{ data: PIXEL, crew: 'Crew A', by: 'Crew A', at: new Date(now - 6 * HOUR).toISOString(), note: 'Tear-off done.' }],
  safetySignoffs: [{ id: `SF-${WO_A}`, woId: WO_A, date: today, at: new Date(now - 5 * HOUR).toISOString(), name: 'Crew Sweep Tester', role: 'Foreman', docs: ['Fall Protection Plan', 'Site Safety Plan'] }],
  siteCheckins: [{ woId: WO_A, by: 'Crew Sweep Tester', crew: 'Crew A', at: new Date(now - 5 * HOUR).toISOString(), note: 'On site 7:10.' }],
});

const JOB_DONE = base(WO_DONE, {
  quoteId: QUOTE,
  status: 'completed',
  address: '2471 Riverside Avenue Northwest',
  installed: { 'SH-M42': 90 },
  reportedPct: 100,
  reportedAt: new Date(now - 30 * HOUR).toISOString(),
  contractorPaidAt: new Date(now - 20 * HOUR).toISOString(),
  contractorPaidAmount: 8550,
  contractorHoldback: 855,
  auction: { ...base(WO_DONE).auction, awardedAt: new Date(now - 120 * HOUR).toISOString(), endsAt: new Date(now - 120 * HOUR).toISOString() },
});

const JOB_OPEN = base(WO_OPEN, {
  quoteId: '',
  status: 'open',
  address: '9 Fourth Street Southwest',
  installed: {},
  contract: null,
  contractorContract: null,
  auction: {
    status: 'open', manualPricing: true, pricingUnit: 'bundle',
    postedAt: new Date(now - 4 * HOUR).toISOString(),
    endsAt: new Date(now + 20 * HOUR).toISOString(),
    listedPerBundle: 120, reservePerBundle: 95, winnerId: null, watchers: [], bids: [],
  },
});

const ESTIMATE = {
  id: EST, woId: WO_A, quoteId: QUOTE, customer: NAME, customerEmail: EMAIL,
  address: JOB_A.address, city: 'Calgary', trade: 'roofing', product: 'Asphalt shingles',
  colour: 'Charcoal', estimate: 24000, units: 90, unitsLabel: 'bundles',
  at: new Date(now - 66 * HOUR).toISOString(), sentAt: new Date(now - 66 * HOUR).toISOString(),
  signedAt: new Date(now - 60 * HOUR).toISOString(), signedBy: NAME,
};

const QUOTE_ROW = {
  id: QUOTE, estimateId: EST, customer: NAME, customerEmail: EMAIL,
  address: JOB_A.address, city: 'Calgary', trade: 'roofing', tradeLabel: 'Roofing',
  estimate: 24000, areaSqft: 4500, units: 90, unitsLabel: 'bundles', product: 'Asphalt shingles',
  sentAt: new Date(now - 66 * HOUR).toISOString(), status: 'accepted',
  acceptedAt: new Date(now - 60 * HOUR).toISOString(), acceptedBy: NAME,
};

const ROUTES = {
  today: '', 'whats-new': '', money: '', 'owner-dashboard': '', 'data-tools': '', setup: '',
  inbox: '', 'customer-timeline': '', welcome: '', rhino: '', honeybadger: '', solar: '', hvac: '',
  electrical: '', plumbing: '', steam: '', carpentry: '', drywall: '', welding: '', windows: '',
  eavestrough: '', painting: '', insulation: '', concrete: '', 'auction-portal': '', contractors: '',
  partners: '', 'main-partner': '', 'outside-partner': '', reviews: '', olympics: '',
  contractor: 'C-TEST-01', roofing: '', map: '', auctions: '', 'bid-rules': '', job: WO_A,
  'measure-roof': WO_A, codes: '', cloud: '', privacy: '', scan: '', disputes: '',
  contract: WO_A, 'contractor-agreement': WO_A, 'jobs-in-progress': '',
  estimator: '', 'work-orders': '', 'supplier-prices': '', 'saved-work-orders': '',
  'manual-estimate': '', 'customer-tickets': '', 'sales-leaderboard': '',
  'contractor-apply': '', 'contractor-applications': '', interview: '',
  'roofing-documents': '', 'insurance-portal': '', insurance: '', receipts: '',
  'escrow-register': '', escrow: '', 'partner-receipts': '', subscriptions: '',
  quote: '', ballpark: '', support: '', audit: '', team: '', 'admin-edit': '',
  catalogue: '', assets: '', quotes: '', 'quote-view': QUOTE, 'partner-money': '',
  'quote-portal': '', accounting: '', reno: '', 'accounting-portal': '', morning: '',
  'health-safety': '', 'purchase-orders': '', 'sales-den': '', 'sales-customers': '',
  'sales-customer': '', messenger: '', 'make-the-sale': '', customer: '',
  'customer-inside': '', 'customer-stats': '', 'customer-help': '',
  'customer-contracts': WO_A, 'customer-estimates': '', 'customer-progress': WO_A,
  'customer-documents': WO_A, 'customer-disputes': '', 'customer-auctions': '',
  'customer-contractor': PARTNER, 'customer-sales': '', 'contractor-customer': WO_A,
  'job-chat': WO_A, crew: '', checkin: WO_A, 'on-site': '', market: '',
  'market-ledger': '', tradesbook: '',
};

const ROLE_ROUTES = {
  admin: null,
  customer: ['today', 'inbox', 'welcome', 'job-chat', 'customer', 'customer-contracts', 'customer-estimates',
    'customer-inside', 'customer-stats', 'customer-help', 'customer-progress', 'customer-documents',
    'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'market',
    'quote', 'quote-view', 'contractor-apply', 'health-safety', 'main-partner', 'outside-partner', 'privacy'],
  worker: ['crew', 'today', 'work-orders', 'jobs-in-progress', 'inbox', 'welcome', 'tradesbook', 'job-chat', 'health-safety', 'checkin',
    'on-site', 'market', 'scan', 'privacy', 'quote', 'contractor-apply', 'auctions', 'auction-portal',
    'map', 'bid-rules', 'customer-progress', 'customer-documents', 'customer-contracts',
    'customer-estimates', 'customer-disputes', 'customer-sales', 'customer-stats', 'customer-help',
    'customer-inside', 'customer-auctions', 'customer-contractor'],
};

const only = String(process.argv.find((a) => a.startsWith('--role=')) || '').split('=')[1] || '';

async function settle(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app .shell, #app .auth-shell')), null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(320);
}

async function seed(page) {
  await page.evaluate(({ key, jobs, estimate, quote, customer }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.staffSession = '';
    state.staffContractorId = null;
    state.customerSession = '';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.sampleMode = false;
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [customer, ...(state.customers || []).filter((c) => c && String(c.email || '').toLowerCase() !== customer.email.toLowerCase())];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [...jobs, ...(state.roofing.workOrders || []).filter((w) => w && !jobs.some((j) => j.id === w.id))];
    state.roofing.estimates = [estimate, ...(state.roofing.estimates || []).filter((e) => e && e.id !== estimate.id)];
    state.roofing.quotes = [quote, ...(state.roofing.quotes || []).filter((q) => q && q.id !== quote.id)];
    state.roofing.contractors = [
      { id: 'C-TEST-01', name: 'Test Contractor 1', company: 'Test Roofing', email: 'partner.sweep@tigerstriped.ca', rate: 90, trades: ['roofing'], crews: ['Crew A'], region: 'Calgary', reviewLink: '' },
      ...(state.roofing.contractors || []).filter((c) => c && c.id !== 'C-TEST-01'),
    ];
    state.roofing.safetySignoffs = jobs.flatMap((w) => w.safetySignoffs || []);
    state.roofing.dailyProgress = [{ id: 'DP-PHONE-1', woId: jobs[0].id, at: new Date(Date.now() - 6 * 36e5).toISOString(), pct: 33, note: 'Tear-off done, deck checked.', bundles: 30, photos: ['Deck'], photosData: ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='] }];
    state.roofing.emails = [];
    state.invoices = [
      { id: `INV-A-${Date.now()}`, woId: jobs[0].id, customer: jobs[0].customer, address: jobs[0].address, amount: 22000, total: 23100, status: 'unpaid', escrowRequired: true, issued: new Date(Date.now() - 30 * 36e5).toISOString(), createdBy: 'Test Sales 1', materialTotal: 9000 },
      { id: `INV-D-${Date.now()}`, woId: jobs[1].id, customer: jobs[1].customer, address: jobs[1].address, amount: 22000, total: 23100, status: 'paid', escrowRequired: true, issued: new Date(Date.now() - 40 * 36e5).toISOString(), paidAt: new Date(Date.now() - 25 * 36e5).toISOString(), createdBy: 'Test Sales 1', materialTotal: 9000 },
    ];
    state.escrows = [
      { id: `ESC-A-${Date.now()}`, invoiceId: state.invoices[0].id, woId: jobs[0].id, amount: 23100, funded: 23100, materialReleased: 0, status: 'held', fundedAt: new Date(Date.now() - 28 * 36e5).toISOString() },
      { id: `ESC-D-${Date.now()}`, invoiceId: state.invoices[1].id, woId: jobs[1].id, amount: 23100, funded: 23100, materialReleased: 9000, status: 'released', fundedAt: new Date(Date.now() - 38 * 36e5).toISOString() },
    ];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    for (const role of ['admin', 'sales', 'contractor', 'customer', 'worker']) localStorage.setItem(`ts-tour-seen-${role}`, '1');
  }, {
    key: KEY, jobs: [JOB_A, JOB_DONE, JOB_OPEN], estimate: ESTIMATE, quote: QUOTE_ROW,
    customer: { id: 'CUS-PHONE', name: NAME, email: EMAIL, phone: '403-555-0123', address: JOB_A.address, city: 'Calgary', postal: 'T2P 5A1', since: '2026' },
  });
}

async function switchRole(page, role) {
  await page.evaluate(({ key, role, email, crew, partner }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.adminView = null;
    if (role === 'admin') {
      state.role = 'admin';
      state.customerSession = '';
      state.staffSession = '';
      state.staffContractorId = null;
      state.auth = { ...(state.auth || {}), email: 'owner@example.com', signedOut: false, onboarded: true, loginDue: false };
      state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    } else if (role === 'customer') {
      state.role = 'customer';
      state.customerSession = email;
      state.staffSession = '';
      state.staffContractorId = null;
      state.auth = { ...(state.auth || {}), email, signedOut: false, onboarded: true, loginDue: false };
      state.profile = { ...(state.profile || {}), email, name: 'Paula Phonesweep' };
    } else {
      state.role = 'worker';
      state.customerSession = '';
      state.staffSession = crew;
      state.staffContractorId = partner;
      state.auth = { ...(state.auth || {}), email: crew, signedOut: false, onboarded: true, loginDue: false };
      state.profile = { ...(state.profile || {}), email: crew, name: 'Crew Sweep Tester' };
      state.staffAccounts = [{ email: crew, name: 'Crew Sweep Tester', role: 'worker', refId: partner, crew: 'Crew A' }];
    }
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, role, email: EMAIL, crew: CREW_EMAIL, partner: PARTNER });
}

const measure = () => {
  const width = window.innerWidth;
  const pageOverflow = Math.max(0, document.documentElement.scrollWidth - width);
  const label = (el) => {
    const text = String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 42);
    return `<${String(el.tagName || '').toLowerCase()}${el.id ? `#${el.id}` : ''}${el.className && typeof el.className === 'string' ? `.${el.className.split(/\s+/).slice(0, 2).join('.')}` : ''}> ${text}`;
  };
  const offenders = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('#toasts')) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    if (b.right > width + 1) offenders.push({ right: Math.round(b.right), width: Math.round(b.width), label: label(el) });
  }
  offenders.sort((a, b) => b.right - a.right || b.width - a.width);
  return {
    pageOverflow,
    h1: Boolean(document.querySelector('#app h1')),
    scrollWidth: document.documentElement.scrollWidth,
    top: offenders.slice(0, 3),
  };
};

const browser = await firefox.launch({ headless: true });
const results = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.route('**/api/**', (r) => r.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await settle(page);
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('tsf-demo-store');
      request.onsuccess = resolve; request.onerror = resolve; request.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await settle(page);
  await seed(page);

  const roles = only ? [only] : ['admin', 'customer', 'worker'];
  for (const role of roles) {
    await switchRole(page, role);
    const allowed = ROLE_ROUTES[role] || Object.keys(ROUTES);
    for (const route of allowed) {
      if (!(route in ROUTES)) continue;
      const param = ROUTES[route];
      const path = param ? `${route}/${encodeURIComponent(param)}` : route;
      const at = [];
      for (const width of [390, 360]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto('about:blank');
        await page.goto(`${TARGET}#/${path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await settle(page);
        const crashed = pageErrors.splice(0);
        const m = await page.evaluate(measure);
        const landed = await page.evaluate(() => location.hash);
        at.push({ width, ...m, crashed, landed });
      }
      const worst = at.slice().sort((a, b) => b.pageOverflow - a.pageOverflow);
      const bad = at.filter((x) => x.pageOverflow > 1 || !x.h1 || x.crashed.length);
      if (!bad.length) {
        console.log(`PASS ${role.padEnd(8)} ${route}`);
        results.push({ role, route, ok: true });
        continue;
      }
      results.push({ role, route, ok: false });
      for (const x of bad) {
        console.log(`FAIL ${role.padEnd(8)} ${route} @${x.width}: overflow=${x.pageOverflow} h1=${x.h1}${x.crashed.length ? ` crashed=${x.crashed[0]}` : ''} landed=${x.landed}`);
        for (const o of x.top) console.log(`     +${o.right}px ${o.label}`);
      }
    }
  }
  const byRole = {};
  for (const r of results) byRole[r.role] = byRole[r.role] || { pass: 0, fail: 0 }, (byRole[r.role][r.ok ? 'pass' : 'fail'] += 1);
  const total = Object.values(byRole).reduce((n, r) => n + r.pass + r.fail, 0);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${total} page checks, ${total - failed} pass, ${failed} fail`);
  for (const [role, r] of Object.entries(byRole)) console.log(`  ${role}: ${r.pass} pass, ${r.fail} fail`);
  assert.equal(failed, 0, `${failed} page${failed === 1 ? '' : 's'} overflow or fail on a phone: ${results.filter((r) => !r.ok).map((r) => `${r.role}:${r.route}`).join(', ')}`);
  console.log(`Phone page check passed on ${TARGET}`);
} finally {
  await browser.close();
}
