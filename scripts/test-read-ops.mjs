// How many storage calls one phone uses to open the office.
//
// A page open is: read the office without its big lists, then ask for the
// customers, the jobs and the invoices a page at a time. This test runs the real
// Worker code on a stand-in bucket that counts reads and lists, with an office
// holding 40 customers, 60 jobs, 20 invoices and 30 audit lines.
//
//   node scripts/test-read-ops.mjs
//
// "Before" is the same page open as build tb565 served it: every answer read
// every row of every list, so the test measures four full reads. "After" is the
// page open with the counts kept in the office record and one list read at a
// time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'ReadOpsTest2026';
/* A page open: one list per answer (the office, then three lists), and the
   records of the two lists that travel whole. */
/* A page open is one list call for each list it reads. The usage meter adds one
   write of its own for about every ten storage calls the office makes, so a
   window of five requests can carry one extra call. */

const loadWorker = async () => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-read-ops-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  const worker = await import(`${new URL(`file://${file}`).href}?t=${Date.now()}`);
  return worker.default;
};

const makeBucket = () => {
  const objects = new Map();
  /* A counts the calls the plan counts (writes and listings together); L counts
     the listings alone, which is what this test is about: a page open must list
     nothing at all. W counts the writes, so the meter's own write is visible. */
  const ops = { A: 0, B: 0, D: 0, L: 0, W: 0 };
  const view = (key) => {
    const held = objects.get(key);
    if (!held) return null;
    return {
      key,
      size: held.body.length,
      uploaded: held.at,
      httpMetadata: held.meta,
      text: async () => held.body,
      json: async () => JSON.parse(held.body),
      arrayBuffer: async () => new TextEncoder().encode(held.body).buffer,
      body: held.body,
    };
  };
  return {
    ops,
    objects,
    async get(key) {
      ops.B += 1;
      return view(key);
    },
    async put(key, body, options = {}) {
      ops.A += 1;
      ops.W += 1;
      const text = typeof body === 'string' ? body : String(body);
      objects.set(key, { body: text, meta: options.httpMetadata || {}, at: new Date() });
    },
    async delete(key) {
      ops.D += 1;
      objects.delete(key);
    },
    async list({ prefix = '', cursor, limit = 1000 } = {}) {
      ops.A += 1;
      ops.L += 1;
      const keys = [...objects.keys()].filter((key) => key.startsWith(prefix)).sort();
      const start = cursor ? Number(cursor) : 0;
      const page = keys.slice(start, start + limit);
      return {
        objects: page.map((key) => ({ key, size: objects.get(key).body.length, uploaded: objects.get(key).at })),
        truncated: start + limit < keys.length,
        cursor: start + limit < keys.length ? String(start + limit) : undefined,
      };
    },
  };
};

const bucket = makeBucket();
const env = {
  FILES: bucket,
  APP_ORIGIN: 'https://office.example',
  OWNER_EMAIL: OWNER,
  OWNER_PASSWORD: PASSWORD,
  ASSETS: { fetch: async () => new Response('<!doctype html><title>office</title>', { headers: { 'content-type': 'text/html' } }) },
};
const worker = await loadWorker();

