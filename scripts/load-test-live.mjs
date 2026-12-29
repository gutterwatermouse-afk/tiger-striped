// The load test against the live site, signed in. 30 people work at once: each
// opens the office, reads a page, saves a change of their own and follows the
// live room, round after round. Every save is checked afterwards.
//
// The run needs the owner password to set up and clear its own test jobs, and
// the staff test accounts to work with. Nothing else in the office is touched:
// the test jobs are named "Load test .. safe to delete" and are removed at the
// end, even when the run fails.
//
//   LIVE_OWNER_PASSWORD=... node scripts/load-test-live.mjs --sessions 30 --rounds 8
//   node scripts/load-test-live.mjs --cleanup      (clear the test jobs only)
import fs from 'node:fs';
import assert from 'node:assert/strict';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
};

const BASE = arg('target', 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page').replace(/\/$/, '') + '/';
const SESSIONS = Math.max(1, Number(arg('sessions', 30)));
const ROUNDS = Math.max(1, Number(arg('rounds', 8)));
/* The host lets about four people through the door at the same moment, so the
   crew arrives in groups, the way a real morning goes, one group every few
   seconds while the group before it is already working. */
const GROUP = Math.max(1, Number(arg('group', 4)));
const EVERY = Math.max(0, Number(arg('every', 12)));
const OWNER = arg('owner', 'gutterwatermouse@gmail.com');
const OWNER_PASSWORD = process.env.LIVE_OWNER_PASSWORD || (fs.existsSync('tmp/owner-pw.txt') ? fs.readFileSync('tmp/owner-pw.txt', 'utf8').trim() : '');
const STAFF_PASSWORD = arg('password', 'TestAccess2026');
const ACCOUNTS = arg('accounts', Array.from({ length: 5 }, (_, i) => `test.sales${i + 1}@tigerstriped.ca`).join(',')).split(',').map((s) => s.trim()).filter(Boolean);
const PREFIX = 'WO-LOAD-LIVE-';
const ONLY_CLEANUP = process.argv.includes('--cleanup');

if (!OWNER_PASSWORD) {
  console.error('load test failed: the owner password is needed in LIVE_OWNER_PASSWORD');
  process.exit(1);
}

const stats = { requests: 0, statuses: {}, errors: 0, stale: 0, times: [], kinds: {}, failures: [] };

const jarFor = () => {
  const jar = new Map();
  const send = async (path, init = {}, kind = 'read') => {
    const headers = { ...(init.headers || {}) };
    if (jar.size) headers.cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    const began = Date.now();
    stats.requests += 1;
    let res = null;
    try {
      res = await fetch(BASE + path, { ...init, headers, redirect: 'manual' });
    } catch (err) {
      stats.errors += 1;
      stats.times.push(Date.now() - began);
      return null;
    }
    stats.times.push(Date.now() - began);
    const bucket = (stats.kinds[kind] = stats.kinds[kind] || { count: 0, total: 0, worst: 0 });
    bucket.count += 1;
    bucket.total += Date.now() - began;
    bucket.worst = Math.max(bucket.worst, Date.now() - began);
    stats.statuses[res.status] = (stats.statuses[res.status] || 0) + 1;
    if (res.status >= 500) {
      stats.errors += 1;
      const text = await res.clone().text().catch(() => '');
      stats.failures.push(`${res.status} on ${init.method || 'GET'} ${path.split('?')[0]} :: ${text.slice(0, 160).replace(/\s+/g, ' ')}`);
    }
    for (const line of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      if (at > 0) jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return res;
  };
  return { send };
};

const asJson = async (res) => (res ? res.json().catch(() => ({})) : {});

const signIn = async (email, password) => {
  const jar = jarFor();
  const res = await jar.send('api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await asJson(res);
  return { ...jar, me: body && body.person ? body.person : null, status: res ? res.status : 0, body };
};

const testJob = (index) => ({
  id: `${PREFIX}${String(index).padStart(2, '0')}`,
  customer: `Load test ${String(index).padStart(2, '0')} safe to delete`,
  address: 'Load test',
  city: 'Calgary',
  trade: 'roofing',
  note: 'open',
  bundles: 0,
});

const jobsOf = (data) => (data && data.roofing && Array.isArray(data.roofing.workOrders) ? data.roofing.workOrders : []);

/* The lean copy of the office leaves the paged lists out, so the job count is
   read from the rows page, the same one a screen reads. */
const jobRows = async (owner) => {
  const page = await asJson(await owner.send('api/rows?collection=workOrders&limit=500'));
  const rows = Array.isArray(page.rows) ? page.rows : [];
  return { rows, test: rows.filter((row) => String(row && row.id || '').startsWith(PREFIX)).length };
};

/* Write the office back, retrying when someone else got there first. */
const putState = async (owner, change) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const opened = await asJson(await owner.send('api/state'));
    if (!opened || !opened.ok) return null;
    const data = change(opened.data);
    if (!data) return null;
    const res = await owner.send('api/state', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baseRev: opened.rev, data }),
    });
    if (res && res.status === 200) return { ok: true, rev: (await asJson(res)).rev };
    if (res && res.status === 409) {
      stats.stale += 1;
      continue;
    }
    return { ok: false, status: res ? res.status : 0, body: await asJson(res) };
  }
  return null;
};

