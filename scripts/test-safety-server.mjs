// Server-side daily safety rules:
// - new sign-offs need today's date, a real field job with the partner agreement signed, a name and a role
// - old sign-offs cannot be erased or edited by a save
// - several crew can sign the same job on the same day, the same name once
// - new progress or crew log rows for a field job need today's sign-off, even in a direct save
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3198;
const DIR = `/tmp/safety-srv-${process.pid}`;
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
const albertaDay = (ms) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const today = albertaDay(Date.now());
const yesterday = albertaDay(Date.now() - 864e5);
const tomorrow = albertaDay(Date.now() + 864e5);

const job = (id, extra = {}) => ({
  id, trade: 'roofing', customer: 'Alice', customerEmail: 'alice@test.local', address: `${id} Main St`, city: 'Calgary', postal: 'T2P 1A1',
  estimate: 20000, status: 'progress', createdAt: new Date(Date.now() - 5 * 864e5).toISOString(),
  auction: { status: 'closed', winnerId: 'C-1' },
  contract: { signedAt: new Date(Date.now() - 4 * 864e5).toISOString() },
  contractorContract: { signedAt: new Date(Date.now() - 2 * 864e5).toISOString(), contractorId: 'C-1' },
  installed: {}, crewLog: [], crewPhotos: [], permits: [], siteCheckins: [], dailyProgress: [],
  ...extra,
});
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner', security: { requireTwoFactor: false },
  customers: [{ id: 'CUS-1', name: 'Alice', email: 'alice@test.local', phone: '403-111-1111', address: '1 Main St', city: 'Calgary', postal: 'T2P 1A1' }],
  staffAccounts: [{ email: 'crew1@test.local', role: 'contractor', refId: 'C-1', name: 'Crew One' }, { email: 'crew2@test.local', role: 'worker', refId: 'C-1', name: 'Crew Two' }],
  invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  accounting: { journal: [], expenses: [], seq: 0 }, payroll: { employees: [], runs: [] }, store: { funds: 1000, owned: [] },
  alerts: [], audit: [], salesChats: {}, receiptScans: [], tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [] }, messenger: { threads: [], seeded: true }, tradesbook: { posts: [] },
  roofing: {
    contractors: [{ id: 'C-1', name: 'Crew One', company: 'Crew Co', email: 'crew1@test.local', walletBalance: 100, walletTxns: [], rating: 4.8, crew: 2 }],
    salesStaff: [], workOrders: [job('WO-FIELD'), job('WO-OTHER'), job('WO-NOCONTRACT', { contractorContract: null })],
    documents: [], dailyProgress: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [], quotes: [], estimates: [], quoteRequests: [],
    safetySignoffs: [{ id: 'SF-OLD', woId: 'WO-FIELD', date: yesterday, name: 'Old Crew', role: 'Foreman', signature: 'Old Crew', at: new Date(Date.now() - 864e5).toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'] }],
    subscriptions: { perSeat: 100, mrr: 0, seatPayments: [] }, bidFee: 25, feeTiers: [], weatherCity: 'Calgary', watchlist: [], passed: [],
  },
};
try {
  let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
  check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
  r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
  check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
  for (const who of [['crew1', 'Crew One', 'contractor'], ['crew2', 'Crew Two', 'worker']]) {
    const pw = who[0] === 'crew1' ? 'CrewOnePass123!' : 'CrewTwoPass123!';
    r = await call('owner', '/team/password', { body: { email: `${who[0]}@test.local`, name: who[1], password: pw, role: who[2] } });
    check(`${who[0]} password created`, r.status === 200, `${r.status} ${r.data?.error || ''}`);
    r = await call(who[0], '/login', { body: { email: `${who[0]}@test.local`, password: pw } });
    check(`${who[0]} login`, r.status === 200, `${r.status} ${r.data?.error || ''}`);
  }
  const ownerState = async () => (await call('owner', '/state')).data;
  const crewSave = async (who, mutate) => {
    const st = await call(who, '/state');
    const next = JSON.parse(JSON.stringify(st.data.data || {}));
    mutate(next);
    const res = await call(who, '/state', { method: 'PUT', body: { data: next, baseRev: st.data.rev, partial: false } });
    return { res, next };
  };

  /* 1. A crew save with progress but no sign-off today is refused the new rows. */
  let saved = await crewSave('crew1', (d) => {
    d.roofing.dailyProgress = [{ id: 'PR-NOSIGN', woId: 'WO-FIELD', pct: 30, bundles: 5, at: new Date().toISOString() }];
    d.roofing.crewLog = [{ id: 'CL-NOSIGN', woId: 'WO-FIELD', at: new Date().toISOString(), bundles: 5, crew: 2 }];
  });
  let whole = await ownerState();
  check('crew progress without today sign-off is not stored', saved.res.status === 200 && !whole.data.roofing.dailyProgress.some((x) => x.id === 'PR-NOSIGN'), `${saved.res.status}`);
  check('crew log without today sign-off is not stored', !whole.data.roofing.crewLog.some((x) => x.id === 'CL-NOSIGN'));
  let rev = whole.rev;

  /* 2. Bad sign-offs are dropped: backdated, future, unsigned partner job, missing name/role. */
  saved = await crewSave('crew1', (d) => {
    d.roofing.safetySignoffs = [
      { id: 'SF-BACK', woId: 'WO-FIELD', date: yesterday, name: 'Back Dated', role: 'Installer', signature: 'Back Dated', at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'] },
      { id: 'SF-FUTURE', woId: 'WO-FIELD', date: tomorrow, name: 'Future', role: 'Installer', signature: 'Future', at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'] },
      { id: 'SF-BEFORE', woId: 'WO-NOCONTRACT', date: today, name: 'Before Contract', role: 'Installer', signature: 'Before Contract', at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'] },
      { id: 'SF-NONAME', woId: 'WO-FIELD', date: today, name: '', role: 'Installer', signature: 'x', at: new Date().toISOString() },
      { id: 'SF-NOROLE', woId: 'WO-FIELD', date: today, name: 'No Role', role: '', signature: 'No Role', at: new Date().toISOString() },
    ];
  });
  whole = await ownerState();
  let signs = whole.data.roofing.safetySignoffs;
  check('backdated sign-off is not stored', !signs.some((x) => x.id === 'SF-BACK'));
  check('future sign-off is not stored', !signs.some((x) => x.id === 'SF-FUTURE'));
  check('sign-off before partner agreement is not stored', !signs.some((x) => x.id === 'SF-BEFORE'));
  check('sign-off without a name or role is not stored', !signs.some((x) => x.id === 'SF-NONAME' || x.id === 'SF-NOROLE'));
  check('old sign-off is still held', signs.some((x) => x.id === 'SF-OLD' && x.date === yesterday));

  /* 3. A valid sign-off today unlocks new progress and crew log rows in the same save. */
  saved = await crewSave('crew1', (d) => {
    d.roofing.safetySignoffs = [
      { id: 'SF-TODAY-1', woId: 'WO-FIELD', date: today, name: 'Crew One', role: 'Installer', at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan', 'Weather Safety Plan'] },
      ...d.roofing.safetySignoffs,
    ];
    d.roofing.dailyProgress = [{ id: 'PR-TODAY', woId: 'WO-FIELD', pct: 30, bundles: 5, at: new Date().toISOString() }];
    d.roofing.crewLog = [{ id: 'CL-TODAY', woId: 'WO-FIELD', at: new Date().toISOString(), bundles: 5, crew: 2 }];
  });
  whole = await ownerState();
  signs = whole.data.roofing.safetySignoffs;
  check('valid sign-off today is stored', saved.res.status === 200 && signs.some((x) => x.id === 'SF-TODAY-1' && x.woId === 'WO-FIELD' && x.date === today && x.name === 'Crew One'), `${saved.res.status} ${saved.res.data?.error || ''}`);
  check('sign-off without a typed signature gets the printed name', signs.find((x) => x.id === 'SF-TODAY-1')?.signature === 'Crew One');
  check('progress and crew log save with today sign-off', whole.data.roofing.dailyProgress.some((x) => x.id === 'PR-TODAY') && whole.data.roofing.crewLog.some((x) => x.id === 'CL-TODAY'));

  /* 4. Another crew member can add a second signature the same day. */
  saved = await crewSave('crew2', (d) => {
    d.roofing.safetySignoffs = [
      { id: 'SF-TODAY-2', woId: 'WO-FIELD', date: today, name: 'Crew Two', role: 'Installer', signature: 'Crew Two', at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'] },
      ...d.roofing.safetySignoffs,
    ];
  });
  whole = await ownerState();
  signs = whole.data.roofing.safetySignoffs;
  check('second crew member signs the same job and day', saved.res.status === 200 && signs.filter((x) => x.woId === 'WO-FIELD' && x.date === today).length === 2, `${saved.res.status} count=${signs.filter((x) => x.woId === 'WO-FIELD' && x.date === today).length}`);

  /* 5. The same crew name twice on the same job and day is kept once. */
  saved = await crewSave('crew2', (d) => {
    d.roofing.safetySignoffs = [
      { id: 'SF-TODAY-DUP', woId: 'WO-FIELD', date: today, name: 'Crew Two', role: 'Foreman', signature: 'Crew Two', at: new Date().toISOString() },
      ...d.roofing.safetySignoffs,
    ];
  });
  whole = await ownerState();
  signs = whole.data.roofing.safetySignoffs;
  check('duplicate name same job and day is kept once', !signs.some((x) => x.id === 'SF-TODAY-DUP') && signs.filter((x) => x.woId === 'WO-FIELD' && x.date === today && String(x.name).toLowerCase() === 'crew two').length === 1);

  /* 6. A save cannot erase or edit a sign-off the office already holds. */
  const before = JSON.stringify((await ownerState()).data.roofing.safetySignoffs);
  const pool = await ownerState();
  const tampered = JSON.parse(JSON.stringify(pool.data));
  tampered.roofing.safetySignoffs = [{ id: 'SF-OLD', woId: 'WO-FIELD', date: today, name: 'Edited Name', role: 'Boss', signature: 'Edited Name', at: new Date().toISOString() }];
  tampered.roofing.dailyProgress = [{ id: 'PR-ADMIN-NOSIGN', woId: 'WO-OTHER', pct: 90, bundles: 20, at: new Date().toISOString() }];
  tampered.roofing.crewLog = [{ id: 'CL-ADMIN-NOSIGN', woId: 'WO-OTHER', at: new Date().toISOString(), bundles: 20, crew: 4 }];
  let res = await call('owner', '/state', { method: 'PUT', body: { data: tampered, baseRev: pool.rev, partial: false } });
  whole = await ownerState();
  signs = whole.data.roofing.safetySignoffs;
  check('owner save answers ok', res.status === 200, `${res.status}`);
  check('existing sign-offs are kept and unchanged', JSON.stringify(signs) === before, `before=${before.length} after=${JSON.stringify(signs).length}`);
  check('owner cannot erase a sign-off by leaving it out', signs.some((x) => x.id === 'SF-OLD' && x.date === yesterday && x.name === 'Old Crew'));
  let revNow = whole.rev;
  check('admin progress without today sign-off on a field job is dropped', !whole.data.roofing.dailyProgress.some((x) => x.id === 'PR-ADMIN-NOSIGN'));
  check('admin crew log without today sign-off on a field job is dropped', !whole.data.roofing.crewLog.some((x) => x.id === 'CL-ADMIN-NOSIGN'));

  /* 7. An office save still keeps progress rows for a job number not in the office (imports/history). */
  const pool2 = await ownerState();
  const withUnknown = JSON.parse(JSON.stringify(pool2.data));
  withUnknown.roofing.dailyProgress = [{ id: 'PR-UNKNOWN', woId: 'WO-PROG-1', pct: 25, bundles: 4, at: '2026-12-17T08:00:00.000Z' }, ...(withUnknown.roofing.dailyProgress || [])];
  res = await call('owner', '/state', { method: 'PUT', body: { data: withUnknown, baseRev: pool2.rev, partial: false } });
  whole = await ownerState();
  check('office save keeps progress for an unknown job number', res.status === 200 && whole.data.roofing.dailyProgress.some((x) => x.id === 'PR-UNKNOWN'), `${res.status}`);

  /* 8. An owner sign-off on behalf of the crew, with a typed signature, is stored. */
  const pool3 = await ownerState();
  const onBehalf = JSON.parse(JSON.stringify(pool3.data));
  onBehalf.roofing.safetySignoffs = [{ id: 'SF-OWNER-3', woId: 'WO-FIELD', date: today, name: 'Crew Three', role: 'Installer', signature: 'Crew Three', at: new Date().toISOString(), docs: ['Fall Protection Plan', 'Site Safety Plan'], onBehalf: { by: 'owner@test.local', party: 'Crew Co' } }, ...onBehalf.roofing.safetySignoffs];
  res = await call('owner', '/state', { method: 'PUT', body: { data: onBehalf, baseRev: pool3.rev, partial: false } });
  whole = await ownerState();
  check('owner can add a valid sign-off today', res.status === 200 && whole.data.roofing.safetySignoffs.some((x) => x.id === 'SF-OWNER-3' && x.name === 'Crew Three' && x.onBehalf?.by === 'owner@test.local'));
} catch (e) {
  check('no unexpected error', false, String(e && e.stack || e).slice(0, 600));
}
stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
