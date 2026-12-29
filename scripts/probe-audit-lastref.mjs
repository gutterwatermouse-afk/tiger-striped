// One-off: what the office says and what the phone shows for the last reference.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3192;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-probe-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Probe2026!';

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
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const now = Date.now();
const line = (n, at) => ({ id: `AUD-LAST-${n}`, ref: `AUD-LAST-${n}`, at: new Date(at).toISOString(), actor: 'Probe', actorEmail: OWNER, actorRole: 'admin', action: `Line ${n}`, subject: 'probe', outcome: `line ${n}` });
const state = await (await call('/state')).json();
state.data.audit = [1, 2, 3, 4, 5].map((n) => line(n, now - (6 - n) * 60_000));
await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data: state.data }) });
console.log('freeze:', JSON.stringify(await (await call('/audit/freeze')).json()));

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
page.on('pageerror', (err) => console.log('page error:', err.message));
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
console.log('stats:', await page.evaluate(() => [...document.querySelectorAll('.stat')].map((el) => el.innerText.replace(/\s+/g, ' ').trim())));
console.log('rows:', await page.evaluate(() => [...document.querySelectorAll('.audit-row')].slice(0, 3).map((el) => el.innerText.replace(/\s+/g, ' ').trim())));
console.log('freeze now:', JSON.stringify(await (await call('/audit/freeze')).json()));
await browser.close();
stop();
process.exit(0);
