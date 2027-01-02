// The office moves a customer's property on the customer file. Every job at the
// old address moves with it, the signed acceptance record follows the property,
// the sales team is told, and the document list shows the record as moved.
// Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const now = Date.now();
const EMAIL = `office.move.${RUN}@example.com`;
const NAME = 'Mia Mover';
const OLD = '51 Old Ranch Rd';
const OLD_CITY = 'Calgary';
const NEW = '318 New Ranch Way';
const NEW_CITY = 'Airdrie';
const WO = `WO-MOVE-${RUN}`;
const QUOTE = `Q-MOVE-${RUN}`;
const DOC_ID = `ACCEPT-${QUOTE}`;
const CREW = 'C-04';
const OFFICE = 'Office Account';
const CREW_ALERT = 'Job address changed';
const OFFICE_ALERT = 'Office changed a customer address';
const RECORD_ALERT = 'Acceptance record moved';

const ACCEPT_BODY = [
  'TIGER STRIPED',
  'Tiger Striped \u00b7 Alberta',
  '========================================',
  `QUOTE ACCEPTANCE \u2014 ${QUOTE}`,
  `Accepted: ${new Date(now - 55 * 36e5).toISOString()}`,
  '',
  `Customer:    ${NAME}`,
  `Accepted by: ${NAME}`,
  `Email:       ${EMAIL}`,
  `Job:         ${OLD}, ${OLD_CITY}, AB`,
  `Quote:       ${QUOTE} \u00b7 work order ${WO}`,
  'Price accepted: $20,000.00',
  '',
  'Acceptance recorded by Tiger Striped. This is not a tax receipt.',
].join('\n');

const ACCEPTANCE = {
  id: DOC_ID,
  kind: 'acceptance',
  name: `${QUOTE} \u2014 quote acceptance`,
  fileName: `${QUOTE}-quote-acceptance.txt`,
  mime: 'text/plain',
  dataUrl: `data:text/plain;base64,${Buffer.from(ACCEPT_BODY, 'utf8').toString('base64')}`,
  bytes: ACCEPT_BODY.length,
  size: '1 KB',
  typeLabel: 'Quote acceptance',
  woId: WO,
  job: `${OLD}, ${OLD_CITY}`,
  customer: NAME,
  by: NAME,
  at: new Date(now - 55 * 36e5).toISOString(),
  status: 'Accepted',
  quoteNo: QUOTE,
  acceptedBy: NAME,
  acceptedEmail: EMAIL,
  price: 20000,
  total: 21000,
  note: 'filed on the signature',
};

const JOB = {
  id: WO,
  customer: NAME,
  customerEmail: EMAIL,
  address: OLD,
  city: OLD_CITY,
  postal: 'T2P 2M5',
  mapPin: { lat: 51.05, lon: -114.07, precision: 'manual' },
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 100,
  areaSqft: 5000,
  estimate: 20000,
  status: 'open',
  quoteId: QUOTE,
  createdAt: new Date(now - 40 * 36e5).toISOString(),
  createdBy: 'Test Sales 1',
  notes: 'Office move test. No real work or money.',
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
    postedAt: new Date(now - 60 * 36e5).toISOString(),
    endsAt: new Date(now + 4 * 36e5).toISOString(),
    listedPerBundle: 100,
    reservePerBundle: 80,
    bids: [],
    winnerId: CREW,
    watchers: [],
  },
};

async function waitForApp(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app .shell, #app .auth-shell')), null, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(600);
}

async function office(page) {
  await page.evaluate(async ({ key, email, name, address, city, job, doc, quote }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Office Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Office Account' };
    state.customers = [
      {
        id: 'CUS-MOVE',
        name,
        email,
        address,
        city,
        postal: 'T2P 2M5',
        phone: '(403) 555-0123',
        since: '2026',
        testAccount: true,
      },
    ];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.estimates = [{ id: `EST-${job.id}`, woId: job.id, quoteId: quote, signedAt: new Date(Date.now() - 55 * 36e5).toISOString(), signedBy: name, address, city, customer: name, customerEmail: email, trade: 'roofing', estimate: 20000 }];
    state.roofing.quotes = [];
    state.roofing.documents = [doc];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, email: EMAIL, name: NAME, address: OLD, city: OLD_CITY, job: JOB, doc: ACCEPTANCE, quote: QUOTE });
}

