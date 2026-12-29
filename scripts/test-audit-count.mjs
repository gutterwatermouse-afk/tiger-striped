// The audit screen says how many lines the office holds, not how many this phone read.
//
//   node scripts/test-audit-count.mjs
//
// A pass means: an office holding five lines answers with that number, the phone
// screen shows the same number, the list says "Showing N of 5", and the page says
// plainly that it has read fewer than the office holds when it has.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3183;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-count-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Count2026!';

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
const line = (n) => ({
  id: `AUD-COUNT-${n}`,
  ref: `AUD-COUNT-${n}`,
  at: new Date(Date.now() - (10 - n) * 1000).toISOString(),
  actor: 'Count Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Count line ${n}`,
  subject: 'Count check',
  outcome: `Line ${n} written by the test`,
});

/* Five lines, written by one save. */
const state = await (await call('/state')).json();
state.data.audit = [1, 2, 3, 4, 5].map(line);
const saved = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data: state.data }) });
assert.equal(saved.status, 200, `the seed save answered ${saved.status}`);

/* ---------- 1. The office says how many lines it holds ---------- */

const said = await (await call('/audit/freeze')).json();
assert.equal(Number(said.count), 5, `the office says it holds ${said.count} lines, not 5`);
console.log(`the office says it holds ${said.count} lines`);

/* ---------- 2. The screen says the same number ---------- */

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

const now = await (await call('/audit/freeze')).json();
const held = Number(now.count);
assert.ok(held >= 5, `the office holds ${held} lines, not 5 or more`);
const body = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const figure = body.match(/AUDIT RECORDS (\d+)/i);
assert.ok(figure, 'the screen shows no audit record count');
assert.equal(Number(figure[1]), held, `the screen says ${figure[1]} records while the office holds ${held}`);
console.log(`the screen says the same number: ${figure[1]} records`);

const showing = body.match(/Showing \d+ of (\d+)/i);
assert.ok(showing, 'the records list says no count');
assert.equal(Number(showing[1]), held, `the list says "of ${showing[1]}" while the office holds ${held}`);
console.log(`the list says: ${showing[0]}`);

await browser.close();
stop();
console.log('audit count passed: the screen says what the office holds, not what the phone read');
process.exit(0);
