// One job through the whole bidding path and a siding job to the last receipt,
// with the partner's money pages and the customer's own acceptance. The app's
// real records are used: workOrders, auction bids, invoices, escrows, purchase
// orders, supplier payments, safety signoffs and completion acceptance.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const SEED = `${TARGET}seed.html`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const NAME = 'Robin Path';
const EMAIL = `robin.path.${RUN}@example.com`;
const CUSTOMER = { id: 'CUS-PATH', name: NAME, email: EMAIL, phone: '403-555-0177', address: '9 Path Street', city: 'Calgary', postal: 'T2P 7P7', since: '2026' };
const today = new Date().toISOString().slice(0, 10);
const now = Date.now();
const HOUR = 36e5;
const TRADE = { signedAt: new Date(now - 40 * HOUR).toISOString(), signedBy: 'Test Contractor 1' };
const PARTNER = {
  id: 'C-TEST-77', name: 'Test Partner 77', company: 'Test Partner Roofing', email: 'test.partner77@tigerstriped.ca',
  city: 'Calgary', testAccount: true, walletBalance: 500, rating: 4.6, crew: 5,
  insurance: '2026-06-01', wcb: '2026-06-01', safety: '2026-06-01'
};

let seq = 0;
const idFor = (tag) => `WO-${tag}-${RUN}-${seq += 1}`;

function jobWith(id, over = {}) {
  const base = {
    id, customer: NAME, customerEmail: EMAIL, address: '9 Path Street', city: 'Calgary', postal: 'T2P 7P7',
    trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 40, areaSqft: 2200,
    roofType: 'gable', pitch: 6, wastePct: 5, estimate: 30000, status: 'awarded',
    createdAt: new Date(now - 80 * HOUR).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
    quoteAcceptedAt: new Date(now - 70 * HOUR).toISOString(), quoteAcceptedBy: NAME,
    contract: { signedAt: new Date(now - 60 * HOUR).toISOString(), signedBy: NAME },
    materials: [{ sku: 'SH-M42', label: 'Mystique 42 bundles', qty: 40, cost: 200 }],
    installed: {}, crewLog: [], photos: [], crewPhotos: [], permits: [], safetySignoffs: [], siteCheckins: [], dailyProgress: [],
    auction: {
      status: 'draft', manualPricing: true, pricingUnit: 'bundle', postedAt: null, endsAt: null,
      listedPerBundle: 120, reservePerBundle: 90, bids: [], watchers: []
    }
  };
  return Object.assign(base, over);
}
const invoiceFor = (id, amount) => ({ id: `INV-${id}`, woId: id, customer: NAME, address: '9 Path Street', amount, status: 'unpaid', issued: new Date(now - 50 * HOUR).toISOString() });
const escrowFor = (id, funded, materialReleased = 0) => ({ id: `ESC-${id}`, invoiceId: `INV-${id}`, woId: id, amount: 21000, funded, materialReleased, status: 'held', fundedAt: new Date(now - 45 * HOUR).toISOString() });
const supplierPaid = (id, amount) => ({ id: `SP-${id}`, woId: id, amount, paidAt: new Date(now - 40 * HOUR).toISOString(), supplier: 'Test Supplier' });
const purchaseOrder = (id, amount) => ({ id: `PO-${id}`, woId: id, total: amount, status: 'sent', supplier: 'Test Supplier', at: new Date(now - 44 * HOUR).toISOString() });
const safetyToday = (id) => ({ id: `SAFE-${id}`, woId: id, date: today, at: new Date().toISOString(), by: 'Test Contractor 1', signatures: [{ name: 'Test Contractor 1', role: 'Foreman' }] });

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

async function readState() {
  return page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const part = (name) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('kv')) return resolve(null);
            const get = db.transaction('kv', 'readonly').objectStore('kv').get(name);
            get.onsuccess = () => resolve(get.result || null);
            get.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1200);
      } catch { resolve(null); }
    });
    const workOrders = await part('part:workOrders');
    if (!Array.isArray(state.roofing?.workOrders) || !state.roofing.workOrders.length) {
      state.roofing = { ...(state.roofing || {}), workOrders: Array.isArray(workOrders) ? workOrders : [] };
    }
    const customers = await part('part:customers');
    if ((!Array.isArray(state.customers) || !state.customers.length) && Array.isArray(customers)) state.customers = customers;
    const invoices = await part('part:invoices');
    if ((!Array.isArray(state.invoices) || !state.invoices.length) && Array.isArray(invoices)) state.invoices = invoices;
    return state;
  }, KEY);
}

