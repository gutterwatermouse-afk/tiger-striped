// Every customer page, the customer paying an invoice into escrow, and the
// acceptance card on a finished job. Runs a real browser against the local or
// deployed app. A copy of the previous review's bug is fixed here: the
// acceptance card must appear on the welcome page and on the documents page,
// and accepting the work must not release the completion money until Tiger
// Striped accepts too.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const SEED = `${TARGET}seed.html`;
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const NAME = 'Cora Walker';
const EMAIL = `cora.walker.${RUN}@example.com`;
const now = Date.now();
const HOUR = 36e5;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());

let seq = 0;
const jobId = (tag) => `WO-WALK-${tag}-${RUN}-${seq += 1}`;

const tradeContract = { signedAt: new Date(now - 45 * HOUR).toISOString(), signedBy: 'Test Contractor 1' };
const safety = (id) => ({
  id: `SAFE-${id}`, woId: id, date: today, at: new Date().toISOString(), by: 'Test Contractor 1',
  signatures: [{ name: 'Test Contractor 1', role: 'Foreman' }],
  docs: ['Fall Protection Plan', 'Site Safety Plan', 'Weather Safety Plan']
});

function jobWith(id, over = {}) {
  const base = {
    id, customer: NAME, customerEmail: EMAIL, address: '18 Willow Walk', city: 'Calgary', postal: 'T2P 8W8',
    trade: 'roofing', product: 'BP · Mystique 42 · Class 3', colour: 'Charcoal', bundles: 80, areaSqft: 4000,
    roofType: 'gable', pitch: 6, wastePct: 5, estimate: 20000, status: 'awarded',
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
  return Object.assign(base, over);
}

const invoice = (id, status = 'unpaid', amount = 20000) => ({
  id: `INV-${id}`, woId: id, customer: NAME, address: '18 Willow Walk', amount,
  status, escrowRequired: true, issued: new Date(now - 60 * HOUR).toISOString(), createdBy: 'Test Sales 1'
});
const escrow = (id, funded, materialReleased = 0, status = 'held') => ({
  id: `ESC-${id}`, invoiceId: `INV-${id}`, woId: id, amount: 21000, funded, materialReleased, status,
  fundedAt: new Date(now - 55 * HOUR).toISOString()
});
const completedJob = (id, over = {}) => jobWith(id, Object.assign({
  status: 'completed', contractorContract: tradeContract, safetySignoffs: [safety(id)],
  reportedAt: new Date(now - 5 * HOUR).toISOString(), installed: { 'SH-M42': 80 },
  contractorPaidAt: new Date(now - 30 * 60e3).toISOString()
}, over));

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
page.on('console', (msg) => {
  /* The browser reports skipped view transitions as an error-level note; that
     is its own scheduling message, not a page failure. */
  if (msg.type() === 'error' && !/Failed to load resource|ViewTransition/.test(msg.text())) errors.push(msg.text());
});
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

async function seed(jobs, { invoices = [], escrows = [] } = {}) {
  await page.goto(SEED, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ key, jobs, invoices, escrows, name, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'customer';
    state.customerSession = email;
    state.staffSession = '';
    state.staffContractorId = null;
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
    state.profile = { ...(state.profile || {}), email, name };
    state.customers = [{ id: 'CUS-WALK', name, email, phone: '403-555-0188', address: '18 Willow Walk', city: 'Calgary', postal: 'T2P 8W8', since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = jobs;
    state.roofing.estimates = [];
    state.roofing.quotes = [];
    state.roofing.documents = [];
    state.roofing.quoteRequests = [];
    state.roofing.emails = [];
    state.roofing.safetySignoffs = jobs.flatMap((w) => w.safetySignoffs || []);
    state.roofing.dailyProgress = [];
    state.roofing.receipts = [];
    state.roofing.disputes = [];
    state.invoices = invoices;
    state.escrows = escrows;
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('ts-tour-seen-customer', '1');
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, jobs, invoices, escrows, name: NAME, email: EMAIL });
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(900);
}

async function go(route) {
  await page.goto(`${TARGET}#${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(700);
  /* The sidebar is long; read the page body itself. */
  return page.evaluate(() => (document.getElementById('view') || document.getElementById('app'))?.innerText.replace(/\s+/g, ' ') || '');
}

try {
  /* ---------- 1. the acceptance card on a finished job ---------- */
  const doneId = jobId('DONE');
  const done = completedJob(doneId);
  const doneInvoice = { ...invoice(doneId, 'escrow'), amountPaid: 21000 };
  const doneEscrow = { ...escrow(doneId, 21000, 8000), amount: 21000 };
  await seed([done], { invoices: [doneInvoice], escrows: [doneEscrow] });

  const home = await go('/customer');
  assert.ok(home.toLowerCase().includes('welcome'), 'The customer home did not open.');
  assert.equal(await page.locator('#customer-completion-accept').count(), 1, `The acceptance card is missing from the customer home: ${home.slice(0, 300)}`);
  assert.ok((await page.locator('#customer-completion-accept').innerText()).toLowerCase().includes('accept'), 'The customer home card does not ask for an acceptance.');
  console.log('ok · the acceptance card is on the customer home');

  /* A second, still-bidding job must not hide the finished job's card. */
  const busyId = jobId('BUSY');
  const busy = jobWith(busyId, { status: 'open', contract: null, quoteAcceptedAt: null, auction: { ...jobWith(busyId).auction, status: 'open', winnerId: null, endsAt: new Date(now + 6 * HOUR).toISOString() } });
  await seed([busy, done], { invoices: [doneInvoice], escrows: [doneEscrow] });
  await go('/customer');
  assert.equal(await page.locator('#customer-completion-accept').count(), 1, 'A second live job hid the finished job acceptance card.');
  assert.ok((await page.locator('#customer-completion-accept').innerText()).toLowerCase().includes(doneId.toLowerCase()), 'The acceptance card does not say which job it belongs to.');
  console.log('ok · a second live job does not hide the acceptance card');
  await seed([done], { invoices: [doneInvoice], escrows: [doneEscrow] });
  await go('/customer');

  const docs = await go(`/customer-documents/${doneId}`);
  assert.ok(docs.toLowerCase().includes('your finished job is waiting for your acceptance') || docs.toLowerCase().includes('completed work accepted'), `The acceptance card is missing from the job documents page: ${docs.slice(0, 400)}`);
  console.log('ok · the acceptance card is on the job documents page');

  await page.locator('[data-action="cust-completion-open"]').first().click();
  await page.waitForSelector('#cca-inspect', { timeout: 10_000 });
  await page.locator('#cca-inspect').check();
  await page.locator('#cca-standard').check();
  await page.locator('#cca-warranty').check();
  await page.locator('form[data-action="cust-completion-submit"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  let full = await readState(page);
  let saved = { job: (full.roofing?.workOrders || [])[0], escrows: full.escrows || [] };
  assert.ok(saved.job.completionAcceptance?.customerAt, 'The customer acceptance was not saved.');
  assert.equal(saved.escrows[0].status, 'held', 'The customer acceptance released the completion money before Tiger Striped accepted.');
  console.log('ok · accepting records your acceptance and holds the money for Tiger Striped');

  /* ---------- 2. the card after Tiger Striped accepted ---------- */
  const done2Id = jobId('DONE2');
  const done2 = completedJob(done2Id, { completionAcceptance: { officeAt: new Date(now - 1 * HOUR).toISOString(), officeBy: 'Owner Account' } });
  await seed([done2], { invoices: [{ ...invoice(done2Id, 'escrow') }], escrows: [escrow(done2Id, 22575, 8000)] });
  await go(`/customer-documents/${done2Id}`);
  assert.ok((await page.locator('[data-action="cust-completion-open"]').count()), 'The acceptance button is missing when Tiger Striped has accepted.');
  await page.locator('[data-action="cust-completion-open"]').first().click();
  await page.waitForSelector('#cca-inspect', { timeout: 10_000 });
  for (const box of ['#cca-inspect', '#cca-standard', '#cca-warranty']) await page.locator(box).check();
  await page.locator('form[data-action="cust-completion-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1000);
  full = await readState(page);
  saved = { job: (full.roofing?.workOrders || [])[0], escrows: full.escrows || [], receipts: full.roofing?.receipts || [] };
  assert.equal(saved.escrows[0].status, 'released', `Both acceptances did not release the completion money: ${JSON.stringify(saved.escrows)}`);
  assert.ok(Number(saved.escrows[0].releasedAmount) > 0, 'The released completion money is zero.');
  assert.equal(Number(saved.escrows[0].refundedAmount), 1575, `The savings above the finished bill were not refunded: ${JSON.stringify(saved.escrows)}`);
  assert.ok(Number(saved.escrows[0].releasedAmount) <= 22575 - 8000 - 1575 + 0.01, 'The completion release paid the refund to the crew.');
  console.log('ok · the savings above the finished bill are refunded at completion');

  /* ---------- 2b. the home savings card shows the bill, the savings and the refund ---------- */
  const saveId = jobId('SAVE');
  const saveInvoice = { ...invoice(saveId, 'paid', 20000), amountPaid: 21000, rateReturn: 400, profitShare: 600 };
  await seed([completedJob(saveId)], { invoices: [saveInvoice] });
  const saveHome = await go('/customer');
  const dollars = (text, label) => {
    const at = text.indexOf(label);
    if (at < 0) return NaN;
    const m = /\$([\d,]+\.\d{2})/.exec(text.slice(at, at + 140));
    return m ? Number(m[1].replace(/,/g, '')) : NaN;
  };
  assert.ok(saveHome.includes('Bill for your finished jobs'), `The home savings card does not show the bill: ${saveHome.slice(0, 900)}`);
  assert.ok(saveHome.includes('Refunded to you at completion'), `The home savings card does not show the refund: ${saveHome.slice(0, 900)}`);
  assert.ok(Math.abs(dollars(saveHome, 'Saved on your Tiger Striped jobs') - 1000) < 0.02, `The home savings card savings are wrong: ${saveHome.slice(0, 900)}`);
  assert.ok(Math.abs(dollars(saveHome, 'Bill for your finished jobs') - 21000) < 0.02, `The home savings card bill is wrong: ${saveHome.slice(0, 900)}`);
  assert.ok(Math.abs(dollars(saveHome, 'Refunded to you at completion') - 1050) < 0.02, 'The home savings card refund is not the savings plus GST.');
  console.log('ok · the home savings card shows the bill, the savings and the refund');

  /* 2c. The same card on a phone: the figures stay whole and nothing spills. */
  await page.setViewportSize({ width: 390, height: 844 });
  await go('/customer');
  const phoneCard = page.locator('#customer-savings');
  assert.equal(await phoneCard.isVisible(), true, 'The home savings card is missing on a phone.');
  const phoneCardText = (await phoneCard.innerText()).replace(/\s+/g, ' ');
  assert.ok(phoneCardText.includes('Bill for your finished jobs'), `The phone savings card does not show the bill: ${phoneCardText.slice(0, 900)}`);
  assert.ok(phoneCardText.includes('Refunded to you at completion'), 'The phone savings card does not show the refund.');
  assert.ok(Math.abs(dollars(phoneCardText, 'Bill for your finished jobs') - 21000) < 0.02, `The phone savings card bill is wrong: ${phoneCardText.slice(0, 900)}`);
  assert.ok(Math.abs(dollars(phoneCardText, 'Refunded to you at completion') - 1050) < 0.02, 'The phone savings card refund is not the savings plus GST.');
  const phoneLayout = await page.evaluate(() => {
    const card = document.querySelector('#customer-savings');
    const at = (el) => el.getBoundingClientRect();
    const lines = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      /* A bold-only cell reports two identical rects for one line, so count
         the distinct line positions instead of the rects. */
      const tops = [...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top));
      return new Set(tops).size;
    };
    const edge = at(card);
    const badge = card.querySelector('.badge');
    return {
      rowsSpilling: [...card.querySelectorAll('.receipt .kv')].filter((r) => at(r).right > edge.right + 1 || at(r).left < edge.left - 1).length,
      broken: [...card.querySelectorAll('.receipt .kv .v')].filter((v) => lines(v) > 1).map((v) => v.textContent.trim()),
      badgeSpilling: badge ? at(badge).right > edge.right + 1 : false
    };
  });
  assert.equal(phoneLayout.rowsSpilling, 0, 'The phone savings card rows run past the edge of the card.');
  assert.deepEqual(phoneLayout.broken, [], `The phone savings card breaks the money over two lines: ${phoneLayout.broken.join(' | ')}`);
  assert.equal(phoneLayout.badgeSpilling, false, 'The phone savings card badge runs past the edge of the card.');
  console.log('ok · the home savings card on a phone shows the bill, the savings and the refund, each money figure on one line');
  await page.setViewportSize({ width: 1280, height: 1000 });

  /* ---------- 3. a customer pays the invoice into escrow ---------- */
  const payId = jobId('PAY');
  const payJob = jobWith(payId, { auction: { ...jobWith(payId).auction, customerSaving: 1500, priceBefore: 21500 } });
  await seed([payJob], { invoices: [invoice(payId)] });
  const payHome = await go('/customer');
  assert.ok(payHome.includes('Fund escrow'), `The customer home has no Fund escrow button: ${payHome.slice(payHome.indexOf('Your projects'), payHome.indexOf('Your projects') + 400)}`);
  await page.locator('[data-action="cust-pay-open"]').first().click();
  await page.waitForSelector('form[data-action="cust-pay-submit"]', { timeout: 10_000 });
  const modal = (await page.locator('#modal-root').innerText()).replace(/\s+/g, ' ');
  assert.ok(modal.toLowerCase().includes('quote price into escrow'), `The payment modal does not say the quote price goes into escrow: ${modal.slice(0, 700)}`);
  assert.ok(modal.toLowerCase().includes('come back to you'), `The payment sheet does not say the savings are refunded after the job: ${modal.slice(0, 700)}`);
  assert.ok(modal.toLowerCase().includes('what you saved'), `The payment sheet does not show the money saved: ${modal.slice(0, 700)}`);
  assert.ok(modal.toLowerCase().includes('auction saving') && modal.toLowerCase().includes('total saved'), 'The payment sheet does not list the saving and its total.');
  console.log('ok · the escrow payment sheet shows what the customer saved');
  await page.locator('form[data-action="cust-pay-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1200);
  const paidFull = await readState(page);
  const paid = { invoices: paidFull.invoices || [], escrows: paidFull.escrows || [] };
  assert.equal(paid.invoices[0].status, 'escrow', `The invoice is not paid into escrow: ${JSON.stringify(paid.invoices)}`);
  assert.equal(Number(paid.escrows[0].funded), 22575, `The escrow was not funded at the quote price: ${JSON.stringify(paid.escrows)}`);
  const after = await go('/customer-documents');
  assert.ok(/In escrow/i.test(after), 'The documents page does not show the invoice in escrow after paying.');
  console.log('ok · the customer pays the full invoice into escrow');

  /* ---------- 4. every customer page opens without an error ---------- */
  const pages = [
    ['/customer', 'welcome'],
    ['/customer-inside', 'job runs'],
    ['/customer-stats', 'stats'],
    ['/customer-help', 'ask'],
    ['/customer-contracts', 'contract'],
    ['/customer-estimates', 'quote'],
    ['/customer-progress', 'progress'],
    ['/customer-progress/' + payId, 'progress'],
    ['/customer-documents', 'documents'],
    ['/customer-disputes', 'dispute'],
    ['/customer-auctions', 'auction'],
    ['/customer-sales', 'tiger striped'],
  ];
  for (const [route, marker] of pages) {
    const text = await go(route);
    assert.ok(!/Restricted access|Not your page|not allowed/i.test(text), `${route} is locked: ${text.slice(0, 180)}`);
    assert.ok(text.toLowerCase().includes(marker.toLowerCase()), `${route} is missing "${marker}": ${text.slice(0, 180)}`);
    assert.ok(text.length > 60, `${route} is blank.`);
  }
  console.log(`ok · ${pages.length} customer pages open without an error`);

  const realErrors = errors.filter((m) => !/ViewTransition/.test(m));
  assert.deepEqual(realErrors, [], `The customer pages threw: ${realErrors.join(' | ')}`);
  console.log(`Customer walk and payment check passed on ${TARGET}`);
} finally {
  await browser.close();
}
