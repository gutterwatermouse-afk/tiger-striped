// The customer keeps their own details current: street, city, postal code, phone
// and email. An address change moves every job at that property and its signed
// quote, tells the assigned crew, writes the history down and flags the
// measurement for a re-check. Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'RooftopChatter2026';
const RUN = Date.now();
const now = Date.now();
const EMAIL = `details.${RUN}@example.com`;
const NEW_EMAIL = `details.moved.${RUN}@example.com`;
const NAME = 'Dana Details';
const OLD = '12 Old Street';
const OLD_CITY = 'Calgary';
const NEW = '148 New Maple Ave';
const NEW_CITY = 'Airdrie';
const NEW_POSTAL = 'T3L 1A1';
const NEW_PHONE = '(403) 555-0199';
const OPEN_WO = `WO-DET-OPEN-${RUN}`;
const SECOND_WO = `WO-DET-SECOND-${RUN}`;
const DONE_WO = `WO-DET-DONE-${RUN}`;
const EST = `EST-DET-${RUN}`;
const QUOTE = `Q-DET-${RUN}`;
const CREW = 'C-04';

function job(id, status, address, city, extra = {}) {
  const record = {
    id,
    customer: extra.customer || NAME,
    customerEmail: extra.customerEmail === undefined ? EMAIL : extra.customerEmail,
    address,
    city,
    postal: 'T2P 2M5',
    trade: 'roofing',
    product: 'Asphalt shingles',
    colour: 'Charcoal',
    bundles: 100,
    areaSqft: 5000,
    roofType: 'gable',
    wastePct: 5,
    estimate: 20000,
    status,
    quoteId: extra.quoteId || '',
    createdAt: new Date(now - 40 * 36e5).toISOString(),
    completedAt: status === 'completed' ? new Date(now - 20 * 36e5).toISOString() : '',
    createdBy: 'Test Sales 1',
    soldBy: 'Test Sales 1',
    notes: 'Customer details test. No real work or money.',
    materials: [],
    installed: {},
    crewLog: [],
    crewPhotos: [],
    permits: [],
    safetySignoffs: [],
    auction: {
      status: status === 'completed' ? 'closed' : 'open',
      manualPricing: true,
      pricingUnit: 'bundle',
      postedAt: new Date(now - 60 * 36e5).toISOString(),
      endsAt: new Date(now + 4 * 36e5).toISOString(),
      listedPerBundle: 100,
      reservePerBundle: 80,
      bids: [],
      winnerId: extra.winnerId || null,
      watchers: [],
    },
  };
  if (extra.mapPin) record.mapPin = extra.mapPin;
  return record;
}

const OPEN_JOB = job(OPEN_WO, 'open', OLD, OLD_CITY, {
  winnerId: CREW,
  quoteId: QUOTE,
  mapPin: { lat: 51.05, lon: -114.07, precision: 'manual' },
});
const SECOND_JOB = job(SECOND_WO, 'open', '77 Second Property Rd', 'Edmonton', { winnerId: CREW });
const DONE_JOB = job(DONE_WO, 'completed', OLD, OLD_CITY, { customerEmail: '', customer: 'Old Owner' });

const ESTIMATE = {
  id: EST,
  woId: OPEN_WO,
  quoteId: QUOTE,
  customer: NAME,
  customerEmail: EMAIL,
  address: OLD,
  city: OLD_CITY,
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  estimate: 20000,
  units: 100,
  unitsLabel: 'bundles',
  at: new Date(now - 60 * 36e5).toISOString(),
  sentAt: new Date(now - 60 * 36e5).toISOString(),
  signedAt: new Date(now - 55 * 36e5).toISOString(),
  signedBy: NAME,
  signedEmail: EMAIL,
  status: 'signed',
};

const QUOTE_ROW = {
  id: QUOTE,
  estimateId: EST,
  workOrderId: OPEN_WO,
  customer: NAME,
  customerEmail: EMAIL,
  address: OLD,
  city: OLD_CITY,
  trade: 'roofing',
  tradeLabel: 'Roofing',
  estimate: 20000,
  units: 100,
  unitsLabel: 'bundles',
  sentAt: new Date(now - 60 * 36e5).toISOString(),
  acceptedAt: new Date(now - 55 * 36e5).toISOString(),
  signedAt: new Date(now - 55 * 36e5).toISOString(),
  signedBy: NAME,
  status: 'accepted',
};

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
  `Quote:       ${QUOTE} \u00b7 work order ${OPEN_WO}`,
  'Price accepted: $20,000.00',
  '',
  'Acceptance recorded by Tiger Striped. This is not a tax receipt.',
].join('\n');

