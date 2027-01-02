// Unit test for the same-city flat Tool Delivery option used by Tiger Market,
// TIGERS PAW-N and Material Buy Back. Flat rate $100 + 5% GST ($5) = $105.
// Tiger Striped keeps $20. Driver gets $80. No browser or server is needed for
// most checks; the buy-back request builds through shared/buyback.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  buildBuybackRequest, freshBuyback, publicBuybackRequest, MBB_DELIVERY_FLAT,
  MBB_LOCATIONS, buybackSameCity
} from '../shared/buyback.js';

// ---- Shared buy-back rule ----
assert.deepEqual(MBB_DELIVERY_FLAT, { base: 100, gstRate: 0.05, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 });
assert.ok(MBB_LOCATIONS.every((l) => l.city), 'every yard carries a city');
assert.equal(buybackSameCity('Calgary', ' calgary '), true);
assert.equal(buybackSameCity('Calgary', 'Edmonton'), false);

const partner = { id: 'C-1', company: 'Crew Roofing', email: 'crew@example.com' };
const woCgy = { id: 'WO-1', address: '1 Main St', city: 'Calgary', product: 'IKO · Dynasty', matQty: { shingle: 20 }, matCost: { shingle: 44.5 } };
const woEdm = { ...woCgy, id: 'WO-2', city: 'Edmonton' };
const PHOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const LOAD = { fitsBox: true, boxLengthFt: 6.5, loadLengthFt: 4, widthM: 2, overhangM: 0, flagAttached: false, capacityLb: 2000, legalWeight: true, secured: true };
const baseBody = {
  woId: 'WO-1', locationId: 'calgary-yard', signature: 'Crew Partner', termsAccepted: true,
  deliveryMethod: 'tool_delivery', photos: [PHOTO], notes: 'Dry bundles', load: LOAD,
  lines: [{ materialId: 'shingle', brand: 'IKO', colour: 'Charcoal Grey', qty: 2 }]
};
let bb = freshBuyback();
let built = buildBuybackRequest(bb, baseBody, partner, woCgy, { email: 'crew@example.com' });
assert.equal(built.ok, true, built.error || 'same-city tool delivery request builds');
assert.equal(built.request.deliveryMethod, 'tool_delivery');
assert.equal(built.request.selfDrive, false, 'tool delivery does not require self-drive');
assert.deepEqual(
  { method: built.request.delivery.method, flat: built.request.delivery.flat, gst: built.request.delivery.gst, total: built.request.delivery.total, keep: built.request.delivery.tigerStripedKeeps, driver: built.request.delivery.driverGets, pickup: built.request.delivery.pickupCity, dropoff: built.request.delivery.dropoffCity },
  { method: 'tool_delivery', flat: 100, gst: 5, total: 105, keep: 20, driver: 80, pickup: 'Calgary', dropoff: 'Calgary' }
);
const pub = publicBuybackRequest(built.request);
assert.equal(pub.deliveryMethod, 'tool_delivery');
assert.equal(pub.delivery.total, 105);
assert.equal(pub.delivery.tigerStripedKeeps, 20);
assert.equal(pub.delivery.driverGets, 80);
assert.equal(pub.delivery.payer, 'partner', 'partner pays the delivery fee, not Tiger Striped');
assert.equal(pub.deliveryFee.status, 'due_on_acceptance', 'fee is due only after Tiger Striped accepts');
assert.equal(pub.deliveryFee.payer, 'partner');
assert.equal(pub.deliveryFee.total, 105);
assert.equal(pub.load.fitsBox, true);
assert.equal(pub.photos.length, 1);

// Buyer (yard) and seller (job) must be in the same city.
built = buildBuybackRequest(freshBuyback(), { ...baseBody, woId: 'WO-2' }, partner, woEdm, { email: 'crew@example.com' });
assert.equal(built.ok, false);
assert.equal(built.status, 400);
assert.equal(built.code, 'delivery_city_mismatch');
assert.ok(/same city|matches the yard city/i.test(built.error));

// Self-drive still works and still requires the confirmation.
built = buildBuybackRequest(freshBuyback(), { ...baseBody, deliveryMethod: 'self_drive', selfDrive: true }, partner, woEdm, { email: 'crew@example.com' });
assert.equal(built.ok, true, built.error || 'self-drive request builds');
assert.equal(built.request.deliveryMethod, 'self_drive');
assert.equal(built.request.selfDrive, true);
built = buildBuybackRequest(freshBuyback(), { ...baseBody, deliveryMethod: 'self_drive', selfDrive: false }, partner, woEdm, { email: 'crew@example.com' });
assert.equal(built.ok, false);
assert.equal(built.code, 'self_drive_required');

