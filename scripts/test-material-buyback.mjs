// Engine test for Material Buy Back: catalogue, terms, work-order limits,
// drop-off confirmation, Stripe payout, stock ledger, filings, partner books
// and Tiger Striped office accounting.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import http from 'node:http';
import fs from 'node:fs';

const PORT = 3199;
const STRIPE_PORT = 3299;
const DIR = `/tmp/material-buyback-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });

/* A tiny fake Stripe API so the transfer call is real HTTP. */
let stripeFail = false;
let stripeCalls = [];
let stripeSeq = 0;
const stripeSrv = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${STRIPE_PORT}`);
  if (url.pathname === '/__set') {
    stripeFail = url.searchParams.get('fail') === '1';
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, fail: stripeFail }));
    return;
  }
  if (req.method === 'POST' && url.pathname === '/v1/transfers') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const form = Object.fromEntries(new URLSearchParams(body));
      stripeCalls.push({ auth: req.headers.authorization || '', idem: req.headers['idempotency-key'] || '', form });
      if (stripeFail) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Simulated Stripe outage' } }));
        return;
      }
      stripeSeq += 1;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: `tr_test_${String(stripeSeq).padStart(4, '0')}`, amount: Number(form.amount), currency: form.currency, destination: form.destination }));
    });
    return;
  }
  res.writeHead(404, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error: { message: 'Not found' } }));
});
await new Promise((resolve) => stripeSrv.listen(STRIPE_PORT, '127.0.0.1', resolve));

const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: `${DIR}/store.json`,
    TSF_OWNER_EMAIL: 'owner@test.local',
    TSF_OWNER_PASSWORD: 'TestOwnerPass123!',
    RESEND_API_KEY: '',
    STRIPE_SECRET_KEY: 'sk_test_buyback',
    STRIPE_API_BASE: `http://127.0.0.1:${STRIPE_PORT}`,
  },
  stdio: 'ignore',
});
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { stripeSrv.close(); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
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
const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };

const month = new Date().toISOString().slice(0, 7);
const today = new Date().toISOString().slice(0, 10);
const partner = (id, company, extra = {}) => ({
  id, name: company, company, email: `${id.toLowerCase()}@partner.test`, city: 'Calgary', crew: 3,
  rating: 4.8, reviews: 0, jobsDone: 0, bundlesDay: 0, bundlesWeek: 0, bundlesMonth: 0, revenueMonth: 0,
  onTime: 100, safety: 'A', bidFeesPaid: 0, walletBalance: 0, walletTxns: [], joined: today,
  subscription: 'active', seatPaidMonth: month, ...extra,
});
const matQty = { shingle: 30, starter: 2, ridgeCap: 2, underlayment: 6, iceWater: 2, drip: 4, sealant: 2 };
const matCost = { shingle: 44.5, starter: 42, ridgeCap: 46, underlayment: 118, iceWater: 125, drip: 18.5, sealant: 14 };
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner',
  security: { requireTwoFactor: false },
  customers: [], staffAccounts: [
    { email: 'crew@partner.test', role: 'contractor', refId: 'C-CREW', name: 'Crew Partner' },
    { email: 'multi@partner.test', role: 'contractor', refId: 'C-MULTI', name: 'Multi Partner' },
  ],
  invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  payroll: { employees: [], runs: [] },
  accounting: { seq: 0, journal: [], expenses: [] },
  store: { funds: 0, owned: [] }, alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [] }, messenger: { threads: [] }, tradesbook: { posts: [] },
  roofing: {
    contractors: [
      partner('C-CREW', 'Crew Roofing', { plan: 'crew', email: 'crew@partner.test', stripeAccountId: 'acct_test_crew' }),
      partner('C-MULTI', 'Multi Roofing', { plan: 'crew', email: 'multi@partner.test', stripeAccountId: 'acct_test_multi' }),
    ],
    salesStaff: [],
    workOrders: [
      { id: 'WO-1', address: '1 Main St', city: 'Calgary', customer: 'A. Homeowner', estimate: 10000, status: 'awarded', product: 'IKO · Dynasty', colour: 'Charcoal Grey', finish: 'charcoal', matQty, matCost, auction: { status: 'closed', winnerId: 'C-CREW', bids: [] } },
      { id: 'WO-2', address: '2 Side St', city: 'Edmonton', customer: 'B. Homeowner', estimate: 9000, status: 'complete', product: 'IKO · Dynasty', colour: 'Charcoal Grey', finish: 'charcoal', matQty, matCost, auction: { status: 'closed', winnerId: 'C-MULTI', bids: [] } },
    ],
    documents: [], dailyProgress: [], safetySignoffs: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [],
    quotes: [], estimates: [], quoteRequests: [], subscriptions: { perSeat: 400, mrr: 800, seatPayments: [] },
    bidFee: 8.5, feeTiers: [], weatherCity: 'Calgary',
  },
};