let cookie = '';
const call = async (method, route, body) => {
  const request = new Request(`https://office.example${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const response = await worker.fetch(request, env, { waitUntil() {} });
  const set = response.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const text = await response.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = { raw: text.slice(0, 200) };
  }
  return { status: response.status, data };
};

const signIn = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);

/* A working office: enough records that a full read is expensive. */
const state = await call('GET', '/api/state');
assert.equal(state.status, 200, 'the office could not be read');
const customers = Array.from({ length: 40 }, (_, i) => ({ id: `C-${i + 1}`, name: `Customer ${i + 1}`, city: 'Calgary' }));
/* A busy year of jobs, so a page is a slice and not the whole list. */
const jobs = Array.from({ length: 300 }, (_, i) => ({ id: `WO-${String(i + 1).padStart(4, '0')}`, customerId: `C-${(i % 40) + 1}`, title: `Roof ${i + 1}`, status: 'Scheduled' }));
const invoices = Array.from({ length: 20 }, (_, i) => ({ id: `INV-${i + 1}`, customerId: `C-${i + 1}`, total: 1000 + i }));
const audit = Array.from({ length: 30 }, (_, i) => ({ id: `AUD-${i + 1}`, ref: `AUD-${i + 1}`, at: new Date(Date.now() - i * 60000).toISOString(), actor: 'Owner', action: 'Saved a job', subject: `WO-${i + 1}` }));
const seeded = {
  ...(state.data.data || {}),
  customers,
  invoices,
  audit,
  roofing: { ...((state.data.data || {}).roofing || {}), workOrders: jobs, contractors: [{ id: 'K-1', name: 'Crew One' }] },
  documents: [{ id: 'DOC-1', title: 'Terms' }],
  escrows: [{ id: 'ESC-1', label: 'Deposit' }],
  purchaseOrders: [{ id: 'PO-1', label: 'Shingles' }],
};
const save = await call('PUT', '/api/state', { baseRev: state.data.rev, data: seeded });
assert.equal(save.status, 200, `the office could not be filled: ${JSON.stringify(save.data).slice(0, 200)}`);
/* The first save moves the lists into rows and leaves the ids out; the second
   writes the ids of every row into the record, so a request can list nothing. */
const moved = await call('PUT', '/api/state', { baseRev: save.data.rev, data: seeded });
assert.equal(moved.status, 200, `the ids were not written: ${JSON.stringify(moved.data).slice(0, 200)}`);

const measure = async (label) => {
  /* "Before": the same page open as tb565 answered it. Each of its four answers
     read every row of every list, which a full read of the office measures. */
  const before = { A: bucket.ops.A, B: bucket.ops.B, L: bucket.ops.L, W: bucket.ops.W };
  for (let i = 0; i < 4; i += 1) {
    const full = await call('GET', '/api/state');
    assert.equal(full.status, 200, 'the office could not be read');
  }
  const oldCost = { A: bucket.ops.A - before.A, B: bucket.ops.B - before.B, L: bucket.ops.L - before.L, W: bucket.ops.W - before.W };

  const after = { A: bucket.ops.A, B: bucket.ops.B, L: bucket.ops.L, W: bucket.ops.W };
  const lean = await call('GET', '/api/state?lean=1');
  assert.equal(lean.status, 200, 'the office without its big lists could not be read');
  assert.equal(lean.data.lean, true, 'the answer is not the office without its big lists');
  assert.equal(lean.data.counts.customers, 40, `the customer count is wrong (${lean.data.counts.customers})`);
  assert.equal(lean.data.counts.workOrders, 300, `the job count is wrong (${lean.data.counts.workOrders})`);
  assert.equal(lean.data.counts.invoices, 20, `the invoice count is wrong (${lean.data.counts.invoices})`);
  assert.equal((lean.data.data.customers || []).length, 0, 'the lean answer still carries the customer list');
  assert.ok((lean.data.data.roofing?.workOrders || []).length === 0, 'the lean answer still carries the jobs');
  assert.equal((lean.data.data.documents || []).length, 1, 'the document room did not travel with the lean answer');
  const page = await call('GET', '/api/rows?collection=workOrders&limit=200');
  assert.equal(page.status, 200, 'the jobs page could not be read');
  assert.equal((page.data.rows || []).length, 200, `the jobs page has ${(page.data.rows || []).length} jobs, not 200`);
  assert.ok(page.data.next, 'the jobs page did not say where the next page starts');
  await call('GET', '/api/rows?collection=customers&limit=200');
  await call('GET', '/api/rows?collection=invoices&limit=200');
  const newCost = { A: bucket.ops.A - after.A, B: bucket.ops.B - after.B, L: bucket.ops.L - after.L, W: bucket.ops.W - after.W };
  /* The second page of jobs is a separate look, not part of one page open. */
  const second = await call('GET', `/api/rows?collection=workOrders&limit=200&after=${encodeURIComponent(page.data.next)}`);
  assert.equal((second.data.rows || []).length, 100, `the second jobs page has ${(second.data.rows || []).length} jobs, not 100`);
  assert.equal(second.data.next, null, 'the second jobs page claims another page');
  const firstIds = (page.data.rows || []).map((row) => row.id);
  const secondIds = (second.data.rows || []).map((row) => row.id);
  assert.equal(new Set([...firstIds, ...secondIds]).size, 300, 'the two pages do not hold all 300 jobs once');

  console.log(`${label} office (${customers.length} customers, ${jobs.length} jobs, ${invoices.length} invoices, ${audit.length} audit lines)`);
  console.log(`  four full reads of the office: ${oldCost.L} list calls, ${oldCost.B} record reads`);
  console.log(`  a page open (four requests):   ${newCost.L} list calls, ${newCost.B} record reads`);
  /* Every request writes its own counts to the day file, once, so four requests
     write four times: that is the price of an exact meter, and it is counted. */
  console.log(`  the meter's own write:         ${newCost.W} writes for four requests`);
  return { oldCost, newCost };
};

const { oldCost, newCost } = await measure('A page open on a');

fs.rmSync(path.join(ROOT, 'tmp', `worker-read-ops-${process.pid}.mjs`), { force: true });
assert.equal(newCost.L, 0, `a page open makes ${newCost.L} list calls, not none`);
assert.ok(oldCost.L <= 4, `four full reads of the office make ${oldCost.L} list calls`);
assert.ok(newCost.B < oldCost.B / 2, `a page open reads ${newCost.B} records, not much less than ${oldCost.B}`);
console.log(`a page open reads ${Math.round((1 - newCost.B / oldCost.B) * 100)}% fewer records than before`);
console.log('page open cost passed');
