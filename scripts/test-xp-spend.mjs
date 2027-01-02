// Available XP can be spent on TradeSbook post boosts and Tiger Market discounts.
//
//   node scripts/test-xp-spend.mjs
//
// Runs a real browser against a local server with the API blocked. Checks:
//   - A partner with 30,030 XP boosts a TradeSbook post for 250 XP (pinned,
//     Boosted badge, 24-hour boost, balance drops to 29,780, career XP stays).
//   - At Tiger Market a $4,001 listing cannot use the XP offer; a $4,000
//     listing spends 10,000 XP for $200 off (buyer pays $3,800, seller gets
//     $4,000, fee $0); a $1,000 listing spends 10,000 XP for $50 off. With
//     9,780 XP left, a $500 listing shows the 220 XP shortfall and no checkbox.
//   - A signed-in crew member can spend its own crew XP on TradeSbook and
//     Market, separate from the partner's balance.
//   - The office sees no XP offer or boost buttons, no Mark 5% collected
//     button on XP-covered sales, and the covered amounts in the Market ledger.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3522;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-xp-spend-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'xp-owner@example.com', TSF_OWNER_PASSWORD: 'XpSpendTest26!', RESEND_API_KEY: '' },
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

const daysAgo = (n) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

const partner = (id, name, company, crews) => ({
  id,
  name,
  company,
  email: `${id.toLowerCase()}@example.com`,
  phone: '403-555-0100',
  city: 'Calgary',
  crew: crews.length,
  crews,
  rating: 4.8,
  reviews: 2,
  jobsDone: 0,
  subscription: 'active',
  seatPaidMonth: '2026-12',
  last4: '1234',
  joined: '2026-01-15',
  safety: 'A',
  onTime: 98,
});

const PARTNER = partner('C-XP', 'Exact Partner', 'Exact XP Roofing', ['Crew Hi', 'Crew Low']);
const SELLER = partner('C-SELL', 'Market Seller', 'Seller Roofing', ['Crew Seller']);
const today = daysAgo(0);
const JOBS = [
  {
    id: 'WO-XP-HI',
    customer: 'XP Customer',
    customerEmail: 'xp.customer@example.com',
    address: '10 High XP Way',
    city: 'Calgary',
    postal: 'T2P 2M5',
    trade: 'roofing',
    product: 'Asphalt shingles',
    colour: 'Charcoal',
    bundles: 300000,
    areaSqft: 10000,
    estimate: 20000,
    status: 'completed',
    createdAt: '2026-11-01T10:00:00.000Z',
    installed: { [today]: 300000 },
    crewInstalled: { 'Crew Hi': { [today]: 300000 } },
    crewPhotos: [],
    materials: [],
    permits: [],
    safetySignoffs: [],
    auction: {
      status: 'closed',
      winnerId: 'C-XP',
      awardedAt: '2026-11-02T10:00:00.000Z',
      manualPricing: true,
      listedPerBundle: 100,
      reservePerBundle: 80,
      bids: [{ id: 'B-WO-XP-HI', contractorId: 'C-XP', status: 'won', crewName: 'Crew Hi', perBundle: 100, amount: 300000 * 100, at: '2026-11-02T09:00:00.000Z' }],
      watchers: [],
    },
  },
];

const listing = (id, title, price, minutes) => ({
  id,
  title,
  price,
  category: 'Tools',
  condition: 'Used',
  city: 'Calgary',
  note: `${title} in good working order.`,
  photo: '',
  sellerEmail: 'seller@example.com',
  sellerName: 'Market Seller',
  sellerRole: 'contractor',
  at: new Date(Date.now() - minutes * 60000).toISOString(),
  status: 'live',
});
const LISTINGS = [
  listing('MK-4001', 'Over Cap Compressor', 4001, 4),
  { ...listing('MK-4000', 'Four Thousand Nailer', 4000, 3), sellerEmail: 'c-sell@example.com' },
  listing('MK-1000', 'Thousand Saw', 1000, 2),
  listing('MK-500', 'Five Hundred Ladder', 500, 1),
];

