// The sign-in door on a busy morning.
//
// Three copies of the app (the way the live site runs several) share one bucket.
// Thirty people sign in at the same moment, ten through each copy. The bucket
// refuses a save built on an older copy, exactly as the live bucket does.
//
//   node scripts/test-door.mjs
//
// A pass means all thirty got in, all thirty sessions are in the bucket, and a
// sign-in writes no office record at all (only its own small session row).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'DoorTest2026';
const PEOPLE = 30;

const pathToUrl = (file) => new URL(`file://${file}`).href;

/* The Worker imports its share page as text, which Node cannot do: the page is
   cut out of a copy and the copy runs, so everything else is the file that ships. */
const loadWorker = async (n) => {
  const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const cut = source
    .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
    .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
  assert.notEqual(cut, source, 'the share page import was not found in the Worker');
  const file = path.join(ROOT, 'tmp', `worker-door-${process.pid}-${n}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cut);
  const worker = await import(`${pathToUrl(file)}?t=${Date.now()}-${n}`);
  return { worker: worker.default, file };
};

/* A bucket that behaves like R2: a save can be made conditional on the copy it
   was read from, and a losing save answers null instead of writing. */
const makeBucket = () => {
  const objects = new Map();
  let serial = 0;
  const ops = { writes: 0, recordWrites: 0, sessionWrites: 0, refused: 0 };
  const view = (key) => {
    const held = objects.get(key);
    if (!held) return null;
    return {
      key,
      size: held.body.length,
      etag: held.etag,
      uploaded: held.at,
      httpMetadata: held.meta,
      text: async () => held.body,
      json: async () => JSON.parse(held.body),
      arrayBuffer: async () => new TextEncoder().encode(held.body).buffer,
      body: held.body,
    };
  };
  return {
    objects,
    ops,
    async get(key) {
      return view(key);
    },
    async put(key, body, options = {}) {
      const held = objects.get(key);
      const wants = options.onlyIf && options.onlyIf.etagMatches;
      if (wants && (!held || held.etag !== wants)) {
        ops.refused += 1;
        return null;
      }
      const text = typeof body === 'string' ? body : String(body);
      ops.writes += 1;
      if (key === 'office/store.json') ops.recordWrites += 1;
      if (key.startsWith('office/sessions/')) ops.sessionWrites += 1;
      serial += 1;
      objects.set(key, { body: text, meta: options.httpMetadata || {}, at: new Date(), etag: `e${serial}` });
      return { key, etag: `e${serial}`, size: text.length };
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
const copies = [await loadWorker(0), await loadWorker(1), await loadWorker(2)];

const call = async (which, method, route, body, cookie = '') => {
  const request = new Request(`https://office.example${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const response = await copies[which].worker.fetch(request, env, { waitUntil() {} });
  const set = response.headers.get('set-cookie');
  const text = await response.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = { raw: text.slice(0, 200) };
  }
  return { status: response.status, data, cookie: set ? set.split(';')[0] : cookie };
};

/* The owner makes the accounts first, the way the office does. */
const owner = await call(0, 'POST', '/api/login', { email: OWNER, password: PASSWORD });
assert.equal(owner.status, 200, `the owner could not sign in: ${JSON.stringify(owner.data)}`);
const people = Array.from({ length: PEOPLE }, (_, i) => `door${i + 1}@tigerstriped.ca`);
for (const [i, email] of people.entries()) {
  const made = await call(0, 'POST', '/api/staff/login', { email, name: `Door ${i + 1}`, password: 'DoorStaff2026', role: 'sales' }, owner.cookie);
  assert.equal(made.status, 200, `the account ${email} was not made: ${JSON.stringify(made.data).slice(0, 200)}`);
}

/* The door: thirty people, at the same moment, through three copies of the app. */
const before = { ...bucket.ops };
const arrivals = people.map((email, i) => call(i % copies.length, 'POST', '/api/login', { email, password: 'DoorStaff2026' }));
const answers = await Promise.all(arrivals);
const refused = answers.filter((row) => row.status !== 200);
console.log(`sign-ins at the same moment: ${PEOPLE}`);
console.log(`  got in:  ${answers.length - refused.length}`);
console.log(`  refused: ${refused.length}${refused.length ? ` (${refused.map((row) => row.status).join(', ')})` : ''}`);
console.log(`  saves the bucket refused as out of date: ${bucket.ops.refused - before.refused}`);
console.log(`  office record writes during the rush:    ${bucket.ops.recordWrites - before.recordWrites}`);
console.log(`  one small session row each:             ${bucket.ops.sessionWrites - before.sessionWrites}`);

assert.equal(refused.length, 0, `${refused.length} of ${PEOPLE} people were turned away at the door`);
const sessions = [...bucket.objects.keys()].filter((key) => key.startsWith('office/sessions/'));
assert.ok(sessions.length >= PEOPLE, `only ${sessions.length} of ${PEOPLE} sessions are in the bucket`);
assert.equal(bucket.ops.recordWrites - before.recordWrites, 0, 'a sign-in still writes the whole office record');

/* Each person can read the office with the session they were given. */
const me = await Promise.all(answers.map((row, i) => call(i % copies.length, 'GET', '/api/me', null, row.cookie)));
assert.ok(me.every((row) => row.status === 200), 'a person who signed in could not read their own account');
console.log('every person who signed in can read the office');

/* A save and a rush at the same moment: neither may wipe the other out. */
const opened = await call(0, 'GET', '/api/state', null, owner.cookie);
assert.equal(opened.status, 200, 'the office could not be read');
const again = people.map((email, i) => call(i % copies.length, 'POST', '/api/login', { email, password: 'DoorStaff2026' }));
const work = call(1, 'PUT', '/api/state', { baseRev: opened.data.rev, data: opened.data.data }, owner.cookie);
const [late, saved] = await Promise.all([Promise.all(again), work]);
assert.ok(late.every((row) => row.status === 200), 'a sign-in was turned away while a save was landing');
assert.equal(saved.status, 200, `the save was refused: ${JSON.stringify(saved.data).slice(0, 200)}`);
console.log('a save landing in the middle of the rush is kept, and every sign-in still lands');

for (const copy of copies) fs.rmSync(copy.file, { force: true });
console.log(`the door passed: ${PEOPLE} of ${PEOPLE} in at once, no office record written`);
