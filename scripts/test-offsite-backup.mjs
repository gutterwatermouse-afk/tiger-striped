// Off-site backup (C9): one encrypted daily copy in a second S3-compatible
// store, read back and checked, last 30 kept, owner-only restore and status.
//
//   source scripts/browser-env.sh
//   node scripts/test-offsite-backup.mjs
//
// The test runs its own S3 stand-in that verifies every AWS Signature Version 4
// request independently, a real local Tiger Striped server with off-site
// settings, and a second server with no off-site settings. It checks encryption,
// upload, read-back, pruning, secrets kept off screen and out of API answers,
// restoring the newest copy, the unlock command, unconfigured behavior and the
// phone screen.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { decryptBackup, offsiteConfig, offsiteDue } from '../shared/offsite.js';

const BUCKET = 'tiger-offsite-test';
const KEY_ID = 'OFFSITE_TEST_KEY_ID';
const APP_KEY = 'offsite-test-secret-key-0123456789';
const PASSPHRASE = 'correct horse battery staple 2026';
const REGION = 'us-test-1';
const PREFIX = 'tiger-striped/backups';

const rfc = (value) => encodeURIComponent(String(value)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const xmlEsc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ---------- 1. A local S3-compatible stand-in that checks SigV4 ---------- */

const objects = new Map();
const mock = { signed: 0, rejected: 0, puts: 0, deletes: 0, lastReject: '' };

function verifySigV4(req, body) {
  const auth = String(req.headers.authorization || '');
  const match = auth.match(/^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=([0-9a-f]{64})$/);
  if (!match) return 'missing or malformed Authorization header';
  const [, keyId, dateStamp, region, signedHeaders, signature] = match;
  if (keyId !== KEY_ID) return 'unknown key id';
  if (region !== REGION) return 'wrong region';
  const amzDate = String(req.headers['x-amz-date'] || '');
  if (!/^\d{8}T\d{6}Z$/.test(amzDate) || amzDate.slice(0, 8) !== dateStamp) return 'wrong x-amz-date';
  const payloadHash = sha256(body);
  if (req.headers['x-amz-content-sha256'] !== payloadHash) return 'payload hash does not match the body';
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pairs = [...url.searchParams.entries()]
    .map(([k, v]) => [rfc(k), rfc(v)])
    .sort(([ak, av], [bk, bv]) => (ak === bk ? (av < bv ? -1 : av > bv ? 1 : 0) : (ak < bk ? -1 : 1)));
  const canonicalQuery = pairs.map(([k, v]) => `${k}=${v}`).join('&');
  const names = signedHeaders.split(';');
  let canonicalHeaders = '';
  for (const name of names) {
    const value = req.headers[name];
    if (value === undefined) return `signed header ${name} is missing`;
    canonicalHeaders += `${name}:${String(value).trim().replace(/\s+/g, ' ')}\n`;
  }
  const canonicalRequest = [req.method, url.pathname, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
  const kDate = hmac('AWS4' + APP_KEY, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const expected = hmac(kSigning, stringToSign).toString('hex');
  if (expected !== signature) return 'signature mismatch';
  return '';
}

const s3 = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const fail = (status, code, message = code) => {
      res.writeHead(status, { 'content-type': 'application/xml' });
      res.end(`<Error><Code>${xmlEsc(code)}</Code><Message>${xmlEsc(message)}</Message></Error>`);
    };
    const bad = verifySigV4(req, body);
    if (bad) {
      mock.rejected += 1;
      mock.lastReject = bad;
      fail(403, 'SignatureDoesNotMatch', bad);
      return;
    }
    mock.signed += 1;
    const url = new URL(req.url, `http://${req.headers.host}`);
    const segments = url.pathname.split('/').filter(Boolean);
    if (decodeURIComponent(segments[0] || '') !== BUCKET) return fail(404, 'NoSuchBucket');
    const key = segments.slice(1).map(decodeURIComponent).join('/');
    if (req.method === 'PUT' && key) {
      objects.set(key, { body: Buffer.from(body), type: String(req.headers['content-type'] || ''), at: new Date() });
      mock.puts += 1;
      res.writeHead(200, { etag: `"${crypto.createHash('md5').update(body).digest('hex')}"` });
      res.end();
      return;
    }
    if (req.method === 'GET' && !key && url.searchParams.get('list-type') === '2') {
      const prefix = url.searchParams.get('prefix') || '';
      const rows = [...objects.keys()].filter((name) => name.startsWith(prefix)).sort().map((name) => {
        const object = objects.get(name);
        return `<Contents><Key>${xmlEsc(name)}</Key><LastModified>${object.at.toISOString()}</LastModified><Size>${object.body.length}</Size></Contents>`;
      }).join('');
      res.writeHead(200, { 'content-type': 'application/xml' });
      res.end(`<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>${xmlEsc(BUCKET)}</Name><Prefix>${xmlEsc(prefix)}</Prefix><IsTruncated>false</IsTruncated>${rows}</ListBucketResult>`);
      return;
    }
    if (req.method === 'GET' && key) {
      const object = objects.get(key);
      if (!object) return fail(404, 'NoSuchKey');
      res.writeHead(200, { 'content-type': object.type || 'application/octet-stream', 'content-length': object.body.length });
      res.end(object.body);
      return;
    }
    if (req.method === 'DELETE' && key) {
      objects.delete(key);
      mock.deletes += 1;
      res.writeHead(204);
      res.end();
      return;
    }
    fail(400, 'InvalidRequest');
  });
});

