// Tiger Market is a live auction: highest dollar wins, unlimited bids, and each
// bid fee is paid with XP (lowest tier), Super XP (middle tier) or a super token
// (top tier). Every bid rewards the bidder and leaves a profit with Tiger Striped.
//
//   npm run build && source scripts/browser-env.sh && node scripts/test-market-auction.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3534;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-market-auction-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'auc-owner@example.com', TSF_OWNER_PASSWORD: 'MarketAucTest26!', RESEND_API_KEY: '' },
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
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
    const at = new Date(now - 7200000).toISOString();
    const partner = (id, name, company, email, extra = {}) => ({
      id, name, company, email, phone: '403-555-0100', city: 'Calgary',
      crew: 1, crews: ['Crew One'], rating: 4.8, reviews: 0, jobsDone: 0, subscription: 'active', seatPaidMonth: seatMonth,
      last4: '1234', joined: '2026-01-15', safety: 'A', onTime: 98, walletBalance: 50, walletTxns: [], bidFeesPaid: 0, bids: 0,
      superXp: 0, superTokensUsed: 0, superUpgradesUsed: 0, superXpHistory: [], ...extra,
    });
    const xpEarnRow = (id, kind, partnerId, area, action, refId, name, amount, xp) => ({
      id, kind, partnerId, crew: '', crewKey: '', area, action, refId, name, amount, xp, at,
    });
    state.customers = [{ id: 'CUST-AUC', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '1 Auction Way', city: 'Calgary', since: '2026-01-15' }];
    state.role = 'contractor';
    state.customerSession = '';
    state.staffSession = 'buyer@example.com';
    state.staffContractorId = 'C-BUY';
    state.ownerEmail = 'auc-owner@example.com';
    state.ownerName = 'Auction Owner';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'buyer@example.com' };
    state.profile = { ...(state.profile || {}), email: 'buyer@example.com', name: 'Buyer Bea' };
    state.staffAccounts = [{ id: 'STAFF-AUC', email: 'crew@example.com', role: 'worker', refId: 'C-BUY', crew: 'Crew One', name: 'Crew Casey', company: 'Buyer Roofing', created: at, status: 'active' }];
    state.alerts = [];
    state.audit = [];
    state.roofing = {
      ...(state.roofing || {}),
      contractors: [
        partner('C-SELL', 'Seller Sam', 'Seller Roofing', 'seller@example.com'),
        partner('C-BUY', 'Buyer Bea', 'Buyer Roofing', 'buyer@example.com', {
          superXp: 1700, superBidsUsed: 0, superTokensUsed: 0, superUpgradesUsed: 0,
          superXpHistory: [{ id: 'SXP-SEED-B', at, type: 'buy', tokens: 2, superXp: 1700, amount: 0, paidWith: 'xp', xpSpent: 2000, marginXp: 300, label: 'Bought 2 super tokens with XP', by: 'Buyer Bea' }],
        }),
        partner('C-RIVAL', 'Rival Ray', 'Rival Roofing', 'rival@example.com'),
      ],
      salesStaff: [],
      workOrders: [],
      crewLog: [],
      savedWorkOrders: [],
      xpSpend: [],
      xpEarn: [
        xpEarnRow('XPE-SEED-B', 'partner', 'C-BUY', 'market', 'sell', 'MK-SEED', 'Seed sale', 100000, 30000),
        xpEarnRow('XPE-SEED-R', 'partner', 'C-RIVAL', 'market', 'sell', 'MK-SEED-R', 'Seed sale', 16666.5, 5000),
      ],
      superWallets: [
        { id: 'SW-SEED-C', kind: 'customer', key: 'customer@example.com', email: 'customer@example.com', name: 'Customer Casey', company: '', partnerId: '', crew: '', roleLabel: 'Customer', superXp: 1700, superXpHistory: [], superTokensUsed: 0, superUpgradesUsed: 0, at },
      ],
    };
    const listing = (id, title, price, minutesAgo, extra = {}) => ({
      id, title, price, category: 'Tools', condition: 'Used', city: 'Calgary',
      note: `${title} in good working order.`, photo: '',
      sellerEmail: 'seller@example.com', sellerName: 'Seller Sam', sellerRole: 'contractor',
      at: new Date(now - minutesAgo * 60000).toISOString(),
      auctionEndsAt: new Date(now - minutesAgo * 60000 + 24 * 3600 * 1000).toISOString(),
      bids: [], status: 'live', ...extra,
    });
    state.market = {
      listings: [
        listing('MK-DRILL', 'Cordless Drill Kit', 1000, 5),
        listing('MK-NOBID', 'Old Ladder', 200, 10),
        listing('MK-EXPIRED', 'Quick Saw', 100, 25 * 60, {
          auctionEndsAt: new Date(now - 60000).toISOString(),
          price: 100,
          bids: [
            { id: 'MB-SEED-1', at: new Date(now - 120000).toISOString(), bidderEmail: 'rival@example.com', bidderName: 'Rival Ray', bidderRole: 'contractor', amount: 400, tier: 'xp', tierRank: 1, status: 'leading', xpKind: 'partner', xpPartnerId: 'C-RIVAL', xpCrew: '' },
            { id: 'MB-SEED-2', at: new Date(now - 60000).toISOString(), bidderEmail: 'buyer@example.com', bidderName: 'Buyer Bea', bidderRole: 'contractor', amount: 450, tier: 'super', tierRank: 2, status: 'leading', xpKind: 'partner', xpPartnerId: 'C-BUY', xpCrew: '' },
          ],
        }),
      ],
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

  const readState = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), KEY);
  const switchUser = async (role, hash) => {
    if (!page.url().startsWith(TARGET)) {
      await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await waitForApp(page);
    }
    await page.evaluate(async ({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      state.alerts = [];
      if (role === 'buyer') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffSession = 'buyer@example.com';
        state.staffContractorId = 'C-BUY';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'buyer@example.com' };
        state.profile = { ...(state.profile || {}), email: 'buyer@example.com', name: 'Buyer Bea' };
      } else if (role === 'rival') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffSession = 'rival@example.com';
        state.staffContractorId = 'C-RIVAL';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'rival@example.com' };
        state.profile = { ...(state.profile || {}), email: 'rival@example.com', name: 'Rival Ray' };
      } else if (role === 'seller') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffSession = 'seller@example.com';
        state.staffContractorId = 'C-SELL';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
        state.profile = { ...(state.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
      } else if (role === 'customer') {
        if (!Array.isArray(state.customers) || !state.customers.some((c) => c && c.email === 'customer@example.com')) {
          state.customers = [{ id: 'CUST-AUC', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '1 Auction Way', city: 'Calgary', since: '2026-01-15' }];
        }
        state.role = 'customer';
        state.customerSession = 'customer@example.com';
        state.staffSession = '';
        state.staffContractorId = null;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'customer@example.com' };
        state.profile = { ...(state.profile || {}), email: 'customer@example.com', name: 'Customer Casey' };
      } else if (role === 'admin') {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = 'auc-owner@example.com';
        state.ownerName = 'Auction Owner';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'auc-owner@example.com' };
        state.profile = { ...(state.profile || {}), email: 'auc-owner@example.com', name: 'Auction Owner' };
      }
      localStorage.setItem(key, JSON.stringify(state));
      await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase('tsf-demo-store');
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = resolve;
      });
    }, { key: KEY, role });
    await page.goto('about:blank');
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
  };
  const openBid = async (id) => {
    await page.locator(`[data-action="market-bid-open"][data-id="${id}"]`).first().click();
    await page.waitForSelector('#modal-root #mk-bid-listing', { state: 'attached', timeout: 10_000 });
  };
  const submitBid = async () => {
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await waitModalGone(page);
  };
  const listingOf = async (id) => {
    const st = await readState();
    return (st.market?.listings || []).find((x) => x.id === id) || {};
  };

  /* ---------- Auction board loads and the expired lot settles to the highest dollar ---------- */
  await switchUser('buyer', '#/market');
  await page.waitForSelector('#market-auction-rules', { timeout: 15_000 });
  const boardStart = await page.evaluate(() => {
    const rules = document.querySelector('#market-auction-rules');
    const text = rules?.textContent.replace(/\s+/g, ' ').trim() || '';
    const hero = document.querySelector('.mk-auction-hero')?.textContent.replace(/\s+/g, ' ').trim() || '';
    return {
      rules: text,
      hero,
      tiers: [...rules.querySelectorAll('.mk-tier-card')].map((el) => ({ id: el.dataset.tier, text: el.textContent.replace(/\s+/g, ' ').trim() })),
      cards: [...document.querySelectorAll('.mk-card')].map((el) => ({ id: el.dataset.listingId, bids: el.dataset.bids, top: el.dataset.topBid, text: el.textContent.replace(/\s+/g, ' ').trim() })),
      sold: document.querySelector('.mk-soldbar')?.textContent.replace(/\s+/g, ' ').trim() || '',
      profit: {
        bids: document.querySelector('#market-auction-profit')?.dataset.bids || '',
        xpProfit: document.querySelector('#market-auction-profit')?.dataset.xpProfit || '',
        superProfit: document.querySelector('#market-auction-profit')?.dataset.superXpProfit || '',
      },
    };
  });
  assert.ok(boardStart.hero.includes('Going, going, gone!') && boardStart.hero.includes('highest dollar wins'), `Auction hero copy is wrong: ${boardStart.hero}`);
  assert.ok(boardStart.rules.includes('Highest dollar wins') && boardStart.rules.includes('unlimited bids'), `Rules are missing highest-dollar or unlimited-bids wording: ${boardStart.rules.slice(0, 400)}`);
  assert.ok(boardStart.rules.includes('250 XP per bid') && boardStart.rules.includes('425 Super XP per bid') && boardStart.rules.includes('1 super token (850 Super XP) per bid'), 'Rules are missing the three bid tier costs.');
  assert.equal(boardStart.tiers.length, 4, `Expected 4 bid tier cards, saw ${boardStart.tiers.length}.`);
  const tierMap = Object.fromEntries(boardStart.tiers.map((t) => [t.id, t.text]));
  assert.ok(tierMap.xp?.includes('250 XP') && tierMap.xp?.includes('+50 XP') && tierMap.xp?.includes('200 XP profit') && tierMap.xp?.includes('Lowest tier'), `XP tier card is wrong: ${tierMap.xp}`);
  assert.ok(tierMap.super?.includes('425 Super XP') && tierMap.super?.includes('+75 Super XP') && tierMap.super?.includes('350 Super XP profit') && tierMap.super?.includes('Middle tier'), `Super XP tier card is wrong: ${tierMap.super}`);
  assert.ok(tierMap.token?.includes('1 super token') && tierMap.token?.includes('+150 Super XP') && tierMap.token?.includes('700 Super XP profit') && tierMap.token?.includes('High tier'), `Token tier card is wrong: ${tierMap.token}`);
  assert.ok(tierMap.money?.includes('$5.25 CAD') && tierMap.money?.includes('No XP reward') && tierMap.money?.includes('$5.00 CAD profit') && tierMap.money?.includes('Top tier') && tierMap.money?.includes('Interac e-Transfer or Stripe'), `Money tier card is wrong: ${tierMap.money}`);
  const drillStart = boardStart.cards.find((c) => c.id === 'MK-DRILL');
  assert.ok(drillStart, 'MK-DRILL is not on the live auction block.');
  assert.equal(drillStart.bids, '0', `MK-DRILL starts with ${drillStart.bids} bids.`);
  assert.ok(drillStart.text.includes('Starting bid') && drillStart.text.includes('$1,000.00') && drillStart.text.includes('Live auction'), `MK-DRILL card is missing the starting bid auction copy: ${drillStart.text}`);
  assert.ok(!boardStart.cards.some((c) => c.id === 'MK-EXPIRED'), 'The expired auction is still on the live block.');
  assert.ok(boardStart.sold.includes('Quick Saw') && boardStart.sold.includes('$450.00'), `Sold bar is missing the settled auction: ${boardStart.sold}`);
  assert.ok(boardStart.profit.bids === '2', `Profit card starts with ${boardStart.profit.bids} bids, not 2.`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'files/market-auction.png' });
  await page.locator('[data-action="market-open"][data-id="MK-DRILL"]').first().click();
  await page.waitForSelector('#modal-root #mk-open-id', { state: 'attached', timeout: 10_000 });
  const detail = await page.evaluate(() => document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(detail.includes('starting bid') && detail.includes('No bids yet') && detail.includes('highest dollar wins'), `Live auction detail modal is wrong: ${detail.slice(0, 300)}`);
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);

  const expired = await listingOf('MK-EXPIRED');
  assert.equal(expired.status, 'sold', 'MK-EXPIRED was not auto-closed.');
  assert.equal(expired.saleType, 'auction', `MK-EXPIRED saleType is ${expired.saleType}.`);
  assert.equal(expired.winningBidId, 'MB-SEED-2', `MK-EXPIRED winner is ${expired.winningBidId}, not the highest dollar.`);
  assert.equal(expired.winningTier, 'super', `MK-EXPIRED winning tier is ${expired.winningTier}.`);
  assert.equal(expired.salePrice, 450, `MK-EXPIRED salePrice is ${expired.salePrice}, not 450.`);
  assert.equal(expired.fee, 22.5, `MK-EXPIRED fee is ${expired.fee}, not 22.5.`);
  assert.equal(expired.net, 427.5, `MK-EXPIRED net is ${expired.net}, not 427.5.`);
  assert.equal(expired.buyerXpEarned, 100, `MK-EXPIRED buyer XP is ${expired.buyerXpEarned}, not 100.`);
  assert.equal(expired.sellerXpEarned, 100, `MK-EXPIRED seller XP is ${expired.sellerXpEarned}, not 100.`);
  let st = await readState();
  assert.equal((expired.bids || []).length, 2, 'Seeded bid count changed.');
  assert.ok((st.audit || []).some((a) => a.action === 'Market auction closed' && String(a.outcome || '').includes('Quick Saw') && String(a.outcome || '').includes('highest bid $450.00 from Buyer Bea')), 'Audit is missing the auto-closed auction sale.');
  assert.ok(!(st.audit || []).some((a) => a.action === 'Market auction extended'), 'Unexpected extension audit on load.');
  console.log('auction board: 3 tiers, rules, expired lot auto-awarded to the highest dollar ($450)');

  /* ---------- Buyer: XP bid (lowest tier) ---------- */
  const buyBtn = await page.locator('[data-action="market-buy-open"][data-id="MK-DRILL"]').count();
  assert.equal(buyBtn, 1, 'Buy now is not shown before the first bid.');
  await openBid('MK-DRILL');
  const bidModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    radios: [...document.querySelectorAll('#modal-root input[name="mk-bid-tier"]')].map((r) => ({ id: r.id, value: r.value, checked: r.checked, disabled: r.disabled })),
    choice: document.querySelector('#mk-bid-choice')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(bidModal.radios.length, 4, `Bid modal shows ${bidModal.radios.length} tiers, not 4.`);
  assert.equal(bidModal.radios.find((r) => r.value === 'xp')?.checked, true, 'XP tier is not the default for a partner with XP.');
  assert.ok(bidModal.choice.includes('XP bid chosen') && bidModal.choice.includes('250 XP') && bidModal.choice.includes('50 XP') && bidModal.choice.includes('200 XP'), `XP tier choice line is wrong: ${bidModal.choice}`);
  assert.ok(bidModal.text.includes('Highest dollar') || bidModal.text.includes('highest dollar'), 'Bid modal does not say highest dollar wins.');
  await page.fill('#mk-bid-amount', '1100');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-DRILL"][data-bids="1"]', { timeout: 10_000 });
  let drill = await listingOf('MK-DRILL');
  assert.equal(drill.bids.length, 1, 'XP bid was not saved.');
  let bid1 = drill.bids[0];
  assert.equal(bid1.amount, 1100, `XP bid amount is ${bid1.amount}.`);
  assert.equal(bid1.tier, 'xp', `XP bid tier is ${bid1.tier}.`);
  assert.equal(bid1.tierRank, 1, 'XP bid rank is not 1.');
  assert.equal(bid1.feeXp, 250, 'XP bid fee is not 250 XP.');
  assert.equal(bid1.bidderRewardXp, 50, 'XP bidder reward is not 50 XP.');
  assert.equal(bid1.tigerProfitXp, 200, 'XP Tiger profit is not 200 XP.');
  assert.equal((drill.bids || []).length, 1, 'Bid count after XP bid is not 1.');
  st = await readState();
  const buyerXpSpend = (st.roofing?.xpSpend || []).filter((r) => r.area === 'market' && r.listingId === 'MK-DRILL' && r.rewardId === 'market-bid-xp');
  assert.equal(buyerXpSpend.length, 1, `Expected 1 XP bid spend row, saw ${buyerXpSpend.length}.`);
  assert.equal(buyerXpSpend[0].cost, 250, `XP bid spend cost is ${buyerXpSpend[0].cost}.`);
  assert.equal(buyerXpSpend[0].kind, 'partner', 'XP bid spend kind is not partner.');
  assert.equal(buyerXpSpend[0].partnerId, 'C-BUY', 'XP bid spend partner is not C-BUY.');
  const buyerRewardRows = (st.roofing?.xpEarn || []).filter((r) => r.area === 'market' && r.listingId === 'MK-DRILL' && r.action === 'bid');
  assert.equal(buyerRewardRows.length, 1, `Expected 1 bidder reward row, saw ${buyerRewardRows.length}.`);
  assert.equal(buyerRewardRows[0].xp, 50, `Bidder reward row XP is ${buyerRewardRows[0].xp}.`);
  const xpAfterBid = await page.evaluate(() => document.querySelector('#market-xp-offer')?.dataset.xpAvailable || '');
  assert.equal(xpAfterBid, '29900', `Available XP after the XP bid is ${xpAfterBid}, not 29900 (30,000 + 100 from the won lot - 250 bid fee + 50 bid reward).`);
  const drillCard = await page.evaluate(() => {
    const el = document.querySelector('.mk-card[data-listing-id="MK-DRILL"]');
    return { text: el?.textContent.replace(/\s+/g, ' ').trim() || '', buyBtns: document.querySelectorAll('[data-action="market-buy-open"][data-id="MK-DRILL"]').length, tier: el?.querySelector('.mk-tier')?.dataset.tier || '' };
  });
  assert.ok(drillCard.text.includes('Buyer Bea leads') && drillCard.text.includes('$1,100.00') && drillCard.tier === 'xp', `Card after XP bid is wrong: ${JSON.stringify(drillCard)}`);
  assert.equal(drillCard.buyBtns, 0, 'Buy now is still offered after the first bid.');
  assert.ok((st.audit || []).some((a) => a.action === 'Market auction bid' && String(a.outcome || '').includes('XP bid (250 XP)') && String(a.outcome || '').includes('Tiger Striped keeps 200 XP profit')), 'Audit is missing the XP bid profit line.');
  console.log('XP bid: 250 XP fee, 50 XP reward, 200 XP Tiger profit, available XP 30,100 -> 29,900');

  /* ---------- Rival: higher dollar takes the lead; matching with the same tier does not ---------- */
  await switchUser('rival', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.fill('#mk-bid-amount', '1200');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-DRILL"][data-bids="2"]', { timeout: 10_000 });
  let leader = (await listingOf('MK-DRILL')).bids.slice().sort((a, b) => b.amount - a.amount || b.tierRank - a.tierRank)[0];
  assert.equal(leader.bidderEmail, 'rival@example.com', 'Rival did not take the lead with $1,200.');
  assert.equal(leader.tier, 'xp', 'Rival bid tier is not xp.');

  await openBid('MK-DRILL');
  await page.fill('#mk-bid-amount', '1200');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForTimeout(600);
  const failedSame = { open: await page.locator('#modal-root #mk-bid-listing').count(), bids: (await listingOf('MK-DRILL')).bids.length };
  assert.equal(failedSame.open, 1, 'Matching the top bid with the same tier closed the modal instead of being refused.');
  assert.equal(failedSame.bids, 2, 'Matching the top bid with the same tier was saved as a new bid.');
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);
  console.log('highest dollar wins: Rival $1,200 takes the lead, a same-tier $1,200 repeat is refused');

  /* ---------- Buyer: Super XP bid matches the top dollar with a higher tier ---------- */
  await switchUser('buyer', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-super').check();
  const superChoice = await page.evaluate(() => document.querySelector('#mk-bid-choice')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(superChoice.includes('Super XP bid chosen') && superChoice.includes('425 Super XP') && superChoice.includes('75 Super XP') && superChoice.includes('350 Super XP'), `Super XP tier choice line is wrong: ${superChoice}`);
  await page.fill('#mk-bid-amount', '1200');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-DRILL"][data-bids="3"]', { timeout: 10_000 });
  drill = await listingOf('MK-DRILL');
  leader = drill.bids.slice().sort((a, b) => b.amount - a.amount || b.tierRank - a.tierRank || Date.parse(a.at) - Date.parse(b.at))[0];
  assert.equal(leader.bidderEmail, 'buyer@example.com', 'Buyer did not take the lead at the same dollar with a higher tier.');
  assert.equal(leader.tier, 'super', 'The tied top bid is not the Super XP tier.');
  assert.equal(leader.amount, 1200, 'Tied top bid amount is not 1200.');
  assert.equal(leader.tierRank, 2, 'Super XP bid rank is not 2.');
  assert.equal(leader.feeSuperXp, 425, 'Super XP bid fee is not 425.');
  assert.equal(leader.bidderRewardSuperXp, 75, 'Super XP bidder reward is not 75.');
  assert.equal(leader.tigerProfitSuperXp, 350, 'Super XP Tiger profit is not 350.');
  st = await readState();
  const buyerRec = (st.roofing?.contractors || []).find((c) => c.id === 'C-BUY') || {};
  assert.equal(buyerRec.superXp, 1350, `Buyer Super XP after the Super XP bid is ${buyerRec.superXp}, not 1350 (1,700 - 425 + 75).`);
  const superHist = (buyerRec.superXpHistory || []).slice(0, 2);
  assert.equal(superHist[0]?.type, 'bid-reward', `Newest Super XP history row is ${superHist[0]?.type}, not bid-reward.`);
  assert.equal(superHist[0]?.superXp, 75, 'Super XP reward row amount is not 75.');
  assert.equal(superHist[1]?.type, 'bid', `Spend history row is ${superHist[1]?.type}, not bid.`);
  assert.equal(superHist[1]?.superXp, -425, 'Super XP spend row amount is not -425.');
  assert.equal(superHist[1]?.itemId, 'market-bid-super', `Super XP spend item is ${superHist[1]?.itemId}.`);
  assert.equal(superHist[1]?.refId, 'MK-DRILL', 'Super XP spend ref is not MK-DRILL.');
  const superCard = await page.evaluate(() => {
    const el = document.querySelector('.mk-card[data-listing-id="MK-DRILL"]');
    return { text: el?.textContent.replace(/\s+/g, ' ').trim() || '', tier: el?.querySelector('.mk-tier')?.dataset.tier || '' };
  });
  assert.ok(superCard.text.includes('Buyer Bea leads') && superCard.tier === 'super', `Card after Super XP tie is wrong: ${JSON.stringify(superCard)}`);
  console.log('Super XP bid: 425 Super XP fee, 75 Super XP reward, 350 Super XP Tiger profit, wins the $1,200 tie');

  /* ---------- Buyer: token bid (top tier), then a higher dollar beats it, then buyer bids again ---------- */
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-token').check();
  const tokenChoice = await page.evaluate(() => document.querySelector('#mk-bid-choice')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(tokenChoice.includes('Token bid chosen') && tokenChoice.includes('1 super token') && tokenChoice.includes('150 Super XP') && tokenChoice.includes('700 Super XP'), `Token tier choice line is wrong: ${tokenChoice}`);
  await page.fill('#mk-bid-amount', '1300');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-DRILL"][data-bids="4"]', { timeout: 10_000 });
  drill = await listingOf('MK-DRILL');
  leader = drill.bids.slice().sort((a, b) => b.amount - a.amount || b.tierRank - a.tierRank)[0];
  assert.equal(leader.tier, 'token', 'The $1,300 bid is not the token tier.');
  assert.equal(leader.bidderRewardSuperXp, 150, 'Token bidder reward is not 150.');
  assert.equal(leader.tigerProfitSuperXp, 700, 'Token Tiger profit is not 700.');
  st = await readState();
  const buyerRec2 = (st.roofing?.contractors || []).find((c) => c.id === 'C-BUY') || {};
  assert.equal(buyerRec2.superXp, 650, `Buyer Super XP after the token bid is ${buyerRec2.superXp}, not 650 (1,350 - 850 + 150).`);
  assert.equal(buyerRec2.superTokensUsed, 1, `Buyer tokens used is ${buyerRec2.superTokensUsed}, not 1.`);
  assert.equal((buyerRec2.superXpHistory || [])[1]?.tokens, -1, 'Token bid history row does not show -1 token.');
  await page.screenshot({ path: 'files/market-auction-bids.png' });

  await switchUser('rival', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  assert.equal(await page.locator('#modal-root [data-action="market-buy-open"]').count(), 0, 'A bid modal shows a Buy now action.');
  await page.fill('#mk-bid-amount', '1400');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-DRILL"][data-bids="5"]', { timeout: 10_000 });
  const rivalCard = await page.evaluate(() => {
    const el = document.querySelector('.mk-card[data-listing-id="MK-DRILL"]');
    return { text: el?.textContent.replace(/\s+/g, ' ').trim() || '', tier: el?.querySelector('.mk-tier')?.dataset.tier || '' };
  });
  assert.ok(rivalCard.text.includes('Rival Ray leads') && rivalCard.text.includes('$1,400.00') && rivalCard.tier === 'xp', `Higher dollar did not beat the token tie-break: ${JSON.stringify(rivalCard)}`);

  await switchUser('buyer', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  assert.equal(await page.locator('#mk-bid-tier-token').isDisabled(), true, 'Token tier is not disabled with under 850 Super XP left.');
  await page.locator('#mk-bid-tier-super').check();
  await page.fill('#mk-bid-amount', '1500');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-DRILL"][data-bids="6"]', { timeout: 10_000 });
  drill = await listingOf('MK-DRILL');
  assert.equal(drill.bids.filter((b) => b.bidderEmail === 'buyer@example.com').length, 4, `Buyer has ${drill.bids.filter((b) => b.bidderEmail === 'buyer@example.com').length} bids, not 4 (unlimited bids).`);
  assert.equal(drill.bids.length, 6, `MK-DRILL has ${drill.bids.length} bids, not 6 total.`);
  leader = drill.bids.slice().sort((a, b) => b.amount - a.amount || b.tierRank - a.tierRank || Date.parse(a.at) - Date.parse(b.at))[0];
  assert.equal(leader.amount, 1500, 'The $1,500 bid is not the leader.');
  assert.equal(leader.tier, 'super', 'The $1,500 lead is not the Super XP tier.');
  const buyerRec3 = ((await readState()).roofing?.contractors || []).find((c) => c.id === 'C-BUY') || {};
  assert.equal(buyerRec3.superXp, 300, `Buyer Super XP after the last Super XP bid is ${buyerRec3.superXp}, not 300 (650 - 425 + 75).`);
  console.log('unlimited bids: 6 bids on one lot; token bid $1,300 beat by higher $1,400; buyer backs in at $1,500');

  /* ---------- Seller closes the auction: highest dollar wins and both sides earn XP ---------- */
  await switchUser('seller', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  const closeBtn = await page.locator('[data-action="market-auction-close"][data-id="MK-DRILL"]').first().count();
  assert.equal(closeBtn, 1, 'Seller has no close button on an auction with bids.');
  await page.locator('[data-action="market-auction-close"][data-id="MK-DRILL"]').first().click();
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const l = (s.market?.listings || []).find((x) => x.id === 'MK-DRILL');
    return Boolean(l && l.status === 'sold');
  }, KEY, { timeout: 10_000 });
  drill = await listingOf('MK-DRILL');
  assert.equal(drill.saleType, 'auction', 'MK-DRILL saleType is not auction.');
  assert.equal(drill.buyerEmail, 'buyer@example.com', `MK-DRILL buyer is ${drill.buyerEmail}.`);
  assert.equal(drill.buyerName, 'Buyer Bea', `MK-DRILL buyer name is ${drill.buyerName}.`);
  assert.equal(drill.salePrice, 1500, `MK-DRILL sale price is ${drill.salePrice}, not 1500.`);
  assert.equal(drill.fee, 75, `MK-DRILL fee is ${drill.fee}, not 75.`);
  assert.equal(drill.net, 1425, `MK-DRILL net is ${drill.net}, not 1425.`);
  assert.equal(drill.winningTier, 'super', `MK-DRILL winning tier is ${drill.winningTier}, not super.`);
  assert.equal(drill.buyerXpEarned, 400, `MK-DRILL buyer XP is ${drill.buyerXpEarned}, not 400.`);
  assert.equal(drill.sellerXpEarned, 400, `MK-DRILL seller XP is ${drill.sellerXpEarned}, not 400.`);
  assert.equal(drill.bids.find((b) => b.id === drill.winningBidId)?.status, 'won', 'Winning bid is not marked won.');
  assert.ok(drill.bids.filter((b) => b.id !== drill.winningBidId).every((b) => b.status === 'outbid'), 'Losing bids are not marked outbid.');
  st = await readState();
  assert.ok((st.roofing?.xpEarn || []).some((r) => r.kind === 'partner' && r.partnerId === 'C-BUY' && r.action === 'buy' && r.listingId === 'MK-DRILL' && r.amount === 1500 && r.xp === 400), 'Buyer purchase XP row is missing.');
  assert.ok((st.roofing?.xpEarn || []).some((r) => r.kind === 'partner' && r.partnerId === 'C-SELL' && r.action === 'sell' && r.listingId === 'MK-DRILL' && r.amount === 1500 && r.xp === 400), 'Seller sale XP row is missing.');
  assert.ok((st.audit || []).some((a) => a.action === 'Market auction closed' && String(a.outcome || '').includes('Cordless Drill Kit') && String(a.outcome || '').includes('highest bid $1,500.00 from Buyer Bea') && String(a.outcome || '').includes('Super XP bid')), 'Audit is missing the auction close with its highest bid and tier.');
  const profit = await page.evaluate(() => {
    const el = document.querySelector('#market-auction-profit');
    return { bids: el?.dataset.bids || '', xp: el?.dataset.xpProfit || '', super: el?.dataset.superXpProfit || '', text: el?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.equal(profit.bids, '8', `Profit card bids is ${profit.bids}, not 8 (2 seeded + 6 new).`);
  assert.equal(profit.xp, '800', `Tiger XP profit from bids is ${profit.xp}, not 800.`);
  assert.equal(profit.super, '1750', `Tiger Super XP profit from bids is ${profit.super}, not 1750.`);
  assert.ok(profit.text.includes('$97.50') && profit.text.includes('Cordless Drill Kit') === false, `Tiger cut total is not $97.50 (5% of $450 + 5% of $1,500): ${profit.text}`);
  console.log('auction close: $1,500 Super XP bid wins, 5% fee $75, buyer and seller +400 XP, bid profit 800 XP + 1,750 Super XP');

  /* ---------- Buyer sees the win in My bids; ledger shows the auction sale ---------- */
  await switchUser('admin', '#/market-ledger');
  await page.waitForSelector('.ml-row', { timeout: 15_000 });
  const ledger = await page.evaluate(() => document.querySelector('#app')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(ledger.includes('Cordless Drill Kit') && ledger.includes('$1,500.00') && ledger.includes('fee $75.00'), 'Market ledger is missing the auction sale or its fee.');
  console.log('market ledger: auction sale and $75 fee recorded');

  /* ---------- Customer: Super XP wallet bids, XP tier is not available, token tier works ---------- */
  await switchUser('customer', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-NOBID"]', { timeout: 15_000 });
  await openBid('MK-NOBID');
  const custModal = await page.evaluate(() => ({
    radios: [...document.querySelectorAll('#modal-root input[name="mk-bid-tier"]')].map((r) => ({ value: r.value, checked: r.checked, disabled: r.disabled })),
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  const custXp = custModal.radios.find((r) => r.value === 'xp');
  assert.equal(custXp?.disabled, true, 'Customer can select the regular XP tier.');
  assert.equal(custModal.radios.find((r) => r.value === 'super')?.checked, true, 'Super XP tier is not the default for a customer with Super XP.');
  assert.equal(custModal.radios.find((r) => r.value === 'token')?.disabled, false, 'Customer with 1,700 Super XP cannot pick the token tier.');
  await page.locator('#mk-bid-tier-token').check();
  await page.fill('#mk-bid-amount', '250');
  await submitBid();
  await page.waitForSelector('[data-listing-id="MK-NOBID"][data-bids="1"]', { timeout: 10_000 });
  const nobid = await listingOf('MK-NOBID');
  assert.equal(nobid.bids[0].bidderEmail, 'customer@example.com', 'Customer bid was not saved.');
  assert.equal(nobid.bids[0].tier, 'token', 'Customer token bid is not the token tier.');
  assert.equal(nobid.bids[0].amount, 250, 'Customer bid amount is not 250.');
  st = await readState();
  const wallet = (st.roofing?.superWallets || []).find((w) => w.kind === 'customer' && w.key === 'customer@example.com') || {};
  assert.equal(wallet.superXp, 1000, `Customer wallet after the token bid is ${wallet.superXp}, not 1000 (1,700 - 850 + 150).`);
  assert.equal(wallet.superTokensUsed, 1, 'Customer wallet tokens used is not 1.');
  assert.equal(wallet.superXpHistory?.[0]?.type, 'bid-reward', `Customer newest wallet row is ${wallet.superXpHistory?.[0]?.type}, not bid-reward.`);
  assert.equal(wallet.superXpHistory?.[0]?.superXp, 150, 'Customer wallet reward is not 150 Super XP.');
  assert.equal(wallet.superXpHistory?.[1]?.superXp, -850, 'Customer wallet token fee is not -850 Super XP.');
  assert.equal(wallet.superXpHistory?.[1]?.refId, 'MK-NOBID', 'Customer wallet token row ref is not MK-NOBID.');
  const custCard = await page.evaluate(() => {
    const el = document.querySelector('.mk-card[data-listing-id="MK-NOBID"]');
    return { text: el?.textContent.replace(/\s+/g, ' ').trim() || '', tier: el?.querySelector('.mk-tier')?.dataset.tier || '', buy: document.querySelectorAll('[data-action="market-buy-open"][data-id="MK-NOBID"]').length };
  });
  assert.ok(custCard.text.includes('Customer Casey leads') && custCard.text.includes('$250.00') && custCard.tier === 'token', `Customer bid card is wrong: ${JSON.stringify(custCard)}`);
  assert.equal(custCard.buy, 0, 'Buy now is still shown after the customer bid.');
  console.log('customer: Super XP wallet token bid works (1,700 -> 1,000 Super XP) and XP tier stays unavailable');

  /* ---------- Phone width: the auction page does not scroll sideways ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#market-auction-rules', { timeout: 15_000 });
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach((b) => { if (b.textContent.trim() === 'Not now') b.click(); });
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overflow <= 1, `Market page is ${overflow}px wider than a 390px phone screen.`);
  await page.screenshot({ path: 'files/market-auction-phone.png' });
  await page.setViewportSize({ width: 1280, height: 1100 });
  console.log('phone width: market auction page has no sideways overflow');

  assert.deepEqual(errors, [], `Page errors happened: ${JSON.stringify(errors)}`);
  console.log('PASS Tiger Market auction: highest dollar, unlimited bids, XP / Super XP / token tiers, profit for both sides, rules and auction design.');
} finally {
  await browser.close();
  stop();
}