// ---- Client helper td-flat.js ----
const stored = new Map();
let savedCount = 0;
const audits = [];
const alerts = [];
const st = {
  role: 'contractor', auth: { email: 'buyer@example.com' },
  toolDelivery: { applications: [], requests: [], documents: [], counters: {}, driverViewId: '' }
};
const flatCtx = {
  console, Date, Math, Number, String, Array, Boolean, Object, JSON, Map, Set,
  get: () => st,
  save: () => { savedCount += 1; return true; },
  addAudit: (a) => audits.push(a),
  addAlert: (a) => alerts.push(a),
  money: (n) => `$${Number(n || 0).toFixed(2)}`,
  icon: () => '',
  esc: (v) => String(v ?? ''),
  tdState: () => st.toolDelivery,
  tdProfileEmail: () => 'buyer@example.com',
  tdId: (s2, prefix, list) => `${prefix}-TEST-${(list || []).length + 1}`,
  tdCity: (k) => ({ key: k, name: k === 'calgary' ? 'Calgary' : k }),
  TD_VERSION: 'TD-TEST',
  localStorage: {
    getItem(k) { return stored.has(k) ? stored.get(k) : null; },
    setItem(k, v) { stored.set(k, String(v)); },
    removeItem(k) { stored.delete(k); }
  }
};
vm.createContext(flatCtx);
vm.runInContext(fs.readFileSync('src/js/td-flat.js', 'utf8'), flatCtx);
assert.equal(flatCtx.tdFlatSameCity('Calgary', 'calgary'), true);
assert.equal(flatCtx.tdFlatSameCity('Calgary', 'Red Deer'), false);
assert.equal(flatCtx.tdFlatSameCity('', 'Calgary'), false);
const quote = flatCtx.tdFlatQuote();
assert.deepEqual(
  { base: quote.baseFare, gstRate: quote.gstRate, gst: quote.gst, total: quote.customerTotal, keep: quote.tigerKeeps, driver: quote.driverPay },
  { base: 100, gstRate: 0.05, gst: 5, total: 105, keep: 20, driver: 80 }
);
assert.ok(flatCtx.TD_FLAT_OFFLINE_TEXT.includes('route snapshot') && flatCtx.TD_FLAT_OFFLINE_TEXT.includes('320 tiles') && flatCtx.TD_FLAT_OFFLINE_TEXT.includes('removed when the device is reset'));
const html = flatCtx.tdFlatBreakdownHtml();
assert.ok(html.includes('$100.00') && html.includes('$5.00') && html.includes('$105.00') && html.includes('$20.00') && html.includes('$80.00') && html.includes('no service'), 'breakdown explains flat rate and offline saving');

// Mismatched cities cannot create the job.
const badReq = flatCtx.tdFlatCreateRequest({
  source: 'Tiger Market', sourceRef: 'M-1', party: 'Buyer', sellerCity: 'Calgary', buyerCity: 'Edmonton',
  pickupAddress: '1 Seller St', dropoffAddress: '2 Buyer Ave', tools: 'Item'
});
assert.equal(badReq, null);
assert.equal(st.toolDelivery.requests.length, 0);

const req = flatCtx.tdFlatCreateRequest({
  source: 'Tiger Market', sourceLabel: 'Tiger Market', sourceRef: 'M-1', party: 'Buyer', requestedByName: 'Buyer', email: 'buyer@example.com',
  sellerCity: 'Calgary', buyerCity: 'Calgary', pickupAddress: '1 Seller St', dropoffAddress: '2 Buyer Ave', tools: 'Tiger Market item: Ladder', toolCount: 1
});
assert.ok(req, 'same-city flat job is created');
assert.equal(req.flat, true);
assert.equal(req.status, 'Open');
assert.equal(req.payoutStatus, 'Pending');
assert.equal(req.kmStatus, 'accepted', 'flat job does not wait for km confirmation');
assert.equal(req.kmSource, 'flat');
assert.equal(req.source, 'Tiger Market');
assert.equal(req.sourceRef, 'M-1');
assert.equal(req.city, 'calgary');
assert.equal(req.pickupCity, 'Calgary');
assert.equal(req.dropoffCity, 'Calgary');
assert.equal(req.rate.flat, true);
assert.equal(req.rate.baseFare, 100);
assert.equal(req.rate.gst, 5);
assert.equal(req.rate.customerTotal, 105);
assert.equal(req.rate.tigerFee, 20);
assert.equal(req.rate.driverPay, 80);
assert.equal(req.flatRate.total, 105);
assert.equal(req.flatRate.tigerStripedKeeps, 20);
assert.equal(req.flatRate.driverGets, 80);
assert.equal(st.toolDelivery.requests.length, 1);
assert.ok(audits.some((a) => a.action === 'Tool delivery flat same-city request created' && /flat \$100 \+ GST \$5 = \$105/.test(a.outcome)));
assert.ok(alerts.some((a) => /Tiger Striped keeps \$20; driver gets \$80/.test(a.body)));
assert.equal(flatCtx.tdFlatDeliveryLabel(req).includes('Tool Delivery Driver'), true);

