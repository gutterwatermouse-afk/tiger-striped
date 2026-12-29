// What the public status page costs the storage.
//
// The page listed the copy folder on every visit, to say when the newest copy was
// taken and how many are kept. A listing is a storage call, and the page is what
// an outside watch visits every minute, so the page alone could spend the day's
// 5,000 calls. It now reads the office record, which says both facts.
//
//   node scripts/test-status-backup.mjs
//
// A pass means: after a copy is taken, the record holds when it was taken and how
// many are kept; five visits to the public page spend no storage write, listing or
// delete; and the page still says a copy is kept.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'StatusBackup2027';

const pathToUrl = (file) => new URL(`file://${file}`).href;

const loadCopy = async () => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-status-backup-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  return { file, worker: (await import(`${pathToUrl(file)}?copy=${Date.now()}`)).default };
};

/* A bucket that behaves like R2 and counts every call the host charges for. */
const calls = { get: 0, put: 0, list: 0, delete: 0 };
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
      calls.get += 1;
      return view(key);
    },
    async put(key, body, options = {}) {
      calls.put += 1;
      objects.set(key, { body: typeof body === 'string' ? body : String(body), meta: options.httpMetadata || {}, at: new Date() });
      return { key };
    },
    async delete(key) {
      calls.delete += 1;
      objects.delete(key);
    },
    async list({ prefix = '', cursor, limit = 1000 } = {}) {
      calls.list += 1;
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

const signIn = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);
await settle();

/* One save: the office takes its hourly copy of the whole office as part of it. */
const opened = await call('GET', '/api/state');
assert.equal(opened.status, 200, `the office could not be read: ${opened.status}`);
const saved = await call('PUT', '/api/state', {
  baseRev: opened.data.rev,
  data: { company: { name: 'Probe Co', city: 'Edmonton' } },
});
await settle();
assert.equal(saved.status, 200, `the save answered ${saved.status}: ${JSON.stringify(saved.data).slice(0, 200)}`);

const record = JSON.parse(objects.get('office/store.json').body);
console.log(`the record holds: copy at ${record.backupAt}, ${record.backupCount} copies kept`);
assert.ok(record.backupAt, 'the office record does not say when the newest copy was taken');
assert.ok(Number(record.backupCount) >= 2, `the office record says ${record.backupCount} copies are kept`);

/* Two visits first, so the office is quiet: the first read of the trail lists its
   folder once (the page keeps that answer for thirty seconds), and the save's own
   record write is counted by the request after it. */
for (let i = 0; i < 2; i += 1) {
  assert.equal((await call('GET', '/api/status')).status, 200, 'a warm-up visit did not answer');
  await settle();
}

/* Five visits, the way an outside watch reads it: no sign-in, no cookie sent. */
const before = { ...calls };
let page = null;
for (let i = 0; i < 5; i += 1) {
  const visit = await call('GET', '/api/status');
  assert.equal(visit.status, 200, `a public visit answered ${visit.status}`);
  page = visit.data;
}
await settle();
const spent = {
  lists: calls.list - before.list,
  puts: calls.put - before.put,
  deletes: calls.delete - before.delete,
  reads: calls.get - before.get,
};
console.log(`five public visits cost ${spent.lists} lists, ${spent.puts} writes, ${spent.deletes} deletes, ${spent.reads} reads`);
assert.equal(
  spent.lists + spent.puts + spent.deletes,
  0,
  `a public visit still spends storage calls: ${spent.lists} lists, ${spent.puts} writes, ${spent.deletes} deletes`,
);
assert.ok(spent.reads > 0, 'the page read nothing at all, so the test cannot tell');

/* The page still says a copy is kept, and how many. */
assert.equal(page.ok, true, 'the status page did not answer');
const backup = page.checks.find((check) => check.key === 'backup');
assert.ok(backup, 'the status page has no copy check');
assert.equal(backup.state, 'ok', `the copy check reads ${backup.state}: ${backup.detail}`);
assert.match(backup.detail, /copy/i, `the check does not name the copy: ${backup.detail}`);
console.log(`the page still says: ${backup.detail}`);

/* Nothing private rides on the answer. */
const raw = JSON.stringify(page);
assert.ok(!/customer|invoice|address|@example/i.test(raw), `the page holds something private: ${raw.slice(0, 200)}`);

fs.rmSync(copyFile, { force: true });
console.log('status backup passed: the public page spends no storage call');
