// Automatic user setup (SCIM 2.0) checks against a local office server and the
// local test sign-in provider: token handling, create, list, filter, update,
// close (end sessions and refuse sign-in), reopen, delete, owner protection,
// role limits, audit trail, and token rotation.
//
//   node scripts/test-scim.mjs
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { startMockIdp } from './mock-oidc.mjs';

const PORT = 3220;
const IDP_PORT = 3221;
const BASE = `http://127.0.0.1:${PORT}/api`;
const LOCAL = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-scim-${process.pid}.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'ScimOfficePass2026!';
const CLIENT_ID = 'tiger-scim-client';
const CLIENT_SECRET = 'tiger-scim-secret';
const SCIM_USER = 'directory.new@test.local';

const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    TSF_SECRET_KEY: 'test-office-sealing-key-2026',
    RESEND_API_KEY: '',
  },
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

const idp = await startMockIdp({
  port: IDP_PORT,
  clientId: CLIENT_ID,
  clientSecret: CLIENT_SECRET,
  redirectUri: `${LOCAL}/api/sso/callback`,
});

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
};
const call = async (cookie, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    redirect: 'manual',
  });
  const set = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, set, location: res.headers.get('location') || '', text, type: res.headers.get('content-type') || '' };
};
const cookieOf = (set) => set.map((c) => c.split(';')[0]).join('; ');
const scim = async (token, method, path, body) => fetch(`${BASE}/scim/v2${path}`, {
  method,
  headers: {
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'content-type': 'application/scim+json' } : {}),
  },
  body: body !== undefined ? JSON.stringify(body) : undefined,
}).then(async (res) => {
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, text, type: res.headers.get('content-type') || '', location: res.headers.get('location') || '' };
});
const ssoFlow = async () => {
  const started = await call(null, '/sso/start');
  const stateCookie = cookieOf(started.set.filter((c) => c.startsWith('tsf_sso=')));
  const auth = await fetch(started.location, { redirect: 'manual' });
  const callbackUrl = auth.headers.get('location') || '';
  const callback = await fetch(callbackUrl, { headers: stateCookie ? { cookie: stateCookie } : {}, redirect: 'manual' });
  const set = callback.headers.getSetCookie?.() || [];
  await callback.text();
  return {
    callbackStatus: callback.status,
    location: callback.headers.get('location') || '',
    cookie: cookieOf(set.filter((c) => c.startsWith('tsf_sid='))),
  };
};

