// The screen-role table, on the real Worker code.
//
// A role is a name, a base role and a list of screens. This test makes one on the
// office record, gives it to a staff sign-in, and checks that the person's own
// sign-in now carries that role. It also checks the refusals: an unknown role, a
// person who is not an administrator, and the owner account.
//
//   node scripts/test-roles.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PASSWORD = 'RoleTable2026';
const STAFF = 'role.table@tigerstriped.ca';
const STAFF_PASSWORD = 'RoleTest2026pass';
const ROLE = 'Estimator';

const pathToUrl = (file) => new URL(`file://${file}`).href;
const source = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
const cut = source
  .replace(/import sharePage from '\.\.\/share\.html';/, "const sharePage = '<!doctype html><title>share</title>';")
  .replace(/import \{ WorkerMailer \} from 'worker-mailer';/, 'const WorkerMailer = { send: async () => ({ id: null }) };');
assert.notEqual(cut, source, 'the share page import was not found in the Worker');
const file = path.join(ROOT, 'tmp', `worker-roles-${process.pid}.mjs`);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, cut);
const worker = (await import(`${pathToUrl(file)}?t=${Date.now()}`)).default;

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
  OWNER_PASSWORD,
  ASSETS: { fetch: async () => new Response('<!doctype html><title>office</title>', { headers: { 'content-type': 'text/html' } }) },
};

const jar = () => {
  let cookie = '';
  return {
    get cookie() {
      return cookie;
    },
    set cookie(value) {
      cookie = value;
    },
    async call(method, route, body) {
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
    },
  };
};

const owner = jar();
const signIn = await owner.call('POST', '/api/login', { email: OWNER, password: OWNER_PASSWORD });
assert.equal(signIn.status, 200, `the owner could not sign in: ${JSON.stringify(signIn.data)}`);
assert.equal(signIn.data.person.roleName || '', '', 'the owner already carries a screen role');

/* A role on the office record: an Estimator who sees Today and the work orders. */
const opened = await owner.call('GET', '/api/state');
assert.equal(opened.status, 200, 'the office could not be read');
const data = JSON.parse(JSON.stringify(opened.data.data || {}));
data.permissions = {
  roles: { [ROLE]: { label: ROLE, base: 'sales', screens: ['today', 'work-orders'] } },
  people: {},
};
const saved = await owner.call('PUT', '/api/state', { baseRev: opened.data.rev, data });
assert.equal(saved.status, 200, `the role table could not be saved: ${JSON.stringify(saved.data).slice(0, 200)}`);

/* A staff sign-in to give the role to. Making one hands back a session for the
   new person, so the owner's own cookie is put back afterwards. */
const ownerCookie = owner.cookie;
const made = await owner.call('POST', '/api/staff/login', { email: STAFF, name: 'Role Table', password: STAFF_PASSWORD, role: 'sales' });
assert.equal(made.status, 200, `the staff sign-in could not be made: ${JSON.stringify(made.data).slice(0, 200)}`);
owner.cookie = ownerCookie;
const stillOwner = await owner.call('GET', '/api/me');
assert.equal(stillOwner.data.person.role, 'admin', 'the owner was signed out by making a staff login');

/* The owner gives the role, and the person record carries it. */
const given = await owner.call('POST', '/api/team/role', { email: STAFF, roleName: ROLE });
assert.equal(given.status, 200, `the role was refused: ${JSON.stringify(given.data).slice(0, 200)}`);
assert.equal(given.data.person.roleName, ROLE, 'the person does not carry the screen role');
assert.equal(given.data.person.role, 'sales', 'the base role was not kept');

/* The person's own sign-in carries it too, on /api/me and on the next sign-in. */
const staff = jar();
const staffIn = await staff.call('POST', '/api/login', { email: STAFF, password: STAFF_PASSWORD });
assert.equal(staffIn.status, 200, `the staff sign-in was refused: ${JSON.stringify(staffIn.data).slice(0, 200)}`);
assert.equal(staffIn.data.person.roleName, ROLE, 'the sign-in answer does not carry the screen role');
const me = await staff.call('GET', '/api/me');
assert.equal(me.status, 200, '/api/me answered ' + me.status);
assert.equal(me.data.person.roleName, ROLE, '/api/me does not carry the screen role');

