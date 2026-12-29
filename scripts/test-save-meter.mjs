// What a save leaves behind for the usage meter.
//
// A save folded its counts into the office record it writes, but the record write
// itself was counted at the storage, so one count stayed in memory. The page view
// after the save wrote the meter file to place it, and the day's calls paid for a
// third write on every save. The save now counts its own record write in the
// counts it carries, so nothing is left waiting.
//
//   node scripts/test-save-meter.mjs
//
// A pass means: a one-record save writes the storage twice (the record and the
// office record), the record's folded counts include both writes, and the page
// view after the save writes no meter file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'SaveMeter2027';

const pathToUrl = (file) => new URL(`file://${file}`).href;

const loadCopy = async () => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-save-meter-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  return { file, worker: (await import(`${pathToUrl(file)}?copy=${Date.now()}`)).default };
};

/* A bucket that behaves like R2. Writes, listings and deletes are the calls the
   host counts; the day's counts file is recorded on its own so the test can say
   whether a request wrote the meter. */
const dayPuts = [];
const objects = new Map();
const makeBucket = () => {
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
const call = async (method, route, body) => {
  const request = new Request(`https://office.example${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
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
const settle = async () => {
  await Promise.all(waits.map((work) => Promise.resolve(work).catch(() => false)));
  waits = [];
};
/* The whole list is sent, so the office sees one new customer and leaves the ones
   it already holds alone: one record changed, not a record added and one dropped. */
const saveCustomers = async (baseRev, list) => {
  const answer = await call('PUT', '/api/state', { baseRev, partial: true, data: { customers: list } });
  await settle();
  return answer;
};

const signIn = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);
await settle();

/* The first save of the day also takes the hourly copy and trims the trail, so a
   second save is the one to measure: one record, one office record. */
const probeA = { id: 'C-Probe-A', name: 'Probe A' };
const probeB = { id: 'C-Probe-B', name: 'Probe B' };
const first = await saveCustomers(0, [probeA]);
assert.equal(first.status, 200, `the first save answered ${first.status}: ${JSON.stringify(first.data).slice(0, 200)}`);
const opened = await call('GET', '/api/state');
assert.equal(opened.status, 200, `the office could not be read: ${opened.status}`);

const before = dayPuts.length;
const saved = await saveCustomers(opened.data.rev, [probeA, probeB]);
assert.equal(saved.status, 200, `the save answered ${saved.status}: ${JSON.stringify(saved.data).slice(0, 200)}`);
console.log(`a one-record save reports ${saved.data.writes} storage writes`);
assert.equal(saved.data.writes, 2, `a one-record save reports ${saved.data.writes} writes, not two`);

/* The page views after the save: one used to write the meter file to place the one
   count the save left in memory. Three are read, so a count that arrives a request
   late is still seen. */
const afterSave = dayPuts.length;
for (let i = 0; i < 3; i += 1) {
  const view = await call('GET', '/api/me');
  await settle();
  assert.equal(view.status, 200, `a page view answered ${view.status}`);
}
const spent = dayPuts.length - afterSave;
console.log(`three page views after the save wrote the meter ${spent} times`);
assert.equal(spent, 0, `the page views after the save wrote the meter ${spent} times, not zero`);
assert.ok(before >= 1, 'the save wrote no meter file at all, so the test cannot tell');

/* The save's own counts are in the record it wrote: two writes, and its request. */
const record = JSON.parse(objects.get('office/store.json').body);
const today = new Date().toISOString().slice(0, 10);
const folded = record.usage && record.usage.days ? record.usage.days[today] : null;
assert.ok(folded, 'the save folded no counts into the office record');
console.log(`the office record holds ${folded.writes} writes and ${folded.requests} request from the save`);
assert.ok(Number(folded.writes) >= 2, `the office record holds ${folded.writes} writes of the two the save made`);

/* Nothing was lost: the meter still adds up when it is read. */
const panel = await call('GET', '/api/usage');
await settle();
assert.equal(panel.status, 200, `the meter answered ${panel.status}`);
assert.ok(panel.data.today.writes >= 2, `the meter shows ${panel.data.today.writes} writes`);
console.log(`the meter shows ${panel.data.today.writes} storage writes today, and the page after a save costs none`);

fs.rmSync(copyFile, { force: true });
console.log('save meter passed: a save costs two storage writes and leaves nothing for the meter');