const clearTestJobs = async (owner) => {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const before = await jobRows(owner);
    if (!before.test) return { ok: true, cleared: attempt > 0 };
    await putState(owner, (data) => {
  const kept = jobsOf(data).filter((job) => !String(job.id || '').startsWith(PREFIX));
  if (kept.length === jobsOf(data).length) return null;
      return { ...data, roofing: { ...data.roofing, workOrders: kept } };
    });
    await new Promise((r) => setTimeout(r, 400));
  }
  const after = await jobRows(owner);
  return { ok: after.test === 0, cleared: true };
};

const person = async ({ email, index, rounds }) => {
  const session = await signIn(email, STAFF_PASSWORD);
  if (!session.me) return { index, email, signedIn: false, status: session.status, saved: 0 };
  const mine = `${PREFIX}${String(index).padStart(2, '0')}`;
  const tag = `device ${index}`;
  let saved = 0;
  for (let round = 1; round <= rounds; round += 1) {
    await session.send('api/rows?collection=documents&limit=200', {}, 'page');
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const opened = await asJson(await session.send('api/state', {}, 'open'));
      if (!opened || !opened.ok) break;
      const data = opened.data;
      const row = jobsOf(data).find((item) => item && item.id === mine);
      if (!row) break;
      row.note = `round ${round} by ${tag}`;
      row.lastLoad = new Date().toISOString();
      const res = await session.send('api/state', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ baseRev: opened.rev, data }),
      }, 'save');
      if (res && res.status === 200) {
        saved += 1;
        break;
      }
      if (res && res.status === 409) {
        stats.stale += 1;
        continue;
      }
      break;
    }
    if (round % 4 === 0) {
      await session.send('api/realtime/ticket', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
    }
    await new Promise((r) => setTimeout(r, 40 + Math.round(Math.random() * 120)));
  }
  return { index, email, signedIn: true, saved, attempts: rounds, mine, tag };
};