const POSTS = [
  {
    id: 'TS-HOT',
    at: new Date(Date.now() - 5 * 60000).toISOString(),
    author: { name: 'Market Seller', role: 'contractor', company: 'Seller Roofing' },
    body: 'High score post from the market seller about step flashing corners.',
    tag: 'roofing',
    photos: [],
    votes: { up: [{ name: 'Crew Hi', at: new Date().toISOString() }, { name: 'Exact Partner', at: new Date().toISOString() }, { name: 'Crew Seller', at: new Date().toISOString() }, { name: 'Market Seller', at: new Date().toISOString() }, { name: 'Crew Low', at: new Date().toISOString() }], down: [] },
    comments: [],
  },
  {
    id: 'TS-PARTNER',
    at: new Date(Date.now() - 120 * 60000).toISOString(),
    author: { name: 'Exact Partner', role: 'contractor', company: 'Exact XP Roofing' },
    body: 'Partner roof edge detail ready for the crew before the rain.',
    tag: 'roofing',
    photos: [],
    votes: { up: [], down: [] },
    comments: [],
  },
  {
    id: 'TS-CREW',
    at: new Date(Date.now() - 180 * 60000).toISOString(),
    author: { name: 'Crew Hi', role: 'worker', company: 'Exact XP Roofing' },
    body: 'Crew Hi finished the ridge cap and cleaned the gutters today.',
    tag: 'roofing',
    photos: [],
    votes: { up: [], down: [] },
    comments: [],
  },
];

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}
const waitModalGone = (page) => page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
const readState = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), KEY);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await waitForApp(page);

  await page.evaluate(async ({ key, partnerOne, partnerTwo, allJobs, listings, posts }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = '';
    state.staffContractorId = null;
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.alerts = [];
    state.audit = [];
    state.staffAccounts = [];
    state.roofing = { ...(state.roofing || {}), contractors: [partnerOne, partnerTwo], workOrders: allJobs, crewLog: [], savedWorkOrders: [], xpSpend: [] };
    state.market = { listings };
    state.tradesbook = { posts, rulesAck: {}, filter: 'hot', q: '', follows: {}, followedAt: {}, saved: {}, seen: {}, stories: [], snaps: [], tagsSeeded: true };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, partnerOne: PARTNER, partnerTwo: SELLER, allJobs: JOBS, listings: LISTINGS, posts: POSTS });
  await page.goto('about:blank');

  const switchUser = async (role) => {
    if (!page.url().startsWith(TARGET)) {
      await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await waitForApp(page);
    }
    await page.evaluate(async ({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const workOrders = await new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => {
            try { req.result.createObjectStore('kv'); } catch {}
          };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains('kv')) return resolve(null);
              const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:workOrders');
              get.onsuccess = () => resolve(get.result || null);
              get.onerror = () => resolve(null);
            } catch { resolve(null); }
          };
          req.onerror = () => resolve(null);
          req.onblocked = () => resolve(null);
          setTimeout(() => resolve(null), 1500);
        } catch { resolve(null); }
      });
      if (Array.isArray(workOrders) && workOrders.length) state.roofing = { ...(state.roofing || {}), workOrders };
      state.alerts = [];
      if (role === 'crew') {
        state.role = 'worker';
        state.customerSession = '';
        state.staffContractorId = 'C-XP';
        state.staffSession = 'crew.hi@example.com';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'crew.hi@example.com' };
        state.profile = { ...(state.profile || {}), email: 'crew.hi@example.com', name: 'Crew Hi' };
        state.staffAccounts = [{ id: 'STAFF-XP-HI', email: 'crew.hi@example.com', role: 'worker', refId: 'C-XP', crew: 'Crew Hi', name: 'Crew Hi', company: 'Exact XP Roofing', created: '2026-12-01T10:00:00.000Z', status: 'active' }];
      } else if (role === 'sales') {
        state.role = 'sales';
        state.customerSession = '';
        state.staffSession = 'sales@example.com';
        state.staffContractorId = null;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sales@example.com' };
        state.profile = { ...(state.profile || {}), email: 'sales@example.com', name: 'Sales Associate' };
        state.staffAccounts = [];
      } else if (role === 'partner') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffContractorId = 'C-XP';
        state.staffSession = 'c-xp@example.com';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'c-xp@example.com' };
        state.profile = { ...(state.profile || {}), email: 'c-xp@example.com', name: 'Exact Partner' };
        state.staffAccounts = [];
      } else {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = 'owner@example.com';
        state.ownerName = 'Owner Account';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
        state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
        state.staffAccounts = [];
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
  };

  /* ---------- Partner: TradeSbook boost ---------- */
  await switchUser('partner');
  await page.goto(`${TARGET}#/tradesbook`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-xp-balance', { timeout: 15_000 });
  const tsStart = await page.evaluate(() => ({
    available: document.querySelector('#ts-xp-balance')?.dataset.xpAvailable || '',
    text: document.querySelector('#ts-xp-balance')?.textContent.replace(/\s+/g, ' ').trim() || '',
    first: document.querySelector('.ts-post')?.id || '',
    ids: [...document.querySelectorAll('.ts-post')].map((el) => el.id),
    boostText: document.querySelector('[data-ts-boost="TS-PARTNER"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    boostButtons: document.querySelectorAll('[data-ts-boost]').length,
  }));
  assert.equal(tsStart.available, '30030', `Partner initial available XP is ${tsStart.available}, not 30030.`);
  assert.ok(tsStart.text.includes('30,030 XP available') && tsStart.text.includes('boost 250 XP'), `TradeSbook XP chip text is wrong: ${tsStart.text}`);
  assert.equal(tsStart.first, 'post-TS-HOT', `TradeSbook initial first post is ${tsStart.first}, not the hot post.`);
  assert.equal(tsStart.boostText, 'Boost · 250 XP', `Partner own-post boost button text is "${tsStart.boostText}".`);
  assert.equal(tsStart.boostButtons, 1, `Partner sees ${tsStart.boostButtons} boost buttons, not only on their own post.`);

  await page.locator('[data-ts-boost="TS-PARTNER"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const boostSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    postId: document.querySelector('#ts-boost-id')?.value || '',
  }));
  assert.equal(boostSheet.title, 'Boost this post for 250 XP?', `Boost confirm title is "${boostSheet.title}".`);
  assert.ok(boostSheet.text.includes('This spends 250 XP from 30,030 available') && boostSheet.text.includes('24 hours') && boostSheet.text.includes('Career XP and rank stay the same') && boostSheet.text.includes('cannot be undone'), `Boost confirm text is incomplete: ${boostSheet.text}`);
  assert.equal(boostSheet.submit, 'Spend 250 XP and boost', `Boost confirm button is "${boostSheet.submit}".`);
  assert.equal(boostSheet.postId, 'TS-PARTNER', `Boost confirm post id is "${boostSheet.postId}".`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#ts-xp-balance')?.dataset.xpAvailable === '29780' && document.querySelector('#post-TS-PARTNER')?.dataset.boosted === '1', null, { timeout: 10_000 });

  const afterBoost = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const post = (state.tradesbook?.posts || []).find((p) => p.id === 'TS-PARTNER');
    const other = (state.tradesbook?.posts || []).find((p) => p.id === 'TS-HOT');
    const first = document.querySelector('.ts-post');
    return {
      available: document.querySelector('#ts-xp-balance')?.dataset.xpAvailable || '',
      firstId: first?.id || '',
      firstBoosted: first?.dataset.boosted || '',
      badge: document.querySelector('#post-TS-PARTNER .ts-boost-badge')?.textContent.replace(/\s+/g, ' ').trim() || '',
      footBoosted: Boolean(document.querySelector('#post-TS-PARTNER [data-ts-boosted="1"]')),
      repeatBoost: document.querySelectorAll('#post-TS-PARTNER [data-ts-boost]').length,
      otherBoosted: other?.boost || null,
      boost: post?.boost || null,
      spend: (state.roofing?.xpSpend || []).slice(),
    };
  }, KEY);
  assert.equal(afterBoost.available, '29780', `Partner available XP after boost is ${afterBoost.available}, not 29780.`);
  assert.equal(afterBoost.firstId, 'post-TS-PARTNER', `Boosted post is not first; first is ${afterBoost.firstId}.`);
  assert.equal(afterBoost.firstBoosted, '1', 'First post is not marked boosted.');
  assert.ok(afterBoost.badge.includes('Boosted'), `Boosted badge is missing: ${afterBoost.badge}`);
  assert.equal(afterBoost.footBoosted, true, 'Boosted footer marker is missing.');
  assert.equal(afterBoost.repeatBoost, 0, 'Boost button is still shown on an active boosted post.');
  assert.equal(afterBoost.otherBoosted, null, 'Another post was boosted.');
  assert.equal(afterBoost.boost?.by, 'Exact Partner', `Boost by is "${afterBoost.boost?.by}".`);
  assert.equal(afterBoost.boost?.cost, 250, `Boost cost is ${afterBoost.boost?.cost}, not 250.`);
  const boostMs = Date.parse(afterBoost.boost?.until || '') - Date.parse(afterBoost.boost?.at || '');
  assert.ok(Math.abs(boostMs - 24 * 3600 * 1000) < 5000, `Boost duration is ${boostMs} ms, not 24 hours.`);
  assert.equal(afterBoost.spend.length, 1, `Expected 1 spend row after boost, saw ${afterBoost.spend.length}.`);
  assert.equal(afterBoost.spend[0]?.kind, 'partner', 'Boost spend kind is not partner.');
  assert.equal(afterBoost.spend[0]?.partnerId, 'C-XP', 'Boost spend partner is not C-XP.');
  assert.equal(afterBoost.spend[0]?.area, 'tradesbook', `Boost spend area is "${afterBoost.spend[0]?.area}".`);
  assert.equal(afterBoost.spend[0]?.rewardId, 'ts-boost', `Boost spend item is "${afterBoost.spend[0]?.rewardId}".`);
  assert.equal(afterBoost.spend[0]?.cost, 250, 'Boost spend cost is not 250.');
  assert.equal(afterBoost.spend[0]?.postId, 'TS-PARTNER', 'Boost spend postId is not TS-PARTNER.');
  console.log('partner TradeSbook boost: 30,030 XP -> 29,780 XP, post pinned first with Boosted badge for 24 hours, 250 XP row saved');

  /* ---------- Partner: shared balance on the profile and XP unchanged ---------- */
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp', { timeout: 15_000 });
  const partnerProfile = await page.evaluate(() => ({
    total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
    available: document.querySelector('#partner-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
    shop: Boolean(document.querySelector('#partner-xp-shop')),
  }));
  assert.equal(partnerProfile.total, '30,030 XP', `Partner career XP after boost is ${partnerProfile.total}, not 30,030 XP.`);
  assert.ok(partnerProfile.available.includes('29,780 XP available to spend') && partnerProfile.available.includes('250 XP spent'), `Partner balance line after boost is wrong: ${partnerProfile.available}`);
  assert.equal(partnerProfile.shop, true, 'Partner Spend XP card disappeared.');

  /* ---------- Partner: Tiger Market XP discount ---------- */
  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#market-xp-offer', { timeout: 15_000 });
  const marketStart = await page.evaluate(() => {
    const offer = document.querySelector('#market-xp-offer');
    return {
      available: offer?.dataset.xpAvailable || '',
      cost: offer?.dataset.xpCost || '',
      maxPrice: offer?.dataset.maxPrice || '',
      ready: offer?.dataset.ready || '',
      text: offer?.textContent.replace(/\s+/g, ' ').trim() || '',
      cards: document.querySelectorAll('.mk-card').length,
    };
  });
  assert.equal(marketStart.available, '29780', `Market offer available XP is ${marketStart.available}, not 29780.`);
  assert.equal(marketStart.cost, '10000', `Market offer cost is ${marketStart.cost}, not 10000.`);
  assert.equal(marketStart.maxPrice, '4000', `Market offer max price is ${marketStart.maxPrice}, not 4000.`);
  assert.equal(marketStart.ready, '1', 'Market offer is not ready with 29,780 XP.');
  assert.ok(marketStart.text.includes('10,000 XP') && marketStart.text.includes('$4,000') && marketStart.text.includes('5%') && marketStart.text.includes('$200'), `Market XP offer text is incomplete: ${marketStart.text}`);
  assert.equal(marketStart.cards, 4, `Market shows ${marketStart.cards} cards, not 4.`);

  /* Listing over $4,000: no checkbox, over-cap note. */
  await page.locator('[data-action="market-buy-open"][data-id="MK-4001"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const overCap = await page.evaluate(() => ({
    checkbox: Boolean(document.querySelector('#mk-use-xp')),
    note: document.querySelector('#mk-xp-over')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(overCap.checkbox, false, 'The $4,001 listing shows the XP checkbox.');
  assert.ok(overCap.note.includes('up to $4,000'), `Over-cap note is missing: ${overCap.note}`);
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);

  const openBuy = async (id) => {
    await page.locator(`[data-action="market-buy-open"][data-id="${id}"]`).click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    await page.waitForSelector('#modal-root #mk-buy-id', { state: 'attached', timeout: 10_000 });
  };
  const confirmBuy = async (nextAvailable) => {
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await waitModalGone(page);
    await page.waitForFunction((next) => document.querySelector('#market-xp-offer')?.dataset.xpAvailable === next, nextAvailable, { timeout: 10_000 });
  };
  const readListing = async (id) => page.evaluate(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const l = (state.market?.listings || []).find((x) => x.id === id) || {};
    return { listing: l, spend: state.roofing?.xpSpend || [], earn: state.roofing?.xpEarn || [] };
  }, { key: KEY, id });

  /* $4,000 listing: 5% covered = $200, buyer pays $3,800, seller gets $4,000. */
  await openBuy('MK-4000');
  const check4000 = await page.evaluate(() => ({
    checkbox: Boolean(document.querySelector('#mk-use-xp')),
    label: document.querySelector('.mk-xp-check')?.textContent.replace(/\s+/g, ' ').trim() || '',
    receipt: document.querySelector('#modal-root .receipt')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(check4000.checkbox, true, 'The $4,000 listing does not show the XP checkbox.');
  assert.ok(check4000.label.includes('Spend 10,000 XP') && check4000.label.includes('save $200') && check4000.label.includes('You pay $3,800') && check4000.label.includes('seller still gets $4,000'), `$4,000 checkbox label is wrong: ${check4000.label}`);
  assert.ok(check4000.receipt.includes('$3,800.00 from you') && check4000.receipt.includes('Tiger Striped covers $200.00') && check4000.receipt.includes('seller gets $4,000.00'), `$4,000 receipt is wrong: ${check4000.receipt}`);
  await page.locator('#mk-use-xp').check();
  await confirmBuy('20880');
  const sale4000 = await readListing('MK-4000');
  assert.equal(sale4000.listing.status, 'sold', 'MK-4000 is not sold.');
  assert.equal(sale4000.listing.salePrice, 4000, `MK-4000 salePrice is ${sale4000.listing.salePrice}.`);
  assert.equal(sale4000.listing.buyerPays, 3800, `MK-4000 buyerPays is ${sale4000.listing.buyerPays}, not 3800.`);
  assert.equal(sale4000.listing.xpDiscount, 200, `MK-4000 xpDiscount is ${sale4000.listing.xpDiscount}, not 200.`);
  assert.equal(sale4000.listing.xpCovered, 200, `MK-4000 xpCovered is ${sale4000.listing.xpCovered}, not 200.`);
  assert.equal(sale4000.listing.xpSpent, 10000, `MK-4000 xpSpent is ${sale4000.listing.xpSpent}, not 10000.`);
  assert.equal(sale4000.listing.fee, 0, `MK-4000 fee is ${sale4000.listing.fee}, not 0.`);
  assert.equal(sale4000.listing.net, 4000, `MK-4000 seller net is ${sale4000.listing.net}, not 4000.`);
  assert.equal(sale4000.listing.buyerXpEarned, 1100, `MK-4000 buyer XP earned is ${sale4000.listing.buyerXpEarned}, not 1100.`);
  assert.equal(sale4000.listing.sellerXpEarned, 1200, `MK-4000 seller XP earned is ${sale4000.listing.sellerXpEarned}, not 1200.`);
  assert.ok(sale4000.listing.xpSpendId, 'MK-4000 has no xpSpendId.');
  const earn4000 = sale4000.earn.filter((row) => row.area === 'market' && row.listingId === 'MK-4000');
  assert.equal(earn4000.length, 2, `MK-4000 has ${earn4000.length} earn rows, not 2 (buyer and seller).`);
  assert.ok(earn4000.some((row) => row.kind === 'partner' && row.partnerId === 'C-XP' && row.action === 'buy' && row.amount === 3800 && row.xp === 1100), `MK-4000 buyer earn row is wrong: ${JSON.stringify(earn4000)}`);
  assert.ok(earn4000.some((row) => row.kind === 'partner' && row.partnerId === 'C-SELL' && row.action === 'sell' && row.amount === 4000 && row.xp === 1200), `MK-4000 seller earn row is wrong: ${JSON.stringify(earn4000)}`);
  const marketRows4000 = sale4000.spend.filter((row) => row.area === 'market' && row.listingId === 'MK-4000');
  assert.equal(marketRows4000.length, 1, `MK-4000 has ${marketRows4000.length} spend rows, not 1.`);
  assert.equal(marketRows4000[0]?.kind, 'partner', 'MK-4000 spend kind is not partner.');
  assert.equal(marketRows4000[0]?.cost, 10000, 'MK-4000 spend cost is not 10000.');
  assert.equal(marketRows4000[0]?.rewardId, 'market-5', 'MK-4000 spend item is not market-5.');
  assert.equal(marketRows4000[0]?.discount, 200, 'MK-4000 spend discount is not 200.');

  /* $1,000 listing: 5% covered = $50, buyer pays $950, seller gets $1,000. */
  await openBuy('MK-1000');
  const check1000 = await page.evaluate(() => document.querySelector('.mk-xp-check')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(check1000.includes('Spend 10,000 XP') && check1000.includes('save $50') && check1000.includes('You pay $950') && check1000.includes('seller still gets $1,000'), `$1,000 checkbox label is wrong: ${check1000}`);
  await page.locator('#mk-use-xp').check();
  await confirmBuy('11080');
  const sale1000 = await readListing('MK-1000');
  assert.equal(sale1000.listing.buyerPays, 950, `MK-1000 buyerPays is ${sale1000.listing.buyerPays}, not 950.`);
  assert.equal(sale1000.listing.xpDiscount, 50, `MK-1000 xpDiscount is ${sale1000.listing.xpDiscount}, not 50.`);
  assert.equal(sale1000.listing.xpCovered, 50, `MK-1000 xpCovered is ${sale1000.listing.xpCovered}, not 50.`);
  assert.equal(sale1000.listing.fee, 0, `MK-1000 fee is ${sale1000.listing.fee}, not 0.`);
  assert.equal(sale1000.listing.net, 1000, `MK-1000 seller net is ${sale1000.listing.net}, not 1000.`);
  assert.equal(sale1000.spend.filter((row) => row.area === 'market').length, 2, 'Partner market spend rows are not 2 after two buys.');
  assert.equal(sale1000.listing.buyerXpEarned, 200, `MK-1000 buyer XP earned is ${sale1000.listing.buyerXpEarned}, not 200.`);
  assert.equal(sale1000.listing.sellerXpEarned, 0, `MK-1000 seller XP earned is ${sale1000.listing.sellerXpEarned}, not 0.`);

  /* The XP earned on those two buys brings the $500 listing's 10,000 XP option within reach (11,080 available). */
  await openBuy('MK-500');
  const nowAffordable = await page.evaluate(() => ({
    checkbox: Boolean(document.querySelector('#mk-use-xp')),
    note: document.querySelector('.mk-route')?.textContent.replace(/\s+/g, ' ').trim() || '',
    label: document.querySelector('.mk-xp-check')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(nowAffordable.checkbox, true, 'The $500 listing has no XP checkbox even though the partner has 11,080 XP.');
  assert.ok(nowAffordable.label.includes('Spend 10,000 XP') && nowAffordable.label.includes('save $25') && nowAffordable.label.includes('You pay $475') && nowAffordable.label.includes('You have 11,080 XP available'), `$500 checkbox label is wrong: ${nowAffordable.label}`);
  await page.locator('#modal-root [data-modal-close]').first().click();
  await waitModalGone(page);

  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-board', { timeout: 15_000 });
  const partnerBoard = await page.evaluate(() => {
    const tr = document.querySelector('#partner-xp-board tr[data-partner-id="C-XP"]');
    return { xp: tr?.dataset.xp || '', rank: tr?.dataset.rank || '' };
  });
  assert.equal(partnerBoard.xp, '31330', `Partner leaderboard XP after market buys is ${partnerBoard.xp}, not 31330.`);
  assert.equal(partnerBoard.rank, '1', `Partner leaderboard rank after market spends is ${partnerBoard.rank}, not 1.`);
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp', { timeout: 15_000 });
  const partnerAfterMarket = await page.evaluate(() => ({
    total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
    available: document.querySelector('#partner-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(partnerAfterMarket.total, '31,330 XP', `Partner career XP after market buys is ${partnerAfterMarket.total}.`);
  assert.ok(partnerAfterMarket.available.includes('11,080 XP available to spend') && partnerAfterMarket.available.includes('20,250 XP spent'), `Partner balance line after market buys is wrong: ${partnerAfterMarket.available}`);
  await page.goto('about:blank');
  console.log('partner Tiger Market: $4,001 has no XP option; $4,000 saves $200 (pays $3,800 = 11 steps; buyer +1,100 XP; seller +1,200 XP on $4,000 = 12 steps); $1,000 saves $50 (pays $950 = 2 steps; buyer +200 XP); balance 29,780 -> 20,880 -> 11,080; $500 now affordable; career XP 31,330 rank 1');

  /* ---------- Crew: spends own XP on TradeSbook and Market ---------- */
  await switchUser('crew');
  await page.goto(`${TARGET}#/tradesbook`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#ts-xp-balance', { timeout: 15_000 });
  const crewTsStart = await page.evaluate(() => ({
    available: document.querySelector('#ts-xp-balance')?.dataset.xpAvailable || '',
    boost: Boolean(document.querySelector('[data-ts-boost="TS-CREW"]')),
    partnerBoostButton: Boolean(document.querySelector('[data-ts-boost="TS-PARTNER"]')),
  }));
  assert.equal(crewTsStart.available, '30030', `Crew initial available XP is ${crewTsStart.available}, not 30030.`);
  assert.equal(crewTsStart.boost, true, 'Crew Hi has no boost button on its own post.');
  assert.equal(crewTsStart.partnerBoostButton, false, 'Crew Hi sees a boost button on the partner post.');
  await page.locator('[data-ts-boost="TS-CREW"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const crewBoostSheet = await page.evaluate(() => ({
    title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
    postId: document.querySelector('#ts-boost-id')?.value || '',
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(crewBoostSheet.title, 'Boost this post for 250 XP?', `Crew boost confirm title is "${crewBoostSheet.title}".`);
  assert.equal(crewBoostSheet.postId, 'TS-CREW', `Crew boost confirm post id is "${crewBoostSheet.postId}".`);
  assert.ok(crewBoostSheet.text.includes('This spends 250 XP from 30,030 available'), `Crew boost confirm text is wrong: ${crewBoostSheet.text}`);
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction(() => document.querySelector('#ts-xp-balance')?.dataset.xpAvailable === '29780' && document.querySelector('#post-TS-CREW')?.dataset.boosted === '1', null, { timeout: 10_000 });
  const crewAfterBoost = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const ids = [...document.querySelectorAll('.ts-post')].map((el) => el.id);
    return {
      available: document.querySelector('#ts-xp-balance')?.dataset.xpAvailable || '',
      ids,
      crewBoosted: document.querySelector('#post-TS-CREW')?.dataset.boosted || '',
      spend: state.roofing?.xpSpend || [],
    };
  }, KEY);
  assert.equal(crewAfterBoost.available, '29780', `Crew available XP after boost is ${crewAfterBoost.available}, not 29780.`);
  assert.equal(crewAfterBoost.crewBoosted, '1', 'Crew post is not marked boosted.');
  assert.ok(crewAfterBoost.ids.indexOf('post-TS-CREW') < crewAfterBoost.ids.indexOf('post-TS-HOT'), `Crew boosted post is not above the unboosted hot post: ${crewAfterBoost.ids.join(', ')}`);
  const crewBoostRow = crewAfterBoost.spend.find((row) => row.area === 'tradesbook' && row.kind === 'crew' && row.crew === 'Crew Hi');
  assert.ok(crewBoostRow, 'Crew TradeSbook boost spend row is missing.');
  assert.equal(crewBoostRow?.partnerId, 'C-XP', 'Crew boost partner is not C-XP.');
  assert.equal(crewBoostRow?.cost, 250, 'Crew boost cost is not 250.');
  assert.equal(crewBoostRow?.postId, 'TS-CREW', 'Crew boost postId is not TS-CREW.');

  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#market-xp-offer', { timeout: 15_000 });
  const crewMarketStart = await page.evaluate(() => ({
    available: document.querySelector('#market-xp-offer')?.dataset.xpAvailable || '',
    text: document.querySelector('#market-xp-offer')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(crewMarketStart.available, '29780', `Crew market offer available XP is ${crewMarketStart.available}, not 29780.`);
  assert.ok(crewMarketStart.text.includes('same crew XP'), `Crew market offer does not say it uses crew XP: ${crewMarketStart.text}`);
  await openBuy('MK-500');
  const crewCheck = await page.evaluate(() => document.querySelector('.mk-xp-check')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(crewCheck.includes('Spend 10,000 XP') && crewCheck.includes('save $25') && crewCheck.includes('You pay $475') && crewCheck.includes('seller still gets $500'), `Crew $500 checkbox label is wrong: ${crewCheck}`);
  await page.locator('#mk-use-xp').check();
  await confirmBuy('19880');
  const crewSale = await readListing('MK-500');
  assert.equal(crewSale.listing.status, 'sold', 'MK-500 is not sold to the crew.');
  assert.equal(crewSale.listing.buyerName, 'Crew Hi', `MK-500 buyer is ${crewSale.listing.buyerName}, not Crew Hi.`);
  assert.equal(crewSale.listing.buyerEmail, 'crew.hi@example.com', `MK-500 buyer email is ${crewSale.listing.buyerEmail}.`);
  assert.equal(crewSale.listing.buyerPays, 475, `MK-500 buyerPays is ${crewSale.listing.buyerPays}, not 475.`);
  assert.equal(crewSale.listing.xpDiscount, 25, `MK-500 xpDiscount is ${crewSale.listing.xpDiscount}, not 25.`);
  assert.equal(crewSale.listing.xpCovered, 25, `MK-500 xpCovered is ${crewSale.listing.xpCovered}, not 25.`);
  assert.equal(crewSale.listing.fee, 0, `MK-500 fee is ${crewSale.listing.fee}, not 0.`);
  assert.equal(crewSale.listing.net, 500, `MK-500 seller net is ${crewSale.listing.net}, not 500.`);
  assert.equal(crewSale.listing.buyerXpEarned, 100, `MK-500 crew buyer XP earned is ${crewSale.listing.buyerXpEarned}, not 100.`);
  assert.equal(crewSale.listing.sellerXpEarned, 0, `MK-500 seller XP earned is ${crewSale.listing.sellerXpEarned}, not 0.`);
  const crewEarnRow = crewSale.earn.find((row) => row.area === 'market' && row.listingId === 'MK-500' && row.kind === 'crew');
  assert.ok(crewEarnRow, 'Crew market earn row is missing.');
  assert.equal(crewEarnRow?.action, 'buy', 'Crew market earn action is not buy.');
  assert.equal(crewEarnRow?.amount, 475, 'Crew market earn amount is not 475.');
  assert.equal(crewEarnRow?.xp, 100, 'Crew market earn XP is not 100.');
  const crewMarketRow = crewSale.spend.find((row) => row.area === 'market' && row.kind === 'crew' && row.crew === 'Crew Hi');
  assert.ok(crewMarketRow, 'Crew market spend row is missing.');
  assert.equal(crewMarketRow?.partnerId, 'C-XP', 'Crew market partner is not C-XP.');
  assert.equal(crewMarketRow?.cost, 10000, 'Crew market cost is not 10000.');
  assert.equal(crewMarketRow?.listingId, 'MK-500', 'Crew market listingId is not MK-500.');
  const crewSpendTotal = crewSale.spend.filter((row) => row.kind === 'crew' && row.crew === 'Crew Hi').reduce((sum, row) => sum + (Number(row.cost) || 0), 0);
  assert.equal(crewSpendTotal, 10250, `Crew Hi spend rows add up to ${crewSpendTotal}, not 10250.`);
  const partnerSpendTotal = crewSale.spend.filter((row) => row.kind === 'partner' && row.partnerId === 'C-XP').reduce((sum, row) => sum + (Number(row.cost) || 0), 0);
  assert.equal(partnerSpendTotal, 20250, `Partner C-XP spend rows add up to ${partnerSpendTotal}, not 20250.`);

  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp', { timeout: 15_000 });
  const crewPage = await page.evaluate(() => ({
    total: document.querySelector('#crew-xp-total')?.textContent.trim() || '',
    available: document.querySelector('#crew-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(crewPage.total, '30,130 XP', `Crew career XP after spending is ${crewPage.total}, not 30,130 XP.`);
  assert.ok(crewPage.available.includes('19,880 XP available to spend') && crewPage.available.includes('10,250 XP spent'), `Crew balance line after spending is wrong: ${crewPage.available}`);
  await page.goto('about:blank');
  console.log('crew Hi: boosts own TradeSbook post for 250 XP and buys a $500 market listing for 10,000 XP ($25 covered, pays $475 = 1 step; crew +100 XP, seller $500); crew balance 30,030 -> 29,780 -> 19,880; career XP 30,130');

  /* ---------- Office: no spend controls, ledger shows covered sales ---------- */
  await switchUser('admin');
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp', { timeout: 15_000 });
  const adminProfile = await page.evaluate(() => ({
    shop: Boolean(document.querySelector('#partner-xp-shop')),
    available: document.querySelector('#partner-xp-available')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(adminProfile.shop, false, 'The office gets a partner Spend XP card.');
  assert.ok(adminProfile.available.includes('11,080 XP available to spend') && adminProfile.available.includes('20,250 XP spent'), `Office partner balance line is wrong: ${adminProfile.available}`);
  await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const adminMarketOffer = await page.locator('#market-xp-offer').count();
  assert.equal(adminMarketOffer, 0, 'The office gets a market XP offer card.');
  await page.goto(`${TARGET}#/tradesbook`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const adminTs = await page.evaluate(() => ({
    chip: Boolean(document.querySelector('#ts-xp-balance')),
    boosts: document.querySelectorAll('[data-ts-boost]').length,
  }));
  assert.equal(adminTs.chip, false, 'The office gets a TradeSbook XP chip.');
  assert.equal(adminTs.boosts, 0, 'The office gets TradeSbook boost buttons.');

  await page.goto(`${TARGET}#/market-ledger`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('.ml-row', { timeout: 15_000 });
  const ledger = await page.evaluate(() => {
    const rows = {};
    document.querySelectorAll('.ml-row').forEach((el) => {
      const title = el.querySelector('.ml-main b')?.textContent.trim() || '';
      rows[title] = {
        covered: el.dataset.xpCovered || '',
        text: el.textContent.replace(/\s+/g, ' ').trim(),
        collectBtn: Boolean(el.querySelector('[data-action="market-fee-collect"]')),
        reopenBtn: Boolean(el.querySelector('[data-action="market-fee-reopen"]')),
      };
    });
    return {
      rows,
      collectButtons: document.querySelectorAll('[data-action="market-fee-collect"]').length,
      text: document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || '',
    };
  });
  const row4000 = ledger.rows['Four Thousand Nailer'];
  const row1000 = ledger.rows['Thousand Saw'];
  const row500 = ledger.rows['Five Hundred Ladder'];
  assert.ok(row4000 && row1000 && row500, `Market ledger rows are missing: ${Object.keys(ledger.rows).join(', ')}`);
  assert.equal(row4000.covered, '200', `Ledger MK-4000 xp covered is ${row4000.covered}, not 200.`);
  assert.ok(row4000.text.includes('XP covered $200.00') && row4000.text.includes('fee $0.00') && row4000.text.includes('Tiger Striped covered $200.00') && row4000.text.includes('buyer paid $3,800.00'), `Ledger MK-4000 row text is wrong: ${row4000.text}`);
  assert.equal(row4000.collectBtn, false, 'Ledger has a Mark 5% collected button on the $4,000 XP-covered sale.');
  assert.equal(row4000.reopenBtn, false, 'Ledger has an Undo fee button on the $4,000 XP-covered sale.');
  assert.equal(row1000.covered, '50', `Ledger MK-1000 xp covered is ${row1000.covered}, not 50.`);
  assert.ok(row1000.text.includes('XP covered $50.00') && row1000.text.includes('buyer paid $950.00'), `Ledger MK-1000 row text is wrong: ${row1000.text}`);
  assert.equal(row1000.collectBtn, false, 'Ledger has a Mark 5% collected button on the $1,000 XP-covered sale.');
  assert.equal(row500.covered, '25', `Ledger MK-500 xp covered is ${row500.covered}, not 25.`);
  assert.ok(row500.text.includes('XP covered $25.00') && row500.text.includes('buyer paid $475.00'), `Ledger MK-500 row text is wrong: ${row500.text}`);
  assert.equal(row500.collectBtn, false, 'Ledger has a Mark 5% collected button on the $500 XP-covered sale.');
  assert.equal(ledger.collectButtons, 0, `Ledger still has ${ledger.collectButtons} Mark 5% collected buttons on XP-covered sales.`);
  console.log('office: no market XP offer, no TradeSbook XP chip or boost buttons; ledger shows XP covered $200 / $50 / $25, buyer paid amounts, fee $0, and no Mark 5% collected buttons');

  /* ---------- XP spend history, undo for every portal role, tiers, leaderboard rewards and top reward line ---------- */
  await switchUser('partner');
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-shop', { timeout: 15_000 });
  const topBefore = await page.evaluate(() => {
    const box = document.querySelector('#xp-top-rewards');
    const stripe = document.querySelector('.xp-top-stripe');
    const cs = stripe ? getComputedStyle(stripe) : null;
    return {
      exists: Boolean(box),
      tier: box?.dataset.tier || '',
      tierReward: box?.dataset.tierReward || '',
      rewards: box?.dataset.rewards || '',
      xp: box?.dataset.xp || '',
      available: box?.dataset.available || '',
      text: box?.textContent.replace(/\s+/g, ' ').trim() || '',
      weight: cs?.fontWeight || '',
      size: cs?.fontSize || '',
      bg: cs?.backgroundImage || '',
    };
  });
  assert.equal(topBefore.exists, true, 'The top reward line is missing for a signed-in partner.');
  assert.equal(topBefore.tier, 'tiger-legend', `Top reward line tier is ${topBefore.tier}, not tiger-legend.`);
  assert.equal(topBefore.tierReward, 'Tiger Legend badge + legend name', `Top reward line tier reward is "${topBefore.tierReward}".`);
  assert.ok(topBefore.text.includes('Tiger Legend tier') && topBefore.text.includes('Tiger Legend badge + legend name'), `Top reward line does not show the tier reward: ${topBefore.text}`);
  assert.equal(topBefore.rewards, '', `Partner starts with rewards in the top line: ${topBefore.rewards}`);
  assert.equal(topBefore.xp, '31330', `Top reward line XP is ${topBefore.xp}, not 31330.`);
  assert.equal(topBefore.available, '11080', `Top reward line available is ${topBefore.available}, not 11080.`);
  assert.ok(topBefore.text.includes('Tiger Legend') && !topBefore.text.includes('Gold name'), `Top reward line starts with wrong text: ${topBefore.text}`);
  assert.equal(topBefore.weight, '800', `Top reward line font weight is ${topBefore.weight}, not 800.`);
  assert.ok(parseFloat(topBefore.size) >= 15 && parseFloat(topBefore.size) <= 18, `Top reward line font size is ${topBefore.size}, not a little larger.`);
  assert.ok(topBefore.bg.includes('linear-gradient') && topBefore.bg.includes('rgb(201, 120, 58)') && topBefore.bg.includes('rgb(255, 248, 238)'), `Top reward line is not copper-and-white striped: ${topBefore.bg}`);
  const shopHistory0 = await page.evaluate(() => {
    const box = document.querySelector('#partner-xp-shop-history');
    return {
      rows: [...box.querySelectorAll('.xp-history-row')].map((el) => ({ area: el.dataset.area, reward: el.dataset.reward, cost: el.dataset.cost, undone: el.dataset.undone, undo: Boolean(el.querySelector('[data-action="xp-spend-undo-open"]')), text: el.textContent.replace(/\s+/g, ' ').trim() })),
      undoButtons: box.querySelectorAll('[data-action="xp-spend-undo-open"]').length,
    };
  });
  assert.equal(shopHistory0.rows.length, 3, `Partner spend history starts with ${shopHistory0.rows.length} rows, not 3.`);
  assert.equal(shopHistory0.undoButtons, 0, 'Partner spend history has Undo buttons before any reward is bought.');
  assert.deepEqual(shopHistory0.rows.map((r) => r.area).sort(), ['market', 'market', 'tradesbook'], 'Partner spend history does not list TradeSbook and Market spends.');
  assert.ok(shopHistory0.rows.every((r) => !r.undo && r.text.includes('Spent')), 'TradeSbook or Market spends show an Undo button.');

  const buyReward2 = async (rewardId, nextAvailable, nextRows) => {
    await page.locator(`#partner-xp-shop [data-reward="${rewardId}"] [data-action="xp-reward-open"]`).click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await waitModalGone(page);
    await page.waitForFunction(({ next, rows }) => document.querySelector('#partner-xp-shop')?.dataset.available === next && document.querySelectorAll('#partner-xp-shop-history .xp-history-row').length === rows, { next: nextAvailable, rows: nextRows }, { timeout: 10_000 });
  };
  await buyReward2('gold', '11030', 4);
  await buyReward2('tiger', '10930', 5);
  await buyReward2('crown', '10730', 6);
  const partnerRewardState = await page.evaluate((key) => {
    const box = document.querySelector('#xp-top-rewards');
    const shop = document.querySelector('#partner-xp-shop');
    const history = document.querySelector('#partner-xp-shop-history');
    const rows = [...history.querySelectorAll('.xp-history-row')];
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      top: box?.textContent.replace(/\s+/g, ' ').trim() || '',
      topRewards: box?.dataset.rewards || '',
      topTierReward: box?.dataset.tierReward || '',
      topAvailable: box?.dataset.available || '',
      available: shop?.dataset.available || '',
      spent: shop?.dataset.spent || '',
      rewardBadges: document.querySelector('#partner-xp-rewards')?.dataset.rewards || '',
      total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
      obs: rows.map((el) => ({ area: el.dataset.area, reward: el.dataset.reward, cost: el.dataset.cost, undone: el.dataset.undone, undo: Boolean(el.querySelector('[data-action="xp-spend-undo-open"]')) })),
      undoButtons: history.querySelectorAll('[data-action="xp-spend-undo-open"]').length,
      rewardRows: (state.roofing?.xpSpend || []).filter((r) => ['gold', 'tiger', 'crown'].includes(r.rewardId)),
    };
  }, KEY);
  assert.ok(partnerRewardState.top.includes('Tiger Legend') && partnerRewardState.top.includes('Tiger Legend badge + legend name') && partnerRewardState.top.includes('Gold name') && partnerRewardState.top.includes('Tiger badge') && partnerRewardState.top.includes('Crown badge'), `Top reward line after buying rewards is wrong: ${partnerRewardState.top}`);
  assert.equal(partnerRewardState.topTierReward, 'Tiger Legend badge + legend name', `Top reward line tier reward after buying rewards is "${partnerRewardState.topTierReward}".`);
  assert.equal(partnerRewardState.topRewards, 'gold,tiger,crown', `Top reward line rewards are "${partnerRewardState.topRewards}".`);
  assert.equal(partnerRewardState.topAvailable, '10730', `Top reward line available is ${partnerRewardState.topAvailable}, not 10730.`);
  assert.equal(partnerRewardState.available, '10730', `Partner available after three rewards is ${partnerRewardState.available}, not 10730.`);
  assert.equal(partnerRewardState.spent, '20600', `Partner spent after three rewards is ${partnerRewardState.spent}, not 20600.`);
  assert.equal(partnerRewardState.total, '31,330 XP', `Partner career XP after rewards is ${partnerRewardState.total}, not 31,330 XP.`);
  assert.equal(partnerRewardState.rewardBadges, 'gold,tiger,crown', `Partner reward badges are "${partnerRewardState.rewardBadges}".`);
  assert.equal(partnerRewardState.undoButtons, 3, `Partner shop history has ${partnerRewardState.undoButtons} Undo buttons, not 3.`);
  assert.equal(partnerRewardState.obs.filter((r) => r.undo).length, 3, 'Only the three profile reward rows should have Undo in the partner history.');
  assert.equal(partnerRewardState.rewardRows.length, 3, `Saved reward rows are ${partnerRewardState.rewardRows.length}, not 3.`);
  assert.ok(partnerRewardState.rewardRows.every((r) => r.area === 'profile'), 'New reward rows do not carry area profile.');

  /* Partner sees tiers, rewards and all spend history on the leaderboard. */
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#xp-tiers', { timeout: 15_000 });
  await page.waitForSelector('#xp-spend-history', { timeout: 15_000 });
  const lb = await page.evaluate(() => {
    const row = (sel) => {
      const tr = document.querySelector(sel);
      const name = tr?.querySelector('td:nth-child(2) b');
      return tr ? { tier: tr.dataset.tier || '', tierReward: tr.dataset.tierReward || '', rewards: tr.dataset.rewards || '', text: tr.textContent.replace(/\s+/g, ' ').trim(), gold: Boolean(tr.querySelector('.xp-gold-name')), nameClass: name?.className || '', tierRewardBadge: tr.querySelector('.xp-tier-reward')?.textContent.trim() || '' } : null;
    };
    const tiers = [...document.querySelectorAll('#xp-tiers .xp-tier-item')].map((el) => ({ tier: el.dataset.tier, min: el.dataset.min, tierReward: el.dataset.tierReward || '', text: el.textContent.replace(/\s+/g, ' ').trim(), current: el.classList.contains('current') }));
    const history = document.querySelector('#xp-spend-history');
    const earnHistory = document.querySelector('#xp-earn-history');
    return {
      partner: row('#partner-xp-board tr[data-partner-id="C-XP"]'),
      seller: row('#partner-xp-board tr[data-partner-id="C-SELL"]'),
      crew: row('#crew-xp-board tr[data-partner-id="C-XP"][data-crew="Crew Hi"]'),
      tiers,
      historyRows: [...history.querySelectorAll('.xp-history-row')].map((el) => ({ area: el.dataset.area, reward: el.dataset.reward, cost: el.dataset.cost, undone: el.dataset.undone, undo: Boolean(el.querySelector('[data-action="xp-spend-undo-open"]')), text: el.textContent.replace(/\s+/g, ' ').trim() })),
      undoButtons: history.querySelectorAll('[data-action="xp-spend-undo-open"]').length,
      top: Boolean(document.querySelector('#xp-top-rewards')),
      earnRows: [...(earnHistory ? earnHistory.querySelectorAll('.xp-earn-row') : [])].map((el) => ({ area: el.dataset.area, action: el.dataset.action, amount: el.dataset.amount, xp: el.dataset.xp, text: el.textContent.replace(/\s+/g, ' ').trim() })),
      earnText: earnHistory?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  });
  assert.ok(lb.partner && lb.seller && lb.crew, 'Leaderboard is missing partner, seller or crew rows.');
  assert.equal(lb.partner.tier, 'tiger-legend', `C-XP tier is ${lb.partner.tier}, not tiger-legend.`);
  assert.equal(lb.partner.rewards, 'gold,tiger,crown', `C-XP leaderboard rewards are "${lb.partner.rewards}".`);
  assert.ok(lb.partner.text.includes('Gold name') && lb.partner.text.includes('Tiger badge') && lb.partner.text.includes('Crown badge') && lb.partner.text.includes('Tiger Legend'), `C-XP leaderboard row is missing rewards or tier: ${lb.partner.text}`);
  assert.equal(lb.partner.tierReward, 'Tiger Legend badge + legend name', `C-XP row tier reward attr is "${lb.partner.tierReward}".`);
  assert.equal(lb.partner.tierRewardBadge, 'Tiger Legend badge + legend name', `C-XP row tier reward label is "${lb.partner.tierRewardBadge}".`);
  assert.ok(lb.partner.text.includes('Tiger Legend badge + legend name'), `C-XP leaderboard row is missing the tier reward text: ${lb.partner.text}`);
  assert.equal(lb.partner.gold, true, 'C-XP leaderboard name is not gold after buying Gold name.');
  assert.ok(lb.partner.nameClass.includes('xp-gold-name'), `C-XP leaderboard name class is "${lb.partner.nameClass}", not gold.`);
  assert.equal(lb.seller.tier, 'white-stripe', `C-SELL tier is ${lb.seller.tier}, not white-stripe.`);
  assert.equal(lb.seller.tierReward, 'White Stripe badge + white name', `C-SELL tier reward attr is "${lb.seller.tierReward}".`);
  assert.ok(lb.seller.text.includes('White Stripe') && lb.seller.text.includes('White Stripe badge + white name') && lb.seller.text.includes('1,200'), `C-SELL leaderboard row is missing White Stripe, its reward, or the 1,200 selling XP: ${lb.seller.text}`);
  assert.ok(lb.seller.nameClass.includes('xp-tier-name-white-stripe'), `C-SELL leaderboard name class is "${lb.seller.nameClass}", not the White Stripe name colour.`);
  assert.equal(lb.crew.tier, 'tiger-legend', `Crew Hi tier is ${lb.crew.tier}, not tiger-legend.`);
  assert.equal(lb.crew.tierReward, 'Tiger Legend badge + legend name', `Crew Hi tier reward attr is "${lb.crew.tierReward}".`);
  assert.equal(lb.crew.rewards, '', `Crew Hi has unexpected rewards: ${lb.crew.rewards}`);
  assert.ok(lb.crew.text.includes('Tiger Legend') && lb.crew.text.includes('Tiger Legend badge + legend name'), `Crew Hi leaderboard row is missing Tiger Legend or its reward: ${lb.crew.text}`);
  assert.ok(lb.crew.nameClass.includes('xp-tier-name-tiger-legend'), `Crew Hi leaderboard name class is "${lb.crew.nameClass}", not the Tiger Legend name colour.`);
  assert.deepEqual(lb.tiers.map((t) => t.tier), ['copper-cub', 'copper-stripe', 'white-stripe', 'gold-tiger', 'white-tiger', 'tiger-legend'], 'XP tier list is wrong.');
  assert.deepEqual(lb.tiers.map((t) => t.min), ['0', '250', '1000', '3000', '10000', '25000'], 'XP tier thresholds are wrong.');
  assert.deepEqual(lb.tiers.map((t) => t.tierReward), ['Copper Cub badge + copper name', 'Copper Stripe badge + copper-stripe name', 'White Stripe badge + white name', 'Gold Tiger badge + gold name', 'White Tiger badge + white-tiger name', 'Tiger Legend badge + legend name'], 'XP tier rewards are wrong.');
  assert.ok(lb.tiers[0].text.includes('Copper Cub') && lb.tiers[0].text.includes('0–249 XP') && lb.tiers[0].text.includes('Copper Cub badge + copper name'), `Copper Cub tier text is wrong: ${lb.tiers[0].text}`);
  assert.ok(lb.tiers[5].text.includes('Tiger Legend') && lb.tiers[5].text.includes('25,000+ XP') && lb.tiers[5].text.includes('Tiger Legend badge + legend name') && lb.tiers[5].current && lb.tiers[5].text.includes('Your tier'), `Tiger Legend tier text or current marker is wrong: ${lb.tiers[5].text}`);
  assert.equal(lb.historyRows.length, 8, `Leaderboard spend history has ${lb.historyRows.length} rows, not 8.`);
  assert.equal(lb.undoButtons, 3, `Leaderboard spend history has ${lb.undoButtons} Undo buttons, not 3.`);
  assert.equal(lb.historyRows.filter((r) => r.area === 'profile' && r.undo).length, 3, 'Leaderboard history does not offer Undo on the three reward spends.');
  assert.equal(lb.historyRows.filter((r) => ['market', 'tradesbook'].includes(r.area) && r.undo).length, 0, 'Leaderboard history offers Undo on a market or TradeSbook spend.');
  assert.ok(lb.historyRows.some((r) => r.text.includes('Exact XP Roofing') && r.text.includes('Crew Hi')), 'Leaderboard history is missing owner labels.');
  assert.equal(lb.top, true, 'The top reward line is missing on the leaderboard page.');
  assert.equal(lb.earnRows.length, 4, `Leaderboard earnings history has ${lb.earnRows.length} rows, not 4 (three buys and one sale).`);
  assert.ok(lb.earnRows.some((r) => r.area === 'market' && r.action === 'buy' && r.amount === '3800' && r.xp === '1100' && r.text.includes('+1,100 XP') && r.text.includes('11 steps')), `Buyer $3,800 earn row is wrong: ${JSON.stringify(lb.earnRows)}`);
  assert.ok(lb.earnRows.some((r) => r.area === 'market' && r.action === 'sell' && r.amount === '4000' && r.xp === '1200' && r.text.includes('+1,200 XP') && r.text.includes('Sale')), `Seller $4,000 earn row is wrong: ${JSON.stringify(lb.earnRows)}`);
  assert.ok(lb.earnRows.some((r) => r.action === 'buy' && r.amount === '950' && r.xp === '200' && r.text.includes('+200 XP') && r.text.includes('2 steps')), `Buyer $950 earn row is wrong: ${JSON.stringify(lb.earnRows)}`);
  assert.ok(lb.earnRows.some((r) => r.action === 'buy' && r.amount === '475' && r.xp === '100' && r.text.includes('Crew Hi') && r.text.includes('+100 XP')), `Crew $475 earn row is wrong: ${JSON.stringify(lb.earnRows)}`);
  assert.ok(lb.earnText.includes('XP earnings history') && lb.earnText.includes('100 XP for each whole $333.33 spent') && lb.earnText.includes('Exact XP Roofing') && lb.earnText.includes('Tiger Market'), `Earnings history text is incomplete: ${lb.earnText}`);
  await page.goto('about:blank');
  console.log('partner: spend history lists 3 prior spends and 3 reward buys; top line shows Tiger Legend · Gold name · Tiger badge · Crown badge in bold striped text; leaderboard shows 6 tiers, rewards and 3 Undo buttons; history has 8 lines');

  const undoReward = async (role, rewardId, rewardName, cost, nextUndoCount, nextRewards) => {
    await switchUser(role);
    await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    await page.waitForSelector('#xp-spend-history', { timeout: 15_000 });
    const before = await page.evaluate(({ rewardId }) => {
      const row = [...document.querySelectorAll('#xp-spend-history .xp-history-row')].find((el) => el.dataset.reward === rewardId && el.dataset.undone === '0');
      return { id: row?.dataset.spendId || '', undo: Boolean(row?.querySelector('[data-action="xp-spend-undo-open"]')), undoCount: document.querySelectorAll('#xp-spend-history [data-action="xp-spend-undo-open"]').length };
    }, { rewardId });
    assert.ok(before.id, `No active ${rewardName} spend row is visible to the ${role} role.`);
    assert.equal(before.undo, true, `The ${role} role has no Undo button on ${rewardName}.`);
    await page.locator(`#xp-spend-history .xp-history-row[data-spend-id="${before.id}"] [data-action="xp-spend-undo-open"]`).click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    const sheet = await page.evaluate(() => ({
      title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
      text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
      submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
      id: document.querySelector('#xp-undo-id')?.value || '',
    }));
    assert.equal(sheet.title, `Undo ${rewardName}?`, `${role} undo confirm title is "${sheet.title}".`);
    assert.ok(sheet.text.includes(`gets ${cost} XP back`) && sheet.text.includes('Career XP and rank stay the same') && sheet.text.includes('marked Undone'), `${role} undo confirm text is incomplete: ${sheet.text}`);
    assert.equal(sheet.submit, `Undo spend · restore ${cost} XP`, `${role} undo confirm button is "${sheet.submit}".`);
    assert.equal(sheet.id, before.id, `${role} undo confirm hidden id is wrong.`);
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await waitModalGone(page);
    await page.waitForFunction(({ id, undoCount, rewards }) => {
      const row = document.querySelector(`#xp-spend-history .xp-history-row[data-spend-id="${id}"]`);
      const partner = document.querySelector('#partner-xp-board tr[data-partner-id="C-XP"]');
      return row?.dataset.undone === '1' && document.querySelectorAll('#xp-spend-history [data-action="xp-spend-undo-open"]').length === undoCount && partner?.dataset.rewards === rewards;
    }, { id: before.id, undoCount: nextUndoCount, rewards: nextRewards }, { timeout: 10_000 });
    const after = await page.evaluate(({ key, id, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const row = (state.roofing?.xpSpend || []).find((r) => r.id === id);
      const tr = document.querySelector(`#xp-spend-history .xp-history-row[data-spend-id="${id}"]`);
      const partner = document.querySelector('#partner-xp-board tr[data-partner-id="C-XP"]');
      return {
        row,
        undoneText: tr?.textContent.replace(/\s+/g, ' ').trim() || '',
        undoLeft: document.querySelectorAll('#xp-spend-history [data-action="xp-spend-undo-open"]').length,
        rewards: partner?.dataset.rewards || '',
        gold: Boolean(partner?.querySelector('.xp-gold-name')),
        topTier: document.querySelector('#xp-top-rewards')?.dataset.tier || '',
        topTierReward: document.querySelector('#xp-top-rewards')?.dataset.tierReward || '',
        topText: document.querySelector('#xp-top-rewards')?.textContent.replace(/\s+/g, ' ').trim() || '',
      };
    }, { key: KEY, id: before.id, role });
    assert.ok(after.row?.undoneAt, `${role} undo did not save undoneAt.`);
    const expectedRole = role === 'crew' ? 'worker' : role === 'partner' ? 'contractor' : role;
    assert.equal(after.row?.undoneByRole, expectedRole, `${role} undo saved role "${after.row?.undoneByRole}".`);
    assert.ok(after.row?.undoneBy, `${role} undo did not save undoneBy.`);
    assert.ok(after.undoneText.includes('Undone') && after.undoneText.includes(`by ${after.row.undoneBy}`), `${role} undone history row text is wrong: ${after.undoneText}`);
    assert.equal(after.undoLeft, nextUndoCount, `${role} left ${after.undoLeft} Undo buttons, expected ${nextUndoCount}.`);
    assert.equal(after.rewards, nextRewards, `${role} left leaderboard rewards "${after.rewards}", expected "${nextRewards}".`);
    if (!nextRewards.includes('gold')) assert.equal(after.gold, false, `${role} undo left the gold name on the leaderboard.`);
    if (role === 'crew') {
      assert.equal(after.topTierReward, 'Tiger Legend badge + legend name', `Crew top reward line tier reward is "${after.topTierReward}".`);
      assert.ok(after.topText.includes('Tiger Legend badge + legend name'), `Crew top reward line does not show the tier reward: ${after.topText}`);
    }
  };

  await undoReward('crew', 'crown', 'Crown badge', 200, 2, 'gold,tiger');
  await page.goto('about:blank');
  console.log('crew role: sees Undo on reward rows and undoes Crown badge (200 XP back, Crown removed, 2 Undo buttons left)');

  await undoReward('sales', 'tiger', 'Tiger badge', 100, 1, 'gold');
  await page.goto('about:blank');
  console.log('sales role: sees Undo and undoes Tiger badge (100 XP back, Tiger removed, 1 Undo button left)');

  await switchUser('admin');
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#xp-spend-history', { timeout: 15_000 });
  const adminBeforeUndo = await page.evaluate(() => document.querySelectorAll('#xp-spend-history [data-action="xp-spend-undo-open"]').length);
  assert.equal(adminBeforeUndo, 1, `Admin sees ${adminBeforeUndo} Undo buttons before the last undo, not 1.`);
  await page.goto('about:blank');
  await undoReward('admin', 'gold', 'Gold name', 50, 0, '');
  const adminAfter = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const rows = state.roofing?.xpSpend || [];
    return {
      total: rows.length,
      undone: rows.filter((r) => r.undoneAt).map((r) => r.rewardId).sort(),
      activeRewards: rows.filter((r) => ['gold', 'tiger', 'crown'].includes(r.rewardId) && !r.undoneAt).length,
      marketOrBoostUndone: rows.filter((r) => ['market', 'tradesbook'].includes(r.area) && r.undoneAt).length,
      historyRows: document.querySelectorAll('#xp-spend-history .xp-history-row').length,
      undoButtons: document.querySelectorAll('#xp-spend-history [data-action="xp-spend-undo-open"]').length,
      tierBadge: document.querySelector('#partner-xp-board tr[data-partner-id="C-XP"] [data-tier]')?.textContent.trim() || '',
      partnerNameClass: document.querySelector('#partner-xp-board tr[data-partner-id="C-XP"] td:nth-child(2) b')?.className || '',
      topExists: Boolean(document.querySelector('#xp-top-rewards')),
    };
  }, KEY);
  assert.equal(adminAfter.total, 8, `Total spend history lines are ${adminAfter.total}, not 8.`);
  assert.deepEqual(adminAfter.undone, ['crown', 'gold', 'tiger'], `Undone rewards are ${adminAfter.undone.join(', ')}.`);
  assert.equal(adminAfter.activeRewards, 0, 'Active reward spends remain after all three undos.');
  assert.equal(adminAfter.marketOrBoostUndone, 0, 'A market or TradeSbook spend was undone.');
  assert.equal(adminAfter.historyRows, 8, `Admin history shows ${adminAfter.historyRows} rows, not 8.`);
  assert.equal(adminAfter.undoButtons, 0, `Admin still sees ${adminAfter.undoButtons} Undo buttons after all rewards are undone.`);
  assert.equal(adminAfter.tierBadge, 'Tiger Legend', `C-XP tier badge after undos is "${adminAfter.tierBadge}", not Tiger Legend.`);
  assert.ok(adminAfter.partnerNameClass.includes('xp-tier-name-tiger-legend'), `C-XP leaderboard name class after undos is "${adminAfter.partnerNameClass}", not the Tiger Legend name colour.`);
  assert.equal(adminAfter.topExists, false, 'The office gets a top reward line.');
  await page.goto('about:blank');

  /* Partner balance and rewards are restored; tier and career XP did not move. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-shop', { timeout: 15_000 });
  const restored = await page.evaluate((key) => {
    const shop = document.querySelector('#partner-xp-shop');
    const box = document.querySelector('#xp-top-rewards');
    const history = document.querySelector('#partner-xp-shop-history');
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      available: shop?.dataset.available || '',
      spent: shop?.dataset.spent || '',
      total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
      tier: document.querySelector('#partner-xp')?.dataset.tier || '',
      rewards: document.querySelector('#partner-xp-rewards')?.dataset.rewards || '',
      spendButtons: shop?.querySelectorAll('[data-action="xp-reward-open"]').length || 0,
      rows: history.querySelectorAll('.xp-history-row').length,
      undoButtons: history.querySelectorAll('[data-action="xp-spend-undo-open"]').length,
      undoneRows: history.querySelectorAll('.xp-history-row[data-undone="1"]').length,
      top: box?.textContent.replace(/\s+/g, ' ').trim() || '',
      topRewards: box?.dataset.rewards || '',
      topTier: box?.dataset.tier || '',
      topTierReward: box?.dataset.tierReward || '',
      spend: state.roofing?.xpSpend || [],
    };
  }, KEY);
  assert.equal(restored.available, '11080', `Partner available after all undos is ${restored.available}, not 11080.`);
  assert.equal(restored.spent, '20250', `Partner spent after all undos is ${restored.spent}, not 20250.`);
  assert.equal(restored.total, '31,330 XP', `Partner career XP after all undos is ${restored.total}, not 31,330 XP.`);
  assert.equal(restored.tier, 'tiger-legend', `Partner tier after all undos is ${restored.tier}, not tiger-legend.`);
  assert.equal(restored.rewards, '', `Partner still has rewards after all undos: ${restored.rewards}`);
  assert.equal(restored.spendButtons, 3, `Partner has ${restored.spendButtons} Spend buttons after all undos, not 3.`);
  assert.equal(restored.rows, 6, `Partner shop history shows ${restored.rows} rows, not 6.`);
  assert.equal(restored.undoButtons, 0, 'Partner shop history still has Undo buttons on undone rewards.');
  assert.equal(restored.undoneRows, 3, `Partner shop history marks ${restored.undoneRows} rows undone, not 3.`);
  assert.ok(restored.top.includes('Tiger Legend tier') && restored.top.includes('Tiger Legend badge + legend name') && !restored.top.includes('Gold name'), `Top reward line after undos is wrong: ${restored.top}`);
  assert.equal(restored.topTierReward, 'Tiger Legend badge + legend name', `Top reward line tier reward after undos is "${restored.topTierReward}".`);
  assert.equal(restored.topRewards, '', `Top reward line still has rewards: ${restored.topRewards}`);
  assert.equal(restored.topTier, 'tiger-legend', `Top reward line tier after undos is ${restored.topTier}.`);
  assert.equal(restored.spend.length, 8, `Saved spend rows after all undos are ${restored.spend.length}, not 8.`);
  assert.equal(restored.spend.filter((r) => r.rewardId === 'gold' && r.undoneByRole === 'admin').length, 1, 'Gold name undo did not record the admin role.');
  await page.goto('about:blank');
  console.log('admin: sees Undo, undoes Gold name, history keeps 8 lines with 3 Undone and 5 spent, no Undo left; partner is restored to 11,080 available (20,250 spent), no rewards, Tiger Legend tier and 31,330 career XP');

  assert.deepEqual(errors, [], `The app reported browser errors: ${errors.join(' | ')}`);
  console.log(`XP spend check passed on ${TARGET}`);
} finally {
  await browser.close();
  stop();
}
