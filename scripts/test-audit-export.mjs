// The audit trail leaves in one file, from one button.
//
// An auditor asks for the whole trail: every line, oldest first, in a form a
// spreadsheet reads. This test asks the office for that file and reads it, then
// presses the button in the app and reads the file it hands over.
//
//   node scripts/test-audit-export.mjs
//
// A pass means: an administrator gets one CSV with every line, the commas and
// quotes inside a line survive, a signed-out request is turned away, the button
// hands over the same file, and the export is written into the trail itself.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3131;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-audit-export-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'AuditExport2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* ---------- 1. The office answers an administrator with one file ---------- */

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
assert.ok(cookie.includes('='), 'the sign-in left no session cookie');

const read = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
assert.equal(read.status, 200, `the office answered ${read.status}`);
const state = await read.json();
const data = state.data;
assert.ok(data && typeof data === 'object', 'the office sent no record');

/* Two lines of our own, one with a comma and a quote in it, so the file has to
   escape them the way a spreadsheet expects. */
const mine = [
  {
    id: 'AUD-9001-test',
    ref: 'AUD-9001',
    at: '2026-01-02T03:04:05.000Z',
    actor: 'Owner, Test',
    actorEmail: OWNER,
    actorRole: 'admin',
    action: 'Job saved',
    subject: 'WO-1',
    outcome: 'Quote "signed" by customer',
  },
  {
    id: 'AUD-9002-test',
    ref: 'AUD-9002',
    at: '2026-01-03T03:04:05.000Z',
    actor: 'Owner, Test',
    actorEmail: OWNER,
    actorRole: 'admin',
    action: 'Invoice sent',
    subject: 'INV-1',
    outcome: 'Sent to the customer',
  },
];
data.audit = [...(Array.isArray(data.audit) ? data.audit : []), ...mine];
const saved = await fetch(`${LOCAL}api/state`, {
  method: 'PUT',
  headers: { cookie, 'content-type': 'application/json' },
  body: JSON.stringify({ baseRev: state.rev, data }),
});
assert.equal(saved.status, 200, `the save answered ${saved.status}`);

const answer = await fetch(`${LOCAL}api/audit/trail`, { headers: { cookie } });
assert.equal(answer.status, 200, `the audit file answered ${answer.status}`);
assert.match(answer.headers.get('content-type') || '', /text\/csv/, 'the file is not a CSV');
const name = answer.headers.get('content-disposition') || '';
assert.match(name, /attachment; filename="tiger-striped-audit-\d{4}-\d{2}-\d{2}\.csv"/, `the file has no name: ${name}`);
const csv = await answer.text();
const lines = csv.split('\n').filter((line) => line.trim());
console.log(`the office handed over ${lines.length - 1} lines in one file`);
assert.equal(lines[0], 'reference,at,actor,actor_email,actor_role,action,subject,outcome', `the first line is not the header: ${lines[0]}`);
assert.ok(csv.includes('AUD-9001'), 'the first line of our own is not in the file');
assert.ok(csv.includes('AUD-9002'), 'the second line of our own is not in the file');
assert.ok(csv.includes('"Owner, Test"'), 'a comma inside a name was not quoted');
assert.ok(csv.includes('"Quote ""signed"" by customer"'), 'a quote inside a line was not escaped');
assert.ok(csv.indexOf('AUD-9001') < csv.indexOf('AUD-9002'), 'the lines are not oldest first');

const refused = await fetch(`${LOCAL}api/audit/trail`);
assert.equal(refused.status, 403, `a signed-out request was answered ${refused.status}, not turned away`);
console.log('a signed-out request is turned away');

/* ---------- 2. One button in the app hands over the same file ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-action="download-audit"]', { timeout: 20_000 });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('[data-action="download-audit"]').click(),
  ]);
  const file = await download.path();
  const text = readFileSync(file, 'utf8');
  const got = text.split('\n').filter((line) => line.trim());
  console.log(`the button handed over ${got.length - 1} lines, named ${download.suggestedFilename()}`);
  assert.match(download.suggestedFilename(), /^tiger-striped-audit-\d{4}-\d{2}-\d{2}\.csv$/, `the button named the file ${download.suggestedFilename()}`);
  assert.equal(got[0], 'reference,at,actor,actor_email,actor_role,action,subject,outcome', 'the button file has no header');
  assert.ok(text.includes('AUD-9001'), 'the button file is missing a line the office holds');

  /* The export is written into the trail, so the next reader sees who took a copy.
     Wait until the office holds that line before reloading, so a slow save is
     not cut off by the reload. */
  let recorded = false;
  for (let i = 0; i < 60; i += 1) {
    const latest = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
    const held = latest.ok ? await latest.json() : null;
    if ((held?.data?.audit || []).some((a) => /Audit trail exported/i.test(a.action || ''))) {
      recorded = true;
      break;
    }
    await sleep(500);
  }
  assert.ok(recorded, 'the office did not save the export line into the trail');
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 30_000 });
  await page.waitForFunction(() => /Audit trail exported/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 30_000 }).catch(() => {});
  const screen = await page.locator('#app').innerText();
  assert.ok(/Audit trail exported/i.test(screen), 'the export was not written into the trail: ' + screen.slice(0, 300));
  console.log('the export is written into the trail itself');
} finally {
  await browser.close();
  stop();
}
console.log('audit export passed: one file, every line, escaped, admin only, recorded');
