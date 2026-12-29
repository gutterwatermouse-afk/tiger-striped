// Administrator networks (A10): who may sign in and keep administrator access.
//
// Unit checks on the address matcher, then a fresh local server: the owner sets
// the list, bad entries are refused, a list that leaves out the caller's own
// address needs confirmation, a list that allows the caller works, and a list
// that blocks the caller stops administrator sign-in and existing admin requests
// while sales sign-in and use keep working.
//
//   node scripts/test-ip-allowlist.mjs
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  parseIp, parseIpEntry, ipInList, cleanAllowlist, adminAllowlistOf, adminIpBlocked, ADMIN_IP_MESSAGE,
} from '../shared/ip-allowlist.js';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
};

/* 1. The address rules, on their own. */
check('a mapped IPv4 address reads as IPv4', parseIp('::ffff:127.0.0.1')?.v === 4 && parseIp('::ffff:127.0.0.1').bytes.join('.') === '127.0.0.1');
check('an IPv6 address reads as IPv6', parseIp('2001:db8::1')?.v === 6 && parseIp('::1')?.v === 6);
check('a range allows its own addresses', ipInList('203.0.113.77', ['203.0.113.0/24']) && ipInList('10.255.255.255', ['10.0.0.0/8']) && !ipInList('203.0.114.1', ['203.0.113.0/24']) && !ipInList('11.0.0.0', ['10.0.0.0/8']));
check('a single address allows only that address', ipInList('198.51.100.7', ['198.51.100.7']) && !ipInList('198.51.100.8', ['198.51.100.7']));
check('IPv6 ranges match their prefix', ipInList('2001:db8::5', ['2001:db8::/32']) && !ipInList('2001:db9::5', ['2001:db8::/32']) && ipInList('::1', ['::1']));
check('a mapped address matches its IPv4 entry', ipInList('::ffff:10.0.0.5', ['10.0.0.5']));
check('an unknown address is never on an active list', !ipInList('unknown', ['127.0.0.1']) && !ipInList('', ['127.0.0.1']) && ipInList('unknown', []));
check('no list allows everyone', ipInList('203.0.113.1', []) && adminIpBlocked({ security: { adminAllowlist: [] } }, '203.0.113.1', { role: 'admin' }) === false);
check('a blocked administrator is flagged; sales and allowed addresses are not', adminIpBlocked({ security: { adminAllowlist: ['203.0.113.0/24'] } }, '198.51.100.7', { role: 'admin' }) === true && adminIpBlocked({ security: { adminAllowlist: ['203.0.113.0/24'] } }, '198.51.100.7', { role: 'sales' }) === false && adminIpBlocked({ security: { adminAllowlist: ['203.0.113.0/24'] } }, '203.0.113.9', { role: 'admin' }) === false);
const cleanGood = cleanAllowlist('203.0.113.10, 198.51.100.0/24\n2001:db8::/32');
check('a mixed list of addresses and ranges is accepted', cleanGood.ok && cleanGood.list.length === 3, JSON.stringify(cleanGood));
check('bad entries are refused with the bad text named', !cleanAllowlist('999.1.1.1').ok && /999\.1\.1\.1/.test(cleanAllowlist('999.1.1.1').error || '') && !cleanAllowlist('10.0.0.0/33').ok && !cleanAllowlist('not-an-ip').ok && !cleanAllowlist('2001:db8::/129').ok);
check('too many entries are refused', cleanAllowlist(Array.from({ length: 51 }, (_, i) => `10.0.0.${i}`).join('\n')).ok === false);
check('stored list skips a malformed entry and keeps good ones', adminAllowlistOf({ security: { adminAllowlist: ['203.0.113.1', 'garbage', '198.51.100.0/24'] } }).length === 2);
check('parseIpEntry reads a single address as a full prefix', parseIpEntry('127.0.0.1')?.prefix === 32);

/* 2. The office routes. */
const PORT = 3245;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA = `/tmp/tsf-ip-allowlist-${process.pid}.json`;
const SESSION_DIR = '/tmp/sessions';
const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'IpList2026pass!', RESEND_API_KEY: '' },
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

const call = async (cookie, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, set, text };
};
const cookieOf = (set) => set.map((c) => c.split(';')[0]).join('; ');
const sidOf = (cookie) => (cookie.match(/tsf_sid=([^;]+)/) || [])[1] || '';
const signIn = async (email, password) => {
  const r = await call(null, '/login', { body: { email, password } });
  const cookie = cookieOf(r.set);
  if (sidOf(cookie)) sids.add(sidOf(cookie));
  return { ...r, cookie };
};

let r = await signIn('owner@test.local', 'IpList2026pass!');
check('owner signs in', r.status === 200 && r.data?.person?.role === 'admin', `${r.status} ${r.data?.error || ''}`);
const owner = r.cookie;

r = await call(owner, '/team/password', { body: { email: 'sales@test.local', name: 'Sales', password: 'SalesPass123!', role: 'sales' } });
check('owner creates a sales sign-in', r.status === 200, `${r.status}`);
r = await call(owner, '/team/password', { body: { email: 'admin2@test.local', name: 'Admin Two', password: 'AdminTwoPass123!', role: 'admin' } });
check('owner creates a second administrator sign-in', r.status === 200, `${r.status}`);

