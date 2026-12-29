// What a page view costs the meter.
//
// Every request used to write the day's counts file, so opening the office wrote
// the storage once for each request the page made, even when the page only read.
// On the free plan that is 5,000 calls a day, and the meter alone could spend it.
// A plain page view now waits in memory until twenty have gathered, and a write,
// a listing or a delete still writes at once, because that is the cost the panel
// is there to watch.
//
//   node scripts/test-usage-batch.mjs
//
// A pass means: nineteen page views write nothing, the twentieth writes once and
// carries all twenty, the meter shows every page view when someone reads it, and
// the storage calls are still counted as they happen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'UsageBatch2027';
const PLAIN = 20;

const pathToUrl = (file) => new URL(`file://${file}`).href;

/* The Worker is written as a page bundle and imports its share page as text, which
   Node cannot do, so that import is cut out of the copy. Everything else is the
   file that ships. */
const loadCopy = async () => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-usage-batch-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  return { file, worker: (await import(`${pathToUrl(file)}?copy=${Date.now()}`)).default };
};

/* A bucket that behaves like R2. Every put to a day's counts file is recorded, so
   the test can say exactly how many storage writes the meter made. */
const dayPuts = [];
const makeBucket = () => {
  const objects = new Map();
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
    };
  };
  return {
    objects,
    async get(key) {
      return view(key);
    },
    async put(key, body, options = {}) {
      const text = typeof body === 'string' ? body : String(body);
      objects.set(key, { body: text, meta: options.httpMetadata || {}, at: new Date() });
      if (key.startsWith('office/usage/')) dayPuts.push({ key, row: JSON.parse(text) });
      return { key };
    },
    async delete(key) {
      objects.delete(key);
    },
    async list({ prefix = '', cursor, limit = 1000 } = {}) {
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
    fetch: async () => new Response('<!doctype html><title>office</title>', { headers: { 'content-type': 'text/html' } }),
  },
};

const { file: copyFile, worker } = await loadCopy();

let cookie = '';
let waits = [];
let sent = 0;
const call = async (method, route, body) => {
  const request = new Request(`https://office.example${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  sent += 1;
  const ctx = { waitUntil: (work) => waits.push(work) };
  const response = await worker.fetch(request, env, ctx);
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
/* The counts are written after the answer, so each test step lets that work run. */
const settle = async () => {
  await Promise.all(waits.map((work) => Promise.resolve(work).catch(() => false)));
  waits = [];
};

/* A page view: a read of the office that costs no storage write, listing or delete. */
const view = async () => {
  const answer = await call('GET', '/api/me');
  assert.equal(answer.status, 200, `a page view answered ${answer.status}`);
  await settle();
};

const signIn = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);
await settle();
assert.ok(dayPuts.length >= 1, 'the sign-in did not write the meter, so the test cannot tell');

/* One page view settles anything the sign-in left waiting: a storage call is
   written by the request after it, never by the one that made it. */
await view();

/* Nineteen page views: nothing is worth a write yet. */
const before = dayPuts.length;
for (let i = 0; i < PLAIN - 1; i += 1) await view();
const afterNineteen = dayPuts.length - before;
console.log(`${PLAIN - 1} page views wrote the meter ${afterNineteen} times`);
assert.equal(afterNineteen, 0, `${PLAIN - 1} page views still wrote the meter ${afterNineteen} times`);

/* The twentieth carries all twenty. */
const requestsBefore = dayPuts[dayPuts.length - 1].row.requests;
await view();
const afterTwenty = dayPuts.length - before;
console.log(`${PLAIN} page views wrote the meter ${afterTwenty} times`);
assert.equal(afterTwenty, 1, `the twentieth page view wrote the meter ${afterTwenty} times, not once`);
const carried = dayPuts[dayPuts.length - 1].row.requests - requestsBefore;
console.log(`that one write carried ${carried} page views`);
assert.ok(carried >= PLAIN, `the write carried ${carried} page views, not ${PLAIN}`);

/* Reading the meter writes what is waiting, so a person never sees a stale figure. */
const firstPanel = await call('GET', '/api/usage');
await settle();
assert.equal(firstPanel.status, 200, `the meter answered ${firstPanel.status}`);
assert.equal(firstPanel.data.counting.plainBatch, PLAIN, 'the screen is not told the batch size');
const shownBefore = firstPanel.data.today.requests;
assert.ok(shownBefore >= PLAIN + 1, `the meter showed ${shownBefore} requests of ${PLAIN + 1} sent`);

/* A few more views, then the meter again: still nothing written until it is read. */
const heldWrites = dayPuts.length;
for (let i = 0; i < 5; i += 1) await view();
assert.equal(dayPuts.length, heldWrites, 'five page views wrote the meter');
const secondPanel = await call('GET', '/api/usage');
await settle();
console.log(`the meter shows every page view when it is read: ${shownBefore} then ${secondPanel.data.today.requests}`);
assert.ok(secondPanel.data.today.requests >= shownBefore + 5, 'reading the meter lost page views');

/* Storage calls are still counted as they happen, and they are exact. */
const storage = secondPanel.data.today;
console.log(`storage calls counted today: ${storage.storage} (${storage.writes} writes, ${storage.lists} lists, ${storage.deletes} deletes)`);
assert.ok(storage.writes > 0, 'the meter counted no storage writes');
assert.ok(storage.storage >= storage.writes, 'the storage total is less than its writes');

/* Nothing is invented: the day file holds no more requests than were sent. */
const last = dayPuts[dayPuts.length - 1].row;
assert.ok(last.requests <= sent, `the meter counted ${last.requests} requests of ${sent} sent`);

fs.rmSync(copyFile, { force: true });
console.log(`usage batch passed: ${PLAIN} page views cost one storage write, not ${PLAIN}`);
