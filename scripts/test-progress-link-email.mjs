// The homeowner's progress link carries the copy of the picture email they were
// sent, and a corrected day replaces that copy on the link. Runs a real browser
// against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'TrialAccess2026';
const RUN = Date.now();
const WO = `WO-SHARE-${RUN}`;
const REPORT = `PR-SHARE-${RUN}`;
const OWNER_EMAIL = 'owner@example.com';
const CUSTOMER = 'Sasha Sharelink';
const CUSTOMER_EMAIL = `sasha.share.${RUN}@tigerstriped.ca`;
const PHOTO = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const now = Date.now();
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const albertaDay = (ms) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const TAKEN = albertaDay(now - 864e5);
const TAKEN_LABEL = `${MONTHS[Number(TAKEN.slice(5, 7)) - 1]} ${Number(TAKEN.slice(8, 10))}, ${TAKEN.slice(0, 4)}`;
const TAKEN_LONG = new Date(`${TAKEN}T12:00:00Z`).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

const JOB = {
  id: WO,
  customer: CUSTOMER,
  customerEmail: CUSTOMER_EMAIL,
  address: '12 Share Way',
  city: 'Calgary',
  postal: 'T2P 5S1',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 80,
  areaSqft: 3600,
  roofType: 'gable',
  wastePct: 5,
  estimate: 22000,
  status: 'awarded',
  createdAt: new Date(now - 6 * 864e5).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Progress link test. No real work or money.',
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  permits: [],
  safetySignoffs: [],
  auction: {
    status: 'closed',
    manualPricing: true,
    pricingUnit: 'bundle',
    reservePerBundle: 80,
    ceilingPerBundle: 110,
    listedPerBundle: 100,
    postedAt: new Date(now - 4 * 864e5).toISOString(),
    endsAt: new Date(now - 3 * 864e5).toISOString(),
    bids: [],
    winnerId: 'C-TEST-01',
    watchers: [],
  },
};
const REPORT_ROW = {
  id: REPORT,
  woId: WO,
  contractorId: 'C-TEST-01',
  by: 'Test Contractor 1',
  kind: 'eod',
  pct: 45,
  bundles: 30,
  photos: ['share-1.png'],
  photosData: [`data:image/png;base64,${PHOTO}`],
  note: 'Finished the east slope and swept the yard.',
  photoDate: TAKEN,
  at: new Date(now - 23 * 36e5).toISOString(),
};
const mails = () => [
  {
    id: `MAIL-OWNER-${RUN}`,
    key: `${WO}|eod-owner|${TAKEN}`,
    woId: WO,
    step: 'eod-progress',
    stepLabel: 'End of day progress',
    reportId: REPORT,
    to: OWNER_EMAIL,
    customer: 'Tiger Striped office',
    subject: `End of day progress — ${WO} · 12 Share Way`,
    body: `Hi Owner,\n\nThe crew filed the end of day progress on ${WO} at 12 Share Way.\n\nPhotos taken: ${TAKEN_LABEL}\nProgress: 45% of the job\n1 picture taken ${TAKEN_LABEL} attached to this email, and saved on the work order and in the homeowner's portal.\n\nTiger Striped\n12 Share Way, Calgary, AB · job ${WO}`,
    at: new Date(now - 23 * 36e5).toISOString(),
    by: 'Test Contractor 1',
    photoDate: TAKEN,
    photos: ['share-1.png'],
    attachmentName: 'progress-photo-1.jpg',
    simulated: true,
  },
  {
    id: `MAIL-CUSTOMER-${RUN}`,
    key: `${WO}|eod-customer|${TAKEN}`,
    woId: WO,
    step: 'eod-progress',
    stepLabel: 'End of day progress',
    reportId: REPORT,
    to: CUSTOMER_EMAIL,
    customer: CUSTOMER,
    subject: `Progress on your job at 12 Share Way · ${TAKEN_LABEL}`,
    body: `Hi Sasha,\n\nHere is the end of day progress on your roofing job at 12 Share Way.\n\nPhotos taken: ${TAKEN_LABEL}\nProgress: 45% of the job\n1 picture taken ${TAKEN_LABEL} attached to this email, and saved on the work order and in the homeowner's portal.\nToday's note: Finished the east slope and swept the yard.\n\nTiger Striped\n12 Share Way, Calgary, AB · job ${WO}`,
    at: new Date(now - 23 * 36e5).toISOString(),
    by: 'Test Contractor 1',
    photoDate: TAKEN,
    photos: ['share-1.png'],
    attachmentName: 'progress-photo-1.jpg',
    simulated: true,
  },
];

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(400);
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

async function signInSales(page) {
  await page.locator('[data-action="signin-role"][data-id="sales"]').click();
  await page.fill('#si-email', 'test.sales1@tigerstriped.ca');
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.role === 'sales' && state.auth?.signedOut === false;
  }, KEY, { timeout: 15_000 });
}

