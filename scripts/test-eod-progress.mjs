// The crew's end of day progress: pictures are filed against the day they were
// taken, and the same pictures are emailed to the office owner and the homeowner.
// Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'TrialAccess2026';
const RUN = Date.now();
const WO = `WO-EOD-${RUN}`;
const CUSTOMER = 'Priya Endofday';
const CUSTOMER_EMAIL = `priya.eod.${RUN}@tigerstriped.ca`;
const OWNER_EMAIL = 'owner@example.com';
const OWNER_PHOTO = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const now = Date.now();
const HOUR = 36e5;
/* The office works on Alberta time, so "today" and every date the app checks
   is an Alberta calendar day, not a UTC one. */
const albertaDay = (ms) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const todayISO = () => albertaDay(now);
const shiftDay = (days) => albertaDay(now + days * 864e5);
const TAKEN = shiftDay(-1);
/* The job started twelve days ago. Thirteen days back is unambiguously before
   that, wherever the Alberta day and the UTC day disagree around midnight. */
const STARTED = shiftDay(-13);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TAKEN_LABEL = `${MONTHS[Number(TAKEN.slice(5, 7)) - 1]} ${Number(TAKEN.slice(8, 10))}, ${TAKEN.slice(0, 4)}`;

const JOB = {
  id: WO,
  customer: CUSTOMER,
  customerEmail: CUSTOMER_EMAIL,
  address: '31 End of Day Crescent',
  city: 'Calgary',
  postal: 'T2P 4E1',
  trade: 'roofing',
  product: 'Owens Corning · Duration · Class 3',
  colour: 'Charcoal',
  bundles: 40,
  areaSqft: 2000,
  roofType: 'gable',
  wastePct: 5,
  estimate: 24000,
  status: 'awarded',
  createdAt: new Date(now - 12 * 864e5).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'End of day progress check. No real work or money.',
  contract: { signedAt: new Date(now - 10 * 864e5).toISOString(), signedBy: CUSTOMER },
  contractorContract: { signedAt: new Date(now - 2 * 864e5).toISOString(), signedBy: 'Test Contractor 1', contractorId: 'C-TEST-01' },
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  permits: [],
  safetySignoffs: [],
  auction: {
    status: 'closed',
    rules: 'baf',
    manualPricing: true,
    pricingUnit: 'bundle',
    listedPerBundle: 100,
    reservePerBundle: 80,
    ceilingPerBundle: 100,
    minimumPerBundle: 80,
    postedAt: new Date(now - 3 * 864e5).toISOString(),
    endsAt: new Date(now - 1 * 864e5).toISOString(),
    bids: [{ id: `BID-${RUN}`, contractorId: 'C-TEST-01', perBundle: 90, amount: 3600, at: new Date(now - 2 * 864e5).toISOString(), feePaid: 0, status: 'won' }],
    winnerId: 'C-TEST-01',
    awardedAt: new Date(now - 2 * 864e5).toISOString(),
    watchers: [],
  },
};
const INVOICE = {
  id: `INV-EOD-${RUN}`,
  woId: WO,
  customer: CUSTOMER,
  address: '31 End of Day Crescent',
  amount: 24000,
  status: 'paid',
  amountPaid: 24000,
  issued: new Date(now - 9 * 864e5).toISOString(),
};
const ESCROW = {
  id: `ESC-EOD-${RUN}`,
  invoiceId: INVOICE.id,
  woId: WO,
  amount: 24000,
  funded: 24000,
  materialReleased: 5000,
  status: 'released',
  releasedAt: new Date(now - HOUR).toISOString(),
};

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}

async function resetToSignin(page) {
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
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15_000 });
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.staffAccounts || []).filter((a) => a && a.testAccount).length === 10;
  }, KEY, { timeout: 15_000 });
}

async function signInContractor(page) {
  await page.locator('[data-action="signin-role"][data-id="contractor"]').click();
  await page.fill('#si-email', 'test.contractor1@tigerstriped.ca');
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.role === 'contractor' && state.auth?.signedOut === false && state.staffContractorId === 'C-TEST-01';
  }, KEY, { timeout: 15_000 });
}