const main = async () => {
  const owner = await signIn(OWNER, OWNER_PASSWORD);
  assert.ok(owner.me && owner.me.role === 'admin', `the owner could not sign in: ${owner.status} ${JSON.stringify(owner.body && owner.body.error || '')}`);

  if (ONLY_CLEANUP) {
    const out = await clearTestJobs(owner);
    console.log(out ? `test jobs cleared, office now at rev ${out.rev}` : 'no test jobs were there');
    return;
  }

  const usageBefore = await asJson(await owner.send('api/usage'));

  const before = await asJson(await owner.send('api/state'));
  assert.ok(before && before.ok, 'the office could not be read');
  const jobsBefore = jobsOf(before.data).length;

  const made = await putState(owner, (data) => ({
    ...data,
    roofing: {
      ...data.roofing,
      workOrders: [...jobsOf(data).filter((job) => !String(job.id || '').startsWith(PREFIX)), ...Array.from({ length: SESSIONS }, (_, i) => testJob(i + 1))],
    },
  }));
  assert.ok(made, 'the test jobs could not be made');

  console.log(`load test on the live office: ${SESSIONS} sessions over ${ACCOUNTS.length} accounts, ${ROUNDS} rounds each`);
  console.log(`  the crew arrives         ${GROUP} at a time, a group every ${EVERY} s`);
  console.log(`  test jobs added      ${SESSIONS} (${PREFIX}01 .. ), removed at the end`);
  console.log(`  jobs before the run  ${jobsBefore}`);

  const began = Date.now();
  let reports = [];
  try {
    const started = [];
    for (let at = 0; at < SESSIONS; at += GROUP) {
      started.push(...Array.from({ length: Math.min(GROUP, SESSIONS - at) }, (_, k) => person({
        email: ACCOUNTS[(at + k) % ACCOUNTS.length],
        index: at + k + 1,
        rounds: ROUNDS,
      })));
      if (at + GROUP < SESSIONS) await new Promise((r) => setTimeout(r, EVERY * 1000));
    }
    reports = await Promise.all(started);
  } finally {
    const seconds = Math.round((Date.now() - began) / 100) / 10;
    const signedIn = reports.filter((r) => r.signedIn).length;
    const admin = owner;
    const page = await asJson(await admin.send('api/rows?collection=workOrders&limit=200'));
    const rows = Array.isArray(page.rows) ? page.rows : [];
    let kept = 0;
    for (const report of reports) {
      if (!report.signedIn || report.saved === 0) continue;
      const row = rows.find((item) => item && item.id === report.mine);
      if (row && String(row.note || '').includes(report.tag)) kept += 1;
    }
    const expected = reports.filter((r) => r.saved > 0).length;
    const usageAfter = await asJson(await owner.send('api/usage'));

    const sorted = stats.times.slice().sort((a, b) => a - b);
    const at = (pct) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * pct))] || 0;
    console.log('');
    console.log(`  people signed in         ${signedIn} of ${SESSIONS}`);
    console.log(`  requests sent            ${stats.requests}`);
    console.log(`  answers                  ${JSON.stringify(stats.statuses)}`);
    console.log(`  server errors (5xx)      ${stats.errors}`);
    console.log(`  saves refused as stale   ${stats.stale}`);
    console.log(`  saved rows checked       ${kept} of ${expected} still carry their last change`);
    console.log(`  time to answer           middle ${at(0.5)} ms · 95% ${at(0.95)} ms · slowest ${sorted[sorted.length - 1] || 0} ms`);
    for (const [kind, b] of Object.entries(stats.kinds)) {
      console.log(`  ${kind.padEnd(6)}                 ${b.count} calls, middle ${Math.round(b.total / b.count)} ms, worst ${b.worst} ms`);
    }
    console.log(`  the day took             ${seconds} s`);
    if (usageAfter && usageAfter.today) {
      console.log(`  usage counted by the office: ${usageAfter.today.requests} requests, ${Math.round(usageAfter.today.ms / 1000)} s of server time, ${usageAfter.today.liveEvents} live events today`);
      if (usageBefore && usageBefore.today) console.log(`  usage before the run:        ${usageBefore.today.requests} requests`);
    }

    const cleared = await clearTestJobs(owner);
    const after = await jobRows(owner);
    const jobsAfter = after.rows.length;
    const leftovers = after.test;
    console.log(`  test jobs left behind    ${leftovers}`);
    console.log(`  jobs after the run       ${jobsAfter} (before: ${jobsBefore})`);
    if (!cleared || !cleared.ok || leftovers) console.log('  WARNING: the test jobs could not be removed; run with --cleanup');
    if (stats.failures.length) {
      console.log('  failed answers:');
      for (const line of stats.failures.slice(0, 6)) console.log(`    ${line}`);
    }
    const lost = reports.filter((r) => !r.signedIn).map((r) => `${r.email} (${r.status})`);
    if (lost.length) console.log(`  could not sign in:       ${lost.join(', ')}`);

    assert.equal(stats.errors, 0, `${stats.errors} requests failed with a server error`);
    assert.equal(signedIn, SESSIONS, `only ${signedIn} of ${SESSIONS} could sign in`);
    assert.equal(kept, expected, 'a saved change was lost');
    assert.equal(leftovers, 0, 'the test jobs were not removed');
    assert.equal(jobsAfter, jobsBefore, 'the office is not back to how it was');

    console.log('');
    console.log('load test passed: every person signed in, every save stayed, no server error, office back as it was');
  }
};

try {
  await main();
} catch (err) {
  console.error('load test failed:', err && err.message ? err.message : err);
  process.exitCode = 1;
}
