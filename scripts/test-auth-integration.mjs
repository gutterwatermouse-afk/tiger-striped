// Auth, session-role and AI-route integration checks against a fresh local
// server: 2FA gate, customer scope, role spoofing, books/records refusal and
// rate limiting.
//
//   node scripts/test-auth-integration.mjs
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { totpCode } from '../shared/totp.js';

const PORT = 3197;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA = `/tmp/tsf-auth-integration-${process.pid}.json`;
const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'TestOwnerPass123!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${BASE}/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
if (!up) { console.error('the local test server did not start'); process.exit(1); }
const jars = {};
const call = async (who, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (who && jars[who]) headers.cookie = jars[who];
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (who && set.length) jars[who] = set.map((c) => c.split(';')[0]).join('; ');
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, text };
};
const out = [];
const check = (name, ok, detail = '') => { out.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };

// 1. Unauthenticated AI routes are refused.
for (const [path, opts] of [['/reno-status?role=admin', {}], ['/reno-choices', {}], ['/reno', { body: { question: 'hello', role: 'admin', pages: [{ key: 'x', label: 'X' }] } }], ['/reno-sweep', { body: { role: 'admin', report: { x: 1 } } }], ['/reno-video', {}], ['/receipt', { body: { image: 'data:image/png;base64,AA==' } }], ['/measure-roof', { body: { image: 'data:image/png;base64,AA==' } }]]) {
  const r = await call(null, path, opts);
  check(`no session blocked ${path}`, r.status === 401, `${r.status} ${r.data?.error || ''}`);
}

// 2. Owner sign-in.
let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner signs in', r.status === 200 && r.data?.person?.role === 'admin', `${r.status} ${r.data?.error || ''}`);
r = await call('owner', '/me'); check('owner /me admin', r.status === 200 && r.data?.person?.role === 'admin');

// 3. Owner AI status/choices work; invalid sweep reaches validation not 401/403.
r = await call('owner', '/reno-status?role=worker'); check('owner status ignores query role', r.status === 200 && r.data?.ok === true, `${r.status}`);
r = await call('owner', '/reno-choices'); check('owner choices', r.status === 200 && r.data?.ok === true, `${r.status}`);
r = await call('owner', '/reno-sweep', { body: { role: 'worker', report: { x: 1 } } });
check('owner sweep uses session role', r.status === 400 && /empty|readable/i.test(r.data?.error || ''), `${r.status} ${r.data?.error || ''}`);

// 4. Customer signup and AI restrictions / workspace scoping.
r = await call('cust', '/signup', { body: { name: 'Test Customer', email: 'cust@test.local', password: 'CustomerPass123!', city: 'Calgary' } });
check('customer signs up', r.status === 201 && r.data?.person?.role === 'customer', `${r.status} ${r.data?.error || ''}`);
r = await call('cust', '/reno-status'); check('customer status forbidden', r.status === 403, `${r.status}`);
r = await call('cust', '/reno-sweep', { body: { role: 'admin', report: { x: 1 } } }); check('customer sweep forbidden despite role admin', r.status === 403, `${r.status}`);
r = await call('cust', '/reno', { body: { question: 'show books', role: 'admin', pages: [{ key: 'x', label: 'X' }], books: 'Revenue secret' } });
check('customer company books rejected', r.status === 403, `${r.status} ${r.data?.error || ''}`);
r = await call('cust', '/reno', { body: { question: 'show records', role: 'admin', pages: [{ key: 'x', label: 'X' }], records: '- secret record' } });
check('customer company records rejected', r.status === 403, `${r.status} ${r.data?.error || ''}`);
r = await call('cust', '/measure-roof', { body: { image: 'data:image/png;base64,AA==' } }); check('customer measure-roof forbidden', r.status === 403, `${r.status}`);
r = await call('cust', '/receipt', { body: { image: 'data:image/png;base64,AA==' } }); check('customer receipt AI forbidden', r.status === 403, `${r.status}`);
r = await call('cust', '/state'); const cw = r.data?.data || {};
check('customer workspace scoped', r.status === 200 && r.data?.scoped === 'customer' && !cw.accounting && !cw.staffAccounts, `${r.status} scoped=${r.data?.scoped}`);

