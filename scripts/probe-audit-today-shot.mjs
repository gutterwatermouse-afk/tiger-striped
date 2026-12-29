// One-off: a phone shot of the Audit trail with the office's today figure.
//
//   node scripts/probe-audit-today-shot.mjs [out.png]
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3191;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-shot-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Shot2026!';
const OUT = process.argv[2] || 'files/phone7-audit-today.png';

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
const facts = [
  ['Work order priced', 'WO-2214 · roof', 'Priced at $18,420'],
  ['Auction launched', 'AU-8841 · roof', 'Three partners invited'],
  ['Partner bid received', 'AU-8841 · bid', 'Lowest bid $11,980'],
  ['Job awarded', 'WO-2214 · award', 'Northline Roofing'],
  ['Safety sign-off', 'WO-2214 · crew', 'Fall plan on file'],
  ['Bundles logged', 'WO-2214 · bundles', '38 bundles logged'],
  ['Progress report filed', 'WO-2214 · report', 'Report filed'],
];
const lines = facts.map(([action, subject, outcome], i) => ({
  id: `AUD-TODAY-${i + 1}`,
  ref: `AUD-TODAY-${i + 1}`,
  at: new Date(i === facts.length - 1 ? now - 3 * 24 * 60 * 60_000 : now - (i + 1) * 60_000).toISOString(),
  actor: 'Dana Whitfield',
  actorEmail: OWNER,
  actorRole: 'admin',
  action,
  subject,
  outcome,
}));
const state = await (await call('/state')).json();
state.data.audit = lines;
await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data: state.data }) });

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
await page.evaluate(() => document.querySelector('.grid.g4')?.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(800);
await page.screenshot({ path: OUT });
const body = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const office = await (await call('/audit/freeze')).json();
console.log(`office: ${office.count} lines, ${office.today} today · screen: ${(body.match(/AUDIT RECORDS \d+/i) || [''])[0]} · ${(body.match(/TODAY \d+/i) || [''])[0]} · ${(body.match(/\d+ read on this phone/i) || [''])[0]}`);
await browser.close();
stop();
process.exit(0);