r = await call(owner, '/security');
check('rule starts off and the office reports the caller address', r.status === 200 && Array.isArray(r.data?.adminAllowlist) && r.data.adminAllowlist.length === 0 && Boolean(r.data?.yourIp), `${r.status} ${JSON.stringify(r.data)}`);
const yourIp = String(r.data?.yourIp || '');

for (const bad of ['999.1.1.1', '10.0.0.0/33', 'office-wifi', '2001:db8::/129']) {
  r = await call(owner, '/security', { body: { adminAllowlist: bad } });
  check(`bad entry "${bad}" is refused`, r.status === 400, `${r.status} ${r.data?.error || ''}`);
}
r = await call(owner, '/security');
check('refused saves changed nothing', (r.data?.adminAllowlist || []).length === 0);

r = await call(owner, '/security', { body: { adminAllowlist: '203.0.113.9' } });
check('a list without the caller address needs confirmation', r.status === 400 && r.data?.code === 'lockout_confirm' && String(r.data?.error || '').includes(yourIp), `${r.status} ${JSON.stringify(r.data)}`);
r = await call(owner, '/security');
check('the list without confirmation was not saved', (r.data?.adminAllowlist || []).length === 0);

r = await call(owner, '/security', { body: { adminAllowlist: `${yourIp}\n203.0.113.10` } });
check('a list that includes the caller address saves', r.status === 200 && r.data?.adminAllowlist?.length === 2 && r.data.adminAllowlist.includes(yourIp), `${r.status} ${JSON.stringify(r.data?.adminAllowlist || r.data)}`);
r = await call(owner, '/security');
check('the saved list reads back', r.data?.adminAllowlist?.length === 2 && r.data.adminAllowlist.includes('203.0.113.10'));
r = await call(owner, '/state');
check('the administrator keeps working from an allowed address', r.status === 200 && r.data?.ok, `${r.status}`);

const wide = yourIp.includes(':') ? '::/0' : '0.0.0.0/0';
r = await call(owner, '/security', { body: { adminAllowlist: wide } });
check('a range that holds the caller address saves', r.status === 200 && r.data?.adminAllowlist?.[0] === wide, `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/state');
check('the administrator keeps working inside an allowed range', r.status === 200, `${r.status}`);

r = await call(owner, '/security', { body: { adminAllowlist: '' } });
check('an empty list switches the rule off', r.status === 200 && (r.data?.adminAllowlist || []).length === 0, `${r.status}`);
r = await call(owner, '/security', { body: { adminAllowlist: `${yourIp}, 203.0.113.10` } });
check('rule back on for the audit line check', r.status === 200 && r.data?.adminAllowlist?.length === 2);
r = await call(owner, '/audit/trail');
check('the office writes the network change into the audit trail', r.status === 200 && /Administrator network list changed/.test(r.text || ''), `${r.status}`);

r = await call(owner, '/security', { body: { adminAllowlist: `${yourIp}` } });
r = await signIn('sales@test.local', 'SalesPass123!');
const sales = r.cookie;
check('sales signs in while the rule is on', r.status === 200, `${r.status}`);
r = await call(sales, '/security', { body: { adminAllowlist: yourIp } });
check('sales cannot change the administrator network list', r.status === 403, `${r.status}`);

/* 3. A list that blocks this address: administrators stop, sales carry on. */
r = await call(owner, '/security', { body: { adminAllowlist: '203.0.113.9', confirmLockout: true } });
check('owner confirms a list without this address', r.status === 200 && r.data?.adminAllowlist?.length === 1 && r.data.adminAllowlist[0] === '203.0.113.9', `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/me');
check('the existing admin session is held back and says why', r.status === 200 && r.data?.signedIn === false && r.data?.ipBlocked === true && r.data?.error === ADMIN_IP_MESSAGE, JSON.stringify(r.data));
r = await call(owner, '/state');
check('the blocked admin session cannot read the office', r.status === 401, `${r.status}`);
r = await call(owner, '/security');
check('the blocked admin session cannot change security', r.status === 403, `${r.status}`);
r = await call(owner, '/roles', { body: { label: 'Sneak', base: 'admin', screens: ['today'] } });
check('the blocked admin session cannot make a role', r.status === 401, `${r.status}`);
r = await call(owner, '/session/renew', { method: 'POST', body: {} });
check('quiet renewal refuses a blocked administrator', r.status === 403 && r.data?.ipBlocked === true, `${r.status} ${JSON.stringify(r.data)}`);
r = await signIn('owner@test.local', 'IpList2026pass!');
check('owner password sign-in is refused from an address not on the list', r.status === 403 && r.data?.ipBlocked === true && r.data?.error === ADMIN_IP_MESSAGE, `${r.status} ${JSON.stringify(r.data)}`);
r = await signIn('admin2@test.local', 'AdminTwoPass123!');
check('another administrator sign-in is refused from an address not on the list', r.status === 403 && r.data?.ipBlocked === true, `${r.status}`);
r = await signIn('sales@test.local', 'SalesPass123!');
check('sales still signs in from the same address', r.status === 200 && r.data?.person?.role === 'sales', `${r.status} ${r.data?.error || ''}`);
r = await call(r.cookie, '/state');
check('sales still reads the office', r.status === 200 && r.data?.scoped === 'sales', `${r.status} ${r.data?.scoped}`);

console.log(fails ? `IP_ALLOWLIST_FAILS ${fails}` : 'IP_ALLOWLIST_FAILS 0');
stop();
process.exit(fails ? 1 : 0);
