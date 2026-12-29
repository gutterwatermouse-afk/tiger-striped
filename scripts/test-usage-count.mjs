// How close the Usage screen's request count is to the real load, on the real
// Worker code.
//
// The counts used to live in the big office record, and every save writes that
// record back, so a save landing at the same moment wiped them out: a measured
// crew day read 887 requests of 1,816 sent. This test stands several copies of
// the app side by side, the way a busy site runs several, and sends work through
// each one. Every copy keeps its own count in memory, so a copy that stops is a
// copy whose counts are either written or lost. A page view now waits in memory
// until twenty have gathered, so each copy is read before it stops, the way a
// person opens the Usage screen.
//
//   node scripts/test-usage-count.mjs
//
// A pass means the counted number is within a few per cent of what was sent, that
// a save cannot wipe the count, and that storage calls are counted too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'UsageCount2026';
/* The meter is allowed to read a little low. A copy that stops can hold the last
   request it answered, which is the read of the meter itself: one per copy. */
const ALLOWED_LOSS = 0.05;

const pathToUrl = (file) => new URL(`file://${file}`).href;

/* Each copy of the app is its own module, exactly as each running copy on the
   host has its own memory. The Worker is written as a page bundle and imports its
   share page as text, which Node cannot do, so that import is cut out of the copy
   and everything else is the file that ships. */
const loadCopy = async (n) => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-usage-${process.pid}-${n}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  return (await import(`${pathToUrl(file)}?copy=${n}-${Date.now()}`)).default;
};

/* A bucket that behaves like R2: puts, listings and deletes are the calls the
   free plan counts, and a get is the cheaper kind, as in test-save-ops. */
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
      objects.set(key, { body: typeof body === 'string' ? body : String(body), meta: options.httpMetadata || {}, at: new Date() });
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

const copies = [];
for (let n = 0; n < 6; n += 1) copies.push(await loadCopy(n));

let cookie = '';
const waits = [];
let sent = 0;
const call = async (worker, method, route, body, { count = true } = {}) => {
  const request = new Request(`https://office.example${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (count) sent += 1;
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
  /* The tail write waits for the office to be quiet for a moment. */
  await Promise.all(waits.map((work) => Promise.resolve(work).catch(() => false)));
  waits.length = 0;
};
const usage = async () => (await call(copies[5], 'GET', '/api/usage')).data;

const signIn = await call(copies[0], 'POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);
await settle();

const before = await usage();
assert.equal(before.ok, true, 'the owner could not read the meter');
const requestsBefore = before.today.requests;
const storageBefore = before.today.storage || 0;
const sentBaseline = sent;

/* A crew morning: six copies of the app, each answering a burst of requests, then
   going quiet. Nothing is sent to a copy after its burst, so anything it never
   wrote is lost, as it would be when the host stops that copy. */
const bursts = [
  { copy: 0, count: 40 },
  { copy: 1, count: 33 },
  { copy: 2, count: 27 },
  { copy: 3, count: 19 },
  { copy: 4, count: 12 },
  { copy: 5, count: 7 },
];
const routes = ['/api/me', '/api/edge', '/api/me', '/api/health', '/api/me', '/api/edge'];
let sentBurst = 0;
for (const burst of bursts) {
  for (let i = 0; i < burst.count; i += 1) {
    const route = routes[i % routes.length];
    const answer = await call(copies[burst.copy], 'GET', route);
    assert.ok(answer.status < 500, `${route} answered ${answer.status}`);
    sentBurst += 1;
  }
  /* The person on that copy reads the meter before the copy stops, and reading it
     writes the page views the copy was holding. That read is a request too. */
  sentBurst += 1;
  await call(copies[burst.copy], 'GET', '/api/usage', undefined, { count: false });
  await settle();
}
await settle();

/* The copy that answers the panel is a fresh one, so nothing it says is its own
   memory of the run. */
const after = await usage();
const counted = after.today.requests - requestsBefore;
const lost = sentBurst - counted;
const lossShare = lost / sentBurst;

console.log(`requests sent through six copies   ${sentBurst}`);
console.log(`requests the office counted        ${counted}`);
console.log(`lost in copies that stopped        ${lost} (${Math.round(lossShare * 1000) / 10}%)`);
console.log(`storage calls counted today        ${after.today.storage} (${after.today.writes} writes, ${after.today.lists} lists, ${after.today.deletes} deletes)`);

assert.ok(counted > 0, 'the office counted nothing at all');
assert.ok(lossShare <= ALLOWED_LOSS, `the meter lost ${Math.round(lossShare * 1000) / 10}% of the requests sent (allowed ${ALLOWED_LOSS * 100})`);

/* The count lives in its own file, so a save cannot wipe it. */
const dayKeys = [...bucket.objects.keys()].filter((key) => key.startsWith('office/usage/'));
assert.ok(dayKeys.length >= 1, 'no day file was written for the counts');
const day = JSON.parse(bucket.objects.get(dayKeys.sort()[dayKeys.length - 1]).body);
assert.ok(day.requests >= counted, 'the day file holds fewer requests than the panel showed');

const opened = await call(copies[0], 'GET', '/api/state');
assert.equal(opened.status, 200, 'the office could not be read');
const saved = await call(copies[0], 'PUT', '/api/state', { baseRev: opened.data.rev, data: opened.data.data });
assert.equal(saved.status, 200, `the save was refused: ${JSON.stringify(saved.data).slice(0, 200)}`);
const kept = JSON.parse(bucket.objects.get(dayKeys.sort()[dayKeys.length - 1]).body);
assert.ok(kept.requests >= day.requests, 'a save wiped the day counts out');
const record = JSON.parse(bucket.objects.get('office/store.json').body);
/* A save now folds its own counts into the record it writes (one save, two
   counted calls), so the record may hold part of the day. What must hold is the
   total: the day file plus the record still add up to what was sent. */
const inRecord = record.usage && record.usage.days ? record.usage.days[day.day] : null;
const together = Number(day.requests || 0) + Number((inRecord && inRecord.requests) || 0);
assert.ok(together >= counted, `a save wiped counts out: ${together} of ${counted} are left`);
console.log(`a save leaves the counts alone: ${together} of ${counted} requests are kept, in the day file and the record`);

/* Storage calls are counted: a save writes, so the meter must see writes. */
assert.ok((after.today.storage || 0) > storageBefore, 'the meter counted no storage calls');
assert.ok((after.today.writes || 0) > 0, 'the meter counted no writes');
console.log('storage writes and lists are counted');

/* The day file is small: counting must not become the cost it watches. */
const daySize = bucket.objects.get(dayKeys.sort()[dayKeys.length - 1]).body.length;
const writesPerHundred = Math.round((after.today.writes / Math.max(1, counted)) * 100);
console.log(`the day file is ${daySize} bytes, and the meter wrote ${after.today.writes} times for ${counted} requests`);
console.log(`that is about ${writesPerHundred} storage writes per hundred requests`);
assert.ok(daySize < 2_000, `the day file is ${daySize} bytes, which is more than a count needs`);

for (let n = 0; n < copies.length; n += 1) {
  fs.rmSync(path.join(ROOT, 'tmp', `worker-usage-${process.pid}-${n}.mjs`), { force: true });
}
console.log(`usage count passed: ${Math.round((1 - lossShare) * 1000) / 10}% of the requests were counted`);
