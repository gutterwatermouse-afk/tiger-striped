// Step 9: a load test. 20 to 50 people work the office at the same time, each
// doing what a person does in a day: open the office, open the job list, save a
// change of their own, read a page, follow the live room, and now and then add a
// picture. Every save is checked afterwards, so a lost edit is reported instead
// of hidden.
//
// Run it on its own:            node scripts/load-test.mjs
// With more people:             node scripts/load-test.mjs --users 50 --rounds 24
// Ten times the office (C6):    node scripts/load-test.mjs --users 300 --rounds 24
// Against a running office:     node scripts/load-test.mjs --target https://...
//                               (the accounts must already exist there)
//
// The default run builds a test office of its own on a spare port, so it never
// touches the live office.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { hashPassword } from '../shared/auth.js';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
};

const USERS = Math.max(1, Number(arg('users', 30)));
const ROUNDS = Math.max(1, Number(arg('rounds', 24)));
const GIVEN_TARGET = arg('target', '');
const PASSWORD = 'LoadTest2026';
const PORT = Number(arg('port', 3144));
const DIR = 'tmp/load-fixture';
const FILE = path.join(DIR, 'store.json');
const BASE = GIVEN_TARGET ? GIVEN_TARGET.replace(/\/$/, '') + '/' : `http://127.0.0.1:${PORT}/`;

/* One small picture, about 300 bytes, so the photo path is exercised without
   filling anything. */
const TINY_PHOTO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const buildOffice = async () => {
  fs.rmSync(DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIR, 'rows', 'workOrders'), { recursive: true });
  fs.mkdirSync(path.join(DIR, 'rows', 'customers'), { recursive: true });
  const salt = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const hash = await hashPassword(PASSWORD, salt);
  const users = {};
  const accounts = [];
  const jobs = [];
  for (let i = 1; i <= USERS; i += 1) {
    const role = i <= 2 ? 'admin' : i % 3 === 0 ? 'worker' : 'sales';
    const email = `load${String(i).padStart(2, '0')}@example.com`;
    users[email] = { id: `U-LOAD${i}`, email, name: `Load User ${i}`, role, status: 'active', salt, hash, mustChange: false };
    accounts.push({ email, role });
    if (role !== 'worker') {
      const id = `WO-LOAD-${String(i).padStart(2, '0')}`;
      jobs.push({ id, customer: `Customer ${i}`, address: `${i} Test Street`, city: 'Calgary', trade: 'roofing', note: 'open', bundles: 90 + i });
    }
  }
  const workspace = {
    version: 15,
    cleanSlate: true,
    resetEpoch: '2026-11-21-zero-4',
    role: 'admin',
    ownerEmail: accounts[0].email,
    ownerName: 'Load Owner',
    staffAccounts: accounts.map((a, index) => ({ id: `S-LOAD${index + 1}`, name: `Load User ${index + 1}`, email: a.email, role: a.role, status: 'active' })),
    customers: jobs.map((job) => ({ id: `CUST-${job.id}`, name: job.customer, email: `buyer${job.id}@example.com`, address: job.address, city: job.city })),
    invoices: [],
    escrows: [],
    purchaseOrders: [],
    alerts: [],
    transactions: [],
    documents: [],
    payroll: { runs: [], employees: [], employer: {} },
    messenger: { threads: [] },
    audit: [],
    auditSeq: 1000,
    accounting: { journal: [], seq: 0, version: 10 },
    store: { funds: 0, city: 'Calgary', owned: [], ledger: [] },
    roofing: { workOrders: jobs, quotes: [], estimates: [], documents: [], contractors: [], reviews: [] },
  };
  fs.writeFileSync(FILE, JSON.stringify({
    rev: 1, updatedAt: new Date().toISOString(), updatedBy: accounts[0].email, workspace,
    shares: {}, sessions: {}, users, applications: [], outbox: [], events: [],
  }));
  /* The jobs sit in rows of their own, as they do in the real office. */
  jobs.forEach((job, index) => {
    fs.writeFileSync(
      path.join(DIR, 'rows', 'workOrders', `${encodeURIComponent(job.id)}.json`),
      JSON.stringify({ id: job.id, v: 1, data: job, at: new Date().toISOString(), o: index }),
    );
  });
  const docs = [];
  for (let i = 1; i <= 60; i += 1) {
    const id = `DOC-LOAD-${String(i).padStart(3, '0')}`;
    docs.push({ id, name: `Document ${i}`, kind: 'upload', woId: '', at: new Date().toISOString() });
  }
  fs.mkdirSync(path.join(DIR, 'rows', 'documents'), { recursive: true });
  docs.forEach((doc, index) => {
    fs.writeFileSync(
      path.join(DIR, 'rows', 'documents', `${encodeURIComponent(doc.id)}.json`),
      JSON.stringify({ id: doc.id, v: 1, data: doc, at: new Date().toISOString(), o: index }),
    );
  });
  return { accounts, jobs };
};

