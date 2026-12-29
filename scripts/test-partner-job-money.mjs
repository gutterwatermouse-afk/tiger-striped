// A partner sees the work and their own rate. The customer's invoice total and
// the office's material cost stay in the office, on the job page and in the
// "earlier step needed" messages the crew gets. Runs a real browser against the
// local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const SEED = `${TARGET}seed.html`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const WO = `WO-MONEY-${RUN}`;
const NAME = 'Priya Moneycheck';
const EMAIL = `priya.money.${RUN}@example.com`;
const INVOICE_TOTAL = 23_100;
const MATERIAL = 7_450;
const now = Date.now();
const HOUR = 36e5;

const JOB = {
  id: WO, customer: NAME, address: '22 Rate Road', city: 'Calgary', postal: 'T2P 3R4',
  trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 90, areaSqft: 4500,
  roofType: 'gable', pitch: 6, wastePct: 5, estimate: 22_000, status: 'progress',
  createdAt: new Date(now - 72 * HOUR).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
  reportedAt: new Date(now - 4 * HOUR).toISOString(),
  contract: { signedAt: new Date(now - 48 * HOUR).toISOString(), signedBy: NAME },
  contractorContract: { signedAt: new Date(now - 44 * HOUR).toISOString(), signedBy: 'Test Contractor 1' },
  materials: [{ sku: 'SH-M42', label: 'Mystique 42 bundles', qty: 90, unitCost: MATERIAL / 90 }],
  installed: { 'SH-M42': 30 }, crewLog: [], photos: [], crewPhotos: [], permits: [], safetySignoffs: [], siteCheckins: [],
  auction: {
    status: 'closed', manualPricing: true, pricingUnit: 'bundle',
    postedAt: new Date(now - 70 * HOUR).toISOString(), endsAt: new Date(now - 50 * HOUR).toISOString(),
    awardedAt: new Date(now - 50 * HOUR).toISOString(), winnerId: 'C-TEST-01',
    listedPerBundle: 110, reservePerBundle: 90, watchers: [],
    bids: [{ contractorId: 'C-TEST-01', company: 'Test Roofing', perBundle: 95, amount: 8550, status: 'won', feePaid: 195, at: new Date(now - 51 * HOUR).toISOString() }]
  }
};

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title><p>seed</p>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

async function seedState(role) {
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ key, job, name, email, role, total, material }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = role;
    state.customerSession = role === 'customer' ? email : '';
    state.staffSession = role === 'contractor' ? 'test.contractor1@tigerstriped.ca' : role === 'sales' ? 'test.sales1@tigerstriped.ca' : 'owner@example.com';
    state.staffContractorId = role === 'contractor' ? 'C-TEST-01' : null;
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [{ id: 'CUS-MONEY', name, email, phone: '403-555-0199', address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.roofing.quoteRequests = [];
    state.roofing.dailyProgress = [{ id: 'DP-1', woId: job.id, at: new Date(Date.now() - 3 * 36e5).toISOString(), pct: 40, note: 'Tear-off done.', photosData: [] }];
    state.invoices = [{ id: `INV-${job.id}`, woId: job.id, customer: name, address: job.address, amount: total / 1.05, total, status: 'unpaid', issued: new Date(Date.now() - 24 * 36e5).toISOString(), materialTotal: material }];
    state.escrow = [{
      id: `ESC-${job.id}`, invId: `INV-${job.id}`, woId: job.id, amount: total, funded: total,
      status: 'held', fundedAt: new Date(Date.now() - 20 * 36e5).toISOString(), materialReleased: 0
    }];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('tsf-demo-store');
      request.onsuccess = resolve;
      request.onerror = resolve;
      request.onblocked = resolve;
    });
  }, { key: KEY, job: JOB, name: NAME, email: EMAIL, role, total: INVOICE_TOTAL, material: MATERIAL });
}

async function open(role) {
  await seedState(role);
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1200);
  return (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
}

/* The Job specification card on its own, so the price rows are read where they
   sit rather than anywhere else on the page. */
async function specText() {
  return page.evaluate(() => {
    const card = [...document.querySelectorAll('#app .card')].find((c) => /Job specification/i.test(c.querySelector('.card-head')?.textContent || ''));
    return (card?.innerText || '').replace(/\s+/g, ' ');
  });
}

try {
  const partner = await open('contractor');
  assert.ok(partner.includes('Paid money in escrow'), 'The partner page is missing the escrow step.');
  assert.ok(!partner.includes('23,100'), 'The partner page shows the customer invoice total.');
  assert.ok(!partner.includes('7,450'), 'The partner page shows the office material cost.');
  console.log('the partner job page shows the work and their rate, not the customer invoice');

  /* The partner sees their own winning rate and pay on the specification, and
     never the saving the auction passed to the customer. */
  const partnerSpec = await specText();
  assert.ok(partnerSpec.includes('22 Rate Road'), 'The job specification lost the address for the partner.');
  assert.ok(/After auction \/ bundle\s*\$95\.00/.test(partnerSpec), `The partner lost their winning rate: ${partnerSpec.slice(0, 300)}`);
  assert.ok(/Pay to contractor\s*\$8,550\.00/.test(partnerSpec), `The partner lost their pay: ${partnerSpec.slice(0, 300)}`);
  assert.ok(!partnerSpec.includes('Customer savings'), 'The partner is shown the customer savings.');
  console.log('the partner specification shows their winning rate and pay, not the customer savings');

  /* The same page in the office still has the figure, so the check is real. */
  const office = await open('admin');
  assert.ok(office.includes('23,100'), 'The office job page lost the invoice total.');
  console.log('the office job page still shows the invoice total');

  /* The office specification names the address, both rates, the crew pay and
     the saving the auction gave the customer. */
  const spec = await specText();
  assert.ok(spec.includes('22 Rate Road'), 'The job specification lost the address for the office.');
  assert.ok(/Before auction \/ bundle\s*\$110\.00/.test(spec), `The specification lost the before-auction rate: ${spec.slice(0, 320)}`);
  assert.ok(/After auction \/ bundle\s*\$95\.00/.test(spec), `The specification lost the after-auction rate: ${spec.slice(0, 320)}`);
  assert.ok(/Pay to contractor\s*\$8,550\.00/.test(spec), `The specification lost the pay to the contractor: ${spec.slice(0, 320)}`);
  assert.ok(/Customer savings\s*\$[\d,]+\.\d\d/.test(spec), `The specification lost the customer savings: ${spec.slice(0, 320)}`);
  console.log('the office specification names the address, both auction rates, the crew pay and the customer savings');

  /* The "earlier step needed" message a partner can trigger stays free of money. */
  await open('contractor');
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    state.escrow = (state.escrow || []).map((e) => ({ ...e, funded: 0, status: 'due', fundedAt: null }));
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(state));
  });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(900);
  const btn = page.locator('[data-action="job-customer-update-open"]').first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(700);
    const toast = (await page.locator('#toasts').innerText().catch(() => '')).replace(/\s+/g, ' ');
    assert.ok(/escrow/i.test(toast), `The partner got no escrow blocker: ${toast}`);
    assert.ok(!toast.includes('23,100'), `The blocker named the customer invoice total: ${toast}`);
    console.log('the partner blocker names escrow without the invoice total');
  } else {
    console.log('the partner page offers no update button while escrow is unpaid (nothing to click)');
  }

  console.log(`Partner job money check passed on ${TARGET}`);
} finally {
  await browser.close();
}