// 1. Owner signs in; SCIM starts off; setup routes are administrator only.
let r = await call(null, '/login', { body: { email: OWNER, password: PASSWORD } });
check('owner signs in with password', r.status === 200, `${r.status}`);
const owner = cookieOf(r.set);
r = await call(owner, '/scim/config');
check('SCIM starts off with the base URL ready', r.status === 200 && r.data.enabled === false && r.data.hasToken === false && r.data.baseUrl === `${LOCAL}/api/scim/v2`, JSON.stringify(r.data));
r = await call(owner, '/team/password', { body: { email: 'sales@test.local', name: 'Test Sales', password: 'SalesPass123!', role: 'sales' } });
check('owner creates the sales account', r.status === 200, `${r.status}`);
r = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesPass123!' } });
const salesCookie = cookieOf(r.set);
r = await call(salesCookie, '/scim/config');
check('sales cannot read SCIM settings', r.status === 403, `${r.status}`);
r = await call(salesCookie, '/scim/config', { body: { enabled: true } });
check('sales cannot change SCIM settings', r.status === 403, `${r.status}`);
r = await call(owner, '/scim/config', { body: { enabled: true } });
check('turning SCIM on without a token is refused', r.status === 400 && /token/i.test(r.data?.error || ''), `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/scim/config', { body: { defaultRole: 'admin' } });
check('SCIM cannot start accounts as administrator', r.status === 400, `${r.status} ${r.data?.error || ''}`);
r = await scim('', 'GET', '/Users');
check('SCIM is closed while it is off', r.status === 403 && r.type.includes('scim+json'), `${r.status} ${r.type}`);

// 2. Generate a token: shown once, stored only as a hash.
r = await call(owner, '/scim/config', { body: { rotateToken: true } });
check('owner generates a SCIM token', r.status === 200 && r.data.hasToken === true && /^scim_[0-9a-f]{20,}$/.test(r.data.token || '') && r.data.enabled === false, `${r.status} tail=${r.data?.tokenTail}`);
let token = r.data.token || '';
let tail = r.data.tokenTail || '';
r = await call(owner, '/scim/config');
check('token is not returned when settings are read again', r.status === 200 && r.data.hasToken === true && !('token' in r.data) && !JSON.stringify(r.data).includes(token), JSON.stringify(r.data));
let onDisk = '';
try { onDisk = readFileSync(DATA, 'utf8'); } catch {}
check('plain token is not stored on disk', Boolean(token) && !onDisk.includes(token), `store bytes ${onDisk.length}`);
r = await call(owner, '/scim/config', { body: { enabled: true, defaultRole: 'worker' } });
check('owner turns SCIM on with starting role crew member', r.status === 200 && r.data.enabled === true && r.data.defaultRole === 'worker', JSON.stringify(r.data));

// 3. The SCIM endpoints refuse a missing or wrong token.
r = await scim('', 'GET', '/Users');
check('SCIM without a bearer token is refused', r.status === 401 && r.type.includes('scim+json'), `${r.status} ${r.type}`);
r = await scim('scim_wrong_token', 'GET', '/Users');
check('SCIM with a wrong bearer token is refused', r.status === 401, `${r.status} ${r.data?.detail || ''}`);
r = await scim(token, 'GET', '/ServiceProviderConfig');
check('directory reads the service provider setup', r.status === 200 && r.data.patch?.supported === true && r.type.includes('scim+json'), `${r.status} ${r.type}`);
r = await scim(token, 'GET', '/Users');
check('directory lists existing accounts', r.status === 200 && r.data.totalResults >= 2 && (r.data.Resources || []).some((u) => u.userName === OWNER), `${r.status} total=${r.data?.totalResults} names=${(r.data?.Resources || []).map((u) => u.userName).join(',')} body=${(r.text || '').slice(0, 220)}`);

// 4. Create a person from the directory.
const newPayload = {
  schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
  externalId: 'dir-123',
  userName: SCIM_USER,
  displayName: 'New Person',
  title: 'Field Lead',
  active: true,
  emails: [{ value: SCIM_USER, type: 'work', primary: true }],
};
r = await scim(token, 'POST', '/Users', newPayload);
check('directory adds a person', r.status === 201 && r.data.active === true && r.data.userName === SCIM_USER && r.data.displayName === 'New Person' && r.data.externalId === 'dir-123' && r.type.includes('scim+json'), `${r.status} ${r.data?.id || ''} ${r.data?.detail || ''}`);
const userId = r.data?.id || '';
r = await scim(token, 'POST', '/Users', newPayload);
check('duplicate person is refused as a conflict', r.status === 409 && r.data?.scimType === 'uniqueness', `${r.status} ${r.data?.detail || ''}`);
r = await scim(token, 'POST', '/Users', { userName: 'not-an-email', displayName: 'Bad' });
check('person without an email address is refused', r.status === 400 && r.data?.scimType === 'invalidValue', `${r.status} ${r.data?.detail || ''}`);
r = await scim(token, 'GET', `/Users?filter=${encodeURIComponent(`userName eq "${SCIM_USER}"`)}`);
check('directory finds the person with a filter', r.status === 200 && r.data?.totalResults === 1 && r.data?.Resources?.[0]?.userName === SCIM_USER, `${r.status} total=${r.data?.totalResults} body=${(r.text || '').slice(0, 220)}`);
r = await scim(token, 'GET', `/Users?filter=${encodeURIComponent('userName sw "dir"')}`);
check('unsupported filter is refused clearly', r.status === 400 && r.data?.scimType === 'invalidFilter', `${r.status}`);
r = await scim(token, 'GET', `/Users/${encodeURIComponent(userId)}`);
check('directory reads the person by id', r.status === 200 && r.data.userName === SCIM_USER && r.data.title === 'Field Lead', `${r.status}`);
r = await call(owner, '/access/review');
const afterCreate = (r.data?.people || []).find((p) => p.email === SCIM_USER);
check('new account appears in access review as crew member', r.status === 200 && afterCreate && afterCreate.role === 'worker' && afterCreate.status === 'hired' && afterCreate.canSignIn === false, JSON.stringify(afterCreate || null));
r = await call(null, '/login', { body: { email: SCIM_USER, password: 'anything-at-all' } });
check('directory account has no password to sign in with yet', r.status === 401 || r.status === 403, `${r.status}`);

// 5. With single sign-on on, the directory account can sign in; closing it ends
//    the session and stops the next sign-in.
r = await call(owner, '/sso/config', { body: { enabled: true, label: 'Test Company', issuer: idp.issuer, clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, domains: 'test.local' } });
check('owner turns single sign-on on', r.status === 200 && r.data.enabled === true, `${r.status} ${r.data?.error || ''}`);
idp.control.user = { email: SCIM_USER, name: 'New Person', email_verified: true };
let flow = await ssoFlow();
check('directory person signs in through single sign-on', flow.callbackStatus === 302 && Boolean(flow.cookie), `${flow.callbackStatus} ${decodeURIComponent(flow.location).slice(0, 140)}`);
r = await call(flow.cookie, '/me');
check('directory person is signed in with the starting role', r.status === 200 && r.data.signedIn === true && r.data.person?.email === SCIM_USER && r.data.person?.role === 'worker', JSON.stringify({ signed: r.data?.signedIn, role: r.data?.person?.role, email: r.data?.person?.email }));
const userSession = flow.cookie;
r = await scim(token, 'PATCH', `/Users/${encodeURIComponent(userId)}`, {
  schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
  Operations: [{ op: 'replace', path: 'active', value: false }],
});
check('directory closes a person', r.status === 200 && r.data.active === false, `${r.status} ${r.data?.active}`);
r = await call(userSession, '/me');
check('closed person loses the open session', r.status === 200 && r.data.signedIn === false, JSON.stringify({ signedIn: r.data?.signedIn }));
flow = await ssoFlow();
check('closed person cannot sign in again', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 160));
r = await call(owner, '/access/review');
const closedRow = (r.data?.people || []).find((p) => p.email === SCIM_USER);
check('closed account shows as removed in access review', closedRow && closedRow.status === 'removed' && closedRow.canSignIn === false, JSON.stringify(closedRow || null));
r = await scim(token, 'PATCH', `/Users/${encodeURIComponent(userId)}`, {
  schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
  Operations: [{ op: 'Replace', value: { active: true, displayName: 'New Person Again' } }],
});
check('directory reopens a person and changes the name', r.status === 200 && r.data.active === true && r.data.displayName === 'New Person Again', `${r.status} ${r.data?.displayName}`);
flow = await ssoFlow();
check('reopened person can sign in again', flow.callbackStatus === 302 && Boolean(flow.cookie), `${flow.callbackStatus}`);
r = await scim(token, 'PUT', `/Users/${encodeURIComponent(userId)}`, {
  userName: SCIM_USER,
  displayName: 'New Person Final',
  title: 'Senior Lead',
  active: true,
  externalId: 'dir-456',
});
check('directory replaces a person', r.status === 200 && r.data.active === true && r.data.displayName === 'New Person Final' && r.data.title === 'Senior Lead' && r.data.externalId === 'dir-456', `${r.status} ${r.data?.displayName} ${r.data?.title}`);
r = await scim(token, 'PUT', `/Users/${encodeURIComponent(userId)}`, { userName: 'other@test.local', displayName: 'X', active: true });
check('directory cannot rename a person by userName', r.status === 400 && r.data?.scimType === 'mutability', `${r.status}`);

// 6. Owner and administrator accounts are protected.
r = await call(owner, '/me');
const ownerId = r.data?.person?.id || OWNER;
r = await scim(token, 'PATCH', `/Users/${encodeURIComponent(ownerId)}`, {
  schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
  Operations: [{ op: 'replace', path: 'active', value: false }],
});
check('directory cannot close the owner account', r.status === 403, `${r.status} ${r.data?.detail || ''}`);
r = await scim(token, 'DELETE', `/Users/${encodeURIComponent(ownerId)}`);
check('directory cannot remove the owner account', r.status === 403, `${r.status} ${r.data?.detail || ''}`);

// 7. Delete closes the account for good; adding the same address again rehires.
r = await scim(token, 'DELETE', `/Users/${encodeURIComponent(userId)}`);
check('directory removes a person', r.status === 204, `${r.status}`);
r = await scim(token, 'GET', `/Users/${encodeURIComponent(userId)}`);
check('removed person is gone from the directory list', r.status === 404, `${r.status}`);
flow = await ssoFlow();
check('removed person cannot sign in', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 160));
r = await scim(token, 'POST', '/Users', { userName: SCIM_USER, displayName: 'Returning Person', active: true });
check('directory can add a removed address again', r.status === 201 && r.data.active === true && r.data.displayName === 'Returning Person', `${r.status} ${r.data?.detail || ''}`);

// 8. Starting role can be sales associate; audit trail has the directory lines.
r = await call(owner, '/scim/config', { body: { defaultRole: 'sales' } });
check('owner sets the starting role to sales associate', r.status === 200 && r.data.defaultRole === 'sales', JSON.stringify(r.data));
r = await scim(token, 'POST', '/Users', { userName: 'directory.sales@test.local', displayName: 'Directory Sales', active: true });
check('new directory account gets the chosen starting role', r.status === 201, `${r.status} ${r.data?.detail || ''}`);
r = await call(owner, '/access/review');
const salesRow = (r.data?.people || []).find((p) => p.email === 'directory.sales@test.local');
check('sales-start account appears as sales associate', salesRow && salesRow.role === 'sales' && salesRow.canSignIn === true, JSON.stringify(salesRow || null));
r = await call(owner, '/audit/trail');
const trail = r.text || '';
check('directory changes are in the audit trail', r.status === 200 && /Directory added a person/i.test(trail) && /Directory closed a person/i.test(trail) && /Directory reopened a person/i.test(trail) && /Directory removed a person/i.test(trail) && /scim/i.test(trail), `${r.status} len=${trail.length}`);

// 9. Rotating the token stops the old one at once; turning SCIM off closes it.
r = await call(owner, '/scim/config', { body: { rotateToken: true, enabled: true } });
const token2 = r.data?.token || '';
check('owner rotates the SCIM token', r.status === 200 && token2 && token2 !== token && r.data.enabled === true, `${r.status}`);
r = await scim(token, 'GET', '/Users');
check('old token stops working after rotation', r.status === 401, `${r.status}`);
r = await scim(token2, 'GET', '/Users');
check('new token works', r.status === 200, `${r.status}`);
r = await call(owner, '/scim/config', { body: { enabled: false } });
check('owner turns SCIM off', r.status === 200 && r.data.enabled === false, `${r.status}`);
r = await scim(token2, 'GET', '/Users');
check('SCIM closes when it is switched off', r.status === 403, `${r.status}`);
r = await call(owner, '/scim/config');
check('last directory call is recorded for the owner', r.status === 200 && Boolean(r.data.lastSeenAt) && /Users|Added|Updated|Closed|Removed/i.test(r.data.lastAction || ''), `${r.data.lastSeenAt} ${r.data.lastAction}`);

console.log(`SCIM_FAILS ${fails}`);
await idp.close();
process.exit(fails ? 1 : 0);
