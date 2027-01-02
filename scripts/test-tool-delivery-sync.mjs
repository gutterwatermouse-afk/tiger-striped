// Server-side tool delivery, TIGERS PAW-N and Tiger Store role sync:
// - a customer tool delivery request reaches the office and office updates come back
// - a customer cannot overwrite office fields or another account's rows
// - a PAW-N submission, offer, signing and shop buy sync both ways
// - a Tiger Store order reaches the office and lowers shelf stock
// - a driver application is reviewed by the office and the active driver sees and takes open jobs
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3198;
const DIR = `/tmp/td-sync-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const srv = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/sync.json`, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'TestOwnerPass123!', RESEND_API_KEY: '', APP_ORIGIN: '' }, stdio: 'ignore' });
const stop = () => { try { srv.kill('SIGTERM'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
const BASE = `http://127.0.0.1:${PORT}/api`;
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${BASE}/health`)).ok) break; } catch {} await sleep(250); }
const jars = {};
const call = async (who, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (who && jars[who]) headers.cookie = jars[who];
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (who && set.length) jars[who] = set.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};
let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed += 1; else failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const now = new Date().toISOString();
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner', security: { requireTwoFactor: false },
  customers: [], staffAccounts: [], invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  accounting: { journal: [], expenses: [], seq: 0 }, payroll: { employees: [], runs: [] }, store: { funds: 1000, owned: [] },
  alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: {
    items: [{ id: 'ts-test-saw', name: 'Test Saw', category: 'Tools', price: 120, xp: null, stock: 5, active: true, sizeGroups: { Male: ['One size'], Female: ['One size'] } }],
    orders: [], carts: {}, ads: [], adPayments: [], giftCards: [], savedAddresses: [],
  },
  market: { listings: [] },
  pawns: {
    submissions: [], layaways: [], seq: { submission: 1000, contract: 1000, layaway: 1000, shop: 100 }, seeded: true,
    shop: [{ id: 'TP-SHOP-101', title: 'Test Ring', category: 'Jewellery', condition: 'Good', price: 680, photo: './photos/store-ring.jpg', note: 'Test item', status: 'available', at: now }],
  },
  toolDelivery: { applications: [], requests: [], documents: [], counters: {}, driverViewId: '' },
  messenger: { threads: [], seeded: true }, tradesbook: { posts: [] },
  roofing: {
    contractors: [{ id: 'C-1', name: 'Crew One', company: 'Crew Co', email: 'partner@test.local', walletBalance: 0, walletTxns: [], rating: 4.8, crew: 2, subscription: 'active', mainPartner: { active: true, trade: 'roofing' }, superXp: 0, superXpHistory: [] }],
    salesStaff: [],
    workOrders: [], documents: [], dailyProgress: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [], quotes: [], estimates: [], quoteRequests: [], safetySignoffs: [],
    subscriptions: { perSeat: 100, mrr: 0, seatPayments: [] }, bidFee: 25, feeTiers: [], weatherCity: 'Calgary', watchlist: [], passed: [],
    xpWheel: { spins: [] }, xpEarn: [], xpSpend: [], superWallets: [],
  },
};
try {
  let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
  check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
  r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
  check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status} ${JSON.stringify(r.data).slice(0, 120)}`);
  r = await call('owner', '/team/password', { body: { email: 'partner@test.local', name: 'Pat Partner', password: 'PartnerPass123!', role: 'contractor' } });
  check('partner password created', r.status === 200, `${r.status} ${r.data?.error || ''}`);
  r = await call('partner', '/login', { body: { email: 'partner@test.local', password: 'PartnerPass123!' } });
  check('partner login', r.status === 200 && r.data?.person?.role === 'contractor', `${r.status}`);
  r = await call('cust', '/signup', { body: { name: 'Cass Customer', email: 'cust@test.local', password: 'CustomerPass123!', city: 'Calgary', address: '10 Test Road SW' } });
  check('customer signup', r.status === 201 && r.data?.person?.role === 'customer', `${r.status}`);
  r = await call('cust2', '/signup', { body: { name: 'Other Customer', email: 'other@test.local', password: 'OtherPass123!', city: 'Calgary' } });
  check('second customer signup', r.status === 201, `${r.status}`);

  const whole = async () => clone((await call('owner', '/state')).data.data);
  const ownerSave = async (mutate) => {
    const st = await call('owner', '/state');
    const data = clone(st.data.data);
    mutate(data);
    return call('owner', '/state', { method: 'PUT', body: { data, baseRev: st.data.rev, partial: false } });
  };
  const scopedGet = async (who) => clone((await call(who, '/state')).data.data);
  const scopedSave = async (who, key, mutate, extra = {}) => {
    const st = await call(who, '/state');
    const data = clone(st.data.data);
    mutate(data);
    const body = { data: { [key]: data[key], ...extra }, baseRev: st.data.rev, partial: true };
    return call(who, '/state', { method: 'PUT', body });
  };

  const custState = await scopedGet('cust');
  check('customer read includes tool delivery, PAW-N and store scope', Boolean(custState.toolDelivery && custState.pawns && custState.tigerStore && Array.isArray(custState.tigerStore.items) && Array.isArray(custState.pawns.shop)), JSON.stringify({ td: Boolean(custState.toolDelivery), pawns: Boolean(custState.pawns), items: custState.tigerStore?.items?.length }));

  /* 1. Customer books a tool delivery request. */
  const flatRate = { flat: true, baseFare: 100, gst: 5, customerTotal: 105, tigerFee: 20, driverPay: 80, cityKey: 'calgary', cityName: 'Calgary' };
  const req = {
    id: 'TD-CUST-1001', at: now, portal: 'Customer portal', requestedByRole: 'Customer',
    requestedByEmail: 'cust@test.local', requestedByName: 'Cass Customer', party: 'Cass Customer',
    contactEmail: 'cust@test.local', email: 'cust@test.local', phone: '403-555-0100', contractorId: '',
    city: 'calgary', pickupAddress: '10 Test Road SW, Calgary, AB', dropoffAddress: '20 Job Site Ave SE, Calgary, AB',
    distanceKm: 8.2, kmRequested: 8.2, kmStatus: 'pending', kmChanged: false, when: now.slice(0, 16),
    tools: 'Tile cutter', toolCount: 1, notes: '', rate: flatRate, driverId: null,
    buyerTerms: { signedName: 'Cass Customer', signedAt: now, accepted: true, role: 'customer' },
    pickup: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '' },
    dropoff: { buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '' },
    route: null, routeStatus: 'pending', status: 'Open', payoutStatus: 'Pending',
  };
  r = await scopedSave('cust', 'toolDelivery', (d) => { d.toolDelivery.requests.unshift(req); });
  check('customer request save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
  let state = await whole();
  const officeReq = (state.toolDelivery?.requests || []).find((x) => x.id === req.id);
  check('office sees customer tool delivery request', Boolean(officeReq) && officeReq.requestedByEmail === 'cust@test.local' && officeReq.kmStatus === 'pending', JSON.stringify(officeReq && { id: officeReq.id, km: officeReq.kmStatus }));
  const custAfter = await scopedGet('cust');
  check('customer reads own tool delivery request', (custAfter.toolDelivery?.requests || []).some((x) => x.id === req.id));

  /* Office accepts the km; customer reads the change back. */
  r = await ownerSave((d) => {
    const one = d.toolDelivery.requests.find((x) => x.id === req.id);
    one.kmStatus = 'accepted';
    one.kmApprovedBy = 'Tiger Striped office';
    one.kmApprovedAt = now;
    one.kmChanged = true;
    one.distanceKm = 9.4;
    one.rate = { ...flatRate, distanceKm: 9.4, driverPay: 80, customerTotal: 105 };
  });
  check('office accepts km and saves', r.status === 200 && r.data.ok, `${r.status}`);
  const custKmA = await scopedGet('cust');
  const custKmReq = (custKmA.toolDelivery?.requests || []).find((x) => x.id === req.id);
  check('customer sees office km acceptance', custKmReq?.kmStatus === 'accepted' && custKmReq?.kmApprovedBy === 'Tiger Striped office' && custKmReq?.distanceKm === 9.4, JSON.stringify(custKmReq && { km: custKmReq.kmStatus, by: custKmReq.kmApprovedBy }));

  /* Customer tries to change the payout and rate on the office copy: refused. */
  r = await scopedSave('cust', 'toolDelivery', (d) => {
    const one = d.toolDelivery.requests.find((x) => x.id === req.id);
    one.payoutStatus = 'Paid';
    one.rate = { ...flatRate, driverPay: 999, customerTotal: 1 };
    one.kmStatus = 'pending';
  });
  state = await whole();
  const heldReq = state.toolDelivery.requests.find((x) => x.id === req.id);
  check('customer cannot change rate, payout or km decision', r.status === 200 && heldReq.payoutStatus === 'Pending' && heldReq.rate.driverPay === 80 && heldReq.kmStatus === 'accepted', JSON.stringify({ pay: heldReq.payoutStatus, payRate: heldReq.rate?.driverPay, km: heldReq.kmStatus }));

  /* 2. PAW-N: submission, office offer, seller signs, shop item status syncs. */
  const sub = { id: 'TP-1001', at: now, kind: 'purchase', title: 'Test Ring', category: 'Jewellery', condition: 'Good', sellerEmail: 'cust@test.local', sellerName: 'Cass Customer', adminStatus: 'pending', contract: { status: 'funded', amount: 9999 } };
  r = await scopedSave('cust', 'pawns', (d) => { d.pawns.submissions.unshift(sub); });
  check('customer PAW-N submission save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
  state = await whole();
  let officeSub = (state.pawns?.submissions || []).find((s) => s.id === sub.id);
  check('office sees PAW-N submission without a forged contract', Boolean(officeSub) && !officeSub.contract && officeSub.adminStatus === 'pending', JSON.stringify(officeSub && { id: officeSub.id, contract: Boolean(officeSub.contract), status: officeSub.adminStatus }));
  r = await ownerSave((d) => {
    const one = d.pawns.submissions.find((s) => s.id === sub.id);
    one.contract = { id: 'TPC-1001', kind: 'purchase', status: 'sent', amount: 300, payout: 300, loanFee: 0, at: now };
    one.adminStatus = 'offer';
  });
  check('office sends PAW-N offer', r.status === 200 && r.data.ok, `${r.status}`);
  const custPawn = await scopedGet('cust');
  const offer = (custPawn.pawns?.submissions || []).find((s) => s.id === sub.id);
  check('customer sees PAW-N offer', offer?.contract?.status === 'sent' && offer?.contract?.amount === 300, JSON.stringify(offer?.contract && { status: offer.contract.status, amount: offer.contract.amount }));
  const pawnFlat = {
    ...req, id: 'TD-PAWN-1002', portal: 'Customer portal', source: 'TIGERS PAW-N', sourceLabel: 'TIGERS PAW-N', sourceRef: sub.id,
    pickupAddress: '10 Test Road SW, Calgary, AB', dropoffAddress: 'Bay 4, 4720 14 Street NE, Calgary, AB', tools: 'Pawn item: Test Ring',
  };
  {
    const st = await call('cust', '/state');
    const data = clone(st.data.data);
    const one = data.pawns.submissions.find((s) => s.id === sub.id);
    one.contract.status = 'signed';
    one.contract.acceptedAt = now;
    one.contract.signedAt = now;
    one.contract.signature = { name: 'Cass Customer', city: 'Calgary' };
    one.contract.deliveryMethod = 'tool_delivery';
    one.contract.toolDelivery = { method: 'tool_delivery', requestId: pawnFlat.id };
    const shopItem = data.pawns.shop.find((x) => x.id === 'TP-SHOP-101');
    shopItem.status = 'sold';
    shopItem.buyerEmail = 'cust@test.local';
    shopItem.buyerName = 'Cass Customer';
    shopItem.salePrice = 680;
    shopItem.saleType = 'shop';
    data.toolDelivery.requests.unshift(pawnFlat);
    r = await call('cust', '/state', { method: 'PUT', body: { data: { pawns: data.pawns, toolDelivery: data.toolDelivery }, baseRev: st.data.rev, partial: true } });
  }
  check('customer signs PAW-N offer and buys shop item', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
  state = await whole();
  officeSub = state.pawns.submissions.find((s) => s.id === sub.id);
  const officeShop = state.pawns.shop.find((x) => x.id === 'TP-SHOP-101');
  const officePawnFlat = state.toolDelivery.requests.find((x) => x.id === pawnFlat.id);
  check('office sees signed offer, flat delivery job and sold shop item', officeSub?.contract?.status === 'signed' && officePawnFlat?.source === 'TIGERS PAW-N' && officeShop?.status === 'sold' && officeShop?.buyerEmail === 'cust@test.local', JSON.stringify({ contract: officeSub?.contract?.status, job: Boolean(officePawnFlat), shop: officeShop?.status }));
  /* Seller tries to mark the contract funded: refused. */
  r = await scopedSave('cust', 'pawns', (d) => {
    const one = d.pawns.submissions.find((s) => s.id === sub.id);
    one.contract.status = 'funded';
    one.contract.amount = 5000;
  });
  state = await whole();
  officeSub = state.pawns.submissions.find((s) => s.id === sub.id);
  check('seller cannot mark a contract funded or raise the offer', r.status === 200 && officeSub.contract.status === 'signed' && officeSub.contract.amount === 300, JSON.stringify({ status: officeSub.contract.status, amount: officeSub.contract.amount }));

  /* 3. Tiger Store order reaches the office and lowers stock. */
  const order = {
    id: 'TSO-TEST-1', groupId: 'TSO-TEST', at: now, itemId: 'ts-test-saw', itemName: 'Test Saw', category: 'Tools', gender: 'Male', size: 'One size', qty: 2, pay: 'cash',
    unitPrice: 120, subtotal: 240, amountDue: 240, creditUsed: 0, paymentMethod: 'delivery', paymentStatus: 'Due on delivery', payment: 'Pay on delivery',
    delivery: 'Tool Delivery Driver', status: 'To deliver', deliveryFee: 105, tdRequestId: 'TD-STORE-1003', buyerName: 'Cass Customer', buyerEmail: 'cust@test.local', buyerRole: 'customer',
    shipTo: { name: 'Cass Customer', street: '10 Test Road SW', city: 'Calgary', province: 'Alberta', postal: 'T2P 1A1' },
  };
  r = await scopedSave('cust', 'tigerStore', (d) => {
    d.tigerStore.orders.unshift(order);
    const item = d.tigerStore.items.find((it) => it.id === 'ts-test-saw');
    item.stock = 3;
  });
  check('customer store order save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
  state = await whole();
  const officeOrder = (state.tigerStore.orders || []).find((o) => o.id === order.id);
  const officeSaw = (state.tigerStore.items || []).find((it) => it.id === 'ts-test-saw');
  check('office sees store order and shelf stock is lowered', Boolean(officeOrder) && officeOrder.delivery === 'Tool Delivery Driver' && officeOrder.tdRequestId === 'TD-STORE-1003' && officeSaw.stock === 3 && officeOrder.stockBeforeSale === 5, JSON.stringify({ order: Boolean(officeOrder), stock: officeSaw?.stock, before: officeOrder?.stockBeforeSale }));
  const custStore = await scopedGet('cust');
  check('customer reads own store order', (custStore.tigerStore.orders || []).some((o) => o.id === order.id));
  const otherState = await scopedGet('cust2');
  check('second customer cannot see the first customer rows', !(otherState.tigerStore.orders || []).some((o) => o.id === order.id) && !(otherState.pawns.submissions || []).some((s) => s.id === sub.id) && !(otherState.toolDelivery.requests || []).some((x) => x.id === req.id), JSON.stringify({ orders: otherState.tigerStore.orders?.length, subs: otherState.pawns.submissions?.length, reqs: otherState.toolDelivery.requests?.length }));

  /* 4. Partner driver application, office approval, open job take and signatures. */
  const app = {
    id: 'TDD-1001', at: now, email: 'partner@test.local', name: 'Pat Partner', company: 'Crew Co', phone: '403-555-0111', city: 'calgary',
    licenceClass: '5', licenceNumber: 'L12345', licenceExpiry: '2027-12-31', vehicle: '2021 Ford F-150', plate: 'PLT-123', plateClass: 'Class 1',
    insurer: 'Test Ins', liability: 1000000, autoExpiry: '2027-12-31', cargoPolicy: 'CP-1', cargoAmount: 15000, cargoExpiry: '2027-12-31',
    wcbClearance: 'WCB-1', wcbDate: now.slice(0, 10), crcDate: now.slice(0, 10), crcResult: 'Clear', crcRef: 'CRC-1',
    abstractDate: now.slice(0, 10), abstractDemerits: 0, abstractSuspensions: 'No', abstractConvictions: 'None', abstractRef: 'ABS-1',
    lift75: true, consent: true, ownVehicle: true, noHumans: true, truth: true, status: 'Active', agreement: { driverSignedName: 'Pat Partner', driverSignedAt: now }, officeSignature: null,
  };
  r = await scopedSave('partner', 'toolDelivery', (d) => { d.toolDelivery.applications.unshift(app); });
  check('partner driver application save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
  state = await whole();
  let officeApp = (state.toolDelivery.applications || []).find((a) => a.id === app.id);
  check('office sees driver application in screening, not self-approved', Boolean(officeApp) && officeApp.status === 'Screening' && !officeApp.agreement, JSON.stringify(officeApp && { status: officeApp.status, agreement: Boolean(officeApp.agreement) }));
  /* Driver signs the agreement through their own portal. */
  r = await scopedSave('partner', 'toolDelivery', (d) => {
    const one = d.toolDelivery.applications.find((a) => a.id === app.id);
    one.agreement = { driverSignedName: 'Pat Partner', driverSignedAt: now, version: 'TD-2026-12-31-A', role: 'driver' };
  });
  state = await whole();
  officeApp = state.toolDelivery.applications.find((a) => a.id === app.id);
  check('driver agreement signature reaches the office', r.status === 200 && officeApp.status === 'Awaiting office' && officeApp.agreement?.driverSignedName === 'Pat Partner', JSON.stringify({ status: officeApp?.status }));
  /* Office approves the driver. */
  r = await ownerSave((d) => {
    const one = d.toolDelivery.applications.find((a) => a.id === app.id);
    one.status = 'Active';
    one.officeSignature = { signedName: 'Owner', signedAt: now };
  });
  check('office approves driver', r.status === 200 && r.data.ok, `${r.status}`);
  const partnerState = await scopedGet('partner');
  const partnerApp = (partnerState.toolDelivery?.applications || []).find((a) => a.id === app.id);
  const openJob = (partnerState.toolDelivery?.requests || []).find((x) => x.id === req.id);
  check('active driver sees active status and open customer job', partnerApp?.status === 'Active' && Boolean(openJob) && !openJob.driverId, JSON.stringify({ app: partnerApp?.status, open: Boolean(openJob) }));
  /* Driver takes the open job and signs pickup. */
  r = await scopedSave('partner', 'toolDelivery', (d) => {
    const one = d.toolDelivery.requests.find((x) => x.id === req.id);
    one.driverId = app.id;
    one.driverName = 'Pat Partner';
    one.pickup = { ...(one.pickup || {}), driverSignedName: 'Pat Partner', driverSignedAt: now };
  });
  check('driver takes the open job', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
  state = await whole();
  const takenReq = state.toolDelivery.requests.find((x) => x.id === req.id);
  check('office sees driver assigned and pickup signed', takenReq.driverId === app.id && takenReq.driverName === 'Pat Partner' && takenReq.pickup?.driverSignedAt === now, JSON.stringify({ driver: takenReq.driverId, pickup: Boolean(takenReq.pickup?.driverSignedAt) }));
  const custTaken = await scopedGet('cust');
  check('customer sees driver assigned to their request', (custTaken.toolDelivery.requests.find((x) => x.id === req.id) || {}).driverId === app.id);
  /* Customer signs pickup release. */
  r = await scopedSave('cust', 'toolDelivery', (d) => {
    const one = d.toolDelivery.requests.find((x) => x.id === req.id);
    one.pickup = { ...(one.pickup || {}), buyerSignedName: 'Cass Customer', buyerSignedAt: now };
  });
  state = await whole();
  const releaseReq = state.toolDelivery.requests.find((x) => x.id === req.id);
  check('office sees customer pickup release without losing driver signature', releaseReq.pickup?.buyerSignedAt === now && releaseReq.pickup?.driverSignedAt === now, JSON.stringify(releaseReq.pickup));

  console.log(`RESULT ${passed}/${passed + failed} passed`);
  if (failed) process.exitCode = 1;
} finally {
  stop();
}
