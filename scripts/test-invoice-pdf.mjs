// The customer's invoice and receipt PDFs for a job that was paid into escrow
// and finished: the quote price paid in, the savings refunded at completion and
// the net paid. The PDFs are the app's own, read back from the customer's
// documents after Tiger Striped accepts the work and the escrow releases.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const SEED = `${TARGET}seed.html`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const NAME = 'PDF Check Customer';
const EMAIL = `pdf.check.${RUN}@example.com`;
const now = Date.now();
const HOUR = 36e5;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());
const jobId = `WO-PDF-${RUN}`;

const job = {
  id: jobId, customer: NAME, customerEmail: EMAIL, address: '24 Paper Trail', city: 'Calgary', postal: 'T2P 8P4',
  trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 80, areaSqft: 4000,
  roofType: 'gable', pitch: 6, wastePct: 5, estimate: 20000, status: 'progress',
  createdAt: new Date(now - 96 * HOUR).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
  quoteAcceptedAt: new Date(now - 80 * HOUR).toISOString(), quoteAcceptedBy: NAME,
  contract: { signedAt: new Date(now - 72 * HOUR).toISOString(), signedBy: NAME },
  materials: [{ sku: 'SH-M42', label: 'Mystique 42 bundles', qty: 80, cost: 100 }],
  installed: { 'SH-M42': 80 }, crewLog: [], photos: [], crewPhotos: [], permits: [], siteCheckins: [], dailyProgress: [],
  safetySignoffs: [{
    id: `SAFE-${jobId}`, woId: jobId, date: today, at: new Date().toISOString(), by: 'Test Sales 1',
    signatures: [{ name: 'Test Sales 1', role: 'Foreman' }], docs: ['Fall Protection Plan', 'Site Safety Plan', 'Weather Safety Plan']
  }],
  reportedAt: new Date(now - 5 * HOUR).toISOString(),
  completionAcceptance: { customerAt: new Date(now - 2 * HOUR).toISOString(), customerBy: NAME },
  auction: {
    status: 'closed', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now - 90 * HOUR).toISOString(),
    endsAt: new Date(now - 86 * HOUR).toISOString(), awardedAt: new Date(now - 86 * HOUR).toISOString(),
    winnerId: 'C-PDF', listedPerBundle: 110, reservePerBundle: 90, bids: [], watchers: []
  }
};
const invoice = {
  id: `INV-${jobId}`, woId: jobId, customer: NAME, address: '24 Paper Trail', amount: 20000,
  rateReturn: 700, profitShare: 800,
  status: 'escrow', escrowRequired: true, escrowPaidAt: new Date(now - 60 * HOUR).toISOString(),
  amountPaid: 22575, escrowAmount: 22575, issued: new Date(now - 60 * HOUR).toISOString(), createdBy: 'Test Sales 1',
  description: 'Architectural shingles · 40 squares · 6/12 pitch · 80 bundles'
};
const escrow = {
  id: `ESC-${jobId}`, invoiceId: invoice.id, woId: jobId, customer: NAME, address: '24 Paper Trail, Calgary',
  amount: 22575, funded: 22575, topUp: 0, changeOrders: [], materialInvoice: 8000, materialReleased: 8000,
  held: 14575, events: [
    { kind: 'funded', at: new Date(now - 60 * HOUR).toISOString(), amount: 22575, by: NAME },
    { kind: 'materials', at: new Date(now - 55 * HOUR).toISOString(), amount: 8000, by: 'System' }
  ], status: 'holding', createdAt: new Date(now - 60 * HOUR).toISOString(),
  materialReleasedAt: new Date(now - 55 * HOUR).toISOString(), releasedAt: null
};

const stdJobId = `WO-PDF-STD-${RUN}`;
const stdJob = {
  ...job, id: stdJobId, estimate: 20000, status: 'progress',
  installed: {}, reportedAt: null, completionAcceptance: {},
  auction: { status: 'closed', bids: [], watchers: [], postedAt: new Date(now - 90 * HOUR).toISOString(), endsAt: new Date(now - 86 * HOUR).toISOString() }
};
const stdInvoice = {
  id: `INV-${stdJobId}`, woId: stdJobId, customer: NAME, address: '24 Paper Trail', amount: 19000,
  rateReturn: 400, profitShare: 600, procurement: 0, officeFee: 0,
  status: 'unpaid', needsReview: true, escrowRequired: true,
  issued: new Date(now - 60 * HOUR).toISOString(), createdBy: 'Test Sales 1'
};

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

