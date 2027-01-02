import { handleApi } from '../shared/api.js';

const clone = (v) => JSON.parse(JSON.stringify(v));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());
const baseWorkspace = () => ({
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner',
  security: { requireTwoFactor: false },
  customers: [
    { id: 'C-1', name: 'Alice', email: 'alice@test.local', phone: '403-111-1111', address: '1 Main St', city: 'Calgary', secretNote: 'private' },
    { id: 'C-2', name: 'Bob', email: 'bob@test.local', phone: '403-222-2222', address: '2 Main St', city: 'Calgary', secretNote: 'private' },
  ],
  staffAccounts: [
    { email: 'worker@test.local', role: 'worker', refId: 'C-04', name: 'W' },
    { email: 'admin2@test.local', role: 'admin', name: 'Admin' },
  ],
  invoices: [{ id: 'INV-1', woId: 'WO-1', amount: 100, total: 105 }],
  escrows: [{ id: 'ESC-1', invoiceId: 'INV-1', amount: 5000 }],
  accounting: { journal: [{ id: 'J1' }], expenses: [] },
  payroll: { employees: [{ name: 'Secret Employee' }], runs: [{ id: 'RUN1' }] },
  store: { funds: 5000, owned: [{ id: 'ST1' }] },
  applications: [{ id: 'APP1', email: 'app@test.local' }],
  contractorApplications: [{ id: 'CAP1' }],
  alerts: [
    { id: 'AL1', title: 'Crew notice', body: 'for crew', roles: ['worker'], read: false },
    { id: 'AL2', title: 'Partner paid', body: 'money', contractorId: 'C-04' },
    { id: 'AL3', title: 'Office invoice notice', body: 'invoice for WO-1', read: false },
    { id: 'AL4', title: 'Other partner', body: 'other', contractorId: 'C-05' },
    { id: 'AL5', title: 'Your lead', body: 'sales own', roles: ['sales'], salesId: 'S-1', read: false },
    { id: 'AL6', title: 'Other sales lead', body: 'not yours', salesId: 'S-2', read: false },
  ],
  audit: [
    { id: 'A1', action: 'Contractor paid', outcome: 'partner secret', at: '2026-01-01' },
    { id: 'A2', action: 'Customer called', outcome: 'visible', at: '2026-01-02' },
  ],
  roofing: {
    contractors: [
      { id: 'C-04', name: 'Partner', company: 'P Co', email: 'partner@test.local', walletBalance: 250, walletTxns: [{ id: 'W1' }], rating: 4.8, crew: 3 },
      { id: 'C-05', name: 'Other', company: 'O Co', email: 'other@test.local', walletBalance: 999, walletTxns: [{ id: 'W2' }], rating: 4.5, crew: 4 },
    ],
    salesStaff: [{ id: 'S-1', name: 'Sales', email: 'sales@test.local', payroll: 999 }],
    workOrders: [
      { id: 'WO-1', address: '1 Main St', city: 'Calgary', customer: 'Alice', customerEmail: 'alice@test.local', estimate: 10000, status: 'awarded', contractorContract: { signedAt: '2026-01-01', contractorId: 'C-04' }, auction: { status: 'closed', winnerId: 'C-04', bids: [{ id: 'B1', contractorId: 'C-04', perBundle: 120, feePaid: 50 }, { id: 'B2', contractorId: 'C-05', perBundle: 115, feePaid: 50 }] }, contractorPaidAt: '2026-01-01', contractorHoldback: 100, contractorPaidAmount: 2000 },
      { id: 'WO-2', address: '2 Main St', city: 'Calgary', customer: 'Bob', customerEmail: 'bob@test.local', estimate: 12000, status: 'open', auction: { status: 'open', bids: [{ id: 'B3', contractorId: 'C-05', perBundle: 130, feePaid: 50 }, { id: 'B4', contractorId: 'C-04', perBundle: 125, feePaid: 50, note: 'mine' }], autoCutOptIn: { 'C-05': true, 'C-04': false } } },
      { id: 'WO-3', address: '3 Main St', city: 'Calgary', customer: 'Secret Customer', status: 'draft', estimate: 9999, auction: { status: 'open', bids: [] } },
    ],
    documents: [
      { id: 'D1', kind: 'payout', woId: 'WO-1', name: 'Contractor payment receipt', typeLabel: 'Contractor payment' },
      { id: 'D2', kind: 'invoice', woId: 'WO-1', name: 'Invoice' },
      { id: 'D3', kind: 'photo', woId: 'WO-1', name: 'Photo' },
      { id: 'D4', kind: 'payout', woId: 'WO-2', name: 'Contractor payment receipt' },
    ],
    dailyProgress: [{ id: 'P1', woId: 'WO-1', pct: 50, contractorId: 'C-04' }, { id: 'P2', woId: 'WO-2', pct: 20, contractorId: 'C-05' }],
    safetySignoffs: [{ id: 'SF1', woId: 'WO-1' }, { id: 'SF2', woId: 'WO-2' }],
    crewLog: [{ id: 'CL1', woId: 'WO-1' }],
    reviews: [{ id: 'REV1', stars: 5, title: 'Great', body: 'ok', contractorId: 'C-04' }],
    payouts: [{ id: 'PAY1', contractorId: 'C-04', amount: 100 }, { id: 'PAY2', contractorId: 'C-05', amount: 200 }],
    emails: [{ id: 'EM1', woId: 'WO-1', to: 'partner@test.local', body: 'partner copy' }, { id: 'EM2', woId: 'WO-1', to: 'alice@test.local', body: 'customer copy' }],
    subscriptions: { perSeat: 100, mrr: 5000, seatPayments: [{ id: 'SEAT1', contractorId: 'C-04' }, { id: 'SEAT2', contractorId: 'C-05' }] },
    quotes: [{ id: 'Q1' }], estimates: [{ id: 'E1' }], receipts: [{ id: 'R1' }], quoteRequests: [{ id: 'QR1', email: 'alice@test.local' }],
    bidFee: 25, feeTiers: [{ id: 't1', fee: 25 }], weatherCity: 'Calgary',
  },
  tigerStore: { items: [{ id: 'I1', name: 'Gloves' }], orders: [{ id: 'O1', buyerEmail: 'partner@test.local' }, { id: 'O2', buyerEmail: 'other@test.local' }], carts: { 'partner@test.local': [{ id: 'I1' }], 'other@test.local': [{ id: 'I1' }] }, ads: [{ id: 'AD1', contractorId: 'C-04', advertiserEmail: 'partner@test.local', metrics: { clicks: 5 } }, { id: 'AD2', contractorId: 'C-05', advertiserEmail: 'other@test.local', metrics: { clicks: 9 } }], adPayments: [{ id: 'AP1', contractorId: 'C-04' }, { id: 'AP2', contractorId: 'C-05' }], giftCards: [] },
  market: { listings: [{ id: 'MK1', title: 'Saw', sellerEmail: 'other@test.local', price: 100, status: 'available' }, { id: 'MK2', title: 'Drill', sellerEmail: 'partner@test.local', price: 80, status: 'available' }] },
  messenger: { seeded: true, threads: [{ id: 'T1', partyType: 'contractor', partyId: 'C-04', partyName: 'Partner', messages: [{ id: 'M1', from: 'admin', body: 'hi' }] }, { id: 'T2', partyType: 'contractor', partyId: 'C-05', messages: [{ id: 'M2', from: 'admin', body: 'other' }] }, { id: 'T3', partyType: 'sales', partyId: 'S-1', messages: [{ id: 'MS1', from: 'party', body: 'hi' }] }, { id: 'T4', partyType: 'sales', partyId: 'S-2', messages: [{ id: 'MS2', from: 'party', body: 'other sales' }] }] },
  tradesbook: { posts: [{ id: 'TS1', author: { name: 'Partner' }, body: 'hello', comments: [], votes: { up: [], down: [] } }] },
  receiptScans: [{ id: 'PR1', personId: 'C-04' }, { id: 'PR2', personId: 'C-05' }],
  salesChats: { 'C-1': { customerEmail: 'alice@test.local', messages: [{ body: 'secret chat' }] } },
  invoices: [{ id: 'INV-1', woId: 'WO-1', amount: 100, total: 105 }],
});

