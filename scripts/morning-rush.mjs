// A busy morning on the live site: 30 people signing in the way the plan says
// (groups of four, one group every fifteen seconds), then the worst case (ten at
// the same moment), then each one opening the office once.
//
//   node scripts/morning-rush.mjs
//
// It prints how many got in, how long each waited, and what the whole morning
// cost in the storage calls the free plan counts.
import fs from 'node:fs';

const BASE = (process.env.LIVE_URL || 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page').replace(/\/$/, '');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = fs.readFileSync('tmp/owner-pw.txt', 'utf8').trim();
const STAFF = Array.from({ length: 5 }, (_, i) => `test.sales${i + 1}@tigerstriped.ca`);
const STAFF_PW = 'TestAccess2026';
const GROUP = 4;
const EVERY_MS = 15_000;
const PEOPLE = 30;

let cookie = '';
const call = async (method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of set) {
    const [pair] = line.split(';');
    if (pair.includes('=')) cookie = pair;
  }
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = { raw: text.slice(0, 120) };
  }
  return { status: res.status, data, cookie };
};

const usage = async () => {
  const out = await call('GET', '/api/usage');
  const today = (out.data && out.data.today) || {};
  return { requests: Number(today.requests) || 0, storage: Number(today.storage) || 0, writes: Number(today.writes) || 0, lists: Number(today.lists) || 0 };
};

const signIn = async (email) => {
  const began = Date.now();
  try {
    const res = await fetch(`${BASE}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: STAFF_PW }),
    });
    const text = await res.text();
    const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const jar = set.map((line) => line.split(';')[0]).join('; ');
    return { ms: Date.now() - began, status: res.status, jar, ok: res.status === 200 };
  } catch (err) {
    return { ms: Date.now() - began, status: 0, jar: '', ok: false };
  }
};

const open = async (jar) => {
  const began = Date.now();
  try {
    const res = await fetch(`${BASE}/api/state?lean=1`, { headers: { cookie: jar } });
    await res.text();
    return { ms: Date.now() - began, status: res.status };
  } catch (err) {
    return { ms: Date.now() - began, status: 0 };
  }
};

/* The owner reads the meter first, so its own one-off calls are outside the
   morning's numbers. */
const ownerIn = await call('POST', '/api/login', { email: OWNER, password: OWNER_PW });
if (ownerIn.status !== 200) throw new Error(`owner sign-in failed: ${ownerIn.status}`);
const ownerCookie = cookie;
const before = await usage();
console.log(`the office today before the morning: ${before.requests} requests, ${before.storage} storage calls`);

/* A morning the way the plan says: four at a time, a group every fifteen seconds. */
const slots = [];
for (let start = 0; start < PEOPLE; start += GROUP) slots.push(start);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const opened = [];
const beganMorning = Date.now();
for (let group = 0; group < slots.length; group += 1) {
  const size = Math.min(GROUP, PEOPLE - slots[group]);
  const batch = await Promise.all(Array.from({ length: size }, (_, i) => signIn(STAFF[(slots[group] + i) % STAFF.length])));
  results.push(...batch);
  const good = batch.filter((r) => r.ok);
  for (const one of good) opened.push(await open(one.jar));
  const at = Math.round((Date.now() - beganMorning) / 1000);
  console.log(`group ${group + 1} at ${at}s: ${good.length}/${size} got in, slowest ${Math.max(...batch.map((r) => r.ms))} ms`);
  if (group < slots.length - 1) await wait(EVERY_MS);
}
const morningSeconds = Math.round((Date.now() - beganMorning) / 1000);
const inCount = results.filter((r) => r.ok).length;
const times = results.map((r) => r.ms).sort((a, b) => a - b);
console.log('');
console.log(`a staggered morning: ${inCount} of ${results.length} got in over ${morningSeconds} s`);
console.log(`  wait to sign in: middle ${times[Math.floor(times.length / 2)]} ms · slowest ${times[times.length - 1]} ms`);
console.log(`  the office opened for ${opened.filter((r) => r.status === 200).length} of ${opened.length} people, middle ${opened.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(opened.length / 2)]} ms`);

/* The worst case: ten pressing Sign in on the same second. */
await wait(3000);
const burst = await Promise.all(Array.from({ length: 10 }, (_, i) => signIn(STAFF[i % STAFF.length])));
const burstIn = burst.filter((r) => r.ok).length;
const burstTimes = burst.map((r) => r.ms).sort((a, b) => a - b);
console.log(`ten at the same moment: ${burstIn} of 10 got in · middle ${burstTimes[5]} ms · slowest ${burstTimes[9]} ms · answers ${[...new Set(burst.map((r) => r.status))].join(', ')}`);

/* The meter writes its counts a moment after the answer, and again when the
   office goes quiet, so give it a few seconds before reading it. */
await wait(6000);
const after = await usage();
console.log('');
console.log(`the morning cost ${after.requests - before.requests} requests and ${after.storage - before.storage} storage calls (${after.writes - before.writes} writes, ${after.lists - before.lists} listings)`);
console.log(`the office today: ${after.requests} requests, ${after.storage} storage calls`);
cookie = ownerCookie;
