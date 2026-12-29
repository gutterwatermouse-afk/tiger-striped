// A run through several auctions: a sealed best-and-final floor, a bid placed
// under it, an award, a relist, and the sealed prices a partner may see.
// Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'TrialAccess2026';
const RUN = Date.now();
const HOUR = 36e5;
const now = Date.now();
const IDS = {
  leak: `WO-AUC-LEAK-${RUN}`,
  floor: `WO-AUC-FLOOR-${RUN}`,
  bid: `WO-AUC-BID-${RUN}`,
  award: `WO-AUC-AWARD-${RUN}`,
  legacy: `WO-AUC-LEGACY-${RUN}`,
  generic: `WO-AUC-GEN-${RUN}`,
  genericLow: `WO-AUC-GENLOW-${RUN}`,
  won: `WO-AUC-WON-${RUN}`,
  ghost: `WO-AUC-GHOST-${RUN}`,
  tie: `WO-AUC-TIE-${RUN}`,
};

const bidRow = (contractorId, perBundle) => ({
  id: `BID-${contractorId}-${Math.round(perBundle * 100)}-${RUN}`,
  contractorId,
  perBundle,
  amount: Math.round(perBundle * 1e4) / 100,
  at: new Date(now - HOUR).toISOString(),
  feePaid: 8.93,
  tierId: 'baf',
  tierLabel: 'Sealed bid',
  status: 'active',
  note: 'Auction test bid. No real work or money.',
  crew: 4,
  crewName: '',
  paidVia: 'funds',
});

/* A bid paid with 1 super token: the same rate can beat a funds bid in a tie. */
const tokenBidRow = (contractorId, perBundle) => ({
  ...bidRow(contractorId, perBundle),
  id: `BID-TOKEN-${contractorId}-${Math.round(perBundle * 100)}-${RUN}`,
  at: new Date(now - HOUR / 2).toISOString(),
  tierLabel: 'Best and final',
  feePaid: 0,
  feeBase: 0,
  feeGst: 0,
  feeValue: 8.93,
  paidVia: 'super-token',
  superTokens: 1,
  superXpSpent: 850,
});

const job = ({ id, address, status = 'open', auction = {} }) => ({
  id,
  customer: 'Auction Test Customer',
  address,
  city: 'Calgary',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 100,
  areaSqft: 5000,
  roofType: 'gable',
  wastePct: 5,
  estimate: 30000,
  status,
  createdAt: new Date(now).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Auction test job. No real work or money.',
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
    ...auction,
  },
});

const JOBS = [
  /* First on the board so the feed and the welcome page lead with it. */
  job({ id: IDS.leak, address: '1 Sealed Rate Rise', auction: { bids: [bidRow('C-TEST-02', 82.13)] } }),
  job({ id: IDS.floor, address: '2 Under Floor Lane', auction: { rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, bids: [bidRow('C-TEST-02', 50)] } }),
  job({ id: IDS.bid, address: '3 True Best Number Ave', auction: { rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80 } }),
  job({ id: IDS.award, address: '4 Winner Street', auction: { rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, endsAt: new Date(now - HOUR).toISOString(), bids: [bidRow('C-TEST-02', 50), bidRow('C-TEST-03', 90), bidRow('C-TEST-04', 95)] } }),
  job({ id: IDS.legacy, address: '5 Older Floor Close', auction: { rules: 'baf', ceilingPerBundle: 100, endsAt: new Date(now - HOUR).toISOString(), bids: [bidRow('C-TEST-02', 10)] } }),
  job({ id: IDS.generic, address: '6 Closed At The Lowest', auction: { endsAt: new Date(now - HOUR).toISOString(), bids: [bidRow('C-TEST-02', 90), bidRow('C-TEST-03', 95)] } }),
  job({ id: IDS.genericLow, address: '7 Never Met The Reserve', auction: { endsAt: new Date(now - HOUR).toISOString(), bids: [bidRow('C-TEST-02', 70)] } }),
  job({ id: IDS.won, address: '8 Named Winner Way', status: 'awarded', auction: { status: 'closed', rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, winnerId: 'C-TEST-04', awardedAt: new Date(now - 3 * HOUR).toISOString(), bids: [bidRow('C-TEST-02', 90), bidRow('C-TEST-04', 95)] } }),
  /* Five bidders, four of them partners who have since left the roster. */
  job({ id: IDS.ghost, address: '9 Left The Roster Way', auction: { rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, bids: [bidRow('C-GONE-01', 90), bidRow('C-GONE-02', 92), bidRow('C-GONE-03', 93), bidRow('C-GONE-04', 94), bidRow('C-TEST-02', 95)] } }),
  /* A funds bid and a super token bid tie at $90. The funds bid was placed first. */
  job({ id: IDS.tie, address: '10 Token Tie Street', auction: { rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, endsAt: new Date(now - HOUR).toISOString(), bids: [bidRow('C-TEST-02', 90), tokenBidRow('C-TEST-03', 90)] } }),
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
}

