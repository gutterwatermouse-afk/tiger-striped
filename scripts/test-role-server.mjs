import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3196;
const DIR = `/tmp/role-srv-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const srv = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'TestOwnerPass123!', RESEND_API_KEY: '' }, stdio: 'ignore' });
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
const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner',
  security: { requireTwoFactor: false },
  customers: [{ id: 'C-1', name: 'Alice', email: 'alice@test.local', phone: '403-111-1111', address: '1 Main St', city: 'Calgary' }],
  staffAccounts: [{ email: 'worker@test.local', role: 'worker', refId: 'C-04', name: 'W' }, { email: 'admin2@test.local', role: 'admin', name: 'Admin' }],
  invoices: [{ id: 'INV-1', woId: 'WO-1', amount: 100, total: 105 }],
  escrows: [], purchaseOrders: [], documents: [],
  accounting: { journal: [{ id: 'J1' }], expenses: [] },
  payroll: { employees: [{ name: 'Secret Employee' }], runs: [{ id: 'RUN1' }] },
  store: { funds: 5000, owned: [] },
  applications: [], contractorApplications: [],
  alerts: [{ id: 'AL1', title: 'Crew notice', body: 'for crew', roles: ['worker'], read: false }, { id: 'AL2', title: 'Partner paid', body: 'money', contractorId: 'C-04' }],
  audit: [{ id: 'A1', action: 'Contractor paid', outcome: 'partner secret', at: '2026-01-01' }, { id: 'A2', action: 'Customer called', outcome: 'visible', at: '2026-01-02' }],
  auditSeq: 2,
  salesChats: {}, receiptScans: [],
  tigerStore: { items: [{ id: 'I1', name: 'Gloves' }], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [{ id: 'MK1', title: 'Saw', sellerEmail: 'other@test.local', price: 100, status: 'available' }] },
  messenger: { seeded: true, threads: [{ id: 'T1', partyType: 'contractor', partyId: 'C-04', partyName: 'Partner', messages: [{ id: 'M1', from: 'admin', body: 'hi' }] }, { id: 'T2', partyType: 'contractor', partyId: 'C-05', messages: [] }] },
  tradesbook: { posts: [] },
  roofing: {
    contractors: [{ id: 'C-04', name: 'Partner', company: 'P Co', email: 'partner@test.local', walletBalance: 250, walletTxns: [], rating: 4.8, crew: 3 }, { id: 'C-05', name: 'Other', company: 'O Co', email: 'other@test.local', walletBalance: 999, walletTxns: [], rating: 4.5, crew: 4 }],
    salesStaff: [{ id: 'S-1', name: 'Sales', email: 'sales@test.local' }],
    workOrders: [
      { id: 'WO-1', address: '1 Main St', city: 'Calgary', customer: 'Alice', customerEmail: 'alice@test.local', estimate: 10000, status: 'awarded', auction: { status: 'closed', winnerId: 'C-04', bids: [{ id: 'B1', contractorId: 'C-04', perBundle: 120 }] }, contractorContract: { signedAt: '2026-01-01T00:00:00.000Z', contractorId: 'C-04' }, contractorPaidAt: '2026-01-01', contractorHoldback: 100 },
      { id: 'WO-2', address: '2 Main St', city: 'Calgary', customer: 'Bob', customerEmail: 'bob@test.local', estimate: 12000, status: 'open', auction: { status: 'open', bids: [{ id: 'B3', contractorId: 'C-05', perBundle: 130 }, { id: 'B4', contractorId: 'C-04', perBundle: 125 }], autoCutOptIn: { 'C-05': true, 'C-04': false } } },
    ],
    documents: [{ id: 'D1', kind: 'payout', woId: 'WO-1', name: 'Contractor payment receipt' }, { id: 'D2', kind: 'photo', woId: 'WO-1', name: 'Photo' }],
    dailyProgress: [], safetySignoffs: [], crewLog: [], reviews: [], payouts: [{ id: 'PAY1', contractorId: 'C-04', amount: 100 }],
    emails: [], subscriptions: { perSeat: 100, mrr: 5000, seatPayments: [] },
    quotes: [], estimates: [], receipts: [], quoteRequests: [], bidFee: 25, feeTiers: [{ id: 't1', fee: 25 }], weatherCity: 'Calgary',
  },
};
let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status} ${JSON.stringify(r.data).slice(0,300)}`);

r = await call('owner', '/team/password', { body: { email: 'worker@test.local', name: 'W', password: 'WorkerPass123!', role: 'worker' } });
check('worker password created', r.status === 200 && r.data?.person?.role === 'worker', `${r.status} ${r.data?.error || ''}`);
r = await call('worker', '/login', { body: { email: 'worker@test.local', password: 'WorkerPass123!' } });
check('worker login', r.status === 200 && r.data?.person?.role === 'worker', `${r.status} ${r.data?.error || ''}`);
r = await call('worker', '/state');
let live = r.data?.data || {};
check('worker scoped state from row store', r.status === 200 && r.data.scoped === 'worker' && live.roofing?.workOrders?.length === 2 && live.invoices.length === 0 && live.payroll.employees.length === 0 && live.audit.length === 0 && live.alerts.length === 1, `${r.status} jobs=${live.roofing?.workOrders?.length}`);
const rev = r.data.rev;
check('worker state shows own wallet hidden and other bids stripped', live.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === undefined && live.roofing.workOrders.find((j) => j.id === 'WO-2').auction.bids.find((b) => b.id === 'B3').perBundle === undefined);
const next = JSON.parse(JSON.stringify(live));
next.roofing.workOrders.find((j) => j.id === 'WO-2').auction.bids.find((b) => b.id === 'B4').perBundle = 110;
next.roofing.workOrders.find((j) => j.id === 'WO-2').auction.bids.find((b) => b.id === 'B3').perBundle = 1;
const todayRoleDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
next.roofing.safetySignoffs.push({ id: 'SF1', woId: 'WO-1', name: 'W', role: 'Installer', signature: 'W', date: todayRoleDay, at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'] });
next.payroll.employees.push({ name: 'Hacked' });
r = await call('worker', '/state', { method: 'PUT', body: { data: next, baseRev: rev, partial: true } });
check('worker row-store save accepted', r.status === 200 && r.data.ok, `${r.status} ${r.data.error || ''}`);
r = await call('owner', '/state');
const whole = r.data?.data || {};
const job = whole.roofing?.workOrders?.find((j) => j.id === 'WO-2');
check('owner still has office data and sees bid update', r.status === 200 && whole.payroll.employees.length === 1 && whole.audit.length === 2 && whole.customers.length === 1 && whole.roofing.payouts.length === 1 && whole.roofing.contractors.find((c) => c.id === 'C-05').walletBalance === 999 && whole.roofing.contractors.find((c) => c.id === 'C-04').walletBalance === 250 && job.auction.bids.find((b) => b.id === 'B4').perBundle === 110 && job.auction.bids.find((b) => b.id === 'B3').perBundle === 130 && whole.roofing.safetySignoffs.some((x) => x.id === 'SF1'), JSON.stringify({ pay: whole.payroll?.employees?.length, audit: whole.audit?.length, cust: whole.customers?.length, payouts: whole.roofing?.payouts?.length }));
r = await call('worker', '/rows?collection=customers');
check('worker rows denied on live server', r.status === 403, `${r.status}`);
stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
