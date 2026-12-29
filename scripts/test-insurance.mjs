// A job where an insurance company pays the bill. The office sets the insurer,
// sees the claim, and one note goes to the customer's email and the insurer's
// email at the same time. The partner never sees the claim details. The sign-in
// page also has a Browse button that opens the public site without an account.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const SEED = `${TARGET}seed.html`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const WO = `WO-INS-${RUN}`;
const NAME = 'Owen Insured';
const EMAIL = `owen.insured.${RUN}@example.com`;
const INSURER = `claims.${RUN}@northmutual.example`;
const now = Date.now();

const JOB = {
  id: WO, customer: NAME, address: '31 Claim Cres', city: 'Calgary', postal: 'T2P 5C1',
  trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 80, areaSqft: 4000,
  roofType: 'gable', pitch: 6, wastePct: 5, estimate: 21000, status: 'awarded',
  createdAt: new Date(now - 72 * 36e5).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
  payer: 'insurance',
  insurance: { company: 'North Mutual', email: INSURER, claim: 'CLM-88421', adjuster: 'Dana Adjuster' },
  materials: [], installed: {}, crewLog: [], photos: [], crewPhotos: [], permits: [], safetySignoffs: [], siteCheckins: [],
  auction: { status: 'closed', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now - 70 * 36e5).toISOString(), endsAt: new Date(now - 50 * 36e5).toISOString(), awardedAt: new Date(now - 50 * 36e5).toISOString(), winnerId: 'C-TEST-01', listedPerBundle: 110, reservePerBundle: 90, bids: [], watchers: [] }
};

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

async function seedState(role) {
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ key, job, name, email, insurer, role }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = role;
    state.customerSession = '';
    state.staffSession = role === 'contractor' ? 'test.contractor1@tigerstriped.ca' : role === 'sales' ? 'test.sales1@tigerstriped.ca' : null;
    state.staffContractorId = role === 'contractor' ? 'C-TEST-01' : null;
    state.ownerEmail = 'owner@example.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: role === 'guest', loginDue: false, email: role === 'guest' ? '' : 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [{ id: 'CUS-INS', name, email, phone: '403-555-0155', address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.roofing.quoteRequests = [];
    state.roofing.emails = [];
    state.roofing.safetySignoffs = [];
    state.roofing.dailyProgress = [];
    state.invoices = [{ id: `INV-${job.id}`, woId: job.id, customer: name, address: job.address, amount: 21000, total: 22050, status: 'unpaid', issued: new Date(Date.now() - 24 * 36e5).toISOString() }];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-sales', '1');
    localStorage.setItem('ts-tour-seen-customer', '1');
    localStorage.setItem('ts-tour-seen-contractor', '1');
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('tsf-demo-store');
      request.onsuccess = resolve;
      request.onerror = resolve;
      request.onblocked = resolve;
    });
    void insurer;
  }, { key: KEY, job: JOB, name: NAME, email: EMAIL, insurer: INSURER, role });
}

async function open(role, hash) {
  await seedState(role);
  await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1300);
  return (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
}

try {
  const office = await open('admin', `#/job/${WO}`);
  assert.ok(office.includes('The insurance company'), 'The job does not say the insurer pays.');
  assert.ok(office.includes('North Mutual'), 'The job does not name the insurance company.');
  assert.ok(office.includes(INSURER), 'The job does not show the insurer email.');
  assert.ok(office.includes('CLM-88421'), 'The job does not show the claim number.');
  console.log('the office job page shows the insurer, claim and both emails');

  const portal = await open('admin', '#/insurance-portal');
  assert.ok(portal.includes('Insurance jobs'), 'The insurance portal did not open.');
  /* The cards print the customer name in capitals, so compare in one case. */
  const listing = portal.toLowerCase();
  assert.ok(listing.includes(NAME.toLowerCase()), 'The insurance job is not listed in the portal.');
  assert.ok(listing.includes(INSURER.toLowerCase()), 'The portal does not show the insurer email.');
  assert.ok(listing.includes(EMAIL.toLowerCase()), 'The portal does not show the customer email.');
  assert.ok(listing.includes('CLM-88421'.toLowerCase()), 'The portal does not show the claim number.');
  console.log('the insurance portal lists the job with both addresses');
  /* The section headings render in capitals, so compare in one case. */
  const how = portal.toLowerCase();
  assert.ok(how.includes('how an insurance job runs'), 'The insurance portal has no how-it-works section.');
  assert.ok(how.includes('28 days'), 'The how-it-works section does not explain the owner-to-contractor clock.');
  assert.ok(how.includes('10% of the work'), 'The how-it-works section does not explain the holdback.');
  assert.ok(how.includes('certificate of completion'), 'The how-it-works section does not explain completion.');
  assert.ok(how.includes('subcontractor'), 'The how-it-works section does not say what a subcontractor does.');
  console.log('the insurance portal explains how an insurance job works in Alberta');

  const button = page.locator('[data-action="insurer-email-open"]').first();
  await button.click();
  await page.waitForSelector('#ie-note', { timeout: 10_000 });
  await page.locator('#ie-note').fill('North Mutual approved the west slope. The crew starts Monday.');
  await page.locator('form[data-action="insurer-email-save"] button[type="submit"]').click();
  await page.waitForTimeout(1200);
  const sent = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const mine = (state.roofing?.emails || []).filter((m) => m && m.woId);
    return mine.map((m) => ({ to: m.to, copy: Boolean(m.insuranceCopy), body: m.body }));
  }, KEY);
  assert.equal(sent.length, 2, `One note did not become two emails: ${JSON.stringify(sent)}`);
  const toCustomer = sent.find((m) => !m.copy);
  const toInsurer = sent.find((m) => m.copy);
  assert.equal(toCustomer.to, EMAIL, 'The customer copy did not go to the customer.');
  assert.equal(toInsurer.to, INSURER, 'The insurer copy did not go to the insurer.');
  assert.ok(toInsurer.body.includes('CLM-88421'), 'The insurer copy does not carry the claim number.');
  console.log('one note became two emails at the same time, one each');

  const partner = await open('contractor', `#/job/${WO}`);
  assert.ok(!partner.includes(INSURER), 'The partner page carries the insurer email.');
  assert.ok(!partner.includes('CLM-88421'), 'The partner page carries the claim number.');
  console.log('the partner never sees the insurer or the claim');

  const guest = await open('guest', '#/signin');
  const browse = page.locator('[data-action="guest-mode"]').first();
  assert.ok(await browse.count(), 'The sign-in page has no Browse button.');
  await browse.click();
  await page.waitForTimeout(900);
  const after = await page.locator('#app').innerText();
  assert.ok(!/signin-submit/i.test(await page.locator('#app').innerHTML()), 'Browsing dropped back to the sign-in form.');
  assert.ok(/tiger/i.test(after), 'Browsing did not open the site.');
  console.log('Browse opens the site without an account');

  console.log(`Insurance job check passed on ${TARGET}`);
} finally {
  await browser.close();
}