// A new request id is unique after an existing one.
const req2 = flatCtx.tdFlatCreateRequest({
  source: 'TIGERS PAW-N', sourceRef: 'TP-1', party: 'Tiger Striped Inc.', email: 'seller@example.com',
  sellerCity: 'Calgary', buyerCity: 'Calgary', pickupAddress: '5 Seller Rd', dropoffAddress: 'Bay 4, 4720 14 Street NE, Calgary, AB', tools: 'Pawn item'
});
assert.ok(req2 && req2.id !== req.id, 'a second flat job gets its own id');

// ---- Integration points in the three portals ----
const marketSrc = fs.readFileSync('src/js/views/market.js', 'utf8');
assert.ok(marketSrc.includes('id: "td_driver"') && marketSrc.includes('Tool Delivery Driver (same city)'), 'Tiger Market carries the same-city Tool Delivery Driver option');
assert.ok(marketSrc.includes('Flat $100 + GST $5 = $105') && marketSrc.includes('Tiger Striped keeps $20') && marketSrc.includes('driver gets $80'), 'Tiger Market shows the flat rate split');
assert.ok(marketSrc.includes('marketTdEligible') && marketSrc.includes('Same city only') && marketSrc.includes('tdFlatCreateRequest'), 'Tiger Market enforces same city and creates the Tool Delivery job');
assert.ok(marketSrc.includes('tdFlatBreakdownHtml') && marketSrc.includes('no service'), 'Tiger Market explains offline saving');
assert.ok(marketSrc.includes('data-action="market-ship-pick"') && marketSrc.includes('data-action="market-ship-td-open"') && marketSrc.includes('id="mk-ship-method"'), 'Tiger Market delivery choices are buttons with a hidden saved method');
assert.ok(marketSrc.includes('class="mk-delivery-opt ts-zzz'), 'Tiger Market delivery option cards opt out of the global carved-caps button style');

const pawnSrc = fs.readFileSync('src/js/views/tigers-pawn.js', 'utf8');
assert.ok(pawnSrc.includes('tpTdSameCity') && pawnSrc.includes('TD_FLAT_RECEIVING_CITY'), 'TIGERS PAW-N checks same city against the receiving city');
assert.ok(pawnSrc.includes('data-action="tp-sign-delivery-pick"') && pawnSrc.includes('data-id="tool_delivery"') && pawnSrc.includes('data-id="canada_post"'), 'TIGERS PAW-N offers Tool Delivery Driver and Canada Post buttons');
assert.ok(pawnSrc.includes('id="tp-sign-delivery"') && pawnSrc.includes('tp-sign-delivery-pick') && pawnSrc.includes('tp-sign-td-open'), 'TIGERS PAW-N buttons write the hidden delivery field and quick-open the sign window');
assert.ok(pawnSrc.includes('class="tp-delivery-pick ts-zzz'), 'TIGERS PAW-N delivery choice cards opt out of the global carved-caps button style');
assert.ok(pawnSrc.includes('flat $100 + GST $5 = $105') && pawnSrc.includes('Tiger Striped keeps $20') && pawnSrc.includes('driver gets $80'), 'TIGERS PAW-N shows the flat rate split');
assert.ok(pawnSrc.includes('tdFlatCreateRequest') && pawnSrc.includes('5. Same-city Tool Delivery Driver'), 'TIGERS PAW-N creates the job and contract clause');
assert.ok(pawnSrc.includes('no service') && pawnSrc.includes('removed when the device is reset'), 'TIGERS PAW-N explains offline saving');

