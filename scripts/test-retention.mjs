// Retention rules (B2): the owner sets how long each kind of record is kept and
// the office removes records past the rule on a schedule.
//
//   node scripts/test-retention.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, utimesSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  RETENTION_TYPES, retentionDate, cleanRetentionInput, scrubPhotoRefs, applyRetention, planRetention,
} from '../shared/retention.js';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
};

/* 1. The rules on their own. */
check('a bare year reads as 1 January of that year', retentionDate({ since: '2020' }) === Date.parse('2020-01-01T00:00:00.000Z'));
check('a record with no date has no age', Number.isNaN(retentionDate({ id: 'X' })));
check('createdAt is read before updatedAt', retentionDate({ createdAt: '2020-01-01', updatedAt: '2026-12-29' }) === Date.parse('2020-01-01T00:00:00.000Z'));
check('a clean set of rules is accepted', cleanRetentionInput({ customers: 365, jobs: 0, invoices: 2200, documents: 365, photos: 365 }).ok === true);
check('customers below 30 days are refused', cleanRetentionInput({ customers: 10 }).ok === false && /at least 30/.test(cleanRetentionInput({ customers: 10 }).error));
check('invoices below 2200 days are refused', cleanRetentionInput({ invoices: 365 }).ok === false && /at least 2200/.test(cleanRetentionInput({ invoices: 365 }).error));
check('negative and fractional days are refused', !cleanRetentionInput({ jobs: -1 }).ok && !cleanRetentionInput({ jobs: 1.5 }).ok);
check('a huge number of days is refused', !cleanRetentionInput({ photos: 40000 }).ok);
check('missing kinds read as kept', cleanRetentionInput({ customers: 30 }).ok && cleanRetentionInput({ customers: 30 }).days.jobs === 0);
const scrubbed = scrubPhotoRefs({ a: '/api/photo/p-aaaaaaaaaaaaaaaaaaaaaaaa.png', b: ['/api/photo/p-aaaaaaaaaaaaaaaaaaaaaaaa.png', 'keep'], c: 'x' }, new Set(['p-aaaaaaaaaaaaaaaaaaaaaaaa.png']));
check('a removed photo link is cleared from records and other fields stay', scrubbed.a === undefined && scrubbed.b.length === 1 && scrubbed.b[0] === 'keep' && scrubbed.c === 'x');
check('a rule set to 0 removes nothing', planRetention({ workspace: { customers: [{ id: 'C', createdAt: '2000-01-01' }] }, now: Date.now() }).total === 0);
{
  const fake = (retention) => {
    const doc = { rev: 0, workspace: { retention, customers: [] } };
    return { doc, read: async () => doc, update: async (fn) => { fn(doc); } };
  };
  const today = await applyRetention({ store: fake({ days: { customers: 365 }, lastRunAt: new Date().toISOString() }), now: Date.now() });
  check('the daily schedule skips a day that already ran', today.ran === false && today.reason === 'done-today', JSON.stringify(today));
  const fresh = fake({ days: { customers: 365 }, lastRunAt: '2020-01-01T00:00:00.000Z' });
  const ran = await applyRetention({ store: fresh, now: Date.now() });
  check('the daily schedule runs once a day when records are due', ran.ran === true && ran.total === 0 && fresh.doc.workspace.retention.lastRunAt.slice(0, 10) === new Date().toISOString().slice(0, 10), JSON.stringify(ran));
  const off = await applyRetention({ store: fake({ days: {} }), now: Date.now() });
  check('with every rule off the sweep does nothing', off.ran === false && off.reason === 'off');
}

/* 2. The office routes and the real deletion. */
const PORT = 3249;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-retention-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'Retention2026pass!';
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';
const OLD = '2020-01-01T00:00:00.000Z';
const MID = '2022-06-01T00:00:00.000Z';
const NOW = new Date().toISOString();

mkdirSync(DIR, { recursive: true });
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');

