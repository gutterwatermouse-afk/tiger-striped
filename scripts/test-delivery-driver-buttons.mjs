// Delivery driver buttons browser check (build tb943):
// Tiger Market quick button + option buttons + saved Tool Delivery job,
// TIGERS PAW-N quick button + option buttons + signed Tool Delivery contract,
// and Material Buy Back option buttons + driver payout note + flat job.
// Runs at the 390x844 phone width and checks the option words use the normal font.
//   node scripts/test-delivery-driver-buttons.mjs
import assert from 'node:assert/strict';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';
import { startStaticServer } from './local-static-server.mjs';

const EXT_TARGET = String(process.env.TSF_TEST_TARGET || '').trim();
const staticSrv = EXT_TARGET ? null : await startStaticServer();
const TARGET = EXT_TARGET || staticSrv.target;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const errs = [];

const waitForApp = async (page) => {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
};
const waitModalGone = async (page) => {
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
};
const switchUser = async (page, role, hash) => {
  if (!page.url().startsWith(TARGET)) {
    await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
  }
  await page.evaluate(({ key, role }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.alerts = [];
    if (role === 'admin') {
      state.role = 'admin';
      state.customerSession = '';
      state.staffSession = '';
      state.staffContractorId = null;
      state.ownerEmail = state.ownerEmail || 'gutterwatermouse@gmail.com';
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: state.ownerEmail };
      state.profile = { ...(state.profile || {}), email: state.ownerEmail, name: 'Sunny Okafor' };
    } else {
      state.role = 'contractor';
      state.customerSession = '';
      state.staffSession = 'seller@example.com';
      state.staffContractorId = 'C-PAWN';
      state.ownerEmail = 'pawn-owner@example.com';
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
      state.profile = { ...(state.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
    }
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, role });
  await page.goto(`${TARGET}#/${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
};
const readState = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), KEY);
const jsClick = (page, selector) => page.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) throw new Error(`Missing button: ${sel}`);
  el.click();
}, selector);
const seedPage = async (page, state) => {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.evaluate(async ({ key, state }) => {
    localStorage.setItem(key, JSON.stringify(state));
    for (const role of ['admin', 'sales', 'contractor', 'customer', 'worker', 'partner']) localStorage.setItem(`ts-tour-seen-${role}`, '1');
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, state });
  await page.goto('about:blank');
};

const browser = await firefox.launch({ headless: true });
try {
  /* ---------- Tiger Market ---------- */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mpage = await mctx.newPage();
  mpage.on('pageerror', (e) => errs.push(`market: ${e.message}`));
  await mpage.route('**/api/**', (route) => route.abort());
  const marketState = baseOffice('admin', OWNER);
  marketState.role = 'admin';
  marketState.alerts = [];
  marketState.audit = [];
  marketState.market = {
    listings: [{
      id: 'MK-TD', title: 'Cordless Drill Kit', price: 120, category: 'Tools', condition: 'Used',
      city: 'Calgary', note: 'Drill in good working order.', photo: '',
      sellerEmail: 'seller@example.com', sellerName: 'Seller Sam', sellerRole: 'contractor',
      buyerEmail: 'buyer@example.com', buyerName: 'Buyer Bea', buyerRole: 'contractor',
      at: new Date().toISOString(), auctionEndsAt: new Date().toISOString(), bids: [],
      status: 'sold', winningBidId: 'MB-TD', salePrice: 120, soldAt: new Date().toISOString(),
      fee: 6, net: 114, saleType: 'buy',
    }],
  };
  await seedPage(mpage, marketState);
  await switchUser(mpage, 'admin', 'market');
  await mpage.waitForSelector('[data-action="market-ship-td-open"][data-id="MK-TD"]', { timeout: 15_000 });
  assert.ok(await mpage.locator('[data-action="market-ship-td-open"][data-id="MK-TD"]').count() >= 1, 'Market sold row is missing the Use Tool Delivery Driver button.');
  await jsClick(mpage, '[data-action="market-ship-td-open"][data-id="MK-TD"]');
  await mpage.waitForSelector('#mk-ship-method', { state: 'attached', timeout: 10_000 });
  const marketPick = await mpage.evaluate(() => {
    const td = document.querySelector('[data-action="market-ship-pick"][data-id="td_driver"]');
    const pick = document.querySelector('[data-action="market-ship-pick"][data-id="pickup"]');
    return {
      method: document.getElementById('mk-ship-method')?.value || '',
      tdOn: td?.classList.contains('on') || false,
      tdPressed: td?.getAttribute('aria-pressed') || '',
      tdText: td?.textContent.replace(/\s+/g, ' ').trim() || '',
      pickExists: Boolean(pick),
      buttons: [...document.querySelectorAll('.mk-delivery-options .mk-delivery-opt')].map((el) => el.tagName),
      optFont: getComputedStyle(td).fontFamily || '',
      optTransform: getComputedStyle(td).textTransform || '',
      optWeight: getComputedStyle(td).fontWeight || '',
    };
  });
  assert.equal(marketPick.method, 'td_driver', 'Use Tool Delivery Driver button did not preselect the driver.');
  assert.equal(marketPick.tdOn, true, 'Tool Delivery Driver option button is not marked on.');
  assert.equal(marketPick.tdPressed, 'true', 'Tool Delivery Driver option button is not pressed.');
  assert.ok(marketPick.tdText.includes('Use Tool Delivery Driver'), `Tool Delivery Driver option button text is wrong: ${marketPick.tdText}`);
  assert.ok(marketPick.pickExists, 'Pickup option button is missing.');
  assert.ok(await mpage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Market delivery options modal scrolls sideways on a 390px phone screen.');
  assert.ok(marketPick.buttons.every((tag) => tag === 'BUTTON'), `Delivery options should all be buttons: ${JSON.stringify(marketPick.buttons)}`);
  assert.ok(!/Tiger Viking|Metamorphous/i.test(marketPick.optFont), `Market delivery option words use the squished carved button font: ${marketPick.optFont}`);
  assert.equal(marketPick.optTransform, 'none', `Market delivery option words are forced to capitals: ${marketPick.optTransform}`);
  await jsClick(mpage, '[data-action="market-ship-td-open"][data-id="MK-TD"]');
  await mpage.waitForSelector('.mk-delivery-options', { state: 'visible', timeout: 10_000 });
  await mpage.evaluate(() => document.querySelector('.mk-delivery-options').scrollIntoView({ block: 'start' }));
  await mpage.waitForTimeout(300);
  await mpage.screenshot({ path: 'files/tb943-market-delivery-options-phone.png' });
  await jsClick(mpage, '[data-action="market-ship-pick"][data-id="td_driver"]');
  await jsClick(mpage, '[data-action="market-ship-pick"][data-id="pickup"]');
  assert.equal(await mpage.evaluate(() => document.getElementById('mk-ship-method')?.value || ''), 'pickup', 'Pickup button did not update the saved method.');
  assert.equal(await mpage.evaluate(() => document.querySelector('[data-action="market-ship-pick"][data-id="td_driver"]')?.classList.contains('on') || false), false, 'Tool Delivery Driver button stayed on after picking pickup.');
  await jsClick(mpage, '[data-action="market-ship-pick"][data-id="td_driver"]');
  assert.equal(await mpage.evaluate(() => document.getElementById('mk-ship-method')?.value || ''), 'td_driver', 'Tool Delivery Driver button did not update the saved method.');
  await mpage.fill('#mk-ship-seller-name', 'Seller Sam');
  await mpage.fill('#mk-ship-seller-address', '1 Seller Street SE');
  await mpage.fill('#mk-ship-seller-city', 'Calgary');
  await mpage.fill('#mk-ship-buyer-name', 'Buyer Bea');
  await mpage.fill('#mk-ship-buyer-address', '2 Buyer Avenue NE');
  await mpage.fill('#mk-ship-buyer-city', 'Calgary');
  await jsClick(mpage, '#modal-root .modal button[type="submit"]');
  await mpage.waitForFunction(() => document.querySelector('#modal-root .modal h3')?.textContent.includes('Buy and sell & delivery contract'), null, { timeout: 10_000 });
  const mst = await readState(mpage);
  const ml = (mst.market?.listings || []).find((l) => l.id === 'MK-TD') || {};
  assert.equal(ml.delivery?.method, 'td_driver', 'Market delivery method was not saved as td_driver.');
  assert.ok(String(ml.delivery?.tdRequestId || '').startsWith('TD-'), `Market Tool Delivery job id is missing: ${ml.delivery?.tdRequestId}`);
  const mreq = (mst.toolDelivery?.requests || []).find((r) => r.id === ml.delivery.tdRequestId);
  assert.ok(mreq && mreq.source === 'Tiger Market' && mreq.sourceRef === 'MK-TD', 'Market Tool Delivery request was not created.');
  assert.equal(mreq.pickupCity, 'Calgary');
  assert.equal(mreq.dropoffCity, 'Calgary');
  assert.equal(mreq.flatRate?.total, 105);
  await mpage.screenshot({ path: 'files/tb943-market-delivery-buttons-phone.png' });
  console.log('PASS Tiger Market: Use Tool Delivery Driver button opens preselected options, option buttons update the hidden field, and Save creates the flat delivery job.');
  await mctx.close();

  /* ---------- TIGERS PAW-N ---------- */
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const ppage = await pctx.newPage();
  ppage.on('pageerror', (e) => errs.push(`paw-n: ${e.message}`));
  await ppage.route('**/api/**', (route) => route.abort());
  const pawnState = baseOffice('contractor', 'seller@example.com');
  const d = new Date();
  const seatMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const now = new Date().toISOString();
  pawnState.role = 'contractor';
  pawnState.customerSession = '';
  pawnState.staffSession = 'seller@example.com';
  pawnState.staffContractorId = 'C-PAWN';
  pawnState.ownerEmail = 'pawn-owner@example.com';
  pawnState.ownerName = 'Pawn Boss';
  pawnState.auth = { ...(pawnState.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
  pawnState.profile = { ...(pawnState.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
  pawnState.alerts = [];
  pawnState.audit = [];
  pawnState.customers = [{ id: 'CUST-PAWN', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '7 Vault Road SE', city: 'Calgary', since: '2026-01-15' }];
  pawnState.roofing = {
    ...(pawnState.roofing || {}),
    contractors: [{
      id: 'C-PAWN', name: 'Seller Sam', company: 'Sam Renos', email: 'seller@example.com', phone: '403-555-0150', city: 'Calgary',
      crew: 1, crews: ['Crew One'], rating: 4.8, reviews: 0, jobsDone: 0, subscription: 'active', seatPaidMonth: seatMonth,
      last4: '1234', joined: '2026-01-15', safety: 'A', onTime: 98, walletBalance: 50, walletTxns: [], bidFeesPaid: 0, bids: 0,
      superXp: 0, superTokensUsed: 0, superUpgradesUsed: 0, superXpHistory: [],
    }],
    salesStaff: [], workOrders: [], crewLog: [], savedWorkOrders: [], xpSpend: [], xpEarn: [], superWallets: [],
  };
  const contract = {
    id: 'TPC-1001', createdAt: now, sentAt: now, kind: 'purchase', offerAmount: 100,
    deliveryFee: 20, deliveryFrontFee: 10, deliveryTotal: 30, loanFee: 0, loanFeePct: 0, premiumMember: false,
    redemptionTotal: 0, cashToSeller: 80, termDays: 0, status: 'sent', adminBy: 'Pawn Boss', adminEmail: 'pawn-owner@example.com',
    adminNote: '', seller: { name: 'Seller Sam', email: 'seller@example.com', role: 'contractor' },
    item: { title: 'Gold Ring', category: 'Jewellery', condition: 'Good', serial: '', description: '' },
    signature: null, shipping: null, receivedAt: '', fundedAt: '', dueAt: '', signedAt: '', redeemedAt: '', completedAt: '', defaultedAt: '',
  };
  pawnState.pawns = {
    seeded: true,
    submissions: [{
      id: 'TP-2000', kind: 'purchase', title: 'Gold Ring', category: 'Jewellery', condition: 'Good', description: '', serial: '',
      sellerEmail: 'seller@example.com', sellerName: 'Seller Sam', sellerRole: 'contractor', city: 'Calgary',
      adminStatus: 'accepted', at: now, media: { photos: [], video: null }, contract,
    }],
    shop: [], layaways: [], seq: { submission: 2000, contract: 1001, layaway: 1000, shop: 100 },
  };
  await seedPage(ppage, pawnState);
  await switchUser(ppage, 'seller', 'tigers-pawn/mine');
  await ppage.waitForSelector('[data-action="tp-sign-td-open"][data-id="TP-2000"]', { timeout: 15_000 });
  await jsClick(ppage, '[data-action="tp-sign-td-open"][data-id="TP-2000"]');
  await ppage.waitForSelector('#tp-sign-delivery', { state: 'attached', timeout: 10_000 });
  const pawnPick = await ppage.evaluate(() => ({
    value: document.getElementById('tp-sign-delivery')?.value || '',
    tdOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.classList.contains('on') || false,
    tdTag: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.tagName || '',
    tdText: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    note: document.getElementById('tp-sign-next-note')?.textContent || '',
    optFont: getComputedStyle(document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')).fontFamily || '',
    optTransform: getComputedStyle(document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')).textTransform || '',
  }));
  assert.equal(pawnPick.value, 'tool_delivery', 'Use Tool Delivery Driver button did not preselect the driver.');
  assert.equal(pawnPick.tdOn, true, 'Tool Delivery Driver button is not marked on.');
  assert.equal(pawnPick.tdTag, 'BUTTON', 'Tool Delivery Driver choice is not a button.');
  assert.ok(pawnPick.tdText.includes('Use Tool Delivery Driver'), `Tool Delivery Driver button text is wrong: ${pawnPick.tdText}`);
  assert.ok(!/Tiger Viking|Metamorphous/i.test(pawnPick.optFont), `TIGERS PAW-N delivery option words use the squished carved button font: ${pawnPick.optFont}`);
  assert.equal(pawnPick.optTransform, 'none', `TIGERS PAW-N delivery option words are forced to capitals: ${pawnPick.optTransform}`);
  assert.ok(pawnPick.note.includes('Tool Delivery Driver pickup'), `Next-step note did not change to the driver: ${pawnPick.note}`);
  assert.ok(await ppage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'TIGERS PAW-N sign window scrolls sideways on a 390px phone screen.');
  await jsClick(ppage, '[data-action="tp-sign-delivery-pick"][data-id="canada_post"]');
  const cpPick = await ppage.evaluate(() => ({
    value: document.getElementById('tp-sign-delivery')?.value || '',
    cpOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="canada_post"]')?.classList.contains('on') || false,
    tdOn: document.querySelector('[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]')?.classList.contains('on') || false,
    note: document.getElementById('tp-sign-next-note')?.textContent || '',
  }));
  assert.equal(cpPick.value, 'canada_post', 'Canada Post button did not update the hidden delivery field.');
  assert.equal(cpPick.cpOn, true, 'Canada Post button is not marked on.');
  assert.equal(cpPick.tdOn, false, 'Tool Delivery Driver button stayed on after picking Canada Post.');
  assert.ok(cpPick.note.includes('mail the item by Canada Post'), 'Next-step note did not change to Canada Post.');
  await jsClick(ppage, '[data-action="tp-sign-delivery-pick"][data-id="tool_delivery"]');
  assert.equal(await ppage.evaluate(() => document.getElementById('tp-sign-delivery')?.value || ''), 'tool_delivery', 'Tool Delivery Driver button did not set the hidden delivery field.');
  await ppage.fill('#tp-legal-name', 'Seller Sam');
  await ppage.fill('#tp-addr', '42 Gold Street NW');
  await ppage.fill('#tp-city', 'Calgary');
  await ppage.selectOption('#tp-prov', 'AB');
  await ppage.fill('#tp-postal', 'T2P 1A1');
  await ppage.fill('#tp-phone', '403-555-0188');
  await ppage.fill('#tp-email', 'seller@example.com');
  await ppage.selectOption('#tp-id-type', "Alberta driver's licence");
  await ppage.fill('#tp-id-number', 'DL-99887766');
  await ppage.selectOption('#tp-id2-type', 'Credit card');
  await ppage.fill('#tp-id2-number', 'CC-44556677');
  await ppage.evaluate(() => {
    for (const id of ['tp-terms-agree', 'tp-truth']) {
      const el = document.getElementById(id);
      if (el) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  });
  await ppage.evaluate(() => {
    const canvas = document.getElementById('tp-sig-canvas');
    if (!canvas) throw new Error('Signature canvas is missing.');
    const r = canvas.getBoundingClientRect();
    const fire = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch',
      clientX: r.left + r.width * x, clientY: r.top + r.height * y,
    }));
    fire('pointerdown', 0.2, 0.65);
    fire('pointermove', 0.35, 0.3);
    fire('pointermove', 0.55, 0.7);
    fire('pointermove', 0.8, 0.35);
    fire('pointerup', 0.8, 0.35);
  });
  assert.equal(await ppage.evaluate(() => document.getElementById('tp-sig-canvas')?.dataset.drawn || ''), '1', 'Signature canvas did not record the phone touch signature.');
  await jsClick(ppage, '#modal-root .modal button[type="submit"]');
  await waitModalGone(ppage);
  await ppage.waitForSelector('[data-submission-id="TP-2000"][data-sub-status="signed"]', { timeout: 10_000 });
  const pst = await readState(ppage);
  const psub = (pst.pawns?.submissions || []).find((x) => x.id === 'TP-2000') || {};
  assert.equal(psub.contract?.status, 'signed', 'Pawn contract was not signed.');
  assert.equal(psub.contract?.deliveryMethod, 'tool_delivery', 'Pawn contract was not saved with tool_delivery.');
  assert.ok(String(psub.contract?.toolDelivery?.requestId || '').startsWith('TD-'), 'Pawn Tool Delivery job id is missing.');
  assert.equal(psub.contract?.flatDelivery?.total, 105);
  const preq = (pst.toolDelivery?.requests || []).find((r) => r.id === psub.contract.toolDelivery.requestId);
  assert.ok(preq && preq.source === 'TIGERS PAW-N' && preq.sourceRef === 'TP-2000', 'Pawn Tool Delivery request was not created.');
  assert.equal(preq.pickupCity, 'Calgary');
  assert.equal(preq.dropoffCity, 'Calgary');
  const signedCard = await ppage.evaluate(() => document.querySelector('[data-submission-id="TP-2000"]')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.ok(signedCard.includes('Next: same-city Tool Delivery Driver pickup'), `Signed card is missing the Tool Delivery next step: ${signedCard.slice(0, 300)}`);
  await ppage.screenshot({ path: 'files/tb943-pawn-delivery-buttons-phone.png' });
  console.log('PASS TIGERS PAW-N: Use Tool Delivery Driver button preselects the driver, the choice buttons update the hidden field and note, and signing creates the flat delivery job.');
  await pctx.close();

  /* ---------- Material Buy Back ---------- */
  const bctx = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const bpage = await bctx.newPage();
  bpage.on('pageerror', (e) => errs.push(`buyback: ${e.message}`));
  const catalog = {
    ratePct: 50, gstRate: 0.05,
    materials: [{ id: 'shingle', label: 'Architectural shingle bundles', unit: 'bundle', cost: 42.5, weightLb: 68, category: 'cover', brands: ['IKO', 'GAF'] }],
    colours: { IKO: ['Charcoal Grey', 'Dual Black'], GAF: ['Charcoal', 'Slate'] },
    locations: [{ id: 'calgary-yard', name: 'Tiger Striped Calgary yard', address: 'Bay 4, 4720 14 Street NE, Calgary, AB', city: 'Calgary' }],
    truckLaw: { title: 'Pickup truck load rules (Alberta)', summary: 'The load must fit inside the truck box, stay within the truck GVWR, axle and tire ratings, and be tied down. Loads sticking out 1.5 m or more past the rear need a 300 mm red or orange flag by day or a red lamp at night. Truck plus load cannot be wider than 2.6 m without a permit.', checks: ['Fit inside the truck box.', 'Stay within payload, GVWR and axle ratings.'], sources: [{ label: 'Alberta Vehicle Equipment Regulation', url: 'https://kings-printer.alberta.ca/documents/Regs/2009_122.pdf' }] },
    terms: { version: 'MBB-2026-12-31-v2', updated: '2026-12-31', title: 'Material Buy Back terms and conditions', intro: 'Terms intro.', sections: [{ title: '1. Price', body: 'Tiger Striped pays 50% of accepted new cost plus GST. The partner pays the $105 delivery fee only if Tiger Striped accepts.' }] },
  };
  const workOrder = { id: 'WO-1', address: '42 Maple Street NW', city: 'Calgary', product: 'IKO Shingles', colour: 'Charcoal Grey', matCost: { shingle: 44.5 }, matQty: { shingle: 10 } };
  let buybackPosted = null;
  await bpage.route('**/api/**', (route) => route.abort());
  await bpage.route('**/api/buyback/catalog', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(catalog) }));
  await bpage.route('**/api/buyback/requests', (route) => {
    if (route.request().method() === 'POST') {
      buybackPosted = JSON.parse(route.request().postData() || '{}');
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({
        ok: true,
        request: {
          id: 'MBB-0001', woId: workOrder.id, status: 'submitted', deliveryMethod: buybackPosted.deliveryMethod || 'self_drive',
          lines: [{ materialId: 'shingle', label: 'Architectural shingle bundles', unit: 'bundle', brand: 'IKO', colour: 'Charcoal Grey', qty: 3, buyback: 66.75 }],
          totalNewCost: 133.5, buybackValue: 66.75, gst: 3.34, totalPayout: 70.09,
          locationId: 'calgary-yard', locationName: 'Tiger Striped Calgary yard', locationAddress: 'Bay 4, 4720 14 Street NE, Calgary, AB',
          delivery: buybackPosted.deliveryMethod === 'tool_delivery' ? { method: 'tool_delivery', flat: 100, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 } : null,
        },
      }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      partner: { company: 'Sam Renos', email: 'seller@example.com', stripeReady: true },
      summary: { requests: 0, openCount: 0, pendingCount: 0, paidCount: 0, paidTotal: 0, pendingTotal: 0, qtyReturned: 0, buybackValue: 0 },
      requests: [], filings: [], workOrders: [workOrder],
    }) });
  });
  const buybackState = baseOffice('contractor', 'seller@example.com');
  buybackState.role = 'contractor';
  buybackState.customerSession = '';
  buybackState.staffSession = 'seller@example.com';
  buybackState.staffContractorId = 'C-MBB';
  buybackState.auth = { ...(buybackState.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
  buybackState.profile = { ...(buybackState.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
  buybackState.alerts = [];
  buybackState.audit = [];
  buybackState.roofing = { ...(buybackState.roofing || {}), contractors: [{ id: 'C-MBB', name: 'Seller Sam', company: 'Sam Renos', email: 'seller@example.com', subscription: 'active' }] };
  await seedPage(bpage, buybackState);
  await bpage.goto(`${TARGET}#/material-buyback`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await bpage.waitForSelector('#mbb-return-builder', { timeout: 15_000 });
  await bpage.waitForSelector('[data-mbb-delivery-box]', { timeout: 10_000 });
  const mbbPick = await bpage.evaluate(() => {
    const box = document.querySelector('[data-mbb-delivery-box]');
    const td = box.querySelector('[data-action="mbb-delivery-pick"][data-id="tool_delivery"]');
    const self = box.querySelector('[data-action="mbb-delivery-pick"][data-id="self_drive"]');
    const quick = [...document.querySelectorAll('[data-action="mbb-delivery-pick"][data-mbb-quick="1"]')];
    return {
      value: box.querySelector('[data-mbb-delivery]')?.value || '',
      tdTag: td?.tagName || '',
      tdText: td?.textContent.replace(/\s+/g, ' ').trim() || '',
      tdOn: td?.classList.contains('on') || false,
      selfOn: self?.classList.contains('on') || false,
      quick: quick.map((b) => b.tagName),
      optFont: td ? getComputedStyle(td).fontFamily || '' : '',
      optTransform: td ? getComputedStyle(td).textTransform || '' : '',
    };
  });
  assert.equal(mbbPick.tdTag, 'BUTTON', 'Material Buy Back Tool Delivery Driver choice is not a button.');
  assert.equal(mbbPick.value, 'self_drive', 'Material Buy Back should start on self-drive.');
  assert.equal(mbbPick.selfOn, true, 'Material Buy Back self-drive button is not marked on.');
  assert.ok(mbbPick.tdText.includes('Use Tool Delivery Driver') && mbbPick.tdText.includes('flat $100 + GST $5 = $105'), `Material Buy Back driver button text is wrong: ${mbbPick.tdText}`);
  assert.ok(mbbPick.quick.some((tag) => tag === 'BUTTON') && mbbPick.quick.length >= 2, `Material Buy Back quick driver buttons are missing: ${JSON.stringify(mbbPick.quick)}`);
  assert.ok(!/Tiger Viking|Metamorphous/i.test(mbbPick.optFont), `Material Buy Back delivery option words use the squished carved button font: ${mbbPick.optFont}`);
  assert.equal(mbbPick.optTransform, 'none', `Material Buy Back delivery option words are forced to capitals: ${mbbPick.optTransform}`);
  const mbbLayout = await bpage.evaluate(() => {
    const box = document.querySelector('[data-mbb-delivery-box]');
    const boxCs = getComputedStyle(box);
    const note = document.querySelector('[data-mbb-driver-payout]');
    const noteCs = getComputedStyle(note);
    const pick = box.querySelector('.mbb-delivery-pick');
    const desc = box.querySelector('.mbb-pick-desc');
    const descCs = desc ? getComputedStyle(desc) : null;
    const quick = document.querySelector('#mbb-return-builder .mbb-quick-row');
    const qbtn = quick ? quick.querySelector('.btn') : null;
    const qcs = qbtn ? getComputedStyle(qbtn) : null;
    return {
      inner: Math.round(box.getBoundingClientRect().width - parseFloat(boxCs.paddingLeft) - parseFloat(boxCs.paddingRight)),
      pickW: Math.round(pick.getBoundingClientRect().width),
      pickH: Math.round(pick.getBoundingClientRect().height),
      noteW: Math.round(note.getBoundingClientRect().width),
      noteH: Math.round(note.getBoundingClientRect().height),
      noteFont: parseFloat(noteCs.fontSize),
      noteWeight: Number(noteCs.fontWeight),
      descFont: descCs ? parseFloat(descCs.fontSize) : 0,
      descWeight: descCs ? Number(descCs.fontWeight) : 0,
      listItems: note.querySelectorAll('.mbb-payout-list li').length,
      quickCols: quick ? getComputedStyle(quick).gridTemplateColumns.split(' ').filter(Boolean).length : 0,
      quickFont: qcs ? qcs.fontFamily : '',
      quickTransform: qcs ? qcs.textTransform : '',
      quickTexts: quick ? [...quick.querySelectorAll('.btn')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()) : [],
      headH: Math.round(document.querySelector('#mbb-return-builder .card-head').getBoundingClientRect().height),
    };
  });
  assert.ok(mbbLayout.inner >= 280 && mbbLayout.pickW >= 280 && mbbLayout.noteW >= 280, `Material Buy Back delivery card is too narrow on a 390px phone: ${JSON.stringify(mbbLayout)}`);
  assert.ok(mbbLayout.pickH <= 160, `Material Buy Back delivery option button is too tall on a phone: ${mbbLayout.pickH}`);
  assert.ok(mbbLayout.noteH <= 500, `Material Buy Back driver payout note is too tall on a phone: ${mbbLayout.noteH}`);
  assert.ok(mbbLayout.noteFont <= 15 && mbbLayout.noteWeight <= 600, `Material Buy Back driver payout note type is too heavy on a phone: ${mbbLayout.noteFont}/${mbbLayout.noteWeight}`);
  assert.ok(mbbLayout.descFont <= 14.5 && mbbLayout.descWeight <= 600, `Material Buy Back option description type is too heavy on a phone: ${mbbLayout.descFont}/${mbbLayout.descWeight}`);
  assert.equal(mbbLayout.listItems, 4, 'Material Buy Back driver payout note should be a four line list.');
  assert.equal(mbbLayout.quickCols, 2, 'Material Buy Back quick buttons should sit in two columns on a phone.');
  assert.ok(!/Tiger Viking|Metamorphous/i.test(mbbLayout.quickFont) && mbbLayout.quickTransform === 'none', `Material Buy Back quick buttons use the squished carved font: ${mbbLayout.quickFont}/${mbbLayout.quickTransform}`);
  assert.ok(mbbLayout.quickTexts.includes('Use Tool Delivery Driver') && mbbLayout.quickTexts.includes('I drive it myself'), `Material Buy Back quick buttons are wrong: ${JSON.stringify(mbbLayout.quickTexts)}`);
  assert.ok(mbbLayout.headH <= 250, `Material Buy Back card head is too tall on a phone: ${mbbLayout.headH}`);
  const payoutNote = await bpage.locator('[data-mbb-driver-payout]').innerText();
  assert.ok(payoutNote.includes('The partner pays the flat $100 + GST $5 = $105 delivery fee only if Tiger Striped accepts and the driver makes the delivery') && payoutNote.includes('If declined, no fee, no driver and no payout') && payoutNote.includes('Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts and the driver makes the delivery') && payoutNote.includes('all four signatures on file') && payoutNote.includes('50% of the accepted material value'), `Material Buy Back delivery fee note is wrong: ${payoutNote}`);
  await jsClick(bpage, '[data-mbb-delivery-box] [data-action="mbb-delivery-pick"][data-id="tool_delivery"]');
  const picked = await bpage.evaluate(() => {
    const box = document.querySelector('[data-mbb-delivery-box]');
    const td = box.querySelector('[data-action="mbb-delivery-pick"][data-id="tool_delivery"]');
    return {
      value: box.querySelector('[data-mbb-delivery]')?.value || '',
      tdOn: td?.classList.contains('on') || false,
      tdPressed: td?.getAttribute('aria-pressed') || '',
      note: box.querySelector('[data-mbb-delivery-note]')?.textContent || '',
      picked: box.dataset.picked || '',
    };
  });
  assert.equal(picked.value, 'tool_delivery', 'Material Buy Back driver button did not update the hidden delivery field.');
  assert.equal(picked.tdOn, true, 'Material Buy Back driver button is not marked on.');
  assert.equal(picked.tdPressed, 'true', 'Material Buy Back driver button is not pressed.');
  assert.ok(picked.note.includes('only if Tiger Striped accepts the materials and the driver makes the delivery') && picked.note.includes('Tiger Striped keeps $20 and the driver gets $80 only when that delivery happens') && picked.note.includes('If Tiger Striped declines, there is no fee, no driver and no payout'), `Material Buy Back picked note is wrong: ${picked.note}`);
  assert.equal(picked.picked, 'tool_delivery', 'Material Buy Back delivery box did not record the picked option.');
  assert.ok(await bpage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Material Buy Back scrolls sideways on a 390px phone screen.');
  await bpage.evaluate(() => document.querySelector('[data-mbb-delivery-box]').scrollIntoView({ block: 'center' }));
  await bpage.waitForTimeout(300);
  await bpage.screenshot({ path: 'files/tb943-buyback-delivery-buttons-phone.png' });
  await jsClick(bpage, '[data-mbb-delivery-box] [data-action="mbb-delivery-pick"][data-id="self_drive"]');
  assert.equal(await bpage.evaluate(() => document.querySelector('[data-mbb-delivery]')?.value || ''), 'self_drive', 'Material Buy Back self-drive button did not update the hidden delivery field.');
  await jsClick(bpage, '[data-mbb-delivery-box] [data-action="mbb-delivery-pick"][data-id="tool_delivery"]');
  /* Quick dropdown pick: material, brand, colour and quantity in one step. */
  await bpage.selectOption('[data-mbb-quick-mat]', 'shingle');
  await bpage.selectOption('[data-mbb-quick-brand]', 'IKO');
  await bpage.selectOption('[data-mbb-quick-colour]', 'Charcoal Grey');
  await bpage.fill('[data-mbb-quick-qty]', '3');
  await jsClick(bpage, '[data-action="mbb-quick-add"]');
  assert.equal(await bpage.isChecked('[data-mbb-pick="shingle"]'), true, 'Quick pick did not tick the material card.');
  assert.equal(await bpage.inputValue('[data-mbb-qty="shingle"]'), '3', 'Quick pick did not set the quantity.');
  const pngBuf = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await bpage.setInputFiles('[data-mbb-photos]', { name: 'condition.png', mimeType: 'image/png', buffer: pngBuf });
  await bpage.waitForFunction(() => (document.querySelectorAll('.mbb-photo-thumb').length || 0) >= 1, null, { timeout: 10_000 });
  await bpage.fill('[data-mbb-notes]', 'Dry bundles stacked in the garage.');
  await bpage.fill('[data-mbb-box-length]', '6.5');
  await bpage.fill('[data-mbb-load-length]', '4');
  await bpage.fill('[data-mbb-width-m]', '2');
  await bpage.fill('[data-mbb-overhang-m]', '0');
  await bpage.fill('[data-mbb-capacity]', '2000');
  await bpage.check('[data-mbb-fits]');
  await bpage.check('[data-mbb-legal]');
  await bpage.check('[data-mbb-secured]');
  await bpage.fill('[data-mbb-signature]', 'Seller Sam');
  await bpage.check('[data-mbb-terms]');
  await jsClick(bpage, 'form[data-action="mbb-submit"] button[type="submit"]');
  await bpage.waitForFunction(() => /MBB-0001/.test(document.body.innerText || ''), null, { timeout: 10_000 });
  assert.ok(buybackPosted, 'Material Buy Back request was not posted.');
  assert.equal(buybackPosted.deliveryMethod, 'tool_delivery', `Material Buy Back posted delivery method is wrong: ${buybackPosted.deliveryMethod}`);
  assert.equal(buybackPosted.selfDrive, false, 'Material Buy Back posted selfDrive should be false for Tool Delivery.');
  assert.ok(Array.isArray(buybackPosted.photos) && buybackPosted.photos.length === 1 && /^data:image\/png;base64,/.test(buybackPosted.photos[0]), 'Material Buy Back did not post the condition photo.');
  assert.equal(buybackPosted.notes, 'Dry bundles stacked in the garage.', 'Material Buy Back did not post the notes.');
  assert.equal(buybackPosted.load?.fitsBox, true, 'Material Buy Back did not post the truck box fit check.');
  assert.equal(buybackPosted.load?.estimatedWeightLb, 204, 'Material Buy Back estimated load weight is wrong.');
  const bst = await readState(bpage);
  const bReq = (bst.toolDelivery?.requests || []).find((r) => r.source === 'Material Buy Back') || null;
  assert.equal(bReq, null, 'Material Buy Back must not create a Tool Delivery job before Tiger Striped accepts and the partner pays $105.');
  const notice = await bpage.locator('#mbb-root').innerText();
  assert.ok(notice.includes('MBB-0001') && notice.includes('No fee is due yet') && notice.includes('If Tiger Striped accepts, you pay the flat $100 + GST $5 = $105') && notice.includes('only when Tiger Striped accepts and the driver makes the delivery') && notice.includes('If declined, there is no fee, no driver and no payout'), `Material Buy Back saved notice is wrong: ${notice.slice(0, 500)}`);
  console.log('PASS Material Buy Back: quick pick, condition photo, notes and load check post with the request; no fee or driver job is created before Tiger Striped accepts.');
  await bctx.close();

  /* ---------- Tool Delivery portal ---------- */
  const tctx = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const tpage = await tctx.newPage();
  tpage.on('pageerror', (e) => errs.push(`tool-delivery: ${e.message}`));
  await tpage.route('**/api/**', (route) => route.abort());
  const nowTd = new Date().toISOString();
  const tdFlatReq = {
    id: 'TD-943', at: nowTd, portal: 'contractor', flat: true, source: 'Material Buy Back', sourceLabel: 'Material Buy Back', sourceRef: 'MBB-943',
    requestedByRole: 'Partner', requestedByEmail: 'seller@example.com', requestedByName: 'Seller Sam', party: 'Sam Renos',
    contactEmail: 'seller@example.com', email: 'seller@example.com', phone: '403-555-0101', contractorId: 'C-MBB',
    city: 'calgary', pickupAddress: '42 Maple Street NW, Calgary, AB', pickupCity: 'Calgary', dropoffAddress: 'Bay 4, 4720 14 Street NE, Calgary, AB', dropoffCity: 'Calgary', sameCity: true,
    distanceKm: 0, kmRequested: 0, kmSource: 'flat', kmStatus: 'accepted', kmChanged: false, when: nowTd.slice(0, 16),
    tools: 'Architectural shingle bundles', toolCount: 3, notes: '', moveToNewJob: true,
    rate: { flat: true, baseFare: 100, gstRate: 0.05, gst: 5, customerTotal: 105, tigerFee: 20, tigerKeeps: 20, driverPay: 80, driverGets: 80, cityKey: 'calgary', cityName: 'Calgary', ratePerKm: 0, distanceKm: 0, pickupFee: 0, dropoffFee: 0, driverFees: 0, distanceCharge: 0, premiumDiscount: 0 },
    flatRate: { base: 100, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 },
    driverId: null,
    buyerTerms: { signedName: 'Seller Sam', signedAt: nowTd, accepted: true, version: 'TD', role: 'contractor' },
    pickup: { buyerSignedAt: '', driverSignedAt: '' }, dropoff: { buyerSignedAt: '', driverSignedAt: '', buyerCondition: '', buyerNote: '' },
    route: null, routeStatus: 'pending', status: 'Open', payoutStatus: 'Pending',
  };
  const tdStateSeed = baseOffice('admin', OWNER);
  tdStateSeed.role = 'admin';
  tdStateSeed.alerts = []; tdStateSeed.audit = [];
  tdStateSeed.auth = { ...(tdStateSeed.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: OWNER };
  tdStateSeed.profile = { ...(tdStateSeed.profile || {}), email: OWNER, name: 'Sunny Okafor' };
  tdStateSeed.toolDelivery = { applications: [], requests: [tdFlatReq], documents: [], counters: {}, driverViewId: '' };
  await seedPage(tpage, tdStateSeed);
  await switchUser(tpage, 'admin', 'tool-delivery');
  await tpage.waitForSelector('[data-td-driver-payout]', { timeout: 15_000 });
  const tdNote = await tpage.locator('[data-td-driver-payout]').innerText();
  assert.ok(tdNote.includes('Driver payout explained') && tdNote.includes('driver payout = distance charge') && tdNote.includes('The driver gets $80. Tiger Striped keeps $20.') && tdNote.includes('all four signatures on file') && tdNote.includes('holds the payout for office review') && tdNote.includes('released on job completion') && tdNote.includes('Tiger Premium lowers the Tiger Striped fee only'), `Tool Delivery driver payout note is wrong: ${tdNote}`);
  const tdLayout = await tpage.evaluate(() => {
    const note = document.querySelector('[data-td-driver-payout]');
    const cs = getComputedStyle(note);
    const card = document.querySelector('.td-request-card[data-request-id="TD-943"]');
    return {
      font: parseFloat(cs.fontSize), weight: Number(cs.fontWeight),
      noteW: Math.round(note.getBoundingClientRect().width),
      items: note.querySelectorAll('.td-payout-list li').length,
      cardText: card ? card.textContent.replace(/\s+/g, ' ').trim() : '',
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    };
  });
  assert.ok(tdLayout.scrollW <= tdLayout.innerW + 1, 'Tool Delivery portal scrolls sideways on a 390px phone screen.');
  assert.ok(tdLayout.font <= 16 && tdLayout.weight <= 600, `Tool Delivery driver payout note type is too heavy on a phone: ${tdLayout.font}/${tdLayout.weight}`);
  assert.ok(tdLayout.noteW >= 300, `Tool Delivery driver payout note is too narrow on a phone: ${tdLayout.noteW}`);
  assert.equal(tdLayout.items, 4, 'Tool Delivery driver payout note should be a four line list.');
  assert.ok(tdLayout.cardText.includes('Driver payout') && tdLayout.cardText.includes('$80.00'), `Tool Delivery request card is missing the driver payout line: ${tdLayout.cardText.slice(0, 300)}`);
  await tpage.evaluate(() => document.querySelector('[data-td-driver-payout]').scrollIntoView({ block: 'center' }));
  await tpage.waitForTimeout(300);
  await tpage.screenshot({ path: 'files/tb943-tool-delivery-payout-phone.png' });
  await jsClick(tpage, '[data-action="td-request-open"]');
  await tpage.waitForSelector('#modal-root form[data-modal-form]', { timeout: 8_000 });
  const tdModalText = await tpage.locator('#modal-root .modal').innerText();
  assert.ok(tdModalText.includes('Driver payout.') && tdModalText.includes('pays the driver the distance charge') && tdModalText.includes('pays the driver $80 from the $105 total'), `Tool Delivery request form is missing the driver payout explanation: ${tdModalText.slice(0, 600)}`);
  assert.ok(await tpage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Tool Delivery request form scrolls sideways on a 390px phone screen.');
  await tpage.evaluate(() => { const el = [...document.querySelectorAll('#modal-root .modal-body p')].find((p) => /Driver payout\./.test(p.textContent || '')); if (el) el.scrollIntoView({ block: 'center' }); });
  await tpage.waitForTimeout(300);
  await tpage.screenshot({ path: 'files/tb943-tool-delivery-request-form-phone.png' });
  console.log('PASS Tool Delivery: driver payout explained on the phone portal and request form, no sideways scroll, request card shows the $80 payout.');
  await tctx.close();

  assert.deepEqual(errs, [], `Page errors happened: ${JSON.stringify(errs)}`);
  console.log('PASS Delivery driver buttons browser check.');
} finally {
  await browser.close();
  if (staticSrv) await staticSrv.stop();
}
