// Super XP and super tokens in auctions.
//
//   source scripts/browser-env.sh && node scripts/test-super-xp.mjs
//
// Runs a real browser against a local server with the API blocked. Checks:
//   - A partner buys 2 super tokens for $8.50 + GST ($8.93) from partner funds:
//     1,700 Super XP lands on the partner record and partner funds drop by $8.93.
//   - The first bid on each job must pay the standard fee from partner funds ($8.93).
//     Tokens cannot pay a first bid, even when the partner has tokens.
//   - After that first paid bid, 1 super token covers every later bid on the same job:
//     the first token bid spends 850 Super XP, leaves partner funds alone, and is recorded
//     paidVia "super-token". Every later bid on that job then stands under the same token
//     with no extra token or fee, so multiple bids stand in the same auction.
//   - A token bid writes a public entry on the job (when, who, how many tokens). The job
//     page and the auction feed card show a gold splash to everyone, and other bidders
//     on the job get an alert.
//   - A partner can also buy Super XP with regular XP at 1,000 XP per token. Paying 2,000
//     XP gives 1,700 Super XP (2 tokens) and keeps 300 XP profit for Tiger Striped. No
//     partner funds move and career XP stays the same. Too little XP buys nothing.
//   - A best-and-final bid still pays funds and a revision stays free.
//   - Automatic bids are later bids: they spend a super token when the partner has one.
//   - With 0 tokens the bid modal has no token choice.
//   - Tokens show beside XP (partner card, TradeSbook) and on the partner funds card.
//   - The office XP leaderboard shows Super XP per partner and the history.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3531;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-super-xp-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'sxp-owner@example.com', TSF_OWNER_PASSWORD: 'SuperXpTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {}
  await sleep(250);
}

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}
const waitModalGone = (page) => page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await waitForApp(page);

  await page.evaluate(async ({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const d = new Date();
    const seatMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const now = Date.now();
    const partner = (id, name, company, email, extra = {}) => ({
      id,
      name,
      company,
      email,
      phone: '403-555-0100',
      city: 'Calgary',
      crew: 1,
      crews: ['Crew One'],
      rating: 4.8,
      reviews: 2,
      jobsDone: 0,
      subscription: 'active',
      seatPaidMonth: seatMonth,
      last4: '1234',
      joined: '2026-01-15',
      safety: 'A',
      onTime: 98,
      walletBalance: 50,
      walletTxns: [],
      bidFeesPaid: 0,
      bids: 0,
      superXp: 0,
      superXpHistory: [],
      ...extra,
    });
    const job = (id, address, baf, bids) => ({
      id,
      customer: 'Super XP Customer',
      customerEmail: 'sxp.customer@example.com',
      address,
      city: 'Calgary',
      postal: 'T2P 2M5',
      trade: 'roofing',
      product: 'Asphalt shingles',
      colour: 'Charcoal',
      bundles: 100,
      areaSqft: 5000,
      estimate: 10000,
      status: 'open',
      createdAt: new Date(now).toISOString(),
      installed: {},
      crewPhotos: [],
      materials: [],
      permits: [],
      safetySignoffs: [],
      auction: {
        status: 'open',
        manualPricing: true,
        pricingUnit: 'bundle',
        postedAt: new Date(now).toISOString(),
        endsAt: new Date(now + 6 * 60 * 60 * 1000).toISOString(),
        listedPerBundle: baf ? 120 : 100,
        reservePerBundle: 80,
        ceilingPerBundle: 120,
        minimumPerBundle: 80,
        rules: baf ? 'baf' : undefined,
        bids: bids || [],
        winnerId: null,
        watchers: [],
      },
    });
    const otherBid = {
      id: 'BID-OTH',
      contractorId: 'C-OTH',
      perBundle: 99,
      amount: 9900,
      at: new Date(now - 3600000).toISOString(),
      feePaid: 8.93,
      feeBase: 8.5,
      feeGst: 0.43,
      tierId: 'standard',
      tierLabel: 'Standard bid',
      status: 'active',
      note: '',
      crew: 2,
      crewName: '',
      paidVia: 'funds',
    };
    state.role = 'contractor';
    state.customerSession = '';
    state.staffSession = 'sxp@example.com';
    state.staffContractorId = 'C-SXP';
    state.ownerEmail = 'sxp-owner@example.com';
    state.ownerName = 'Super Owner';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sxp@example.com' };
    state.profile = { ...(state.profile || {}), email: 'sxp@example.com', name: 'Super Partner' };
    state.staffAccounts = [];
    state.alerts = [];
    state.audit = [];
    state.roofing = {
      ...(state.roofing || {}),
      contractors: [
        partner('C-SXP', 'Super Partner', 'Super XP Roofing', 'sxp@example.com'),
        partner('C-OTH', 'Other Partner', 'Other Roofing', 'oth@example.com', { walletBalance: 100, bidFeesPaid: 8.93, bids: 1 }),
      ],
      workOrders: [
        job('WO-SXP-BAF', '10 Super Token Road', true, []),
        job('WO-SXP-STD', '20 Super Token Road', false, [otherBid]),
        job('WO-SXP-STD2', '30 Super Token Road', false, []),
        /* Tie at $95: a funds bid entered earlier, and a super token bid entered later. */
        job('WO-SXP-TIE', '40 Super Token Road', false, [
          { id: 'BID-TIE-F', contractorId: 'C-OTH', perBundle: 95, amount: 9500, at: new Date(now - 3600000).toISOString(), feePaid: 8.93, feeBase: 8.5, feeGst: 0.43, tierId: 'standard', tierLabel: 'Standard bid', status: 'active', note: '', crew: 2, crewName: '', paidVia: 'funds' },
          { id: 'BID-TIE-T', contractorId: 'C-SXP', perBundle: 95, amount: 9500, at: new Date(now - 600000).toISOString(), feePaid: 0, feeBase: 0, feeGst: 0, feeValue: 8.93, tierId: 'standard', tierLabel: 'Standard bid', status: 'active', note: '', crew: 2, crewName: '', paidVia: 'super-token', superTokens: 1, superXpSpent: 850 },
        ]),
      ],
      crewLog: [],
      savedWorkOrders: [],
      xpSpend: [],
      xpEarn: [],
    };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY });
  await page.goto('about:blank');

  const readPartner = () => page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const c = (state.roofing?.contractors || []).find((x) => x.id === 'C-SXP') || {};
    return {
      walletBalance: c.walletBalance,
      superXp: c.superXp,
      superTokensUsed: c.superTokensUsed || 0,
      bidFeesPaid: c.bidFeesPaid || 0,
      bids: c.bids || 0,
      history: c.superXpHistory || [],
      txns: c.walletTxns || [],
    };
  }, KEY);
  const readWorkOrders = () => page.evaluate((key) => new Promise((resolve) => {
    const fallback = () => { try { resolve(JSON.parse(localStorage.getItem(key) || '{}').roofing?.workOrders || []); } catch { resolve([]); } };
    try {
      const req = indexedDB.open('tsf-demo-store', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
      req.onsuccess = () => {
        const db = req.result;
        try {
          if (!db.objectStoreNames.contains('kv')) return fallback();
          const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:workOrders');
          get.onsuccess = () => resolve(Array.isArray(get.result) ? get.result : (get.result || []));
          get.onerror = fallback;
        } catch { fallback(); }
      };
      req.onerror = fallback;
      req.onblocked = fallback;
      setTimeout(fallback, 1500);
    } catch { fallback(); }
  }), KEY);
  const readJob = async (id) => {
    const list = await readWorkOrders();
    return (Array.isArray(list) ? list : []).find((w) => w && w.id === id) || {};
  };
  const waitForState = async (label, check) => {
    for (let i = 0; i < 80; i += 1) {
      const value = await check();
      if (value) return value;
      await sleep(250);
    }
    throw new Error(`Timed out waiting for ${label}.`);
  };
  const alertsNow = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').alerts || [], KEY);
  const openJob = async (id) => {
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/job/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    await page.waitForSelector(`[data-action="bid-open"][data-id="${id}"]`, { timeout: 15_000 });
  };
  const openBidModal = async (id) => {
    await page.locator(`[data-action="bid-open"][data-id="${id}"]`).first().click();
    await page.waitForSelector('form[data-action="bid-submit"]', { timeout: 10_000 });
  };

  /* ---------- Partner card: tokens beside XP, buy Super XP ---------- */
  await page.goto(`${TARGET}#/contractor/C-SXP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-tokens', { timeout: 15_000 });
  const cardStart = await page.evaluate(() => ({
    chip: document.querySelector('#partner-xp-tokens')?.textContent.replace(/\s+/g, ' ').trim() || '',
    tokens: document.querySelector('#partner-xp-tokens')?.dataset.tokens || '',
    xp: document.querySelector('#partner-xp-tokens')?.dataset.superXp || '',
    xpAvailable: document.querySelector('#partner-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
    buyButtons: document.querySelectorAll('[data-action="super-xp-open"]').length,
    shop: Boolean(document.querySelector('#partner-xp-shop')),
  }));
  assert.equal(cardStart.tokens, '0', `Partner card starts with ${cardStart.tokens} super tokens, not 0.`);
  assert.equal(cardStart.xp, '0', `Partner card starts with ${cardStart.xp} Super XP, not 0.`);
  assert.ok(cardStart.chip.includes('0 super tokens') && cardStart.chip.includes('0 Super XP'), `Partner card token chip text is wrong: ${cardStart.chip}`);
  assert.ok(cardStart.xpAvailable.includes('XP available to spend'), `Partner XP available line is missing: ${cardStart.xpAvailable}`);
  assert.ok(cardStart.buyButtons >= 1, 'The partner card has no Buy Super XP button.');
  assert.ok(cardStart.shop, 'The partner card XP shop is missing.');

  await page.locator('[data-action="super-xp-open"]').first().click();
  await page.waitForSelector('form[data-action="super-xp-submit"]', { timeout: 10_000 });
  const buyModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    packs: [...document.querySelectorAll('[data-action="super-xp-tokens"]')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
  }));
  assert.ok(buyModal.text.includes('8.50') && buyModal.text.includes('1,700 Super XP'), `Buy Super XP modal does not state the $8.50 / 2 bid deal: ${buyModal.text.slice(0, 400)}`);
  assert.ok(buyModal.packs.some((p) => p.includes('2 bids') && p.includes('$8.93')), `Pack buttons are wrong: ${buyModal.packs.join(' | ')}`);
  await page.locator('[data-action="super-xp-tokens"][data-id="2"]').click();
  assert.equal(await page.inputValue('#super-xp-tokens'), '2', 'The 2 bid pack did not set the token field to 2.');
  await page.locator('form[data-action="super-xp-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const c = (state.roofing?.contractors || []).find((x) => x.id === 'C-SXP');
    return c?.superXp === 1700;
  }, KEY, { timeout: 10_000 });

  const afterBuy = await readPartner();
  assert.equal(afterBuy.superXp, 1700, `Super XP after buying 2 tokens is ${afterBuy.superXp}, not 1700.`);
  assert.equal(afterBuy.walletBalance, 41.07, `Partner funds after buying 2 tokens is ${afterBuy.walletBalance}, not 41.07.`);
  assert.equal(afterBuy.bidFeesPaid, 0, `Buying Super XP changed bid fees paid to ${afterBuy.bidFeesPaid}.`);
  assert.equal(afterBuy.history.length, 1, `Super XP history has ${afterBuy.history.length} rows, not 1.`);
  assert.equal(afterBuy.history[0].type, 'buy', `Super XP history type is ${afterBuy.history[0].type}, not buy.`);
  assert.equal(afterBuy.history[0].tokens, 2, `Super XP history tokens is ${afterBuy.history[0].tokens}, not 2.`);
  assert.equal(afterBuy.history[0].superXp, 1700, `Super XP history XP is ${afterBuy.history[0].superXp}, not 1700.`);
  assert.equal(afterBuy.history[0].amount, 8.93, `Super XP history amount is ${afterBuy.history[0].amount}, not 8.93.`);
  const buyTxn = afterBuy.txns[0] || {};
  assert.equal(buyTxn.kind, 'super-xp', `Wallet txn kind is ${buyTxn.kind}, not super-xp.`);
  assert.equal(buyTxn.amount, -8.93, `Wallet txn amount is ${buyTxn.amount}, not -8.93.`);
  assert.ok(/bid fee/i.test(buyTxn.label || ''), `Wallet txn label does not name the bid fee: ${buyTxn.label}`);

  await page.waitForFunction(() => document.querySelector('#partner-xp-tokens')?.dataset.tokens === '2', null, { timeout: 10_000 });
  const cardAfterBuy = await page.evaluate(() => ({
    chip: document.querySelector('#partner-xp-tokens')?.textContent.replace(/\s+/g, ' ').trim() || '',
    history: document.querySelector('#partner-super-xp-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(cardAfterBuy.chip.includes('2 super tokens') && cardAfterBuy.chip.includes('1,700 Super XP'), `Partner card token chip after buying is wrong: ${cardAfterBuy.chip}`);
  assert.ok(cardAfterBuy.history.includes('Bought 2 super tokens'), `Partner Super XP history does not show the buy: ${cardAfterBuy.history}`);

  /* ---------- Best-and-final job: first bid must pay funds, revision is free ---------- */
  await openJob('WO-SXP-BAF');
  const bafSplashStart = await page.evaluate(() => ({
    exists: Boolean(document.querySelector('.super-token-splash')),
    tokensUsed: document.querySelector('.super-token-splash')?.dataset.tokensUsed || '',
    text: document.querySelector('.super-token-splash')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(bafSplashStart.exists, 'The job page has no super token splash.');
  assert.equal(bafSplashStart.tokensUsed, '0', `Fresh job splash tokens used is ${bafSplashStart.tokensUsed}, not 0.`);
  assert.ok(bafSplashStart.text.includes('No super token bids yet on this job') && bafSplashStart.text.includes('First bid on a job pays $8.93 from partner funds'), `Fresh job splash text is wrong: ${bafSplashStart.text}`);

  await openBidModal('WO-SXP-BAF');
  const bafModal = await page.evaluate(() => ({
    payCount: document.querySelectorAll('#bid-pay').length,
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(bafModal.payCount, 0, 'A first best-and-final bid offers to pay with a super token.');
  assert.ok(bafModal.text.includes('First bid on this job pays $8.93 from partner funds'), 'BAF modal does not state that the first bid pays funds.');
  assert.ok(bafModal.text.includes('2 super tokens'), 'BAF modal does not show the partner super token balance.');
  await page.fill('#bid-amount', '100');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('BAF first bid', async () => {
    const j = await readJob('WO-SXP-BAF');
    return j?.auction?.bids?.length ? j : null;
  });
  let partner = await readPartner();
  let bafJob = await readJob('WO-SXP-BAF');
  let bafBid = bafJob.auction.bids[0] || {};
  assert.equal(bafBid.paidVia, 'funds', `BAF first bid paidVia is ${bafBid.paidVia}, not funds.`);
  assert.equal(bafBid.feePaid, 8.93, `BAF first bid feePaid is ${bafBid.feePaid}, not 8.93.`);
  assert.equal(partner.walletBalance, 32.14, `Partner funds after the BAF first bid is ${partner.walletBalance}, not 32.14.`);
  assert.equal(partner.bidFeesPaid, 8.93, `Bid fees paid after the BAF first bid is ${partner.bidFeesPaid}, not 8.93.`);
  assert.equal(partner.superXp, 1700, `A funds bid changed Super XP to ${partner.superXp}.`);
  assert.equal(partner.history.length, 1, `A funds bid added a Super XP history row: ${partner.history.length}.`);

  await openJob('WO-SXP-BAF');
  await openBidModal('WO-SXP-BAF');
  assert.equal(await page.locator('#bid-pay').count(), 0, 'A bid already placed still offers a fee payment method.');
  await page.fill('#bid-amount', '98');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('BAF revised bid', async () => {
    const j = await readJob('WO-SXP-BAF');
    return j?.auction?.bids?.[0]?.perBundle === 98 ? j : null;
  });
  bafJob = await readJob('WO-SXP-BAF');
  partner = await readPartner();
  assert.equal(bafJob.auction.bids.length, 1, `Revising the BAF bid made ${bafJob.auction.bids.length} bids, not 1.`);
  assert.equal(bafJob.auction.bids[0].paidVia, 'funds', 'Revising the BAF bid changed how it was paid.');
  assert.equal(partner.walletBalance, 32.14, `Revising the BAF bid changed partner funds: ${partner.walletBalance}.`);
  assert.equal(partner.superXp, 1700, `Revising the BAF bid spent Super XP: balance ${partner.superXp}.`);

  /* ---------- Standard job: first bid funds, later bid with 1 super token + gold splash ---------- */
  await openJob('WO-SXP-STD');
  await openBidModal('WO-SXP-STD');
  const stdFirstModal = await page.evaluate(() => ({
    payCount: document.querySelectorAll('#bid-pay').length,
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(stdFirstModal.payCount, 0, 'The first bid on a standard job offers a super token even though the partner has not paid a first bid on this job.');
  assert.ok(stdFirstModal.text.includes('First bid on this job pays $8.93 from partner funds') && stdFirstModal.text.includes('1 super token covers every later bid'), `Standard first-bid modal does not explain the first-bid rule: ${stdFirstModal.text.slice(0, 500)}`);
  await page.fill('#bid-amount', '96');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('standard first bid', async () => {
    const j = await readJob('WO-SXP-STD');
    return (j?.auction?.bids || []).some((b) => b.contractorId === 'C-SXP') ? j : null;
  });
  let stdJob = await readJob('WO-SXP-STD');
  const firstStdBid = stdJob.auction.bids.find((b) => b.contractorId === 'C-SXP');
  partner = await readPartner();
  assert.equal(firstStdBid.paidVia, 'funds', `First standard bid paidVia is ${firstStdBid.paidVia}, not funds.`);
  assert.equal(firstStdBid.feePaid, 8.93, `First standard bid feePaid is ${firstStdBid.feePaid}, not 8.93.`);
  assert.equal(partner.walletBalance, 23.21, `Partner funds after the standard first bid is ${partner.walletBalance}, not 23.21.`);
  assert.equal(partner.bidFeesPaid, 17.86, `Bid fees paid after the standard first bid is ${partner.bidFeesPaid}, not 17.86.`);
  assert.equal(partner.superXp, 1700, `A funds first bid changed Super XP to ${partner.superXp}.`);

  await openBidModal('WO-SXP-STD');
  const stdSecondModal = await page.evaluate(() => ({
    pay: document.querySelector('#bid-pay')?.value || '',
    payOptions: [...document.querySelectorAll('#bid-pay option')].map((o) => o.textContent.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(stdSecondModal.pay, 'funds', `Second bid default pay choice is ${stdSecondModal.pay}, not funds.`);
  assert.ok(stdSecondModal.payOptions.some((o) => o.includes('1 super token') && o.includes('850 Super XP') && o.includes('covers every later bid')), `Second bid pay options are wrong: ${stdSecondModal.payOptions.join(' | ')}`);
  assert.ok(stdSecondModal.text.includes('1 super token covers every later bid') && stdSecondModal.text.includes('Multiple bids stand under that 1 token'), 'Second bid modal does not explain that one token covers every later bid on this job.');
  await page.selectOption('#bid-pay', 'token');
  await page.fill('#bid-amount', '94');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('standard token bid', async () => {
    const j = await readJob('WO-SXP-STD');
    return (j?.auction?.bids || []).some((b) => b.contractorId === 'C-SXP' && b.paidVia === 'super-token') ? j : null;
  });
  stdJob = await readJob('WO-SXP-STD');
  const tokenStdBid = stdJob.auction.bids.find((b) => b.contractorId === 'C-SXP' && b.paidVia === 'super-token');
  partner = await readPartner();
  assert.equal(tokenStdBid.perBundle, 94, `Token bid per bundle is ${tokenStdBid.perBundle}, not 94.`);
  assert.equal(tokenStdBid.paidVia, 'super-token', `Token bid paidVia is ${tokenStdBid.paidVia}, not super-token.`);
  assert.equal(tokenStdBid.superTokens, 1, `Token bid superTokens is ${tokenStdBid.superTokens}, not 1.`);
  assert.equal(tokenStdBid.superXpSpent, 850, `Token bid superXpSpent is ${tokenStdBid.superXpSpent}, not 850.`);
  assert.equal(tokenStdBid.feePaid, 0, `Token bid feePaid is ${tokenStdBid.feePaid}, not 0.`);
  assert.equal(tokenStdBid.feeValue, 8.93, `Token bid feeValue is ${tokenStdBid.feeValue}, not 8.93.`);
  assert.equal(partner.superXp, 850, `Super XP after one token bid is ${partner.superXp}, not 850.`);
  assert.equal(partner.walletBalance, 23.21, `Partner funds changed on a token bid: ${partner.walletBalance}.`);
  assert.equal(partner.bidFeesPaid, 17.86, `Bid fees paid changed on a token bid: ${partner.bidFeesPaid}.`);
  assert.equal(partner.superTokensUsed, 1, `Super tokens used is ${partner.superTokensUsed}, not 1.`);
  assert.equal(partner.history[0].type, 'bid', `Latest Super XP history type is ${partner.history[0].type}, not bid.`);
  assert.equal(partner.history[0].tokens, -1, `Latest Super XP history tokens is ${partner.history[0].tokens}, not -1.`);
  assert.equal(partner.history[0].woId, 'WO-SXP-STD', `Latest Super XP history woId is ${partner.history[0].woId}.`);

  const uses = stdJob.auction.superTokenUses || [];
  assert.equal(uses.length, 1, `Job superTokenUses has ${uses.length} rows, not 1.`);
  assert.equal(uses[0].contractorId, 'C-SXP', `Super token use contractor is ${uses[0].contractorId}.`);
  assert.equal(uses[0].tokens, 1, `Super token use tokens is ${uses[0].tokens}, not 1.`);
  assert.equal(uses[0].company, 'Super XP Roofing', `Super token use company is ${uses[0].company}.`);
  assert.ok(uses[0].at && !Number.isNaN(new Date(uses[0].at).getTime()), `Super token use has no valid time: ${uses[0].at}`);

  const alerts = await alertsNow();
  const otherAlert = alerts.find((a) => a && a.kind === 'super-token-used' && a.contractorId === 'C-OTH');
  assert.ok(otherAlert, `The other bidder on the job got no super token alert: ${JSON.stringify(alerts.map((a) => ({ kind: a.kind, contractorId: a.contractorId })))}`);
  assert.ok(otherAlert.title === 'Super token used on this job' && /Super XP Roofing/.test(otherAlert.body) && /1 super token/.test(otherAlert.body) && /850 Super XP/.test(otherAlert.body), `Other bidder alert text is wrong: ${otherAlert.title} · ${otherAlert.body}`);
  assert.ok(Array.isArray(otherAlert.roles) && otherAlert.roles.includes('contractor'), 'Other bidder alert is not for partners.');
  assert.ok(!alerts.some((a) => a && a.kind === 'super-token-used' && a.contractorId === 'C-SXP'), 'The partner who used the token got a self alert.');

  await openJob('WO-SXP-STD');
  const splash = await page.evaluate(() => ({
    exists: Boolean(document.querySelector('.super-token-splash')),
    tokensUsed: document.querySelector('.super-token-splash')?.dataset.tokensUsed || '',
    uses: document.querySelector('.super-token-splash')?.dataset.uses || '',
    text: document.querySelector('.super-token-splash')?.textContent.replace(/\s+/g, ' ').trim() || '',
    rows: [...document.querySelectorAll('.super-token-use')].map((el) => ({ contractorId: el.dataset.contractorId || '', tokens: el.dataset.tokens || '', at: el.dataset.at || '', text: el.textContent.replace(/\s+/g, ' ').trim() })),
  }));
  assert.ok(splash.exists, 'The job page has no gold super token splash after a token bid.');
  assert.equal(splash.tokensUsed, '1', `Splash tokens used is ${splash.tokensUsed}, not 1.`);
  assert.equal(splash.uses, '1', `Splash uses is ${splash.uses}, not 1.`);
  assert.ok(splash.text.includes('1 super token used') && splash.text.includes('Super XP Roofing') && splash.text.includes('used 1 super token (850 Super XP)'), `Splash text is wrong: ${splash.text}`);
  assert.equal(splash.rows.length, 1, `Splash has ${splash.rows.length} use rows, not 1.`);
  assert.equal(splash.rows[0].contractorId, 'C-SXP', 'Splash row names the wrong partner.');
  assert.equal(splash.rows[0].tokens, '1', 'Splash row token count is wrong.');
  assert.ok(splash.rows[0].at, 'Splash row has no time.');
  assert.ok(splash.rows[0].text.includes('Super XP Roofing') && splash.rows[0].text.includes('1 super token') && splash.rows[0].text.includes('850 Super XP'), `Splash row text is wrong: ${splash.rows[0].text}`);

  /* ---------- The gold splash shows on the auction feed card too ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/auctions`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('.auction-card', { timeout: 15_000 });
  const feedSplash = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.auction-card')];
    const card = cards.find((el) => /20 Super Token Road/.test(el.textContent || ''));
    const s = card?.querySelector('.super-token-splash');
    return {
      cards: cards.length,
      found: Boolean(card),
      exists: Boolean(s),
      tokensUsed: s?.dataset.tokensUsed || '',
      uses: s?.dataset.uses || '',
      text: s?.textContent.replace(/\s+/g, ' ').trim() || '',
      rows: card ? [...card.querySelectorAll('.super-token-use')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()) : [],
      otherCardsWithSplash: cards.filter((el) => !/20 Super Token Road/.test(el.textContent || '') && el.querySelector('.super-token-splash')).length,
    };
  });
  assert.ok(feedSplash.found, `The auction feed has no card for WO-SXP-STD: ${feedSplash.cards} cards.`);
  assert.ok(feedSplash.exists, 'The auction feed card for WO-SXP-STD has no gold super token splash.');
  assert.equal(feedSplash.tokensUsed, '1', `Feed splash tokens used is ${feedSplash.tokensUsed}, not 1.`);
  assert.equal(feedSplash.uses, '1', `Feed splash uses is ${feedSplash.uses}, not 1.`);
  assert.ok(feedSplash.text.includes('1 super token used') && feedSplash.text.includes('Super XP Roofing') && feedSplash.text.includes('used 1 super token (850 Super XP)'), `Feed splash text is wrong: ${feedSplash.text}`);
  assert.equal(feedSplash.rows.length, 1, `Feed splash has ${feedSplash.rows.length} use rows, not 1.`);
  assert.equal(feedSplash.otherCardsWithSplash, 0, 'A feed card with no super token bid shows a super token splash.');

  /* ---------- Tokens beside XP on TradeSbook ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tradesbook`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-super-tokens', { timeout: 15_000 });
  const tsChip = await page.evaluate(() => ({
    tokens: document.querySelector('#ts-super-tokens')?.dataset.tokens || '',
    xp: document.querySelector('#ts-super-tokens')?.dataset.superXp || '',
    text: document.querySelector('#ts-super-tokens')?.textContent.replace(/\s+/g, ' ').trim() || '',
    xpChip: document.querySelector('#ts-xp-balance')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(tsChip.tokens, '1', `TradeSbook token chip has ${tsChip.tokens} tokens, not 1.`);
  assert.equal(tsChip.xp, '850', `TradeSbook token chip has ${tsChip.xp} Super XP, not 850.`);
  assert.ok(tsChip.text.includes('1 super token') && tsChip.text.includes('850 Super XP'), `TradeSbook token chip text is wrong: ${tsChip.text}`);
  assert.ok(tsChip.xpChip.includes('XP available'), `TradeSbook XP chip is missing: ${tsChip.xpChip}`);

  /* ---------- Second job: first bid funds, second bid last super token, then no token choice ---------- */
  await openJob('WO-SXP-STD2');
  await openBidModal('WO-SXP-STD2');
  assert.equal(await page.locator('#bid-pay').count(), 0, 'A first bid on a new job offers a super token.');
  await page.fill('#bid-amount', '97');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('second job first bid', async () => {
    const j = await readJob('WO-SXP-STD2');
    return (j?.auction?.bids || []).length === 1 ? j : null;
  });
  partner = await readPartner();
  assert.equal(partner.walletBalance, 14.28, `Partner funds after the second job first bid is ${partner.walletBalance}, not 14.28.`);
  assert.equal(partner.bidFeesPaid, 26.79, `Bid fees paid after the second job first bid is ${partner.bidFeesPaid}, not 26.79.`);
  assert.equal(partner.superXp, 850, `The first bid on the second job spent Super XP: ${partner.superXp}.`);

  await openJob('WO-SXP-STD2');
  await openBidModal('WO-SXP-STD2');
  assert.ok(await page.locator('#bid-pay').count() === 1, 'A later bid on the second job does not offer a super token.');
  await page.selectOption('#bid-pay', 'token');
  await page.fill('#bid-amount', '95');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('second job token bid', async () => {
    const j = await readJob('WO-SXP-STD2');
    return (j?.auction?.bids || []).some((b) => b.paidVia === 'super-token') ? j : null;
  });
  const std2 = await readJob('WO-SXP-STD2');
  const std2Token = std2.auction.bids.find((b) => b.paidVia === 'super-token');
  partner = await readPartner();
  assert.equal(std2Token.perBundle, 95, `Second job token bid per bundle is ${std2Token.perBundle}, not 95.`);
  assert.equal(std2Token.paidVia, 'super-token', `Second job token bid paidVia is ${std2Token.paidVia}, not super-token.`);
  assert.equal(std2Token.feePaid, 0, `Second job token bid feePaid is ${std2Token.feePaid}, not 0.`);
  assert.equal(partner.superXp, 0, `Super XP after spending the last token is ${partner.superXp}, not 0.`);
  assert.equal(partner.superTokensUsed, 2, `Super tokens used is ${partner.superTokensUsed}, not 2.`);
  assert.equal(partner.walletBalance, 14.28, `Partner funds changed on the second token bid: ${partner.walletBalance}.`);
  assert.equal(partner.bidFeesPaid, 26.79, `Bid fees paid changed on the second token bid: ${partner.bidFeesPaid}.`);
  assert.equal(partner.history.length, 3, `Super XP history has ${partner.history.length} rows, not 3.`);
  assert.equal(std2.auction.superTokenUses.length, 1, `Second job superTokenUses has ${std2.auction.superTokenUses.length} rows, not 1.`);

  await openJob('WO-SXP-STD2');
  await openBidModal('WO-SXP-STD2');
  assert.equal(await page.locator('#bid-pay').count(), 0, 'A later bid with 0 tokens offers a super token.');
  const std2PassModal = await page.evaluate(() => ({
    note: document.querySelector('#bid-token-pass')?.textContent.replace(/\s+/g, ' ').trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(std2PassModal.note.includes('Your super token already covers this job') && std2PassModal.note.includes('1 super token covers multiple bids in the same auction'), `Covered bid modal does not show the super token pass: ${std2PassModal.note}`);
  assert.ok(std2PassModal.text.includes('every bid on this job stands'), `Covered bid modal receipt does not show the pass: ${std2PassModal.text.slice(0, 500)}`);
  await page.fill('#bid-amount', '93');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('covered token-pass bid', async () => {
    const j = await readJob('WO-SXP-STD2');
    return (j?.auction?.bids || []).filter((b) => b.contractorId === 'C-SXP').length === 3 ? j : null;
  });
  const std2AfterPass = await readJob('WO-SXP-STD2');
  const mineStd2 = std2AfterPass.auction.bids.filter((b) => b.contractorId === 'C-SXP').sort((a, b) => Number(a.perBundle) - Number(b.perBundle));
  partner = await readPartner();
  assert.equal(mineStd2.length, 3, `STD2 has ${mineStd2.length} standing bids from C-SXP, not 3.`);
  assert.ok(mineStd2.every((b) => b.status === 'active'), 'A covered bid stopped standing as active.');
  const fundsBid = mineStd2.find((b) => b.perBundle === 97);
  assert.ok(fundsBid && fundsBid.paidVia === 'funds' && fundsBid.feePaid === 8.93, `The first bid did not stay a funds bid: ${JSON.stringify(fundsBid)}`);
  const tokenBids = mineStd2.filter((b) => b.perBundle !== 97);
  assert.ok(tokenBids.length === 2 && tokenBids.every((b) => b.paidVia === 'super-token' && b.feePaid === 0), `Covered bids are not marked paid by the super token: ${JSON.stringify(tokenBids.map((b) => ({ p: b.perBundle, v: b.paidVia, f: b.feePaid })))}`);
  const coveredBid = std2AfterPass.auction.bids.find((b) => b.contractorId === 'C-SXP' && b.perBundle === 93);
  assert.ok(coveredBid && coveredBid.tokenPass === true && coveredBid.superTokens === 0 && coveredBid.superXpSpent === 0, `The later bid was not covered by the token pass: ${JSON.stringify(coveredBid)}`);
  assert.equal(partner.superXp, 0, `A covered later bid spent more Super XP: ${partner.superXp}.`);
  assert.equal(partner.superTokensUsed, 2, `A covered later bid used another super token: ${partner.superTokensUsed}.`);
  assert.equal(partner.walletBalance, 14.28, `A covered later bid changed partner funds: ${partner.walletBalance}.`);
  assert.equal(partner.history.length, 3, `A covered later bid added a Super XP history row: ${partner.history.length}.`);
  assert.equal(std2AfterPass.auction.superTokenUses.length, 1, `A covered later bid added a token use row: ${std2AfterPass.auction.superTokenUses.length}.`);

  /* ---------- Partner card after spending all tokens ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/contractor/C-SXP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-tokens', { timeout: 15_000 });
  const cardEnd = await page.evaluate(() => ({
    tokens: document.querySelector('#partner-xp-tokens')?.dataset.tokens || '',
    xp: document.querySelector('#partner-xp-tokens')?.dataset.superXp || '',
    chip: document.querySelector('#partner-xp-tokens')?.textContent.replace(/\s+/g, ' ').trim() || '',
    history: document.querySelector('#partner-super-xp-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(cardEnd.tokens, '0', `Partner card ends with ${cardEnd.tokens} tokens, not 0.`);
  assert.equal(cardEnd.xp, '0', `Partner card ends with ${cardEnd.xp} Super XP, not 0.`);
  assert.ok(cardEnd.chip.includes('0 super tokens') && cardEnd.chip.includes('0 Super XP'), `Partner card ending chip is wrong: ${cardEnd.chip}`);
  assert.ok(cardEnd.history.includes('Super token bid fee · WO-SXP-STD') && cardEnd.history.includes('Super token bid fee · WO-SXP-STD2'), `Partner Super XP history does not show both token bids: ${cardEnd.history}`);

  /* ---------- Paying for Super XP with regular XP ---------- */
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.roofing = state.roofing || {};
    state.roofing.xpEarn = [
      { id: 'XPE-SXP-TEST', kind: 'partner', partnerId: 'C-SXP', crew: '', crewKey: '', area: 'market', action: 'sell', refId: 'MK-SXP-TEST', name: 'Test sale for XP', amount: 8333.25, xp: 2500, at: new Date().toISOString() },
      ...(state.roofing.xpEarn || []).filter((r) => r && r.id !== 'XPE-SXP-TEST'),
    ];
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/contractor/C-SXP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-available', { timeout: 15_000 });
  const xpStart = await page.evaluate(() => ({
    available: document.querySelector('#partner-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
    total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
    tokens: document.querySelector('#partner-xp-tokens')?.dataset.tokens || '',
    superXp: document.querySelector('#partner-xp-tokens')?.dataset.superXp || '',
  }));
  assert.ok(xpStart.available.includes('2,500 XP available to spend'), `Available XP before buying Super XP is wrong: ${xpStart.available}`);
  assert.equal(xpStart.tokens, '0', `Partner has ${xpStart.tokens} tokens before the XP purchase, not 0.`);
  assert.equal(xpStart.superXp, '0', `Partner has ${xpStart.superXp} Super XP before the XP purchase, not 0.`);
  const careerBefore = Number((xpStart.total.match(/[\d,]+/) || ['0'])[0].replace(/,/g, ''));
  const txnsBeforeXp = (await readPartner()).txns.length;

  await page.locator('[data-action="super-xp-open"]').first().click();
  await page.waitForSelector('form[data-action="super-xp-submit"]', { timeout: 10_000 });
  const xpBuyModal = await page.evaluate(() => ({
    payOptions: [...document.querySelectorAll('#super-xp-pay option')].map((o) => ({ value: o.value, text: o.textContent.replace(/\s+/g, ' ').trim() })),
    pay: document.querySelector('#super-xp-pay')?.value || '',
    availData: document.querySelector('#super-xp-avail')?.dataset.available || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(xpBuyModal.pay, 'funds', `Buy Super XP default pay choice is ${xpBuyModal.pay}, not funds.`);
  assert.deepEqual(xpBuyModal.payOptions.map((o) => o.value), ['funds', 'xp'], `Pay options are wrong: ${JSON.stringify(xpBuyModal.payOptions)}`);
  assert.ok(/your xp/i.test(xpBuyModal.payOptions[1].text) && xpBuyModal.payOptions[1].text.includes('1,000'), `XP pay option text is wrong: ${xpBuyModal.payOptions[1].text}`);
  assert.equal(xpBuyModal.availData, '2500', `Buy modal available XP is ${xpBuyModal.availData}, not 2500.`);
  assert.ok(xpBuyModal.text.includes('Tiger Striped profit') && xpBuyModal.text.includes('150 XP per token') && xpBuyModal.text.includes('Tiger Striped keeps 150 XP profit per token'), `Buy modal does not state the Tiger Striped profit: ${xpBuyModal.text.slice(0, 500)}`);

  await page.selectOption('#super-xp-pay', 'xp');
  await page.locator('[data-action="super-xp-tokens"][data-id="2"]').click();
  await page.locator('form[data-action="super-xp-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const c = (state.roofing?.contractors || []).find((x) => x.id === 'C-SXP');
    return c?.superXp === 1700;
  }, KEY, { timeout: 10_000 });

  const afterXpBuy = await readPartner();
  const xpStateAfter = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return { spend: state.roofing?.xpSpend || [], audit: (state.audit || []).filter((r) => r && /super xp/i.test(String(r.action || ''))) };
  }, KEY);
  assert.equal(afterXpBuy.superXp, 1700, `Super XP after paying with XP is ${afterXpBuy.superXp}, not 1700.`);
  assert.equal(afterXpBuy.walletBalance, 14.28, `Paying with XP moved partner funds to ${afterXpBuy.walletBalance}.`);
  assert.equal(afterXpBuy.bidFeesPaid, 26.79, `Paying with XP changed bid fees paid to ${afterXpBuy.bidFeesPaid}.`);
  const xpBuyRow = afterXpBuy.history[0] || {};
  assert.equal(xpBuyRow.type, 'buy', `XP purchase history type is ${xpBuyRow.type}, not buy.`);
  assert.equal(xpBuyRow.tokens, 2, `XP purchase history tokens is ${xpBuyRow.tokens}, not 2.`);
  assert.equal(xpBuyRow.superXp, 1700, `XP purchase history Super XP is ${xpBuyRow.superXp}, not 1700.`);
  assert.equal(xpBuyRow.paidWith, 'xp', `XP purchase history paidWith is ${xpBuyRow.paidWith}, not xp.`);
  assert.equal(xpBuyRow.xpSpent, 2000, `XP purchase history XP spent is ${xpBuyRow.xpSpent}, not 2000.`);
  assert.equal(xpBuyRow.marginXp, 300, `XP purchase history margin is ${xpBuyRow.marginXp}, not 300.`);
  assert.equal(xpBuyRow.amount, 0, `XP purchase history amount is ${xpBuyRow.amount}, not 0.`);
  assert.equal(afterXpBuy.txns.length, txnsBeforeXp, `Paying with XP changed the partner funds transactions: ${txnsBeforeXp} -> ${afterXpBuy.txns.length}.`);
  const superSpend = xpStateAfter.spend.find((r) => r && r.area === 'super-xp') || {};
  assert.equal(superSpend.kind, 'partner', `Super XP spend kind is ${superSpend.kind}, not partner.`);
  assert.equal(superSpend.partnerId, 'C-SXP', `Super XP spend partner is ${superSpend.partnerId}, not C-SXP.`);
  assert.equal(superSpend.cost, 2000, `Super XP spend cost is ${superSpend.cost}, not 2000.`);
  assert.equal(superSpend.tokens, 2, `Super XP spend tokens is ${superSpend.tokens}, not 2.`);
  assert.equal(superSpend.marginXp, 300, `Super XP spend margin is ${superSpend.marginXp}, not 300.`);
  assert.equal(superSpend.paidWith, 'xp', `Super XP spend paidWith is ${superSpend.paidWith}, not xp.`);
  assert.ok(xpStateAfter.audit.some((r) => /bought with XP/i.test(r.action) && /300 XP profit for Tiger Striped/.test(r.outcome || '')), `Audit does not record the Tiger Striped profit: ${JSON.stringify(xpStateAfter.audit.map((r) => r.outcome))}`);

  await page.waitForFunction(() => document.querySelector('#partner-xp-tokens')?.dataset.tokens === '2', null, { timeout: 10_000 });
  const xpCardAfter = await page.evaluate(() => ({
    available: document.querySelector('#partner-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
    availData: document.querySelector('#partner-xp-available')?.dataset.available || '',
    total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
    history: document.querySelector('#partner-super-xp-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
    spendHistory: document.querySelector('#partner-xp-shop-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(xpCardAfter.availData, '500', `Available XP after paying 2,000 XP is ${xpCardAfter.availData}, not 500.`);
  assert.ok(xpCardAfter.available.includes('500 XP available to spend') && xpCardAfter.available.includes('2,000 XP spent'), `Partner available line after the XP purchase is wrong: ${xpCardAfter.available}`);
  assert.equal(Number((xpCardAfter.total.match(/[\d,]+/) || ['0'])[0].replace(/,/g, '')), careerBefore, `Career XP changed after paying with XP: ${xpCardAfter.total} vs ${careerBefore}.`);
  assert.ok(xpCardAfter.history.includes('Bought 2 super tokens with XP') && xpCardAfter.history.includes('2,000 XP') && xpCardAfter.history.includes('300 XP profit for Tiger Striped'), `Partner Super XP history does not show the XP purchase and profit: ${xpCardAfter.history}`);
  assert.ok(xpCardAfter.spendHistory.includes('Super XP') && xpCardAfter.spendHistory.includes('-2,000 XP'), `Partner spend history does not show the Super XP purchase: ${xpCardAfter.spendHistory}`);

  /* Too little XP buys nothing. */
  await page.locator('[data-action="super-xp-open"]').first().click();
  await page.waitForSelector('form[data-action="super-xp-submit"]', { timeout: 10_000 });
  await page.selectOption('#super-xp-pay', 'xp');
  await page.fill('#super-xp-tokens', '3');
  await page.locator('form[data-action="super-xp-submit"] button[type="submit"]').click();
  await page.waitForTimeout(500);
  const afterShortXp = await readPartner();
  assert.equal(afterShortXp.superXp, 1700, `Buying 3 tokens with 500 XP changed Super XP to ${afterShortXp.superXp}.`);
  assert.equal(afterShortXp.history.length, 4, `A failed XP purchase changed the Super XP history to ${afterShortXp.history.length} rows.`);
  assert.equal(await page.evaluate((key) => (JSON.parse(localStorage.getItem(key) || '{}').roofing?.xpSpend || []).filter((r) => r && r.area === 'super-xp').length, KEY), 1, 'A failed XP purchase added an XP spend row.');
  if (await page.locator('#modal-root .modal').count()) {
    await page.locator('#modal-root [data-modal-close]').first().click();
    await waitModalGone(page);
  }

  /* ---------- Office view: Super XP tracked per partner, gold splash visible ---------- */
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    /* Jobs live in the larger browser store, so read them back before the
       reset below or the office cannot open the job page. */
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
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = '';
    state.staffContractorId = null;
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.staffAccounts = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#xp-super-partners', { timeout: 15_000 });
  const office = await page.evaluate(() => ({
    row: (() => {
      const tr = document.querySelector('#xp-super-partners tr[data-partner-id="C-SXP"]');
      return tr ? {
        text: tr.textContent.replace(/\s+/g, ' ').trim(),
        xp: tr.dataset.superXp,
        tokens: tr.dataset.tokens,
        used: tr.dataset.tokensUsed,
        profit: tr.dataset.xpProfit,
      } : null;
    })(),
    history: [...document.querySelectorAll('#xp-super-history .super-xp-row')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('#xp-super-partners')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(office.row, 'The office Super XP table has no row for C-SXP.');
  assert.equal(office.row.xp, '1700', `Office row Super XP is ${office.row.xp}, not 1700.`);
  assert.equal(office.row.tokens, '2', `Office row tokens is ${office.row.tokens}, not 2.`);
  assert.equal(office.row.used, '2', `Office row bids paid is ${office.row.used}, not 2.`);
  assert.equal(office.row.profit, '300', `Office row XP profit is ${office.row.profit}, not 300.`);
  assert.ok(office.row.text.includes('Super XP Roofing') && office.row.text.includes('3,400') && office.row.text.includes('300'), `Office row text is wrong: ${office.row.text}`);
  assert.equal(office.history.length, 4, `Office history has ${office.history.length} rows, not 4 (two buys and two token bids).`);
  assert.ok(office.history.some((h) => h.includes('Bought 2 super tokens') && h.includes('from partner funds')) && office.history.some((h) => h.includes('Bought 2 super tokens with XP') && h.includes('300 XP profit for Tiger Striped')) && office.history.some((h) => h.includes('WO-SXP-STD')), `Office Super XP history does not show the buys, the XP profit and the token bids: ${office.history.join(' | ')}`);
  assert.ok(office.text.includes('Super XP Roofing'), 'Office Super XP history does not name the partner.');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/money`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#money-super-xp', { timeout: 15_000 });
  const moneyProfit = await page.evaluate(() => {
    const card = document.querySelector('#money-super-xp');
    const row = card?.querySelector('tr[data-partner-id="C-SXP"]');
    return {
      xpProfit: card?.dataset.xpProfit || '',
      xpTokens: card?.dataset.xpTokens || '',
      fundTokens: card?.dataset.fundTokens || '',
      fundBase: card?.dataset.fundBase || '',
      text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      row: row ? { text: row.textContent.replace(/\s+/g, ' ').trim(), xpProfit: row.dataset.xpProfit, fundBase: row.dataset.fundBase, fundTokens: row.dataset.fundTokens } : null,
    };
  });
  assert.ok(moneyProfit.text.includes('Super XP profit') && moneyProfit.text.includes('Profit kept in XP'), `Money page has no Super XP profit card: ${moneyProfit.text.slice(0, 300)}`);
  assert.equal(moneyProfit.xpProfit, '300', `Money page XP profit total is ${moneyProfit.xpProfit}, not 300.`);
  assert.equal(moneyProfit.xpTokens, '2', `Money page XP tokens total is ${moneyProfit.xpTokens}, not 2.`);
  assert.equal(moneyProfit.fundTokens, '2', `Money page funds tokens total is ${moneyProfit.fundTokens}, not 2.`);
  assert.equal(moneyProfit.fundBase, '8.5', `Money page funds cash total is ${moneyProfit.fundBase}, not 8.5.`);
  assert.ok(moneyProfit.row && moneyProfit.row.text.includes('Super XP Roofing') && moneyProfit.row.xpProfit === '300' && moneyProfit.row.fundBase === '8.5', `Money page Super XP profit row is wrong: ${JSON.stringify(moneyProfit.row)}`);
  assert.ok(moneyProfit.text.includes('300 XP') && moneyProfit.text.includes('$8.50') && moneyProfit.text.includes('$0.43'), `Money page profit card figures are wrong: ${moneyProfit.text}`);

  /* ---------- Tie at the same rate: the super token bid wins ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/WO-SXP-TIE`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('[data-action="award-job"][data-id="WO-SXP-TIE"]', { timeout: 15_000 });
  await page.locator('[data-action="award-job"][data-id="WO-SXP-TIE"]').first().click();
  await page.waitForSelector('form[data-action="award-submit"]', { timeout: 10_000 });
  const awardTie = await page.evaluate(() => document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(awardTie.includes('Super XP Roofing') && awardTie.includes('$95.00') && !awardTie.includes('Other Roofing'), `A tie at the same rate did not go to the super token bid: ${awardTie.slice(0, 500)}`);

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/bid-rules`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const rulesTie = await page.evaluate(() => document.body.textContent.replace(/\s+/g, ' '));
  assert.ok(rulesTie.includes('If two bids tie, a bid paid or covered by a super token wins'), `Bid rules page does not state the super token tie rule: ${rulesTie.slice(0, 500)}`);
  assert.ok(rulesTie.includes('If two partners finish on the same rate, a bid paid or covered by a super token wins'), 'Open auction bid rules do not state the super token tie rule.');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/WO-SXP-STD`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('.super-token-splash', { timeout: 15_000 });
  const officeSplash = await page.evaluate(() => ({
    tokensUsed: document.querySelector('.super-token-splash')?.dataset.tokensUsed || '',
    text: document.querySelector('.super-token-splash')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(officeSplash.tokensUsed, '1', `Office job page splash tokens used is ${officeSplash.tokensUsed}, not 1.`);
  assert.ok(officeSplash.text.includes('Super XP Roofing') && officeSplash.text.includes('1 super token (850 Super XP)'), `Office job page splash text is wrong: ${officeSplash.text}`);

  /* ---------- Best-and-final job: 1 super token buys one extra sealed bid ---------- */
  await page.evaluate(async ({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const now = Date.now();
    const d = new Date();
    const seatMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const c = (state.roofing?.contractors || []).find((x) => x.id === 'C-SXP');
    Object.assign(c, {
      seatPaidMonth: seatMonth,
      walletBalance: 50,
      bidFeesPaid: 8.93,
      bids: 1,
      superXp: 1700,
      superTokensUsed: 0,
      superXpHistory: [{ id: 'SXP-BUY-BAF2', at: new Date(now).toISOString(), type: 'buy', tokens: 2, superXp: 1700, amount: 8.93, label: 'Bought 2 super tokens' }],
    });
    const job = {
      id: 'WO-SXP-BAF2', customer: 'Super XP Customer', customerEmail: 'sxp.customer@example.com', address: '50 Super Token Road', city: 'Calgary', postal: 'T2P 2M5', trade: 'roofing', product: 'Asphalt shingles', colour: 'Charcoal', bundles: 100, areaSqft: 5000, estimate: 10000, status: 'open', createdAt: new Date(now).toISOString(), installed: {}, crewPhotos: [], materials: [], permits: [], safetySignoffs: [],
      auction: {
        status: 'open', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now).toISOString(), endsAt: new Date(now + 6 * 3600000).toISOString(), listedPerBundle: 120, reservePerBundle: 80, ceilingPerBundle: 120, minimumPerBundle: 80, rules: 'baf',
        bids: [{ id: 'BID-BAF2-F', contractorId: 'C-SXP', perBundle: 100, amount: 10000, at: new Date(now - 3600000).toISOString(), tierId: 'baf', tierLabel: 'Best and final', status: 'active', note: '', crew: 1, crewName: '', feePaid: 8.93, feeBase: 8.5, feeGst: 0.43, paidVia: 'funds' }],
        winnerId: null, watchers: [],
      },
    };
    state.role = 'contractor';
    state.staffSession = 'sxp@example.com';
    state.staffContractorId = 'C-SXP';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sxp@example.com' };
    state.profile = { ...(state.profile || {}), email: 'sxp@example.com', name: 'Super Partner' };
    state.roofing.workOrders = (state.roofing.workOrders || []).filter((w) => w && w.id !== 'WO-SXP-BAF2').concat([job]);
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY });
  await page.goto('about:blank');
  await openJob('WO-SXP-BAF2');
  await openBidModal('WO-SXP-BAF2');
  const baf2Modal = await page.evaluate(() => ({
    modeOptions: [...document.querySelectorAll('#bid-mode option')].map((o) => ({ value: o.value, text: o.textContent.replace(/\s+/g, ' ').trim() })),
    mode: document.querySelector('#bid-mode')?.value || '',
    note: document.querySelector('#baf-extra-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(baf2Modal.modeOptions.some((o) => o.value === 'extra' && o.text.includes('Extra bid') && o.text.includes('1 super token')), `BAF modal does not offer the extra sealed bid for 1 super token: ${JSON.stringify(baf2Modal.modeOptions)}`);
  assert.ok(baf2Modal.text.includes('850 Super XP'), 'The BAF extra bid form does not show the 850 Super XP value of a super token.');
  assert.equal(baf2Modal.mode, 'revise', `BAF modal default mode is ${baf2Modal.mode}, not revise.`);
  assert.ok(baf2Modal.note.includes('Add a second sealed bid for 1 super token') && baf2Modal.text.includes('two sealed bids can stand'), `BAF extra bid note is wrong: ${baf2Modal.note}`);
  await page.selectOption('#bid-mode', 'extra');
  await page.fill('#bid-amount', '95');
  await page.fill('#bid-crew', '2');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('BAF extra sealed bid', async () => {
    const j = await readJob('WO-SXP-BAF2');
    return (j?.auction?.bids || []).filter((b) => b.contractorId === 'C-SXP').length === 2 ? j : null;
  });
  const baf2 = await readJob('WO-SXP-BAF2');
  const baf2Mine = baf2.auction.bids.filter((b) => b.contractorId === 'C-SXP').sort((a, b) => Number(a.perBundle) - Number(b.perBundle));
  partner = await readPartner();
  assert.equal(baf2Mine.length, 2, `BAF2 has ${baf2Mine.length} standing sealed bids, not 2.`);
  assert.ok(baf2Mine.every((b) => b.status === 'active'), 'A sealed bid did not stay active.');
  assert.deepEqual(baf2Mine.map((b) => b.perBundle), [95, 100], `The two standing sealed bid rates are wrong: ${JSON.stringify(baf2Mine.map((b) => b.perBundle))}`);
  const extraBid = baf2Mine[0];
  assert.ok(extraBid.paidVia === 'super-token' && extraBid.superTokens === 1 && extraBid.superXpSpent === 850 && extraBid.sealedExtra === true && extraBid.feePaid === 0, `Extra sealed bid fields are wrong: ${JSON.stringify(extraBid)}`);
  assert.equal(baf2Mine[1].paidVia, 'funds', `The first sealed bid changed payment: ${baf2Mine[1].paidVia}.`);
  assert.equal(partner.superXp, 850, `Super XP after the extra sealed bid is ${partner.superXp}, not 850.`);
  assert.equal(partner.superTokensUsed, 1, `Super tokens used after the extra sealed bid is ${partner.superTokensUsed}, not 1.`);
  assert.equal(partner.walletBalance, 50, `The extra sealed bid changed partner funds: ${partner.walletBalance}.`);
  assert.equal(partner.bidFeesPaid, 8.93, `The extra sealed bid changed bid fees paid: ${partner.bidFeesPaid}.`);
  assert.equal((baf2.auction.superTokenUses || []).length, 1, `BAF2 superTokenUses has ${(baf2.auction.superTokenUses || []).length} rows, not 1.`);
  assert.ok(baf2.auction.superTokenUses[0].company === 'Super XP Roofing' && baf2.auction.superTokenUses[0].tokens === 1, `BAF2 token use row is wrong: ${JSON.stringify(baf2.auction.superTokenUses[0])}`);
  assert.equal(partner.history.filter((h) => h.type === 'bid').length, 1, `The extra sealed bid added ${partner.history.filter((h) => h.type === 'bid').length} token bid rows, not 1.`);

  await openJob('WO-SXP-BAF2');
  const baf2Page = await page.evaluate(() => ({
    text: document.querySelector('#app')?.textContent.replace(/\s+/g, ' ').trim() || '',
    splash: document.querySelector('.super-token-splash')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(baf2Page.text.includes('Your sealed bids') && baf2Page.text.includes('$95.00') && baf2Page.text.includes('$100.00') && baf2Page.text.includes('You have two sealed bids standing'), `The partner job page does not show both sealed bids: ${baf2Page.text.slice(0, 700)}`);
  assert.ok(baf2Page.text.includes('1 super token') && baf2Page.splash.includes('Super XP Roofing') && baf2Page.splash.includes('1 super token (850 Super XP)'), `The partner job page does not show the extra bid's super token: ${baf2Page.splash}`);

  await openBidModal('WO-SXP-BAF2');
  const baf2TwoModal = await page.evaluate(() => ({
    bidOptions: [...document.querySelectorAll('#bid-bid-id option')].map((o) => ({ value: o.value, text: o.textContent.replace(/\s+/g, ' ').trim() })),
    hasMode: Boolean(document.querySelector('#bid-mode')),
    note: document.querySelector('#baf-two-bids')?.textContent.replace(/\s+/g, ' ').trim() || '',
    amount: document.querySelector('#bid-amount')?.value || '',
  }));
  assert.equal(baf2TwoModal.hasMode, false, 'A partner with two sealed bids still gets an extra bid option.');
  assert.ok(baf2TwoModal.bidOptions.length === 2 && baf2TwoModal.note.includes('Two sealed bids stand'), `Two-bid modal is wrong: ${JSON.stringify(baf2TwoModal)}`);
  const secondId = (baf2TwoModal.bidOptions.find((o) => o.text.includes('$100.00')) || {}).value || '';
  await page.selectOption('#bid-bid-id', secondId);
  await page.waitForTimeout(200);
  assert.equal(await page.inputValue('#bid-amount'), '100', 'Choosing the second sealed bid did not load its rate.');
  await page.fill('#bid-amount', '101');
  await page.locator('form[data-action="bid-submit"] button[type="submit"]').click();
  await waitModalGone(page);
  await waitForState('BAF two-bid revision', async () => {
    const j = await readJob('WO-SXP-BAF2');
    return (j?.auction?.bids || []).some((b) => b.id === secondId && b.perBundle === 101) ? j : null;
  });
  const baf2Revised = await readJob('WO-SXP-BAF2');
  partner = await readPartner();
  assert.equal(baf2Revised.auction.bids.filter((b) => b.contractorId === 'C-SXP').length, 2, 'A revision added a third sealed bid.');
  assert.equal(baf2Revised.auction.bids.find((b) => b.id === secondId).perBundle, 101, 'The second sealed bid was not revised.');
  assert.equal(partner.superXp, 850, `Revising one of two sealed bids spent Super XP: ${partner.superXp}.`);
  assert.equal(partner.superTokensUsed, 1, `Revising one of two sealed bids used a token: ${partner.superTokensUsed}.`);

  assert.deepEqual(errors, [], `Page errors: ${errors.join(' | ')}`);
  console.log('PASS super XP: buy 2 tokens for $8.93, first bid on each job pays funds ($8.93), later bids use 1 super token (850 Super XP), gold splash on the job and the auction feed + alert to other bidders, BAF revise free, no token choice with 0 tokens, tokens beside XP, buy 2 tokens with 2,000 XP (300 XP profit to Tiger Striped, funds untouched), office tracking per partner');
} finally {
  await browser.close();
  stop();
}
