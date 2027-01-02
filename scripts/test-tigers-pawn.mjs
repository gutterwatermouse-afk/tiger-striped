// TIGERS PAW-N portal: every account can open it. Sellers send 1 video + 5 pictures.
// Admin accepts or declines and makes an offer. The seller accepts and e-signs the
// contract, sends Canada Post proof of mailing, and admin marks received. A pawn
// loan runs 30 days with a 30% fee ($30 per $100). Tiger Striped fronts the Canada
// Post delivery fee and is repaid first with a 50% fronting fee ($50 per $100).
// Shop sales and layaway (20% down, 30 days) are covered too.
//
//   npm run build && source scripts/browser-env.sh && node scripts/test-tigers-pawn.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3535;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-tigers-pawn-'));
const DATA = path.join(DIR, 'store.json');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=', 'base64');
const VIDEO = Buffer.from('fake webm for TIGERS PAW-N flow test', 'utf8');
const photoPayloads = (label) => [1, 2, 3, 4, 5].map((n) => ({ name: `${label}-${n}.png`, mimeType: 'image/png', buffer: PNG }));
const videoPayload = (label) => ({ name: `${label}-video.webm`, mimeType: 'video/webm', buffer: VIDEO });

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'pawn-owner@example.com', TSF_OWNER_PASSWORD: 'TigersPawnTest26!', RESEND_API_KEY: '' },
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
  const page = await browser.newPage({ viewport: { width: 1320, height: 1100 } });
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
    state.customers = [{ id: 'CUST-PAWN', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '7 Vault Road SE', city: 'Calgary', since: '2026-01-15' }];
    state.role = 'contractor';
    state.customerSession = '';
    state.staffSession = 'seller@example.com';
    state.staffContractorId = 'C-PAWN';
    state.ownerEmail = 'pawn-owner@example.com';
    state.ownerName = 'Pawn Boss';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
    state.profile = { ...(state.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
    state.alerts = [];
    state.audit = [];
    state.roofing = {
      ...(state.roofing || {}),
      contractors: [{
        id: 'C-PAWN', name: 'Seller Sam', company: 'Sam Renos', email: 'seller@example.com', phone: '403-555-0150', city: 'Calgary',
        crew: 1, crews: ['Crew One'], rating: 4.8, reviews: 0, jobsDone: 0, subscription: 'active', seatPaidMonth: seatMonth,
        last4: '1234', joined: '2026-01-15', safety: 'A', onTime: 98, walletBalance: 50, walletTxns: [], bidFeesPaid: 0, bids: 0,
        superXp: 0, superTokensUsed: 0, superUpgradesUsed: 0, superXpHistory: [],
      }],
      salesStaff: [], workOrders: [], crewLog: [], savedWorkOrders: [], xpSpend: [], xpEarn: [], superWallets: [],
    };
    delete state.pawns;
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
      if (role === 'seller') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffSession = 'seller@example.com';
        state.staffContractorId = 'C-PAWN';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
        state.profile = { ...(state.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
      } else if (role === 'customer') {
        if (!Array.isArray(state.customers) || !state.customers.some((c) => c && c.email === 'customer@example.com')) {
          state.customers = [{ id: 'CUST-PAWN', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '7 Vault Road SE', city: 'Calgary', since: '2026-01-15' }];
        }
        state.role = 'customer';
        state.customerSession = 'customer@example.com';
        state.staffSession = '';
        state.staffContractorId = null;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'customer@example.com' };
        state.profile = { ...(state.profile || {}), email: 'customer@example.com', name: 'Customer Casey' };
      } else if (role === 'worker') {
        state.role = 'worker';
        state.customerSession = '';
        state.staffSession = 'crew@example.com';
        state.staffContractorId = 'C-PAWN';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'crew@example.com' };
        state.profile = { ...(state.profile || {}), email: 'crew@example.com', name: 'Crew Casey' };
        state.staffAccounts = [{ id: 'STAFF-PAWN', email: 'crew@example.com', role: 'worker', refId: 'C-PAWN', crew: 'Crew One', name: 'Crew Casey', company: 'Sam Renos', created: '2026-12-01T10:00:00.000Z', status: 'active' }];
      } else if (role === 'sales') {
        state.role = 'sales';
        state.customerSession = '';
        state.staffSession = 'sales@example.com';
        state.staffContractorId = null;
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'sales@example.com' };
        state.profile = { ...(state.profile || {}), email: 'sales@example.com', name: 'Sales Associate' };
        state.staffAccounts = [];
      } else if (role === 'admin') {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = 'pawn-owner@example.com';
        state.ownerName = 'Pawn Boss';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'pawn-owner@example.com' };
        state.profile = { ...(state.profile || {}), email: 'pawn-owner@example.com', name: 'Pawn Boss' };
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
  const submitModal = async () => {
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await waitModalGone(page);
  };
  const subOf = async (id) => {
    const st = await readState();
    return (st.pawns?.submissions || []).find((x) => x.id === id) || {};
  };
  const drawSignature = async () => {
    const canvas = page.locator('#tp-sig-canvas');
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 100 && box.height > 60, 'Signature canvas is not visible.');
    await page.mouse.move(box.x + 42, box.y + box.height * 0.65);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.28, box.y + box.height * 0.25, { steps: 10 });
    await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.72, { steps: 10 });
    await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.32, { steps: 10 });
    await page.mouse.up();
    const drawn = await page.evaluate(() => document.getElementById('tp-sig-canvas')?.dataset.drawn || '');
    assert.equal(drawn, '1', 'The signature canvas did not record the drawn signature.');
  };

  /* ---------- Seller: portal design, options, fee model, Alberta rules ---------- */
  await switchUser('seller', '#/tigers-pawn/pawn');
  await page.waitForSelector('#tp-profit-model', { timeout: 15_000 });
  const board = await page.evaluate(() => ({
    hero: document.querySelector('.tp-hero')?.textContent.replace(/\s+/g, ' ').trim() || '',
    tabs: [...document.querySelectorAll('.tp-tab')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
    services: [...document.querySelectorAll('.tp-service')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
    model: document.querySelector('#tp-profit-model')?.textContent.replace(/\s+/g, ' ').trim() || '',
    calc: document.querySelector('#tp-calc-out')?.textContent.replace(/\s+/g, ' ').trim() || '',
    legal: document.querySelector('#tp-alberta-rules')?.textContent.replace(/\s+/g, ' ').trim() || '',
    legalLinks: [...document.querySelectorAll('#tp-alberta-rules .tp-legal-links a')].map((a) => a.getAttribute('href')),
    navPawn: [...document.querySelectorAll('.nav a')].some((a) => a.getAttribute('href') === '#/tigers-pawn'),
  }));
  assert.ok(board.hero.includes('TIGERS PAW-N') && board.hero.includes('30-day pawn term') && board.hero.includes('Loan fee 30% · $30 per $100') && board.hero.includes('Canada Post fronting 50% · $50 per $100'), `Pawn hero is wrong: ${board.hero.slice(0, 400)}`);
  for (const label of ['Buy', 'Sell', 'Shop']) assert.ok(board.tabs.includes(label), `Missing "${label}" tab: ${board.tabs.join(' | ')}`);
  assert.ok(board.tabs.includes('Pawn loan') && board.tabs.includes('My items'), `Missing Pawn loan or My items tab: ${board.tabs.join(' | ')}`);
  assert.ok(!board.tabs.includes('Admin desk'), 'Seller should not see the Admin desk tab.');
  assert.equal(board.services.length, 4, `Expected 4 service cards (Pawn loan, Buy, Sell, Shop), saw ${board.services.length}.`);
  assert.ok(board.services.some((s) => s.includes('Buy')) && board.services.some((s) => s.includes('Sell')) && board.services.some((s) => s.includes('Shop')) && board.services.some((s) => s.includes('Pawn loan')), 'Service cards do not offer buy, sell, shop and pawn loan.');
  assert.ok(board.model.includes('30% · $30 per $100') && board.model.includes('50% · $50 per $100') && board.model.includes('30 days') && board.model.includes('Delivery fee repaid first'), `Profit model is wrong: ${board.model}`);
  assert.ok(board.calc.includes('$300.00') && board.calc.includes('$90.00') && board.calc.includes('$390.00') && board.calc.includes('$50.00') && board.calc.includes('$150.00'), `Loan calculator is wrong: ${board.calc}`);
  assert.ok(board.legal.includes('high-cost credit business licence') && board.legal.includes('Pawnbroker') && board.legal.includes('Used Merchandise') && board.legal.includes('400 m') && board.legal.includes('Service Alberta') && board.legal.includes('3 years') && board.legal.includes('2 pieces of ID') && board.legal.includes('not legal advice'), `Alberta rules panel is missing required facts: ${board.legal.slice(0, 500)}`);
  assert.ok(board.legalLinks.length >= 5, `Expected at least 5 public source links, saw ${board.legalLinks.length}.`);
  assert.ok(board.navPawn, 'TIGERS PAW-N is missing from the seller sidebar.');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'files/tigers-pawn.png' });

  await page.locator('[data-action="tp-start-open"][data-id="loan"]').first().click();
  await page.waitForSelector('#tp-kind', { state: 'attached', timeout: 10_000 });
  await page.fill('#tp-title', 'Gold Curb Chain');
  await page.selectOption('#tp-category', 'Jewellery');
  await page.selectOption('#tp-condition', 'Good');
  await page.fill('#tp-serial', 'GC-14K-889');
  await page.fill('#tp-city', 'Calgary');
  await page.fill('#tp-description', '14K yellow gold curb chain, 18 grams, tested, no repairs, clasp works.');
  await page.setInputFiles('#tp-video', videoPayload('chain'));
  await page.setInputFiles('#tp-photos', photoPayloads('chain'));
  await submitModal();
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="pending"]', { timeout: 10_000 });
  let sub = await subOf('TP-1001');
  assert.equal(sub.kind, 'loan', 'Submission kind is not pawn loan.');
  assert.equal(sub.adminStatus, 'pending', 'Submission is not waiting for admin review.');
  assert.equal(sub.media?.photos?.length, 5, `Expected 5 photos, saw ${sub.media?.photos?.length}.`);
  assert.equal(sub.media?.videoName, 'chain-video.webm', 'Video name was not saved.');
  assert.equal(sub.media?.videoStored, true, 'Video was not stored for the admin desk.');
  assert.equal(await page.locator('[data-submission-id="TP-1001"] .tp-photo-btn').count(), 5, 'Seller card does not show all 5 pictures.');
  let st = await readState();
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn submission received'), 'Missing audit row for the submission.');
  console.log('seller: sent 1 video + 5 pictures; item is waiting for admin review');

  /* ---------- Admin: receives media, makes loan offer, creates contract ---------- */
  await switchUser('admin', '#/tigers-pawn/admin');
  await page.waitForSelector('#tp-admin-desk', { timeout: 15_000 });
  await page.waitForSelector('[data-submission-id="TP-1001"]', { timeout: 15_000 });
  await page.waitForSelector('[data-tp-video="TP-1001"][data-tp-video-ready="1"] video', { timeout: 10_000 });
  const adminCard = await page.evaluate(() => {
    const card = document.querySelector('[data-submission-id="TP-1001"]');
    return {
      text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      photos: card?.querySelectorAll('.tp-photo-btn').length || 0,
      video: Boolean(card?.querySelector('video')),
      accept: Boolean(card?.querySelector('[data-action="tp-review-open"]')),
      decline: Boolean(card?.querySelector('[data-action="tp-decline"]')),
      tabs: [...document.querySelectorAll('.tp-tab')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
      stats: {
        pending: document.querySelector('#tp-admin-stats')?.dataset.pending,
        loanProfit: document.querySelector('#tp-admin-stats')?.dataset.loanProfit,
        frontProfit: document.querySelector('#tp-admin-stats')?.dataset.frontProfit,
      },
    };
  });
  assert.ok(adminCard.text.includes('Gold Curb Chain') && adminCard.text.includes('Pawn loan request') && adminCard.text.includes('Seller Sam'), `Admin card is wrong: ${adminCard.text.slice(0, 300)}`);
  assert.equal(adminCard.photos, 5, `Admin card should show 5 pictures, saw ${adminCard.photos}.`);
  assert.ok(adminCard.video, 'Admin card does not show the seller video.');
  assert.ok(adminCard.accept && adminCard.decline, 'Admin card is missing Accept or Decline.');
  assert.ok(adminCard.tabs.includes('Admin desk'), 'Admin desk tab is missing for admin.');
  assert.equal(adminCard.stats.pending, '1', 'Admin pending count should be 1.');

  await page.locator('[data-action="tp-review-open"][data-id="TP-1001"]').click();
  await page.waitForSelector('#tp-offer-id', { state: 'attached', timeout: 10_000 });
  await page.waitForSelector('#modal-root [data-tp-video="TP-1001"][data-tp-video-ready="1"] video', { timeout: 10_000 });
  assert.equal(await page.locator('#modal-root .tp-photo-btn').count(), 5, 'Review modal should show 5 pictures.');
  await page.fill('#tp-offer-amount', '300');
  await page.fill('#tp-delivery-fee', '100');
  const preview = await page.evaluate(() => document.querySelector('#tp-offer-preview')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(preview.includes('$300.00') && preview.includes('$90.00') && preview.includes('$390.00') && preview.includes('$50.00') && preview.includes('$150.00') && preview.includes('Cash to seller'), `Offer preview is wrong: ${preview}`);
  await page.fill('#tp-offer-note', 'Chain tested and accepted. Loan approved.');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'files/tigers-pawn-review.png' });
  await submitModal();
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="sent"]', { timeout: 10_000 });
  sub = await subOf('TP-1001');
  assert.equal(sub.adminStatus, 'accepted', 'Admin acceptance was not saved.');
  assert.equal(sub.contract?.id, 'TPC-1001', `Contract id is wrong: ${sub.contract?.id}`);
  assert.equal(sub.contract?.status, 'sent', 'Contract should be sent to the seller.');
  assert.equal(sub.contract?.offerAmount, 300, 'Offer amount is not 300.');
  assert.equal(sub.contract?.deliveryFee, 100, 'Delivery fee is not 100.');
  assert.equal(sub.contract?.deliveryFrontFee, 50, 'Delivery fronting fee is not 50 (50% of 100).');
  assert.equal(sub.contract?.deliveryTotal, 150, 'Delivery repayment total is not 150.');
  assert.equal(sub.contract?.loanFee, 90, 'Loan fee is not 90 (30% of 300).');
  assert.equal(sub.contract?.redemptionTotal, 390, 'Redemption total is not 390.');
  assert.equal(sub.contract?.cashToSeller, 150, 'Cash to seller is not 150 (300 - 150 delivery first).');
  assert.equal(sub.contract?.termDays, 30, 'Pawn term is not 30 days.');
  console.log('admin: reviewed 1 video + 5 pictures, accepted, created contract TPC-1001 ($300 loan, $90 fee, $150 delivery repaid first)');

  /* ---------- Seller: Accept/Decline, contract terms, e-signature ---------- */
  await switchUser('seller', '#/tigers-pawn/mine');
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="sent"]', { timeout: 15_000 });
  const sentCard = await page.evaluate(() => {
    const card = document.querySelector('[data-submission-id="TP-1001"]');
    return {
      text: card?.textContent.replace(/\s+/g, ' ').trim() || '',
      accept: Boolean(card?.querySelector('[data-action="tp-sign-open"]')),
      decline: Boolean(card?.querySelector('[data-action="tp-contract-decline"]')),
    };
  });
  assert.ok(sentCard.accept && sentCard.decline, 'Seller does not see Accept and Decline buttons.');
  for (const needle of ['Offer sent', 'Pawn Loan and Security Agreement', '$300.00', '30 days from funding', '30% ($30 per $100)', '$90.00', 'Total to redeem', '$390.00', 'Delivery repaid first', '$150.00', 'Cash to seller', '50% ($50 per $100)']) {
    assert.ok(sentCard.text.includes(needle), `Seller contract is missing "${needle}": ${sentCard.text.slice(0, 500)}`);
  }
  const termsText = await page.evaluate(() => document.querySelector('[data-submission-id="TP-1001"] .tp-clauses')?.textContent.replace(/\s+/g, ' ').trim() || '');
  for (const needle of ['Pawn Loan and Security Agreement', 'Tiger Striped Inc.', 'owns the item', '30% of the Loan Principal ($30 per $100)', 'Canada Post', '50% ($50 per $100)', 'delivery repayment first', '30 days', 'Consumer Protection Act', 'Electronic signature', 'Governing law', 'Alberta']) {
    assert.ok(termsText.includes(needle), `Contract terms are missing "${needle}".`);
  }
  assert.ok(await page.locator('[data-action="tp-sign-td-open"][data-id="TP-1001"]').count() === 1, 'Sent offer is missing the Use Tool Delivery Driver button.');
  await page.locator('[data-action="tp-sign-td-open"][data-id="TP-1001"]').click();
  await page.waitForSelector('#tp-sign-id', { state: 'attached', timeout: 10_000 });
  const signModal = await page.evaluate(() => document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(signModal.includes('Terms and Conditions') && signModal.includes('Electronic signature'), 'Sign modal is missing terms or electronic signature wording.');
  const deliveryPick = await page.evaluate(() => ({
    value: document.getElementById('tp-sign-delivery')?.value || '',
    tdOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.classList.contains('on') || false,
    cpOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="canada_post"]')?.classList.contains('on') || false,
    tdText: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    note: document.getElementById('tp-sign-next-note')?.textContent || '',
  }));
  assert.equal(deliveryPick.value, 'tool_delivery', 'Use Tool Delivery Driver button did not preselect the driver.');
  assert.equal(deliveryPick.tdOn, true, 'Tool Delivery Driver button is not marked on.');
  assert.equal(deliveryPick.cpOn, false, 'Canada Post button should not be marked on.');
  assert.ok(deliveryPick.tdText.includes('Use Tool Delivery Driver') && deliveryPick.note.includes('Tool Delivery Driver pickup'), 'Tool Delivery Driver button or note is wrong.');
  await page.locator('[data-action="tp-sign-delivery-pick"][data-id="canada_post"]').click();
  const cpPick = await page.evaluate(() => ({
    value: document.getElementById('tp-sign-delivery')?.value || '',
    tdOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.classList.contains('on') || false,
    cpOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="canada_post"]')?.classList.contains('on') || false,
    note: document.getElementById('tp-sign-next-note')?.textContent || '',
  }));
  assert.equal(cpPick.value, 'canada_post', 'Canada Post button did not set the hidden delivery field.');
  assert.equal(cpPick.tdOn, false, 'Tool Delivery Driver button stayed on after picking Canada Post.');
  assert.equal(cpPick.cpOn, true, 'Canada Post button is not marked on.');
  assert.ok(cpPick.note.includes('mail the item by Canada Post'), 'Next-step note did not change to Canada Post.');
  await page.locator('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]').click();
  assert.equal(await page.evaluate(() => document.getElementById('tp-sign-delivery')?.value || ''), 'tool_delivery', 'Tool Delivery Driver button did not set the hidden delivery field.');
  await page.locator('[data-action="tp-sign-delivery-pick"][data-id="canada_post"]').click();
  assert.equal(await page.evaluate(() => document.getElementById('tp-sign-delivery')?.value || ''), 'canada_post', 'Canada Post button did not restore the default delivery field.');
  await page.fill('#tp-legal-name', 'Seller Sam');
  await page.fill('#tp-addr', '42 Gold Street NW');
  await page.fill('#tp-city', 'Calgary');
  await page.selectOption('#tp-prov', 'AB');
  await page.fill('#tp-postal', 'T2P 1A1');
  await page.fill('#tp-phone', '403-555-0188');
  await page.fill('#tp-email', 'seller@example.com');
  await page.selectOption('#tp-id-type', "Alberta driver's licence");
  await page.fill('#tp-id-number', 'DL-99887766');
  await page.selectOption('#tp-id2-type', 'Credit card');
  await page.fill('#tp-id2-number', 'CC-44556677');
  await page.check('#tp-terms-agree');
  await page.check('#tp-truth');
  await drawSignature();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'files/tigers-pawn-sign.png' });
  await submitModal();
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="signed"]', { timeout: 10_000 });
  sub = await subOf('TP-1001');
  assert.equal(sub.contract?.status, 'signed', 'Contract was not marked signed.');
  assert.equal(sub.contract?.signature?.name, 'Seller Sam', 'Legal name was not saved.');
  assert.equal(sub.contract?.signature?.address, '42 Gold Street NW', 'Address was not saved.');
  assert.equal(sub.contract?.signature?.postal, 'T2P 1A1', 'Postal code was not saved.');
  assert.equal(sub.contract?.signature?.idType, "Alberta driver's licence", 'First ID type was not saved.');
  assert.equal(sub.contract?.signature?.id2Type, 'Credit card', 'Second ID type was not saved.');
  assert.ok(String(sub.contract?.signature?.drawn || '').startsWith('data:image/png;base64,'), 'E-signature image was not saved.');
  assert.ok(sub.contract?.signature?.agreedAt, 'E-signature date was not saved.');
  st = await readState();
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn contract e-signed' && String(a.outcome || '').includes('Seller Sam')), 'Missing e-sign audit row.');
  const signedCard = await page.evaluate(() => document.querySelector('[data-submission-id="TP-1001"]')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(signedCard.includes('Next: mail it by Canada Post') && signedCard.includes('Add Canada Post proof'), 'Seller does not see the Canada Post next step.');
  console.log('seller: accepted, entered details, agreed to terms and e-signed contract TPC-1001');

  /* ---------- Seller: Canada Post proof of mailing ---------- */
  await page.locator('[data-action="tp-ship-open"][data-id="TP-1001"]').click();
  await page.waitForSelector('#tp-ship-id', { state: 'attached', timeout: 10_000 });
  await page.fill('#tp-ship-tracking', 'CA123456789CA');
  await page.fill('#tp-ship-date', '2026-12-23');
  await page.setInputFiles('#tp-ship-proof', { name: 'canada-post-receipt.png', mimeType: 'image/png', buffer: PNG });
  await submitModal();
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="in_transit"]', { timeout: 10_000 });
  sub = await subOf('TP-1001');
  assert.equal(sub.contract?.shipping?.carrier, 'Canada Post', 'Carrier is not Canada Post.');
  assert.equal(sub.contract?.shipping?.tracking, 'CA123456789CA', 'Tracking number was not saved.');
  assert.equal(sub.contract?.shipping?.mailedAt, '2026-12-23', 'Mailing date was not saved.');
  assert.ok(String(sub.contract?.shipping?.proof || '').startsWith('data:image/'), 'Canada Post receipt photo was not saved.');
  assert.equal(sub.contract?.status, 'in_transit', 'Contract is not in transit after proof.');
  st = await readState();
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn shipping proof added'), 'Missing Canada Post proof audit row.');
  console.log('seller: sent Canada Post tracking + receipt photo proof');

  /* ---------- Admin: item received, loan funded for 30 days, profit stats ---------- */
  await switchUser('admin', '#/tigers-pawn/admin');
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="in_transit"]', { timeout: 15_000 });
  const proofCard = await page.evaluate(() => document.querySelector('[data-submission-id="TP-1001"]')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(proofCard.includes('CA123456789CA') && proofCard.includes('Canada Post proof of mailing'), `Admin card does not show the Canada Post proof: ${proofCard.slice(0, 600)}`);
  await page.waitForSelector('#modal-root', { state: 'attached' });
  await page.locator('[data-action="tp-receive"][data-id="TP-1001"]').click();
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="funded"]', { timeout: 10_000 });
  sub = await subOf('TP-1001');
  assert.equal(sub.contract?.status, 'funded', 'Loan was not funded.');
  assert.ok(sub.contract?.receivedAt && sub.contract?.fundedAt, 'Received/funded dates are missing.');
  const termMs = Date.parse(sub.contract.dueAt) - Date.parse(sub.contract.fundedAt);
  assert.ok(Math.abs(termMs - 30 * 86400000) < 5000, `Pawn term is not 30 days: ${termMs} ms.`);
  st = await readState();
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn item received' && String(a.outcome || '').includes('30-day term')), 'Missing item received audit row.');
  const stats = await page.evaluate(() => {
    const el = document.querySelector('#tp-admin-stats');
    return { ...el?.dataset, text: el?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.equal(stats.loanProfit, '90', 'Loan profit stat is not $90.');
  assert.equal(stats.frontProfit, '50', 'Delivery fronting profit stat is not $50.');
  assert.equal(stats.profit, '140', 'Total Tiger profit is not $140.');
  assert.ok(stats.text.includes('$90.00') && stats.text.includes('$50.00') && stats.text.includes('$140.00') && stats.text.includes('Loan profit · 30%') && stats.text.includes('Delivery fronting profit · 50%'), `Admin profit stats text is wrong: ${stats.text}`);
  await page.screenshot({ path: 'files/tigers-pawn-admin.png' });
  console.log('admin: marked item received, funded $300 loan for 30 days; Tiger profit $90 loan fee + $50 delivery fronting = $140');

  /* ---------- Seller redeems the 30-day pawn loan ---------- */
  await switchUser('seller', '#/tigers-pawn/mine');
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="funded"]', { timeout: 15_000 });
  const activeCard = await page.evaluate(() => document.querySelector('[data-submission-id="TP-1001"]')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(activeCard.includes('Loan active') && activeCard.includes('Pawn term active') && activeCard.includes('$390.00') && activeCard.includes('Pay & redeem'), `Active loan card is wrong: ${activeCard.slice(0, 400)}`);
  await page.locator('[data-action="tp-redeem-open"][data-id="TP-1001"]').click();
  await page.waitForSelector('#tp-redeem-id', { state: 'attached', timeout: 10_000 });
  await submitModal();
  await page.waitForSelector('[data-submission-id="TP-1001"][data-sub-status="redeemed"]', { timeout: 10_000 });
  sub = await subOf('TP-1001');
  assert.equal(sub.contract?.status, 'redeemed', 'Loan was not marked redeemed.');
  assert.ok(sub.contract?.redeemedAt, 'Redemption date is missing.');
  st = await readState();
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn loan redeemed' && String(a.outcome || '').includes('loan profit') && String(a.outcome || '').includes('$90.00')), 'Missing redemption audit row.');
  console.log('seller: redeemed the loan for $390 (30% loan fee included)');

  /* ---------- Customer: sell submission, admin declines ---------- */
  await switchUser('customer', '#/tigers-pawn/sell');
  await page.waitForSelector('.tp-tab-sell, .tp-page', { timeout: 15_000 });
  const custNav = await page.evaluate(() => ({
    pawnLink: [...document.querySelectorAll('.nav a')].some((a) => a.getAttribute('href') === '#/tigers-pawn'),
    tabs: [...document.querySelectorAll('.tp-tab')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
  }));
  assert.ok(custNav.pawnLink, 'Customer sidebar is missing TIGERS PAW-N.');
  assert.ok(custNav.tabs.includes('Buy') && custNav.tabs.includes('Sell') && custNav.tabs.includes('Shop'), 'Customer cannot see Buy, Sell and Shop.');
  await page.locator('[data-action="tp-start-open"][data-id="buy"]').first().click();
  await page.waitForSelector('#tp-kind', { state: 'attached', timeout: 10_000 });
  await page.fill('#tp-title', 'Cordless Drill Kit');
  await page.selectOption('#tp-category', 'Tools');
  await page.selectOption('#tp-condition', 'Good');
  await page.fill('#tp-description', '18V cordless drill with two batteries, charger and case. Works well.');
  await page.setInputFiles('#tp-video', videoPayload('drill'));
  await page.setInputFiles('#tp-photos', photoPayloads('drill'));
  await submitModal();
  await page.waitForSelector('[data-submission-id="TP-1002"][data-sub-status="pending"]', { timeout: 10_000 });
  sub = await subOf('TP-1002');
  assert.equal(sub.kind, 'buy', 'Second submission should be a sale request.');
  assert.equal(sub.media?.photos?.length, 5, 'Second submission should have 5 pictures.');
  await switchUser('admin', '#/tigers-pawn/admin');
  await page.waitForSelector('[data-submission-id="TP-1002"][data-sub-status="pending"]', { timeout: 15_000 });
  await page.locator('[data-action="tp-decline"][data-id="TP-1002"]').click();
  await page.waitForSelector('[data-submission-id="TP-1002"][data-sub-status="declined"]', { timeout: 10_000 });
  sub = await subOf('TP-1002');
  assert.equal(sub.adminStatus, 'declined', 'Decline was not saved.');
  assert.equal(sub.contract || null, null, 'A declined item should not have a contract.');
  st = await readState();
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn submission declined'), 'Missing decline audit row.');
  await switchUser('customer', '#/tigers-pawn/mine');
  await page.waitForSelector('[data-submission-id="TP-1002"][data-sub-status="declined"]', { timeout: 15_000 });
  const declinedCard = await page.evaluate(() => document.querySelector('[data-submission-id="TP-1002"]')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(declinedCard.includes('Declined by Tiger Striped') && declinedCard.includes('No contract was made'), `Declined seller card is wrong: ${declinedCard.slice(0, 300)}`);
  console.log('customer: sent a sale item; admin declined it; seller sees the decline');

  /* ---------- Customer: Shop, Buy now and Layaway ---------- */
  await page.goto(`${TARGET}#/tigers-pawn/buy`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tp-shop .tp-shop-card', { timeout: 15_000 });
  const shopStart = await page.evaluate(() => ({
    items: [...document.querySelectorAll('#tp-shop .tp-shop-card')].map((x) => ({ id: x.dataset.shopId, status: x.dataset.shopStatus, text: x.textContent.replace(/\s+/g, ' ').trim() })),
    title: document.querySelector('#tp-shop')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(shopStart.items.length, 4, `Expected 4 seeded shop items, saw ${shopStart.items.length}.`);
  assert.ok(shopStart.title.includes('Layaway: 20% down · 30 days'), 'Shop intro is missing layaway terms.');
  await page.evaluate(() => document.getElementById('tp-shop')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'files/tigers-pawn-shop.png' });

  await page.locator('[data-action="tp-lay-open"][data-id="TP-SHOP-101"]').click();
  await page.waitForSelector('#tp-lay-id', { state: 'attached', timeout: 10_000 });
  const layModal = await page.evaluate(() => document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(layModal.includes('$680.00') && layModal.includes('20%') && layModal.includes('$136.00') && layModal.includes('$544.00') && layModal.includes('30 days'), `Layaway modal is wrong: ${layModal.slice(0, 300)}`);
  await submitModal();
  await page.waitForSelector('[data-layaway-id="TPL-1001"][data-lay-status="active"]', { timeout: 10_000 });
  st = await readState();
  const lay = (st.pawns?.layaways || []).find((x) => x.id === 'TPL-1001');
  const ring = (st.pawns?.shop || []).find((x) => x.id === 'TP-SHOP-101');
  assert.equal(lay?.down, 136, 'Layaway down payment is not 136.');
  assert.equal(lay?.balance, 544, 'Layaway balance is not 544.');
  assert.equal(ring?.status, 'layaway', 'Shop item is not marked on layaway.');
  const layTerm = Date.parse(lay.dueAt) - Date.parse(lay.at);
  assert.ok(Math.abs(layTerm - 30 * 86400000) < 5000, `Layaway term is not 30 days: ${layTerm} ms.`);
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn layaway started'), 'Missing layaway audit row.');
  await page.locator('[data-action="tp-lay-pay-open"][data-id="TPL-1001"]').click();
  await page.waitForSelector('#tp-lay-pay-id', { state: 'attached', timeout: 10_000 });
  await submitModal();
  await page.waitForSelector('[data-layaway-id="TPL-1001"][data-lay-status="paid"]', { timeout: 10_000 });
  st = await readState();
  const paidLay = (st.pawns?.layaways || []).find((x) => x.id === 'TPL-1001');
  const soldRing = (st.pawns?.shop || []).find((x) => x.id === 'TP-SHOP-101');
  assert.equal(paidLay?.status, 'paid', 'Layaway was not marked paid.');
  assert.equal(paidLay?.payments?.length, 2, 'Layaway should record deposit and balance payments.');
  assert.equal(soldRing?.status, 'sold', 'Layaway item was not marked sold.');
  assert.equal(soldRing?.salePrice, 680, 'Layaway item sale price is not 680.');
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn layaway paid'), 'Missing layaway paid audit row.');
  console.log('customer: started layaway on $680 ring with $136 down, then paid the $544 balance');

  await page.goto(`${TARGET}#/tigers-pawn/buy`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tp-shop .tp-shop-card', { timeout: 15_000 });
  await page.locator('[data-action="tp-buy-open"][data-id="TP-SHOP-102"]').click();
  await page.waitForSelector('#tp-buy-id', { state: 'attached', timeout: 10_000 });
  await submitModal();
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return (s.pawns?.shop || []).some((x) => x.id === 'TP-SHOP-102' && x.status === 'sold');
  }, KEY, { timeout: 10_000 });
  st = await readState();
  const watch = (st.pawns?.shop || []).find((x) => x.id === 'TP-SHOP-102');
  assert.equal(watch?.status, 'sold', 'Buy now did not mark the watch sold.');
  assert.equal(watch?.buyerEmail, 'customer@example.com', 'Buy now buyer is wrong.');
  assert.equal(watch?.salePrice, 420, 'Buy now sale price is not 420.');
  assert.ok((st.audit || []).some((a) => a.action === 'Pawn shop sale'), 'Missing shop sale audit row.');
  await page.goto(`${TARGET}#/tigers-pawn/shop`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#tp-shop .tp-shop-card[data-shop-id="TP-SHOP-102"][data-shop-status="sold"]', { timeout: 15_000 });
  console.log('customer: bought the $420 rose gold watch from the shop');

  /* ---------- Every account portal can open TIGERS PAW-N ---------- */
  for (const role of ['worker', 'sales']) {
    await switchUser(role, '#/tigers-pawn');
    await page.waitForSelector('.tp-page', { timeout: 15_000 });
    const access = await page.evaluate(() => ({
      pawn: !!document.querySelector('.tp-page'),
      nav: [...document.querySelectorAll('a')].some((a) => a.getAttribute('href') === '#/tigers-pawn'),
      adminTab: [...document.querySelectorAll('.tp-tab')].some((x) => x.textContent.includes('Admin desk')),
    }));
    assert.ok(access.pawn, `The ${role} portal could not open TIGERS PAW-N.`);
    assert.ok(access.nav, `TIGERS PAW-N is missing from the ${role} portal navigation.`);
    assert.ok(!access.adminTab, `The ${role} portal should not show the Admin desk tab.`);
  }
  console.log('worker and sales: TIGERS PAW-N opens from their portal, with no Admin desk tab');

  /* ---------- Phone width: pawn page does not scroll sideways ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/tigers-pawn/pawn`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('.tp-page', { timeout: 15_000 });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach((b) => { if (b.textContent.trim() === 'Not now') b.click(); });
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(900);
  const overflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overflow <= 1, `TIGERS PAW-N phone page is ${overflow}px wider than a 390px screen.`);
  await page.screenshot({ path: 'files/tigers-pawn-phone.png' });
  await page.setViewportSize({ width: 1320, height: 1100 });
  console.log('phone width: TIGERS PAW-N page has no sideways overflow');

  assert.deepEqual(errors, [], `Page errors: ${errors.join(' | ')}`);
  console.log('PASS TIGERS PAW-N: sell/pawn submission with 1 video + 5 pictures, admin accept/decline and offer, contract e-signature, Canada Post proof, 30-day funding, 30% loan profit, 50% delivery fronting profit, shop sale, layaway and Alberta rules.');
} finally {
  await browser.close();
  stop();
}