async function seed(page) {
  await page.evaluate(({ key, job, invoice, escrow, owner, today }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.ownerEmail = owner;
    state.ownerName = 'Owner Account';
    state.customers = [{ id: 'CUS-EOD', name: job.customer, email: job.customerEmail, address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.dailyProgress = [];
    state.roofing.emails = [];
    state.roofing.safetySignoffs = [{ id: 'SF-EOD-1', woId: job.id, date: today, at: new Date().toISOString(), name: 'Test Contractor 1', role: 'Foreman', docs: ['Fall Protection Plan', 'Site Safety Plan'] }];
    state.invoices = [invoice];
    state.escrows = [escrow];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, job: JOB, invoice: INVOICE, escrow: ESCROW, owner: OWNER_EMAIL, today: todayISO() });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`[data-action="job-eod-open"][data-id="${WO}"]`, { timeout: 15_000 });
}

async function waitForToast(page, pattern) {
  const readToasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent || ''));
  const end = Date.now() + 6000;
  while (Date.now() < end) {
    const texts = await readToasts();
    if (texts.some((t) => pattern.test(t))) return texts;
    await page.waitForTimeout(150);
  }
  assert.fail(`Expected a toast matching ${pattern} but saw ${JSON.stringify(await readToasts())}`);
}

