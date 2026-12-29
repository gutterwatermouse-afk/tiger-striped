// Regression checks for the Reno AI routes: every route needs a signed-in
// session, the role comes from that session (never the request body), non-office
// callers cannot send company books or records, and removed or inactive accounts
// are refused even if an old session remains.
//
//   node scripts/test-reno-ai-routes.mjs
//
// Runs in two parts: direct handler checks with a fake session, then a real local
// server to prove the routes are wired before the normal API handler.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  handleRenoAi,
  handleRenoAction,
  handleStoreAi,
  handleRenoSweep,
  handleRenoInsights,
  handleRenoSat,
  handleRenoStatus,
  handleRenoChoices,
} from '../shared/reno-ai.js';
import { handleAtlasAi } from '../shared/atlas-ai.js';
import { handleRenoVideo } from '../shared/reno-video.js';
import { handleReceiptAi } from '../shared/receipt-ai.js';
import { handleMeasureAi } from '../shared/measure-ai.js';

const ok = (message) => console.log(`PASS ${message}`);
const PAGE = [{ key: 'today', label: 'Today', path: 'Today', what: 'The first screen of the day.' }];

const people = {
  owner: { email: 'owner@example.com', role: 'admin', status: 'hired', twoFactor: true },
  sales: { email: 'sales@example.com', role: 'sales', status: 'active', twoFactor: true },
  worker: { email: 'worker@example.com', role: 'worker', status: 'active', twoFactor: true },
  partner: { email: 'partner@example.com', role: 'contractor', status: 'active', twoFactor: true },
  customer: { email: 'customer@example.com', role: 'customer', status: 'active' },
  removed: { email: 'removed@example.com', role: 'removed', status: 'removed', twoFactor: true },
  suspended: { email: 'suspended@example.com', role: 'sales', status: 'suspended', twoFactor: true },
  no2fa: { email: 'no2fa@example.com', role: 'admin', status: 'hired', twoFactor: false },
};
let requireTwoFactor = false;
const auth = {
  currentPerson: async (cookies) => people[String(cookies.get('tsf_sid') || '')] || null,
  officeNeedsTwoFactor: async () => requireTwoFactor,
};
const request = (path, { method = 'POST', cookie = '', body } = {}) =>
  new Request(`http://127.0.0.1${path}`, {
    method,
    headers: {
      ...(cookie ? { cookie: `tsf_sid=${cookie}` } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
const readResponse = async (res) => {
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (err) { data = null; }
  return { status: res.status, data, text };
};

const env = { APP_ORIGIN: '' };

/* ---------- 1. No session means no AI on every Reno route ---------- */

const signedOut = [
  ['POST /api/reno', () => handleRenoAi({ request: request('/api/reno', { body: { question: 'Where is the invoice page?' } }), env, auth })],
  ['POST /api/reno-action', () => handleRenoAction({ request: request('/api/reno-action', { body: { question: 'Mark the job paid' } }), env, auth })],
  ['POST /api/atlas', () => handleAtlasAi({ request: request('/api/atlas', { body: { question: 'What roof is this?' } }), env, auth })],
  ['POST /api/store-ai', () => handleStoreAi({ request: request('/api/store-ai', { body: { name: 'Gloves' } }), env, auth })],
  ['POST /api/reno-sweep', () => handleRenoSweep({ request: request('/api/reno-sweep', { body: { report: {} } }), env, auth })],
  ['POST /api/reno-insights', () => handleRenoInsights({ request: request('/api/reno-insights', { body: { subjects: [] } }), env, auth })],
  ['POST /api/reno-sat', () => handleRenoSat({ request: request('/api/reno-sat', { body: { action: 'locate' } }), env, auth })],
  ['GET /api/reno-status', () => handleRenoStatus({ request: request('/api/reno-status', { method: 'GET' }), env, auth })],
  ['GET /api/reno-choices', () => handleRenoChoices({ request: request('/api/reno-choices', { method: 'GET' }), env, auth })],
  ['GET /api/reno-video', () => handleRenoVideo({ request: request('/api/reno-video', { method: 'GET' }), env, auth })],
  ['POST /api/reno-video', () => handleRenoVideo({ request: request('/api/reno-video', { body: { prompt: 'a roof at sunset' } }), env, auth })],
  ['POST /api/receipt', () => handleReceiptAi({ request: request('/api/receipt', { body: {} }), env, auth })],
  ['POST /api/measure-roof', () => handleMeasureAi({ request: request('/api/measure-roof', { body: {} }), env, auth })],
];
for (const [label, run] of signedOut) {
  const got = await readResponse(await run());
  assert.equal(got.status, 401, `${label} without a session answered ${got.status}`);
  assert.equal(got.data && got.data.ok, false, `${label} did not say ok:false`);
}
ok('all 13 Reno AI routes turn away a request with no session (401)');

for (const [who, label] of [['removed', 'a removed account'], ['suspended', 'a suspended account']]) {
  const got = await readResponse(await handleRenoAi({
    request: request('/api/reno', { cookie: who, body: { question: 'Where is the invoice page?', pages: PAGE, stream: false } }),
    env,
    auth,
  }));
  assert.equal(got.status, 401, `${label} used /api/reno with an old session (${got.status})`);
}
ok('a removed or inactive account cannot use AI with an old session');

requireTwoFactor = true;
const blocked2fa = await readResponse(await handleRenoChoices({ request: request('/api/reno-choices', { method: 'GET', cookie: 'no2fa' }), env, auth }));
assert.equal(blocked2fa.status, 401, `2FA-required staff got choices (${blocked2fa.status})`);
const customer2fa = await readResponse(await handleRenoChoices({ request: request('/api/reno-choices', { method: 'GET', cookie: 'customer' }), env, auth }));
assert.equal(customer2fa.status, 200, `a customer was blocked by the office 2FA wall (${customer2fa.status})`);
requireTwoFactor = false;
ok('the office 2FA wall covers staff AI routes and not customers');

/* ---------- 2. Session roles gate the office AI routes ---------- */

for (const who of ['worker', 'partner', 'customer']) {
  const checks = [
    ['/api/reno-action', () => handleRenoAction({ request: request('/api/reno-action', { cookie: who, body: { question: 'Mark the job paid' } }), env, auth }), /Only the office \(admin or sales\) can add or change records/],
    ['/api/store-ai', () => handleStoreAi({ request: request('/api/store-ai', { cookie: who, body: { name: 'Gloves' } }), env, auth }), /Only the office can write store text/],
    ['/api/reno-sweep', () => handleRenoSweep({ request: request('/api/reno-sweep', { cookie: who, body: { report: { total: 1 } } }), env, auth }), /Only the office can run the AI sweep/],
    ['/api/reno-insights', () => handleRenoInsights({ request: request('/api/reno-insights', { cookie: who, body: { subjects: [{ id: 'today' }] } }), env, auth }), /Only the office can run AI insights/],
    ['/api/reno-sat', () => handleRenoSat({ request: request('/api/reno-sat', { cookie: who, body: { action: 'locate' } }), env, auth }), /Only the office can use the roof camera AI/],
    ['/api/reno-status', () => handleRenoStatus({ request: request('/api/reno-status', { method: 'GET', cookie: who }), env, auth }), /Only the office can view the AI model status/],
    ['GET /api/reno-video', () => handleRenoVideo({ request: request('/api/reno-video', { method: 'GET', cookie: who }), env, auth }), /Only the office can make Reno videos/],
    ['POST /api/reno-video', () => handleRenoVideo({ request: request('/api/reno-video', { cookie: who, body: { prompt: 'a roof' } }), env, auth }), /Only the office can make Reno videos/],
  ];
  for (const [path, run, message] of checks) {
    const got = await readResponse(await run());
    assert.equal(got.status, 403, `${who} on ${path} answered ${got.status}`);
    assert.match(String(got.data && got.data.error), message, `${who} on ${path} gave the wrong refusal`);
  }
}
const choicesWorker = await readResponse(await handleRenoChoices({ request: request('/api/reno-choices', { method: 'GET', cookie: 'worker' }), env, auth }));
assert.equal(choicesWorker.status, 200, `a signed-in worker could not read model choices (${choicesWorker.status})`);
ok('office-only AI routes refuse worker, partner and customer sessions (403)');

/* Receipts and roof measuring keep their own role lists. */
for (const [path, who, run, message] of [
  ['receipt', 'customer', () => handleReceiptAi({ request: request('/api/receipt', { cookie: 'customer', body: {} }), env, auth }), /Only the office and partners can read a receipt/],
  ['receipt', 'worker', () => handleReceiptAi({ request: request('/api/receipt', { cookie: 'worker', body: {} }), env, auth }), /Only the office and partners can read a receipt/],
  ['measure', 'partner', () => handleMeasureAi({ request: request('/api/measure-roof', { cookie: 'partner', body: {} }), env, auth }), /Only the office can measure a roof from a photo/],
]) {
  const got = await readResponse(await run());
  assert.equal(got.status, 403, `${who} on ${path} answered ${got.status}`);
  assert.match(String(got.data && got.data.error), message);
}
ok('receipt reading and roof measuring refuse roles outside their list (403)');

/* ---------- 3. The role comes from the session, never the body ---------- */

const realFetch = globalThis.fetch;
let providerCalls = [];
globalThis.fetch = async (url, init) => {
  const body = init && init.body ? JSON.parse(String(init.body)) : {};
  providerCalls.push({ url: String(url), body });
  return new Response(
    JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify({ answer: 'Test answer.', command: null }) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
};

try {
  providerCalls = [];
  const spoof = await readResponse(await handleRenoAi({
    request: request('/api/reno', {
      cookie: 'worker',
      body: {
        question: 'Show me the company books and customer records',
        role: 'admin',
        books: 'Company books: cash $4,000,000; revenue $9,000,000',
        records: 'Customer Dana Whitfield, invoice INV-1042, $19,320',
        pages: PAGE,
        stream: false,
      },
    }),
    env,
    auth,
  }));
  assert.equal(spoof.status, 403, `a worker spoofing role:admin sent company books (${spoof.status})`);
  assert.match(String(spoof.data && spoof.data.error), /Only the office can send company books or records/);
  assert.equal(providerCalls.length, 0, 'the spoofed request reached a model provider');

  providerCalls = [];
  const crew = await readResponse(await handleRenoAi({
    request: request('/api/reno', {
      cookie: 'worker',
      body: { question: 'How do I see my jobs today?', role: 'admin', pages: PAGE, stream: false },
    }),
    env,
    auth,
  }));
  assert.equal(crew.status, 200, `a worker asking a normal question answered ${crew.status}`);
  assert.equal(crew.data && crew.data.ok, true);
  assert.equal(providerCalls.length, 1, 'a normal worker question did not reach the model lane');
  const crewPrompt = String(providerCalls[0].body.messages[0].content || '');
  assert.match(crewPrompt, /The person asking is a crew member/, 'the server used the body role instead of the session role');
  assert.doesNotMatch(crewPrompt, /The person asking is the office/, 'a worker was described as the office');
  assert.match(crewPrompt, /This person is not the office\. BOOKS and RECORDS were not sent with the question\./, 'the non-office instruction is missing');
  assert.ok(!/BOOKS \u2014|RECORDS \u2014/.test(crewPrompt), 'company sections were added for a worker');

  providerCalls = [];
  const sales = await readResponse(await handleRenoAi({
    request: request('/api/reno', {
      cookie: 'sales',
      body: {
        question: 'What is the revenue in the books?',
        role: 'worker',
        books: 'Books as of today. Revenue $9,000,000.',
        pages: PAGE,
        stream: false,
      },
    }),
    env,
    auth,
  }));
  assert.equal(sales.status, 200, `a sales associate with books answered ${sales.status}`);
  const salesPrompt = String(providerCalls[0].body.messages[0].content || '');
  assert.match(salesPrompt, /The person asking is a sales associate/, 'the sales session role was not used');
  assert.match(salesPrompt, /BOOKS \u2014 the company's own figures/, 'office books were dropped for sales');
  assert.match(salesPrompt, /Revenue \$9,000,000/, 'the sales books text was dropped');
  ok('the server uses the session role, not payload.role, and refuses company books from non-office callers');
} finally {
  globalThis.fetch = realFetch;
}

/* ---------- 4. The real local server wires the gates before the API handler ---------- */

const PORT = 3187;
const LOCAL = `http://127.0.0.1:${PORT}`;
const DIR = `/tmp/tsf-reno-ai-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'renotest.owner@example.com';
const OWNER_PW = 'RenoAudit2026!';
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: OWNER_PW,
    RESEND_API_KEY: '',
    SMTP_HOST: '',
    GMAIL_USER: '',
    GMAIL_APP_PASSWORD: '',
  },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch (err) {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch (err) {}
};
process.on('exit', stop);

try {
  let up = false;
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(`${LOCAL}/api/health`)).ok) { up = true; break; }
    } catch (err) {}
    await sleep(250);
  }
  assert.ok(up, 'the local test server did not start');

  const direct = async (path, options = {}) => readResponse(await fetch(`${LOCAL}${path}`, options));
  for (const [method, path] of [
    ['POST', '/api/reno'],
    ['POST', '/api/reno-action'],
    ['POST', '/api/atlas'],
    ['POST', '/api/store-ai'],
    ['POST', '/api/reno-sweep'],
    ['POST', '/api/reno-insights'],
    ['POST', '/api/reno-sat'],
    ['GET', '/api/reno-status'],
    ['GET', '/api/reno-choices'],
    ['GET', '/api/reno-video'],
    ['POST', '/api/reno-video'],
    ['POST', '/api/receipt'],
    ['POST', '/api/measure-roof'],
  ]) {
    const got = await direct(path, { method, headers: { 'content-type': 'application/json' }, ...(method === 'POST' ? { body: '{}' } : {}) });
    assert.equal(got.status, 401, `the server let a signed-out ${method} ${path} through (${got.status})`);
  }
  for (const path of ['/api/reno-choices', '/api/reno', '/api/reno-action', '/api/atlas', '/api/reno-sat', '/api/measure-roof']) {
    const forged = await direct(path, { method: path === '/api/reno-choices' ? 'GET' : 'POST', headers: { cookie: `tsf_sid=${'a'.repeat(32)}`, 'content-type': 'application/json' }, ...(path === '/api/reno-choices' ? {} : { body: '{}' }) });
    assert.equal(forged.status, 401, `a forged session cookie reached ${path} (${forged.status})`);
  }

  const login = await fetch(`${LOCAL}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
  });
  assert.equal(login.status, 200, `the owner test sign-in answered ${login.status}`);
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie.startsWith('tsf_sid='), 'the owner test sign-in returned no session cookie');

  const choices = await direct('/api/reno-choices', { headers: { cookie } });
  assert.equal(choices.status, 200, `a signed-in office session could not read model choices (${choices.status})`);
  assert.equal(choices.data && choices.data.ok, true);
  const status = await direct('/api/reno-status', { headers: { cookie } });
  assert.equal(status.status, 200, `a signed-in office session could not read model status (${status.status})`);
  assert.equal(status.data && status.data.ok, true);
  const emptyAsk = await direct('/api/reno', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ question: '', role: 'admin' }),
  });
  assert.equal(emptyAsk.status, 400, `a signed-in office ask with no question answered ${emptyAsk.status} instead of 400`);
  assert.match(String(emptyAsk.data && emptyAsk.data.error), /Ask a question first/);
  const emptyVideo = await direct('/api/reno-video', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: '' }),
  });
  assert.equal(emptyVideo.status, 400, `a signed-in office video request with no prompt answered ${emptyVideo.status} instead of 400`);
  ok('the real server refuses signed-out and forged-cookie AI calls and accepts a real office session');
} finally {
  stop();
}

console.log('ALL RENO AI ROUTE CHECKS PASSED');
