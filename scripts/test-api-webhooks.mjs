// API keys and webhooks (D2): read-only API for customers, jobs and invoices,
// and signed webhook messages for job created, job updated and invoice paid.
//
//   source scripts/browser-env.sh
//   node scripts/test-api-webhooks.mjs
//
// A pass means: only the owner manages keys and webhooks; a key is shown once
// and stored hashed; the API reads customers, jobs and invoices with paging and
// stops at once when revoked; webhook addresses must be https or localhost and
// their secrets are sealed on the office record; job created, job updated and
// invoice paid arrive signed with the right HMAC and body; a changed invoice
// that stays paid does not fire again; a failing address is logged and retried
// later; and the owner screen creates a key and sets a webhook on desktop and
// phone with no sideways scroll and no page errors.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'ApiWebhooks2026!';
const SECRET_KEY = 'api-webhooks-test-secret-key';
const DIR = `/tmp/tsf-api-webhooks-${process.pid}`;
const PORT = 3164;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const BROWSER_PORT = 3165;
const BROWSER_ROOT = `http://127.0.0.1:${BROWSER_PORT}/`;
const RECEIVER_PORT = 3166;
const RECEIVER = `http://127.0.0.1:${RECEIVER_PORT}`;

const startServer = (port, dataFile, logFile) => {
  const env = {
    ...process.env,
    PORT: String(port),
    TSF_DATA_FILE: dataFile,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    TSF_SECRET_KEY: SECRET_KEY,
    RESEND_API_KEY: '',
  };
  const out = fs.openSync(logFile, 'a');
  const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: ['ignore', out, out] });
  child.on('exit', () => {
    try { fs.closeSync(out); } catch {}
  });
  return child;
};

fs.mkdirSync(DIR, { recursive: true });
const storeFile = path.join(DIR, 'store.json');
const server = startServer(PORT, storeFile, path.join(DIR, 'server.log'));
const browserStore = path.join(DIR, 'browser-store.json');
const browserServer = startServer(BROWSER_PORT, browserStore, path.join(DIR, 'browser-server.log'));

/* A small receiver: /ok answers 200 and /fail answers 500, and every request is
   kept so the test can check the body and the signature. */
const received = [];
const receiver = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    const raw = Buffer.concat(chunks).toString('utf8');
    received.push({ path: req.url || '', method: req.method || '', headers: req.headers, raw, at: Date.now() });
    if (String(req.url || '').startsWith('/fail')) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end('{"ok":false}');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"ok":true}');
  });
});
await new Promise((resolve) => receiver.listen(RECEIVER_PORT, '127.0.0.1', resolve));

let browser = null;
const stopAll = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { browserServer.kill('SIGTERM'); } catch {}
  try { receiver.close(); } catch {}
  try { if (browser) browser.close().catch(() => null); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stopAll);

