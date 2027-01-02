// One job, from the quote to the last receipt, in many situations at once:
// nothing invoiced, invoice unpaid, escrow unpaid, supplier unpaid, material
// ready to release, crew signing, safety, progress, completion, acceptance,
// release, subcontractor payment, receipt and a change-order top-up. Each
// scenario uses the app's real escrow record (invoiceId, woId, amount, funded,
// materialReleased, status) and checks the next step the office sees.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const SEED = `${TARGET}seed.html`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const NAME = 'Robin Lifecycle';
const EMAIL = `robin.lifecycle.${RUN}@example.com`;
/* The app dates the day's safety papers in Alberta time, so the seed has to
   use the same calendar day or a paper signed tonight reads as tomorrow. */
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());
const now = Date.now();
const HOUR = 36e5;
const INVOICE = 20000; // subtotal; GST 5% makes the escrow 21,000
const MATERIAL = 8000;

let seq = 0;
const jobId = () => `WO-LIFE-${RUN}-${seq += 1}`;

function jobWith(id, over = {}) {
  const base = {
    id, customer: NAME, address: '44 Lifecycle Lane', city: 'Calgary', postal: 'T2P 6L1',
    trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 80, areaSqft: 4000,
    roofType: 'gable', pitch: 6, wastePct: 5, estimate: INVOICE, status: 'awarded',
    createdAt: new Date(now - 96 * HOUR).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
    quoteAcceptedAt: new Date(now - 80 * HOUR).toISOString(), quoteAcceptedBy: NAME,
    contract: { signedAt: new Date(now - 72 * HOUR).toISOString(), signedBy: NAME },
    materials: [{ sku: 'SH-M42', label: 'Mystique 42 bundles', qty: 80, cost: 100 }],
    installed: {}, crewLog: [], photos: [], crewPhotos: [], permits: [], safetySignoffs: [], siteCheckins: [], dailyProgress: [],
    auction: {
      status: 'closed', manualPricing: true, pricingUnit: 'bundle',
      postedAt: new Date(now - 90 * HOUR).toISOString(), endsAt: new Date(now - 86 * HOUR).toISOString(),
      awardedAt: new Date(now - 86 * HOUR).toISOString(), winnerId: 'C-TEST-01',
      listedPerBundle: 110, reservePerBundle: 90, bids: [], watchers: []
    }
  };
  const job = Object.assign(base, over);
  /* A seeded safety paper belongs to the job it is seeded with, whatever id was
     typed when it was built. */
  if (Array.isArray(job.safetySignoffs)) job.safetySignoffs = job.safetySignoffs.map((x) => ({ ...x, woId: job.id }));
  return job;
}

const invoiceFor = (id) => ({
  id: `INV-${id}`, woId: id, customer: NAME, address: '44 Lifecycle Lane',
  amount: INVOICE, status: 'unpaid', issued: new Date(now - 60 * HOUR).toISOString()
});
const escrowFor = (id, funded, materialReleased = 0) => ({
  id: `ESC-${id}`, invoiceId: `INV-${id}`, woId: id, amount: 21000, funded,
  materialReleased, status: 'held', fundedAt: new Date(now - 55 * HOUR).toISOString()
});
const escrowReleased = (id, released = MATERIAL) => ({ ...escrowFor(id, 21000, released), status: 'released', releasedAt: new Date(now - 90 * 60e3).toISOString() });
const supplierPaid = (id) => ({ id: `SP-${id}`, woId: id, amount: MATERIAL, paidAt: new Date(now - 50 * HOUR).toISOString(), supplier: 'Test Supplier' });
const purchaseOrder = (id) => ({ id: `PO-${id}`, woId: id, total: MATERIAL, status: 'sent', supplier: 'Test Supplier', at: new Date(now - 58 * HOUR).toISOString() });
const safetyToday = (id) => ({ id: `SAFE-${id}`, woId: id, date: TODAY, at: new Date().toISOString(), by: 'Test Contractor 1', signatures: [{ name: 'Test Contractor 1', role: 'Foreman' }] });
const tradeContract = { signedAt: new Date(now - 45 * HOUR).toISOString(), signedBy: 'Test Contractor 1' };

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

async function readState(page) {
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
            get.onsuccess = () => resolve(get.result ?? null);
            get.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1500);
      } catch { resolve(null); }
    });
    const [customers, workOrders, invoices] = await Promise.all([
      part('part:customers'), part('part:workOrders'), part('part:invoices')
    ]);
    if (Array.isArray(customers) && customers.length) state.customers = customers;
    if (Array.isArray(workOrders) && workOrders.length) state.roofing = { ...(state.roofing || {}), workOrders };
    if (Array.isArray(invoices) && invoices.length) state.invoices = invoices;
    return state;
  }, KEY);
}