const pdfTextOf = (raw) => {
  const out = [];
  const re = /\(((?:[^()\\]|\\.)*)\)\s*Tj/g;
  let m;
  while ((m = re.exec(String(raw)))) out.push(m[1].replace(/\\([()\\])/g, '$1'));
  return out.join('\n');
};
const pdfFromDataUrl = (url) => Buffer.from(String(url).replace(/^data:application\/pdf;base64,/, ''), 'base64').toString('utf8');

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title><p>seed</p>' }));

try {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  /* 0. An invoice issued before any money moves: a customer paying the
     standard price still sees the bill, their savings and the refund. */
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(({ key, job, invoice, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'customer';
    state.customerSession = email;
    state.staffSession = '';
    state.ownerEmail = 'owner@example.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [{ id: 'CUS-PDF', name: job.customer, email, phone: '403-555-0177', address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = []; state.roofing.quotes = []; state.roofing.documents = [];
    state.roofing.quoteRequests = []; state.roofing.emails = []; state.roofing.receipts = [];
    state.roofing.disputes = []; state.roofing.dailyProgress = [];
    state.roofing.safetySignoffs = job.safetySignoffs || [];
    state.invoices = [invoice];
    state.escrows = [];
    state.alerts = []; state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-customer', '1');
  }, { key: KEY, job: stdJob, invoice: stdInvoice, email: EMAIL });
  await page.goto(`${TARGET}#/customer-documents/${stdJobId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1000);
  const fundButtons = await page.locator('[data-action="cust-pay-open"]').count();
  if (!fundButtons) {
    console.log('page:', (await page.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 900));
    console.log('errors:', errors.join(' | '));
  }
  assert.ok(fundButtons > 0, 'The standard-price bill has no fund escrow button.');
  await page.locator('[data-action="cust-pay-open"]').first().click();
  await page.waitForTimeout(700);
  const payMoney = (text, label) => {
    const at = text.indexOf(label);
    if (at < 0) return NaN;
    const m = /\$([\d,]+\.\d{2})/.exec(text.slice(at, at + 170));
    return m ? Number(m[1].replace(/,/g, '')) : NaN;
  };
  const payState = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return (s.invoices || [])[0] || {};
  }, KEY);
  const paySavings = Math.round((((Number(payState.rateReturn) || 0) + (Number(payState.profitShare) || 0)) * 1.05) * 100) / 100;
  const payBill = Math.round((Number(payState.amount) || 0) * 1.05 * 100) / 100;
  const checkPaySheet = (text, where) => {
    assert.ok(text.includes('Bill when the work is finished'), `The pay sheet ${where} does not show the bill: ${text.slice(0, 900)}`);
    assert.ok(text.includes('Price you pay into escrow'), `The pay sheet ${where} does not show the price going into escrow.`);
    assert.ok(Math.abs(payMoney(text, 'Bill when the work is finished') - payBill) < 0.02, `The pay sheet ${where} bill is wrong: ${text.slice(0, 900)}`);
    const price = payMoney(text, 'Price you pay into escrow');
    if (paySavings > 5e-3) {
      assert.ok(text.includes('Your savings added on top'), `The pay sheet ${where} does not show the savings: ${text.slice(0, 900)}`);
      assert.ok(text.includes('Refunded to you at completion'), `The pay sheet ${where} does not show the refund.`);
      assert.ok(Math.abs(payMoney(text, 'Your savings added on top') - paySavings) < 0.02, `The pay sheet ${where} savings are wrong.`);
      assert.ok(Math.abs(price - (payBill + paySavings)) < 0.02, `The pay sheet ${where} does not add the savings on top: ${price} vs ${payBill} + ${paySavings}`);
      assert.ok(Math.abs(payMoney(text, 'Refunded to you at completion') - paySavings) < 0.02, `The pay sheet ${where} refund is not the savings.`);
    } else {
      assert.ok(Math.abs(price - payBill) < 0.02, `The pay sheet ${where} price is not the bill: ${price} vs ${payBill}`);
    }
  };
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  checkPaySheet((await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' '), 'on screen');
  console.log('ok · the pay sheet on screen shows the bill, the savings and the refund');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  checkPaySheet((await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' '), 'on a phone');
  const phoneVisible = await page.locator('#cust-pay-sheet-summary').isVisible();
  assert.ok(phoneVisible, 'The pay sheet summary is not visible on a phone.');
  console.log('ok · the pay sheet on a phone shows the bill, the savings and the refund');
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.locator('form[data-action="cust-pay-submit"] button[type="submit"]').click();
  await page.waitForTimeout(2500);
  const stdSaved = await readState(page);
  const stdState = { invoice: (stdSaved.invoices || [])[0] || {}, documents: (stdSaved.roofing || {}).documents || [], escrows: stdSaved.escrows || [] };
  assert.equal(stdState.escrows[0]?.status, 'holding', `The standard-price escrow was not funded: ${JSON.stringify(stdState.escrows)}`);
  const stdPdfs = stdState.documents.filter((d) => /pdf/i.test(String(d.mime || '')));
  const stdInvoicePdf = stdPdfs.find((d) => d.kind === 'invoice');
  const stdReceiptPdf = stdPdfs.find((d) => d.kind === 'receipt');
  assert.ok(stdInvoicePdf && stdInvoicePdf.dataUrl, `No invoice PDF was filed for the standard-price job: ${stdPdfs.map((d) => d.name).join(' | ')}`);
  assert.ok(stdReceiptPdf && stdReceiptPdf.dataUrl, `No receipt PDF was filed for the standard-price job: ${stdPdfs.map((d) => d.name).join(' | ')}`);
  const moneyIn = (text, label, after = 160) => {
    const at = text.indexOf(label);
    if (at < 0) return NaN;
    const m = /\$([\d,]+\.\d{2})/.exec(text.slice(at, at + after));
    return m ? Number(m[1].replace(/,/g, '')) : NaN;
  };
  const stdText = pdfTextOf(pdfFromDataUrl(stdInvoicePdf.dataUrl));
  const stdTotal = Math.round((Number(stdState.invoice.amount) || 0) * 1.05 * 100) / 100;
  const quote = moneyIn(stdText, 'Quote price paid in');
  const refund = moneyIn(stdText, 'Savings refunded to you at completion');
  const net = moneyIn(stdText, 'Net paid by you');
  assert.ok(Number.isFinite(quote) && Number.isFinite(refund) && Number.isFinite(net), `The invoice PDF is missing the escrow rows: ${stdText.slice(0, 900)}`);
  assert.ok(Math.abs(net - stdTotal) < 0.02, `The net paid is not the bill: ${net} vs ${stdTotal}`);
  assert.ok(Math.abs(quote - net - refund) < 0.02, `The quote price is not the bill plus the savings: ${quote} vs ${net} + ${refund}`);
  assert.ok(quote > net, `The savings are not added on top of the bill: ${quote} vs ${net}`);
  const stdReceiptText = pdfTextOf(pdfFromDataUrl(stdReceiptPdf.dataUrl));
  const receiptFunded = moneyIn(stdReceiptText, 'Paid in by you');
  assert.ok(Math.abs(receiptFunded - quote) < 0.02, `The receipt does not show the quote price the customer paid in: ${receiptFunded} vs ${quote}`);
  console.log('ok · the standard-price invoice and receipt PDFs add the savings on top of the bill');

  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ key, job, invoice, escrow, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = 'test.sales1@tigerstriped.ca';
    state.staffContractorId = null;
    state.ownerEmail = 'owner@example.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = [{ id: 'CUS-PDF', name: job.customer, email, phone: '403-555-0177', address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.roofing.quoteRequests = [];
    state.roofing.emails = [];
    state.roofing.safetySignoffs = job.safetySignoffs;
    state.roofing.dailyProgress = [];
    state.roofing.receipts = [];
    state.roofing.disputes = [];
    state.invoices = [invoice];
    state.escrows = [escrow];
    state.purchaseOrders = [];
    state.accounting = { ...(state.accounting || {}), supplierPayments: [] };
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-sales', '1');
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, job, invoice, escrow, email: EMAIL });
  await page.goto(`${TARGET}#/job/${jobId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1000);

  /* Tiger Striped accepts the finished work; the escrow releases and both the
     final invoice PDF and the receipt PDF are filed on the customer's file. */
  await page.locator('[data-action="escrow-office-accept-open"]').first().click();
  await page.waitForSelector('#eo-work', { timeout: 10_000 });
  await page.locator('#eo-work').check();
  await page.locator('#eo-defects').check();
  await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
  await page.waitForTimeout(2000);

  const savedFull = await readState(page);
  const saved = { documents: (savedFull.roofing || {}).documents || [], escrows: savedFull.escrows || [], invoices: savedFull.invoices || [] };
  assert.equal(saved.escrows[0]?.status, 'released', `The escrow did not release: ${JSON.stringify(saved.escrows)}`);
  assert.ok(Number(saved.escrows[0]?.refundedAmount) > 0, `No refund was recorded: ${JSON.stringify(saved.escrows)}`);

  const pdfs = saved.documents.filter((d) => /pdf/i.test(String(d.mime || '')));
  const invoicePdf = pdfs.find((d) => d.kind === 'invoice');
  const receiptPdf = pdfs.find((d) => d.kind === 'receipt');
  assert.ok(invoicePdf && invoicePdf.dataUrl, `No final invoice PDF was filed: ${pdfs.map((d) => d.name || d.id).join(' | ')}`);
  assert.ok(receiptPdf && receiptPdf.dataUrl, `No receipt PDF was filed: ${pdfs.map((d) => d.name || d.id).join(' | ')}`);

  const invoiceText = pdfTextOf(pdfFromDataUrl(invoicePdf.dataUrl));
  assert.ok(invoiceText.includes('Quote price paid in'), `The invoice PDF does not show the quote price paid in: ${invoiceText.slice(0, 700)}`);
  assert.ok(invoiceText.includes('Refunded to you for your savings'), `The invoice PDF does not show the refund: ${invoiceText.slice(0, 700)}`);
  assert.ok(invoiceText.includes('Net paid by you'), `The invoice PDF does not show the net paid: ${invoiceText.slice(0, 700)}`);
  console.log('ok · the finished invoice PDF shows the quote price paid in, the refund and the net paid');

  const receiptText = pdfTextOf(pdfFromDataUrl(receiptPdf.dataUrl));
  assert.ok(receiptText.includes('Paid in by you'), `The receipt PDF does not show the quote price paid in: ${receiptText.slice(0, 700)}`);
  assert.ok(receiptText.includes('Refunded to you for your savings'), `The receipt PDF does not show the refund: ${receiptText.slice(0, 700)}`);
  assert.ok(receiptText.includes('Net paid by you'), `The receipt PDF does not show the net paid: ${receiptText.slice(0, 700)}`);
  console.log('ok · the receipt PDF shows the quote price paid in, the refund and the net paid');

  /* 3. The customer's escrow statement, on screen and as its PDF: the bill,
     the savings added on top and the refund that comes back at completion. */
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(({ key, email }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'customer';
    s.customerSession = email;
    s.staffSession = '';
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('ts-tour-seen-customer', '1');
  }, { key: KEY, email: EMAIL });
  await page.goto(`${TARGET}#/customer-documents/${jobId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);
  const releasedFull = await readState(page);
  const releasedState = { invoice: (releasedFull.invoices || [])[0] || {}, escrow: (releasedFull.escrows || [])[0] || {} };
  const stBill = Math.round((Number(releasedState.invoice.amount) || 0) * 1.05 * 100) / 100;
  const stRefund = Number(releasedState.escrow.refundedAmount) || 0;
  const stQuote = Math.round((stBill + stRefund) * 100) / 100;
  const screenText = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(screenText.includes('Bill for the job'), `The escrow statement on screen does not show the bill: ${screenText.slice(0, 900)}`);
  assert.ok(screenText.includes('Your savings added on top'), 'The escrow statement on screen does not show the savings added on top.');
  assert.ok(screenText.includes('Refunded to you at completion'), 'The escrow statement on screen does not show the refund.');
  assert.ok(Math.abs(moneyIn(screenText, 'Bill for the job') - stBill) < 0.02, `The statement bill is wrong: ${screenText.slice(0, 900)}`);
  assert.ok(Math.abs(moneyIn(screenText, 'Refunded to you at completion') - stRefund) < 0.02, 'The statement refund is wrong.');
  assert.ok(Math.abs(moneyIn(screenText, 'Bill for the job') + moneyIn(screenText, 'Your savings added on top') - stQuote) < 0.02, 'The statement does not add the savings on top of the bill.');
  console.log('ok · the escrow statement on screen shows the bill, the savings and the refund');

  /* 3b. The documents page itself, at a glance, for the finished job. */
  const docsMoney = (await page.locator('#cust-docs-money').innerText()).replace(/\s+/g, ' ');
  assert.ok(docsMoney.includes('Bill for the job'), `The documents page does not show the bill: ${docsMoney}`);
  assert.ok(docsMoney.includes('Your savings added on top'), `The documents page does not show the savings added on top: ${docsMoney}`);
  assert.ok(docsMoney.includes('Refunded to you at completion'), 'The documents page does not show the refund.');
  assert.ok(Math.abs(moneyIn(docsMoney, 'Bill for the job') - stBill) < 0.02, `The documents page bill is wrong: ${docsMoney}`);
  assert.ok(Math.abs(moneyIn(docsMoney, 'Refunded to you at completion') - stRefund) < 0.02, 'The documents page refund is wrong.');
  console.log('ok · the documents page shows the bill, the savings and the refund');

  /* 3c. The invoice and the receipt the customer opens from the documents
     page carry the same three figures as the page: the bill, their savings
     and the refund that comes back at completion. */
  const openDoc = async (selector) => {
    const [popup] = await Promise.all([
      page.waitForEvent('popup', { timeout: 15_000 }),
      page.locator(selector).first().click()
    ]);
    await popup.waitForLoadState('domcontentloaded').catch(() => {});
    const text = (await popup.evaluate(() => (document.body ? document.body.innerText : ''))).replace(/\s+/g, ' ');
    await popup.close();
    return text;
  };
  const stSavings = Math.round(((Number(releasedState.invoice.rateReturn) || 0) + (Number(releasedState.invoice.profitShare) || 0)) * 100) / 100;
  const openInvoice = await openDoc('[data-action="cust-invoice-open"]');
  assert.ok(openInvoice.includes('TOTAL SAVED'), `The invoice the customer opens does not show the savings: ${openInvoice.slice(0, 900)}`);
  assert.ok(Math.abs(moneyIn(openInvoice, 'TOTAL SAVED') - stSavings) < 0.02, `The invoice the customer opens has the wrong savings: ${openInvoice.slice(0, 900)}`);
  assert.ok(Math.abs(moneyIn(openInvoice, 'Subtotal:') - Math.round((Number(releasedState.invoice.amount) || 0) * 100) / 100) < 0.02, `The invoice the customer opens has the wrong bill: ${openInvoice.slice(0, 900)}`);
  assert.ok(Math.abs(moneyIn(openInvoice, 'Refunded to you for your savings') - stRefund) < 0.02, `The invoice the customer opens does not show the refund: ${openInvoice.slice(0, 900)}`);
  const openReceipt = await openDoc('[data-action="cust-receipt-open"]');
  assert.ok(Math.abs(moneyIn(openReceipt, 'Invoice total:') - stBill) < 0.02, `The receipt the customer opens has the wrong bill: ${openReceipt.slice(0, 900)}`);
  assert.ok(Math.abs(moneyIn(openReceipt, 'TOTAL SAVED') - stSavings) < 0.02, `The receipt the customer opens has the wrong savings: ${openReceipt.slice(0, 900)}`);
  assert.ok(Math.abs(moneyIn(openReceipt, 'Refunded to you for your savings') - stRefund) < 0.02, `The receipt the customer opens does not show the refund: ${openReceipt.slice(0, 900)}`);
  console.log('ok · the invoice and receipt the customer opens show the bill, the savings and the refund');

  const downloadPromise = page.waitForEvent('download', { timeout: 20_000 });
  await page.locator('[data-action="cust-escrow-statement"]').first().click();
  const download = await downloadPromise;
  const filePath = await download.path();
  assert.ok(filePath, 'The escrow statement PDF was not written to a file.');
  const statementText = pdfTextOf(await fs.readFile(filePath, 'utf8'));
  assert.ok(statementText.includes('Bill for the job'), `The statement PDF does not show the bill: ${statementText.slice(0, 900)}`);
  assert.ok(statementText.includes('Your savings added on top'), 'The statement PDF does not show the savings added on top.');
  assert.ok(statementText.includes('Refunded to you at completion'), 'The statement PDF does not show the refund.');
  assert.ok(Math.abs(moneyIn(statementText, 'Bill for the job') - stBill) < 0.02, 'The statement PDF bill is wrong.');
  assert.ok(Math.abs(moneyIn(statementText, 'Refunded to you at completion') - stRefund) < 0.02, 'The statement PDF refund is wrong.');
  assert.ok(Math.abs(moneyIn(statementText, 'Price for this job into escrow') - stQuote) < 0.02, 'The statement PDF does not add the savings on top of the bill.');
  console.log('ok · the statement PDF shows the bill, the savings and the refund');

  assert.deepEqual(errors, [], `The page threw: ${errors.join(' | ')}`);
  console.log(`Invoice, receipt and statement PDF check passed on ${TARGET}`);
} finally {
  await browser.close();
}
