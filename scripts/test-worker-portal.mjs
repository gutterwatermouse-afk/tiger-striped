// A crew login gets its own Tiger Striped portal: the customer-side view of the
// job, TradeSbook, the market and more, while the office money stays closed.
// Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const WO = `WO-CREW-${RUN}`;
const CREW_EMAIL = `crew.portal.${RUN}@tigerstriped.ca`;
const CUSTOMER = 'Cara Crewportal';
const CUSTOMER_EMAIL = `cara.crew.${RUN}@tigerstriped.ca`;
const now = Date.now();
const TODAY = new Date(now).toISOString().slice(0, 10);

const JOB = {
  id: WO,
  customer: CUSTOMER,
  customerEmail: CUSTOMER_EMAIL,
  address: '12 Crew Portal Way',
  city: 'Calgary',
  postal: 'T2P 7C1',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 80,
  areaSqft: 3800,
  roofType: 'gable',
  wastePct: 5,
  estimate: 24000,
  status: 'awarded',
  createdAt: new Date(now - 6 * 864e5).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Crew portal test.',
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  crewChat: [],
  permits: [],
  safetySignoffs: [],
  contract: { signedAt: new Date(now - 5 * 864e5).toISOString(), signedBy: CUSTOMER },
  contractorContract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: 'Test Contractor 1', contractorId: 'C-TEST-01' },
  auction: { status: 'closed', manualPricing: true, pricingUnit: 'bundle', bids: [], winnerId: 'C-TEST-01', awardedAt: new Date(now - 3 * 864e5).toISOString(), endsAt: new Date(now - 3 * 864e5).toISOString() },
};
const WO2 = `WO-CREW2-${RUN}`;
const JOB2 = Object.assign({}, JOB, {
  id: WO2,
  address: '18 Second Crew Way',
  postal: 'T2P 7C2',
  installed: { 'SKU-2': 40 },
  contract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: CUSTOMER },
  auction: { ...JOB.auction, awardedAt: new Date(now - 2 * 864e5).toISOString() },
});
const JOB3 = Object.assign({}, JOB, {
  id: `WO-CREW3-${RUN}`,
  address: '2471 Riverside Avenue Northwest',
  postal: 'T2P 7C3',
  installed: { 'SKU-3': 20 },
  contract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: CUSTOMER },
  auction: { ...JOB.auction, awardedAt: new Date(now - 1.5 * 864e5).toISOString() },
});
const JOB4 = Object.assign({}, JOB, {
  id: `WO-CREW4-${RUN}`,
  address: '9 Fourth Street Southwest',
  postal: 'T2P 7C4',
  installed: { 'SKU-4': 60 },
  contract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: CUSTOMER },
  auction: { ...JOB.auction, awardedAt: new Date(now - 1 * 864e5).toISOString() },
});
const JOB5 = Object.assign({}, JOB, {
  id: `WO-CREW5-${RUN}`,
  address: '1620 Edmonton Trail Northeast',
  postal: 'T2P 7C5',
  installed: { 'SKU-5': 30 },
  contract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: CUSTOMER },
  auction: { ...JOB.auction, awardedAt: new Date(now - 0.75 * 864e5).toISOString() },
});
const JOB6 = Object.assign({}, JOB, {
  id: `WO-CREW6-${RUN}`,
  address: '7 Sixth Street Southwest',
  postal: 'T2P 7C6',
  installed: { 'SKU-6': 70 },
  contract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: CUSTOMER },
  auction: { ...JOB.auction, awardedAt: new Date(now - 0.5 * 864e5).toISOString() },
});
/* Six jobs on the board, so the phone check proves the portal still fits with
   a full week of work on it, not just the first two jobs. */
const JOBS = [JOB, JOB2, JOB3, JOB4, JOB5, JOB6];

