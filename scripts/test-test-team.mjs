// The support team the office can hand out: five contractors and five sales
// associates, all with one password. This signs in every account, then proves a
// bid is priced per bundle, and a crew log saves both bundles and job progress
// once per day.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'TrialAccess2026';
const BID_JOB = `WO-TEST-BID-${Date.now()}`;

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}

/* The office keeps its big lists in IndexedDB, so read the job and invoice
   parts back and merge them into the small quick copy. */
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
            get.onsuccess = () => resolve(get.result || null);
            get.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1200);
      } catch { resolve(null); }
    });
    const workOrders = await part('part:workOrders');
    const customers = await part('part:customers');
    const invoices = await part('part:invoices');
    state.roofing = { ...(state.roofing || {}), workOrders: Array.isArray(workOrders) ? workOrders : (state.roofing?.workOrders || []) };
    if (Array.isArray(customers) && !(state.customers || []).length) state.customers = customers;
    if (Array.isArray(invoices) && !(state.invoices || []).length) state.invoices = invoices;
    return state;
  }, KEY);
}

async function waitForState(page, check, what, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const state = await readState(page);
    if (check(state)) return state;
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${what}`);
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
  /* A hash-only navigation does not reload the document, so the old in-memory
     company would survive and write its roster back. Leave the page first. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15_000 });
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.staffAccounts || []).filter((a) => a && a.testAccount).length === 10;
  }, KEY, { timeout: 15_000 });
}

async function signIn(page, account) {
  await page.locator(`[data-action="signin-role"][data-id="${account.role}"]`).click();
  await page.fill('#si-email', account.email);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
  }, { key: KEY, email: account.email.toLowerCase() }, { timeout: 15_000 });
  const signed = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      role: state.role,
      email: String(state.auth?.email || '').toLowerCase(),
      contractorId: state.staffContractorId || '',
      signedOut: state.auth?.signedOut,
      testTeam: state.testTeam,
    };
  }, KEY);
  assert.equal(signed.role, account.role, `${account.email} signed in as ${signed.role}.`);
  assert.equal(signed.email, account.email.toLowerCase(), `${account.email} did not stick in the session.`);
  assert.equal(signed.signedOut, false, `${account.email} is still marked signed out.`);
  assert.equal(signed.testTeam, true, 'The test team flag is missing from the company.');
  assert.equal(signed.contractorId, account.refId, `${account.email} opened the wrong partner record.`);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await waitForApp(page);

  await resetToSignin(page);
  const accounts = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.staffAccounts || [])
      .filter((a) => a && a.testAccount)
      .map((a) => ({ email: a.email, role: a.role, refId: a.refId, name: a.name }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }, KEY);
  assert.equal(accounts.filter((a) => a.role === 'contractor').length, 5, 'There are not five test contractors.');
  assert.equal(accounts.filter((a) => a.role === 'sales').length, 5, 'There are not five test sales associates.');
  assert.ok(accounts.every((a) => /^test\.(contractor|sales)[1-5]@tigerstriped\.ca$/.test(a.email)), `An unexpected test login is on the roster: ${accounts.map((a) => a.email).join(', ')}`);

  for (const account of accounts) {
    await resetToSignin(page);
    await signIn(page, account);
    console.log(`signed in ${account.role} ${account.email}`);
  }

  // One contractor places and revises a bid on a known job.
  await resetToSignin(page);
  const contractor = accounts.find((a) => a.role === 'contractor' && a.refId === 'C-TEST-01');
  assert.ok(contractor, 'The first test contractor is missing.');
  await signIn(page, contractor);

  await page.evaluate(({ key, jobId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const now = Date.now();
    const firstBundle = 100;
    const job = {
      id: jobId,
      customer: 'Bid Test Customer',
      address: '12 Bid Test Street',
      city: 'Calgary',
      trade: 'roofing',
      product: 'Asphalt shingles',
      colour: 'Charcoal',
      bundles: firstBundle,
      areaSqft: 5000,
      roofType: 'gable',
      wastePct: 5,
      status: 'open',
      createdAt: new Date(now).toISOString(),
      createdBy: 'Test Sales 1',
      soldBy: 'Test Sales 1',
      notes: 'Bid test job. No real work or money.',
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
        postedAt: new Date(now).toISOString(),
        endsAt: new Date(now + 6 * 60 * 60 * 1000).toISOString(),
        listedPerBundle: 100,
        reservePerBundle: 80,
        bids: [],
        winnerId: null,
        watchers: [],
      },
    };
    state.roofing = state.roofing || {};
    state.roofing.workOrders = (state.roofing.workOrders || []).filter((w) => w && w.id !== jobId);
    state.roofing.workOrders.push(job);
    /* The demo data seeds three progress notes into any empty company. Keep a
       note for the job it belongs to so it does not attach those sample notes
       to this test job. */
    state.roofing.dailyProgress = [
      { id: 'KEEP-OTHER-JOB', woId: 'OTHER-JOB', contractorId: 'C-TEST-01', pct: 1, photos: [], photosData: [], note: 'Existing demo note for another job.', at: new Date(now - 2 * 86400000).toISOString() },
    ];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, jobId: BID_JOB });

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${BID_JOB}`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector(`[data-action="bid-open"][data-id="${BID_JOB}"]`, { timeout: 15_000 });
  await page.locator(`[data-action="bid-open"][data-id="${BID_JOB}"]`).first().click();
  await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  await page.fill('#bid-amount', '85');
  await page.fill('#bid-crew', '4');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  let state = await waitForState(page, (s2) => {
    const job = (s2.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
    return Boolean(job?.auction?.bids?.length);
  }, 'the bid to save');

  let bidState = (() => {
    const job = (state.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
    const contractor = (state.roofing?.contractors || []).find((c) => c.id === 'C-TEST-01');
    return { bids: job?.auction?.bids || [], walletBalance: contractor?.walletBalance, bidFeesPaid: contractor?.bidFeesPaid };
  })();
  assert.equal(bidState.bids.length, 1, `Expected one bid, got ${bidState.bids.length}.`);
  assert.equal(bidState.bids[0].contractorId, 'C-TEST-01', 'The bid is filed against the wrong partner.');
  assert.equal(bidState.bids[0].perBundle, 85, `The bid per bundle is ${bidState.bids[0].perBundle}, not 85.`);
  assert.equal(bidState.bids[0].amount, 8500, `The bid amount is ${bidState.bids[0].amount}, not 85 x 100.`);
  assert.equal(bidState.bids[0].feePaid, 8.93, `The first bid fee is ${bidState.bids[0].feePaid}, not 8.50 + 5% GST.`);
  assert.equal(bidState.walletBalance, 491.07, `The first bid left ${bidState.walletBalance} in funds, not 491.07.`);
  assert.equal(bidState.bidFeesPaid, 8.93, `The partner has paid ${bidState.bidFeesPaid} in bid fees, not 8.93.`);
  // Award it to the first contractor, then log a day of bundles and progress.
  const awardJob = (state.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
  assert.ok(awardJob, 'The bid job is missing from the saved workspace.');
  awardJob.status = 'awarded';
  awardJob.auction.status = 'closed';
  awardJob.auction.winnerId = 'C-TEST-01';
  awardJob.auction.awardedAt = new Date().toISOString();
  if (awardJob.auction.bids[0]) awardJob.auction.bids[0].status = 'won';
  await page.evaluate(async ({ key, jobId, workOrders }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    /* Work cannot be logged before the crew signs today's safety papers. Sign
       them here, dated in Alberta time like the app does. */
    state.roofing = { ...(state.roofing || {}), workOrders };
    state.roofing.safetySignoffs = (state.roofing.safetySignoffs || []).filter((x) => x.woId !== jobId);
    state.roofing.safetySignoffs.push({
      id: `SAFE-${jobId}`, woId: jobId, date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date()),
      at: new Date().toISOString(), by: 'Test Contractor 1', signatures: [{ name: 'Test Contractor 1', role: 'Foreman' }],
      docs: ['Fall Protection Plan', 'Site Safety Plan', 'Weather Safety Plan']
    });
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(workOrders, 'part:workOrders');
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch { resolve(); }
      };
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
      setTimeout(resolve, 1500);
    });
  }, { key: KEY, jobId: BID_JOB, workOrders: state.roofing.workOrders });

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${BID_JOB}`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector(`[data-action="crew-log"][data-id="${BID_JOB}"]`, { timeout: 15_000 });
  await page.locator(`[data-action="crew-log"][data-id="${BID_JOB}"]`).first().click();
  await page.waitForSelector('form[data-action="crew-log-submit"]', { timeout: 10_000 });
  await page.fill('#cl-bundles', '25');
  await page.fill('#cl-pct', '30');
  await page.locator('form[data-action="crew-log-submit"] button[type="submit"]').click();
  state = await waitForState(page, (s2) => {
    const job = (s2.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
    return (s2.roofing?.dailyProgress || []).filter((r) => r.woId === BID_JOB).length === 1 && job?.reportedPct === 30;
  }, 'the first crew log to save');

  let daily = (() => {
    const job = (state.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
    return {
      reports: (state.roofing?.dailyProgress || []).filter((r) => r.woId === BID_JOB),
      reportedPct: job?.reportedPct,
      dailyReports: job?.dailyReports,
    };
  })();
  assert.equal(daily.reports.length, 1, `The first log made ${daily.reports.length} entries.`);
  assert.equal(daily.reports[0].bundles, 25, `The first log stores ${daily.reports[0].bundles} bundles, not 25.`);
  assert.equal(daily.reports[0].pct, 30, `The first log stores ${daily.reports[0].pct}% progress, not 30%.`);
  assert.equal(daily.reports[0].kind, 'daily', `The daily log kind is ${daily.reports[0].kind}.`);
  assert.equal(daily.reportedPct, 30, 'The job progress does not reflect the daily log.');
  console.log('daily log: 25 bundles and 30% progress saved once');

  await page.locator(`[data-action="crew-log"][data-id="${BID_JOB}"]`).first().click();
  await page.waitForSelector('form[data-action="crew-log-submit"]', { timeout: 10_000 });
  await page.fill('#cl-bundles', '10');
  await page.fill('#cl-pct', '44');
  await page.locator('form[data-action="crew-log-submit"] button[type="submit"]').click();
  state = await waitForState(page, (s2) => {
    const job = (s2.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
    return job?.reportedPct === 44;
  }, 'the corrected crew log to save');

  daily = (() => {
    const job = (state.roofing?.workOrders || []).find((w) => w.id === BID_JOB);
    return {
      reports: (state.roofing?.dailyProgress || []).filter((r) => r.woId === BID_JOB),
      reportedPct: job?.reportedPct,
      dailyReports: job?.dailyReports,
    };
  })();
  assert.equal(daily.reports.length, 1, `The second log stacked ${daily.reports.length} entries instead of correcting today.`);
  assert.equal(daily.reports[0].bundles, 10, `The corrected log stores ${daily.reports[0].bundles} bundles, not 10.`);
  assert.equal(daily.reports[0].pct, 44, `The corrected log stores ${daily.reports[0].pct}% progress, not 44%.`);
  assert.equal(daily.reportedPct, 44, 'The job progress did not take the correction.');
  assert.equal(daily.dailyReports, 1, `The job counts ${daily.dailyReports} daily reports, not one.`);

  await page.goto(`${TARGET}#/job/${BID_JOB}`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  const reportCards = await page.locator('.progress-report').count();
  assert.equal(reportCards, 1, `The job page shows ${reportCards} progress reports instead of one.`);
  const jobText = await page.locator('#app').innerText();
  assert.match(jobText, /10 bundles logged today/i, 'The job page does not show the bundles logged today.');
  assert.match(jobText, /44%/, 'The job page does not show the corrected 44% progress.');
  console.log('daily log correction: one entry for the day, now 10 bundles at 44%');

  console.log(`support team check passed on ${TARGET}`);
} finally {
  await browser.close();
}
