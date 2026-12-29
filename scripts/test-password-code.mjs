// The password change flow: the owner's password comes from the site's own
// setting, a six-digit code goes out by text or email, and no password changes
// without it. Runs a throwaway local server with a temporary data file, so no
// real account or password is touched.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3115;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-code-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PASSWORD = 'DraytonValley1!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_PASSWORD: OWNER_PASSWORD, RESEND_API_KEY: '', TEXTBELT_KEY: 'textbelt_test' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};

const post = async (path, body) => {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};

try {
  let ready = false;
  for (let i = 0; i < 60 && !ready; i += 1) {
    try { ready = (await fetch(`${BASE}/api/health`)).ok; } catch { await sleep(250); }
  }
  assert.ok(ready, 'The local server did not start.');

  /* The owner's password comes from the server setting, not the page. */
  const first = await post('/api/login', { email: OWNER, password: OWNER_PASSWORD });
  assert.equal(first.status, 200, `The owner password from the setting was refused: ${JSON.stringify(first.data)}`);
  assert.equal(first.data.person.role, 'admin');
  console.log('the owner signs in with the password from the site setting');

  /* Ask for a code by email; the postbox holds it for this test only. */
  const sent = await post('/api/auth/code', { email: OWNER, channel: 'email' });
  assert.equal(sent.status, 200, JSON.stringify(sent.data));
  assert.equal(sent.data.delivery.mode, 'postbox');
  const store = JSON.parse(readFileSync(DATA, 'utf8'));
  const mail = store.outbox.find((m) => /code/i.test(m.subject));
  const code = String(mail?.text || '').match(/\b(\d{6})\b/)?.[1];
  assert.ok(code, 'The email did not carry a six-digit code.');
  console.log('a code went out by email');

  /* Without a right code, nothing changes. */
  const wrong = await post('/api/password/reset', { email: OWNER, newPassword: 'FreshPassword123', code: '000000' });
  assert.equal(wrong.status, 401, 'A wrong code was accepted.');

  const reset = await post('/api/password/reset', { email: OWNER, newPassword: 'FreshPassword123', code });
  assert.equal(reset.status, 200, JSON.stringify(reset.data));
  const after = await post('/api/login', { email: OWNER, password: 'FreshPassword123' });
  assert.equal(after.status, 200, 'The new password does not sign in.');
  console.log('the emailed code changes the password once');

  const reuse = await post('/api/password/reset', { email: OWNER, newPassword: 'AnotherPassword123', code });
  assert.equal(reuse.status, 401, 'The same code worked twice.');
  console.log('a used code cannot be used again');

  /* Text messages now go through Textbelt's free shared key, which needs no
     signup. The test key confirms a send without sending a text or using quota. */
  const text = await post('/api/auth/code', { email: OWNER, channel: 'text', phone: '403-555-0123' });
  assert.equal(text.status, 200, `A text was refused: ${JSON.stringify(text.data)}`);
  assert.equal(text.data.delivery.mode, 'textbelt');
  assert.equal(text.data.delivery.sent, true);
  console.log('a code goes out by text through the free shared key');

  /* A signed-in password change needs a code too. */
  const meRes = await fetch(`${BASE}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: 'FreshPassword123' }) });
  const setCookie = String(meRes.headers.get('set-cookie') || '').split(';')[0];
  const changeNoCode = await fetch(`${BASE}/api/password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: setCookie },
    body: JSON.stringify({ currentPassword: 'FreshPassword123', newPassword: 'ThirdPassword123' }),
  });
  assert.equal(changeNoCode.status, 400, 'A signed-in change went through with no code.');
  await sleep(21_000); // the site debounces a second code for 20 seconds
  const again = await post('/api/auth/code', { email: OWNER, channel: 'email' });
  assert.equal(again.status, 200, JSON.stringify(again.data));
  const store2 = JSON.parse(readFileSync(DATA, 'utf8'));
  const code2 = String(store2.outbox[0]?.text || '').match(/\b(\d{6})\b/)?.[1];
  const change = await fetch(`${BASE}/api/password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: setCookie },
    body: JSON.stringify({ currentPassword: 'FreshPassword123', newPassword: 'ThirdPassword123', code: code2 }),
  });
  assert.equal(change.status, 200, `The signed-in change with a code failed: ${await change.text()}`);
  console.log('a signed-in change needs the code and then works');

  console.log('Password code check passed.');
} finally {
  stop();
  await sleep(200);
}