const mbbSrc = fs.readFileSync('src/js/views/material-buyback.js', 'utf8');
assert.ok(mbbSrc.includes('Use Tool Delivery Driver') && mbbSrc.includes('Same city only · flat $100 + GST $5 = $105') && mbbSrc.includes('mbbToolDeliveryEligible'), 'Material Buy Back offers the same-city Tool Delivery Driver');
assert.ok(mbbSrc.includes('flat $100 + GST $5 = $105') && mbbSrc.includes('Tiger Striped keeps $20') && mbbSrc.includes('driver gets $80'), 'Material Buy Back shows the flat rate split');
assert.ok(mbbSrc.includes('paid by partner only if accepted and delivered') && mbbSrc.includes('if declined, no fee, no driver and no payout'), 'Material Buy Back office request card states the decline rule and split timing');
assert.ok(mbbSrc.includes('driver gets $80 only when the driver makes the delivery') && !mbbSrc.includes('paid by partner only if accepted · Tiger Striped keeps $20 · driver gets $80'), 'Material Buy Back fee receipt and notices tie the split to the delivery');
assert.ok(mbbSrc.includes('delivery_city_mismatch') || mbbSrc.includes('mbbToolDeliveryEligible(wo, loc)'), 'Material Buy Back checks the same-city rule');
assert.ok(mbbSrc.includes('tdFlatCreateRequest') && mbbSrc.includes('mbbEnsureDriverJob') && mbbSrc.includes('mbbOfflineNote'), 'Material Buy Back creates the driver job after the partner pays the $105 fee and explains offline saving');
assert.ok(mbbSrc.includes('data-action="mbb-delivery-pick"') && mbbSrc.includes('data-id="tool_delivery"') && mbbSrc.includes('data-id="self_drive"') && mbbSrc.includes('data-mbb-delivery'), 'Material Buy Back delivery choices are buttons with a hidden saved method');
assert.ok(mbbSrc.includes('class="mbb-delivery-pick ts-zzz'), 'Material Buy Back delivery choice cards opt out of the global carved-caps button style');
assert.ok(mbbSrc.includes('data-mbb-driver-payout') && mbbSrc.includes('Delivery fee explained') && mbbSrc.includes('all four signatures on file') && mbbSrc.includes('only if Tiger Striped accepts') && mbbSrc.includes('partner pays the flat $100 + GST $5 = $105'), 'Material Buy Back explains the partner-paid $105 delivery fee and driver payout');
assert.ok(mbbSrc.includes('mbb-payout-list') && mbbSrc.includes('mbb-pick-desc') && mbbSrc.includes('mbb-pick-price'), 'Material Buy Back payout note uses a short list and the option cards have a heading, description and price line');
const tdSrc = fs.readFileSync('src/js/views/tool-delivery.js', 'utf8');
assert.ok(tdSrc.includes('data-td-driver-payout') && tdSrc.includes('Driver payout explained.') && tdSrc.includes('driver payout = distance charge') && tdSrc.includes('The driver gets $80. Tiger Striped keeps $20.') && tdSrc.includes('all four signatures on file') && tdSrc.includes('holds the payout for office review') && tdSrc.includes('the payout is released on job completion'), 'Tool Delivery explains the driver payout: per-km maths, flat $80 share, when paid and held rules');
assert.ok(tdSrc.includes('<p><b>Driver payout.</b> A per-km job pays the driver the distance charge'), 'Tool Delivery request form explains the driver payout');
const tdCssSrc = fs.readFileSync('styles.css', 'utf8');
assert.ok(tdCssSrc.includes('#mbb-return-builder .mbb-quick-row') && tdCssSrc.includes('.mbb-payout-list') && tdCssSrc.includes('.td-payout-list'), 'Phone CSS compacts the buy-back quick buttons, payout list and Tool Delivery payout list');
assert.ok(mbbSrc.includes('no service') || mbbSrc.includes('mbbOfflineNote'));

const buybackSrc = fs.readFileSync('shared/buyback.js', 'utf8');
assert.ok(buybackSrc.includes('MBB_DELIVERY_FLAT') && buybackSrc.includes('delivery_city_mismatch') && buybackSrc.includes('tool_delivery'), 'buy-back server validates and records Tool Delivery');
assert.ok(buybackSrc.includes('only when Tiger Striped accepts the material and the driver makes the delivery') && buybackSrc.includes('If Tiger Striped declines the request, there is no fee, no driver and no payout'), 'Material Buy Back terms make the $20 / $80 split conditional on acceptance and delivery');

// What's New explains the feature and offline saving.
const wnSrc = fs.readFileSync('src/js/views/whats-new.js', 'utf8');
assert.ok(wnSrc.includes('id: "tb936"') && wnSrc.includes('Tiger Marketing'.replace('Marketing', 'Market')) && wnSrc.includes('TIGERS PAW-N') && wnSrc.includes('Material Buy Back'), 'What’s New card names all three portals');
assert.ok(wnSrc.includes('Offline saving explained') && wnSrc.includes('320 tiles') && wnSrc.includes('removed when the device is reset'), 'What’s New explains offline saving');

console.log('ALL FLAT SAME-CITY DELIVERY TESTS PASSED:', { base: 100, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80, testRequests: st.toolDelivery.requests.length });
