// Custom roles the office enforces, on a fresh local server.
//
// A role is a name, a base role and a list of screens. The office keeps the
// table, validates it, writes every change into the audit trail, and uses the
// list when it answers a person who holds the role: payroll, money lists and
// the audit trail are left out when the role does not list those screens.
//
//   node scripts/test-custom-roles.mjs
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3240;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA = `/tmp/tsf-custom-roles-${process.pid}.json`;
const SESSION_DIR = '/tmp/sessions';
const OWNER = 'owner@test.local';
const OWNER_PW = 'TestOwnerPass123!';
const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const sids = new Set();
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
  for (const sid of sids) {
    try { rmSync(`${SESSION_DIR}/${sid}.json`, { force: true }); } catch {}
  }
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${BASE}/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
if (!up) { console.error('the local test server did not start'); process.exit(1); }

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
};
const call = async (cookie, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, set, text };
};
const cookieOf = (set) => set.map((c) => c.split(';')[0]).join('; ');
const sidOf = (cookie) => (cookie.match(/tsf_sid=([^;]+)/) || [])[1] || '';
const signIn = async (email, password) => {
  const r = await call(null, '/login', { body: { email, password } });
  const cookie = cookieOf(r.set);
  if (sidOf(cookie)) sids.add(sidOf(cookie));
  return { ...r, cookie };
};

