// The trail seals itself: the first save of an office with no seal seals it.
//
//   node scripts/test-audit-autoseal.mjs
//
// A pass means: a new office has no seal, the first save writes one without
// anyone pressing a button, the seal is marked automatic and names the office,
// a later save seals the trail again, a line the seal holds cannot be changed by a
// save, a line written after the seal goes through, the check says the trail is
// frozen and matches the seal, and the public status page says it is sealed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3171;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-autoseal-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Autoseal2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const read = async () => (await call('/state')).json();
const save = async (state, data, extra = {}) => call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data, ...extra }) });
const sealNow = async () => (await (await call('/audit/freeze')).json()).frozen;
const line = (n) => ({
  id: `AUD-AUTO-${n}`,
  ref: `AUD-AUTO-${n}`,
  at: new Date(Date.now() - (10 - n) * 1000).toISOString(),
  actor: 'Autoseal Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Autoseal line ${n}`,
  subject: 'Seal check',
  outcome: `Line ${n} written by the test`,
});

/* ---------- 1. A new office has no seal ---------- */

const before = await sealNow();
assert.equal(before, null, `a new office already holds a seal: ${JSON.stringify(before)}`);
console.log('a new office holds no seal');

/* ---------- 2. The first save seals it ---------- */

const first = await read();
const firstData = first.data;
firstData.audit = [line(2), line(1), ...(Array.isArray(firstData.audit) ? firstData.audit : [])];
const firstSave = await save(first, firstData);
assert.equal(firstSave.status, 200, `the first save answered ${firstSave.status}`);

const seal = await sealNow();
assert.ok(seal && seal.at, 'the first save left the office unsealed');
assert.equal(seal.auto, true, 'the first seal is not marked automatic');
assert.equal(seal.by, 'the office', `the automatic seal names ${seal.by}`);
assert.ok(Number(seal.lines) >= 2, `the seal counts ${seal.lines} lines`);
assert.ok(/^[0-9a-f]{64}$/.test(String(seal.lastHash)), `the seal holds no fingerprint: ${seal.lastHash}`);
console.log(`the first save sealed the office by itself: ${seal.lines} lines, sealed at ${seal.at}`);

/* ---------- 3. A later save seals the trail again ---------- */

const second = await read();
const secondData = second.data;
secondData.audit = [line(3), ...(Array.isArray(secondData.audit) ? secondData.audit : [])];
const secondSave = await save(second, secondData);
assert.equal(secondSave.status, 200, `the second save answered ${secondSave.status}`);
const afterSecond = await sealNow();
assert.equal(afterSecond.auto, true, 'the seal stopped moving after the first save');
assert.ok(Date.parse(afterSecond.at) >= Date.parse(seal.at), 'the seal did not move forward');
assert.equal(Number(afterSecond.lines), Number(seal.lines) + 1, `the seal covers ${afterSecond.lines} lines, not ${Number(seal.lines) + 1}`);
assert.equal(Number(afterSecond.times), 2, `the seal counts ${afterSecond.times} seals, not 2`);
assert.equal(afterSecond.since, seal.since, 'the first seal time moved');
console.log(`every save seals the trail again: ${afterSecond.lines} lines, seal ${afterSecond.times}`);

/* ---------- 4. The seal holds: a sealed line cannot be changed ---------- */

const third = await read();
const thirdData = third.data;
thirdData.audit = thirdData.audit.map((row) => (row.id === 'AUD-AUTO-1' ? { ...row, outcome: 'Changed after the seal' } : row));
const changed = await save(third, thirdData);
assert.equal(changed.status, 200, `the change save answered ${changed.status}`);
const afterChange = await read();
const kept = (afterChange.data.audit || []).find((row) => row.id === 'AUD-AUTO-1');
assert.ok(kept, 'the sealed line is gone after a change');
assert.equal(kept.outcome, 'Line 1 written by the test', `the sealed line now reads "${kept.outcome}"`);
console.log('a sealed line cannot be changed by a save');

/* ---------- 5. A line written after the seal goes through ---------- */

const after = await read();
const afterData = after.data;
afterData.audit = [line(4), ...(Array.isArray(afterData.audit) ? afterData.audit : [])];
const wrote = await save(after, afterData);
assert.equal(wrote.status, 200, `the later save answered ${wrote.status}`);
const final = await read();
assert.ok((final.data.audit || []).some((row) => row.id === 'AUD-AUTO-4'), 'a line written after the seal was dropped');
console.log('a line written after the seal goes through');

/* ---------- 6. The check says frozen, and matches the seal ---------- */

const check = await (await call('/audit/verify')).json();
assert.equal(check.ok, true, `the check said: ${JSON.stringify({ ok: check.ok, why: check.why })}`);
assert.ok(check.frozen && check.frozen.at, 'the check does not say the trail is frozen');
assert.equal(check.sealOk, true, 'the check says the trail does not match the seal');
console.log('the check reads sound, and matches the seal');

/* ---------- 7. The public status page says it is sealed ---------- */

const status = await (await fetch(`${LOCAL}api/status`)).json();
const trailCheck = (status.checks || []).find((c) => c.key === 'trail');
assert.ok(trailCheck, 'the status page has no check for the record of changes');
assert.equal(trailCheck.state, 'ok', `the record check reads ${trailCheck.state}: ${trailCheck.detail}`);
assert.ok(/Sealed on/.test(trailCheck.detail), `the record check does not say it is sealed: ${trailCheck.detail}`);
assert.ok(!JSON.stringify(status).includes(OWNER), 'the public status page holds the owner email');
console.log(`the status page reads: ${trailCheck.detail}`);

console.log('audit autoseal passed: the first save seals the office, the seal holds, and the page says so');
stop();
process.exit(0);