async function waitForApp(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app .shell, #app .auth-shell')), null, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(600);
}

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('tsf-demo-store');
      request.onsuccess = resolve;
      request.onerror = resolve;
      request.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15_000 });
  await page.locator('[data-action="signin-role"][data-id="contractor"]').click();
  await page.fill('#si-email', 'test.contractor1@tigerstriped.ca');
  await page.fill('#si-password', 'TrialAccess2026');
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.role === 'contractor' && state.auth?.signedOut === false;
  }, KEY, { timeout: 20_000 });
  await page.evaluate(({ key, email, jobs, today }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.ownerEmail = 'owner@example.com';
    const session = String(state.staffSession || state.auth?.email || 'test.contractor1@tigerstriped.ca').toLowerCase();
    state.role = 'worker';
    state.staffSession = session;
    state.staffContractorId = 'C-TEST-01';
    state.auth = { ...(state.auth || {}), email: session, signedOut: false, onboarded: true, loginDue: false };
    state.profile = { ...(state.profile || {}), email: session, name: 'Crew Portal Tester' };
    state.staffAccounts = [{ email: session, name: 'Crew Portal Tester', role: 'worker', refId: 'C-TEST-01', crew: 'Crew A' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = jobs;
    state.roofing.contractors = [{ id: 'C-TEST-01', name: 'Test Contractor 1', company: 'Test Roofing', rate: 90, trades: ['roofing'], crews: ['Crew A'], region: 'Calgary' }];
    state.roofing.safetySignoffs = jobs.map((job, i) => ({ id: `SF-CREW-${i + 1}`, woId: job.id, date: today, at: new Date().toISOString(), name: 'Crew Portal Tester', role: 'Foreman', docs: ['Fall Protection Plan'] }));
    state.roofing.dailyProgress = [];
    state.roofing.emails = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: CREW_EMAIL, jobs: JOBS, today: TODAY });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-portal', { timeout: 15_000 });

  /* ---- The crew portal lists the customer-side tools and the market. ---- */
  const portal = (await page.locator('#crew-portal').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Your Tiger Striped(?: worker)? portal/i.test(portal), `The crew portal card is called ${portal.slice(0, 160)}.`);
  for (const href of ['#/today', '#/tradesbook', '#/market', '#/map', '#/auctions']) {
    assert.ok(await page.locator(`#crew-portal a[href="${href}"]`).count(), `The crew portal has no ${href} link.`);
  }
  for (const job of JOBS) {
    for (const [hash, label] of [[`#/customer-progress/${job.id}`, 'Customer progress'], [`#/customer-documents/${job.id}`, 'Customer documents'], [`#/customer-contracts/${job.id}`, 'Contracts']]) {
      assert.equal(await page.locator(`#crew-portal a[href="${hash}"]`).count(), 1, `The crew portal has no ${label} link for ${job.id}.`);
    }
  }
  console.log('the crew portal lists the customer pages, TradeSbook, the market and the job map, with the customer links for every job');

  /* ---- The pages open for a crew login, not bounce back to #/crew. ---- */
  for (const [hash, marker] of [['#/market', /Tiger Market/i], ['#/tradesbook', /TradeSbook/i], ['#/today', /Today/i], [`#/customer-progress/${WO}`, /Customer progress/i], [`#/customer-documents/${WO}`, /Documents/i]]) {
    await page.goto('about:blank');
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    const at = await page.evaluate(() => location.hash);
    assert.ok(at.startsWith(hash.split('/').slice(0, 2).join('/')), `The crew login was sent to ${at} instead of ${hash}.`);
    const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
    assert.ok(marker.test(text), `${hash} did not open for the crew login: ${text.slice(0, 200)}`);
  }
  console.log('the market, TradeSbook, Today and the customer pages open for a crew login');

  /* ---- On a phone with six jobs, the portal still fits and every job keeps
     its own customer links; then the crew sees the same progress page and
     figure the homeowner sees. ---- */
  for (const width of [390, 375, 360]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    await page.waitForSelector('#crew-portal', { timeout: 15_000 });
    const fit = await page.evaluate(() => {
      const rows = document.querySelector('#crew-portal-jobs');
      return {
        page: document.documentElement.scrollWidth - window.innerWidth,
        rows: rows ? rows.scrollWidth - rows.clientWidth : 0
      };
    });
    assert.ok(fit.page <= 1, `With ${JOBS.length} jobs the crew portal runs ${fit.page}px off a ${width}px phone screen.`);
    assert.ok(fit.rows <= 1, `The customer links for ${JOBS.length} jobs run ${fit.rows}px past the card on a ${width}px phone.`);
    assert.equal(await page.locator('#crew-portal-jobs > div').count(), JOBS.length + 1, `On a ${width}px phone the crew portal does not list all ${JOBS.length} jobs.`);
    const listed = (await page.evaluate(() => (document.querySelector('#crew-portal-jobs')?.textContent || '').replace(/\s+/g, ' ')));
    for (const job of JOBS) {
      assert.ok(listed.includes(job.address), `On a ${width}px phone ${job.id} is missing its address.`);
      for (const [hash, label] of [[`#/customer-progress/${job.id}`, 'Customer progress'], [`#/customer-documents/${job.id}`, 'Customer documents'], [`#/customer-contracts/${job.id}`, 'Contracts']]) {
        const link = page.locator(`#crew-portal a[href="${hash}"]`);
        assert.equal(await link.count(), 1, `On a ${width}px phone the crew portal has no ${label} link for ${job.id}.`);
        assert.ok(await link.isVisible(), `On a ${width}px phone the ${label} link for ${job.id} is hidden.`);
        const box = await link.boundingBox();
        assert.ok(box && box.x > -1 && box.x + box.width <= width + 1, `On a ${width}px phone the ${label} link for ${job.id} sits off the screen.`);
      }
    }
    assert.equal(await page.locator('#crew-portal-jobs a').count(), JOBS.length * 3, `With ${JOBS.length} jobs the crew portal lists the wrong number of customer links.`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  console.log(`on 390px, 375px and 360px phones ${JOBS.length} jobs fit and each keeps its own customer progress, document and contract links`);

  const phoneProgress = async (jobId) => {
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/customer-progress/${jobId}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    /* The phone shell paints the page inside its own scroll pane, so the text is
       read from the view itself rather than the body. */
    return (await page.evaluate(() => (document.querySelector('#app .view')?.textContent || '').replace(/\s+/g, ' ')));
  };
  const crewView = await phoneProgress(WO2);
  assert.ok(crewView.includes(JOB2.address), `The crew cannot open ${WO2} on a phone.`);
  const crewPct = (crewView.match(/(\d+)% complete/) || [])[1];
  assert.ok(crewPct, `The crew's page for ${WO2} shows no progress figure.`);
  await page.evaluate(({ key, email, jobs, name }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'customer';
    state.customerSession = email;
    state.staffSession = '';
    state.staffContractorId = null;
    state.auth = { ...(state.auth || {}), signedOut: false, onboarded: true, loginDue: false, email };
    state.profile = { ...(state.profile || {}), email, name };
    state.customers = [{ id: 'CUS-CREW', name, email, phone: '403-555-0199', address: jobs[0].address, city: jobs[0].city, postal: jobs[0].postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = jobs;
    state.roofing.dailyProgress = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: CUSTOMER_EMAIL, jobs: JOBS, name: CUSTOMER });
  const customerView = await phoneProgress(WO2);
  assert.ok(customerView.includes(JOB2.address), `The customer cannot open ${WO2} on a phone.`);
  assert.ok(customerView.includes(`${crewPct}% complete`), `The crew sees ${crewPct}% on ${WO2} and the customer sees a different figure.`);
  console.log('on a phone the crew opens the same progress page and sees the same figure as the customer');

  console.log(`Crew portal check passed on ${TARGET}`);
} finally {
  await browser.close();
}