async function openJob(job, { invoices = [], escrows = [], purchaseOrders = [], supplierPayments = [] } = {}) {
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ key, job, name, email, invoices, escrows, purchaseOrders, supplierPayments }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = 'test.sales1@tigerstriped.ca';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.ownerEmail = 'owner@example.com';
    state.customers = [{ id: 'CUS-LIFE', name, email, phone: '403-555-0166', address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.roofing.quoteRequests = [];
    state.roofing.emails = [];
    state.roofing.safetySignoffs = job.safetySignoffs || [];
    state.roofing.dailyProgress = job.dailyProgress || [];
    state.invoices = invoices;
    state.escrows = escrows;
    state.purchaseOrders = purchaseOrders;
    state.accounting = { ...(state.accounting || {}), supplierPayments };
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-sales', '1');
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('tsf-demo-store');
      request.onsuccess = resolve;
      request.onerror = resolve;
      request.onblocked = resolve;
    });
  }, { key: KEY, job, name: NAME, email: EMAIL, invoices, escrows, purchaseOrders, supplierPayments });
  await page.goto(`${TARGET}#/job/${job.id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#job-payer-card', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(250);
  return (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
}

async function expectNext(label, stepText, extra = {}) {
  const id = jobId();
  const job = jobWith(id, extra.work || {});
  if (job.safetySignoffs?.length) job.safetySignoffs = job.safetySignoffs.map((x) => ({ ...x, woId: job.id }));
  const html = await openJob(job, {
    invoices: extra.invoice ? [invoiceFor(id)] : [],
    escrows: extra.releasedEscrow ? [escrowReleased(id, extra.released ?? MATERIAL)] : extra.escrow ? [escrowFor(id, extra.funded ?? 0, extra.released ?? 0)] : [],
    purchaseOrders: extra.po ? [purchaseOrder(id)] : [],
    supplierPayments: extra.supplier ? [supplierPaid(id)] : []
  });
  if (!html.includes(label)) {
    const at = html.toLowerCase().indexOf('exact order');
    throw new Error(`${stepText}: the next step is not "${label}". Page: ${html.slice(at, at + 320)}`);
  }
  if (stepText) assert.ok(html.toLowerCase().includes(stepText.toLowerCase()), `${label}: ${stepText} is missing. Page: ${html.slice(html.toLowerCase().indexOf('exact order'), html.toLowerCase().indexOf('exact order') + 200)}`);
  console.log(`ok · ${stepText ? `${stepText} · ` : ''}${label}`);
  return { html, job, id };
}

try {
  /* 1. Signed and measured, nothing invoiced yet. */
  await expectNext('Invoice', 'step 4 of 13');

  /* 2. The invoice is issued and the customer has not paid escrow. */
  await expectNext('Paid money in escrow', 'step 5 of 13', { invoice: true });

  /* 3. Escrow is full; the supplier invoice is not paid yet. */
  await expectNext('Only material costs release from escrow', 'step 6 of 13', { invoice: true, escrow: true, funded: 21000, po: true });
  assert.ok(await page.locator('[data-action="acct-supplier-open"]').count(), 'No "pay the supplier" button on an unpaid supplier invoice.');

  /* 4. The supplier is paid; the exact material invoice can now be released. */
  await expectNext('Only material costs release from escrow', 'step 6 of 13', { invoice: true, escrow: true, funded: 21000, po: true, supplier: true });
  assert.ok(await page.locator('[data-action="job-release-material"]').count(), 'No material release button after the supplier was paid.');

  /* 5. Material money has left escrow; the crew has not signed yet. */
  await expectNext('Crew signing & subcontractor agreement', 'step 7 of 13', { invoice: true, escrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true });

  /* 6. The crew agreement is signed; today's safety papers are not. */
  await expectNext('Safety crew signing', 'step 8 of 13', { invoice: true, escrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true, work: { contractorContract: tradeContract } });

  /* 7. Safety is signed; no progress update has been filed. */
  await expectNext('Job in progress with updates', 'step 9 of 13', { invoice: true, escrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true, work: { contractorContract: tradeContract, safetySignoffs: [safetyToday('x')] } });

  /* 8. Progress is filed; the crew has not signed the job complete. */
  await expectNext('Job complete', 'step 10 of 13', { invoice: true, escrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true, work: { contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString() } });

  /* 9. The job is complete and nobody has accepted it yet. */
  const nine = await expectNext('Escrow released on customer satisfaction', 'step 11 of 13', {
    invoice: true, escrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true,
    work: { status: 'progress', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString(), installed: { 'SH-M42': 80 } }
  });
  assert.ok(nine.html.includes('Accept for Tiger Striped') || await page.locator('[data-action="escrow-office-accept-open"]').count(), 'No office acceptance button on a finished job.');

  /* 9b. The office records the customer's acceptance on their behalf, for a
     homeowner who walked the finished job and said yes without signing in. */
  {
    const id = jobId();
    const job = jobWith(id, {
      status: 'progress', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString(),
      installed: { 'SH-M42': 80 },
      completionAcceptance: { officeAt: new Date(now - 1 * HOUR).toISOString(), officeBy: 'Owner Account' }
    });
    const html = await openJob(job, { invoices: [invoiceFor(id)], escrows: [escrowFor(id, 22575, MATERIAL)], purchaseOrders: [purchaseOrder(id)], supplierPayments: [supplierPaid(id)] });
    assert.ok(html.includes('Accept for the customer') || await page.locator('[data-action="escrow-customer-accept-open"]').count(), 'No way to record the customer acceptance on their behalf.');
    await page.locator('[data-action="escrow-customer-accept-open"]').first().click();
    await page.waitForSelector('#ec-agree', { timeout: 10_000 });
    await page.fill('#ec-by', NAME);
    await page.locator('#ec-agree').check();
    await page.locator('form[data-action="escrow-customer-accept"] button[type="submit"]').click();
    await page.waitForTimeout(1500);
    const saved = await readState(page);
    const esc = (saved.escrows || [])[0];
    assert.equal(esc?.status, 'released', `The on-behalf acceptance did not release the escrow: ${JSON.stringify(esc)}`);
    assert.equal(Number(esc?.refundedAmount), 1575, `The savings were not refunded after the on-behalf acceptance: ${JSON.stringify(esc)}`);
    const accepted = (saved.roofing?.workOrders || [])[0]?.completionAcceptance || {};
    assert.equal(accepted.customerBy, NAME, 'The customer acceptance does not carry the name given for them.');
    assert.ok(String(accepted.customerOnBehalf || '').includes('Owner Account'), `The record does not say who recorded the acceptance on their behalf: ${JSON.stringify(accepted)}`);
    console.log('ok \xB7 step 11 of 13 \xB7 the office records the customer acceptance on their behalf');
  }

  /* 10. The customer accepted first; the office acceptance releases the money. */
  {
    const id = jobId();
    const job = jobWith(id, {
      status: 'progress', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString(),
      installed: { 'SH-M42': 80 }, completionAcceptance: { customerAt: new Date(now - 2 * HOUR).toISOString(), customerBy: NAME }
    });
    await openJob(job, { invoices: [invoiceFor(id)], escrows: [escrowFor(id, 22575, MATERIAL)], purchaseOrders: [purchaseOrder(id)], supplierPayments: [supplierPaid(id)] });
    await page.waitForSelector('[data-action="escrow-office-accept-open"]', { timeout: 10_000 }).catch(() => {});
    assert.ok((await page.locator('#app').innerText()).replace(/\s+/g, ' ').toLowerCase().includes('accept for tiger striped'), 'The office cannot accept after the customer did.');
    await page.locator('[data-action="escrow-office-accept-open"]').first().click();
    await page.waitForSelector('#eo-work', { timeout: 10_000 });
    await page.locator('#eo-work').check();
    await page.locator('#eo-defects').check();
    await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
    await page.waitForTimeout(1500);
    const after = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
    const saved = (await readState(page)).escrows?.[0];
    assert.equal(saved?.status, 'released', `Both acceptances did not release the escrow: ${JSON.stringify(saved)}`);
    assert.ok(saved?.releasedAt, 'The released escrow has no release date.');
    assert.ok(after.includes('Subcontractor payment'), 'After the release the next step is not the subcontractor payment.');
    assert.equal(Number(saved?.refundedAmount), 1575, `The savings above the finished bill were not refunded: ${JSON.stringify(saved)}`);
    assert.ok(after.includes('Refunded to the customer from escrow'), `The job does not show the refund: ${after.slice(0, 400)}`);
    assert.ok(/Net income \xB7 -?\d+(\.\d)?% of the bill/.test(after), `The job does not show the net income percentage: ${after.slice(0, 400)}`);
    console.log('ok · step 11 of 13 · both accept, escrow released, savings refunded, net income shown');
  }

  /* 11. Money left escrow; the crew has not been paid. */
  await expectNext('Subcontractor payment', 'step 12 of 13', {
    invoice: true, escrow: () => null, releasedEscrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true,
    work: { status: 'completed', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString(), installed: { 'SH-M42': 80 }, completionAcceptance: { customerAt: new Date(now - 2 * HOUR).toISOString(), officeAt: new Date(now - 1 * HOUR).toISOString() } }
  });

  /* 12. The crew is paid and the invoice is settled; only the receipt is left. */
  await expectNext('Receipt', 'step 13 of 13', {
    invoice: true, escrow: () => null, releasedEscrow: true, funded: 21000, released: MATERIAL, po: true, supplier: true,
    work: { status: 'completed', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString(), installed: { 'SH-M42': 80 }, contractorPaidAt: new Date(now - 30 * 60e3).toISOString(), completionAcceptance: { customerAt: new Date(now - 2 * HOUR).toISOString(), officeAt: new Date(now - 1 * HOUR).toISOString() } }
  });

  /* 13. The last receipt is filed and the whole order is closed. */
  {
    const id = jobId();
    const job = jobWith(id, {
      status: 'completed', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString(),
      installed: { 'SH-M42': 80 }, contractorPaidAt: new Date(now - 30 * 60e3).toISOString(),
      completionAcceptance: { customerAt: new Date(now - 2 * HOUR).toISOString(), officeAt: new Date(now - 1 * HOUR).toISOString() }
    });
    const paid = { ...invoiceFor(id), status: 'paid', amountPaid: 21000 };
    const html = await openJob(job, { invoices: [paid], escrows: [escrowReleased(id)], purchaseOrders: [purchaseOrder(id)], supplierPayments: [supplierPaid(id)] });
    assert.ok(/all 13 done/i.test(html), 'A finished job does not show all 13 steps done.');
    console.log('ok · every step ticked · this job is closed');
  }

  /* 14. The insurance company pays; the exact order still reads in order. */
  {
    const id = jobId();
    const job = jobWith(id, {
      status: 'progress',
      payer: 'insurance', insurance: { company: 'North Mutual', email: 'claims@northmutual.example', claim: 'CLM-31', adjuster: 'Dana' },
      contractorContract: tradeContract, safetySignoffs: [safetyToday('x')], reportedAt: new Date(now - 5 * HOUR).toISOString()
    });
    const html = await openJob(job, { invoices: [invoiceFor(id)], escrows: [escrowFor(id, 21000, MATERIAL)], purchaseOrders: [purchaseOrder(id)], supplierPayments: [supplierPaid(id)] });
    assert.ok(html.includes('insurance company'), 'An insurance-paid job does not say so on the order card.');
    assert.ok(html.includes('Job complete'), 'An insurance-paid job does not follow the same order.');
    console.log('ok · insurance pays · the same order runs to the same steps');
  }

  /* 16. No supplier invoice at all: nothing is owed for materials, so the
     completion money still releases once both sides accept. */
  {
    const id = jobId();
    const job = jobWith(id, {
      status: 'completed', contractorContract: tradeContract, safetySignoffs: [safetyToday('x')],
      reportedAt: new Date(now - 5 * HOUR).toISOString(), installed: { 'SH-M42': 80 },
      completionAcceptance: { customerAt: new Date(now - 2 * HOUR).toISOString() }
    });
    await openJob(job, { invoices: [invoiceFor(id)], escrows: [escrowFor(id, 21000, 0)] });
    await page.locator('[data-action="escrow-office-accept-open"]').first().click();
    await page.waitForSelector('#eo-work', { timeout: 10_000 });
    await page.locator('#eo-work').check();
    await page.locator('#eo-defects').check();
    await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
    await page.waitForTimeout(1500);
    const released = (await readState(page)).escrows?.[0];
    assert.equal(released?.status, 'released', 'A job with no supplier invoice never released its completion money.');
    assert.ok((await page.locator('#app').innerText()).replace(/\s+/g, ' ').includes('Subcontractor payment'), 'A released job with no material invoice is not at the subcontractor payment step.');
    console.log('ok · no supplier invoice · completion money still releases');
  }

  /* 15. Only part of the invoice was paid into escrow; the rest is still due. */
  await expectNext('Paid money in escrow', 'step 5 of 13', {
    invoice: true, escrow: true, funded: 15000, po: true, supplier: true
  });

  console.log(`Job lifecycle check passed on ${TARGET}`);
} finally {
  await browser.close();
}
