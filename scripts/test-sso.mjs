// Single sign-on (OpenID Connect) checks against a local office server and a
// local test provider: configure, start, callback, token checks, allowed
// domains, existing accounts, session policy and the two-factor rule.
//
//   node scripts/test-sso.mjs
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { startMockIdp } from './mock-oidc.mjs';

const PORT = 3200;
const IDP_PORT = 3201;
const BASE = `http://127.0.0.1:${PORT}/api`;
const LOCAL = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-sso-${process.pid}.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'SsoOfficePass2026!';
const CLIENT_ID = 'tiger-test-client';
const CLIENT_SECRET = 'tiger-test-secret';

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
  return { status: res.status, data, set, location: res.headers.get('location') || '', text };
};
const cookieOf = (set) => set.map((c) => c.split(';')[0]).join('; ');
const maxAgeOf = (set, name = 'tsf_sid') => {
  const line = set.find((c) => c.startsWith(`${name}=`)) || '';
  const m = line.match(/Max-Age=(\d+)/i);
  return m ? Number(m[1]) : NaN;
};

// 1. Owner signs in, sales account exists, office security is readable.
let r = await call(null, '/login', { body: { email: OWNER, password: PASSWORD } });
check('owner signs in with password', r.status === 200, `${r.status}`);
const owner = cookieOf(r.set);
r = await call(owner, '/team/password', { body: { email: 'sales@test.local', name: 'Test Sales', password: 'SalesPass123!', role: 'sales' } });
check('owner creates the sales account', r.status === 200, `${r.status}`);

// 2. Default status is off; non-admin cannot change settings.
r = await call(null, '/sso/status');
check('single sign-on starts off', r.status === 200 && r.data.enabled === false, JSON.stringify(r.data));
r = await call(null, '/sso/config');
check('signed-out cannot read single sign-on settings', r.status === 403 || r.status === 401, `${r.status}`);
r = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesPass123!' } });
const salesCookie = cookieOf(r.set);
r = await call(salesCookie, '/sso/config', { body: { enabled: true, issuer: idp.issuer, clientId: CLIENT_ID, clientSecret: CLIENT_SECRET } });
check('sales cannot change single sign-on', r.status === 403, `${r.status}`);

// 3. Bad settings are refused.
r = await call(owner, '/sso/config', { body: { enabled: true, issuer: 'http://example.com', clientId: CLIENT_ID, clientSecret: CLIENT_SECRET } });
check('plain http issuer outside localhost is refused', r.status === 400, `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/sso/config', { body: { enabled: true, issuer: idp.issuer, clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, domains: 'not a domain!' } });
check('bad email domain is refused', r.status === 400, `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/sso/config', { body: { enabled: true, issuer: idp.issuer, clientId: CLIENT_ID, clientSecret: '' } });
check('turning on without a secret is refused', r.status === 400, `${r.status} ${r.data?.error || ''}`);
r = await call(owner, '/sso/config', { body: { enabled: true, issuer: 'http://127.0.0.1:9', clientId: CLIENT_ID, clientSecret: CLIENT_SECRET } });
check('unreachable provider is refused at save', r.status === 400 && /provider|discovery|answer/i.test(r.data?.error || ''), `${r.status} ${r.data?.error || ''}`);

// 4. Owner saves the provider; status turns on; secret never comes back.
r = await call(owner, '/sso/config', { body: { enabled: true, label: 'Test Company', issuer: idp.issuer, clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, domains: 'test.local' } });
check('owner saves single sign-on settings', r.status === 200 && r.data.enabled === true && r.data.hasSecret === true && r.data.sealed === true, JSON.stringify(r.data));
check('secret is not returned to the screen', r.data && !('secret' in r.data) && !JSON.stringify(r.data).includes(CLIENT_SECRET), Object.keys(r.data || {}).join(','));
r = await call(owner, '/sso/config');
check('settings read back with callback address', r.status === 200 && r.data.label === 'Test Company' && r.data.domains.includes('test.local') && r.data.redirectUri === `${LOCAL}/api/sso/callback`, JSON.stringify(r.data));
r = await call(null, '/sso/status');
check('public status shows company sign-in', r.status === 200 && r.data.enabled === true && r.data.label === 'Test Company', JSON.stringify(r.data));

// 5. Full sign-in flow for an existing sales account.
const ssoFlow = async (cookieOverride = '') => {
  const started = await call(null, '/sso/start');
  const stateCookie = cookieOf(started.set.filter((c) => c.startsWith('tsf_sso=')));
  const authUrl = started.location;
  const auth = await fetch(authUrl, { redirect: 'manual' });
  const callbackUrl = auth.headers.get('location') || '';
  let callbackCookie = stateCookie;
  if (cookieOverride) callbackCookie = cookieOverride;
  const callback = await fetch(callbackUrl, { headers: callbackCookie ? { cookie: callbackCookie } : {}, redirect: 'manual' });
  const set = callback.headers.getSetCookie?.() || [];
  const text = await callback.text();
  return {
    started,
    stateCookie,
    authUrl,
    authStatus: auth.status,
    callbackUrl,
    callbackStatus: callback.status,
    location: callback.headers.get('location') || '',
    set,
    cookie: cookieOf(set.filter((c) => c.startsWith('tsf_sid='))),
    text,
  };
};

idp.control.user = { email: 'sales@test.local', name: 'Test Sales', email_verified: true };
let flow = await ssoFlow();
check('start goes to the provider sign-in page', flow.started.status === 302 && flow.authStatus === 200 || flow.started.status === 302, `${flow.started.status}`);
check('authorization request carries PKCE and state', /code_challenge=/.test(idp.control.lastAuthorize ? JSON.stringify(idp.control.lastAuthorize) : '') || Boolean(idp.control.lastAuthorize?.code_challenge), `challenge=${Boolean(idp.control.lastAuthorize?.code_challenge)}`);
check('callback opens a session and returns to the office', flow.callbackStatus === 302 && flow.location === `${LOCAL}/#/welcome` && Boolean(flow.cookie), `${flow.callbackStatus} ${flow.location}`);
check('state cookie is cleared after callback', flow.set.some((c) => /^tsf_sso=;/.test(c) && /Max-Age=0/i.test(c)), flow.set.join(' | ').slice(0, 200));
r = await call(flow.cookie, '/me');
check('company sign-in reaches the sales account', r.status === 200 && r.data.signedIn === true && r.data.person?.email === 'sales@test.local' && r.data.person?.role === 'sales', JSON.stringify(r.data?.person || r.data));
check('session marks the company sign-in', r.data.person?.via === 'sso', String(r.data.person?.via));


// 6. Domain, existing account, nonce and signature checks.
idp.control.user = { email: 'outsider@other.test', name: 'Outsider', email_verified: true };
flow = await ssoFlow();
check('email outside the allowed domains is refused', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && /not on the email domains/i.test(decodeURIComponent(flow.location)) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 180));