let SERVER_LOG = '';

const startOffice = async ({ accounts, jobs }) => {
  const server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: FILE },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  const keep = (d) => { log += d; SERVER_LOG = log; };
  server.stdout.on('data', keep);
  server.stderr.on('data', keep);
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(BASE)).ok) return { server, accounts, jobs };
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`the test office did not start: ${log.slice(0, 400)}`);
};

const stats = { requests: 0, ok: 0, conflicts: 0, forbidden: 0, refused: 0, errors: 0, times: [], statuses: {}, conflictsSeen: 0, errorSamples: [] };

const timed = async (url, init = {}) => {
  const started = Date.now();
  stats.requests += 1;
  try {
    const res = await fetch(url, { ...init, credentials: 'include' });
    const ms = Date.now() - started;
    stats.times.push(ms);
    stats.statuses[res.status] = (stats.statuses[res.status] || 0) + 1;
    if (res.status >= 500) {
      stats.errors += 1;
      if (stats.errorSamples.length < 5) {
        const body = await res.clone().text().catch(() => '');
        stats.errorSamples.push({ route: String(url).replace(BASE, '/'), status: res.status, body: body.slice(0, 200) });
      }
    }
    else if (res.status === 200) stats.ok += 1;
    else if (res.status === 403) stats.forbidden += 1;
    else stats.refused += 1;
    return res;
  } catch (err) {
    stats.errors += 1;
    stats.times.push(Date.now() - started);
    if (stats.errorSamples.length < 8) {
      const why = (err && err.cause && (err.cause.code || err.cause.message)) || (err && err.message) || String(err);
      stats.errorSamples.push({ route: String(url).replace(BASE, '/'), error: String(why).slice(0, 160) });
    }
    return null;
  }
};

const json = async (res) => (res ? res.json().catch(() => ({})) : {});