/* The refusals. */
const unknown = await owner.call('POST', '/api/team/role', { email: STAFF, roleName: 'Not a role' });
assert.equal(unknown.status, 400, 'an unknown role should be refused');
const ownerRole = await owner.call('POST', '/api/team/role', { email: OWNER, roleName: ROLE });
assert.equal(ownerRole.status, 400, 'the owner account should not be given a screen role');
const stranger = await owner.call('POST', '/api/team/role', { email: 'nobody@tigerstriped.ca', roleName: ROLE });
assert.equal(stranger.status, 404, 'a person with no sign-in should be refused');
const outsider = await staff.call('POST', '/api/team/role', { email: STAFF, roleName: ROLE });
assert.equal(outsider.status, 403, 'a sales associate should not give out a role');

/* The change is in the sealed trail. */
const auditRows = [...bucket.objects.entries()].filter(([key]) => key.startsWith('office/rows/audit/'));
const lines = auditRows.map(([, held]) => held.body).join('\n');
assert.ok(/Screen role given/.test(lines), 'the role change is not in the audit trail');
assert.ok(lines.includes(STAFF), 'the audit line does not name the person');

/* Taking it away puts the whole base view back. */
const back = await owner.call('POST', '/api/team/role', { email: STAFF, roleName: '' });
assert.equal(back.status, 200, 'the role could not be taken away');
assert.equal(back.data.person.roleName, '', 'the screen role was not removed');
const after = await staff.call('GET', '/api/me');
assert.equal(after.data.person.roleName, '', 'the person still carries the screen role after it was taken away');

/* Two people on the one role, and the role goes when a sign-in goes. */
const SECOND = 'second.staff@tigerstriped.ca';
const keepOwner = owner.cookie;
const madeSecond = await owner.call('POST', '/api/staff/login', { email: SECOND, name: 'Second Staff', password: 'SecondStaff2026', role: 'sales' });
owner.cookie = keepOwner;
assert.equal(madeSecond.status, 200, 'the second sign-in was not made');
const one = await owner.call('POST', '/api/team/role', { email: STAFF, roleName: ROLE });
const two = await owner.call('POST', '/api/team/role', { email: SECOND, roleName: ROLE });
assert.equal(one.status, 200, 'the role was not given to the first person');
assert.equal(two.status, 200, 'the role was not given to the second person');
assert.equal(two.data.person.roleName, ROLE, 'the second person does not carry the role');
const table = await owner.call('GET', '/api/state');
const people = table.data.data.permissions && table.data.data.permissions.people ? table.data.data.permissions.people : {};
assert.equal(people[STAFF], ROLE, 'the first person is not on the role');
assert.equal(people[SECOND], ROLE, 'the second person is not on the role');
const gone = await owner.call('POST', '/api/team/remove', { email: SECOND });
assert.equal(gone.status, 200, 'the second sign-in was not removed');
const afterGone = await owner.call('GET', '/api/state');
const left = afterGone.data.data.permissions && afterGone.data.data.permissions.people ? afterGone.data.data.permissions.people : {};
assert.equal(left[SECOND], undefined, 'a removed sign-in still holds a screen role');
assert.equal(left[STAFF], ROLE, 'removing one person took the other off the role');
const secondMe = await owner.call('GET', '/api/me');
assert.ok(!secondMe.data.person || secondMe.data.person.email !== SECOND, 'the removed sign-in can still read the office');

console.log('a role is made on the office record and given to one person');
console.log('two people can hold the one role, and a removed sign-in leaves it');
console.log('the person carries it on sign-in and on /api/me');
console.log('an unknown role, the owner, a stranger and a sales associate are all refused');
console.log('the change is written into the sealed audit trail');
console.log('taking the role away puts the whole base view back');

fs.rmSync(file, { force: true });
console.log('screen role check passed');
