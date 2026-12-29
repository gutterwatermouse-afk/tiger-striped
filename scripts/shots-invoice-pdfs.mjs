// Save the app's invoice, receipt and escrow statement PDFs and render each page
// to a PNG so the PDFs can be shown in the chat. Also captures the customer's
// documents page on a phone with the finished job's invoice and receipt.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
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
const stdJobId = `WO-PDF-STD-${RUN}`;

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

const pdfFromDataUrl = (url) => Buffer.from(String(url).replace(/^data:application\/pdf;base64,/, ''), 'base64');
const savePdf = (name, dataUrl) => {
  const buf = pdfFromDataUrl(dataUrl);
  assert.ok(buf.length > 1000 && buf.slice(0, 4).toString() === '%PDF', `${name} is not a PDF.`);
  fs.writeFileSync(`files/${name}`, buf);
  console.log('saved', `files/${name}`, buf.length, 'bytes');
};
const renderPdf = (pdfName, prefix) => {
  const py = `
import fitz, sys
doc = fitz.open(sys.argv[1])
print(len(doc))
for i, page in enumerate(doc):
    if i >= 4: break
    pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
    pix.save(f"{sys.argv[2]}-page-{i + 1}.png")
`;
  const pages = execFileSync('python3', ['-c', py, `files/${pdfName}`, `files/${prefix}`], { encoding: 'utf8' }).trim();
  console.log('rendered', pdfName, 'pages', pages);
  return Number(pages);
};

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
await page.route('**/api/**', (r) => r.abort());
await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title><p>seed</p>' }));
const waitShell = async () => {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  if (!(await page.locator('#app .shell').count())) {
    console.log('AUTH_SHELL', (await page.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 400));
  }
  await page.waitForTimeout(900);
};
try {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

  /* Standard-price bill: customer funds escrow and the app files the invoice and receipt PDFs. */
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
  await waitShell();
  await page.locator('[data-action="cust-pay-open"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.locator('form[data-action="cust-pay-submit"] button[type="submit"]').click();
  await page.waitForTimeout(2500);
  const stdState = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return { documents: (s.roofing || {}).documents || [] };
  }, KEY);
  const stdPdfs = stdState.documents.filter((d) => /pdf/i.test(String(d.mime || '')));
  const stdInvoicePdf = stdPdfs.find((d) => d.kind === 'invoice');
  const stdReceiptPdf = stdPdfs.find((d) => d.kind === 'receipt');
  assert.ok(stdInvoicePdf && stdInvoicePdf.dataUrl, 'No standard invoice PDF was filed.');
  assert.ok(stdReceiptPdf && stdReceiptPdf.dataUrl, 'No standard receipt PDF was filed.');
  savePdf('invoice-sample.pdf', stdInvoicePdf.dataUrl);
  savePdf('receipt-sample.pdf', stdReceiptPdf.dataUrl);

  /* Finished job: office accepts the work, escrow releases, and the final invoice and receipt PDFs are filed. */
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
      req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve;
    });
  }, { key: KEY, job, invoice, escrow, email: EMAIL });
  await page.goto(`${TARGET}#/job/${jobId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitShell();
  await page.locator('[data-action="escrow-office-accept-open"]').first().click();
  await page.waitForSelector('#eo-work', { timeout: 10_000 });
  await page.locator('#eo-work').check();
  await page.locator('#eo-defects').check();
  await page.locator('form[data-action="escrow-office-accept"] button[type="submit"]').click();
  await page.waitForTimeout(2000);
  const saved = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return { documents: (state.roofing || {}).documents || [], escrows: state.escrows || [], state };
  }, KEY);
  assert.equal(saved.escrows[0]?.status, 'released', 'The escrow did not release.');
  const pdfs = saved.documents.filter((d) => /pdf/i.test(String(d.mime || '')));
  const finalInvoice = pdfs.find((d) => d.kind === 'invoice');
  const finalReceipt = pdfs.find((d) => d.kind === 'receipt');
  assert.ok(finalInvoice && finalInvoice.dataUrl, 'No final invoice PDF was filed.');
  assert.ok(finalReceipt && finalReceipt.dataUrl, 'No final receipt PDF was filed.');
  savePdf('invoice-final-sample.pdf', finalInvoice.dataUrl);
  savePdf('receipt-final-sample.pdf', finalReceipt.dataUrl);

  /* Customer's documents page on a phone, with the finished job's invoice and receipt. */
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(({ key, email, base, job, invoice, escrow }) => {
    const s = JSON.parse(JSON.stringify(base || {}));
    s.role = 'customer';
    s.customerSession = email;
    s.staffSession = '';
    s.staffContractorId = null;
    s.customers = [{ id: 'CUS-PDF', name: job.customer, email, phone: '403-555-0177', address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    s.roofing = s.roofing || {};
    s.roofing.workOrders = [job];
    s.invoices = [invoice];
    s.escrows = [escrow];
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('ts-tour-seen-customer', '1');
  }, { key: KEY, email: EMAIL, base: saved.state, job, invoice, escrow });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${TARGET}#/customer-documents/${jobId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitShell();
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    document.querySelectorAll('#toasts .toast').forEach((t) => t.remove());
    document.querySelectorAll('#tour-invite,#install-banner,#voice-drive-button').forEach((el) => { el.style.display = 'none'; });
  });
  await page.screenshot({ path: 'files/phone-portal-customer-documents.png', fullPage: true });
  console.log('shot files/phone-portal-customer-documents.png');

  /* Escrow statement PDF download. */
  const downloadPromise = page.waitForEvent('download', { timeout: 20_000 });
  await page.locator('[data-action="cust-escrow-statement"]').first().click();
  const download = await downloadPromise;
  const filePath = await download.path();
  assert.ok(filePath, 'The escrow statement PDF was not written to a file.');
  fs.copyFileSync(filePath, 'files/escrow-statement-sample.pdf');
  console.log('saved files/escrow-statement-sample.pdf');

  for (const [pdf, prefix] of [
    ['invoice-sample.pdf', 'invoice-pdf'],
    ['receipt-sample.pdf', 'receipt-pdf'],
    ['invoice-final-sample.pdf', 'invoice-final-pdf'],
    ['receipt-final-sample.pdf', 'receipt-final-pdf'],
    ['escrow-statement-sample.pdf', 'escrow-statement-pdf'],
  ]) {
    assert.ok(renderPdf(pdf, prefix) >= 1, `${pdf} has no pages.`);
  }
  assert.deepEqual(errors, [], `The page threw: ${errors.join(' | ')}`);
  console.log('INVOICE_PDF_SHOTS_OK');
} finally {
  await browser.close();
}
