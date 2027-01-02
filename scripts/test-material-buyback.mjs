// Engine test for Material Buy Back: photos, quick catalogue, legal load check,
// office accept/decline, partner-paid $105 delivery fee only if accepted,
// 50% + GST payout, stock ledger, filings, books, and partner PDF invoices and
// receipts emailed to the owner with on-site document records.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import http from 'node:http';
import fs from 'node:fs';

const PORT = 3199;
const STRIPE_PORT = 3299;
const DIR = `/tmp/material-buyback-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });

const stripeSessions = new Map();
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
  if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const form = Object.fromEntries(new URLSearchParams(body));
      stripeSeq += 1;
      const id = `cs_test_fee_${stripeSeq}`;
      const session = {
        id,
        url: `https://checkout.stripe.test/${id}`,
        status: 'complete',
        payment_status: 'paid',
        payment_intent: `pi_test_fee_${stripeSeq}`,
        amount_total: Number(form['line_items[0][price_data][unit_amount]']) || 0,
        currency: form['line_items[0][price_data][currency]'] || 'cad',
        created: Math.floor(Date.now() / 1000),
        metadata: {
          kind: form['metadata[kind]'] || '',
          requestId: form['metadata[requestId]'] || '',
          partnerEmail: form['metadata[partnerEmail]'] || '',
        },
      };
      stripeSessions.set(id, session);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(session));
    });
    return;
  }
  if (req.method === 'GET' && url.pathname.startsWith('/v1/checkout/sessions/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop() || '');
    const session = stripeSessions.get(id);
    if (!session) {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'No such session' } }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(session));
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
  },
};

let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status}`);
for (const [email, name] of [['crew@partner.test', 'Crew Partner'], ['multi@partner.test', 'Multi Partner']]) {
  r = await call('owner', '/team/password', { body: { email, name, password: 'PartnerPass123!', role: 'contractor' } });
  if (r.status !== 200) check(`create ${email}`, false, `${r.status} ${r.data?.error || ''}`);
  r = await call(email, '/login', { body: { email, password: 'PartnerPass123!' } });
  if (r.status !== 200) check(`login ${email}`, false, `${r.status} ${r.data?.error || ''}`);
}
check('partner accounts signed in', Boolean(jars['crew@partner.test'] && jars['multi@partner.test']), `jars=${Object.keys(jars).length}`);

r = await call('crew@partner.test', '/buyback/catalog');
const cat = r.data || {};
check('partner opens the buy-back catalogue', r.status === 200 && cat.ok === true && cat.ratePct === 50 && cat.gstRate === 0.05, `${r.status}`);
check('catalogue lists all 17 roofing materials with weights', Array.isArray(cat.materials) && cat.materials.length === 17 && cat.materials.every((m) => Number(m.weightLb) > 0) && cat.materials.some((m) => m.id === 'shingle'), `materials=${cat.materials?.length}`);
check('catalogue carries brand colours and yards', cat.colours?.IKO?.includes('Charcoal Grey') && Array.isArray(cat.locations) && cat.locations.length >= 2, `locations=${cat.locations?.length}`);
check('catalogue carries the updated terms', cat.terms?.version === 'MBB-2026-12-31-v2' && /partner pays/i.test(JSON.stringify(cat.terms)) && /gutterwatermouse@gmail.com/.test(JSON.stringify(cat.terms)) && /50%/.test(JSON.stringify(cat.terms)), `${cat.terms?.version}`);
check('catalogue carries Alberta pickup load rules and sources', /2.6 m/.test(cat.truckLaw?.summary || '') && /1.5 m/.test(cat.truckLaw?.summary || '') && (cat.truckLaw?.sources || []).some((s) => /kings-printer/.test(s.url)) && (cat.truckLaw?.sources || []).some((s) => /laws-lois/.test(s.url)), JSON.stringify(cat.truckLaw || {}).slice(0, 160));
r = await call('', '/buyback/catalog');
check('signed-out caller cannot open the buy-back catalogue', r.status === 401, `${r.status}`);

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const goodLoad = (extra = {}) => ({ fitsBox: true, boxLengthFt: 6.5, loadLengthFt: 4, widthM: 2.0, overhangM: 0, flagAttached: false, capacityLb: 2000, legalWeight: true, secured: true, ...extra });
const validPayload = (extra = {}) => ({
  woId: 'WO-1',
  lines: [
    { materialId: 'shingle', brand: 'IKO', colour: 'Charcoal Grey', qty: 3 },
    { materialId: 'iceWater', brand: 'Grace', colour: 'Black', qty: 1 },
    { materialId: 'underlayment', brand: 'Titanium', colour: 'Black', qty: 2 },
  ],
  photos: [PNG],
  notes: 'Dry and stacked in the garage.',
  load: goodLoad(),
  locationId: 'calgary-yard', signature: 'Crew Partner', termsAccepted: true, deliveryMethod: 'tool_delivery',
  ...extra,
});

r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), termsAccepted: false } });
check('request without accepted terms is refused', r.status === 400 && r.data.code === 'terms_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), signature: '' } });
check('request without a signature is refused', r.status === 400 && r.data.code === 'signature_required', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), photos: [] } });
check('request without condition photos is refused', r.status === 400 && r.data.code === 'photos_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), load: goodLoad({ fitsBox: false }) } });
check('request without box fit confirmation is refused', r.status === 400 && r.data.code === 'box_fit_required', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), load: goodLoad({ loadLengthFt: 10 }) } });
check('material longer than the truck box is refused', r.status === 400 && r.data.code === 'load_longer_than_box', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), load: goodLoad({ widthM: 2.8 }) } });
check('load wider than 2.6 m is refused', r.status === 400 && r.data.code === 'over_width', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), load: goodLoad({ overhangM: 1.8, flagAttached: false }) } });
check('overhang of 1.5 m or more without a flag is refused', r.status === 400 && r.data.code === 'overhang_flag_required', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), load: goodLoad({ capacityLb: 200 }) } });
check('load over the truck payload is refused', r.status === 400 && r.data.code === 'over_payload', `${r.status} ${r.data?.error || ''}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), load: goodLoad({ secured: false }) } });
check('load without securement confirmation is refused', r.status === 400 && r.data.code === 'secured_required', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), locationId: 'nowhere' } });
check('request without a real yard is refused', r.status === 400 && r.data.code === 'location_required', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [] } });
check('request with no materials is refused', r.status === 400 && r.data.code === 'lines_required', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), lines: [{ materialId: 'shingle', brand: 'IKO', colour: 'Purple', qty: 1 }] } });
check('colour not offered for the brand is refused', r.status === 400 && r.data.code === 'invalid_colour', `${r.status}`);
r = await call('crew@partner.test', '/buyback/requests', { body: { ...validPayload(), woId: 'WO-2' } });
check('partner cannot sell back from another partner work order', r.status === 403 && r.data.code === 'wo_not_yours', `${r.status}`);
r = await call('owner', '/buyback/requests', { body: validPayload() });
check('office account cannot create a partner buy-back', r.status === 403, `${r.status}`);