await new Promise((resolve) => s3.listen(0, '127.0.0.1', resolve));
const s3Port = s3.address().port;
const endpoint = `http://127.0.0.1:${s3Port}`;

/* ---------- 2. Two real servers: one connected, one not ---------- */

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-offsite-'));
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'OffsiteTest2026!';
const baseEnv = (() => {
  const env = { ...process.env };
  for (const key of ['OFFSITE_BACKUP_ENDPOINT', 'OFFSITE_BACKUP_REGION', 'OFFSITE_BACKUP_BUCKET', 'OFFSITE_BACKUP_KEY_ID', 'OFFSITE_BACKUP_APP_KEY', 'OFFSITE_BACKUP_PASSPHRASE', 'OFFSITE_BACKUP_PREFIX', 'TSF_OWNER_EMAIL', 'TSF_OWNER_PASSWORD', 'TSF_DATA_FILE', 'RESEND_API_KEY']) delete env[key];
  return env;
})();
const connectedPort = 3431;
const plainPort = 3432;
const connectedRoot = `http://127.0.0.1:${connectedPort}`;
const plainRoot = `http://127.0.0.1:${plainPort}`;
let connectedLog = '';
const connected = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...baseEnv,
    PORT: String(connectedPort),
    TSF_DATA_FILE: path.join(DIR, 'connected.json'),
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
    OFFSITE_BACKUP_ENDPOINT: endpoint,
    OFFSITE_BACKUP_REGION: REGION,
    OFFSITE_BACKUP_BUCKET: BUCKET,
    OFFSITE_BACKUP_KEY_ID: KEY_ID,
    OFFSITE_BACKUP_APP_KEY: APP_KEY,
    OFFSITE_BACKUP_PASSPHRASE: PASSPHRASE,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
connected.stdout.on('data', (chunk) => { connectedLog += String(chunk); });
connected.stderr.on('data', (chunk) => { connectedLog += String(chunk); });
const plain = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...baseEnv,
    PORT: String(plainPort),
    TSF_DATA_FILE: path.join(DIR, 'plain.json'),
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
    OFFSITE_BACKUP_ENDPOINT: '',
    OFFSITE_BACKUP_BUCKET: '',
    OFFSITE_BACKUP_KEY_ID: '',
    OFFSITE_BACKUP_APP_KEY: '',
    OFFSITE_BACKUP_PASSPHRASE: '',
  },
  stdio: 'ignore',
});

async function ready(root, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    try {
      if ((await fetch(`${root}/api/health`)).ok) return;
    } catch { /* not listening yet */ }
    await sleepFor(250);
  }
  throw new Error(`Server ${root} did not start. ${connectedLog.slice(-300)}`);
}

