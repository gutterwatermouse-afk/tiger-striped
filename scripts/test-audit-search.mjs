// Searching the audit trail: the office returns the lines that hold the word,
// newest first, and it leaves out the lines a sales person may not see.
//
//   node scripts/test-audit-search.mjs
//
// The test starts the real app (the laptop server), seeds six trail lines with
// fixed times and a word that only some of them hold, then searches through the
// office route as the owner and as a sales associate. A pass means:
//
//   1. a search answers the lines that hold the word and nothing else;
//   2. the answer is newest first, whatever order the lines were written in;
//   3. a partner-pay line is in the owner's answer and gone from sales' answer;
//   4. the page cursor walks the matches newest first and stops at the last;
//   5. a word in no line answers nothing, and says it has no matches.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3429;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-audit-search-${process.pid}`;
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'AuditSearch2026!';
const SALES = 'sales-audit@example.com';
const SALES_PW = 'SalesAudit2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* ---------- The trail as it stands: six lines, three with the word ---------- */

const line = (id, at, action, outcome, ref = id) => ({
  id,
  at,
  ref,
  actor: 'Dana Whitfield',
  actorEmail: 'desk@example.com',
  actorRole: 'sales',
  action,
  subject: outcome,
  outcome,
});

const lines = [
  line('AUD-1', '2026-12-01T09:00:00.000Z', 'Quote sent', 'Maple Street · $12,400'),
  /* The word the search looks for, oldest of the three. */
  line('AUD-2', '2026-12-02T09:00:00.000Z', 'Crew update filed', 'Aspen Trail · shingles delivered'),
  /* A partner-pay line: the owner sees it, the sales desk never does. */
  line('AUD-3', '2026-12-03T09:00:00.000Z', 'Contractor paid', 'Aspen Trail · holdback released'),
  /* The newest line with the word. */
  line('AUD-4', '2026-12-04T09:00:00.000Z', 'Progress report filed', 'Aspen Trail · 141 of 194 bundles'),
  line('AUD-5', '2026-12-05T09:00:00.000Z', 'Note added', 'Pine Road · gate code changed'),
  line('AUD-6', '2026-12-06T09:00:00.000Z', 'Invoice issued', 'Maple Street · INV-77'),
];

/* The rows live one file each, beside the office record. They are written before
   the office reads anything, so its first look lists the folder and finds them. */
const ROW_DIR = path.join(DIR, 'rows', 'audit');
fs.mkdirSync(ROW_DIR, { recursive: true });
for (const one of lines) {
  fs.writeFileSync(path.join(ROW_DIR, `${one.id}.json`), JSON.stringify({ id: one.id, v: 1, data: one, at: one.at, o: 0 }));
}

const login = async (email, password) => {
  const res = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  assert.equal(res.status, 200, `the sign-in for ${email} answered ${res.status}`);
  return (res.headers.get('set-cookie') || '').split(';')[0];
};

const ownerCookie = await login(OWNER, OWNER_PW);
await fetch(`${LOCAL}api/team/password`, {
  method: 'POST',
  headers: { cookie: ownerCookie, 'content-type': 'application/json' },
  body: JSON.stringify({ email: SALES, password: SALES_PW, role: 'sales', name: 'Sales Audit' }),
});
const salesCookie = await login(SALES, SALES_PW);

const search = async (cookie, query) => {
  const res = await fetch(`${LOCAL}api/rows?${query}`, { headers: { cookie } });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 200, `the search answered ${res.status}: ${JSON.stringify(body)}`);
  return body;
};
const ids = (body) => (body.rows || []).map((row) => row.id);

/* ---------- 1. The owner sees every line with the word, newest first ---------- */

const ownerHits = await search(ownerCookie, 'collection=audit&q=aspen');
assert.equal(ownerHits.q, 'aspen', 'the answer does not name the word that was searched');
assert.deepEqual(ids(ownerHits), ['AUD-4', 'AUD-3', 'AUD-2'], `the owner's answers are ${JSON.stringify(ids(ownerHits))}, newest first expected`);
assert.equal(ownerHits.total, 3, `the owner's answer says ${ownerHits.total} matches, not 3`);
console.log(`the owner's search for aspen answers ${ids(ownerHits).length} lines, newest first: ${ids(ownerHits).join(', ')}`);

/* ---------- 2. The sales desk gets the same lines without the partner's pay ---------- */

const salesHits = await search(salesCookie, 'collection=audit&q=aspen');
assert.deepEqual(ids(salesHits), ['AUD-4', 'AUD-2'], `the sales answer is ${JSON.stringify(ids(salesHits))}`);
assert.ok(!ids(salesHits).includes('AUD-3'), 'a sales associate saw a contractor-pay line through the search');
console.log('the sales desk gets the two lines it may see, and the partner-pay line is left out');

/* ---------- 3. The answer is newest first, whatever order the files are in ---------- */

const times = (salesHits.rows || []).map((row) => String(row.at));
assert.deepEqual(times, [...times].sort().reverse(), `the lines came in the order ${JSON.stringify(times)}`);
console.log('the lines come newest first, by their own time');

/* ---------- 4. One page at a time, newest first ---------- */

const page1 = await search(ownerCookie, 'collection=audit&q=aspen&limit=1');
assert.deepEqual(ids(page1), ['AUD-4'], `the first page is ${JSON.stringify(ids(page1))}`);
assert.equal(page1.next, 'AUD-4', `the next page starts at ${page1.next}`);
const page2 = await search(ownerCookie, `collection=audit&q=aspen&limit=1&after=${page1.next}`);
assert.deepEqual(ids(page2), ['AUD-3'], `the second page is ${JSON.stringify(ids(page2))}`);
const page3 = await search(ownerCookie, `collection=audit&q=aspen&limit=1&after=${page2.next}`);
assert.deepEqual(ids(page3), ['AUD-2'], `the third page is ${JSON.stringify(ids(page3))}`);
assert.equal(page3.next, null, 'the last page of the trail says there is another');
console.log('the trail comes one line at a time, newest first, and the last page says it is the last');

/* ---------- 5. A word in no line answers nothing ---------- */

const nothing = await search(ownerCookie, 'collection=audit&q=zebra');
assert.deepEqual(ids(nothing), [], `a search for zebra answered ${JSON.stringify(ids(nothing))}`);
assert.equal(nothing.total, 0, `a search for zebra says ${nothing.total} matches`);
const absent = await search(ownerCookie, 'collection=audit&q=Aspen');
assert.deepEqual(ids(absent), ['AUD-4', 'AUD-3', 'AUD-2'], 'a capital letter changed the answer');
console.log('a word in no line answers nothing, and a capital letter does not change the answer');

/* ---------- 6. The trail still reads whole when nobody is searching ---------- */

const whole = await search(ownerCookie, 'collection=audit&limit=200');
assert.equal(whole.rows.length, 6, `the trail without a search answered ${whole.rows.length} lines, not 6`);
assert.equal(whole.rows[0].id, 'AUD-6', `the newest line is ${whole.rows[0].id}, not AUD-6`);
console.log('the trail reads whole and newest first when nobody is searching');

/* The app is stopped here rather than on exit: a server left running holds this
   test open, and a check that never ends is not a check. */
server.kill('SIGKILL');
await sleep(200);
stop();
console.log('audit search passed: the right lines, newest first, and the hidden ones left out');