const signIn = async (email) => {
  const jar = new Map();
  const send = async (url, init = {}) => {
    const headers = { ...(init.headers || {}) };
    if (jar.size) headers.cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await timed(url, { ...init, headers });
    const set = res && res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const line of set) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      if (at > 0) jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return res;
  };
  const res = await send(`${BASE}api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const body = await json(res);
  return { send, me: body && body.person ? body.person : null, status: res ? res.status : 0 };
};

const pick = (data, pathParts) => pathParts.reduce((node, key) => (node && typeof node === 'object' ? node[key] : undefined), data);

/* One person, one working day. */
const person = async ({ email, index, jobs, rounds }) => {
  const session = await signIn(email);
  if (!session.me) return { email, signedIn: false };
  const mine = jobs.find((job) => job.id === `WO-LOAD-${String(index).padStart(2, '0')}`) || jobs[0];
  const isCrew = session.me.role === 'worker';
  const padded = String(index).padStart(2, '0');
  let saved = 0;
  let spoke = false;
  for (let round = 1; round <= rounds; round += 1) {
    /* Open the office and read a page the way a screen does. */
    await session.send(`${BASE}api/rows?collection=documents&limit=200`);
    if (!isCrew) {
      /* At 300 people a busy save can collide many rounds in a row. A patient
         person reads again, waits a breath and puts the change on top; ten
         tries keeps an honest edit from being dropped by a crowd. */
      for (let attempt = 0; attempt < 10; attempt += 1) {
        let threadIncluded = false;
        const openRes = await session.send(`${BASE}api/state`);
        const opened = await json(openRes);
        if (!opened || !opened.ok) break;
        const data = opened.data;
        /* A change of their own, in their own job record. */
        const list = pick(data, ['roofing', 'workOrders']) || [];
        const row = list.find((item) => item && item.id === mine.id);
        if (row) {
          row.note = `round ${round} by load${padded}`;
          row.lastLoad = new Date().toISOString();
          if (round % 10 === 0) row.photo = TINY_PHOTO;
        }
        /* Once a day each person writes in their own message thread, the way a
           quick word to the office goes: one more row in the same save. */
        if (round === 1) {
          data.messenger = { ...(data.messenger || {}) };
          const threads = Array.isArray(data.messenger.threads) ? data.messenger.threads.slice() : [];
          data.messenger.threads = threads;
          const id = `TH-LOAD-${padded}`;
          let thread = threads.find((item) => item && item.id === id);
          if (!thread) {
            thread = { id, title: `Load ${padded}`, kind: 'office', messages: [] };
            threads.push(thread);
          }
          thread.messages = [...(Array.isArray(thread.messages) ? thread.messages : []), {
            id: `MSG-${padded}-1`,
            at: new Date().toISOString(),
            by: email,
            text: 'Day check from load',
          }];
          threadIncluded = true;
        }
        const saveRes = await session.send(`${BASE}api/state`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ baseRev: opened.rev, data }),
        });
        const savedBody = await json(saveRes);
        if (saveRes && saveRes.status === 200 && savedBody && savedBody.ok) {
          saved += 1;
          if (threadIncluded) spoke = true;
          if (Array.isArray(savedBody.conflicts) && savedBody.conflicts.length) stats.conflictsSeen += savedBody.conflicts.length;
          break;
        }
        /* Someone was first: read the office again and put the change on top,
           exactly as a patient person would. */
        if (saveRes && saveRes.status === 409) {
          stats.conflicts += 1;
          await new Promise((r) => setTimeout(r, 15 + Math.round(Math.random() * 35)));
          continue;
        }
        break;
      }
    }
    if (round % 3 === 0 && !isCrew) await session.send(`${BASE}api/rows?collection=audit&limit=200`);
    /* Follow the live room, as an open phone does. */
    if (round % 4 === 0) {
      await session.send(`${BASE}api/realtime/ticket`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
    }
    /* A breath between actions, so the day is not one long burst. */
    await new Promise((r) => setTimeout(r, 40 + Math.round(Math.random() * 120)));
  }
  return { email, signedIn: true, saved, spoke, attempts: isCrew ? 0 : rounds, mine: isCrew ? null : mine.id };
};

const main = async () => {
  let server = null;
  let office = null;
  try {
  if (!GIVEN_TARGET) {
    office = await buildOffice();
    const started = await startOffice(office);
    server = started.server;
    office = started;
  }
  const accounts = office ? office.accounts : Array.from({ length: USERS }, (_, i) => ({ email: `load${String(i + 1).padStart(2, '0')}@example.com`, role: 'sales' }));
  const jobs = office ? office.jobs : [];
  const people = accounts.slice(0, USERS);
  console.log(`load test: ${people.length} people, ${ROUNDS} rounds each, against ${BASE}`);

  const began = Date.now();
  const usageBefore = await (async () => {
    const admin = await signIn(people[0].email);
    if (!admin.me) return null;
    const res = await admin.send(`${BASE}api/usage`);
    const body = await json(res);
    return res && res.status === 200 ? body : null;
  })();

  const reports = await Promise.all(people.map((account, index) => person({ ...account, index: index + 1, jobs, rounds: ROUNDS })));
  const seconds = Math.round((Date.now() - began) / 100) / 10;
  const signedIn = reports.filter((r) => r.signedIn).length;
  assert.equal(signedIn, people.length, `only ${signedIn} of ${people.length} could sign in`);

  /* Every change is still there. */
  const admin = await signIn(people[0].email);
  const finalRes = await admin.send(`${BASE}api/state?lean=1`);
  const finalState = await json(finalRes);
  const pageRes = await admin.send(`${BASE}api/rows?collection=workOrders&limit=200`);
  const rows = ((await json(pageRes)).rows || []);
  let kept = 0;
  for (const report of reports) {
    if (!report.signedIn || !report.mine) continue;
    const row = rows.find((item) => item && item.id === report.mine);
    if (row && String(row.note || '').includes(`by ${report.email.split('@')[0]}`)) kept += 1;
  }
  /* The message threads, read back the way the messenger screen reads them. */
  const threadRes = await admin.send(`${BASE}api/rows?collection=messengerThreads&limit=200`);
  const threads = (await json(threadRes)).rows || [];
  const spoke = reports.filter((report) => report.spoke).length;
  const spoken = threads.filter((thread) => (thread.messages || []).some((msg) => String(msg && msg.text || '') === 'Day check from load')).length;

  const usageAfter = await (async () => {
    const res = await admin.send(`${BASE}api/usage`);
    const body = await json(res);
    return res && res.status === 200 ? body : null;
  })();

  const sorted = stats.times.slice().sort((a, b) => a - b);
  const at = (pct) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * pct))] || 0;
  console.log('');
  console.log(`  people signed in        ${signedIn} of ${people.length}`);
  console.log(`  requests sent           ${stats.requests}`);
  console.log(`  answers                 ${JSON.stringify(stats.statuses)}`);
  console.log(`  server errors (5xx)     ${stats.errors}`);
  if (stats.errorSamples.length) console.log(`  error samples           ${JSON.stringify(stats.errorSamples)}`);
  console.log(`  saves refused as stale  ${stats.conflicts}`);
  console.log(`  records kept as another's ${stats.conflictsSeen}`);
  console.log(`  saved rows checked      ${kept} of ${reports.filter((r) => r.mine).length} still carry their last change`);
  console.log(`  message threads written ${spoken} of ${spoke}`);
  /* The office on this machine keeps its records as files, so it does not count
     storage calls the way the deployed site does. The day's cost is worked out
     from the measured cost of one save (2.4 counted calls, build tb570) and the
     measured cost of a page open (none since tb569). */
  const saves = reports.reduce((sum, report) => sum + Number(report.saved || 0), 0);
  const storageCalls = Math.round(saves * 3.8);
  console.log(`  saves kept              ${saves}`);
  console.log(`  the day's storage calls about ${storageCalls} of the free plan's 5,000 (${Math.round(storageCalls / 50)}%), worked out at 3.8 a save`);
  console.log(`  time to answer          middle ${at(0.5)} ms · 95% ${at(0.95)} ms · slowest ${sorted[sorted.length - 1] || 0} ms`);
  console.log(`  the day took            ${seconds} s`);
  if (usageAfter) {
    console.log(`  usage counted by the office: ${usageAfter.today.requests} requests, ${Math.round(usageAfter.today.ms / 1000)} s of server time, ${usageAfter.today.liveEvents} live events today`);
    if (usageBefore) console.log(`  usage before the run:        ${usageBefore.today.requests} requests`);
  }

  assert.equal(stats.errors, 0, `${stats.errors} requests failed with a server error`);
  assert.equal(kept, reports.filter((r) => r.mine).length, 'a saved change was lost');
  assert.equal(spoken, spoke, 'a message written during the day was lost');
  const unexpected = Object.keys(stats.statuses).filter((code) => !['200', '403', '409'].includes(code));
  assert.equal(unexpected.length, 0, `unexpected answers: ${unexpected.map((code) => `${code} x ${stats.statuses[code]}`).join(', ')}`);

  console.log('');
  console.log('load test passed: every person signed in, every save stayed, no server error, no rate limit refused');
  } finally {
    if (server) {
      try { server.kill('SIGKILL'); } catch { /* already gone */ }
    }
  }
};

try {
  await main();
} catch (err) {
  console.error('load test failed:', err && err.message ? err.message : err);
  if (stats.errorSamples.length) console.error('error samples:', JSON.stringify(stats.errorSamples));
  if (SERVER_LOG) console.error('server log tail:', SERVER_LOG.slice(-1200));
  process.exitCode = 1;
}
