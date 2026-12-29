// A customer signs a quote and the acceptance gets its own record: a document
// in the file room, a card on the job and a line in the quote portal. Runs a
// real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'RooftopChatter2026';
const RUN = Date.now();
const now = Date.now();
const HOUR = 36e5;
const EMAIL = `acceptance.${RUN}@example.com`;
const NAME = 'Dana Acceptance';
const WO = `WO-QACC-${RUN}`;
const EST = `EST-QACC-${RUN}`;
const QUOTE = `Q-QACC-${RUN}`;
const PRICE = 24000;

const JOB = {
  id: WO,
  customer: NAME,
  customerEmail: EMAIL,
  address: '9 Signature Way',
  city: 'Calgary',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 100,
  areaSqft: 5000,
  roofType: 'gable',
  wastePct: 5,
  estimate: PRICE,
  status: 'open',
  quoteId: QUOTE,
  createdAt: new Date(now).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Quote acceptance test. No real work or money.',
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  permits: [],
  safetySignoffs: [],
  auction: {
    status: 'open',
    manualPricing: true,
    pricingUnit: 'bundle',
    postedAt: new Date(now - 2 * HOUR).toISOString(),
    endsAt: new Date(now + 6 * HOUR).toISOString(),
    listedPerBundle: 100,
    reservePerBundle: 80,
    bids: [],
    winnerId: null,
    watchers: [],
  },
};

const ESTIMATE = {
  id: EST,
  woId: WO,
  quoteId: QUOTE,
  customer: NAME,
  customerEmail: EMAIL,
  address: '9 Signature Way',
  city: 'Calgary',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  estimate: PRICE,
  units: 100,
  unitsLabel: 'bundles',
  at: new Date(now - 2 * HOUR).toISOString(),
  sentAt: new Date(now - 2 * HOUR).toISOString(),
};

const QUOTE_ROW = {
  id: QUOTE,
  estimateId: EST,
  customer: NAME,
  customerEmail: EMAIL,
  address: '9 Signature Way',
  city: 'Calgary',
  trade: 'roofing',
  tradeLabel: 'Roofing',
  estimate: PRICE,
  areaSqft: 5000,
  units: 100,
  unitsLabel: 'bundles',
  product: 'Asphalt shingles',
  sentAt: new Date(now - 2 * HOUR).toISOString(),
  status: 'sent',
};

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}

async function freshCustomer(page) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#cu-name', { timeout: 15_000 });
}

async function seed(page) {
  await page.evaluate(({ key, job, estimate, quote }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job, ...(state.roofing.workOrders || []).filter((w) => w && w.id !== job.id)];
    state.roofing.estimates = [estimate, ...(state.roofing.estimates || []).filter((e) => e && e.id !== estimate.id)];
    state.roofing.quotes = [quote, ...(state.roofing.quotes || []).filter((q) => q && q.id !== quote.id)];
    state.roofing.documents = (state.roofing.documents || []).filter((d) => d && d.woId !== job.id);
    state.customers = [{
      id: `CUS-QACC-${job.id}`,
      name: job.customer,
      email: job.customerEmail,
      address: job.address,
      city: job.city,
      testAccount: true,
    }, ...(state.customers || []).filter((c) => c && String(c.email || '').toLowerCase() !== String(job.customerEmail).toLowerCase())];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, job: JOB, estimate: ESTIMATE, quote: QUOTE_ROW });
}