/* First request: tool delivery, accepted with reduced quantities, partner pays $105, drop-off pays 50% + GST. */
r = await call('crew@partner.test', '/buyback/requests', { body: validPayload() });
const req1 = r.data?.request || {};
check('partner sends a valid request with photos, notes, load and tool delivery', r.status === 201 && req1.id === 'MBB-0001' && req1.status === 'submitted' && req1.deliveryMethod === 'tool_delivery' && req1.photos?.length === 1 && req1.notes === 'Dry and stacked in the garage.' && req1.load?.fitsBox === true && req1.load?.estimatedWeightLb === 310 && req1.deliveryFee?.status === 'due_on_acceptance' && req1.deliveryFee?.payer === 'partner' && req1.deliveryFee?.total === 105, JSON.stringify({ id: req1.id, status: req1.status, fee: req1.deliveryFee, photos: req1.photos, load: req1.load }));
check('request totals are 50% of new cost plus GST', req1.totalNewCost === 494.5 && req1.buybackValue === 247.25 && req1.gst === 12.36 && req1.totalPayout === 259.61, JSON.stringify({ new: req1.totalNewCost, buy: req1.buybackValue, gst: req1.gst, total: req1.totalPayout }));
r = await call('owner', '/buyback/requests/MBB-0001/dropoff', { body: {} });
check('drop-off before office review is refused', r.status === 409 && r.data.code === 'review_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests/MBB-0001/payout', { body: {} });
check('partner cannot force a payout before drop-off', r.status === 403, `${r.status}`);