async function seed(page, jobs) {
  await page.evaluate(async ({ key, jobs }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.roofing = state.roofing || {};
    const ids = new Set(jobs.map((j) => j.id));
    const rest = (state.roofing.workOrders || []).filter((w) => w && !ids.has(w.id));
    state.roofing.workOrders = [...jobs, ...rest];
    /* The demo data seeds three progress notes into any empty company. Keep a
       note for the job it belongs to so those samples stay off this job. */
    state.roofing.dailyProgress = [
      { id: 'KEEP-OTHER-JOB', woId: 'OTHER-JOB', contractorId: 'C-TEST-01', pct: 1, photos: [], photosData: [], note: 'Existing demo note for another job.', at: new Date(Date.now() - 2 * 864e5).toISOString() },
    ];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, jobs });
  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
}

/* Give a partner Super XP so the partner can pay for one extra sealed bid. */
async function giveSuperTokens(page, contractorId, superXp = 1700) {
  await page.evaluate(async ({ key, contractorId, superXp }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const c = (state.roofing?.contractors || []).find((x) => x && x.id === contractorId);
    if (!c) throw new Error(`No partner ${contractorId} in the test state.`);
    c.superXp = superXp;
    c.superTokensUsed = 0;
    c.superXpHistory = [{ id: `SXP-AUC-${Date.now()}`, at: new Date().toISOString(), type: 'buy', tokens: 2, superXp, amount: 8.93, label: 'Bought 2 super tokens' }];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, contractorId, superXp });
  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
}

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
    if (!Array.isArray(state.roofing?.workOrders) || !state.roofing.workOrders.length) {
      state.roofing = { ...(state.roofing || {}), workOrders: Array.isArray(workOrders) ? workOrders : [] };
    }
    const customers = await part('part:customers');
    if ((!Array.isArray(state.customers) || !state.customers.length) && Array.isArray(customers)) state.customers = customers;
    const invoices = await part('part:invoices');
    if ((!Array.isArray(state.invoices) || !state.invoices.length) && Array.isArray(invoices)) state.invoices = invoices;
    return state;
  }, KEY);
}