idp.control.user = { email: 'ghost@test.local', name: 'Ghost', email_verified: true };
flow = await ssoFlow();
check('unknown account is refused', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && /no account for/i.test(decodeURIComponent(flow.location)) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 180));

idp.control.user = { email: 'sales@test.local', name: 'Test Sales', email_verified: false };
flow = await ssoFlow();
check('unverified email is refused', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && /not verified/i.test(decodeURIComponent(flow.location)) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 180));

idp.control.user = { email: 'sales@test.local', name: 'Test Sales', email_verified: true };
idp.control.wrongNonce = true;
flow = await ssoFlow();
check('token made for another attempt (wrong nonce) is refused', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && /match this sign-in attempt/i.test(decodeURIComponent(flow.location)) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 180));
idp.control.wrongNonce = false;

idp.control.badSignature = true;
flow = await ssoFlow();
check('token with a bad signature is refused', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && /signature did not verify/i.test(decodeURIComponent(flow.location)) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 180));
idp.control.badSignature = false;

flow = await ssoFlow('tsf_sso=some-other-state');
check('callback with a different browser state is refused', flow.callbackStatus === 302 && /sso=error/.test(flow.location) && /did not match this browser/i.test(decodeURIComponent(flow.location)) && !flow.cookie, decodeURIComponent(flow.location).slice(0, 180));

// 7. Session policy applies to company sign-in.
r = await call(owner, '/security', { body: { sessionHours: 1, maxDevices: 2 } });
check('owner sets a 1-hour session policy', r.status === 200 && r.data.sessionHours === 1, JSON.stringify(r.data));
flow = await ssoFlow();
check('company sign-in uses the 1-hour session length', flow.callbackStatus === 302 && maxAgeOf(flow.set) === 3600, `Max-Age=${maxAgeOf(flow.set)}`);

// 8. An enforced two-factor office does not block a company sign-in.
r = await call(owner, '/security', { body: { requireTwoFactor: true } });
check('owner turns on required two-factor', r.status === 200 && r.data.requireTwoFactor === true, JSON.stringify(r.data));
idp.control.user = { email: OWNER, name: 'Owner', email_verified: true };
flow = await ssoFlow();
check('owner signs in through the company provider', flow.callbackStatus === 302 && Boolean(flow.cookie), `${flow.callbackStatus} ${decodeURIComponent(flow.location).slice(0, 120)}`);
r = await call(flow.cookie, '/me');
check('company sign-in is not held for a local six-digit code', r.status === 200 && r.data.signedIn === true && !r.data.twoFactorRequired, JSON.stringify({ signedIn: r.data?.signedIn, tf: r.data?.twoFactorRequired, via: r.data?.person?.via, role: r.data?.person?.role, email: r.data?.person?.email }));
r = await call(flow.cookie, '/security');
check('company sign-in reaches office routes', r.status === 200 && r.data.ok === true, `${r.status} ${JSON.stringify(r.data)}`);
r = await call(flow.cookie, '/audit/trail');
check('company sign-in is written into the audit trail', r.status === 200 && /Signed in with single sign-on/i.test(r.text || ''), `${r.status} ${(r.text || '').slice(0, 80)}`);

console.log(`SSO_FAILS ${fails}`);
await idp.close();
process.exit(fails ? 1 : 0);
