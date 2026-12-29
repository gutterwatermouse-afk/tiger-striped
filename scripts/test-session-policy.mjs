// Session policy checks against a fresh local server: the owner sets session
// length and device limit, the server applies both to sign-in and renewal, and
// the oldest sign-in closes when a person goes past the device cap.
//
//   node scripts/test-session-policy.mjs
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3198;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA = `/tmp/tsf-session-policy-${process.pid}.json`;
const SESSION_DIR = '/tmp/sessions';
const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'TestOwnerPass123!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const sids = new Set();
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
  for (const sid of sids) {
    try { rmSync(`${SESSION_DIR}/${sid}.json`, { force: true }); } catch {}
  }
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${BASE}/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
if (!up) { console.error('the local test server did not start'); process.exit(1); }
let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
};
const call = async (cookie, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, set };
};
const cookieOf = (set) => set.map((c) => c.split(';')[0]).join('; ');
const sidOf = (cookie) => (cookie.match(/tsf_sid=([^;]+)/) || [])[1] || '';
const maxAgeOf = (set) => {
  const line = set.find((c) => /^tsf_sid=/.test(c)) || '';
  const m = line.match(/Max-Age=(\d+)/i);
  return m ? Number(m[1]) : NaN;
};

// 1. Defaults: 12 hours and 5 devices.
let r = await call(null, '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner signs in', r.status === 200, `${r.status}`);
const owner = cookieOf(r.set);
sids.add(sidOf(owner));
check('default cookie lasts 12 hours', maxAgeOf(r.set) === 12 * 3600, `Max-Age=${maxAgeOf(r.set)}`);
r = await call(owner, '/security');
check('default policy is 12 hours and 5 devices', r.status === 200 && r.data.sessionHours === 12 && r.data.maxDevices === 5, JSON.stringify(r.data));

// 2. Bounds are checked on the server.
for (const body of [{ sessionHours: 0 }, { sessionHours: 25 }, { sessionHours: 1.5 }, { maxDevices: 0 }, { maxDevices: 11 }, { maxDevices: 2.5 }]) {
  r = await call(owner, '/security', { body });
  check(`rejects invalid policy ${JSON.stringify(body)}`, r.status === 400, `${r.status} ${r.data?.error || ''}`);
}
r = await call(owner, '/security');
check('invalid values change nothing', r.data.sessionHours === 12 && r.data.maxDevices === 5, JSON.stringify(r.data));

// 3. Owner sets a 1-hour session and 2-device limit.
r = await call(owner, '/security', { body: { sessionHours: 1, maxDevices: 2 } });
check('owner saves session policy', r.status === 200 && r.data.sessionHours === 1 && r.data.maxDevices === 2, JSON.stringify(r.data));
r = await call(owner, '/security');
check('policy reads back', r.data.sessionHours === 1 && r.data.maxDevices === 2, JSON.stringify(r.data));

// A sales account signs in on three devices.
r = await call(owner, '/team/password', { body: { email: 'sales@test.local', name: 'Test Sales', password: 'SalesPass123!', role: 'sales' } });
check('owner creates sales sign-in', r.status === 200, `${r.status}`);

const sales = [];
for (let i = 1; i <= 3; i += 1) {
  r = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesPass123!' } });
  const cookie = cookieOf(r.set);
  sales.push(cookie);
  sids.add(sidOf(cookie));
  check(`sales sign-in ${i} works`, r.status === 200 && Boolean(sidOf(cookie)), `${r.status}`);
  check(`sales sign-in ${i} cookie lasts 1 hour`, maxAgeOf(r.set) === 3600, `Max-Age=${maxAgeOf(r.set)}`);
}
r = await call(sales[0], '/me');
check('oldest device is closed past the 2-device limit', r.status === 200 && r.data.signedIn !== true, JSON.stringify(r.data));
r = await call(sales[1], '/me');
check('second device stays signed in', r.status === 200 && r.data.signedIn === true, JSON.stringify(r.data));
r = await call(sales[2], '/me');
check('third device stays signed in', r.status === 200 && r.data.signedIn === true, JSON.stringify(r.data));

// The session row itself carries the one-hour end.
try {
  const row = JSON.parse(readFileSync(`${SESSION_DIR}/${sidOf(sales[2])}.json`, 'utf8'));
  const span = (Date.parse(row.exp) - Date.parse(row.at)) / 1000;
  check('session row ends after 1 hour', Math.abs(span - 3600) < 5, `${span}s`);
} catch (err) {
  check('session row ends after 1 hour', false, String(err && err.message || err));
}

// 4. Renewal keeps the same policy.
r = await call(sales[2], '/session/renew', { body: {} });
check('renewal succeeds', r.status === 200, `${r.status}`);
check('renewal cookie lasts 1 hour', maxAgeOf(r.set) === 3600, `Max-Age=${maxAgeOf(r.set)}`);

// 5. Sales cannot change the office policy.
r = await call(sales[2], '/security', { body: { sessionHours: 24, maxDevices: 10 } });
check('sales cannot change the session policy', r.status === 403, `${r.status}`);

// 6. A longer length takes effect on the next sign-in.
r = await call(owner, '/security', { body: { sessionHours: 4, maxDevices: 3 } });
check('owner changes policy to 4 hours and 3 devices', r.status === 200 && r.data.sessionHours === 4 && r.data.maxDevices === 3, JSON.stringify(r.data));
r = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesPass123!' } });
check('new sign-in uses 4 hours', r.status === 200 && maxAgeOf(r.set) === 4 * 3600, `Max-Age=${maxAgeOf(r.set)}`);
const fourth = cookieOf(r.set);
sids.add(sidOf(fourth));
r = await call(sales[1], '/me');
check('three devices stay signed in under the 3-device cap', r.status === 200 && r.data.signedIn === true, JSON.stringify(r.data));
r = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesPass123!' } });
check('fifth sign-in works', r.status === 200 && maxAgeOf(r.set) === 4 * 3600, `Max-Age=${maxAgeOf(r.set)}`);
const fifth = cookieOf(r.set);
sids.add(sidOf(fifth));
r = await call(sales[1], '/me');
check('oldest remaining device closes at the 3-device cap', r.status === 200 && r.data.signedIn !== true, JSON.stringify(r.data));
r = await call(sales[2], '/me');
check('next device stays signed in', r.status === 200 && r.data.signedIn === true, JSON.stringify(r.data));
r = await call(fourth, '/me');
check('fourth device stays signed in', r.status === 200 && r.data.signedIn === true, JSON.stringify(r.data));
r = await call(fifth, '/me');
check('newest device stays signed in', r.status === 200 && r.data.signedIn === true, JSON.stringify(r.data));

console.log(`SESSION_POLICY_FAILS ${fails}`);
process.exit(fails ? 1 : 0);