r = await call('owner', '/buyback/requests/MBB-0001/review', { body: { decision: 'accept', accepted: { shingle: 2 }, note: 'One shingle bundle was opened.' } });
const accepted1 = r.data?.request || {};
check('office accepts materials with reduced quantity', r.status === 200 && accepted1.status === 'accepted' && accepted1.lines?.find((l) => l.materialId === 'shingle')?.qty === 2 && accepted1.buybackValue === 225 && accepted1.gst === 11.25 && accepted1.totalPayout === 236.25 && accepted1.review?.decision === 'accepted', JSON.stringify({ status: accepted1.status, lines: accepted1.lines, total: accepted1.totalPayout }));
check('accepting makes the $105 partner fee due, not paid by Tiger Striped', accepted1.deliveryFee?.payer === 'partner' && accepted1.deliveryFee?.status === 'due_on_acceptance' && accepted1.deliveryFee?.total === 105, JSON.stringify(accepted1.deliveryFee));
r = await call('owner', '/buyback/requests/MBB-0001/dropoff', { body: {} });
check('drop-off before the partner pays the $105 fee is refused', r.status === 409 && r.data.code === 'fee_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/buyback/requests/MBB-0001/fee', { body: {} });
check('partner starts the Stripe $105 delivery fee payment', r.status === 200 && r.data.url?.startsWith('https://checkout.stripe.test/') && r.data.amount === 105 && /^cs_test_fee_/.test(r.data.id || ''), JSON.stringify(r.data));
const feeSessionId = r.data.id;
r = await call('crew@partner.test', '/buyback/requests/MBB-0001/fee-verify', { body: { sessionId: feeSessionId } });
const ready1 = r.data?.request || {};
check('partner pays the $105 fee and the request becomes ready', r.status === 200 && ready1.status === 'ready' && ready1.deliveryFee?.status === 'paid' && ready1.deliveryFee?.method === 'stripe' && ready1.deliveryFee?.total === 105 && r.data.officeEntry?.lines?.some((l) => l.code === '1000' && l.dr === 105) && r.data.officeEntry?.lines?.some((l) => l.code === '4000' && l.cr === 20) && r.data.officeEntry?.lines?.some((l) => l.code === '2200' && l.cr === 5) && r.data.officeEntry?.lines?.some((l) => l.code === '2000' && l.cr === 80), JSON.stringify({ status: ready1.status, fee: ready1.deliveryFee, entry: r.data.officeEntry }));

r = await call('owner', '/buyback/requests/MBB-0001/dropoff', { body: {} });
const paid1 = r.data?.request || {};
check('office confirms drop-off and Stripe pays 50% of accepted value plus GST', r.status === 200 && r.data.stripePaid === true && paid1.status === 'paid' && paid1.payout?.status === 'paid' && paid1.payout?.amount === 236.25 && /^tr_test_/.test(paid1.payout?.transferId || ''), JSON.stringify({ status: paid1.status, payout: paid1.payout, stripePaid: r.data?.stripePaid }));
check('stock ledger adds only the accepted quantities', r.data.stock?.lines === 3 && r.data.stock?.rows?.find((s) => s.materialId === 'shingle')?.qtyOnHand === 2 && r.data.stock?.rows?.find((s) => s.materialId === 'iceWater')?.qtyOnHand === 1 && r.data.stock?.rows?.find((s) => s.materialId === 'underlayment')?.qtyOnHand === 2, JSON.stringify(r.data.stock?.rows || []));
r = await call('crew@partner.test', '/books/me');
check('partner book posts the accepted buy-back and payout', r.status === 200 && r.data.book.journalCount === 1 && r.data.book.totals?.cash === 236.25 && r.data.book.totals?.revenue === 225 && r.data.book.totals?.gstCollected === 11.25 && r.data.book.totals?.balanced === true, JSON.stringify({ count: r.data.book.journalCount, ...r.data.book.totals }));

/* Second request: office declines, partner pays $0 and nothing can be dropped off. */
r = await call('multi@partner.test', '/buyback/catalog');
r = await call('multi@partner.test', '/buyback/requests', { body: validPayload({ woId: 'WO-2', locationId: 'edmonton-yard', lines: [{ materialId: 'shingle', brand: 'IKO', colour: 'Charcoal Grey', qty: 2 }] }) });
const req2 = r.data?.request || {};
check('second partner sends a request from Edmonton with a 310 lb safe load check', r.status === 201 && req2.id === 'MBB-0002' && req2.status === 'submitted', `${r.status} ${req2.id || ''}`);
r = await call('owner', '/buyback/requests/MBB-0002/review', { body: { decision: 'decline', note: 'Photos show torn wrap.' } });
const declined2 = r.data?.request || {};
check('office declines the materials and the partner pays $0 fee', r.status === 200 && declined2.status === 'rejected' && declined2.review?.decision === 'declined' && declined2.deliveryFee?.status === 'due_on_acceptance' && declined2.deliveryFee?.payer === 'partner', JSON.stringify({ status: declined2.status, fee: declined2.deliveryFee }));
r = await call('multi@partner.test', '/buyback/requests/MBB-0002/fee', { body: {} });
check('declined request cannot be charged the $105 fee', r.status === 409 && r.data.code === 'declined', `${r.status} ${r.data?.code || ''}`);
r = await call('owner', '/buyback/requests/MBB-0002/dropoff', { body: {} });
check('declined request cannot be dropped off', r.status === 409 && r.data.code === 'declined', `${r.status}`);