async function waitForState(page, check, what, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  let last = null;
  while (Date.now() < deadline) {
    last = await readState(page);
    if (check(last)) return;
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

async function jobState(page, id) {
  const state = await readState(page);
  const w = (state.roofing?.workOrders || []).find((x) => x && x.id === id);
  if (!w) return null;
  const contractor = (state.roofing?.contractors || []).find((c) => c && c.id === 'C-TEST-01');
  return {
    bids: (w.auction?.bids || []).map((b) => ({
      id: b.id,
      contractorId: b.contractorId,
      perBundle: b.perBundle,
      status: b.status,
      paidVia: b.paidVia,
      feePaid: Number(b.feePaid) || 0,
      superTokens: Number(b.superTokens) || 0,
      superXpSpent: Number(b.superXpSpent) || 0,
      sealedExtra: Boolean(b.sealedExtra),
    })),
    superTokenUses: Array.isArray(w.auction?.superTokenUses) ? w.auction.superTokenUses.map((u) => ({ contractorId: u.contractorId, company: u.company, tokens: u.tokens, bidId: u.bidId })) : [],
    winnerId: w.auction?.winnerId || null,
    status: w.auction?.status || null,
    endsAt: w.auction?.endsAt || null,
    relistedCount: Number(w.auction?.relistedCount) || 0,
    relistHistory: Array.isArray(w.auction?.relistHistory) ? w.auction.relistHistory.map((r) => ({ kind: r.kind, by: r.by, reason: r.reason, relistNumber: r.relistNumber })) : [],
    documents: (state.roofing?.documents || []).filter((d) => d && d.woId === id).map((d) => ({ id: d.id, kind: d.kind })),
    wallet: contractor ? Number(contractor.walletBalance) : null,
    contractor: contractor ? {
      superXp: Number(contractor.superXp) || 0,
      superTokensUsed: Number(contractor.superTokensUsed) || 0,
      bidFeesPaid: Number(contractor.bidFeesPaid) || 0,
      tokenBidRows: (contractor.superXpHistory || []).filter((h) => h && h.type === 'bid').length,
    } : null,
  };
}

async function rawJob(page, id) {
  const state = await readState(page);
  return (state.roofing?.workOrders || []).find((w) => w && w.id === id) || null;
}

async function openJob(page, id, selector) {
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${id}`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.waitForSelector(selector, { timeout: 15_000 });
}

async function awardLive(page, id) {
  await openJob(page, id, `[data-action="award-job"][data-id="${id}"]`);
  await page.locator(`[data-action="award-job"][data-id="${id}"]`).first().click();
  await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10_000 });
  await page.locator('form[data-action="award-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === id);
    return Boolean(w && w.auction?.winnerId);
  }, `award winner for ${id}`);
}

async function award(page, id) {
  await openJob(page, id, `[data-action="job-award-now"][data-id="${id}"]`);
  await page.locator(`[data-action="job-award-now"][data-id="${id}"]`).first().click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === id);
    return Boolean(w && (w.auction?.winnerId || Number(w.auction?.relistedCount) > 0));
  }, `award outcome for ${id}`);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);

  /* ---- A partner bids on a sealed best-and-final job. ---- */
  await resetToSignin(page);
  const contractor = { email: 'test.contractor1@tigerstriped.ca', role: 'contractor', refId: 'C-TEST-01' };
  await signIn(page, contractor);
  await seed(page, JOBS);
  await giveSuperTokens(page, 'C-TEST-01', 1700);

  let state = await jobState(page, IDS.floor);
  assert.equal(state.bids.length, 1, 'The seeded bid is missing.');
  assert.equal(state.bids[0].perBundle, 50, `A bid under the office floor was raised to ${state.bids[0].perBundle} on load.`);
  console.log('a bid under the floor stays where the partner put it');

  await openJob(page, IDS.bid, `[data-action="bid-open"][data-id="${IDS.bid}"]`);
  await page.locator(`[data-action="bid-open"][data-id="${IDS.bid}"]`).first().click();
  await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  await page.fill('#bid-amount', '50');
  await page.fill('#bid-crew', '4');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === IDS.bid);
    return (w?.auction?.bids || []).length === 1;
  }, 'sealed bid save');

  state = await jobState(page, IDS.bid);
  assert.equal(state.bids[0].perBundle, 50, `The first sealed bid saved ${state.bids[0].perBundle}, not 50.`);
  assert.equal(state.wallet, 491.07, `The first bid left ${state.wallet} in partner funds, not 491.07.`);

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${IDS.bid}`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  state = await jobState(page, IDS.bid);
  assert.equal(state.bids[0].perBundle, 50, `Reloading changed the sealed bid to ${state.bids[0].perBundle}.`);
  console.log('a sealed bid keeps the partner number after a reload');

  await page.locator(`[data-action="bid-open"][data-id="${IDS.bid}"]`).first().click();
  await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  await page.fill('#bid-amount', '90');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === IDS.bid);
    return w?.auction?.bids?.[0]?.perBundle === 90;
  }, 'sealed bid change');
  state = await jobState(page, IDS.bid);
  assert.equal(state.bids.length, 1, `Changing the sealed bid made ${state.bids.length} bids.`);
  assert.equal(state.wallet, 491.07, `Changing the sealed bid charged again: funds are ${state.wallet}.`);
  console.log('changing the sealed bid keeps one bid and charges no second fee');

  /* ---- 1 super token adds one extra sealed bid on the same job. ---- */
  assert.equal(state.contractor.superXp, 1700, `The partner started the extra bid check with ${state.contractor.superXp} Super XP, not 1700.`);
  await page.locator(`[data-action="bid-open"][data-id="${IDS.bid}"]`).first().click();
  await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  const bafModeOptions = await page.evaluate(() => [...document.querySelectorAll('#bid-mode option')].map((o) => ({ value: o.value, text: String(o.textContent || '').replace(/\s+/g, ' ').trim() })));
  assert.ok(bafModeOptions.some((o) => o.value === 'extra' && /Extra bid/i.test(o.text) && /1 super token/i.test(o.text)), `The sealed bid form does not offer an extra sealed bid for 1 super token: ${JSON.stringify(bafModeOptions)}`);
  assert.ok(/850 Super XP/.test(await page.locator('#modal-root .modal').innerText()), 'The sealed bid form does not show the 850 Super XP value of a super token.');
  assert.equal(await page.locator('#bid-mode').inputValue(), 'revise', 'The sealed bid form does not default to a free change.');
  await page.selectOption('#bid-mode', 'extra');
  await page.fill('#bid-amount', '85');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === IDS.bid);
    return (w?.auction?.bids || []).filter((b) => b.contractorId === 'C-TEST-01').length === 2;
  }, 'extra sealed bid save');
  state = await jobState(page, IDS.bid);
  const mineNow = state.bids.filter((b) => b.contractorId === 'C-TEST-01').sort((a, b) => a.perBundle - b.perBundle);
  assert.equal(mineNow.length, 2, `The job has ${mineNow.length} sealed bids from the partner after the extra bid, not 2.`);
  assert.deepEqual(mineNow.map((b) => b.perBundle), [85, 90], `The two standing sealed bids are ${JSON.stringify(mineNow.map((b) => b.perBundle))}, not [85, 90].`);
  assert.ok(mineNow.every((b) => b.status === 'active'), 'One of the two sealed bids did not stay active.');
  const extraBid = mineNow[0];
  assert.equal(extraBid.paidVia, 'super-token', `The extra sealed bid paidVia is ${extraBid.paidVia}, not super-token.`);
  assert.equal(extraBid.superTokens, 1, `The extra sealed bid used ${extraBid.superTokens} super tokens, not 1.`);
  assert.equal(extraBid.superXpSpent, 850, `The extra sealed bid spent ${extraBid.superXpSpent} Super XP, not 850.`);
  assert.equal(extraBid.sealedExtra, true, 'The extra sealed bid is not marked as the extra sealed bid.');
  assert.equal(extraBid.feePaid, 0, `The extra sealed bid charged partner funds: ${extraBid.feePaid}.`);
  assert.equal(mineNow[1].paidVia, 'funds', `The first sealed bid changed payment to ${mineNow[1].paidVia}.`);
  assert.equal(state.wallet, 491.07, `The extra sealed bid changed partner funds to ${state.wallet}, not 491.07.`);
  assert.equal(state.contractor.superXp, 850, `The extra sealed bid left ${state.contractor.superXp} Super XP, not 850.`);
  assert.equal(state.contractor.superTokensUsed, 1, `The extra sealed bid counts ${state.contractor.superTokensUsed} tokens used, not 1.`);
  assert.equal(state.contractor.bidFeesPaid, 8.93, `The extra sealed bid changed bid fees paid to ${state.contractor.bidFeesPaid}, not 8.93.`);
  assert.equal(state.contractor.tokenBidRows, 1, `The extra sealed bid made ${state.contractor.tokenBidRows} token bid rows, not 1.`);
  assert.equal(state.superTokenUses.length, 1, `The job records ${state.superTokenUses.length} super token uses, not 1.`);
  assert.equal(state.superTokenUses[0].contractorId, 'C-TEST-01', `The super token use names ${state.superTokenUses[0].contractorId}, not C-TEST-01.`);
  assert.equal(state.superTokenUses[0].tokens, 1, `The super token use counts ${state.superTokenUses[0].tokens} tokens, not 1.`);
  console.log('1 super token adds a second sealed bid that stands beside the first');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${IDS.bid}`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  const twoBidPage = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(twoBidPage.includes('Your sealed bids') && twoBidPage.includes('$85.00') && twoBidPage.includes('$90.00'), `The partner job page does not show both sealed bids: ${twoBidPage.slice(0, 500)}`);
  assert.ok(twoBidPage.includes('You have two sealed bids standing') && twoBidPage.includes('1 super token'), `The partner job page does not show the extra bid paid with a token: ${twoBidPage.slice(0, 500)}`);

  await page.locator(`[data-action="bid-open"][data-id="${IDS.bid}"]`).first().click();
  await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  assert.equal(await page.locator('#bid-mode').count(), 0, 'A partner with two sealed bids still gets an extra bid choice.');
  const pickOptions = await page.evaluate(() => [...document.querySelectorAll('#bid-bid-id option')].map((o) => ({ value: o.value, text: String(o.textContent || '').replace(/\s+/g, ' ').trim() })));
  assert.equal(pickOptions.length, 2, `The sealed bid form lists ${pickOptions.length} bids to change, not 2.`);
  const secondBidId = (pickOptions.find((o) => o.text.includes('$90.00')) || {}).value || '';
  assert.ok(secondBidId, `The sealed bid form does not list the $90.00 bid to change: ${JSON.stringify(pickOptions)}`);
  await page.selectOption('#bid-bid-id', secondBidId);
  await page.waitForFunction(() => document.getElementById('bid-amount')?.value === '90', null, { timeout: 5_000 });
  await page.fill('#bid-amount', '88');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === IDS.bid);
    return (w?.auction?.bids || []).some((b) => b.id === secondBidId && b.perBundle === 88);
  }, 'one of two sealed bids changed');
  state = await jobState(page, IDS.bid);
  const mineChanged = state.bids.filter((b) => b.contractorId === 'C-TEST-01').sort((a, b) => a.perBundle - b.perBundle);
  assert.equal(mineChanged.length, 2, `Changing one of two sealed bids made ${mineChanged.length} bids, not 2.`);
  assert.deepEqual(mineChanged.map((b) => b.perBundle), [85, 88], `Changing one of two sealed bids left ${JSON.stringify(mineChanged.map((b) => b.perBundle))}, not [85, 88].`);
  assert.equal(state.contractor.superXp, 850, `Changing one of two sealed bids spent Super XP: ${state.contractor.superXp}.`);
  assert.equal(state.contractor.superTokensUsed, 1, `Changing one of two sealed bids used a token: ${state.contractor.superTokensUsed}.`);
  assert.equal(state.wallet, 491.07, `Changing one of two sealed bids charged partner funds: ${state.wallet}.`);
  console.log('changing one of two standing sealed bids is free and keeps both bids');

  /* ---- A partner never sees another partner's sealed rate. ---- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/auctions`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  let text = await page.locator('#app').textContent();
  assert.ok(!text.includes('82.13'), 'The auction feed shows another partner\'s sealed bid to a contractor.');
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/welcome`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  text = await page.locator('#app').textContent();
  assert.ok(!text.includes('82.13'), 'The welcome page shows another partner\'s sealed bid to a contractor.');
  console.log('the sealed rate stays hidden from the other partners');

  /* ---- The bid rules page keeps the office floor private from partners. ---- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/bid-rules`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(text.includes('Bid rules'), 'The bid rules page is missing for a partner.');
  assert.ok(text.includes('$100.00'), 'The bid rules page does not show a partner the published ceiling.');
  assert.ok(!text.includes('$80.00'), 'The bid rules page shows a partner the office floor.');
  console.log('the bid rules page keeps the office floor private from partners');

  /* ---- The office closes the auctions. ---- */
  await page.setViewportSize({ width: 1280, height: 900 });
  await resetToSignin(page);
  const sales = { email: 'test.sales1@tigerstriped.ca', role: 'sales', refId: 'S-TEST-01' };
  await signIn(page, sales);
  await seed(page, JOBS);

  await award(page, IDS.award);
  state = await jobState(page, IDS.award);
  assert.equal(state.winnerId, 'C-TEST-03', `The job went to ${state.winnerId}, not the lowest bid at or above the floor.`);
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-03').status, 'won', 'The winning bid is not marked won.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-03').perBundle, 90, 'The winning bid is not 90.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-02').perBundle, 50, 'The bid under the floor was changed.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-02').status, 'lost', 'The bid under the floor did not lose.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-04').status, 'lost', 'The higher bid did not lose.');
  console.log('a sealed award goes to the lowest bid at or above the floor');

  /* ---- A tie at the same rate goes to the bid paid with a super token. ---- */
  await award(page, IDS.tie);
  state = await jobState(page, IDS.tie);
  assert.equal(state.winnerId, 'C-TEST-03', `A sealed tie at the same rate went to ${state.winnerId}, not the super token bid C-TEST-03.`);
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-03').status, 'won', 'The tied super token bid is not marked won.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-03').perBundle, 90, 'The winning tied bid is not 90.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-02').status, 'lost', 'The tied bid paid from partner funds did not lose.');
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-02').perBundle, 90, 'The tied funds bid was changed.');
  console.log('a sealed tie goes to the bid paid with a super token');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/bid-rules`, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  let rules = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(rules.includes('Bid rules'), 'The office bid rules page is missing.');
  assert.ok(rules.includes('$80.00'), `The office bid rules page does not show the floor: ${rules.slice(0, 90)}`);
  console.log('the bid rules page shows the office the floor and the ceiling');

  state = await jobState(page, IDS.award);
  const awardDoc = state.documents.find((d) => d.id === `AWARD-${IDS.award}`);
  assert.ok(awardDoc, 'Awarding the job did not file an award receipt.');
  assert.equal(awardDoc.kind, 'award', `The award receipt was filed as a ${awardDoc.kind}.`);
  console.log('an award files its own receipt on the job');

  await openJob(page, IDS.award, '#app .shell');
  assert.equal(await page.locator('#award-receipt').count(), 0, 'The award receipt with crew pay should stay private from a sales login.');
  console.log('an award files its own receipt on the job, private from sales');

  await award(page, IDS.legacy);
  state = await jobState(page, IDS.legacy);
  assert.equal(state.winnerId, null, `An auction with no saved floor was awarded to ${state.winnerId}.`);
  assert.equal(state.status, 'open', 'The relisted auction is not back on the board.');
  assert.equal(state.relistedCount, 1, `The relisted auction counts ${state.relistedCount} relists.`);
  assert.ok(new Date(state.endsAt).getTime() > Date.now(), 'The relisted auction has not been given a new window.');
  assert.equal(state.bids[0].perBundle, 10, 'The relisted auction changed the partner\'s bid.');
  assert.equal(state.relistHistory.length, 1, `The relisted auction saved ${state.relistHistory.length} relist entries.`);
  assert.equal(state.relistHistory[0].kind, 'auto', 'The automatic relist was saved as an office relist.');
  assert.equal(state.relistHistory[0].relistNumber, 1, 'The relist entry does not count itself.');
  assert.ok(state.relistHistory[0].reason, 'The relist entry does not keep a reason.');
  await openJob(page, IDS.legacy, '#relist-history');
  await page.locator('#relist-history > summary').first().click();
  await page.waitForTimeout(300);
  const relistCard = (await page.locator('#relist-history').innerText()).replace(/\s+/g, ' ');
  assert.ok(/relist history/i.test(relistCard), `The job page does not show the relist history: ${relistCard.slice(0, 120)}`);
  assert.ok(/relist 1/i.test(relistCard), `The relist history does not number the relist: ${relistCard.slice(0, 160)}`);
  console.log('a relist is written down on the job with its reason');
  console.log('an auction without a saved floor relists instead of awarding a bid under it');

  await award(page, IDS.generic);
  state = await jobState(page, IDS.generic);
  assert.equal(state.winnerId, 'C-TEST-02', `The open auction went to ${state.winnerId}, not the lowest bid.`);
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-02').status, 'won', 'The winning bid is not marked won.');

  await award(page, IDS.genericLow);
  state = await jobState(page, IDS.genericLow);
  assert.equal(state.winnerId, null, `An open auction awarded a bid under the reserve to ${state.winnerId}.`);
  assert.equal(state.relistedCount, 1, `The open auction under the reserve counts ${state.relistedCount} relists.`);
  assert.equal(state.bids[0].perBundle, 70, 'A bid under the reserve was raised to the reserve.');
  console.log('an open auction respects the reserve and relists when nothing clears it');

  /* ---- A bid from a partner who has left the roster cannot block a job. ---- */
  state = await jobState(page, IDS.ghost);
  assert.equal(new Set(state.bids.map((b) => b.contractorId)).size, 5, `The blocked job seeded ${state.bids.length} bids.`);
  await openJob(page, IDS.ghost, `[data-action="auction-decline"][data-id="${IDS.ghost}"]`);
  await page.locator(`[data-action="auction-decline"][data-id="${IDS.ghost}"]`).first().click();
  await page.waitForSelector('form[data-action="auction-decline-submit"]', { timeout: 10_000 });
  await page.fill('#decline-note', 'Test: four partners left the roster.');
  await page.locator('form[data-action="auction-decline-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === IDS.ghost);
    return Number(w?.auction?.relistedCount) === 1
      && (w?.auction?.bids || []).every((b) => !String(b.contractorId || '').startsWith('C-GONE-'));
  }, 'office relist');
  state = await jobState(page, IDS.ghost);
  assert.deepEqual(state.bids.map((b) => b.contractorId), ['C-TEST-02'], `The relist kept ${state.bids.map((b) => b.contractorId).join(', ')}.`);
  assert.equal(state.status, 'open', 'The relisted job is not back on the board.');
  assert.equal(state.relistHistory[0].kind, 'office', 'The office relist was saved as an automatic relist.');
  console.log('declining a job drops the bids from partners who left the roster');

  /* Signing in again starts a fresh company, so the relisted job is carried
     over as it now stands instead of being seeded from the first fixtures. */
  const relisted = await rawJob(page, IDS.ghost);
  await resetToSignin(page);
  await signIn(page, contractor);
  await seed(page, [relisted]);
  await openJob(page, IDS.ghost, `[data-action="bid-open"][data-id="${IDS.ghost}"]`);
  await page.locator(`[data-action="bid-open"][data-id="${IDS.ghost}"]`).first().click();
  await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  await page.fill('#bid-amount', '92');
  await page.fill('#bid-crew', '4');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitForState(page, (state) => {
    const w = (state.roofing?.workOrders || []).find((x) => x && x.id === IDS.ghost);
    return (w?.auction?.bids || []).some((b) => b.contractorId === 'C-TEST-01');
  }, 'current partner bid');
  console.log('a current partner takes the freed place and bids');

  const withBid = await rawJob(page, IDS.ghost);
  await resetToSignin(page);
  await signIn(page, sales);
  /* The relisted job replaces its first fixture, and the rest carry on. */
  await seed(page, [withBid, ...JOBS.filter((j) => j.id !== IDS.ghost)]);
  await awardLive(page, IDS.ghost);
  state = await jobState(page, IDS.ghost);
  assert.equal(state.winnerId, 'C-TEST-01', `The relisted job went to ${state.winnerId}, not the current partner.`);
  assert.equal(state.bids.find((b) => b.contractorId === 'C-TEST-01').status, 'won', 'The current partner\'s winning bid is not marked won.');
  console.log('the bid from a partner who left the roster can no longer block the award');

  /* ---- A named winner is shown and paid at its own bid. ---- */
  await openJob(page, IDS.won, '#app .note');
  const notes = await page.locator('#app .note').allTextContents();
  const closed = notes.find((n) => /went to/i.test(n)) || '';
  assert.ok(closed, 'The closed best-and-final note is missing.');
  assert.match(closed.replace(/\s+/g, ' '), /\$95\.00/, `The closed auction shows ${closed.trim()} instead of the winner's $95.00.`);
  assert.ok(!/\$90\.00/.test(closed), 'The closed auction shows the lowest losing bid as the winning rate.');
  console.log('a named winner shows and pays its own bid');

  console.log(`auction check passed on ${TARGET}`);
} finally {
  await browser.close();
}