const ACCEPTANCE = {
  id: `ACCEPT-${QUOTE}`,
  kind: 'acceptance',
  name: `${QUOTE} \u2014 quote acceptance`,
  fileName: `${QUOTE}-quote-acceptance.txt`,
  mime: 'text/plain',
  dataUrl: `data:text/plain;base64,${Buffer.from(ACCEPT_BODY, 'utf8').toString('base64')}`,
  bytes: ACCEPT_BODY.length,
  size: '1 KB',
  typeLabel: 'Quote acceptance',
  woId: OPEN_WO,
  job: `${OLD}, ${OLD_CITY}`,
  customer: NAME,
  by: NAME,
  at: new Date(now - 55 * 36e5).toISOString(),
  status: 'Accepted',
  quoteNo: QUOTE,
  acceptedBy: NAME,
  price: 20000,
  total: 21000,
  note: 'filed on the signature',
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
  await page.evaluate(({ key, name, email, address, city, jobs, estimate, quote, documents }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [...jobs, ...(state.roofing.workOrders || []).filter((w) => w && !jobs.some((j) => j.id === w.id))];
    state.roofing.estimates = [estimate, ...(state.roofing.estimates || []).filter((e) => e && e.id !== estimate.id)];
    state.roofing.quotes = [quote, ...(state.roofing.quotes || []).filter((q) => q && q.id !== quote.id)];
    state.roofing.documents = [...documents, ...(state.roofing.documents || []).filter((d) => d && !documents.some((x) => x.id === d.id))];
    state.alerts = [];
    state.customers = [{
      id: 'CUS-DET',
      name,
      email,
      address,
      city,
      phone: '',
      since: '2026',
      testAccount: true,
    }, ...(state.customers || []).filter((c) => c && String(c.email || '').toLowerCase() !== String(email).toLowerCase())];
    localStorage.setItem(key, JSON.stringify(state));
  }, {
    key: KEY,
    name: NAME,
    email: EMAIL,
    address: OLD,
    city: OLD_CITY,
    jobs: [OPEN_JOB, SECOND_JOB, DONE_JOB],
    estimate: ESTIMATE,
    quote: QUOTE_ROW,
    documents: [ACCEPTANCE],
  });
}

