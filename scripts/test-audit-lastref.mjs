// The "Last reference" figure on the audit screen names the office's newest
// line, not the newest line this phone has read.
//
//   node scripts/test-audit-lastref.mjs
//
// A pass means: the office answers with the newest reference it holds; a phone
// that opened the trail earlier shows that reference after the office gains a
// newer line, not the older one its page was built from.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3185;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-lastref-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'LastRef2026!';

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

const now = Date.now();
const line = (n, at) => ({
  id: `AUD-LAST-${n}`,
  ref: `AUD-LAST-${n}`,
  at: new Date(at).toISOString(),
  actor: 'Last Ref Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Last ref line ${n}`,
  subject: 'Last reference check',
  outcome: `Line ${n} written by the test`,
});
const seed = () => [1, 2, 3, 4, 5].map((n) => line(n, now - (6 - n) * 60_000));

const state = await (await call('/state')).json();
state.data.audit = seed();
assert.equal((await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data: state.data }) })).status, 200, 'the first seed save failed');

/* ---------- 1. The office names the newest line it holds ---------- */

const first = await (await call('/audit/freeze')).json();
assert.equal(first.lastRef, 'AUD-LAST-5', `the office names "${first.lastRef}" as the last reference, not AUD-LAST-5`);
console.log(`the office names its newest line: ${first.lastRef}`);

/* ---------- 2. The screen names that line, not the phone's page ---------- */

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
await page.waitForTimeout(3000);

const readLast = () => page.evaluate(() => {
  const row = [...document.querySelectorAll('.stat')].find((el) => (el.querySelector('.k')?.textContent || '').trim().toLowerCase() === 'last reference');
  return row ? (row.querySelector('.v')?.textContent || '').trim() : '';
});
/* Signing in writes a line of its own, so the office's newest is read again
   here rather than assumed. */
const atOpen = await (await call('/audit/freeze')).json();
assert.equal(await readLast(), atOpen.lastRef, `the screen names "${await readLast()}" while the office holds "${atOpen.lastRef}"`);
const before = atOpen.lastRef;
console.log(`the screen names the office's newest line: ${before}`);

/* The office gains a newer line while the phone's page still stops at 5. */
const again = await (await call('/state')).json();
again.data.audit = [...seed(), line(9, Date.now())];
assert.equal((await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: again.rev, data: again.data }) })).status, 200, 'the second save failed');

const second = await (await call('/audit/freeze')).json();
assert.equal(second.lastRef, 'AUD-LAST-9', `the office names "${second.lastRef}" as the last reference, not AUD-LAST-9`);
console.log(`the office gained a newer line: ${second.lastRef}`);

/* The trail screen asks the office again when it opens (the ask waits ten
   seconds, so the test waits too), then it must show the office's line. */
await sleep(11_000);
await page.goto(`${LOCAL}#/today`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(800);
await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#audit-seal', { timeout: 20000 });
await page.waitForTimeout(3000);

const shown = await readLast();
const fresh = await (await call('/audit/freeze')).json();
assert.equal(shown, fresh.lastRef, `the screen names "${shown}" while the office holds "${fresh.lastRef}"`);
assert.equal(shown, 'AUD-LAST-9', `the screen names "${shown}" instead of the line written after it last looked`);
assert.notEqual(shown, before, 'the screen still names the line it showed on the first open');
console.log(`the screen names the office's newest line: ${shown}`);

await browser.close();
stop();
console.log('audit last reference passed: the screen names the office\'s newest line, not the phone\'s page');
process.exit(0);