const call = async (cookie, path, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (cookie) headers.cookie = cookie;
  if (options.body && !headers['content-type']) headers['content-type'] = 'application/json';
  const res = await fetch(`${LOCAL}api${path}`, { method: options.method || (options.body ? 'POST' : 'GET'), headers, body: options.body ? JSON.stringify(options.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  return { res, set, data, text };
};
const cookieFrom = (set) => set.map((c) => c.split(';')[0]).join('; ');

const signIn = await call(null, '/login', { body: { email: OWNER, password: PASSWORD } });
assert.equal(signIn.res.status, 200, `owner sign-in answered ${signIn.res.status}`);
const owner = cookieFrom(signIn.set);

/* Put old, middle-aged, new and undated records in. */
const read = await call(owner, '/state');
const state = read.data;
const data = state.data;
data.customers = [
  ...(Array.isArray(data.customers) ? data.customers : []),
  { id: 'C-RET-OLD', name: 'Old Customer', email: 'old.customer@example.com', createdAt: OLD },
  { id: 'C-RET-NEW', name: 'New Customer', email: 'new.customer@example.com', createdAt: NOW },
  { id: 'C-RET-UNDATED', name: 'Undated Customer', email: 'undated.customer@example.com' },
];
data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
data.roofing.workOrders = [
  ...(Array.isArray(data.roofing.workOrders) ? data.roofing.workOrders : []),
  { id: 'WO-RET-OLD', customer: 'Old Customer', status: 'closed', createdAt: OLD },
  { id: 'WO-RET-NEW', customer: 'New Customer', status: 'open', createdAt: NOW, photo: `data:image/png;base64,${PNG_B64}` },
  { id: 'WO-RET-UNDATED', customer: 'Undated Customer', status: 'open' },
];
data.roofing.documents = [
  ...(Array.isArray(data.roofing.documents) ? data.roofing.documents : []),
  { id: 'DOC-RET-OLD', name: 'Old Document', createdAt: OLD },
  { id: 'DOC-RET-NEW', name: 'New Document', createdAt: NOW },
];
data.invoices = [
  ...(Array.isArray(data.invoices) ? data.invoices : []),
  { id: 'INV-RET-OLD', invoiceNumber: 'OLD-1', customer: 'Old Customer', date: '2018-01-01', amount: 100 },
  { id: 'INV-RET-MID', invoiceNumber: 'MID-1', customer: 'New Customer', date: MID, amount: 200 },
  { id: 'INV-RET-NEW', invoiceNumber: 'NEW-1', customer: 'New Customer', date: NOW, amount: 300 },
];
const saved = await call(owner, '/state', { method: 'PUT', body: { baseRev: state.rev, data } });
assert.equal(saved.res.status, 200, `the save answered ${saved.res.status}`);
const afterSave = (await call(owner, '/state')).data;
const newJob = afterSave.data.roofing.workOrders.find((w) => w.id === 'WO-RET-NEW');
const photoSrc = String((newJob && newJob.photo) || '');
assert.match(photoSrc, /^\/api\/photo\/p-[a-f0-9]{24}\.png$/, `the picture was not moved into the photo store: ${photoSrc}`);
const photoKey = photoSrc.split('/').pop();
const photoPath = `${DIR}/photos/${photoKey}`;
assert.ok(existsSync(photoPath), 'the photo file is not on disk');
utimesSync(photoPath, new Date(OLD), new Date(OLD));

/* The rules start off. */
let r = await call(owner, '/retention');
check('rules start off with five kinds and counts on file', r.res.status === 200 && r.data?.ok && RETENTION_TYPES.every((t) => r.data.days[t.key] === 0) && r.data.types?.length === 5 && r.data.counts.customers >= 3 && r.data.counts.jobs >= 3 && r.data.counts.invoices >= 3 && r.data.counts.documents >= 2 && r.data.counts.photos === 1, `${r.res.status} ${JSON.stringify(r.data?.counts || r.data)}`);
check('no record shows as past a rule while the rules are off', Object.values(r.data.expired || {}).every((n) => n === 0));

for (const [bad, label] of [
  [{ customers: 10 }, 'customers below 30 days'],
  [{ invoices: 365 }, 'invoices below 2200 days'],
  [{ jobs: -5 }, 'negative days'],
  [{ jobs: 1.5 }, 'fractional days'],
  [{ photos: 40000 }, 'too many days'],
]) {
  r = await call(owner, '/retention', { body: { rules: bad } });
  check(`${label} refused`, r.res.status === 400 && Boolean(r.data?.error), `${r.res.status} ${r.data?.error || ''}`);
}
r = await call(owner, '/retention');
check('refused rules changed nothing', RETENTION_TYPES.every((t) => r.data.days[t.key] === 0));

/* Only an administrator. */
const made = await call(owner, '/team/password', { body: { email: 'sales@test.local', name: 'Sales', password: 'SalesRet2026!', role: 'sales' } });
assert.equal(made.res.status, 200);
const salesIn = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesRet2026!' } });
assert.equal(salesIn.res.status, 200);
const sales = cookieFrom(salesIn.set);
r = await call(null, '/retention');
check('signed-out people cannot read the retention rules', r.res.status === 403, `${r.res.status}`);
r = await call(sales, '/retention');
check('sales cannot read the retention rules', r.res.status === 403, `${r.res.status}`);
r = await call(sales, '/retention', { body: { rules: { customers: 30 } } });
check('sales cannot set the retention rules', r.res.status === 403, `${r.res.status}`);
r = await call(sales, '/retention/run', { method: 'POST', body: {} });
check('sales cannot run the retention sweep', r.res.status === 403, `${r.res.status}`);

/* Save the rules. */
const RULES = { customers: 365, jobs: 365, invoices: 2200, documents: 365, photos: 365 };
r = await call(owner, '/retention', { body: { rules: RULES } });
check('owner saves retention rules', r.res.status === 200 && RETENTION_TYPES.every((t) => r.data.days[t.key] === RULES[t.key]), `${r.res.status} ${JSON.stringify(r.data)}`);
const trail1 = await call(owner, '/audit/trail');
check('the change is in the audit trail', /Retention rules changed/.test(trail1.text) && /Customers 365 days/.test(trail1.text) && /Invoices 2200 days/.test(trail1.text));
{
  /* A device saving its own copy of the office must not wipe the owner's rules. */
  const before = (await call(owner, '/state')).data;
  const copy = JSON.parse(JSON.stringify(before.data));
  delete copy.retention;
  const put = await call(owner, '/state', { method: 'PUT', body: { baseRev: before.rev, data: copy } });
  r = await call(owner, '/retention');
  check('a device save of the office cannot wipe the retention rules', put.res.status === 200 && r.data.days.customers === 365 && r.data.days.invoices === 2200, `${put.res.status} ${JSON.stringify(r.data.days)}`);
}
r = await call(owner, '/retention');
check('the preview names what each rule would remove', r.data.days.customers === 365 && r.data.expired.customers >= 1 && r.data.expired.jobs >= 1 && r.data.expired.invoices >= 1 && r.data.expired.documents >= 1 && r.data.expired.photos === 1, JSON.stringify(r.data.expired));

/* Run the check. */
r = await call(owner, '/retention/run', { method: 'POST', body: {} });
check('the run removes the old records', r.res.status === 200 && r.data?.ok && r.data.total >= 5 && r.data.counts.customers >= 1 && r.data.counts.jobs >= 1 && r.data.counts.invoices >= 1 && r.data.counts.documents >= 1 && r.data.counts.photos === 1, `${r.res.status} ${JSON.stringify(r.data)}`);
const after = (await call(owner, '/state')).data;
const ids = (list) => (Array.isArray(list) ? list : []).map((x) => x && x.id);
check('the old customer is gone and new and undated customers stay', !ids(after.data.customers).includes('C-RET-OLD') && ids(after.data.customers).includes('C-RET-NEW') && ids(after.data.customers).includes('C-RET-UNDATED'));
check('the old job is gone and new and undated jobs stay', !ids(after.data.roofing.workOrders).includes('WO-RET-OLD') && ids(after.data.roofing.workOrders).includes('WO-RET-NEW') && ids(after.data.roofing.workOrders).includes('WO-RET-UNDATED'));
check('invoices inside six years stay; the 8-year-old invoice goes', !ids(after.data.invoices).includes('INV-RET-OLD') && ids(after.data.invoices).includes('INV-RET-MID') && ids(after.data.invoices).includes('INV-RET-NEW'));
check('the old document is gone and the new one stays', !ids(after.data.roofing.documents).includes('DOC-RET-OLD') && ids(after.data.roofing.documents).includes('DOC-RET-NEW'));
const keptJob = after.data.roofing.workOrders.find((w) => w.id === 'WO-RET-NEW');
check('the link to the removed photo is cleared from the job', keptJob && !keptJob.photo, JSON.stringify(keptJob && keptJob.photo));
check('the old photo file is deleted from the photo store', !existsSync(photoPath));
const gonePhoto = await fetch(`${LOCAL}api/photo/${photoKey}`);
check('the old photo address no longer answers', gonePhoto.status === 404, `${gonePhoto.status}`);
const trail2 = await call(owner, '/audit/trail');
const runLines = (trail2.text.match(/Retention run finished/g) || []).length;
check('the run with removals is in the audit trail once', runLines === 1 && /Customers 1/.test(trail2.text) && /Photos 1/.test(trail2.text), `lines=${runLines}`);
r = await call(owner, '/retention');
check('the card reports the last run and nothing left past a rule', Boolean(r.data.lastRunAt) && r.data.expired.customers === 0 && r.data.expired.jobs === 0 && r.data.expired.invoices === 0 && r.data.expired.documents === 0 && r.data.expired.photos === 0, JSON.stringify({ expired: r.data.expired, lastRun: r.data.lastRun }));
r = await call(owner, '/audit/verify');
const verifyText = r.text || '';
check('the audit trail still checks out after the run', r.res.status === 200 && (/ok":true/.test(verifyText) || /"ok": true/.test(verifyText)), `${r.res.status} ${verifyText.slice(0, 120)}`);

/* A second run finds nothing and writes no second audit line. */
r = await call(owner, '/retention/run', { method: 'POST', body: {} });
check('a second run removes nothing', r.res.status === 200 && r.data?.ok && r.data.total === 0, JSON.stringify(r.data));
const trail3 = await call(owner, '/audit/trail');
check('a run with nothing to remove writes no audit line', (trail3.text.match(/Retention run finished/g) || []).length === 1);

console.log(fails ? `RETENTION_FAILS ${fails}` : 'RETENTION_FAILS 0');
stop();
process.exit(fails ? 1 : 0);
