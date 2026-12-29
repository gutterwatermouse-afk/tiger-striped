// The "Today" figure on the audit screen says how many lines the office holds
// from today, not how many this phone has read from today.
//
//   node scripts/test-audit-today.mjs
//
// A pass means: an office holding six lines from today and one from three days
// ago answers with that number, and the phone screen shows the office's number
// even when the phone has read only part of the trail.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3184;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-today-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Today2026!';
const TODAY_LINES = 6;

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

/* Six lines from today, a minute or two apart, and one from three days ago. */
const now = Date.now();
const line = (id, at, label) => ({
  id,
  ref: id,
  at: new Date(at).toISOString(),
  actor: 'Today Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Today line ${label}`,
  subject: 'Today check',
  outcome: `Line ${label} written by the test`,
});
const lines = [
  ...Array.from({ length: TODAY_LINES }, (_, i) => line(`AUD-TODAY-${i + 1}`, now - (i + 1) * 60_000, i + 1)),
  line('AUD-TODAY-OLD', now - 3 * 24 * 60 * 60_000, 'old'),
];

const state = await (await call('/state')).json();
state.data.audit = lines;
const saved = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data: state.data }) });
assert.equal(saved.status, 200, `the seed save answered ${saved.status}`);

/* ---------- 1. The office says how many lines it holds from today ---------- */

const said = await (await call('/audit/freeze')).json();
assert.equal(typeof said.today, 'number', 'the office did not say how many lines it holds from today');
assert.ok(said.today >= TODAY_LINES, `the office says ${said.today} lines from today, not ${TODAY_LINES} or more`);
assert.ok(Number(said.count) >= TODAY_LINES + 1, `the office holds ${said.count} lines, not ${TODAY_LINES + 1} or more`);
console.log(`the office says it holds ${said.count} lines, ${said.today} of them from today`);

/* ---------- 2. The screen says the office's number ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20000 });
await page.fill('#si-email', OWNER);
await page.fill('#si-password', OWNER_PW);
await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
await page.waitForFunction(() => location.hash !== '#/signin', null, { timeout: 25000 });
await page.evaluate(() => localStorage.setItem('tsf-install-dismissed-at', String(Date.now())));
await page.waitForSelector('[data-action="tour-dismiss"]', { timeout: 8000 }).catch(() => null);
await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
await page.waitForTimeout(5000);
await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#audit-seal', { timeout: 20000 });
await page.waitForTimeout(2500);

const office = await (await call('/audit/freeze')).json();
const held = Number(office.count);
const officeToday = Number(office.today);
const seen = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.stat')];
  const find = (label) => {
    const row = rows.find((el) => (el.querySelector('.k')?.textContent || '').trim().toLowerCase() === label);
    return row ? (row.querySelector('.v')?.textContent || '').trim() : '';
  };
  return { records: find('audit records'), today: find('today'), sub: (rows.find((el) => (el.querySelector('.k')?.textContent || '').trim().toLowerCase() === 'today')?.querySelector('.s')?.textContent || '').trim(), read: document.querySelectorAll('.audit-row').length, body: document.body.innerText.replace(/\s+/g, ' ') };
});

assert.equal(Number(seen.today), officeToday, `the screen says ${seen.today} lines today while the office holds ${officeToday}`);
assert.equal(Number(seen.records), held, `the screen says ${seen.records} records while the office holds ${held}`);
console.log(`the screen says ${seen.today} lines today, the office holds ${officeToday} (this phone has ${seen.read} lines on the page)`);

/* The phone reads the trail a page at a time. When it has read fewer lines
   today than the office holds, the small line under the figure must say so,
   so two numbers cannot be read as a contradiction. */
if (officeToday > seen.read) {
  assert.match(seen.sub, /read on this phone/i, `the small line under Today does not say what this phone read: "${seen.sub}"`);
  console.log(`the small line says: ${seen.sub}`);
} else {
  console.log('this phone read every line today, so the small line keeps the plain wording');
}

await browser.close();
stop();
console.log('audit today passed: the screen says what the office holds today, not what the phone read');
process.exit(0);
