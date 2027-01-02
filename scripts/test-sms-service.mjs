// Text messages need a site key: Twilio or a paid Textbelt key. The free shared
// Textbelt key is no longer used. This check reads status with a test key (which
// never sends a text) and confirms the password-code route accepts a text request
// through a paid site key; the live section checks that production is off until a
// key is set.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3110;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-sms-${process.pid}.json`;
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

  /* The status route only asks how many texts are left; it never sends one. */
  const status = await fetch(`${BASE}/api/sms/status`);
  const health = await status.json().catch(() => ({}));
  assert.equal(status.status, 200, `The texting service is not connected: ${JSON.stringify(health)}`);
  assert.equal(health.configured, true, 'The site still says texting is not set up.');
  assert.equal(health.provider, 'textbelt', `The texting service is ${health.provider}, not Textbelt.`);
  assert.equal(health.key, 'site key', `The test key is not in use locally: ${health.key}`);
  assert.equal(health.keyValue, undefined, 'The status route exposed the texting key.');
  assert.equal(health.sent, false, 'The status route sent a text.');
  assert.equal(typeof health.quotaRemaining, 'number', `No remaining-text count came back: ${JSON.stringify(health)}`);
  console.log(`texting service is Textbelt with a site key · ${health.quotaRemaining} text${health.quotaRemaining === 1 ? '' : 's'} left`);

  /* The code route uses it: the test key confirms a send with no real text. */
  const login = await post('/api/login', { email: OWNER, password: OWNER_PASSWORD });
  assert.equal(login.status, 200, 'The owner password from the setting was refused.');
  await sleep(21_000); // the site debounces one code per 20 seconds
  const code = await post('/api/auth/code', { email: OWNER, channel: 'text', phone: '403-555-0199' });
  assert.equal(code.status, 200, `The text request was refused: ${JSON.stringify(code.data)}`);
  assert.equal(code.data.delivery?.mode, 'textbelt', `The code did not go through Textbelt: ${JSON.stringify(code.data)}`);
  console.log('a password code is accepted for delivery by text');

  console.log('Texting service check passed.');

  /* The deployed site: text messages stay off until a site key is set. */
  const live = String(process.env.PREVIEW_URL || '').trim();
  if (live) {
    const res = await fetch(`${live.replace(/\/?$/, '/')}api/sms/status`);
    const body = await res.json().catch(() => ({}));
    assert.equal(res.status, 200, `The live texting status failed: ${JSON.stringify(body)}`);
    assert.equal(body.configured, false, `The live texting service is still configured: ${JSON.stringify(body)}`);
    assert.equal(body.provider, 'none', `The live texting provider is ${body.provider}, not none.`);
    assert.equal(body.key, 'not set', `The live site key label is ${body.key}.`);
    assert.equal(body.sent, false, 'The live status route sent a text.');
    console.log('live texting service is off until a Twilio account or paid Textbelt key is set');
    console.log('Live texting service check passed.');
  }
} finally {
  stop();
  await sleep(200);
}
