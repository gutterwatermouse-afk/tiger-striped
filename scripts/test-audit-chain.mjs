// The audit trail is chained, so a changed or removed line shows up.
//
//   node scripts/test-audit-chain.mjs
//
// A pass means: every new line carries a fingerprint of itself and of the line
// before it, the check passes on an untouched trail, and a changed line, a
// removed line and a line put in another place are each named. Each case gets
// its own office, because one broken trail stays broken.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'ChainTrail2026!';
let port = 3150;

const withOffice = async (run) => {
  const at = port;
  port += 1;
  const LOCAL = `http://127.0.0.1:${at}/`;
  const DIR = `/tmp/tsf-chain-${process.pid}-${at}`;
  const server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: String(at), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
    stdio: 'ignore',
  });
  const stop = () => {
    try { server.kill('SIGTERM'); } catch {}
    try { rmSync(DIR, { recursive: true, force: true }); } catch {}
  };
  try {
    for (let i = 0; i < 80; i += 1) {
      try {
        if ((await fetch(`${LOCAL}api/health`)).ok) break;
      } catch {}
      await sleep(250);
    }
    const login = await fetch(`${LOCAL}api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: OWNER, password: PASSWORD }),
    });
    assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
    const read = async () => (await call('/state')).json();
    const save = async (state, data, extra = {}) => call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data, ...extra }) });
    const check = async () => (await call('/audit/verify')).json();
    const line = (n) => ({
      id: `AUD-CHAIN-${n}`,
      ref: `AUD-CHAIN-${n}`,
      at: new Date(Date.now() + n * 1000).toISOString(),
      actor: 'Chain Test',
      actorEmail: OWNER,
      actorRole: 'admin',
      action: `Chain line ${n}`,
      subject: 'Trail check',
      outcome: `Line ${n} written by the test`,
    });
    /* The trail is sealed by the first save, so a save cannot change a line any
       more. Tampering is done where it would really happen: on the row files. */
    const rowFile = (id) => {
      const dir = `${DIR}/rows/audit`;
      const name = readdirSync(dir).find((file) => {
        try { return JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')).id === id; } catch { return false; }
      });
      return name ? `${dir}/${name}` : '';
    };
    const tamper = (id, change) => {
      const file = rowFile(id);
      if (!file) throw new Error(`no row file for ${id}`);
      const row = JSON.parse(readFileSync(file, 'utf8'));
      change(row);
      writeFileSync(file, JSON.stringify(row));
    };
    const seed = async () => {
      const state = await read();
      const data = state.data;
      data.audit = [line(3), line(2), line(1), ...(Array.isArray(data.audit) ? data.audit : [])];
      const saved = await save(state, data);
      assert.equal(saved.status, 200, `the save answered ${saved.status}`);
    };
    await run({ read, save, check, line, seed, call, LOCAL, DIR, rowFile, tamper });
  } finally {
    stop();
  }
};

/* ---------- 1. An untouched trail is sound, and every line is sealed ---------- */

await withOffice(async ({ read, check, seed }) => {
  await seed();
  const first = await check();
  assert.equal(first.ok, true, `the check on a fresh trail said: ${JSON.stringify(first)}`);
  assert.ok(first.lines >= 3, `the check saw ${first.lines} lines`);
  console.log(`the check passes on an untouched trail: ${first.lines} lines, no gaps`);

  const state = await read();
  const trail = (state.data.audit || []).filter((row) => String(row.id || '').startsWith('AUD-CHAIN-'));
  assert.equal(trail.length, 3, `the trail holds ${trail.length} of our lines`);
  for (const row of trail) assert.ok(/^[0-9a-f]{64}$/.test(String(row.hash || '')), `line ${row.ref} has no fingerprint`);
  const byRef = Object.fromEntries(trail.map((row) => [row.ref, row]));
  assert.equal(byRef['AUD-CHAIN-2'].prev, byRef['AUD-CHAIN-1'].hash, 'the second line does not point at the first');
  assert.equal(byRef['AUD-CHAIN-3'].prev, byRef['AUD-CHAIN-2'].hash, 'the third line does not point at the second');
  console.log('each line points at the one before it');
});

/* ---------- 2. A changed line is named ---------- */

await withOffice(async ({ check, seed, tamper }) => {
  await seed();
  tamper('AUD-CHAIN-2', (row) => { row.data.outcome = 'Line 2 changed after the fact'; });
  const out = await check();
  assert.equal(out.ok, false, 'a changed line passed the check');
  assert.equal(out.firstBad, 'AUD-CHAIN-2', `the check named ${out.firstBad}, not the changed line`);
  assert.equal(out.why, 'changed', `the check said "${out.why}"`);
  console.log(`a changed line is named: ${out.firstBad} (${out.why}), ${out.good} of ${out.lines} lines sound`);
});

/* ---------- 3. A removed line is named ---------- */

await withOffice(async ({ check, seed, rowFile }) => {
  await seed();
  /* A sealed line cannot be removed through the app, so the removal is done on
     the row file itself, which is what a person with the disk would do. */
  const file = rowFile('AUD-CHAIN-2');
  assert.ok(file, 'no row file for the removed line');
  unlinkSync(file);
  const out = await check();
  assert.equal(out.ok, false, 'a removed line passed the check');
  assert.equal(out.firstBad, 'AUD-CHAIN-3', `the check named ${out.firstBad}, not the line after the gap`);
  console.log(`a removed line is named at the next line: ${out.firstBad} (${out.why})`);
});

/* ---------- 4. A line put in another place is named ---------- */

await withOffice(async ({ check, seed, tamper }) => {
  await seed();
  tamper('AUD-CHAIN-1', (row) => { row.data.at = new Date(Date.now() + 60_000).toISOString(); });
  const out = await check();
  assert.equal(out.ok, false, 'a moved line passed the check');
  /* The moved line leaves its place, so the first line that no longer matches is
     the one that used to follow it. That is the line the check names. */
  assert.equal(out.firstBad, 'AUD-CHAIN-2', `the check named ${out.firstBad}, not the line left behind`);
  assert.equal(out.why, 'out of place', `the check said "${out.why}"`);
  console.log(`a line put in another place is caught at the next line: ${out.firstBad} (${out.why})`);
});

/* ---------- 5. An older copy of the trail cannot drop a newer line ---------- */

await withOffice(async ({ read, save, check, seed, line }) => {
  await seed();
  /* A phone takes its copy, then another device writes a line, then the phone
     saves what it holds. The line it never saw must stay. */
  const taken = await read();
  const writer = await read();
  const written = writer.data;
  written.audit = [line(4), ...(Array.isArray(written.audit) ? written.audit : [])];
  const wrote = await save(writer, written);
  assert.equal(wrote.status, 200, `the other device's save answered ${wrote.status}`);

  const saved = await save(taken, taken.data);
  assert.equal(saved.status, 200, `the older copy's save answered ${saved.status}`);
  const after = await read();
  assert.ok((after.data.audit || []).some((row) => row.id === 'AUD-CHAIN-4'), 'the newer line was dropped by a save from an older copy');
  const out = await check();
  assert.equal(out.ok, true, `the trail is not sound after the older save: ${JSON.stringify(out)}`);
  console.log('an older copy of the trail cannot drop a newer line');
});

/* ---------- 6. Only an administrator may check ---------- */

await withOffice(async ({ LOCAL }) => {
  const signedOut = await fetch(`${LOCAL}api/audit/verify`);
  assert.equal(signedOut.status, 403, `a signed-out check was answered ${signedOut.status}`);
  console.log('a signed-out check is turned away');
});

console.log('audit chain passed: sealed lines, sound trail, changed, removed and moved lines all named');
