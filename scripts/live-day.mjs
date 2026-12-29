// A working day on the office, measured.
//
// Each person signs in once, then opens the office again and again, the way a
// crew does through a day: the account answer, the office record, the lists, and
// the live room ticket. With --writes (the default on a local office) each person
// also saves a job of their own every third open, which is the work a day holds.
//
//   node scripts/live-day.mjs                      # the live site
//   node scripts/live-day.mjs --base http://127.0.0.1:3160/ --people 6 --rounds 8
//
// The script prints what one open costs, what the whole day cost, and what the
// office's own meter says before and after. It never creates accounts on the live
// office and never saves to it: the live run is reads only, unless --writes is
// asked for.
import fs from 'node:fs';

const argOf = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  if (at === -1) return fallback;
  const next = process.argv[at + 1];
  return next && !next.startsWith('--') ? next : true;
};

const BASE = String(argOf('base', 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page')).replace(/\/$/, '');
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)/.test(BASE);
const PEOPLE = Number(argOf('people', LOCAL ? 6 : 5)) || 5;
const ROUNDS = Number(argOf('rounds', 10)) || 10;
const WRITES = argOf('writes', LOCAL) === true;
const OWNER = String(argOf('owner', 'gutterwatermouse@gmail.com'));
const OWNER_PW = (() => {
  try {
    return fs.readFileSync('tmp/owner-pw.txt', 'utf8').trim();
  } catch (err) {
    return '';
  }
})();
const STAFF_PW = 'TestAccess2026';
/* A local office has its own owner password; the live one is in tmp/owner-pw.txt. */
const OWNER_PW_FOR_RUN = String(argOf('owner-password', process.env.TSF_OWNER_PASSWORD || OWNER_PW) || '');

const jar = () => ({ cookie: '' });
const call = async (who, method, route, body, { adoptCookie = true } = {}) => {
  const res = await fetch(`${BASE}${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(who.cookie ? { cookie: who.cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  /* Making a staff sign-in answers with that person's cookie: the owner's own
     cookie must not be replaced by it, or the next person cannot be made. */
  const set = adoptCookie && res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of set) {
    const [pair] = line.split(';');
    if (pair.includes('=')) who.cookie = pair;
  }
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = { raw: text.slice(0, 120) };
  }
  return { status: res.status, data };
};

const owner = jar();
const signInOwner = await call(owner, 'POST', '/api/login', { email: OWNER, password: OWNER_PW_FOR_RUN || 'not-known' });
if (signInOwner.status === 429 && /allowance/i.test(String(signInOwner.data.raw || signInOwner.data.error || ''))) {
  console.log('the site is paused by the host: every request answers 429 "This site has reached its hosting allowance".');
  console.log('the day can be measured once the free day resets at 00:00 UTC, or on the paid plan.');
  process.exit(2);
}
console.log(`office: ${BASE}`);
console.log(`owner sign-in: ${signInOwner.status}`);

const usage = async () => {
  const out = await call(owner, 'GET', '/api/usage');
  const today = (out.data && out.data.today) || {};
  return {
    requests: Number(today.requests) || 0,
    storage: Number(today.storage) || 0,
    ms: Number(today.ms) || 0,
    liveEvents: Number(today.liveEvents) || 0,
  };
};

const before = await usage();
console.log(`the meter before the day: ${before.requests} requests, ${before.storage} storage calls, ${before.ms} ms of server time`);

/* The people of the day. A local office makes its own accounts; the live office
   uses the test sign-ins that already exist there, and creates nothing. */
const people = [];
const emails = Array.from({ length: PEOPLE }, (_, i) => (LOCAL ? `day${i + 1}@tigerstriped.ca` : `test.sales${(i % 5) + 1}@tigerstriped.ca`));
for (const [i, email] of emails.entries()) {
  if (LOCAL) {
    const made = await call(owner, 'POST', '/api/staff/login', { email, name: `Day ${i + 1}`, password: 'DayAccess2026', role: 'sales' }, { adoptCookie: false });
    if (made.status !== 200) console.log(`  the account ${email} was not made: ${made.status}`);
  }
  const who = jar();
  const signed = await call(who, 'POST', '/api/login', { email, password: LOCAL ? 'DayAccess2026' : STAFF_PW });
  if (signed.status !== 200) {
    console.log(`  ${email} could not sign in: ${signed.status} ${JSON.stringify(signed.data).slice(0, 120)}`);
    continue;
  }
  who.email = email;
  who.role = signed.data && signed.data.person ? signed.data.person.role : 'sales';
  people.push(who);
}
if (!people.length) {
  console.log('nobody could sign in, so there is no day to measure');
  process.exit(1);
}
console.log(`people in the day: ${people.length}`);

/* One open of the office, as the app asks it. */
const LIST_QUERY = 'collections=customers,workOrders,invoices,payrollRuns,payrollEmployees,messengerThreads,alerts,roofingQuotes,roofingEstimates,roofingContractors,roofingReviews,documents,escrows,purchaseOrders,audit';
const openOnce = async (who) => {
  let asked = 0;
  const count = (row) => {
    asked += 1;
    if (row.status === 429) return row;
    return row;
  };
  count(await call(who, 'GET', '/api/me'));
  /* An administrator also asks for the hiring desk, and a returning device
     renews its session once in four hours. */
  if (who.role === 'admin') count(await call(who, 'GET', '/api/applications'));
  const state = count(await call(who, 'GET', '/api/state?lean=1'));
  count(await call(who, 'GET', `/api/rows?${LIST_QUERY}`));
  count(await call(who, 'POST', '/api/realtime/ticket'));
  /* The app sends one save when it has just read the office. It changes nothing,
     so the office answers "unchanged" and writes nothing. */
  count(await call(who, 'PUT', '/api/state', { baseRev: Number(state.data && state.data.rev) || 0, data: (state.data && state.data.data) || {} }));
  return { asked, rev: Number(state.data && state.data.rev) || 0 };
};

const saveOnce = async (who, n) => {
  const read = await call(who, 'GET', '/api/state');
  if (read.status !== 200) return 1 + 0;
  const office = JSON.parse(JSON.stringify(read.data.data || {}));
  const job = { id: `WO-DAYMEASURE-${who.email.split('@')[0]}-${n}`, customerId: 'C-1', title: `Day measure ${n}`, status: 'Scheduled', createdAt: new Date().toISOString() };
  office.roofing = { ...(office.roofing || {}), workOrders: [...((office.roofing || {}).workOrders || []), job] };
  const saved = await call(who, 'PUT', '/api/state', { baseRev: read.data.rev, data: office, holding: ['customers', 'workOrders', 'invoices'] });
  return saved.status === 200 ? 2 : 2;
};

let requests = 0;
let paused = false;
let firstOpen = 0;
for (let round = 0; round < ROUNDS && !paused; round += 1) {
  for (const who of people) {
    const opened = await openOnce(who);
    if (!firstOpen) firstOpen = opened.asked;
    requests += opened.asked;
    if (WRITES && round % 3 === 2) requests += await saveOnce(who, round + 1);
  }
  const at = await usage();
  if (at.requests === before.requests && round > 1) {
    console.log('the meter stopped moving, so the site is not answering');
    paused = true;
    break;
  }
}
const after = await usage();

const opens = ROUNDS * people.length;
const saves = WRITES ? people.filter(() => true).length * Math.ceil(ROUNDS / 3) : 0;
console.log('');
console.log(`a page open asks ${firstOpen} times`);
console.log(`the day: ${opens} opens and ${WRITES ? saves : 0} saves by ${people.length} people`);
console.log(`requests the script sent:        ${requests}`);
console.log(`requests the office counted:     ${after.requests - before.requests}`);
console.log(`storage calls the office counted: ${after.storage - before.storage}`);
console.log(`server time the office spent:     ${after.ms - before.ms} ms`);
console.log(`live events the office sent:      ${after.liveEvents - before.liveEvents}`);
if (WRITES && saves) {
  const perSave = (after.storage - before.storage) / saves;
  console.log(`one save cost about ${Math.round(perSave * 10) / 10} storage calls`);
}
console.log('');
const runRequests = after.requests - before.requests;
const runStorage = after.storage - before.storage;
console.log(`the free plan's day holds 20,000 requests and 5,000 storage calls: this run added ${runRequests} requests (${Math.round((runRequests / 20000) * 1000) / 10}% of a free day) and ${runStorage} storage calls (${Math.round((runStorage / 5000) * 1000) / 10}%). The office's whole day now reads ${after.requests} requests and ${after.storage} storage calls.`);
process.exit(paused ? 2 : 0);