let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status} ${JSON.stringify(r.data).slice(0, 160)}`);
for (const [email, name, role] of [['crew@partner.test', 'Crew Partner', 'contractor'], ['multi@partner.test', 'Multi Partner', 'contractor']]) {
  r = await call('owner', '/team/password', { body: { email, name, password: 'PartnerPass123!', role } });
  if (r.status !== 200) check(`create ${email}`, false, `${r.status} ${r.data?.error || ''}`);
  r = await call(email, '/login', { body: { email, password: 'PartnerPass123!' } });
  if (r.status !== 200) check(`login ${email}`, false, `${r.status} ${r.data?.error || ''}`);
}
check('partner accounts signed in', Boolean(jars['crew@partner.test'] && jars['multi@partner.test']), `jars=${Object.keys(jars).length}`);

/* Catalogue, colours, locations and terms. */
r = await call('crew@partner.test', '/buyback/catalog');
const cat = r.data || {};
check('partner opens the buy-back catalogue', r.status === 200 && cat.ok === true && cat.ratePct === 50 && cat.gstRate === 0.05, `${r.status}`);
check('catalogue lists all 17 roofing materials', Array.isArray(cat.materials) && cat.materials.length === 17 && cat.materials.some((m) => m.id === 'shingle') && cat.materials.some((m) => m.id === 'iceWater') && cat.materials.some((m) => m.id === 'underlayment'), `materials=${cat.materials?.length}`);
check('catalogue carries brand colours and yards', cat.colours?.IKO?.includes('Charcoal Grey') && cat.colours?.Grace?.includes('Black') && cat.colours?.Titanium?.includes('Black') && cat.colours?.Malarkey?.length >= 6 && Array.isArray(cat.locations) && cat.locations.length >= 2 && cat.locations.some((l) => l.id === 'calgary-yard'), `iko=${(cat.colours?.IKO || []).length} locations=${cat.locations?.length}`);
check('catalogue carries the written terms for partner acceptance', cat.terms?.version === 'MBB-2026-12-24-v1' && (cat.terms?.sections || []).length >= 9 && /50%/.test(JSON.stringify(cat.terms)) && /Stripe/.test(JSON.stringify(cat.terms)) && /drive/.test(JSON.stringify(cat.terms)), `sections=${cat.terms?.sections?.length}`);
r = await call('', '/buyback/catalog');
check('signed-out caller cannot open the buy-back catalogue', r.status === 401, `${r.status}`);

const validPayload = () => ({
  woId: 'WO-1',
  lines: [
    { materialId: 'shingle', brand: 'IKO', colour: 'Charcoal Grey', qty: 3 },
    { materialId: 'iceWater', brand: 'Grace', colour: 'Black', qty: 1 },
    { materialId: 'underlayment', brand: 'Titanium', colour: 'Black', qty: 2 },
  ],
  locationId: 'calgary-yard', signature: 'Crew Partner', termsAccepted: true, selfDrive: true,
});

/* Validation. */
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), termsAccepted: false } });
check('request without accepted terms is refused', r.status === 400 && r.data.code === 'terms_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), signature: '' } });
check('request without a signature is refused', r.status === 400 && r.data.code === 'signature_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), selfDrive: false } });
check('request without self-drive confirmation is refused', r.status === 400 && r.data.code === 'self_drive_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), locationId: 'nowhere' } });
check('request without a real yard is refused', r.status === 400 && r.data.code === 'location_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [] } });
check('request with no materials is refused', r.status === 400 && r.data.code === 'lines_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [{ materialId: 'gold', brand: 'IKO', colour: 'Charcoal Grey', qty: 1 }] } });
check('unknown material is refused', r.status === 400 && r.data.code === 'invalid_material', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [{ materialId: 'shingle', brand: 'IKO', colour: 'Purple', qty: 1 }] } });
check('colour not offered for the brand is refused', r.status === 400 && r.data.code === 'invalid_colour', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [{ materialId: 'shingle', brand: 'IKO', colour: 'Charcoal Grey', qty: 31 }] } });
check('quantity above the work-order quantity is refused', r.status === 400 && r.data.code === 'qty_over_order', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [{ materialId: 'shingle', brand: 'IKO', colour: 'Charcoal Grey', qty: 0 }] } });
check('zero quantity is refused', r.status === 400 && r.data.code === 'invalid_qty', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), woId: 'WO-2' } });
check('partner cannot sell back from another partner work order', r.status === 403 && r.data.code === 'wo_not_yours', `${r.status} ${r.data?.code || ''}`);
r = await call('multi@partner.test', '/buyback/requests', { body: { ...validPayload(), woId: 'WO-1' } });
check('another partner cannot use WO-1', r.status === 403 && r.data.code === 'wo_not_yours', `${r.status} ${r.data?.code || ''}`);
r = await call('owner', '/buyback/requests', { body: validPayload() });
check('office account cannot create a partner buy-back', r.status === 403, `${r.status}`);

/* First request: 3 shingles, 1 ice and water, 2 underlayment. */
r = await call('crew@partner.test', '/buyback/requests', { body: validPayload() });
const req1 = r.data?.request || {};
check('partner sends a valid buy-back request', r.status === 201 && req1.id === 'MBB-0001' && req1.status === 'submitted' && req1.woId === 'WO-1' && req1.lines?.length === 3 && req1.selfDrive === true && req1.locationId === 'calgary-yard' && req1.terms?.version === 'MBB-2026-12-24-v1' && req1.terms?.signature === 'Crew Partner', JSON.stringify(req1).slice(0, 300));
check('buy-back price is 50% of new cost plus 5% GST', req1.totalNewCost === 494.5 && req1.buybackValue === 247.25 && req1.gst === 12.36 && req1.totalPayout === 259.61 && req1.lines[0].newCost === 44.5 && req1.lines[0].buyback === 66.75 && req1.lines[1].buyback === 62.5 && req1.lines[2].buyback === 118, JSON.stringify({ new: req1.totalNewCost, bb: req1.buybackValue, gst: req1.gst, total: req1.totalPayout, lines: req1.lines }));
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [{ materialId: 'underlayment', brand: 'Titanium', colour: 'Black', qty: 5 }] } });
check('a second request cannot claim more than remains on the work order', r.status === 400 && r.data.code === 'qty_over_order' && /only 4/.test(r.data.error || ''), `${r.status} ${r.data?.error || ''}`);
r = await call('crew@partner.test', '/buyback/requests');
check('partner sees their own request list', r.status === 200 && r.data.office === false && r.data.requests?.length === 1 && r.data.requests[0].id === 'MBB-0001' && r.data.filings?.length === 0 && r.data.stock?.rows?.length === 0, `${r.status} requests=${r.data?.requests?.length}`);
r = await call('multi@partner.test', '/buyback/requests');
check('another partner sees none of those requests', r.status === 200 && r.data.requests?.length === 0, `requests=${r.data?.requests?.length}`);
r = await call('crew@partner.test', '/buyback/requests/MBB-0001/dropoff', { body: {} });
check('partner cannot confirm their own drop-off', r.status === 403, `${r.status}`);
r = await call('owner', '/buyback/requests');
check('office sees the open request before drop-off with empty stock', r.status === 200 && r.data.office === true && r.data.requests?.length === 1 && r.data.stock?.rows?.length === 0 && r.data.movements?.length === 0 && r.data.filings?.length === 0 && r.data.summary?.requests === 1 && r.data.summary?.pendingCount === 0 && r.data.summary?.stockValueBuyback === 0, JSON.stringify(r.data?.summary));

/* Office confirms drop-off: stock, filing, accounting, partner book, Stripe. */
r = await call('owner', '/buyback/requests/MBB-0001/dropoff', { body: {} });
const drop1 = r.data || {};
const dReq = drop1.request || {};
check('office confirms drop-off and Stripe pays the partner', r.status === 200 && dReq.status === 'paid' && dReq.payout?.status === 'paid' && dReq.payout?.transferId === 'tr_test_0001' && dReq.payout?.amount === 259.61 && drop1.stripePaid === true && dReq.filingId === 'FIL-MBB-0001' && dReq.stockFiled === true, JSON.stringify(dReq.payout || {}));
check('Stripe transfer used the partner connected account and idempotency key', stripeCalls.length === 1 && stripeCalls[0].auth === 'Bearer sk_test_buyback' && stripeCalls[0].idem === 'buyback-MBB-0001' && stripeCalls[0].form.amount === '25961' && stripeCalls[0].form.currency === 'cad' && stripeCalls[0].form.destination === 'acct_test_crew' && stripeCalls[0].form.transfer_group === 'buyback_MBB-0001', JSON.stringify(stripeCalls[0] || {}));
const stock1 = drop1.stock || {};
check('accepted material is added to the Tiger stock ledger by brand and colour', stock1.lines === 3 && stock1.rows?.length === 3 && stock1.rows.some((s) => s.materialId === 'shingle' && s.brand === 'IKO' && s.colour === 'Charcoal Grey' && s.unit === 'bundle' && s.qtyOnHand === 3 && s.newCost === 44.5 && s.buybackUnitCost === 22.25 && s.valueNew === 133.5 && s.valueBuyback === 66.75) && stock1.rows.some((s) => s.materialId === 'iceWater' && s.brand === 'Grace' && s.colour === 'Black' && s.qtyOnHand === 1 && s.newCost === 125 && s.buybackUnitCost === 62.5) && stock1.rows.some((s) => s.materialId === 'underlayment' && s.brand === 'Titanium' && s.colour === 'Black' && s.unit === 'roll (10 squares)' && s.qtyOnHand === 2 && s.newCost === 118 && s.buybackUnitCost === 59) && stock1.valueBuyback === 247.25 && stock1.valueNew === 494.5, JSON.stringify(stock1));
const offEntry1 = drop1.officeEntry || {};
check('Tiger Striped books post the buy-back to stock, GST input credit and cash', offEntry1.source === 'buyback' && offEntry1.ref === 'MBB-0001' && offEntry1.lines?.some((l) => l.code === '1300' && l.dr === 247.25 && l.cr === 0) && offEntry1.lines?.some((l) => l.code === '1200' && l.dr === 12.36 && l.cr === 0) && offEntry1.lines?.some((l) => l.code === '1000' && l.dr === 0 && l.cr === 259.61) && offEntry1.total === 259.61, JSON.stringify(offEntry1));
const ptEntry1 = drop1.partnerEntry || {};
check('partner book posts the buy-back sale with cash, revenue and GST collected', ptEntry1.source === 'buyback' && ptEntry1.ref === 'MBB-0001' && ptEntry1.lines?.length === 3 && ptEntry1.lines.some((l) => l.code === '1000' && l.debit === 259.61 && l.credit === 0) && ptEntry1.lines.some((l) => l.code === '4000' && l.credit === 247.25 && l.debit === 0) && ptEntry1.lines.some((l) => l.code === '2100' && l.credit === 12.36 && l.debit === 0) && ptEntry1.debit === 259.61 && ptEntry1.credit === 259.61, JSON.stringify(ptEntry1));
check('request records the book and filing references', dReq.accounting?.officeEntryId === offEntry1.id && dReq.accounting?.partnerEntryId === ptEntry1.id && dReq.accounting?.partnerBook === true && dReq.accounting?.officeEntryId !== offEntry1.id + 'x' && dReq.receivedBy === 'owner@test.local' && String(dReq.droppedOffAt || '').length >= 10, JSON.stringify(dReq.accounting || {}));

r = await call('crew@partner.test', '/books/me');
const crewBook = r.data?.book || {};
check('partner book totals and statements include the buy-back', r.status === 200 && crewBook.journalCount === 1 && crewBook.totals?.cash === 259.61 && crewBook.totals?.revenue === 247.25 && crewBook.totals?.gstCollected === 12.36 && crewBook.totals?.gstNet === 12.36 && crewBook.totals?.balanced === true && crewBook.profitAndLoss?.totalIncome === 247.25 && crewBook.profitAndLoss?.netIncome === 247.25 && crewBook.balanceSheet?.balanced === true && crewBook.balanceSheet?.totalAssets === 259.61 && crewBook.trialBalance?.balanced === true, JSON.stringify({ totals: crewBook.totals, pnl: crewBook.profitAndLoss }));
r = await call('crew@partner.test', '/books/entries');
check('partner book journal shows the buy-back entry with its memo', r.status === 200 && r.data.total === 1 && r.data.entries[0].source === 'buyback' && r.data.entries[0].ref === 'MBB-0001' && /MBB-0001/.test(r.data.entries[0].memo) && /WO-1/.test(r.data.entries[0].memo) && /Charcoal Grey/.test(r.data.entries[0].memo), JSON.stringify(r.data.entries?.[0]?.memo || ''));
r = await call('owner', '/state');
const officeJournal = r.data?.data?.accounting?.journal || [];
check('Tiger Striped office workspace holds the buy-back journal entry', r.status === 200 && officeJournal.some((e) => e.key === 'buyback:MBB-0001:intake' && e.lines?.some((l) => l.code === '1300' && l.dr === 247.25) && e.lines?.some((l) => l.code === '1000' && l.cr === 259.61)), `journal=${officeJournal.length}`);

/* Drop-off is idempotent: a second call does not pay or post twice. */
r = await call('owner', '/buyback/requests/MBB-0001/dropoff', { body: {} });
check('confirming the same drop-off again does not post twice', r.status === 200 && r.data.already === true && stripeCalls.length === 1 && r.data.request?.status === 'paid', `already=${r.data?.already} stripeCalls=${stripeCalls.length}`);
r = await call('crew@partner.test', '/books/me');
check('partner book stays at one entry after the duplicate drop-off', r.status === 200 && r.data.book.journalCount === 1 && r.data.book.totals.cash === 259.61, `count=${r.data?.book?.journalCount}`);

/* Pending payout path: Stripe outage, then retry. */
await fetch(`http://127.0.0.1:${STRIPE_PORT}/__set?fail=1`);
r = await call('multi@partner.test', '/buyback/requests', { body: {
  woId: 'WO-2',
  lines: [{ materialId: 'underlayment', brand: 'Titanium', colour: 'Black', qty: 1 }],
  locationId: 'edmonton-yard', signature: 'Multi Partner', termsAccepted: true, selfDrive: true,
} });
const req2 = r.data?.request || {};
check('second partner sends a valid request for their own work order', r.status === 201 && req2.id === 'MBB-0002' && req2.woId === 'WO-2' && req2.buybackValue === 59 && req2.gst === 2.95 && req2.totalPayout === 61.95 && req2.locationId === 'edmonton-yard', JSON.stringify({ id: req2.id, bb: req2.buybackValue, gst: req2.gst, total: req2.totalPayout }));
r = await call('owner', '/buyback/requests/MBB-0002/dropoff', { body: {} });
const dReq2 = r.data?.request || {};
check('a Stripe outage still confirms drop-off and records stock', r.status === 200 && dReq2.status === 'dropped_off' && dReq2.payout?.status === 'pending' && dReq2.payout?.error === 'Simulated Stripe outage' && r.data.stripePaid === false && dReq2.stockFiled === true && dReq2.filingId === 'FIL-MBB-0002', `${r.status} ${JSON.stringify(dReq2.payout || {})}`);
const offEntry2 = r.data?.officeEntry || {};
check('pending payout credits accounts payable in Tiger books', offEntry2.lines?.some((l) => l.code === '1300' && l.dr === 59) && offEntry2.lines?.some((l) => l.code === '1200' && l.dr === 2.95) && offEntry2.lines?.some((l) => l.code === '2000' && l.cr === 61.95) && !offEntry2.lines?.some((l) => l.code === '1000'), JSON.stringify(offEntry2));
const ptEntry2 = r.data?.partnerEntry || {};
check('pending payout posts a receivable in the partner book', ptEntry2.lines?.some((l) => l.code === '1100' && l.debit === 61.95) && ptEntry2.lines?.some((l) => l.code === '4000' && l.credit === 59) && ptEntry2.lines?.some((l) => l.code === '2100' && l.credit === 2.95), JSON.stringify(ptEntry2));
r = await call('multi@partner.test', '/books/me');
check('partner book shows receivable, revenue and GST while payout is pending', r.status === 200 && r.data.book.totals?.receivables === 61.95 && r.data.book.totals?.cash === 0 && r.data.book.totals?.revenue === 59 && r.data.book.totals?.gstCollected === 2.95 && r.data.book.totals?.balanced === true, JSON.stringify(r.data.book.totals));
r = await call('owner', '/buyback/requests');
check('office stock ledger now holds both partners material', r.status === 200 && r.data.stock?.rows?.length === 3 && r.data.stock.rows.some((s) => s.materialId === 'underlayment' && s.brand === 'Titanium' && s.colour === 'Black' && s.qtyOnHand === 3 && s.valueBuyback === 177) && r.data.movements?.length === 4 && r.data.filings?.length === 2 && r.data.summary?.pendingCount === 1 && r.data.summary?.pendingTotal === 61.95 && r.data.summary?.paidCount === 1 && r.data.summary?.paidTotal === 259.61, JSON.stringify({ rows: r.data.stock?.rows, summary: r.data.summary }));
await fetch(`http://127.0.0.1:${STRIPE_PORT}/__set?fail=0`);
r = await call('owner', '/buyback/requests/MBB-0002/payout', { body: {} });
const paid2 = r.data?.request || {};
check('retry sends the pending Stripe payout and settles the request', r.status === 200 && paid2.status === 'paid' && paid2.payout?.status === 'paid' && paid2.payout?.transferId === 'tr_test_0002' && paid2.payout?.attempts === 2, `${r.status} ${JSON.stringify(paid2.payout || {})}`);
check('settlement moves payable to cash in Tiger books', r.data?.officeEntry?.lines?.some((l) => l.code === '2000' && l.dr === 61.95) && r.data.officeEntry?.lines?.some((l) => l.code === '1000' && l.cr === 61.95) && r.data.officeEntry?.key === 'buyback:MBB-0002:settle', JSON.stringify(r.data?.officeEntry || {}));
r = await call('multi@partner.test', '/books/me');
check('partner book settlement moves receivable to cash', r.status === 200 && r.data.book.journalCount === 2 && r.data.book.totals?.cash === 61.95 && r.data.book.totals?.receivables === 0 && r.data.book.totals?.revenue === 59 && r.data.book.totals?.gstCollected === 2.95 && r.data.book.totals?.balanced === true, JSON.stringify(r.data.book.totals));
r = await call('owner', '/buyback/requests/MBB-0002/payout', { body: {} });
check('paying an already paid request does nothing', r.status === 200 && r.data.already === true && stripeCalls.length === 3, `${r.status} calls=${stripeCalls.length}`);
r = await call('owner', '/state');
const journal2 = r.data?.data?.accounting?.journal || [];
const bookKeys = journal2.filter((e) => String(e.key || '').startsWith('buyback:')).map((e) => e.key).sort();
check('office journal holds one entry per event for both requests', bookKeys.length === 3 && bookKeys.includes('buyback:MBB-0001:intake') && bookKeys.includes('buyback:MBB-0002:intake') && bookKeys.includes('buyback:MBB-0002:settle'), JSON.stringify(bookKeys));

/* Filing register contents. */
r = await call('owner', '/buyback/requests');
const filings = r.data?.filings || [];
check('filing register files each buy-back under its work order path', filings.length === 2 && filings.some((f) => f.id === 'FIL-MBB-0001' && f.path === 'BuyBack/WO-1/MBB-0001' && f.lines?.length === 3 && f.totalPayout === 259.61 && f.status === 'filed') && filings.some((f) => f.id === 'FIL-MBB-0002' && f.path === 'BuyBack/WO-2/MBB-0002' && f.totalPayout === 61.95), JSON.stringify(filings.map((f) => ({ id: f.id, path: f.path }))));
r = await call('crew@partner.test', '/buyback/requests');
check('a partner sees only their own requests and filing', r.status === 200 && r.data.requests?.length === 1 && r.data.requests[0].id === 'MBB-0001' && r.data.filings?.length === 1 && r.data.filings[0].id === 'FIL-MBB-0001' && !JSON.stringify(r.data).includes('MBB-0002'), `requests=${r.data?.requests?.length} filings=${r.data?.filings?.length}`);
r = await call('owner', '/buyback/requests', { method: 'PUT' });
check('unsupported Material Buy Back method is refused', r.status === 405, `${r.status}`);

stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
