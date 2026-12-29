// Super XP upgrades on regular XP in the Tiger Market, TradeSbook and the
// Tiger Striped Store, for partners and sales associates.
//
//   npm run build && source scripts/browser-env.sh && node scripts/test-super-xp-upgrade.mjs
//
// Runs a real browser against a local server with the API blocked. Checks:
//   - A partner adds 1 super token (850 Super XP) to a TradeSbook boost:
//     250 XP + 850 Super XP, post pinned 72 hours, badge "Super Boosted".
//   - A partner adds 1 super token to a Tiger Market XP purchase of $1,000:
//     10,000 XP + 850 Super XP, buyer pays $900, Tiger Striped covers $100,
//     the seller still gets $1,000. A sales associate selling the item earns
//     300 XP at the normal rate.
//   - A partner adds 1 super token to a Tiger Striped Store XP order:
//     10% comes off the XP total (17,000 -> 15,300 XP).
//   - With 0 tokens the upgrade choices are hidden.
//   - A sales associate earns XP like a partner, has their own XP desk on the
//     leaderboard, can upgrade in TradeSbook and the Store with super tokens,
//     and buys super tokens with regular XP at 1,000 XP per token (150 XP
//     profit per token to Tiger Striped). Partner funds never move.
//   - The office Super XP table, Super XP history and Money page profit card
//     include sales associate rows.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3532;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-super-xp-upgrade-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'up-owner@example.com', TSF_OWNER_PASSWORD: 'SuperUpgradeTest26!', RESEND_API_KEY: '' },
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
    const at = new Date(now - 3600000).toISOString();
    const xpEarnRow = (id, kind, partnerId, area, action, refId, name, amount, xp) => ({
      id, kind, partnerId, crew: '', crewKey: '', area, action, refId, name, amount, xp,
      at: new Date(now - 7200000).toISOString(),
    });
    state.role = 'contractor';
    state.customerSession = '';
    state.staffSession = 'up@example.com';
    state.staffContractorId = 'C-UP';
    state.ownerEmail = 'up-owner@example.com';
    state.ownerName = 'Upgrade Owner';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'up@example.com' };
    state.profile = { ...(state.profile || {}), email: 'up@example.com', name: 'Up Partner' };
    state.staffAccounts = [];
    state.alerts = [];
    state.audit = [];
    state.roofing = {
      ...(state.roofing || {}),
      contractors: [
        {
          id: 'C-UP', name: 'Up Partner', company: 'Up Roofing', email: 'up@example.com', phone: '403-555-0100', city: 'Calgary',
          crew: 1, crews: ['Crew One'], rating: 4.8, reviews: 0, jobsDone: 0, subscription: 'active', seatPaidMonth: seatMonth,
          last4: '1234', joined: '2026-01-15', safety: 'A', onTime: 98, walletBalance: 50, walletTxns: [], bidFeesPaid: 0, bids: 0,
          superXp: 2550, superTokensUsed: 0, superUpgradesUsed: 0,
          superXpHistory: [
            { id: 'SXP-SEED', at, type: 'buy', tokens: 3, superXp: 2550, amount: 13.39, base: 12.75, gst: 0.64, paidWith: 'funds', label: 'Bought 3 super tokens', by: 'Up Partner' },
          ],
        },
      ],
      salesStaff: [
        {
          id: 'S-01', name: 'Dana Sales', email: 'sales@example.com', phone: '403-555-0123', region: 'Calgary', joined: '2026-01-15',
          subscription: 'active', seatPaidMonth: seatMonth, status: 'active',
          superXp: 1700, superTokensUsed: 0, superUpgradesUsed: 0,
          superXpHistory: [
            { id: 'SXP-SEED-S', at, type: 'buy', tokens: 2, superXp: 1700, amount: 0, paidWith: 'xp', xpSpent: 2000, marginXp: 300, label: 'Bought 2 super tokens with XP', by: 'Dana Sales' },
          ],
        },
      ],
      workOrders: [],
      crewLog: [],
      savedWorkOrders: [],
      xpSpend: [],
      xpEarn: [
        xpEarnRow('XPE-SEED-P', 'partner', 'C-UP', 'market', 'sell', 'MK-SEED', 'Seed sale', 100000, 30000),
        xpEarnRow('XPE-SEED-S', 'sales', 'S-01', 'market', 'sell', 'MK-SEED-S', 'Seed sale', 8333.25, 2500),
      ],
    };
    state.market = {
      listings: [
        {
          id: 'MK-1000', title: 'Thousand Saw', price: 1000, category: 'Tools', condition: 'Used', city: 'Calgary',
          note: 'Saw in good working order.', photo: '', sellerEmail: 'sales@example.com', sellerName: 'Dana Sales', sellerRole: 'sales',
          at: new Date(now - 120000).toISOString(), status: 'live',
        },
      ],
    };
    state.tradesbook = {
      posts: [
        {
          id: 'TS-UP-P', at: new Date(now - 5 * 60000).toISOString(),
          author: { name: 'Up Partner', role: 'contractor', company: 'Up Roofing' },
          body: 'Partner post for the Super XP upgrade check.', tag: 'roofing', photos: [], votes: { up: [], down: [] }, comments: [],
        },
        {
          id: 'TS-UP-S', at: new Date(now - 6 * 60000).toISOString(),
          author: { name: 'Dana Sales', role: 'sales', company: 'Tiger Striped' },
          body: 'Sales associate post for the Super XP upgrade check.', tag: 'roofing', photos: [], votes: { up: [], down: [] }, comments: [],
        },
      ],
      rulesAck: {}, filter: 'hot', q: '', follows: {}, followedAt: {}, saved: {}, seen: {}, stories: [], snaps: [], tagsSeeded: true,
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
  const readOwner = (kind, id) => page.evaluate(({ key, kind, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const c = ((kind === 'sales' ? state.roofing?.salesStaff : state.roofing?.contractors) || []).find((x) => x.id === id) || {};
    return { superXp: c.superXp, upgrades: c.superUpgradesUsed || 0, history: c.superXpHistory || [] };
  }, { key: KEY, kind, id });

  const switchUser = async (role, hash) => {
    await page.evaluate(({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      state.alerts = [];
      if (role === 'sales') {
        state.role = 'sales';
        state.customerSession = '';
        state.staffSession = 'sales@example.com';
        state.staffContractorId = null;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sales@example.com' };
        state.profile = { ...(state.profile || {}), email: 'sales@example.com', name: 'Dana Sales' };
        state.staffAccounts = [];
      } else if (role === 'admin') {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = 'up-owner@example.com';
        state.ownerName = 'Upgrade Owner';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'up-owner@example.com' };
        state.profile = { ...(state.profile || {}), email: 'up-owner@example.com', name: 'Upgrade Owner' };
        state.staffAccounts = [];
      }
      localStorage.setItem(key, JSON.stringify(state));
    }, { key: KEY, role });
    await page.goto('about:blank');
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
  };

  /* ---------- Partner: market offer with 3 super tokens ---------- */
  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#market-xp-offer', { timeout: 15_000 });
  const marketStart = await page.evaluate(() => ({
    tokens: document.querySelector('#market-xp-offer')?.dataset.superTokens || '',
    note: document.querySelector('#market-xp-super-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
    offerText: document.querySelector('#market-xp-offer')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(marketStart.tokens, '3', `Market offer shows ${marketStart.tokens} super tokens, not 3.`);
  assert.ok(marketStart.note.includes('Super XP upgrade') && marketStart.note.includes('10%') && marketStart.note.includes('up to $400') && marketStart.note.includes('3 super tokens'), `Market super upgrade note is wrong: ${marketStart.note}`);
  assert.ok(marketStart.offerText.includes('5% of the purchase'), `Market base offer changed: ${marketStart.offerText}`);

  /* ---------- Partner: TradeSbook Super boost ---------- */
  await page.goto(`${TARGET}#/tradesbook`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('[data-ts-boost="TS-UP-P"]', { timeout: 15_000 });
  await page.locator('[data-ts-boost="TS-UP-P"]').click();
  await page.waitForSelector('#modal-root #ts-boost-id', { state: 'attached', timeout: 10_000 });
  const boostModal = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal h2, #modal-root .modal .modal-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    superBox: document.querySelector('#ts-boost-super-box')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(boostModal.text.includes('This spends 250 XP from 30,000 available') && boostModal.text.includes('24 hours') && boostModal.text.includes('Career XP and rank stay the same') && boostModal.text.includes('cannot be undone'), `TradeSbook base boost text changed: ${boostModal.text}`);
  assert.ok(boostModal.submit.includes('Spend 250 XP and boost'), `Boost submit label is wrong: ${boostModal.submit}`);
  assert.ok(boostModal.superBox.includes('Super XP upgrade') && boostModal.superBox.includes('1 super token') && boostModal.superBox.includes('850 Super XP') && boostModal.superBox.includes('72 hours') && boostModal.superBox.includes('Super Boosted'), `TradeSbook super upgrade choice is wrong: ${boostModal.superBox}`);
  await page.locator('#ts-boost-super').check();
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const p = (s.tradesbook?.posts || []).find((x) => x.id === 'TS-UP-P');
    return Boolean(p && p.boost && p.boost.superUpgrade);
  }, KEY, { timeout: 10_000 });
  const tsAfter = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const p = (s.tradesbook?.posts || []).find((x) => x.id === 'TS-UP-P') || {};
    return {
      boost: p.boost,
      badge: document.querySelector('#post-TS-UP-P .ts-boost-badge')?.textContent.replace(/\s+/g, ' ').trim() || '',
      foot: document.querySelector('#post-TS-UP-P [data-ts-boosted="1"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
      spend: s.roofing?.xpSpend || [],
      earn: s.roofing?.xpEarn || [],
      audit: s.audit || [],
    };
  }, KEY);
  assert.equal(tsAfter.boost.hours, 72, `TradeSbook super boost hours is ${tsAfter.boost.hours}, not 72.`);
  assert.equal(tsAfter.boost.cost, 250, `TradeSbook boost XP cost is ${tsAfter.boost.cost}, not 250.`);
  assert.equal(tsAfter.boost.superUpgrade, true, 'TradeSbook boost is not marked as a Super XP upgrade.');
  assert.equal(tsAfter.boost.superTokens, 1, 'TradeSbook boost superTokens is not 1.');
  assert.equal(tsAfter.boost.superXpSpent, 850, 'TradeSbook boost superXpSpent is not 850.');
  const boostSpanH = (new Date(tsAfter.boost.until).getTime() - new Date(tsAfter.boost.at).getTime()) / 3600000;
  assert.ok(Math.abs(boostSpanH - 72) < 0.01, `TradeSbook super boost lasts ${boostSpanH} hours, not 72.`);
  assert.equal(tsAfter.badge, 'Super Boosted', `TradeSbook super boost badge is "${tsAfter.badge}".`);
  assert.ok(tsAfter.foot.includes('Super Boosted') && tsAfter.foot.includes('pinned'), `TradeSbook super boost footer is "${tsAfter.foot}".`);
  const tsSpend = tsAfter.spend.find((r) => r.area === 'tradesbook' && r.kind === 'partner' && r.partnerId === 'C-UP') || {};
  assert.equal(tsSpend.cost, 250, `TradeSbook spend cost is ${tsSpend.cost}, not 250.`);
  assert.equal(tsSpend.rewardId, 'ts-boost-super', `TradeSbook spend item is ${tsSpend.rewardId}, not ts-boost-super.`);
  assert.equal(tsSpend.superUpgrade, true, 'TradeSbook spend row is not marked superUpgrade.');
  assert.equal(tsSpend.superTokens, 1, 'TradeSbook spend row superTokens is not 1.');
  assert.equal(tsSpend.superXpSpent, 850, 'TradeSbook spend row superXpSpent is not 850.');
  assert.ok(tsSpend.superUpgradeId, 'TradeSbook spend row has no superUpgradeId.');
  let owner = await readOwner('partner', 'C-UP');
  assert.equal(owner.superXp, 1700, `Partner Super XP after TradeSbook is ${owner.superXp}, not 1700.`);
  assert.equal(owner.upgrades, 1, `Partner upgrades used is ${owner.upgrades}, not 1.`);
  assert.equal(owner.history[0]?.type, 'upgrade', `Partner history first row type is ${owner.history[0]?.type}, not upgrade.`);
  assert.equal(owner.history[0]?.tokens, -1, 'Partner upgrade history tokens is not -1.');
  assert.equal(owner.history[0]?.superXp, -850, 'Partner upgrade history superXp is not -850.');
  assert.equal(owner.history[0]?.area, 'tradesbook', `Partner upgrade history area is ${owner.history[0]?.area}, not tradesbook.`);
  assert.equal(owner.history[0]?.id, tsSpend.superUpgradeId, 'Partner upgrade history id does not match the spend row.');
  assert.ok(tsAfter.audit.some((a) => a.action === 'Super XP upgrade' && String(a.subject) === 'C-UP'), 'Audit has no Super XP upgrade entry for the partner.');
  const partnerEarnedAll = tsAfter.earn.filter((r) => r.kind === 'partner' && r.partnerId === 'C-UP').reduce((sum, r) => sum + (Number(r.xp) || 0), 0);
  assert.equal(partnerEarnedAll, 30000, `Partner career XP changed to ${partnerEarnedAll}, not 30000.`);

  /* ---------- Partner: market buy with Super XP upgrade ---------- */
  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#market-xp-offer', { timeout: 15_000 });
  const marketAfterTs = await page.evaluate(() => ({
    tokens: document.querySelector('#market-xp-offer')?.dataset.superTokens || '',
    note: document.querySelector('#market-xp-super-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(marketAfterTs.tokens, '2', `Market offer shows ${marketAfterTs.tokens} super tokens after the TradeSbook upgrade, not 2.`);
  assert.ok(marketAfterTs.note.includes('2 super tokens'), `Market super note does not show 2 tokens: ${marketAfterTs.note}`);
  await page.locator('[data-action="market-buy-open"][data-id="MK-1000"]').click();
  await page.waitForSelector('#modal-root #mk-buy-id', { state: 'attached', timeout: 10_000 });
  const buyModal = await page.evaluate(() => ({
    baseLabel: document.querySelector('label[for="mk-use-xp"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    superLabel: document.querySelector('label[for="mk-use-xp-super"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    receipt: document.querySelector('#modal-root .receipt')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(buyModal.baseLabel.includes('Spend 10,000 XP') && buyModal.baseLabel.includes('save $50') && buyModal.baseLabel.includes('You pay $950') && buyModal.baseLabel.includes('seller still gets $1,000'), `Market base XP label changed: ${buyModal.baseLabel}`);
  assert.ok(buyModal.superLabel.includes('Super XP upgrade') && buyModal.superLabel.includes('1 super token') && buyModal.superLabel.includes('save $100') && buyModal.superLabel.includes('You pay $900') && buyModal.superLabel.includes('seller still gets $1,000'), `Market super XP label is wrong: ${buyModal.superLabel}`);
  assert.ok(buyModal.receipt.includes('10,000 XP + 1 super token') && buyModal.receipt.includes('$900.00 from you') && buyModal.receipt.includes('Tiger Striped covers $100.00') && buyModal.receipt.includes('seller gets $1,000.00'), `Market super receipt is wrong: ${buyModal.receipt}`);
  /* Ticking the upgrade ticks the regular XP box; clearing the regular box clears the upgrade. */
  await page.locator('#mk-use-xp-super').check();
  let link = await page.evaluate(() => ({ base: document.getElementById('mk-use-xp')?.checked, sup: document.getElementById('mk-use-xp-super')?.checked }));
  assert.deepEqual(link, { base: true, sup: true }, `Ticking the market Super XP upgrade did not tick the regular XP box: ${JSON.stringify(link)}`);
  await page.locator('#mk-use-xp').uncheck();
  link = await page.evaluate(() => ({ base: document.getElementById('mk-use-xp')?.checked, sup: document.getElementById('mk-use-xp-super')?.checked }));
  assert.deepEqual(link, { base: false, sup: false }, `Clearing the market regular XP box left the Super XP upgrade ticked: ${JSON.stringify(link)}`);
  await page.locator('#mk-use-xp-super').check();
  link = await page.evaluate(() => ({ base: document.getElementById('mk-use-xp')?.checked, sup: document.getElementById('mk-use-xp-super')?.checked }));
  assert.deepEqual(link, { base: true, sup: true }, `Re-ticking the market Super XP upgrade did not tick the regular XP box: ${JSON.stringify(link)}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#market-xp-offer')?.dataset.xpAvailable === '19950', null, { timeout: 10_000 });
  const sale = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const l = (s.market?.listings || []).find((x) => x.id === 'MK-1000') || {};
    return { l, spend: s.roofing?.xpSpend || [], earn: s.roofing?.xpEarn || [], audit: s.audit || [] };
  }, KEY);
  assert.equal(sale.l.status, 'sold', 'MK-1000 is not sold.');
  assert.equal(sale.l.salePrice, 1000, `MK-1000 salePrice is ${sale.l.salePrice}, not 1000.`);
  assert.equal(sale.l.buyerPays, 900, `MK-1000 buyerPays is ${sale.l.buyerPays}, not 900.`);
  assert.equal(sale.l.xpDiscount, 100, `MK-1000 xpDiscount is ${sale.l.xpDiscount}, not 100.`);
  assert.equal(sale.l.xpCovered, 100, `MK-1000 xpCovered is ${sale.l.xpCovered}, not 100.`);
  assert.equal(sale.l.xpSpent, 10000, `MK-1000 xpSpent is ${sale.l.xpSpent}, not 10000.`);
  assert.equal(sale.l.fee, 0, `MK-1000 fee is ${sale.l.fee}, not 0.`);
  assert.equal(sale.l.net, 1000, `MK-1000 seller net is ${sale.l.net}, not 1000.`);
  assert.equal(sale.l.xpPct, 0.1, `MK-1000 xpPct is ${sale.l.xpPct}, not 0.1.`);
  assert.equal(sale.l.xpSuperUpgrade, true, 'MK-1000 is not marked xpSuperUpgrade.');
  assert.equal(sale.l.superTokens, 1, `MK-1000 superTokens is ${sale.l.superTokens}, not 1.`);
  assert.equal(sale.l.superXpSpent, 850, `MK-1000 superXpSpent is ${sale.l.superXpSpent}, not 850.`);
  assert.ok(sale.l.superUpgradeId, 'MK-1000 has no superUpgradeId.');
  const mSpend = sale.spend.find((r) => r.area === 'market' && r.listingId === 'MK-1000') || {};
  assert.equal(mSpend.kind, 'partner', 'MK-1000 spend kind is not partner.');
  assert.equal(mSpend.cost, 10000, `MK-1000 spend cost is ${mSpend.cost}, not 10000.`);
  assert.equal(mSpend.rewardId, 'market-10-super', `MK-1000 spend item is ${mSpend.rewardId}, not market-10-super.`);
  assert.equal(mSpend.discount, 100, `MK-1000 spend discount is ${mSpend.discount}, not 100.`);
  assert.equal(mSpend.xpPct, 0.1, `MK-1000 spend xpPct is ${mSpend.xpPct}, not 0.1.`);
  assert.equal(mSpend.superUpgrade, true, 'MK-1000 spend row is not marked superUpgrade.');
  assert.equal(mSpend.superTokens, 1, 'MK-1000 spend row superTokens is not 1.');
  assert.equal(mSpend.superXpSpent, 850, 'MK-1000 spend row superXpSpent is not 850.');
  assert.equal(mSpend.superUpgradeId, sale.l.superUpgradeId, 'MK-1000 spend superUpgradeId does not match the listing.');
  assert.ok(sale.earn.some((r) => r.kind === 'partner' && r.partnerId === 'C-UP' && r.action === 'buy' && r.listingId === 'MK-1000' && r.amount === 900 && r.xp === 200), `MK-1000 buyer earn row is wrong: ${JSON.stringify(sale.earn.filter((r) => r.listingId === 'MK-1000'))}`);
  assert.ok(sale.earn.some((r) => r.kind === 'sales' && r.partnerId === 'S-01' && r.action === 'sell' && r.listingId === 'MK-1000' && r.amount === 1000 && r.xp === 300), `MK-1000 sales associate seller earn row is wrong: ${JSON.stringify(sale.earn.filter((r) => r.listingId === 'MK-1000'))}`);
  assert.ok(sale.audit.some((a) => a.action === 'Market sale' && String(a.outcome || '').includes('Super XP upgrade 1 super token (850 Super XP)') && String(a.outcome || '').includes('Tiger Striped covers 10%')), 'Market sale audit is missing the super upgrade text.');
  owner = await readOwner('partner', 'C-UP');
  assert.equal(owner.superXp, 850, `Partner Super XP after the market buy is ${owner.superXp}, not 850.`);
  assert.equal(owner.upgrades, 2, `Partner upgrades used after the market buy is ${owner.upgrades}, not 2.`);
  assert.equal(owner.history[0]?.area, 'market', `Partner upgrade history area is ${owner.history[0]?.area}, not market.`);
  assert.equal(owner.history[0]?.refId, 'MK-1000', `Partner upgrade history refId is ${owner.history[0]?.refId}, not MK-1000.`);

  /* ---------- Partner: store XP order with Super XP upgrade ---------- */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-add-xp-ts-hoodie', { timeout: 15_000 });
  await page.locator('#ts-add-xp-ts-hoodie').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 10_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root #ts-cart-totals', { timeout: 10_000 });
  const cartOpen = await page.evaluate(() => ({
    xp: document.querySelector('#ts-cart-totals')?.dataset.xp || '',
    xpList: document.querySelector('#ts-cart-totals')?.dataset.xpList || '',
    xpSuper: document.querySelector('#ts-cart-totals')?.dataset.xpSuper || '',
    box: document.querySelector('#ts-xp-super-box')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(cartOpen.xp, '17000', `Cart XP total is ${cartOpen.xp}, not 17000.`);
  assert.equal(cartOpen.xpList, '17000', `Cart XP list is ${cartOpen.xpList}, not 17000.`);
  assert.equal(cartOpen.xpSuper, '0', 'Cart XP upgrade is already on before ticking the box.');
  assert.ok(cartOpen.box.includes('Super XP upgrade') && cartOpen.box.includes('1 super token') && cartOpen.box.includes('850 Super XP') && cartOpen.box.includes('10%') && cartOpen.box.includes('You have 1 super token'), `Store super upgrade choice is wrong: ${cartOpen.box}`);
  await page.locator('#ts-use-xp-super').check();
  await page.waitForFunction(() => document.querySelector('#ts-cart-totals')?.dataset.xp === '15300', null, { timeout: 10_000 });
  const cartSuper = await page.evaluate(() => ({
    xp: document.querySelector('#ts-cart-totals')?.dataset.xp || '',
    xpList: document.querySelector('#ts-cart-totals')?.dataset.xpList || '',
    xpSuper: document.querySelector('#ts-cart-totals')?.dataset.xpSuper || '',
    save: document.querySelector('#ts-cart-totals')?.dataset.xpSuperSave || '',
    saveText: document.querySelector('#ts-cart-xp-super-save')?.textContent.replace(/\s+/g, ' ').trim() || '',
    totals: document.querySelector('#ts-cart-totals')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(cartSuper.xp, '15300', `Discounted cart XP total is ${cartSuper.xp}, not 15300.`);
  assert.equal(cartSuper.xpList, '17000', `Cart XP list after tick is ${cartSuper.xpList}, not 17000.`);
  assert.equal(cartSuper.xpSuper, '1', 'Cart does not mark the super upgrade as on.');
  assert.equal(cartSuper.save, '1700', `Cart super saving is ${cartSuper.save}, not 1700.`);
  assert.ok(cartSuper.saveText.includes('Super XP upgrade') && cartSuper.saveText.includes('1 super token') && cartSuper.saveText.includes('1,700 XP'), `Store super saving line is wrong: ${cartSuper.saveText}`);
  assert.ok(cartSuper.totals.includes('17,000 XP') && cartSuper.totals.includes('15,300 XP'), `Store cart totals text is wrong: ${cartSuper.totals}`);
  await page.fill('#ts-ship-street', '12 Tiger Way');
  await page.fill('#ts-ship-city', 'Calgary');
  await page.fill('#ts-ship-postal', 'T2P 2M5');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return (s.tigerStore?.orders || []).some((o) => o.itemId === 'ts-hoodie');
  }, KEY, { timeout: 10_000 });
  const storeAfter = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      order: (s.tigerStore?.orders || []).find((o) => o.itemId === 'ts-hoodie') || {},
      spend: s.roofing?.xpSpend || [],
      audit: s.audit || [],
      cartCount: document.querySelector('#ts-cart-count')?.textContent.trim() || '',
    };
  }, KEY);
  assert.equal(storeAfter.cartCount, '0', 'Top-bar cart count did not return to 0 after checkout.');
  assert.equal(storeAfter.order.pay, 'xp', `Hoodie order pay is ${storeAfter.order.pay}, not xp.`);
  assert.equal(storeAfter.order.xpListPrice, 17000, `Hoodie order xpListPrice is ${storeAfter.order.xpListPrice}, not 17000.`);
  assert.equal(storeAfter.order.xpSpent, 15300, `Hoodie order xpSpent is ${storeAfter.order.xpSpent}, not 15300.`);
  assert.equal(storeAfter.order.xpSuperSave, 1700, `Hoodie order xpSuperSave is ${storeAfter.order.xpSuperSave}, not 1700.`);
  assert.equal(storeAfter.order.superUpgrade, true, 'Hoodie order is not marked superUpgrade.');
  assert.equal(storeAfter.order.superTokens, 1, `Hoodie order superTokens is ${storeAfter.order.superTokens}, not 1.`);
  assert.equal(storeAfter.order.superXpSpent, 850, `Hoodie order superXpSpent is ${storeAfter.order.superXpSpent}, not 850.`);
  assert.ok(storeAfter.order.superUpgradeId, 'Hoodie order has no superUpgradeId.');
  const sSpend = storeAfter.spend.find((r) => r.area === 'store' && r.kind === 'partner' && r.partnerId === 'C-UP') || {};
  assert.equal(sSpend.cost, 15300, `Store spend cost is ${sSpend.cost}, not 15300.`);
  assert.equal(sSpend.rewardId, 'ts-hoodie', `Store spend item is ${sSpend.rewardId}, not ts-hoodie.`);
  assert.equal(sSpend.xpListPrice, 17000, `Store spend xpListPrice is ${sSpend.xpListPrice}, not 17000.`);
  assert.equal(sSpend.superUpgrade, true, 'Store spend row is not marked superUpgrade.');
  assert.equal(sSpend.superTokens, 1, 'Store spend row superTokens is not 1.');
  assert.equal(sSpend.superXpSpent, 850, 'Store spend row superXpSpent is not 850.');
  assert.equal(sSpend.superUpgradeId, storeAfter.order.superUpgradeId, 'Store spend superUpgradeId does not match the order.');
  assert.ok(storeAfter.audit.some((a) => a.action === 'Tiger Striped Store order' && String(a.outcome || '').includes('Super XP upgrade 1 super token (850 Super XP)') && String(a.outcome || '').includes('1,700 XP off')), 'Store order audit is missing the super upgrade text.');
  owner = await readOwner('partner', 'C-UP');
  assert.equal(owner.superXp, 0, `Partner Super XP after the store order is ${owner.superXp}, not 0.`);
  assert.equal(owner.upgrades, 3, `Partner upgrades used after the store order is ${owner.upgrades}, not 3.`);
  assert.equal(owner.history[0]?.area, 'store', `Partner upgrade history area is ${owner.history[0]?.area}, not store.`);
  assert.equal(owner.history[0]?.refId, storeAfter.order.groupId, 'Partner store upgrade history refId does not match the order group.');

  /* ---------- Partner: 0 tokens means no upgrade choices ---------- */
  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#market-xp-offer', { timeout: 15_000 });
  const noTokens = await page.evaluate(() => ({
    tokens: document.querySelector('#market-xp-offer')?.dataset.superTokens || '',
    note: Boolean(document.querySelector('#market-xp-super-note')),
  }));
  assert.equal(noTokens.tokens, '0', `Market offer shows ${noTokens.tokens} tokens with 0 Super XP left.`);
  assert.equal(noTokens.note, false, 'Market super upgrade note shows with 0 tokens.');

  /* ---------- Sales associate: leaderboard XP desk ---------- */
  await switchUser('sales', '#/xp-leaderboard');
  await page.waitForSelector('#sales-xp-desk', { timeout: 15_000 });
  const desk = await page.evaluate(() => ({
    available: document.querySelector('#sales-xp-desk')?.dataset.available || '',
    earned: document.querySelector('#sales-xp-desk')?.dataset.earned || '',
    text: document.querySelector('#sales-xp-desk')?.textContent.replace(/\s+/g, ' ').trim() || '',
    tokens: document.querySelector('#sales-super-tokens')?.dataset.tokens || '',
    superXp: document.querySelector('#sales-super-tokens')?.dataset.superXp || '',
    shop: Boolean(document.querySelector('#sales-xp-shop[data-kind="sales"]')),
    shopAvailable: document.querySelector('#sales-xp-shop')?.dataset.available || '',
    buyBtn: Boolean(document.querySelector('#sales-super-xp-open')),
    earnHistory: document.querySelector('#sales-xp-shop-earn-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(desk.available, '2800', `Sales desk available XP is ${desk.available}, not 2800.`);
  assert.equal(desk.earned, '2800', `Sales desk earned XP is ${desk.earned}, not 2800.`);
  assert.equal(desk.tokens, '2', `Sales desk shows ${desk.tokens} super tokens, not 2.`);
  assert.equal(desk.superXp, '1700', `Sales desk Super XP is ${desk.superXp}, not 1700.`);
  assert.equal(desk.shop, true, 'Sales associate has no Spend XP shop.');
  assert.equal(desk.shopAvailable, '2800', `Sales XP shop available is ${desk.shopAvailable}, not 2800.`);
  assert.equal(desk.buyBtn, true, 'Sales associate has no Buy Super XP button.');
  assert.ok(desk.text.includes('As Dana Sales') && desk.text.includes('100 XP per $333.33') && desk.text.includes('10%') && desk.text.includes('72 hours') && desk.text.includes('1,000 XP per token'), `Sales desk text is incomplete: ${desk.text}`);
  assert.ok(desk.earnHistory.includes('Thousand Saw') && desk.earnHistory.includes('300 XP'), `Sales XP earnings history is missing the market sale: ${desk.earnHistory}`);

  /* ---------- Sales associate: spend XP on a profile reward from the desk ---------- */
  await page.locator('#sales-xp-shop [data-reward="gold"] button').click();
  await page.waitForSelector('#modal-root #xp-buy-reward', { state: 'attached', timeout: 10_000 });
  const rewardModal = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal h2, #modal-root .modal .modal-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    subtitle: document.querySelector('#modal-root .modal .modal-sub, #modal-root .modal .modal-subtitle')?.textContent.replace(/\s+/g, ' ').trim() || '',
    reward: document.getElementById('xp-buy-reward')?.value || '',
    kind: document.getElementById('xp-buy-kind')?.value || '',
  }));
  assert.equal(rewardModal.reward, 'gold', `Sales reward modal reward is ${rewardModal.reward}, not gold.`);
  assert.equal(rewardModal.kind, 'sales', `Sales reward modal kind is ${rewardModal.kind}, not sales.`);
  assert.ok(rewardModal.text.includes('Spend 50 XP?') && rewardModal.text.includes('Gold name for sales associate Dana Sales') && rewardModal.text.includes('from 2,800 available') && rewardModal.text.includes('This cannot be undone'), `Sales reward modal is wrong: ${rewardModal.text}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#sales-xp-desk')?.dataset.available === '2750', null, { timeout: 10_000 });
  const rewardAfter = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      spend: (s.roofing?.xpSpend || []).filter((r) => r.kind === 'sales' && r.area === 'profile'),
      owned: document.querySelector('#sales-xp-shop [data-reward="gold"]')?.dataset.owned || '',
      shopAvailable: document.querySelector('#sales-xp-shop')?.dataset.available || '',
      history: document.querySelector('#sales-xp-shop-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
      shopText: document.querySelector('#sales-xp-shop')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, KEY);
  assert.equal(rewardAfter.spend.length, 1, `Sales has ${rewardAfter.spend.length} profile reward spends, not 1.`);
  assert.equal(rewardAfter.spend[0].rewardId, 'gold', `Sales reward spend item is ${rewardAfter.spend[0].rewardId}, not gold.`);
  assert.equal(rewardAfter.spend[0].cost, 50, `Sales reward spend cost is ${rewardAfter.spend[0].cost}, not 50.`);
  assert.equal(rewardAfter.owned, '1', 'Sales desk does not show Gold name as owned.');
  assert.equal(rewardAfter.shopAvailable, '2750', `Sales XP shop available is ${rewardAfter.shopAvailable}, not 2750.`);
  assert.ok(rewardAfter.history.includes('Gold name') && rewardAfter.history.includes('Undo'), `Sales reward spend is missing from history or cannot be undone: ${rewardAfter.history}`);
  assert.ok(rewardAfter.shopText.includes('50 XP') && rewardAfter.shopText.includes('sales associate'), `Sales XP shop text is wrong: ${rewardAfter.shopText}`);

  /* ---------- Sales associate: TradeSbook Super boost ---------- */
  await page.goto(`${TARGET}#/tradesbook`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('[data-ts-boost="TS-UP-S"]', { timeout: 15_000 });
  await page.locator('[data-ts-boost="TS-UP-S"]').click();
  await page.waitForSelector('#modal-root #ts-boost-id', { state: 'attached', timeout: 10_000 });
  const salesBoostModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    superBox: document.querySelector('#ts-boost-super-box')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(salesBoostModal.text.includes('This spends 250 XP from 2,750 available') && salesBoostModal.text.includes('24 hours'), `Sales TradeSbook base boost text is wrong: ${salesBoostModal.text}`);
  assert.ok(salesBoostModal.superBox.includes('72 hours') && salesBoostModal.superBox.includes('Super Boosted') && salesBoostModal.superBox.includes('2 super tokens'), `Sales TradeSbook upgrade choice is wrong: ${salesBoostModal.superBox}`);
  await page.locator('#ts-boost-super').check();
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const p = (s.tradesbook?.posts || []).find((x) => x.id === 'TS-UP-S');
    return Boolean(p && p.boost && p.boost.superUpgrade);
  }, KEY, { timeout: 10_000 });
  const salesTs = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const p = (s.tradesbook?.posts || []).find((x) => x.id === 'TS-UP-S') || {};
    return {
      boost: p.boost,
      badge: document.querySelector('#post-TS-UP-S .ts-boost-badge')?.textContent.replace(/\s+/g, ' ').trim() || '',
      spend: (s.roofing?.xpSpend || []).filter((r) => r.kind === 'sales'),
    };
  }, KEY);
  assert.equal(salesTs.boost.hours, 72, `Sales TradeSbook super boost hours is ${salesTs.boost.hours}, not 72.`);
  assert.equal(salesTs.boost.superUpgrade, true, 'Sales TradeSbook boost is not a super upgrade.');
  assert.equal(salesTs.badge, 'Super Boosted', `Sales TradeSbook badge is "${salesTs.badge}".`);
  const salesTsSpend = salesTs.spend.find((r) => r.area === 'tradesbook') || {};
  assert.equal(salesTsSpend.partnerId, 'S-01', `Sales TradeSbook spend partnerId is ${salesTsSpend.partnerId}, not S-01.`);
  assert.equal(salesTsSpend.cost, 250, `Sales TradeSbook spend cost is ${salesTsSpend.cost}, not 250.`);
  assert.equal(salesTsSpend.superUpgrade, true, 'Sales TradeSbook spend row is not marked superUpgrade.');
  owner = await readOwner('sales', 'S-01');
  assert.equal(owner.superXp, 850, `Sales Super XP after TradeSbook is ${owner.superXp}, not 850.`);
  assert.equal(owner.upgrades, 1, `Sales upgrades used after TradeSbook is ${owner.upgrades}, not 1.`);
  assert.equal(owner.history[0]?.type, 'upgrade', 'Sales TradeSbook upgrade history type is not upgrade.');
  assert.equal(owner.history[0]?.area, 'tradesbook', `Sales TradeSbook upgrade history area is ${owner.history[0]?.area}, not tradesbook.`);

  /* ---------- Sales associate: store XP order with Super XP upgrade ---------- */
  await page.goto(`${TARGET}#/tiger-store`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-add-xp-ts-ear-plugs', { timeout: 15_000 });
  await page.locator('#ts-add-xp-ts-ear-plugs').click();
  await page.waitForFunction(() => document.querySelector('#ts-cart-count')?.textContent.trim() === '1', null, { timeout: 10_000 });
  await page.locator('#ts-cart-button').click();
  await page.waitForSelector('#modal-root #ts-cart-totals', { timeout: 10_000 });
  const salesCart = await page.evaluate(() => ({
    xp: document.querySelector('#ts-cart-totals')?.dataset.xp || '',
    box: document.querySelector('#ts-xp-super-box')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(salesCart.xp, '1200', `Sales cart XP total is ${salesCart.xp}, not 1200.`);
  assert.ok(salesCart.box.includes('Super XP upgrade') && salesCart.box.includes('1 super token'), `Sales store super upgrade choice is wrong: ${salesCart.box}`);
  await page.locator('#ts-use-xp-super').check();
  await page.waitForFunction(() => document.querySelector('#ts-cart-totals')?.dataset.xp === '1080', null, { timeout: 10_000 });
  await page.fill('#ts-ship-street', '34 Sales Road');
  await page.fill('#ts-ship-city', 'Calgary');
  await page.fill('#ts-ship-postal', 'T2P 2M5');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return (s.tigerStore?.orders || []).some((o) => o.itemId === 'ts-ear-plugs');
  }, KEY, { timeout: 10_000 });
  const salesStore = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      order: (s.tigerStore?.orders || []).find((o) => o.itemId === 'ts-ear-plugs') || {},
      spend: (s.roofing?.xpSpend || []).filter((r) => r.kind === 'sales' && r.area === 'store'),
    };
  }, KEY);
  assert.equal(salesStore.order.pay, 'xp', `Ear plugs order pay is ${salesStore.order.pay}, not xp.`);
  assert.equal(salesStore.order.xpListPrice, 1200, `Ear plugs order xpListPrice is ${salesStore.order.xpListPrice}, not 1200.`);
  assert.equal(salesStore.order.xpSpent, 1080, `Ear plugs order xpSpent is ${salesStore.order.xpSpent}, not 1080.`);
  assert.equal(salesStore.order.xpSuperSave, 120, `Ear plugs order xpSuperSave is ${salesStore.order.xpSuperSave}, not 120.`);
  assert.equal(salesStore.order.superUpgrade, true, 'Ear plugs order is not marked superUpgrade.');
  assert.equal(salesStore.order.superTokens, 1, `Ear plugs order superTokens is ${salesStore.order.superTokens}, not 1.`);
  const salesStoreSpend = salesStore.spend[0] || {};
  assert.equal(salesStoreSpend.partnerId, 'S-01', `Sales store spend partnerId is ${salesStoreSpend.partnerId}, not S-01.`);
  assert.equal(salesStoreSpend.cost, 1080, `Sales store spend cost is ${salesStoreSpend.cost}, not 1080.`);
  assert.equal(salesStoreSpend.superUpgrade, true, 'Sales store spend row is not marked superUpgrade.');
  owner = await readOwner('sales', 'S-01');
  assert.equal(owner.superXp, 0, `Sales Super XP after the store order is ${owner.superXp}, not 0.`);
  assert.equal(owner.upgrades, 2, `Sales upgrades used after the store order is ${owner.upgrades}, not 2.`);
  assert.equal(owner.history[0]?.area, 'store', `Sales store upgrade history area is ${owner.history[0]?.area}, not store.`);

  /* ---------- Sales associate: buy Super XP with regular XP ---------- */
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#sales-xp-desk', { timeout: 15_000 });
  const deskBeforeBuy = await page.evaluate(() => ({
    available: document.querySelector('#sales-xp-desk')?.dataset.available || '',
    tokens: document.querySelector('#sales-super-tokens')?.dataset.tokens || '',
    superXp: document.querySelector('#sales-super-tokens')?.dataset.superXp || '',
    history: document.querySelector('#sales-xp-shop-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(deskBeforeBuy.available, '1420', `Sales available XP after upgrades is ${deskBeforeBuy.available}, not 1420.`);
  assert.equal(deskBeforeBuy.tokens, '0', 'Sales super token chip shows tokens when the balance is 0.');
  assert.equal(deskBeforeBuy.superXp, '0', 'Sales super token chip Super XP is not 0.');
  assert.ok(deskBeforeBuy.history.includes('TradeSbook Super boost') && deskBeforeBuy.history.includes('1,080 XP') && deskBeforeBuy.history.includes('Tiger Striped Store') && deskBeforeBuy.history.includes('Gold name') && deskBeforeBuy.history.includes('Undo'), `Sales spend history is wrong: ${deskBeforeBuy.history}`);
  await page.locator('#sales-super-xp-open').click();
  await page.waitForSelector('#modal-root #super-xp-tokens', { timeout: 10_000 });
  const buyModalSales = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal h2, #modal-root .modal .modal-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    payOptions: [...document.querySelectorAll('#super-xp-pay option')].map((o) => o.value),
    payValue: document.getElementById('super-xp-pay')?.value || '',
  }));
  assert.ok(buyModalSales.text.includes('1,000 XP per token') && buyModalSales.text.includes('Sales associate'), `Sales Buy Super XP modal text is wrong: ${buyModalSales.text}`);
  assert.ok(!buyModalSales.text.includes('partner funds'), `Sales Buy Super XP modal mentions partner funds: ${buyModalSales.text}`);
  assert.deepEqual(buyModalSales.payOptions, ['xp'], `Sales pay options are ${JSON.stringify(buyModalSales.payOptions)}, not only xp.`);
  await page.fill('#super-xp-tokens', '1');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#sales-xp-desk')?.dataset.available === '420', null, { timeout: 10_000 });
  owner = await readOwner('sales', 'S-01');
  assert.equal(owner.superXp, 850, `Sales Super XP after buying with XP is ${owner.superXp}, not 850.`);
  assert.equal(owner.history[0]?.type, 'buy', `Sales XP buy history type is ${owner.history[0]?.type}, not buy.`);
  assert.equal(owner.history[0]?.paidWith, 'xp', 'Sales XP buy history paidWith is not xp.');
  assert.equal(owner.history[0]?.tokens, 1, `Sales XP buy tokens is ${owner.history[0]?.tokens}, not 1.`);
  assert.equal(owner.history[0]?.superXp, 850, `Sales XP buy Super XP is ${owner.history[0]?.superXp}, not 850.`);
  assert.equal(owner.history[0]?.xpSpent, 1000, `Sales XP buy xpSpent is ${owner.history[0]?.xpSpent}, not 1000.`);
  assert.equal(owner.history[0]?.marginXp, 150, `Sales XP buy marginXp is ${owner.history[0]?.marginXp}, not 150.`);
  const salesBuy = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      spend: (s.roofing?.xpSpend || []).filter((r) => r.kind === 'sales' && r.area === 'super-xp'),
      audit: s.audit || [],
      wallet: (s.roofing?.contractors || []).find((c) => c.id === 'C-UP') || {},
      deskTokens: document.querySelector('#sales-super-tokens')?.dataset.tokens || '',
      deskSuperXp: document.querySelector('#sales-super-tokens')?.dataset.superXp || '',
      deskText: document.querySelector('#sales-xp-desk')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, KEY);
  assert.equal(salesBuy.spend.length, 1, `Sales has ${salesBuy.spend.length} super XP spend rows, not 1.`);
  assert.equal(salesBuy.spend[0].cost, 1000, `Sales super XP spend cost is ${salesBuy.spend[0].cost}, not 1000.`);
  assert.equal(salesBuy.spend[0].rewardId, 'super-xp', `Sales super XP spend item is ${salesBuy.spend[0].rewardId}, not super-xp.`);
  assert.equal(salesBuy.spend[0].tokens, 1, `Sales super XP spend tokens is ${salesBuy.spend[0].tokens}, not 1.`);
  assert.equal(salesBuy.spend[0].marginXp, 150, `Sales super XP spend marginXp is ${salesBuy.spend[0].marginXp}, not 150.`);
  assert.equal(salesBuy.deskTokens, '1', `Sales token chip shows ${salesBuy.deskTokens} tokens, not 1.`);
  assert.equal(salesBuy.deskSuperXp, '850', `Sales token chip shows ${salesBuy.deskSuperXp} Super XP, not 850.`);
  assert.equal(salesBuy.wallet.walletBalance, 50, 'Partner funds changed during a sales associate purchase.');
  const salesBuyAudit = salesBuy.audit.find((a) => a.action === 'Super XP bought with XP' && String(a.subject) === 'S-01') || {};
  assert.ok(String(salesBuyAudit.outcome || '').includes('150 XP profit for Tiger Striped') && String(salesBuyAudit.outcome || '').includes('sales associate'), `Sales Super XP audit is wrong: ${JSON.stringify(salesBuyAudit)}`);
  const salesEarnedAll = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return (s.roofing?.xpEarn || []).filter((r) => r.kind === 'sales' && r.partnerId === 'S-01').reduce((sum, r) => sum + (Number(r.xp) || 0), 0);
  }, KEY);
  assert.equal(salesEarnedAll, 2800, `Sales career XP changed to ${salesEarnedAll}, not 2800.`);

  /* ---------- Office: Super XP table, history and Money page include sales ---------- */
  await switchUser('admin', '#/xp-leaderboard');
  await page.waitForSelector('#xp-super-history', { timeout: 15_000 });
  const office = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const row = (id) => {
      const tr = document.querySelector(`tr[data-partner-id="${id}"][data-super-xp]`);
      return tr ? { upgrades: tr.dataset.upgrades || '', profit: tr.dataset.xpProfit || '', text: tr.textContent.replace(/\s+/g, ' ').trim() } : null;
    };
    return {
      partner: row('C-UP'),
      sales: row('S-01'),
      history: document.querySelector('#xp-super-history')?.textContent.replace(/\s+/g, ' ').trim() || '',
      audits: (s.audit || []).filter((a) => ['Super XP upgrade', 'Super XP bought with XP'].includes(a.action)).map((a) => `${a.action} ${a.subject} ${a.outcome}`),
    };
  }, KEY);
  assert.ok(office.partner, 'Office Super XP table has no partner row.');
  assert.equal(office.partner.upgrades, '3', `Partner upgrades in the office table is ${office.partner.upgrades}, not 3.`);
  assert.ok(office.sales, 'Office Super XP table has no sales associate row.');
  assert.equal(office.sales.upgrades, '2', `Sales upgrades in the office table is ${office.sales.upgrades}, not 2.`);
  assert.equal(office.sales.profit, '450', `Sales XP profit in the office table is ${office.sales.profit}, not 450.`);
  assert.ok(office.sales.text.includes('Dana Sales') && office.sales.text.includes('Sales associate') && office.sales.text.includes('450'), `Office sales row text is wrong: ${office.sales.text}`);
  assert.ok(office.history.includes('Super XP upgrade') && office.history.includes('Sales associate') && office.history.includes('TradeSbook Super boost') && office.history.includes('Tiger Market') && office.history.includes('Thousand Saw') && office.history.includes('Tiger Striped Store'), `Office Super XP history is missing upgrade rows: ${office.history}`);
  const upgradeAudits = office.audits.filter((a) => a.startsWith('Super XP upgrade'));
  assert.equal(upgradeAudits.length, 5, `Audit has ${upgradeAudits.length} Super XP upgrade entries, not 5.`);
  assert.ok(office.audits.some((a) => a.startsWith('Super XP bought with XP') && a.includes('sales associate')), 'Audit is missing the sales associate Super XP buy.');

  await page.goto(`${TARGET}#/money`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#money-super-xp', { timeout: 15_000 });
  const money = await page.evaluate(() => {
    const card = document.querySelector('#money-super-xp');
    const tr = card?.querySelector('tr[data-partner-id="S-01"]');
    const ptr = card?.querySelector('tr[data-partner-id="C-UP"]');
    return {
      totalProfit: card?.dataset.xpProfit || '',
      xpTokens: card?.dataset.xpTokens || '',
      fundTokens: card?.dataset.fundTokens || '',
      sales: tr ? { profit: tr.dataset.xpProfit || '', tokens: tr.dataset.xpTokens || '', text: tr.textContent.replace(/\s+/g, ' ').trim() } : null,
      partner: ptr ? { fundTokens: ptr.dataset.fundTokens || '', profit: ptr.dataset.xpProfit || '', tokens: ptr.dataset.xpTokens || '' } : null,
      text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  });
  assert.equal(money.totalProfit, '450', `Money page XP profit is ${money.totalProfit}, not 450.`);
  assert.equal(money.xpTokens, '3', `Money page XP tokens is ${money.xpTokens}, not 3 (2 seeded + 1 bought by the sales associate).`);
  assert.equal(money.fundTokens, '3', `Money page fund tokens is ${money.fundTokens}, not 3.`);
  assert.ok(money.sales, 'Money page Super XP card has no sales associate row.');
  assert.equal(money.sales.profit, '450', `Money page sales profit is ${money.sales.profit}, not 450.`);
  assert.equal(money.sales.tokens, '3', `Money page sales tokens is ${money.sales.tokens}, not 3.`);
  assert.ok(money.sales.text.includes('Dana Sales') && money.sales.text.includes('Sales associate'), `Money page sales row text is wrong: ${money.sales.text}`);
  assert.ok(money.partner && money.partner.fundTokens === '3' && money.partner.profit === '0' && money.partner.tokens === '0', `Money page partner row is wrong: ${JSON.stringify(money.partner)}`);

  assert.deepEqual(errors, [], `Page errors happened: ${JSON.stringify(errors)}`);
  console.log('PASS Super XP upgrades on regular XP: market, TradeSbook, store, partners and sales associates.');
} finally {
  await browser.close();
  /* The local test server keeps its pipes open, so stop it or the process hangs. */
  stop();
}