async function moved(page) {
  return page.evaluate(async ({ key, email, wo, docId }) => {
    const part = (name) => new Promise((resolve) => {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
      req.onsuccess = () => {
        const db = req.result;
        const get = db.transaction('kv', 'readonly').objectStore('kv').get(name);
        get.onsuccess = () => resolve(get.result || null);
        get.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    });
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const customers = (await part('part:customers')) || s.customers || [];
    const workOrders = (await part('part:workOrders')) || s.roofing?.workOrders || [];
    const c = customers.find((x) => x && String(x.email || '').toLowerCase() === email.toLowerCase()) || {};
    const w = workOrders.find((x) => x && x.id === wo) || {};
    const doc = (s.roofing?.documents || []).find((d) => d && d.id === docId) || null;
    let text = '';
    try {
      const url = String(doc?.dataUrl || '');
      if (url.includes('base64,')) text = decodeURIComponent(escape(atob(url.split('base64,')[1])));
    } catch (err) {
      text = '';
    }
    const alerts = s.alerts || [];
    const crew = alerts.find((a) => a && a.title === 'Job address changed') || null;
    const office = alerts.find((a) => a && a.title === 'Office changed a customer address') || null;
    const record = alerts.find((a) => a && a.title === 'Acceptance record moved') || null;
    const audit = (s.audit || []).find((a) => a && a.action === 'Office updated the customer details') || null;
    const est = (s.roofing?.estimates || [])[0] || null;
    return {
      customer: { address: c.address || '', city: c.city || '' },
      estimate: est ? { address: est.address || '', city: est.city || '' } : null,
      emails: (s.roofing?.emails || []).filter((m) => m && m.step === 'acceptance-moved').map((m) => ({ to: m.to || '', subject: m.subject || '', body: m.body || '', at: m.at || '', delivered: m.delivered == null ? null : Boolean(m.delivered) })),
      job: { address: w.address || '', city: w.city || '', postal: w.postal || '', remeasure: w.remeasure || null },
      doc: doc ? { job: doc.job || '', addressFrom: doc.addressFrom || '', movedAt: doc.addressMovedAt || '', movedBy: doc.addressMovedBy || '', quoteNo: doc.quoteNo || '', text } : null,
      crew: crew ? { roles: crew.roles || [], contractorId: crew.contractorId || '' } : null,
      office: office ? { roles: office.roles || [] } : null,
      record: record ? { roles: record.roles || [], body: record.body || '', link: record.link || '', tone: record.tone || '' } : null,
      audit: audit ? { outcome: audit.outcome || '' } : null,
    };
  }, { key: KEY, email: EMAIL, wo: WO, docId: DOC_ID });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  /* Keep the seeded company on this device instead of pulling an empty one back. */
  await page.route('**/api/**', (route) => route.abort());

  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await office(page);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/sales-customer/CUS-MOVE`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app [data-action="sales-customer-details-open"]', { timeout: 15_000 });
  await page.locator('#app [data-action="sales-customer-details-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  assert.equal(await page.locator('#scd-address').inputValue(), OLD, 'The office form does not open on the address on file.');
  await page.locator('#scd-address').fill(NEW);
  await page.locator('#scd-city').fill(NEW_CITY);
  await page.locator('form[data-action="sales-customer-details-save"] button[type="submit"]').click();
  await page.waitForFunction(async ({ key, email, address }) => {
    const part = (name) => new Promise((resolve) => {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
      req.onsuccess = () => {
        const db = req.result;
        const get = db.transaction('kv', 'readonly').objectStore('kv').get(name);
        get.onsuccess = () => resolve(get.result || null);
        get.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    });
    const local = JSON.parse(localStorage.getItem(key) || '{}');
    const customers = (await part('part:customers')) || local.customers || [];
    return customers.some((c) => c && String(c.email || '').toLowerCase() === email.toLowerCase() && c.address === address);
  }, { key: KEY, email: EMAIL, address: NEW }, { timeout: 20_000 });
  await page.waitForTimeout(600);
  console.log('the office moves the property on the customer file');

  const saved = await moved(page);
  assert.deepEqual(saved.customer, { address: NEW, city: NEW_CITY }, `The customer file kept ${JSON.stringify(saved.customer)}.`);
  assert.equal(saved.job.address, NEW, `The job kept ${saved.job.address}.`);
  assert.equal(saved.job.city, NEW_CITY, `The job kept ${saved.job.city}.`);
  assert.equal(saved.job.postal, 'T2P 2M5', `The office edit moved the postal code to ${saved.job.postal}.`);
  assert.ok(saved.job.remeasure, 'The measurement was not flagged for a re-check.');
  console.log('the job moves with the office edit and asks for a measurement re-check');

  assert.ok(saved.doc, 'The acceptance record is gone.');
  assert.equal(saved.doc.job, `${NEW}, ${NEW_CITY}`, `The acceptance record still names ${saved.doc.job}.`);
  assert.equal(saved.doc.addressFrom, `${OLD}, ${OLD_CITY}`, `The record does not keep where it came from: ${saved.doc.addressFrom}`);
  assert.ok(saved.doc.movedAt, 'The record does not say when it moved.');
  assert.equal(saved.doc.movedBy, OFFICE, `The record says it was moved by ${saved.doc.movedBy}.`);
  assert.ok(saved.doc.text.includes(`${NEW}, ${NEW_CITY}, AB`), 'The filed record still does not name the new property.');
  assert.ok(!saved.doc.text.includes(`${OLD}, ${OLD_CITY}, AB`), 'The filed record still names the old property.');
  assert.ok(saved.doc.text.includes(QUOTE), 'The filed record lost its quote number.');
  console.log('the signed acceptance record follows the property, keeping its old address and the date');

  assert.ok(saved.estimate, 'The signed quote is gone.');
  assert.equal(saved.estimate.address, NEW, `The customer's signed quote still names ${saved.estimate.address}.`);
  assert.equal(saved.estimate.city, NEW_CITY, `The customer's signed quote still names ${saved.estimate.city}.`);
  console.log("the customer's signed copy of the quote moves with the property");

  assert.ok(saved.emails.length, 'The sales team was not emailed about the moved record.');
  const mail = saved.emails.find((m) => /@tigerstriped\.ca$/i.test(m.to)) || saved.emails[0];
  assert.ok(mail.subject.includes(WO) || mail.body.includes(WO), `The sales email does not name the job: ${mail.subject}`);
  assert.ok(mail.body.includes(OLD) && mail.body.includes(NEW), `The sales email does not carry both addresses: ${mail.body}`);
  assert.ok(mail.body.includes(OFFICE), `The sales email does not say who moved the record: ${mail.body}`);
  console.log('the sales team is emailed about the moved record');

  /* The office reads the same move on the job's quote acceptance card, without
     opening the document list. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app #quote-acceptance', { timeout: 15_000 });
  const card = (await page.locator('#app #quote-acceptance').innerText()).replace(/\s+/g, ' ');
  assert.ok(card.includes(OLD), `The quote acceptance card does not say where the record came from: ${card.slice(0, 260)}`);
  assert.ok(card.includes(NEW), `The quote acceptance card does not show the new property: ${card.slice(0, 260)}`);
  assert.ok(card.includes(OFFICE), `The quote acceptance card does not say who moved the record: ${card.slice(0, 260)}`);
  assert.ok(/Moved on/i.test(card), `The quote acceptance card does not say when the record moved: ${card.slice(0, 260)}`);
  console.log("the job's quote acceptance card shows where and when the record moved");

  assert.ok(saved.record, 'The sales team was not told the record moved.');
  assert.deepEqual(saved.record.roles, ['sales', 'admin'], `The record notice went to ${JSON.stringify(saved.record.roles)}.`);
  assert.ok(saved.record.body.includes(OLD) && saved.record.body.includes(NEW), `The record notice does not carry both addresses: ${saved.record.body}`);
  assert.ok(saved.record.body.includes(OFFICE), `The record notice does not say who moved it: ${saved.record.body}`);
  assert.equal(saved.record.link, '#/roofing-documents/receipts', `The record notice links ${saved.record.link}.`);
  console.log('the sales team is told when a signed record moves');

  assert.ok(saved.crew, 'The assigned crew was not told.');
  assert.deepEqual(saved.crew.roles, ['contractor'], `The crew notice went to ${JSON.stringify(saved.crew.roles)}.`);
  assert.equal(saved.crew.contractorId, CREW, `The crew notice names ${saved.crew.contractorId}.`);
  assert.ok(saved.office, 'The office was not told.');
  assert.deepEqual(saved.office.roles, ['sales', 'admin'], `The office notice went to ${JSON.stringify(saved.office.roles)}.`);
  assert.ok(saved.audit, 'The office change was not written down in the audit trail.');
  console.log('the crew and the office are told, and the change is in the audit trail');

  /* The sales team opens the document list and reads the moved record there. */
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'sales';
    state.customerSession = '';
    state.profile = { ...(state.profile || {}), email: 'sales@example.com', name: 'Test Sales 1' };
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sales@example.com' };
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/roofing-documents/receipts`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app table.tbl tbody[data-doc-rows]', { timeout: 15_000 });
  const list = (await page.locator('#app tbody[data-doc-rows]').innerText()).replace(/\s+/g, ' ');
  assert.ok(list.includes(QUOTE), `The document list does not show the acceptance record: ${list.slice(0, 240)}`);
  assert.ok(/Moved/i.test(list), `The document list does not mark the record as moved: ${list.slice(0, 240)}`);
  assert.ok(list.includes(OLD), `The document list does not say where the record came from: ${list.slice(0, 240)}`);
  assert.ok(list.includes(NEW), `The document list does not show the new property: ${list.slice(0, 240)}`);
  console.log('the document list shows the moved record with its old and new property');

  await page.locator('#app tbody[data-doc-rows] tr', { hasText: QUOTE }).locator('[data-action="doc-peek"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const peek = (await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' ');
  assert.ok(/moved with the property/i.test(peek), `The quick look does not show the move: ${peek.slice(0, 260)}`);
  assert.ok(peek.includes(OLD) && peek.includes(NEW), `The quick look does not carry both properties: ${peek.slice(0, 260)}`);
  assert.ok(peek.includes(OFFICE), `The quick look does not say who moved it: ${peek.slice(0, 260)}`);
  assert.ok(/Customer's copy/i.test(peek), `The quick look does not check the customer's copy: ${peek.slice(0, 260)}`);
  assert.ok(!/no signed quote is on file/i.test(peek), `The quick look could not find the customer's signed quote: ${peek.slice(0, 260)}`);
  assert.ok(peek.includes(QUOTE), `The customer's copy check does not name the signed quote: ${peek.slice(0, 260)}`);
  assert.ok(peek.includes(NEW) && /the same property as this record/i.test(peek), `The customer's copy check does not confirm both copies name the new property: ${peek.slice(0, 260)}`);
  assert.ok(/sales team was emailed/i.test(peek), `The quick look does not say the sales team was emailed: ${peek.slice(0, 260)}`);
  console.log("the quick look checks the customer's copy and says the sales team was emailed");
  await page.locator('#modal-root [data-modal-close]').first().click();
  console.log('the quick look shows the record moved with the property');

  /* The sales team also sees the notice on Today, and a partner does not. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const today = (await page.evaluate(() => document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || ''));
  assert.ok(today.includes(RECORD_ALERT), 'The sales team does not see the record notice on Today.');
  await page.evaluate(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'contractor';
    state.staffContractorId = id;
    state.profile = { ...(state.profile || {}), email: 'crew@example.com', name: 'Crew Lead' };
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'crew@example.com' };
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, id: CREW });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const crewToday = (await page.evaluate(() => document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || ''));
  assert.ok(!crewToday.includes(RECORD_ALERT), 'A partner sees the sales team notice about the record.');
  console.log('the record notice reaches the sales team and stays out of the partner portal');

  console.log(`Office move check passed on ${TARGET}`);
} finally {
  await browser.close();
}
