// Tiger Market floor and boost rules: floor set by the seller, seller floor
// boosts (XP 3%, Super XP 5.5%, 1 token 8% max under $2,000), bidder boosts
// (XP 3%, Super XP 5.5%, 2 tokens 8% under $2,000), one boost per bid, no
// boosting your own leading bid, no boosting a first bid, no boosting at $2,000+.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3539;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-market-floor-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'floor-owner@example.com', TSF_OWNER_PASSWORD: 'MarketFloorTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', () => {});
server.stderr.on('data', () => {});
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
    state.customers = [{ id: 'CUST-FL', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '1 Floor Way', city: 'Calgary', since: '2026-01-15' }];
    state.role = 'contractor';
    state.customerSession = '';
    state.staffSession = 'seller@example.com';
    state.staffContractorId = 'C-SELL';
    state.ownerEmail = 'floor-owner@example.com';
    state.ownerName = 'Floor Owner';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
    state.profile = { ...(state.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
    state.staffAccounts = [];
    state.alerts = [];
    state.audit = [];
    state.roofing = {
      ...(state.roofing || {}),
      contractors: [
        partner('C-SELL', 'Seller Sam', 'Seller Roofing', 'seller@example.com', {
          superXp: 2550, superXpHistory: [{ id: 'SXP-SEED-S', at, type: 'buy', tokens: 3, superXp: 2550, amount: 0, paidWith: 'xp', xpSpent: 3000, marginXp: 450, label: 'Bought 3 super tokens with XP', by: 'Seller Sam' }],
        }),
        partner('C-BUY', 'Buyer Bea', 'Buyer Roofing', 'buyer@example.com', {
          superXp: 3400, superTokensUsed: 0, superXpHistory: [{ id: 'SXP-SEED-B', at, type: 'buy', tokens: 4, superXp: 3400, amount: 0, paidWith: 'xp', xpSpent: 4000, marginXp: 600, label: 'Bought 4 super tokens with XP', by: 'Buyer Bea' }],
        }),
        partner('C-RIVAL', 'Rival Ray', 'Rival Roofing', 'rival@example.com'),
      ],
      salesStaff: [],
      workOrders: [],
      crewLog: [],
      savedWorkOrders: [],
      xpSpend: [],
      xpEarn: [
        xpEarnRow('XPE-SEED-S', 'partner', 'C-SELL', 'market', 'sell', 'MK-SEED', 'Seed sale', 100000, 30000),
        xpEarnRow('XPE-SEED-B', 'partner', 'C-BUY', 'market', 'sell', 'MK-SEED', 'Seed sale', 100000, 30000),
        xpEarnRow('XPE-SEED-R', 'partner', 'C-RIVAL', 'market', 'sell', 'MK-SEED', 'Seed sale', 16666.5, 5000),
      ],
      superWallets: [],
    };
    state.market = {
      listings: [{
        id: 'MK-DRILL', title: 'Cordless Drill Kit', price: 1000, floorPrice: 1000,
        category: 'Tools', condition: 'Used', city: 'Calgary', note: 'Good working order.', photo: '',
        sellerEmail: 'seller@example.com', sellerName: 'Seller Sam', sellerRole: 'contractor',
        at: new Date(now - 300000).toISOString(),
        auctionEndsAt: new Date(now - 300000 + 24 * 3600 * 1000).toISOString(),
        bids: [], status: 'live',
      }],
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
      const set = (email, name, cid) => {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffSession = email;
        state.staffContractorId = cid;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
        state.profile = { ...(state.profile || {}), email, name };
      };
      if (role === 'seller') set('seller@example.com', 'Seller Sam', 'C-SELL');
      else if (role === 'buyer') set('buyer@example.com', 'Buyer Bea', 'C-BUY');
      else if (role === 'rival') set('rival@example.com', 'Rival Ray', 'C-RIVAL');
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
  const listingOf = async (id) => {
    const st = await readState();
    return (st.market?.listings || []).find((x) => x.id === id) || {};
  };
  const openBid = async (id) => {
    await page.locator(`[data-action="market-bid-open"][data-id="${id}"]`).first().click();
    await page.waitForSelector('#modal-root #mk-bid-listing', { state: 'attached', timeout: 10_000 });
  };
  const modalText = () => page.evaluate(() => document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '');
  const lastToast = () => page.evaluate(() => {
    const t = [...document.querySelectorAll('#toasts .toast')].pop();
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const submit = async () => {
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await sleep(350);
  };

  /* ---------- Seller: floor exists at $1,000 and can be raised once with XP +3% ---------- */
  await switchUser('seller', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  let drill = await listingOf('MK-DRILL');
  assert.equal(drill.floorPrice, 1000, `Floor is ${drill.floorPrice}, not 1000.`);
  const floorBtn = page.locator('[data-action="market-floor-open"][data-id="MK-DRILL"]').first();
  assert.equal(await floorBtn.count(), 1, 'Seller has no Raise floor button before the first bid.');
  await floorBtn.click();
  await page.waitForSelector('#modal-root input[name="mk-floor-boost"]', { state: 'attached', timeout: 10_000 });
  const floorModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    radios: [...document.querySelectorAll('#modal-root input[name="mk-floor-boost"]')].map((r) => ({ id: r.value, checked: r.checked, disabled: r.disabled })),
  }));
  assert.equal(floorModal.radios.length, 3, `Floor boost modal has ${floorModal.radios.length} options, not 3.`);
  assert.equal(floorModal.radios.find((r) => r.id === 'floor-xp')?.checked, true, 'XP floor boost is not the default.');
  assert.ok(floorModal.text.includes('New floor $1,030.00') && floorModal.text.includes('New floor $1,055.00') && floorModal.text.includes('New floor $1,080.00'), `Floor boost modal is missing the new floor amounts: ${floorModal.text}`);
  await submit();
  await waitModalGone(page);
  drill = await listingOf('MK-DRILL');
  assert.equal(drill.floorPrice, 1030, `Floor after XP boost is ${drill.floorPrice}, not 1030.`);
  assert.equal(drill.price, 1030, `Starting price after XP boost is ${drill.price}, not 1030.`);
  assert.equal(drill.floorBoost?.id, 'floor-xp', `Floor boost id is ${drill.floorBoost?.id}.`);
  assert.equal(drill.floorBoost?.pct, 0.03, 'Floor boost pct is not 0.03.');
  assert.equal(await page.locator('[data-action="market-floor-open"][data-id="MK-DRILL"]').count(), 0, 'Raise floor is still offered after the floor was raised.');
  let st = await readState();
  const floorSpend = (st.roofing?.xpSpend || []).filter((r) => r.area === 'market' && r.listingId === 'MK-DRILL' && r.cost === 250 && r.rewardId === 'market-bid-floor-xp');
  assert.equal(floorSpend.length, 1, `Expected 1 XP floor boost spend row, saw ${floorSpend.length}.`);
  assert.ok((st.audit || []).some((a) => a.action === 'Market floor raised' && String(a.outcome || '').includes('$1,000.00 to $1,030.00')), 'Audit is missing the floor raise.');
  console.log('seller floor boost: $1,000 floor raised 3% to $1,030 with XP, charged once, locked after');

  /* ---------- First bid must reach the floor and cannot carry a boost ---------- */
  await switchUser('rival', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  let bidModal = await page.evaluate(() => ({
    boosts: [...document.querySelectorAll('#modal-root input[name="mk-bid-boost"]')].map((r) => ({ value: r.value, disabled: r.disabled })),
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(bidModal.boosts.length, 4, `Bid modal has ${bidModal.boosts.length} boost choices, not 4.`);
  assert.ok(bidModal.boosts.filter((b) => b.value !== 'none').every((b) => b.disabled), 'A boost is enabled on the first bid.');
  assert.ok(bidModal.text.includes('No boost on the first bid'), 'Bid modal is missing the first-bid boost lock note.');
  await page.fill('#mk-bid-amount', '1000');
  await submit();
  assert.ok(await page.locator('#modal-root #mk-bid-listing').count() === 1, 'A bid below the floor was accepted.');
  assert.equal((await listingOf('MK-DRILL')).bids.length, 0, 'A bid below the floor was saved.');
  await page.fill('#mk-bid-amount', '1030');
  await submit();
  await waitModalGone(page);
  drill = await listingOf('MK-DRILL');
  assert.equal(drill.bids.length, 1, 'The first bid at the floor was not saved.');
  assert.equal(drill.bids[0].amount, 1030, `First bid is ${drill.bids[0].amount}, not 1030.`);
  assert.equal(drill.bids[0].boost, null, 'The first bid carries a boost.');
  console.log('floor rule: $1,000 bid refused below the $1,030 floor; first bid at the floor saved; no boost on first bid');

  /* ---------- Buyer: XP bid + XP bid boost (+3%) on top of a base bid that already beats the leader ---------- */
  await switchUser('buyer', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-xp').check();
  await page.locator('#mk-bid-boost-bid-xp').check();
  await page.fill('#mk-bid-amount', '1100');
  const preview = await page.evaluate(() => document.getElementById('mk-bid-boost-preview')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(preview.includes('$1,100.00') && preview.includes('$1,133.00') && preview.includes('$33.00'), `Boost preview is wrong: ${preview}`);
  await submit();
  await waitModalGone(page);
  drill = await listingOf('MK-DRILL');
  const buyerBid = drill.bids.find((b) => b.bidderEmail === 'buyer@example.com');
  assert.ok(buyerBid, 'Buyer boosted bid was not saved.');
  assert.equal(buyerBid.amount, 1133, `Boosted bid amount is ${buyerBid.amount}, not 1133.`);
  assert.equal(buyerBid.baseAmount, 1100, `Boosted bid base is ${buyerBid.baseAmount}, not 1100.`);
  assert.equal(buyerBid.boost?.id, 'bid-xp', `Boost id is ${buyerBid.boost?.id}.`);
  assert.equal(buyerBid.boost?.add, 33, `Boost add is ${buyerBid.boost?.add}, not 33.`);
  st = await readState();
  const buyerSpend = (st.roofing?.xpSpend || []).filter((r) => r.area === 'market' && r.listingId === 'MK-DRILL' && r.partnerId === 'C-BUY');
  assert.equal(buyerSpend.length, 2, `Expected 2 buyer XP spend rows (bid fee + boost), saw ${buyerSpend.length}.`);
  assert.equal(buyerSpend.reduce((n, r) => n + Number(r.cost || 0), 0), 500, 'Buyer XP spend is not 250 bid fee + 250 boost.');
  const buyerRewards = (st.roofing?.xpEarn || []).filter((r) => r.area === 'market' && r.listingId === 'MK-DRILL' && r.action === 'bid' && r.bidId === buyerBid.id);
  assert.equal(buyerRewards.length, 1, 'A boost paid a reward row.');
  assert.equal(buyerRewards[0].xp, 50, `Bid reward is ${buyerRewards[0].xp}, not 50.`);
  console.log('bid boost: base $1,100 that beats the leader + XP boost 3% = $1,133, extra 250 XP, no reward on the boost');

  /* ---------- Buyer leads: cannot boost own bid, even if the radio is forced on ---------- */
  await openBid('MK-DRILL');
  bidModal = await page.evaluate(() => ({
    boosts: [...document.querySelectorAll('#modal-root input[name="mk-bid-boost"]')].map((r) => ({ value: r.value, disabled: r.disabled })),
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(bidModal.boosts.filter((b) => b.value !== 'none').every((b) => b.disabled), 'A boost is enabled for the current leader.');
  assert.ok(bidModal.text.includes('You are the current leader'), 'Bid modal is missing the self-lead boost lock note.');
  await page.evaluate(() => {
    const r = document.getElementById('mk-bid-boost-bid-xp');
    r.disabled = false;
    r.checked = true;
  });
  await page.fill('#mk-bid-amount', '1200');
  await submit();
  const selfToast = await lastToast();
  assert.ok(selfToast.includes('You lead already'), `Self-boost was not refused: ${selfToast}`);
  assert.equal(await page.locator('#modal-root #mk-bid-listing').count(), 1, 'Self-boost closed the modal instead of being refused.');
  assert.equal((await listingOf('MK-DRILL')).bids.filter((b) => b.bidderEmail === 'buyer@example.com').length, 1, 'A self-boost bid was saved.');
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);
  console.log('loophole closed: buyer cannot boost their own leading bid; refused even when the radio is forced on');

  /* ---------- Rival takes the lead, then buyer uses 2 tokens for +8% under $2,000 ---------- */
  await switchUser('rival', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-xp').check();
  await page.fill('#mk-bid-amount', '1200');
  await submit();
  await waitModalGone(page);
  assert.equal((await listingOf('MK-DRILL')).bids.slice(-1)[0].amount, 1200, 'Rival did not take the lead at $1,200.');

  await switchUser('buyer', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-xp').check();
  await page.locator('#mk-bid-boost-bid-token').check();
  await page.fill('#mk-bid-amount', '1500');
  const tokenPreview = await page.evaluate(() => document.getElementById('mk-bid-boost-preview')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(tokenPreview.includes('$1,500.00') && tokenPreview.includes('$1,620.00') && tokenPreview.includes('$120.00'), `Token boost preview is wrong: ${tokenPreview}`);
  await submit();
  await waitModalGone(page);
  drill = await listingOf('MK-DRILL');
  const tokenBid = drill.bids.find((b) => b.boost?.id === 'bid-token');
  assert.ok(tokenBid, '2-token boosted bid was not saved.');
  assert.equal(tokenBid.amount, 1620, `2-token boosted bid is ${tokenBid.amount}, not 1620.`);
  assert.equal(tokenBid.baseAmount, 1500, `2-token boosted base is ${tokenBid.baseAmount}, not 1500.`);
  assert.equal(tokenBid.boost?.tokens, 2, 'Token boost did not record 2 tokens.');
  assert.equal(tokenBid.boost?.add, 120, `2-token boost add is ${tokenBid.boost?.add}, not 120.`);
  st = await readState();
  const buyerPartner = (st.roofing?.contractors || []).find((c) => c.id === 'C-BUY');
  assert.equal(buyerPartner?.superXp, 1700, `Buyer Super XP after 2-token boost is ${buyerPartner?.superXp}, not 1700.`);
  assert.equal(buyerPartner?.superTokensUsed, 2, `Buyer tokens used is ${buyerPartner?.superTokensUsed}, not 2.`);
  console.log('token bid boost: base $1,500 under $2,000 + 2 tokens 8% = $1,620, 2 tokens spent, balance 3,400 -> 1,700');

  /* ---------- At $2,000 and above: the 8% token boost is refused ---------- */
  await switchUser('rival', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-xp').check();
  await page.fill('#mk-bid-amount', '2100');
  await submit();
  await waitModalGone(page);

  await switchUser('buyer', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  await openBid('MK-DRILL');
  await page.locator('#mk-bid-tier-xp').check();
  await page.locator('#mk-bid-boost-bid-token').check();
  await page.fill('#mk-bid-amount', '2200');
  const overPreview = await page.evaluate(() => document.getElementById('mk-bid-boost-preview')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(overPreview.includes('under $2,000'), `Token boost over $2,000 preview is wrong: ${overPreview}`);
  await submit();
  const overToast = await lastToast();
  assert.ok(overToast.includes('Boost is for purchases under $2,000'), `Token boost over $2,000 was not refused: ${overToast}`);
  assert.equal(await page.locator('#modal-root #mk-bid-listing').count(), 1, 'Token boost over $2,000 closed the modal instead of being refused.');
  assert.equal((await listingOf('MK-DRILL')).bids.filter((b) => b.boost?.id === 'bid-token').length, 1, 'A token boost over $2,000 was saved.');
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);
  console.log('loophole closed: 2-token 8% boost refused on a $2,200 bid (purchases under $2,000 only)');

  /* ---------- After bids are in: seller cannot raise the floor again ---------- */
  await switchUser('seller', '#/market');
  await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15_000 });
  assert.equal(await page.locator('[data-action="market-floor-open"][data-id="MK-DRILL"]').count(), 0, 'Seller can raise the floor after bids are in.');
  await page.locator('[data-action="market-open"][data-id="MK-DRILL"]').first().click();
  await page.waitForSelector('#modal-root #mk-open-id', { state: 'attached', timeout: 10_000 });
  const detail = await modalText();
  assert.ok(detail.includes('Floor') && detail.includes('$1,030.00') && detail.includes('locked now that bidding has started'), `Detail floor copy is wrong: ${detail.slice(0, 400)}`);
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);
  assert.deepEqual(errors, [], `Page errors: ${errors.join(' | ')}`);
  console.log('floor locked after first bid; page errors none');
  console.log('PASS Tiger Market floor and boosts: seller floor, 3% / 5.5% / 8% boosts, under $2,000 cap, one per bid, no self-boost, locked floor.');
} finally {
  await browser.close();
  stop();
}