async function seed(page) {
  await page.evaluate(({ key, job, report, mails: list, customer, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.customers = [...(state.customers || []).filter((c) => String(c.email || '').toLowerCase() !== email.toLowerCase()), { id: 'CUS-SHARE', name: customer, email, address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.dailyProgress = [report];
    state.roofing.emails = list;
    state.roofing.safetySignoffs = [];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, job: JOB, report: REPORT_ROW, mails: mails(), customer: CUSTOMER, email: CUSTOMER_EMAIL });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector(`[data-action="job-share"][data-id="${WO}"]`, { timeout: 15_000 });
}

async function shareLink(page) {
  await page.locator(`[data-action="job-share"][data-id="${WO}"]`).first().click();
  await page.waitForFunction(() => {
    const input = document.getElementById('share-url');
    return Boolean(input && /\/share\?t=/.test(input.value));
  }, null, { timeout: 15_000 });
  return page.inputValue('#share-url');
}

async function openShare(page, url) {
  await page.goto('about:blank');
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForFunction(() => [...document.querySelectorAll('.card h2')].some((h) => /The email you were sent/i.test(h.textContent || '')), null, { timeout: 15_000 });
  return page.evaluate(() => {
    const card = [...document.querySelectorAll('.card')].find((c) => /The email you were sent/i.test(c.querySelector('h2')?.textContent || ''));
    return card ? card.textContent || '' : '';
  });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  /* Keep the seeded local workspace in charge: the share link is published from
     it. Server workspace pulls would replace the corrected copy with the older
     copy pushed on the first open. Login and share calls still reach the server. */
  await page.route('**/api/**', (route) => {
    const pathName = new URL(route.request().url()).pathname;
    if (pathName === '/api/state' || pathName === '/api/rows') return route.abort();
    return route.continue();
  });
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);

  await resetToSignin(page);
  await signInSales(page);
  /* The public share link is created on the office server, so this browser
     needs an office session beside the local trial sign-in. The gate's preview
     server uses the known preview owner login. */
  const officeLogin = await page.evaluate(async () => {
    const r = await fetch('/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'gutterwatermouse@gmail.com', password: 'CheckAllPreview2026!' })
    });
    return r.status;
  }).catch(() => 0);
  if (officeLogin !== 200) {
    await page.evaluate(async () => {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'gutterwatermouse@gmail.com', password: 'CheckAllPreview2026!' })
      });
      return r.status;
    }).catch(() => 0);
  }
  await seed(page);

  /* ---- The progress link shows the email the homeowner was sent. ---- */
  let url = await shareLink(page);
  assert.ok(/\/share\?t=[a-z0-9]{6,32}$/.test(url), `The progress link is not a share link: ${url}`);
  let card = await openShare(page, url);
  assert.ok(card.includes('Finished the east slope'), `The link does not show the note from the email: ${card.slice(0, 300)}`);
  assert.ok(card.includes(TAKEN_LONG), `The link does not show the day the pictures were taken: ${card.slice(0, 200)}`);
  assert.ok(card.includes('progress-photo-1.jpg'), 'The link does not show the picture attached to the email.');
  assert.ok(!card.includes(OWNER_EMAIL), 'The link shows the office owner address.');
  console.log('the progress link shows the email the homeowner was sent');

  /* ---- A corrected day replaces the copy on the same link. ---- */
  await page.evaluate(({ key, report, note, mailBody }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const r = (state.roofing?.dailyProgress || []).find((x) => x && x.id === report);
    if (r) {
      r.note = note;
      r.photos = ['share-1.png', 'share-2.png'];
      r.photosData = [r.photosData[0], r.photosData[0]];
    }
    const mail = (state.roofing?.emails || []).find((m) => m && m.reportId === report && m.to !== 'owner@example.com');
    if (mail) {
      mail.body = mailBody;
      mail.photos = ['share-1.png', 'share-2.png'];
      mail.attachmentName = 'progress-photo-1.jpg, progress-photo-2.jpg';
      mail.revisedAt = new Date().toISOString();
    }
    localStorage.setItem(key, JSON.stringify(state));
  }, {
    key: KEY,
    report: REPORT,
    note: 'Went back up, fixed the ridge and took two new pictures.',
    mailBody: `Hi Sasha,\n\nHere is the end of day progress on your roofing job at 12 Share Way.\n\nPhotos taken: ${TAKEN_LABEL}\nProgress: 60% of the job\n2 pictures taken ${TAKEN_LABEL} attached to this email, and saved on the work order and in the homeowner's portal.\nToday's note: Went back up and fixed the ridge.\n\nTiger Striped\n12 Share Way, Calgary, AB · job ${WO}`,
  });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const againUrl = await shareLink(page);
  assert.equal(againUrl, url, `Pressing the progress link again made a new link: ${againUrl}`);
  card = await openShare(page, againUrl);
  assert.ok(card.includes('fixed the ridge'), `The link still shows the old copy: ${card.slice(0, 300)}`);
  assert.ok(!card.includes('Finished the east slope'), 'The link still keeps the old note.');
  assert.ok(card.includes('progress-photo-2.jpg'), 'The link still shows the old pictures.');
  assert.ok(/updated/i.test(card), 'The link does not say the copy was updated.');
  console.log('a corrected day replaces the copy on the same progress link');

  console.log(`Progress link email check passed on ${TARGET}`);
} finally {
  await browser.close();
}
