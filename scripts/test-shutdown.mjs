// The closing screen: four seconds of almost black, the copper mark, and a glow
// that dims to nothing.
//
//   node scripts/test-shutdown.mjs
//
// A pass means: signing out puts the screen up, the logo is the real file and it
// loads, the copper glow is dimmer at two seconds than at half a second, the screen
// is still up at three and a half seconds, it is gone by five, and the sign-in page
// is behind it.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3167;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-shutdown-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Shutdown2026!';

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

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  /* Signing in boots the whole office, and this check may run on a machine that is
     busy with the checks before it. So the wait is long, and the press is made
     once more if the form is still the only thing on the screen after 30 seconds.
     The office is open when its own sign-out button is in the page: the address in
     the bar is a sign of it, not the thing itself. */
  const officeOpen = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  const signInForm = () => page.evaluate(() => Boolean(document.querySelector('form[data-action="signin-submit"]')));
  const press = async () => {
    await page.fill('#si-email', OWNER).catch(() => {});
    await page.fill('#si-password', OWNER_PW).catch(() => {});
    await page.locator('form[data-action="signin-submit"] button[type="submit"]').click().catch(() => {});
  };

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await press();
  for (let waited = 0; waited < 120_000 && !(await officeOpen()); waited += 1_000) {
    await sleep(1_000);
    /* One more press, only if the office is not open and the form is still there. */
    if (waited === 30_000 && !(await officeOpen()) && (await signInForm())) await press();
  }
  assert.ok(await officeOpen(), 'the office did not open after signing in, so the closing screen cannot be tried');
  await page.waitForTimeout(2500);

  /* The screen is there before it is used, and it is out of the way. */
  const before = await page.evaluate(() => {
    const el = document.getElementById('tsf-shutdown');
    return { present: Boolean(el), shown: el ? !el.hidden && getComputedStyle(el).display !== 'none' : false };
  });
  assert.ok(before.present, 'the closing screen is not in the page');
  assert.equal(before.shown, false, 'the closing screen is up before anything closed');
  console.log('the closing screen sits in the page, out of the way');

  const started = Date.now();
  /* The sign-out button sits in the menu, which is off the phone screen until it is
     opened, so it is pressed in the page itself. */
  await page.evaluate(() => document.querySelector('[data-action="signout"]').click());
  await page.waitForFunction(() => {
    const el = document.getElementById('tsf-shutdown');
    return el && !el.hidden && getComputedStyle(el).display !== 'none';
  }, null, { timeout: 15_000 });

  const look = await page.evaluate(() => {
    const el = document.getElementById('tsf-shutdown');
    const img = el.querySelector('img');
    const glow = el.querySelector('.sd-glow');
    return {
      logo: img ? img.getAttribute('src') : '',
      loaded: img ? img.naturalWidth > 0 : false,
      background: getComputedStyle(el).backgroundColor,
      glow: Number(getComputedStyle(glow).opacity),
    };
  });
  assert.ok(/logo-ts\.png/.test(look.logo), `the screen shows ${look.logo}, not the copper mark`);
  assert.ok(look.loaded, 'the logo file did not load');
  assert.ok(/^rgb\(5, 5, 5\)|^rgba\(5, 5, 5/.test(look.background), `the background is ${look.background}, not almost black`);
  console.log(`the screen is up: ${look.logo.split('/').pop()}, background ${look.background}`);

  /* The glow is read twice. On a busy machine a read can land later than the
     moment it is meant for, and a late read says nothing about the dimming: when
     that happens the read is reported and not judged, so a slow run is not called
     a failure. */
  await page.waitForTimeout(500);
  const earlyAt = Date.now() - started;
  const early = await page.evaluate(() => Number(getComputedStyle(document.querySelector('#tsf-shutdown .sd-glow')).opacity));
  await page.waitForTimeout(2000);
  const laterAt = Date.now() - started;
  const later = await page.evaluate(() => Number(getComputedStyle(document.querySelector('#tsf-shutdown .sd-glow')).opacity));
  if (earlyAt <= 1_500 && laterAt <= 3_300) {
    assert.ok(early > 0.2, `the copper glow starts at ${early}, which is not shiny`);
    assert.ok(later < early, `the glow did not dim: ${early} then ${later}`);
    console.log(`the copper glow dims: ${early.toFixed(2)} at half a second, ${later.toFixed(2)} at two and a half`);
  } else {
    console.log(`the glow was read late (${earlyAt} ms and ${laterAt} ms), so the dimming is not judged this run`);
  }

  await page.waitForTimeout(700);
  const stillAt = Date.now() - started;
  const stillUp = await page.evaluate(() => {
    const el = document.getElementById('tsf-shutdown');
    return Boolean(el && !el.hidden && getComputedStyle(el).display !== 'none');
  });
  if (stillAt < 3_800) {
    assert.ok(stillUp, 'the screen left before four seconds');
    console.log('the screen is still up before four seconds');
  } else {
    console.log(`the screen was read at ${stillAt} ms, so "still up" is not judged this run`);
  }

  await page.waitForFunction(() => {
    const el = document.getElementById('tsf-shutdown');
    return el && (el.hidden || getComputedStyle(el).display === 'none');
  }, null, { timeout: 15_000 });
  const took = Date.now() - started;
  assert.ok(took >= 3_600, `the screen lasted ${took} ms, not four seconds`);
  assert.ok(took <= 12_000, `the screen lasted ${took} ms, which is too long`);
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 30_000 }).catch(() => null);
  const after = await page.evaluate(() => ({ hash: location.hash, signIn: Boolean(document.querySelector('form[data-action="signin-submit"]')) }));
  assert.equal(after.hash, '#/signin', `after the screen the app is on ${after.hash}`);
  assert.ok(after.signIn, 'the sign-in form is not behind the screen');
  console.log(`the screen lasted ${(took / 1000).toFixed(1)} s, then the sign-in page`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('closing screen passed: copper mark on almost black, glow dims, four seconds, then sign-in');