const users = {
  worker: { email: 'worker@test.local', name: 'W', role: 'worker', refId: 'C-04', status: 'hired' },
  partner: { email: 'partner@test.local', name: 'Partner', role: 'contractor', refId: 'C-04', status: 'hired' },
  sales: { email: 'sales@test.local', name: 'Sales', role: 'sales', status: 'hired' },
  owner: { email: 'owner@test.local', name: 'Owner', role: 'admin', status: 'hired', isOwner: true },
};
let db = { rev: 0, workspace: baseWorkspace(), updatedAt: '', updatedBy: '' };
const store = {
  read: async () => db,
  update: async (fn) => { const out = await fn(db); if (out && typeof out === 'object' && out.workspace) db = out; return out; },
};
const auth = { currentPerson: async (cookies) => users[cookies.get('tsf_sid')] || null, upsertUser: async () => null };
const call = async (sid, path, method = 'GET', body = null) => {
  const headers = { ...(sid ? { cookie: `tsf_sid=${sid}` } : {}) };
  if (body) headers['content-type'] = 'application/json';
  const request = new Request('http://test.local/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const res = await handleApi({ request, url: new URL(request.url), store, auth, shares: {}, email: null, realtime: null, appOrigin: 'http://test.local' });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};
const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };

// ---- worker read ----
let r = await call('worker', '/state');
let w = r.data.data || {}; const wWorker = clone(w);
check('worker state scoped and ok', r.status === 200 && r.data.scoped === 'worker', `${r.status} ${r.data.scoped}`);
check('worker has no payroll, audit, invoices, escrows, accounting', !w.payroll?.employees?.length && !w.payroll?.runs?.length && w.audit.length === 0 && w.invoices.length === 0 && w.escrows.length === 0 && !w.accounting?.journal, JSON.stringify({ p: w.payroll, a: w.audit?.length, i: w.invoices?.length }));
check('worker has only own staff account', w.staffAccounts.length === 1 && w.staffAccounts[0].email === 'worker@test.local');
check('worker has no receipt scans', w.receiptScans.length === 0);
check('worker has only own customer contact', w.customers.length === 1 && w.customers[0].email === 'alice@test.local' && !w.customers[0].secretNote);
check('worker has no sales chats or applications', !w.salesChats?.['C-1'] && w.applications.length === 0 && w.contractorApplications.length === 0);
const wJobs = w.roofing?.workOrders || [];
check('worker sees own and open jobs only, not draft', wJobs.length === 2 && wJobs.some((j) => j.id === 'WO-1') && wJobs.some((j) => j.id === 'WO-2') && !wJobs.some((j) => j.id === 'WO-3'));
const wOpen = wJobs.find((j) => j.id === 'WO-2');
check('worker open job hides customer, sold estimate and other bids rates', wOpen && !wOpen.customer && !wOpen.estimate && !wOpen.customerEmail && wOpen.auction.bids.find((b) => b.id === 'B3').perBundle === undefined && wOpen.auction.bids.find((b) => b.id === 'B4').perBundle === 125 && !wOpen.auction.autoCutOptIn['C-05']);
const wOwn = wJobs.find((j) => j.id === 'WO-1');
check('worker own job strips partner pay fields', wOwn && !wOwn.contractorPaidAt && !wOwn.contractorHoldback && !wOwn.contractorPaidAmount);
const wOther = w.roofing.contractors.find((c) => c.id === 'C-05');
const wMe = w.roofing.contractors.find((c) => c.id === 'C-04');
check('worker partner roster is public and own wallet hidden', wOther && wOther.walletBalance === undefined && wMe && wMe.walletBalance === undefined && wMe.walletTxns === undefined);
check('worker payouts none, subscription seat payments none, MRR hidden', w.roofing.payouts.length === 0 && w.roofing.subscriptions.seatPayments.length === 0 && w.roofing.subscriptions.mrr === undefined);
check('worker docs own job non-financial only', w.roofing.documents.some((d) => d.id === 'D3') && !w.roofing.documents.some((d) => ['D1', 'D2', 'D4'].includes(d.id)));
check('worker progress, safety, crew log own job only', w.roofing.dailyProgress.length === 1 && w.roofing.dailyProgress[0].id === 'P1' && w.roofing.safetySignoffs.length === 1 && w.roofing.crewLog.length === 1);
check('worker sees no office emails', w.roofing.emails.length === 0);
check('worker alerts own only', w.alerts.length === 1 && w.alerts[0].id === 'AL1');
check('worker messenger own thread only', w.messenger.threads.length === 1 && w.messenger.threads[0].id === 'T1');
check('worker tigerStore hides partner orders, ad pay and metrics', w.tigerStore.orders.length === 0 && w.tigerStore.adPayments.length === 0 && w.tigerStore.ads.every((a) => a.metrics === undefined));
check('worker market hides seller contact', w.market.listings.length === 2 && !w.market.listings.find((l) => l.id === 'MK1').sellerEmail && !w.market.listings.find((l) => l.id === 'MK2').sellerEmail);
check('worker store funds hidden and audit hidden', w.store.funds === 0 && w.store.owned.length === 0);

// ---- contractor read ----
r = await call('partner', '/state'); w = r.data.data || {};
check('contractor state scoped and keeps own wallet/payouts', r.status === 200 && r.data.scoped === 'contractor' && w.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === 250 && w.roofing.payouts.length === 1 && w.roofing.contractors.find((c) => c.id === 'C-05').walletBalance === undefined, JSON.stringify({ c: r.data.scoped, p: w.roofing?.payouts?.length }));
check('contractor no payroll/audit/customers other than own', w.payroll.employees.length === 0 && w.audit.length === 0 && w.customers.length === 1);
check('contractor own job keeps pay fields and estimate', w.roofing.workOrders.find((j) => j.id === 'WO-1').estimate === 10000 && w.roofing.workOrders.find((j) => j.id === 'WO-1').contractorPaidAt === '2026-01-01');

// ---- sales read ----
r = await call('sales', '/state'); const s = r.data.data || {};
check('sales state scoped with full customers', r.status === 200 && r.data.scoped === 'sales' && s.customers.length === 2 && s.invoices.length === 1);
check('sales partner pay redacted', s.roofing.payouts.length === 0 && s.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === undefined && s.roofing.workOrders.find((j) => j.id === 'WO-1').contractorPaidAt === undefined && s.roofing.subscriptions.seatPayments.length === 0);
check('sales hidden doc and audit lines removed', !s.roofing.documents.some((d) => d.id === 'D1') && !s.audit.some((a) => a.id === 'A1') && s.audit.some((a) => a.id === 'A2'));
check('sales payroll hidden', s.payroll.employees.length === 0 && s.payroll.runs.length === 0);
check('sales alerts and messenger scoped to own sales seat', s.alerts.some((a) => a.id === 'AL5') && !s.alerts.some((a) => ['AL6', 'AL2', 'AL4'].includes(a.id)) && s.messenger.threads.length === 1 && s.messenger.threads[0].id === 'T3');

// ---- worker writes ----
const workerWrite = clone(wWorker);
// forbidden edits
workerWrite.payroll.employees.push({ name: 'Hacked' });
workerWrite.accounting = { journal: [{ id: 'HACK' }] };
workerWrite.customers.push({ id: 'C-9', name: 'Injected' });
workerWrite.invoices.push({ id: 'INV-9' });
workerWrite.roofing.payouts.push({ id: 'PAY-9', contractorId: 'C-04' });
workerWrite.roofing.contractors.find((c) => c.id === 'C-04').walletBalance = 99999;
workerWrite.roofing.workOrders.find((j) => j.id === 'WO-1').estimate = 1;
workerWrite.roofing.workOrders.find((j) => j.id === 'WO-1').contractorPaidAt = '2026-02-01';
// allowed edits: bid update on WO-2, add bid? own; autoCut; safety signoff; progress; message; market listing; alert read
const wj2 = workerWrite.roofing.workOrders.find((j) => j.id === 'WO-2');
wj2.auction.bids.find((b) => b.id === 'B4').perBundle = 110; // changed own bid
wj2.auction.autoCutOptIn['C-04'] = true;
// worker trying to add bid as other partner
wj2.auction.bids = wj2.auction.bids.map((b) => b.id === 'B3' ? { ...b, perBundle: 1 } : b);
workerWrite.roofing.safetySignoffs.push({ id: 'SF-NEW', woId: 'WO-1', date: today, name: 'W', role: 'Foreman' }, { id: 'SF-BAD', woId: 'WO-2', date: today, name: 'W', role: 'Foreman' });
workerWrite.roofing.dailyProgress.push({ id: 'P-NEW', woId: 'WO-1', pct: 60, contractorId: 'C-04' }, { id: 'P-BAD', woId: 'WO-2', pct: 99, contractorId: 'C-04' });
workerWrite.roofing.crewLog.push({ id: 'CL-NEW', woId: 'WO-1' });
workerWrite.messenger.threads[0].messages.push({ id: 'M-NEW', from: 'party', body: 'worker reply', author: 'W' });
workerWrite.market.listings.unshift({ id: 'MK-NEW', title: 'My old ladder', sellerEmail: 'worker@test.local', price: 40, status: 'available' });
workerWrite.alerts.find((a) => a.id === 'AL1').read = true;
r = await call('worker', '/state', 'PUT', { data: workerWrite, baseRev: 0, partial: true });
check('worker save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data.error || ''}`);
const saved = db.workspace;
const sj2 = saved.roofing.workOrders.find((j) => j.id === 'WO-2');
check('worker forbidden writes discarded', saved.payroll.employees.length === 1 && saved.accounting.journal.length === 1 && saved.customers.length === 2 && saved.invoices.length === 1 && saved.roofing.payouts.length === 2, JSON.stringify({ p: saved.payroll.employees.length, c: saved.customers.length, pay: saved.roofing.payouts.length }));
check('worker cannot change own wallet or pay fields', saved.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === 250 && saved.roofing.contractors.find((c) => c.id === 'C-04').walletBalance !== 99999 && saved.roofing.workOrders.find((j) => j.id === 'WO-1').contractorPaidAt === '2026-01-01' && saved.roofing.workOrders.find((j) => j.id === 'WO-1').estimate === 10000);
check('worker bid update saved', sj2.auction.bids.find((b) => b.id === 'B4').perBundle === 110 && sj2.auction.autoCutOptIn['C-04'] === true, JSON.stringify(sj2.auction.bids));
check('worker cannot touch other bid or other autopilot', sj2.auction.bids.find((b) => b.id === 'B3').perBundle === 130 && sj2.auction.autoCutOptIn['C-05'] === true);
check('worker safety signoff own job added, other job rejected', saved.roofing.safetySignoffs.some((x) => x.id === 'SF-NEW') && !saved.roofing.safetySignoffs.some((x) => x.id === 'SF-BAD'));
check('worker progress own job added, other job rejected', saved.roofing.dailyProgress.some((x) => x.id === 'P-NEW') && !saved.roofing.dailyProgress.some((x) => x.id === 'P-BAD'));
check('worker crew log and message and market listing saved', saved.roofing.crewLog.some((x) => x.id === 'CL-NEW') && saved.messenger.threads.find((t) => t.id === 'T1').messages.some((m) => m.id === 'M-NEW') && saved.messenger.threads.find((t) => t.id === 'T1').messages.length === 2 && saved.messenger.threads.find((t) => t.id === 'T2').messages.length === 1 && saved.market.listings.some((l) => l.id === 'MK-NEW'));
check('worker alert read mark saved', saved.alerts.find((a) => a.id === 'AL1').read === true);

// ---- contractor receipt + wallet ----
r = await call('partner', '/state'); const p = r.data.data || {};
const nextC = clone(p);
const ownC = nextC.roofing.contractors.find((c) => c.id === 'C-04');
ownC.walletBalance = 355;
ownC.walletTxns.unshift({ id: 'WLT-NEW', amount: 105, kind: 'reimbursement' });
nextC.receiptScans.unshift({ id: 'PR-NEW', personId: 'C-04', total: 105, credited: 105, vendor: 'Home Depot', status: 'credited' });
nextC.accounting = { expenses: [{ id: 'PRX-PR-NEW', receiptId: 'PR-NEW', partnerId: 'C-04', amount: 100, gstAmount: 5 }] };
r = await call('partner', '/state', 'PUT', { data: nextC, baseRev: 1, partial: true });
check('contractor receipt save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data.error || ''}`);
const sp = db.workspace;
check('contractor receipt, wallet and expense saved; other partner untouched', sp.receiptScans.some((x) => x.id === 'PR-NEW' && x.personId === 'C-04') && sp.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === 355 && sp.accounting.expenses.some((e) => e.id === 'PRX-PR-NEW') && sp.roofing.contractors.find((c) => c.id === 'C-05').walletBalance === 999);
check('contractor also cannot change pay fields or payout records', sp.roofing.payouts.length === 2 && sp.roofing.workOrders.find((j) => j.id === 'WO-1').contractorPaidAt === '2026-01-01');
// contractor signs own agreement: contractorContract + contractor agreement doc + own-job email allowed; forged other-job doc rejected
r = await call('partner', '/state'); const sign = clone(r.data.data || {});
const signJob = sign.roofing.workOrders.find((j) => j.id === 'WO-1');
signJob.contractorContract = { signedBy: 'Partner', company: 'P Co', contractorId: 'C-04', signedAt: '2026-02-01T10:00:00.000Z', price: 3000, docId: 'SUB-WO-1' };
sign.roofing.documents.unshift({ id: 'SUB-WO-1', kind: 'contract', name: 'WO-1 — contractor agreement', typeLabel: 'Contractor agreement', woId: 'WO-1' });
sign.roofing.documents.push({ id: 'DOC-BAD', kind: 'photo', name: 'Other job doc', woId: 'WO-2' });
sign.roofing.emails.unshift({ id: 'EM-NEW', woId: 'WO-1', to: 'alice@test.local', subject: 'Signed agreement' });
r = await call('partner', '/state', 'PUT', { data: sign, baseRev: db.rev, partial: true });
const signed = db.workspace;
check('contractor agreement signature and doc saved; forged doc rejected', r.status === 200 && r.data.ok && signed.roofing.workOrders.find((j) => j.id === 'WO-1').contractorContract?.signedAt === '2026-02-01T10:00:00.000Z' && signed.roofing.documents.some((d) => d.id === 'SUB-WO-1') && !signed.roofing.documents.some((d) => d.id === 'DOC-BAD') && signed.roofing.emails.some((e) => e.id === 'EM-NEW'), `${r.status} ${r.data.error || ''}`);

// ---- sales write restores hidden data ----
r = await call('sales', '/state'); const salesBase = r.data.rev; let ss = clone(r.data.data || {});
ss.roofing.contractors.find((c) => c.id === 'C-04').company = 'P Co Updated';
ss.roofing.workOrders.find((j) => j.id === 'WO-2').address = '2 Main St Sales Edit';
ss.customers.find((c) => c.id === 'C-1').name = 'Alice Sales Edited';
ss.alerts.find((a) => a.id === 'AL5').read = true;
ss.messenger.threads[0].messages.push({ id: 'MS-NEW', from: 'party', body: 'sales reply' });
r = await call('sales', '/state', 'PUT', { data: ss, baseRev: salesBase, partial: false });
check('sales save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data.error || ''}`);
const ssaved = db.workspace;
check('sales edit applied to allowed fields', ssaved.customers.find((c) => c.id === 'C-1').name === 'Alice Sales Edited' && ssaved.roofing.contractors.find((c) => c.id === 'C-04').company === 'P Co Updated' && ssaved.roofing.workOrders.find((j) => j.id === 'WO-2').address === '2 Main St Sales Edit');
check('sales hidden partner pay restored intact', ssaved.roofing.payouts.length === 2 && ssaved.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === 355 && ssaved.roofing.contractors.find((c) => c.id === 'C-05').walletBalance === 999 && ssaved.roofing.workOrders.find((j) => j.id === 'WO-1').contractorPaidAt === '2026-01-01' && ssaved.roofing.documents.some((d) => d.id === 'D1') && ssaved.audit.some((a) => a.id === 'A1') && ssaved.payroll.employees.length === 1);
r = await call('sales', '/state', 'PUT', { data: { ...ss, audit: ss.audit.filter((a) => a.id !== 'A2') }, baseRev: db.rev, partial: false, removed: ['audit/A1'] });
check('sales cannot delete hidden partner audit line', r.data.ok && db.workspace.audit.some((a) => a.id === 'A1'), `${r.status}`);
check('sales hidden alerts and threads restored; own changes saved', db.workspace.alerts.some((a) => a.id === 'AL6') && db.workspace.alerts.some((a) => a.id === 'AL2') && db.workspace.alerts.find((a) => a.id === 'AL5').read === true && db.workspace.messenger.threads.length === 4 && db.workspace.messenger.threads.find((t) => t.id === 'T3').messages.length === 2 && db.workspace.messenger.threads.find((t) => t.id === 'T4').messages.length === 1);

// ---- rows endpoint gates ----
r = await call('worker', '/rows?collection=customers');
check('worker rows denied', r.status === 403);
r = await call('partner', '/rows?collection=payrollRuns');
check('contractor rows denied', r.status === 403);
r = await call('sales', '/rows?collection=payrollRuns');
check('sales payroll rows denied', r.status === 403, `${r.status}`);

const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