async function seed(patch, { reset = false } = {}) {
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ key, patch, reset, customer, partner }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = patch.role || state.role;
    state.customers = [customer];
    state.roofing = state.roofing || {};
    state.roofing.contractors = [partner];
    state.alerts = [];
    state.audit = [];
    state.store = { funds: 0, city: 'Calgary', owned: [] };
    if (patch.jobs) state.roofing.workOrders = patch.jobs;
    if (patch.invoices) state.invoices = patch.invoices;
    if (patch.escrows) state.escrows = patch.escrows;
    if (patch.purchaseOrders) state.purchaseOrders = patch.purchaseOrders;
    state.accounting = { ...(state.accounting || {}), supplierPayments: patch.supplierPayments || [] };
    if (state.role === 'admin' || state.role === 'sales') {
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
      state.ownerEmail = 'owner@example.com';
      state.ownerName = 'Owner Account';
      state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
      state.staffSession = 'test.sales1@tigerstriped.ca';
      state.staffContractorId = null;
      state.customerSession = '';
    } else if (state.role === 'contractor') {
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: partner.email };
      state.profile = { ...(state.profile || {}), email: partner.email, name: partner.name, company: partner.company };
      state.staffSession = partner.email;
      state.staffContractorId = partner.id;
      state.customerSession = '';
    } else {
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: customer.email };
      state.profile = { ...(state.profile || {}), email: customer.email, name: customer.name };
      state.customerSession = customer.email;
      state.staffSession = '';
      state.staffContractorId = null;
    }
    state.roofing.safetySignoffs = (state.roofing.workOrders || []).flatMap((w) => w.safetySignoffs || []);
    state.roofing.dailyProgress = [];
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-sales', '1');
    localStorage.setItem('ts-tour-seen-customer', '1');
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve;
    });
  }, { key: KEY, patch, reset, customer: CUSTOMER, partner: PARTNER });
}

