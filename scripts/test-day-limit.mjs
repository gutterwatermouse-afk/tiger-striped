// The day's limit, checked by the office itself.
//
// Three things are checked here, all on the real Worker code:
//   1. the level the office puts on a day (70% warn, 85% urgent, 100% over);
//   2. a save folds its own counts into the record it already writes, so a save
//      writes the meter nothing at all;
//   3. once the day is over the limit, the hourly backup rests, and the sign-in
//      answer carries the warning so every phone can show it.
//
//   node scripts/test-day-limit.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'DayLimitTest2026';
const TODAY = new Date().toISOString().slice(0, 10);

const { dayLevel, currentPlan } = await import(new URL(`file://${path.join(ROOT, 'shared', 'usage.js')}`).href);
const cap = currentPlan().storageCallsDay;
assert.equal(dayLevel(0, cap), '', 'an empty day is not a warning');
assert.equal(dayLevel(cap * 0.69, cap), '', '69% of the day is not a warning');
assert.equal(dayLevel(cap * 0.7, cap), 'warn', '70% of the day is a warning');
assert.equal(dayLevel(cap * 0.85, cap), 'urgent', '85% of the day is urgent');
assert.equal(dayLevel(cap, cap), 'over', '100% of the day is over');
assert.equal(dayLevel(cap * 2, cap), 'over', 'twice the allowance is still over');
console.log(`the day's levels: 70% warn, 85% urgent, 100% over (${cap.toLocaleString('en-CA')} calls)`);

const pathToUrl = (file) => new URL(`file://${file}`).href;
const loadWorker = async () => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-day-limit-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  return { worker: (await import(`${pathToUrl(file)}?t=${Date.now()}`)).default, file };
};

const makeBucket = () => {
  const objects = new Map();
  let serial = 0;
  const puts = { usage: 0, record: 0, backups: 0 };
  const view = (key) => {
    const held = objects.get(key);
    if (!held) return null;
    return {
      key,
      size: held.body.length,
      etag: held.etag,
      uploaded: held.at,
      text: async () => held.body,
      json: async () => JSON.parse(held.body),
      arrayBuffer: async () => new TextEncoder().encode(held.body).buffer,
    };
  };
  return {
    objects,
    puts,
    async get(key) {
      return view(key);
    },
    async put(key, body, options = {}) {
      const held = objects.get(key);
      const wants = options.onlyIf && options.onlyIf.etagMatches;
      if (wants && (!held || held.etag !== wants)) return null;
      if (key.startsWith('office/usage/')) puts.usage += 1;
      if (key === 'office/store.json') puts.record += 1;
      if (key.startsWith('office/backups/')) puts.backups += 1;
      serial += 1;
      objects.set(key, { body: typeof body === 'string' ? body : String(body), at: new Date(), etag: `e${serial}` });
      return { key, etag: `e${serial}` };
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
  ASSETS: { fetch: async () => new Response('<!doctype html><title>office</title>') },
};
const built = await loadWorker();
let cookie = '';
const call = async (method, route, body) => {
  const request = new Request(`https://office.example${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const response = await built.worker.fetch(request, env, { waitUntil() {} });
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
let state = await call('GET', '/api/state');
assert.equal(state.status, 200, 'the office could not be read');
const first = await call('PUT', '/api/state', { baseRev: state.data.rev, data: state.data.data });
assert.equal(first.status, 200, `the first save was refused: ${JSON.stringify(first.data).slice(0, 200)}`);

/* A save folds its counts into the record it already writes, so it writes the
   meter nothing. Three saves are measured with the reads they need: six requests
   used to write the meter six times, and now only the three reads do. */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const usageWrites = () => bucket.puts.usage;
state = await call('GET', '/api/state');
assert.equal(state.status, 200, 'the office could not be read again');
let rev = Number(state.data.rev);
const office = JSON.parse(JSON.stringify(state.data.data || {}));
await sleep(60);
const before = usageWrites();
for (let i = 1; i <= 3; i += 1) {
  office.roofing = { ...(office.roofing || {}), workOrders: [{ id: `WO-DAY-${i}`, title: `Day limit ${i}`, status: 'Scheduled' }] };
  const saved = await call('PUT', '/api/state', { baseRev: rev, data: office, holding: ['customers', 'workOrders', 'invoices'] });
  assert.equal(saved.status, 200, `save ${i} was refused: ${JSON.stringify(saved.data).slice(0, 200)}`);
  rev = Number(saved.data.rev);
  if (i < 3) state = await call('GET', '/api/state');
  await sleep(60);
}
const meterWrites = usageWrites() - before;
console.log(`three saves and two reads: ${meterWrites} meter writes (one per request before this change)`);
assert.ok(meterWrites <= 3, `the meter was written ${meterWrites} times for five requests; the saves should write it nothing`);
assert.ok(meterWrites >= 1, 'the meter was never written at all');

const record = JSON.parse(bucket.objects.get('office/store.json').body);
const day = record.usage && record.usage.days ? record.usage.days[TODAY] : null;
assert.ok(day, 'the save did not carry its counts into the office record');
assert.ok(Number(day.writes) >= 1, 'the counts carried into the record are empty');
console.log(`  the counts ride in the record: ${day.writes} writes, ${day.lists} lists, ${day.requests} requests`);

/* Over the limit: the hourly backup rests, and every phone hears about it. */
record.usage = record.usage || {};
record.usage.warn = { day: TODAY, level: 'over', storage: 5_020, cap, at: new Date().toISOString() };
delete record.backupHour;
bucket.objects.set('office/store.json', { body: JSON.stringify(record), at: new Date(), etag: 'warned' });
for (const key of [...bucket.objects.keys()]) if (key.startsWith('office/backups/')) bucket.objects.delete(key);
const backupsBefore = bucket.puts.backups;

const who = await call('GET', '/api/me');
assert.equal(who.status, 200, 'the sign-in answer could not be read');
assert.equal(who.data.usageWarn && who.data.usageWarn.level, 'over', 'the sign-in answer does not carry the day\'s warning');
console.log('the sign-in answer carries the warning, so the banner can show it');

const rev2 = Number(JSON.parse(bucket.objects.get('office/store.json').body).rev);
const officeB = JSON.parse(JSON.stringify(office));
officeB.roofing.workOrders.push({ id: 'WO-DAY-2', title: 'Day limit two', status: 'Scheduled' });
const again = await call('PUT', '/api/state', { baseRev: rev2, data: officeB, holding: ['customers', 'workOrders', 'invoices'] });
assert.equal(again.status, 200, `the save after the limit was refused: ${JSON.stringify(again.data).slice(0, 200)}`);
assert.equal(bucket.puts.backups - backupsBefore, 0, 'the hourly backup was taken after the day was over its limit');
console.log('the hourly backup rests once the day is over its limit');

fs.rmSync(built.file, { force: true });
console.log('day limit passed');