let browser = null;
const stopAll = () => {
  try { connected.kill('SIGTERM'); } catch {}
  try { plain.kill('SIGTERM'); } catch {}
  try { s3.close(); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stopAll);

async function signIn(root) {
  const res = await fetch(`${root}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: PASSWORD }),
  });
  assert.equal(res.status, 200, `Owner sign-in answered ${res.status} on ${root}`);
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie, 'Sign-in did not set a cookie.');
  const call = async (method, route, body) => {
    const out = await fetch(`${root}${route}`, {
      method,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), cookie },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await out.json().catch(() => ({}));
    return { status: out.status, data, raw: JSON.stringify(data) };
  };
  return { cookie, call };
}

try {
  await Promise.all([ready(connectedRoot), ready(plainRoot)]);

  /* ---------- 3. Owner only, and unconfigured is honest ---------- */

  for (const [method, route] of [['GET', '/api/backups/offsite'], ['POST', '/api/backups/offsite'], ['POST', '/api/backups/offsite/restore']]) {
    const res = await fetch(`${connectedRoot}${route}`, { method });
    assert.equal(res.status, 401, `${method} ${route} was answered ${res.status} signed out`);
  }
  console.log('signed-out calls to the off-site routes are turned away');

  const plainSession = await signIn(plainRoot);
  const plainStatus = await plainSession.call('GET', '/api/backups/offsite');
  assert.equal(plainStatus.status, 200);
  assert.equal(plainStatus.data.offsite.configured, false, 'A server without settings claimed off-site was connected');
  assert.ok(plainStatus.data.offsite.missing.includes('OFFSITE_BACKUP_ENDPOINT'), 'The unconfigured status does not name what is missing');
  assert.equal(plainStatus.data.offsite.last, null, 'An unconfigured server has a last off-site copy');
  const plainCopy = await plainSession.call('POST', '/api/backups/offsite', {});
  assert.equal(plainCopy.status, 503, `An unconfigured copy answered ${plainCopy.status}`);
  assert.match(String(plainCopy.data.error), /not connected/i, 'The unconfigured copy error is not clear');
  const plainRestore = await plainSession.call('POST', '/api/backups/offsite/restore', {});
  assert.equal(plainRestore.status, 503, `An unconfigured restore answered ${plainRestore.status}`);
  console.log('without store settings, the status says not connected and no copy is attempted');

  /* ---------- 4. Fresh status, save the office, seed old copies ---------- */

  const session = await signIn(connectedRoot);
  const status0 = await session.call('GET', '/api/backups/offsite');
  assert.equal(status0.status, 200);
  assert.equal(status0.data.offsite.configured, true, 'The connected server did not report configured');
  assert.deepEqual(status0.data.offsite.missing, [], 'The connected server still lists missing settings');
  assert.equal(status0.data.offsite.last, null, 'A connected server with no copy yet showed a last copy');
  assert.equal(status0.data.offsite.store, `127.0.0.1:${s3Port}`, `The status names store ${status0.data.offsite.store}`);
  assert.equal(status0.data.offsite.bucket, BUCKET);
  for (const secret of [APP_KEY, PASSPHRASE, KEY_ID]) {
    assert.ok(!status0.raw.includes(secret), 'The off-site status leaked a server secret');
  }

  let state = await session.call('GET', '/api/state');
  assert.equal(state.status, 200);
  const first = {
    ...(state.data.data && typeof state.data.data === 'object' ? state.data.data : {}),
    marker: 'offsite first copy',
    customers: [{ id: 'CUS-OFF-1', name: 'Nora Offsite', email: 'nora@example.com', phone: '403-555-0199', address: '9 Second Place', city: 'Calgary' }],
  };
  const saved = await session.call('PUT', '/api/state', { data: first, baseRev: state.data.rev });
  assert.equal(saved.status, 200, `The first save failed: ${saved.raw}`);
  console.log('the office record has a customer to protect');

  /* 31 old daily copies, so adding today's must prune the two oldest to keep 30. */
  const fakeDates = [];
  for (let day = 1; day <= 31; day += 1) {
    const stamp = `202610${String(day).padStart(2, '0')}`;
    fakeDates.push(stamp);
    objects.set(`${PREFIX}/d-${stamp}.enc`, { body: Buffer.from('old stand-in copy'), type: 'application/json', at: new Date('2026-10-01T00:00:00Z') });
  }
  assert.equal(objects.size, 31);

  /* ---------- 5. Copy off-site: encrypted upload, read back, prune ---------- */

  const beforePuts = mock.puts;
  const copied = await session.call('POST', '/api/backups/offsite', {});
  assert.equal(copied.status, 200, `The off-site copy answered ${copied.status}: ${copied.raw}`);
  assert.equal(copied.data.ok, true, 'The off-site copy did not say ok');
  const last = copied.data.offsite.last;
  assert.equal(last.ok, true, 'The off-site copy status is not ok');
  assert.equal(last.verified, true, 'The off-site copy was not read back and verified');
  assert.match(last.lastKey, /^d-\d{8}\.enc$/, `The off-site key is named ${last.lastKey}`);
  assert.ok(last.bytes > 0 && last.plainBytes > 0, 'The off-site copy reported no size');
  assert.equal(last.kept, 30, `The off-site copy kept ${last.kept} copies instead of 30`);
  assert.ok(last.lastAt && !Number.isNaN(Date.parse(last.lastAt)), 'The off-site copy has no time');
  for (const secret of [APP_KEY, PASSPHRASE, KEY_ID]) {
    assert.ok(!copied.raw.includes(secret), 'The copy answer leaked a server secret');
  }
  assert.equal(mock.puts, beforePuts + 1, 'More than one object was uploaded for one daily copy');
  assert.equal(mock.rejected, 0, `The stand-in store rejected a signature: ${mock.lastReject}`);
  assert.ok(mock.signed >= 5, 'The stand-in store did not see signed requests');
  console.log(`encrypted copy uploaded and read back: ${last.lastKey}, ${last.bytes} bytes, ${last.kept} kept`);

  const todayKey = `${PREFIX}/${last.lastKey}`;
  assert.ok(objects.has(todayKey), 'The stand-in store has no copy under the expected prefix');
  const uploaded = objects.get(todayKey).body.toString('utf8');
  for (const readable of ['Nora Offsite', 'nora@example.com', 'offsite first copy']) {
    assert.ok(!uploaded.includes(readable), `The uploaded copy holds readable office text: ${readable}`);
  }
  const envelope = JSON.parse(uploaded);
  assert.equal(envelope.format, 'tsf-offsite-v1');
  assert.equal(envelope.kdf, 'PBKDF2-SHA256');
  assert.equal(envelope.cipher, 'AES-256-GCM');
  const unlocked = await decryptBackup(envelope, PASSPHRASE);
  assert.ok(unlocked.includes('Nora Offsite'), 'The unlocked copy does not hold the customer');
  await assert.rejects(() => decryptBackup(envelope, 'wrong passphrase entirely'), /passphrase/i, 'A wrong passphrase unlocked the copy');
  console.log('the store holds only locked bytes; the passphrase unlocks the office record and a wrong one does not');

  const dailyKeys = [...objects.keys()].filter((name) => /^tiger-striped\/backups\/d-\d{8}\.enc$/.test(name)).sort();
  assert.equal(dailyKeys.length, 30, `After pruning the store holds ${dailyKeys.length} daily copies`);
  assert.ok(!objects.has(`${PREFIX}/d-${fakeDates[0]}.enc`), 'The oldest copy was not pruned');
  assert.ok(!objects.has(`${PREFIX}/d-${fakeDates[1]}.enc`), 'The second oldest copy was not pruned');
  assert.ok(objects.has(todayKey), 'The fresh copy was pruned by mistake');
  console.log('pruning keeps the newest 30 daily copies');

  const listedAll = await session.call('GET', '/api/backups');
  assert.equal(listedAll.status, 200);
  assert.equal(listedAll.data.offsite.configured, true, 'The backups list does not carry the off-site status');
  assert.equal(listedAll.data.offsite.last.lastKey, last.lastKey);
  for (const secret of [APP_KEY, PASSPHRASE, KEY_ID]) {
    assert.ok(!listedAll.raw.includes(secret), 'The backups list leaked a server secret');
  }

  /* ---------- 6. Unlock command for a downloaded copy ---------- */

  const encFile = path.join(DIR, 'download.enc');
  const outFile = path.join(DIR, 'office-backup.json');
  fs.writeFileSync(encFile, uploaded);
  const cli = spawnSync(process.execPath, ['scripts/decrypt-offsite-backup.mjs', encFile, '--out', outFile], {
    cwd: process.cwd(),
    env: { ...process.env, OFFSITE_BACKUP_PASSPHRASE: PASSPHRASE },
    encoding: 'utf8',
  });
  assert.equal(cli.status, 0, `The unlock command failed: ${cli.stderr}`);
  assert.ok(fs.readFileSync(outFile, 'utf8').includes('Nora Offsite'), 'The unlock command did not write the office backup');
  const wrongCli = spawnSync(process.execPath, ['scripts/decrypt-offsite-backup.mjs', encFile, '--out', path.join(DIR, 'wrong.json')], {
    cwd: process.cwd(),
    env: { ...process.env, OFFSITE_BACKUP_PASSPHRASE: 'not the right passphrase' },
    encoding: 'utf8',
  });
  assert.notEqual(wrongCli.status, 0, 'The unlock command accepted a wrong passphrase');
  console.log('the offline unlock command works with the passphrase and refuses a wrong one');

  /* ---------- 7. Change the office, then restore the newest off-site copy ---------- */

  state = await session.call('GET', '/api/state');
  const second = {
    ...(state.data.data && typeof state.data.data === 'object' ? state.data.data : {}),
    marker: 'changed after off-site copy',
    customers: [{ id: 'CUS-OFF-2', name: 'Changed Later', email: 'later@example.com' }],
  };
  const saved2 = await session.call('PUT', '/api/state', { data: second, baseRev: state.data.rev });
  assert.equal(saved2.status, 200, `The second save failed: ${saved2.raw}`);

  const restored = await session.call('POST', '/api/backups/offsite/restore', {});
  assert.equal(restored.status, 200, `The off-site restore answered ${restored.status}: ${restored.raw}`);
  assert.equal(restored.data.ok, true);
  assert.equal(restored.data.restored, last.lastKey, `The restore used ${restored.data.restored}`);
  state = await session.call('GET', '/api/state');
  assert.equal(state.status, 200, 'The existing sign-in was lost after the off-site restore');
  assert.equal(state.data.data.marker, 'offsite first copy', `The restore came back as ${state.data.data.marker}`);
  assert.ok((state.data.data.customers || []).some((c) => c.name === 'Nora Offsite'), 'The restored office lost the copied customer');
  assert.ok(!(state.data.data.customers || []).some((c) => c.name === 'Changed Later'), 'The restore kept work saved after the copy');
  const statusAfterRestore = await session.call('GET', '/api/backups/offsite');
  assert.equal(statusAfterRestore.data.offsite.lastRestore.key, last.lastKey, 'The status does not record the off-site restore');
  assert.ok(Date.parse(statusAfterRestore.data.offsite.lastRestore.at), 'The status restore time is missing');
  console.log('restoring the newest off-site copy brings the office back and leaves sign-in alone');

  /* ---------- 8. Schedule and config rules ---------- */

  const today = new Date('2026-12-29T12:00:00Z');
  assert.equal(offsiteDue(null, today), true, 'A first copy is not due');
  assert.equal(offsiteDue({ ok: true, day: '20261229', tryAt: '2026-12-29T11:00:00Z' }, today), false, 'A second copy on the same day is due');
  assert.equal(offsiteDue({ ok: true, day: '20261228', tryAt: '2026-12-28T12:00:00Z' }, today), true, 'A new day is not due');
  assert.equal(offsiteDue({ ok: false, tryAt: '2026-12-29T11:30:00Z' }, today), false, 'A failed copy retried inside the hour');
  assert.equal(offsiteDue({ ok: false, tryAt: '2026-12-29T09:00:00Z' }, today), true, 'A failed copy was not retried after an hour');
  assert.equal(offsiteConfig({}).configured, false);
  assert.ok(offsiteConfig({ OFFSITE_BACKUP_ENDPOINT: 'http://example.com' }).configured === false, 'A plain HTTP non-local endpoint was accepted');
  assert.equal(offsiteConfig({
    OFFSITE_BACKUP_ENDPOINT: 'https://storage.example.test',
    OFFSITE_BACKUP_BUCKET: 'b',
    OFFSITE_BACKUP_KEY_ID: 'k',
    OFFSITE_BACKUP_APP_KEY: 'a',
    OFFSITE_BACKUP_PASSPHRASE: 'long-enough-passphrase',
  }).configured, true, 'A complete HTTPS setting was rejected');
  console.log('daily due time, one-hour retry and settings checks hold');

  /* ---------- 9. The screen in Firefox: connected and not connected ---------- */

  const signInBrowser = async (root) => {
    const page = await (await browser.newContext()).newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(`${root}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
    /* Let the first session check finish redrawing the page, then fill the form. */
    await page.waitForTimeout(900);
    await page.fill('#si-email', OWNER);
    await page.fill('#si-password', PASSWORD);
    const loginAnswer = page.waitForResponse((res) => res.url().endsWith('/api/login') && res.request().method() === 'POST', { timeout: 20_000 });
    await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
    const answered = await loginAnswer;
    assert.equal(answered.status(), 200, `Browser sign-in answered ${answered.status()}`);
    let signedIn = false;
    for (let i = 0; i < 40; i += 1) {
      const me = await page.evaluate(async () => (await fetch('/api/me')).json());
      if (me.signedIn) { signedIn = true; break; }
      await sleepFor(200);
    }
    assert.ok(signedIn, 'The browser sign-in did not open a session.');
    /* The sign-in handler opens the welcome screen after it saves the session.
       Let that move finish before opening the data tools page. */
    await page.waitForFunction(() => location.hash === '#/welcome' || location.hash === '#/crew', null, { timeout: 10_000 }).catch(() => null);
    await page.waitForTimeout(700);
    await page.goto(`${root}/#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('#offsite-backup-card', { timeout: 20_000 });
    return { page, errors };
  };

  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  try {
    const { page, errors } = await signInBrowser(connectedRoot);
    await page.waitForFunction(() => /Last off-site copy|Connected|Needs a look/.test(document.querySelector('#offsite-backup-last')?.innerText || ''), null, { timeout: 20_000 });
    await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
    await page.waitForTimeout(300);
    const cardText = (await page.locator('#offsite-backup-card').innerText()).replace(/\s+/g, ' ');
    assert.ok(/Last off-site copy/i.test(cardText), 'The connected card does not show the last copy');
    assert.ok(/read back and unlocked/i.test(cardText), 'The connected card does not say the copy was checked');
    assert.ok(/30 of 30 kept|of 30 kept/i.test(cardText), 'The connected card does not show the 30-copy rule');
    assert.ok(!cardText.includes(PASSPHRASE) && !cardText.includes(APP_KEY) && !cardText.includes(KEY_ID), 'The card shows a server secret');
    assert.equal(await page.locator('#offsite-backup-card [data-action="backup-offsite"]').count(), 1, 'The copy button is missing');
    assert.equal(await page.locator('#offsite-backup-card [data-action="backup-offsite-restore-open"]').count(), 1, 'The off-site restore button is missing');

    const beforeClick = mock.puts;
    const copyAnswer = page.waitForResponse((res) => res.url().endsWith('/api/backups/offsite') && res.request().method() === 'POST', { timeout: 20_000 });
    await page.locator('#offsite-backup-card [data-action="backup-offsite"]').click();
    const answer = await copyAnswer;
    assert.equal(answer.status(), 200, `The screen copy button answered ${answer.status()}`);
    await page.waitForFunction(() => /Last off-site copy/i.test(document.querySelector('#offsite-backup-last')?.innerText || ''), null, { timeout: 20_000 });
    assert.equal(mock.puts, beforeClick + 1, 'The screen copy button did not upload a copy');
    console.log('Firefox: the owner sees the status, keys stay hidden, and the copy button sends an encrypted copy');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    assert.ok(over <= 1, `The data tools page scrolls ${over}px sideways on a phone`);
    assert.equal(errors.length, 0, `The connected page reported errors: ${errors.join(' | ')}`);
    console.log('Firefox: the off-site card fits a phone without scrolling sideways');

    const { page: plainPage, errors: plainErrors } = await signInBrowser(plainRoot);
    await plainPage.waitForFunction(() => /Not connected/i.test(document.querySelector('#offsite-backup-last')?.innerText || ''), null, { timeout: 20_000 });
    const plainText = (await plainPage.locator('#offsite-backup-card').innerText()).replace(/\s+/g, ' ');
    assert.ok(/Not connected/i.test(plainText), 'The card does not say not connected');
    assert.ok(/No copy leaves this host/i.test(plainText), 'The card does not say no copy leaves yet');
    assert.equal(await plainPage.locator('#offsite-backup-card [data-action="backup-offsite"]').count(), 0, 'An unconfigured card offers a copy button');
    assert.equal(plainErrors.length, 0, `The unconfigured page reported errors: ${plainErrors.join(' | ')}`);
    console.log('Firefox: without settings the card says not connected and offers no copy button');
  } finally {
    await browser.close();
    browser = null;
  }

  assert.equal(mock.rejected, 0, `The store rejected ${mock.rejected} signed requests: ${mock.lastReject}`);
  console.log(`Off-site backup check passed: ${mock.signed} signed requests accepted, none rejected`);
} finally {
  try { await browser?.close(); } catch {}
  try { connected.kill('SIGTERM'); } catch {}
  try { plain.kill('SIGTERM'); } catch {}
  await sleepFor(200);
  stopAll();
}
