// Insurance claim tracking check: the office job page shows the claim number,
// the adjuster and the adjuster date. The office edits them with the supplement
// amounts on the job, the job card and the insurance portal add the supplements
// up, a bad supplement amount is refused, and the partner never sees the claim.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firefox } from 'playwright';

const APP_PORT = 3133;
const TARGET = `http://127.0.0.1:${APP_PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const WO = `WO-INS-${RUN}`;
const NAME = 'Owen Insured';
const EMAIL = `owen.insured.${RUN}@example.com`;
const INSURER = `claims.${RUN}@northmutual.example`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-insclaim-'));
const server = spawn(process.execPath, ['server/index.mjs'], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(APP_PORT), TSF_DATA_FILE: path.join(DIR, 'store.json'), RESEND_API_KEY: '', TEXTBELT_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (c) => { serverLog += String(c); });
server.stderr.on('data', (c) => { serverLog += String(c); });
async function waitApp() {
  for (let i = 0; i < 60; i += 1) {
    try { if (await fetch(TARGET).then((r) => r.ok)) return; } catch { /* waiting */ }
    await sleep(250);
  }
  throw new Error('Server did not start: ' + serverLog.slice(-400));
}

const now = Date.now();
const JOB = {
  id: WO, customer: NAME, address: '31 Claim Cres', city: 'Calgary', postal: 'T2P 5C1',
  trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 80, areaSqft: 4000,
  roofType: 'gable', pitch: 6, wastePct: 5, estimate: 21000, status: 'awarded',
  createdAt: new Date(now - 72 * 36e5).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
  payer: 'insurance',
  insurance: {
    company: 'North Mutual', email: INSURER, claim: 'CLM-88421', adjuster: 'Dana Adjuster', adjusterDate: '2026-12-04',
    supplements: [{ id: 'SUP-7', date: '2026-12-02', amount: 1250, status: 'approved', note: 'Decking and ice shield' }],
  },
  materials: [], installed: {}, crewLog: [], photos: [], crewPhotos: [], permits: [], safetySignoffs: [], siteCheckins: [],
  auction: { status: 'closed', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now - 70 * 36e5).toISOString(), endsAt: new Date(now - 50 * 36e5).toISOString(), awardedAt: new Date(now - 50 * 36e5).toISOString(), winnerId: 'C-TEST-01', listedPerBundle: 110, reservePerBundle: 90, bids: [], watchers: [] },
};

let browser;
try {
  await waitApp();
  browser = await firefox.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

  async function seedState(role, job) {
    await page.goto(`${TARGET}seed.html`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async ({ key, job, name, email, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      state.role = role;
      state.cleanSlate = true;
      state.resetEpoch = '2026-11-21-zero-4';
      state.customerSession = '';
      state.staffSession = role === 'contractor' ? 'test.contractor1@tigerstriped.ca' : role === 'sales' ? 'test.sales1@tigerstriped.ca' : null;
      state.staffContractorId = role === 'contractor' ? 'C-TEST-01' : null;
      state.ownerEmail = 'owner@example.com';
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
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
      localStorage.setItem('ts-tour-seen-contractor', '1');
      await new Promise((resolve) => {
        const request = indexedDB.deleteDatabase('tsf-demo-store');
        request.onsuccess = resolve;
        request.onerror = resolve;
        request.onblocked = resolve;
      });
    }, { key: KEY, job, name: NAME, email: EMAIL, role });
  }
  async function open(role, hash, job = JOB) {
    await seedState(role, job);
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(1400);
    return page.locator('#app').innerText();
  }
  const cardText = async () => (await page.locator('#job-payer-card').innerText()).replace(/\s+/g, ' ');
  /* Jobs and audit lines live in IndexedDB parts, so read them there after the
     short save delay. */
  const storedJob = async () => {
    await sleep(400);
    return page.evaluate(async ({ key, wo }) => {
      const read = (k) => new Promise((resolve) => {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onerror = () => resolve(null);
        req.onsuccess = () => {
          try {
            const tx = req.result.transaction('kv', 'readonly');
            const get = tx.objectStore('kv').get(k);
            get.onsuccess = () => resolve(get.result ?? null);
            get.onerror = () => resolve(null);
          } catch (err) {
            resolve(null);
          }
        };
      });
      const rest = (await read('state')) || JSON.parse(localStorage.getItem(key) || '{}');
      const list = (await read('part:workOrders')) || rest.roofing?.workOrders || [];
      return { job: list.find((w) => w.id === wo), audit: rest.audit || [] };
    }, { key: KEY, wo: WO });
  };
  const submitClaim = async () => {
    await page.locator('form[data-action="job-payer-save"] button[type="submit"]').click();
    await sleep(600);
  };

  // The job page shows the claim number, adjuster, adjuster date and supplement.
  await open('admin', `#/job/${WO}`);
  let card = await cardText();
  assert.ok(card.includes('CLM-88421'), 'The job card must show the claim number: ' + card);
  assert.ok(card.includes('Dana Adjuster'), 'The job card must show the adjuster.');
  assert.ok(card.includes('Dec 4, 2026'), 'The job card must show the adjuster date: ' + card);
  assert.ok(card.includes('$1,250.00'), 'The job card must show the supplement amount: ' + card);
  assert.ok(card.includes('Decking and ice shield'), 'The job card must show the supplement note: ' + card);
  assert.ok(card.includes('Approved'), 'The job card must show the supplement status: ' + card);
  assert.equal(await page.locator('#claim-supp-table tbody tr').count(), 1, 'The job card must list one supplement row.');
  console.log('The job page shows the claim number, adjuster date and supplement amounts');

  // The office edits the claim, the adjuster date and adds a supplement.
  await page.locator('[data-action="job-payer-open"]').click();
  await page.waitForSelector('#py-adjuster-date', { timeout: 10_000 });
  assert.equal(await page.inputValue('#py-adjuster-date'), '2026-12-04', 'The claim form must show the saved adjuster date.');
  assert.equal(await page.inputValue('#py-claim'), 'CLM-88421', 'The claim form must show the saved claim number.');
  assert.equal(await page.locator('#py-supplements .py-sup').count(), 1, 'The claim form must show the saved supplement row.');
  await page.fill('#py-claim', 'CLM-90001');
  await page.fill('#py-adjuster-date', '2026-12-18');
  await page.locator('#py-supplements .py-sup [data-sup="status"]').first().selectOption('paid');
  await page.locator('[data-action="py-supp-add"]').click();
  await sleep(400);
  await page.waitForFunction(() => document.querySelectorAll('#py-supplements .py-sup').length === 2, null, { timeout: 5000 });
  const newRow = page.locator('#py-supplements .py-sup').nth(1);
  await newRow.locator('[data-sup="date"]').fill('2026-12-20');
  await newRow.locator('[data-sup="amount"]').fill('2450.50');
  await newRow.locator('[data-sup="status"]').selectOption('requested');
  await newRow.locator('[data-sup="note"]').fill('Ventilation and drip edge');
  await submitClaim();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  const saved = await storedJob();
  assert.equal(saved.job?.insurance?.claim, 'CLM-90001', 'The claim number must save on the job.');
  assert.equal(saved.job?.insurance?.adjusterDate, '2026-12-18', 'The adjuster date must save on the job.');
  assert.equal(saved.job?.insurance?.supplements?.length, 2, 'Both supplements must save on the job.');
  assert.equal(saved.job.insurance.supplements[0].id, 'SUP-7', 'An existing supplement must keep its id.');
  assert.equal(saved.job.insurance.supplements[0].status, 'paid', 'The edited supplement status must save.');
  assert.equal(saved.job.insurance.supplements[1].amount, 2450.5, 'The new supplement amount must save.');
  assert.equal(saved.job.insurance.supplements[1].date, '2026-12-20', 'The new supplement date must save.');
  assert.equal(saved.job.insurance.supplements[1].note, 'Ventilation and drip edge', 'The new supplement note must save.');
  assert.ok(saved.audit.some((a) => /Insurance claim updated/i.test(String(a.action || '')) && /CLM-90001/.test(String(a.outcome || ''))), 'The claim save must write an audit line with the claim number.');
  console.log('The office saves the claim number, adjuster date and a new supplement amount');

  // The card adds the supplements up after a reload.
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  card = await cardText();
  assert.ok(card.includes('CLM-90001'), 'The card must show the new claim number.');
  assert.ok(card.includes('Dec 18, 2026'), 'The card must show the new adjuster date.');
  assert.ok(card.includes('Dec 2, 2026') && card.includes('Dec 20, 2026'), 'The card must show both supplement dates.');
  assert.ok(card.includes('$3,700.50'), 'The card must show the supplement total: ' + card);
  assert.ok(card.includes('2 supplements'), 'The card must count both supplements.');
  assert.ok(card.includes('$1,250.00 approved or paid'), 'The card must show the approved or paid supplement total: ' + card);
  assert.equal(await page.locator('#claim-supp-table tbody tr').count(), 2, 'The card must list two supplement rows.');
  console.log('The job card lists both supplements and shows their total');

  // A supplement row with a note and no amount is refused.
  await page.locator('[data-action="job-payer-open"]').click();
  await page.waitForSelector('#py-adjuster-date', { timeout: 10_000 });
  await page.locator('[data-action="py-supp-add"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#py-supplements .py-sup').length === 3, null, { timeout: 5000 });
  await page.locator('#py-supplements .py-sup').nth(2).locator('[data-sup="note"]').fill('Drip edge extension');
  await submitClaim();
  assert.ok(await page.locator('#modal-root .modal').count(), 'A bad supplement amount must keep the claim form open.');
  assert.ok(/Check the supplement amount/i.test((await page.locator('#toasts').innerText()) || ''), 'A bad supplement amount must show a plain warning.');
  assert.equal((await storedJob()).job.insurance.supplements.length, 2, 'A bad supplement amount must not save a row.');
  // Remove the empty row and save again to close the form cleanly.
  await page.locator('#py-supplements .py-sup').nth(2).locator('[data-action="py-supp-remove"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#py-supplements .py-sup').length === 2, null, { timeout: 5000 });
  await submitClaim();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  assert.equal((await storedJob()).job.insurance.supplements.length, 2, 'Removing a supplement row must leave the saved rows alone.');
  console.log('A supplement with no amount is refused, and a removed row does not save');

  // The office sends a claim update to the customer and the insurer.
  await page.locator('[data-action="claim-update-open"]').click();
  await page.waitForSelector('#cu-note', { timeout: 10_000 });
  assert.ok(/CLM-90001/.test((await page.locator('#modal-root').innerText()) || ''), 'The claim update form must show the claim number in the email facts.');
  await page.fill('#cu-note', 'The adjuster returned and approved the extra ventilation scope.');
  await page.locator('form[data-action="claim-update-send"] button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
  await sleep(600);
  const claimMail = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.roofing?.emails || []).filter((m) => m && m.step === 'claim-update').map((m) => ({ to: m.to, copy: Boolean(m.insuranceCopy), subject: m.subject, body: m.body }));
  }, KEY);
  assert.equal(claimMail.length, 2, `A claim update must write two emails: ${JSON.stringify(claimMail)}`);
  const custMail = claimMail.find((m) => !m.copy);
  const insMail = claimMail.find((m) => m.copy);
  assert.equal(custMail.to, EMAIL, 'The customer copy must go to the customer email on file.');
  assert.equal(insMail.to, INSURER, 'The insurer copy must go to the insurer email.');
  assert.ok(/^\[Insurer copy\]/.test(insMail.subject), 'The insurer copy subject must say it is the insurer copy.');
  for (const [who, mail] of [['customer', custMail], ['insurer', insMail]]) {
    for (const fact of ['CLM-90001', 'Dana Adjuster', 'Dec 18, 2026', '$2,450.50', '$3,700.50', 'Ventilation and drip edge', 'Approved or paid so far: $1,250.00', 'The adjuster returned and approved the extra ventilation scope.']) {
      assert.ok(mail.body.includes(fact), `The ${who} claim update must include ${fact}: ${mail.body}`);
    }
  }
  assert.ok(insMail.body.includes('claim CLM-90001'), 'The insurer copy must name the claim number in its greeting line.');
  const afterMail = await storedJob();
  assert.ok(afterMail.audit.some((a) => /Claim update email sent/i.test(String(a.action || ''))), 'Sending the claim update must write an audit line.');
  console.log('The office sends a claim update to the customer and the insurer with the claim facts');

  // The insurance portal shows the claim facts on one card.
  const savedJob = (await storedJob()).job || JOB;
  await open('admin', '#/insurance-portal', savedJob);
  const portal = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/CLM-90001/i.test(portal), 'The insurance portal must show the claim number.');
  assert.ok(/Adjuster date: Dec 18, 2026/i.test(portal), 'The insurance portal must show the adjuster date: ' + portal.slice(0, 700));
  assert.ok(/\$3,700\.50/i.test(portal), 'The insurance portal must show the supplement total.');
  assert.ok(/2 supplements/i.test(portal), 'The insurance portal must count the supplements.');
  console.log('The insurance portal shows the adjuster date and supplement total');

  // The partner never sees the claim details.
  const partner = (await open('contractor', `#/job/${WO}`, savedJob)).replace(/\s+/g, ' ');
  for (const secret of ['CLM-90001', 'Dana Adjuster', 'Dec 18, 2026', '3,700.50', '2,450.50', 'Ventilation and drip edge']) {
    assert.ok(!partner.includes(secret), `The partner page must not show ${secret}.`);
  }
  console.log('The partner never sees the claim number, adjuster date or supplements');
  assert.deepEqual(pageErrors, [], 'The page must not throw errors: ' + pageErrors.join(' | '));

  console.log(`Insurance claim check passed on ${TARGET}`);
} finally {
  await browser?.close();
  server.kill();
}
