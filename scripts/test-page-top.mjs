// Every screen starts at the top of the page.
//
// The bug this guards: press a button that opens another screen (or another
// portal) while the page is scrolled down, and the new screen was drawn from the
// old scroll position, so it started half way down. A fresh open of the app had
// the same fault: the browser put the page back where it was left.
//
//   node scripts/test-page-top.mjs
//
// A pass means a screen opened by a click and a screen opened by a reload both
// show the top of the page. A screen drawn again in place (a save, a fold) is
// not part of this test: it keeps its own position, and that is a different
// promise.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3126;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-page-top-${process.pid}.json`;
const OWNER = (readFileSync('src/js/state.js', 'utf8').match(/OWNER_EMAIL = "([^"]+)"/) || [])[1] || '';
const OWNER_PASSWORD = 'PageTopTest2026!';
assert.ok(OWNER.includes('@'), 'The owner address could not be read from src/js/state.js.');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_PASSWORD: OWNER_PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '' },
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

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  /* Sign in the way a person does, on the office door. */
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  const top = async () => page.evaluate(() => Math.round(window.scrollY));
  /* A screen can still be drawing when the check asks it to scroll, and a short
     page cannot scroll. It is given a few seconds to grow before the check says
     the page is too short, so a slow draw is not read as a broken page. */
  const scrollDown = async () => {
    for (let i = 0; i < 20; i += 1) {
      await page.evaluate(() => window.scrollTo(0, 900));
      await page.waitForTimeout(250);
      const at = await top();
      if (at > 300) return at;
    }
    const at = await top();
    assert.ok(at > 300, `the page did not scroll down (it stayed at ${at}), so the check cannot run`);
    return at;
  };

  /* 1. A screen opened by a click starts at the top. */
  await page.goto(`${LOCAL}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
  await scrollDown();
  const link = page.locator('#app a[href="#/money"]').first();
  assert.ok(await link.count(), 'the sidebar link to Money was not found');
  await link.click();
  await page.waitForFunction(() => location.hash === '#/money', null, { timeout: 15_000 });
  await page.waitForTimeout(900);
  const afterClick = await top();
  console.log(`a click from deep in Today to Money left the page at ${afterClick}px`);
  assert.equal(afterClick, 0, `Money opened ${afterClick}px down the page instead of at the top`);

  /* 2. A screen opened fresh starts at the top, even after a scrolled visit. */
  await page.goto(`${LOCAL}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
  await scrollDown();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(900);
  const afterReload = await top();
  console.log(`a reload of Today left the page at ${afterReload}px`);
  assert.equal(afterReload, 0, `the app opened ${afterReload}px down the page instead of at the top`);

  /* 3. The same on a phone, where the tabs at the bottom are the buttons. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${LOCAL}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(600);
  await scrollDown();
  const tab = page.locator('.mobile-tabs a[href="#/money"], #app a[href="#/money"]').last();
  assert.ok(await tab.count(), 'the phone tab to Money was not found');
  await tab.click();
  await page.waitForFunction(() => location.hash === '#/money', null, { timeout: 15_000 });
  await page.waitForTimeout(900);
  const onPhone = await top();
  console.log(`a phone tab from deep in Today to Money left the page at ${onPhone}px`);
  assert.equal(onPhone, 0, `Money opened ${onPhone}px down the page on a phone instead of at the top`);

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('page top passed');
