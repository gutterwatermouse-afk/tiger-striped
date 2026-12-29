// The app on a home screen.
//
// An installed app is not a browser tab: it opens from its own icon, at its own
// start address, with no browser chrome, and it must open with no network at all
// because the phone keeps the app on the device.
//
//   node scripts/test-installed.mjs
//
// What is checked, on a stand-in office running here:
//   1. the manifest a phone reads to install the app: name, start address, the
//      standalone display, the icons and the colours;
//   2. the service worker takes charge and keeps the app on the device, so the
//      app opens with the network turned off;
//   3. opened the way an installed app opens (standalone display, phone shape),
//      the app draws its shell, hides the "install" prompt, and starts at the top
//      of the page after a screen change.
//
// This machine has only Firefox, so the phone is Firefox wearing a phone's shape
// and the standalone display is emulated. That is not an iPhone, and the report
// says so.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox, devices } from 'playwright';

const PORT = 3128;
const TLS_PORT = 3129;
const LOCAL = `http://127.0.0.1:${PORT}/`;
/* The app keeps itself on the device only over a safe address (https), which is
   what the live site has and a plain local office does not. A small safe door is
   put in front of the local office so the installed app can be tested as it
   really runs. */
const SECURE = `https://127.0.0.1:${TLS_PORT}/`;
const DATA = `/tmp/tsf-installed-${process.pid}.json`;
const OWNER = (readFileSync('src/js/state.js', 'utf8').match(/OWNER_EMAIL = "([^"]+)"/) || [])[1] || '';
const OWNER_PASSWORD = 'InstalledTest2026!';
assert.ok(OWNER.includes('@'), 'The owner address could not be read from src/js/state.js.');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_PASSWORD: OWNER_PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const CERT = `/tmp/tsf-cert-${process.pid}`;
let proxy = null;
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { proxy?.close(); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
  try { rmSync(CERT, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* 1. The manifest a phone reads before it puts the app on a home screen. */
const manifestAnswer = await fetch(`${LOCAL}manifest.webmanifest`);
assert.equal(manifestAnswer.status, 200, `the manifest answered ${manifestAnswer.status}`);
const manifest = await manifestAnswer.json();
console.log(`the manifest: ${manifest.name || '(no name)'} · display ${manifest.display} · starts at ${manifest.start_url}`);
assert.ok(String(manifest.name || '').length > 2, 'the manifest has no name');
assert.equal(manifest.display, 'standalone', `the app opens as "${manifest.display}", not standalone`);
assert.ok(String(manifest.start_url || '').length > 0, 'the manifest has no start address');
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'the manifest has fewer than two icons');
const sizes = manifest.icons.map((icon) => String(icon.sizes || ''));
assert.ok(sizes.some((size) => size.includes('192')) && sizes.some((size) => size.includes('512')), `the icons are ${sizes.join(', ')}`);
for (const icon of manifest.icons) {
  const answer = await fetch(new URL(icon.src, LOCAL));
  assert.equal(answer.status, 200, `the icon ${icon.src} answered ${answer.status}`);
}
console.log(`the icons load: ${manifest.icons.map((icon) => icon.sizes).join(', ')}`);

mkdirSync(CERT, { recursive: true });
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1', '-keyout', `${CERT}/key.pem`, '-out', `${CERT}/cert.pem`], { stdio: 'ignore' });
proxy = https.createServer({ key: readFileSync(`${CERT}/key.pem`), cert: readFileSync(`${CERT}/cert.pem`) }, (req, res) => {
  const up = http.request({ host: '127.0.0.1', port: PORT, path: req.url, method: req.method, headers: req.headers }, (answer) => {
    res.writeHead(answer.statusCode || 502, answer.headers);
    answer.pipe(res);
  });
  up.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(up);
});
await new Promise((resolve) => proxy.listen(TLS_PORT, '127.0.0.1', resolve));

const phone = { ...devices['Pixel 5'], isMobile: true, hasTouch: true };
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
    ignoreHTTPSErrors: true,
  });
  /* An installed app reports the standalone display; the browser is told so
     before any of the app's code runs. */
  await context.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      if (String(query).includes('display-mode: standalone')) {
        return { matches: true, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false };
      }
      return real(query);
    };
    Object.defineProperty(navigator, 'standalone', { get: () => true, configurable: true });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto(`${SECURE}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.locator('#si-email').fill(OWNER);
  await page.locator('#si-password').fill(OWNER_PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  console.log('the owner signs in on the installed app');

  /* 2. The service worker takes charge and keeps the app on the device. */
  const worker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'no-service-worker';
    const ready = await Promise.race([
      navigator.serviceWorker.ready.then(() => 'ready'),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 20_000)),
    ]);
    return ready;
  });
  console.log(`the service worker: ${worker}`);
  assert.equal(worker, 'ready', 'the service worker did not take charge, so the app is not kept on the device');

  /* 3. Opened the way an installed app opens: standalone, phone shape, at the
     start address, and it starts at the top of the page. */
  await page.goto(`${SECURE}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(800);
  const standalone = await page.evaluate(() => window.matchMedia('(display-mode: standalone)').matches);
  assert.equal(standalone, true, 'the app did not see the standalone display');
  const installPrompt = await page.locator('#install-banner').count();
  console.log(`the install prompt on an installed app: ${installPrompt ? 'still shown' : 'hidden'}`);
  assert.equal(installPrompt, 0, 'the app asks an installed app to install itself again');

  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(300);
  const deep = await page.evaluate(() => Math.round(window.scrollY));
  assert.ok(deep > 200, `the page did not scroll (${deep}px)`);
  const tab = page.locator('.mobile-tabs a[href="#/money"], #app a[href="#/money"]').last();
  await tab.click();
  await page.waitForFunction(() => location.hash === '#/money', null, { timeout: 15_000 });
  await page.waitForTimeout(900);
  const afterTap = await page.evaluate(() => Math.round(window.scrollY));
  console.log(`a screen change from ${deep}px deep left the page at ${afterTap}px`);
  assert.equal(afterTap, 0, `the installed app opened ${afterTap}px down the page`);

  /* 4. No network at all: the app still opens, which is the promise of a home
     screen icon. */
  await page.goto(`${SECURE}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 25_000 });
  const offlineShell = await page.evaluate(() => Boolean(document.querySelector('#app .shell')));
  const offlineText = await page.evaluate(() => (document.getElementById('app')?.innerText || '').slice(0, 80));
  console.log(`with the network off, the app ${offlineShell ? 'still opens' : 'did not open'}: ${offlineText.replace(/\s+/g, ' ')}`);
  assert.ok(offlineShell, 'the installed app did not open with the network off');
  await context.setOffline(false);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('installed app passed: manifest, service worker, standalone display, top of the page, opens offline');