/* Partner invoices and receipts as PDF -> emailed to owner and listed on site. */
const pdfBase64 = Buffer.from('%PDF-1.4\n% Material Buy Back partner invoice\n' + 'x'.repeat(160) + '\n%%EOF\n').toString('base64');
const invoicePayload = {
  kind: 'invoice', category: 'buyback', requestId: 'MBB-0001', woId: 'WO-1', number: 'PINV-MBB-0001',
  amount: 225, gst: 11.25, total: 236.25, filename: 'Tiger-Striped-Partner-Invoice-MBB-0001.pdf',
  pdfBase64, note: 'Material Buy Back MBB-0001',
};
r = await call('crew@partner.test', '/buyback/documents', { body: invoicePayload });
const doc1 = r.data?.document || {};
check('partner sends a buyback invoice PDF', r.status === 201 && doc1.id === 'MBB-DOC-0001' && doc1.kind === 'invoice' && doc1.total === 236.25 && doc1.hasPdf === true, `${r.status} ${JSON.stringify(r.data?.document || r.data)}`);
check('invoice PDF is emailed to gutterwatermouse@gmail.com and the owner', r.data?.email?.recipients?.some((x) => x.to === 'gutterwatermouse@gmail.com' && x.ok) && r.data?.email?.recipients?.some((x) => x.to === 'owner@test.local' && x.ok), JSON.stringify(r.data?.email || {}));
r = await call('owner', '/email/outbox');
const mails = r.data?.messages || [];
const ownerMail = mails.find((m) => m.subject?.includes('Partner invoice') && m.to === 'gutterwatermouse@gmail.com');
check('owner email carries the PDF attachment', Boolean(ownerMail) && ownerMail.attachments?.[0]?.filename === invoicePayload.filename && String(ownerMail.attachments?.[0]?.content || '').startsWith('JVBERi0'), JSON.stringify(ownerMail ? { to: ownerMail.to, subject: ownerMail.subject, att: ownerMail.attachments?.[0]?.filename } : {}));
r = await call('owner', '/buyback/requests');
const officeDocs = r.data?.documents || [];
check('office sees partner invoice notification list with PDF metadata', officeDocs.length === 1 && officeDocs[0].id === 'MBB-DOC-0001' && officeDocs[0].hasPdf === true, JSON.stringify(officeDocs));
r = await call('crew@partner.test', '/buyback/requests');
check('partner sees their sent PDF document', r.data?.documents?.length === 1 && r.data.documents[0].id === 'MBB-DOC-0001', JSON.stringify(r.data?.documents || []));
r = await call('crew@partner.test', '/buyback/documents/MBB-DOC-0001/pdf');
check('partner can download their PDF back', r.status === 200 && r.data.pdfBase64 === pdfBase64 && r.data.filename === invoicePayload.filename, `${r.status}`);
r = await call('multi@partner.test', '/buyback/documents/MBB-DOC-0001/pdf');
check('another partner cannot open the PDF', r.status === 403, `${r.status}`);
r = await call('owner', '/buyback/documents/MBB-DOC-0001/pdf');
check('owner can download the PDF on site', r.status === 200 && r.data.pdfBase64 === pdfBase64, `${r.status}`);

r = await call('crew@partner.test', '/buyback/documents', { body: { ...invoicePayload, kind: 'receipt', number: 'PREC-MBB-0001', category: 'buyback' } });
check('partner sends a receipt PDF too', r.status === 201 && r.data.document?.kind === 'receipt' && r.data.document?.id === 'MBB-DOC-0002', `${r.status}`);
r = await call('crew@partner.test', '/buyback/documents', { body: { ...invoicePayload, category: 'delivery_fee', number: 'PREC-FEE-MBB-0001', kind: 'receipt', amount: 100, gst: 5, total: 105 } });
check('partner sends the $105 delivery fee receipt PDF', r.status === 201 && r.data.document?.category === 'delivery_fee' && r.data.document?.total === 105, `${r.status}`);
r = await call('multi@partner.test', '/buyback/documents', { body: { ...invoicePayload, requestId: 'MBB-0001' } });
check('another partner cannot file a document against a request that is not theirs', r.status === 403, `${r.status}`);
r = await call('crew@partner.test', '/buyback/documents', { body: { ...invoicePayload, pdfBase64: 'bm90LWEtcGRm' } });
check('document without a real PDF is refused', r.status === 400 && r.data.code === 'invalid_pdf', `${r.status}`);
r = await call('owner', '/buyback/requests', { method: 'PUT' });
check('unsupported Material Buy Back method is refused', r.status === 405, `${r.status}`);
r = await call('owner', '/buyback/requests');
check('office owner notification list holds all three PDFs', (r.data?.documents || []).length === 3 && r.data.documents.every((d) => d.hasPdf), `${r.data?.documents?.length}`);

stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