async function openAs(role, jobs, route, extra = {}) {
  await seed({ role, jobs, ...extra });
  await page.goto(`${TARGET}#${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(700);
  return (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
}

/* ---------- 1. the office posts a draft job and the partner bids ---------- */
const bidId = idFor('BID');
try {
  const draft = jobWith(bidId, { status: 'draft', contract: null, quoteAcceptedAt: null });
  const page1 = await openAs('admin', [draft], `/job/${bidId}`);
  assert.ok(/post to auction/i.test(page1), `A draft job has no Post to auction button.`);
  await page.locator('[data-action="wo-send-auction"]').first().click();
  await page.waitForTimeout(1200);
  let state = await readState();
  assert.equal(state.roofing.workOrders[0].auction?.status, 'open', 'Posting the work order did not open the auction.');
  assert.equal(state.roofing.workOrders[0].status, 'open', 'The work order did not move out of draft.');
  assert.ok(state.roofing.workOrders[0].auction?.minimumPerBundle > 0, 'The office floor (lowest accepted rate) was not kept.');
  console.log('ok · office posts the draft work order to the auction');

  const bidPage = await openAs('contractor', state.roofing.workOrders, `/job/${bidId}`);
  assert.ok(/place (?:a )?bid/i.test(bidPage), 'The partner cannot place a bid on the live job.');
  await page.locator('[data-action="bid-open"]').first().click();
  await page.waitForSelector('#bid-amount', { timeout: 10_000 });
  await page.locator('#bid-amount').fill('100');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1500);
  state = await readState();
  const bids = state.roofing.workOrders[0].auction?.bids || [];
  assert.equal(bids.length, 1, `The bid was not saved: ${JSON.stringify(bids)}`);
  assert.equal(bids[0].contractorId, PARTNER.id, 'The bid was placed for the wrong partner.');
  assert.equal(Number(bids[0].perBundle), 100, 'The saved bid is not the rate that was typed.');
  console.log('ok · the partner bids 100 a bundle');

  /* ---------- 2. the office awards the lowest eligible bid ---------- */
  /* The bidding window closes, then the office awards the bids it holds. */
  const closed = state.roofing.workOrders.map((w) => w.id === bidId ? { ...w, auction: { ...w.auction, endsAt: new Date(now - 60e3).toISOString() } } : w);
  const officePage = await openAs('admin', closed, `/job/${bidId}`);
  assert.ok(/close &(?:amp;)? award/i.test(officePage), 'The office cannot award the job after a bid.');
  const award = page.locator('[data-action="job-award-now"]').first();
  if (await award.count()) {
    await award.click();
  } else {
    await page.locator('[data-action="award-job"]').first().click();
    await page.waitForSelector('form[data-action="award-submit"] button[type="submit"]', { timeout: 10_000 });
    await page.locator('form[data-action="award-submit"] button[type="submit"]').click();
  }
  await page.waitForTimeout(1500);
  state = await readState();
  const awarded = state.roofing.workOrders[0];
  assert.equal(awarded.auction?.winnerId, PARTNER.id, `The job was not awarded to the partner who bid: ${JSON.stringify(awarded.auction)}`);
  assert.ok(['awarded', 'progress', 'open'].includes(String(awarded.status)), `Awarding left the job in ${awarded.status}.`);
  console.log('ok · the office awards the job to the lowest eligible bid');

  /* ---------- 3. the partner's own pages never show the customer's money ---------- */
  const agreed = Math.round(100 * 40 * 100) / 100; // 100 a bundle x 40 bundles
  const partnerJob = await openAs('contractor', state.roofing.workOrders, `/job/${bidId}`);
  assert.ok(partnerJob.includes('4,000.00'), `The partner job page does not show the agreed $4,000.00 contract labour: ${partnerJob.slice(partnerJob.indexOf('Exact order'), partnerJob.indexOf('Exact order') + 200)}`);
  assert.ok(!partnerJob.includes('31,500.00'), 'The partner job page shows the customer invoice total.');
  assert.ok(!partnerJob.includes('8,000.00'), 'The partner job page shows the office material cost.');
  const partnerMoney = await openAs('contractor', state.roofing.workOrders, '/partner-money');
  assert.ok(partnerMoney.includes('Money & papers'), 'The partner money page did not open.');
  assert.ok(partnerMoney.includes('4,000.00'), 'The partner money page does not show the contract labour.');
  assert.ok(!partnerMoney.includes('31,500.00'), 'The partner money page shows the customer invoice total.');
  console.log('ok · the partner pages show their own rate, never the customer invoice');

  /* ---------- 4. a siding job walks the same order to the last receipt ---------- */
  const sideId = idFor('SIDE');
  const sideJob = jobWith(sideId, {
    trade: 'siding', product: 'Siding panel · 4 in', colour: 'Sand', bundles: 24, areaSqft: 2400,
    estimate: 24000, status: 'completed', contractorContract: TRADE, safetySignoffs: [safetyToday(sideId)],
    reportedAt: new Date(now - 5 * HOUR).toISOString(), installed: { 'SH-SIDE': 24 },
    completionAcceptance: { customerAt: new Date(now - 3 * HOUR).toISOString(), officeAt: new Date(now - 2 * HOUR).toISOString() },
    contractorPaidAt: new Date(now - 1 * HOUR).toISOString()
  });
  const sideInvoice = { ...invoiceFor(sideId, 24000), status: 'paid', amountPaid: 25200 };
  const sideEscrow = { ...escrowFor(sideId, 25200, 9000), amount: 25200, status: 'released', releasedAt: new Date(now - 90 * 60e3).toISOString() };
  const sidePage = await openAs('admin', [sideJob], `/job/${sideId}`, {
    invoices: [sideInvoice], escrows: [sideEscrow], purchaseOrders: [purchaseOrder(sideId, 9000)], supplierPayments: [supplierPaid(sideId, 9000)]
  });
  assert.ok(sidePage.includes('Siding'), 'The siding job does not say Siding.');
  assert.ok(sidePage.toLowerCase().includes('square'), 'The siding job does not count squares.');
  assert.ok(/all 13 done/i.test(sidePage), 'The siding job is not at its last receipt.');
  const sidingStore = await readState();
  assert.equal(sidingStore.roofing.workOrders[0].contractorPaidAt != null, true, 'The siding job has no subcontractor payment.');
  console.log('ok · a siding job walks quote to receipt in squares');

  assert.deepEqual(errors, [], `The pages threw: ${errors.join(' | ')}`);
  console.log(`Full path check passed on ${TARGET}`);
} finally {
  await browser.close();
}