async function acceptanceState(page) {
  return page.evaluate(({ key, woId, quoteId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const e = (state.roofing?.estimates || []).find((x) => x && x.woId === woId);
    const q = (state.roofing?.quotes || []).find((x) => x && x.id === quoteId);
    const doc = (state.roofing?.documents || []).find((d) => d && d.woId === woId && d.kind === 'acceptance');
    return {
      signedAt: e?.signedAt || '',
      signedBy: e?.signedBy || '',
      quoteStatus: q?.status || '',
      acceptedAt: q?.acceptedAt || '',
      doc: doc ? {
        id: doc.id,
        kind: doc.kind,
        by: doc.by,
        acceptedBy: doc.acceptedBy,
        quoteNo: doc.quoteNo,
        price: Number(doc.price) || 0,
        total: Number(doc.total) || 0,
        at: doc.at || '',
      } : null,
    };
  }, { key: KEY, woId: WO, quoteId: QUOTE });
}

async function openOffice(page) {
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.alerts = [];
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 950 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  /* A local-first app: keep the seeded company on this device instead of pulling
     an empty workspace back over it. */
  await page.route('**/api/**', (route) => route.abort());

  await freshCustomer(page);
  await page.fill('#cu-name', NAME);
  await page.fill('#cu-email', EMAIL);
  await page.fill('#cu-password', PASSWORD);
  await page.locator('form[data-action="cust-signup"] button[type="submit"]').click();
  await page.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.customerSession || '').toLowerCase() === email;
  }, { key: KEY, email: EMAIL }, { timeout: 15_000 });
  await page.waitForTimeout(600);
  console.log('a new homeowner lands in their own portal');

  await seed(page);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer-estimates`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  /* The quote portal draws a health deck for the phone and a card for the
     desktop; accept from the card that is on screen. */
  const acceptButton = page.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${EST}"]`).first();
  await acceptButton.waitFor({ timeout: 15_000 });
  const quotePage = (await page.evaluate(() => document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || ''));
  assert.ok(quotePage.includes(QUOTE), `The quote portal does not show the quote number: ${quotePage.slice(0, 160)}`);
  console.log('the quote portal shows the quote waiting on the customer');

  await acceptButton.click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const quotePageText = (await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' ');
  assert.ok(quotePageText.includes('Bill when the work is finished'), `The quote page does not show the bill: ${quotePageText.slice(0, 900)}`);
  assert.ok(quotePageText.includes('Price you pay into escrow'), 'The quote page does not show the price paid into escrow.');
  const moneyAfter = (label) => {
    const at = quotePageText.indexOf(label);
    if (at < 0) return NaN;
    const m = /\$([\d,]+\.\d{2})/.exec(quotePageText.slice(at, at + 170));
    return m ? Number(m[1].replace(/,/g, '')) : NaN;
  };
  const quoteBill = moneyAfter('Bill when the work is finished');
  const quotePrice = moneyAfter('Price you pay into escrow');
  assert.ok(Number.isFinite(quoteBill) && Number.isFinite(quotePrice), `The quote page bill or price is missing: ${quotePageText.slice(0, 900)}`);
  if (quotePageText.includes('Your savings added on top')) {
    const quoteBack = moneyAfter('Your savings added on top');
    const quoteRefund = moneyAfter('Refunded to you at completion');
    assert.ok(Math.abs(quoteBill + quoteBack - quotePrice) < 0.02, `The quote page does not add the savings on top: ${quoteBill} + ${quoteBack} vs ${quotePrice}`);
    assert.ok(Math.abs(quoteRefund - quoteBack) < 0.02, `The quote page refund is not the savings: ${quoteRefund} vs ${quoteBack}`);
    console.log('the quote page adds the savings on top of the bill and names the refund');
  } else {
    assert.ok(Math.abs(quotePrice - quoteBill) < 0.02, `The quote page price is not the bill: ${quotePrice} vs ${quoteBill}`);
    console.log('the quote page shows the bill and the price with no savings to add');
  }
  await page.locator('#cst-est-agree').check();
  await page.locator('#cst-est-name').fill(NAME);
  await page.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
  await page.waitForTimeout(900);

  const accepted = await acceptanceState(page);
  assert.ok(accepted.signedAt, 'The quote was not signed.');
  assert.equal(accepted.signedBy, NAME, `The quote was signed by ${accepted.signedBy}.`);
  assert.equal(accepted.quoteStatus, 'accepted', `The quote is ${accepted.quoteStatus}, not accepted.`);
  assert.ok(accepted.doc, 'Signing the quote did not file an acceptance record.');
  assert.equal(accepted.doc.kind, 'acceptance', `The acceptance was filed as a ${accepted.doc.kind}.`);
  assert.equal(accepted.doc.id, `ACCEPT-${QUOTE}`, `The acceptance record is ${accepted.doc.id}.`);
  assert.equal(accepted.doc.by, NAME, `The acceptance record names ${accepted.doc.by}.`);
  assert.equal(accepted.doc.quoteNo, QUOTE, 'The acceptance record does not keep the quote number.');
  assert.equal(accepted.doc.price, PRICE, `The acceptance record keeps ${accepted.doc.price}, not the signed price.`);
  assert.equal(accepted.doc.total, Math.round(PRICE * 1.05 * 100) / 100, `The acceptance record total is ${accepted.doc.total}.`);
  assert.ok(accepted.doc.at, 'The acceptance record is not dated.');
  console.log('the signature files an acceptance record with the name and the locked price');

  await openOffice(page);
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#quote-acceptance', { timeout: 15_000 });
  const card = (await page.locator('#quote-acceptance').innerText()).replace(/\s+/g, ' ');
  assert.ok(/quote acceptance/i.test(card), `The job page does not show the acceptance card: ${card.slice(0, 140)}`);
  assert.ok(card.includes(NAME), `The job page card does not name who accepted: ${card.slice(0, 160)}`);
  assert.ok(/24,000/.test(card), `The job page card does not show the signed price: ${card.slice(0, 160)}`);
  assert.ok(card.includes(QUOTE), 'The job page card does not show the quote number.');
  console.log('the job page shows who accepted, when and the locked price');

  await page.goto(`${TARGET}#/quote-portal`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app .card', { timeout: 15_000 });
  const portal = (await page.evaluate(() => document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || ''));
  assert.ok(portal.includes(`Accepted by ${NAME}`), `The quote portal does not show who accepted: ${portal.slice(0, 200)}`);
  assert.ok(/Acceptance record/i.test(portal), 'The quote portal does not link the acceptance record.');
  console.log('the quote portal marks the accepted quote and links its record');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  const reloaded = await acceptanceState(page);
  assert.ok(reloaded.doc, 'The acceptance record was lost on reload.');
  assert.equal(reloaded.doc.id, `ACCEPT-${QUOTE}`, 'The acceptance record changed on reload.');
  console.log('the acceptance record stays on file after a reload');

  console.log(`Quote acceptance check passed on ${TARGET}`);
} finally {
  await browser.close();
}