async function waitReady(root, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    try {
      if ((await fetch(`${root}api/health`)).ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Server ${root} did not start.`);
}

async function signIn(root, email = OWNER, password = PASSWORD) {
  const res = await fetch(`${root}api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Sign-in answered ${res.status} for ${email}`);
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie, 'Sign-in did not set a cookie');
  const base = root.replace(/\/+$/, '');
  const call = async (method, route, body, useCookie = cookie) => {
    const out = await fetch(`${base}/${String(route).replace(/^\/+/, '')}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(useCookie ? { cookie: useCookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await out.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { text }; }
    return { status: out.status, data, text };
  };
  return { cookie, call };
}

const readStore = () => JSON.parse(fs.readFileSync(storeFile, 'utf8'));
const bearer = async (token, route, method = 'GET') => {
  const res = await fetch(`${LOCAL}${route.replace(/^\/+/, '')}`, {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};
const waitForReceived = async (match, timeoutMs = 8000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const hit = received.find(match);
    if (hit) return hit;
    await sleep(80);
  }
  throw new Error(`No webhook matched in ${timeoutMs} ms. Received: ${received.map((one) => `${one.path}:${one.headers['x-tiger-event'] || ''}`).join(', ') || 'none'}`);
};
const checkSignature = (hit, secret, event, id) => {
  assert.equal(hit.headers['x-tiger-event'], event, `The webhook event header was ${hit.headers['x-tiger-event']}`);
  assert.match(String(hit.headers['x-tiger-delivery'] || ''), /^WH-[A-F0-9]{8}$/);
  assert.match(String(hit.headers['x-tiger-timestamp'] || ''), /^\d{9,11}$/);
  const expect = `sha256=${createHmac('sha256', secret).update(`${hit.headers['x-tiger-timestamp']}.${hit.raw}`).digest('hex')}`;
  assert.equal(hit.headers['x-tiger-signature'], expect, 'The webhook signature did not match the body and secret');
  const body = JSON.parse(hit.raw);
  assert.equal(body.id, hit.headers['x-tiger-delivery']);
  assert.equal(body.event, event);
  if (id) assert.equal(body[event.startsWith('invoice') ? 'invoice' : 'job'].id, id);
  return body;
};

try {
  await Promise.all([waitReady(LOCAL), waitReady(BROWSER_ROOT)]);
  const session = await signIn(LOCAL);

  /* ---------- 1. Owner-only management ---------- */

  const anonKeys = await fetch(`${LOCAL}api/api-keys`);
  assert.equal(anonKeys.status, 401, `A signed-out key list was answered ${anonKeys.status}`);
  const anonHooks = await fetch(`${LOCAL}api/webhooks`);
  assert.equal(anonHooks.status, 401, `A signed-out webhook list was answered ${anonHooks.status}`);

  const signup = await fetch(`${LOCAL}api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'API Test Customer', email: 'api.test.customer@example.com', password: 'CustomerPass2026!', phone: '403-555-0199' }),
  });
  assert.equal(signup.status, 201, `Customer sign-up answered ${signup.status}`);
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const customerKeys = await session.call('GET', '/api/api-keys', undefined, customerCookie);
  assert.equal(customerKeys.status, 403, `A customer key list was answered ${customerKeys.status}`);
  const customerHook = await session.call('POST', '/api/webhooks', { event: 'job.created', url: `${RECEIVER}/ok` }, customerCookie);
  assert.equal(customerHook.status, 403, `A customer webhook change was answered ${customerHook.status}`);

  /* A second administrator (not the owner address) is refused too. */
  const madeAdmin = await session.call('POST', '/api/staff/login', { email: 'second.admin@example.com', name: 'Second Admin', password: 'SecondAdmin2026!', role: 'admin' });
  assert.ok([200, 201].includes(madeAdmin.status), `Making a second administrator answered ${madeAdmin.status}`);
  const secondAdmin = await signIn(LOCAL, 'second.admin@example.com', 'SecondAdmin2026!');
  const secondKeys = await secondAdmin.call('GET', '/api/api-keys');
  assert.equal(secondKeys.status, 403, `A non-owner administrator key list was answered ${secondKeys.status}`);
  const secondHook = await secondAdmin.call('POST', '/api/webhooks', { event: 'job.created', url: `${RECEIVER}/ok` });
  assert.equal(secondHook.status, 403, `A non-owner administrator webhook change was answered ${secondHook.status}`);
  console.log('signed-out, customer and non-owner administrator calls to keys and webhooks are refused');

  /* ---------- 2. Seed the office with two customers, two jobs, one invoice ---------- */

  const first = await session.call('GET', '/api/state');
  assert.equal(first.status, 200);
  const seed = first.data.data && typeof first.data.data === 'object' ? first.data.data : {};
  seed.customers = [
    { id: 'CUS-API-1', name: 'API Customer One', email: 'api.customer1@example.com', phone: '403-555-0101', city: 'Calgary', createdAt: '2026-12-01T10:00:00.000Z' },
    { id: 'CUS-API-2', name: 'API Customer Two', email: 'api.customer2@example.com', phone: '403-555-0102', city: 'Edmonton', createdAt: '2026-12-02T10:00:00.000Z' },
  ];
  seed.roofing = seed.roofing && typeof seed.roofing === 'object' ? seed.roofing : {};
  seed.roofing.workOrders = [
    { id: 'JOB-API-1', title: 'First API job', status: 'draft', customerEmail: 'api.customer1@example.com', total: 1000, createdAt: '2026-12-03T10:00:00.000Z' },
    { id: 'JOB-API-2', title: 'Second API job', status: 'scheduled', customerEmail: 'api.customer2@example.com', total: 2000, createdAt: '2026-12-04T10:00:00.000Z' },
  ];
  seed.invoices = [
    { id: 'INV-API-1', number: 'INV-API-1001', woId: 'JOB-API-1', customerEmail: 'api.customer1@example.com', status: 'sent', amount: 1000, total: 1050, paidAt: '' },
  ];
  const seeded = await session.call('PUT', '/api/state', { baseRev: first.data.rev || 0, data: seed });
  assert.equal(seeded.status, 200, `Seed save answered ${seeded.status}: ${seeded.data.error || ''}`);

  /* ---------- 3. API keys: create, hash, read, page, revoke ---------- */

  const createdKey = await session.call('POST', '/api/api-keys', { name: 'Accounting sync' });
  assert.equal(createdKey.status, 201, `Key create answered ${createdKey.status}: ${createdKey.data.error || ''}`);
  const token = String(createdKey.data.token || '');
  const parsed = /^tsk_(AK-[A-F0-9]{8})_([a-f0-9]{48})$/.exec(token);
  assert.ok(parsed, `The new key has an unexpected shape: ${token}`);
  const keyId = parsed[1];
  const keySecret = parsed[2];
  assert.equal(createdKey.data.key.id, keyId);
  assert.equal(createdKey.data.key.scopes[0], 'read');
  assert.match(createdKey.data.key.prefix, /^tsk_AK-/);
  assert.ok(!JSON.stringify(createdKey.data).includes('hash'), 'The key answer leaked a hash field');

  const heldKeys = readStore();
  const storedKey = (heldKeys.apiKeys || []).find((one) => one.id === keyId);
  assert.ok(storedKey, 'The created key is not on the office record');
  assert.match(String(storedKey.hash), /^[a-f0-9]{64}$/, 'The stored key fingerprint is not a SHA-256 hash');
  assert.ok(!JSON.stringify(heldKeys.apiKeys).includes(keySecret), 'The office record holds the plain key secret');
  const listedKeys = await session.call('GET', '/api/api-keys');
  assert.equal(listedKeys.status, 200);
  assert.equal(listedKeys.data.keys.length, 1);
  assert.ok(!JSON.stringify(listedKeys.data).includes(keySecret), 'The key list leaked the secret');
  assert.ok(!JSON.stringify(listedKeys.data).includes('hash'), 'The key list leaked the hash');

  const noAuth = await bearer('', '/api/v1/customers');
  assert.equal(noAuth.status, 401, `A read without a key was answered ${noAuth.status}`);
  const badKey = await bearer(`tsk_AK-00000000_${'0'.repeat(48)}`, '/api/v1/customers');
  assert.equal(badKey.status, 401, `A read with a bad key was answered ${badKey.status}`);
  const readMe = await bearer(token, '/api/v1/me');
  assert.equal(readMe.status, 200, `v1/me answered ${readMe.status}`);
  assert.equal(readMe.data.key.id, keyId);
  assert.deepEqual(readMe.data.resources, ['customers', 'jobs', 'invoices']);

  const customers1 = await bearer(token, '/api/v1/customers?limit=1');
  assert.equal(customers1.status, 200, `customers read answered ${customers1.status}`);
  assert.equal(customers1.data.resource, 'customers');
  assert.equal(customers1.data.total, 2);
  assert.equal(customers1.data.count, 1);
  assert.equal(customers1.data.records[0].id, 'CUS-API-1');
  assert.ok(customers1.data.nextCursor, 'The first page has no next cursor');
  const customers2 = await bearer(token, `/api/v1/customers?limit=1&cursor=${encodeURIComponent(customers1.data.nextCursor)}`);
  assert.equal(customers2.status, 200);
  assert.equal(customers2.data.count, 1);
  assert.equal(customers2.data.records[0].id, 'CUS-API-2');
  assert.equal(customers2.data.nextCursor, null);
  const jobsRead = await bearer(token, '/api/v1/jobs');
  assert.equal(jobsRead.status, 200);
  assert.deepEqual(jobsRead.data.records.map((one) => one.id).sort(), ['JOB-API-1', 'JOB-API-2']);
  const invoicesRead = await bearer(token, '/api/v1/invoices');
  assert.equal(invoicesRead.status, 200);
  assert.equal(invoicesRead.data.records[0].id, 'INV-API-1');
  const notAllowed = await bearer(token, '/api/v1/jobs', 'POST');
  assert.equal(notAllowed.status, 405, `A write to the read-only API was answered ${notAllowed.status}`);
  const missing = await bearer(token, '/api/v1/payroll');
  assert.equal(missing.status, 404, `An unknown API resource was answered ${missing.status}`);
  const usedKeys = await session.call('GET', '/api/api-keys');
  assert.ok(usedKeys.data.keys[0].lastUsedAt, 'The key last-used time was not recorded');

  const revoke = await session.call('POST', '/api/api-keys/revoke', { id: keyId });
  assert.equal(revoke.status, 200, `Key revoke answered ${revoke.status}`);
  const afterRevoke = await bearer(token, '/api/v1/customers');
  assert.equal(afterRevoke.status, 401, `A revoked key read was answered ${afterRevoke.status}`);
  const revokeAgain = await session.call('POST', '/api/api-keys/revoke', { id: keyId });
  assert.equal(revokeAgain.status, 200);
  assert.equal(revokeAgain.data.already, true);
  console.log('API key created once, stored hashed, read and paged three lists, and stopped at once when revoked');

  /* ---------- 4. Webhook setup and sealing ---------- */

  const badProtocol = await session.call('POST', '/api/webhooks', { event: 'job.created', url: 'ftp://example.com/hook' });
  assert.equal(badProtocol.status, 400, `A non-web address was answered ${badProtocol.status}`);
  const plainHttp = await session.call('POST', '/api/webhooks', { event: 'job.created', url: 'http://example.com/hook' });
  assert.equal(plainHttp.status, 400, `A non-local http address was answered ${plainHttp.status}`);
  const badEvent = await session.call('POST', '/api/webhooks', { event: 'customer.created', url: `${RECEIVER}/ok` });
  assert.equal(badEvent.status, 400, `An unknown webhook event was answered ${badEvent.status}`);

  const secrets = {};
  for (const event of ['job.created', 'job.updated', 'invoice.paid']) {
    const saved = await session.call('POST', '/api/webhooks', { event, url: `${RECEIVER}/ok` });
    assert.equal(saved.status, 200, `Saving ${event} answered ${saved.status}: ${saved.data.error || ''}`);
    assert.match(String(saved.data.webhook.secret || ''), /^whsec_[a-f0-9]{48}$/);
    secrets[event] = saved.data.webhook.secret;
  }
  const hooksGet = await session.call('GET', '/api/webhooks');
  assert.equal(hooksGet.status, 200);
  assert.equal(hooksGet.data.webhooks.length, 3);
  for (const event of ['job.created', 'job.updated', 'invoice.paid']) {
    const row = hooksGet.data.webhooks.find((one) => one.event === event);
    assert.equal(row.url, `${RECEIVER}/ok`);
    assert.equal(row.secret, secrets[event], `The ${event} secret read back wrong`);
  }
  const heldHooks = readStore();
  for (const event of ['job.created', 'job.updated', 'invoice.paid']) {
    const stored = heldHooks.webhooks ? heldHooks.webhooks[event] : null;
    assert.ok(stored && String(stored.secret || '').startsWith('enc:v1:'), `The ${event} secret is not sealed on the office record`);
    assert.ok(!String(stored.secret).includes(secrets[event]), `The ${event} secret is stored in plain text`);
  }
  assert.ok(!JSON.stringify(heldHooks.webhooks || {}).includes(secrets['job.created']), 'A webhook secret appears in plain text on the office record');
  console.log('webhook addresses checked, and all three secrets are sealed on the office record');

  /* ---------- 5. Job created, job updated and invoice paid fire signed messages ---------- */

  const addJobState = await session.call('GET', '/api/state');
  const addJobData = addJobState.data.data;
  const revBeforeNewJob = addJobState.data.rev;
  addJobData.roofing.workOrders.unshift({ id: 'JOB-API-NEW', title: 'New roof from a save', status: 'draft', customerEmail: 'api.customer1@example.com', total: 4200, createdAt: new Date().toISOString() });
  const addJobSave = await session.call('PUT', '/api/state', { baseRev: revBeforeNewJob, data: addJobData });
  assert.equal(addJobSave.status, 200, `Job create save answered ${addJobSave.status}: ${addJobSave.data.error || ''}`);
  const createdHit = await waitForReceived((one) => one.headers['x-tiger-event'] === 'job.created' && JSON.parse(one.raw).job.id === 'JOB-API-NEW');
  const createdBody = checkSignature(createdHit, secrets['job.created'], 'job.created', 'JOB-API-NEW');
  assert.equal(createdBody.job.title, 'New roof from a save');
  assert.equal(createdBody.job.customerEmail, 'api.customer1@example.com');
  assert.equal(createdBody.rev, Number(addJobSave.data.rev));
  assert.equal(createdBody.job.photo, undefined);

  const updateJobState = await session.call('GET', '/api/state');
  const updateJobData = updateJobState.data.data;
  const revBeforeJobUpdate = updateJobState.data.rev;
  const oldJob = updateJobData.roofing.workOrders.find((one) => one.id === 'JOB-API-1');
  assert.ok(oldJob, 'The seeded job is missing');
  oldJob.status = 'in progress';
  oldJob.title = 'First API job · changed';
  const updateJobSave = await session.call('PUT', '/api/state', { baseRev: revBeforeJobUpdate, data: updateJobData });
  assert.equal(updateJobSave.status, 200, `Job update save answered ${updateJobSave.status}: ${updateJobSave.data.error || ''}`);
  const updatedHit = await waitForReceived((one) => one.headers['x-tiger-event'] === 'job.updated' && JSON.parse(one.raw).job.id === 'JOB-API-1');
  const updatedBody = checkSignature(updatedHit, secrets['job.updated'], 'job.updated', 'JOB-API-1');
  assert.equal(updatedBody.job.status, 'in progress');
  assert.equal(updatedBody.job.title, 'First API job · changed');

  const payState = await session.call('GET', '/api/state');
  const payData = payState.data.data;
  const revBeforePaid = payState.data.rev;
  const invoice = payData.invoices.find((one) => one.id === 'INV-API-1');
  assert.ok(invoice, 'The seeded invoice is missing');
  assert.equal(invoice.status, 'sent');
  invoice.status = 'paid';
  invoice.paidAt = new Date().toISOString();
  invoice.amountPaid = 1050;
  const paySave = await session.call('PUT', '/api/state', { baseRev: revBeforePaid, data: payData });
  assert.equal(paySave.status, 200, `Invoice paid save answered ${paySave.status}: ${paySave.data.error || ''}`);
  const paidHit = await waitForReceived((one) => one.headers['x-tiger-event'] === 'invoice.paid' && JSON.parse(one.raw).invoice.id === 'INV-API-1');
  const paidBody = checkSignature(paidHit, secrets['invoice.paid'], 'invoice.paid', 'INV-API-1');
  assert.equal(paidBody.invoice.status, 'paid');
  assert.equal(paidBody.invoice.amountPaid, 1050);

  /* Updating a paid invoice again must not send a second invoice.paid. */
  const paidCountBefore = received.filter((one) => one.headers['x-tiger-event'] === 'invoice.paid').length;
  const againState = await session.call('GET', '/api/state');
  const againData = againState.data.data;
  const revBeforeAgain = againState.data.rev;
  const paidAgain = againData.invoices.find((one) => one.id === 'INV-API-1');
  paidAgain.notes = 'Paid and filed';
  const againSave = await session.call('PUT', '/api/state', { baseRev: revBeforeAgain, data: againData });
  assert.equal(againSave.status, 200);
  await sleep(1200);
  const paidCountAfter = received.filter((one) => one.headers['x-tiger-event'] === 'invoice.paid').length;
  assert.equal(paidCountAfter, paidCountBefore, 'A paid invoice that stayed paid sent a second invoice.paid');
  console.log('job.created, job.updated and invoice.paid arrived with valid signatures; a paid invoice did not fire twice');

  /* ---------- 6. A failing address is logged, kept for a retry, then removed ---------- */

  const setFail = await session.call('POST', '/api/webhooks', { event: 'job.updated', url: `${RECEIVER}/fail` });
  assert.equal(setFail.status, 200, `Setting the failing address answered ${setFail.status}`);
  assert.equal(setFail.data.webhook.secret, secrets['job.updated'], 'Saving without rotate changed the secret');
  const failState = await session.call('GET', '/api/state');
  const failData = failState.data.data;
  const revBeforeFail = failState.data.rev;
  const jobForFail = failData.roofing.workOrders.find((one) => one.id === 'JOB-API-2');
  jobForFail.notes = 'This update goes to a failing address';
  const failSave = await session.call('PUT', '/api/state', { baseRev: revBeforeFail, data: failData });
  assert.equal(failSave.status, 200);
  const failHit = await waitForReceived((one) => one.path.startsWith('/fail') && one.headers['x-tiger-event'] === 'job.updated');
  checkSignature(failHit, secrets['job.updated'], 'job.updated', 'JOB-API-2');

  let failedRow = null;
  let pendingRetry = null;
  for (let i = 0; i < 60; i += 1) {
    const log = await session.call('GET', '/api/webhooks');
    failedRow = (log.data.deliveries || []).find((one) => one.event === 'job.updated' && !one.ok && one.attempt === 1);
    pendingRetry = (log.data.pending || []).find((one) => one.event === 'job.updated');
    if (failedRow && pendingRetry) break;
    await sleep(150);
  }
  assert.ok(failedRow, 'The failed delivery was not written to the delivery log');
  assert.equal(failedRow.status, 500);
  assert.equal(failedRow.willRetry, true);
  assert.ok(pendingRetry, 'The failed delivery was not kept for a retry');
  assert.equal(pendingRetry.attempts, 1);

  const removed = await session.call('POST', '/api/webhooks', { event: 'job.updated', url: '' });
  assert.equal(removed.status, 200);
  assert.equal(removed.data.removed, true);
  const afterRemove = await session.call('GET', '/api/webhooks');
  assert.equal(afterRemove.data.webhooks.find((one) => one.event === 'job.updated').url, '');
  assert.equal((afterRemove.data.pending || []).some((one) => one.event === 'job.updated'), false, 'Removing the webhook left a pending retry behind');
  const trail = await session.call('GET', '/api/audit/trail');
  assert.equal(trail.status, 200);
  for (const action of ['API key created', 'API key revoked', 'Webhook set', 'Webhook removed']) {
    assert.ok(trail.text.includes(action), `The audit trail does not hold "${action}"`);
  }
  console.log('failing delivery logged with retry kept, removing the webhook cleared the retry, audit trail holds every change');

  /* ---------- 7. The owner screen: create a key, set a webhook, revoke, phone fit ---------- */

  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.goto(`${BROWSER_ROOT}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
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
    await sleep(200);
  }
  assert.ok(signedIn, 'Browser sign-in did not open a session');
  await page.waitForFunction(() => location.hash === '#/welcome' || location.hash === '#/crew', null, { timeout: 10_000 }).catch(() => null);
  await page.goto(`${BROWSER_ROOT}#/api-access`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#api-access-keys', { timeout: 20_000 });
  await page.waitForTimeout(900);

  await page.fill('#api-key-name', 'Browser sync');
  await page.locator('[data-action="api-access-key-create"]').click();
  await page.waitForSelector('#api-access-new-token', { timeout: 20_000 });
  const shownToken = (await page.locator('#api-access-token-value').innerText()).trim();
  assert.match(shownToken, /^tsk_AK-[A-F0-9]{8}_[a-f0-9]{48}$/, 'The screen did not show the new key once');
  await page.waitForFunction(() => /Browser sync/i.test(document.querySelector('#api-access-key-list')?.innerText || ''), null, { timeout: 10_000 });
  await page.fill('[id="webhook-url-job.created"]', `${RECEIVER}/ok`);
  const saveAnswer = page.waitForResponse((res) => res.url().endsWith('/api/webhooks') && res.request().method() === 'POST', { timeout: 20_000 });
  await page.locator('[data-action="api-access-webhook-save"][data-event="job.created"]').click();
  const savedRes = await saveAnswer;
  assert.equal(savedRes.status(), 200, `The screen webhook save answered ${savedRes.status()}`);
  await page.waitForSelector('[id="webhook-secret-job.created"]', { timeout: 20_000 });
  const shownSecret = (await page.locator('[id="webhook-secret-job.created"]').innerText()).trim();
  assert.match(shownSecret, /^whsec_[a-f0-9]{48}$/, 'The screen did not show the webhook signing secret');

  const browserCheck = await (async () => {
    const login = await fetch(`${BROWSER_ROOT}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: PASSWORD }) });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const keys = await (await fetch(`${BROWSER_ROOT}api/api-keys`, { headers: { cookie } })).json();
    const hooks = await (await fetch(`${BROWSER_ROOT}api/webhooks`, { headers: { cookie } })).json();
    return { keys: keys.keys || [], hooks: (hooks.webhooks || []).find((one) => one.event === 'job.created') || null };
  })();
  assert.ok(browserCheck.keys.some((one) => one.name === 'Browser sync'), 'The key made on screen was not saved');
  assert.ok(browserCheck.hooks && browserCheck.hooks.url === `${RECEIVER}/ok`, 'The webhook saved on screen is wrong');
  assert.equal(browserCheck.hooks.secret, shownSecret);

  await page.locator('[data-action="api-access-key-revoke"]').first().click();
  await page.waitForFunction(() => /Revoked/i.test(document.querySelector('#api-access-key-list')?.innerText || ''), null, { timeout: 20_000 });
  const revokedOnServer = await (async () => {
    const login = await fetch(`${BROWSER_ROOT}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: PASSWORD }) });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const keys = await (await fetch(`${BROWSER_ROOT}api/api-keys`, { headers: { cookie } })).json();
    return (keys.keys || []).find((one) => one.name === 'Browser sync');
  })();
  assert.ok(revokedOnServer && revokedOnServer.revokedAt, 'Revoking the key on screen did not reach the office');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(over <= 1, `The API & webhooks page scrolls ${over}px sideways on a phone`);
  await page.goto(`${BROWSER_ROOT}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-change="tb904"]', { timeout: 20_000 });
  const whatsNewText = (await page.locator('[data-change="tb904"]').innerText()).replace(/\s+/g, ' ');
  assert.match(whatsNewText, /API keys and webhooks/i);
  assert.equal(pageErrors.length, 0, `The browser reported errors: ${pageErrors.join(' | ')}`);
  console.log("Firefox: the owner screen made a key, set a webhook, revoked the key, fits a phone, and What's new shows tb904");

  console.log('API keys and webhooks passed: owner-only keys read customers, jobs and invoices, and signed webhooks arrive for jobs and paid invoices');
  if (browser) {
    await browser.close().catch(() => null);
    browser = null;
  }
  stopAll();
} catch (err) {
  try {
    if (fs.existsSync(path.join(DIR, 'server.log'))) console.error('server log tail:\n' + fs.readFileSync(path.join(DIR, 'server.log'), 'utf8').slice(-1200));
    if (fs.existsSync(path.join(DIR, 'browser-server.log'))) console.error('browser server log tail:\n' + fs.readFileSync(path.join(DIR, 'browser-server.log'), 'utf8').slice(-800));
  } catch {}
  throw err;
}