async function detailsState(page) {
  return page.evaluate(async ({ key, email, openId, secondId, doneId, estimateId, quoteId }) => {
    const s = await window.__tsReadState();
    const c = (s.customers || []).find((x) => x && String(x.email || '').toLowerCase() === String(email).toLowerCase());
    const open = (s.roofing?.workOrders || []).find((w) => w && w.id === openId);
    const second = (s.roofing?.workOrders || []).find((w) => w && w.id === secondId);
    const done = (s.roofing?.workOrders || []).find((w) => w && w.id === doneId);
    const est = (s.roofing?.estimates || []).find((e) => e && e.id === estimateId);
    const quote = (s.roofing?.quotes || []).find((q) => q && q.id === quoteId);
    const doc = (s.roofing?.documents || []).find((d) => d && d.woId === openId && d.kind === 'acceptance');
    let docText = '';
    try {
      const url = String(doc?.dataUrl || '');
      if (url.includes('base64,')) docText = decodeURIComponent(escape(atob(url.split('base64,')[1])));
    } catch (err) {
      docText = '';
    }
    const alert = (s.alerts || []).find((a) => a && a.title === 'Job address changed');
    const office = (s.alerts || []).find((a) => a && a.title === 'Customer changed their address');
    const emailNote = (s.alerts || []).find((a) => a && a.title === 'Customer changed their sign-in email');
    const audit = (s.audit || []).find((a) => a && a.action === 'Customer updated their details');
    const acceptanceAudit = (s.audit || []).find((a) => a && a.action === 'Acceptance record moved with the property');
    const crewAudit = (s.audit || []).find((a) => a && a.action === 'Assigned crew told about the address change');
    return {
      session: String(s.customerSession || ''),
      customer: c ? { address: c.address || '', city: c.city || '', postal: c.postal || '', phone: c.phone || '', email: c.email || '' } : null,
      open: open ? { address: open.address || '', city: open.city || '', postal: open.postal || '', mapPin: open.mapPin || null, remeasure: open.remeasure || null, email: open.customerEmail || '' } : null,
      second: second ? { address: second.address || '', city: second.city || '', email: second.customerEmail || '' } : null,
      done: done ? { address: done.address || '', email: done.customerEmail || '' } : null,
      estimate: est ? { address: est.address || '', city: est.city || '', signedAt: est.signedAt || '' } : null,
      quote: quote ? { address: quote.address || '', city: quote.city || '' } : null,
      acceptance: doc ? { job: doc.job || '', text: docText, movedAt: doc.addressMovedAt || '', movedBy: doc.addressMovedBy || '' } : null,
      history: Array.isArray(c?.addressHistory) ? c.addressHistory.map((h) => ({ from: h.from || {}, to: h.to || {}, jobs: h.jobs || [] })) : [],
      crewAlert: alert ? { roles: alert.roles || [], contractorId: alert.contractorId || '', body: alert.body || '', link: alert.link || '' } : null,
      officeAlert: office ? { body: office.body || '' } : null,
      emailAlert: emailNote ? { roles: emailNote.roles || [], body: emailNote.body || '', link: emailNote.link || '' } : null,
      audit: audit ? { outcome: audit.outcome || '' } : null,
      acceptanceAudit: acceptanceAudit ? { subject: acceptanceAudit.subject || '', outcome: acceptanceAudit.outcome || '' } : null,
      crewAudit: crewAudit ? { subject: crewAudit.subject || '', outcome: crewAudit.outcome || '' } : null,
    };
  }, { key: KEY, email: NEW_EMAIL, openId: OPEN_WO, secondId: SECOND_WO, doneId: DONE_WO, estimateId: EST, quoteId: QUOTE });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await page.addInitScript((key) => {
    window.__tsReadState = async () => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const db = await new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
          req.onblocked = () => resolve(null);
          setTimeout(() => resolve(null), 1200);
        } catch { resolve(null); }
      });
      const part = (name) => new Promise((resolve) => {
        if (!db || !db.objectStoreNames.contains('kv')) return resolve(null);
        try {
          const req = db.transaction('kv', 'readonly').objectStore('kv').get(name);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch { resolve(null); }
      });
      const customers = await part('part:customers');
      if ((!Array.isArray(state.customers) || !state.customers.length) && Array.isArray(customers)) state.customers = customers;
      const workOrders = await part('part:workOrders');
      if ((!Array.isArray(state.roofing?.workOrders) || !state.roofing.workOrders.length) && Array.isArray(workOrders)) state.roofing = { ...(state.roofing || {}), workOrders };
      const invoices = await part('part:invoices');
      if ((!Array.isArray(state.invoices) || !state.invoices.length) && Array.isArray(invoices)) state.invoices = invoices;
      return state;
    };
  }, KEY);
  /* A local-first app: keep the seeded company on this device instead of pulling
     an empty workspace back over it. */
  await page.route('**/api/**', (route) => route.abort());

  await freshCustomer(page);
  /* A staff address is never a customer sign-in, not even at signup. */
  await page.fill('#cu-name', NAME);
  await page.fill('#cu-email', 'office@tigerstriped.ca');
  await page.fill('#cu-password', PASSWORD);
  await page.locator('form[data-action="cust-signup"] button[type="submit"]').click();
  await page.waitForTimeout(1000);
  const staffSignup = await page.evaluate((key) => String(JSON.parse(localStorage.getItem(key) || '{}').customerSession || ''), KEY);
  assert.equal(staffSignup, '', 'A customer signed up with the office mailbox address.');
  console.log('the office mailbox address cannot become a customer sign-in');
  await page.fill('#cu-name', NAME);
  await page.fill('#cu-email', EMAIL);
  await page.fill('#cu-password', PASSWORD);
  /* The property fields sit inside a details block on the signup form. It stays
     open after a failed try, so only push it when it is still closed. */
  if (!(await page.locator('#cu-address').isVisible())) await page.locator('form[data-action="cust-signup"] summary').click();
  await page.fill('#cu-address', OLD);
  await page.fill('#cu-city', OLD_CITY);
  await page.locator('form[data-action="cust-signup"] button[type="submit"]').click();
  await page.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.customerSession || '').toLowerCase() === email;
  }, { key: KEY, email: EMAIL }, { timeout: 15_000 });
  await page.waitForTimeout(600);
  console.log('a new homeowner signs up with their property address');

  await seed(page);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app form[data-action="cust-address-save"]', { timeout: 15_000 });
  assert.equal(await page.locator('#cud-address').inputValue(), OLD, 'The portal does not show the address on file.');
  assert.equal(await page.locator('#cud-city').inputValue(), OLD_CITY, 'The portal does not show the city on file.');
  assert.equal(await page.locator('#cud-postal').inputValue(), 'T2P 2M5', 'The portal does not show the postal code the crew has.');
  assert.equal(await page.locator('#cud-phone').inputValue(), '', 'The portal invented a phone number.');
  assert.equal(await page.locator('#cud-email').inputValue(), EMAIL, 'The portal does not show the email on file.');
  console.log('the property card shows the address, postal code and email with a form to correct them');

  const badPostal = await (async () => {
    await page.locator('#cud-postal').fill('99');
    await page.locator('form[data-action="cust-address-save"] button[type="submit"]').click();
    await page.waitForTimeout(500);
    return page.evaluate(async (key) => {
      const state = await window.__tsReadState();
      return state.customers?.[0]?.postal || '';
    }, KEY);
  })();
  assert.equal(badPostal, '', 'A bad postal code was saved.');
  console.log('a malformed postal code is refused');

  /* A sales associate's staff address is never the customer's sign-in email. */
  await page.locator('#cud-postal').fill(NEW_POSTAL);
  await page.locator('#cud-email').fill('test.sales1@tigerstriped.ca');
  await page.locator('#cud-password').fill(PASSWORD);
  await page.locator('form[data-action="cust-address-save"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  const staffEmail = await page.evaluate(async ({ key, email }) => {
    const s = await window.__tsReadState();
    const c = (s.customers || []).find((x) => x && String(x.email || '').toLowerCase() === email.toLowerCase()) || {};
    return c.email || '';
  }, { key: KEY, email: EMAIL });
  assert.equal(staffEmail, EMAIL, `The customer took a sales associate staff address: ${staffEmail}`);
  console.log('a sales associate staff address cannot become the customer sign-in');

  await page.locator('#cud-address').fill(NEW);
  await page.locator('#cud-city').fill(NEW_CITY);
  /* Lower case and no space: the handler normalises it. */
  await page.locator('#cud-postal').fill('t3l1a1');
  await page.locator('#cud-phone').fill(NEW_PHONE);
  await page.locator('#cud-email').fill(NEW_EMAIL);
  /* The sign-in email is guarded: the wrong password changes nothing. */
  await page.locator('#cud-password').fill('WrongPassword2026');
  await page.locator('form[data-action="cust-address-save"] button[type="submit"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => /password/i.test(t.textContent || '')), null, { timeout: 20_000 });
  const guarded = await page.evaluate(async ({ key, email }) => {
    const s = await window.__tsReadState();
    const c = (s.customers || []).find((x) => x && String(x.email || '').toLowerCase() === email.toLowerCase()) || {};
    return { email: c.email || '', address: c.address || '', history: (c.addressHistory || []).length };
  }, { key: KEY, email: EMAIL });
  assert.equal(guarded.email, EMAIL, 'The sign-in email changed without the password.');
  assert.equal(guarded.address, OLD, 'The address changed without the password.');
  assert.equal(guarded.history, 0, 'A refused email change wrote the address history.');
  console.log('an email change without the right password is refused');
  await page.locator('#cud-password').fill(PASSWORD);
  await page.locator('form[data-action="cust-address-save"] button[type="submit"]').click();
  let emailSaved = false;
  for (let i = 0; i < 130; i += 1) {
    const state = await page.evaluate(() => window.__tsReadState());
    if ((state.customers || []).some((c) => c && String(c.email || '').toLowerCase() === NEW_EMAIL.toLowerCase())) { emailSaved = true; break; }
    await page.waitForTimeout(150);
  }
  assert.ok(emailSaved, 'The new sign-in email was not saved on the customer file.');

  const saved = await detailsState(page);
  assert.ok(saved.customer, 'The customer file is gone after saving.');
  assert.deepEqual(
    { address: saved.customer.address, city: saved.customer.city, postal: saved.customer.postal, phone: saved.customer.phone, email: saved.customer.email },
    { address: NEW, city: NEW_CITY, postal: NEW_POSTAL, phone: NEW_PHONE, email: NEW_EMAIL },
    `The customer file did not take the details: ${JSON.stringify(saved.customer)}`,
  );
  console.log('the street, city, postal code, phone and email are saved on the customer file');

  assert.equal(saved.open.address, NEW, `The job at the old address kept ${saved.open.address}.`);
  assert.equal(saved.open.city, NEW_CITY, `The job kept ${saved.open.city}.`);
  assert.equal(saved.open.postal, NEW_POSTAL, `The job kept the old postal code ${saved.open.postal}.`);
  assert.equal(saved.open.mapPin, null, 'The old map pin was not cleared.');
  assert.ok(saved.open.remeasure, 'The measurement was not flagged for a re-check.');
  assert.ok(saved.open.remeasure.reason.includes(OLD), `The re-check does not say where the job came from: ${saved.open.remeasure.reason}`);
  console.log('the job moves with the address, and its postal code and map pin are cleared');

  assert.equal(saved.estimate.address, NEW, `The signed quote kept ${saved.estimate.address}.`);
  assert.equal(saved.estimate.city, NEW_CITY, `The signed quote kept ${saved.estimate.city}.`);
  assert.ok(saved.estimate.signedAt, 'The signed quote lost its signature.');
  assert.equal(saved.quote.address, NEW, `The quote kept ${saved.quote.address}.`);
  console.log('the signed quote and the quoted price move with the property');

  assert.equal(saved.second.address, '77 Second Property Rd', `The job at the second property was moved to ${saved.second.address}.`);
  assert.equal(saved.second.city, 'Edmonton', `The second property kept its own city as ${saved.second.city}.`);
  assert.equal(saved.done.address, OLD, `The finished job was moved to ${saved.done.address}.`);
  assert.equal(saved.done.email, NEW_EMAIL, 'The finished job lost its link to the customer.');
  console.log('a second property keeps its address and a finished job keeps its own, still linked to the customer');

  assert.equal(saved.history.length, 1, `Expected one address history entry, found ${saved.history.length}.`);
  assert.equal(saved.history[0].from.address, OLD, 'The history does not keep the old address.');
  assert.equal(saved.history[0].to.address, NEW, 'The history does not keep the new address.');
  assert.deepEqual(saved.history[0].jobs, [OPEN_WO], `The history lists ${JSON.stringify(saved.history[0].jobs)}.`);
  console.log('the address history keeps the old address, the new one and the job');

  assert.ok(saved.acceptance, 'The acceptance record is gone.');
  assert.equal(saved.acceptance.job, `${NEW}, ${NEW_CITY}`, `The acceptance record still names ${saved.acceptance.job}.`);
  assert.ok(saved.acceptance.text.includes(`${NEW}, ${NEW_CITY}, AB`), 'The acceptance record body still has the old property line.');
  assert.ok(!saved.acceptance.text.includes(`${OLD}, ${OLD_CITY}, AB`), 'The acceptance record body still names the old property.');
  assert.ok(saved.acceptance.movedAt, 'The acceptance record does not say when it moved.');
  assert.equal(saved.acceptance.movedBy, NAME, `The acceptance record says it was moved by ${saved.acceptance.movedBy}.`);
  console.log('the filed acceptance record moves with the address');

  assert.ok(saved.acceptanceAudit, 'The acceptance record move was not written down in the audit trail.');
  assert.ok(saved.acceptanceAudit.outcome.includes(OLD) && saved.acceptanceAudit.outcome.includes(NEW), `The acceptance audit does not carry both properties: ${saved.acceptanceAudit.outcome}`);
  assert.ok(saved.acceptanceAudit.subject.includes(OPEN_WO), `The acceptance audit names ${saved.acceptanceAudit.subject}.`);
  assert.ok(saved.crewAudit, 'The crew notice was not written down in the audit trail.');
  assert.equal(saved.crewAudit.subject, CREW, `The crew audit names ${saved.crewAudit.subject}.`);
  assert.ok(saved.crewAudit.outcome.includes(OPEN_WO) && saved.crewAudit.outcome.includes(NEW), `The crew audit does not carry the job and the new address: ${saved.crewAudit.outcome}`);
  console.log('the record move and the crew notice are both written down in the audit trail');
  assert.ok(saved.audit.outcome.includes(EMAIL) && saved.audit.outcome.includes(NEW_EMAIL), `The details audit does not carry both emails: ${saved.audit.outcome}`);

  assert.ok(saved.crewAlert, 'The assigned crew was not told.');
  assert.deepEqual(saved.crewAlert.roles, ['contractor'], `The crew notice went to ${JSON.stringify(saved.crewAlert.roles)}.`);
  assert.equal(saved.crewAlert.contractorId, CREW, `The crew notice names ${saved.crewAlert.contractorId}.`);
  assert.ok(saved.crewAlert.body.includes(OLD) && saved.crewAlert.body.includes(NEW), `The crew notice does not carry both addresses: ${saved.crewAlert.body}`);
  assert.ok(/re-checked the measurement/i.test(saved.crewAlert.body), `The crew notice does not hold the crew: ${saved.crewAlert.body}`);
  assert.equal(saved.crewAlert.link, `#/job/${OPEN_WO}`, `The crew notice links ${saved.crewAlert.link}.`);
  assert.ok(saved.officeAlert, 'The office was not told.');
  assert.ok(saved.audit, 'The change was not written down in the audit trail.');
  console.log('the assigned crew and the office are told, and the audit trail keeps the change');

  assert.ok(saved.emailAlert, 'The office was not told the sign-in email changed.');
  assert.deepEqual(saved.emailAlert.roles, ['sales', 'admin'], `The email notice went to ${JSON.stringify(saved.emailAlert.roles)}.`);
  assert.ok(saved.emailAlert.body.includes(EMAIL) && saved.emailAlert.body.includes(NEW_EMAIL), `The email notice does not carry both emails: ${saved.emailAlert.body}`);
  assert.ok(/no longer opens their portal/i.test(saved.emailAlert.body), `The email notice does not say the old email stops working: ${saved.emailAlert.body}`);
  assert.equal(saved.emailAlert.link, '#/sales-customers', `The email notice links ${saved.emailAlert.link}.`);
  console.log('the office is told the old and new sign-in email, like an address change');

  const portal = (await page.evaluate(() => document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || ''));
  assert.ok(portal.includes(NEW), 'The portal does not show the new address.');
  assert.ok(portal.includes(NEW_POSTAL), 'The portal does not show the new postal code.');
  assert.ok(/Address history/i.test(portal), 'The portal does not show the address history.');
  console.log('the portal shows the new address, the postal code and the history');

  /* The password is kept against the email: the sign-in has to follow the change. */
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.customerSession = '';
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ci-email', { timeout: 15_000 });
  await page.fill('#ci-email', NEW_EMAIL);
  await page.fill('#ci-password', PASSWORD);
  await page.locator('form[data-action="cust-signin"] button[type="submit"]').click();
  await page.waitForFunction(({ key, email }) => String(JSON.parse(localStorage.getItem(key) || '{}').customerSession || '').toLowerCase() === email, { key: KEY, email: NEW_EMAIL }, { timeout: 15_000 });
  console.log('the same password signs in with the new email');

  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.customerSession = '';
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ci-email', { timeout: 15_000 });
  await page.fill('#ci-email', EMAIL);
  await page.fill('#ci-password', PASSWORD);
  await page.locator('form[data-action="cust-signin"] button[type="submit"]').click();
  await page.waitForTimeout(1200);
  const oldLogin = await page.evaluate((key) => String(JSON.parse(localStorage.getItem(key) || '{}').customerSession || ''), KEY);
  assert.equal(oldLogin, '', 'The old email still signs in.');
  console.log('the old email no longer signs in');

  /* The office sees the re-check on the job and signs it off. */
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${OPEN_WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#job-address-history', { timeout: 15_000 });
  const card = (await page.locator('#job-address-history').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Re-check needed/i.test(card), `The job does not ask for a re-check: ${card.slice(0, 200)}`);
  assert.ok(card.includes(OLD) && card.includes(NEW), `The job history does not show both addresses: ${card.slice(0, 240)}`);
  await page.locator('#job-address-history [data-action="remeasure-clear"]').click();
  await page.waitForTimeout(900);
  const checked = await page.evaluate(async ({ key, id }) => {
    const s = await window.__tsReadState();
    const w = (s.roofing?.workOrders || []).find((x) => x.id === id) || {};
    const audit = (s.audit || []).find((a) => a.action === 'Measurement re-checked after an address change');
    return { remeasure: w.remeasure || null, checkedAt: w.remeasureChecked?.at || '', audit: Boolean(audit) };
  }, { key: KEY, id: OPEN_WO });
  assert.equal(checked.remeasure, null, 'The re-check flag was not cleared.');
  assert.ok(checked.checkedAt, 'The re-check was not signed off.');
  assert.equal(checked.audit, true, 'The re-check was not written down in the audit trail.');
  console.log('the office signs the measurement re-check off on the job');

  /* The office edits the same fields on the customer file. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/sales-customer/CUS-DET`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app [data-action="sales-customer-details-open"]', { timeout: 15_000 });
  await page.locator('#app [data-action="sales-customer-details-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  assert.equal(await page.locator('#scd-address').inputValue(), NEW, 'The office form does not open on the address on file.');
  /* The office cannot put the owner's address on the customer file either. */
  await page.locator('#scd-email').fill('owner@example.com');
  await page.locator('form[data-action="sales-customer-details-save"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  const ownerGuard = await page.evaluate(async (key) => {
    const s = await window.__tsReadState();
    const c = (s.customers || []).find((x) => x && x.id === 'CUS-DET') || {};
    return c.email || '';
  }, KEY);
  assert.equal(ownerGuard, NEW_EMAIL, `The office put the owner address on the customer file: ${ownerGuard}`);
  console.log('the owner address cannot be put on a customer file');
  /* A refused save can land just as the page re-renders from the office sync,
     which closes the dialog. Open the same form again before the next save. */
  if (!(await page.locator('#scd-email').count())) {
    await page.locator('#app [data-action="sales-customer-details-open"]').click();
    await page.waitForSelector('#modal-root .modal #scd-email', { timeout: 10_000 });
  }
  await page.locator('#scd-email').fill(NEW_EMAIL);
  await page.locator('#scd-phone').fill('(403) 555-0177');
  await page.locator('form[data-action="sales-customer-details-save"] button[type="submit"]').click();
  await page.waitForTimeout(1000);
  const officeSaved = await page.evaluate(async (key) => {
    const s = await window.__tsReadState();
    const c = (s.customers || []).find((x) => x && x.id === 'CUS-DET') || {};
    const audit = (s.audit || []).find((a) => a.action === 'Office updated the customer details');
    return { phone: c.phone || '', address: c.address || '', history: (c.addressHistory || []).length, audit: Boolean(audit) };
  }, KEY);
  assert.equal(officeSaved.phone, '(403) 555-0177', `The office edit saved ${officeSaved.phone}.`);
  assert.equal(officeSaved.address, NEW, 'The office edit moved the address when only the phone changed.');
  assert.equal(officeSaved.history, 1, 'A phone-only office edit wrote an address history entry.');
  assert.equal(officeSaved.audit, true, 'The office edit was not written down in the audit trail.');
  console.log('the office edits the same details on the customer file');

  /* The notice reaches the assigned crew and no other crew. */
  const crewView = async (id) => {
    await page.evaluate(({ key, id }) => {
      const s = JSON.parse(localStorage.getItem(key) || '{}');
      s.role = 'contractor';
      s.customerSession = '';
      s.staffContractorId = id;
      s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'crew@example.com' };
      s.profile = { ...(s.profile || {}), email: 'crew@example.com', name: 'Crew Lead' };
      localStorage.setItem(key, JSON.stringify(s));
    }, { key: KEY, id });
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').includes('Job address changed'), null, { timeout: 8000 }).catch(() => null);
    await page.waitForTimeout(300);
    return page.evaluate(() => document.querySelector('#app')?.innerText || '');
  };
  const crewText = await crewView(CREW);
  assert.ok(crewText.includes('Job address changed'), 'The assigned crew does not see the address notice.');
  assert.ok(!crewText.includes('Customer changed their address'), 'The office notice about the change is showing to a partner.');
  const otherCrew = await crewView('C-05');
  assert.ok(!otherCrew.includes('Job address changed'), 'Another crew sees a notice that is not theirs.');
  console.log('the notice reaches the assigned crew and no other crew');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  const again = await detailsState(page);
  assert.equal(again.customer?.address, NEW, 'The new address was lost on reload.');
  assert.equal(again.open?.address, NEW, 'The job lost the new address on reload.');
  assert.equal(again.estimate?.address, NEW, 'The signed quote lost the new address on reload.');
  assert.equal(again.history.length, 1, 'The address history was lost on reload.');
  console.log('the details and the history stay on file after a reload');

  console.log(`Customer details check passed on ${TARGET}`);
} finally {
  await browser.close();
}
