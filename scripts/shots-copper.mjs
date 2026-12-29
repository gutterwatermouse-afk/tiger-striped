// Before/after screenshots for the shiny copper theme across portals.
//   source scripts/browser-env.sh; node scripts/shots-copper.mjs before
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const TAG = process.argv[2] || 'after';
const PORT = 3537;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'copper-owner@tigermail.ca';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-copper-shots-'));
const DATA = path.join(DIR, 'copper.json');
const OUT = 'files';
const DESKTOP = [
  ['today', '#/today'],
  ['work-orders', '#/work-orders'],
  ['money', '#/money'],
  ['tiger-store', '#/tiger-store'],
  ['advertising', '#/advertising'],
  ['owner-dashboard', '#/owner-dashboard'],
  ['accounting', '#/accounting'],
  ['auctions', '#/auctions'],
];
const PHONE = [
  ['today', '#/today'],
  ['work-orders', '#/work-orders'],
  ['money', '#/money'],
  ['tiger-store', '#/tiger-store'],
  ['advertising', '#/advertising'],
  ['owner-dashboard', '#/owner-dashboard'],
];
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stop = () => { try { server.kill('SIGKILL'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {} await sleep(250); }

const browser = await firefox.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 980 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/api/email') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'msg_copper' }) });
    return r.abort();
  });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.evaluate(({ key, owner }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin'; s.customerSession = ''; s.staffSession = ''; s.staffContractorId = null;
    s.ownerEmail = owner; s.ownerName = 'Owner Account';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { ...(s.profile || {}), email: owner, name: 'Owner Account' };
    s.alerts = []; s.staffAccounts = [];
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, owner: OWNER });
  const clean = async () => {
    await page.addStyleTag({ content: '#tour-invite,#install-banner,#voice-drive-button,#toasts{display:none!important} *{animation:none!important;transition:none!important;caret-color:transparent!important}' }).catch(() => {});
    await page.waitForTimeout(650);
  };
  const snap = async (viewport, list) => {
    for (const [name, hash] of list) {
      await page.goto('about:blank');
      await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.waitForSelector('#app .shell', { timeout: 20_000 });
      await clean();
      const file = `${OUT}/copper-${TAG}-${viewport}-${name}.png`;
      await page.screenshot({ path: file });
      console.log('shot', file);
    }
  };
  await snap('desktop', DESKTOP);
  await page.setViewportSize({ width: 390, height: 844 });
  await snap('phone', PHONE);
  console.log('ERRORS', JSON.stringify(errors));
  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  console.log('COPPER_SHOTS_OK', TAG);
} finally { await browser.close(); stop(); }
