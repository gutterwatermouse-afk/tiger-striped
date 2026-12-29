// A save writes the storage as few times as it can: one write for each record it
// changes, and one for the office record itself. The automatic seal rides in that
// same record write, so a save does not write the record twice.
//
//   node scripts/test-save-writes.mjs
//
// A pass means: a save that changes one record says it wrote twice, a save that
// changes two says three, a save that changes nothing writes nothing, and the
// seal moves in the same write as the record (the same moment, to the
// millisecond), so no second record write can be hiding behind it.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3186;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-writes-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Writes2026!';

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
const save = async (mutate) => {
  const state = await (await call('/state')).json();
  mutate(state.data);
  const res = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data: state.data }) });
  return { status: res.status, body: await res.json() };
};
const customer = (id, name) => ({ id, name, email: `${id.toLowerCase()}@example.com`, phone: '780-555-0100', address: `${id} Main Street`, city: 'Grande Prairie', notes: '' });

/* ---------- 1. One record changed: one row write and one record write ---------- */

let out = await save((data) => {
  data.customers = [customer('CUS-WRITE-1', 'First Customer'), customer('CUS-WRITE-2', 'Second Customer')];
  /* A trail to seal over, so the seal has something to hold. */
  data.audit = [1, 2, 3].map((n) => ({
    id: `AUD-WRITE-${n}`,
    ref: `AUD-WRITE-${n}`,
    at: new Date(Date.now() - (4 - n) * 60_000).toISOString(),
    actor: 'Write Test',
    actorEmail: OWNER,
    actorRole: 'admin',
    action: `Write line ${n}`,
    subject: 'Write check',
    outcome: `Line ${n}`,
  }));
});
assert.equal(out.status, 200, `the first save answered ${out.status}`);

out = await save((data) => {
  data.customers[0].notes = 'Called about the quote';
});
assert.equal(out.status, 200, `the save answered ${out.status}`);
assert.equal(typeof out.body.writes, 'number', 'the save did not say how many times it wrote the storage');
assert.equal(out.body.writes, 2, `a save that changes one record wrote ${out.body.writes} times, not 2`);
console.log(`a save that changes one record writes ${out.body.writes} times`);

/* ---------- 2. The seal moved in that same write ---------- */

const seal = await (await call('/audit/verify')).json();
assert.ok(seal.frozen && seal.frozen.at, 'the office holds no seal after the save');
assert.equal(seal.frozen.auto, true, 'the seal after a save is not the office\'s automatic seal');
assert.equal(seal.frozen.at, out.body.at, `the seal says ${seal.frozen.at} while the save says ${out.body.at}: the seal went in a second write`);
assert.equal(seal.sealOk, true, 'the trail no longer matches its seal');
console.log(`the seal and the record carry one moment: ${seal.frozen.at}`);

/* ---------- 3. Two records changed: three writes ---------- */

out = await save((data) => {
  data.customers[0].notes = 'Second call';
  data.customers[1].notes = 'Left a message';
});
assert.equal(out.body.writes, 3, `a save that changes two records wrote ${out.body.writes} times, not 3`);
console.log(`a save that changes two records writes ${out.body.writes} times`);

/* ---------- 4. Nothing changed: nothing written ---------- */

out = await save(() => {});
assert.equal(out.status, 200, `the empty save answered ${out.status}`);
assert.equal(out.body.unchanged, true, 'a save that changes nothing wrote the office anyway');
assert.equal(Number(out.body.writes) || 0, 0, `a save that changes nothing wrote ${out.body.writes} times`);
console.log('a save that changes nothing writes nothing');

stop();
console.log('save writes passed: one row write each, one record write, and the seal rides in it');
process.exit(0);
