// Real email with no API key: the office's own mailbox over SMTP. This check runs
// a small mail server on this machine, points the site's server at it, and proves
// a password code really leaves the site through SMTP and arrives in the mailbox.
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const SMTP_PORT = 2526;
const PORT = 3112;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-smtp-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PASSWORD = 'DraytonValley1!';
const MAIL_FROM = 'Tiger Striped <office@tigerstriped.ca>';

const delivered = [];
const mailbox = net.createServer((socket) => {
  let buffer = '';
  let data = '';
  let inData = false;
  let authStep = 0;
  socket.write('220 tigerstriped.test ESMTP ready\r\n');
  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    for (;;) {
      const idx = buffer.indexOf('\r\n');
      if (idx < 0) return;
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      if (inData) {
        if (line === '.') {
          inData = false;
          delivered.push(data);
          data = '';
          socket.write('250 2.0.0 queued as test\r\n');
          continue;
        }
        data += (line.startsWith('..') ? line.slice(1) : line) + '\r\n';
        continue;
      }
      if (authStep === 1) { authStep = 2; socket.write('334 UGFzc3dvcmQ6\r\n'); continue; }
      if (authStep === 2) { authStep = 0; socket.write('235 2.7.0 authenticated\r\n'); continue; }
      const upper = line.toUpperCase();
      if (upper.startsWith('EHLO')) socket.write('250-tigerstriped.test\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n');
      else if (upper.startsWith('AUTH LOGIN')) { authStep = 1; socket.write('334 VXNlcm5hbWU6\r\n'); }
      else if (upper.startsWith('AUTH PLAIN')) socket.write('235 2.7.0 authenticated\r\n');
      else if (upper.startsWith('MAIL FROM') || upper.startsWith('RCPT TO')) socket.write('250 2.1.0 ok\r\n');
      else if (upper === 'DATA') { inData = true; socket.write('354 send the message\r\n'); }
      else if (upper === 'QUIT') { socket.write('221 bye\r\n'); socket.end(); }
      else if (upper === 'RSET' || upper === 'NOOP') socket.write('250 ok\r\n');
      else socket.write('502 command not here\r\n');
    }
  });
});
await new Promise((resolve) => mailbox.listen(SMTP_PORT, '127.0.0.1', resolve));

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_PASSWORD: OWNER_PASSWORD,
   
    RESEND_API_KEY: '',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(SMTP_PORT),
    SMTP_SECURE: 'no',
    SMTP_USER: 'office@tigerstriped.ca',
    SMTP_PASS: 'test-mailbox-password',
    SMTP_FROM: MAIL_FROM,
  },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { mailbox.close(); } catch {}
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

  const login = await fetch(`${BASE}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PASSWORD }) });
  assert.equal(login.status, 200, 'The owner password from the setting was refused.');
  const cookie = String(login.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie, 'The owner signed in without a session.');

  /* The status route says mail goes out through the mailbox, and sends nothing. */
  const statusRes = await fetch(`${BASE}/api/email/status`, { headers: { cookie } });
  const status = await statusRes.json().catch(() => ({}));
  assert.equal(statusRes.status, 200, `The email status failed: ${JSON.stringify(status)}`);
  assert.equal(status.provider, 'smtp', `Mail is not going through the mailbox: ${status.provider}`);
  assert.equal(status.address, MAIL_FROM, `The mailbox sender is not used: ${status.address}`);
  assert.equal(status.port, SMTP_PORT, `The mailbox port is ${status.port}, not ${SMTP_PORT}.`);
  assert.equal(status.secure, false, 'The plain test port should not be marked secure.');
  console.log('status says mail goes out through the office mailbox, no API key');

  /* A code really leaves the site through SMTP and arrives in the mailbox. */
  await sleep(21_000); // the site debounces one code per 20 seconds
  const sent = await post('/api/auth/code', { email: OWNER, channel: 'email' });
  assert.equal(sent.status, 200, `The code was refused: ${JSON.stringify(sent.data)}`);
  assert.equal(sent.data.delivery?.mode, 'smtp', `The code did not go by SMTP: ${JSON.stringify(sent.data)}`);

  let mail = '';
  for (let i = 0; i < 40 && !mail; i += 1) {
    mail = delivered.find((m) => /Your Tiger Striped password code/.test(m) && /\b\d{6}\b/.test(m)) || '';
    if (!mail) await sleep(250);
  }
  assert.ok(mail, `No message arrived in the mailbox. Got ${delivered.length}.`);
  assert.match(mail, /^From: .*office@tigerstriped\.ca/m, 'The sender address is not the office mailbox.');
  assert.match(mail, /^To: .*gutterwatermouse@gmail\.com/m, 'The message did not go to the person asking.');
  const code = mail.match(/\b\d{6}\b/)?.[0];
  assert.ok(code, 'The message carried no six-digit code.');
  console.log('a password code arrives in the mailbox through SMTP, with no API key');

  /* The code works once, so the mail that arrived is the code that counts. */
  const reset = await post('/api/password/reset', { email: OWNER, newPassword: 'FreshPassword123', code });
  assert.equal(reset.status, 200, `The code from the mailbox was refused: ${JSON.stringify(reset.data)}`);
  console.log('the code from the mailbox changes the password once');

  console.log('SMTP mailbox check passed.');
} finally {
  stop();
  await sleep(300);
}