async function readJob(page) {
  return page.evaluate(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === id);
    const reports = (state.roofing?.dailyProgress || []).filter((r) => r && r.woId === id);
    const mails = (state.roofing?.emails || []).filter((m) => m && m.woId === id);
    return { w, reports, mails };
  }, { key: KEY, id: WO });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  // The pictures must be checked without reaching a real mailbox.
  await page.route('**/api/**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);

  await resetToSignin(page);
  await signInContractor(page);
  await seed(page);

  /* ---- The daily photos form opens from Crew tools, with the same camera. ---- */
  await page.locator(`[data-action="job-photos-open"][data-id="${WO}"]`).first().click();
  await page.waitForSelector('form[data-action="job-photos-save"]', { timeout: 10_000 });
  assert.equal(await page.getAttribute('#jp-camera', 'capture'), 'environment', 'The daily photos form does not open the camera on a phone.');
  assert.equal(await page.locator('#jp-photos').count(), 1, 'The daily photos form has no From your photos button.');
  await page.locator('form[data-action="job-photos-save"] [data-modal-close]').first().click();
  await page.waitForSelector('form[data-action="job-photos-save"]', { state: 'detached', timeout: 10_000 });
  console.log('Crew tools opens the daily photos form, and it opens the camera');

  /* ---- The customer update form uses the same camera button. ---- */
  await page.locator(`[data-action="job-customer-update-open"][data-id="${WO}"]`).first().click();
  await page.waitForSelector('form[data-action="job-customer-update-save"]', { timeout: 10_000 });
  assert.equal(await page.getAttribute('#cu-camera', 'capture'), 'environment', 'The customer update form does not open the camera on a phone.');
  assert.equal(await page.locator('#cu-photos').count(), 1, 'The customer update form has no From your photos button.');
  await page.setInputFiles('#cu-photos', { name: 'preview.png', mimeType: 'image/png', buffer: Buffer.from(OWNER_PHOTO, 'base64') });
  await page.waitForSelector('#cu-photo-preview img', { timeout: 10_000 });
  assert.equal(await page.locator('#cu-photo-preview img').count(), 1, 'A picture picked for the customer update does not show before sending.');
  await page.locator('#cu-photo-preview [data-picked-remove]').first().click();
  await page.waitForFunction(() => document.querySelectorAll('#cu-photo-preview img').length === 0, null, { timeout: 10_000 });
  console.log('a picture shows before it is sent, and can be taken back off');
  await page.locator('form[data-action="job-customer-update-save"] [data-modal-close]').first().click();
  await page.waitForSelector('form[data-action="job-customer-update-save"]', { state: 'detached', timeout: 10_000 });
  console.log('the customer update form opens the camera, like the end of day form');

  /* ---- The end of day option takes a date and pictures. ---- */
  const page1 = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(page1.includes('End of day progress'), 'The work order has no end of day progress option.');
  await page.locator(`[data-action="job-eod-open"][data-id="${WO}"]`).first().click();
  await page.waitForSelector('form[data-action="job-eod-save"]', { timeout: 10_000 });
  const form = (await page.locator('form[data-action="job-eod-save"]').innerText()).replace(/\s+/g, ' ');
  assert.ok(/date the pictures were taken/i.test(form), 'The end of day form does not ask for the picture date.');
  assert.equal(await page.locator('#eod-photo-date').count(), 1, 'The picture date field is missing.');
  assert.equal(await page.inputValue('#eod-photo-date'), todayISO(), 'The picture date does not start at today.');
  console.log('the work order has an end of day progress option with a photo date');

  assert.equal(await page.locator('#eod-camera').count(), 1, 'The end of day form has no camera button.');
  assert.equal(await page.getAttribute('#eod-camera', 'capture'), 'environment', 'The end of day picture button does not open the camera on a phone.');
  assert.equal(await page.locator('#eod-photos').count(), 1, 'The end of day form has no From your photos button.');
  await page.fill('#eod-pct', '40');
  await page.fill('#eod-photo-date', TAKEN);
  await page.setInputFiles('#eod-camera', {
    name: 'deck-finished.png',
    mimeType: 'image/png',
    buffer: Buffer.from(OWNER_PHOTO, 'base64'),
  });
  await page.waitForSelector('#eod-photo-preview img', { timeout: 10_000 });
  await page.fill('#eod-note', 'Finished the west slope and the ridge cap. Back tomorrow for the front.');
  await page.locator('form[data-action="job-eod-save"] button[type="submit"]').click();
  await page.waitForFunction(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.roofing?.dailyProgress || []).some((r) => r && r.woId === id && r.kind === 'eod');
  }, { key: KEY, id: WO }, { timeout: 15_000 });

  let out = await readJob(page);
  assert.equal(out.reports.length, 1, `The end of day progress filed ${out.reports.length} reports.`);
  const report = out.reports[0];
  assert.equal(report.kind, 'eod', `The report was filed as ${report.kind}.`);
  assert.equal(report.pct, 40, `The report saved ${report.pct}% instead of 40%.`);
  assert.equal(report.photoDate, TAKEN, `The report saved ${report.photoDate} as the day the pictures were taken.`);
  assert.equal((report.photosData || []).length, 1, `The report kept ${(report.photosData || []).length} pictures.`);
  assert.equal(report.by, 'Test Contractor 1', `The report was filed by ${report.by}.`);
  console.log('the picture date is saved on the day report, not today');

  /* ---- The pictures go to the office owner and the homeowner. ---- */
  assert.equal(out.mails.length, 2, `The end of day progress sent ${out.mails.length} emails.`);
  const ownerMail = out.mails.find((m) => m.to === OWNER_EMAIL);
  const customerMail = out.mails.find((m) => m.to === CUSTOMER_EMAIL);
  assert.ok(ownerMail, `The office owner did not get an email: ${out.mails.map((m) => m.to).join(', ')}`);
  assert.ok(customerMail, `The homeowner did not get an email: ${out.mails.map((m) => m.to).join(', ')}`);
  assert.ok(/progress-photo-1\.jpg/.test(ownerMail.attachmentName || ''), `The owner email has no picture attached: ${ownerMail.attachmentName}`);
  assert.ok(/progress-photo-1\.jpg/.test(customerMail.attachmentName || ''), `The customer email has no picture attached: ${customerMail.attachmentName}`);
  assert.equal(ownerMail.photoDate, TAKEN, 'The owner email does not keep the picture date.');
  assert.ok(ownerMail.body.includes(TAKEN_LABEL) && customerMail.body.includes(TAKEN_LABEL), `The emails do not say the day the pictures were taken: ${ownerMail.body.slice(0, 200)}`);
  assert.ok(ownerMail.body.includes('40%') && customerMail.body.includes('40%'), 'The emails do not say the progress.');
  assert.ok(customerMail.body.includes(`#/customer-progress/${WO}`), `The end of day email does not carry the progress link: ${customerMail.body.slice(0, 300)}`);
  console.log('the pictures are emailed to the owner and the homeowner with the picture date');

  const shown = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(shown.includes('Photos taken') && shown.includes(TAKEN_LABEL), `The work order does not show the picture date: ${shown.slice(0, 400)}`);
  console.log('the work order shows the day the pictures were taken');

  /* ---- The daily log keeps the copy of the email, for both sides. ---- */
  const logCopy = await page.evaluate((id) => {
    const fold = document.querySelector(`#eod-email-${CSS.escape(id)}`);
    if (!fold) return null;
    const summary = fold.querySelector('summary')?.textContent || '';
    fold.open = true;
    return { summary, text: fold.textContent || '' };
  }, report.id);
  assert.ok(logCopy, 'The daily log has no copy of the email.');
  assert.ok(/Copy of the email sent/i.test(logCopy.summary), `The daily log copy is called ${logCopy.summary}.`);
  assert.ok(logCopy.text.includes(OWNER_EMAIL), 'The daily log copy does not show the office owner address.');
  assert.ok(logCopy.text.includes(CUSTOMER_EMAIL), 'The daily log copy does not show the homeowner address.');
  assert.ok(logCopy.text.includes(TAKEN_LABEL), 'The daily log copy does not show the day the pictures were taken.');
  assert.ok(/progress-photo-1\.jpg/.test(logCopy.text), 'The daily log copy does not show the picture attached.');
  console.log('the daily log keeps the copy of the email sent to both sides');

  /* ---- Fixing the same day with new pictures replaces the email. ---- */
  await page.locator(`[data-action="job-eod-open"][data-id="${WO}"]`).first().click();
  await page.waitForSelector('form[data-action="job-eod-save"]', { timeout: 10_000 });
  await page.fill('#eod-pct', '60');
  await page.fill('#eod-photo-date', TAKEN);
  await page.fill('#eod-note', 'Went back up and fixed the west corner. Ridge cap pictures added.');
  await page.setInputFiles('#eod-photos', [
    { name: 'corner-1.png', mimeType: 'image/png', buffer: Buffer.from(OWNER_PHOTO, 'base64') },
    { name: 'corner-2.png', mimeType: 'image/png', buffer: Buffer.from(OWNER_PHOTO, 'base64') },
  ]);
  await page.locator('form[data-action="job-eod-save"] button[type="submit"]').click();
  await page.waitForFunction(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const r = (state.roofing?.dailyProgress || []).find((x) => x && x.woId === id && x.kind === 'eod');
    return r && (r.photosData || []).length === 2;
  }, { key: KEY, id: WO }, { timeout: 15_000 });
  out = await readJob(page);
  assert.equal(out.reports.length, 1, `Fixing the day filed ${out.reports.length} reports.`);
  assert.equal((out.reports[0].photosData || []).length, 2, `Fixing the day kept ${(out.reports[0].photosData || []).length} pictures.`);
  assert.equal(out.reports[0].photoDate, TAKEN, `Fixing the day moved the picture date to ${out.reports[0].photoDate}.`);
  assert.equal(out.reports[0].pct, 60, `Fixing the day kept ${out.reports[0].pct}% instead of 60%.`);
  assert.equal(out.mails.length, 2, `Fixing the day left ${out.mails.length} emails instead of replacing the two.`);
  const fixedOwner = out.mails.find((m) => m.to === OWNER_EMAIL);
  const fixedCustomer = out.mails.find((m) => m.to === CUSTOMER_EMAIL);
  assert.ok(fixedOwner && fixedCustomer, 'The fixed day did not keep an email for each side.');
  [fixedOwner, fixedCustomer].forEach((m) => {
    assert.ok(/progress-photo-2\.jpg/.test(m.attachmentName || ''), `The fixed email does not attach the new pictures: ${m.attachmentName}`);
    assert.ok(m.body.includes('Ridge cap pictures added'), `The fixed email does not carry the new note: ${m.body.slice(0, 160)}`);
    assert.ok(m.revisedAt, 'The fixed email is not marked as updated.');
  });
  console.log('fixing the day replaces the email and sends the new pictures');

  const fixedCopy = await page.evaluate((id) => {
    const blocks = [...document.querySelectorAll('details')].filter((d) => String(d.id || '').startsWith('eod-email-'));
    const fold = document.getElementById(`eod-email-${id}`);
    if (fold) fold.open = true;
    return { count: blocks.length, text: fold ? fold.textContent || '' : '' };
  }, out.reports[0].id);
  assert.equal(fixedCopy.count, 1, `The daily log shows ${fixedCopy.count} email copies for the day.`);
  assert.ok(/progress-photo-2\.jpg/.test(fixedCopy.text), 'The daily log copy still shows the old pictures.');
  assert.ok(!/progress-photo-(3|4)\.jpg/.test(fixedCopy.text), 'The daily log copy lists pictures the crew never sent.');
  assert.ok(/Updated/.test(fixedCopy.text), 'The daily log copy is not marked as updated.');
  console.log('the daily log copy is replaced by the new email');

  /* ---- A date that has not happened yet is refused. ---- */
  await page.locator(`[data-action="job-eod-open"][data-id="${WO}"]`).first().click();
  await page.waitForSelector('form[data-action="job-eod-save"]', { timeout: 10_000 });
  await page.fill('#eod-pct', '50');
  await page.fill('#eod-photo-date', shiftDay(1));
  await page.setInputFiles('#eod-photos', {
    name: 'tomorrow.png',
    mimeType: 'image/png',
    buffer: Buffer.from(OWNER_PHOTO, 'base64'),
  });
  let refused = await page.evaluate(() => {
    const date = document.querySelector('#eod-photo-date');
    return { overflow: Boolean(date?.validity?.rangeOverflow), value: date?.value };
  });
  assert.ok(refused.overflow, `The picture date accepted ${refused.value}, a day that has not happened yet.`);
  await page.locator('form[data-action="job-eod-save"] button[type="submit"]').click();
  await page.waitForTimeout(800);
  out = await readJob(page);
  assert.equal(out.reports.length, 1, 'A future picture date filed another report.');
  assert.equal(out.mails.length, 2, 'A future picture date sent more emails.');
  console.log('a picture date in the future is refused');

  /* ---- A date before the job started is refused too. ---- */
  await page.fill('#eod-photo-date', STARTED);
  await page.setInputFiles('#eod-photos', {
    name: 'before.png',
    mimeType: 'image/png',
    buffer: Buffer.from(OWNER_PHOTO, 'base64'),
  });
  refused = await page.evaluate(() => {
    const date = document.querySelector('#eod-photo-date');
    return { underflow: Boolean(date?.validity?.rangeUnderflow), value: date?.value };
  });
  assert.ok(refused.underflow, `The picture date accepted ${refused.value}, before the job started.`);
  out = await readJob(page);
  assert.equal(out.reports[0].photoDate, TAKEN, 'A date before the job started replaced the picture date.');
  assert.equal(out.reports.length, 1, 'A date before the job started filed another report.');
  console.log('a picture date before the job started is refused');

  /* ---- The homeowner's portal keeps their own copy, without the office. ---- */
  await page.evaluate(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.auth = { ...(state.auth || {}), signedOut: false, onboarded: true, email };
    state.profile = { ...(state.profile || {}), email, name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: OWNER_EMAIL });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer-progress/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const homeCopy = await page.evaluate((id) => {
    const fold = document.querySelector(`#customer-eod-email-${CSS.escape(id)}`);
    if (!fold) return null;
    fold.open = true;
    return { summary: fold.querySelector('summary')?.textContent || '', text: fold.textContent || '' };
  }, report.id);
  assert.ok(homeCopy, 'The homeowner portal has no copy of the email.');
  assert.ok(/Copy of the email you were sent/i.test(homeCopy.summary), `The homeowner copy is called ${homeCopy.summary}.`);
  assert.ok(homeCopy.text.includes(CUSTOMER_EMAIL), 'The homeowner copy does not show their own address.');
  assert.ok(!homeCopy.text.includes(OWNER_EMAIL), 'The homeowner can see the office owner address.');
  assert.ok(/progress-photo-1\.jpg/.test(homeCopy.text), 'The homeowner copy does not show the picture attached.');
  assert.ok(/progress-photo-2\.jpg/.test(homeCopy.text), 'The homeowner copy still shows the old pictures.');
  console.log('the homeowner portal keeps their own copy of the email');

  /* ---- The homeowner takes the photo, and asks about a picture. ---- */
  await page.evaluate(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'customer';
    state.customerSession = email;
    state.staffSession = '';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
    state.profile = { ...(state.profile || {}), email, name: 'Priya Endofday' };
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: CUSTOMER_EMAIL });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer-progress/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#customer-message form[data-action="crew-chat-send"]', { timeout: 15_000 });
  assert.equal(await page.getAttribute('#customer-message #cc-photo', 'capture'), 'environment', 'The homeowner reply box does not open the camera.');
  assert.equal(await page.locator('#customer-message #cc-photo-file').count(), 1, 'The homeowner has no From your photos button.');
  const ask = page.locator('[data-action="cust-ask-photo"]').first();
  assert.ok(await page.locator('[data-action="cust-ask-photo"]').count(), 'The progress page has no Ask about these pictures button.');
  await ask.click();
  const asked = await page.inputValue('#customer-message #cc-body');
  assert.ok(/^About the pictures from /.test(asked), `Ask about these pictures filled ${asked}.`);
  console.log('the homeowner can take the photo, and ask about a picture');

  console.log(`End of day progress check passed on ${TARGET}`);
} finally {
  await browser.close();
}
