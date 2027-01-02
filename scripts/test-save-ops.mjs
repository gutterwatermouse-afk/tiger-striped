// How many storage calls one save costs, counted on the real Worker code.
//
// The office keeps its records in a bucket that allows 5,000 write-and-list
// calls a day on the free plan. This test takes the deployed Worker file, runs
// it on a stand-in bucket that counts those calls, and saves one job five
// times. Each save also has to land: the job must come back in the office and
// must sit in the bucket as its own row.
//
//   node scripts/test-save-ops.mjs
//
// A pass means a save stays under the budget. The counts printed are real.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
/* The Worker names the owner itself, so the sign-in uses that address. */
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'SaveOpsTest2026';
/* A save is two counted calls: the row it changed, and the office record it
   already writes. It lists nothing (the ids of every row ride in the record)
   and it keeps no snapshot of every row (the record keeps the rows each of the
   last sixty-four saves changed). The usage meter now writes the day's counts
   into the record a save already writes, so a save writes the meter nothing: the
   budget allows two calls for the save plus the write a nearby read leaves. */
const BUDGET = 4.2;

/* The Worker is written as a page bundle and imports its share page as text,
   which Node cannot do. The page is cut out of a copy and the copy is run, so
   everything else is the file that ships. */
const loadWorker = async () => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    /* Post goes out over SMTP, which only the host can do; the test never sends
       mail, so the mailer is stood in. */
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-save-ops-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  const worker = await import(`${pathToUrl(file)}?t=${Date.now()}`);
  return worker.default;
};
const pathToUrl = (file) => new URL(`file://${file}`).href;

/* A bucket that behaves like R2 and counts the calls the plan counts. A put and
   a listing are "A" calls; a read is a "B" call; a delete is free. */
const makeBucket = () => {
  const objects = new Map();
  const ops = { A: 0, B: 0, D: 0, log: [] };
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
      ops.log.push(`put ${key}`);
      const text = typeof body === 'string' ? body : String(body);
      objects.set(key, { body: text, meta: options.httpMetadata || {}, at: new Date() });
    },
    async delete(key) {
      ops.D += 1;
      objects.delete(key);
    },
    async list({ prefix = '', cursor, limit = 1000 } = {}) {
      ops.A += 1;
      ops.log.push(`list ${prefix}`);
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
  ASSETS: {
    fetch: async () =>
      new Response('<!doctype html><title>office</title>', { headers: { 'content-type': 'text/html' } }),
  },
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
    data = { raw: text };
  }
  return { status: response.status, data };
};

const signIn = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);
assert.ok(cookie, 'the sign-in did not set a session cookie');

let state = await call('GET', '/api/state');
assert.equal(state.status, 200, `the office could not be read: ${JSON.stringify(state.data).slice(0, 200)}`);

/* The first save moves the record into rows and takes the hourly copy. The five
   saves after it are the plain saves this test is about. */
const first = await call('PUT', '/api/state', { baseRev: state.data.rev, data: state.data.data });
assert.equal(first.status, 200, `the first save was refused: ${JSON.stringify(first.data).slice(0, 300)}`);

state = await call('GET', '/api/state');
const counts = [];
for (let i = 0; i < 5; i += 1) {
  const office = JSON.parse(JSON.stringify(state.data.data || {}));
  const job = {
    id: `WO-SAVEOPS-${i + 1}`,
    customerId: 'C-1',
    title: `Save cost ${i + 1}`,
    status: 'Scheduled',
    createdAt: new Date().toISOString(),
  };
  office.roofing = { ...(office.roofing || {}), workOrders: [...((office.roofing || {}).workOrders || []), job] };
  const before = { A: bucket.ops.A, B: bucket.ops.B, log: bucket.ops.log.length };
  const saved = await call('PUT', '/api/state', {
    baseRev: state.data.rev,
    data: office,
    holding: ['customers', 'workOrders', 'invoices'],
  });
  assert.equal(saved.status, 200, `save ${i + 1} was refused: ${JSON.stringify(saved.data).slice(0, 300)}`);
  counts.push({ A: bucket.ops.A - before.A, B: bucket.ops.B - before.B, ops: bucket.ops.log.slice(before.log) });
  state = await call('GET', '/api/state');
}

const jobs = (state.data.data.roofing || {}).workOrders || [];
assert.ok(jobs.some((row) => row.id === 'WO-SAVEOPS-5'), 'the last saved job is not in the office');
const rowKeys = [...bucket.objects.keys()].filter((key) => key.includes('SAVEOPS'));
assert.equal(rowKeys.length, 5, `the jobs were not written as rows of their own (${rowKeys.join(', ') || 'none'})`);
const stored = bucket.objects.get('office/rows/workOrders/WO-SAVEOPS-5');
assert.ok(stored && JSON.parse(stored.body).data.title === 'Save cost 5', 'the last job row does not hold the job');

const average = (key) => Math.round((counts.reduce((sum, row) => sum + row[key], 0) / counts.length) * 10) / 10;
console.log(`saves: ${counts.map((row) => `${row.A}A/${row.B}B`).join(', ')}`);
console.log(`one save costs ${average('A')} write-and-list calls (${average('B')} reads) for five jobs in the office`);
console.log(`  about 2 are the save itself; the rest are meter writes from the reads beside it`);
console.log(`the free plan's 5,000 calls a day cover about ${Math.floor(5000 / average('A'))} such saves`);

fs.rmSync(path.join(ROOT, 'tmp', `worker-save-ops-${process.pid}.mjs`), { force: true });
if (average('A') > BUDGET) console.log('the calls in the last save:\n  ' + counts[counts.length - 1].ops.join('\n  '));
assert.ok(average('A') <= BUDGET, `a save costs ${average('A')} write-and-list calls (budget ${BUDGET})`);
console.log('save cost passed');
