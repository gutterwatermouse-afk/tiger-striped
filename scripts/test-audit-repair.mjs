// Repairing an audit chain that is only out of time order.
//
//   node scripts/test-audit-repair.mjs
//
// A pass means: a broken link makes the public status warn; the administrator
// repair puts every line back in time order without changing its text or time,
// writes a repair line, updates the seal, the status returns good, a new line
// with an old time is placed after the sealed chain, and a changed line is
// refused rather than hidden by a repair.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { auditLineHash } from '../shared/rows.js';

const PORT = 3181;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-audit-repair-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Repair2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
});
assert.equal(login.status, 200, `owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const read = async () => (await call('/state')).json();
const save = async (state, data) => call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data }) });
const verify = async () => (await call('/audit/verify')).json();
const statusTrail = async () => {
  const body = await (await fetch(`${LOCAL}api/status`)).json();
  return (body.checks || []).find((c) => c.key === 'trail') || {};
};
const auditLines = async () => {
  const body = await (await call('/rows?collection=audit&limit=500')).json();
  return Array.isArray(body.rows) ? body.rows : [];
};
const base = Date.now() - 60_000;
const line = (n, atMs = base + n * 1000) => ({
  id: `AUD-REPAIR-${n}`,
  ref: `AUD-REPAIR-${n}`,
  at: new Date(atMs).toISOString(),
  actor: 'Repair Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Repair line ${n}`,
  subject: 'Trail repair check',
  outcome: `Line ${n} written by the test`,
});

/* Seed a chain split by an inserted out-of-order line, the way the live
   tb957 trail was split. Every line keeps a valid own fingerprint, and the
   line after the insert points at an earlier stored line that is still here. */
const rowFile = (id) => {
  const dir = `${DIR}/rows/audit`;
  const name = readdirSync(dir).find((file) => {
    try { return JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')).id === id; } catch { return false; }
  });
  return name ? `${dir}/${name}` : '';
};
const a = { ...line(1), prev: '' };
a.hash = await auditLineHash('', a, 0);
const x = { ...line(4, base + 1500), id: 'AUD-REPAIR-X', ref: 'AUD-REPAIR-X', action: 'Inserted old line', prev: a.hash };
x.hash = await auditLineHash(a.hash, x, 0);
const b = { ...line(2), prev: a.hash };
b.hash = await auditLineHash(a.hash, b, 0);
const c = { ...line(3), prev: b.hash };
c.hash = await auditLineHash(b.hash, c, 0);
const state = await read();
state.data.audit = [c, b, x, a, ...(Array.isArray(state.data.audit) ? state.data.audit : [])];
const seeded = await save(state, state.data);
assert.equal(seeded.status, 200, `seed save answered ${seeded.status}`);
const beforeRows = await auditLines();
const beforeLine = beforeRows.find((row) => row.id === 'AUD-REPAIR-2');
const beforeText = JSON.stringify([beforeLine.ref, beforeLine.at, beforeLine.actor, beforeLine.actorEmail, beforeLine.actorRole, beforeLine.action, beforeLine.subject, beforeLine.outcome]);
const broken = await verify();
assert.equal(broken.ok, false, 'split chain should fail verify');
assert.equal(broken.why, 'out of place', `split chain said ${broken.why}`);
assert.equal(broken.firstBad, 'AUD-REPAIR-2', `split chain named ${broken.firstBad}`);
assert.equal((await statusTrail()).state, 'fail', 'public status should show the trail failing');
console.log('a chain split by an out-of-order line is reported as out of place and the status warns');

/* Repair. */
const repair = await call('/audit/repair', { method: 'POST' });
const repaired = await repair.json();
assert.equal(repair.status, 200, `repair answered ${repair.status}: ${JSON.stringify(repaired)}`);
assert.equal(repaired.repaired, true);
assert.ok(repaired.relinked >= 1, `repair re-linked ${repaired.relinked} lines`);
assert.equal(repaired.after.ok, true, `trail after repair: ${JSON.stringify(repaired.after)}`);
const afterVerify = await verify();
assert.equal(afterVerify.ok, true, `verify after repair: ${JSON.stringify(afterVerify)}`);
assert.equal(afterVerify.sealOk, true, 'seal should match the repaired trail');
assert.equal((await statusTrail()).state, 'ok', 'public status should be good after repair');
const repairedRows = await auditLines();
const repairedLine = repairedRows.find((row) => row.id === 'AUD-REPAIR-2');
const repairedText = JSON.stringify([repairedLine.ref, repairedLine.at, repairedLine.actor, repairedLine.actorEmail, repairedLine.actorRole, repairedLine.action, repairedLine.subject, repairedLine.outcome]);
assert.equal(repairedText, beforeText, 'repair changed line text or time');
assert.ok(repairedRows.some((row) => /^AUD-REPAIR-[A-Z0-9]+$/.test(row.id) && row.action === 'Audit trail repaired'), 'repair audit line missing');
console.log(`repair re-linked ${repaired.relinked} line(s), wrote its own audit line and the status is good`);

/* A new line with an old time is placed after the sealed chain. */
const next = await read();
const old = { ...line(9, base - 5000), id: 'AUD-REPAIR-OLD', ref: 'AUD-REPAIR-OLD', action: 'Old time line' };
next.data.audit = [old, ...(Array.isArray(next.data.audit) ? next.data.audit : [])];
const oldSave = await save(next, next.data);
assert.equal(oldSave.status, 200, `old-time save answered ${oldSave.status}`);
const oldRows = await auditLines();
const stampedOld = oldRows.find((row) => row.id === 'AUD-REPAIR-OLD');
assert.equal(stampedOld?.at, old.at, `old line lost its real event time: ${stampedOld?.at}`);
assert.ok(stampedOld && stampedOld.chainAt > new Date(base + 3000).toISOString(), `old line was not placed after the sealed chain: ${stampedOld?.chainAt}`);
assert.equal((await verify()).ok, true, 'trail should stay sound after an old-time line');
console.log('a new line with an old time keeps its real time and is placed after the existing chain');

/* A deleted line is refused, not hidden by a repair. */
rmSync(rowFile('AUD-REPAIR-2'));
const gap = await verify();
assert.equal(gap.ok, false, 'deleted-line trail should fail verify');
assert.equal(gap.why, 'out of place');
const refuseGap = await call('/audit/repair', { method: 'POST' });
const refusedGap = await refuseGap.json();
assert.equal(refuseGap.status, 409, `deleted-line repair answered ${refuseGap.status}: ${JSON.stringify(refusedGap)}`);
assert.equal(refusedGap.ok, false);
assert.match(String(refusedGap.error || ''), /missing/i, `deleted-line repair error: ${refusedGap.error}`);
assert.equal((await verify()).ok, false, 'deleted line was hidden by repair');
console.log('a deleted line is refused by repair and the gap stays named');

/* A changed line is refused, not hidden. */
const f1 = rowFile('AUD-REPAIR-1');
const changed = JSON.parse(readFileSync(f1, 'utf8'));
changed.data.outcome = 'Line 1 changed after the fact';
writeFileSync(f1, JSON.stringify(changed));
const refuse = await call('/audit/repair', { method: 'POST' });
const refused = await refuse.json();
assert.equal(refuse.status, 409, `changed-line repair answered ${refuse.status}`);
assert.equal(refused.ok, false);
assert.equal(refused.why, 'changed');
const stillBad = await verify();
assert.equal(stillBad.ok, false);
assert.equal(stillBad.why, 'changed');
console.log('a changed line is refused by repair and stays named');
console.log('Audit repair check passed.');
stop();
await sleep(200);