/* 1. The owner signs in and seeds an office with money, payroll and a trail. */
let r = await signIn(OWNER, OWNER_PW);
check('owner signs in', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
const owner = r.cookie;
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: OWNER, ownerName: 'Owner',
  security: { requireTwoFactor: false },
  customers: [{ id: 'C-1', name: 'Alice', email: 'alice@test.local', phone: '403-111-1111', address: '1 Main St', city: 'Calgary' }],
  invoices: [{ id: 'INV-1', woId: 'WO-1', amount: 100, total: 105 }],
  escrows: [{ id: 'ESC-1', invoiceId: 'INV-1', amount: 50 }],
  purchaseOrders: [{ id: 'PO-1', amount: 20 }],
  accounting: { journal: [{ id: 'J1' }], expenses: [] },
  payroll: { employees: [{ name: 'Secret Employee' }], runs: [{ id: 'RUN1' }] },
  store: { funds: 5000, owned: [] },
  receiptScans: [{ id: 'PR-1', personId: 'C-04' }],
  staffAccounts: [
    { email: 'sales@test.local', role: 'sales', name: 'Sales' },
    { email: 'foreman@test.local', role: 'worker', name: 'Foreman', refId: 'C-04' },
    { email: 'office@test.local', role: 'admin', name: 'Office Admin' },
    { email: 'book@test.local', role: 'sales', name: 'Bookkeeper' },
  ],
  alerts: [],
  audit: [
    { id: 'A1', action: 'Contractor paid', outcome: 'partner secret', at: '2026-01-01' },
    { id: 'A2', action: 'Customer called', outcome: 'visible', at: '2026-01-02' },
  ],
  roofing: {
    contractors: [{ id: 'C-04', name: 'Partner', company: 'P Co', email: 'partner@test.local', walletBalance: 250 }],
    workOrders: [{ id: 'WO-1', address: '1 Main St', customer: 'Alice', estimate: 10000, status: 'awarded', auction: { status: 'closed', bids: [] } }],
    payouts: [{ id: 'PAY1', contractorId: 'C-04', amount: 100 }],
    subscriptions: { perSeat: 100, seatPayments: [{ id: 'SEAT1', contractorId: 'C-04' }] },
  },
};
r = await call(owner, '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
check('owner seeds the office', r.status === 200 && r.data?.ok, `${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);

/* 2. The role table is an administrator's route, checked on the server. */
r = await call(null, '/roles');
check('role table needs a sign-in', r.status === 401, `${r.status}`);
r = await call(null, '/roles', { body: { label: 'Estimator', base: 'sales', screens: ['today'] } });
check('making a role needs a sign-in', r.status === 401, `${r.status}`);
r = await call(owner, '/roles');
check('owner reads the empty role table', r.status === 200 && r.data?.ok && Object.keys(r.data.roles || {}).length === 0, `${r.status}`);

r = await call(owner, '/roles', { body: { label: 'A', base: 'sales', screens: ['today'] } });
check('a one-letter role name is refused', r.status === 400, `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Estimator', base: 'superuser', screens: ['today'] } });
check('an unknown base role is refused', r.status === 400, `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Estimator', base: 'sales', screens: [] } });
check('a role with no screens is refused', r.status === 400, `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Estimator', base: 'sales', screens: ['bad route!'] } });
check('a bad screen name is refused', r.status === 400, `${r.status}`);

r = await call(owner, '/roles', { body: { label: 'Estimator', base: 'sales', screens: ['today', 'work-orders', 'inbox'] } });
check('owner makes the Estimator role', r.status === 200 && r.data?.roles?.Estimator?.base === 'sales' && r.data.roles.Estimator.screens.length === 3, `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/roles', { body: { label: 'Estimator', base: 'sales', screens: ['today'] } });
check('a second role with the same name is refused', r.status === 409, `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Office manager', base: 'admin', screens: ['today', 'payroll', 'inbox'] } });
check('owner makes the Office manager role', r.status === 200 && r.data?.roles?.['Office manager']?.base === 'admin', `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Foreman', base: 'worker', screens: ['today', 'crew', 'map'] } });
check('owner makes the Foreman role', r.status === 200 && r.data?.roles?.Foreman?.base === 'worker', `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Bookkeeper', base: 'sales', screens: ['today', 'money', 'audit', 'payroll'] } });
check('owner makes the Bookkeeper role', r.status === 200 && r.data?.roles?.Bookkeeper?.screens.includes('money'), `${r.status}`);
r = await call(owner, '/roles');
check('role table lists all four roles', r.status === 200 && Object.keys(r.data.roles || {}).length === 4, JSON.stringify(Object.keys(r.data?.roles || {})));

/* 3. Staff sign-ins and the roles they hold. */
for (const [email, name, role, pw] of [
  ['sales@test.local', 'Sales', 'sales', 'SalesPass123!'],
  ['foreman@test.local', 'Foreman', 'worker', 'ForemanPass123!'],
  ['office@test.local', 'Office Admin', 'admin', 'OfficePass123!'],
  ['book@test.local', 'Bookkeeper', 'sales', 'BookPass1234!'],
]) {
  r = await call(owner, '/team/password', { body: { email, name, password: pw, role } });
  if (r.status !== 200) check(`staff password for ${email}`, false, `${r.status} ${r.data?.error || ''}`);
}
for (const [email, name, roleName, base] of [
  ['sales@test.local', 'Estimator', 'Estimator', 'sales'],
  ['office@test.local', 'Office manager', 'Office manager', 'admin'],
  ['foreman@test.local', 'Foreman', 'Foreman', 'worker'],
  ['book@test.local', 'Bookkeeper', 'Bookkeeper', 'sales'],
]) {
  r = await call(owner, '/team/role', { body: { email, roleName: name } });
  check(`${roleName} given to ${email}`, r.status === 200 && r.data?.person?.roleName === name && r.data?.person?.role === base, `${r.status} ${JSON.stringify(r.data?.person || r.data).slice(0, 160)}`);
}

/* 4. Absolute refusals: a non-administrator never changes the role table. */
const est = await signIn('sales@test.local', 'SalesPass123!');
check('Estimator signs in', est.status === 200 && est.data?.person?.roleName === 'Estimator', `${est.status}`);
r = await call(est.cookie, '/roles', { body: { label: 'Evil', base: 'admin', screens: ['roles'] } });
check('a custom role cannot make a role', r.status === 403, `${r.status}`);
r = await call(est.cookie, '/roles/delete', { body: { name: 'Foreman' } });
check('a custom role cannot delete a role', r.status === 403, `${r.status}`);
r = await call(est.cookie, '/team/role', { body: { email: 'sales@test.local', roleName: 'Bookkeeper' } });
check('a custom role cannot give out a role', r.status === 403, `${r.status}`);

/* 5. Estimator (base sales, no money, audit or payroll screens): the office
      leaves those lists out and still answers the job data. */
r = await call(est.cookie, '/state');
let estState = r.data?.data || {};
check('Estimator reads a sales-scoped office', r.status === 200 && r.data?.scoped === 'sales', `${r.status} ${r.data?.scoped}`);
check('Estimator sees job and customer data', estState.roofing?.workOrders?.length === 1 && estState.customers?.length === 1, JSON.stringify({ jobs: estState.roofing?.workOrders?.length, customers: estState.customers?.length }));
check('Estimator gets no invoices, escrow, purchase orders or books', (estState.invoices || []).length === 0 && (estState.escrows || []).length === 0 && (estState.purchaseOrders || []).length === 0 && !estState.accounting?.journal, JSON.stringify({ inv: estState.invoices?.length, esc: estState.escrows?.length }));
check('Estimator gets no payroll, audit trail, funds or partner pay', (estState.payroll?.employees || []).length === 0 && (estState.audit || []).length === 0 && estState.store?.funds === 0 && (estState.roofing?.payouts || []).length === 0 && (estState.roofing?.subscriptions?.seatPayments || []).length === 0 && (estState.receiptScans || []).length === 0, JSON.stringify({ pay: estState.payroll?.employees?.length, audit: estState.audit?.length, funds: estState.store?.funds }));
r = await call(est.cookie, '/rows?collection=invoices');
check('Estimator is refused the invoice rows', r.status === 403, `${r.status}`);
r = await call(est.cookie, '/rows?collection=audit');
check('Estimator is refused the audit rows', r.status === 403, `${r.status}`);
r = await call(est.cookie, '/rows?collection=workOrders');
check('Estimator may read the job rows', r.status === 200, `${r.status}`);

/* 6. Office manager (base admin, payroll screen only): payroll stays, money
      and the trail are left out even on an admin base. */
const om = await signIn('office@test.local', 'OfficePass123!');
check('Office manager signs in', om.status === 200 && om.data?.person?.role === 'admin' && om.data?.person?.roleName === 'Office manager', `${om.status}`);
r = await call(om.cookie, '/state');
let omState = r.data?.data || {};
check('Office manager sees payroll', (omState.payroll?.employees || []).length === 1 && (omState.payroll?.runs || []).length === 1, JSON.stringify(omState.payroll));
check('Office manager gets no money lists or trail', (omState.invoices || []).length === 0 && (omState.escrows || []).length === 0 && (omState.store?.funds || 0) === 0 && (omState.audit || []).length === 0 && (omState.roofing?.payouts || []).length === 0, JSON.stringify({ inv: omState.invoices?.length, audit: omState.audit?.length }));
check('Office manager still sees the jobs', (omState.roofing?.workOrders || []).length === 1);
r = await call(om.cookie, '/rows?collection=invoices');
check('Office manager is refused the invoice rows', r.status === 403, `${r.status}`);

/* 7. Bookkeeper (base sales, money + audit screens): money and trail stay,
      payroll still follows the base role. */
const bk = await signIn('book@test.local', 'BookPass1234!');
r = await call(bk.cookie, '/state');
const bkState = r.data?.data || {};
check('Bookkeeper sees invoices, escrow and store funds', (bkState.invoices || []).length === 1 && (bkState.escrows || []).length === 1 && (bkState.purchaseOrders || []).length === 1 && bkState.store?.funds === 5000, JSON.stringify({ inv: bkState.invoices?.length, funds: bkState.store?.funds }));
check('Bookkeeper sees the visible audit lines only', (bkState.audit || []).some((line) => line.id === 'A2') && !(bkState.audit || []).some((line) => line.id === 'A1'), JSON.stringify((bkState.audit || []).map((line) => line.id)));
check('Bookkeeper gets no payroll on the sales base', (bkState.payroll?.employees || []).length === 0, JSON.stringify(bkState.payroll));
r = await call(bk.cookie, '/rows?collection=invoices');
check('Bookkeeper may read invoice rows', r.status === 200, `${r.status}`);

/* 8. Foreman (base worker): the crew answer still applies, and the role list
      hides the trail and money it never had. */
const fm = await signIn('foreman@test.local', 'ForemanPass123!');
r = await call(fm.cookie, '/state');
const fmState = r.data?.data || {};
check('Foreman signs in on the worker base', r.status === 200 && r.data?.scoped === 'worker', `${r.status} ${r.data?.scoped}`);
check('Foreman gets no payroll, money or audit trail', (fmState.payroll?.employees || []).length === 0 && (fmState.invoices || []).length === 0 && (fmState.audit || []).length === 0 && (fmState.store?.funds || 0) === 0);
r = await call(fm.cookie, '/roles', { body: { label: 'Boss', base: 'admin', screens: ['today'] } });
check('Foreman cannot make a role', r.status === 403, `${r.status}`);

/* 9. A save from a custom role cannot invent a role or rewrite hidden lists. */
r = await call(est.cookie, '/state');
const tamper = JSON.parse(JSON.stringify(r.data?.data || {}));
tamper.payroll = { employees: [{ name: 'Hacked' }], runs: [] };
tamper.invoices = [{ id: 'FAKE' }];
tamper.audit = [{ id: 'HACKED', action: 'Forged line', outcome: 'fake', at: '2026-12-29T00:00:00.000Z' }];
tamper.store = { ...(tamper.store || {}), funds: 99999 };
tamper.permissions = { roles: { Evil: { label: 'Evil', base: 'admin', screens: ['roles', 'today'] } }, people: { 'sales@test.local': 'Evil' } };
r = await call(est.cookie, '/state', { method: 'PUT', body: { data: tamper, baseRev: r.data?.rev, partial: true } });
check('custom-role save is accepted', r.status === 200 && r.data?.ok, `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/state');
const after = r.data?.data || {};
check('hidden lists were restored by the office', (after.payroll?.employees || []).length === 1 && after.payroll.employees[0].name === 'Secret Employee' && (after.invoices || []).length === 1 && after.invoices[0].id === 'INV-1', JSON.stringify({ pay: after.payroll?.employees, inv: after.invoices }));
check('the audit trail keeps the office lines', (after.audit || []).some((line) => line.id === 'A1' && line.outcome === 'partner secret') && (after.audit || []).some((line) => line.id === 'A2' && line.outcome === 'visible'), JSON.stringify((after.audit || []).map((line) => line.id)));
check('store funds stayed as the office held them', after.store?.funds === 5000, `${after.store?.funds}`);
const permAfter = after.permissions || {};
check('no Evil role was invented and the person keeps Estimator', !permAfter.roles?.Evil && Object.prototype.hasOwnProperty.call(permAfter.roles || {}, 'Estimator') && permAfter.people?.['sales@test.local'] === 'Estimator', JSON.stringify({ roles: Object.keys(permAfter.roles || {}), people: permAfter.people }));

/* 10. Rename keeps holders and the office still enforces the renamed role.
       Delete is refused while somebody holds it. */
r = await call(owner, '/roles', { body: { label: 'Estimator Lead', base: 'sales', screens: ['today', 'work-orders'], original: 'Estimator' } });
check('owner renames Estimator to Estimator Lead', r.status === 200 && r.data?.roles?.['Estimator Lead'] && !r.data.roles.Estimator, `${r.status} ${r.data?.error || ''}`);
r = await call(est.cookie, '/me');
check('the holder carries the new role name', r.status === 200 && r.data?.person?.roleName === 'Estimator Lead', JSON.stringify(r.data?.person || {}));
r = await call(est.cookie, '/state');
check('the renamed role is still enforced', r.status === 200 && (r.data?.data?.invoices || []).length === 0 && (r.data?.data?.audit || []).length === 0, `${r.status}`);
r = await call(owner, '/roles/delete', { body: { name: 'Estimator Lead' } });
check('a role somebody holds cannot be deleted', r.status === 400 && /holds this role/i.test(r.data?.error || ''), `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/team/role', { body: { email: 'sales@test.local', roleName: '' } });
check('owner takes the role away', r.status === 200 && (r.data?.person?.roleName || '') === '', `${r.status}`);
r = await call(est.cookie, '/state');
check('without a custom role the sales base view comes back', r.status === 200 && (r.data?.data?.invoices || []).length === 1 && (r.data?.data?.payroll?.employees || []).length === 0, JSON.stringify({ inv: r.data?.data?.invoices?.length }));
r = await call(owner, '/roles/delete', { body: { name: 'Estimator Lead' } });
check('owner deletes the unused role', r.status === 200 && !r.data?.roles?.['Estimator Lead'], `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/roles', { body: { label: 'Temp role', base: 'sales', screens: ['today'] } });
r = await call(owner, '/roles/delete', { body: { name: 'Temp role' } });
check('a never-held role deletes cleanly', r.status === 200 && !r.data?.roles?.['Temp role']);
r = await call(owner, '/roles/delete', { body: { name: 'Temp role' } });
check('deleting a missing role answers not found', r.status === 404, `${r.status}`);

/* 11. Every change is in the audit trail. */
r = await call(owner, '/audit/trail');
const trail = r.text || '';
check('audit trail holds role made, changed and deleted', r.status === 200 && /Screen role made/.test(trail) && /Screen role changed/.test(trail) && /Screen role deleted/.test(trail), `${r.status} made=${/Screen role made/.test(trail)} changed=${/Screen role changed/.test(trail)} deleted=${/Screen role deleted/.test(trail)} len=${trail.length}`);
check('audit line names the Estimator role', /Estimator/.test(trail));

console.log(fails ? `CUSTOM_ROLES_FAILS ${fails}` : 'CUSTOM_ROLES_FAILS 0');
stop();
process.exit(fails ? 1 : 0);
