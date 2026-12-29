// The trail is sealed again on every save, so the newest lines are watched too.
//
//   node scripts/test-audit-rolling.mjs
//
// A pass means: the seal moves forward on every save and covers the lines just
// written, the seal counts itself, a save cannot change or remove a sealed line
// even when the removal names it, a change made on the disk is named by the
// check, the owner's freeze stops the seal from moving, and the public status
// page says the record is whole and sealed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3176;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-rolling-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Rolling2026!';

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
const check = async () => (await call('/audit/verify')).json();
const line = (n) => ({
  id: `AUD-ROLL-${n}`,
  ref: `AUD-ROLL-${n}`,
  at: new Date(Date.now() - (20 - n) * 1000).toISOString(),
  actor: 'Rolling Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Rolling line ${n}`,
  subject: 'Seal check',
  outcome: `Line ${n} written by the test`,
});
const rowFile = (id) => {
  const dir = `${DIR}/rows/audit`;
  const name = readdirSync(dir).find((file) => {
    try { return JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')).id === id; } catch { return false; }
  });
  return name ? `${dir}/${name}` : '';
};

/* ---------- 1. The first save seals the trail ---------- */

const first = await read();
first.data.audit = [line(1)];
const firstSave = await save(first, first.data);
assert.equal(firstSave.status, 200, `the first save answered ${firstSave.status}`);
const seal1 = await sealNow();
assert.ok(seal1 && seal1.at, 'the first save left the office unsealed');
assert.equal(seal1.auto, true, 'the first seal is not marked automatic');
assert.equal(Number(seal1.times), 1, `the first seal counts ${seal1.times} seals`);
console.log(`the first save seals the trail: ${seal1.lines} line, seal 1`);

/* ---------- 2. Every save seals it again ---------- */

const second = await read();
second.data.audit = [line(2), ...second.data.audit];
const secondSave = await save(second, second.data);
assert.equal(secondSave.status, 200, `the second save answered ${secondSave.status}`);
const seal2 = await sealNow();
assert.ok(Date.parse(seal2.at) >= Date.parse(seal1.at), 'the seal did not move forward');
assert.equal(Number(seal2.lines), Number(seal1.lines) + 1, `the seal covers ${seal2.lines} lines`);
assert.equal(Number(seal2.times), 2, `the seal counts ${seal2.times} seals, not 2`);
const afterTwo = await read();
const newest = afterTwo.data.audit.find((row) => row.id === 'AUD-ROLL-2');
assert.ok(newest, 'the newest line is not in the trail');
assert.equal(String(seal2.lastHash), String(newest.hash), 'the seal does not hold the fingerprint of the newest line');
console.log(`every save seals it again: ${seal2.lines} lines, seal 2, the newest line is covered`);

/* ---------- 3. The check reads sound ---------- */

const sound = await check();
assert.equal(sound.ok, true, `the check said: ${JSON.stringify({ ok: sound.ok, why: sound.why })}`);
assert.equal(sound.sealOk, true, 'the check says the trail does not match the seal');
console.log('the check reads sound, and matches the seal');

/* ---------- 4. A sealed line cannot be changed or removed by a save ---------- */

const third = await read();
third.data.audit = third.data.audit.map((row) => (row.id === 'AUD-ROLL-2' ? { ...row, outcome: 'Changed after the seal' } : row));
assert.equal((await save(third, third.data)).status, 200, 'the change save was refused outright');
const kept = ((await read()).data.audit || []).find((row) => row.id === 'AUD-ROLL-2');
assert.ok(kept, 'the sealed line is gone after a change');
assert.equal(kept.outcome, 'Line 2 written by the test', `the sealed line now reads "${kept.outcome}"`);
console.log('a saved line cannot be changed by a save');

const fourth = await read();
fourth.data.audit = fourth.data.audit.filter((row) => row.id !== 'AUD-ROLL-2');
assert.equal((await save(fourth, fourth.data, { removed: ['audit/AUD-ROLL-2'] })).status, 200, 'the removal save was refused outright');
assert.ok(((await read()).data.audit || []).some((row) => row.id === 'AUD-ROLL-2'), 'a sealed line was removed by name');
console.log('a sealed line cannot be removed by name');

/* ---------- 5. A change made on the disk is named ---------- */

const file = rowFile('AUD-ROLL-2');
assert.ok(file, 'no row file for the newest line');
const row = JSON.parse(readFileSync(file, 'utf8'));
row.data.outcome = 'Changed on the disk';
writeFileSync(file, JSON.stringify(row));
const caught = await check();
assert.equal(caught.ok, false, 'a change made on the disk passed the check');
assert.ok(caught.why, 'the check says something is wrong but not what');
console.log(`a change made on the disk is caught: ${caught.why}`);

/* The seal holds the count and the fingerprint of the newest line, so a line
   removed from the disk no longer matches it. */
const goneFile = rowFile('AUD-ROLL-2');
assert.ok(goneFile, 'no row file for the newest line');
unlinkSync(goneFile);
const gone = await check();
assert.equal(gone.ok, false, 'a line removed from the disk passed the check');
assert.equal(gone.sealOk, false, 'the seal did not notice the removed line');
console.log('a line removed from the disk no longer matches the seal');

/* ---------- 6. The owner's freeze stops the seal ---------- */

const frozen = await call('/audit/freeze', { method: 'POST' });
assert.equal(frozen.status, 200, `the freeze answered ${frozen.status}`);
const frozenSeal = (await frozen.json()).frozen;
assert.equal(frozenSeal.auto, false, 'the owner freeze is marked automatic');
const fifth = await read();
fifth.data.audit = [line(3), ...fifth.data.audit];
assert.equal((await save(fifth, fifth.data)).status, 200, 'the save after the freeze was refused outright');
const afterSave = await sealNow();
assert.equal(afterSave.at, frozenSeal.at, 'a save after the freeze moved the seal');
console.log('the owner freeze stops the seal, and a later save leaves it where it is');

/* ---------- 7. The public page says so ---------- */

const status = await (await fetch(`${LOCAL}api/status`)).json();
const trailCheck = (status.checks || []).find((c) => c.key === 'trail');
assert.ok(trailCheck, 'the status page has no check for the record of changes');
assert.equal(trailCheck.state, 'ok', `the record check reads ${trailCheck.state}: ${trailCheck.detail}`);
assert.ok(/Sealed on/.test(trailCheck.detail), `the record check does not say it is sealed: ${trailCheck.detail}`);
assert.ok(!JSON.stringify(status).includes(OWNER), 'the public status page holds the owner email');
console.log(`the status page reads: ${trailCheck.detail}`);

console.log('audit rolling passed: every save seals the trail again, the seal holds, the disk is watched, and a freeze stops it');
stop();
process.exit(0);