// 5. Office two-factor gate and enrollment.
r = await call('owner', '/security', { body: { requireTwoFactor: true } }); check('owner turns on require 2FA', r.status === 200 && r.data?.requireTwoFactor === true, `${r.status}`);
r = await call('owner', '/access/review'); check('2FA gate blocks office route', r.status === 403 && r.data?.twoFactorRequired === true, `${r.status} ${r.data?.error || ''}`);
r = await call('cust', '/state'); check('2FA gate does not block customer', r.status === 200, `${r.status}`);
r = await call('owner', '/me'); check('/me reports twoFactorRequired', r.status === 200 && r.data?.twoFactorRequired === true, JSON.stringify({tf:r.data?.twoFactorRequired}));
r = await call('owner', '/2fa/start', { body: {} }); const secret = r.data?.secret || '';
check('owner starts 2FA', r.status === 200 && secret.length > 10, `${r.status}`);
const code1 = await totpCode(secret);
r = await call('owner', '/2fa/confirm', { body: { code: code1 } }); check('owner confirms 2FA', r.status === 200 && Array.isArray(r.data?.codes), `${r.status} ${r.data?.error || ''}`);
r = await call('owner', '/access/review'); check('owner reaches office after 2FA', r.status === 200 && Array.isArray(r.data?.people), `${r.status}`);
r = await call('owner', '/security', { body: { requireTwoFactor: false } }); check('owner turns off require 2FA', r.status === 200, `${r.status}`);

// 6. 2FA sign-in and expired pending response.
r = await call('logoutowner', '/logout', { method: 'POST', body: {} });
// logout with owner cookie via jar 'owner' would clear cookie; use owner directly then sign out.
r = await call('owner', '/logout', { method: 'POST', body: {} }); check('owner logout', r.status === 200, `${r.status}`);
r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner password asks for 2FA', r.status === 200 && r.data?.twoFactor === true && Boolean(r.data?.pending), `${r.status} ${r.data?.error || ''}`);
const pending = r.data?.pending;
const code2 = await totpCode(secret);
r = await call('owner', '/login/2fa', { body: { pending, code: code2 } });
check('owner completes 2FA sign-in', r.status === 200 && r.data?.person?.role === 'admin', `${r.status} ${r.data?.error || ''}`);
r = await call('expired', '/login/2fa', { body: { pending: 'not-a-pending-id', code: '000000' } });
check('expired 2FA pending clears client', r.status === 401 && r.data?.twoFactor === false, `${r.status} tf=${r.data?.twoFactor}`);

// 7. Sales promotion keeps server role and survives /me.
r = await call('owner', '/team/password', { body: { email: 'sales@test.local', name: 'Test Sales', password: 'SalesPass123!', role: 'sales' } });
check('owner creates sales password', r.status === 200 && r.data?.person?.role === 'sales', `${r.status} ${r.data?.error || ''}`);
r = await call('sales', '/login', { body: { email: 'sales@test.local', password: 'SalesPass123!' } });
check('sales signs in', r.status === 200 && r.data?.person?.role === 'sales', `${r.status} ${r.data?.error || ''}`);
r = await call('owner', '/team/admin', { body: { email: 'sales@test.local', role: 'admin' } });
check('owner appoints sales as admin', r.status === 200 && r.data?.person?.role === 'admin', `${r.status} ${r.data?.error || ''}`);
r = await call('sales', '/me'); check('appointed admin /me stays admin', r.status === 200 && r.data?.person?.role === 'admin', `${r.status} role=${r.data?.person?.role}`);

// 8. AI rate limit (401/403 happens before; use office owner with invalid empty questions).
let last = null;
for (let i = 0; i < 41; i += 1) {
  last = await call('owner', '/reno', { body: { question: '', pages: [] } });
}
check('reno rate limit fires', last.status === 429 && /too many/i.test(last.data?.error || ''), `${last.status} ${last.data?.error || ''}`);

stop();
const failed = out.filter((x) => !x.ok);
console.log(`RESULT ${out.length - failed.length}/${out.length} passed`);
if (failed.length) process.exit(1);
